import { describe, expect, it, vi } from "vitest";
import { adaptionApiUrl, requestAdaptionInvestigation } from "@/lib/sentinel-adaption.server";

describe("Adaption investigation", () => {
  it("sends the bearer key and OpenAI chat completions payload to Adaption", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ choices: [{ message: { content: "Root cause: simulated" } }] }));
    const result = await requestAdaptionInvestigation("test-only-adaption-key", "Simulated evidence", fetcher);
    expect(result).toEqual({ ok: true, diagnosis: "Root cause: simulated", model: "adaption/gemma-4-31b-it" });
    const call = fetcher.mock.calls[0];
    if (!call || !call[1] || typeof call[1].body !== "string") throw new Error("Missing Adaption request");
    expect(call[0]).toBe("https://api.prod.adaptionlabs.ai/api/v1/chat/completions");
    expect(call[0]).toBe(adaptionApiUrl);
    expect(call[1].method).toBe("POST");
    expect(new Headers(call[1].headers).get("Authorization")).toBe("Bearer test-only-adaption-key");
    expect(JSON.parse(call[1].body)).toEqual({
      model: "gemma-4-31b-it",
      messages: [{ role: "user", content: "Simulated evidence" }],
      max_tokens: 1000,
    });
  });

  it("shows the HTTP status and provider error message without exposing the key", async () => {
    const key = "test-only-adaption-key";
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ error: { message: `Invalid credential ${key}` } }, { status: 401, statusText: "Unauthorized" }));
    const result = await requestAdaptionInvestigation(key, "x", fetcher);
    expect(result).toEqual({ ok: false, failure: "Adaption · HTTP 401 Unauthorized: Invalid credential [hidden]" });
    expect(JSON.stringify(result)).not.toContain(key);
  });

  it("reports an unavailable HTTP status for network failures", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => { throw new Error("Connection refused"); });
    expect(await requestAdaptionInvestigation("test-only-adaption-key", "x", fetcher)).toEqual({
      ok: false,
      failure: "Adaption · HTTP status unavailable: Connection refused",
    });
  });
});
