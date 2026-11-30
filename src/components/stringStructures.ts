/* NOTE: <<- Summary ->>
 * Builds the classic string structures as graphs, from the text typed in the
 * Strings view (one string per line). Pure, so it can be tested.
 *
 * - trie:             one node per distinct prefix; word ends are labelled.
 * - bitTrie:          every line is an integer, written in a fixed number of
 *                     bits (most significant first); edges are 0 / 1.
 * - ahoCorasick:      the trie plus failure links (and dictionary links).
 * - suffixTrie:       every suffix of the first line, one character per edge.
 * - suffixTree:       the same, with paths compressed (edge = substring).
 * - suffixAutomaton:  the minimal automaton of all substrings of the first
 *                     line (states with len and suffix links).
 *
 * Nodes are the numbers 0..n-1, the root is 0. `aux` links (failure, suffix)
 * are not part of the graph: they are only drawn, as dashed arrows.
 * Suffix structures end the text with a terminator that is not in it.
 */

import {
  Raw,
  buildBst,
  buildCartesian,
  buildDsu,
  buildHeap,
  buildHuffman,
  buildPrufer,
  buildSegmentTree,
  buildSplay,
  buildTreap,
} from "./treeStructures";
import { buildTwoSat } from "./twoSat";

export type StringKind =
  | "trie"
  | "bitTrie"
  | "ahoCorasick"
  | "suffixTrie"
  | "suffixTree"
  | "suffixAutomaton"
  | "pruferTree"
  | "huffman"
  | "segmentTree"
  | "cartesianTree"
  | "bst"
  | "avl"
  | "treap"
  | "splay"
  | "binaryHeap"
  | "dsu"
  | "twoSat";

export interface StringOptions {
  bits: number; // bitTrie: width of every number, 0 = just enough
  fail: boolean; // ahoCorasick: draw failure links
  dict: boolean; // ahoCorasick: draw dictionary (output) links
  suffix: boolean; // suffixTree / suffixAutomaton: draw suffix links
  maxLabel: number; // suffixTree: longest edge label shown (rest is "…")
  agg: "sum" | "min" | "max"; // segmentTree: what a node holds
  top: "min" | "max"; // cartesianTree, binaryHeap: what sits on top
  dsuSize: boolean; // dsu: attach the smaller tree to the larger
  dsuCompress: boolean; // dsu: compress paths on every find
}

export const DEFAULT_OPTIONS: StringOptions = {
  bits: 0,
  fail: true,
  dict: true,
  suffix: true,
  maxLabel: 6,
  agg: "sum",
  top: "min",
  dsuSize: true,
  dsuCompress: false,
};

export interface KindInfo {
  id: StringKind;
  group: "Strings" | "Numbers" | "Logic";
  name: string;
  hint: string;
  example: string;
  placeholder: string;
}

export const STRING_KINDS: KindInfo[] = [
  {
    id: "trie",
    group: "Strings",
    name: "Trie",
    hint: "One word per line. A node is a prefix; #k marks the end of word k.",
    example: "he\nshe\nhis\nhers",
    placeholder: "one word per line\nhe\nshe\nhis",
  },
  {
    id: "bitTrie",
    group: "Strings",
    name: "Bit trie",
    hint: "One non-negative integer per line, written in the same number of bits (most significant first). =v marks the number.",
    example: "1\n5\n6\n7",
    placeholder: "one integer per line\n5\n6\n7",
  },
  {
    id: "ahoCorasick",
    group: "Strings",
    name: "Aho-Corasick",
    hint: "The trie of the words plus failure links (the longest proper suffix that is a prefix) and dictionary links (the nearest word ending that way).",
    example: "he\nshe\nhis\nhers",
    placeholder: "one pattern per line\nhe\nshe\nhis\nhers",
  },
  {
    id: "suffixTrie",
    group: "Strings",
    name: "Suffix trie",
    hint: "All suffixes of the first line, one character per edge, ended by a terminator. sK = the suffix starting at position K (1-based).",
    example: "banana",
    placeholder: "one string (the first line)",
  },
  {
    id: "suffixTree",
    group: "Strings",
    name: "Suffix tree",
    hint: "The suffix trie with paths compressed: an edge is a substring. sK = the suffix starting at K. Dashed arrows are suffix links.",
    example: "banana",
    placeholder: "one string (the first line)",
  },
  {
    id: "suffixAutomaton",
    group: "Strings",
    name: "Suffix automaton",
    hint: "The smallest automaton of all substrings of the first line. A node shows its len; ★ = terminal (accepts a suffix). Dashed arrows are suffix links.",
    example: "banana",
    placeholder: "one string (the first line)",
  },
  {
    id: "pruferTree",
    group: "Numbers",
    name: "Prüfer sequence → tree",
    hint: "n-2 numbers from 1…n decode to the one tree with n nodes. Node 1 is the root; labels show the original names.",
    example: "3 3 3 4",
    placeholder: "numbers 1…n, e.g.\n3 3 3 4",
  },
  {
    id: "huffman",
    group: "Numbers",
    name: "Huffman tree",
    hint: "Symbol:frequency, separated by blanks or lines. The two smallest are joined again and again; edges are 0 (left) and 1 (right).",
    example: "a:45\nb:13\nc:12\nd:16\ne:9\nf:5",
    placeholder: "symbol:frequency\na:5\nb:9",
  },
  {
    id: "segmentTree",
    group: "Numbers",
    name: "Segment tree",
    hint: "An array. Every node covers a range [l,r] and holds its sum, min or max.",
    example: "5 3 8 1 9 2",
    placeholder: "numbers, e.g.\n5 3 8 1 9 2",
  },
  {
    id: "cartesianTree",
    group: "Numbers",
    name: "Cartesian tree",
    hint: "An array. The root holds the min (or max); left and right are the Cartesian trees of the parts on each side. Labels are index:value.",
    example: "3 1 4 1 5 9 2 6",
    placeholder: "numbers, e.g.\n3 1 4 1 5 9 2 6",
  },
  {
    id: "bst",
    group: "Numbers",
    name: "Binary search tree",
    hint: "Keys in the order they are inserted. Smaller goes left (L), larger goes right (R); repeated keys are ignored.",
    example: "5 3 8 1 4 7 9",
    placeholder: "keys in insertion order, e.g.\n5 3 8 1 4",
  },
  {
    id: "avl",
    group: "Numbers",
    name: "AVL tree",
    hint: "Like the binary search tree, but rotated after every insertion so the two sides of a node differ in height by at most 1.",
    example: "1 2 3 4 5 6 7",
    placeholder: "keys in insertion order, e.g.\n1 2 3 4 5",
  },
  {
    id: "treap",
    group: "Numbers",
    name: "Treap",
    hint: "key:priority pairs in insertion order. A BST on the keys and a max-heap on the priorities, so the shape does not depend on the order. A key alone gets a priority from its value. Labels are key|priority.",
    example: "5:50 3:80 8:20 1:40 4:90 7:70 9:60",
    placeholder: "key:priority, e.g.\n5:50 3:80 8:20",
  },
  {
    id: "splay",
    group: "Numbers",
    name: "Splay tree",
    hint: "Operations in order: a key inserts it, ?key looks it up. Every access rotates the node up to the root (zig, zig-zig, zig-zag).",
    example: "5 3 8 1 4 7 9 ?1 ?8",
    placeholder: "e.g.\n5 3 8 1 4 ?1",
  },
  {
    id: "binaryHeap",
    group: "Numbers",
    name: "Binary heap",
    hint: "Values pushed one by one, each sifted up. Node i is slot i of the array; the children of i are 2i+1 and 2i+2.",
    example: "5 3 8 1 9 2",
    placeholder: "values in insertion order, e.g.\n5 3 8 1 9 2",
  },
  {
    id: "dsu",
    group: "Numbers",
    name: "Union-find forest",
    hint: "One union per line: a b. Elements are 0, 1, 2, …; arrows go from a root down to the elements hanging from it. n= is the size of a set.",
    example: "0 1\n2 3\n0 2\n4 5\n6 4\n3 6",
    placeholder: "one union per line\n0 1\n2 3",
  },
  {
    id: "twoSat",
    group: "Logic",
    name: "2-SAT implication graph",
    hint: "One clause per line, like x1 or !x2 (also ¬, ~, -2, ∨, |). The clause (a ∨ b) adds ¬a → b and ¬b → a; edge labels are clause numbers. If x and ¬x share a strongly connected component it is unsatisfiable (dashed red link); otherwise ✓ marks the true literals.",
    example: "x1 or x2\n!x1 or x3\n!x2 or !x3\nx2 or x3",
    placeholder: "one clause per line\nx1 or !x2\n!x1 or x3",
  },
];

export function kindInfo(kind: StringKind): KindInfo {
  return STRING_KINDS.find((k) => k.id === kind) ?? STRING_KINDS[0];
}

export function isStringKind(x: unknown): x is StringKind {
  return STRING_KINDS.some((k) => k.id === x);
}

// NOTE: untrusted (links, storage)
export function sanitizeOptions(raw: unknown): StringOptions {
  const out = { ...DEFAULT_OPTIONS };
  if (raw === null || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.bits === "number" && Number.isInteger(r.bits)) {
    out.bits = Math.min(64, Math.max(0, r.bits));
  }
  for (const k of ["fail", "dict", "suffix"] as const) {
    if (typeof r[k] === "boolean") out[k] = r[k] as boolean;
  }
  if (typeof r.maxLabel === "number" && Number.isInteger(r.maxLabel)) {
    out.maxLabel = Math.min(40, Math.max(1, r.maxLabel));
  }
  if (r.agg === "sum" || r.agg === "min" || r.agg === "max") out.agg = r.agg;
  if (r.top === "min" || r.top === "max") out.top = r.top;
  for (const k of ["dsuSize", "dsuCompress"] as const) {
    if (typeof r[k] === "boolean") out[k] = r[k] as boolean;
  }
  return out;
}

export const MAX_NODES = 1500;
export const MAX_TEXT = 700; // longest string of a suffix structure

export interface AuxLink {
  from: number;
  to: number;
  kind: "fail" | "dict" | "suffix" | "conflict";
}

export interface StringBuild {
  nodes: number; // 0..nodes-1, the root is 0
  edges: [number, number, string][];
  aux: AuxLink[];
  labels: string[]; // per node, "" = none
  depth: number[]; // per node, 1 for the root (for the layered layout)
  ordered?: boolean; // children keep the order of their edges (left, right)
  warnings: string[];
  error?: string;
}

const emptyBuild = (): StringBuild => ({
  nodes: 1,
  edges: [],
  aux: [],
  labels: [""],
  depth: [1],
  warnings: [],
});

const failed = (error: string, warnings: string[] = []): StringBuild => ({
  ...emptyBuild(),
  warnings,
  error,
});

export function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

// NOTE: labels are single tokens in the edge list, so blanks become ␣
const show = (s: string): string => s.replace(/\s/g, "␣");

// NOTE: "#1,2,3" for the words that end at a node
function wordLabel(ids: number[]): string {
  if (ids.length === 0) return "";
  const shown = ids.slice(0, 4).join(",");
  return "#" + shown + (ids.length > 4 ? "+" : "");
}

function depthsOf(nodes: number, edges: [number, number, string][]): number[] {
  const adj: number[][] = Array.from({ length: nodes }, () => []);
  for (const [u, v] of edges) adj[u].push(v);
  const depth = new Array<number>(nodes).fill(0);
  depth[0] = 1;
  const queue = [0];
  for (let qi = 0; qi < queue.length; qi++) {
    for (const v of adj[queue[qi]]) {
      if (depth[v] === 0) {
        depth[v] = depth[queue[qi]] + 1;
        queue.push(v);
      }
    }
  }
  // NOTE: anything unreachable (should not happen) stays on the first layer
  return depth.map((d) => (d === 0 ? 1 : d));
}

function finish(
  nodes: number,
  edges: [number, number, string][],
  aux: AuxLink[],
  labels: string[],
  warnings: string[],
): StringBuild {
  if (nodes > MAX_NODES) {
    return failed(
      `Too big: ${nodes} nodes (the limit is ${MAX_NODES}). Use shorter input.`,
      warnings,
    );
  }
  return { nodes, edges, aux, labels, depth: depthsOf(nodes, edges), warnings };
}

/* <<- Trie and Aho-Corasick ->> */

interface Trie {
  next: Map<string, number>[];
  ends: number[][]; // 1-based indices of the words ending here
  parent: number[];
  via: string[]; // character of the edge into the node
}

function buildTrie(words: string[][]): Trie {
  const t: Trie = {
    next: [new Map()],
    ends: [[]],
    parent: [-1],
    via: [""],
  };
  words.forEach((w, wi) => {
    let u = 0;
    for (const c of w) {
      let v = t.next[u].get(c);
      if (v === undefined) {
        v = t.next.length;
        t.next.push(new Map());
        t.ends.push([]);
        t.parent.push(u);
        t.via.push(c);
        t.next[u].set(c, v);
      }
      u = v;
    }
    t.ends[u].push(wi + 1);
  });
  return t;
}

function trieEdges(t: Trie): [number, number, string][] {
  const edges: [number, number, string][] = [];
  t.next.forEach((m, u) => m.forEach((v, c) => edges.push([u, v, show(c)])));
  return edges;
}

function buildTrieKind(text: string, kind: "trie" | "ahoCorasick", o: StringOptions): StringBuild {
  const lines = parseLines(text);
  if (lines.length === 0) return { ...emptyBuild(), warnings: ["Enter some words, one per line."] };
  const t = buildTrie(lines.map((l) => Array.from(l)));
  const n = t.next.length;
  const labels = t.ends.map(wordLabel);
  const warnings: string[] = [];
  const dups = lines.length - new Set(lines).size;
  if (dups > 0) warnings.push(`${dups} repeated word${dups === 1 ? "" : "s"} (they share a node).`);

  const aux: AuxLink[] = [];
  if (kind === "ahoCorasick") {
    const fail = new Array<number>(n).fill(0);
    const dict = new Array<number>(n).fill(-1);
    const queue: number[] = [];
    t.next[0].forEach((v) => queue.push(v));
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi];
      t.next[u].forEach((v, c) => {
        let f = fail[u];
        while (f !== 0 && !t.next[f].has(c)) f = fail[f];
        const g = t.next[f].get(c);
        fail[v] = g !== undefined && g !== v ? g : 0;
        queue.push(v);
      });
    }
    for (const u of queue) {
      const f = fail[u];
      dict[u] = t.ends[f].length > 0 && f !== 0 ? f : f === 0 ? -1 : dict[f];
    }
    for (const u of queue) {
      if (o.fail && fail[u] !== 0) aux.push({ from: u, to: fail[u], kind: "fail" });
      if (o.dict && dict[u] !== -1 && dict[u] !== fail[u]) {
        aux.push({ from: u, to: dict[u], kind: "dict" });
      }
    }
  }
  return finish(n, trieEdges(t), aux, labels, warnings);
}

/* <<- Bit trie ->> */

function bitLength(x: bigint): number {
  return x === 0n ? 1 : x.toString(2).length;
}

function buildBitTrie(text: string, o: StringOptions): StringBuild {
  const lines = parseLines(text);
  if (lines.length === 0) return { ...emptyBuild(), warnings: ["Enter some integers, one per line."] };
  const warnings: string[] = [];
  const values: bigint[] = [];
  for (const [i, l] of lines.entries()) {
    if (/^\d+$/.test(l)) values.push(BigInt(l));
    else warnings.push(`Line ${i + 1}: "${l}" is not a non-negative integer (skipped).`);
  }
  if (values.length === 0) return { ...emptyBuild(), warnings };
  const need = Math.max(...values.map(bitLength));
  const bits = o.bits > 0 ? o.bits : need;
  if (bits > 64) return failed("At most 64 bits.", warnings);
  const kept = values.filter((v) => {
    const ok = bitLength(v) <= bits;
    if (!ok) warnings.push(`${v} needs more than ${bits} bits (skipped).`);
    return ok;
  });
  if (kept.length === 0) return { ...emptyBuild(), warnings };

  const next: Map<string, number>[] = [new Map()];
  const at: string[][] = [[]];
  const labelsAt: string[][] = [[]];
  for (const v of kept) {
    const s = v.toString(2).padStart(bits, "0");
    let u = 0;
    for (const c of s) {
      let w = next[u].get(c);
      if (w === undefined) {
        w = next.length;
        next.push(new Map());
        at.push([]);
        labelsAt.push([]);
        next[u].set(c, w);
      }
      u = w;
    }
    labelsAt[u].push(v.toString());
  }
  const edges: [number, number, string][] = [];
  next.forEach((m, u) => m.forEach((v, c) => edges.push([u, v, c])));
  const labels = labelsAt.map((l) => (l.length === 0 ? "" : "=" + [...new Set(l)].join(",")));
  return finish(next.length, edges, [], labels, warnings);
}

/* <<- Suffix structures ->> */

const TERMINATORS = ["$", "#", "@", "%", "&", "¤"];

function singleString(text: string, warnings: string[]): string[] | undefined {
  const lines = parseLines(text);
  if (lines.length === 0) {
    warnings.push("Enter a string (the first line is used).");
    return undefined;
  }
  if (lines.length > 1) warnings.push(`Only the first line is used (${lines.length - 1} ignored).`);
  return Array.from(lines[0]);
}

function terminatorFor(s: string[]): string | undefined {
  return TERMINATORS.find((t) => !s.includes(t));
}

function buildSuffixTrie(text: string): StringBuild {
  const warnings: string[] = [];
  const s = singleString(text, warnings);
  if (s === undefined) return { ...emptyBuild(), warnings };
  if (s.length > MAX_TEXT) return failed(`At most ${MAX_TEXT} characters.`, warnings);
  const term = terminatorFor(s);
  if (term === undefined) return failed("Every terminator character is already in the text.", warnings);
  const t = [...s, term];
  const L = t.length;
  if ((L * (L + 1)) / 2 + 1 > MAX_NODES) {
    return failed(
      `Too big: the suffix trie of ${s.length} characters has about ${(L * (L + 1)) / 2} nodes (limit ${MAX_NODES}). Try a suffix tree, or a shorter string.`,
      warnings,
    );
  }
  const next: Map<string, number>[] = [new Map()];
  const leaf: string[] = [""];
  for (let i = 0; i < L; i++) {
    let u = 0;
    for (let j = i; j < L; j++) {
      let v = next[u].get(t[j]);
      if (v === undefined) {
        v = next.length;
        next.push(new Map());
        leaf.push("");
        next[u].set(t[j], v);
      }
      u = v;
    }
    leaf[u] = "s" + (i + 1);
  }
  const edges: [number, number, string][] = [];
  next.forEach((m, u) => m.forEach((v, c) => edges.push([u, v, show(c)])));
  warnings.push(`Terminator: ${term}`);
  return finish(next.length, edges, [], leaf, warnings);
}

interface TreeEdge {
  start: number;
  end: number; // exclusive
  to: number;
}

function buildSuffixTree(text: string, o: StringOptions): StringBuild {
  const warnings: string[] = [];
  const s = singleString(text, warnings);
  if (s === undefined) return { ...emptyBuild(), warnings };
  if (s.length > MAX_TEXT) return failed(`At most ${MAX_TEXT} characters.`, warnings);
  const term = terminatorFor(s);
  if (term === undefined) return failed("Every terminator character is already in the text.", warnings);
  const t = [...s, term];
  const L = t.length;

  const kids: Map<string, TreeEdge>[] = [new Map()];
  const suffixOf: number[] = [-1]; // leaf: start of its suffix
  const newNode = (suffix: number) => {
    kids.push(new Map());
    suffixOf.push(suffix);
    return kids.length - 1;
  };

  // NOTE: every suffix ends in the unique terminator, so none is a prefix of
  // another and the walk always ends at a mismatch or a missing edge
  for (let i = 0; i < L; i++) {
    let node = 0;
    let pos = i;
    for (;;) {
      const e = kids[node].get(t[pos]);
      if (e === undefined) {
        kids[node].set(t[pos], { start: pos, end: L, to: newNode(i) });
        break;
      }
      let k = 0;
      const len = e.end - e.start;
      while (k < len && t[e.start + k] === t[pos + k]) k++;
      if (k === len) {
        node = e.to;
        pos += len;
        continue;
      }
      const mid = newNode(-1);
      kids[mid].set(t[e.start + k], { start: e.start + k, end: e.end, to: e.to });
      e.end = e.start + k;
      e.to = mid;
      kids[mid].set(t[pos + k], { start: pos + k, end: L, to: newNode(i) });
      break;
    }
  }

  const n = kids.length;
  const edges: [number, number, string][] = [];
  const path: string[][] = new Array(n);
  path[0] = [];
  const stack = [0];
  while (stack.length) {
    const u = stack.pop()!;
    // NOTE: children in character order, so the drawing is stable
    const sorted = [...kids[u].entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    for (const [, e] of sorted) {
      const piece = t.slice(e.start, e.end);
      const label = show(piece.join(""));
      const cut = Array.from(label);
      edges.push([
        u,
        e.to,
        cut.length > o.maxLabel ? cut.slice(0, o.maxLabel).join("") + "…" : label,
      ]);
      path[e.to] = [...path[u], ...piece];
      stack.push(e.to);
    }
  }

  const labels = suffixOf.map((p) => (p >= 0 ? "s" + (p + 1) : ""));
  const aux: AuxLink[] = [];
  if (o.suffix) {
    const byPath = new Map<string, number>([["", 0]]);
    for (let u = 1; u < n; u++) {
      if (suffixOf[u] < 0) byPath.set(path[u].join("\u0001"), u);
    }
    for (let u = 1; u < n; u++) {
      if (suffixOf[u] >= 0) continue;
      const target = byPath.get(path[u].slice(1).join("\u0001"));
      if (target !== undefined) aux.push({ from: u, to: target, kind: "suffix" });
    }
  }
  warnings.push(`Terminator: ${term}`);
  return finish(n, edges, aux, labels, warnings);
}

function buildSuffixAutomaton(text: string, o: StringOptions): StringBuild {
  const warnings: string[] = [];
  const s = singleString(text, warnings);
  if (s === undefined) return { ...emptyBuild(), warnings };
  if (s.length > MAX_TEXT) return failed(`At most ${MAX_TEXT} characters.`, warnings);

  const len = [0];
  const link = [-1];
  const next: Map<string, number>[] = [new Map()];
  let last = 0;
  for (const c of s) {
    const cur = next.length;
    len.push(len[last] + 1);
    link.push(0);
    next.push(new Map());
    let p = last;
    while (p !== -1 && !next[p].has(c)) {
      next[p].set(c, cur);
      p = link[p];
    }
    if (p !== -1) {
      const q = next[p].get(c)!;
      if (len[p] + 1 === len[q]) {
        link[cur] = q;
      } else {
        const clone = next.length;
        len.push(len[p] + 1);
        link.push(link[q]);
        next.push(new Map(next[q]));
        while (p !== -1 && next[p].get(c) === q) {
          next[p].set(c, clone);
          p = link[p];
        }
        link[q] = clone;
        link[cur] = clone;
      }
    }
    last = cur;
  }

  const n = next.length;
  const terminal = new Array<boolean>(n).fill(false);
  for (let p = last; p !== -1; p = link[p]) terminal[p] = true;

  // NOTE: one edge per pair of states; its label lists the characters
  const edges: [number, number, string][] = [];
  next.forEach((m, u) => {
    const byTarget = new Map<number, string[]>();
    m.forEach((v, c) => {
      if (!byTarget.has(v)) byTarget.set(v, []);
      byTarget.get(v)!.push(show(c));
    });
    byTarget.forEach((cs, v) => edges.push([u, v, cs.join(",")]));
  });
  const aux: AuxLink[] = [];
  if (o.suffix) {
    for (let u = 1; u < n; u++) aux.push({ from: u, to: link[u], kind: "suffix" });
  }
  const labels = len.map((l, u) => String(l) + (terminal[u] ? "★" : ""));
  return finish(n, edges, aux, labels, warnings);
}

/* <<- Entry point ->> */

export function buildStrings(
  kind: StringKind,
  text: string,
  options: Partial<StringOptions> = {},
): StringBuild {
  const o = { ...DEFAULT_OPTIONS, ...options };
  switch (kind) {
    case "trie":
    case "ahoCorasick":
      return buildTrieKind(text, kind, o);
    case "bitTrie":
      return buildBitTrie(text, o);
    case "suffixTrie":
      return buildSuffixTrie(text);
    case "suffixTree":
      return buildSuffixTree(text, o);
    case "suffixAutomaton":
      return buildSuffixAutomaton(text, o);
    case "pruferTree":
      return fromRaw(buildPrufer(text));
    case "huffman":
      return fromRaw(buildHuffman(text));
    case "segmentTree":
      return fromRaw(buildSegmentTree(text, o.agg));
    case "cartesianTree":
      return fromRaw(buildCartesian(text, o.top));
    case "bst":
      return fromRaw(buildBst(text, false));
    case "avl":
      return fromRaw(buildBst(text, true));
    case "treap":
      return fromRaw(buildTreap(text));
    case "splay":
      return fromRaw(buildSplay(text));
    case "twoSat": {
      const r = buildTwoSat(text);
      const b = fromRaw(r);
      // NOTE: an implication graph is not an ordered tree
      delete b.ordered;
      b.aux = r.conflicts.map(([from, to]) => ({
        from,
        to,
        kind: "conflict" as const,
      }));
      return b;
    }
    case "binaryHeap":
      return fromRaw(buildHeap(text, o.top));
    case "dsu":
      return fromRaw(buildDsu(text, o));
  }
}

// NOTE: the number structures come as a ready tree; children keep their order
function fromRaw(r: Raw): StringBuild {
  if (r.error !== undefined) return failed(r.error, r.warnings);
  return {
    nodes: r.nodes,
    edges: r.edges,
    aux: [],
    labels: r.labels,
    depth: r.depth ?? depthsOf(r.nodes, r.edges),
    ordered: true,
    warnings: r.warnings,
  };
}

/* <<- Text for the other input boxes ->> */

// NOTE: "u v label" lines; a lone root is declared by its name
export function toEdgeText(b: StringBuild): string {
  if (b.edges.length === 0) return "0";
  return b.edges
    .map(([u, v, l]) => (l === "" ? `${u} ${v}` : `${u} ${v} ${l}`))
    .join("\n");
}

// NOTE: one token per node in node order; `empty` marks a node without label
export function toLabelsText(b: StringBuild, empty: string): string {
  if (b.labels.every((l) => l === "")) return "";
  return b.labels.map((l) => (l === "" ? empty : l)).join(" ");
}
