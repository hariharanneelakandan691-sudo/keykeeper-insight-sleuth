import { z } from "zod";

export const geminiModels = ["gemini-3.5-flash-lite", "gemini-3.8-flash"] as const;
export const telemetrySchema = z.object({
  cpu: z.number().finite().min(0).max(100),
  memory: z.number().finite().min(0).max(100),
  latency: z.number().finite().min(0).max(3_600_000),
  error_rate: z.number().finite().min(0).max(100).default(0),
}).strict();
export type MetricSample = z.infer<typeof telemetrySchema> & { created_at: string };
export const scenarioIds = ["payment_timeout", "memory_leak", "high_error_rate"] as const;
export type ScenarioId = typeof scenarioIds[number];
export const scenarios: Record<ScenarioId, { label: string; service: string; action: string; spike: z.infer<typeof telemetrySchema> }> = {
  payment_timeout: { label: "Payment API Timeout", service: "sample-payment-api", action: "restart_service", spike: { cpu: 72, memory: 48, latency: 4200, error_rate: 18 } },
  memory_leak: { label: "Memory Leak", service: "sample-worker", action: "restart_service", spike: { cpu: 88, memory: 97, latency: 1400, error_rate: 6 } },
  high_error_rate: { label: "High Error Rate", service: "sample-api", action: "clear_cache", spike: { cpu: 91, memory: 62, latency: 1800, error_rate: 34 } },
};
export const healthyMetrics = { cpu: 24, memory: 38, latency: 82, error_rate: 0 };
export type Simulation = { id: ScenarioId; samples: MetricSample[]; phase: "investigating" | "failed" | "ready" | "recovered"; diagnosis: string; model: string };
export function startSimulation(id: ScenarioId, now = Date.now()): Simulation {
  return { id, phase: "investigating", diagnosis: "", model: "", samples: Array.from({ length: 12 }, (_, i) => ({
    ...(i < 6 ? healthyMetrics : scenarios[id].spike), created_at: new Date(now - (11 - i) * 5000).toISOString(),
  })) };
}
export function approveSimulation(simulation: Simulation, humanApproved: boolean, now = Date.now()): Simulation {
  if (!humanApproved || simulation.phase !== "ready") return simulation;
  return { ...simulation, phase: "recovered", samples: [...simulation.samples, ...Array.from({ length: 5 }, (_, i) => ({ ...healthyMetrics, created_at: new Date(now + i * 5000).toISOString() }))] };
}
export type TelemetrySeverity = "MAJOR" | "MINOR" | "HEALTHY";
export function classifyTelemetrySeverity(sample: Pick<z.infer<typeof telemetrySchema>, "error_rate" | "latency">): TelemetrySeverity {
  if (sample.error_rate >= 50) return "MAJOR";
  if (sample.latency >= 800) return "MINOR";
  return "HEALTHY";
}
export function isHealthy(sample: z.infer<typeof telemetrySchema>): boolean {
  return classifyTelemetrySeverity(sample) === "HEALTHY";
}
