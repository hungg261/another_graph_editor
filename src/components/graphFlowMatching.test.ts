import { describe, expect, it } from "vitest";
import { newOverlay } from "./graphAlgoUtils";
import { buildMaxFlow } from "./graphFlow";
import { buildKShortest, kShortestPaths } from "./graphKShortest";
import { buildMatching, edmondsBlossom } from "./graphMatching";
import { buildMinCostFlow, solveMinCostFlow } from "./graphMinCostFlow";
import { makeGraph, randomLines, rng } from "./testGraph";

/* NOTE: reference max flow (Edmonds-Karp on a capacity matrix) */
function refFlow(
  n: number,
  arcs: [number, number, number][],
  directed: boolean,
  s: number,
  t: number,
): number {
  const cap = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (const [u, v, c] of arcs) {
    cap[u][v] += c;
    if (!directed) cap[v][u] += c;
  }
  let flow = 0;
  for (;;) {
    const par = new Array<number>(n).fill(-1);
    par[s] = s;
    const q = [s];
    for (let i = 0; i < q.length && par[t] < 0; i++)
      for (let v = 0; v < n; v++)
        if (par[v] < 0 && cap[q[i]][v] > 0) {
          par[v] = q[i];
          q.push(v);
        }
    if (par[t] < 0) return flow;
    let f = Infinity;
    for (let v = t; v !== s; v = par[v]) f = Math.min(f, cap[par[v]][v]);
    for (let v = t; v !== s; v = par[v]) {
      cap[par[v]][v] -= f;
      cap[v][par[v]] += f;
    }
    flow += f;
  }
}

function randomFlowLines(seed: number, n: number, m: number): string[] {
  const r = rng(seed);
  const lines: string[] = [];
  for (let i = 1; i <= n; i++) lines.push(String(i));
  for (let k = 0; k < m; k++) {
    const a = 1 + Math.floor(r() * n);
    let b = 1 + Math.floor(r() * n);
    if (a === b) b = (b % n) + 1;
    lines.push(`${a} ${b} ${1 + Math.floor(r() * 9)}`);
  }
  return lines;
}

describe("buildMaxFlow", () => {
  it("computes the textbook example", () => {
    const tg = makeGraph(["1 2 3", "1 3 2", "2 3 1", "2 4 2", "3 4 3"], true);
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, "1", "4", ov);
    expect(ov.info.maxFlow).toBe(5);
  });

  it("falls back to source = smallest, sink = largest node", () => {
    const tg = makeGraph(["1 2 4", "2 3 4"], true);
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, undefined, undefined, ov);
    expect(ov.info.maxFlow).toBe(4);
  });

  it("uses unit capacities when edges are unweighted", () => {
    const tg = makeGraph(["1 2", "1 3", "2 4", "3 4", "1 4"], true);
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, "1", "4", ov);
    expect(ov.info.maxFlow).toBe(3);
  });

  it("returns 0 when the sink is unreachable", () => {
    const tg = makeGraph(["1 2 5", "3 4 5"], true);
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, "1", "4", ov);
    expect(ov.info.maxFlow).toBe(0);
  });

  it("ignores graphs with fewer than two nodes", () => {
    const tg = makeGraph("1", true);
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, "1", "1", ov);
    expect(ov.info.maxFlow).toBeUndefined();
  });

  it("matches a reference on random graphs, directed and undirected", () => {
    for (const directed of [true, false]) {
      for (let seed = 1; seed <= 60; seed++) {
        const n = 6;
        const tg = makeGraph(randomFlowLines(seed, n, 9), directed);
        const idx = (u: string) => tg.nodes.indexOf(u);
        const arcs = tg.edges.map((e) => {
          const [u, v] = e.split(" ");
          return [idx(u), idx(v), Number(tg.edgeLabels.get(e))] as [
            number,
            number,
            number,
          ];
        });
        const ov = newOverlay();
        buildMaxFlow(tg.g, directed, tg.nodes[0], tg.nodes[n - 1], ov);
        const expected = refFlow(n, arcs, directed, 0, n - 1);
        expect(ov.info.maxFlow, `seed ${seed} directed=${directed}`).toBe(
          expected,
        );
      }
    }
  });
});

/* NOTE: brute-force maximum matching by recursion over edges */
function refMatching(edges: [string, string][]): number {
  const go = (i: number, used: Set<string>): number => {
    if (i === edges.length) return 0;
    let best = go(i + 1, used);
    const [u, v] = edges[i];
    if (!used.has(u) && !used.has(v)) {
      used.add(u);
      used.add(v);
      best = Math.max(best, 1 + go(i + 1, used));
      used.delete(u);
      used.delete(v);
    }
    return best;
  };
  return go(0, new Set());
}

describe("buildMatching", () => {
  it("finds a perfect matching in a path of four nodes", () => {
    const tg = makeGraph("1 2\n2 3\n3 4");
    const ov = newOverlay();
    buildMatching(tg.g, ov);
    expect(ov.info.bipartite).toBe(true);
    expect(ov.info.matching).toBe(2);
    expect(tg.edges.filter((e) => ov.edges.get(e) === "accent")).toHaveLength(
      2,
    );
  });

  it("labels the two sides L and R", () => {
    const tg = makeGraph("1 2");
    const ov = newOverlay();
    buildMatching(tg.g, ov);
    expect(ov.badges.get("1")).toEqual(["L"]);
    expect(ov.badges.get("2")).toEqual(["R"]);
  });

  it("uses the blossom algorithm on an odd cycle", () => {
    const tg = makeGraph(["1 2", "2 3", "3 1"]);
    const ov = newOverlay();
    buildMatching(tg.g, ov);
    expect(ov.info.bipartite).toBe(false);
    expect(ov.info.matchingGeneral).toBe(true);
    expect(ov.info.matching).toBe(1);
  });

  it("matches brute force on random bipartite graphs", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const r = rng(seed);
      const lines = ["1", "2", "3", "4", "5", "6", "7", "8"];
      const pairs: [string, string][] = [];
      for (let k = 0; k < 9; k++) {
        const a = String(1 + Math.floor(r() * 4));
        const b = String(5 + Math.floor(r() * 4));
        lines.push(`${a} ${b}`);
        pairs.push([a, b]);
      }
      const tg = makeGraph(lines);
      const ov = newOverlay();
      buildMatching(tg.g, ov);
      expect(ov.info.matching, `seed ${seed}`).toBe(refMatching(pairs));
    }
  });
});

/* ---------- general matching (blossom) ---------- */

function randomGeneral(seed: number, n: number, m: number): [number, number][] {
  const r = rng(seed);
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (let k = 0, tries = 0; k < m && tries < 50 * m; tries++) {
    const a = Math.floor(r() * n);
    const b = Math.floor(r() * n);
    if (a === b) continue;
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([a, b]);
    k++;
  }
  return out;
}

const adjOf = (n: number, es: [number, number][]) => {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of es) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
};

const refSize = (es: [number, number][]) =>
  refMatching(es.map(([a, b]) => [String(a), String(b)] as [string, string]));

describe("edmondsBlossom", () => {
  it("handles the Petersen graph (perfect matching) and a 5-cycle", () => {
    const petersen: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 4], [4, 0],
      [0, 5], [1, 6], [2, 7], [3, 8], [4, 9],
      [5, 7], [7, 9], [9, 6], [6, 8], [8, 5],
    ];
    const r = edmondsBlossom(10, adjOf(10, petersen));
    expect(r.match.filter((x) => x >= 0)).toHaveLength(10);
    const c5 = edmondsBlossom(
      5,
      adjOf(5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]),
    );
    expect(c5.match.filter((x) => x >= 0)).toHaveLength(4);
  });

  it("matches brute force; D = nodes some maximum matching misses", () => {
    for (let seed = 1; seed <= 150; seed++) {
      const n = 4 + (seed % 6);
      const es = randomGeneral(seed, n, n + (seed % 5));
      const r = edmondsBlossom(n, adjOf(n, es));
      const size = refSize(es);
      expect(r.match.filter((x) => x >= 0).length / 2, `seed ${seed}`).toBe(
        size,
      );
      for (let v = 0; v < n; v++) {
        const rest = es.filter(([a, b]) => a !== v && b !== v);
        const missed = refSize(rest) === size;
        expect(r.even[v], `seed ${seed} node ${v}`).toBe(missed);
      }
    }
  });

  it("gives every node one badge in buildMatching", () => {
    const tg = makeGraph("1 2\n2 3\n3 1\n3 4");
    const ov = newOverlay();
    buildMatching(tg.g, ov);
    expect(ov.info.matching).toBe(2);
    for (const u of ["1", "2", "3", "4"]) expect(ov.badges.get(u)).toHaveLength(1);
  });
});

describe("weighted bipartite matching", () => {
  const lines = ["1 4 5", "1 5 1", "2 4 1", "2 5 3", "3 5 7"];
  it("max weight picks the heaviest matching", () => {
    const ov = newOverlay();
    buildMatching(makeGraph(lines).g, ov, "maxWeight");
    // 1-4 (5) + 3-5 (7) = 12 beats 1-4 + 2-5 (8)
    expect(ov.info.matchingWeight).toBe(12);
    expect(ov.info.matching).toBe(2);
  });
  it("min weight takes the cheapest maximum matching", () => {
    const ov = newOverlay();
    buildMatching(makeGraph(lines).g, ov, "minWeight");
    // the maximum size is 2: 1-5 (1) + 2-4 (1) = 2
    expect(ov.info.matching).toBe(2);
    expect(ov.info.matchingWeight).toBe(2);
  });
  it("agrees with brute force on random weighted bipartite graphs", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = rng(seed);
      const ls = ["1", "2", "3", "4", "5", "6"];
      const es: [string, string, number][] = [];
      for (let k = 0; k < 7; k++) {
        const a = String(1 + Math.floor(r() * 3));
        const b = String(4 + Math.floor(r() * 3));
        const w = Math.floor(r() * 9) - 2;
        ls.push(`${a} ${b} ${w}`);
        es.push([a, b, w]);
      }
      let bestMax = -Infinity;
      let bestMin = Infinity;
      let maxSize = 0;
      for (let mask = 0; mask < 1 << es.length; mask++) {
        const used = new Set<string>();
        let ok = true;
        let size = 0;
        let w = 0;
        for (let i = 0; i < es.length && ok; i++) {
          if (!(mask & (1 << i))) continue;
          const [a, b, x] = es[i];
          if (used.has(a) || used.has(b)) ok = false;
          used.add(a);
          used.add(b);
          size++;
          w += x;
        }
        if (!ok) continue;
        bestMax = Math.max(bestMax, w);
        if (size > maxSize) {
          maxSize = size;
          bestMin = w;
        } else if (size === maxSize) bestMin = Math.min(bestMin, w);
      }
      const tg = makeGraph(ls);
      const o1 = newOverlay();
      buildMatching(tg.g, o1, "maxWeight");
      expect(o1.info.matchingWeight, `max seed ${seed}`).toBe(bestMax);
      const o2 = newOverlay();
      buildMatching(tg.g, o2, "minWeight");
      expect(o2.info.matchingWeight, `min seed ${seed}`).toBe(bestMin);
    }
  });
  it("falls back with a note when unweighted or not bipartite", () => {
    const o1 = newOverlay();
    buildMatching(makeGraph("1 2").g, o1, "maxWeight");
    expect(o1.info.matchingNote).toBeTruthy();
    expect(o1.info.matching).toBe(1);
    const o2 = newOverlay();
    buildMatching(makeGraph("1 2 1\n2 3 1\n3 1 1").g, o2, "maxWeight");
    expect(o2.info.matchingNote).toBeTruthy();
  });
});

/* ---------- min-cost max-flow ---------- */

interface E {
  u: number;
  v: number;
  cap: number;
  cost: number;
}

// NOTE: reference on a dense matrix (random tests have one edge per pair)
function refMcmf(n: number, es: E[], s: number, t: number): [number, number] {
  const cap: number[][] = [];
  const cost: number[][] = [];
  for (let i = 0; i < n; i++) {
    cap.push(new Array<number>(n).fill(0));
    cost.push(new Array<number>(n).fill(0));
  }
  for (const e of es) {
    cap[e.u][e.v] = e.cap;
    cost[e.u][e.v] = e.cost;
    cost[e.v][e.u] = -e.cost;
  }
  let flow = 0;
  let total = 0;
  for (;;) {
    const d = new Array<number>(n).fill(Infinity);
    const par = new Array<number>(n).fill(-1);
    d[s] = 0;
    for (let it = 0; it < n; it++)
      for (let u = 0; u < n; u++)
        for (let v = 0; v < n; v++)
          if (cap[u][v] > 0 && d[u] + cost[u][v] < d[v]) {
            d[v] = d[u] + cost[u][v];
            par[v] = u;
          }
    if (d[t] === Infinity) return [flow, total];
    let f = Infinity;
    for (let v = t; v !== s; v = par[v]) f = Math.min(f, cap[par[v]][v]);
    for (let v = t; v !== s; v = par[v]) {
      cap[par[v]][v] -= f;
      cap[v][par[v]] += f;
    }
    flow += f;
    total += f * d[t];
  }
}

describe("min-cost max-flow", () => {
  it("solves a small network", () => {
    const tg = makeGraph(
      ["1 2 2:1", "1 3 1:3", "2 3 1:1", "2 4 1:4", "3 4 2:1"],
      true,
    );
    const ov = newOverlay();
    buildMinCostFlow(tg.g, tg.edgeLabels, true, "1", "4", ov);
    // paths 1-2-3-4 (1+1+1) and 1-3-4 (3+1) and 1-2-4 (1+4): flow 3
    expect(ov.info.minCostFlow).toEqual({ flow: 3, cost: 12 });
  });
  it("a plain number is a cost with capacity 1; no label is cost 0", () => {
    const tg = makeGraph(["1 2 5", "1 2 2", "2 3"], true);
    const ov = newOverlay();
    buildMinCostFlow(tg.g, tg.edgeLabels, true, "1", "3", ov);
    expect(ov.info.minCostFlow).toEqual({ flow: 1, cost: 2 });
  });
  it("reports bad labels and undirected negative costs", () => {
    const ov = newOverlay();
    const tg = makeGraph(["1 2 x"], true);
    buildMinCostFlow(tg.g, tg.edgeLabels, true, "1", "2", ov);
    expect(ov.info.minCostFlow).toHaveProperty("error");
    const ov2 = newOverlay();
    const tg2 = makeGraph(["1 2 1:-3"], false);
    buildMinCostFlow(tg2.g, tg2.edgeLabels, false, "1", "2", ov2);
    expect(ov2.info.minCostFlow).toHaveProperty("error");
  });
  it("handles negative costs on a DAG and detects negative cycles", () => {
    const r = solveMinCostFlow(
      3,
      [
        { u: 0, v: 1, cap: 1, cost: -5 },
        { u: 1, v: 2, cap: 1, cost: 2 },
        { u: 0, v: 2, cap: 1, cost: 1 },
      ],
      true,
      0,
      2,
    );
    expect(r).toMatchObject({ flow: 2, cost: -2, negativeCycle: false });
    const bad = solveMinCostFlow(
      4,
      [
        { u: 0, v: 1, cap: 1, cost: 0 },
        { u: 1, v: 2, cap: 5, cost: -3 },
        { u: 2, v: 1, cap: 5, cost: 1 },
        { u: 2, v: 3, cap: 1, cost: 0 },
      ],
      true,
      0,
      3,
    );
    expect(bad.negativeCycle).toBe(true);
  });
  it("matches a reference on random DAGs with signed costs", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const r = rng(seed);
      const n = 6;
      const es: E[] = [];
      for (let u = 0; u < n; u++)
        for (let v = u + 1; v < n; v++)
          if (r() < 0.5)
            es.push({
              u,
              v,
              cap: 1 + Math.floor(r() * 3),
              cost: Math.floor(r() * 9) - 3,
            });
      const got = solveMinCostFlow(n, es, true, 0, n - 1);
      const [f, c] = refMcmf(n, es, 0, n - 1);
      expect([got.flow, got.cost], `seed ${seed}`).toEqual([f, c]);
    }
  });
});

/* ---------- k shortest paths ---------- */

function allSimplePaths(
  tg: ReturnType<typeof makeGraph>,
  s: string,
  t: string,
): { edges: string[]; cost: number }[] {
  const out: { edges: string[]; cost: number }[] = [];
  const go = (u: string, seen: Set<string>, edges: string[], cost: number) => {
    if (u === t) {
      out.push({ edges: [...edges], cost });
      return;
    }
    for (const a of tg.g.arcs.get(u)!) {
      if (seen.has(a.to)) continue;
      seen.add(a.to);
      edges.push(a.edge);
      go(a.to, seen, edges, cost + a.w);
      edges.pop();
      seen.delete(a.to);
    }
  };
  go(s, new Set([s]), [], 0);
  return out.sort((a, b) => a.cost - b.cost);
}

describe("k shortest paths (Yen)", () => {
  it("lists paths in order on a small graph", () => {
    const tg = makeGraph(["1 2 1", "2 4 1", "1 3 2", "3 4 2", "2 3 1"], true);
    const p = kShortestPaths(tg.g, "1", "4", 5, true);
    expect(p.map((x) => x.cost)).toEqual([2, 4, 4]);
  });
  it("counts parallel edges as different paths", () => {
    const tg = makeGraph(["1 2 1", "1 2 1", "1 2 5"], false);
    expect(kShortestPaths(tg.g, "1", "2", 5, true)).toHaveLength(3);
  });
  it("matches enumeration on random graphs", () => {
    for (const directed of [true, false]) {
      for (let seed = 1; seed <= 60; seed++) {
        const tg = makeGraph(
          randomLines(seed, 6, 9, { weight: [0, 6] }),
          directed,
        );
        const k = 1 + (seed % 7);
        const got = kShortestPaths(tg.g, "1", "6", k, true).map((x) => x.cost);
        const want = allSimplePaths(tg, "1", "6")
          .slice(0, k)
          .map((x) => x.cost);
        expect(got, `seed ${seed} directed=${directed}`).toEqual(want);
      }
    }
  });
  it("overlay: accent for the last path, dashed before, error on negatives", () => {
    const tg = makeGraph(["1 2 1", "2 3 1", "1 3 5"], true);
    const ov = newOverlay();
    buildKShortest(tg.g, "1", "3", 2, ov);
    expect(ov.info.kShortest).toEqual({ k: 2, found: 2, length: 5 });
    expect(ov.edges.get("1 3 0")).toBe("accent");
    expect(ov.edges.get("1 2 0")).toBe("dashed");
    const ov2 = newOverlay();
    buildKShortest(makeGraph(["1 2 -1"], true).g, "1", "2", 2, ov2);
    expect(ov2.info.kShortest).toHaveProperty("error");
  });
});

describe("default source / sink with several testcases", () => {
  // NOTE: "⋅" is the hidden prefix of the second testcase
  const two = () => makeGraph(["1 2 5", "2 3 5", "⋅1 ⋅2 7", "⋅2 ⋅3 7"], true);

  it("max flow stays inside the first testcase", () => {
    const tg = two();
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, undefined, undefined, ov);
    expect(ov.info.maxFlow).toBe(5);
  });

  it("a typed source takes its sink from its own testcase", () => {
    const tg = two();
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, "⋅1", undefined, ov);
    expect(ov.info.maxFlow).toBe(7);
  });

  it("a typed sink takes its source from its own testcase", () => {
    const tg = two();
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, undefined, "⋅3", ov);
    expect(ov.info.maxFlow).toBe(7);
  });

  it("skips a first testcase with a single node", () => {
    const tg = makeGraph(["9", "⋅1 ⋅2 4"], true);
    const ov = newOverlay();
    buildMaxFlow(tg.g, true, undefined, undefined, ov);
    expect(ov.info.maxFlow).toBe(4);
  });

  it("k shortest paths stay inside one testcase", () => {
    const tg = two();
    const ov = newOverlay();
    buildKShortest(tg.g, undefined, undefined, 1, ov);
    expect(ov.info.kShortest).toMatchObject({ found: 1 });
  });
});
