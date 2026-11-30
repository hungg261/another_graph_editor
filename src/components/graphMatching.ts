import { AlgoOverlay, MatchingKind } from "../types";
import {
  ArcGraph,
  addBadge,
  highlightEdge,
  twoColor,
} from "./graphAlgoUtils";
import { solveMinCostFlow } from "./graphMinCostFlow";

/* NOTE: <<- Summary ->>
 * Undirected only. Maximum matching, three ways:
 *
 * - bipartite graph: Hopcroft-Karp. The two sides come from a BFS 2-coloring
 *   (smallest node of each component goes left): badges L / R.
 * - any other graph: Edmonds' blossom algorithm. Each node gets a
 *   Gallai-Edmonds badge: D = missed by some maximum matching, A = next to
 *   D, C = the rest (perfectly matched among themselves). Edges inside a
 *   shrunk blossom of the last search are dashed.
 * - bipartite graph with numeric weights, kind "maxWeight" / "minWeight":
 *   the heaviest matching of any size, or the lightest one among maximum
 *   matchings. Solved as an assignment problem with min-cost flow, which
 *   gives the same answer as the Hungarian algorithm.
 *
 * Matched edges are drawn in the accent color.
 */

export interface BlossomResult {
  match: number[]; // partner or -1
  even: boolean[]; // Gallai-Edmonds D
  base: number[]; // blossom representative in the final search
}

/* Edmonds' algorithm on nodes 0..n-1 (O(n^3)). After the matching is
 * maximum, one search from every exposed node at once marks the even nodes
 * of the alternating forest: that is D of the Gallai-Edmonds decomposition. */
export function edmondsBlossom(n: number, adj: number[][]): BlossomResult {
  const match = new Array<number>(n).fill(-1);
  const p = new Array<number>(n);
  const base = new Array<number>(n);
  const used = new Array<boolean>(n);
  const blossom = new Array<boolean>(n);

  const lca = (a: number, b: number): number => {
    const seen = new Array<boolean>(n).fill(false);
    for (;;) {
      a = base[a];
      seen[a] = true;
      if (match[a] === -1) break;
      a = p[match[a]];
    }
    for (;;) {
      b = base[b];
      if (seen[b]) return b;
      if (match[b] === -1) return -1; // another tree: cannot happen when maximum
      b = p[match[b]];
    }
  };

  const markPath = (v: number, b: number, child: number) => {
    while (base[v] !== b) {
      blossom[base[v]] = blossom[base[match[v]]] = true;
      p[v] = child;
      child = match[v];
      v = p[match[v]];
    }
  };

  // NOTE: grows the alternating forest from `roots`; returns the exposed
  // node that ends an augmenting path, or -1
  const search = (roots: number[]): number => {
    used.fill(false);
    p.fill(-1);
    for (let i = 0; i < n; i++) base[i] = i;
    const q: number[] = [];
    for (const r of roots) {
      used[r] = true;
      q.push(r);
    }
    for (let qi = 0; qi < q.length; qi++) {
      const v = q[qi];
      for (const to of adj[v]) {
        if (base[v] === base[to] || match[v] === to) continue;
        const toEven = match[to] === -1 ? used[to] : p[match[to]] !== -1;
        if (toEven) {
          const cur = lca(v, to);
          if (cur === -1) continue;
          blossom.fill(false);
          markPath(v, cur, to);
          markPath(to, cur, v);
          for (let i = 0; i < n; i++) {
            if (blossom[base[i]]) {
              base[i] = cur;
              if (!used[i]) {
                used[i] = true;
                q.push(i);
              }
            }
          }
        } else if (p[to] === -1) {
          p[to] = v;
          if (match[to] === -1) return to;
          used[match[to]] = true;
          q.push(match[to]);
        }
      }
    }
    return -1;
  };

  // NOTE: a greedy start saves most of the augmentations
  for (let v = 0; v < n; v++) {
    if (match[v] !== -1) continue;
    for (const to of adj[v]) {
      if (match[to] === -1) {
        match[v] = to;
        match[to] = v;
        break;
      }
    }
  }
  for (let r = 0; r < n; r++) {
    if (match[r] !== -1) continue;
    let v = search([r]);
    while (v !== -1) {
      const pv = p[v];
      const next = match[pv];
      match[v] = pv;
      match[pv] = v;
      v = next;
    }
  }

  const exposed: number[] = [];
  for (let i = 0; i < n; i++) if (match[i] === -1) exposed.push(i);
  search(exposed);
  return { match, even: used.slice(), base: base.slice() };
}

export function buildMatching(
  g: ArcGraph,
  ov: AlgoOverlay,
  kind: MatchingKind = "max",
): void {
  const { side, oddCycle } = twoColor(g);

  if (oddCycle !== undefined) {
    ov.info.bipartite = false;
    buildGeneral(g, ov);
    if (kind !== "max") {
      ov.info.matchingNote = "weighted matching needs a bipartite graph";
    }
    return;
  }
  ov.info.bipartite = true;

  if (kind !== "max") {
    if (!g.weighted) {
      ov.info.matchingNote = "weighted matching needs a numeric weight on every edge";
    } else {
      buildWeighted(g, side, kind, ov);
      return;
    }
  }

  const left = g.nodes.filter((u) => side.get(u) === 0);
  const matchL = new Map<string, { to: string; edge: string }>();
  const matchR = new Map<string, string>();
  const dist = new Map<string, number>();

  const bfs = (): boolean => {
    const q: string[] = [];
    for (const u of left) {
      if (!matchL.has(u)) {
        dist.set(u, 0);
        q.push(u);
      } else dist.set(u, Infinity);
    }
    let found = false;
    for (let qi = 0; qi < q.length; qi++) {
      const u = q[qi];
      for (const a of g.arcs.get(u)!) {
        const w = matchR.get(a.to);
        if (w === undefined) found = true;
        else if (dist.get(w) === Infinity) {
          dist.set(w, dist.get(u)! + 1);
          q.push(w);
        }
      }
    }
    return found;
  };

  const dfs = (u: string): boolean => {
    for (const a of g.arcs.get(u)!) {
      const w = matchR.get(a.to);
      if (w === undefined || (dist.get(w) === dist.get(u)! + 1 && dfs(w))) {
        matchL.set(u, { to: a.to, edge: a.edge });
        matchR.set(a.to, u);
        return true;
      }
    }
    dist.set(u, Infinity);
    return false;
  };

  while (bfs()) {
    for (const u of left) if (!matchL.has(u)) dfs(u);
  }

  ov.info.matching = matchL.size;

  for (const { edge } of matchL.values()) highlightEdge(ov, edge, "accent");
  for (const u of g.nodes) {
    addBadge(ov, u, side.get(u) === 0 ? "L" : "R");
  }
}

// NOTE: not bipartite -> Edmonds' blossom algorithm
function buildGeneral(g: ArcGraph, ov: AlgoOverlay): void {
  const id = new Map<string, number>();
  g.nodes.forEach((u, i) => id.set(u, i));
  const n = g.nodes.length;
  const adj: number[][] = g.nodes.map((u) => {
    const seen = new Set<number>();
    for (const a of g.arcs.get(u)!) seen.add(id.get(a.to)!);
    return [...seen];
  });
  const r = edmondsBlossom(n, adj);

  // NOTE: one edge per matched pair (parallel edges: the first one)
  const pairEdge = new Map<string, string>();
  for (const e of g.edges) {
    const [su, sv] = e.split(" ");
    const a = id.get(su)!;
    const b = id.get(sv)!;
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!pairEdge.has(key)) pairEdge.set(key, e);
  }

  const size = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    if (r.even[i]) size.set(r.base[i], (size.get(r.base[i]) ?? 0) + 1);
  }
  for (const e of g.edges) {
    const [su, sv] = e.split(" ");
    const a = id.get(su)!;
    const b = id.get(sv)!;
    if (r.even[a] && r.even[b] && r.base[a] === r.base[b] && size.get(r.base[a])! > 1) {
      highlightEdge(ov, e, "dashed");
    }
  }

  let matched = 0;
  for (let a = 0; a < n; a++) {
    const b = r.match[a];
    if (b > a) {
      matched++;
      highlightEdge(ov, pairEdge.get(`${a} ${b}`)!, "accent");
    }
  }
  ov.info.matching = matched;
  ov.info.matchingGeneral = true;

  for (let i = 0; i < n; i++) {
    let tag = "C";
    if (r.even[i]) tag = "D";
    else if (adj[i].some((j) => r.even[j])) tag = "A";
    addBadge(ov, g.nodes[i], tag);
  }
}

// NOTE: bipartite + numeric weights -> assignment via min-cost flow
function buildWeighted(
  g: ArcGraph,
  side: Map<string, number>,
  kind: Exclude<MatchingKind, "max">,
  ov: AlgoOverlay,
): void {
  const id = new Map<string, number>();
  g.nodes.forEach((u, i) => id.set(u, i));
  const n = g.nodes.length;
  const S = n;
  const T = n + 1;
  const sign = kind === "maxWeight" ? -1 : 1;

  const edges: { u: number; v: number; cap: number; cost: number }[] = [];
  const middle: { index: number; edge: string; w: number }[] = [];
  for (const u of g.nodes) {
    edges.push(
      side.get(u) === 0
        ? { u: S, v: id.get(u)!, cap: 1, cost: 0 }
        : { u: id.get(u)!, v: T, cap: 1, cost: 0 },
    );
  }
  for (const e of g.edges) {
    const [su, sv] = e.split(" ");
    const w = g.arcs.get(su)!.find((a) => a.edge === e)!.w;
    const [l, r] = side.get(su) === 0 ? [su, sv] : [sv, su];
    middle.push({ index: edges.length, edge: e, w });
    edges.push({ u: id.get(l)!, v: id.get(r)!, cap: 1, cost: sign * w });
  }

  const res = solveMinCostFlow(n + 2, edges, true, S, T, kind === "maxWeight");
  let count = 0;
  let total = 0;
  for (const m of middle) {
    if (res.edgeFlow[m.index] > 0) {
      count++;
      total += m.w;
      highlightEdge(ov, m.edge, "accent");
    }
  }
  ov.info.matching = count;
  ov.info.matchingWeight = total;
  for (const u of g.nodes) addBadge(ov, u, side.get(u) === 0 ? "L" : "R");
}
