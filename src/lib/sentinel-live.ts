import { z } from "zod";
import { telemetrySchema } from "./sentinel-console";
import type { Database } from "@/integrations/supabase/types";

export const livePollInterval = 2000;
export type LiveIncident = Database["public"]["Tables"]["sentinel_live_incidents"]["Row"];
export const liveTelemetrySchema = z.union([
  telemetrySchema,
  telemetrySchema.omit({ latency: true }).extend({ latency_ms: z.number().finite().min(0).max(3_600_000) }).strict()
    .transform(({ latency_ms, ...rest }) => ({ ...rest, latency: latency_ms })),
]);
export function triggersLiveIncident(sample: { error_rate: number; latency: number }) {
  return sample.error_rate > 20 || sample.latency > 1000;
}
export function canApproveLiveRecovery(incident: Pick<LiveIncident, "status" | "model">) {
  return (incident.status === "ready" || incident.status === "recovery_failed") && Boolean(incident.model);
}
export const recoveryReportSchema = z.object({ incident_id: z.string().uuid(), success: z.boolean() }).strict();