// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { canApproveLiveRecovery, livePollInterval, liveTelemetrySchema, triggersLiveIncident } from "@/lib/sentinel-live";
import { healthyMetrics } from "@/lib/sentinel-console";
import { pythonScript } from "@/lib/sentinel-python";
import { execFileSync } from "node:child_process";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  decrypt: vi.fn(async () => "test-only-provider-credential"),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/sentinel-credentials.server", () => ({ decryptCredential: mocks.decrypt }));
import { processLiveSample } from "@/lib/sentinel-live.server";

describe("Live host rules", () => {
  it("polls workspace updates every two seconds", () => { expect(livePollInterval).toBe(2000); });
  it("creates incidents only above 20 percent errors", () => {
    expect(triggersLiveIncident({ error_rate: 20, latency: 1000 })).toBe(false);
    expect(triggersLiveIncident({ error_rate: 20.01, latency: 1000 })).toBe(true);
  });
  it("creates incidents only above 1000 ms latency", () => {
    expect(triggersLiveIncident({ error_rate: 0, latency: 1000 })).toBe(false);
    expect(triggersLiveIncident({ error_rate: 0, latency: 1000.01 })).toBe(true);
  });
  it("normalizes latency_ms and preserves existing latency payloads", () => {
    const { latency, ...rest } = healthyMetrics;
    expect(liveTelemetrySchema.parse({ ...rest, latency_ms: 1001 }).latency).toBe(1001);
    expect(liveTelemetrySchema.parse({ ...rest, latency }).latency).toBe(82);
    expect(liveTelemetrySchema.safeParse({ ...healthyMetrics, user_id: "other" }).success).toBe(false);
  });
  it("blocks approval before successful AI investigation and after delivery", () => {
    expect(canApproveLiveRecovery({ status: "ready", model: "adaption/gemma-4-31b-it" })).toBe(true);
    for (const status of ["investigating", "failed", "dispatched", "verifying", "resolved", "recovery_pending"]) {
      expect(canApproveLiveRecovery({ status, model: "adaption/gemma-4-31b-it" })).toBe(false);
    }
    expect(canApproveLiveRecovery({ status: "ready", model: "" })).toBe(false);
  });
  it("Python uses the requested default GET loopback endpoint and two-second cadence", () => {
    const code = pythonScript.split('if __name__ == "__main__":')[0];
    if (!code) throw new Error("Missing Python definitions");
    const harness = `import os, sys, types\nos.environ.update(SENTINEL_WEBHOOK_URL='http://localhost:8080/api/public/telemetry', SENTINEL_WEBHOOK_TOKEN='test-only', SENTINEL_HEALTH_URL='http://localhost:8000/health')\nsys.modules['psutil']=types.ModuleType('psutil')\nsys.modules['requests']=types.ModuleType('requests')\n${code}\nassert POLL_SECONDS == 2\nassert LOCAL_RECOVERY_URL == 'http://localhost:8000/recover'\nclass Stop:\n def is_set(self): return getattr(self, 'done', False)\n def wait(self, seconds): self.done = True\nstop = Stop()\nclass Reply:\n status_code = 200\n def raise_for_status(self): pass\n def json(self): return {'pending_recovery': True, 'incident_id': 'test-incident'}\ncalls=[]\ndef get(url, **kwargs):\n calls.append((url, kwargs))\n return Reply()\nrequests.get=get\nrequests.RequestException=RuntimeError\nrecovery_loop()\nassert [c[0] for c in calls] == [RECOVERY_URL, 'http://localhost:8000/recover']\nassert 'headers' not in calls[1][1]\n`;
    expect(() => execFileSync("python3", ["-c", harness])).not.toThrow();
    expect(() => execFileSync("python3", ["-c", harness.replaceAll("http://localhost:8000/recover'", "http://127.0.0.1:9000/recover'")], { env: { ...process.env, SENTINEL_RECOVER_URL: "http://127.0.0.1:9000/recover" } })).not.toThrow();
  });
});

describe("Durable live investigation", () => {
  const sample = { ...healthyMetrics, error_rate: 100, created_at: "2026-12-05T16:00:00Z" };
  const updates: Record<string, unknown>[] = [];
  let duplicate = false;
  beforeEach(() => {
    updates.length = 0; duplicate = false; vi.restoreAllMocks(); mocks.from.mockClear();
    mocks.from.mockImplementation((table: string) => {
      const chain = {
        insert: vi.fn(() => chain), select: vi.fn(() => chain), eq: vi.fn(() => chain), lt: vi.fn(() => chain),
        update: vi.fn((value: Record<string, unknown>) => { updates.push(value); return chain; }),
        single: vi.fn(async () => duplicate ? { data: null, error: { code: "23505" } } : { data: { id: "incident" }, error: null }),
        maybeSingle: vi.fn(async () => ({ data: { adaption_key_encrypted: "encrypted", gemini_key_encrypted: "encrypted" }, error: null })),
        then: (resolve: (value: { error: null }) => unknown) => Promise.resolve(resolve({ error: null })),
      };
      return table ? chain : chain;
    });
  });
  it("calls real Adaption request code with live evidence, not simulation", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ output_text: "Metric evidence suggests a host failure; cause uncertain." }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://adaptionlabs.ai");
    const body = fetcher.mock.calls[0]?.[1]?.body;
    if (typeof body !== "string") throw new Error("No investigation payload");
    const payload = JSON.parse(body) as { model: string; input: string };
    expect(payload.model).toBe("gemma-4-31b-it");
    expect(payload.input).toContain('"error_rate":100');
    expect(updates.at(-1)).toMatchObject({ status: "ready", model: "adaption/gemma-4-31b-it" });
  });
  it("does not call AI again when an active incident already exists", async () => {
    duplicate = true;
    const fetcher = vi.spyOn(globalThis, "fetch");
    await processLiveSample("owner", sample);
    expect(fetcher).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
  });
  it("falls back to Gemini for an unavailable Adaption provider", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: "Possible crash based on error telemetry." }] } }] }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(updates.at(-1)).toMatchObject({ status: "ready", model: "gemini-3.5-flash-lite" });
  });
  it.each([402, 403, 429])("stops automated provider work on %s and blocks recovery", async (status) => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(updates.at(-1)).toMatchObject({ status: "failed", model: "" });
  });
  it("only resolves healthy telemetry after execution was reported", async () => {
    await processLiveSample("owner", { ...sample, ...healthyMetrics });
    const first = mocks.from.mock.results[0]?.value as { eq: ReturnType<typeof vi.fn>; lt: ReturnType<typeof vi.fn> } | undefined;
    expect(first?.eq).toHaveBeenCalledWith("status", "verifying");
    expect(first?.lt).toHaveBeenCalledWith("execution_reported_at", sample.created_at);
    expect(updates[0]).toMatchObject({ status: "resolved" });
  });
});