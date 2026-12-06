// Load a model from a VNN-LIB instance or build one from an image classifier with a chosen test image and eps (MSV-04).
import { useEffect, useState, type ReactNode } from "react";
import { fmt, indexRanges } from "../shared/wire";
import type { ModelSummary, SourcesOut } from "../generated/wire";
import { classLabel, Pixels } from "../shared/ui/pixels";
import { fileStem, netStem, useSources, useSample, useLoadModel } from "./hooks";
import type { LoadModelBody } from "../generated/wire";
import { useCapabilities } from "../engine/hooks";

type Mode = "vnnlib" | "torch";
const snippet = (text: string) => (text.length > 48 ? `${text.slice(0, 47)}…` : text);
const MODE_CAPABILITY: Record<Mode, string> = { torch: "source.onnx_classifier", vnnlib: "source.vnnlib" };
const BATCH_LIMIT = 64; // engine_bridge.model_spec.sources.BATCH_LIMIT

export function LoadPanel({ current, onLoaded }: { current: ModelSummary | null; onLoaded: (m: ModelSummary) => void }) {
  const sources = useSources();
  const lacks = useCapabilities();
  const [mode, setMode] = useState<Mode>("vnnlib");
  const missing = lacks(MODE_CAPABILITY[mode]);
  useEffect(() => {
    if (current?.source === "vnnlib" || current?.source === "torch") setMode(current.source);
  }, [current]);
  return (
    <div className="loadform">
      <Step title="Type">
        <div className="seg" role="group" aria-label="model type">
          {(["vnnlib", "torch"] as const).map((m) => (
            <button key={m} type="button" className={mode === m ? "on" : ""} aria-pressed={mode === m} onClick={() => setMode(m)}
              title={lacks(MODE_CAPABILITY[m]) ?? undefined}>
              {m === "torch" ? "Image classifier" : "VNN-LIB"}
            </button>
          ))}
        </div>
      </Step>
      {sources.status === "pending" && <div className="note">Reading sources from ACT…</div>}
      {sources.status === "error" && <div className="error">{sources.error.message}</div>}
      {missing && <div className="note">Disabled on this ACT checkout. {missing}</div>}
      {sources.status === "success" && !missing && (mode === "torch"
        ? <TorchForm s={sources.data} current={current?.source === "torch" ? current : null} onLoaded={onLoaded} />
        : <VnnlibForm s={sources.data} current={current?.source === "vnnlib" ? current : null} onLoaded={onLoaded} />)}
    </div>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return <section className="loadstep" aria-label={title}><h3>{title}</h3>{children}</section>;
}

function useLoad(onLoaded: (m: ModelSummary) => void) {
  const mutation = useLoadModel();
  return {
    busy: mutation.isPending,
    error: mutation.error?.message ?? null,
    run: (body: LoadModelBody) => mutation.mutate(body, { onSuccess: onLoaded }),
  };
}

function TorchForm({ s, current, onLoaded }: { s: SourcesOut; current: ModelSummary | null; onLoaded: (m: ModelSummary) => void }) {
  const [sourceId, setSourceId] = useState(s.classifiers[0]?.source_id ?? "");
  // One test image per batch slot; a batch of several is one ACT net with a row per image (fuzzing and verify_once).
  const [indices, setIndices] = useState<number[]>([0]);
  const [slot, setSlot] = useState(0);
  const [eps, setEps] = useState(2 / 255);
  useEffect(() => {
    if (!current) return;
    const p = current.params ?? {};
    if (typeof p.source_id === "string") setSourceId(p.source_id);
    if (typeof p.indices === "string") setIndices(p.indices.split(",").map(Number));
    else if (typeof p.index === "number") setIndices([p.index]);
    setSlot(0);
    if (typeof p.eps === "number") setEps(p.eps);
  }, [current]);
  const src = s.classifiers.find((c) => c.source_id === sourceId) ?? null;
  const index = indices[slot] ?? indices[0]!;
  const sample = useSample(src?.dataset ?? null, index);
  const size = sample.status === "success" ? sample.data.size : 10000;
  const load = useLoad(onLoaded);
  if (s.classifiers.length === 0) {
    return <div className="note">No classifier ONNX models or datasets found in the ACT checkout (literature/, data/torchvision/).</div>;
  }
  const clamp = (i: number) => Math.min(size - 1, Math.max(0, Math.trunc(i) || 0));
  const setIndex = (i: number) => setIndices((xs) => xs.map((x, k) => (k === slot ? clamp(i) : x)));
  const step = (d: number) => setIndex(index + d);
  // Growing the batch appends the next unused images after the last slot; shrinking drops the tail.
  const resize = (n: number) => {
    const want = Math.min(BATCH_LIMIT, Math.max(1, Math.trunc(n) || 1));
    setIndices((xs) => {
      if (want <= xs.length) return xs.slice(0, want);
      const out = [...xs];
      for (let i = (xs[xs.length - 1] ?? -1) + 1; out.length < want && i < size; i++) if (!out.includes(i)) out.push(i);
      return out;
    });
    setSlot((k) => Math.min(k, want - 1));
  };
  const duplicate = indices.some((x, k) => indices.indexOf(x) !== k);
  const batched = indices.length > 1;
  return (
    <>
      <Step title="Model">
        <label>Model
          <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
            {s.classifiers.map((c) => <option key={c.source_id} value={c.source_id}>{c.description}</option>)}
          </select>
        </label>
      </Step>
      <Step title="Parameters">
        <div className="batchrow">
          <label>Specifications (B)
            <input type="number" min={1} max={BATCH_LIMIT} value={indices.length} onChange={(e) => resize(Number(e.target.value))} />
          </label>
          {batched && (
            <label>Edit image
              <select value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
                {indices.map((x, k) => <option key={k} value={k}>{k + 1} of {indices.length} · test image #{x}</option>)}
              </select>
            </label>
          )}
        </div>
        <label>Input: {src?.dataset} test image{batched ? ` (image ${slot + 1} of ${indices.length})` : ""}
          <span className="stepper">
            <button onClick={() => step(-1)} disabled={index <= 0} aria-label="previous image">◀</button>
            <input type="number" min={0} max={size - 1} value={index} onChange={(e) => setIndex(Number(e.target.value))} />
            <button onClick={() => step(1)} disabled={index >= size - 1} aria-label="next image">▶</button>
            <button onClick={() => setIndex(Math.floor(Math.random() * size))}>random</button>
          </span>
        </label>
        {batched && (
          <details className="batchchips">
            <summary title={indexRanges(indices)}>{indices.length} images: {indexRanges(indices)}</summary>
            <div className="chips" aria-label="batch images">
              {indices.map((x, k) => (
                <button key={k} className={k === slot ? "chip active" : indices.indexOf(x) !== k ? "chip warn" : "chip"}
                  onClick={() => setSlot(k)} title={`edit image ${k + 1}`}>#{x}</button>
              ))}
            </div>
          </details>
        )}
        {duplicate && <div className="error">Each image of a batch must be a different test image.</div>}
        <div className="samplepreview">
          {sample.status === "success" ? (
            <Pixels xs={sample.data.pixels} shape={{ c: sample.data.shape[0]!, h: sample.data.shape[1]!, w: sample.data.shape[2]! }}
              lo={0} hi={1} size="big" label={`#${index} · label ${classLabel(src?.dataset, sample.data.label)}`} />
          ) : sample.status === "error" ? <div className="error">{sample.error.message}</div> : <div className="note">Loading image…</div>}
        </div>
        <label>eps (L∞ radius) = {fmt(eps, 4)} ≈ {fmt(eps * 255, 1)}/255
          <span className="epsrow">
            <input type="range" min={0} max={0.3} step={1 / 255} value={eps} onChange={(e) => setEps(Number(e.target.value))} aria-label="eps slider" />
            <input type="number" min={0} max={1} step={0.001} value={Number(eps.toFixed(4))} onChange={(e) => setEps(Math.min(1, Math.max(0, Number(e.target.value) || 0)))} aria-label="eps value" />
          </span>
        </label>
      </Step>
      <div className="loadstep">
        <button className="primary" disabled={load.busy || !src || duplicate}
          onClick={() => load.run({ source: { kind: "torch", source_id: sourceId, index: indices[0]!, eps,
            ...(batched ? { indices: [indices[0]!, ...indices.slice(1)] as [number, ...number[]] } : {}) } })}>
          {load.busy ? "Building through ACT…" : current ? "Rebuild with these settings" : "Build and load"}
        </button>
        {load.error && <div className="error">{load.error}</div>}
        <div className="note">Box = test image ± eps clipped to [0, 1]; property: the model keeps the dataset label (TOP1_ROBUST). Built by ACT's front end; each setting is its own model snapshot.
          {batched ? " A batch is one net with a row per image: ACTFuzzer fuzzes the rows together and Verification reports ACT's verdict per image; BaB needs a single image." : ""}</div>
      </div>
    </>
  );
}

function VnnlibForm({ s, current, onLoaded }: { s: SourcesOut; current: ModelSummary | null; onLoaded: (m: ModelSummary) => void }) {
  const [bench, setBench] = useState(s.vnnlib.find((b) => b.benchmark === "cora_2024")?.benchmark ?? s.vnnlib[0]?.benchmark ?? "");
  const [network, setNetwork] = useState<string | null>(null);
  // Instance positions in the benchmark, one per batch slot; every slot uses the chosen network (ONNX file).
  const [picks, setPicks] = useState<number[]>([0]);
  const [slot, setSlot] = useState(0);
  const [find, setFind] = useState("");
  useEffect(() => {
    if (!current) return;
    const p = current.params ?? {};
    const b = s.vnnlib.find((x) => x.benchmark === p.benchmark);
    if (!b) return;
    const props = typeof p.vnnlibs === "string" ? p.vnnlibs.split(",") : [String(p.vnnlib)];
    const found = props.map((v) => b.instances.findIndex((i) => i.onnx === p.onnx && i.vnnlib === v)).filter((k) => k >= 0);
    setBench(b.benchmark);
    setNetwork(typeof p.onnx === "string" ? p.onnx : null);
    setPicks(found.length > 0 ? found : [0]);
    setSlot(0);
  }, [current, s]);
  const load = useLoad(onLoaded);
  if (s.vnnlib.length === 0) return <div className="note">No VNN-LIB benchmarks found under {s.vnnlib_root}.</div>;
  const b = s.vnnlib.find((x) => x.benchmark === bench) ?? s.vnnlib[0]!;
  const networks = [...new Set(b.instances.map((x) => x.onnx))];
  const net = network && networks.includes(network) ? network : networks[0]!;
  const sameNet = b.instances.flatMap((x, k) => (x.onnx === net ? [k] : []));
  const valid = picks.filter((k) => sameNet.includes(k));
  const ks = valid.length > 0 ? valid : [sameNet[0]!];
  const batched = ks.length > 1;
  const at = Math.min(slot, ks.length - 1);
  const limit = Math.min(BATCH_LIMIT, sameNet.length);
  // Growing the batch appends the network's next unused properties after the last slot; shrinking drops the tail.
  const resize = (n: number) => {
    const want = Math.min(limit, Math.max(1, Math.trunc(n) || 1));
    if (want <= ks.length) setPicks(ks.slice(0, want));
    else {
      const start = sameNet.indexOf(ks[ks.length - 1]!) + 1;
      const rest = [...sameNet.slice(start), ...sameNet.slice(0, start)].filter((k) => !ks.includes(k));
      setPicks([...ks, ...rest.slice(0, want - ks.length)]);
    }
    setSlot((k) => Math.min(k, want - 1));
  };
  const pick = (k: number) => setPicks(batched ? ks.map((x, j) => (j === at ? k : x)) : [k]);
  const duplicate = ks.some((x, j) => ks.indexOf(x) !== j);
  const props = ks.map((k) => b.instances[k]!.vnnlib);
  const texts = b.instances.some((x) => x.text);
  const needle = find.trim().toLowerCase();
  const shown = sameNet.filter((k) => !needle || k === ks[at] || (b.instances[k]!.text ?? "").toLowerCase().includes(needle));
  const sentence = b.instances[ks[at]!]?.text ?? null;
  return (
    <>
      <Step title="Model">
        <label>Benchmark
          <select value={b.benchmark} onChange={(e) => { setBench(e.target.value); setNetwork(null); setPicks([0]); setSlot(0); setFind(""); }}>
            {s.vnnlib.map((x) => <option key={x.benchmark} value={x.benchmark}>{x.benchmark} ({x.instances.length})</option>)}
          </select>
        </label>
        <label>Network (ONNX)
          <select value={net} onChange={(e) => { setNetwork(e.target.value); setPicks([]); setSlot(0); }}>
            {networks.map((n) => <option key={n} value={n}>{netStem(n)} ({b.instances.filter((x) => x.onnx === n).length})</option>)}
          </select>
        </label>
      </Step>
      <Step title="Parameters">
        <div className="batchrow">
          <label title={`properties on ${netStem(net)}: ${sameNet.length}`}>Specifications (B)
            <input type="number" min={1} max={limit} value={ks.length} onChange={(e) => resize(Number(e.target.value))} />
          </label>
          {batched && (
            <label>Edit property
              <select value={at} onChange={(e) => setSlot(Number(e.target.value))}>
                {ks.map((k, j) => <option key={j} value={j}>{j + 1} of {ks.length} · {fileStem(b.instances[k]!.vnnlib)}</option>)}
              </select>
            </label>
          )}
        </div>
        {texts && (
          <label>Find sentence
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="words in the source sentence" />
          </label>
        )}
        <label>{batched ? `Property ${at + 1} of ${ks.length} (network ${netStem(net)})` : "Property (VNN-LIB)"}
          {needle && <small className="muted"> · {shown.length} shown</small>}
          <select value={ks[at]} onChange={(e) => pick(Number(e.target.value))}>
            {shown.map((k) => (
              <option key={k} value={k}>{fileStem(b.instances[k]!.vnnlib)}
                {b.instances[k]!.text ? ` · ${snippet(b.instances[k]!.text!)}` : ""}</option>))}
          </select>
        </label>
        {sentence && <div className="sentence clamp" title={sentence}>{sentence}</div>}
        {batched && (
          <details className="batchchips">
            <summary title={props.map(fileStem).join(", ")}>{ks.length} properties on {netStem(net)}</summary>
            <div className="chips" aria-label="batch properties">
              {ks.map((k, j) => (
                <button key={j} className={j === at ? "chip active" : ks.indexOf(k) !== j ? "chip warn" : "chip"}
                  onClick={() => setSlot(j)} title={`edit property ${j + 1}`}>{fileStem(b.instances[k]!.vnnlib)}</button>
              ))}
            </div>
          </details>
        )}
        {duplicate && <div className="error">Each property of a batch must be a different VNN-LIB file.</div>}
      </Step>
      <div className="loadstep">
        <button className="primary" disabled={load.busy || duplicate}
          onClick={() => load.run({ source: { kind: "vnnlib", benchmark: b.benchmark, onnx: net, vnnlib: props[0]!,
            ...(batched ? { vnnlibs: [props[0]!, ...props.slice(1)] as [string, ...string[]] } : {}) } })}>
          {load.busy ? "Loading through ACT…" : batched ? `Load batch of ${ks.length}` : "Load instance"}
        </button>
        {load.error && <div className="error">{load.error}</div>}
        <div className="note">ACT converts the ONNX model and parses the VNN-LIB file; each query of a property becomes one input row (box and constraints), and BaB needs a single row.
          {batched ? " A batch is one net on this network with the rows of every property, merged by ACT's model synthesis: ACTFuzzer fuzzes the rows together. ACT merges only properties of the same kind and constraint shape." : ""}</div>
      </div>
    </>
  );
}
