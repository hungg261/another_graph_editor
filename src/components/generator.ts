import { GraphKind, Randomizer } from "../types";
import { isInteger, randInt } from "./utils";

/* NOTE: <<- Summary ->>
 * Random graph generation for the Randomizer dialog.
 *
 * - `validateRandomizer` checks a configuration without generating anything,
 *   so the dialog can show problems live (and the Random button can decide
 *   whether to open the dialog).
 * - `generateRandom` builds the graph. Graphs are simple (no self-loops, at
 *   most one edge per pair of nodes) unless the "self-loops" (general graphs)
 *   or "multi-edges" (general / DAG / bipartite) options are on.
 * - Values that are random ranges (n, m) are drawn first; if the drawn m is
 *   impossible for the drawn n (or below n - 1 when connected), it is clamped.
 */

export const MAX_NODES = 10000;
export const MAX_EDGES = 10000;

type Lang = "en" | "cn";
type Edge = [number, number];

interface KindInfo {
  id: GraphKind;
  name: Record<Lang, string>;
  params: "n" | "nm" | "grid"; // which count boxes are used
  directedOnly: boolean;
  minNodes: number;
  hint: Record<Lang, string>;
}

export const KINDS: KindInfo[] = [
  {
    id: "general",
    name: { en: "General", cn: "一般图" },
    params: "nm",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "n nodes, m random edges. Directed: each edge gets a random direction.",
      cn: "n 个点、m 条随机边。有向时每条边随机定向。",
    },
  },
  {
    id: "tree",
    name: { en: "Tree", cn: "树" },
    params: "n",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "Uniformly random tree (Prüfer). Directed: edges point away from a random root.",
      cn: "均匀随机的树（Prüfer 序列）。有向时边由随机根指向外。",
    },
  },
  {
    id: "binaryTree",
    name: { en: "Binary tree", cn: "二叉树" },
    params: "n",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "Every node has at most 2 children. Directed: parent → child.",
      cn: "每个点至多 2 个孩子。有向时为 父 → 子。",
    },
  },
  {
    id: "path",
    name: { en: "Path", cn: "链" },
    params: "n",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "A single path through all nodes.",
      cn: "穿过所有点的一条链。",
    },
  },
  {
    id: "star",
    name: { en: "Star", cn: "菊花图" },
    params: "n",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "One center joined to every other node. Directed: center → leaf.",
      cn: "一个中心连向其余所有点。有向时为 中心 → 叶子。",
    },
  },
  {
    id: "cycle",
    name: { en: "Cycle", cn: "环" },
    params: "n",
    directedOnly: false,
    minNodes: 3,
    hint: {
      en: "A single cycle through all nodes (n ≥ 3).",
      cn: "穿过所有点的一个环（n ≥ 3）。",
    },
  },
  {
    id: "complete",
    name: { en: "Complete", cn: "完全图" },
    params: "n",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "Every pair joined. Directed: a random tournament.",
      cn: "每两点之间都有边。有向时为随机竞赛图。",
    },
  },
  {
    id: "bipartite",
    name: { en: "Bipartite", cn: "二分图" },
    params: "nm",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "Sides of ⌈n/2⌉ and ⌊n/2⌋ nodes, m random edges between them. Directed: left → right.",
      cn: "两侧各 ⌈n/2⌉、⌊n/2⌋ 个点，在两侧之间随机连 m 条边。有向时为 左 → 右。",
    },
  },
  {
    id: "dag",
    name: { en: "DAG", cn: "DAG" },
    params: "nm",
    directedOnly: true,
    minNodes: 0,
    hint: {
      en: "Random acyclic graph, m edges. Always directed.",
      cn: "随机有向无环图，m 条边。始终为有向图。",
    },
  },
  {
    id: "grid",
    name: { en: "Grid", cn: "网格" },
    params: "grid",
    directedOnly: false,
    minNodes: 0,
    hint: {
      en: "rows × cols grid with 4-neighbour edges. Directed: right / down.",
      cn: "rows × cols 的四连通网格。有向时方向为 向右 / 向下。",
    },
  },
  {
    id: "functional",
    name: { en: "Functional", cn: "函数图" },
    params: "n",
    directedOnly: true,
    minNodes: 2,
    hint: {
      en: "Every node has exactly one outgoing edge i → f(i), f(i) ≠ i (n ≥ 2). Always directed.",
      cn: "每个点恰有一条出边 i → f(i)，f(i) ≠ i（n ≥ 2）。始终为有向图。",
    },
  },
];

export function kindInfo(kind: GraphKind): KindInfo {
  return KINDS.find((k) => k.id === kind) ?? KINDS[0];
}

export type RandErr =
  | { code: "empty"; field: string }
  | { code: "int"; field: string }
  | { code: "min1"; field: string }
  | { code: "range"; field: string }
  | { code: "tooMany"; max: number; n: number }
  | { code: "tooFew"; min: number; n: number }
  | { code: "minNodes"; min: number }
  | { code: "tooLarge" }
  | { code: "labelRange" }
  | { code: "weightRange" }
  | { code: "nodeWeightRange" };

export function randErrText(err: RandErr, lang: Lang): string {
  const en = lang === "en";
  switch (err.code) {
    case "empty":
      return en ? `${err.field} is required` : `请输入 ${err.field}`;
    case "int":
      return en
        ? `${err.field} must be an integer ≥ 0`
        : `${err.field} 必须是非负整数`;
    case "min1":
      return en
        ? `${err.field} must be an integer ≥ 1`
        : `${err.field} 必须是正整数`;
    case "range":
      return en
        ? `${err.field}: the range needs integers with min ≤ max`
        : `${err.field} 的范围不合法（需为整数且 min ≤ max）`;
    case "tooMany":
      return en
        ? `m must be ≤ ${err.max} for n = ${err.n}`
        : `n = ${err.n} 时 m 不能超过 ${err.max}`;
    case "tooFew":
      return en
        ? `m must be ≥ ${err.min} for n = ${err.n} (connected)`
        : `n = ${err.n} 时 m 不能小于 ${err.min}（需保证连通）`;
    case "minNodes":
      return en
        ? `n must be at least ${err.min} for this graph`
        : `该图至少需要 n ≥ ${err.min}`;
    case "tooLarge":
      return en
        ? `Too large: at most ${MAX_NODES} nodes and ${MAX_EDGES} edges`
        : `规模过大：最多 ${MAX_NODES} 个节点和 ${MAX_EDGES} 条边`;
    case "labelRange":
      return en ? "invalid node label range" : "节点标签的范围不合法";
    case "weightRange":
      return en ? "invalid edge weight range" : "边权的范围不合法";
    case "nodeWeightRange":
      return en ? "invalid node weight range" : "点权的范围不合法";
  }
}

export class RandomizerError extends Error {
  err: RandErr;
  constructor(err: RandErr) {
    super(err.code);
    this.err = err;
  }
}

// ---------------------------------------------------------------- counts

const parseCount = (s: string, min: number): number | undefined => {
  const t = s.trim();
  if (!isInteger(t)) return undefined;
  const v = parseInt(t);
  return v >= min ? v : undefined;
};

const parseRng = (
  lo: string,
  hi: string,
  min: number,
): [number, number] | undefined => {
  const l = parseCount(lo, min);
  const r = parseCount(hi, min);
  return l === undefined || r === undefined || r < l ? undefined : [l, r];
};

const intRangeOk = (lo: string, hi: string): boolean => {
  if (!isInteger(lo.trim()) || !isInteger(hi.trim())) return false;
  return parseInt(lo) <= parseInt(hi);
};

// NOTE: only these kinds honour the options, and the UI only offers them there
const loopsOn = (cfg: Randomizer): boolean =>
  cfg.selfLoops && cfg.kind === "general";
const multiOn = (cfg: Randomizer): boolean =>
  cfg.multiEdges &&
  (cfg.kind === "general" || cfg.kind === "dag" || cfg.kind === "bipartite");

// NOTE: most edges the graph can have; unbounded with multi-edges (the real
// cap is MAX_EDGES, checked separately)
const maxEdges = (cfg: Randomizer, n: number): number => {
  const pairs =
    cfg.kind === "bipartite"
      ? Math.ceil(n / 2) * Math.floor(n / 2)
      : (n * (n - 1)) / 2;
  const slots = pairs + (loopsOn(cfg) ? n : 0);
  return multiOn(cfg) && slots > 0 ? Infinity : slots;
};

const minEdges = (connected: boolean, n: number): number =>
  connected && n >= 1 ? n - 1 : 0;

const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(x, hi));

// NOTE: number of edges of the graph for these counts (a = n or rows,
// b = m or cols; m is clamped like in the generator)
function edgeTotal(
  cfg: Randomizer,
  a: number,
  b: number,
): number {
  switch (cfg.kind) {
    case "general":
    case "bipartite":
    case "dag":
      return clamp(b, minEdges(cfg.connected, a), maxEdges(cfg, a));
    case "tree":
    case "binaryTree":
    case "path":
    case "star":
      return Math.max(a - 1, 0);
    case "cycle":
    case "functional":
      return a;
    case "complete":
      return (a * (a - 1)) / 2;
    case "grid":
      return a * (b - 1) + b * (a - 1);
  }
}

export function validateRandomizer(cfg: Randomizer): RandErr | undefined {
  const info = kindInfo(cfg.kind);
  const grid = info.params === "grid";
  const aName = grid ? "rows" : "n";
  const bName = grid ? "cols" : "m";
  const min = grid ? 1 : 0;
  const bad = (field: string): RandErr => ({
    code: grid ? "min1" : "int",
    field,
  });

  if (cfg.nodeCount.trim() === "") return { code: "empty", field: aName };
  let aLo: number;
  let aHi: number;
  if (cfg.nodeRandom) {
    const r = parseRng(cfg.nodeCount, cfg.nodeCountMax, min);
    if (r === undefined) return { code: "range", field: aName };
    [aLo, aHi] = r;
  } else {
    const v = parseCount(cfg.nodeCount, min);
    if (v === undefined) return bad(aName);
    aLo = aHi = v;
  }

  let bLo = 0;
  let bHi = 0;
  if (info.params !== "n") {
    if (cfg.edgeCount.trim() === "") return { code: "empty", field: bName };
    if (cfg.edgeRandom) {
      const r = parseRng(cfg.edgeCount, cfg.edgeCountMax, min);
      if (r === undefined) return { code: "range", field: bName };
      [bLo, bHi] = r;
    } else {
      const v = parseCount(cfg.edgeCount, min);
      if (v === undefined) return bad(bName);
      bLo = bHi = v;
    }
  }

  if (aLo < info.minNodes) return { code: "minNodes", min: info.minNodes };

  if (info.params === "nm" && !cfg.nodeRandom && !cfg.edgeRandom) {
    if (bLo > maxEdges(cfg, aLo)) {
      return { code: "tooMany", max: maxEdges(cfg, aLo), n: aLo };
    }
    if (bLo < minEdges(cfg.connected, aLo)) {
      return { code: "tooFew", min: minEdges(cfg.connected, aLo), n: aLo };
    }
  }

  const nodes = grid ? aHi * bHi : aHi;
  if (nodes > MAX_NODES || edgeTotal(cfg, aHi, bHi) > MAX_EDGES) {
    return { code: "tooLarge" };
  }

  if (cfg.hasNodeLabel && !intRangeOk(cfg.nodeLabelMin, cfg.nodeLabelMax)) {
    return { code: "labelRange" };
  }
  if (cfg.hasEdgeLabel && !intRangeOk(cfg.edgeLabelMin, cfg.edgeLabelMax)) {
    return { code: "weightRange" };
  }
  if (cfg.hasNodeWeight && !intRangeOk(cfg.nodeWeightMin, cfg.nodeWeightMax)) {
    return { code: "nodeWeightRange" };
  }
  return undefined;
}

// ------------------------------------------------------------ generation

function shuffled<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const pairKey = (u: number, v: number, n: number) =>
  u < v ? u * n + v : v * n + u;

interface PairSpace {
  total: number;
  all: () => Edge[];
  rand: () => Edge;
}

// NOTE: with `loops`, the pairs (u, u) are part of the space too
const generalSpace = (n: number, loops = false): PairSpace => ({
  total: (n * (n - 1)) / 2 + (loops ? n : 0),
  all: () => {
    const out: Edge[] = [];
    for (let u = 0; u < n; u++) {
      if (loops) out.push([u, u]);
      for (let v = u + 1; v < n; v++) out.push([u, v]);
    }
    return out;
  },
  rand: () => {
    if (loops && Math.random() * ((n * (n - 1)) / 2 + n) < n) {
      const u = randInt(0, n - 1);
      return [u, u];
    }
    let u = randInt(0, n - 1);
    let v = randInt(0, n - 1);
    while (u === v) v = randInt(0, n - 1);
    if (u > v) [u, v] = [v, u];
    return [u, v];
  },
});

// NOTE: left side is 0..a-1, right side a..n-1
const bipartiteSpace = (a: number, n: number): PairSpace => ({
  total: a * (n - a),
  all: () => {
    const out: Edge[] = [];
    for (let u = 0; u < a; u++) for (let v = a; v < n; v++) out.push([u, v]);
    return out;
  },
  rand: () => [randInt(0, a - 1), randInt(a, n - 1)],
});

// `count` distinct pairs of `space` that are not in `used`
function sampleExtra(
  count: number,
  space: PairSpace,
  used: Set<number>,
  n: number,
): Edge[] {
  const out: Edge[] = [];
  if (count <= 0 || space.total <= 0) return out;

  if (space.total <= 200000) {
    const all = space.all();
    for (let i = 0; i < all.length && out.length < count; i++) {
      const j = i + Math.floor(Math.random() * (all.length - i));
      [all[i], all[j]] = [all[j], all[i]];
      if (!used.has(pairKey(all[i][0], all[i][1], n))) out.push(all[i]);
    }
    return out;
  }

  // NOTE: huge, sparse space: rejection sampling is enough
  const seen = new Set(used);
  while (out.length < count) {
    const e = space.rand();
    const k = pairKey(e[0], e[1], n);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(e);
    }
  }
  return out;
}

// `count` pairs of `space`, repeats allowed (multi-edges)
function sampleRepeat(count: number, space: PairSpace): Edge[] {
  const out: Edge[] = [];
  if (space.total <= 0) return out;
  for (let i = 0; i < count; i++) out.push(space.rand());
  return out;
}

// tree where node i hangs below a random smaller node
function randomAttachTree(n: number): Edge[] {
  const out: Edge[] = [];
  for (let i = 1; i < n; i++) out.push([randInt(0, i - 1), i]);
  return out;
}

function pruferTree(n: number): Edge[] {
  if (n < 2) return [];
  if (n === 2) return [[0, 1]];
  const seq = Array.from({ length: n - 2 }, () => randInt(0, n - 1));
  const degree = new Array<number>(n).fill(1);
  for (const x of seq) degree[x]++;
  const out: Edge[] = [];
  let ptr = 0;
  while (degree[ptr] !== 1) ptr++;
  let leaf = ptr;
  for (const x of seq) {
    out.push([leaf, x]);
    degree[x]--;
    if (degree[x] === 1 && x < ptr) leaf = x;
    else {
      ptr++;
      while (degree[ptr] !== 1) ptr++;
      leaf = ptr;
    }
  }
  out.push([leaf, n - 1]);
  return out;
}

// orient the edges of a tree as parent -> child, away from `root`
function orientFrom(edges: Edge[], n: number, root: number): Edge[] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    adj[u].push(v);
    adj[v].push(u);
  }
  const seen = new Array<boolean>(n).fill(false);
  seen[root] = true;
  const queue = [root];
  const out: Edge[] = [];
  for (let qi = 0; qi < queue.length; qi++) {
    for (const v of adj[queue[qi]]) {
      if (!seen[v]) {
        seen[v] = true;
        out.push([queue[qi], v]);
        queue.push(v);
      }
    }
  }
  return out;
}

function binaryTree(n: number): Edge[] {
  const out: Edge[] = [];
  const children = new Array<number>(n).fill(0);
  const open: number[] = n > 0 ? [0] : [];
  for (let i = 1; i < n; i++) {
    const k = randInt(0, open.length - 1);
    const p = open[k];
    out.push([p, i]);
    if (++children[p] === 2) {
      open[k] = open[open.length - 1];
      open.pop();
    }
    open.push(i);
  }
  return out;
}

// connected bipartite: grow a tree that alternates between the two sides
function bipartiteTree(a: number, n: number): Edge[] {
  if (n < 2) return [];
  const out: Edge[] = [[0, a]];
  const left = [0];
  const right = [a];
  const rest: number[] = [];
  for (let x = 1; x < n; x++) if (x !== a) rest.push(x);
  for (const x of shuffled(rest)) {
    if (x < a) {
      out.push([x, right[randInt(0, right.length - 1)]]);
      left.push(x);
    } else {
      out.push([left[randInt(0, left.length - 1)], x]);
      right.push(x);
    }
  }
  return out.map(([u, v]) => (u < v ? [u, v] : [v, u]) as Edge);
}

function randomOrient(edges: Edge[]): Edge[] {
  return edges.map(([u, v]) => (Math.random() < 0.5 ? [u, v] : [v, u]) as Edge);
}

// edges on labels 0..n-1; for directed graphs `u -> v` is the direction
function build(
  cfg: Randomizer,
  a: number,
  b: number,
  directed: boolean,
): { n: number; edges: Edge[] } {
  const kind = cfg.kind;
  const n = kind === "grid" ? a * b : a;
  let edges: Edge[] = [];

  switch (kind) {
    case "general":
    case "dag": {
      const space = generalSpace(n, loopsOn(cfg));
      const base = cfg.connected ? randomAttachTree(n) : [];
      const used = new Set(base.map(([u, v]) => pairKey(u, v, n)));
      edges = [
        ...base,
        ...(multiOn(cfg)
          ? sampleRepeat(b - base.length, space)
          : sampleExtra(b - base.length, space, used, n)),
      ];
      if (kind === "general" && directed) edges = randomOrient(edges);
      break;
    }
    case "bipartite": {
      const left = Math.ceil(n / 2);
      const base = cfg.connected ? bipartiteTree(left, n) : [];
      const used = new Set(base.map(([u, v]) => pairKey(u, v, n)));
      const space = bipartiteSpace(left, n);
      edges = [
        ...base,
        ...(multiOn(cfg)
          ? sampleRepeat(b - base.length, space)
          : sampleExtra(b - base.length, space, used, n)),
      ];
      break;
    }
    case "tree": {
      edges = pruferTree(n);
      if (directed && n > 0) edges = orientFrom(edges, n, randInt(0, n - 1));
      break;
    }
    case "binaryTree":
      edges = binaryTree(n);
      break;
    case "path":
      for (let i = 0; i + 1 < n; i++) edges.push([i, i + 1]);
      break;
    case "star":
      for (let i = 1; i < n; i++) edges.push([0, i]);
      break;
    case "cycle":
      for (let i = 0; i < n; i++) edges.push([i, (i + 1) % n]);
      break;
    case "complete":
      edges = generalSpace(n).all();
      if (directed) edges = randomOrient(edges);
      break;
    case "grid":
      for (let i = 0; i < a; i++) {
        for (let j = 0; j < b; j++) {
          if (j + 1 < b) edges.push([i * b + j, i * b + j + 1]);
          if (i + 1 < a) edges.push([i * b + j, (i + 1) * b + j]);
        }
      }
      break;
    case "functional":
      for (let i = 0; i < n; i++) {
        let f = randInt(0, n - 2);
        if (f >= i) f++;
        edges.push([i, f]);
      }
      break;
  }

  return { n, edges };
}

export interface RandomResult {
  n: number;
  indexing: number;
  directed: boolean;
  edges: Edge[]; // node ids already include `indexing`
  weights?: number[]; // one per edge
  nodeLabels?: string; // one per node, space separated
  nodeWeights?: string; // one per node, space separated
}

export function generateRandom(cfg: Randomizer): RandomResult {
  const err = validateRandomizer(cfg);
  if (err !== undefined) throw new RandomizerError(err);

  const info = kindInfo(cfg.kind);
  const grid = info.params === "grid";
  const min = grid ? 1 : 0;

  const a = cfg.nodeRandom
    ? randInt(...parseRng(cfg.nodeCount, cfg.nodeCountMax, min)!)
    : parseCount(cfg.nodeCount, min)!;
  let b = 0;
  if (info.params !== "n") {
    b = cfg.edgeRandom
      ? randInt(...parseRng(cfg.edgeCount, cfg.edgeCountMax, min)!)
      : parseCount(cfg.edgeCount, min)!;
  }
  if (info.params === "nm") {
    b = clamp(b, minEdges(cfg.connected, a), maxEdges(cfg, a));
  }

  const directed =
    info.directedOnly ||
    cfg.direction === "directed" ||
    (cfg.direction === "random" && Math.random() < 0.5);

  const { n, edges: canonical } = build(cfg, a, b, directed);

  let perm = Array.from({ length: n }, (_, i) => i);
  let edges = canonical;
  if (cfg.shuffle) {
    perm = shuffled(perm);
    edges = shuffled(canonical);
  }
  edges = edges.map(([u, v]) => [perm[u] + cfg.indexing, perm[v] + cfg.indexing]);

  const result: RandomResult = {
    n,
    indexing: cfg.indexing,
    directed,
    edges,
  };

  if (cfg.hasEdgeLabel) {
    const lo = parseInt(cfg.edgeLabelMin);
    const hi = parseInt(cfg.edgeLabelMax);
    result.weights = edges.map(() => randInt(lo, hi));
  }
  if (cfg.hasNodeLabel) {
    const lo = parseInt(cfg.nodeLabelMin);
    const hi = parseInt(cfg.nodeLabelMax);
    result.nodeLabels = Array.from({ length: n }, () => randInt(lo, hi)).join(
      " ",
    );
  }
  if (cfg.hasNodeWeight) {
    const lo = parseInt(cfg.nodeWeightMin);
    const hi = parseInt(cfg.nodeWeightMax);
    result.nodeWeights = Array.from({ length: n }, () => randInt(lo, hi)).join(
      " ",
    );
  }
  return result;
}

// NOTE: one-line description of the configuration, e.g.
// "DAG · n=5..8 · m=10 · directed · 1-idx · w 1..9". Shown under the Random
// button.
export function summarizeRandomizer(cfg: Randomizer, lang: Lang): string {
  if (cfg.nodeCount.trim() === "") return lang === "en" ? "Set up…" : "设置…";

  const info = kindInfo(cfg.kind);
  const en = lang === "en";
  const range = (v: string, max: string, on: boolean) =>
    on ? `${v.trim()}..${max.trim()}` : v.trim();

  const parts: string[] = [info.name[lang]];
  const grid = info.params === "grid";
  parts.push(
    `${grid ? "r" : "n"}=${range(cfg.nodeCount, cfg.nodeCountMax, cfg.nodeRandom)}`,
  );
  if (info.params !== "n" && cfg.edgeCount.trim() !== "") {
    parts.push(
      `${grid ? "c" : "m"}=${range(cfg.edgeCount, cfg.edgeCountMax, cfg.edgeRandom)}`,
    );
  }
  if (info.params === "nm" && cfg.connected) parts.push(en ? "conn" : "连通");
  if (loopsOn(cfg)) parts.push(en ? "loops" : "自环");
  if (multiOn(cfg)) parts.push(en ? "multi" : "重边");
  if (info.directedOnly || cfg.direction === "directed") {
    parts.push(en ? "directed" : "有向");
  } else if (cfg.direction === "random") {
    parts.push(en ? "any direction" : "随机方向");
  } else {
    parts.push(en ? "undirected" : "无向");
  }
  parts.push(cfg.indexing === 1 ? "1-idx" : "0-idx");
  if (cfg.hasEdgeLabel) {
    parts.push(`w ${cfg.edgeLabelMin.trim()}..${cfg.edgeLabelMax.trim()}`);
  }
  if (cfg.hasNodeWeight) {
    parts.push(`nw ${cfg.nodeWeightMin.trim()}..${cfg.nodeWeightMax.trim()}`);
  }
  if (cfg.hasNodeLabel) parts.push(en ? "labels" : "标签");
  return parts.join(" · ");
}
