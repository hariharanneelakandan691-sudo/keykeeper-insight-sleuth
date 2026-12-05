// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { canConnectOwner, monitorInputSchema } from "@/lib/external-monitor";
import { inspectExternalUrl, isPublicAddress } from "@/lib/external-monitor.server";

describe("External URL Monitor rules", () => {
  it("accepts public HTTPS URLs", () => {
    expect(monitorInputSchema.safeParse({ url: "https://www.wikipedia.org/" }).success).toBe(true);
  });
  it.each(["http://www.wikipedia.org", "https://localhost", "https://127.0.0.1", "https://[::1]", "https://user:password@www.wikipedia.org", "https://www.wikipedia.org:8443", "https://service.internal", "https://2130706433"])("rejects unsafe URL %s", (url) => {
    expect(monitorInputSchema.safeParse({ url }).success).toBe(false);
  });
  it("requires Terms & Conditions acceptance before owner onboarding", () => {
    expect(canConnectOwner(false)).toBe(false);
    expect(canConnectOwner(true)).toBe(true);
  });
  it.each(["127.0.0.1", "10.0.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1"])("blocks private or reserved DNS address %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
  it("returns real HTTP status and measured latency with HTTPS availability", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ Status: 0, Answer: [{ type: 1, data: "93.184.215.14" }] })).mockResolvedValueOnce(Response.json({ Status: 0 })).mockResolvedValueOnce(new Response(null, { status: 503 }));
    const result = await inspectExternalUrl("https://www.wikipedia.org/", fetcher);
    expect(result.status).toBe(503);
    expect(result.httpsAvailable).toBe(true);
    expect(result.latency).toBeGreaterThanOrEqual(0);
    const request = fetcher.mock.calls[2];
    expect(request?.[0]).toBe("https://www.wikipedia.org/");
    expect(request?.[1]).toMatchObject({ method: "GET", redirect: "manual", credentials: "omit" });
    expect(new Headers(request?.[1]?.headers).has("Authorization")).toBe(false);
  });
  it("does not request sites resolving to private networks", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ Status: 0, Answer: [{ type: 1, data: "10.0.0.1" }] })).mockResolvedValueOnce(Response.json({ Status: 0 }));
    const result = await inspectExternalUrl("https://www.wikipedia.org/", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.status).toBeNull();
    expect(result.httpsAvailable).toBe(false);
  });
  it("does not follow redirects, including redirects to local networks", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ Status: 0, Answer: [{ type: 1, data: "93.184.215.14" }] })).mockResolvedValueOnce(Response.json({ Status: 0 })).mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://localhost/" } }));
    expect((await inspectExternalUrl("https://www.wikipedia.org/", fetcher)).status).toBe(302);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("reports unreachable HTTPS without inventing status or latency", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("timeout"));
    expect(await inspectExternalUrl("https://www.wikipedia.org/", fetcher)).toMatchObject({ status: null, latency: null, httpsAvailable: false });
  });
});