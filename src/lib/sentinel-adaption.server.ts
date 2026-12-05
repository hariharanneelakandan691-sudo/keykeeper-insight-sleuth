export const adaptionModel = "gemma-4-31b-it";
type AdaptionResult = { output?: unknown; output_text?: unknown; text?: unknown; response?: unknown; result?: unknown; choices?: { message?: { content?: unknown }; text?: unknown }[] };
function extractText(result: AdaptionResult): string {
  const candidates = [result.output_text, result.output, result.text, result.response, result.result, result.choices?.[0]?.message?.content, result.choices?.[0]?.text];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (Array.isArray(value)) {
      const joined = value.map((item) => typeof item === "string" ? item : typeof item?.text === "string" ? item.text : Array.isArray(item?.content) ? item.content.map((part: { text?: string }) => part?.text ?? "").join("") : "").join("\n").trim();
      if (joined) return joined;
    }
  }
  return "";
}
export async function requestAdaptionInvestigation(key: string, prompt: string, fetcher: typeof fetch = fetch) {
  try {
    const response = await fetcher("https://adaptionlabs.ai", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: adaptionModel, input: prompt }), signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const reason = response.status === 401 || response.status === 403 ? "key rejected or access denied" : response.status === 429 ? "quota or rate limit reached" : `provider error (${response.status})`;
      return { ok: false as const, failure: `${adaptionModel}: ${reason}` };
    }
    const text = extractText(await response.json() as AdaptionResult);
    if (text) return { ok: true as const, diagnosis: text.slice(0, 12000), model: `adaption/${adaptionModel}` };
    return { ok: false as const, failure: `${adaptionModel}: no investigation returned` };
  } catch { return { ok: false as const, failure: `${adaptionModel}: request timed out or provider unreachable` }; }
}
