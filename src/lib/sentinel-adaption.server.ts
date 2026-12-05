import { adaptionModel } from "./ai-providers";

export const adaptionApiUrl = "https://api.prod.adaptionlabs.ai/api/v1/chat/completions";

type AdaptionContentPart = { type?: string; text?: string };
type AdaptionResponse = {
  choices?: { message?: { content?: string | AdaptionContentPart[] } }[];
};
type AdaptionErrorBody = { error?: { message?: unknown } | unknown; message?: unknown; detail?: unknown };

function withoutCredential(value: string, key: string): string {
  return value
    .replaceAll(key, "[hidden]")
    .replace(/Bearer\s+\S+/gi, "Bearer [hidden]")
    .slice(0, 600);
}

function errorMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as AdaptionErrorBody;
    const nested = parsed.error;
    const candidates = [
      typeof nested === "object" && nested !== null && "message" in nested ? nested.message : undefined,
      typeof nested === "string" ? nested : undefined,
      parsed.message,
      parsed.detail,
    ];
    const message = candidates.find((value): value is string => typeof value === "string" && Boolean(value.trim()));
    if (message) return message.trim();
  } catch {
    // Some gateways return plain text or HTML rather than a JSON error object.
  }
  return body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || "No provider error message returned";
}

function extractText(result: AdaptionResponse): string {
  const content = result.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part) => part.text ?? "").join("\n").trim();
  return "";
}

export async function requestAdaptionInvestigation(key: string, prompt: string, fetcher: typeof fetch = fetch) {
  try {
    const response = await fetcher(adaptionApiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: adaptionModel,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1000,
      }),
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const message = withoutCredential(errorMessage(await response.text()), key);
      return { ok: false as const, failure: `Adaption · HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}: ${message}` };
    }
    const text = extractText(await response.json() as AdaptionResponse);
    if (text) return { ok: true as const, diagnosis: text.slice(0, 12000), model: `adaption/${adaptionModel}` };
    return { ok: false as const, failure: `Adaption · HTTP ${response.status}: No investigation returned` };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Provider unreachable";
    return { ok: false as const, failure: `Adaption · HTTP status unavailable: ${withoutCredential(reason, key)}` };
  }
}
