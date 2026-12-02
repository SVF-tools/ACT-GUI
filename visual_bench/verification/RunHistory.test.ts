import { describe, expect, it } from "vitest";
import { filterRuns } from "./RunHistory";

const runs = [
  { model_id: "a", method: "fuzz" as const, created_at: "2026-12-01T10:00:00Z" },
  { model_id: "a", method: "interval" as const, created_at: "2026-12-01T12:00:00Z" },
  { model_id: "a", method: "bab" as const, created_at: "2026-12-01T11:00:00Z" },
];

describe("model run history", () => {
  it("keeps every method and orders the model's runs newest first without mutating the cache", () => {
    expect(filterRuns(runs, "All").map((r) => r.method)).toEqual(["interval", "bab", "fuzz"]);
    expect(runs[0]?.method).toBe("fuzz");
  });

  it("groups both verification methods while preserving fuzzing history", () => {
    expect(filterRuns(runs, "Verification").map((r) => r.method)).toEqual(["interval", "bab"]);
    expect(filterRuns(runs, "Fuzzing").map((r) => r.method)).toEqual(["fuzz"]);
    expect(filterRuns([], "All")).toEqual([]);
  });
});
