export const recoveryActions = ["restart_service", "scale_worker", "clear_cache"] as const;
export type RecoveryAction = (typeof recoveryActions)[number];
export type DemoStage = "empty" | "detected" | "investigated" | "approved" | "verified";
export function isRecoveryAction(value: string): value is RecoveryAction {
  return recoveryActions.some((action) => action === value);
}
export function advanceDemo(stage: DemoStage, command: "trigger" | "investigate" | "approve" | "verify", action?: string): DemoStage {
  if (command === "trigger" && stage === "empty") return "detected";
  if (command === "investigate" && stage === "detected") return "investigated";
  if (command === "approve" && stage === "investigated" && action && isRecoveryAction(action)) return "approved";
  if (command === "verify" && stage === "approved") return "verified";
  return stage;
}