import { useRef, useState, type ReactNode } from "react";
import type { FuzzOptions, ModelSummary, RunOut, RunRequest } from "../generated/wire";
import { modelRows, useBatchModel } from "../model_spec/hooks";
import { useStartRun, type useBabConfiguration, type useVerifyConfiguration } from "./hooks";
import { BabSettings } from "./BabSettings";
import { babChanges, babValid } from "./babSettings";
import { VerifySettings } from "./VerifySettings";
import { useCapabilities } from "../engine/hooks";
import { DOMAIN_LABEL, METHOD_LABEL } from "./labels";

type Method = RunRequest["method"];
export type Domain = NonNullable<RunRequest["domain"]>;
// The caller owns the method (Fuzzing mode, or verify_once/BaB inside Verification), the domain, the verify and BaB
// settings, the budget and the start state, so they survive the remount that follows a model or run selection.
export function RunsPanel({ model, method, onMethod, onSelect, onPrepared, fuzzOptions, fuzzSettings, domain, onDomain, verify, bab, busy, onBusy, error, onError, budget, onBudget }: {
  model: ModelSummary; method: Method; onMethod: (m: Method) => void; onSelect: (run: RunOut) => void;
  onPrepared: (model: ModelSummary, note: string | null) => boolean;
  busy: boolean; onBusy: (busy: boolean) => void; error: string | null; onError: (error: string | null) => void;
  budget: number; onBudget: (budget: number) => void;
  fuzzOptions: FuzzOptions | null; fuzzSettings: ReactNode;
  domain: Domain; onDomain: (d: Domain) => void; verify: ReturnType<typeof useVerifyConfiguration>;
  bab: ReturnType<typeof useBabConfiguration>;
}) {
  const startRun = useStartRun();
  const batchModel = useBatchModel();
  const lacks = useCapabilities();
  const domainOk = (d: Domain) => lacks(`verify.${d}`) === null;
  const methods = model.methods;
  const batchable = model.source === "torch" || model.source === "vnnlib";
  const [size, setSize] = useState(modelRows(model));
  const batch = method === "bab" || !batchable ? 1 : size;
  const supported = methods.includes(method) || (method === "bab" && batchable && modelRows(model) > 1);
  const settingsDomain = method === "interval" && domain !== "interval" ? domain : null;
  const dualOptionsMissing = lacks("verify.dual.options");
  const missing = method === "interval" ? lacks(`verify.${domain}`) : lacks(method === "bab" ? "verify.bab" : "fuzz.actfuzzer");
  const babSettings = method === "bab" && bab.options && bab.value ? { options: bab.options, value: bab.value } : null;
  const babInvalid = babSettings !== null && babSettings.options.some((o) => !babValid(o, babSettings.value[o.name]));
  const pending = useRef(false);

  async function start() {
    if (pending.current || busy) return;
    pending.current = true;
    onBusy(true);
    onError(null);
    try {
      const fuzz = method === "fuzz" ? fuzzOptions : null;
      let target = model;
      if (batchable && batch !== modelRows(model)) {
        target = await batchModel.mutateAsync({ id: model.model_id, size: batch });
        const actual = modelRows(target);
        if (!onPrepared(target, actual < batch ? `Requested ${batch} specifications; only ${actual} were available. Running ${actual}.` : null)) return;
      }
      const run = await startRun.mutateAsync({
        model_id: target.model_id, method, time_budget_s: budget, client_request_id: crypto.randomUUID(), fuzz,
        domain: method === "interval" ? domain : null,
        dual: settingsDomain === "dual" && !dualOptionsMissing ? verify.value?.dual ?? null : null,
        hybridz: settingsDomain === "hybridz" ? verify.value?.hybridz ?? null : null,
        bab: babSettings ? babChanges(babSettings.value, babSettings.options) : null,
      });
      onSelect(run);
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      onBusy(false);
      pending.current = false;
    }
  }

  return (
    <section className="panel runs">
      <h2>Run <small>{method === "fuzz" ? "Fuzzing" : `Verification · ${METHOD_LABEL[method]}${method === "interval" ? ` · ${DOMAIN_LABEL[domain]}` : ""}`}</small></h2>
      {Object.keys(model.native).length > 0 && <p className="note">Recorded ACT results for this example: {Object.entries(model.native)
        .map(([m, r]) => `${m === "interval" ? "verify_once (interval)" : m === "bab" ? "BaB" : m} ${r.status.toLowerCase()}`).join(" · ")}</p>}
      <div className="form">
        {method !== "fuzz" && <label>Method
          <select value={method} onChange={(e) => onMethod(e.target.value as Method)}>
            {(["interval", "bab"] as const).map((m) => {
              const reason = lacks(`verify.${m}`) ?? (!methods.includes(m) && !(m === "bab" && batchable && modelRows(model) > 1) ? "This model does not support this method" : null);
              return <option key={m} value={m} disabled={reason !== null} title={lacks.details(`verify.${m}`) ?? reason ?? undefined}>{METHOD_LABEL[m]}{reason ? ` — ${reason}` : ""}</option>;
            })}
          </select>
        </label>}
        {method === "interval" && (
          <label>Abstract domain
            <select value={domain} onChange={(e) => onDomain(e.target.value as Domain)}>
              {(Object.keys(DOMAIN_LABEL) as Domain[]).map((d) => <option key={d} value={d} disabled={!domainOk(d)}
                title={lacks.details(`verify.${d}`) ?? undefined}>{DOMAIN_LABEL[d]}{domainOk(d) ? "" : ` — ${lacks(`verify.${d}`)}`}</option>)}
            </select>
          </label>
        )}
        {method !== "fuzz" && <p className="note formwide">{method === "interval"
          ? "One sound pass of an abstract domain: fast, but UNKNOWN when its bounds are too loose."
          : "Branch and bound: splits the problem until every part is decided or the budget runs out."}</p>}
        {settingsDomain && verify.query.isError && <div className="error">Verification defaults unavailable: {verify.query.error.message}</div>}
        {settingsDomain && verify.value && verify.defaults && (
          <VerifySettings domain={settingsDomain} value={verify.value} defaults={verify.defaults}
            onChange={verify.setValue} optionsMissing={dualOptionsMissing} />
        )}
        {method === "bab" && bab.query.isError && <div className="error">BaB settings unavailable: {bab.query.error.message}</div>}
        {babSettings && bab.defaults && (
          <BabSettings options={babSettings.options} value={babSettings.value} defaults={bab.defaults} onChange={bab.setValue} />
        )}
        <label>Time budget (s)
          <input type="number" min={1} max={600} value={budget} onChange={(e) => onBudget(Number(e.target.value))} />
        </label>
        <label>Specifications (B)
          <input type="number" min={1} max={64} value={batch} disabled={!batchable || method === "bab" || busy}
            onChange={(e) => setSize(Number(e.target.value))} />
        </label>
        <p className="note formwide">{!batchable ? "Catalog examples are single specifications." : method === "bab"
          ? "BaB runs one specification (B = 1)."
          : "B specifications run as one tensor batch: ACT stacks their input boxes and property checks into one network and processes them together."}</p>
        {method === "fuzz" && fuzzSettings}
        <button className="primary" disabled={busy || !supported || missing !== null || (method === "fuzz" && !fuzzOptions) || babInvalid
          || !Number.isInteger(batch) || batch < 1 || batch > 64 || budget < 1 || budget > 600}
          onClick={start}>{busy ? "Starting…" : method === "fuzz" ? "Start fuzzing" : "Start verification"}</button>
      </div>
      {missing ? <div className="note">Disabled on this ACT checkout. {missing}</div>
        : !supported && <div className="note">This model does not support {METHOD_LABEL[method]}.</div>}
      {method === "bab" && bab.query.isSuccess && !bab.query.data.available && (
        <div className="note">This ACT checkout has no BaB settings API (verify.bab.options): BaB runs with its pipeline.yaml settings.</div>
      )}
      {error && <div className="error" role="alert">{error}</div>}
    </section>
  );
}
