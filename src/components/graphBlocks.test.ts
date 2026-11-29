import { describe, expect, it } from "vitest";
import { buildBipartite } from "./graphBipartite";
import { buildEBCC } from "./graphEBCC";
import { buildGraphGrid } from "./graphGrid";
import { buildArcGraph, twoColor } from "./graphAlgoUtils";
import { buildStats } from "./graphStats";
import { buildTreeLayers } from "./graphTreeLayers";
import { buildVBCC } from "./graphVBCC";
import { adjMaps, makeGraph, randomLines } from "./testGraph";
import { padNode } from "./utils";

const COLORS = 8;
const ends = (e: string) => e.split(" ").slice(0, 2);

function components(nodes: string[], edges: string[]): Map<string, string> {
  const parent = new Map(nodes.map((u) => [u, u]));
  const find = (x: string): string =>
    parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!);
  for (const e of edges) {
    const [u, v] = ends(e);
    parent.set(find(u), find(v));
  }
  return new Map(nodes.map((u) => [u, find(u)]));
}

const count = (m: Map<string, string>) => new Set(m.values()).size;

describe("buildEBCC", () => {
  it("colors the two triangles and the pendant node as separate components", () => {
    const tg = makeGraph("1 2\n2 3\n3 1\n3 4\n4 5\n5 6\n6 4\n3 7");
    const [color] = buildEBCC(tg.nodes, tg.edges, COLORS);
    expect(color.get("1")).toBe(color.get("2"));
    expect(color.get("2")).toBe(color.get("3"));
    expect(color.get("4")).toBe(color.get("5"));
    expect(color.get("5")).toBe(color.get("6"));
    expect(color.get("3")).not.toBe(color.get("4"));
    expect(color.get("7")).not.toBe(color.get("3"));
  });

  it("agrees with 'connected after removing bridges' on random graphs", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const tg = makeGraph(randomLines(seed, 8, 7 + (seed % 4), { multi: true }));
      const base = count(components(tg.nodes, tg.edges));
      const bridges = tg.edges.filter(
        (e) => count(components(tg.nodes, tg.edges.filter((x) => x !== e))) > base,
      );
      const comp = components(
        tg.nodes,
        tg.edges.filter((e) => !bridges.includes(e)),
      );
      const [color, edgeMap] = buildEBCC(tg.nodes, tg.edges, COLORS);
      for (const a of tg.nodes)
        for (const b of tg.nodes) {
          if (comp.get(a) === comp.get(b)) {
            expect(color.get(a), `seed ${seed} ${a},${b}`).toBe(color.get(b));
          }
        }
      // NOTE: neighbouring components never share a color
      for (const e of bridges) {
        const [u, v] = ends(e);
        expect(color.get(u)! % COLORS, `seed ${seed} bridge ${e}`).not.toBe(
          color.get(v)! % COLORS,
        );
      }
      for (const e of tg.edges) expect(edgeMap.has(e)).toBe(true);
    }
  });
});

/* NOTE: edges lie in one block iff they share a simple cycle (or are equal) */
function blocksByCycles(nodes: string[], edges: string[]): number[] {
  const parent = edges.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a: number, b: number) => (parent[find(a)] = find(b));

  const incident = new Map<string, number[]>(nodes.map((u) => [u, []]));
  edges.forEach((e, i) => {
    const [u, v] = ends(e);
    incident.get(u)!.push(i);
    incident.get(v)!.push(i);
  });
  const other = (i: number, x: string) => {
    const [u, v] = ends(edges[i]);
    return u === x ? v : u;
  };

  for (const s of nodes) {
    const onPath = new Set([s]);
    const path: number[] = [];
    const go = (x: string) => {
      for (const i of incident.get(x)!) {
        if (path.includes(i)) continue;
        const y = other(i, x);
        if (y === s && path.length >= 1) {
          const cyc = [...path, i];
          for (const j of cyc) union(j, cyc[0]);
        } else if (!onPath.has(y)) {
          onPath.add(y);
          path.push(i);
          go(y);
          path.pop();
          onPath.delete(y);
        }
      }
    };
    go(s);
  }
  return edges.map((_, i) => find(i));
}

describe("buildVBCC", () => {
  it("separates blocks at the articulation points", () => {
    const tg = makeGraph("1 2\n2 3\n3 1\n3 4\n4 5\n5 6\n6 4\n3 7");
    const [, edgeMap] = buildVBCC(tg.nodes, tg.edges, COLORS);
    expect(edgeMap.get("1 2 0")).toBe(edgeMap.get("1 3 0"));
    expect(edgeMap.get("4 5 0")).toBe(edgeMap.get("4 6 0"));
    const groups = new Set(tg.edges.map((e) => edgeMap.get(e)));
    expect(groups.size).toBe(4); // triangle, bridge 3-4, triangle, bridge 3-7
  });

  it("matches the partition of edges by common simple cycles", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const tg = makeGraph(randomLines(seed, 7, 6 + (seed % 5), { multi: true }));
      const [, edgeMap] = buildVBCC(tg.nodes, tg.edges, COLORS);
      const ref = blocksByCycles(tg.nodes, tg.edges);
      for (let i = 0; i < tg.edges.length; i++)
        for (let j = i + 1; j < tg.edges.length; j++) {
          expect(
            edgeMap.get(tg.edges[i]) === edgeMap.get(tg.edges[j]),
            `seed ${seed} ${tg.edges[i]} / ${tg.edges[j]}`,
          ).toBe(ref[i] === ref[j]);
        }
    }
  });

  it("lists every incident edge for each node", () => {
    const tg = makeGraph("1 2\n2 3");
    const [nodeMap] = buildVBCC(tg.nodes, tg.edges, COLORS);
    expect(nodeMap.get("2")!.map((x) => x.edge).sort()).toEqual(["1 2 0", "2 3 0"]);
  });
});

describe("buildBipartite", () => {
  it("two-colors a path and rejects a triangle", () => {
    const path = makeGraph("1 2\n2 3\n3 4");
    const [ok, color, layers] = buildBipartite(path.nodes, adjMaps(path).adj);
    expect(ok).toBe(true);
    expect(color.get("1")).toBe(color.get("3"));
    expect(color.get("1")).not.toBe(color.get("2"));
    expect([...layers.values()].every(([l]) => l === 1 || l === 2)).toBe(true);

    const tri = makeGraph("1 2\n2 3\n3 1");
    expect(buildBipartite(tri.nodes, adjMaps(tri).adj)[0]).toBe(false);
  });

  it("agrees with twoColor on random graphs", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const tg = makeGraph(randomLines(seed, 8, 8));
      const [ok, color] = buildBipartite(tg.nodes, adjMaps(tg).adj);
      expect(ok, `seed ${seed}`).toBe(twoColor(tg.g).oddCycle === undefined);
      if (ok) {
        for (const e of tg.edges) {
          const [u, v] = ends(e);
          expect(color.get(u)).not.toBe(color.get(v));
        }
      }
    }
  });

  it("handles isolated nodes and an empty graph", () => {
    const tg = makeGraph("1\n2");
    const [ok, color] = buildBipartite(tg.nodes, adjMaps(tg).adj);
    expect(ok).toBe(true);
    expect(color.size).toBe(2);
    expect(buildBipartite([], new Map())[0]).toBe(true);
  });
});

describe("buildTreeLayers", () => {
  it("gives a tree depth layers and no back edges", () => {
    const tg = makeGraph("1 2\n1 3\n3 4");
    const { adj, rev } = adjMaps(tg);
    const [layers, back] = buildTreeLayers(tg.nodes, adj, rev);
    expect(layers.get("1")).toEqual([1, 3]);
    expect(layers.get("3")![0]).toBe(2);
    expect(layers.get("4")![0]).toBe(3);
    expect([...back.values()].every((b) => b === false)).toBe(true);
  });

  it("marks the closing edge of a cycle as a back edge", () => {
    const tg = makeGraph("1 2\n2 3\n3 1");
    const { adj, rev } = adjMaps(tg);
    const [, back] = buildTreeLayers(tg.nodes, adj, rev);
    expect([...back.values()].some((b) => b)).toBe(true);
  });

  it("lays out each component from its own first node", () => {
    const tg = makeGraph("1 2\n3 4\n4 5");
    const { adj, rev } = adjMaps(tg);
    const [layers] = buildTreeLayers(tg.nodes, adj, rev);
    expect(layers.get("1")).toEqual([1, 2]);
    expect(layers.get("3")).toEqual([1, 3]);
  });
});

describe("buildGraphGrid", () => {
  const adjOf = (tg: ReturnType<typeof makeGraph>) => {
    const adj = new Map(tg.nodes.map((u) => [u, new Set<string>()]));
    for (const e of tg.edges) {
      const [u, v] = ends(e);
      adj.get(u)!.add(v);
      adj.get(v)!.add(u);
    }
    return adj;
  };

  it("puts every node in its own cell inside the grid", () => {
    for (const ratio of [0.5, 1, 2]) {
      for (let seed = 1; seed <= 8; seed++) {
        const tg = makeGraph(randomLines(seed, 9, 10));
        const pm = buildGraphGrid(tg.nodes, adjOf(tg), ratio);
        expect(pm.gridWidth * pm.gridHeight).toBeGreaterThanOrEqual(9);
        const cells = new Set<string>();
        for (const u of tg.nodes) {
          const [x, y] = pm.positions.get(u)!;
          expect(x).toBeGreaterThan(0);
          expect(y).toBeGreaterThan(0);
          cells.add(`${Math.floor(x)},${Math.floor(y)}`);
        }
        expect(cells.size).toBe(9);
      }
    }
  });

  it("handles a single node", () => {
    const tg = makeGraph("1");
    const pm = buildGraphGrid(tg.nodes, adjOf(tg), 1);
    expect(pm.positions.size).toBe(1);
  });
});

describe("buildStats", () => {
  it("describes a tree", () => {
    const tg = makeGraph(["1 2 3", "2 3 5"]);
    const [s] = buildStats(tg.g, false, tg.edgeLabels);
    expect(s).toMatchObject({
      n: 3,
      m: 2,
      minDeg: 1,
      maxDeg: 2,
      components: 1,
      selfLoops: 0,
      multiEdges: 0,
      weightMin: 3,
      weightMax: 5,
      connected: true,
      tree: true,
      forest: true,
      bipartite: true,
      dag: false,
    });
  });

  it("separates forest from tree and counts components", () => {
    const tg = makeGraph("1 2\n3 4");
    const [s] = buildStats(tg.g, false, tg.edgeLabels);
    expect(s.forest).toBe(true);
    expect(s.tree).toBe(false);
    expect(s.components).toBe(2);
    expect(s.connected).toBe(false);
  });

  it("counts multi-edges and detects odd cycles", () => {
    const tg = makeGraph("1 2\n1 2\n2 3\n3 1");
    const [s] = buildStats(tg.g, false, tg.edgeLabels);
    expect(s.multiEdges).toBe(1);
    expect(s.forest).toBe(false);
    expect(s.bipartite).toBe(false);
  });

  it("directed: in/out degrees and DAG detection", () => {
    const dag = makeGraph("1 2\n1 3\n2 3", true);
    const [s] = buildStats(dag.g, true, dag.edgeLabels);
    expect(s).toMatchObject({ dag: true, maxOut: 2, minIn: 0, maxIn: 2 });
    const cyc = makeGraph("1 2\n2 1", true);
    expect(buildStats(cyc.g, true, cyc.edgeLabels)[0].dag).toBe(false);
  });

  it("reports node weight ranges", () => {
    const tg = makeGraph("1 2");
    const [s] = buildStats(tg.g, false, tg.edgeLabels, new Map([["1", 4], ["2", -2]]));
    expect(s.nodeWeightMin).toBe(-2);
    expect(s.nodeWeightMax).toBe(4);
  });

  it("splits testcases by their hidden prefix and numbers them by position", () => {
    const a = padNode("1", 0, "edges");
    const b = padNode("2", 0, "edges");
    const c = padNode("1", 1, "edges");
    const nodes = [a, b, c];
    const edges = [`${a} ${b} 0`];
    const arc = buildArcGraph(nodes, edges, new Map(), false, new Set());
    const out = buildStats(arc, false, new Map(), new Map(), (t: number) => t);
    expect(out.map((s) => [s.id, s.n, s.m])).toEqual([
      [1, 2, 1],
      [2, 1, 0],
    ]);
  });

  it("returns nothing for an empty graph", () => {
    const tg = makeGraph("");
    expect(buildStats(tg.g, false, tg.edgeLabels)).toEqual([]);
  });
});
