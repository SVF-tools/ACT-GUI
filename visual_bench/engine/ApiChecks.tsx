import type { ApiCheckOut, CapabilityOut } from "../generated/wire";

// Per capability: how many of the ACT symbols its bridge adapter calls resolved on the checkout.
export function ApiChecks({ checks, capabilities }: { checks: ApiCheckOut[]; capabilities: CapabilityOut[] }) {
  const byCap = new Map<string, ApiCheckOut[]>();
  for (const c of checks) byCap.set(c.capability, [...(byCap.get(c.capability) ?? []), c]);
  const failed = checks.filter((c) => !c.ok);
  if (checks.length === 0) return <p className="note">No compatibility checks ran (ACT could not be imported).</p>;
  return (
    <>
    <details open={failed.length > 0}>
      <summary>
        ACT compatibility: <b className={failed.length ? "state bad" : "state good"}>
          {failed.length ? `${failed.length} of ${checks.length} checks failed` : `all ${checks.length} checks pass`}
        </b>
      </summary>
      <div className="kv">
        {[...byCap].map(([cap, cs]) => {
          const bad = cs.filter((c) => !c.ok);
          return [
            <span key={`${cap}-k`} title={`${cap}\n${cs.map((c) => `${c.symbol}: ${c.detail}`).join("\n")}`}>
              {capabilities.find((c) => c.name === cap)?.label ?? cap}</span>,
            <b key={`${cap}-v`} className={bad.length ? "state bad" : "state good"}
              title={`${cap}\n${cs.map((c) => `${c.symbol}: ${c.detail}`).join("\n")}`}>
              {bad.length ? `${bad.length} of ${cs.length} failed` : `${cs.length} pass`}
            </b>,
          ];
        })}
      </div>
    </details>
    <p className="note">The workbench calls these ACT functions; a feature whose functions are missing on this ACT version is turned off.</p>
    </>
  );
}
