/* NOTE: <<- Summary ->>
 * Structures built from a list of numbers (or pairs): Prüfer decoding, Huffman
 * tree, segment tree, Cartesian tree, BST, AVL tree, binary heap and a
 * union-find forest. Pure, so it can be tested. They return a `Raw` tree that
 * stringStructures turns into a StringBuild.
 *
 * Node 0 is the root. Edges go from a parent down to its child, and the order
 * of the edges is the order of the children (left before right), which the
 * layout keeps (`ordered`).
 */

export const MAX_ITEMS = 400;

export interface Raw {
  nodes: number;
  edges: [number, number, string][];
  labels: string[];
  depth?: number[]; // for forests; otherwise measured from node 0
  warnings: string[];
  error?: string;
}

export interface TreeOptions {
  agg: "sum" | "min" | "max"; // segment tree
  top: "min" | "max"; // Cartesian tree and heap: what sits on top
  dsuSize: boolean; // union-find: attach the smaller tree to the larger
  dsuCompress: boolean; // union-find: compress paths on every find
}

const fail = (error: string): Raw => ({
  nodes: 1,
  edges: [],
  labels: [""],
  warnings: [],
  error,
});

const none = (what: string): Raw => ({
  nodes: 1,
  edges: [],
  labels: [""],
  warnings: [what],
});

// NOTE: numbers separated by blanks, commas or new lines
function numbers(
  text: string,
  integer: boolean,
): { values: number[] } | { error: string } {
  const tokens = text.split(/[\s,]+/).filter((t) => t.length > 0);
  const values: number[] = [];
  for (const t of tokens) {
    const x = Number(t);
    if (!Number.isFinite(x) || (integer && !Number.isInteger(x))) {
      return { error: `"${t}" is not ${integer ? "an integer" : "a number"}.` };
    }
    values.push(x);
  }
  if (values.length > MAX_ITEMS) {
    return { error: `Too many numbers (${values.length}, the limit is ${MAX_ITEMS}).` };
  }
  return { values };
}

/* <<- Trees made of objects: numbered from the root, level by level ->> */

interface TNode {
  label: string;
  kids: { to: TNode; via: string }[];
}

function numbered(root: TNode, warnings: string[]): Raw {
  const order: TNode[] = [root];
  const id = new Map<TNode, number>([[root, 0]]);
  for (let i = 0; i < order.length; i++) {
    for (const k of order[i].kids) {
      id.set(k.to, order.length);
      order.push(k.to);
    }
  }
  const edges: [number, number, string][] = [];
  order.forEach((n, u) => n.kids.forEach((k) => edges.push([u, id.get(k.to)!, k.via])));
  return { nodes: order.length, edges, labels: order.map((n) => n.label), warnings };
}

/* <<- Prüfer sequence ->> */

export function buildPrufer(text: string): Raw {
  const r = numbers(text, true);
  if ("error" in r) return fail(r.error);
  const seq = r.values;
  if (seq.length === 0) return none("Enter the sequence, e.g. 3 3 3 4 (a sequence of n-2 numbers describes a tree with n nodes).");
  const n = seq.length + 2;
  const bad = seq.find((v) => v < 1 || v > n);
  if (bad !== undefined) {
    return fail(`${bad} is outside 1…${n}: ${seq.length} numbers describe a tree with ${n} nodes, named 1…${n}.`);
  }
  // NOTE: the standard decoding: join the smallest leaf to the next number
  const degree = new Array<number>(n + 1).fill(1);
  for (const v of seq) degree[v]++;
  const pairs: [number, number][] = [];
  for (const v of seq) {
    for (let leaf = 1; leaf <= n; leaf++) {
      if (degree[leaf] === 1) {
        pairs.push([leaf, v]);
        degree[leaf]--;
        degree[v]--;
        break;
      }
    }
  }
  const ends = [];
  for (let u = 1; u <= n; u++) if (degree[u] === 1) ends.push(u);
  pairs.push([ends[0], ends[1]]);

  // NOTE: the tree is not rooted; node 1 (named 0 here) is the root
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of pairs) {
    adj[a - 1].push(b - 1);
    adj[b - 1].push(a - 1);
  }
  const seen = new Array<boolean>(n).fill(false);
  seen[0] = true;
  const queue = [0];
  const edges: [number, number, string][] = [];
  for (let qi = 0; qi < queue.length; qi++) {
    for (const v of adj[queue[qi]].sort((a, b) => a - b)) {
      if (!seen[v]) {
        seen[v] = true;
        edges.push([queue[qi], v, ""]);
        queue.push(v);
      }
    }
  }
  return {
    nodes: n,
    edges,
    labels: Array.from({ length: n }, (_, i) => String(i + 1)),
    warnings: ["Node k of the tree is drawn as node k-1; the label shows k."],
  };
}

/* <<- Huffman tree ->> */

export function buildHuffman(text: string): Raw {
  const tokens = text.split(/[\s,]+/).filter((t) => t.length > 0);
  if (tokens.length === 0) return none("Enter symbols with frequencies, e.g. a:5 b:9 c:12.");
  if (tokens.length > MAX_ITEMS) return fail(`Too many symbols (${tokens.length}, the limit is ${MAX_ITEMS}).`);
  interface Item {
    freq: number;
    node: TNode;
  }
  const items: Item[] = [];
  for (const t of tokens) {
    const at = t.lastIndexOf(":");
    const name = at >= 0 ? t.slice(0, at) : "";
    const f = Number(at >= 0 ? t.slice(at + 1) : t);
    if (!Number.isFinite(f) || f < 0) return fail(`"${t}": the frequency must be a number ≥ 0 (write symbol:frequency).`);
    items.push({ freq: f, node: { label: name === "" ? String(f) : `${name}:${f}`, kids: [] } });
  }
  // NOTE: always join the two smallest; ties go to the older one
  while (items.length > 1) {
    const take = (): Item => {
      let best = 0;
      for (let i = 1; i < items.length; i++) if (items[i].freq < items[best].freq) best = i;
      return items.splice(best, 1)[0];
    };
    const a = take();
    const b = take();
    items.push({
      freq: a.freq + b.freq,
      node: {
        label: String(a.freq + b.freq),
        kids: [
          { to: a.node, via: "0" },
          { to: b.node, via: "1" },
        ],
      },
    });
  }
  return numbered(items[0].node, []);
}

/* <<- Segment tree ->> */

export function buildSegmentTree(text: string, agg: TreeOptions["agg"]): Raw {
  const r = numbers(text, false);
  if ("error" in r) return fail(r.error);
  const a = r.values;
  if (a.length === 0) return none("Enter the array, e.g. 5 3 8 1 9 2.");
  const join = (x: number, y: number) =>
    agg === "sum" ? x + y : agg === "min" ? Math.min(x, y) : Math.max(x, y);
  const make = (l: number, rr: number): { node: TNode; value: number } => {
    if (l === rr) return { node: { label: `[${l}]=${a[l]}`, kids: [] }, value: a[l] };
    const m = (l + rr) >> 1;
    const left = make(l, m);
    const right = make(m + 1, rr);
    const value = join(left.value, right.value);
    return {
      node: {
        label: `[${l},${rr}]=${value}`,
        kids: [
          { to: left.node, via: "" },
          { to: right.node, via: "" },
        ],
      },
      value,
    };
  };
  return numbered(make(0, a.length - 1).node, []);
}

/* <<- Cartesian tree ->> */

export function buildCartesian(text: string, top: TreeOptions["top"]): Raw {
  const r = numbers(text, false);
  if ("error" in r) return fail(r.error);
  const a = r.values;
  if (a.length === 0) return none("Enter the array, e.g. 3 1 4 1 5 9 2 6.");
  // NOTE: the root holds the smallest (or largest) value; the leftmost wins a tie
  const before = (x: number, y: number) => (top === "min" ? x < y : x > y);
  const left = new Array<number>(a.length).fill(-1);
  const right = new Array<number>(a.length).fill(-1);
  const stack: number[] = [];
  for (let i = 0; i < a.length; i++) {
    let last = -1;
    while (stack.length && before(a[i], a[stack[stack.length - 1]])) last = stack.pop()!;
    left[i] = last;
    if (stack.length) right[stack[stack.length - 1]] = i;
    stack.push(i);
  }
  const make = (i: number): TNode => ({
    label: `${i}:${a[i]}`,
    kids: [
      ...(left[i] >= 0 ? [{ to: make(left[i]), via: "L" }] : []),
      ...(right[i] >= 0 ? [{ to: make(right[i]), via: "R" }] : []),
    ],
  });
  // NOTE: recursion depth is at most MAX_ITEMS
  return numbered(make(stack[0]), ["Labels are index:value; the in-order walk gives the array."]);
}

/* <<- BST and AVL tree ->> */

interface BNode {
  key: number;
  left?: BNode;
  right?: BNode;
  height: number;
}

const heightOf = (n?: BNode) => (n === undefined ? 0 : n.height);
const refresh = (n: BNode) => {
  n.height = 1 + Math.max(heightOf(n.left), heightOf(n.right));
};

function rotateRight(y: BNode): BNode {
  const x = y.left!;
  y.left = x.right;
  x.right = y;
  refresh(y);
  refresh(x);
  return x;
}
function rotateLeft(x: BNode): BNode {
  const y = x.right!;
  x.right = y.left;
  y.left = x;
  refresh(x);
  refresh(y);
  return y;
}

function insertBst(node: BNode | undefined, key: number, balance: boolean): BNode {
  if (node === undefined) return { key, height: 1 };
  if (key < node.key) node.left = insertBst(node.left, key, balance);
  else node.right = insertBst(node.right, key, balance);
  refresh(node);
  if (!balance) return node;
  const bf = heightOf(node.left) - heightOf(node.right);
  if (bf > 1) {
    if (key > node.left!.key) node.left = rotateLeft(node.left!);
    return rotateRight(node);
  }
  if (bf < -1) {
    if (key < node.right!.key) node.right = rotateRight(node.right!);
    return rotateLeft(node);
  }
  return node;
}

export function buildBst(text: string, balance: boolean): Raw {
  const r = numbers(text, true);
  if ("error" in r) return fail(r.error);
  if (r.values.length === 0) return none("Enter the keys in insertion order, e.g. 5 3 8 1 4 7 9.");
  const warnings: string[] = [];
  const seen = new Set<number>();
  let root: BNode | undefined;
  let repeated = 0;
  for (const k of r.values) {
    if (seen.has(k)) {
      repeated++;
      continue;
    }
    seen.add(k);
    root = insertBst(root, k, balance);
  }
  if (repeated > 0) warnings.push(`${repeated} repeated key${repeated === 1 ? "" : "s"} ignored.`);
  const make = (n: BNode): TNode => ({
    label: String(n.key),
    kids: [
      ...(n.left ? [{ to: make(n.left), via: "L" }] : []),
      ...(n.right ? [{ to: make(n.right), via: "R" }] : []),
    ],
  });
  return numbered(make(root!), warnings);
}

/* <<- Treap: a BST on the keys, a max-heap on the priorities ->> */

interface PNode {
  key: number;
  pri: number;
  left?: PNode;
  right?: PNode;
}

// NOTE: a priority from the key alone, so the picture does not depend on the
// order the keys are typed in
const autoPriority = (key: number) =>
  (Math.imul(key | 0, 2654435761) >>> 0) % 100;

function insertTreap(node: PNode | undefined, add: PNode): PNode {
  if (node === undefined) return add;
  if (add.key < node.key) {
    node.left = insertTreap(node.left, add);
    if (node.left.pri > node.pri) {
      const x = node.left;
      node.left = x.right;
      x.right = node;
      return x;
    }
  } else {
    node.right = insertTreap(node.right, add);
    if (node.right.pri > node.pri) {
      const y = node.right;
      node.right = y.left;
      y.left = node;
      return y;
    }
  }
  return node;
}

export function buildTreap(text: string): Raw {
  const tokens = text.split(/[\s,]+/).filter((t) => t.length > 0);
  if (tokens.length === 0) return none("Enter key:priority pairs, e.g. 5:50 3:80 8:20 (a key alone gets a priority from its value).");
  if (tokens.length > MAX_ITEMS) return fail(`Too many keys (${tokens.length}, the limit is ${MAX_ITEMS}).`);
  const seen = new Set<number>();
  let root: PNode | undefined;
  let repeated = 0;
  let automatic = 0;
  for (const t of tokens) {
    const m = /^(-?\d+)(?::(-?\d+))?$/.exec(t);
    if (m === null) return fail(`"${t}" is not key or key:priority (integers).`);
    const key = Number(m[1]);
    if (seen.has(key)) {
      repeated++;
      continue;
    }
    seen.add(key);
    if (m[2] === undefined) automatic++;
    root = insertTreap(root, { key, pri: m[2] === undefined ? autoPriority(key) : Number(m[2]) });
  }
  const warnings = ["Labels are key|priority: a BST on the keys, a max-heap on the priorities."];
  if (automatic > 0) warnings.push(`${automatic} key${automatic === 1 ? "" : "s"} without a priority got one from its value.`);
  if (repeated > 0) warnings.push(`${repeated} repeated key${repeated === 1 ? "" : "s"} ignored.`);
  const make = (n: PNode): TNode => ({
    label: `${n.key}|${n.pri}`,
    kids: [
      ...(n.left ? [{ to: make(n.left), via: "L" }] : []),
      ...(n.right ? [{ to: make(n.right), via: "R" }] : []),
    ],
  });
  return numbered(make(root!), warnings);
}

/* <<- Splay tree: every access rotates the node up to the root ->> */

interface SNode {
  key: number;
  left?: SNode;
  right?: SNode;
  parent?: SNode;
}

// NOTE: one rotation that lifts x above its parent
function liftSplay(x: SNode): void {
  const p = x.parent!;
  const g = p.parent;
  if (p.left === x) {
    p.left = x.right;
    if (x.right) x.right.parent = p;
    x.right = p;
  } else {
    p.right = x.left;
    if (x.left) x.left.parent = p;
    x.left = p;
  }
  p.parent = x;
  x.parent = g;
  if (g) {
    if (g.left === p) g.left = x;
    else g.right = x;
  }
}

// NOTE: bottom-up splaying: zig-zig, zig-zag, and a final zig
function splayUp(x: SNode): void {
  while (x.parent) {
    const p = x.parent;
    const g = p.parent;
    if (!g) liftSplay(x);
    else if ((g.left === p) === (p.left === x)) {
      liftSplay(p);
      liftSplay(x);
    } else {
      liftSplay(x);
      liftSplay(x);
    }
  }
}

export function buildSplay(text: string): Raw {
  const tokens = text.split(/[\s,]+/).filter((t) => t.length > 0);
  if (tokens.length === 0) return none("Enter operations in order: a key inserts it, ?key looks it up. Either way the node is splayed to the root.");
  if (tokens.length > MAX_ITEMS) return fail(`Too many operations (${tokens.length}, the limit is ${MAX_ITEMS}).`);
  let root: SNode | undefined;
  const notes: string[] = [];
  let last = "";
  for (const t of tokens) {
    const m = /^(\?)?(-?\d+)$/.exec(t);
    if (m === null) return fail(`"${t}" is not a key or ?key (integers).`);
    const find = m[1] === "?";
    const key = Number(m[2]);
    // NOTE: walk down to the key, or to the last node on its way
    let at = root;
    let prev: SNode | undefined;
    while (at !== undefined && at.key !== key) {
      prev = at;
      at = key < at.key ? at.left : at.right;
    }
    let target: SNode | undefined;
    if (at !== undefined) target = at;
    else if (find) {
      target = prev;
      if (target !== undefined) notes.push(`?${key} is missing; ${target.key} was splayed instead.`);
    } else {
      target = { key, parent: prev };
      if (prev === undefined) root = target;
      else if (key < prev.key) prev.left = target;
      else prev.right = target;
    }
    if (target !== undefined) {
      splayUp(target);
      root = target;
      last = String(target.key);
    }
  }
  if (root === undefined) return none("Nothing to show: only lookups of missing keys.");
  const make = (n: SNode): TNode => ({
    label: String(n.key),
    kids: [
      ...(n.left ? [{ to: make(n.left), via: "L" }] : []),
      ...(n.right ? [{ to: make(n.right), via: "R" }] : []),
    ],
  });
  const warnings = [`The last access, ${last}, is now the root.`, ...notes.slice(0, 3)];
  return numbered(make(root), warnings);
}

/* <<- Binary heap: the array is the node numbering ->> */

export function buildHeap(text: string, top: TreeOptions["top"]): Raw {
  const r = numbers(text, false);
  if ("error" in r) return fail(r.error);
  if (r.values.length === 0) return none("Enter the values in insertion order, e.g. 5 3 8 1 9 2.");
  const before = (x: number, y: number) => (top === "min" ? x < y : x > y);
  const h: number[] = [];
  for (const v of r.values) {
    h.push(v);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!before(h[i], h[p])) break;
      [h[i], h[p]] = [h[p], h[i]];
      i = p;
    }
  }
  const edges: [number, number, string][] = [];
  for (let i = 1; i < h.length; i++) edges.push([(i - 1) >> 1, i, ""]);
  return {
    nodes: h.length,
    edges,
    labels: h.map(String),
    warnings: [`Values are pushed one by one; node i is slot i of the array: ${h.join(" ")}`],
  };
}

/* <<- Union-find forest ->> */

export function buildDsu(text: string, o: TreeOptions): Raw {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return none("One union per line: a b (elements are 0, 1, 2, …).");
  const ops: [number, number][] = [];
  let top = 0;
  for (const l of lines) {
    const t = l.split(/[\s,]+/);
    const a = Number(t[0]);
    const b = Number(t[1]);
    if (t.length !== 2 || !Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
      return fail(`"${l}": write two elements, like "2 5" (non-negative integers).`);
    }
    ops.push([a, b]);
    top = Math.max(top, a, b);
  }
  if (ops.length > MAX_ITEMS) return fail(`Too many unions (${ops.length}, the limit is ${MAX_ITEMS}).`);
  if (top >= MAX_ITEMS) return fail(`Elements must be below ${MAX_ITEMS} (got ${top}).`);

  const n = top + 1;
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = new Array<number>(n).fill(1);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    if (o.dsuCompress) {
      while (parent[x] !== root) {
        const next = parent[x];
        parent[x] = root;
        x = next;
      }
    }
    return root;
  };
  for (const [a, b] of ops) {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) continue;
    // NOTE: by size the smaller tree goes under the larger (a tie keeps b's);
    // otherwise a's root simply goes under b's
    const [child, root] = o.dsuSize && size[ra] > size[rb] ? [rb, ra] : [ra, rb];
    parent[child] = root;
    size[root] += size[child];
  }
  const edges: [number, number, string][] = [];
  const depth = new Array<number>(n).fill(0);
  const depthOf = (x: number): number => {
    if (depth[x] === 0) depth[x] = parent[x] === x ? 1 : depthOf(parent[x]) + 1;
    return depth[x];
  };
  for (let x = 0; x < n; x++) {
    depthOf(x);
    if (parent[x] !== x) edges.push([parent[x], x, ""]);
  }
  const roots = parent.filter((p, i) => p === i).length;
  return {
    nodes: n,
    edges,
    labels: parent.map((p, i) => (p === i && size[i] > 1 ? `n=${size[i]}` : "")),
    depth,
    warnings: [`${roots} set${roots === 1 ? "" : "s"}; arrows go from a root down to the elements hanging from it.`],
  };
}
