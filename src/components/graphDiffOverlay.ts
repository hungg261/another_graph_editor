import { AlgoOverlay } from "../types";
import {
  ArcGraph,
  addBadge,
  displayName,
  highlightEdge,
  setEdgeText,
} from "./graphAlgoUtils";
import { DiffGraph, checkIsomorphic, diffGraphs } from "./graphDiff";
import { getTestCase } from "./utils";

/* NOTE: <<- Summary ->>
 * The Checker: compares two testcases that are on the canvas and marks what
 * differs. In the output only: red. In the expected only: red and dashed.
 * Same ends, other weight: red on both, with both weights shown.
 */

// NOTE: the two testcases to compare: the ones asked for when they are shown
// (and different), else the first shown ones
export function pickDiffTabs(
  shown: number[],
  wantExpected: number,
  wantOutput: number,
): [number, number] | undefined {
  if (shown.length < 2) return undefined;
  const okE = shown.includes(wantExpected) ? wantExpected : undefined;
  const okO =
    shown.includes(wantOutput) && wantOutput !== okE ? wantOutput : undefined;
  const expected = okE ?? shown.find((t) => t !== okO)!;
  const output = okO ?? shown.find((t) => t !== expected)!;
  return [expected, output];
}

export function buildDiff(
  g: ArcGraph,
  loops: string[], // "u u k": drawn only, so not in `g`
  edgeLabels: Map<string, string>,
  directed: boolean,
  shown: number[],
  wantExpected: number,
  wantOutput: number,
  labelOffset: number,
  ov: AlgoOverlay,
): void {
  const tabs = pickDiffTabs(shown, wantExpected, wantOutput);
  if (tabs === undefined) {
    ov.info.diff = { error: "Needs two testcases that are shown" };
    return;
  }
  const [expectedTab, outputTab] = tabs;

  const part = (tab: number): DiffGraph => {
    const edges = [
      ...g.edges.filter((e) => getTestCase(e.split(" ")[0]) === tab),
      ...loops.filter((e) => {
        const u = e.split(" ")[0];
        return g.arcs.has(u) && getTestCase(u) === tab;
      }),
    ];
    const labels = new Map<string, string>();
    for (const e of edges) {
      const l = edgeLabels.get(e);
      if (l !== undefined) labels.set(e, l);
    }
    return { nodes: g.nodes.filter((u) => getTestCase(u) === tab), edges, labels };
  };
  const expected = part(expectedTab);
  const output = part(outputTab);

  const d = diffGraphs(expected, output, directed);

  for (const e of d.extraEdges) highlightEdge(ov, e, "alert");
  for (const e of d.missingEdges) highlightEdge(ov, e, "alertDashed");
  for (const [a, b] of d.weightMismatch) {
    highlightEdge(ov, a, "alert");
    highlightEdge(ov, b, "alert");
    const wa = edgeLabels.get(a) ?? "";
    const wb = edgeLabels.get(b) ?? "";
    setEdgeText(ov, a, `${wa || "–"} ≠ ${wb || "–"}`);
    setEdgeText(ov, b, `${wb || "–"} ≠ ${wa || "–"}`);
  }
  for (const u of d.extraNodes) {
    ov.nodeHighlights.set(u, "alert");
    addBadge(ov, u, "extra");
  }
  for (const u of d.missingNodes) {
    ov.nodeHighlights.set(u, "alert");
    addBadge(ov, u, "missing");
  }

  ov.info.diff = {
    expected: expectedTab,
    output: outputTab,
    iso: checkIsomorphic(expected, output, directed).result,
    extraEdges: d.extraEdges.length,
    missingEdges: d.missingEdges.length,
    weightMismatch: d.weightMismatch.length,
    extraNodes: d.extraNodes.map((u) => displayName(u, labelOffset)),
    missingNodes: d.missingNodes.map((u) => displayName(u, labelOffset)),
  };
}
