import { z } from "zod";

export function publicHttpsUrl(value: string): URL {
  const url = new URL(value);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
    !hostname.includes(".") || /^[\d.]+$/.test(hostname) || hostname.includes(":") ||
    !/^[a-z0-9.-]+$/.test(hostname) ||
    /(^|\.)(localhost|local|internal|test|invalid|example|onion|arpa)$/.test(hostname)) {
    throw new Error("Enter a public HTTPS URL without credentials or a custom port.");
  }
  url.hostname = hostname;
  url.hash = "";
  return url;
}

export const monitorInputSchema = z.object({
  url: z.string().trim().min(1).max(2048).refine((value) => {
    try { publicHttpsUrl(value); return true; } catch { return false; }
  }, "Enter a public HTTPS URL without credentials or a custom port."),
}).strict();

export function canConnectOwner(acceptedTerms: boolean) { return acceptedTerms; }

export type MonitorResult = {
  url: string; status: number | null; latency: number | null; httpsAvailable: boolean;
  checkedAt: string; error: string;
};