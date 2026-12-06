import { useEffect, useRef, useState } from "react";
import { fmt, indexRanges } from "../shared/wire";
import type { ModelSummary, RunOut } from "../generated/wire";
import {
  activeCount, available, FILTER_TITLES, latestResults, matchesFilter, NO_FILTER, RUN_TYPE_OPTIONS, selected, toggle,
  TYPE_OPTIONS, valueLabel, VERDICT_OPTIONS, within, type FilterKey, type ModelFilter, type ModelQuery, type Result,
} from "./modelFilter";
import type { UseQueryResult } from "@tanstack/react-query";
import { builtWithLabel, missingSourcesLabel } from "./RebuildNotice";
import { batchRows, fileStem, rowCount } from "./hooks";

const SHORT: Record<string, string> = { interval: "verify", bab: "BaB", fuzz: "fuzz" };
const VERDICT: Record<Result["verdict"], string> = {
  certified: "certified", falsified: "falsified", unknown: "unknown", timeout: "timeout", failed: "no verdict", running: "running",
};

const matchesText = (m: ModelSummary, needle: string) => !needle
  || [m.model_id, m.title, m.description, JSON.stringify(m.params)].join(" ").toLowerCase().includes(needle);

// Examples (catalog networks) or Library (built models, newest first), searchable and filterable.
export function ModelList({ models, library, runs, current, onSelect, query, onQuery }: {
  models: UseQueryResult<ModelSummary[]>; library: boolean; runs: readonly RunOut[]; current: string | null;
  onSelect: (id: string) => void; query: ModelQuery; onQuery: (q: ModelQuery) => void;
}) {
  if (models.status === "pending") return <p className="note catalogpad">Loading models…</p>;
  if (models.status === "error") return <div className="catalogpad"><div className="error">{models.error.message}</div></div>;
  const all = models.data.filter((m) => ((m.source ?? "catalog") !== "catalog") === library);
  if (library) all.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  if (all.length === 0) return <p className="note catalogpad">{library ? "No models yet. Use Build." : "No example networks."}</p>;
  // Tags come from the models in scope; selections out of scope are kept but not applied.
  const scope = available(all, runs);
  const facets = within(query.facets, scope);
  const needle = query.text.trim().toLowerCase();
  const shown = all.filter((m) => matchesFilter(m, runs, facets) && matchesText(m, needle));
  return (
    <div className="catalog">
      <div className="listhead">
        <FilterBar scope={scope} facets={facets} query={query} onQuery={onQuery} />
        <span className="note" aria-live="polite">
          {shown.length < all.length ? `${shown.length} of ${all.length} models` : `${all.length} models`}</span>
      </div>
      {shown.length === 0 ? <p className="note">No models match. Clear the filter to see all.</p> : (
        <ul className="list">
          {shown.map((m) => (
            <li key={m.model_id}>
              <ModelItem m={m} results={latestResults(m, runs)} active={m.model_id === current} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ModelItem({ m, results, active, onSelect }: {
  m: ModelSummary; results: Result[]; active: boolean; onSelect: (id: string) => void;
}) {
  return (
    <button className={active ? "item active" : "item"} onClick={() => onSelect(m.model_id)}>
      <span className="title">{m.title ?? m.model_id}</span>
      {m.title && <span className="sub mono">{m.model_id}</span>}
      <span className="sub clamp" title={m.description}>{m.description}</span>
      <span className="chips">
        {m.source && m.source !== "catalog" && <span className="chip">{m.source === "torch" ? "image" : "vnn-lib"}</span>}
        {m.source === "torch" && <TorchChips p={m.params ?? {}} />}
        {m.source === "vnnlib" && typeof m.params?.batch === "number" && (
          <span className="chip" title={`properties ${String(m.params.vnnlibs).split(",").map(fileStem).join(", ")}`}>
            batch {m.params.batch}</span>)}
        {m.source === "vnnlib" && <QueriesChip p={m.params ?? {}} />}
        <EngineChip m={m} />
        {results.map((r) => (
          <span key={r.method} className={`chip ${r.verdict === "failed" ? "bad" : `v-${r.verdict}`}`}
            title={r.from === "run" ? "latest run on this workbench" : "recorded native ACT result"}>
            {SHORT[r.method] ?? r.method}: {VERDICT[r.verdict]}</span>
        ))}
      </span>
    </button>
  );
}

function FilterBar({ scope, facets, query, onQuery }: {
  scope: ModelFilter; facets: ModelFilter; query: ModelQuery; onQuery: (q: ModelQuery) => void;
}) {
  const setFacets = (f: ModelFilter) => onQuery({ ...query, facets: f });
  const chosen = selected(facets);
  return (
    <>
      <div className="searchrow">
        <input type="search" value={query.text} onChange={(e) => onQuery({ ...query, text: e.target.value })}
          placeholder="ID, title or source settings" aria-label="Filter models" />
        <FilterPopover value={facets} scope={scope} onToggle={(k, v) => setFacets(toggle(query.facets, k, v))}
          onClear={() => setFacets(NO_FILTER)} />
      </div>
      {chosen.length > 0 && <ActiveFilters chosen={chosen} onRemove={(k, v) => setFacets(toggle(query.facets, k, v))}
        onClear={() => setFacets(NO_FILTER)} />}
    </>
  );
}

// The selected filter values as removable chips, then Clear all.
function ActiveFilters({ chosen, onRemove, onClear }: {
  chosen: [FilterKey, string][]; onRemove: (key: FilterKey, v: string) => void; onClear: () => void;
}) {
  return (
    <div className="activefilters" aria-label="active filters">
      {chosen.map(([key, v]) => (
        <button key={`${key}-${v}`} type="button" className="chip activechip"
          aria-label={`Remove filter ${FILTER_TITLES[key]}: ${valueLabel(key, v)}`} onClick={() => onRemove(key, v)}>
          {valueLabel(key, v)}<span aria-hidden="true">×</span>
        </button>
      ))}
      <button type="button" className="linkbtn" onClick={onClear}>Clear all</button>
    </div>
  );
}

// Filter icon and its popover: toggle chips per filter (from the ui_options prototype).
function FilterPopover({ value, scope, onToggle, onClear }: {
  value: ModelFilter; scope: ModelFilter; onToggle: (key: FilterKey, v: string) => void; onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  const n = activeCount(value);
  const group = (key: FilterKey, all: [string, string][]) => {
    const options = all.filter(([v]) => (scope[key] as string[]).includes(v));
    return options.length > 1 && (
    <div className="fgroup" role="group" aria-label={FILTER_TITLES[key]}>
      <span className="ftitle">{FILTER_TITLES[key]}</span>
      <div className="chips">
        {options.map(([v, label]) => {
          const on = (value[key] as string[]).includes(v);
          return (
            <button key={v} type="button" className={on ? "chip on" : "chip"} aria-pressed={on}
              onClick={() => onToggle(key, v)}>{on && <span aria-hidden="true">✓ </span>}{label}</button>
          );
        })}
      </div>
    </div>
  );
  };
  const label = n > 0 ? `Filter models, ${n} selected` : "Filter models";
  return (
    <div ref={ref}>
      <button type="button" className={n > 0 ? "filterbtn active" : "filterbtn"} title={label} aria-label={label}
        aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M6 10h8M9 15h2" /></svg>
        {n > 0 && <span className="filterbadge" aria-hidden="true">{n}</span>}
      </button>
      {open && (
        <div className="filterpop" role="dialog" aria-label="Filter models">
          {group("type", TYPE_OPTIONS)}
          {group("verdict", VERDICT_OPTIONS)}
          {group("runType", RUN_TYPE_OPTIONS)}
          <div className="popfoot">
            <button type="button" className="secondary" disabled={n === 0} onClick={onClear}>Clear all</button>
            <button type="button" className="primary" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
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
