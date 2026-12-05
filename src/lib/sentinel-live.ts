import { z } from "zod";
import { classifyTelemetrySeverity, telemetrySchema } from "./sentinel-console";
import type { Database } from "@/integrations/supabase/types";

export const livePollInterval = 2000;
export type LiveIncident = Database["public"]["Tables"]["sentinel_live_incidents"]["Row"];
export const liveTelemetrySchema = z.union([
  telemetrySchema,
  telemetrySchema.omit({ latency: true }).extend({ latency_ms: z.number().finite().min(0).max(3_600_000) }).strict()
    .transform(({ latency_ms, ...rest }) => ({ ...rest, latency: latency_ms })),
]);
export function triggersLiveIncident(sample: { error_rate: number; latency: number }) {
  return classifyTelemetrySeverity(sample) !== "HEALTHY";
}
export function canApproveLiveRecovery(incident: { status: string; severity?: string | null }) {
  return incident.severity !== "MINOR" && ["ready", "failed", "recovery_failed"].includes(incident.status);
}
export const liveRecoveryAction = "Run the connected host’s preconfigured local recovery action";
export const recoveryReportSchema = z.object({ incident_id: z.string().uuid(), success: z.boolean() }).strict();