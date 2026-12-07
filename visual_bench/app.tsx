// Composition root: selection and props connect otherwise independent feature slices.
import { useEffect, useReducer, useRef, useState } from "react";
import type { RunOut } from "./generated/wire";
import { AssistantView } from "./assistant/AssistantView";
import { ModelGraph } from "./model_spec/ModelGraph";
import { LoadPanel } from "./model_spec/LoadPanel";
import { ModelList } from "./model_spec/ModelList";
import { NO_QUERY } from "./model_spec/modelFilter";
import { SpecPanel } from "./model_spec/SpecPanel";
import { RebuildNotice } from "./model_spec/RebuildNotice";
import { ApiError } from "./shared/http";
import { useModels, useModel } from "./model_spec/hooks";
import { RecordsView } from "./records/RecordsView";
import { RunsPanel } from "./verification/RunsPanel";
import { RunHistory } from "./verification/RunHistory";
import { useLiveRuns, useRun, useRuns } from "./verification/hooks";
import { EngineBadge } from "./engine/EngineBadge";
import { EngineView } from "./engine/EngineView";
import { useCapabilities } from "./engine/hooks";
import { GurobiBadge } from "./engine/GurobiBadge";
import { FuzzSettings } from "./fuzzing/FuzzSettings";
import { useFuzzConfiguration } from "./fuzzing/hooks";
import { useBabConfiguration, useVerifyConfiguration } from "./verification/hooks";
import type { Domain } from "./verification/RunsPanel";
import { initialSelection, selectionReducer } from "./workspace/selection";
import { modes, defaultMode, modeForId, modeForMethod, modeUnavailable, type Method, type ModeId } from "./workspace/modes";
import { ContextBar } from "./workspace/layout";
import { ThemeToggle } from "./workspace/theme";
import { Tour } from "./workspace/tour";
import { PresenceBar } from "./workspace/Presence";
import { markTourDone, tourPending } from "./workspace/tourSteps";
import { Empty } from "./shared/ui/Empty";
import { usePropagation } from "./analysis/hooks";
import { PropagationProvider } from "./analysis/PropagationContext";
import { PropagationInspector } from "./analysis/PropagationView";
import { useBabTree } from "./bab/hooks";

const TABS = ["Neuron", "Engine", "Records", "Assistant"] as const;
type Tab = (typeof TABS)[number];
const SIDE_TABS = ["Build", "Examples", "Library"] as const;
export function App() {
  const [sel, dispatch] = useReducer(selectionReducer, initialSelection);
  const [mode, setMode] = useState<ModeId>(defaultMode);
  const [verificationMethod, setVerificationMethod] = useState<"interval" | "bab">("interval");
  const [notice, setNotice] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [budget, setBudget] = useState(30);
  const selectedModel = useRef(sel.modelId);
  const startingModel = useRef<string | null>(null);
  selectedModel.current = sel.modelId;
  const [tab, setTab] = useState<Tab>("Engine");
  const [side, setSide] = useState<(typeof SIDE_TABS)[number]>("Build");
  const [modelQuery, setModelQuery] = useState(NO_QUERY);
  const [touring, setTouring] = useState(tourPending);
  const models = useModels();
  const current = models.status === "success" ? models.data.find((m) => m.model_id === sel.modelId) ?? null : null;
  // A built model the active ACT cannot load opens as its rebuild there (effect below), without loading its own net.
  const rebuiltAs = current?.engine_check === "load_failed" ? current.rebuilt_as ?? null : null;
  const model = useModel(rebuiltAs === null ? sel.modelId : null);
  const fuzz = useFuzzConfiguration();
  const verify = useVerifyConfiguration();
  const bab = useBabConfiguration();
  const [domain, setDomain] = useState<Domain>("interval");
  const selectedRun = useRun(sel.runId);
  const runs = useRuns();
  const method: Method = mode === "Fuzzing" ? "fuzz" : verificationMethod;
  const shownRunId = selectedRun.data && modeForMethod(selectedRun.data.method).id !== mode ? null : sel.runId;
  const shownMethod = shownRunId ? selectedRun.data?.method ?? method : method;
  const viewSelection = { ...sel, runId: shownRunId };
  const activeMode = modeForId(mode);
  // Neuron inspection belongs to a selected verification or BaB run: hidden for fuzzing and before any run.
  const tabs = TABS.filter((t) => t !== "Neuron" || (mode !== "Fuzzing" && sel.runId !== null));
  const shownTab: Tab = tabs.includes(tab) ? tab : "Engine";
  const propagation = usePropagation(shownMethod === "interval" ? shownRunId : null);
  const babTree = useBabTree(shownMethod === "bab" ? shownRunId : null, 0);
  // A recorded BaB tree, like a propagation inspection, takes the wide center column instead of the network graph.
  const inspecting = (shownMethod === "interval" && (propagation.data?.availability === "available" || propagation.data?.availability === "pending"))
    || (shownMethod === "bab" && babTree.data?.availability === "available");
  const lacks = useCapabilities();
  // After an ACT switch, leave a mode the new checkout cannot run.
  const fallbackMode = modeUnavailable(mode, lacks) ? modes.find((m) => !modeUnavailable(m.id, lacks))?.id : undefined;
  useEffect(() => { if (fallbackMode) setMode(fallbackMode); }, [fallbackMode]);
  const fallbackMethod = lacks(`verify.${verificationMethod}`) === null ? null
    : (["interval", "bab"] as const).find((m) => lacks(`verify.${m}`) === null);
  useEffect(() => { if (fallbackMethod) setVerificationMethod(fallbackMethod); }, [fallbackMethod]);
  useLiveRuns();
  useEffect(() => { setStartError(null); }, [sel.modelId]);
  const replaced = current?.model_id ?? null;
  useEffect(() => {
    if (rebuiltAs === null || replaced === null) return;
    dispatch({ type: "selectModel", modelId: rebuiltAs });
    setNotice(`Rebuilt as ${rebuiltAs}: opened in place of ${replaced}, which the active ACT cannot load.`);
  }, [replaced, rebuiltAs]);
  useEffect(() => {
    if (!notice?.startsWith("Rebuilt as ")) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const chooseMethod = (next: Method, nextDomain?: Domain) => {
    setMode(modeForMethod(next).id);
    if (next !== "fuzz") setVerificationMethod(next);
    if (nextDomain) setDomain(nextDomain);
  };
  const selectRun = (run: RunOut) => {
    chooseMethod(run.method, run.domain ?? undefined);
    dispatch({ type: "selectRun", runId: run.run_id, modelId: run.model_id });
  };

  const selectModel = (id: string) => dispatch({ type: "selectModel", modelId: id });

  return (
    <div className={`shell${inspecting ? " propagation-open" : ""}`}>
      <header className="topbar">
        <div className="brand">
          <span className="logo">ACT</span>
          <span>GUI Workbench</span>
        </div>
        <ContextBar sel={sel} />
        <EngineBadge />
        <GurobiBadge onOpen={() => setTab("Engine")} />
        <button type="button" className="themetoggle" data-tour="guide" title="Show the guided tour"
          onClick={() => { setSide("Build"); setTouring(true); }}>? Guide</button>
        <ThemeToggle />
      </header>
      {touring && <Tour modelReady={model.status === "success"} onClose={() => { markTourDone(); setTouring(false); }} />}
      <aside className="sidebar">
        <nav className="tabs" role="tablist" aria-label="models" data-tour="models">
          {SIDE_TABS.map((t) => (
            <button key={t} role="tab" aria-selected={side === t} className={side === t ? "tab active" : "tab"}
              onClick={() => setSide(t)}>{t}</button>
          ))}
        </nav>
        <div className="panelbody" role="tabpanel">
          {side === "Build"
            ? <div data-tour="load"><LoadPanel current={current} onLoaded={(m) => selectModel(m.model_id)} /></div>
            : <ModelList models={models} library={side === "Library"} runs={runs.data?.runs ?? []} current={sel.modelId}
                onSelect={selectModel} query={modelQuery} onQuery={setModelQuery} />}
        </div>
      </aside>
      {/* Keyed so the propagation view resets per model and run; the header, tour and sidebar stay outside it, so
          selecting a model keeps the sidebar's scroll position and the tour's step. */}
      <PropagationProvider key={`${sel.modelId}-${sel.runId}`}>
      <main className="center">
        {notice && <div className="banner" role="status">{notice}
          <button className="secondary small" onClick={() => setNotice(null)}>Dismiss</button></div>}
        {sel.modelId === null && <Empty title="Select a model" text="Models are real ACT networks pinned by commit and sha256." />}
        {sel.modelId !== null && model.status === "pending" && <Empty title="Loading model through ACT…" text="" />}
        {model.status === "error" && (current && (current.source ?? "catalog") !== "catalog" && model.error instanceof ApiError
          && model.error.code === "model_load_failed"
          ? <RebuildNotice model={current} message={model.error.message} />
          : <div className="error">Model load failed: {model.error.message}</div>)}
        {model.status === "success" && (
          <>
            {!inspecting && <section className="panel" data-tour="network">
                <h2>Network <small>{model.data.layers.length} layers · ACT {model.data.act_commit?.slice(0, 8)}</small></h2>
                <ModelGraph model={model.data} selectedLayer={sel.layerId}
                  onSelectLayer={(layerId) => dispatch({ type: "selectLayer", layerId })} />
            </section>}
            <div data-tour="runs">
            {current && <RunsPanel key={current.model_id}
              model={current}
              method={method}
              budget={budget} onBudget={setBudget}
              busy={starting} onBusy={(busy) => { setStarting(busy); startingModel.current = busy ? selectedModel.current : null; }}
              error={startError} onError={(error) => { if (selectedModel.current === startingModel.current) setStartError(error); }}
              fuzzOptions={fuzz.value}
              domain={domain} onDomain={setDomain} verify={verify} bab={bab}
              fuzzSettings={<>
                {fuzz.query.isError && <div className="error">Fuzz defaults unavailable: {fuzz.query.error.message}</div>}
                {fuzz.value && fuzz.defaults && <FuzzSettings value={fuzz.value} defaults={fuzz.defaults} onChange={fuzz.setValue} />}
              </>}
              onMethod={chooseMethod}
              onPrepared={(target, note) => {
                if (selectedModel.current !== current.model_id) return false;
                selectedModel.current = target.model_id;
                startingModel.current = target.model_id;
                dispatch({ type: "selectModel", modelId: target.model_id });
                setNotice(note);
                return true;
              }}
              onSelect={(run) => {
                if (selectedModel.current === current.model_id || selectedModel.current === run.model_id) selectRun(run);
              }}
            />}
            </div>
            <section className="panel modes" data-tour="modes">
              <nav className="tabs" role="tablist" aria-label="run mode">
                {modes.map((m) => (
                  <button key={m.id} role="tab" aria-selected={mode === m.id} className={mode === m.id ? "tab active" : "tab"}
                    disabled={modeUnavailable(m.id, lacks) !== null} title={m.capabilities.map(lacks.details).filter(Boolean).join("\n") || undefined}
                    onClick={() => setMode(m.id)}>{m.label}</button>
                ))}
              </nav>
              <div className="modebody">
                {modeUnavailable(mode, lacks) && <div className="banner warn">{modeUnavailable(mode, lacks)}</div>}
                <activeMode.View sel={viewSelection} model={model.data} method={method} onMethod={chooseMethod}
                  onSelectLayer={(layerId) => dispatch({ type: "selectLayer", layerId })}
                  onSelectNeuron={(neuron) => { dispatch({ type: "selectNeuron", neuron }); if (neuron !== null) setTab("Neuron"); }} />
              </div>
            </section>
            <div data-tour="spec">
              <SpecPanel model={model.data} selectedLayer={sel.layerId} />
            </div>
          </>
        )}
      </main>
      <section className="inspector">
        <div className="insptop" data-tour="inspector">
        <nav className="tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t} role="tab" aria-selected={shownTab === t} className={shownTab === t ? "tab active" : "tab"} onClick={() => setTab(t)}>{t}</button>
          ))}
        </nav>
        <div className="tabbody">
          {shownTab === "Neuron" && <PropagationInspector sel={sel} model={model.data ?? null} />}
          {shownTab === "Assistant" && (
            <AssistantView sel={sel}
              onNavigate={(context, layerId, neuron) => {
                const run = runs.data?.runs.find((r) => r.run_id === context.run_id);
                if (run) selectRun(run);
                else { chooseMethod("interval"); dispatch({ type: "selectRun", runId: context.run_id ?? null, modelId: context.model_id }); }
                dispatch({ type: "selectLayer", layerId });
                if (neuron !== null) dispatch({ type: "selectNeuron", neuron });
              }} />
          )}
          {shownTab === "Records" && <RecordsView runId={sel.runId} />}
          {shownTab === "Engine" && (
            <EngineView />
          )}
        </div>
        </div>
        {model.status === "success" && (
          <div className="insphistory" data-tour="history">
            <RunHistory
              key={model.data.model_id}
              modelId={model.data.model_id}
              selectedRun={sel.runId}
              onSelect={selectRun}
            />
          </div>
        )}
        <PresenceBar />
      </section>
      </PropagationProvider>
    </div>
  );
}

