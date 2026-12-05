import { describe, expect, it } from "vitest";
import { advanceDemo, isRecoveryAction, recoveryActions } from "@/lib/sentinel-demo";
describe("Sentinel recovery boundaries", () => {
  it("allows only restart_service, scale_worker, and clear_cache", () => {
    expect(recoveryActions).toEqual(["restart_service", "scale_worker", "clear_cache"]);
    expect(isRecoveryAction("restart_service")).toBe(true);
    expect(isRecoveryAction("scale_worker")).toBe(true);
    expect(isRecoveryAction("clear_cache")).toBe(true);
    expect(isRecoveryAction("rm -rf /")).toBe(false);
    expect(advanceDemo("investigated", "approve", "run_shell")).toBe("investigated");
  });
  it("requires human approval before recovery can be verified", () => {
    expect(advanceDemo("detected", "verify")).toBe("detected");
    expect(advanceDemo("investigated", "verify")).toBe("investigated");
    expect(advanceDemo("investigated", "approve", "restart_service")).toBe("approved");
    expect(advanceDemo("approved", "verify")).toBe("verified");
  });
  it("requires investigation before an allowlisted recovery can be approved", () => {
    expect(advanceDemo("empty", "approve", "restart_service")).toBe("empty");
    expect(advanceDemo("detected", "approve", "restart_service")).toBe("detected");
    expect(advanceDemo("detected", "investigate")).toBe("investigated");
  });
});