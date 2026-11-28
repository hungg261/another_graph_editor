import { formatNumber } from "./graphAlgoUtils";
import { GraphInfo, SecondMstKind, Settings, TreeDpKind } from "../types";
import {
  InfoKey,
  Lang,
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
  | "dfsRoot"
  | "vtNodes"
  | "mqU"
  | "mqV"
  | "mqW";

export type GroupId = "connectivity" | "paths" | "flow" | "trees";

export const GROUPS: { id: GroupId; name: Record<Lang, string> }[] = [
  { id: "connectivity", name: { en: "Connectivity", cn: "连通性" } },
  { id: "paths", name: { en: "Paths & Cycles", cn: "路径与环" } },
  { id: "flow", name: { en: "Flow & Matching", cn: "网络流与匹配" } },
  { id: "trees", name: { en: "Trees", cn: "树" } },
];

export interface AlgoEntry {
  group: GroupId;
  settingsName: keyof Settings;
  toggleId: string;
  applies: "directed" | "undirected" | "both";
  name: (directed: boolean, lang: Lang) => string;
  // NOTE: name plus the live result, e.g. "Max Flow · flow=3"
  title?: (
    info: GraphInfo | undefined,
    lang: Lang,
    directed: boolean,
  ) => string | undefined;
  info: (directed: boolean) => InfoKey;
  keywords: string[];
  // NOTE: true when the algorithm would show nothing for the current graph
  dimmed?: (info: GraphInfo | undefined) => boolean;
  dimmedReason?: Record<Lang, string>;
  inputs?: {
    field: NodeField;
    label: Record<Lang, string>;
    list?: boolean; // several node names, space separated
    numeric?: boolean; // a number instead of a node name
  }[];
  // NOTE: a row of chips that sets a settings field
  choice?: {
    field: "treeDpKind" | "secondMstKind";
    options: { value: TreeDpKind | SecondMstKind; label: Record<Lang, string> }[];
  };
}

const tr = (en: string, cn: string) => (_: boolean, lang: Lang) =>
  lang === "en" ? en : cn;

const suffix = (base: string, extra: string | undefined) =>
  extra === undefined ? base : `${base} · ${extra}`;

type Gate = Pick<AlgoEntry, "dimmed" | "dimmedReason">;

const NEEDS_TREE: Gate = {
  dimmed: (i) => i !== undefined && !i.hasTree,
  dimmedReason: {
    en: "Needs a tree component (connected, |E| = |V|-1, at least 2 nodes)",
    cn: "需要至少一个树连通块（连通、|E| = |V|-1、至少 2 个点）",
  },
};
const NEEDS_NODE: Gate = {
  dimmed: (i) => i !== undefined && i.nodeCount < 1,
  dimmedReason: { en: "Needs at least one node", cn: "至少需要一个点" },
};
const NEEDS_TWO_NODES: Gate = {
  dimmed: (i) => i !== undefined && i.nodeCount < 2,
  dimmedReason: { en: "Needs at least 2 nodes", cn: "至少需要 2 个点" },
};
const NEEDS_EDGE: Gate = {
  dimmed: (i) => i !== undefined && i.edgeCount < 1,
  dimmedReason: { en: "Needs at least one edge", cn: "至少需要一条边" },
};

const NEEDS_NUMERIC_EDGES: Gate = {
  dimmed: () => localStorage.getItem("isEdgeNumeric") !== "true",
  dimmedReason: {
    en: "Needs a numeric weight on every edge",
    cn: "需要每条边都有数值边权",
  },
};

const ROOT_INPUT: { field: NodeField; label: Record<Lang, string> } = {
  field: "treeRoot",
  label: { en: "Root", cn: "根" },
};

export const ALGOS: AlgoEntry[] = [
  // --- connectivity ---
  {
    group: "connectivity",
    settingsName: "showComponents",
    toggleId: "settingsComponents",
    applies: "both",
    name: (d, lang) =>
      d
        ? lang === "en"
          ? "Strongly Connected Components"
          : "强连通分量"
        : lang === "en"
          ? "Components"
          : "连通分量",
    title: (info, lang, d) =>
      info?.compCount === undefined
        ? undefined
        : suffix(
            d
              ? lang === "en"
                ? "Strongly Connected Components"
                : "强连通分量"
              : lang === "en"
                ? "Components"
                : "连通分量",
            String(info.compCount),
          ),
    info: (d) => (d ? "scc" : "components"),
    keywords: ["components", "scc", "connected", "kosaraju", "连通", "强连通"],
  },
  {
    group: "connectivity",
    settingsName: "showCondensation",
    toggleId: "settingsShowCondensation",
    applies: "directed",
    name: tr("SCC Condensation", "缩点"),
    title: (info, lang) =>
      info?.sccCount === undefined
        ? undefined
        : suffix(
            lang === "en" ? "SCC Condensation" : "缩点",
            `${info.sccCount} SCC`,
          ),
    info: () => "condensation",
    keywords: ["condensation", "scc", "tarjan", "dag", "缩点", "强连通"],
  },
  {
    group: "connectivity",
    settingsName: "showEBCC",
    toggleId: "settingsEBCC",
    applies: "undirected",
    name: tr("Edge-Biconnected Components", "边双联通分量"),
    info: () => "ebcc",
    keywords: ["ebcc", "2-edge", "biconnected", "边双"],
  },
  {
    group: "connectivity",
    settingsName: "showVBCC",
    toggleId: "settingsVBCC",
    applies: "undirected",
    name: tr("Vertex-Biconnected Components", "点双联通分量"),
    info: () => "vbcc",
    keywords: ["vbcc", "bcc", "biconnected", "block", "点双"],
  },
  {
    group: "connectivity",
    settingsName: "showBridges",
    toggleId: "settingsBridges",
    applies: "undirected",
    name: tr("Bridges and Cut Vertices", "割点和桥"),
    title: (info, lang) =>
      info?.bridgeCount === undefined || info.cutCount === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Bridges and Cut Vertices" : "割点和桥",
            lang === "en"
              ? `${info.bridgeCount} bridges, ${info.cutCount} cuts`
              : `${info.bridgeCount} 座桥, ${info.cutCount} 个割点`,
          ),
    info: () => "bridges",
    keywords: ["bridge", "cut vertex", "articulation", "tarjan", "割点", "桥"],
  },

  // --- paths & cycles ---
  {
    group: "paths",
    settingsName: "showShortestPaths",
    toggleId: "settingsShowShortestPaths",
    applies: "both",
    name: tr("Shortest Paths", "最短路"),
    title: (info, lang) => shortestPathTitle(info, lang),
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
      "最短路",
    ],
    inputs: [
      { field: "spSource", label: { en: "Source", cn: "起点" } },
      { field: "spTarget", label: { en: "Target", cn: "终点" } },
    ],
    ...NEEDS_NODE,
  },
  {
    group: "paths",
    settingsName: "showTopoSort",
    toggleId: "settingsShowTopoSort",
    applies: "directed",
    name: tr("Topological Sort", "拓扑排序"),
    title: (info, lang) => topoSortTitle(info, lang),
    info: () => "topoSort",
    keywords: ["topological", "topo", "kahn", "dag", "order", "拓扑"],
  },
  {
    group: "paths",
    settingsName: "showEuler",
    toggleId: "settingsShowEuler",
    applies: "both",
    name: tr("Euler Path / Circuit", "欧拉路径 / 回路"),
    title: (info, lang) => {
      if (info?.euler === undefined) return undefined;
      const words = {
        circuit: { en: "circuit", cn: "回路" },
        path: { en: "path", cn: "路径" },
        none: { en: "none", cn: "不存在" },
      };
      return suffix(
        lang === "en" ? "Euler Path / Circuit" : "欧拉路径 / 回路",
        words[info.euler][lang],
      );
    },
    info: () => "euler",
    keywords: ["euler", "eulerian", "hierholzer", "circuit", "tour", "欧拉"],
    ...NEEDS_EDGE,
  },
  {
    group: "paths",
    settingsName: "showDfsOrder",
    toggleId: "settingsShowDfsOrder",
    applies: "both",
    name: tr("DFS Order & Edge Types", "DFS 序与边分类"),
    title: (info, lang, d) => {
      const k = info?.dfsEdges;
      if (k === undefined) return undefined;
      const base = lang === "en" ? "DFS Order & Edge Types" : "DFS 序与边分类";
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
      "dfs序",
      "返祖",
    ],
    inputs: [{ field: "dfsRoot", label: { en: "Root", cn: "根" } }],
    ...NEEDS_NODE,
  },
  {
    group: "paths",
    settingsName: "showCycle",
    toggleId: "settingsShowCycle",
    applies: "both",
    name: tr("Shortest Cycle (Girth)", "最小环（围长）"),
    title: (info, lang) => {
      if (info?.girth === undefined) return undefined;
      const base = lang === "en" ? "Shortest Cycle" : "最小环";
      return info.girth === null
        ? suffix(base, lang === "en" ? "acyclic" : "无环")
        : suffix(base, `girth=${info.girth}`);
    },
    info: () => "girth",
    keywords: ["cycle", "girth", "loop", "最小环", "围长", "环"],
  },

  // --- flow & matching ---
  {
    group: "flow",
    settingsName: "showFlow",
    toggleId: "settingsShowFlow",
    applies: "both",
    name: tr("Max Flow / Min Cut", "最大流 / 最小割"),
    title: (info, lang) =>
      info?.maxFlow === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Max Flow / Min Cut" : "最大流 / 最小割",
            `flow=${info.maxFlow}`,
          ),
    info: () => "maxFlow",
    keywords: ["flow", "max flow", "min cut", "dinic", "network", "网络流", "最大流", "最小割"],
    inputs: [
      { field: "flowSource", label: { en: "Source", cn: "源点" } },
      { field: "flowSink", label: { en: "Sink", cn: "汇点" } },
    ],
    ...NEEDS_TWO_NODES,
  },
  {
    group: "flow",
    settingsName: "showMatching",
    toggleId: "settingsShowMatching",
    applies: "undirected",
    name: tr("Bipartite Matching", "二分图匹配"),
    title: (info, lang) => {
      const base = lang === "en" ? "Bipartite Matching" : "二分图匹配";
      if (info?.bipartite === false)
        return suffix(base, lang === "en" ? "not bipartite" : "非二分图");
      if (info?.matching === undefined) return undefined;
      return suffix(base, `|M|=${info.matching}`);
    },
    info: () => "matching",
    keywords: ["matching", "bipartite", "hopcroft", "karp", "kuhn", "匹配", "二分图"],
  },

  // --- trees ---
  {
    group: "trees",
    settingsName: "showMSTs",
    toggleId: "settingsShowMSTs",
    applies: "undirected",
    name: tr("Minimum Spanning Tree(s)", "最小生成树（森林）"),
    title: (info, lang) =>
      info?.mstWeight === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Minimum Spanning Tree(s)" : "最小生成树（森林）",
            `${lang === "en" ? "total" : "总权值"}=${formatNumber(info.mstWeight)}`,
          ),
    info: () => "mst",
    keywords: ["mst", "spanning", "kruskal", "prim", "最小生成树"],
    ...NEEDS_NUMERIC_EDGES,
  },
  {
    group: "trees",
    settingsName: "showSecondMST",
    toggleId: "settingsShowSecondMST",
    applies: "undirected",
    name: tr("Second Best MST", "次小生成树"),
    title: (info, lang) => {
      const base = lang === "en" ? "Second Best MST" : "次小生成树";
      if (info?.secondMst === undefined) return undefined;
      if (info.secondMst === null) {
        return suffix(base, lang === "en" ? "none" : "不存在");
      }
      const { weight, mstWeight } = info.secondMst;
      return suffix(
        base,
        `${lang === "en" ? "total" : "总权值"}=${formatNumber(weight)} (+${formatNumber(weight - mstWeight)})`,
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
      "次小生成树",
      "严格次小",
    ],
    choice: {
      field: "secondMstKind",
      options: [
        { value: "strict", label: { en: "Strict (>)", cn: "严格 (>)" } },
        { value: "nonstrict", label: { en: "Non-strict (≥)", cn: "非严格 (≥)" } },
      ],
    },
    ...NEEDS_NUMERIC_EDGES,
  },
  {
    group: "trees",
    settingsName: "showMSTQuery",
    toggleId: "settingsShowMSTQuery",
    applies: "undirected",
    name: tr("Interactive MST", "交互式最小生成树"),
    title: (info, lang) => {
      const base = lang === "en" ? "Interactive MST" : "交互式最小生成树";
      const q = info?.mstQuery;
      if (q === undefined) return undefined;
      if (q.status === "join") {
        return suffix(base, lang === "en" ? "joins trees" : "连接两棵树");
      }
      if (q.status === "loop") {
        return suffix(base, lang === "en" ? "self-loop" : "自环");
      }
      if (q.status === "keep") {
        return suffix(base, lang === "en" ? "unchanged" : "不变");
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
      "交互",
      "加边",
      "最小生成树",
    ],
    inputs: [
      { field: "mqU", label: { en: "Edge: u", cn: "边: u" } },
      { field: "mqV", label: { en: "Edge: v", cn: "边: v" } },
      { field: "mqW", label: { en: "Weight: w", cn: "权值: w" }, numeric: true },
    ],
    ...NEEDS_NUMERIC_EDGES,
  },
  {
    group: "trees",
    settingsName: "showTreeDiameter",
    toggleId: "settingsShowTreeDiameter",
    applies: "undirected",
    name: tr("Tree Diameter", "树的直径"),
    info: () => "treeDiameter",
    keywords: ["diameter", "center", "longest path", "直径", "中心"],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showTreeInfo",
    toggleId: "settingsShowTreeInfo",
    applies: "undirected",
    name: tr("Rooted Tree", "有根树"),
    info: () => "rootedTree",
    keywords: ["rooted", "depth", "subtree", "size", "lca", "ancestor", "深度", "子树", "祖先"],
    inputs: [
      { field: "treeRoot", label: { en: "Root", cn: "根" } },
      { field: "lcaU", label: { en: "LCA: u", cn: "LCA: u" } },
      { field: "lcaV", label: { en: "LCA: v", cn: "LCA: v" } },
    ],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showCentroid",
    toggleId: "settingsShowCentroid",
    applies: "undirected",
    name: tr("Tree Centroid", "树的重心"),
    info: () => "centroid",
    keywords: ["centroid", "重心"],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showHLD",
    toggleId: "settingsShowHLD",
    applies: "undirected",
    name: tr("Heavy-Light Decomposition", "树链剖分"),
    title: (info, lang) =>
      info?.hldChains === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Heavy-Light Decomposition" : "树链剖分",
            lang === "en" ? `${info.hldChains} chains` : `${info.hldChains} 条链`,
          ),
    info: () => "hld",
    keywords: ["hld", "heavy light", "heavy-light", "chain", "pos", "树链剖分", "重链", "轻重链"],
    inputs: [
      ROOT_INPUT,
      { field: "lcaU", label: { en: "Path: u", cn: "路径: u" } },
      { field: "lcaV", label: { en: "Path: v", cn: "路径: v" } },
    ],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showSack",
    toggleId: "settingsShowSack",
    applies: "undirected",
    name: tr("Sack (DSU on Tree)", "树上启发式合并"),
    title: (info, lang) =>
      info?.sackMoves === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Sack (DSU on Tree)" : "树上启发式合并",
            `Σmoves=${info.sackMoves[0]} (n·log₂n≈${info.sackMoves[1]})`,
          ),
    info: () => "sack",
    keywords: ["sack", "dsu on tree", "small to large", "small-to-large", "heavy child", "启发式合并", "dsu"],
    inputs: [ROOT_INPUT],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showCentroidDecomp",
    toggleId: "settingsShowCentroidDecomp",
    applies: "undirected",
    name: tr("Centroid Decomposition", "点分治"),
    title: (info, lang) =>
      info?.cdDepth === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Centroid Decomposition" : "点分治",
            `depth=${info.cdDepth}`,
          ),
    info: () => "centroidDecomp",
    keywords: ["centroid decomposition", "centroid tree", "divide and conquer", "点分治", "点分树"],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showVirtualTree",
    toggleId: "settingsShowVirtualTree",
    applies: "undirected",
    name: tr("Virtual Tree", "虚树"),
    title: (info, lang) =>
      info?.vtSize === undefined
        ? undefined
        : suffix(
            lang === "en" ? "Virtual Tree" : "虚树",
            lang === "en" ? `${info.vtSize} nodes` : `${info.vtSize} 个点`,
          ),
    info: () => "virtualTree",
    keywords: ["virtual tree", "auxiliary tree", "compressed tree", "虚树"],
    inputs: [
      ROOT_INPUT,
      { field: "vtNodes", label: { en: "Keys", cn: "关键点" }, list: true },
    ],
    ...NEEDS_TREE,
  },
  {
    group: "trees",
    settingsName: "showTreeDp",
    toggleId: "settingsShowTreeDp",
    applies: "undirected",
    name: tr("Tree DP", "树形 DP"),
    title: (info, lang) => {
      if (info?.treeDp === undefined) return undefined;
      const words = {
        mis: { en: "MIS", cn: "最大独立集" },
        cover: { en: "cover", cn: "最小点覆盖" },
        matching: { en: "matching", cn: "最大匹配" },
      };
      return suffix(
        lang === "en" ? "Tree DP" : "树形 DP",
        `${words[info.treeDp.kind][lang]}=${info.treeDp.value}`,
      );
    },
    info: () => "treeDp",
    keywords: ["tree dp", "independent set", "vertex cover", "matching", "mis", "树形dp", "独立集", "点覆盖", "匹配"],
    choice: {
      field: "treeDpKind",
      options: [
        { value: "mis", label: { en: "MIS", cn: "独立集" } },
        { value: "cover", label: { en: "Vertex cover", cn: "点覆盖" } },
        { value: "matching", label: { en: "Matching", cn: "匹配" } },
      ],
    },
    ...NEEDS_TREE,
  },
];

export function appliesTo(a: AlgoEntry, directed: boolean): boolean {
  return a.applies === "both" || (a.applies === "directed") === directed;
}

export function entryTitle(
  a: AlgoEntry,
  directed: boolean,
  info: GraphInfo | undefined,
  lang: Lang,
): string {
  return a.title?.(info, lang, directed) ?? a.name(directed, lang);
}

export function matchesQuery(a: AlgoEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  const hay = [
    a.name(false, "en"),
    a.name(true, "en"),
    a.name(false, "cn"),
    a.name(true, "cn"),
    ...a.keywords,
  ]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export { algoInfo };
