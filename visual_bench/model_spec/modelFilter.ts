// Model filter by type, verdict and run type. An empty set does not filter
import type { ModelSummary, RunOut } from "../generated/wire";

export type ModelType = "vnnlib" | "torch" | "catalog";
export type RunType = "interval" | "bab" | "fuzz";
export type Verdict = "certified" | "falsified" | "unknown" | "timeout" | "failed" | "running" | "none";
export type ModelFilter = { type: ModelType[]; verdict: Verdict[]; runType: RunType[] };
export type FilterKey = keyof ModelFilter;
export const NO_FILTER: ModelFilter = { type: [], verdict: [], runType: [] };

export const TYPE_OPTIONS: [ModelType, string][] = [["vnnlib", "VNN-LIB"], ["torch", "Image classifier"], ["catalog", "Catalog"]];
export const VERDICT_OPTIONS: [Verdict, string][] = [
  ["certified", "Certified"], ["falsified", "Falsified"], ["unknown", "Unknown"], ["timeout", "Timeout"],
  ["failed", "Failed (no verdict)"], ["running", "Running"], ["none", "Not run"],
];
export const RUN_TYPE_OPTIONS: [RunType, string][] = [["interval", "Verification"], ["bab", "BaB"], ["fuzz", "Fuzzing"]];
export const FILTER_TITLES: Record<FilterKey, string> = { type: "Type", verdict: "Verdict", runType: "Run type" };
const OPTIONS: { [K in FilterKey]: [ModelFilter[K][number], string][] } = {
  type: TYPE_OPTIONS, verdict: VERDICT_OPTIONS, runType: RUN_TYPE_OPTIONS,
};

export function valueLabel(key: FilterKey, value: string): string {
  return (OPTIONS[key] as [string, string][]).find(([v]) => v === value)?.[1] ?? value;
}

// Latest workbench run per run type, else the catalog's recorded native result.
export type Result = { method: string; verdict: Exclude<Verdict, "none">; from: "run" | "recorded" };
const VERDICTS = new Set(["certified", "falsified", "unknown", "timeout"]);
const verdictOf = (v: string): Result["verdict"] =>
  (VERDICTS.has(v.toLowerCase()) ? (v.toLowerCase() as Result["verdict"]) : "failed");

export function latestResults(m: ModelSummary, runs: readonly RunOut[]): Result[] {
  const latest = new Map<string, RunOut>();
  for (const r of runs) {
    if (r.model_id !== m.model_id) continue;
    const seen = latest.get(r.method);
    if (!seen || r.created_at > seen.created_at) latest.set(r.method, r);
  }
  const out: Result[] = [...latest.values()].map((r) => ({
    method: r.method, from: "run",
    verdict: r.status === "queued" || r.status === "running" ? "running"
      : r.status === "failed" || !r.result ? "failed" : verdictOf(r.result.verdict),
  }));
  for (const [method, r] of Object.entries(m.native)) {
    if (!latest.has(method)) out.push({ method, verdict: verdictOf(r.status), from: "recorded" });
  }
  const order = ["interval", "bab", "fuzz"];
  return out.sort((a, b) => (order.indexOf(a.method) + 1 || 9) - (order.indexOf(b.method) + 1 || 9));
}

// Run type narrows the results the verdict must match; "Not run" matches a model with none.
export function matchesFilter(m: ModelSummary, runs: readonly RunOut[], f: ModelFilter): boolean {
  if (f.type.length > 0 && !f.type.includes(m.source ?? "catalog")) return false;
  const rs = latestResults(m, runs).filter((r) => f.runType.length === 0 || (f.runType as string[]).includes(r.method));
  if (f.verdict.length === 0) return f.runType.length === 0 || rs.length > 0;
  return (f.verdict.includes("none") && rs.length === 0) || rs.some((r) => f.verdict.includes(r.verdict));
}

export function toggle(f: ModelFilter, key: FilterKey, value: string): ModelFilter {
  const values = f[key] as string[];
  return { ...f, [key]: values.includes(value) ? values.filter((v) => v !== value) : [...values, value] };
}

// Selected [filter, value] pairs in display order
export function selected(f: ModelFilter): [FilterKey, string][] {
  return (Object.keys(OPTIONS) as FilterKey[]).flatMap((key) => (OPTIONS[key] as [string, string][])
    .filter(([v]) => (f[key] as string[]).includes(v)).map(([v]): [FilterKey, string] => [key, v]));
}

// Values present among these models. Filter uses these as tags
export function available(models: readonly ModelSummary[], runs: readonly RunOut[]): ModelFilter {
  const seen = new Set<string>();
  for (const m of models) {
    const rs = latestResults(m, runs);
    seen.add(`type:${m.source ?? "catalog"}`);
    if (rs.length === 0) seen.add("verdict:none");
    for (const r of rs) seen.add(`verdict:${r.verdict}`).add(`runType:${r.method}`);
  }
  const keep = <T extends string>(key: FilterKey, opts: [T, string][]) =>
    opts.map(([v]) => v).filter((v) => seen.has(`${key}:${v}`));
  return {
    type: keep("type", TYPE_OPTIONS), verdict: keep("verdict", VERDICT_OPTIONS), runType: keep("runType", RUN_TYPE_OPTIONS),
  };
}

// The selected values that apply in a scope.
export const within = (f: ModelFilter, scope: ModelFilter): ModelFilter => ({
  type: f.type.filter((v) => scope.type.includes(v)),
  verdict: f.verdict.filter((v) => scope.verdict.includes(v)),
  runType: f.runType.filter((v) => scope.runType.includes(v)),
});

export type ModelQuery = { text: string; facets: ModelFilter };
export const NO_QUERY: ModelQuery = { text: "", facets: NO_FILTER };

export const activeCount = (f: ModelFilter): number => f.type.length + f.verdict.length + f.runType.length;
