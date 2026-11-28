import { describe, expect, it } from "vitest";
import { newOverlay } from "./graphAlgoUtils";
import {
  PathMaxIndex,
  buildInteractiveMST,
  buildSecondBestMST,
  kruskalForest,
} from "./graphMSTExchange";
import { makeGraph } from "./testGraph";

// NOTE: small seeded PRNG so failures are reproducible
function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RawEdge {
  u: string;
  v: string;
  w: number;
}

function randomGraph(rand: () => number): RawEdge[] {
  const n = 2 + Math.floor(rand() * 6);
  const m = 1 + Math.floor(rand() * 10);
  const edges: RawEdge[] = [];
  for (let i = 0; i < m; i++) {
    const a = Math.floor(rand() * n);
    let b = Math.floor(rand() * n);
    if (a === b) b = (b + 1) % n;
    edges.push({ u: String(a), v: String(b), w: 1 + Math.floor(rand() * 4) });
  }
  return edges;
}

const toLines = (edges: RawEdge[]) => edges.map((e) => `${e.u} ${e.v} ${e.w}`);

/* NOTE: every maximal spanning forest, found by trying every edge subset.
 * Returns the weights of the forests and, per forest, its edge indices.
 */
function allForests(edges: RawEdge[]): { weight: number; set: number[] }[] {
  const nodes = [...new Set(edges.flatMap((e) => [e.u, e.v]))];
  const countComps = (subset: number[]) => {
    const p = new Map(nodes.map((u) => [u, u]));
    const find = (x: string): string => (p.get(x) === x ? x : find(p.get(x)!));
    let acyclic = true;
    for (const i of subset) {
      const a = find(edges[i].u);
      const b = find(edges[i].v);
      if (a === b) acyclic = false;
      else p.set(a, b);
    }
    return { acyclic, comps: new Set(nodes.map(find)).size };
  };

  const full = countComps(edges.map((_, i) => i)).comps;
  const out: { weight: number; set: number[] }[] = [];
  for (let mask = 0; mask < 1 << edges.length; mask++) {
    const subset = edges.map((_, i) => i).filter((i) => (mask >> i) & 1);
    const { acyclic, comps } = countComps(subset);
    if (acyclic && comps === full) {
      out.push({ weight: subset.reduce((s, i) => s + edges[i].w, 0), set: subset });
    }
  }
  return out;
}

function secondBest(lines: string[], strict: boolean) {
  const { g } = makeGraph(lines);
  const ov = newOverlay();
  buildSecondBestMST(g, strict, ov);
  return { ov, info: ov.info.secondMst };
}

describe("kruskalForest", () => {
  it("sums the weights of a spanning forest", () => {
    const { g } = makeGraph(["1 2 1", "2 3 2", "1 3 2", "3 4 5", "2 4 7"]);
    const f = kruskalForest(g);
    expect(f.weight).toBe(8);
    expect(f.inTree.size).toBe(3);
  });
});

describe("PathMaxIndex", () => {
  it("returns the two largest distinct weights on a path", () => {
    const { g } = makeGraph(["1 2 3", "2 3 3", "3 4 1", "4 5 2"]);
    const idx = new PathMaxIndex(g, kruskalForest(g));
    const q = idx.query("1", "5")!;
    expect(q.m1).toBe(3);
    expect(q.m2).toBe(2);
    expect(idx.pathEdges("1", "5")).toHaveLength(4);
  });

  it("is undefined across different trees", () => {
    const { g } = makeGraph(["1 2 1", "3 4 1"]);
    const idx = new PathMaxIndex(g, kruskalForest(g));
    expect(idx.query("1", "3")).toBeUndefined();
    expect(idx.sameTree("1", "2")).toBe(true);
    expect(idx.sameTree("1", "3")).toBe(false);
    expect(idx.pathEdges("1", "3")).toEqual([]);
  });

  it("matches a naive walk on random trees", () => {
    const rand = rng(7);
    for (let t = 0; t < 100; t++) {
      const n = 2 + Math.floor(rand() * 12);
      const edges: RawEdge[] = [];
      for (let i = 1; i < n; i++) {
        edges.push({
          u: String(Math.floor(rand() * i)),
          v: String(i),
          w: 1 + Math.floor(rand() * 4),
        });
      }
      const { g } = makeGraph(toLines(edges));
      const idx = new PathMaxIndex(g, kruskalForest(g));

      const adj = new Map<string, { to: string; w: number }[]>();
      for (const e of edges) {
        adj.set(e.u, [...(adj.get(e.u) ?? []), { to: e.v, w: e.w }]);
        adj.set(e.v, [...(adj.get(e.v) ?? []), { to: e.u, w: e.w }]);
      }
      const pathWeights = (s: string, d: string): number[] => {
        const stack: [string, string, number[]][] = [[s, "", []]];
        while (stack.length) {
          const [x, from, ws] = stack.pop()!;
          if (x === d) return ws;
          for (const a of adj.get(x) ?? []) {
            if (a.to !== from) stack.push([a.to, x, [...ws, a.w]]);
          }
        }
        return [];
      };

      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) {
          const ws = pathWeights(String(a), String(b));
          const m1 = Math.max(...ws);
          const rest = ws.filter((x) => x < m1);
          const m2 = rest.length ? Math.max(...rest) : -Infinity;
          const q = idx.query(String(a), String(b))!;
          expect([q.m1, q.m2]).toEqual([m1, m2]);
        }
      }
    }
  });
});

describe("buildSecondBestMST", () => {
  const lines = ["1 2 1", "2 3 2", "1 3 2", "3 4 5", "2 4 7"];

  it("non-strict allows an equal-weight swap", () => {
    expect(secondBest(lines, false).info).toEqual({ weight: 8, mstWeight: 8 });
  });

  it("strict skips equal-weight swaps", () => {
    expect(secondBest(lines, true).info).toEqual({ weight: 9, mstWeight: 8 });
  });

  it("marks the added and the removed edge", () => {
    const { ov } = secondBest(lines, true);
    const marks = [...ov.edges.values()];
    expect(marks.filter((h) => h === "accent")).toHaveLength(1);
    expect(marks.filter((h) => h === "alert")).toHaveLength(1);
  });

  it("is null for a tree (nothing to swap in)", () => {
    expect(secondBest(["1 2 1", "2 3 2"], false).info).toBeNull();
    expect(secondBest(["1 2 1", "2 3 2"], true).info).toBeNull();
  });

  it("is null for strict when every weight is equal", () => {
    expect(secondBest(["1 2 1", "2 3 1", "1 3 1"], true).info).toBeNull();
    expect(secondBest(["1 2 1", "2 3 1", "1 3 1"], false).info).toEqual({
      weight: 2,
      mstWeight: 2,
    });
  });

  it("works on a forest", () => {
    const r = secondBest(["1 2 1", "2 3 1", "1 3 4", "5 6 2"], true);
    // NOTE: add 1-3 (4), drop a weight-1 edge: 4 + 4 - 1
    expect(r.info).toEqual({ weight: 7, mstWeight: 4 });
  });

  it("shows nothing without numeric weights", () => {
    const { g } = makeGraph(["1 2", "2 3", "1 3"]);
    const ov = newOverlay();
    buildSecondBestMST(g, false, ov);
    expect(ov.info.secondMst).toBeUndefined();
    expect(ov.edges.size).toBe(0);
  });

  it("matches brute force on random graphs", () => {
    const rand = rng(12345);
    for (let t = 0; t < 300; t++) {
      const edges = randomGraph(rand);
      const forests = allForests(edges);
      const mst = Math.min(...forests.map((f) => f.weight));
      const { g } = makeGraph(toLines(edges));
      const base = kruskalForest(g);
      expect(base.weight).toBe(mst);

      // NOTE: the chosen MST as a set of edge indices, to exclude it
      const chosen = [...base.inTree].map((key) => {
        const [u, v, r] = key.split(" ");
        let seen = -1;
        return edges.findIndex((e) => {
          const [a, b] = e.u <= e.v ? [e.u, e.v] : [e.v, e.u];
          if (a === u && b === v) seen++;
          return a === u && b === v && seen === Number(r);
        });
      });
      const sameAsChosen = (set: number[]) =>
        set.length === chosen.length && set.every((i) => chosen.includes(i));

      const nonStrict = Math.min(
        ...forests.filter((f) => !sameAsChosen(f.set)).map((f) => f.weight),
      );
      const strict = Math.min(
        ...forests.filter((f) => f.weight > mst).map((f) => f.weight),
      );

      const ns = secondBest(toLines(edges), false).info;
      const st = secondBest(toLines(edges), true).info;
      if (nonStrict === Infinity) expect(ns).toBeNull();
      else expect(ns?.weight, JSON.stringify(edges)).toBe(nonStrict);
      if (strict === Infinity) expect(st).toBeNull();
      else expect(st?.weight, JSON.stringify(edges)).toBe(strict);
    }
  });
});

describe("buildInteractiveMST", () => {
  const lines = ["1 2 1", "2 3 4", "3 4 2", "5 6 3"];

  function query(u: string, v: string, w: number) {
    const { g } = makeGraph(lines);
    const ov = newOverlay();
    buildInteractiveMST(g, u, v, w, ov);
    return ov;
  }

  it("replaces the heaviest edge of the cycle", () => {
    const ov = query("1", "4", 3);
    expect(ov.info.mstQuery).toEqual({
      status: "replace",
      oldWeight: 10,
      newWeight: 9,
    });
    expect([...ov.edges.values()]).toContain("alert");
    expect(ov.ghostEdges).toHaveLength(1);
  });

  it("keeps the MST when the new edge is not lighter", () => {
    const ov = query("1", "4", 4);
    expect(ov.info.mstQuery?.status).toBe("keep");
    expect(ov.info.mstQuery?.newWeight).toBe(10);
    expect(query("1", "4", 9).info.mstQuery?.status).toBe("keep");
  });

  it("joins two trees without removing anything", () => {
    const ov = query("1", "5", 8);
    expect(ov.info.mstQuery).toEqual({
      status: "join",
      oldWeight: 10,
      newWeight: 18,
    });
    expect([...ov.edges.values()]).not.toContain("alert");
  });

  it("ignores a self loop", () => {
    const ov = query("2", "2", 1);
    expect(ov.info.mstQuery?.status).toBe("loop");
    expect(ov.ghostEdges).toHaveLength(0);
  });

  it("shows nothing without u, v or w", () => {
    const { g } = makeGraph(lines);
    const ov = newOverlay();
    buildInteractiveMST(g, undefined, "2", 1, ov);
    buildInteractiveMST(g, "1", "2", undefined, ov);
    expect(ov.info.mstQuery).toBeUndefined();
  });

  it("matches re-running Kruskal with the extra edge", () => {
    const rand = rng(999);
    for (let t = 0; t < 300; t++) {
      const edges = randomGraph(rand);
      const nodes = [...new Set(edges.flatMap((e) => [e.u, e.v]))];
      const u = nodes[Math.floor(rand() * nodes.length)];
      const v = nodes[Math.floor(rand() * nodes.length)];
      const w = Math.floor(rand() * 7) - 1;

      const { g } = makeGraph(toLines(edges));
      const ov = newOverlay();
      buildInteractiveMST(g, u, v, w, ov);

      const withExtra = u === v ? edges : [...edges, { u, v, w }];
      const expected = kruskalForest(makeGraph(toLines(withExtra)).g).weight;
      expect(ov.info.mstQuery?.newWeight, JSON.stringify({ edges, u, v, w })).toBe(
        expected,
      );
    }
  });
});
