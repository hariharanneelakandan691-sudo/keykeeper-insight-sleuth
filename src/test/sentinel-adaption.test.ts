import { describe, expect, it } from "vitest";
import { requestAdaptionInvestigation } from "@/lib/sentinel-adaption.server";
describe("Adaption investigation", () => {
  it("sends bearer key, model and input to Adaption", async () => {
    let sent: { url: string; init: RequestInit | undefined } | null = null;
    const fetcher = (async (url: string, init?: RequestInit) => { sent = { url, init }; return Response.json({ output: "Root cause: simulated" }); }) as typeof fetch;
    const result = await requestAdaptionInvestigation("pt_live_testonly", "Simulated evidence", fetcher);
    expect(result).toEqual({ ok: true, diagnosis: "Root cause: simulated", model: "adaption/qwen3.5-397b" });
    expect(sent!.url).toBe("https://adaptionlabs.ai");
    expect((sent!.init!.headers as Record<string, string>)["Authorization"]).toBe("Bearer pt_live_testonly");
    expect(JSON.parse(sent!.init!.body as string)).toEqual({ model: "qwen3.5-397b", input: "Simulated evidence" });
  });
  it("reports a rejected key as a failure so Gemini can take over", async () => {
    const fetcher = (async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    expect(await requestAdaptionInvestigation("pt_live_testonly", "x", fetcher)).toEqual({ ok: false, failure: "qwen3.5-397b: key rejected or access denied" });
  });
});
