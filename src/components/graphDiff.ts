import { stripNode } from "./utils";

/* NOTE: <<- Summary ->>
 * Compares two testcases (an expected graph and an output): which nodes and
 * edges one has and the other does not, and whether the two are the same
 * graph under some renaming of the nodes. Pure: the caller hands in plain
 * lists, with the names the canvas uses (hidden testcase prefix and all).
 */

export interface DiffGraph {
  nodes: string[];
  // NOTE: "u v r" keys, self-loops ("u u k") included
  edges: string[];
  // NOTE: edge key -> label (weight); a missing entry means no label
  labels: Map<string, string>;
}

export interface GraphDiff {
  // NOTE: in the output but not expected / expected but not in the output
  extraNodes: string[];
  missingNodes: string[];
  // NOTE: extra edges are keys of the output, missing ones keys of the expected
  extraEdges: string[];
  missingEdges: string[];
  // NOTE: same ends, different label: [expected key, output key]
  weightMismatch: [string, string][];
  same: boolean;
}

const labelOf = (g: DiffGraph, e: string) => (g.labels.get(e) ?? "").trim();

// NOTE: the ends of an edge without the testcase prefix; unordered when
// the graph is undirected
function endsKey(e: string, directed: boolean): string {
  const [u, v] = e.split(" ");
  const a = stripNode(u);
  const b = stripNode(v);
  return directed || a <= b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

function groupByEnds(g: DiffGraph, directed: boolean): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const e of g.edges) {
    const k = endsKey(e, directed);
    const list = out.get(k);
    if (list === undefined) out.set(k, [e]);
    else list.push(e);
  }
  return out;
}

export function diffGraphs(
  expected: DiffGraph,
  output: DiffGraph,
  directed: boolean,
): GraphDiff {
  const want = new Set(expected.nodes.map(stripNode));
  const got = new Set(output.nodes.map(stripNode));
  const extraNodes = output.nodes.filter((u) => !want.has(stripNode(u)));
  const missingNodes = expected.nodes.filter((u) => !got.has(stripNode(u)));

  const extraEdges: string[] = [];
  const missingEdges: string[] = [];
  const weightMismatch: [string, string][] = [];

  const a = groupByEnds(expected, directed);
  const b = groupByEnds(output, directed);
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    // NOTE: parallel edges are matched by label, so a missing one is not
    // blamed on a neighbour that merely has another weight
    const byLabel = (g: DiffGraph) => (x: string, y: string) =>
      labelOf(g, x) < labelOf(g, y) ? -1 : labelOf(g, x) > labelOf(g, y) ? 1 : 0;
    const left = [...(a.get(k) ?? [])].sort(byLabel(expected));
    const right = [...(b.get(k) ?? [])].sort(byLabel(output));

    const rightUsed = new Array<boolean>(right.length).fill(false);
    const leftRest: string[] = [];
    for (const e of left) {
      const at = right.findIndex(
        (f, i) => !rightUsed[i] && labelOf(output, f) === labelOf(expected, e),
      );
      if (at < 0) leftRest.push(e);
      else rightUsed[at] = true;
    }
    const rightRest = right.filter((_, i) => !rightUsed[i]);

    // NOTE: what is left on both sides has the same ends, only another label
    const both = Math.min(leftRest.length, rightRest.length);
    for (let i = 0; i < both; i++) weightMismatch.push([leftRest[i], rightRest[i]]);
    missingEdges.push(...leftRest.slice(both));
    extraEdges.push(...rightRest.slice(both));
  }

  return {
    extraNodes,
    missingNodes,
    extraEdges,
    missingEdges,
    weightMismatch,
    same:
      extraNodes.length +
        missingNodes.length +
        extraEdges.length +
        missingEdges.length +
        weightMismatch.length ===
      0,
  };
}

export type Isomorphic = "yes" | "no" | "unknown";

export interface IsoResult {
  result: Isomorphic;
  // NOTE: expected node -> output node, when "yes"
  mapping?: Map<string, string>;
}

const STEP_BUDGET = 200_000;

interface Simple {
  n: number;
  // NOTE: out[u] / inn[u]: neighbour -> number of parallel edges
  out: Map<number, number>[];
  inn: Map<number, number>[];
  loops: number[];
}

function simplify(
  g: DiffGraph,
  directed: boolean,
): { s: Simple; names: string[] } {
  const names = [...new Set(g.nodes.map(stripNode))];
  const index = new Map(names.map((u, i) => [u, i]));
  const n = names.length;
  const s: Simple = {
    n,
    out: Array.from({ length: n }, () => new Map()),
    inn: Array.from({ length: n }, () => new Map()),
    loops: new Array(n).fill(0),
  };
  const bump = (m: Map<number, number>, k: number) =>
    m.set(k, (m.get(k) ?? 0) + 1);
  for (const e of g.edges) {
    const [x, y] = e.split(" ");
    const u = index.get(stripNode(x));
    const v = index.get(stripNode(y));
    if (u === undefined || v === undefined) continue;
    if (u === v) {
      s.loops[u]++;
      continue;
    }
    bump(s.out[u], v);
    bump(s.inn[v], u);
    if (!directed) {
      bump(s.out[v], u);
      bump(s.inn[u], v);
    }
  }
  return { s, names };
}

// NOTE: colour refinement (1-WL): a node's colour becomes the multiset of its
// neighbours' colours; both graphs are refined together so colours match
function refine(a: Simple, b: Simple): [number[], number[]] | null {
  let ca = a.out.map((_, u) => `${a.loops[u]}`);
  let cb = b.out.map((_, u) => `${b.loops[u]}`);
  for (let round = 0; round <= a.n; round++) {
    const sig = (s: Simple, c: string[], u: number) =>
      `${c[u]}|` +
      [...s.out[u]].map(([v, k]) => `${c[v]}x${k}`).sort().join(",") +
      "|" +
      [...s.inn[u]].map(([v, k]) => `${c[v]}x${k}`).sort().join(",");
    const na = ca.map((_, u) => sig(a, ca, u));
    const nb = cb.map((_, u) => sig(b, cb, u));
    const ids = new Map<string, number>();
    const id = (x: string) => {
      if (!ids.has(x)) ids.set(x, ids.size);
      return String(ids.get(x));
    };
    const ra = na.map(id);
    const rb = nb.map(id);
    // NOTE: the multisets of colours must stay equal, or they cannot match
    const count = (c: string[]) =>
      [...c.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())]
        .sort()
        .join(";");
    if (count(ra) !== count(rb)) return null;
    const stable =
      new Set(ra).size === new Set(ca).size &&
      new Set(rb).size === new Set(cb).size;
    ca = ra;
    cb = rb;
    if (stable) break;
  }
  return [ca.map(Number), cb.map(Number)];
}

// NOTE: structure only: node names, labels and weights do not count. A search
// that outgrows its budget answers "unknown" instead of hanging the page.
export function checkIsomorphic(
  expected: DiffGraph,
  output: DiffGraph,
  directed: boolean,
): IsoResult {
  const { s: a, names: namesA } = simplify(expected, directed);
  const { s: b, names: namesB } = simplify(output, directed);
  if (a.n !== b.n) return { result: "no" };
  const edgeCount = (s: Simple) =>
    s.out.reduce((t, m) => t + [...m.values()].reduce((x, y) => x + y, 0), 0) +
    s.loops.reduce((x, y) => x + y, 0);
  if (edgeCount(a) !== edgeCount(b)) return { result: "no" };

  const colours = refine(a, b);
  if (colours === null) return { result: "no" };
  const [ca, cb] = colours;

  // NOTE: backtracking: map the nodes of `a` in turn onto unused nodes of `b`
  // with the same colour, keeping every already mapped pair of nodes
  // consistent. Most constrained (rarest colour) first.
  const size = new Map<number, number>();
  for (const c of ca) size.set(c, (size.get(c) ?? 0) + 1);
  const order = a.out
    .map((_, u) => u)
    .sort((x, y) => size.get(ca[x])! - size.get(ca[y])! || x - y);

  const map = new Array<number>(a.n).fill(-1);
  const taken = new Array<boolean>(b.n).fill(false);
  let steps = 0;

  const consistent = (u: number, v: number): boolean => {
    for (const w of order) {
      const x = map[w];
      if (x < 0) continue;
      if ((a.out[u].get(w) ?? 0) !== (b.out[v].get(x) ?? 0)) return false;
      if ((a.inn[u].get(w) ?? 0) !== (b.inn[v].get(x) ?? 0)) return false;
    }
    return true;
  };

  const search = (i: number): boolean | undefined => {
    if (i === order.length) return true;
    const u = order[i];
    for (let v = 0; v < b.n; v++) {
      if (taken[v] || cb[v] !== ca[u]) continue;
      if (++steps > STEP_BUDGET) return undefined;
      if (!consistent(u, v)) continue;
      map[u] = v;
      taken[v] = true;
      const r = search(i + 1);
      if (r !== false) return r;
      map[u] = -1;
      taken[v] = false;
    }
    return false;
  };

  const found = search(0);
  if (found === undefined) return { result: "unknown" };
  if (!found) return { result: "no" };
  return {
    result: "yes",
    mapping: new Map(map.map((v, u) => [namesA[u], namesB[v]])),
  };
}
