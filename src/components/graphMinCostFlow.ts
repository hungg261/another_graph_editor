import { AlgoOverlay } from "../types";
import {
  ArcGraph,
  addBadge,
  formatNumber,
  highlightEdge,
  setEdgeText,
} from "./graphAlgoUtils";
import { isNumeric } from "./utils";

/* NOTE: <<- Summary ->>
 * Min-cost max-flow from `source` to `sink` (successive shortest paths with
 * SPFA, so negative costs work).
 *
 * Edge label: `cap:cost`. A plain number is a cost with capacity 1 (enough
 * for assignment problems); an edge without a label has capacity 1, cost 0.
 * Undirected edges carry flow either way; their cost must be non-negative.
 * Edges show "f/c·$k"; used edges are bold.
 *
 * Defaults: source = smallest node, sink = largest node.
 */

export interface McfEdge {
  u: number;
  v: number;
  cap: number;
  cost: number;
}

export interface McfResult {
  flow: number;
  cost: number;
  edgeFlow: number[]; // net flow per input edge (signed for undirected)
  negativeCycle: boolean;
}

interface Arc {
  to: number;
  cap: number;
  cost: number;
  rev: number;
}

/* Pure solver, exported for tests. A negative cycle reachable from the
 * source with spare capacity makes the answer meaningless: `negativeCycle`
 * is set and the flow found so far is returned. */
export function solveMinCostFlow(
  n: number,
  edges: McfEdge[],
  directed: boolean,
  s: number,
  t: number,
  stopWhenNonNegative = false, // stop once a path no longer lowers the cost
): McfResult {
  const adj: Arc[][] = Array.from({ length: n }, () => []);
  const first: [number, number][] = [];
  const second: ([number, number] | undefined)[] = [];
  const add = (u: number, v: number, cap: number, cost: number) => {
    adj[u].push({ to: v, cap, cost, rev: adj[v].length });
    adj[v].push({ to: u, cap: 0, cost: -cost, rev: adj[u].length - 1 });
    return [u, adj[u].length - 1] as [number, number];
  };
  for (const e of edges) {
    first.push(add(e.u, e.v, e.cap, e.cost));
    second.push(directed ? undefined : add(e.v, e.u, e.cap, e.cost));
  }

  let flow = 0;
  let cost = 0;
  let negativeCycle = false;
  const dist = new Array<number>(n);
  const inQ = new Array<boolean>(n);
  const pushes = new Array<number>(n);
  const prev = new Array<[number, number] | undefined>(n);

  for (;;) {
    dist.fill(Infinity);
    inQ.fill(false);
    pushes.fill(0);
    prev.fill(undefined);
    dist[s] = 0;
    const q = [s];
    inQ[s] = true;
    let bad = false;
    for (let qi = 0; qi < q.length && !bad; qi++) {
      const u = q[qi];
      inQ[u] = false;
      for (let i = 0; i < adj[u].length; i++) {
        const a = adj[u][i];
        if (a.cap > 0 && dist[u] + a.cost < dist[a.to]) {
          dist[a.to] = dist[u] + a.cost;
          prev[a.to] = [u, i];
          if (!inQ[a.to]) {
            if (++pushes[a.to] > n) {
              bad = true;
              break;
            }
            inQ[a.to] = true;
            q.push(a.to);
          }
        }
      }
    }
    if (bad) {
      negativeCycle = true;
      break;
    }
    if (dist[t] === Infinity) break;
    if (stopWhenNonNegative && dist[t] >= 0) break;
    let f = Infinity;
    for (let v = t; v !== s; ) {
      const [u, i] = prev[v]!;
      f = Math.min(f, adj[u][i].cap);
      v = u;
    }
    for (let v = t; v !== s; ) {
      const [u, i] = prev[v]!;
      const a = adj[u][i];
      a.cap -= f;
      adj[a.to][a.rev].cap += f;
      v = u;
    }
    flow += f;
    cost += f * dist[t];
  }

  const used = (p: [number, number], cap: number) => cap - adj[p[0]][p[1]].cap;
  const edgeFlow = edges.map((e, k) => {
    const f1 = used(first[k], e.cap);
    const p2 = second[k];
    return p2 === undefined ? f1 : f1 - used(p2, e.cap);
  });
  return { flow, cost, edgeFlow, negativeCycle };
}

// NOTE: "c:k" -> [c, k]; "k" -> [1, k]; no label -> [1, 0]; else undefined
export function parseCapCost(
  label: string | undefined,
): [number, number] | undefined {
  if (label === undefined || label.trim() === "") return [1, 0];
  const parts = label.trim().split(":");
  if (parts.length === 1) {
    return isNumeric(parts[0]) ? [1, Number(parts[0])] : undefined;
  }
  if (parts.length !== 2) return undefined;
  const [c, k] = parts;
  if (!isNumeric(c) || !isNumeric(k)) return undefined;
  const cap = Number(c);
  if (!Number.isInteger(cap) || cap < 0) return undefined;
  return [cap, Number(k)];
}

export function buildMinCostFlow(
  g: ArcGraph,
  edgeLabels: Map<string, string>,
  directed: boolean,
  source: string | undefined,
  sink: string | undefined,
  ov: AlgoOverlay,
): void {
  if (g.nodes.length < 2) return;
  if (source === undefined || !g.arcs.has(source)) source = g.nodes[0];
  if (sink === undefined || !g.arcs.has(sink) || sink === source) {
    sink = g.nodes[g.nodes.length - 1];
    if (sink === source) sink = g.nodes[g.nodes.length - 2];
  }

  const id = new Map<string, number>();
  g.nodes.forEach((u, i) => id.set(u, i));

  const names: string[] = [];
  const edges: McfEdge[] = [];
  for (const e of g.edges) {
    const [su, sv] = e.split(" ");
    if (su === sv) continue;
    const cc = parseCapCost(edgeLabels.get(e));
    if (cc === undefined) {
      ov.info.minCostFlow = {
        error: "labels must be cap:cost (or just a cost)",
      };
      return;
    }
    if (!directed && cc[1] < 0) {
      ov.info.minCostFlow = { error: "undirected edges need cost ≥ 0" };
      return;
    }
    names.push(e);
    edges.push({ u: id.get(su)!, v: id.get(sv)!, cap: cc[0], cost: cc[1] });
  }

  const r = solveMinCostFlow(
    g.nodes.length,
    edges,
    directed,
    id.get(source)!,
    id.get(sink)!,
  );
  if (r.negativeCycle) {
    ov.info.minCostFlow = { error: "negative cycle" };
    return;
  }
  ov.info.minCostFlow = { flow: r.flow, cost: r.cost };

  names.forEach((e, k) => {
    const f = Math.abs(r.edgeFlow[k]);
    setEdgeText(ov, e, `${f}/${edges[k].cap}·$${formatNumber(edges[k].cost)}`);
    if (f !== 0) highlightEdge(ov, e, "bold");
  });
  addBadge(ov, source, "S");
  addBadge(ov, sink, "T");
}
