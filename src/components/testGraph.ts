import { ArcGraph, buildArcGraph } from "./graphAlgoUtils";

export interface TestGraph {
  nodes: string[];
  edges: string[]; // "u v r", same key format as the parser produces
  edgeLabels: Map<string, string>;
  g: ArcGraph;
}

/* NOTE: builds a graph the way the parser does: edge keys are "u v r" with
 * u <= v (undirected), r numbering parallel edges. Each line is "u v" or
 * "u v w"; a line with a single token declares an isolated node.
 */
export function makeGraph(
  lines: string[] | string,
  directed = false,
): TestGraph {
  const rows = (Array.isArray(lines) ? lines : lines.split("\n"))
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => l.split(/\s+/));

  const nodes: string[] = [];
  const edges: string[] = [];
  const edgeLabels = new Map<string, string>();
  const count = new Map<string, number>();

  const addNode = (u: string) => {
    if (!nodes.includes(u)) nodes.push(u);
  };

  for (const row of rows) {
    if (row.length === 1) {
      addNode(row[0]);
      continue;
    }
    const [a, b, w] = row;
    addNode(a);
    addNode(b);
    if (a === b) continue; // NOTE: self-loops are kept apart by the app
    const [u, v] = directed || a <= b ? [a, b] : [b, a];
    const base = `${u} ${v}`;
    const r = count.get(base) ?? 0;
    count.set(base, r + 1);
    const key = `${base} ${r}`;
    edges.push(key);
    if (w !== undefined) edgeLabels.set(key, w);
  }

  const g = buildArcGraph(nodes, edges, edgeLabels, directed, new Set());
  return { nodes, edges, edgeLabels, g };
}
