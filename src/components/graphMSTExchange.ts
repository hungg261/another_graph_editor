import { AlgoOverlay } from "../types";
import {
  ArcGraph,
  formatNumber,
  highlightEdge,
  setEdgeText,
} from "./graphAlgoUtils";

/* NOTE: <<- Summary ->>
 * Second best MST and "add one edge to the MST", both built on the same idea:
 * adding a non-tree edge (u, v, w) closes a cycle with the tree path u..v,
 * and the cheapest way to repair it is to drop the heaviest edge of that
 * path. Max-edge-on-path is answered with binary lifting.
 */

export interface Forest {
  inTree: Set<string>;
  weight: number;
}

// NOTE: Kruskal over the visible edges (a spanning forest if disconnected)
export function kruskalForest(g: ArcGraph): Forest {
  const idx = new Map<string, number>();
  g.nodes.forEach((u, i) => idx.set(u, i));
  const dsu = g.nodes.map((_, i) => i);
  const find = (x: number): number => {
    while (dsu[x] !== x) {
      dsu[x] = dsu[dsu[x]];
      x = dsu[x];
    }
    return x;
  };

  const weightOf = new Map<string, number>();
  for (const u of g.nodes) {
    for (const a of g.arcs.get(u)!) weightOf.set(a.edge, a.w);
  }

  const sorted = g.edges
    .filter((e) => {
      const [u, v] = e.split(" ");
      return u !== v;
    })
    .sort((x, y) => {
      const d = weightOf.get(x)! - weightOf.get(y)!;
      return d !== 0 ? d : x < y ? -1 : x > y ? 1 : 0;
    });

  const inTree = new Set<string>();
  let weight = 0;
  for (const e of sorted) {
    const [u, v] = e.split(" ");
    const a = find(idx.get(u)!);
    const b = find(idx.get(v)!);
    if (a === b) continue;
    dsu[a] = b;
    inTree.add(e);
    weight += weightOf.get(e)!;
  }
  return { inTree, weight };
}

// NOTE: the two largest distinct weights on a path, with their edges
export interface PathMax {
  m1: number;
  e1: string;
  m2: number; // strictly smaller than m1 (-Infinity if there is none)
  e2: string;
}

const EMPTY: PathMax = { m1: -Infinity, e1: "", m2: -Infinity, e2: "" };

function mergeMax(a: PathMax, b: PathMax): PathMax {
  const all: [number, string][] = [
    [a.m1, a.e1],
    [a.m2, a.e2],
    [b.m1, b.e1],
    [b.m2, b.e2],
  ];
  let m1 = -Infinity;
  let e1 = "";
  for (const [x, e] of all) {
    if (x > m1) {
      m1 = x;
      e1 = e;
    }
  }
  let m2 = -Infinity;
  let e2 = "";
  for (const [x, e] of all) {
    if (x < m1 && x > m2) {
      m2 = x;
      e2 = e;
    }
  }
  return { m1, e1, m2, e2 };
}

export class PathMaxIndex {
  private idx = new Map<string, number>();
  private depth: number[];
  private comp: number[];
  private parent: number[];
  private parentEdge: string[];
  private up: number[][] = [];
  private best: PathMax[][] = [];
  private levels: number;

  constructor(g: ArcGraph, forest: Forest) {
    const n = g.nodes.length;
    g.nodes.forEach((u, i) => this.idx.set(u, i));
    this.depth = new Array<number>(n).fill(0);
    this.comp = new Array<number>(n).fill(-1);
    this.parent = g.nodes.map((_, i) => i);
    this.parentEdge = new Array<string>(n).fill("");
    const parW = new Array<number>(n).fill(0);

    let compCount = 0;
    for (let s = 0; s < n; s++) {
      if (this.comp[s] !== -1) continue;
      this.comp[s] = compCount;
      const queue = [s];
      for (let qi = 0; qi < queue.length; qi++) {
        const x = queue[qi];
        for (const a of g.arcs.get(g.nodes[x])!) {
          if (!forest.inTree.has(a.edge)) continue;
          const y = this.idx.get(a.to)!;
          if (this.comp[y] !== -1) continue;
          this.comp[y] = compCount;
          this.depth[y] = this.depth[x] + 1;
          this.parent[y] = x;
          this.parentEdge[y] = a.edge;
          parW[y] = a.w;
          queue.push(y);
        }
      }
      compCount++;
    }

    this.levels = Math.max(1, Math.ceil(Math.log2(Math.max(n, 2))) + 1);
    this.up.push([...this.parent]);
    this.best.push(
      g.nodes.map((_, i) =>
        this.parentEdge[i] === ""
          ? EMPTY
          : { m1: parW[i], e1: this.parentEdge[i], m2: -Infinity, e2: "" },
      ),
    );
    for (let k = 1; k < this.levels; k++) {
      const upPrev = this.up[k - 1];
      const bestPrev = this.best[k - 1];
      this.up.push(upPrev.map((p) => upPrev[p]));
      this.best.push(
        upPrev.map((p, i) => mergeMax(bestPrev[i], bestPrev[p])),
      );
    }
  }

  sameTree(u: string, v: string): boolean {
    return this.comp[this.idx.get(u)!] === this.comp[this.idx.get(v)!];
  }

  // NOTE: undefined when u and v lie in different trees
  query(u: string, v: string): PathMax | undefined {
    let x = this.idx.get(u)!;
    let y = this.idx.get(v)!;
    if (this.comp[x] !== this.comp[y]) return undefined;
    if (this.depth[x] < this.depth[y]) [x, y] = [y, x];

    let acc = EMPTY;
    const diff = this.depth[x] - this.depth[y];
    for (let k = 0; k < this.levels; k++) {
      if ((diff >> k) & 1) {
        acc = mergeMax(acc, this.best[k][x]);
        x = this.up[k][x];
      }
    }
    if (x === y) return acc;

    for (let k = this.levels - 1; k >= 0; k--) {
      if (this.up[k][x] !== this.up[k][y]) {
        acc = mergeMax(acc, mergeMax(this.best[k][x], this.best[k][y]));
        x = this.up[k][x];
        y = this.up[k][y];
      }
    }
    return mergeMax(acc, mergeMax(this.best[0][x], this.best[0][y]));
  }

  // NOTE: the tree edges between u and v (empty if they are in different trees)
  pathEdges(u: string, v: string): string[] {
    let x = this.idx.get(u)!;
    let y = this.idx.get(v)!;
    if (this.comp[x] !== this.comp[y]) return [];
    const edges: string[] = [];
    while (this.depth[x] > this.depth[y]) {
      edges.push(this.parentEdge[x]);
      x = this.parent[x];
    }
    while (this.depth[y] > this.depth[x]) {
      edges.push(this.parentEdge[y]);
      y = this.parent[y];
    }
    while (x !== y) {
      edges.push(this.parentEdge[x], this.parentEdge[y]);
      x = this.parent[x];
      y = this.parent[y];
    }
    return edges;
  }
}

function weightMap(g: ArcGraph): Map<string, number> {
  const m = new Map<string, number>();
  for (const u of g.nodes) {
    for (const a of g.arcs.get(u)!) m.set(a.edge, a.w);
  }
  return m;
}

export interface SecondBest {
  weight: number;
  added: string;
  removed: string;
}

/* Cheapest single exchange: add the non-tree edge e, drop an edge of the tree
 * path it closes. strict: the result must weigh more than the MST, so a path
 * edge as heavy as e cannot be dropped.
 */
export function findSecondBest(
  g: ArcGraph,
  forest: Forest,
  index: PathMaxIndex,
  strict: boolean,
): SecondBest | undefined {
  const w = weightMap(g);
  let best: SecondBest | undefined = undefined;
  let bestDelta = Infinity;

  for (const e of g.edges) {
    if (forest.inTree.has(e)) continue;
    const [u, v] = e.split(" ");
    if (u === v) continue;
    const q = index.query(u, v);
    if (q === undefined || q.e1 === "") continue;
    const we = w.get(e)!;

    let removed: string;
    let removedW: number;
    if (!strict || q.m1 < we) {
      removed = q.e1;
      removedW = q.m1;
    } else if (q.m2 > -Infinity) {
      removed = q.e2;
      removedW = q.m2;
    } else {
      continue;
    }
    const delta = we - removedW;
    if (delta < bestDelta) {
      bestDelta = delta;
      best = { weight: forest.weight + delta, added: e, removed };
    }
  }
  return best;
}

function drawTree(forest: Forest, ov: AlgoOverlay, visible: Set<string>): void {
  for (const e of forest.inTree) {
    if (visible.has(e)) highlightEdge(ov, e, "bold");
  }
}

export function buildSecondBestMST(
  g: ArcGraph,
  strict: boolean,
  ov: AlgoOverlay,
): void {
  if (!g.weighted) return;
  const forest = kruskalForest(g);
  const index = new PathMaxIndex(g, forest);
  const found = findSecondBest(g, forest, index, strict);

  drawTree(forest, ov, new Set(g.edges));
  if (found === undefined) {
    ov.info.secondMst = null;
    return;
  }

  const w = weightMap(g);
  const [u, v] = found.added.split(" ");
  for (const e of index.pathEdges(u, v)) highlightEdge(ov, e, "cycle");
  highlightEdge(ov, found.added, "accent");
  highlightEdge(ov, found.removed, "alert");
  setEdgeText(ov, found.added, `+${formatNumber(w.get(found.added)!)}`);
  setEdgeText(ov, found.removed, `−${formatNumber(w.get(found.removed)!)}`);
  ov.info.secondMst = { weight: found.weight, mstWeight: forest.weight };
}

/* The MST as it would be after adding the edge (u, v, w), which is not part
 * of the graph. Drawn as a ghost edge.
 */
export function buildInteractiveMST(
  g: ArcGraph,
  u: string | undefined,
  v: string | undefined,
  w: number | undefined,
  ov: AlgoOverlay,
): void {
  if (!g.weighted || u === undefined || v === undefined) return;
  if (w === undefined || !Number.isFinite(w)) return;

  const forest = kruskalForest(g);
  const index = new PathMaxIndex(g, forest);
  drawTree(forest, ov, new Set(g.edges));

  const label = formatNumber(w);
  if (u === v) {
    ov.info.mstQuery = {
      status: "loop",
      oldWeight: forest.weight,
      newWeight: forest.weight,
    };
    return;
  }

  const q = index.query(u, v);
  if (q === undefined) {
    ov.ghostEdges.push({ u, v, label, highlight: "accent" });
    ov.info.mstQuery = {
      status: "join",
      oldWeight: forest.weight,
      newWeight: forest.weight + w,
    };
    return;
  }

  for (const e of index.pathEdges(u, v)) highlightEdge(ov, e, "cycle");
  if (q.m1 > w) {
    highlightEdge(ov, q.e1, "alert");
    ov.ghostEdges.push({ u, v, label, highlight: "accent" });
    ov.info.mstQuery = {
      status: "replace",
      oldWeight: forest.weight,
      newWeight: forest.weight - q.m1 + w,
    };
  } else {
    highlightEdge(ov, q.e1, "accent");
    ov.ghostEdges.push({ u, v, label, highlight: "dashed" });
    ov.info.mstQuery = {
      status: "keep",
      oldWeight: forest.weight,
      newWeight: forest.weight,
    };
  }
}
