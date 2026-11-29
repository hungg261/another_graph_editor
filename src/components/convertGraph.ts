import { Graph } from "../types";
import { isInteger, sortNodes, stripNode } from "./utils";

/* NOTE: <<- Summary ->>
 * Turns a parsed graph back into the text of one of the three input views
 * (Edges, Matrix, Parent-Child), so switching views keeps the same graph
 * instead of reading the old text in a new way.
 *
 * Node names and edge directions are kept as they are. Only the matrix view
 * can lose information; whatever was lost is reported in `warnings`.
 */

export type View = "edges" | "matrix" | "parentChild";
export type ConvertWarning = "renumbered" | "merged" | "weights" | "labels";

export interface Converted {
  edges?: string; // text for the Edges / Matrix box
  parent?: string; // texts for the Parent-Child boxes
  child?: string;
  edgeLabels?: string;
  rename: Map<string, string>; // node names changed by the conversion
  warnings: ConvertWarning[];
}

type Edge = [string, string, string | undefined]; // u, v, label

function snapshot(g: Graph): { nodes: string[]; edges: Edge[] } {
  return {
    nodes: g.nodes.map(stripNode),
    edges: [...g.edges, ...(g.selfLoops ?? [])].map((e) => {
      const [u, v] = e.split(" ");
      return [stripNode(u), stripNode(v), g.edgeLabels.get(e)];
    }),
  };
}

/* NOTE: the matrix can name its nodes 0..n-1 or 1..n. Returns the base the
 * graph already fits (no renumbering needed), `current` when there are no
 * nodes, or undefined when the nodes fit neither.
 */
export function matrixBaseFor(g: Graph, current: 0 | 1): 0 | 1 | undefined {
  const names = new Set(g.nodes.map(stripNode));
  const n = names.size;
  if (n === 0) return current;
  for (const base of [current, current === 0 ? 1 : 0] as (0 | 1)[]) {
    let ok = true;
    for (let i = 0; i < n && ok; i++) ok = names.has(String(i + base));
    if (ok) return base;
  }
  return undefined;
}

export function convertGraph(
  g: Graph,
  to: View,
  directed: boolean,
  base: 0 | 1 = 0,
  empty = "0", // NOTE: how the matrix writes "no edge"
): Converted {
  const { nodes, edges } = snapshot(g);
  const rename = new Map<string, string>();
  const warnings: ConvertWarning[] = [];

  // NOTE: the parent / child boxes can't hold self-loops
  if (to === "parentChild") {
    edges.splice(0, edges.length, ...edges.filter(([u, v]) => u !== v));
  }

  const used = new Set<string>();
  for (const [u, v] of edges) {
    used.add(u);
    used.add(v);
  }
  const isolated = nodes.filter((u) => !used.has(u));

  if (to === "edges") {
    const lines = [
      ...isolated,
      ...edges.map(([u, v, w]) =>
        w !== undefined ? `${u} ${v} ${w}` : `${u} ${v}`,
      ),
    ];
    return { edges: lines.join("\n"), rename, warnings };
  }

  if (to === "parentChild") {
    const parent = edges.map(([u]) => u);
    const child = edges.map(([, v]) => v);
    for (const u of isolated) {
      parent.push(u);
      child.push(u);
    }
    // NOTE: label i belongs to edge i, so it is all edges or none
    const labelled = edges.filter(([, , w]) => w !== undefined).length;
    let labels = "";
    if (labelled === edges.length && labelled > 0) {
      labels = edges.map(([, , w]) => w).join(" ");
    } else if (labelled > 0) {
      warnings.push("labels");
    }
    return {
      parent: parent.join(" "),
      child: child.join(" "),
      edgeLabels: labels,
      rename,
      warnings,
    };
  }

  // ---- matrix: nodes must be base..base+n-1
  const sorted = sortNodes(nodes);
  const index = new Map<string, number>();
  sorted.forEach((u, i) => {
    index.set(u, i);
    if (u !== String(i + base)) rename.set(u, String(i + base));
  });
  if (rename.size > 0) warnings.push("renumbered");

  // NOTE: a weight equal to the empty symbol would read back as "no edge"
  const weighted =
    edges.length > 0 &&
    edges.every(([, , w]) => w !== undefined && isInteger(w) && w !== empty);
  if (!weighted && edges.some(([, , w]) => w !== undefined)) {
    warnings.push("weights");
  }

  const n = sorted.length;
  const a: (number | null)[][] = Array.from({ length: n }, () =>
    new Array<number | null>(n).fill(null),
  );
  let merged = false;
  for (const [u, v, w] of edges) {
    const i = index.get(u)!;
    const j = index.get(v)!;
    const value = weighted ? parseInt(w!) : 1;
    if (a[i][j] !== null || (!directed && a[j][i] !== null)) merged = true;
    a[i][j] = value;
    if (!directed) a[j][i] = value;
  }
  if (merged) warnings.push("merged");

  return {
    edges: a
      .map((row) => row.map((x) => (x === null ? empty : x)).join(" "))
      .join("\n"),
    rename,
    warnings,
  };
}

export function warningText(w: ConvertWarning): string {
  switch (w) {
    case "renumbered":
      return "Nodes were renumbered for the matrix";
    case "merged":
      return "Parallel edges merged into one entry";
    case "weights":
      return "Missing, non-integer or empty-symbol weights were dropped";
    case "labels":
      return "Edge labels dropped (not every edge has one)";
  }
}
