import { GraphInfo } from "../types";

export type InfoKey =
  | "components"
  | "scc"
  | "ebcc"
  | "vbcc"
  | "bridges"
  | "mst"
  | "secondMst"
  | "mstQuery"
  | "shortestPaths"
  | "topoSort"
  | "treeDiameter"
  | "rootedTree"
  | "euler"
  | "maxFlow"
  | "minCostFlow"
  | "matching"
  | "kShortest"
  | "diff"
  | "dfsOrder"
  | "girth"
  | "condensation"
  | "centroid"
  | "hld"
  | "sack"
  | "centroidDecomp"
  | "virtualTree"
  | "treeDp";

// NOTE: tooltip texts shown by the (i) icon next to each algorithm
const INFO: Record<InfoKey, string> = {
  components:
    "Connected components: groups of nodes that can reach each other. " +
    "Each component gets its own color.",
  scc:
    "Strongly connected components (directed): maximal groups where every " +
    "node can reach every other node along edge directions. " +
    "Each SCC gets its own color.",
  ebcc:
    "Edge-biconnected components: parts that stay connected after removing " +
    "any single edge. They are separated by bridges.",
  vbcc:
    "Vertex-biconnected components: parts that stay connected after " +
    "removing any single node. Cut vertices belong to several of them, " +
    "so they are drawn with several colors.",
  bridges:
    "Bridge: an edge whose removal disconnects the graph (drawn as a " +
    "double line).\nCut vertex: a node whose removal disconnects the graph " +
    "(drawn as a hexagon).",
  mst:
    "Minimum spanning tree (Kruskal): connects every node of each " +
    "component with the smallest total edge weight. MST edges are bold; the total weight is shown in the title.\n" +
    "Needs a numeric weight on every edge.",
  secondMst:
    "Second best spanning tree (forest): the cheapest tree that differs " +
    "from the MST by one edge swap. Add a non-tree edge, then drop the " +
    "heaviest edge on the tree path it closes (Kruskal + max edge on path).\n" +
    "Blue: edge added (+w). Red: edge removed (−w). Dark slate dashed: the cycle.\n" +
    "Strict: must weigh more than the MST. Non-strict: may tie the MST.\n" +
    "Needs a numeric weight on every edge.",
  mstQuery:
    "Interactive MST: pretend an edge u–v with weight w is added to the " +
    "graph (drawn dashed, it is not really added).\n" +
    "If it closes a cycle and is lighter than the heaviest tree edge on it, " +
    "that edge (red) is replaced and the total drops. Otherwise the MST " +
    "stays. If u and v are in different trees, the edge simply joins them.\n" +
    "Type u, v and w below, or mark two nodes on click (turn on Modes → " +
    "Mark/Unmark Nodes on Click first).\n" +
    "Needs a numeric weight on every edge.",
  shortestPaths:
    "Distances d= from the source; the shortest-path tree is bold and the " +
    "path to the target is highlighted.\n" +
    "The algorithm is chosen automatically:\n" +
    "• no weights → BFS\n" +
    "• weights 0/1 → 0-1 BFS\n" +
    "• weights ≥ 0 → Dijkstra\n" +
    "• negative weights → Bellman-Ford (d=-∞ means a negative cycle " +
    "is reachable)\n" +
    "Source/target: type a node below, or mark nodes on click " +
    "(1st = source, 2nd = target).",
  topoSort:
    "Topological order (Kahn): every edge u→v goes from an earlier to a " +
    "later node. #k is the node's position (smallest node first on ties).\n" +
    "If the graph is not a DAG, one directed cycle is drawn in red.",
  treeDiameter:
    "Diameter: the longest path in a tree (found with two DFS passes; " +
    "uses edge weights if all are non-negative numbers). Its endpoints " +
    "show diam=.\nCenter: the node(s) on the diameter with the smallest " +
    "eccentricity.\nOnly components that are trees are analysed.",
  rootedTree:
    "dep: number of edges from the root.\n" +
    "sz: number of nodes in the subtree.\n" +
    "sw: sum of the node weights in the subtree (when every node has one).\n" +
    "LCA(u, v): the deepest node that is an ancestor of both u and v; " +
    "the u–v path is highlighted, with dist= (edges) and Σw= (sum of node " +
    "weights on the path).\n" +
    "Root defaults to the smallest node of each tree. Type nodes below, or " +
    "mark 1 node (root) / 2 nodes (LCA query) on click.",
  euler:
    "Eulerian path / circuit (Hierholzer): a walk using every edge exactly " +
    "once. #k is the edge's position on the walk.\n" +
    "Undirected: 0 odd-degree nodes → circuit, 2 → path.\n" +
    "Directed: in = out everywhere → circuit; one node out−in = 1 and one " +
    "in−out = 1 → path.\nAll edges must be in one component (otherwise " +
    "each part is marked split).",
  maxFlow:
    "Maximum flow (Dinic) from S to T. Capacity = edge weight if every " +
    "edge has a non-negative integer weight, otherwise 1 (= number of " +
    "edge-disjoint paths). Edges show flow/capacity; edges of a minimum " +
    "cut are red. Undirected edges carry flow in either direction.\n" +
    "Defaults: S = smallest node, T = largest node. Type nodes below, or " +
    "mark nodes on click (1st = S, 2nd = T).",
  minCostFlow:
    "Min-cost max-flow from S to T: the largest flow, and among those the " +
    "cheapest (successive shortest paths with SPFA, so negative costs " +
    "work).\n" +
    "Edge label: cap:cost. A plain number is a cost with capacity 1 " +
    "(assignment problems); an edge without a label has capacity 1 and " +
    "cost 0. Edges show flow/capacity·$cost; used edges are bold. " +
    "Undirected edges carry flow either way and need cost ≥ 0.\n" +
    "Defaults: S = smallest node, T = largest node. Type nodes below, or " +
    "mark nodes on click (1st = S, 2nd = T).",
  matching:
    "Maximum matching.\n" +
    "• Bipartite graph: Hopcroft–Karp; sides L / R from a 2-coloring.\n" +
    "• Any other graph: Edmonds' blossom algorithm. Badges follow the " +
    "Gallai–Edmonds decomposition: D = missed by some maximum matching, " +
    "A = next to D, C = the rest. Dashed edges lie inside a shrunk blossom.\n" +
    "• Max / Min weight (bipartite graph, numeric weight on every edge): " +
    "the heaviest matching of any size, or the lightest among the maximum " +
    "ones (the assignment problem; same answers as the Hungarian " +
    "algorithm). Matched edges are highlighted.",
  diff:
    "Compares two testcases that are shown on the canvas, the Expected one " +
    "(the answer) and the Output one (what your program printed), and marks " +
    "what differs. Nodes are matched by name, edges by their ends (in " +
    "either order when undirected); parallel edges are counted.\n" +
    "• Red: in the Output only (an extra node or edge).\n" +
    "• Red and dashed: in the Expected only (a missing edge); a missing " +
    "node is ringed in red.\n" +
    "• A red edge showing 5 ≠ 7: same ends, different weights.\n" +
    'Below, "isomorphic" says whether the two graphs are the same up to ' +
    "renaming the nodes (structure only, weights and labels are ignored), " +
    "which is the check when any labelling is accepted. Very large " +
    'adversarial graphs may answer "unknown".\n' +
    "Defaults: the first two shown testcases; pick others below.",
  kShortest:
    "The k shortest loopless paths from source to target (Yen's " +
    "algorithm). Weights are the edge labels when every edge has a " +
    "non-negative number, otherwise every edge counts 1; parallel edges " +
    "give different paths. The k-th path is drawn in the accent colour and " +
    "the shorter ones dashed; with fewer than k paths the last one found " +
    "is the accent one.\n" +
    "Defaults: source = smallest node, target = largest node, k = 3 (at " +
    "most 50). Type nodes below, or mark nodes on click.",
  dfsOrder:
    "DFS from the root (smallest node by default), neighbours in increasing " +
    "order. [tin,tout]: tin = visit order, tout = largest tin in the " +
    "subtree, so v is in u's subtree iff tin[u] ≤ tin[v] ≤ tout[u].\n" +
    "Tree edges bold, back edges red (B); directed graphs also show " +
    "forward (F) and cross (C) edges dashed.",
  girth:
    "Girth: length of the shortest cycle (unweighted), found by a BFS " +
    "from every node. The cycle is drawn in red. Self-loops count as 1 " +
    "and parallel undirected edges as 2.",
  condensation:
    "Condensation (Tarjan): scc=k numbers the strongly connected components " +
    "in topological order of the condensed DAG (scc=1 has no incoming " +
    "edges from other SCCs). Edges between SCCs are bold.",
  centroid:
    "Centroid: the node whose removal leaves parts of at most n/2 nodes " +
    "(a tree has 1 or 2). max= is the size of the largest remaining part.\n" +
    "Only components that are trees are analysed.",
  hld:
    "Heavy-light decomposition: each node's heavy child is the one with " +
    "the largest subtree; heavy edges are bold, light edges dashed.\n" +
    "pos= is the index in the HLD order (heavy child first), so every chain " +
    "is a contiguous range; 'head' marks the top of a chain.\n" +
    "Give u and v (or mark 2 nodes) to see how many chains their path " +
    "crosses — always O(log n).",
  sack:
    "DSU on tree (small-to-large): keep the heavy child's data and re-add " +
    "the light subtrees. moves= is the number of light edges above a node, " +
    "i.e. how often its data is added again — at most log₂ n, so the total " +
    "work is O(n log n).",
  centroidDecomp:
    "Centroid decomposition: remove the centroid (C, lvl=0), then recurse " +
    "into each remaining part. lvl= is the depth in the centroid tree, " +
    "which is at most log₂ n + 1. Edges cut by the first centroid are " +
    "highlighted.",
  virtualTree:
    "Virtual (auxiliary) tree of the key nodes: sort them by DFS order and " +
    "add the LCA of every adjacent pair. key = given node, lca+ = added " +
    "node; the paths it compresses are highlighted. It has at most 2k − 1 " +
    "nodes.\nKeys: type them below, or mark nodes on click.",
  treeDp:
    "Classic DP on trees:\n" +
    "• MIS: maximum independent set (✓ nodes)\n" +
    "• Vertex cover: minimum vertex cover (✓ nodes)\n" +
    "• Matching: maximum matching (highlighted edges)\n" +
    "Node weights (the Node weights box) are used for MIS / cover, edge " +
    "weights for matching.",
};

export function algoInfo(key: InfoKey): string {
  return INFO[key];
}

export function shortestPathTitle(info: GraphInfo | undefined): string {
  const base = "Shortest Paths";
  if (info === undefined) return base;
  const dist = info.spDist === undefined ? "" : ` · d=${info.spDist}`;
  return `${base} · ${info.spAlgo}${dist}`;
}

export function topoSortTitle(info: GraphInfo | undefined): string {
  const base = "Topological Sort";
  if (info === undefined || info.isDAG) return base;
  return `${base} · cycle`;
}
