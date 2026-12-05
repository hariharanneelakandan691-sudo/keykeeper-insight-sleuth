import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scenarios, scenarioIds, startSimulation, telemetrySchema } from "./sentinel-console";
import { adaptionModel, aiProviderSchema } from "./ai-providers";

export const getConsoleData = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  // Confidential credentials cannot be read by the browser, even with a valid session.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const timeoutDiagnosis = "AI investigation interrupted or timed out. Review the telemetry evidence; major recovery still requires signed-in approval.";
  await Promise.all([
    supabaseAdmin.from("sentinel_live_incidents").update({ status: "ready", diagnosis: timeoutDiagnosis, updated_at: new Date().toISOString() }).eq("user_id", context.userId).eq("status", "investigating").or("severity.is.null,severity.eq.MAJOR").lt("investigation_expires_at", new Date().toISOString()),
    supabaseAdmin.from("sentinel_live_incidents").update({ status: "failed", diagnosis: "Investigation interrupted or timed out. Automatic minor recovery was not queued. Retry investigation or check provider access.", updated_at: new Date().toISOString() }).eq("user_id", context.userId).eq("status", "investigating").eq("severity", "MINOR").lt("investigation_expires_at", new Date().toISOString()),
  ]);
  const [settings, telemetry, incidents] = await Promise.all([
    supabaseAdmin.from("sentinel_settings").select("gemini_key_encrypted,ai_provider,webhook_token_hash").eq("user_id", context.userId).maybeSingle(),
    context.supabase.from("sentinel_telemetry").select("cpu,memory,latency,error_rate,created_at").order("created_at", { ascending: false }).limit(60),
    context.supabase.from("sentinel_live_incidents").select("*").order("created_at", { ascending: false }).limit(20),
  ]);
  if (settings.error || telemetry.error || incidents.error) throw new Error("Unable to load your console. Please retry.");
  return {
    incidents: incidents.data ?? [],
    keyConfigured: Boolean(settings.data?.gemini_key_encrypted),
    adaptionConfigured: Boolean(process.env["ADAPTION_API_KEY"]),
    aiProvider: aiProviderSchema.catch("gemini").parse(settings.data?.ai_provider),
    webhookConfigured: Boolean(settings.data?.webhook_token_hash),
    samples: (telemetry.data ?? []).reverse(),
  };
});

export const setAiProvider = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ provider: aiProviderSchema }).strict())
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("sentinel_settings").upsert({ user_id: context.userId, ai_provider: data.provider, updated_at: new Date().toISOString() });
    if (error) throw new Error("Your AI provider could not be saved. Please retry.");
    return { saved: true, provider: data.provider };
  });

export const testAdaptionConnection = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async () => {
  const key = process.env["ADAPTION_API_KEY"];
  if (!key) return { ok: false as const, message: "Adaption · HTTP status unavailable: ADAPTION_API_KEY is not configured on the server" };
  const { requestAdaptionInvestigation } = await import("./sentinel-adaption.server");
  const result = await requestAdaptionInvestigation(key, "Connection test. Reply briefly that the Adaption connection is working.");
  if (result.ok) return { ok: true as const, message: `Connection successful · Powered by Adaption · ${adaptionModel}` };
  return { ok: false as const, message: result.failure };
});

export const saveGeminiKey = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ key: z.string().trim().min(20).max(256) }))
  .handler(async ({ data, context }) => {
    const { encryptCredential } = await import("./sentinel-credentials.server");
    const encrypted = await encryptCredential(data.key, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("sentinel_settings").upsert({ user_id: context.userId, gemini_key_encrypted: encrypted, updated_at: new Date().toISOString() });
    if (error) throw new Error("Your key could not be saved. Please retry.");
    return { saved: true };
  });

export const removeGeminiKey = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("sentinel_settings").update({ gemini_key_encrypted: null }).eq("user_id", context.userId);
  if (error) throw new Error("Your key could not be removed.");
  return { removed: true };
});

export const rotateWebhookToken = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { hashToken, newWebhookToken } = await import("./sentinel-credentials.server");
  const token = newWebhookToken();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("sentinel_settings").upsert({ user_id: context.userId, webhook_token_hash: await hashToken(token), updated_at: new Date().toISOString() });
  if (error) throw new Error("Unable to create a webhook token.");
  return { token };
});

export const investigateSimulation = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ scenario: z.enum(scenarioIds) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: settings, error } = await supabaseAdmin.from("sentinel_settings").select("gemini_key_encrypted,ai_provider").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Unable to read your AI settings.");
    const scenario = scenarios[data.scenario];
    const prompt = `Investigate this explicitly SIMULATED incident, not a real host. Scenario: ${scenario.label}. Service: ${scenario.service}. Metrics: ${JSON.stringify(startSimulation(data.scenario).samples)}. Explain likely root cause, metric evidence, and an allowlisted recovery recommendation (${scenario.action}) in under 180 words. State uncertainty: metrics alone do not prove a cause. Do not execute commands or claim a real recovery. Plain text only.`;

    if (settings?.ai_provider === "adaption") {
      const key = process.env["ADAPTION_API_KEY"];
      if (!key) return { ok: false as const, diagnosis: "Investigation failed. Adaption · HTTP status unavailable: ADAPTION_API_KEY is not configured on the server", model: "" };
      const { requestAdaptionInvestigation } = await import("./sentinel-adaption.server");
      const result = await requestAdaptionInvestigation(key, prompt);
      if (result.ok) return result;
      return { ok: false as const, diagnosis: `Investigation failed. ${result.failure}`, model: "" };
    }

    if (!settings?.gemini_key_encrypted) return { ok: false as const, diagnosis: "Save a Google Gemini API key in Settings, or select Adaption as your AI provider, then retry the investigation.", model: "" };
    const { decryptCredential } = await import("./sentinel-credentials.server");
    const { requestGeminiInvestigation } = await import("./sentinel-gemini.server");
    return requestGeminiInvestigation(await decryptCredential(settings.gemini_key_encrypted, context.userId), prompt);
  });

export const approveLiveRecovery = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ incidentId: z.string().uuid() }).strict())
  .handler(async ({ data, context }) => {
    const { data: approved, error } = await context.supabase.rpc("sentinel_approve_live_recovery", { incident_id: data.incidentId });
    if (error || !approved) throw new Error("Recovery cannot be approved in its current state.");
    return { approved: true };
  });

export const rejectLiveIncident = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ incidentId: z.string().uuid() }).strict())
  .handler(async ({ data, context }) => {
    const { data: rejected, error } = await context.supabase.rpc("sentinel_reject_live_incident", { incident_id: data.incidentId });
    if (error) console.error("Live incident rejection failed", error);
    if (error || !rejected) throw new Error("Incident cannot be rejected in its current state.");
    return { rejected: true };
  });

export const retryLiveInvestigation = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ incidentId: z.string().uuid() }).strict())
  .handler(async ({ data, context }) => {
    const { data: incident, error } = await context.supabase.from("sentinel_live_incidents").select("evidence,created_at").eq("id", data.incidentId).eq("status", "failed").maybeSingle();
    if (error || !incident) throw new Error("No failed incident available.");
    const sample = telemetrySchema.extend({ created_at: z.string() }).parse(incident.evidence);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: claimed, error: claimError } = await supabaseAdmin.from("sentinel_live_incidents").update({ status: "investigating", diagnosis: "", model: "", investigation_expires_at: new Date(Date.now() + 120000).toISOString(), updated_at: new Date().toISOString() }).eq("id", data.incidentId).eq("user_id", context.userId).eq("status", "failed").select("id").maybeSingle();
    if (claimError || !claimed) throw new Error("Investigation already started.");
    const { completeLiveInvestigation } = await import("./sentinel-live.server");
    await completeLiveInvestigation(context.userId, claimed.id, { ...sample, created_at: incident.created_at });
    return { started: true };
  });
