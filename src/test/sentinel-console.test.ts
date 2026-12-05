import { describe, expect, it } from "vitest";
import { approveSimulation, geminiModels, healthyMetrics, isHealthy, scenarios, startSimulation, telemetrySchema } from "@/lib/sentinel-console";
import { investigationAttribution } from "@/lib/ai-providers";

describe("Console scenario boundaries", () => {
  it("Payment API Timeout spikes actual chart input latency", () => {
    const test = startSimulation("payment_timeout", 1_700_000_000_000);
    expect(test.samples.at(-1)?.latency).toBe(4200);
    expect(test.samples[0]?.latency).toBe(82);
    expect(test.id).toBe("payment_timeout");
  });
  it("Memory Leak spikes memory chart inputs", () => {
    expect(startSimulation("memory_leak").samples.at(-1)?.memory).toBe(97);
    expect(scenarios.memory_leak.spike.memory).toBeGreaterThan(healthyMetrics.memory);
  });
  it("High Error Rate spikes error rate", () => {
    expect(startSimulation("high_error_rate").samples.at(-1)?.error_rate).toBe(34);
  });
  it("recovery requires completed investigation and explicit human approval", () => {
    const test = startSimulation("memory_leak");
    expect(approveSimulation(test, true)).toBe(test);
    const failed = { ...test, phase: "failed" as const };
    expect(approveSimulation(failed, true)).toBe(failed);
    const ready = { ...test, phase: "ready" as const };
    expect(approveSimulation(ready, false)).toBe(ready);
    const result = approveSimulation(ready, true);
    expect(result.phase).toBe("recovered");
    expect(result.samples.at(-1)).toMatchObject({ cpu: 24, memory: 38, latency: 82, error_rate: 0 });
    expect(test.samples.at(-1)?.memory).toBe(97);
    expect(isHealthy(healthyMetrics)).toBe(true);
  });
  it("accepts real CPU, memory, latency and optional error rate but rejects invalid measurements", () => {
    expect(telemetrySchema.parse({ cpu: 57, memory: 61, latency: 123 })).toEqual({ cpu: 57, memory: 61, latency: 123, error_rate: 0 });
    expect(telemetrySchema.safeParse({ cpu: 101, memory: 61, latency: 123 }).success).toBe(false);
    expect(telemetrySchema.safeParse({ cpu: 57, memory: -1, latency: 123 }).success).toBe(false);
    expect(telemetrySchema.safeParse({ cpu: 57, memory: 61, latency: -1 }).success).toBe(false);
    expect(telemetrySchema.safeParse({ cpu: 57, memory: 61, latency: 123, user_id: "another-account" }).success).toBe(false);
  });
  it("keeps the exact requested primary and fallback models", () => {
    expect(geminiModels).toEqual(["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
  });
  it("attributes Adaption results with the provider and model", () => {
    expect(investigationAttribution("adaption/gemma-4-31b-it")).toBe("Powered by Adaption · gemma-4-31b-it");
    expect(investigationAttribution("gemini-3.5-flash-lite")).toBe("Gemini · gemini-3.5-flash-lite");
  });
});
