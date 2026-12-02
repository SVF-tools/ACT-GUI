import { useEngine } from "./hooks";
import { Empty } from "../shared/ui/Empty";
import { GurobiLicensePanel } from "./GurobiLicensePanel";
import { EngineSourcePanel, sourceLabel, UpstreamComparison } from "./EngineSourcePanel";
import { ApiChecks } from "./ApiChecks";

export function EngineView() {
  const engine = useEngine();
  return (
    <div>
      <h3>ACT engine</h3>
      {engine.status === "success" ? (
        <div className="kv">
          <span>Source</span><b>{sourceLabel(engine.data.source, engine.data.expected_commit)}{" "}
            {engine.data.source.kind === "branch" && <span className="chip">{engine.data.source.remote === "SVF-tools" ? "upstream" : "fork"}</span>}</b>
          <span>Python / torch</span><b>{engine.data.python} / {engine.data.torch ?? "—"}</b>
          <span>CUDA visible</span><b>{engine.data.cuda_available ? "yes" : "no"}</b>
        </div>
      ) : <Empty title={engine.status === "error" ? engine.error.message : "Probing ACT…"} text="" />}
      {engine.status === "success" && <UpstreamComparison source={engine.data.source} />}
      {engine.status === "success" && <ApiChecks checks={engine.data.api_checks} capabilities={engine.data.capabilities} />}
      <p className="note">Each run records the torch device ACT actually computed on (see the run list).</p>

      <h3>ACT source</h3>
      <EngineSourcePanel expectedCommit={engine.data?.expected_commit ?? null} />

      <h3>Gurobi license</h3>
      <GurobiLicensePanel />
    </div>
  );
}
