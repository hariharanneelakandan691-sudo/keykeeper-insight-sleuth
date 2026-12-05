import { classifyTelemetrySeverity, isHealthy, type MetricSample } from "./sentinel-console";

// Exactly one provider chain per incident. The unique active index is the durable
// single-flight lock; failed/expired incidents stay open and never auto-retry.
export async function processLiveSample(userId: string, sample: MetricSample) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (isHealthy(sample)) {
    const { error } = await supabaseAdmin.from("sentinel_live_incidents").update({ status: "resolved", resolved_at: sample.created_at, updated_at: sample.created_at })
      .eq("user_id", userId).eq("status", "verifying").lt("execution_reported_at", sample.created_at);
    if (error) throw new Error("Unable to verify host health.");
  }
  const severity = classifyTelemetrySeverity(sample);
  if (severity === "HEALTHY") return;

  if (severity === "MAJOR") {
    // This atomically cancels a queued minor recovery. If its investigation is
    // already running, that same chain finishes against the escalated severity.
    const { data: escalatedId, error: escalationError } = await supabaseAdmin.rpc("sentinel_escalate_minor_incident", { owner_id: userId, new_evidence: sample });
    if (escalationError) throw new Error("Unable to escalate live incident.");
    if (escalatedId) {
      await completeLiveInvestigation(userId, escalatedId, sample);
      return;
    }
  }

  const { data: incident, error } = await supabaseAdmin.from("sentinel_live_incidents").insert({ user_id: userId, evidence: sample, severity }).select("id").single();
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
    result = { ok: false, diagnosis: "AI investigation could not complete. Review the telemetry evidence; major recovery still requires signed-in approval.", model: "" };
  }
  // The database reads the current severity while holding the same lock used by
  // approval and agent delivery, so a minor-to-major race cannot auto-recover.
  const { data: completed, error } = await supabaseAdmin.rpc("sentinel_finish_live_investigation", {
    incident_id: incidentId, owner_id: userId, investigation_ok: result.ok,
    result_diagnosis: result.diagnosis, result_model: result.model,
  });
  if (error || !completed) throw new Error("Unable to save live investigation.");
}

async function investigateLiveHost(userId: string, sample: MetricSample) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: settings, error } = await supabaseAdmin.from("sentinel_settings").select("adaption_key_encrypted,gemini_key_encrypted").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Unable to read provider settings.");
  const severity = classifyTelemetrySeverity(sample);
  const prompt = `Investigate a LIVE connected Python host ${severity} incident. Observed telemetry: ${JSON.stringify(sample)}. Server rules: MAJOR means error_rate >= 50; MINOR means error_rate < 50 and latency >= 800 ms; otherwise healthy. Explain likely root cause and metric evidence in under 180 words. Metrics alone cannot prove a crash or root cause. The only available recovery is the host operator's preconfigured local recovery endpoint. MINOR recovery is automatic only after successful investigation; MAJOR recovery always requires signed-in human approval. Do not invent logs, run commands, prescribe arbitrary shell commands, or claim recovery succeeded. Plain text only.`;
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
  return { ok: false, diagnosis: failures.length ? `${failures.join("; ")} No automatic retries. Major recovery requires signed-in approval; minor recovery remains blocked.` : "No AI key configured. Save an Adaption or Gemini key in Settings. Major recovery remains available for signed-in approval; minor recovery is blocked.", model: "" };
}