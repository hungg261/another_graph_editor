import { describe, expect, it } from "vitest";
import { formatNumber, newOverlay } from "./graphAlgoUtils";
import { buildShortestPaths, detectShortestPathAlgo } from "./graphShortestPaths";
import { buildDfsOrder } from "./graphDfs";
import { makeGraph, randomLines } from "./testGraph";

/* NOTE: Floyd-Warshall reference with negative-cycle handling. Returns
 * the expected badge text per node ("d=3", "d=-∞") or undefined if unreachable. */
function reference(
  nodes: string[],
  edges: string[],
  labels: Map<string, string>,
  directed: boolean,
  source: string,
): Map<string, string | undefined> {
  const n = nodes.length;
  const id = new Map(nodes.map((u, i) => [u, i]));
  const d = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
  );
  for (const e of edges) {
    const [u, v] = e.split(" ");
    const w = labels.has(e) ? Number(labels.get(e)) : 1;
    const a = id.get(u)!;
    const b = id.get(v)!;
    d[a][b] = Math.min(d[a][b], w);
    if (!directed) d[b][a] = Math.min(d[b][a], w);
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];

  const s = id.get(source)!;
  const out = new Map<string, string | undefined>();
  for (const v of nodes) {
    const t = id.get(v)!;
    let neg = false;
    for (let k = 0; k < n; k++)
      if (d[s][k] < Infinity && d[k][k] < 0 && d[k][t] < Infinity) neg = true;
    out.set(
      v,
      neg
        ? "d=" + formatNumber(-Infinity)
        : d[s][t] === Infinity
          ? undefined
          : "d=" + formatNumber(d[s][t]),
    );
  }
  return out;
}

function distBadges(ov: ReturnType<typeof newOverlay>, u: string) {
  return (ov.badges.get(u) ?? []).find((b) => b.startsWith("d="));
}

describe("buildShortestPaths", () => {
  it("BFS on an unweighted graph, with the target path highlighted", () => {
    const tg = makeGraph("1 2\n2 3\n3 4\n1 4\n4 5");
    expect(detectShortestPathAlgo(tg.g)).toBe("BFS");
    const ov = newOverlay();
    buildShortestPaths(tg.g, "1", "5", ov);
    expect(distBadges(ov, "5")).toBe("d=2");
    expect(ov.badges.get("1")).toContain("src");
    expect(ov.badges.get("5")).toContain("dst");
    expect(ov.info.spDist).toBe("2");
    expect(ov.edges.get("1 4 0")).toBe("accent");
    expect(ov.edges.get("4 5 0")).toBe("accent");
  });

  it("falls back to the smallest node when the source is unknown", () => {
    const tg = makeGraph(["2 3", "1 2"]);
    const ov = newOverlay();
    buildShortestPaths(tg.g, "nope", undefined, ov);
    expect(ov.badges.get("1")).toContain("src");
    expect(distBadges(ov, "3")).toBe("d=2");
  });

  it("ignores a target equal to the source", () => {
    const tg = makeGraph("1 2");
    const ov = newOverlay();
    buildShortestPaths(tg.g, "1", "1", ov);
    expect(ov.info.spDist).toBeUndefined();
    expect(ov.badges.get("1")).not.toContain("dst");
  });

  it("leaves unreachable nodes without a distance", () => {
    const tg = makeGraph("1 2\n3 4", true);
    const ov = newOverlay();
    buildShortestPaths(tg.g, "1", "4", ov);
    expect(distBadges(ov, "3")).toBeUndefined();
    expect(ov.info.spDist).toBe(formatNumber(Infinity));
  });

  it("reports -∞ for nodes behind a negative cycle", () => {
    const tg = makeGraph(["1 2 1", "2 3 -5", "3 2 1", "3 4 1"], true);
    expect(detectShortestPathAlgo(tg.g)).toBe("Bellman-Ford");
    const ov = newOverlay();
    buildShortestPaths(tg.g, "1", "4", ov);
    expect(distBadges(ov, "1")).toBe("d=0");
    expect(distBadges(ov, "4")).toBe("d=" + formatNumber(-Infinity));
    expect(ov.info.spDist).toBe(formatNumber(-Infinity));
  });

  it("matches Floyd-Warshall for every algorithm on random graphs", () => {
    const cases: { name: string; w: [number, number] | undefined; directed: boolean }[] = [
      { name: "BFS undirected", w: undefined, directed: false },
      { name: "BFS directed", w: undefined, directed: true },
      { name: "0-1 BFS", w: [0, 1], directed: true },
      { name: "Dijkstra directed", w: [0, 9], directed: true },
      { name: "Dijkstra undirected", w: [1, 9], directed: false },
      { name: "Bellman-Ford", w: [-3, 6], directed: true },
    ];
    for (const c of cases) {
      for (let seed = 1; seed <= 50; seed++) {
        const tg = makeGraph(
          randomLines(seed, 7, 9, { weight: c.w }),
          c.directed,
        );
        const ov = newOverlay();
        buildShortestPaths(tg.g, "1", undefined, ov);
        const expected = reference(tg.nodes, tg.edges, tg.edgeLabels, c.directed, "1");
        for (const u of tg.nodes) {
          expect(distBadges(ov, u), `${c.name} seed ${seed} node ${u}`).toBe(
            expected.get(u),
          );
        }
      }
    }
  });
});

describe("buildDfsOrder", () => {
  it("numbers a path with nested intervals", () => {
    const tg = makeGraph("1 2\n2 3");
    const ov = newOverlay();
    buildDfsOrder(tg.g, false, "1", ov);
    expect(ov.badges.get("1")).toEqual(["root", "[1,3]"]);
    expect(ov.badges.get("2")).toEqual(["[2,3]"]);
    expect(ov.badges.get("3")).toEqual(["[3,3]"]);
    expect(ov.edges.get("1 2 0")).toBe("bold");
  });

  it("marks the back edge of a cycle", () => {
    const tg = makeGraph("1 2\n2 3\n3 1");
    const ov = newOverlay();
    buildDfsOrder(tg.g, false, "1", ov);
    expect(ov.info.dfsEdges).toEqual({ back: 1, forward: 0, cross: 0 });
    expect(tg.edges.filter((e) => ov.edges.get(e) === "alert")).toHaveLength(1);
  });

  it("classifies forward and cross edges in a digraph", () => {
    // 1->2->3, 1->3 is forward, 4->2 (visited later from root 4) is cross
    const tg = makeGraph("1 2\n2 3\n1 3\n4 2", true);
    const ov = newOverlay();
    buildDfsOrder(tg.g, true, "1", ov);
    expect(ov.info.dfsEdges).toEqual({ back: 0, forward: 1, cross: 1 });
    expect(ov.edges.get("1 3 0")).toBe("dashed");
    expect(ov.edges.get("4 2 0")).toBe("dashed");
  });

  it("starts a new tree for every unvisited component", () => {
    const tg = makeGraph("1 2\n3 4");
    const ov = newOverlay();
    buildDfsOrder(tg.g, false, "1", ov);
    const roots = tg.nodes.filter((u) => ov.badges.get(u)?.includes("root"));
    expect(roots).toEqual(["1", "3"]);
  });

  it("subtree test: v in subtree(u) iff tin[u] <= tin[v] <= tout[u]", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const tg = makeGraph(randomLines(seed, 8, 7));
      const ov = newOverlay();
      buildDfsOrder(tg.g, false, "1", ov);
      const iv = new Map<string, [number, number]>();
      for (const u of tg.nodes) {
        const m = ov.badges.get(u)!.find((b) => b.startsWith("["))!;
        const [a, b] = m.slice(1, -1).split(",").map(Number);
        iv.set(u, [a, b]);
      }
      // NOTE: intervals are laminar: either nested or disjoint
      for (const u of tg.nodes)
        for (const v of tg.nodes) {
          const [a, b] = iv.get(u)!;
          const [c, d] = iv.get(v)!;
          const nested = (a <= c && d <= b) || (c <= a && b <= d);
          const disjoint = b < c || d < a;
          expect(nested || disjoint, `seed ${seed} ${u} ${v}`).toBe(true);
        }
    }
  });

  it("ignores an empty graph", () => {
    const tg = makeGraph("");
    const ov = newOverlay();
    buildDfsOrder(tg.g, false, undefined, ov);
    expect(ov.badges.size).toBe(0);
  });
});
