import { describe, expect, it } from "vitest";
import { buildArcGraph, newOverlay } from "./graphAlgoUtils";
import { buildDiff, pickDiffTabs } from "./graphDiffOverlay";
import { padNode } from "./utils";

// NOTE: two testcases on one canvas, the way animateGraph holds them
function canvas(specs: { tab: number; nodes: string[]; edges: string[] }[]) {
  const nodes: string[] = [];
  const edges: string[] = [];
  const loops: string[] = [];
  const labels = new Map<string, string>();
  for (const { tab, nodes: ns, edges: es } of specs) {
    const pad = (u: string) => padNode(u, tab, "edges");
    nodes.push(...ns.map(pad));
    for (const spec of es) {
      const [ends, w] = spec.split(":");
      const [u, v] = ends.split("-");
      const key = `${pad(u)} ${pad(v)} 0`;
      (u === v ? loops : edges).push(key);
      if (w !== undefined) labels.set(key, w);
    }
  }
  const g = buildArcGraph(nodes, edges, labels, false, new Set());
  return { g, loops, labels, pad: (tab: number, u: string) => padNode(u, tab, "edges") };
}

describe("pickDiffTabs", () => {
  it("needs two shown testcases", () => {
    expect(pickDiffTabs([0], -1, -1)).toBeUndefined();
  });

  it("defaults to the first two", () => {
    expect(pickDiffTabs([4, 7, 9], -1, -1)).toEqual([4, 7]);
  });

  it("keeps what was asked for and never compares a testcase with itself", () => {
    expect(pickDiffTabs([4, 7, 9], 9, -1)).toEqual([9, 4]);
    expect(pickDiffTabs([4, 7, 9], -1, 4)).toEqual([7, 4]);
    expect(pickDiffTabs([4, 7, 9], 7, 7)).toEqual([7, 4]);
  });

  it("ignores a testcase that is not shown", () => {
    expect(pickDiffTabs([4, 7], 5, 7)).toEqual([4, 7]);
  });
});

describe("buildDiff", () => {
  const run = (c: ReturnType<typeof canvas>, shown = [0, 1]) => {
    const ov = newOverlay();
    buildDiff(c.g, c.loops, c.labels, false, shown, -1, -1, 0, ov);
    return ov;
  };

  it("marks the extra edge red and the missing one red and dashed", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2", "3"], edges: ["1-2", "2-3"] },
      { tab: 1, nodes: ["1", "2", "3"], edges: ["1-2", "1-3"] },
    ]);
    const ov = run(c);
    expect(ov.edges.get(`${c.pad(1, "1")} ${c.pad(1, "3")} 0`)).toBe("alert");
    expect(ov.edges.get(`${c.pad(0, "2")} ${c.pad(0, "3")} 0`)).toBe("alertDashed");
    expect(ov.edges.get(`${c.pad(0, "1")} ${c.pad(0, "2")} 0`)).toBeUndefined();
    const info = ov.info.diff as { iso: string; extraEdges: number };
    expect(info.extraEdges).toBe(1);
    expect(info.iso).toBe("yes"); // a path either way
  });

  it("rings extra and missing nodes and says which", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2", "3"], edges: ["1-2"] },
      { tab: 1, nodes: ["1", "2", "9"], edges: ["1-2"] },
    ]);
    const ov = run(c);
    expect(ov.nodeHighlights.get(c.pad(1, "9"))).toBe("alert");
    expect(ov.nodeHighlights.get(c.pad(0, "3"))).toBe("alert");
    expect(ov.badges.get(c.pad(1, "9"))).toEqual(["extra"]);
    expect(ov.badges.get(c.pad(0, "3"))).toEqual(["missing"]);
    const info = ov.info.diff as { extraNodes: string[]; missingNodes: string[] };
    expect(info.extraNodes).toEqual(["9"]);
    expect(info.missingNodes).toEqual(["3"]);
  });

  it("shows both weights on an edge that only differs in weight", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2"], edges: ["1-2:5"] },
      { tab: 1, nodes: ["1", "2"], edges: ["1-2:7"] },
    ]);
    const ov = run(c);
    const a = `${c.pad(0, "1")} ${c.pad(0, "2")} 0`;
    const b = `${c.pad(1, "1")} ${c.pad(1, "2")} 0`;
    expect(ov.edges.get(a)).toBe("alert");
    expect(ov.edges.get(b)).toBe("alert");
    expect(ov.edgeTexts.get(a)).toBe("5 ≠ 7");
    expect(ov.edgeTexts.get(b)).toBe("7 ≠ 5");
    expect((ov.info.diff as { weightMismatch: number }).weightMismatch).toBe(1);
  });

  it("marks a self-loop the output lacks", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2"], edges: ["1-2", "1-1"] },
      { tab: 1, nodes: ["1", "2"], edges: ["1-2"] },
    ]);
    const ov = run(c);
    expect(ov.edges.get(`${c.pad(0, "1")} ${c.pad(0, "1")} 0`)).toBe("alertDashed");
  });

  it("leaves identical testcases unmarked", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2"], edges: ["1-2"] },
      { tab: 1, nodes: ["1", "2"], edges: ["2-1"] },
    ]);
    const ov = run(c);
    expect(ov.edges.size).toBe(0);
    expect(ov.nodeHighlights.size).toBe(0);
  });

  it("reports isomorphic when the names differ but the shape is the same", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2", "3"], edges: ["1-2", "2-3"] },
      { tab: 1, nodes: ["a", "b", "c"], edges: ["a-b", "b-c"] },
    ]);
    const ov = run(c);
    expect((ov.info.diff as { iso: string }).iso).toBe("yes");
    expect((ov.info.diff as { extraEdges: number }).extraEdges).toBe(2);
  });

  it("asks for a second testcase when only one is shown", () => {
    const c = canvas([{ tab: 0, nodes: ["1"], edges: [] }]);
    const ov = run(c, [0]);
    expect(ov.info.diff).toEqual({ error: "Needs two testcases that are shown" });
    expect(ov.edges.size).toBe(0);
  });

  it("only compares the two testcases it was asked for", () => {
    const c = canvas([
      { tab: 0, nodes: ["1", "2"], edges: ["1-2"] },
      { tab: 1, nodes: ["1", "2"], edges: ["1-2"] },
      { tab: 2, nodes: ["1", "2", "3"], edges: ["1-3"] },
    ]);
    const out = newOverlay();
    buildDiff(c.g, c.loops, c.labels, false, [0, 1, 2], 0, 1, 0, out);
    expect(out.edges.size).toBe(0);
    expect(out.nodeHighlights.size).toBe(0);
  });
});
