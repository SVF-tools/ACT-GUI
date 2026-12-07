import { describe, expect, it } from "vitest";
import type { ModelSummary, RunOut } from "../generated/wire";
import {
  activeCount, available, latestResults, matchesFilter, NO_FILTER, selected, toggle, valueLabel, type ModelFilter,
} from "./modelFilter";

const model = (model_id: string, source: ModelSummary["source"], native: Record<string, string> = {}): ModelSummary => ({
  model_id, source, description: model_id, act_path: `${model_id}.json`, sha256: "0".repeat(64), methods: ["interval", "bab", "fuzz"],
  native: Object.fromEntries(Object.entries(native).map(([method, status]) => [method, { status, elapsed_s: 0.1, nodes: null }])),
});

const run = (model_id: string, method: RunOut["method"], created_at: string, status: RunOut["status"],
  verdict?: NonNullable<RunOut["result"]>["verdict"]): RunOut => ({
  run_id: `${model_id}-${method}-${created_at}`, model_id, method, created_at, status, act_commit: null, client_request_id: null,
  domain: null, error: null, started_at: null, finished_at: null, last_seq: 0, matches_native: null, model_sha256: "0".repeat(64),
  native_reference: null, time_budget_s: 30,
  result: verdict ? { verdict, act_status: verdict.toUpperCase(), bab_summary: null, counterexample: null, elapsed_s: 0.1, metadata: {} } : null,
});

const MODELS = [
  model("cat", "catalog", { interval: "UNKNOWN", bab: "CERTIFIED" }),
  model("vnn", "vnnlib"),
  model("img", "torch"),
  model("idle", "vnnlib"),
];
const RUNS = [
  run("vnn", "interval", "2026-12-02T10:00:00Z", "completed", "unknown"),
  run("vnn", "interval", "2026-12-02T10:01:00Z", "completed", "falsified"),
  run("vnn", "fuzz", "2026-12-02T10:02:00Z", "failed"),
  run("img", "bab", "2026-12-02T10:03:00Z", "running"),
  run("cat", "interval", "2026-12-02T10:04:00Z", "completed", "certified"),
];
const ids = (f: Partial<ModelFilter>) => MODELS.filter((m) => matchesFilter(m, RUNS, { ...NO_FILTER, ...f })).map((m) => m.model_id);

describe("latestResults", () => {
  it("takes each run type's latest run, else the catalog's recorded result, in run type order", () => {
    expect(latestResults(MODELS[1]!, RUNS)).toEqual([
      { method: "interval", verdict: "falsified", from: "run" }, { method: "fuzz", verdict: "failed", from: "run" }]);
    expect(latestResults(MODELS[0]!, RUNS)).toEqual([
      { method: "interval", verdict: "certified", from: "run" }, { method: "bab", verdict: "certified", from: "recorded" }]);
    expect(latestResults(MODELS[3]!, RUNS)).toEqual([]);
  });

  it("orders runs by creation time, not by list position", () => {
    const runs = [run("vnn", "bab", "2026-12-02T11:00:00Z", "completed", "certified"),
      run("vnn", "bab", "2026-12-02T10:00:00Z", "completed", "timeout")];
    expect(latestResults(MODELS[1]!, runs)).toEqual([{ method: "bab", verdict: "certified", from: "run" }]);
  });

  it("reads queued runs as running, and failed runs, missing results or ACT errors as no verdict", () => {
    const verdicts = (r: RunOut) => latestResults(MODELS[3]!, [r]).map((x) => x.verdict);
    expect(verdicts(run("idle", "interval", "2026-12-02T10:00:00Z", "queued"))).toEqual(["running"]);
    expect(verdicts(run("idle", "interval", "2026-12-02T10:00:00Z", "failed"))).toEqual(["failed"]);
    expect(verdicts(run("idle", "interval", "2026-12-02T10:00:00Z", "completed"))).toEqual(["failed"]);
    expect(verdicts(run("idle", "interval", "2026-12-02T10:00:00Z", "completed", "error"))).toEqual(["failed"]);
  });
});

describe("matchesFilter", () => {
  it("lists every model when no filter is set", () => {
    expect(ids({})).toEqual(["cat", "vnn", "img", "idle"]);
  });

  it("matches any selected type, and treats a model without a source as an example", () => {
    expect(ids({ type: ["vnnlib"] })).toEqual(["vnn", "idle"]);
    expect(ids({ type: ["vnnlib", "torch"] })).toEqual(["vnn", "img", "idle"]);
    expect(ids({ type: ["catalog"] })).toEqual(["cat"]);
    expect(matchesFilter(model("old", undefined), [], { ...NO_FILTER, type: ["catalog"] })).toBe(true);
    expect(valueLabel("type", "catalog")).toBe("Example");
  });

  it("matches current verdicts only; Not run matches a model without results", () => {
    expect(ids({ verdict: ["unknown"] })).toEqual([]);
    expect(ids({ verdict: ["falsified"] })).toEqual(["vnn"]);
    expect(ids({ verdict: ["failed"] })).toEqual(["vnn"]);
    expect(ids({ verdict: ["running"] })).toEqual(["img"]);
    expect(ids({ verdict: ["certified", "none"] })).toEqual(["cat", "idle"]);
  });

  it("narrows verdicts to the selected run types and combines filters", () => {
    expect(ids({ runType: ["bab"] })).toEqual(["cat", "img"]);
    expect(ids({ runType: ["bab"], verdict: ["certified"] })).toEqual(["cat"]);
    expect(ids({ runType: ["bab"], verdict: ["none"] })).toEqual(["vnn", "idle"]);
    expect(ids({ runType: ["bab"], verdict: ["none"], type: ["torch"] })).toEqual([]);
    expect(ids({ verdict: ["falsified", "running"], type: ["torch"] })).toEqual(["img"]);
  });
});

describe("toggle", () => {
  it("adds a value, removes it on a second toggle, and lists selections in display order", () => {
    const one = toggle(NO_FILTER, "verdict", "certified");
    expect(one.verdict).toEqual(["certified"]);
    expect(toggle(one, "verdict", "certified")).toEqual(NO_FILTER);
    const f = toggle(toggle(toggle(NO_FILTER, "runType", "bab"), "verdict", "unknown"), "verdict", "certified");
    expect(selected(f)).toEqual([["verdict", "certified"], ["verdict", "unknown"], ["runType", "bab"]]);
    expect(activeCount(f)).toBe(3);
    expect(selected(toggle(f, "type", "torch"))[0]).toEqual(["type", "torch"]);
    expect(activeCount(NO_FILTER)).toBe(0);
  });
});

describe("available", () => {
  it("offers only the values present in the listed models", () => {
    expect(available(MODELS.slice(1), RUNS)).toEqual({
      type: ["vnnlib", "torch"], verdict: ["falsified", "failed", "running", "none"], runType: ["interval", "bab", "fuzz"],
    });
    expect(available(MODELS.slice(0, 1), RUNS).type).toEqual(["catalog"]);
  });
});

describe("valueLabel", () => {
  it("uses the option's label and falls back to the value", () => {
    expect(valueLabel("runType", "interval")).toBe("Verification");
    expect(valueLabel("verdict", "failed")).toBe("Failed (no verdict)");
    expect(valueLabel("verdict", "other")).toBe("other");
  });
});
