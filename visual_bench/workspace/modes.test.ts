import { describe, expect, it } from "vitest";
import { defaultMode, modeForId, modeForMethod, modes, modeUnavailable } from "./modes";

describe("run mode registry", () => {
  it("preserves mode order and the default verification method", () => {
    expect(modes.map((mode) => mode.id)).toEqual(["Fuzzing", "Verification"]);
    expect(defaultMode).toBe("Verification");
  });

  it("opens both verification methods in the same mode", () => {
    expect(modeForMethod("fuzz").id).toBe("Fuzzing");
    expect(modeForMethod("interval").id).toBe("Verification");
    expect(modeForMethod("bab")).toBe(modeForMethod("interval"));
    for (const mode of modes) {
      expect(modeForId(mode.id)).toBe(mode);
      expect(typeof mode.View).toBe("function");
    }
  });

  it("keeps Verification enabled if either verification capability is available", () => {
    const onlyBab = (cap: string) => cap === "verify.bab" ? null : `Missing ${cap}`;
    expect(modeUnavailable("Verification", onlyBab)).toBeNull();
    expect(modeUnavailable("Fuzzing", onlyBab)).toBe("Missing fuzz.actfuzzer");
    expect(modeUnavailable("Verification", (cap) => `Missing ${cap}`)).toContain("verify.bab");
  });
});
