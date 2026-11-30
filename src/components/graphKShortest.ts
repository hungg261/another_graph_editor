import { AlgoOverlay } from "../types";
import {
  ArcGraph,
  addBadge,
  formatNumber,
  highlightEdge,
} from "./graphAlgoUtils";

/* NOTE: <<- Summary ->>
 * K shortest loopless paths from `source` to `target` (Yen's algorithm on
 * top of Dijkstra). Edge weights are the labels when every edge has a
 * non-negative number, otherwise every edge counts 1. Parallel edges give
 * different paths.
 *
 * The k-th path is drawn in the accent color, the shorter ones dashed. With
 * fewer than k paths, the last one found is the accent one.
 *
 * Defaults: source = smallest node, target = largest node.
 */

export const MAX_K = 50;

export interface KPath {
  nodes: string[];
  edges: string[];
  cost: number;
}

// NOTE: binary min-heap of [priority, value]
class MinHeap<T> {
  private a: [number, T][] = [];
  get size() {
    return this.a.length;
  }
  push(p: number, v: T) {
    const a = this.a;
    a.push([p, v]);
    let i = a.length - 1;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (a[j][0] <= a[i][0]) break;
      [a[i], a[j]] = [a[j], a[i]];
      i = j;
    }
  }
  pop(): [number, T] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        let m = i;
        const l = 2 * i + 1;
        const r = l + 1;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

/* Yen's algorithm; weights must be non-negative. Exported for tests. */
export function kShortestPaths(
  g: ArcGraph,
  source: string,
  target: string,
  k: number,
  useWeights: boolean,
): KPath[] {
  const w = (x: number) => (useWeights ? x : 1);

  const dijkstra = (
    src: string,
    bannedNodes: Set<string>,
    bannedArcs: Set<string>,
  ): KPath | undefined => {
    const dist = new Map<string, number>([[src, 0]]);
    const par = new Map<string, { from: string; edge: string }>();
    const done = new Set<string>();
    const heap = new MinHeap<string>();
    heap.push(0, src);
    while (heap.size > 0) {
      const [d, u] = heap.pop();
      if (done.has(u)) continue;
      done.add(u);
      if (u === target) break;
      for (const a of g.arcs.get(u)!) {
        if (bannedNodes.has(a.to) || bannedArcs.has(u + "|" + a.edge)) continue;
        const nd = d + w(a.w);
        if (nd < (dist.get(a.to) ?? Infinity)) {
          dist.set(a.to, nd);
          par.set(a.to, { from: u, edge: a.edge });
          heap.push(nd, a.to);
        }
      }
    }
    if (!done.has(target)) return undefined;
    const nodes = [target];
    const edges: string[] = [];
    for (let cur = target; cur !== src; ) {
      const p = par.get(cur)!;
      edges.push(p.edge);
      nodes.push(p.from);
      cur = p.from;
    }
    return {
      nodes: nodes.reverse(),
      edges: edges.reverse(),
      cost: dist.get(target)!,
    };
  };

  const first = dijkstra(source, new Set(), new Set());
  if (first === undefined) return [];
  const found: KPath[] = [first];
  const seen = new Set<string>([first.edges.join(",")]);
  const cand: KPath[] = [];

  const edgeCost = (u: string, edge: string) =>
    w(g.arcs.get(u)!.find((a) => a.edge === edge)!.w);

  while (found.length < k) {
    const last = found[found.length - 1];
    let prefix = 0; // cost of last.nodes[0..i]
    for (let i = 0; i < last.nodes.length - 1; i++) {
      const spur = last.nodes[i];
      const bannedArcs = new Set<string>();
      for (const p of found) {
        if (
          p.edges.length > i &&
          p.edges.slice(0, i).join(",") === last.edges.slice(0, i).join(",")
        ) {
          bannedArcs.add(p.nodes[i] + "|" + p.edges[i]);
        }
      }
      const bannedNodes = new Set(last.nodes.slice(0, i));
      const tail = dijkstra(spur, bannedNodes, bannedArcs);
      if (tail !== undefined) {
        const path: KPath = {
          nodes: [...last.nodes.slice(0, i), ...tail.nodes],
          edges: [...last.edges.slice(0, i), ...tail.edges],
          cost: prefix + tail.cost,
        };
        const key = path.edges.join(",");
        if (!seen.has(key)) {
          seen.add(key);
          cand.push(path);
        }
      }
      prefix += edgeCost(last.nodes[i], last.edges[i]);
    }
    if (cand.length === 0) break;
    let best = 0;
    for (let i = 1; i < cand.length; i++) {
      if (cand[i].cost < cand[best].cost) best = i;
    }
    found.push(cand.splice(best, 1)[0]);
  }
  return found;
}

export function buildKShortest(
  g: ArcGraph,
  source: string | undefined,
  target: string | undefined,
  k: number,
  ov: AlgoOverlay,
): void {
  if (g.nodes.length < 2) return;
  if (source === undefined || !g.arcs.has(source)) source = g.nodes[0];
  if (target === undefined || !g.arcs.has(target) || target === source) {
    target = g.nodes[g.nodes.length - 1];
    if (target === source) target = g.nodes[g.nodes.length - 2];
  }
  k = Math.max(1, Math.min(MAX_K, Math.floor(k)));

  if (g.hasNegative) {
    ov.info.kShortest = { error: "negative weights" };
    return;
  }

  const paths = kShortestPaths(g, source, target, k, g.weighted);
  addBadge(ov, source, "src");
  addBadge(ov, target, "dst");
  ov.info.kShortest = {
    k,
    found: paths.length,
    length: paths.length > 0 ? paths[paths.length - 1].cost : undefined,
  };
  paths.forEach((p, i) => {
    const h = i === paths.length - 1 ? "accent" : "dashed";
    for (const e of p.edges) highlightEdge(ov, e, h);
  });
  if (paths.length > 0) {
    addBadge(ov, target, `#${paths.length}=${formatNumber(paths[paths.length - 1].cost)}`);
  }
}
