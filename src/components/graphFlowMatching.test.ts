import { describe, expect, it } from "vitest";
import { newOverlay } from "./graphAlgoUtils";
import { buildMaxFlow } from "./graphFlow";
import { buildMatching } from "./graphMatching";
import { makeGraph, rng } from "./testGraph";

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

  it("reports an odd cycle instead of matching", () => {
    const tg = makeGraph("1 2\n2 3\n3 1");
    const ov = newOverlay();
    buildMatching(tg.g, ov);
    expect(ov.info.bipartite).toBe(false);
    expect(ov.info.matching).toBeUndefined();
    expect(tg.edges.every((e) => ov.edges.get(e) === "alert")).toBe(true);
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
