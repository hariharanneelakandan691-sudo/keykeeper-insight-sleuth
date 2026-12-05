import { z } from "zod";

export const adaptionModel = "gemma-4-31b-it";
export const aiProviderSchema = z.enum(["adaption", "gemini"]);
export type AiProvider = z.infer<typeof aiProviderSchema>;

export function investigationAttribution(model: string): string {
  if (model.startsWith("adaption/")) return `Powered by Adaption · ${model.slice("adaption/".length)}`;
  if (model) return `Gemini · ${model}`;
  return "ROOT-CAUSE INVESTIGATION";
}
