import { StringBuild } from "./stringStructures";

/* NOTE: <<- Summary ->>
 * Where the nodes of a structure built from strings should sit, so that it
 * reads as a clean drawing instead of whatever the physics settles on. Pure,
 * so it can be tested. Positions are in grid cells (like Grid Mode): x grows
 * to the right, y down, the root is on row 0.
 *
 * - Trees (trie, bit trie, Aho-Corasick, suffix trie / tree): the leaves take
 *   the columns 0, 1, 2, ... in order and every parent is centred over its
 *   first and last child. Children are ordered by edge label, so a bit trie
 *   has 0 on the left and 1 on the right. Nothing overlaps and no edges of
 *   the tree cross.
 * - Anything else (the suffix automaton, a DAG): one row per depth, and the
 *   order inside a row is improved by a few barycentre sweeps to cut
 *   crossings. Every row is centred.
 */

export interface Placement {
  pos: [number, number][]; // per node
  width: number; // columns used, at least 1
  height: number; // rows used, at least 1
}

function isTree(b: StringBuild): boolean {
  if (b.edges.length !== b.nodes - 1) return false;
  const parent = new Array<number>(b.nodes).fill(-1);
  for (const [u, v] of b.edges) {
    if (v === 0 || parent[v] !== -1) return false;
    parent[v] = u;
  }
  return b.depth.every((d, v) => v === 0 || d === b.depth[parent[v]] + 1);
}

function treeLayout(b: StringBuild): Placement {
  const kids: [number, string][][] = Array.from({ length: b.nodes }, () => []);
  for (const [u, v, l] of b.edges) kids[u].push([v, l]);
  // NOTE: an ordered tree (BST, segment tree...) keeps its left-to-right order
  const children = kids.map((list) =>
    (b.ordered === true
      ? list
      : list.sort((a, c) => (a[1] < c[1] ? -1 : a[1] > c[1] ? 1 : a[0] - c[0]))
    ).map(([v]) => v),
  );

  const x = new Array<number>(b.nodes).fill(0);
  let next = 0;
  // NOTE: iterative post-order, the trees can be 700 deep
  const stack: [number, number][] = [[0, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const [u, i] = top;
    if (i < children[u].length) {
      top[1]++;
      stack.push([children[u][i], 0]);
      continue;
    }
    stack.pop();
    const c = children[u];
    x[u] = c.length === 0 ? next++ : (x[c[0]] + x[c[c.length - 1]]) / 2;
  }

  const height = Math.max(...b.depth);
  return {
    pos: x.map((xi, u) => [xi, b.depth[u] - 1]),
    width: Math.max(1, next),
    height,
  };
}

function layeredLayout(b: StringBuild): Placement {
  const height = Math.max(...b.depth);
  const rows: number[][] = Array.from({ length: height }, () => []);
  for (let u = 0; u < b.nodes; u++) rows[b.depth[u] - 1].push(u);
  const width = Math.max(1, ...rows.map((r) => r.length));

  const above: number[][] = Array.from({ length: b.nodes }, () => []);
  const below: number[][] = Array.from({ length: b.nodes }, () => []);
  for (const [u, v] of b.edges) {
    if (b.depth[u] < b.depth[v]) {
      above[v].push(u);
      below[u].push(v);
    } else if (b.depth[v] < b.depth[u]) {
      above[u].push(v);
      below[v].push(u);
    }
  }

  const x = new Array<number>(b.nodes).fill(0);
  const settle = () => {
    for (const r of rows) {
      r.forEach((u, i) => (x[u] = i + (width - r.length) / 2));
    }
  };
  settle();

  const sweep = (order: number[], toward: number[][]) => {
    const key = new Map<number, number>();
    order.forEach((u) => {
      const ns = toward[u];
      key.set(u, ns.length ? ns.reduce((s, n) => s + x[n], 0) / ns.length : x[u]);
    });
    order.sort((a, c) => key.get(a)! - key.get(c)! || x[a] - x[c]);
  };
  for (let round = 0; round < 4; round++) {
    for (let d = 1; d < height; d++) {
      sweep(rows[d], above);
      settle();
    }
    for (let d = height - 2; d >= 0; d--) {
      sweep(rows[d], below);
      settle();
    }
  }

  return { pos: x.map((xi, u) => [xi, b.depth[u] - 1]), width, height };
}

export function layoutStrings(b: StringBuild): Placement {
  if (b.nodes <= 1) return { pos: [[0, 0]], width: 1, height: 1 };
  return isTree(b) ? treeLayout(b) : layeredLayout(b);
}
