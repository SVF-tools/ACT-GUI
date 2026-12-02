// Shown instead of the network when the active ACT engine cannot load a built model (e.g. after a branch switch).
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { BuiltWithOut, ModelSummary } from "../generated/wire";
import { keys } from "../shared/queryClient";
import { useRebuildModel } from "./hooks";

export function builtWithLabel(b: BuiltWithOut | null | undefined): string {
  if (!b) return "an ACT engine that was not recorded";
  const where = b.kind === "baseline" ? "the pinned baseline" : `${b.remote ?? "?"}/${b.branch ?? "?"}`;
  return `${where} (ACT ${b.commit?.slice(0, 8) ?? "?"})`;
}

export function RebuildNotice({ model, message, onRebuilt }: {
  model: ModelSummary; message: string; onRebuilt: (m: ModelSummary) => void;
}) {
  const rebuild = useRebuildModel();
  const client = useQueryClient();
  // The failed describe recorded load_failed on the server; refresh the list so its chip shows it.
  useEffect(() => { void client.invalidateQueries({ queryKey: keys.models(), exact: true }); }, [client, model.model_id]);
  return (
    <div className="banner warn">
      <div><b>{model.title ?? model.model_id} was built by an ACT version whose net file the active ACT cannot read.</b></div>
      <div className="mono muted">{message}</div>
      <div className="bannerrow">
        <span>Rebuild it from its recorded source settings on the active ACT. The rebuilt model gets a new id; the old model and its runs stay unchanged.</span>
        <button className="primary" disabled={rebuild.isPending}
          onClick={() => rebuild.mutate(model.model_id, { onSuccess: onRebuilt })}>
          {rebuild.isPending ? "Rebuilding through ACT…" : "Rebuild on active ACT"}
        </button>
      </div>
      {rebuild.error && <div className="error">{rebuild.error.message}</div>}
    </div>
  );
}
