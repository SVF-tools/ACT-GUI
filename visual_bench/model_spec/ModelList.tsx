import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { fmt, indexRanges } from "../shared/wire";
import type { ModelSummary } from "../generated/wire";
import type { UseQueryResult } from "@tanstack/react-query";
import { builtWithLabel, missingSourcesLabel } from "./RebuildNotice";
import { batchRows, fileStem, rowCount } from "./hooks";

export function ModelList({ models, selected, onSelect }: {
  models: UseQueryResult<ModelSummary[]>; selected: string | null; onSelect: (id: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const loaded = models.data?.filter((m) => (m.source ?? "catalog") !== "catalog")
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")) ?? [];
  const needle = filter.trim().toLowerCase();
  const groups: [string, ModelSummary[]][] = models.status === "success"
    ? [["Examples", models.data.filter((m) => (m.source ?? "catalog") === "catalog")],
       ["Loaded", loaded.filter((m) => !needle || [m.model_id, m.title, m.description, JSON.stringify(m.params)].join(" ").toLowerCase().includes(needle))]]
    : [];
  return (
    <section className="panel">
      <h2>Models</h2>
      {models.isPending && <p className="note">Loading models…</p>}
      {models.status === "error" && <div className="error">{models.error.message}</div>}
      {groups.filter(([title, ms]) => ms.length > 0 || (title === "Loaded" && loaded.length > 0)).map(([title, ms]) => (
        <div key={title} className="modelgroup">
          {groups.length > 1 && <h3 className="grouptitle">{title} <small>{ms.length}</small></h3>}
          {title === "Examples" && <p className="note">ACT example networks</p>}
          {title === "Loaded" && loaded.length > 8 && <label className="model-filter">Filter loaded models
            <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="ID, title or source settings" />
          </label>}
          {ms.length === 0 && <p className="note">No models match. Clear the filter to see all loaded models.</p>}
          <ScrollList>
            {ms.map((m) => (
              <li key={m.model_id}>
                <button className={m.model_id === selected ? "item active" : "item"} onClick={() => onSelect(m.model_id)}>
                  <span className="title">{m.title ?? m.model_id}</span>
                  {m.title && <span className="sub mono">{m.model_id}</span>}
                  <span className="sub clamp" title={m.description}>{m.description}</span>
                  <span className="chips">
                    {m.source && m.source !== "catalog" && <span className="chip">{m.source === "torch" ? "image" : "vnn-lib"}</span>}
                    {m.source === "torch" && <TorchChips p={m.params ?? {}} />}
                    {m.source === "vnnlib" && typeof m.params?.batch === "number" && (
                      <span className="chip" title={`properties ${String(m.params.vnnlibs).split(",").map(fileStem).join(", ")}`}>batch {m.params.batch}</span>)}
                    {m.source === "vnnlib" && <QueriesChip p={m.params ?? {}} />}
                    <EngineChip m={m} />
                  </span>
                </button>
              </li>
            ))}
          </ScrollList>
        </div>
      ))}
    </section>
  );
}

// Shows the first VISIBLE items plus a PEEK of the next one (the cue that the group scrolls); items vary in height, so measure.
const VISIBLE = 3;
const PEEK = 28;
function ScrollList({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const ul = ref.current;
    if (!ul) return;
    const fit = () => {
      const last = ul.children[VISIBLE - 1] as HTMLElement | undefined;
      ul.style.maxHeight = ul.children.length > VISIBLE && last
        ? `${last.offsetTop - ul.offsetTop + last.offsetHeight + PEEK}px`
        : "";
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(ul);
    return () => ro.disconnect();
  });
  return <ul ref={ref} className="list scrolllist">{children}</ul>;
}

// Built models whose net the active ACT engine fails to load (once rebuilt, selecting one opens the rebuild; without
// their VNN-LIB files they cannot be rebuilt), or that came from another ACT commit and are not tried yet.
function EngineChip({ m }: { m: ModelSummary }) {
  const built = `built on ${builtWithLabel(m.built_with)}`;
  if (m.engine_check === "load_failed" && m.rebuilt_as) {
    return <span className="chip" title={`${built}; the active ACT engine cannot load it, so selecting it opens its rebuild ${m.rebuilt_as}`}>rebuilt</span>;
  }
  if (m.engine_check === "load_failed" && m.missing_sources?.length) {
    return <span className="chip bad" title={`${built}; the active ACT engine cannot load it, and its source ${missingSourcesLabel(m.missing_sources)} ${m.missing_sources.length === 1 ? "is" : "are"} no longer in the VNN-LIB library, so it cannot be rebuilt`}>cannot rebuild</span>;
  }
  if (m.engine_check === "load_failed") {
    return <span className="chip bad" title={`${built}; the active ACT engine cannot load it. Select it to rebuild.`}>needs rebuild</span>;
  }
  if (m.engine_check === "unchecked" && m.built_with) {
    return <span className="chip warn" title={`${built}; not yet loaded on the active engine`}>ACT {m.built_with.commit?.slice(0, 8)}</span>;
  }
  return null;
}

// Models built with every query of a property as an INPUT row (query_rows): how many rows the verdict covers.
function QueriesChip({ p }: { p: Record<string, unknown> }) {
  const rows = typeof p.query_rows === "number" ? p.query_rows : 0;
  if (rows <= (typeof p.batch === "number" ? p.batch : 1)) return null;
  const labels = batchRows(p)?.labels ?? [];
  return <span className="chip" title={`one input row per query: ${labels.slice(0, 12).join(", ")}${labels.length > 12 ? ", …" : ""}`}>
    {rowCount(rows, "query")}</span>;
}

function TorchChips({ p }: { p: Record<string, unknown> }) {
  const eps = typeof p.eps === "number" ? p.eps : null;
  const wrong = typeof p.label === "number" && typeof p.predicted === "number" && p.label !== p.predicted;
  const missed = typeof p.misclassified === "number" ? p.misclassified : 0;
  return (
    <>
      {typeof p.batch === "number"
        ? <span className="chip" title={`test images ${indexRanges(String(p.indices).split(",").map(Number))}`}>batch {p.batch}</span>
        : <span className="chip">#{String(p.index)}</span>}
      {missed > 0 && <span className="chip warn" title="clean images the model already misclassifies">{missed} misclassified</span>}
      {eps !== null && <span className="chip">ε {fmt(eps, 4)}</span>}
      {wrong && <span className="chip warn" title={`clean image predicted ${String(p.predicted)}, label ${String(p.label)}`}>misclassified</span>}
    </>
  );
}
