import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  MAX_OUT_EDGES,
  SourceGraph,
  TRANSFORMS,
  TransformResult,
  sourceOf,
  toEdgeLines,
  toLabelLines,
  transformGraph,
} from "./graphTransforms";
import { Graph } from "../types";

const names = (n: number) => Array.from({ length: n }, (_, i) => String(i));

function src(n: number, pairs: [number, number][], directed: boolean, weights = false): SourceGraph {
  return {
    nodes: names(n),
    edges: pairs.map(([u, v], i) => ({ u: String(u), v: String(v), w: weights ? String(i + 1) : "" })),
    labels: new Map(),
    directed,
  };
}

// NOTE: simple random graph on n <= 8 nodes
const graphs = (directed: boolean, multi = false) =>
  fc.integer({ min: 1, max: 8 }).chain((n) =>
    fc
      .array(fc.tuple(fc.integer({ min: 0, max: n - 1 }), fc.integer({ min: 0, max: n - 1 })), { maxLength: 14 })
      .map((pairs) => {
        const seen = new Set<string>();
        const kept: [number, number][] = [];
        for (const [u, v] of pairs) {
          if (u === v) continue;
          const key = directed || multi ? `${u} ${v}` : `${Math.min(u, v)} ${Math.max(u, v)}`;
          if (!multi && seen.has(key)) continue;
          seen.add(key);
          kept.push([u, v]);
        }
        return src(n, kept, directed);
      }),
  );

// NOTE: reachability by Floyd–Warshall (undirected edges both ways)
function reach(s: SourceGraph): boolean[][] {
  const n = s.nodes.length;
  const r = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
  for (const { u, v } of s.edges) {
    r[+u][+v] = true;
    if (!s.directed) r[+v][+u] = true;
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (r[i][k] && r[k][j]) r[i][j] = true;
  return r;
}

const pairKey = (directed: boolean, a: string, b: string) => (directed || a <= b ? `${a} ${b}` : `${b} ${a}`);
const edgeSet = (r: TransformResult, directed: boolean) => new Set(r.edges.map(([a, b]) => pairKey(directed, a, b)));
const asSource = (r: TransformResult, directed: boolean): SourceGraph => ({
  nodes: r.nodes,
  edges: r.edges.map(([u, v, w]) => ({ u, v, w })),
  labels: r.labels,
  directed,
});
const ok = (r: TransformResult) => {
  expect(r.error).toBeUndefined();
  return r;
};

describe("complement", () => {
  it("joins exactly the pairs that are not joined, both ways of graph", () => {
    for (const directed of [false, true]) {
      fc.assert(
        fc.property(graphs(directed), (s) => {
          const r = ok(transformGraph("complement", s));
          const had = edgeSet({ ...r, edges: s.edges.map((e) => [e.u, e.v, ""]) }, directed);
          const got = edgeSet(r, directed);
          for (const a of s.nodes) {
            for (const b of s.nodes) {
              if (a === b || (!directed && a > b)) continue;
              expect(got.has(pairKey(directed, a, b))).toBe(!had.has(pairKey(directed, a, b)));
            }
          }
        }),
      );
    }
  });

  it("is its own inverse on simple graphs", () => {
    fc.assert(
      fc.property(graphs(false), (s) => {
        const back = ok(transformGraph("complement", asSource(ok(transformGraph("complement", s)), false)));
        const orig = edgeSet({ ...back, edges: s.edges.map((e) => [e.u, e.v, ""]) }, false);
        expect(edgeSet(back, false)).toEqual(orig);
      }),
    );
  });
});

describe("transpose", () => {
  it("reverses every arrow and twice gives the original, weights kept", () => {
    const s = src(3, [[0, 1], [1, 2]], true, true);
    const t = ok(transformGraph("transpose", s));
    expect(t.edges).toEqual([["1", "0", "1"], ["2", "1", "2"]]);
    const back = ok(transformGraph("transpose", asSource(t, true)));
    expect(back.edges).toEqual([["0", "1", "1"], ["1", "2", "2"]]);
  });

  it("needs a directed graph", () => {
    expect(transformGraph("transpose", src(2, [[0, 1]], false)).error).toMatch(/directed/);
  });
});

describe("line graph", () => {
  it("undirected: one node per edge, joined when they share an end", () => {
    fc.assert(
      fc.property(graphs(false, true), (s) => {
        const r = ok(transformGraph("lineGraph", s));
        expect(r.nodes).toHaveLength(s.edges.length);
        const want = new Set<string>();
        s.edges.forEach((a, i) =>
          s.edges.forEach((b, j) => {
            if (i < j && (a.u === b.u || a.u === b.v || a.v === b.u || a.v === b.v)) {
              want.add(pairKey(false, String(i + 1), String(j + 1)));
            }
          }),
        );
        expect(edgeSet(r, false)).toEqual(want);
      }),
    );
  });

  it("directed: first edge ends where the second starts", () => {
    fc.assert(
      fc.property(graphs(true, true), (s) => {
        const r = ok(transformGraph("lineGraph", s));
        const want = new Set<string>();
        s.edges.forEach((a, i) =>
          s.edges.forEach((b, j) => {
            if (i !== j && a.v === b.u) want.add(`${i + 1} ${j + 1}`);
          }),
        );
        expect(edgeSet(r, true)).toEqual(want);
      }),
    );
  });

  it("labels each node with its ends", () => {
    const r = ok(transformGraph("lineGraph", src(3, [[0, 1], [1, 2]], false)));
    expect([...r.labels]).toEqual([["1", "0-1"], ["2", "1-2"]]);
    expect(r.edges).toEqual([["1", "2", ""]]);
  });
});

describe("square and transitive closure", () => {
  it("square joins pairs at most 2 steps apart", () => {
    for (const directed of [false, true]) {
      fc.assert(
        fc.property(graphs(directed), (s) => {
          const r = ok(transformGraph("square", s));
          const one = new Set<string>();
          for (const e of s.edges) {
            one.add(`${e.u} ${e.v}`);
            if (!directed) one.add(`${e.v} ${e.u}`);
          }
          const within = (a: string, b: string) =>
            one.has(`${a} ${b}`) || s.nodes.some((m) => one.has(`${a} ${m}`) && one.has(`${m} ${b}`));
          const got = edgeSet(r, directed);
          for (const a of s.nodes) {
            for (const b of s.nodes) {
              if (a === b || (!directed && a > b)) continue;
              expect(got.has(pairKey(directed, a, b)), `${a}->${b}`).toBe(within(a, b));
            }
          }
        }),
      );
    }
  });

  it("closure joins every reachable pair (Floyd–Warshall)", () => {
    for (const directed of [false, true]) {
      fc.assert(
        fc.property(graphs(directed), (s) => {
          const r = ok(transformGraph("closure", s));
          const reachable = reach(s);
          const got = edgeSet(r, directed);
          s.nodes.forEach((a, i) =>
            s.nodes.forEach((b, j) => {
              if (i === j || (!directed && i > j)) return;
              expect(got.has(pairKey(directed, a, b)), `${a}->${b}`).toBe(reachable[i][j]);
            }),
          );
        }),
      );
    }
  });
});

describe("condensation", () => {
  it("one node per strongly connected component, and the result is a DAG", () => {
    fc.assert(
      fc.property(graphs(true), (s) => {
        const r = ok(transformGraph("condensation", s));
        const re = reach(s);
        const same = (i: number, j: number) => re[i][j] && re[j][i];
        const classes = new Set(s.nodes.map((_, i) => Math.min(...s.nodes.map((_, j) => j).filter((j) => same(i, j)))));
        expect(r.nodes).toHaveLength(classes.size);
        // NOTE: every label lists the members of one class
        const lists = [...r.labels.values()].map((l) => l.split(",").map(Number).sort((a, b) => a - b).join(","));
        const want = [...classes].map((c) =>
          s.nodes.map((_, j) => j).filter((j) => same(c, j)).join(","),
        );
        expect(lists.sort()).toEqual(want.sort());
        // NOTE: sources first: every edge goes to a larger number, so no cycle
        for (const [a, b] of r.edges) expect(Number(a)).toBeLessThan(Number(b));
        // NOTE: an edge exists exactly when some arrow joins the two classes
        const cls = (u: string) => [...r.labels].find(([, l]) => l.split(",").includes(u))![0];
        const need = new Set(s.edges.filter((e) => cls(e.u) !== cls(e.v)).map((e) => `${cls(e.u)} ${cls(e.v)}`));
        expect(edgeSet(r, true)).toEqual(need);
      }),
    );
  });

  it("a cycle collapses to one node; needs a directed graph", () => {
    const r = ok(transformGraph("condensation", src(3, [[0, 1], [1, 2], [2, 0]], true)));
    expect(r.nodes).toEqual(["1"]);
    expect(r.labels.get("1")).toBe("0,1,2");
    expect(transformGraph("condensation", src(2, [[0, 1]], false)).error).toMatch(/directed/);
  });
});

describe("bridge tree", () => {
  const components = (s: SourceGraph, skip = -1) => {
    const p = names(s.nodes.length).map((_, i) => i);
    const find = (x: number): number => (p[x] === x ? x : (p[x] = find(p[x])));
    s.edges.forEach((e, i) => i !== skip && (p[find(+e.u)] = find(+e.v)));
    return new Set(p.map((_, i) => find(i))).size;
  };

  it("its edges are exactly the bridges (remove each edge and look)", () => {
    fc.assert(
      fc.property(graphs(false, true), (s) => {
        const r = ok(transformGraph("bridgeTree", s));
        const base = components(s);
        const bridges = s.edges.filter((_, i) => components(s, i) > base);
        expect(r.edges).toHaveLength(bridges.length);
        // NOTE: a forest: as many edges as nodes minus components
        expect(r.nodes.length - r.edges.length).toBe(base);
        // NOTE: the ends of each bridge sit in different 2-edge-connected components
        const cls = (u: string) => [...r.labels].find(([, l]) => l.split(",").includes(u))![0];
        const got = new Set(r.edges.map(([a, b]) => pairKey(false, a, b)));
        const want = new Set(bridges.map((b) => pairKey(false, cls(b.u), cls(b.v))));
        expect(got).toEqual(want);
      }),
    );
  });

  it("a cycle with a tail", () => {
    const r = ok(transformGraph("bridgeTree", src(5, [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4]], false, true)));
    expect(r.nodes).toHaveLength(3);
    expect(r.edges.map((e) => e[2]).sort()).toEqual(["4", "5"]);
  });

  it("parallel edges are not bridges", () => {
    const r = ok(transformGraph("bridgeTree", src(2, [[0, 1], [0, 1]], false)));
    expect(r.nodes).toHaveLength(1);
    expect(r.edges).toHaveLength(0);
  });

  it("needs an undirected graph", () => {
    expect(transformGraph("bridgeTree", src(2, [[0, 1]], true)).error).toMatch(/undirected/);
  });
});

describe("block-cut tree", () => {
  const compCount = (n: number, edges: { u: string; v: string }[], drop = -1) => {
    const p = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (p[x] === x ? x : (p[x] = find(p[x])));
    edges.forEach((e) => +e.u !== drop && +e.v !== drop && (p[find(+e.u)] = find(+e.v)));
    return new Set(p.map((_, i) => find(i)).filter((_, i) => i !== drop)).size;
  };

  it("cut vertices are exactly the vertices whose removal splits a component", () => {
    fc.assert(
      fc.property(graphs(false), (s) => {
        const r = ok(transformGraph("blockCutTree", s));
        const n = s.nodes.length;
        const base = compCount(n, s.edges);
        const cuts = s.nodes.filter((u) => compCount(n, s.edges, +u) > base - (s.edges.every((e) => e.u !== u && e.v !== u) ? 1 : 0));
        const got = r.nodes.filter((x) => !x.startsWith("B"));
        expect(got.sort()).toEqual(cuts.sort());
        // NOTE: a forest, one tree per component
        expect(r.nodes.length - r.edges.length).toBe(base);
        // NOTE: every edge joins a block to a cut vertex that lies in it
        for (const [a, b] of r.edges) {
          const block = a.startsWith("B") ? a : b;
          const cut = a.startsWith("B") ? b : a;
          expect(r.labels.get(block)!.split(",")).toContain(cut);
        }
      }),
    );
  });

  it("two triangles sharing a node", () => {
    const r = ok(transformGraph("blockCutTree", src(5, [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]], false)));
    expect(r.nodes.sort()).toEqual(["2", "B1", "B2"]);
    expect(r.edges).toHaveLength(2);
    expect([...r.labels.values()].filter((l) => l.includes(",")).sort()).toEqual(["0,1,2", "2,3,4"]);
  });

  it("a bridge is a block of two; an isolated node is a block of one", () => {
    const r = ok(transformGraph("blockCutTree", src(3, [[0, 1]], false)));
    expect(r.nodes.sort()).toEqual(["B1", "B2"]);
    expect(r.edges).toHaveLength(0);
    expect([...r.labels.values()].sort()).toEqual(["0,1", "2"]);
  });
});

describe("general", () => {
  it("every transform has a hint and a requirement that is checked", () => {
    for (const t of TRANSFORMS) {
      expect(t.hint.length, t.id).toBeGreaterThan(10);
      if (t.needs !== undefined) {
        const wrong = transformGraph(t.id, src(2, [[0, 1]], t.needs === "undirected"));
        expect(wrong.error, t.id).toMatch(t.needs === "directed" ? /directed/ : /undirected/);
      }
    }
  });

  it("an empty tab is refused", () => {
    expect(transformGraph("complement", src(0, [], false)).error).toMatch(/no graph/);
  });

  it("refuses a result that is too big", () => {
    const n = 150;
    const s = src(n, [], false);
    const r = transformGraph("complement", s);
    expect(n * (n - 1) / 2).toBeGreaterThan(MAX_OUT_EDGES);
    expect(r.error).toMatch(/Too big/);
  });

  it("ignores self-loops", () => {
    const r = ok(transformGraph("complement", src(2, [[0, 0]], false)));
    expect(r.edges).toEqual([["0", "1", ""]]);
    expect(ok(transformGraph("lineGraph", src(2, [[0, 0], [0, 1]], false))).nodes).toEqual(["1"]);
  });

  it("text for a new tab: edges, lone nodes, labels in the editor's order", () => {
    const r = ok(transformGraph("complement", src(3, [[0, 1]], false)));
    expect(toEdgeLines(r)).toBe("0 2\n1 2");
    const lone = ok(transformGraph("bridgeTree", src(3, [[0, 1]], false)));
    expect(toEdgeLines(lone)).toBe("1 2\n3");
    const lab = ok(transformGraph("condensation", src(3, [[0, 1], [1, 0]], true)));
    // NOTE: {0,1} and the lone node 2: two nodes, no edge, each written alone
    expect(toEdgeLines(lab)).toBe("1\n2");
    // NOTE: both are sources, so either order is right; one label per node
    expect(toLabelLines(lab, "_").split(" ").sort()).toEqual(["0,1", "2"]);
    expect(toLabelLines(ok(transformGraph("transpose", src(2, [[0, 1]], true))), "_")).toBe("");
  });

  it("reads a tab's Graph: names without the hidden prefix, weights and labels", () => {
    const g: Graph = {
      nodes: ["⋅b", "⋅a"],
      adj: new Map(),
      rev: new Map(),
      edges: ["⋅a ⋅b 0"],
      selfLoops: [],
      edgeLabels: new Map([["⋅a ⋅b 0", "7"]]),
      nodeLabels: new Map([["⋅a", "start"]]),
      nodeWeights: new Map(),
    };
    const s = sourceOf(g, true);
    expect(s.nodes).toEqual(["a", "b"]);
    expect(s.edges).toEqual([{ u: "a", v: "b", w: "7" }]);
    expect([...s.labels]).toEqual([["a", "start"]]);
    expect(ok(transformGraph("transpose", s)).edges).toEqual([["b", "a", "7"]]);
  });
});
