import { describe, expect, it } from "vitest";
import { GraphKind, Randomizer } from "../types";
import {
  KINDS,
  MAX_NODES,
  RandomizerError,
  generateRandom,
  kindInfo,
  randErrText,
  summarizeRandomizer,
  validateRandomizer,
} from "./generator";
import { isDAG } from "./graphTopoSort";
import { twoColor } from "./graphAlgoUtils";
import { makeGraph, TestGraph } from "./testGraph";

const base: Randomizer = {
  indexing: 1,
  nodeCount: "8",
  nodeCountMax: "8",
  nodeRandom: false,
  edgeCount: "10",
  edgeCountMax: "10",
  edgeRandom: false,
  connected: false,
  selfLoops: false,
  multiEdges: false,
  kind: "general",
  direction: "undirected",
  shuffle: true,
  edgeLabelPerm: false,
  nodeWeightPerm: false,
  hasEdgeLabel: false,
  edgeLabelMin: "1",
  edgeLabelMax: "9",
  hasNodeWeight: false,
  nodeWeightMin: "1",
  nodeWeightMax: "9",
};

const cfg = (over: Partial<Randomizer>): Randomizer => ({ ...base, ...over });

function toGraph(
  r: ReturnType<typeof generateRandom>,
  n: number,
): TestGraph {
  const lines = Array.from({ length: n }, (_, i) => String(i + r.indexing));
  r.edges.forEach(([u, v]) => lines.push(`${u} ${v}`));
  return makeGraph(lines, r.directed);
}

function components(g: TestGraph): number {
  const seen = new Set<string>();
  let c = 0;
  for (const s of g.nodes) {
    if (seen.has(s)) continue;
    c++;
    const q = [s];
    seen.add(s);
    for (let i = 0; i < q.length; i++)
      for (const a of g.g.arcs.get(q[i])!)
        if (!seen.has(a.to)) {
          seen.add(a.to);
          q.push(a.to);
        }
  }
  return c;
}

const REPEAT = 25;

describe("KINDS", () => {
  it("has unique ids and a hint for each", () => {
    const ids = KINDS.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const k of KINDS) expect(k.hint.length).toBeGreaterThan(5);
  });

  it("falls back to the first kind for an unknown id", () => {
    expect(kindInfo("nope" as GraphKind)).toBe(KINDS[0]);
  });
});

describe("generateRandom invariants", () => {
  const each = (c: Partial<Randomizer>, check: (r: ReturnType<typeof generateRandom>) => void) => {
    for (let i = 0; i < REPEAT; i++) check(generateRandom(cfg(c)));
  };

  it("general: exact n and m, no loops or repeats", () => {
    each({ kind: "general" }, (r) => {
      expect(r.n).toBe(8);
      expect(r.edges).toHaveLength(10);
      const keys = new Set(r.edges.map(([u, v]) => (u < v ? `${u} ${v}` : `${v} ${u}`)));
      expect(keys.size).toBe(10);
      for (const [u, v] of r.edges) expect(u).not.toBe(v);
    });
  });

  it("general connected with m = n - 1 is a tree", () => {
    each({ kind: "general", connected: true, edgeCount: "7", edgeCountMax: "7" }, (r) => {
      expect(components(toGraph(r, 8))).toBe(1);
    });
  });

  it("general with self-loops and multi-edges stays in range", () => {
    each({ kind: "general", selfLoops: true, multiEdges: true, edgeCount: "30", edgeCountMax: "30" }, (r) => {
      expect(r.edges).toHaveLength(30);
    });
  });

  it("tree: n-1 edges and connected", () => {
    each({ kind: "tree" }, (r) => {
      expect(r.edges).toHaveLength(7);
      expect(components(toGraph(r, 8))).toBe(1);
    });
  });

  it("directed tree: edges point away from one root", () => {
    each({ kind: "tree", direction: "directed" }, (r) => {
      const indeg = new Map<number, number>();
      for (const [, v] of r.edges) indeg.set(v, (indeg.get(v) ?? 0) + 1);
      expect([...indeg.values()].every((d) => d === 1)).toBe(true);
      expect(indeg.size).toBe(7);
    });
  });

  it("binary tree: every node has at most 2 children", () => {
    each({ kind: "binaryTree", direction: "directed", nodeCount: "20", nodeCountMax: "20" }, (r) => {
      const kids = new Map<number, number>();
      for (const [u] of r.edges) kids.set(u, (kids.get(u) ?? 0) + 1);
      expect(Math.max(...kids.values())).toBeLessThanOrEqual(2);
      expect(r.edges).toHaveLength(19);
    });
  });

  it("path / star / cycle have the textbook degrees", () => {
    each({ kind: "path" }, (r) => {
      const g = toGraph(r, 8);
      const deg = g.nodes.map((u) => g.g.arcs.get(u)!.length).sort();
      expect(deg).toEqual([1, 1, 2, 2, 2, 2, 2, 2]);
    });
    each({ kind: "star" }, (r) => {
      const g = toGraph(r, 8);
      const deg = g.nodes.map((u) => g.g.arcs.get(u)!.length).sort((a, b) => a - b);
      expect(deg).toEqual([1, 1, 1, 1, 1, 1, 1, 7]);
    });
    each({ kind: "cycle" }, (r) => {
      const g = toGraph(r, 8);
      expect(g.nodes.every((u) => g.g.arcs.get(u)!.length === 2)).toBe(true);
      expect(components(g)).toBe(1);
    });
  });

  it("complete: every pair exactly once", () => {
    each({ kind: "complete", nodeCount: "6", nodeCountMax: "6" }, (r) => {
      expect(r.edges).toHaveLength(15);
    });
  });

  it("bipartite: two-colorable", () => {
    each({ kind: "bipartite" }, (r) => {
      const g = toGraph(r, 8);
      expect(twoColor(g.g).oddCycle).toBeUndefined();
    });
  });

  it("dag: always directed and acyclic", () => {
    each({ kind: "dag", direction: "undirected" }, (r) => {
      expect(r.directed).toBe(true);
      expect(isDAG(toGraph(r, 8).g)).toBe(true);
    });
  });

  it("grid: rows x cols with the right edge count", () => {
    each({ kind: "grid", nodeCount: "3", nodeCountMax: "3", edgeCount: "4", edgeCountMax: "4" }, (r) => {
      expect(r.n).toBe(12);
      expect(r.edges).toHaveLength(3 * 3 + 2 * 4);
    });
  });

  it("functional: one outgoing edge per node, never to itself", () => {
    each({ kind: "functional" }, (r) => {
      expect(r.directed).toBe(true);
      expect(r.edges).toHaveLength(8);
      expect(new Set(r.edges.map(([u]) => u)).size).toBe(8);
      for (const [u, v] of r.edges) expect(u).not.toBe(v);
    });
  });

  it("respects the indexing base", () => {
    for (const indexing of [0, 1]) {
      const r = generateRandom(cfg({ kind: "tree", indexing }));
      const ids = r.edges.flat();
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(indexing);
      expect(Math.max(...ids)).toBeLessThanOrEqual(7 + indexing);
    }
  });

  it("keeps canonical labels when not shuffled", () => {
    const r = generateRandom(cfg({ kind: "path", shuffle: false }));
    expect(r.edges).toEqual([1, 2, 3, 4, 5, 6, 7].map((i) => [i, i + 1]));
  });

  it("draws random n and m inside their ranges", () => {
    for (let i = 0; i < 40; i++) {
      const r = generateRandom(
        cfg({ nodeRandom: true, nodeCount: "5", nodeCountMax: "9", edgeRandom: true, edgeCount: "2", edgeCountMax: "6" }),
      );
      expect(r.n).toBeGreaterThanOrEqual(5);
      expect(r.n).toBeLessThanOrEqual(9);
      expect(r.edges.length).toBeLessThanOrEqual(6);
    }
  });

  it("adds edge weights and node weights inside their ranges", () => {
    const r = generateRandom(
      cfg({
        hasEdgeLabel: true,
        edgeLabelMin: "-3",
        edgeLabelMax: "3",
        hasNodeWeight: true,
        nodeWeightMin: "5",
        nodeWeightMax: "5",
      }),
    );
    expect(r.weights).toHaveLength(r.edges.length);
    for (const w of r.weights!) expect(w >= -3 && w <= 3).toBe(true);
    expect(r.nodeWeights).toBe("5 5 5 5 5 5 5 5");
  });

  it("permutes 1..n for node weights and 1..m for edge weights", () => {
    for (let i = 0; i < 30; i++) {
      const r = generateRandom(
        cfg({ hasNodeWeight: true, nodeWeightPerm: true, hasEdgeLabel: true, edgeLabelPerm: true }),
      );
      const nw = r.nodeWeights!.split(" ").map(Number);
      expect(nw).toHaveLength(r.n);
      expect([...nw].sort((a, b) => a - b)).toEqual(
        Array.from({ length: r.n }, (_, k) => k + 1),
      );
      const ew = r.weights!;
      expect(ew).toHaveLength(r.edges.length);
      expect([...ew].sort((a, b) => a - b)).toEqual(
        Array.from({ length: r.edges.length }, (_, k) => k + 1),
      );
    }
  });

  it("says perm in the summary", () => {
    const s = summarizeRandomizer(
      cfg({ hasNodeWeight: true, nodeWeightPerm: true, hasEdgeLabel: true, edgeLabelPerm: true }),
    );
    expect(s).toContain("w perm");
    expect(s).toContain("nw perm");
  });

  it("throws RandomizerError for an invalid configuration", () => {
    expect(() => generateRandom(cfg({ nodeCount: "x" }))).toThrow(RandomizerError);
  });
});

describe("validateRandomizer", () => {
  it("accepts the base configuration", () => {
    expect(validateRandomizer(base)).toBeUndefined();
  });

  it.each([
    [{ nodeCount: "" }, "empty"],
    [{ nodeCount: "-1" }, "int"],
    [{ nodeCount: "1.5" }, "int"],
    [{ edgeCount: "" }, "empty"],
    [{ nodeRandom: true, nodeCount: "9", nodeCountMax: "3" }, "range"],
    [{ edgeCount: "99" }, "tooMany"],
    [{ connected: true, edgeCount: "3" }, "tooFew"],
    [{ kind: "cycle", nodeCount: "2", nodeCountMax: "2" }, "minNodes"],
    [{ kind: "functional", nodeCount: "1", nodeCountMax: "1" }, "minNodes"],
    [{ nodeCount: String(MAX_NODES + 1), nodeCountMax: String(MAX_NODES + 1), edgeCount: "0", edgeCountMax: "0" }, "tooLarge"],
    [{ hasEdgeLabel: true, edgeLabelMin: "5", edgeLabelMax: "1" }, "weightRange"],
    [{ hasEdgeLabel: true, edgeLabelPerm: true, edgeLabelMin: "x" }, undefined],
    [{ hasNodeWeight: true, nodeWeightPerm: true, nodeWeightMin: "" }, undefined],
    [{ hasNodeWeight: true, nodeWeightMin: "9", nodeWeightMax: "1" }, "nodeWeightRange"],
    [{ kind: "grid", nodeCount: "0", nodeCountMax: "0", edgeCount: "3", edgeCountMax: "3" }, "min1"],
  ] as [Partial<Randomizer>, string | undefined][])("%j -> %s", (over, code) => {
    expect(validateRandomizer(cfg(over))?.code).toBe(code);
  });

  it("gives every error a readable message", () => {
    for (const over of [{ nodeCount: "" }, { edgeCount: "99" }, { nodeCount: "-1" }]) {
      const err = validateRandomizer(cfg(over))!;
      expect(randErrText(err).length).toBeGreaterThan(5);
    }
  });
});

describe("summarizeRandomizer", () => {
  it("asks to set up when empty", () => {
    expect(summarizeRandomizer(cfg({ nodeCount: "" }))).toBe("Set up…");
  });

  it("describes the configuration", () => {
    expect(summarizeRandomizer(base)).toBe("General · n=8 · m=10 · undirected · 1-idx");
    const s = summarizeRandomizer(
      cfg({ kind: "dag", nodeRandom: true, nodeCount: "5", nodeCountMax: "8", hasEdgeLabel: true, indexing: 0 }),
    );
    expect(s).toContain("n=5..8");
    expect(s).toContain("directed");
    expect(s).toContain("0-idx");
    expect(s).toContain("w 1..9");
  });
});
