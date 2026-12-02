import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EngineSourceOut } from "../generated/wire";
import { sourceLabel, UpstreamComparison } from "./EngineSourcePanel";

const source: EngineSourceOut = {
  kind: "branch", remote: "guanqin-123", branch: "act-gui-integration", commit: "abcdef123456",
  upstream: { remote: "SVF-tools", branch: "main", commit: "123456789abc", changed_files: ["act/fix.py"], compared_at: "2026-12-02T00:00:00Z" },
};

describe("engine source presentation", () => {
  it("identifies the active repository, branch, and commit separately from the pinned baseline", () => {
    expect(sourceLabel(source)).toBe("guanqin-123/ACT · act-gui-integration · abcdef12");
    expect(sourceLabel({ kind: "baseline" }, "123456789abc")).toBe("Pinned baseline (ACT 12345678)");
  });

  it("shows the upstream comparison and changed files for a staged branch", () => {
    const html = renderToStaticMarkup(createElement(UpstreamComparison, { source }));
    expect(html).toContain("SVF-tools/ACT main (12345678) + changes in 1 file");
    expect(html).toContain("act/fix.py");
    expect(html).toContain("Upstream main plus pending fixes.");
  });

  it("distinguishes identical upstream code from an unavailable comparison", () => {
    const same = { ...source, upstream: { ...source.upstream!, changed_files: [] } };
    expect(renderToStaticMarkup(createElement(UpstreamComparison, { source: same }))).toContain("Same code as SVF-tools/ACT main (12345678)");
    expect(renderToStaticMarkup(createElement(UpstreamComparison, { source: { kind: "baseline" } }))).toBe("");
  });
});
