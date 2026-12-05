// Shown instead of the network when the active ACT engine cannot load a built model (e.g. after a branch switch).
// A rebuild is linked to the old model in the model list (rebuilt_as), and the workspace opens it from there.
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { BuiltWithOut, ModelSummary } from "../generated/wire";
import { refreshModelList, useRebuildModel } from "./hooks";

export function builtWithLabel(b: BuiltWithOut | null | undefined): string {
  if (!b) return "an ACT engine that was not recorded";
  const where = b.kind === "baseline" ? "the pinned baseline" : `${b.remote ?? "?"}/${b.branch ?? "?"}`;
  return `${where} (ACT ${b.commit?.slice(0, 8) ?? "?"})`;
}

export function RebuildNotice({ model, message }: { model: ModelSummary; message: string }) {
  const rebuild = useRebuildModel();
  const client = useQueryClient();
  // The failed describe recorded load_failed on the server; refresh the list for its chip and an existing rebuild.
  useEffect(() => { void refreshModelList(client); }, [client, model.model_id]);
  return (
    <div className="banner warn">
      <div><b>{model.title ?? model.model_id} was built by an ACT version whose net file the active ACT cannot read.</b></div>
      <div className="mono muted">{message}</div>
      <div className="bannerrow">
        <span>Rebuild it from its recorded source settings on the active ACT. The rebuild gets a new id and opens in place of this model, now and whenever you select this model later; the old model and its runs stay unchanged.</span>
        <button className="primary" disabled={rebuild.isPending} onClick={() => rebuild.mutate(model.model_id)}>
          {rebuild.isPending ? "Rebuilding through ACT…" : "Rebuild on active ACT"}
        </button>
      </div>
      {rebuild.isSuccess && !model.rebuilt_as
        && <div className="error">Rebuilt as {rebuild.data.model_id}, but the active ACT could not load that net either.</div>}
      {rebuild.error && <div className="error">{rebuild.error.message}</div>}
    </div>
  );
}
