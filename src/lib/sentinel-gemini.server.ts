import { geminiModels } from "./sentinel-console";
export async function requestGeminiInvestigation(key: string, prompt: string, fetcher: typeof fetch = fetch) {
  const failures: string[] = [];
  for (const model of geminiModels) {
    try {
      const response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 1000 } }),
        signal: AbortSignal.timeout(25000),
      });
      if (!response.ok) {
        const reason = response.status === 404 ? "model unavailable" : response.status === 401 || response.status === 403 ? "key rejected or access denied" : response.status === 429 ? "quota or rate limit reached" : `provider error (${response.status})`;
        failures.push(`${model}: ${reason}`); continue;
      }
      const result = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const diagnosis = result.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\n").trim();
      if (diagnosis) return { ok: true as const, diagnosis: diagnosis.slice(0, 12000), model };
      failures.push(`${model}: no investigation returned`);
    } catch { failures.push(`${model}: request timed out or provider unreachable`); }
  }
  return { ok: false as const, diagnosis: `Investigation failed. ${failures.join("; ")}. Check your key and model access in Google AI Studio, then retry.`, model: "" };
}
