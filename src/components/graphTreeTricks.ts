import { AlgoOverlay } from "../types";
import {
  ArcGraph,
  addBadge,
  compareNodes,
  highlightEdge,
} from "./graphAlgoUtils";
import { treeComponents, walkTree } from "./graphTrees";

/* NOTE: <<- Summary ->>
 * Classic tree techniques, drawn on every component that is a tree
 * (undirected graphs only):
 *
 * - HLD: heavy edges bold, light edges dashed, `pos=` in HLD order and the
 *   number of chains a u-v path crosses
 * - Sack (DSU on tree): `moves=` = light edges above a node, i.e. how many
 *   times its data is merged again
 * - Centroid decomposition: `lvl=` of every node in the centroid tree
 * - Virtual tree of a set of key nodes (adds the LCAs it needs)
 */

export interface RootedTree {
  root: string;
  order: string[]; // parents before children
  parent: Map<string, string>;
  parEdge: Map<string, string>;
  children: Map<string, string[]>; // sorted with compareNodes
  depth: Map<string, number>;
  size: Map<string, number>;
}

export function rootTree(
  g: ArcGraph,
  comp: string[],
  root: string | undefined,
): RootedTree {
  const r = root !== undefined && comp.includes(root) ? root : comp[0];
  const walk = walkTree(g, r, false);
  const parent = new Map<string, string>();
  const parEdge = new Map<string, string>();
  const children = new Map<string, string[]>();
  for (const u of comp) children.set(u, []);
  for (const u of walk.order) {
    const p = walk.parArc.get(u);
    if (p === undefined) continue;
    parent.set(u, p.from);
    parEdge.set(u, p.edge);
    children.get(p.from)!.push(u);
  }
  for (const list of children.values()) list.sort(compareNodes);

  const size = new Map<string, number>();
  for (let i = walk.order.length - 1; i >= 0; i--) {
    const u = walk.order[i];
    let s = 1;
    for (const c of children.get(u)!) s += size.get(c)!;
    size.set(u, s);
  }

  return { root: r, order: walk.order, parent, parEdge, children, depth: walk.depth, size };
}

// NOTE: child with the largest subtree (first one on ties)
function heavyChildren(t: RootedTree): Map<string, string> {
  const heavy = new Map<string, string>();
  for (const u of t.order) {
    let best: string | undefined = undefined;
    for (const c of t.children.get(u)!) {
      if (best === undefined || t.size.get(c)! > t.size.get(best)!) best = c;
    }
    if (best !== undefined) heavy.set(u, best);
  }
  return heavy;
}

function drawHeavyLight(t: RootedTree, heavy: Map<string, string>, ov: AlgoOverlay) {
  for (const [c, e] of t.parEdge) {
    const p = t.parent.get(c)!;
    highlightEdge(ov, e, heavy.get(p) === c ? "bold" : "dashed");
  }
}

export interface HldResult {
  pos: Map<string, number>;
  head: Map<string, string>;
  heavy: Map<string, string>;
}

export function hldOrder(t: RootedTree): HldResult {
  const heavy = heavyChildren(t);
  const pos = new Map<string, number>();
  const head = new Map<string, string>([[t.root, t.root]]);
  const stack = [t.root];
  let cnt = 0;
  while (stack.length) {
    const u = stack.pop()!;
    pos.set(u, ++cnt);
    const h = heavy.get(u);
    const kids = t.children.get(u)!;
    // NOTE: push light children first so the heavy child is popped next
    for (let i = kids.length - 1; i >= 0; i--) {
      const c = kids[i];
      if (c === h) continue;
      head.set(c, c);
      stack.push(c);
    }
    if (h !== undefined) {
      head.set(h, head.get(u)!);
      stack.push(h);
    }
  }
  return { pos, head, heavy };
}

// number of chain segments on the u-v path, highlighting the path
export function hldPath(
  t: RootedTree,
  hld: HldResult,
  u: string,
  v: string,
  ov: AlgoOverlay | undefined,
): number {
  const climb = (from: string, to: string) => {
    for (let x = from; x !== to; x = t.parent.get(x)!) {
      if (ov) highlightEdge(ov, t.parEdge.get(x)!, "accent");
    }
  };
  let segments = 0;
  while (hld.head.get(u) !== hld.head.get(v)) {
    if (t.depth.get(hld.head.get(u)!)! < t.depth.get(hld.head.get(v)!)!) {
      [u, v] = [v, u];
    }
    const h = hld.head.get(u)!;
    climb(u, h);
    if (ov) highlightEdge(ov, t.parEdge.get(h)!, "accent");
    u = t.parent.get(h)!;
    segments++;
  }
  if (t.depth.get(u)! < t.depth.get(v)!) [u, v] = [v, u];
  climb(u, v);
  return segments + 1;
}

export function buildHLD(
  g: ArcGraph,
  root: string | undefined,
  query: [string, string] | undefined,
  ov: AlgoOverlay,
): void {
  for (const comp of treeComponents(g)) {
    const t = rootTree(g, comp, root);
    const hld = hldOrder(t);
    drawHeavyLight(t, hld.heavy, ov);
    for (const u of comp) {
      if (hld.head.get(u) === u && hld.heavy.has(u)) addBadge(ov, u, "head");
      addBadge(ov, u, "pos=" + hld.pos.get(u)!);
    }
    const inComp = new Set(comp);
    if (query !== undefined && inComp.has(query[0]) && inComp.has(query[1])) {
      ov.info.hldChains = hldPath(t, hld, query[0], query[1], ov);
    }
  }
}

export function sackMoves(t: RootedTree): Map<string, number> {
  const heavy = heavyChildren(t);
  const moves = new Map<string, number>([[t.root, 0]]);
  for (const u of t.order) {
    for (const c of t.children.get(u)!) {
      moves.set(c, moves.get(u)! + (heavy.get(u) === c ? 0 : 1));
    }
  }
  return moves;
}

export function buildSack(
  g: ArcGraph,
  root: string | undefined,
  ov: AlgoOverlay,
): void {
  let total = 0;
  let n = 0;
  for (const comp of treeComponents(g)) {
    const t = rootTree(g, comp, root);
    drawHeavyLight(t, heavyChildren(t), ov);
    const moves = sackMoves(t);
    for (const u of comp) {
      addBadge(ov, u, "moves=" + moves.get(u)!);
      total += moves.get(u)!;
    }
    n += comp.length;
  }
  if (n > 0) ov.info.sackMoves = [total, Math.round(n * Math.log2(n))];
}

// level of every node in the centroid tree of each component
export function centroidLevels(g: ArcGraph, comp: string[]): Map<string, number> {
  const level = new Map<string, number>();
  const removed = new Set<string>();
  const queue: [string, number][] = [[comp[0], 0]];

  for (let qi = 0; qi < queue.length; qi++) {
    const [start, lvl] = queue[qi];
    // NOTE: BFS over the part that is still present
    const order = [start];
    const par = new Map<string, string>();
    const seen = new Set([start]);
    for (let i = 0; i < order.length; i++) {
      for (const a of g.arcs.get(order[i])!) {
        if (removed.has(a.to) || seen.has(a.to)) continue;
        seen.add(a.to);
        par.set(a.to, order[i]);
        order.push(a.to);
      }
    }
    const n = order.length;
    const size = new Map<string, number>();
    const heavy = new Map<string, number>();
    for (const u of order) {
      size.set(u, 1);
      heavy.set(u, 0);
    }
    for (let i = n - 1; i > 0; i--) {
      const u = order[i];
      const p = par.get(u)!;
      size.set(p, size.get(p)! + size.get(u)!);
      heavy.set(p, Math.max(heavy.get(p)!, size.get(u)!));
    }
    let c = order[0];
    let best = Infinity;
    for (const u of order) {
      const part = Math.max(heavy.get(u)!, n - size.get(u)!);
      if (part < best) {
        best = part;
        c = u;
      }
    }
    level.set(c, lvl);
    removed.add(c);
    for (const a of g.arcs.get(c)!) {
      if (!removed.has(a.to)) queue.push([a.to, lvl + 1]);
    }
  }
  return level;
}

export function buildCentroidDecomposition(g: ArcGraph, ov: AlgoOverlay): void {
  let depth = 0;
  for (const comp of treeComponents(g)) {
    const level = centroidLevels(g, comp);
    for (const u of comp) {
      const l = level.get(u)!;
      if (l === 0) {
        addBadge(ov, u, "C");
        // NOTE: the edges cut by the first centroid
        for (const a of g.arcs.get(u)!) highlightEdge(ov, a.edge, "accent");
      }
      addBadge(ov, u, "lvl=" + l);
      depth = Math.max(depth, l + 1);
    }
  }
  if (depth > 0) ov.info.cdDepth = depth;
}

// LCA by climbing (trees drawn here are small)
function lcaOf(t: RootedTree, u: string, v: string): string {
  while (u !== v) {
    if (t.depth.get(u)! < t.depth.get(v)!) [u, v] = [v, u];
    u = t.parent.get(u)!;
  }
  return u;
}

export function virtualTree(
  t: RootedTree,
  keys: string[],
): { nodes: string[]; parent: Map<string, string> } {
  const tin = new Map<string, number>();
  t.order.forEach((u, i) => tin.set(u, i));
  const byTin = (a: string, b: string) => tin.get(a)! - tin.get(b)!;
  const isAnc = (a: string, b: string) =>
    tin.get(a)! <= tin.get(b)! && tin.get(b)! < tin.get(a)! + t.size.get(a)!;

  const sorted = [...new Set(keys)].sort(byTin);
  const all = new Set(sorted);
  for (let i = 0; i + 1 < sorted.length; i++) {
    all.add(lcaOf(t, sorted[i], sorted[i + 1]));
  }
  const nodes = [...all].sort(byTin);

  const parent = new Map<string, string>();
  const stack: string[] = [];
  for (const x of nodes) {
    while (stack.length && !isAnc(stack[stack.length - 1], x)) stack.pop();
    if (stack.length) parent.set(x, stack[stack.length - 1]);
    stack.push(x);
  }
  return { nodes, parent };
}

export function buildVirtualTree(
  g: ArcGraph,
  root: string | undefined,
  keys: string[],
  ov: AlgoOverlay,
): void {
  if (keys.length === 0) return;
  const keySet = new Set(keys);
  let total = 0;
  for (const comp of treeComponents(g)) {
    const inComp = comp.filter((u) => keySet.has(u));
    if (inComp.length === 0) continue;
    const t = rootTree(g, comp, root);
    const vt = virtualTree(t, inComp);
    total += vt.nodes.length;
    for (const [x, p] of vt.parent) {
      for (let y = x; y !== p; y = t.parent.get(y)!) {
        highlightEdge(ov, t.parEdge.get(y)!, "accent");
      }
    }
    for (const u of vt.nodes) addBadge(ov, u, keySet.has(u) ? "key" : "lca+");
  }
  if (total > 0) ov.info.vtSize = total;
}
