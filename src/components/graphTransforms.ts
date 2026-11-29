import { Graph } from "../types";
import { compareNodes } from "./graphAlgoUtils";
import { sortNodes, stripNode } from "./utils";

/* NOTE: <<- Summary ->>
 * Turn the graph of a tab into another graph: complement, transpose, line
 * graph, square, transitive closure, condensation, bridge tree and block-cut
 * tree. Pure, so it can be tested. The input is read from the Graph of the
 * tab (self-loops are ignored, like in the algorithms); the result is a plain
 * edge list that the panel puts into a new tab. Whether the result is
 * directed is the same as the input (the setting is shared by all tabs).
 */

export type TransformKind =
  | "complement"
  | "transpose"
  | "lineGraph"
  | "square"
  | "closure"
  | "condensation"
  | "bridgeTree"
  | "blockCutTree";

export interface TransformInfo {
  id: TransformKind;
  name: string;
  hint: string;
  needs?: "directed" | "undirected";
}

export const TRANSFORMS: TransformInfo[] = [
  {
    id: "complement",
    name: "Complement",
    hint: "The same nodes; u and v are joined exactly when they are not joined now. Weights and loops are dropped.",
  },
  {
    id: "transpose",
    name: "Transpose (reverse all arrows)",
    hint: "Every edge u → v becomes v → u. Weights are kept.",
    needs: "directed",
  },
  {
    id: "lineGraph",
    name: "Line graph",
    hint: "One node per edge (named 1…m, labelled with its ends). Two nodes are joined when the edges share an end; for a directed graph, when the first edge ends where the second starts.",
  },
  {
    id: "square",
    name: "Square (distance ≤ 2)",
    hint: "u and v are joined when they are at most 2 steps apart. Weights are dropped.",
  },
  {
    id: "closure",
    name: "Transitive closure",
    hint: "u and v are joined when v can be reached from u (in an undirected graph: when they are in the same component). Weights are dropped.",
  },
  {
    id: "condensation",
    name: "Condensation (SCC graph)",
    hint: "One node per strongly connected component (named 1…k, sources first, labelled with its members); an edge when some arrow goes from one to the other. The result is a DAG.",
    needs: "directed",
  },
  {
    id: "bridgeTree",
    name: "Bridge tree (2-edge-connected components)",
    hint: "One node per 2-edge-connected component (named 1…k, labelled with its members) and one edge per bridge. A connected graph gives a tree.",
    needs: "undirected",
  },
  {
    id: "blockCutTree",
    name: "Block-cut tree",
    hint: "One node per block (B1…Bk, labelled with its members) and one per cut vertex (keeps its name); a block is joined to the cut vertices inside it. A connected graph gives a tree.",
    needs: "undirected",
  },
];

export const MAX_OUT_NODES = 1500;
export const MAX_OUT_EDGES = 4000;

export interface TransformResult {
  nodes: string[]; // names in the new graph
  edges: [string, string, string][]; // label "" = none
  labels: Map<string, string>; // node labels
  notes: string[];
  error?: string;
}

export interface SourceGraph {
  nodes: string[];
  edges: { u: string; v: string; w: string }[];
  labels: Map<string, string>;
  directed: boolean;
}

/* <<- From a tab's Graph ->> */

export function sourceOf(g: Graph, directed: boolean): SourceGraph {
  const order = [...g.nodes].sort(compareNodes);
  const edges = g.edges.map((e) => {
    const [u, v] = e.split(" ");
    return { u: stripNode(u), v: stripNode(v), w: g.edgeLabels.get(e) ?? "" };
  });
  const labels = new Map<string, string>();
  for (const u of order) {
    const l = g.nodeLabels.get(u);
    if (l !== undefined && l !== "") labels.set(stripNode(u), l);
  }
  return { nodes: order.map(stripNode), edges, labels, directed };
}

/* <<- Helpers ->> */

const fail = (error: string): TransformResult => ({
  nodes: [],
  edges: [],
  labels: new Map(),
  notes: [],
  error,
});

class TooBig extends Error {}

// NOTE: adjacency without loops; an undirected edge is stored both ways
function adjacency(s: SourceGraph): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  for (const u of s.nodes) adj.set(u, new Set());
  for (const { u, v } of s.edges) {
    if (u === v) continue;
    adj.get(u)!.add(v);
    if (!s.directed) adj.get(v)!.add(u);
  }
  return adj;
}

// NOTE: the edges of a result; stops when it grows too big
class Edges {
  list: [string, string, string][] = [];
  private seen = new Set<string>();
  constructor(private directed: boolean) {}
  add(u: string, v: string, w = "") {
    const key = !this.directed && u > v ? `${v}\u0000${u}` : `${u}\u0000${v}`;
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.list.push([u, v, w]);
    if (this.list.length > MAX_OUT_EDGES) throw new TooBig();
  }
}

function done(
  nodes: string[],
  edges: Edges,
  labels: Map<string, string>,
  notes: string[],
): TransformResult {
  if (nodes.length > MAX_OUT_NODES) return tooBig();
  return { nodes, edges: edges.list, labels, notes };
}

const tooBig = (): TransformResult =>
  fail(
    `Too big: the result would have more than ${MAX_OUT_NODES} nodes or ${MAX_OUT_EDGES} edges.`,
  );

const dropped = "Weights are dropped.";

/* <<- The transforms ->> */

function complement(s: SourceGraph): TransformResult {
  const adj = adjacency(s);
  const out = new Edges(s.directed);
  s.nodes.forEach((u, i) => {
    for (let j = s.directed ? 0 : i + 1; j < s.nodes.length; j++) {
      const v = s.nodes[j];
      if (u !== v && !adj.get(u)!.has(v)) out.add(u, v);
    }
  });
  return done(s.nodes, out, s.labels, [dropped]);
}

function transpose(s: SourceGraph): TransformResult {
  const out = new Edges(true);
  for (const { u, v, w } of s.edges) if (u !== v) out.add(v, u, w);
  return done(s.nodes, out, s.labels, []);
}

function lineGraph(s: SourceGraph): TransformResult {
  const real = s.edges.filter((e) => e.u !== e.v);
  const names = real.map((_, i) => String(i + 1));
  const labels = new Map<string, string>();
  real.forEach((e, i) => labels.set(names[i], `${e.u}${s.directed ? ">" : "-"}${e.v}`));
  const out = new Edges(s.directed);
  const at = new Map<string, number[]>(); // edges touching a node
  const into = new Map<string, number[]>(); // directed: edges ending there
  const from = new Map<string, number[]>(); // directed: edges starting there
  const push = (m: Map<string, number[]>, k: string, i: number) => {
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(i);
  };
  real.forEach((e, i) => {
    push(at, e.u, i);
    push(at, e.v, i);
    push(from, e.u, i);
    push(into, e.v, i);
  });
  if (s.directed) {
    for (const [v, ins] of into) {
      for (const i of ins) for (const j of from.get(v) ?? []) if (i !== j) out.add(names[i], names[j]);
    }
  } else {
    for (const list of at.values()) {
      for (let a = 0; a < list.length; a++) {
        for (let b = a + 1; b < list.length; b++) {
          if (list[a] !== list[b]) out.add(names[list[a]], names[list[b]]);
        }
      }
    }
  }
  return done(names, out, labels, [dropped]);
}

function square(s: SourceGraph): TransformResult {
  const adj = adjacency(s);
  const pos = new Map(s.nodes.map((u, i) => [u, i]));
  const out = new Edges(s.directed);
  s.nodes.forEach((u, i) => {
    const near = new Set<string>();
    for (const v of adj.get(u)!) {
      near.add(v);
      for (const w of adj.get(v)!) near.add(w);
    }
    near.delete(u);
    for (const v of near) {
      if (s.directed || i < pos.get(v)!) out.add(u, v);
    }
  });
  return done(s.nodes, out, s.labels, [dropped]);
}

function closure(s: SourceGraph): TransformResult {
  const adj = adjacency(s);
  const pos = new Map(s.nodes.map((u, i) => [u, i]));
  const out = new Edges(s.directed);
  s.nodes.forEach((u, i) => {
    const seen = new Set<string>([u]);
    const queue = [u];
    for (let qi = 0; qi < queue.length; qi++) {
      for (const v of adj.get(queue[qi])!) {
        if (!seen.has(v)) {
          seen.add(v);
          queue.push(v);
        }
      }
    }
    for (const v of seen) {
      if (v !== u && (s.directed || i < pos.get(v)!)) out.add(u, v);
    }
  });
  return done(s.nodes, out, s.labels, [dropped]);
}

// NOTE: Tarjan, with an explicit stack; components come out sinks first
function sccs(s: SourceGraph): string[][] {
  const adj = adjacency(s);
  const idx = new Map<string, number>();
  const low = new Map<string, number>();
  const on = new Set<string>();
  const st: string[] = [];
  const comps: string[][] = [];
  let t = 0;
  for (const root of s.nodes) {
    if (idx.has(root)) continue;
    const call: { u: string; it: Iterator<string> }[] = [];
    const open = (u: string) => {
      idx.set(u, t);
      low.set(u, t++);
      st.push(u);
      on.add(u);
      call.push({ u, it: adj.get(u)![Symbol.iterator]() });
    };
    open(root);
    while (call.length) {
      const top = call[call.length - 1];
      const nx = top.it.next();
      if (!nx.done) {
        const v = nx.value;
        if (!idx.has(v)) open(v);
        else if (on.has(v)) low.set(top.u, Math.min(low.get(top.u)!, idx.get(v)!));
        continue;
      }
      call.pop();
      if (call.length) {
        const p = call[call.length - 1].u;
        low.set(p, Math.min(low.get(p)!, low.get(top.u)!));
      }
      if (low.get(top.u) === idx.get(top.u)) {
        const comp: string[] = [];
        let w: string;
        do {
          w = st.pop()!;
          on.delete(w);
          comp.push(w);
        } while (w !== top.u);
        comps.push(comp);
      }
    }
  }
  return comps;
}

const members = (m: string[]) => [...m].sort((a, b) => compareNodes(a, b)).join(",");

function condensation(s: SourceGraph): TransformResult {
  // NOTE: Tarjan finds sinks first, so reverse for "sources first"
  const comps = sccs(s).reverse();
  const of = new Map<string, number>();
  comps.forEach((c, i) => c.forEach((u) => of.set(u, i)));
  const names = comps.map((_, i) => String(i + 1));
  const labels = new Map<string, string>();
  comps.forEach((c, i) => labels.set(names[i], members(c)));
  const out = new Edges(true);
  for (const { u, v } of s.edges) {
    const a = of.get(u)!;
    const b = of.get(v)!;
    if (a !== b) out.add(names[a], names[b]);
  }
  return done(names, out, labels, [dropped]);
}

function bridgeTree(s: SourceGraph): TransformResult {
  const real = s.edges.filter((e) => e.u !== e.v);
  const adj = new Map<string, { to: string; id: number }[]>();
  for (const u of s.nodes) adj.set(u, []);
  real.forEach((e, id) => {
    adj.get(e.u)!.push({ to: e.v, id });
    adj.get(e.v)!.push({ to: e.u, id });
  });
  const dfn = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const comp = new Map<string, number>();
  const groups: string[][] = [];
  const bridges: number[] = [];
  let t = 0;
  for (const root of s.nodes) {
    if (dfn.has(root)) continue;
    const call: { u: string; via: number; i: number }[] = [];
    const open = (u: string, via: number) => {
      dfn.set(u, ++t);
      low.set(u, t);
      stack.push(u);
      call.push({ u, via, i: 0 });
    };
    open(root, -1);
    while (call.length) {
      const top = call[call.length - 1];
      const list = adj.get(top.u)!;
      if (top.i < list.length) {
        const { to, id } = list[top.i++];
        if (id === top.via) continue; // the edge we came by (parallel edges still count)
        if (!dfn.has(to)) open(to, id);
        else low.set(top.u, Math.min(low.get(top.u)!, dfn.get(to)!));
        continue;
      }
      call.pop();
      if (call.length) {
        const p = call[call.length - 1].u;
        low.set(p, Math.min(low.get(p)!, low.get(top.u)!));
        if (low.get(top.u)! > dfn.get(p)!) bridges.push(top.via);
      }
      if (low.get(top.u) === dfn.get(top.u)) {
        const g: string[] = [];
        let w: string;
        do {
          w = stack.pop()!;
          comp.set(w, groups.length);
          g.push(w);
        } while (w !== top.u);
        groups.push(g);
      }
    }
  }
  // NOTE: numbered by their smallest member, so the names do not jump around
  const order = groups
    .map((g, i) => ({ i, first: [...g].sort(compareNodes)[0] }))
    .sort((a, b) => compareNodes(a.first, b.first));
  const name = new Map<number, string>();
  order.forEach((o, k) => name.set(o.i, String(k + 1)));
  const labels = new Map<string, string>();
  groups.forEach((g, i) => labels.set(name.get(i)!, members(g)));
  const out = new Edges(false);
  for (const id of bridges.sort((a, b) => a - b)) {
    const e = real[id];
    out.add(name.get(comp.get(e.u)!)!, name.get(comp.get(e.v)!)!, e.w);
  }
  return done(
    order.map((_, k) => String(k + 1)),
    out,
    labels,
    [],
  );
}

function blockCutTree(s: SourceGraph): TransformResult {
  const adj = adjacency(s);
  const dfn = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const blocks: string[][] = [];
  let t = 0;
  for (const root of s.nodes) {
    if (dfn.has(root)) continue;
    if (adj.get(root)!.size === 0) {
      blocks.push([root]); // an isolated node is a block of its own
      dfn.set(root, ++t);
      continue;
    }
    const call: { u: string; parent: string | null; it: Iterator<string> }[] = [];
    const open = (u: string, parent: string | null) => {
      dfn.set(u, ++t);
      low.set(u, t);
      stack.push(u);
      call.push({ u, parent, it: adj.get(u)![Symbol.iterator]() });
    };
    open(root, null);
    while (call.length) {
      const top = call[call.length - 1];
      const nx = top.it.next();
      if (!nx.done) {
        const v = nx.value;
        if (v === top.parent) continue;
        if (!dfn.has(v)) open(v, top.u);
        else low.set(top.u, Math.min(low.get(top.u)!, dfn.get(v)!));
        continue;
      }
      call.pop();
      if (!call.length) break;
      const p = call[call.length - 1].u;
      low.set(p, Math.min(low.get(p)!, low.get(top.u)!));
      if (low.get(top.u)! >= dfn.get(p)!) {
        const block = [p];
        let w: string;
        do {
          w = stack.pop()!;
          block.push(w);
        } while (w !== top.u);
        blocks.push(block);
      }
    }
    stack.length = 0;
  }
  blocks.sort((a, b) => compareNodes([...a].sort(compareNodes)[0], [...b].sort(compareNodes)[0]));
  const inBlocks = new Map<string, number>();
  for (const b of blocks) for (const u of b) inBlocks.set(u, (inBlocks.get(u) ?? 0) + 1);
  const cuts = s.nodes.filter((u) => (inBlocks.get(u) ?? 0) >= 2);

  const labels = new Map<string, string>();
  const names = blocks.map((b, i) => {
    labels.set(`B${i + 1}`, members(b));
    return `B${i + 1}`;
  });
  for (const u of cuts) {
    const l = s.labels.get(u);
    if (l !== undefined) labels.set(u, l);
  }
  const out = new Edges(false);
  blocks.forEach((b, i) => {
    for (const u of [...b].sort(compareNodes)) if (cuts.includes(u)) out.add(names[i], u);
  });
  return done([...names, ...cuts], out, labels, ["Cut vertices keep their names; blocks are B1…Bk."]);
}

/* <<- Entry points ->> */

export function transformGraph(kind: TransformKind, s: SourceGraph): TransformResult {
  const info = TRANSFORMS.find((t) => t.id === kind)!;
  if (info.needs === "directed" && !s.directed) {
    return fail("Needs a directed graph: switch to Directed above the tab.");
  }
  if (info.needs === "undirected" && s.directed) {
    return fail("Needs an undirected graph: switch to Undirected above the tab.");
  }
  if (s.nodes.length === 0) return fail("This tab has no graph yet.");
  try {
    switch (kind) {
      case "complement":
        return complement(s);
      case "transpose":
        return transpose(s);
      case "lineGraph":
        return lineGraph(s);
      case "square":
        return square(s);
      case "closure":
        return closure(s);
      case "condensation":
        return condensation(s);
      case "bridgeTree":
        return bridgeTree(s);
      case "blockCutTree":
        return blockCutTree(s);
    }
  } catch (e) {
    if (e instanceof TooBig) return tooBig();
    throw e;
  }
}

/* <<- Text for a new tab ->> */

// NOTE: "u v [w]" lines; a node without edges is written alone
export function toEdgeLines(r: TransformResult): string {
  const lines = r.edges.map(([u, v, w]) => (w === "" ? `${u} ${v}` : `${u} ${v} ${w}`));
  const touched = new Set(r.edges.flatMap(([u, v]) => [u, v]));
  for (const u of sortNodes(r.nodes)) if (!touched.has(u)) lines.push(u);
  return lines.join("\n");
}

// NOTE: one token per node in the order the editor sorts them
export function toLabelLines(r: TransformResult, empty: string): string {
  if (r.labels.size === 0) return "";
  return sortNodes(r.nodes)
    .map((u) => r.labels.get(u) ?? empty)
    .join(" ");
}
