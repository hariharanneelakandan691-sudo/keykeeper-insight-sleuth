import { describe, expect, it, vi } from "vitest";
import { requestAdaptionInvestigation } from "@/lib/sentinel-adaption.server";
describe("Adaption investigation", () => {
  it("sends bearer key, model and input to Adaption", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ output: "Root cause: simulated" }));
    const result = await requestAdaptionInvestigation("pt_live_testonly", "Simulated evidence", fetcher);
    expect(result).toEqual({ ok: true, diagnosis: "Root cause: simulated", model: "adaption/gemma-4-31b-it" });
    const call = fetcher.mock.calls[0];
    if (!call || !call[1] || typeof call[1].body !== "string") throw new Error("Missing Adaption request");
    expect(call[0]).toBe("https://adaptionlabs.ai");
    expect(call[1].method).toBe("POST");
    expect(new Headers(call[1].headers).get("Authorization")).toBe("Bearer pt_live_testonly");
    expect(JSON.parse(call[1].body)).toEqual({ model: "gemma-4-31b-it", input: "Simulated evidence" });
  });
  it("reports a rejected key as a failure so Gemini can take over", async () => {
    const fetcher = (async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    expect(await requestAdaptionInvestigation("pt_live_testonly", "x", fetcher)).toEqual({ ok: false, failure: "gemma-4-31b-it: key rejected or access denied" });
  });
});
