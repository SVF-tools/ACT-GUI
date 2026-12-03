import { useState } from "react";
import type { RunOut } from "../generated/wire";
import { StopButton } from "../shared/ui/StopButton";
import { snapshotUrl } from "./api";
import { useRuns, useStopRun } from "./hooks";
import { METHOD_LABEL, runDomainLabel } from "./labels";
export type RunFilter = "All" | "Fuzzing" | "Verification";
export function filterRuns<T extends Pick<RunOut, "method" | "created_at">>(runs: T[], filter: RunFilter): T[] {
  return runs.filter((r) => filter === "All" || (filter === "Fuzzing" ? r.method === "fuzz" : r.method !== "fuzz"))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// Every run of the selected model, filterable by mode; live updates share the query cache.
export function RunHistory({ modelId, selectedRun, onSelect }: {
  modelId: string; selectedRun: string | null;
  onSelect: (run: RunOut) => void;
}) {
  const runs = useRuns();
  const [filter, setFilter] = useState<RunFilter>("All");
  const all = runs.status === "success" ? runs.data.runs.filter((r) => r.model_id === modelId) : [];
  const mine = filterRuns(all, filter);

  return (
    <>
      <h2>Run history {runs.isSuccess && <small>{all.length}</small>}</h2>
      <p className="note">Every run of this model is recorded. Select one to show its result again; export it from the Records tab.</p>
      <div className="seg" aria-label="Run history filter">
        {(["All", "Fuzzing", "Verification"] as const).map((f) => <button key={f} className={filter === f ? "on" : ""}
          aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      {runs.isPending && <p className="note">Loading run history…</p>}
      {runs.isError && <div className="error">{runs.error.message} <button className="secondary small" onClick={() => void runs.refetch()}>Retry</button></div>}
      <ul className="list">
        {runs.isSuccess && mine.length === 0 && <li className="note">{filter === "All" ? "No runs yet. Start a run from the Run panel." : `No ${filter.toLowerCase()} runs for this model. Choose All to see every method.`}</li>}
        {mine.map((r) => <RunItem key={r.run_id} run={r} active={r.run_id === selectedRun} onSelect={onSelect} />)}
      </ul>
    </>
  );
}

function RunItem({ run, active, onSelect }: {
  run: RunOut; active: boolean; onSelect: (run: RunOut) => void;
}) {
  const stopRun = useStopRun();
  const verdict = run.result?.verdict;
  const live = run.status === "queued" || run.status === "running";
  const diag = run.diagnostics;
  // A reproduction snapshot is offered once a run has ended with an error or with ACT warnings.
  const snapshot = !live && (run.status === "failed" || (diag?.warnings ?? 0) > 0 || (diag?.errors ?? 0) > 0);
  return (
    <li className={live ? "runitem live" : snapshot ? "runitem tools" : "runitem"}>
      <button className={active ? "item active" : "item"} onClick={() => onSelect(run)}>
        <span className="title">{METHOD_LABEL[run.method]}{runDomainLabel(run)}</span>
        <span className="sub mono">{run.run_id}</span>
        <span className="chips">
          <span className={`chip s-${run.status}`}>{run.status}</span>
          {verdict && <span className={`chip v-${verdict}`} title="ACT verdict">{verdict}</span>}
          {run.result && <span className="chip">{run.result.elapsed_s.toFixed(2)}s</span>}
          {run.result?.device && <span className="chip" title="torch device ACT computed on">{run.result.device}</span>}
          {run.matches_native === true && <span className="chip good" title="matches recorded native ACT result">= native</span>}
          {run.matches_native === false && <span className="chip warn" title={`native: ${run.native_reference?.status}`}>≠ native</span>}
          {diag && diag.warnings > 0 && (
            <span className="chip warn" title={(diag.messages ?? []).join("\n")}>{diag.warnings} warning{diag.warnings > 1 ? "s" : ""}</span>
          )}
          {diag && diag.errors > 0 && <span className="chip bad" title="ERROR records in ACT's logs">{diag.errors} log error{diag.errors > 1 ? "s" : ""}</span>}
        </span>
        {run.error && <span className="sub err clamp">{run.error.code}: {run.error.message}</span>}
        {diag?.location && <span className="sub clamp" title={diag.exception ?? undefined}>at {diag.location}</span>}
      </button>
      {live && <StopButton method={run.method} onStop={() => stopRun.mutateAsync(run.run_id)} />}
      {snapshot && (
        <a className="button secondary small snapshot" href={snapshotUrl(run.run_id)} download
          title="Download the parameters, model and instance, engine info, logs and error location to reproduce this run">
          Snapshot
        </a>
      )}
    </li>
  );
}
