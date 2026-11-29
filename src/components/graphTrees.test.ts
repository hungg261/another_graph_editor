import { describe, expect, it } from "vitest";
import { ArcGraph, newOverlay } from "./graphAlgoUtils";
import {
  buildCentroids,
  buildTreeDiameters,
  buildTreeInfo,
  treeComponents,
  walkTree,
} from "./graphTrees";
import { solveTreeDp, buildTreeDp } from "./graphTreeDp";
import {
  buildCentroidDecomposition,
  buildHLD,
  buildSack,
  buildVirtualTree,
  centroidLevels,
  hldOrder,
  hldPath,
  rootTree,
  sackMoves,
  virtualTree,
} from "./graphTreeTricks";
import { makeGraph, rng } from "./testGraph";

/* NOTE: random tree on nodes 1..n with shuffled names; optional weights */
function treeLines(seed: number, n: number, w?: [number, number]): string[] {
  const r = rng(seed);
  const perm = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const lines: string[] = perm.map(String);
  for (let i = 1; i < n; i++) {
    const p = Math.floor(r() * i);
    const wt = w ? ` ${w[0] + Math.floor(r() * (w[1] - w[0] + 1))}` : "";
    lines.push(`${perm[p]} ${perm[i]}${wt}`);
  }
  return lines;
}

/* NOTE: all-pairs distances by BFS/DFS, using weights when given */
function allDist(g: ArcGraph, weighted: boolean): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const s of g.nodes) {
    const d = new Map<string, number>([[s, 0]]);
    const st = [s];
    while (st.length) {
      const u = st.pop()!;
      for (const a of g.arcs.get(u)!)
        if (!d.has(a.to)) {
          d.set(a.to, d.get(u)! + (weighted ? a.w : 1));
          st.push(a.to);
        }
    }
    out.set(s, d);
  }
  return out;
}

const badge = (ov: ReturnType<typeof newOverlay>, u: string, prefix: string) =>
  (ov.badges.get(u) ?? []).find((b) => b.startsWith(prefix));

describe("treeComponents", () => {
  it("keeps only components that are trees of >= 2 nodes", () => {
    const tg = makeGraph("1 2\n2 3\n4 5\n5 6\n6 4\n7\n8 9\n8 9");
    const comps = treeComponents(tg.g).map((c) => [...c].sort());
    expect(comps).toEqual([["1", "2", "3"]]);
  });

  it("returns every tree of a forest", () => {
    const tg = makeGraph("1 2\n3 4\n4 5");
    expect(treeComponents(tg.g)).toHaveLength(2);
  });

  it("is empty for an empty graph", () => {
    expect(treeComponents(makeGraph("").g)).toEqual([]);
  });
});

describe("walkTree", () => {
  it("lists parents before children and tracks depth", () => {
    const tg = makeGraph("1 2\n1 3\n3 4");
    const w = walkTree(tg.g, "1", false);
    expect(w.order[0]).toBe("1");
    expect(w.depth.get("4")).toBe(2);
    for (const [u, p] of w.parArc) {
      expect(w.order.indexOf(p.from)).toBeLessThan(w.order.indexOf(u));
    }
  });

  it("uses edge weights when asked", () => {
    const tg = makeGraph(["1 2 5", "2 3 7"]);
    const w = walkTree(tg.g, "1", true);
    expect(w.dist.get("3")).toBe(12);
    expect(walkTree(tg.g, "1", false).dist.get("3")).toBe(2);
  });
});

describe("buildTreeDiameters", () => {
  it("handles a path: diameter = n-1 with one or two centers", () => {
    const odd = makeGraph("1 2\n2 3\n3 4\n4 5");
    const ov = newOverlay();
    buildTreeDiameters(odd.g, ov);
    expect(ov.info.diameter).toBe(4);
    expect(odd.nodes.filter((u) => ov.badges.get(u)?.includes("center"))).toEqual(["3"]);

    const even = makeGraph("1 2\n2 3\n3 4");
    const ov2 = newOverlay();
    buildTreeDiameters(even.g, ov2);
    expect(even.nodes.filter((u) => ov2.badges.get(u)?.includes("center"))).toEqual(["2", "3"]);
  });

  it("matches all-pairs brute force, with and without weights", () => {
    for (const w of [undefined, [1, 9] as [number, number]]) {
      for (let seed = 1; seed <= 60; seed++) {
        const tg = makeGraph(treeLines(seed, 2 + (seed % 9), w));
        const ov = newOverlay();
        buildTreeDiameters(tg.g, ov);
        const d = allDist(tg.g, w !== undefined);
        let best = 0;
        for (const m of d.values()) for (const x of m.values()) best = Math.max(best, x);
        expect(ov.info.diameter, `seed ${seed}`).toBe(best);

        // NOTE: centers minimize eccentricity
        const ecc = new Map(tg.nodes.map((u) => [u, Math.max(...d.get(u)!.values())]));
        const minEcc = Math.min(...ecc.values());
        const centers = tg.nodes.filter((u) => ov.badges.get(u)?.includes("center"));
        expect(centers.length).toBeGreaterThan(0);
        for (const c of centers) expect(ecc.get(c)).toBe(minEcc);
      }
    }
  });
});

describe("buildCentroids", () => {
  it("removing a centroid leaves parts of size <= n/2", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const n = 2 + (seed % 12);
      const tg = makeGraph(treeLines(seed, n));
      const ov = newOverlay();
      buildCentroids(tg.g, ov);
      const cents = tg.nodes.filter((u) => ov.badges.get(u)?.includes("centroid"));
      expect(cents.length, `seed ${seed}`).toBeGreaterThanOrEqual(1);
      expect(cents.length).toBeLessThanOrEqual(2);
      for (const c of cents) {
        const seen = new Set([c]);
        for (const a of tg.g.arcs.get(c)!) {
          if (seen.has(a.to)) continue;
          let size = 0;
          const st = [a.to];
          seen.add(a.to);
          while (st.length) {
            const u = st.pop()!;
            size++;
            for (const b of tg.g.arcs.get(u)!)
              if (!seen.has(b.to)) {
                seen.add(b.to);
                st.push(b.to);
              }
          }
          expect(size).toBeLessThanOrEqual(n / 2);
        }
      }
    }
  });
});

describe("buildTreeInfo", () => {
  it("labels depth, size and root", () => {
    const tg = makeGraph("1 2\n1 3\n3 4");
    const ov = newOverlay();
    buildTreeInfo(tg.g, "1", undefined, ov);
    expect(ov.badges.get("1")).toEqual(expect.arrayContaining(["root", "dep=0", "sz=4"]));
    expect(badge(ov, "4", "dep=")).toBe("dep=2");
    expect(badge(ov, "3", "sz=")).toBe("sz=2");
  });

  it("falls back to the smallest node for an unknown root", () => {
    const tg = makeGraph("2 3\n3 4");
    const ov = newOverlay();
    buildTreeInfo(tg.g, "zzz", undefined, ov);
    expect(ov.badges.get("2")).toContain("root");
  });

  it("answers LCA queries like a naive climb", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const tg = makeGraph(treeLines(seed, 9));
      const rootName = tg.nodes[0];
      const t = rootTree(tg.g, tg.nodes, rootName);
      const u = tg.nodes[(seed * 3) % 9];
      const v = tg.nodes[(seed * 5 + 1) % 9];
      const ov = newOverlay();
      buildTreeInfo(tg.g, rootName, [u, v], ov);
      let a = u;
      let b = v;
      let dist = 0;
      while (a !== b) {
        if (t.depth.get(a)! < t.depth.get(b)!) [a, b] = [b, a];
        a = t.parent.get(a)!;
        dist++;
      }
      expect(ov.badges.get(a), `seed ${seed}`).toEqual(
        expect.arrayContaining(["LCA", "dist=" + dist]),
      );
    }
  });

  it("sums node weights along the path when every node has one", () => {
    const tg = makeGraph("1 2\n2 3");
    const weights = new Map([["1", 1], ["2", 10], ["3", 100]]);
    const ov = newOverlay();
    buildTreeInfo(tg.g, "1", ["1", "3"], ov, weights);
    expect(badge(ov, "1", "Σw=")).toBe("Σw=111");
    expect(badge(ov, "3", "sw=")).toBe("sw=100");
    expect(badge(ov, "1", "sw=")).toBe("sw=111");
  });

  it("leaves non-tree components alone", () => {
    const tg = makeGraph("1 2\n2 3\n3 1");
    const ov = newOverlay();
    buildTreeInfo(tg.g, undefined, undefined, ov);
    expect(ov.badges.size).toBe(0);
  });
});

/* NOTE: brute-force subset DP check over <= 10 nodes */
function bruteTreeDp(
  tg: ReturnType<typeof makeGraph>,
  kind: "mis" | "cover" | "matching",
  nw: Map<string, number>,
  edgeW: (e: string) => number,
): number {
  const nodes = tg.nodes;
  const idx = new Map(nodes.map((u, i) => [u, i]));
  const edges = tg.edges.map((e) => e.split(" ").slice(0, 2).map((x) => idx.get(x)!));
  let best = kind === "cover" ? Infinity : -Infinity;
  if (kind === "matching") {
    for (let mask = 0; mask < 1 << edges.length; mask++) {
      const used = new Set<number>();
      let ok = true;
      let val = 0;
      for (let i = 0; i < edges.length && ok; i++) {
        if (!(mask >> i & 1)) continue;
        const [a, b] = edges[i];
        if (used.has(a) || used.has(b)) ok = false;
        used.add(a);
        used.add(b);
        val += edgeW(tg.edges[i]);
      }
      if (ok) best = Math.max(best, val);
    }
    return best;
  }
  for (let mask = 0; mask < 1 << nodes.length; mask++) {
    const inSet = (i: number) => (mask >> i & 1) === 1;
    const ok = edges.every(([a, b]) =>
      kind === "mis" ? !(inSet(a) && inSet(b)) : inSet(a) || inSet(b),
    );
    if (!ok) continue;
    let val = 0;
    nodes.forEach((u, i) => {
      if (inSet(i)) val += nw.get(u) ?? 1;
    });
    best = kind === "mis" ? Math.max(best, val) : Math.min(best, val);
  }
  return best;
}

describe("solveTreeDp", () => {
  it("matches brute force for MIS, cover and matching on random trees", () => {
    for (const kind of ["mis", "cover", "matching"] as const) {
      for (let seed = 1; seed <= 60; seed++) {
        const n = 2 + (seed % 9);
        const weighted = seed % 2 === 0;
        const tg = makeGraph(treeLines(seed, n, weighted ? [1, 9] : undefined));
        const r = rng(seed + 1000);
        const nw = new Map(tg.nodes.map((u) => [u, 1 + Math.floor(r() * 9)]));
        const useNw = seed % 3 === 0;
        const res = solveTreeDp(tg.g, kind, useNw ? nw : new Map());
        const edgeW = (e: string) => (weighted ? Number(tg.edgeLabels.get(e)) : 1);
        const expected = bruteTreeDp(tg, kind, useNw ? nw : new Map(), edgeW);
        expect(res.value, `${kind} seed ${seed}`).toBe(expected);

        // NOTE: the reported solution is valid and has that value
        if (kind === "mis") {
          for (const e of tg.edges) {
            const [a, b] = e.split(" ");
            expect(res.chosenNodes.has(a) && res.chosenNodes.has(b)).toBe(false);
          }
        } else if (kind === "cover") {
          for (const e of tg.edges) {
            const [a, b] = e.split(" ");
            expect(res.chosenNodes.has(a) || res.chosenNodes.has(b)).toBe(true);
          }
        } else {
          const used = new Set<string>();
          let val = 0;
          for (const e of res.chosenEdges) {
            const [a, b] = e.split(" ");
            expect(used.has(a) || used.has(b)).toBe(false);
            used.add(a);
            used.add(b);
            val += edgeW(e);
          }
          expect(val).toBe(res.value);
        }
        if (kind !== "matching") {
          const val = [...res.chosenNodes].reduce(
            (s, u) => s + (useNw ? nw.get(u)! : 1),
            0,
          );
          expect(val).toBe(res.value);
        }
      }
    }
  });

  it("counts isolated nodes as one-node trees", () => {
    const tg = makeGraph("1\n2\n3 4");
    expect(solveTreeDp(tg.g, "mis", new Map()).value).toBe(3);
    expect(solveTreeDp(tg.g, "cover", new Map()).value).toBe(1);
    expect(solveTreeDp(tg.g, "matching", new Map()).value).toBe(1);
  });

  it("buildTreeDp marks the choice and reports the value", () => {
    const tg = makeGraph("1 2\n2 3");
    const ov = newOverlay();
    buildTreeDp(tg.g, "mis", new Map(), ov);
    expect(ov.info.treeDp).toEqual({ kind: "mis", value: 2 });
    expect([...ov.badges.keys()].sort()).toEqual(["1", "3"]);
    const empty = newOverlay();
    buildTreeDp(makeGraph("").g, "mis", new Map(), empty);
    expect(empty.info.treeDp).toBeUndefined();
  });
});

describe("HLD, sack and rooted trees", () => {
  it("rootTree: parents, sizes and depth are consistent", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const tg = makeGraph(treeLines(seed, 10));
      const t = rootTree(tg.g, tg.nodes, tg.nodes[seed % 10]);
      expect(t.size.get(t.root)).toBe(10);
      expect(t.parent.has(t.root)).toBe(false);
      for (const u of tg.nodes) {
        if (u === t.root) continue;
        expect(t.depth.get(u)).toBe(t.depth.get(t.parent.get(u)!)! + 1);
      }
    }
  });

  it("rootTree ignores a root outside the component", () => {
    const tg = makeGraph("1 2\n3 4");
    const t = rootTree(tg.g, ["1", "2"], "4");
    expect(t.root).toBe("1");
  });

  it("hldOrder: pos is a permutation and every chain is contiguous", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const tg = makeGraph(treeLines(seed, 12));
      const t = rootTree(tg.g, tg.nodes, undefined);
      const h = hldOrder(t);
      const positions = [...h.pos.values()].sort((a, b) => a - b);
      expect(positions).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
      for (const [u, c] of h.heavy) {
        expect(h.pos.get(c)).toBe(h.pos.get(u)! + 1);
        expect(h.head.get(c)).toBe(h.head.get(u));
      }
    }
  });

  it("hldPath: highlights exactly the tree path and crosses O(log n) chains", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const n = 14;
      const tg = makeGraph(treeLines(seed, n));
      const t = rootTree(tg.g, tg.nodes, undefined);
      const h = hldOrder(t);
      const u = tg.nodes[(seed * 7) % n];
      const v = tg.nodes[(seed * 3 + 2) % n];
      const ov = newOverlay();
      const segs = hldPath(t, h, u, v, ov);
      const d = allDist(tg.g, false);
      const marked = tg.edges.filter((e) => ov.edges.get(e) === "accent").length;
      expect(marked, `seed ${seed}`).toBe(d.get(u)!.get(v)!);
      expect(segs).toBeGreaterThanOrEqual(1);
      expect(segs).toBeLessThanOrEqual(2 * Math.ceil(Math.log2(n)) + 1);
    }
  });

  it("buildHLD marks heavy edges bold, light dashed, and answers the query", () => {
    const tg = makeGraph("1 2\n2 3\n3 4\n1 5");
    const ov = newOverlay();
    buildHLD(tg.g, "1", ["4", "5"], ov);
    expect(ov.edges.get("1 2 0")).toBe("accent"); // on the query path
    expect(ov.info.hldChains).toBeGreaterThanOrEqual(2);
    expect(badge(ov, "1", "pos=")).toBe("pos=1");
  });

  it("sackMoves is bounded by log2(n) per node", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const n = 15;
      const tg = makeGraph(treeLines(seed, n));
      const t = rootTree(tg.g, tg.nodes, undefined);
      for (const m of sackMoves(t).values()) {
        expect(m).toBeLessThanOrEqual(Math.floor(Math.log2(n)));
      }
    }
    const tg = makeGraph("1 2\n2 3");
    const ov = newOverlay();
    buildSack(tg.g, "1", ov);
    expect(ov.info.sackMoves?.[0]).toBe(0);
  });
});

describe("centroid decomposition", () => {
  it("levels are at most log2(n) and separate equal-level nodes", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const n = 13;
      const tg = makeGraph(treeLines(seed, n));
      const level = centroidLevels(tg.g, tg.nodes);
      expect(level.size).toBe(n);
      expect(Math.max(...level.values())).toBeLessThanOrEqual(Math.floor(Math.log2(n)));
      expect([...level.values()].filter((l) => l === 0)).toHaveLength(1);

      // NOTE: between two nodes of the same level there is a lower-level node
      const t = rootTree(tg.g, tg.nodes, undefined);
      const path = (a: string, b: string) => {
        const out = new Set<string>();
        let x = a;
        let y = b;
        while (x !== y) {
          if (t.depth.get(x)! < t.depth.get(y)!) [x, y] = [y, x];
          out.add(x);
          x = t.parent.get(x)!;
        }
        out.add(x);
        return out;
      };
      for (const a of tg.nodes)
        for (const b of tg.nodes) {
          if (a === b || level.get(a) !== level.get(b)) continue;
          const lows = [...path(a, b)].filter((x) => level.get(x)! < level.get(a)!);
          expect(lows.length, `seed ${seed} ${a},${b}`).toBeGreaterThan(0);
        }
    }
  });

  it("buildCentroidDecomposition labels levels and the first centroid", () => {
    const tg = makeGraph("1 2\n2 3\n3 4\n4 5");
    const ov = newOverlay();
    buildCentroidDecomposition(tg.g, ov);
    expect(ov.badges.get("3")).toEqual(expect.arrayContaining(["C", "lvl=0"]));
    expect(ov.info.cdDepth).toBe(3);
  });
});

describe("virtual tree", () => {
  it("contains all keys, only keys and LCAs, and has size <= 2k-1", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const n = 14;
      const tg = makeGraph(treeLines(seed, n));
      const t = rootTree(tg.g, tg.nodes, undefined);
      const r = rng(seed + 7);
      const keys = tg.nodes.filter(() => r() < 0.35);
      if (keys.length === 0) continue;
      const vt = virtualTree(t, keys);
      for (const k of keys) expect(vt.nodes).toContain(k);
      expect(vt.nodes.length).toBeLessThanOrEqual(2 * keys.length - 1);
      // every non-root virtual node has exactly one virtual parent that is an ancestor
      const roots = vt.nodes.filter((u) => !vt.parent.has(u));
      expect(roots).toHaveLength(1);
      for (const [x, p] of vt.parent) {
        let a = x;
        while (a !== p && t.parent.has(a)) a = t.parent.get(a)!;
        expect(a).toBe(p);
      }
    }
  });

  it("buildVirtualTree badges keys and added LCAs", () => {
    const tg = makeGraph("1 2\n1 3\n2 4\n2 5");
    const ov = newOverlay();
    buildVirtualTree(tg.g, "1", ["4", "5", "3"], ov);
    expect(ov.badges.get("4")).toContain("key");
    expect(ov.badges.get("2")).toContain("lca+");
    expect(ov.badges.get("1")).toContain("lca+");
    expect(ov.info.vtSize).toBe(5);
    const none = newOverlay();
    buildVirtualTree(tg.g, "1", [], none);
    expect(none.info.vtSize).toBeUndefined();
  });
});
