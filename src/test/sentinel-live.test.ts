// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { canApproveLiveRecovery, livePollInterval, liveTelemetrySchema, triggersLiveIncident } from "@/lib/sentinel-live";
import { classifyTelemetrySeverity, healthyMetrics } from "@/lib/sentinel-console";
import { pythonScript } from "@/lib/sentinel-python";
import { execFileSync } from "node:child_process";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  decrypt: vi.fn(async () => "test-only-provider-credential"),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from, rpc: mocks.rpc } }));
vi.mock("@/lib/sentinel-credentials.server", () => ({ decryptCredential: mocks.decrypt }));
import { processLiveSample } from "@/lib/sentinel-live.server";

describe("Live host severity rules", () => {
  it("polls workspace updates every two seconds", () => { expect(livePollInterval).toBe(2000); });
  it("classifies error_rate 50 as MAJOR", () => {
    expect(classifyTelemetrySeverity({ error_rate: 50, latency: 0 })).toBe("MAJOR");
    expect(classifyTelemetrySeverity({ error_rate: 49.99, latency: 0 })).toBe("HEALTHY");
  });
  it("classifies latency 800 with errors below 50 as MINOR", () => {
    expect(classifyTelemetrySeverity({ error_rate: 49.99, latency: 800 })).toBe("MINOR");
    expect(classifyTelemetrySeverity({ error_rate: 0, latency: 799.99 })).toBe("HEALTHY");
  });
  it("classifies high latency with MAJOR errors as MAJOR", () => {
    expect(classifyTelemetrySeverity({ error_rate: 75, latency: 1200 })).toBe("MAJOR");
  });
  it("creates incidents exactly when severity is not healthy", () => {
    expect(triggersLiveIncident({ error_rate: 49.99, latency: 799.99 })).toBe(false);
    expect(triggersLiveIncident({ error_rate: 0, latency: 800 })).toBe(true);
    expect(triggersLiveIncident({ error_rate: 50, latency: 0 })).toBe(true);
  });
  it("normalizes latency_ms and preserves existing latency payloads", () => {
    const { latency, ...rest } = healthyMetrics;
    expect(liveTelemetrySchema.parse({ ...rest, latency_ms: 1001 }).latency).toBe(1001);
    expect(liveTelemetrySchema.parse({ ...rest, latency }).latency).toBe(82);
    expect(liveTelemetrySchema.safeParse({ ...healthyMetrics, user_id: "other" }).success).toBe(false);
  });
  it("allows MAJOR approval even when AI failed, but never MINOR manual approval", () => {
    expect(canApproveLiveRecovery({ status: "ready", severity: "MAJOR" })).toBe(true);
    expect(canApproveLiveRecovery({ status: "failed", severity: "MAJOR" })).toBe(true);
    expect(canApproveLiveRecovery({ status: "recovery_failed", severity: "MAJOR" })).toBe(true);
    expect(canApproveLiveRecovery({ status: "ready", severity: "MINOR" })).toBe(false);
    expect(canApproveLiveRecovery({ status: "failed", severity: "MINOR" })).toBe(false);
  });
  it("blocks approval during delivery, verification, rejection, and resolution", () => {
    for (const status of ["investigating", "dispatched", "verifying", "resolved", "recovery_pending", "rejected"]) {
      expect(canApproveLiveRecovery({ status, severity: "MAJOR" })).toBe(false);
    }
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
  const inserts: Record<string, unknown>[] = [];
  let duplicate = false;
  let provider = "adaption";
  const originalAdaptionKey = process.env["ADAPTION_API_KEY"];
  afterAll(() => {
    if (originalAdaptionKey === undefined) delete process.env["ADAPTION_API_KEY"];
    else process.env["ADAPTION_API_KEY"] = originalAdaptionKey;
  });
  beforeEach(() => {
    process.env["ADAPTION_API_KEY"] = "test-only-adaption-key";
    updates.length = 0; inserts.length = 0; duplicate = false; provider = "adaption"; vi.restoreAllMocks(); mocks.from.mockClear();
    mocks.rpc.mockReset();
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "sentinel_escalate_minor_incident") return { data: null, error: null };
      if (name === "sentinel_finish_live_investigation") return { data: true, error: null };
      return { data: null, error: new Error("Unexpected RPC") };
    });
    mocks.from.mockImplementation((table: string) => {
      const chain = {
        insert: vi.fn((value: Record<string, unknown>) => { inserts.push(value); return chain; }),
        select: vi.fn(() => chain), eq: vi.fn(() => chain), lt: vi.fn(() => chain),
        update: vi.fn((value: Record<string, unknown>) => { updates.push(value); return chain; }),
        single: vi.fn(async () => duplicate ? { data: null, error: { code: "23505" } } : { data: { id: "incident" }, error: null }),
        maybeSingle: vi.fn(async () => ({ data: { ai_provider: provider, gemini_key_encrypted: "encrypted" }, error: null })),
        then: (resolve: (value: { error: null }) => unknown) => Promise.resolve(resolve({ error: null })),
      };
      return table ? chain : chain;
    });
  });
  it("calls real Adaption request code with live MAJOR evidence, not simulation", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ choices: [{ message: { content: "Metric evidence suggests a host failure; cause uncertain." } }] }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.prod.adaptionlabs.ai/api/v1/chat/completions");
    const body = fetcher.mock.calls[0]?.[1]?.body;
    if (typeof body !== "string") throw new Error("No investigation payload");
    const payload = JSON.parse(body) as { model: string; messages: { role: string; content: string }[] };
    expect(payload.model).toBe("gemma-4-31b-it");
    expect(payload.messages[0]?.content).toContain('"error_rate":100');
    expect(inserts[0]).toMatchObject({ severity: "MAJOR" });
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({ incident_id: "incident", investigation_ok: true, result_model: "adaption/gemma-4-31b-it" }));
  });
  it("passes successfully investigated MINOR incidents to the automatic queue rule", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ choices: [{ message: { content: "Latency rose above the minor threshold." } }] }));
    await processLiveSample("owner", { ...sample, error_rate: 10, latency: 800 });
    expect(inserts[0]).toMatchObject({ severity: "MINOR" });
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({ investigation_ok: true }));
    expect(mocks.rpc).not.toHaveBeenCalledWith("sentinel_escalate_minor_incident", expect.anything());
  });
  it("reuses the escalated open incident instead of creating another", async () => {
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "sentinel_escalate_minor_incident" ? "existing-incident" : true, error: null }));
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ choices: [{ message: { content: "Escalated error evidence requires approval." } }] }));
    await processLiveSample("owner", sample);
    expect(inserts).toHaveLength(0);
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({ incident_id: "existing-incident" }));
  });
  it("does not call AI again when an active incident already exists", async () => {
    duplicate = true;
    const fetcher = vi.spyOn(globalThis, "fetch");
    await processLiveSample("owner", sample);
    expect(fetcher).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
  });
  it("keeps Adaption failures on Adaption without calling Gemini", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ error: { message: "Provider temporarily unavailable" } }, { status: 503 }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.prod.adaptionlabs.ai/api/v1/chat/completions");
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({
      investigation_ok: false,
      result_model: "",
      result_diagnosis: expect.stringContaining("HTTP 503") as string,
    }));
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({
      result_diagnosis: expect.stringContaining("Provider temporarily unavailable") as string,
    }));
  });
  it("uses Gemini only when Gemini is the selected provider", async () => {
    provider = "gemini";
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text: "Possible crash based on error telemetry." }] } }] }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("generativelanguage.googleapis.com");
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({ investigation_ok: true, result_model: "gemini-3.5-flash-lite" }));
  });
  it.each([402, 403, 429])("stops automated provider work on %s and preserves manual MAJOR handling", async (status) => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status }));
    await processLiveSample("owner", sample);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("sentinel_finish_live_investigation", expect.objectContaining({ investigation_ok: false, result_model: "" }));
  });
  it("only resolves healthy telemetry after execution was reported", async () => {
    await processLiveSample("owner", { ...sample, ...healthyMetrics });
    const first = mocks.from.mock.results[0]?.value as { eq: ReturnType<typeof vi.fn>; lt: ReturnType<typeof vi.fn> } | undefined;
    expect(first?.eq).toHaveBeenCalledWith("status", "verifying");
    expect(first?.lt).toHaveBeenCalledWith("execution_reported_at", sample.created_at);
    expect(updates[0]).toMatchObject({ status: "resolved" });
  });
});
