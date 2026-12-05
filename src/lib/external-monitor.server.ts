import ipaddr from "ipaddr.js";
import { publicHttpsUrl, type MonitorResult } from "./external-monitor";

export function isPublicAddress(address: string) {
  try {
    const parsed = ipaddr.process(address);
    return parsed.range() === "unicast";
  } catch { return false; }
}

// Fail closed on DNS failures and mixed public/private DNS answers. Never follow
// redirects or send account headers, cookies, or credentials to monitored sites.
export async function inspectExternalUrl(value: string, fetcher: typeof fetch = fetch): Promise<MonitorResult> {
  const url = publicHttpsUrl(value);
  const checkedAt = new Date().toISOString();
  const base = { url: url.href, checkedAt, status: null, latency: null, httpsAvailable: false };
  try {
    const answers = await Promise.all(["A", "AAAA"].map(async (type) => {
      const dns = await fetcher(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(url.hostname)}&type=${type}`, {
        headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(5000), redirect: "manual",
      });
      if (!dns.ok) throw new Error("DNS unavailable");
      const payload = await dns.json() as { Status?: number; Answer?: { type: number; data: string }[] };
      if (payload.Status !== 0) throw new Error("DNS unavailable");
      return (payload.Answer ?? []).filter((answer) => answer.type === 1 || answer.type === 28).map((answer) => answer.data);
    }));
    const addresses = answers.flat();
    if (!addresses.length || addresses.some((address) => !isPublicAddress(address))) {
      return { ...base, error: "This address does not resolve exclusively to a public network." };
    }
    const start = performance.now();
    const response = await fetcher(url.href, {
      method: "GET", redirect: "manual", credentials: "omit", cache: "no-store",
      headers: { Accept: "*/*" }, signal: AbortSignal.timeout(10000),
    });
    const latency = Math.round(performance.now() - start);
    await response.body?.cancel();
    return { ...base, status: response.status, latency, httpsAvailable: true, error: "" };
  } catch {
    return { ...base, error: "HTTPS could not be confirmed: the site may be unreachable, timed out, or rejecting connections." };
  }
}