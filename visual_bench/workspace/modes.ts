import { createElement, Fragment, type ComponentType } from "react";
import type { ModelDescriptionOut, RunRequest } from "../generated/wire";
import { AnalysisView } from "../analysis/AnalysisView";
import { BabView } from "../bab/BabView";
import { FuzzView } from "../fuzzing/FuzzView";
import { VerdictBanner } from "../verification/VerdictBanner";
import { useRun } from "../verification/hooks";
import type { Selection } from "./selection";

export type ModeId = "Fuzzing" | "Verification";
export type Method = RunRequest["method"];
type ModeProps = {
  sel: Selection;
  model: ModelDescriptionOut;
  onSelectLayer: (id: number) => void;
  onSelectNeuron: (neuron: number | null) => void;
  method: Method;
  onMethod: (method: Method, domain?: NonNullable<RunRequest["domain"]>) => void;
};

function VerificationMode(props: ModeProps) {
  const run = useRun(props.sel.runId);
  const method = run.data?.method ?? props.method;
  return createElement(Fragment, null,
    createElement(VerdictBanner, { runId: props.sel.runId, model: props.model, onMethod: props.onMethod }),
    method === "bab"
      ? createElement(BabView, { runId: props.sel.runId, model: props.model })
      : createElement(AnalysisView, props));
}

function FuzzMode({ sel, model }: ModeProps) {
  return createElement(FuzzView, { runId: sel.runId, model });
}

// capability: the engine capability (bridge API checks) a mode needs to run ACT.
export const modes: readonly { id: ModeId; label: string; capabilities: readonly string[]; View: ComponentType<ModeProps> }[] = [
  { id: "Fuzzing", label: "Fuzzing", capabilities: ["fuzz.actfuzzer"], View: FuzzMode },
  { id: "Verification", label: "Verification", capabilities: ["verify.interval", "verify.bab"], View: VerificationMode },
];

export const defaultMode: ModeId = "Verification";
export const modeForMethod = (method: Method) => modeForId(method === "fuzz" ? "Fuzzing" : "Verification");
export const modeForId = (id: ModeId) => modes.find((mode) => mode.id === id)!;
export const modeUnavailable = (id: ModeId, lacks: (capability: string) => string | null) => {
  const reasons = modeForId(id).capabilities.map(lacks);
  return reasons.every((reason) => reason !== null) ? reasons.join("; ") : null;
};
