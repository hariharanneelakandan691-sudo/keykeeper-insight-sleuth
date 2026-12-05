// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { requestGeminiInvestigation } from "@/lib/sentinel-gemini.server";

describe("Gemini investigation fallback", () => {
  it("tries gemini-3.5-flash-lite first and gemini-3.8-flash after failure", async () => {
    const calls: string[] = [];
    const fetcher: typeof fetch = async (url) => {
      calls.push(String(url));
      return calls.length === 1 ? new Response(null, { status: 404 }) : Response.json({ candidates: [{ content: { parts: [{ text: "Metrics suggest saturation; human review required." }] } }] });
    };
    const result = await requestGeminiInvestigation("test-only-not-a-provider-key", "Simulated evidence", fetcher);
    expect(calls).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
    ]);
    expect(result.ok).toBe(true);
    expect(result.model).toBe("gemini-3.8-flash");
  });
  it("does not call the fallback after the primary succeeds", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text: "Possible memory leak." }] } }] }));
    const result = await requestGeminiInvestigation("test-only-not-a-provider-key", "Simulated evidence", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.model).toBe("gemini-3.5-flash-lite");
  });
  it("returns an explicit failure instead of fabricating an investigation", async () => {
    const fetcher: typeof fetch = async () => new Response(null, { status: 403 });
    const result = await requestGeminiInvestigation("test-only-not-a-provider-key", "Simulated evidence", fetcher);
    expect(result.ok).toBe(false);
    expect(result.model).toBe("");
    expect(result.diagnosis).toContain("key rejected or access denied");
  });
});
