import { formatNumber } from "./graphAlgoUtils";
import {
  GraphInfo,
  MatchingKind,
  SecondMstKind,
  Settings,
  TreeDpKind,
} from "../types";
import {
  InfoKey,
  algoInfo,
  shortestPathTitle,
  topoSortTitle,
} from "./algoInfo";

/* NOTE: <<- Summary ->>
 * Every algorithm of the "Algos" tab, described as data so the panel can
 * group, collapse and search them.
 */

export type NodeField =
  | "spSource"
  | "spTarget"
  | "treeRoot"
  | "lcaU"
  | "lcaV"
  | "flowSource"
  | "flowSink"
  | "mcfSource"
  | "mcfSink"
  | "ksSource"
  | "ksTarget"
  | "ksK"
  | "dfsRoot"
  | "vtNodes"
  | "mqU"
  | "mqV"
  | "mqW";

export type GroupId =
  | "connectivity"
  | "paths"
  | "flow"
  | "trees"
  | "checker";

export const GROUPS: { id: GroupId; name: string }[] = [
  { id: "connectivity", name: "Connectivity" },
  { id: "paths", name: "Paths & Cycles" },
  { id: "flow", name: "Flow & Matching" },
  { id: "trees", name: "Trees" },
  { id: "checker", name: "Checker" },
];

export interface AlgoEntry {
  group: GroupId;
  settingsName: keyof Settings;
  toggleId: string;
  applies: "directed" | "undirected" | "both";
  name: (directed: boolean) => string;
  // NOTE: name plus the live result, e.g. "Max Flow · flow=3"
  title?: (
    info: GraphInfo | undefined,
    directed: boolean,
  ) => string | undefined;
  info: (directed: boolean) => InfoKey;
  keywords: string[];
  // NOTE: true when the algorithm would show nothing for the current graph
  dimmed?: (info: GraphInfo | undefined) => boolean;
  dimmedReason?: string;
  inputs?: {
    field: NodeField;
    label: string;
    list?: boolean; // several node names, space separated
    numeric?: boolean; // a number instead of a node name
  }[];
  // NOTE: the same switch as a layout in Modes, shown under the algorithm
  // it belongs to (the two always agree)
  layout?: {
    settingsName: keyof Settings;
    toggleId: string;
    title: string;
    needs?: (info: GraphInfo | undefined) => boolean; // false = cannot be used
    reason: string;
  };
  // NOTE: rows of chips, one per shown testcase, that set a tab-id field
  tabPickers?: { field: "diffExpected" | "diffOutput"; label: string }[];
  // NOTE: a row of chips that sets a settings field
  choice?: {
    field: "treeDpKind" | "secondMstKind" | "matchingKind";
    options: {
      value: TreeDpKind | SecondMstKind | MatchingKind;
      label: string;
    }[];
  };
}

const tr = (en: string) => () => en;

const suffix = (base: string, extra: string | undefined) =>
  extra === undefined ? base : `${base} · ${extra}`;

type Gate = Pick<AlgoEntry, "dimmed" | "dimmedReason">;

const NEEDS_TREE: Gate = {
  dimmed: (i) => i !== undefined && !i.hasTree,
  dimmedReason:
    "Needs a tree component (connected, |E| = |V|-1, at least 2 nodes)",
};
const NEEDS_NODE: Gate = {
  dimmed: (i) => i !== undefined && i.nodeCount < 1,
  dimmedReason: "Needs at least one node",
};
const NEEDS_TWO_NODES: Gate = {
  dimmed: (i) => i !== undefined && i.nodeCount < 2,
  dimmedReason: "Needs at least 2 nodes",
};
const NEEDS_EDGE: Gate = {
  dimmed: (i) => i !== undefined && i.edgeCount < 1,
  dimmedReason: "Needs at least one edge",
};

const NEEDS_NUMERIC_EDGES: Gate = {
  dimmed: () => localStorage.getItem("isEdgeNumeric") !== "true",
  dimmedReason: "Needs a numeric weight on every edge",
};

const ROOT_INPUT: { field: NodeField; label: string } = {
  field: "treeRoot",
  label: "Root",
};

export const ALGOS: AlgoEntry[] = [
  // --- connectivity ---
  {
    group: "connectivity",
    settingsName: "showComponents",
    toggleId: "settingsComponents",
    applies: "both",
    name: (d) => (d ? "Strongly Connected Components" : "Components"),
    title: (info, d) =>
      info?.compCount === undefined
        ? undefined
        : suffix(
            d ? "Strongly Connected Components" : "Components",
            String(info.compCount),
          ),
    info: (d) => (d ? "scc" : "components"),
    keywords: ["components", "scc", "connected", "kosaraju"],
  },
  {
    group: "connectivity",
    settingsName: "showCondensation",
    toggleId: "settingsShowCondensation",
    applies: "directed",
    name: tr("SCC Condensation"),
    title: (info) =>
      info?.sccCount === undefined
        ? undefined
        : suffix("SCC Condensation", `${info.sccCount} SCC`),
    info: () => "condensation",
    keywords: ["condensation", "scc", "tarjan", "dag"],
  },
  {
    group: "connectivity",
    settingsName: "showEBCC",
    toggleId: "settingsEBCC",
    applies: "undirected",
    name: tr("Edge-Biconnected Components"),
    info: () => "ebcc",
    keywords: ["ebcc", "2-edge", "biconnected"],
  },
  {
    group: "connectivity",
    settingsName: "showVBCC",
    toggleId: "settingsVBCC",
    applies: "undirected",
    name: tr("Vertex-Biconnected Components"),
    info: () => "vbcc",
    keywords: ["vbcc", "bcc", "biconnected", "block"],
  },
  {
    group: "connectivity",
    settingsName: "showBridges",
    toggleId: "settingsBridges",
    applies: "undirected",
    name: tr("Bridges and Cut Vertices"),
    title: (info) =>
      info?.bridgeCount === undefined || info.cutCount === undefined
        ? undefined
        : suffix(
            "Bridges and Cut Vertices",
            `${info.bridgeCount} bridges, ${info.cutCount} cuts`,
          ),
    info: () => "bridges",
    keywords: ["bridge", "cut vertex", "articulation", "tarjan"],
  },

  // --- paths & cycles ---
  {
    group: "paths",
    settingsName: "showShortestPaths",
    toggleId: "settingsShowShortestPaths",
    applies: "both",
    name: tr("Shortest Paths"),
    title: (info) => shortestPathTitle(info),
    info: () => "shortestPaths",
    keywords: [
      "shortest",
      "path",
      "dijkstra",
      "bfs",
      "0-1",
      "bellman",
      "ford",
      "sssp",
    ],
    inputs: [
      { field: "spSource", label: "Source" },
      { field: "spTarget", label: "Target" },
    ],
    ...NEEDS_NODE,
  },
  {
    group: "paths",
    settingsName: "showTopoSort",
    toggleId: "settingsShowTopoSort",
    applies: "directed",
    name: tr("Topological Sort"),
    title: (info) => topoSortTitle(info),
    info: () => "topoSort",
    keywords: ["topological", "topo", "kahn", "dag", "order", "layout"],
    layout: {
      settingsName: "topoMode",
      toggleId: "settingsTopoModeAlgo",
      title: "Arrange in topological order",
      needs: (info) => info === undefined || info.isDAG,
      reason: "The graph has a cycle, so it has no topological order",
    },
  },
  {
    group: "paths",
    settingsName: "showEuler",
    toggleId: "settingsShowEuler",
    applies: "both",
    name: tr("Euler Path / Circuit"),
    title: (info) => {
      if (info?.euler === undefined) return undefined;
      const words = {
        circuit: "circuit",
        path: "path",
        none: "none",
      };
      return suffix("Euler Path / Circuit", words[info.euler]);
    },
    info: () => "euler",
    keywords: ["euler", "eulerian", "hierholzer", "circuit", "tour"],
    ...NEEDS_EDGE,
  },
  {
    group: "paths",
    settingsName: "showDfsOrder",
    toggleId: "settingsShowDfsOrder",
    applies: "both",
    name: tr("DFS Order & Edge Types"),
    title: (info, d) => {
      const k = info?.dfsEdges;
      if (k === undefined) return undefined;
      const base = "DFS Order & Edge Types";
      return suffix(
        base,
        d ? `B${k.back} F${k.forward} C${k.cross}` : `${k.back} back`,
      );
    },
    info: () => "dfsOrder",
    keywords: [
      "dfs",
      "tin",
      "tout",
      "euler tour",
      "back edge",
      "forward",
      "cross",
    ],
    inputs: [{ field: "dfsRoot", label: "Root" }],
    ...NEEDS_NODE,
  },
  {
    group: "paths",
    settingsName: "showCycle",
    toggleId: "settingsShowCycle",
    applies: "both",
    name: tr("Shortest Cycle (Girth)"),
    title: (info) => {
      if (info?.girth === undefined) return undefined;
      const base = "Shortest Cycle";
      return info.girth === null
        ? suffix(base, "acyclic")
        : suffix(base, `girth=${info.girth}`);
    },
    info: () => "girth",
    keywords: ["cycle", "girth", "loop"],
  },
  {
    group: "paths",
    settingsName: "showKShortest",
    toggleId: "settingsShowKShortest",
    applies: "both",
    name: tr("K Shortest Paths"),
    title: (info) => {
      const base = "K Shortest Paths";
      const r = info?.kShortest;
      if (r === undefined) return undefined;
      if ("error" in r) return suffix(base, r.error);
      if (r.found === 0) return suffix(base, "no path");
      if (r.found < r.k) {
        return suffix(base, `only ${r.found} · len=${formatNumber(r.length!)}`);
      }
      return suffix(base, `#${r.k} len=${formatNumber(r.length!)}`);
    },
    info: () => "kShortest",
    keywords: ["k shortest", "kth", "k-th", "yen", "second shortest", "path"],
    inputs: [
      { field: "ksSource", label: "Source" },
      { field: "ksTarget", label: "Target" },
      { field: "ksK", label: "k", numeric: true },
    ],
    ...NEEDS_TWO_NODES,
  },

  // --- flow & matching ---
  {
    group: "flow",
    settingsName: "showFlow",
    toggleId: "settingsShowFlow",
    applies: "both",
    name: tr("Max Flow / Min Cut"),
    title: (info) =>
      info?.maxFlow === undefined
        ? undefined
        : suffix("Max Flow / Min Cut", `flow=${info.maxFlow}`),
    info: () => "maxFlow",
    keywords: ["flow", "max flow", "min cut", "dinic", "network"],
    inputs: [
      { field: "flowSource", label: "Source" },
      { field: "flowSink", label: "Sink" },
    ],
    ...NEEDS_TWO_NODES,
  },
  {
    group: "flow",
    settingsName: "showMinCostFlow",
    toggleId: "settingsShowMinCostFlow",
    applies: "both",
    name: tr("Min-Cost Max-Flow"),
    title: (info) => {
      const r = info?.minCostFlow;
      if (r === undefined) return undefined;
      if ("error" in r) return suffix("Min-Cost Max-Flow", r.error);
      return suffix(
        "Min-Cost Max-Flow",
        `flow=${r.flow} cost=${formatNumber(r.cost)}`,
      );
    },
    info: () => "minCostFlow",
    keywords: [
      "min cost",
      "min-cost",
      "mcmf",
      "mcf",
      "flow",
      "assignment",
      "transport",
      "spfa",
    ],
    inputs: [
      { field: "mcfSource", label: "Source" },
      { field: "mcfSink", label: "Sink" },
    ],
    ...NEEDS_TWO_NODES,
  },
  {
    group: "flow",
    settingsName: "showMatching",
    toggleId: "settingsShowMatching",
    applies: "undirected",
    name: tr("Maximum Matching"),
    title: (info) => {
      const base = "Maximum Matching";
      if (info?.matching === undefined) return undefined;
      const w =
        info.matchingWeight === undefined
          ? ""
          : ` w=${formatNumber(info.matchingWeight)}`;
      const note =
        info.matchingNote === undefined
          ? ""
          : ` · size only: ${info.matchingNote.replace("weighted matching ", "")}`;
      return suffix(base, `|M|=${info.matching}${w}`) + note;
    },
    info: () => "matching",
    keywords: [
      "matching",
      "bipartite",
      "hopcroft",
      "karp",
      "kuhn",
      "blossom",
      "edmonds",
      "general",
      "hungarian",
      "assignment",
      "weighted",
    ],
    choice: {
      field: "matchingKind",
      options: [
        { value: "max", label: "Max size" },
        { value: "maxWeight", label: "Max weight" },
        { value: "minWeight", label: "Min weight" },
      ],
    },
  },

  // --- trees ---
  {
    group: "trees",
    settingsName: "showMSTs",
    toggleId: "settingsShowMSTs",
    applies: "undirected",
    name: tr("Minimum Spanning Tree(s)"),
    title: (info) =>
      info?.mstWeight === undefined
        ? undefined
        : suffix(
            "Minimum Spanning Tree(s)",
            `total=${formatNumber(info.mstWeight)}`,
          ),
    info: () => "mst",
    keywords: ["mst", "spanning", "kruskal", "prim"],
    ...NEEDS_NUMERIC_EDGES,
  },
  {
    group: "trees",
    settingsName: "showSecondMST",
    toggleId: "settingsShowSecondMST",
    applies: "undirected",
    name: tr("Second Best MST"),
    title: (info) => {
      const base = "Second Best MST";
      if (info?.secondMst === undefined) return undefined;
      if (info.secondMst === null) {
        return suffix(base, "none");
      }
      const { weight, mstWeight } = info.secondMst;
      return suffix(
        base,
        `total=${formatNumber(weight)} (+${formatNumber(weight - mstWeight)})`,
      );
    },
    info: () => "secondMst",
    keywords: [
      "second best",
      "second",
      "mst",
      "spanning",
      "kruskal",
      "lca",
      "max edge",
      "strict",
    ],
    choice: {
      field: "secondMstKind",
      options: [
        { value: "strict", label: "Strict (>)" },
        { value: "nonstrict", label: "Non-strict (≥)" },
      ],
    },
    ...NEEDS_NUMERIC_EDGES,
  },
  {
    group: "trees",
    settingsName: "showMSTQuery",
    toggleId: "settingsShowMSTQuery",
    applies: "undirected",
    name: tr("Interactive MST"),
    title: (info) => {
      const base = "Interactive MST";
      const q = info?.mstQuery;
      if (q === undefined) return undefined;
      if (q.status === "join") {
        return suffix(base, "joins trees");
      }
      if (q.status === "loop") {
        return suffix(base, "self-loop");
      }
      if (q.status === "keep") {
        return suffix(base, "unchanged");
      }
      return suffix(
        base,
        `${formatNumber(q.oldWeight)} → ${formatNumber(q.newWeight)}`,
      );
    },
    info: () => "mstQuery",
    keywords: [
      "interactive",
      "add edge",
      "mst",
      "spanning",
      "kruskal",
      "cycle",
      "replace",
    ],
    inputs: [
      { field: "mqU", label: "Edge: u" },
      { field: "mqV", label: "Edge: v" },
      { field: "mqW", label: "Weight: w", numeric: true },
    ],
    ...NEEDS_NUMERIC_EDGES,
  },
  {
    group: "trees",
    settingsName: "showTreeDiameter",
    toggleId: "settingsShowTreeDiameter",
    applies: "undirected",
    name: tr("Tree Diameter"),
    info: () => "treeDiameter",
    keywords: ["diameter", "center", "longest path"],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showTreeInfo",
    toggleId: "settingsShowTreeInfo",
    applies: "undirected",
    name: tr("Rooted Tree"),
    info: () => "rootedTree",
    keywords: ["rooted", "depth", "subtree", "size", "lca", "ancestor"],
    inputs: [
      { field: "treeRoot", label: "Root" },
      { field: "lcaU", label: "LCA: u" },
      { field: "lcaV", label: "LCA: v" },
    ],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showCentroid",
    toggleId: "settingsShowCentroid",
    applies: "undirected",
    name: tr("Tree Centroid"),
    info: () => "centroid",
    keywords: ["centroid"],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showHLD",
    toggleId: "settingsShowHLD",
    applies: "undirected",
    name: tr("Heavy-Light Decomposition"),
    title: (info) =>
      info?.hldChains === undefined
        ? undefined
        : suffix("Heavy-Light Decomposition", `${info.hldChains} chains`),
    info: () => "hld",
    keywords: ["hld", "heavy light", "heavy-light", "chain", "pos"],
    inputs: [
      ROOT_INPUT,
      { field: "lcaU", label: "Path: u" },
      { field: "lcaV", label: "Path: v" },
    ],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showSack",
    toggleId: "settingsShowSack",
    applies: "undirected",
    name: tr("Sack (DSU on Tree)"),
    title: (info) =>
      info?.sackMoves === undefined
        ? undefined
        : suffix(
            "Sack (DSU on Tree)",
            `Σmoves=${info.sackMoves[0]} (n·log₂n≈${info.sackMoves[1]})`,
          ),
    info: () => "sack",
    keywords: [
      "sack",
      "dsu on tree",
      "small to large",
      "small-to-large",
      "heavy child",
      "dsu",
    ],
    inputs: [ROOT_INPUT],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showCentroidDecomp",
    toggleId: "settingsShowCentroidDecomp",
    applies: "undirected",
    name: tr("Centroid Decomposition"),
    title: (info) =>
      info?.cdDepth === undefined
        ? undefined
        : suffix("Centroid Decomposition", `depth=${info.cdDepth}`),
    info: () => "centroidDecomp",
    keywords: ["centroid decomposition", "centroid tree", "divide and conquer"],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showVirtualTree",
    toggleId: "settingsShowVirtualTree",
    applies: "undirected",
    name: tr("Virtual Tree"),
    title: (info) =>
      info?.vtSize === undefined
        ? undefined
        : suffix("Virtual Tree", `${info.vtSize} nodes`),
    info: () => "virtualTree",
    keywords: ["virtual tree", "auxiliary tree", "compressed tree"],
    inputs: [ROOT_INPUT, { field: "vtNodes", label: "Keys", list: true }],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showTreeDp",
    toggleId: "settingsShowTreeDp",
    applies: "undirected",
    name: tr("Tree DP"),
    title: (info) => {
      if (info?.treeDp === undefined) return undefined;
      const words = {
        mis: "MIS",
        cover: "cover",
        matching: "matching",
      };
      return suffix(
        "Tree DP",
        `${words[info.treeDp.kind]}=${info.treeDp.value}`,
      );
    },
    info: () => "treeDp",
    keywords: ["tree dp", "independent set", "vertex cover", "matching", "mis"],
    choice: {
      field: "treeDpKind",
      options: [
        { value: "mis", label: "MIS" },
        { value: "cover", label: "Vertex cover" },
        { value: "matching", label: "Matching" },
      ],
    },
    ...NEEDS_TREE,
  },

  // --- checker ---
  {
    group: "checker",
    settingsName: "showDiff",
    toggleId: "settingsShowDiff",
    applies: "both",
    name: tr("Compare Testcases"),
    title: (info) => {
      const base = "Compare Testcases";
      const r = info?.diff;
      if (r === undefined) return undefined;
      if ("error" in r) return suffix(base, r.error);
      const same =
        r.extraEdges + r.missingEdges + r.weightMismatch === 0 &&
        r.extraNodes.length + r.missingNodes.length === 0;
      if (same) return suffix(base, "identical");
      const iso =
        r.iso === "yes"
          ? "isomorphic"
          : r.iso === "no"
            ? "not isomorphic"
            : "isomorphism unknown";
      return suffix(
        base,
        `${iso}, ${r.extraEdges} extra, ${r.missingEdges} missing`,
      );
    },
    info: () => "diff",
    keywords: [
      "compare",
      "diff",
      "checker",
      "isomorphism",
      "isomorphic",
      "answer",
      "output",
      "expected",
      "testcase",
      "wrong answer",
    ],
    tabPickers: [
      { field: "diffExpected", label: "Expected" },
      { field: "diffOutput", label: "Output" },
    ],
    dimmed: (i) => i !== undefined && i.stats.length < 2,
    dimmedReason: "Needs at least 2 testcases",
  },
];

export function appliesTo(a: AlgoEntry, directed: boolean): boolean {
  return a.applies === "both" || (a.applies === "directed") === directed;
}

export function entryTitle(
  a: AlgoEntry,
  directed: boolean,
  info: GraphInfo | undefined,
): string {
  return a.title?.(info, directed) ?? a.name(directed);
}

export function matchesQuery(a: AlgoEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  const hay = [a.name(false), a.name(true), ...a.keywords]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export { algoInfo };
