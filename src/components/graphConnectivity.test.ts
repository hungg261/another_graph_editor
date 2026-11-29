import { describe, expect, it } from "vitest";
import { buildBridges, buildCuts } from "./graphBridges";
import { buildComponents, buildSCComponents } from "./graphComponents";
import { buildCondensation, stronglyConnected } from "./graphCondensation";
import { newOverlay } from "./graphAlgoUtils";
import { adjMaps, makeGraph, randomLines } from "./testGraph";

/* NOTE: brute force helpers over the "u v r" edge keys */
function countComponents(nodes: string[], edges: string[]): number {
  const parent = new Map(nodes.map((u) => [u, u]));
  const find = (x: string): string =>
    parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!);
  for (const e of edges) {
    const [u, v] = e.split(" ");
    parent.set(find(u), find(v));
  }
  return new Set(nodes.map(find)).size;
}

function reach(nodes: string[], edges: string[], s: string): Set<string> {
  const seen = new Set([s]);
  const q = [s];
  for (let i = 0; i < q.length; i++) {
    for (const e of edges) {
      const [u, v] = e.split(" ");
      if (u === q[i] && !seen.has(v)) {
        seen.add(v);
        q.push(v);
      }
    }
  }
  return seen;
}

// NOTE: BridgeMap is keyed by "u v" (both directions), without the "r" index
const pair = (e: string) => e.split(" ").slice(0, 2).join(" ");

describe("buildBridges / buildCuts", () => {
  it("finds the bridge between two triangles", () => {
    const tg = makeGraph("1 2\n2 3\n3 1\n3 4\n4 5\n5 6\n6 4");
    const bridges = buildBridges(tg.nodes, tg.edges);
    const found = tg.edges.filter((e) => bridges.get(pair(e)));
    expect(found).toEqual(["3 4 0"]);
    const { adj, rev } = adjMaps(tg);
    const cuts = buildCuts(tg.nodes, adj, rev);
    expect(tg.nodes.filter((u) => cuts.get(u)).sort()).toEqual(["3", "4"]);
  });

  it("does not report a parallel edge as a bridge", () => {
    const tg = makeGraph("1 2\n1 2\n2 3");
    const bridges = buildBridges(tg.nodes, tg.edges);
    expect(tg.edges.filter((e) => bridges.get(pair(e)))).toEqual(["2 3 0"]);
  });

  it("matches deleting each edge / vertex on random graphs", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const tg = makeGraph(randomLines(seed, 8, 7 + (seed % 4), { multi: true }));
      const base = countComponents(tg.nodes, tg.edges);

      const bridges = buildBridges(tg.nodes, tg.edges);
      for (const e of tg.edges) {
        const without = tg.edges.filter((x) => x !== e);
        const isBridge = countComponents(tg.nodes, without) > base;
        expect(!!bridges.get(pair(e)), `seed ${seed} edge ${e}`).toBe(isBridge);
      }

      const { adj, rev } = adjMaps(tg);
      const cuts = buildCuts(tg.nodes, adj, rev);
      for (const u of tg.nodes) {
        const rest = tg.nodes.filter((x) => x !== u);
        const edges = tg.edges.filter((e) => !e.split(" ").slice(0, 2).includes(u));
        // NOTE: removing an isolated vertex lowers the count by one
        const isCut = countComponents(rest, edges) > base - (tg.edges.some((e) => e.split(" ").slice(0, 2).includes(u)) ? 0 : 1);
        expect(!!cuts.get(u), `seed ${seed} node ${u}`).toBe(isCut);
      }
    }
  });
});

describe("buildComponents", () => {
  it("colors weakly connected components 1..k in node order", () => {
    const tg = makeGraph("1 2\n3 4\n5", true);
    const { adj, rev } = adjMaps(tg);
    const color = buildComponents(tg.nodes, adj, rev);
    expect(tg.nodes.map((u) => color.get(u))).toEqual([1, 1, 2, 2, 3]);
  });
});

describe("strongly connected components", () => {
  it("Tarjan matches mutual reachability on random digraphs", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const tg = makeGraph(randomLines(seed, 7, 9), true);
      const comps = stronglyConnected(tg.g);
      const compOf = new Map<string, number>();
      comps.forEach((c, i) => c.forEach((u) => compOf.set(u, i)));
      expect([...compOf.keys()].sort()).toEqual([...tg.nodes].sort());
      const r = new Map(tg.nodes.map((u) => [u, reach(tg.nodes, tg.edges, u)]));
      for (const a of tg.nodes)
        for (const b of tg.nodes) {
          const mutual = r.get(a)!.has(b) && r.get(b)!.has(a);
          expect(compOf.get(a) === compOf.get(b), `seed ${seed} ${a},${b}`).toBe(mutual);
        }
    }
  });

  it("buildSCComponents agrees with Tarjan on the partition", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const tg = makeGraph(randomLines(seed, 7, 9), true);
      const { adj, rev } = adjMaps(tg);
      const color = buildSCComponents(tg.nodes, adj, rev);
      const tarjan = new Map<string, number>();
      stronglyConnected(tg.g).forEach((c, i) => c.forEach((u) => tarjan.set(u, i)));
      for (const a of tg.nodes)
        for (const b of tg.nodes)
          expect(color.get(a) === color.get(b)).toBe(tarjan.get(a) === tarjan.get(b));
    }
  });

  it("condensation badges sources as scc=1 and bolds cross edges", () => {
    const tg = makeGraph("1 2\n2 1\n2 3\n3 4\n4 3", true);
    const ov = newOverlay();
    buildCondensation(tg.g, ov);
    expect(ov.info.sccCount).toBe(2);
    expect(ov.badges.get("1")).toEqual(["scc=1"]);
    expect(ov.badges.get("2")).toEqual(["scc=1"]);
    expect(ov.badges.get("3")).toEqual(["scc=2"]);
    expect(tg.edges.filter((e) => ov.edges.get(e) === "bold")).toEqual(["2 3 0"]);
  });
});
