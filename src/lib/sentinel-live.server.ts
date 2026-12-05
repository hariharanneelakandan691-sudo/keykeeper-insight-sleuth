import { isHealthy, type MetricSample } from "./sentinel-console";
import { triggersLiveIncident } from "./sentinel-live";

// Exactly one provider chain per incident. The unique active index is the durable
// single-flight lock; failed/expired incidents stay open and never auto-retry.
export async function processLiveSample(userId: string, sample: MetricSample) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (isHealthy(sample)) {
    const { error } = await supabaseAdmin.from("sentinel_live_incidents").update({ status: "resolved", resolved_at: sample.created_at, updated_at: sample.created_at })
      .eq("user_id", userId).eq("status", "verifying").lt("execution_reported_at", sample.created_at);
    if (error) throw new Error("Unable to verify host health.");
  }
  if (!triggersLiveIncident(sample)) return;
  const { data: incident, error } = await supabaseAdmin.from("sentinel_live_incidents").insert({ user_id: userId, evidence: sample }).select("id").single();
  if (error?.code === "23505") return;
  if (error || !incident) throw new Error("Unable to create live incident.");
  await completeLiveInvestigation(userId, incident.id, sample);
}

export async function completeLiveInvestigation(userId: string, incidentId: string, sample: MetricSample) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let result: { ok: boolean; diagnosis: string; model: string };
  try {
    result = await investigateLiveHost(userId, sample);
  } catch {
    result = { ok: false, diagnosis: "Investigation could not complete. Check your saved provider keys. Recovery is blocked.", model: "" };
  }
  const { error: updateError } = await supabaseAdmin.from("sentinel_live_incidents").update({ status: result.ok ? "ready" : "failed", diagnosis: result.diagnosis, model: result.model, updated_at: new Date().toISOString() }).eq("id", incidentId).eq("user_id", userId).eq("status", "investigating");
  if (updateError) throw new Error("Unable to save live investigation.");
}

async function investigateLiveHost(userId: string, sample: MetricSample) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: settings, error } = await supabaseAdmin.from("sentinel_settings").select("adaption_key_encrypted,gemini_key_encrypted").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Unable to read provider settings.");
  const prompt = `Investigate a LIVE connected Python host incident. Observed telemetry: ${JSON.stringify(sample)}. Trigger: errors >20% or latency >1000 ms. Explain likely root cause and metric evidence in under 180 words. Metrics alone cannot prove a crash or root cause. The only available recovery is a human-approved call to the host operator's preconfigured local recovery endpoint. Do not invent logs, run commands, prescribe arbitrary shell commands, or claim recovery succeeded. Plain text only.`;
  const { decryptCredential } = await import("./sentinel-credentials.server");
  const failures: string[] = [];
  let paused = false;
  const guardedFetch: typeof fetch = async (input, init) => {
    if (paused) return new Response(null, { status: 403 });
    const response = await fetch(input, init);
    if ([402, 403, 429].includes(response.status)) paused = true;
    return response;
  };
  if (settings?.adaption_key_encrypted) {
    const { requestAdaptionInvestigation } = await import("./sentinel-adaption.server");
    const result = await requestAdaptionInvestigation(await decryptCredential(settings.adaption_key_encrypted, userId), prompt, guardedFetch);
    if (result.ok) return result;
    failures.push(result.failure);
  }
  if (!paused && settings?.gemini_key_encrypted) {
    const { requestGeminiInvestigation } = await import("./sentinel-gemini.server");
    const result = await requestGeminiInvestigation(await decryptCredential(settings.gemini_key_encrypted, userId), prompt, guardedFetch);
    if (result.ok) return result;
    failures.push(result.diagnosis);
  }
  return { ok: false, diagnosis: failures.length ? `${failures.join("; ")} No automatic retries. Recovery blocked; check provider access in Settings.` : "No AI key configured. Save an Adaption or Gemini key in Settings. Recovery is blocked.", model: "" };
}