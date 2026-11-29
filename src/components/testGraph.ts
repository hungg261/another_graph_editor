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

/* NOTE: small deterministic PRNG (mulberry32) so failures are reproducible */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* NOTE: random edge lines over nodes "1".."n"; every node is declared so
 * isolated nodes exist. No self-loops; parallel edges only if `multi`. */
export function randomLines(
  seed: number,
  n: number,
  m: number,
  opts: { multi?: boolean; weight?: [number, number] } = {},
): string[] {
  const r = rng(seed);
  const lines: string[] = [];
  for (let i = 1; i <= n; i++) lines.push(String(i));
  const seen = new Set<string>();
  for (let k = 0, tries = 0; k < m && tries < 20 * m + 20; tries++) {
    const a = 1 + Math.floor(r() * n);
    const b = 1 + Math.floor(r() * n);
    if (a === b) continue;
    const key = a + " " + b;
    if (!opts.multi && seen.has(key)) continue;
    seen.add(key);
    if (opts.weight) {
      const [lo, hi] = opts.weight;
      lines.push(`${a} ${b} ${lo + Math.floor(r() * (hi - lo + 1))}`);
    } else lines.push(key);
    k++;
  }
  return lines;
}

/* NOTE: adjacency/reverse maps the way the app passes them to the older
 * node/adj based builders (each undirected edge stored once, u -> v). */
export function adjMaps(tg: TestGraph): {
  adj: Map<string, string[]>;
  rev: Map<string, string[]>;
} {
  const adj = new Map<string, string[]>();
  const rev = new Map<string, string[]>();
  for (const u of tg.nodes) {
    adj.set(u, []);
    rev.set(u, []);
  }
  for (const e of tg.edges) {
    const [u, v] = e.split(" ");
    adj.get(u)!.push(v);
    rev.get(v)!.push(u);
  }
  return { adj, rev };
}
