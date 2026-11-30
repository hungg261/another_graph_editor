import { describe, expect, it } from "vitest";
import { DiffGraph, checkIsomorphic, diffGraphs } from "./graphDiff";
import { padNode } from "./utils";

// NOTE: a graph of testcase `tab`: "1-2" is an edge, "1-2:5" an edge of weight 5.
// Parallel edges get the next index, the way the parser numbers them.
function graph(tab: number, nodes: string[], edgeSpec: string[]): DiffGraph {
  const pad = (u: string) => padNode(u, tab, "edges");
  const labels = new Map<string, string>();
  const count = new Map<string, number>();
  const edges = edgeSpec.map((spec) => {
    const [ends, w] = spec.split(":");
    const [u, v] = ends.split("-");
    const base = [u, v].sort().join(" ");
    const r = count.get(base) ?? 0;
    count.set(base, r + 1);
    const key = `${pad(u)} ${pad(v)} ${r}`;
    if (w !== undefined) labels.set(key, w);
    return key;
  });
  return { nodes: nodes.map(pad), edges, labels };
}

const cycle = (tab: number, names: string[]) =>
  graph(
    tab,
    names,
    names.map((u, i) => `${u}-${names[(i + 1) % names.length]}`),
  );

describe("diffGraphs", () => {
  it("ignores the testcase prefix", () => {
    const a = graph(0, ["1", "2", "3"], ["1-2", "2-3"]);
    const b = graph(3, ["1", "2", "3"], ["1-2", "2-3"]);
    expect(diffGraphs(a, b, false).same).toBe(true);
  });

  it("finds extra and missing edges and nodes", () => {
    const expected = graph(0, ["1", "2", "3"], ["1-2", "2-3"]);
    const output = graph(1, ["1", "2", "4"], ["1-2", "2-4"]);
    const d = diffGraphs(expected, output, false);
    expect(d.extraNodes).toEqual([padNode("4", 1, "edges")]);
    expect(d.missingNodes).toEqual([padNode("3", 0, "edges")]);
    expect(d.extraEdges).toHaveLength(1);
    expect(d.missingEdges).toHaveLength(1);
    expect(d.same).toBe(false);
  });

  it("reads an undirected edge in either order", () => {
    const a = graph(0, ["1", "2"], ["1-2"]);
    const b = graph(1, ["1", "2"], ["2-1"]);
    expect(diffGraphs(a, b, false).same).toBe(true);
    expect(diffGraphs(a, b, true).same).toBe(false);
  });

  it("counts parallel edges", () => {
    const a = graph(0, ["1", "2"], ["1-2", "1-2"]);
    const b = graph(1, ["1", "2"], ["1-2"]);
    const d = diffGraphs(a, b, false);
    expect(d.missingEdges).toHaveLength(1);
    expect(d.extraEdges).toHaveLength(0);
  });

  it("reports a different weight, not a missing and an extra edge", () => {
    const a = graph(0, ["1", "2", "3"], ["1-2:5", "2-3:1"]);
    const b = graph(1, ["1", "2", "3"], ["1-2:7", "2-3:1"]);
    const d = diffGraphs(a, b, false);
    expect(d.weightMismatch).toHaveLength(1);
    expect(d.extraEdges).toHaveLength(0);
    expect(d.missingEdges).toHaveLength(0);
    expect(d.same).toBe(false);
  });

  it("matches parallel edges by weight", () => {
    const a = graph(0, ["1", "2"], ["1-2:3", "1-2:9"]);
    const b = graph(1, ["1", "2"], ["1-2:9", "1-2:3"]);
    expect(diffGraphs(a, b, false).same).toBe(true);
  });

  it("counts self-loops", () => {
    const a = graph(0, ["1"], ["1-1"]);
    const b = graph(1, ["1"], []);
    expect(diffGraphs(a, b, false).missingEdges).toHaveLength(1);
  });
});

describe("checkIsomorphic", () => {
  it("finds a relabelled cycle", () => {
    const a = cycle(0, ["1", "2", "3", "4", "5"]);
    const b = cycle(1, ["c", "a", "e", "b", "d"]);
    const r = checkIsomorphic(a, b, false);
    expect(r.result).toBe("yes");
    expect(r.mapping!.size).toBe(5);
    // NOTE: the mapping really carries edges onto edges
    const outEdges = new Set(
      b.edges.map((e) => e.split(" ").slice(0, 2).map((x) => x.replace(/⋅/g, "")).sort().join()),
    );
    for (const e of a.edges) {
      const [u, v] = e.split(" ").slice(0, 2).map((x) => x.replace(/⋅/g, ""));
      const image = [r.mapping!.get(u)!, r.mapping!.get(v)!].sort().join();
      expect(outEdges.has(image)).toBe(true);
    }
  });

  it("tells a 6-cycle from two triangles (same degrees)", () => {
    const a = cycle(0, ["1", "2", "3", "4", "5", "6"]);
    const b = graph(1, ["1", "2", "3", "4", "5", "6"], [
      "1-2", "2-3", "3-1", "4-5", "5-6", "6-4",
    ]);
    expect(checkIsomorphic(a, b, false).result).toBe("no");
  });

  it("rejects different sizes quickly", () => {
    const a = cycle(0, ["1", "2", "3"]);
    const b = cycle(1, ["1", "2", "3", "4"]);
    expect(checkIsomorphic(a, b, false).result).toBe("no");
    const c = graph(2, ["1", "2", "3"], ["1-2", "2-3"]);
    expect(checkIsomorphic(a, c, false).result).toBe("no");
  });

  it("respects direction", () => {
    const a = graph(0, ["1", "2", "3"], ["1-2", "2-3"]);
    const star = graph(1, ["1", "2", "3"], ["2-1", "2-3"]);
    expect(checkIsomorphic(a, star, true).result).toBe("no");
    expect(checkIsomorphic(a, star, false).result).toBe("yes");
  });

  it("ignores weights and names", () => {
    const a = graph(0, ["1", "2"], ["1-2:5"]);
    const b = graph(1, ["x", "y"], ["x-y:9"]);
    expect(checkIsomorphic(a, b, false).result).toBe("yes");
  });

  it("counts parallel edges and self-loops", () => {
    const a = graph(0, ["1", "2"], ["1-2", "1-2"]);
    const b = graph(1, ["1", "2"], ["1-2", "1-1"]);
    expect(checkIsomorphic(a, b, false).result).toBe("no");
  });

  it("handles a path of 200 nodes against a shuffled copy", () => {
    const n = 200;
    const names = Array.from({ length: n }, (_, i) => String(i + 1));
    const shuffled = [...names].reverse().sort((x, y) => (Number(x) % 7) - (Number(y) % 7));
    const edges = (ns: string[]) => ns.slice(1).map((u, i) => `${ns[i]}-${u}`);
    const a = graph(0, names, edges(names));
    const b = graph(1, names, edges(shuffled));
    expect(checkIsomorphic(a, b, false).result).toBe("yes");
  });
});
