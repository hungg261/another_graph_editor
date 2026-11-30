export interface Graph {
  nodes: string[];
  adj: Map<string, string[]>;
  rev: Map<string, string[]>;
  edges: string[];
  // NOTE: self-loops "u u k" (k-th loop on u). They are only drawn and
  // exported; they are not in `adj` / `rev` / `edges`, so algorithms never
  // see them. Their weights live in `edgeLabels` under the same key.
  selfLoops: string[];
  edgeLabels: Map<string, string>;
  nodeLabels: Map<string, string>;
  nodeWeights: Map<string, number>; // from the Node weights box
  // NOTE: only graphs built from strings. Where each node should sit (grid
  // cells, like Grid Mode), and links that are drawn as dashed arrows but are
  // not edges (failure / suffix links).
  placement?: {
    pos: Map<string, [number, number]>;
    width: number;
    height: number;
  };
  auxLinks?: { u: string; v: string; kind: "fail" | "dict" | "suffix" | "conflict" }[];
}

export interface TestCase {
  /* NOTE: <<- Summary ->>
   * Each testcase encompasses two graphs internally, the first being
   * the graph parsed from the "edges" input format, and the second being
   * the graph parsed from the "parentChild" input format.
   *
   * Consider implementing an adjacency matrix input format in the future.
   */
  graphEdges: Graph;
  graphParChild: Graph;
  inputFormat: InputFormat;
}

export type TreeDpKind = "mis" | "cover" | "matching";
export type SecondMstKind = "strict" | "nonstrict";
export type MatchingKind = "max" | "maxWeight" | "minWeight";

// NOTE: "strings" = the edges are built from the Strings view (trie, ...)
export type EdgesMode = "list" | "matrix" | "strings";

export type TestCases = Map<number, TestCase>;

export interface Settings {
  drawMode: "move" | "node" | "pen" | "erase" | "text";
  expandedCanvas: boolean;
  markBorder: MarkBorder;
  markColor: number;
  settingsFormat: SettingsFormat;
  labelOffset: number;
  darkMode: boolean;
  nodeRadius: number;
  fontSize: number;
  nodeBorderWidthHalf: number;
  edgeBorderWidthHalf: number;
  edgeLength: number;
  edgeLabelSeparation: number;
  penThickness: number;
  penTransparency: number;
  eraserRadius: number;
  textSize: number;
  textBold: boolean;
  textItalic: boolean;
  textStrike: boolean;
  tension: number;
  nodeRepulsion: number;
  testCaseBoundingBoxes: boolean;
  showComponents: boolean;
  showEBCC: boolean;
  showVBCC: boolean;
  showBridges: boolean;
  showMSTs: boolean;
  showSecondMST: boolean;
  showMSTQuery: boolean;
  showShortestPaths: boolean;
  showTopoSort: boolean;
  showTreeDiameter: boolean;
  showTreeInfo: boolean;
  showEuler: boolean;
  showFlow: boolean;
  showMatching: boolean;
  showMinCostFlow: boolean;
  showKShortest: boolean;
  showDiff: boolean;
  showDfsOrder: boolean;
  showCycle: boolean;
  showCondensation: boolean;
  showCentroid: boolean;
  showHLD: boolean;
  showSack: boolean;
  showCentroidDecomp: boolean;
  showVirtualTree: boolean;
  showTreeDp: boolean;
  spSource: string;
  spTarget: string;
  treeRoot: string;
  lcaU: string;
  lcaV: string;
  flowSource: string;
  flowSink: string;
  mcfSource: string;
  mcfSink: string;
  ksSource: string;
  ksTarget: string;
  ksK: string; // how many paths (a number)
  // NOTE: the Checker's two testcases (tab ids); -1 = the first / second shown
  diffExpected: number;
  diffOutput: number;
  matchingKind: MatchingKind;
  dfsRoot: string;
  vtNodes: string; // key nodes of the virtual tree, space separated
  treeDpKind: TreeDpKind;
  secondMstKind: SecondMstKind;
  mqU: string;
  mqV: string;
  mqW: string; // weight of the hypothetical edge (a number)
  treeMode: boolean;
  bipartiteMode: boolean;
  gridMode: boolean;
  topoMode: boolean; // directed acyclic graphs: nodes in topological order
  relaxedMode: boolean; // layers / grid cells only pull softly
  lockMode: boolean;
  markedNodes: boolean;
  fixedMode: boolean;
  multiedgeMode: boolean;
  edgePhysics: boolean;
}

export interface ParsedGraph {
  status: "OK" | "BAD";
  graph?: Graph;
  line?: number; // 1-based input line of the first problem, when known
}

export type InputFormat = "edges" | "parentChild";
export type SettingsFormat = "algos" | "modes" | "appearance";

export const SettingsFormatList = ["algos", "modes", "appearance"];

export type ColorMap = Map<string, number>;

export type VBCCColorMap = Map<
  string,
  { edge: string | null; group: number }[]
>;
export type VBCCEdgeMap = Map<string, number>;
export type EBCCEdgeMap = Map<string, number[]>;

export type CutMap = Map<string, boolean>;

export type Layer = [number, number];

export type LayerMap = Map<string, Layer>;

export type BackedgeMap = Map<string, boolean>;
export type BridgeMap = Map<string, boolean>;

export type MSTMap = Map<string, boolean>;

// NOTE: "cycle" marks the edges of a cycle an algorithm points out;
// "alertDashed" is "alert" for something that is missing (the Checker)
export type EdgeHighlight =
  | "bold"
  | "dashed"
  | "cycle"
  | "accent"
  | "alert"
  | "alertDashed";

// NOTE: what the Checker found when it compared two testcases
export interface DiffInfo {
  expected: number; // tab ids
  output: number;
  iso: "yes" | "no" | "unknown";
  extraEdges: number; // in the output only
  missingEdges: number; // in the expected only
  weightMismatch: number;
  extraNodes: string[]; // names as shown on the canvas
  missingNodes: string[];
}

export interface TestCaseStats {
  id: number; // testcase number (tab order)
  n: number;
  m: number;
  minDeg: number; // undirected: degree; directed: in + out
  maxDeg: number;
  minIn: number;
  maxIn: number;
  minOut: number;
  maxOut: number;
  components: number; // weakly connected components
  selfLoops: number;
  multiEdges: number; // edges beyond the first between the same pair
  weightMin?: number;
  weightMax?: number;
  nodeWeightMin?: number;
  nodeWeightMax?: number;
  connected: boolean;
  tree: boolean;
  forest: boolean;
  dag: boolean;
  bipartite: boolean;
}

export interface GraphInfo {
  spAlgo: "BFS" | "0-1 BFS" | "Dijkstra" | "Bellman-Ford";
  isDAG: boolean;
  names: string[]; // visible node names, as displayed on the canvas
  hasTree: boolean; // some component is a tree with at least 2 nodes
  nodeCount: number; // visible nodes
  edgeCount: number; // visible edges
  edgesNumeric: boolean; // every edge has a numeric weight
  stats: TestCaseStats[];
  euler?: "circuit" | "path" | "none";
  maxFlow?: number;
  matching?: number;
  bipartite?: boolean;
  matchingGeneral?: boolean; // Edmonds' blossom was used (not bipartite)
  matchingWeight?: number; // total weight when a weighted kind ran
  matchingNote?: string; // why a weighted kind fell back to cardinality
  minCostFlow?: { flow: number; cost: number } | { error: string };
  kShortest?: { k: number; found: number; length?: number } | { error: string };
  diff?: DiffInfo | { error: string };
  girth?: number | null; // null: acyclic
  sccCount?: number;
  hldChains?: number; // chain segments on the queried path
  sackMoves?: [number, number]; // total moves, n log2 n
  cdDepth?: number;
  vtSize?: number;
  treeDp?: { kind: TreeDpKind; value: number };
  compCount?: number; // connected components, or SCCs when directed
  spDist?: string; // distance to the shortest-path target
  diameter?: number; // longest diameter among the tree components
  dfsEdges?: { back: number; forward: number; cross: number };
  mstWeight?: number; // total weight of the spanning forest
  // NOTE: null = no second best forest exists
  secondMst?: { weight: number; mstWeight: number } | null;
  mstQuery?: {
    status: "replace" | "keep" | "join" | "loop";
    oldWeight: number;
    newWeight: number;
  };
  bridgeCount?: number;
  cutCount?: number;
}

// NOTE: an edge that is not part of the graph, drawn only for illustration
export interface GhostEdge {
  u: string;
  v: string;
  label: string; // "" draws no label
  highlight: EdgeHighlight;
  faint?: boolean; // thinner line, for links that only annotate the graph
}

export interface AlgoOverlay {
  badges: Map<string, string[]>;
  // NOTE: nodes ringed in the alert colour (the Checker's extra / missing)
  nodeHighlights: Map<string, "alert">;
  edges: Map<string, EdgeHighlight>;
  ghostEdges: GhostEdge[];
  edgeTexts: Map<string, string>; // replaces the edge label when present
  info: Partial<GraphInfo>; // results shown in the settings panel
}

export type Position = [number, number];
export interface PositionMap {
  positions: Map<string, Position>;
  gridWidth: number;
  gridHeight: number;
}

export type MarkBorder = "single" | "double";

export type GraphKind =
  | "general"
  | "tree"
  | "binaryTree"
  | "path"
  | "star"
  | "cycle"
  | "complete"
  | "bipartite"
  | "dag"
  | "grid"
  | "functional";

export type RandomDirection = "undirected" | "directed" | "random";

export interface Randomizer {
  indexing: number;
  nodeCount: string; // the value, or the lower end when nodeRandom
  nodeCountMax: string; // upper end, used when nodeRandom
  nodeRandom: boolean; // pick n at random in [nodeCount, nodeCountMax]
  edgeCount: string;
  edgeCountMax: string;
  edgeRandom: boolean;
  connected: boolean;
  selfLoops: boolean; // allow self-loops (general graphs only)
  multiEdges: boolean; // allow repeated edges (general, DAG, bipartite)
  kind: GraphKind;
  direction: RandomDirection;
  shuffle: boolean; // randomly relabel the nodes (and shuffle edge order)
  hasEdgeLabel: boolean; // edge weights
  edgeLabelMin: string;
  edgeLabelMax: string;
  edgeLabelPerm: boolean; // a permutation of 1..m instead of a range
  hasNodeWeight: boolean;
  nodeWeightMin: string;
  nodeWeightMax: string;
  nodeWeightPerm: boolean; // a permutation of 1..n instead of a range
}
