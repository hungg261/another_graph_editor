import { AlgoOverlay, GraphInfo, PositionMap, TestCases } from "../types";
import { Settings } from "../types";
import {
  ColorMap,
  CutMap,
  GhostEdge,
  LayerMap,
  BackedgeMap,
  BridgeMap,
  MSTMap,
  EBCCEdgeMap,
  VBCCColorMap,
  VBCCEdgeMap,
} from "../types";

import { getTestCase, isNumeric, stripNode } from "./utils";

import { buildComponents } from "./graphComponents";
import { buildSCComponents } from "./graphComponents";

import { buildTreeLayers } from "./graphTreeLayers";
import { buildBipartite } from "./graphBipartite";
import { buildGraphGrid } from "./graphGrid";

import { buildBridges, buildCuts } from "./graphBridges";

import { buildEBCC } from "./graphEBCC";
import { buildVBCC } from "./graphVBCC";

import { buildMSTs } from "./graphMSTs";
import { buildInteractiveMST, buildSecondBestMST } from "./graphMSTExchange";

import {
  buildArcGraph,
  displayName,
  newOverlay,
  resolveNode,
  weakComponents,
} from "./graphAlgoUtils";
import {
  buildShortestPaths,
  detectShortestPathAlgo,
} from "./graphShortestPaths";
import { buildTopoSort, isDAG, topoOrder } from "./graphTopoSort";
import { topoLayout } from "./graphTopoLayout";
import {
  buildCentroids,
  buildTreeDiameters,
  buildTreeInfo,
  treeComponents,
} from "./graphTrees";
import { buildEuler } from "./graphEuler";
import { buildMaxFlow } from "./graphFlow";
import { buildKShortest } from "./graphKShortest";
import { buildMatching } from "./graphMatching";
import { buildMinCostFlow } from "./graphMinCostFlow";
import { buildDfsOrder } from "./graphDfs";
import { buildGirth } from "./graphCycle";
import { buildDiff } from "./graphDiffOverlay";
import { buildCondensation, stronglyConnected } from "./graphCondensation";
import { buildStats } from "./graphStats";
import {
  buildCentroidDecomposition,
  buildHLD,
  buildSack,
  buildVirtualTree,
} from "./graphTreeTricks";
import { buildTreeDp } from "./graphTreeDp";

import { drawLine, drawArrow, drawBridge, drawEdgeLabel } from "./drawingTools";
import { drawSelfLoop } from "./drawingTools";
import { drawCircle, drawHexagon, drawOctagon } from "./drawingTools";
import { GraphRenderer } from "./drawingTools";

import { FILL_PALETTE_LIGHT } from "./palettes";
import { FILL_PALETTE_DARK } from "./palettes";
import {
  Bounds,
  buildTestCaseBoundingBoxes,
  freeSpawnRegion,
} from "./testCaseBoundingBoxes";

import { getIdealCurvature } from "./utils";
import { HistoryEntry, combineEntries, pushHistory } from "./history";
import { Size, fitCloud } from "./layoutScale";
import { clearTexts, textsEntry } from "./textStore";

interface Vector2D {
  x: number;
  y: number;
}

export class Node {
  pos: Vector2D;
  vel: Vector2D = { x: 0, y: 0 };
  markColor: number | undefined;
  selected: boolean;
  constructor(x: number, y: number) {
    this.pos = {
      x,
      y,
    };
    this.selected = false;
  }
  inBounds(): boolean {
    const x = this.pos.x;
    const y = this.pos.y;
    const xOk = x >= nodeRadius && x + nodeRadius <= canvasWidth;
    const yOk = y >= nodeRadius && y + nodeRadius <= canvasHeight;
    return xOk && yOk;
  }
  resetPos(): void {
    this.pos = {
      x: clamp(this.pos.x, nodeRadius, canvasWidth - nodeRadius),
      y: clamp(this.pos.y, nodeRadius, canvasHeight - nodeRadius),
    };
  }
}

function generateRandomCoords(): Vector2D {
  let x = (Math.random() * canvasWidth) / 2 + canvasWidth / 4;
  let y = (Math.random() * canvasHeight) / 2 + canvasHeight / 4;

  let xFailCnt = 0;
  let yFailCnt = 0;

  while (x <= nodeRadius || x >= canvasWidth - nodeRadius) {
    x = (Math.random() * canvasWidth) / 2 + canvasWidth / 4;
    xFailCnt++;
    if (xFailCnt === 10) {
      break;
    }
  }

  while (y <= nodeRadius || y >= canvasHeight - nodeRadius) {
    y = (Math.random() * canvasHeight) / 2 + canvasHeight / 4;
    yFailCnt++;
    if (yFailCnt === 10) {
      break;
    }
  }

  return { x, y };
}

function isInteger(val: string) {
  return parseInt(val, 10).toString() === val;
}

function clamp(val: number, low: number, high: number) {
  return Math.max(low, Math.min(val, high));
}

export function euclidDist(u: Vector2D, v: Vector2D): number {
  return Math.hypot(u.x - v.x, u.y - v.y);
}

const FPS = 90;

const STROKE_COLOR_LIGHT = "hsl(0, 0%, 10%)";
const TEXT_COLOR_LIGHT = "hsl(0, 0%, 10%)";
const EDGE_COLOR_LIGHT = "hsl(0, 0%, 10%)";
const EDGE_LABEL_LIGHT = "hsl(30, 50%, 40%)";
const NODE_LABEL_LIGHT = "hsl(30, 80%, 50%)";
const NODE_LABEL_OUTLINE_LIGHT = "hsl(10, 2%, 70%)";

const STROKE_COLOR_DARK = "hsl(0, 0%, 98%)";
const TEXT_COLOR_DARK = "hsl(0, 0%, 98%)";
const EDGE_COLOR_DARK = "hsl(0, 0%, 98%)";
const EDGE_LABEL_DARK = "hsl(30, 70%, 60%)";
const NODE_LABEL_DARK = "hsl(30, 100%, 50%)";
const NODE_LABEL_OUTLINE_DARK = "hsl(10, 2%, 30%)";

const ALGO_ACCENT_LIGHT = "hsl(210, 85%, 45%)";
const ALGO_ACCENT_DARK = "hsl(200, 90%, 62%)";
const ALGO_ALERT_LIGHT = "hsl(0, 75%, 48%)";
const ALGO_ALERT_DARK = "hsl(0, 85%, 65%)";
// NOTE: slate with a slight tint, close to the heavy black of MST edges
const ALGO_CYCLE_LIGHT = "hsl(215, 30%, 28%)";
const ALGO_CYCLE_DARK = "hsl(215, 25%, 78%)";

const TEXT_Y_OFFSET = 1;

const NODE_FRICTION = 0.05;
const RELAXED_PULL = 0.04; // strength of the layout pull in Relaxed Layout

// NOTE: tells the app when the user keeps dragging nodes that the rigid
// layout pulls back, so it can offer Relaxed Layout
let snapBacks = 0;
function watchSnapBack(u: string | undefined, heldMS: number): void {
  if (u === undefined || heldMS <= 200) return;
  if (settings.relaxedMode || settings.lockMode) return;
  if (layerMap === undefined && positionMap === undefined && !placement) return;
  const released = nodeMap.get(u)?.pos;
  if (released === undefined) return;
  const from = { x: released.x, y: released.y };
  setTimeout(() => {
    const now = nodeMap.get(u)?.pos;
    if (now === undefined) return;
    if (Math.hypot(now.x - from.x, now.y - from.y) < 25) return;
    snapBacks++;
    if (snapBacks === 2) window.dispatchEvent(new Event("layouthint"));
  }, 900);
}

const CANVAS_FIELD_DIST = 50;

const FILL_COLORS_LIGHT = [
  "#8bc963",
  "#dd7878",
  "#6293f0",
  "#c663e6",
  "#dfae6d",
  "#5dd2f7",
  "#90c06b",
  "#d173a0",
  "#cfce7d",
  "#b3a3fe",
  "#dc9a68",
  "#edd878",
  "#4aa0e3",
  "#afce7d",
  "#7885fc",
  "#37c2c9",
  "#ff9e6d",
  "#ea76cb",
  "#c9c565",
  "#a073f4",
];

const FILL_COLORS_DARK = [
  "#5a803a",
  "#8a3a3a",
  "#4d70a3",
  "#7a44a6",
  "#87673e",
  "#398fa9",
  "#627845",
  "#844569",
  "#797845",
  "#6e6096",
  "#845741",
  "#817841",
  "#396894",
  "#687e4d",
  "#5966a9",
  "#298083",
  "#906041",
  "#884373",
  "#787443",
  "#6b5795",
];

const FILL_COLORS_LENGTH = 20;

let saveMS = performance.now();

// NOTE: set by animateGraph, used by the "Clear ALL Annotations" button
let annotationClear: (() => void) | undefined = undefined;
export function clearAnnotations(): void {
  annotationClear?.();
}

let prevMS = performance.now();
let latestColorChangeMS = performance.now();

let nodeRadius = 16;
let nodeBorderWidthHalf = 1;
let edgeBorderWidthHalf = 1;

let nodeLabelColor = NODE_LABEL_LIGHT;
let nodeLabelOutlineColor = NODE_LABEL_OUTLINE_LIGHT;

let strokeColor = STROKE_COLOR_LIGHT;
let textColor = TEXT_COLOR_LIGHT;

let edgeColor = EDGE_COLOR_LIGHT;
let edgeLabelColor = EDGE_LABEL_LIGHT;

let fillColors = FILL_COLORS_LIGHT;

let algoAccentColor = ALGO_ACCENT_LIGHT;
let algoAlertColor = ALGO_ALERT_LIGHT;
let algoCycleColor = ALGO_CYCLE_LIGHT;

let mainCanvasEl: HTMLCanvasElement | undefined = undefined;
let canvasWidth: number;
let canvasHeight: number;

let mousePos: Vector2D = { x: 0, y: 0 };

let oldDirected = false;
let directed = false;

let inAnnotation = false;
let toAnnotate = 0;

let annotationSecondLastPos: Vector2D = { x: 0, y: 0 };
let annotationLastPos: Vector2D = { x: 0, y: 0 };

let inErase = false;

let rainbowHue = 0;

let settings: Settings = {
  drawMode: "move",
  expandedCanvas: false,
  markBorder: "double",
  markColor: 1,
  settingsFormat: "modes",
  labelOffset: 0,
  darkMode: true,
  nodeRadius: 15,
  fontSize: 15,
  nodeBorderWidthHalf: 15,
  edgeBorderWidthHalf: 15,
  edgeLength: 10,
  edgeLabelSeparation: 10,
  penThickness: 1,
  penTransparency: 0,
  eraserRadius: 20,
  textSize: 20,
  textBold: false,
  textItalic: false,
  textStrike: false,
  tension: 1.6,
  nodeRepulsion: 0.0,
  testCaseBoundingBoxes: true,
  showComponents: false,
  showEBCC: false,
  showVBCC: false,
  showBridges: false,
  showMSTs: false,
  showSecondMST: false,
  showMSTQuery: false,
  showShortestPaths: false,
  showTopoSort: false,
  showTreeDiameter: false,
  showTreeInfo: false,
  showEuler: false,
  showFlow: false,
  showMatching: false,
  showMinCostFlow: false,
  showKShortest: false,
  showDiff: false,
  showDfsOrder: false,
  showCycle: false,
  showCondensation: false,
  showCentroid: false,
  showHLD: false,
  showSack: false,
  showCentroidDecomp: false,
  showVirtualTree: false,
  showTreeDp: false,
  spSource: "",
  spTarget: "",
  treeRoot: "",
  lcaU: "",
  lcaV: "",
  flowSource: "",
  flowSink: "",
  mcfSource: "",
  mcfSink: "",
  ksSource: "",
  ksTarget: "",
  ksK: "3",
  diffExpected: -1,
  diffOutput: -1,
  matchingKind: "max",
  dfsRoot: "",
  vtNodes: "",
  treeDpKind: "mis",
  secondMstKind: "strict",
  mqU: "",
  mqV: "",
  mqW: "",
  treeMode: false,
  bipartiteMode: false,
  gridMode: false,
  topoMode: false,
  relaxedMode: false,
  markedNodes: false,
  lockMode: false,
  fixedMode: false,
  multiedgeMode: true,
  edgePhysics: true,
};

let lastDeletedNodePos: Vector2D = { x: -1, y: -1 };

let nodes: string[] = [];
let nodesToConceal = new Set<string>();
let nodeMap = new Map<string, Node>();
let testCaseMap = new Map<number, number>();

let nodeDist: number = 40;

let nodeLabels = new Map<string, string>();
let nodeWeightMap = new Map<string, number>(); // from the Node weights box

let labelOffset = 0;

let draggedNodes: string[] = [];
let coloredEdge: string | undefined = undefined;
let prevColoredEdgeMS = 0;

let edges: string[] = [];
let selfLoops: string[] = []; // "u u k"; drawn only, algorithms never see them
let edgeMap = new Map<string, number | undefined>();
let edgeToPos = new Map<string, number>();
let edgeLabels = new Map<string, string>();

let ebccEdgeMap: EBCCEdgeMap | undefined = undefined;
let vbccColorMap: VBCCColorMap | undefined = undefined;
let vbccEdgeMap: VBCCEdgeMap | undefined = undefined;

let adj = new Map<string, string[]>();
let rev = new Map<string, string[]>();

let adjSet = new Map<string, Set<string>>(); // PERF: used to compute `isEdge`
let fullAdjSet = new Map<string, Set<string>>();

let edgeCurvatureMap = new Map<string, number>();

let colorMap: ColorMap | undefined = undefined;
let layerMap: LayerMap | undefined = undefined;
// NOTE: graphs built from strings bring their own places and dashed links
let placement: PositionMap | undefined = undefined;
let auxGhosts: GhostEdge[] = [];

// NOTE: canvas position of a grid cell. The step shrinks to keep layoutPad
// free on every side, and the grid is centred in the canvas.
function cellTarget(grid: PositionMap, cell: [number, number]): Vector2D {
  const layoutPad = getLayoutPad();
  const cellSide = (nodeDist * 4) / 5;
  const stepFor = (cells: number, size: number): number =>
    cells > 1
      ? Math.min(cellSide, Math.max(0, size - 2 * layoutPad) / (cells - 1))
      : 0;
  const xSize = stepFor(grid.gridWidth, canvasWidth);
  const ySize = stepFor(grid.gridHeight, canvasHeight);
  const xOff = (canvasWidth - (grid.gridWidth - 1) * xSize) / 2;
  const yOff = (canvasHeight - (grid.gridHeight - 1) * ySize) / 2;
  return { x: cell[0] * xSize + xOff, y: cell[1] * ySize + yOff };
}

let backedgeMap: BackedgeMap | undefined = undefined;

let mstMap: MSTMap | undefined = undefined;

let cutMap: CutMap | undefined = undefined;
let bridgeMap: BridgeMap | undefined = undefined;

let positionMap: PositionMap | undefined = undefined;

let algoOverlay: AlgoOverlay | undefined = undefined;
let markOrder: string[] = []; // NOTE: marked nodes, in the order they were marked
let testCaseBoundingBoxes: Map<number, Bounds> | undefined = undefined;

function updateNodes(graphNodes: string[]): void {
  let deletedNodes: string[] = [];

  for (const u of nodes) {
    if (!graphNodes.includes(u)) {
      deletedNodes.push(u);
    }
  }

  nodes = nodes.filter((u) => !deletedNodes.includes(u));

  for (const u of deletedNodes) {
    lastDeletedNodePos = nodeMap.get(u)!.pos;
    nodeMap.delete(u);
  }

  // NOTE: boxes of the testcases already on screen, so the nodes of a brand
  // new testcase can appear beside them instead of on top
  const existingBoxes = new Map<number, Bounds>();
  for (const u of nodes) {
    if (nodesToConceal.has(u)) continue;
    const p = nodeMap.get(u)?.pos;
    if (p === undefined) continue;
    const tc = getTestCase(u);
    const b = existingBoxes.get(tc);
    if (b === undefined) {
      existingBoxes.set(tc, { xMin: p.x, xMax: p.x, yMin: p.y, yMax: p.y });
    } else {
      b.xMin = Math.min(b.xMin, p.x);
      b.xMax = Math.max(b.xMax, p.x);
      b.yMin = Math.min(b.yMin, p.y);
      b.yMax = Math.max(b.yMax, p.y);
    }
  }
  const spawnRegions = new Map<number, Bounds>();
  const spawnCoords = (u: string): Vector2D | undefined => {
    const tc = getTestCase(u);
    if (existingBoxes.has(tc) || existingBoxes.size === 0) return undefined;
    let r = spawnRegions.get(tc);
    if (r === undefined) {
      r = freeSpawnRegion(
        [...existingBoxes.values()],
        canvasWidth,
        canvasHeight,
        nodeRadius + casePad(),
      );
      spawnRegions.set(tc, r);
    }
    return {
      x: r.xMin + Math.random() * (r.xMax - r.xMin),
      y: r.yMin + Math.random() * (r.yMax - r.yMin),
    };
  };

  for (let i = 0; i < graphNodes.length; i++) {
    const u = graphNodes[i];

    if (!nodes.includes(u)) {
      let coords = spawnCoords(u) ?? generateRandomCoords();

      if (lastDeletedNodePos.x !== -1) {
        coords = lastDeletedNodePos;
        lastDeletedNodePos = { x: -1, y: -1 };
      }

      const cell = placement?.positions.get(u);
      if (cell !== undefined) coords = cellTarget(placement!, cell);

      const saved = pendingLayout?.nodes[u];
      if (saved !== undefined) coords = { x: saved.x, y: saved.y };

      nodes.push(u);

      const node = new Node(coords.x, coords.y);
      if (saved !== undefined) {
        node.markColor = saved.c;
        node.selected = saved.s === true;
        delete pendingLayout!.nodes[u];
      }
      nodeMap.set(u, node);
    }
  }

  nodes = graphNodes;

  // NOTE: restored marked nodes keep the order they were marked in
  if (pendingLayout !== undefined && pendingLayout.markOrder.length) {
    const restored = pendingLayout.markOrder.filter(
      (u) => nodeMap.get(u)?.selected === true,
    );
    if (restored.length) {
      markOrder = [
        ...restored,
        ...markOrder.filter((u) => !restored.includes(u)),
      ];
      pendingLayout.markOrder = pendingLayout.markOrder.filter(
        (u) => !restored.includes(u),
      );
    }
  }
}

/* NOTE: <<- Session layout ->>
 * A full-session share stores node positions / paint / marks and edge paint.
 * `setPendingLayout` queues them; nodes and edges pick their entry up when
 * they are created by the next parses. Keys are padded node ids.
 */
export interface NodeLayout {
  x: number;
  y: number;
  c?: number;
  s?: boolean;
}

export interface GraphLayout {
  nodes: Record<string, NodeLayout>;
  edges: Record<string, number>;
  markOrder: string[];
}

let pendingLayout: GraphLayout | undefined = undefined;

export function getCanvasSize(): Size | undefined {
  return Number.isFinite(canvasWidth) && Number.isFinite(canvasHeight)
    ? { w: canvasWidth, h: canvasHeight }
    : undefined;
}

export function setPendingLayout(layout: GraphLayout): void {
  // NOTE: positions saved on a bigger canvas would land off screen here, so
  // the whole graph is shrunk and centred to fit when it does not already
  const size = getCanvasSize();
  if (size !== undefined) {
    const keys = Object.keys(layout.nodes);
    const fitted = fitCloud(
      keys.map((k) => ({ x: layout.nodes[k].x, y: layout.nodes[k].y })),
      size,
      nodeRadius + 8,
    );
    keys.forEach((k, i) => {
      layout.nodes[k] = { ...layout.nodes[k], x: fitted[i].x, y: fitted[i].y };
    });
  }
  pendingLayout = layout;
  // NOTE: drop leftovers so later, unrelated nodes don't inherit them
  setTimeout(() => {
    if (pendingLayout === layout) pendingLayout = undefined;
  }, 3000);
}

export function getGraphLayout(): GraphLayout {
  const layout: GraphLayout = { nodes: {}, edges: {}, markOrder: [] };
  for (const u of nodes) {
    // NOTE: hidden testcases are kept (their nodes are only concealed)
    const node = nodeMap.get(u);
    if (node === undefined) continue;
    const entry: NodeLayout = {
      x: Math.round(node.pos.x * 10) / 10,
      y: Math.round(node.pos.y * 10) / 10,
    };
    if (node.markColor !== undefined) entry.c = node.markColor;
    if (node.selected) entry.s = true;
    layout.nodes[u] = entry;
  }
  edgeMap.forEach((c, e) => {
    if (c !== undefined && (edges.includes(e) || selfLoops.includes(e))) {
      layout.edges[e] = c;
    }
  });
  layout.markOrder = markOrder.filter((u) => nodeMap.get(u)?.selected);
  return layout;
}

function updateEdges(graphEdges: string[], graphLoops: string[]): void {
  edges = graphEdges;
  selfLoops = graphLoops;
  edgeToPos.clear();

  for (const e of edges) {
    const [u, v, rStr] = e.split(" ");
    const eBase = [u, v].join(" ");
    const rNum = parseInt(rStr);
    if (edgeToPos.get(eBase) === undefined) {
      edgeToPos.set(eBase, rNum);
    } else {
      edgeToPos.set(eBase, Math.max(rNum, edgeToPos.get(eBase)!));
    }
  }

  const alive = new Set<string>([...edges, ...selfLoops]);
  edgeMap.forEach((_, e) => {
    if (!alive.has(e)) {
      edgeMap.delete(e);
    }
  });

  if (pendingLayout !== undefined) {
    for (const e of alive) {
      const c = pendingLayout.edges[e];
      if (c !== undefined) {
        edgeMap.set(e, c);
        delete pendingLayout.edges[e];
      }
    }
  }
}

// NOTE: free space kept around auto-layouts (Grid / Tree), enough for a
// curved edge and its label above the first row
function getLayoutPad(): number {
  return Math.max(CANVAS_FIELD_DIST, nodeRadius + 2 * settings.fontSize + 8);
}

// NOTE: gap between a testcase's nodes and its dashed frame
function casePad(): number {
  return settings.fontSize + 16;
}

// NOTE: with several testcases on screen, keeps their dashed frames apart and
// inside the canvas. It works on positions with a small cap per frame, so
// nothing builds up: a velocity push used to pile up against the walls and
// could throw whole graphs off screen.
function separateTestCases(): void {
  // NOTE: the grid already gives every node its own cell
  if (positionMap !== undefined) return;
  const boxes = buildTestCaseBoundingBoxes(nodeMap, nodesToConceal);
  if (boxes === undefined) return;

  const m = nodeRadius + casePad();
  const MAX_STEP = 3; // px per frame, between two overlapping frames
  const IN_STEP = 4; // px per frame, back into the canvas
  const xOnly = layerMap !== undefined; // NOTE: tree layers own the y axis

  // NOTE: a testcase being dragged, or holding a fixed node, does not move
  const frozen = new Set<number>();
  for (const u of nodes) {
    if (nodesToConceal.has(u)) continue;
    if (
      draggedNodes.includes(u) ||
      (nodeMap.get(u)!.selected && settings.fixedMode)
    ) {
      frozen.add(getTestCase(u));
    }
  }

  const shift = new Map<number, Vector2D>();
  const move = (id: number, dx: number, dy: number) => {
    if (frozen.has(id)) return;
    const cur = shift.get(id) ?? { x: 0, y: 0 };
    shift.set(id, { x: cur.x + dx, y: xOnly ? 0 : cur.y + dy });
  };

  const ids = [...boxes.keys()];

  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = boxes.get(ids[i])!;
      const b = boxes.get(ids[j])!;
      const ox = Math.min(a.xMax, b.xMax) - Math.max(a.xMin, b.xMin) + 2 * m;
      const oy = Math.min(a.yMax, b.yMax) - Math.max(a.yMin, b.yMin) + 2 * m;
      if (ox <= 0 || oy <= 0) continue;

      const wa = frozen.has(ids[i]) ? 0 : frozen.has(ids[j]) ? 1 : 0.5;
      const wb = frozen.has(ids[j]) ? 0 : frozen.has(ids[i]) ? 1 : 0.5;

      // NOTE: separate along the axis with the smaller overlap
      if (xOnly || ox <= oy) {
        const d = Math.min(ox * 0.1, MAX_STEP);
        const s = b.xMin + b.xMax >= a.xMin + a.xMax ? 1 : -1;
        move(ids[i], -s * d * wa, 0);
        move(ids[j], s * d * wb, 0);
      } else {
        const d = Math.min(oy * 0.1, MAX_STEP);
        const s = b.yMin + b.yMax >= a.yMin + a.yMax ? 1 : -1;
        move(ids[i], 0, -s * d * wa);
        move(ids[j], 0, s * d * wb);
      }
    }
  }

  // NOTE: bring a frame that sticks out back in (or center it if it is
  // bigger than the canvas)
  const inward = (lo: number, hi: number, size: number): number => {
    if (hi - lo + 2 * m >= size) return clamp(size / 2 - (lo + hi) / 2, -IN_STEP, IN_STEP);
    if (lo - m < 0) return Math.min(m - lo, IN_STEP);
    if (hi + m > size) return -Math.min(hi + m - size, IN_STEP);
    return 0;
  };
  for (const id of ids) {
    const b = boxes.get(id)!;
    move(id, inward(b.xMin, b.xMax, canvasWidth), inward(b.yMin, b.yMax, canvasHeight));
  }

  for (const u of nodes) {
    const s = shift.get(getTestCase(u));
    if (s === undefined || (s.x === 0 && s.y === 0)) continue;
    const node = nodeMap.get(u)!;
    node.pos = {
      x: clamp(node.pos.x + s.x, nodeRadius, canvasWidth - nodeRadius),
      y: clamp(node.pos.y + s.y, nodeRadius, canvasHeight - nodeRadius),
    };
  }
}

function updateVelocities() {
  const layoutPad = getLayoutPad();
  const bucketSize = Math.sqrt(
    (canvasWidth * canvasHeight) / Math.max(nodes.length, 1),
  );
  const buckets = new Map<number, Set<string>>();
  for (const node of nodes) {
    const bucketX = Math.floor(nodeMap.get(node)!.pos.x / bucketSize);
    const bucketY = Math.floor(nodeMap.get(node)!.pos.y / bucketSize);
    const bucketInd = bucketX * 1000000 + bucketY;
    if (!buckets.has(bucketInd)) {
      buckets.set(bucketInd, new Set<string>());
    }
    buckets.get(bucketInd)!.add(node);
  }
  const nodesToCheck = new Map<string, Set<string>>();
  for (const node of nodes) {
    nodesToCheck.set(node, new Set<string>());
  }
  for (const node of nodes) {
    const i = Math.floor(nodeMap.get(node)!.pos.x / bucketSize);
    const j = Math.floor(nodeMap.get(node)!.pos.y / bucketSize);
    const curNodes = nodesToCheck.get(node)!;
    for (let dist = 0; dist <= 5 && curNodes.size < 50; ++dist) {
      for (let di = -dist; di <= dist; ++di) {
        const djabs = dist - Math.abs(di);
        for (const dj of [-djabs, djabs]) {
          const bucket = buckets.get((i + di) * 1000000 + j + dj);
          if (bucket === undefined) {
            continue;
          }
          for (const v of bucket) {
            if (v !== node) {
              curNodes.add(v);
            }
          }
        }
      }
    }
    for (const v of fullAdjSet.get(node)!) {
      curNodes.add(v);
    }
  }

  for (const u of nodes) {
    if (nodesToConceal.has(u)) continue;
    if (nodeMap.get(u)!.selected && settings.fixedMode) continue;

    const uPos = nodeMap.get(u)!.pos;

    for (const v of nodesToCheck.get(u)!) {
      if (nodesToConceal.has(v)) continue;
      const vPos = nodeMap.get(v)!.pos;

      const dist = Math.max(euclidDist(uPos, vPos), 10);

      let aMag = 150_000 / (2 * Math.pow(dist, 4.5 - settings.nodeRepulsion));

      const isEdge = adjSet.get(u)!.has(v) || adjSet.get(v)!.has(u);

      if (isEdge) {
        aMag = Math.pow(Math.abs(dist - nodeDist), settings.tension) / 100_000;
        if (dist >= nodeDist) {
          aMag *= -1;
        }
      }

      const ax = vPos.x - uPos.x;
      const ay = vPos.y - uPos.y;

      const uVel = nodeMap.get(u)!.vel;

      nodeMap.get(u)!.vel = {
        x: clamp((uVel.x - aMag * ax) * (1 - NODE_FRICTION), -100, 100),
        y: clamp((uVel.y - aMag * ay) * (1 - NODE_FRICTION), -100, 100),
      };
    }

    const axSign = canvasWidth / 2 - uPos.x >= 0 ? 1 : -1;
    const aySign = canvasHeight / 2 - uPos.y >= 0 ? 1 : -1;

    let axB = 0;
    let ayB = 0;

    if (Math.min(uPos.x, canvasWidth - uPos.x) <= CANVAS_FIELD_DIST) {
      axB = Math.pow(canvasWidth / 2 - uPos.x, 2) * axSign;
      axB /= 500_000;
    }

    if (Math.min(uPos.y, canvasHeight - uPos.y) <= CANVAS_FIELD_DIST) {
      ayB = Math.pow(canvasHeight / 2 - uPos.y, 2) * aySign;
      ayB /= 500_000;
    }

    nodeMap.get(u)!.vel = {
      x: clamp((nodeMap.get(u)!.vel.x + axB) * (1 - NODE_FRICTION), -100, 100),
      y: clamp((nodeMap.get(u)!.vel.y + ayB) * (1 - NODE_FRICTION), -100, 100),
    };

    // NOTE: a node without a layer (another testcase's) moves freely
    const layer = layerMap?.get(u);
    const grid = positionMap ?? placement;
    const cell = grid?.positions.get(u);
    // NOTE: Relaxed Layout: layers and cells only pull softly, so nodes can be
    // dragged away and stay roughly where they are put
    const pull = settings.relaxedMode ? RELAXED_PULL : 1;
    if (layer !== undefined) {
      if (!settings.relaxedMode) {
        nodeMap.get(u)!.vel = {
          x: nodeMap.get(u)!.vel.x,
          y: 0,
        };
      }
      const depth = layer[0];
      const maxDepth = layer[1];

      let layerHeight = (nodeDist * 4) / 5;

      if (maxDepth * layerHeight >= canvasHeight - 2 * layoutPad) {
        layerHeight = (canvasHeight - 2 * layoutPad) / maxDepth;
      }

      const yTarget = layoutPad + (depth - 0.5) * layerHeight;
      const y = nodeMap.get(u)!.pos.y;

      let ay = (Math.pow(Math.abs(y - yTarget), 1.75) / 100) * pull;

      if (y > yTarget) {
        ay *= -1;
      }

      nodeMap.get(u)!.vel = {
        x: nodeMap.get(u)!.vel.x,
        y: clamp((nodeMap.get(u)!.vel.y + ay) * (1 - NODE_FRICTION), -100, 100),
      };
    } else if (cell !== undefined) {
      // NOTE: a node without a cell (another testcase's) moves freely
      const { x: xTarget, y: yTarget } = cellTarget(grid!, cell);

      const x = nodeMap.get(u)!.pos.x;
      const y = nodeMap.get(u)!.pos.y;

      let ax = (Math.pow(Math.abs(x - xTarget), 1.75) / 100) * pull;
      if (x > xTarget) {
        ax *= -1;
      }
      let ay = (Math.pow(Math.abs(y - yTarget), 1.75) / 100) * pull;
      if (y > yTarget) {
        ay *= -1;
      }

      nodeMap.get(u)!.vel = {
        x: clamp((nodeMap.get(u)!.vel.x + ax) * (1 - NODE_FRICTION), -100, 100),
        y: clamp((nodeMap.get(u)!.vel.y + ay) * (1 - NODE_FRICTION), -100, 100),
      };
    }

    const uVel = nodeMap.get(u)!.vel;

    nodeMap.get(u)!.pos = {
      x: uPos.x + uVel.x,
      y: uPos.y + uVel.y,
    };
  }

  separateTestCases();
}

function buildSettings(): void {
  if (settings.darkMode) {
    strokeColor = STROKE_COLOR_DARK;
    textColor = TEXT_COLOR_DARK;
    fillColors = FILL_COLORS_DARK;
    edgeColor = EDGE_COLOR_DARK;
    nodeLabelColor = NODE_LABEL_DARK;
    nodeLabelOutlineColor = NODE_LABEL_OUTLINE_DARK;
    edgeLabelColor = EDGE_LABEL_DARK;
    algoAccentColor = ALGO_ACCENT_DARK;
    algoAlertColor = ALGO_ALERT_DARK;
    algoCycleColor = ALGO_CYCLE_DARK;
  } else {
    strokeColor = STROKE_COLOR_LIGHT;
    textColor = TEXT_COLOR_LIGHT;
    fillColors = FILL_COLORS_LIGHT;
    edgeColor = EDGE_COLOR_LIGHT;
    nodeLabelColor = NODE_LABEL_LIGHT;
    nodeLabelOutlineColor = NODE_LABEL_OUTLINE_LIGHT;
    edgeLabelColor = EDGE_LABEL_LIGHT;
    algoAccentColor = ALGO_ACCENT_LIGHT;
    algoAlertColor = ALGO_ALERT_LIGHT;
    algoCycleColor = ALGO_CYCLE_LIGHT;
  }

  nodeRadius = settings.nodeRadius;
  nodeBorderWidthHalf = settings.nodeBorderWidthHalf;
  edgeBorderWidthHalf = settings.edgeBorderWidthHalf;
  nodeDist = settings.edgeLength + 2 * nodeRadius;

  labelOffset = settings.labelOffset;

  colorMap = undefined;
  layerMap = undefined;
  backedgeMap = undefined;
  cutMap = undefined;
  bridgeMap = undefined;
  mstMap = undefined;
  positionMap = undefined;

  ebccEdgeMap = undefined;
  vbccColorMap = undefined;
  vbccEdgeMap = undefined;

  if (settings.bipartiteMode) {
    let isBipartite: boolean;
    [isBipartite, colorMap, layerMap] = buildBipartite(nodes, adj);
    localStorage.setItem("isBipartite", isBipartite.toString());
    if (!isBipartite) {
      colorMap = undefined;
      layerMap = undefined;
    }
  }

  if (directed) {
    if (settings.showComponents) {
      colorMap = buildSCComponents(nodes, adj, rev);
    }
    // NOTE: Topological Mode: column k = the k-th node of the order (the same
    // order as the #k badges); nothing happens if there is a cycle
    if (settings.topoMode) {
      const succ = (u: string) => adj.get(u) ?? [];
      const order = topoOrder(nodes, succ);
      if (order !== undefined) positionMap = topoLayout(order, succ);
    }
  } else {
    if (settings.showComponents) {
      colorMap = buildComponents(nodes, adj, rev);
    }
    if (settings.showEBCC) {
      [colorMap, ebccEdgeMap] = buildEBCC(nodes, edges, FILL_COLORS_LENGTH);
    }
    if (settings.showVBCC) {
      [vbccColorMap, vbccEdgeMap] = buildVBCC(nodes, edges, FILL_COLORS_LENGTH);
    }
    if (settings.treeMode) {
      [layerMap, backedgeMap] = buildTreeLayers(nodes, adj, rev);
    }
    if (settings.gridMode) {
      positionMap = buildGraphGrid(
        nodes,
        fullAdjSet,
        canvasWidth / canvasHeight,
      );
    }
    if (settings.showBridges) {
      bridgeMap = buildBridges(nodes, edges);
      cutMap = buildCuts(nodes, adj, rev);
    }
    if (settings.showMSTs) {
      mstMap = buildMSTs(nodes, edges, edgeLabels);
    }
  }

  buildAlgoOverlay();
}

function buildAlgoOverlay(): void {
  algoOverlay = undefined;

  const g = buildArcGraph(nodes, edges, edgeLabels, directed, nodesToConceal);

  const base: GraphInfo = {
    spAlgo: detectShortestPathAlgo(g),
    isDAG: directed ? isDAG(g) : true,
    names: g.nodes.map((u) => displayName(u, labelOffset)),
    hasTree: !directed && treeComponents(g).length > 0,
    nodeCount: g.nodes.length,
    edgeCount: g.edges.length,
    edgesNumeric,
    stats: buildStats(g, directed, edgeLabels, nodeWeightMap, (t) =>
      testCaseMap.get(t) ?? t,
    ),
  };

  if (settings.showComponents) {
    base.compCount = directed
      ? stronglyConnected(g).length
      : weakComponents(g, false).length;
  }
  if (settings.showMSTs && mstMap !== undefined) {
    const visible = new Set(g.edges);
    let total = 0;
    for (const [e, inTree] of mstMap) {
      if (inTree && visible.has(e)) total += Number(edgeLabels.get(e));
    }
    base.mstWeight = total;
  }
  if (settings.showBridges && bridgeMap !== undefined && cutMap !== undefined) {
    const names = new Set(g.nodes);
    // NOTE: g.edges keys are "u v r" while bridgeMap keys are "u v" (stored in
    // both directions), so count over the visible edges, once per edge
    base.bridgeCount = g.edges.filter((e) => {
      const [u, v] = e.split(" ");
      return u !== v && bridgeMap!.get(`${u} ${v}`) === true;
    }).length;
    base.cutCount = [...cutMap].filter(([u, c]) => c && names.has(u)).length;
  }

  const want = {
    shortestPaths: settings.showShortestPaths,
    topoSort: directed && settings.showTopoSort,
    treeDiameter: !directed && settings.showTreeDiameter,
    treeInfo: !directed && settings.showTreeInfo,
    euler: settings.showEuler,
    flow: settings.showFlow,
    matching: !directed && settings.showMatching,
    minCostFlow: settings.showMinCostFlow,
    kShortest: settings.showKShortest,
    diff: settings.showDiff,
    dfsOrder: settings.showDfsOrder,
    cycle: settings.showCycle,
    condensation: directed && settings.showCondensation,
    centroid: !directed && settings.showCentroid,
    hld: !directed && settings.showHLD,
    sack: !directed && settings.showSack,
    centroidDecomp: !directed && settings.showCentroidDecomp,
    virtualTree: !directed && settings.showVirtualTree,
    treeDp: !directed && settings.showTreeDp,
    secondMst: !directed && settings.showSecondMST,
    mstQuery: !directed && settings.showMSTQuery,
  };

  if (!Object.values(want).some((x) => x)) {
    publishGraphInfo(base);
    return;
  }

  markOrder = markOrder.filter(
    (u) => nodeMap.has(u) && nodeMap.get(u)!.selected && !nodesToConceal.has(u),
  );
  for (const u of nodes) {
    // NOTE: nodes marked without going through the click handler
    if (nodeMap.get(u)?.selected && !markOrder.includes(u)) markOrder.push(u);
  }

  // NOTE: typed names win; marked nodes (in click order) are the fallback
  const marked = markOrder.filter((u) => g.arcs.has(u));
  const typed = (name: string) => resolveNode(g, name, labelOffset);

  const ov = newOverlay();

  // NOTE: node weights of the visible nodes (labels are only for display)
  const nodeWeights = new Map<string, number>();
  for (const u of g.nodes) {
    const w = nodeWeightMap.get(u);
    if (w !== undefined) nodeWeights.set(u, w);
  }

  // NOTE: root for the rooted-tree tools; a single marked node also works
  const treeRoot =
    typed(settings.treeRoot) ?? (marked.length === 1 ? marked[0] : undefined);
  let pathQuery: [string, string] | undefined = undefined;
  {
    const qu = typed(settings.lcaU);
    const qv = typed(settings.lcaV);
    if (qu !== undefined && qv !== undefined) pathQuery = [qu, qv];
    else if (marked.length >= 2) pathQuery = [marked[0], marked[1]];
  }

  if (want.shortestPaths) {
    const source = typed(settings.spSource) ?? marked[0];
    const target = typed(settings.spTarget) ?? marked.find((u) => u !== source);
    buildShortestPaths(g, source, target, ov);
  }
  if (want.topoSort) buildTopoSort(g, ov);
  if (want.treeDiameter) buildTreeDiameters(g, ov);
  if (want.treeInfo) buildTreeInfo(g, treeRoot, pathQuery, ov, nodeWeights);
  if (want.hld) buildHLD(g, treeRoot, pathQuery, ov);
  if (want.sack) buildSack(g, treeRoot, ov);
  if (want.centroidDecomp) buildCentroidDecomposition(g, ov);
  if (want.virtualTree) {
    // NOTE: typed key nodes win; otherwise every marked node is a key
    const typedKeys = settings.vtNodes
      .trim()
      .split(/\s+/)
      .filter((t) => t.length)
      .map(typed)
      .filter((u): u is string => u !== undefined);
    buildVirtualTree(
      g,
      typed(settings.treeRoot),
      typedKeys.length ? typedKeys : marked,
      ov,
    );
  }
  if (want.secondMst) {
    buildSecondBestMST(g, settings.secondMstKind === "strict", ov);
  }
  if (want.mstQuery) {
    const qu = typed(settings.mqU) ?? marked[0];
    const qv = typed(settings.mqV) ?? marked.find((u) => u !== qu);
    const qw = settings.mqW.trim();
    buildInteractiveMST(g, qu, qv, isNumeric(qw) ? Number(qw) : undefined, ov);
  }
  if (want.treeDp) buildTreeDp(g, settings.treeDpKind, nodeWeights, ov);
  if (want.centroid) buildCentroids(g, ov);
  if (want.euler) buildEuler(g, directed, ov);
  if (want.flow) {
    const source = typed(settings.flowSource) ?? marked[0];
    const sink = typed(settings.flowSink) ?? marked.find((u) => u !== source);
    buildMaxFlow(g, directed, source, sink, ov);
  }
  if (want.minCostFlow) {
    const source = typed(settings.mcfSource) ?? marked[0];
    const sink = typed(settings.mcfSink) ?? marked.find((u) => u !== source);
    buildMinCostFlow(g, edgeLabels, directed, source, sink, ov);
  }
  if (want.kShortest) {
    const source = typed(settings.ksSource) ?? marked[0];
    const target = typed(settings.ksTarget) ?? marked.find((u) => u !== source);
    const k = settings.ksK.trim();
    buildKShortest(g, source, target, isNumeric(k) ? Number(k) : 3, ov);
  }
  if (want.matching) buildMatching(g, ov, settings.matchingKind);
  if (want.dfsOrder) {
    buildDfsOrder(g, directed, typed(settings.dfsRoot) ?? marked[0], ov);
  }
  if (want.diff) {
    const shown = [...testCaseMap.keys()].filter((t) => !hiddenCases.has(t));
    buildDiff(
      g,
      selfLoops,
      edgeLabels,
      directed,
      shown,
      settings.diffExpected,
      settings.diffOutput,
      labelOffset,
      ov,
    );
  }
  if (want.cycle) buildGirth(g, directed, ov);
  if (want.condensation) buildCondensation(g, ov);

  algoOverlay = ov;
  publishGraphInfo({ ...base, ...ov.info });
}

let lastGraphInfo = "";

// NOTE: lets the settings panel know which algorithm applies to this graph
function publishGraphInfo(info: GraphInfo): void {
  const key = JSON.stringify(info);
  if (key === lastGraphInfo) return;
  lastGraphInfo = key;
  window.dispatchEvent(
    new CustomEvent<GraphInfo>("graphinfo", { detail: info }),
  );
}

export function getGraphInfo(): GraphInfo | undefined {
  return lastGraphInfo === "" ? undefined : JSON.parse(lastGraphInfo);
}

/* NOTE: testcases hidden from the canvas (the eye on each tab). Their nodes
 * are concealed like the nodes of the unused input format, so rendering,
 * physics and the algorithms all skip them.
 */
let hiddenCases = new Set<number>();

export function updateHidden(hidden: Set<number>): void {
  hiddenCases = hidden;
}

// NOTE: every edge carries a numeric weight (gates the weighted algorithms)
let edgesNumeric = true;

export function updateGraph(testCases: TestCases) {
  nodesToConceal.clear();

  let isEdgeNumeric = true;

  let rawNodes: string[] = [];
  let rawEdges: string[] = [];
  let rawSelfLoops: string[] = [];

  let rawAdj = new Map<string, string[]>();
  let rawRev = new Map<string, string[]>();

  let rawEdgeLabels = new Map<string, string>();
  let rawNodeLabels = new Map<string, string>();
  const rawNodeWeights = new Map<string, number>();
  // NOTE: the places of every strings testcase, side by side
  const rawCells = new Map<string, [number, number]>();
  let cellsWide = 0;
  let cellsHigh = 0;
  const rawAux: GhostEdge[] = [];

  testCases.forEach((testCase, caseId) => {
    if (testCase.inputFormat === "edges") {
      const pl = testCase.graphEdges.placement;
      if (pl !== undefined && !hiddenCases.has(caseId)) {
        const shift = cellsWide === 0 ? 0 : cellsWide + 1;
        pl.pos.forEach(([x, y], k) => rawCells.set(k, [x + shift, y]));
        cellsWide = shift + pl.width;
        cellsHigh = Math.max(cellsHigh, pl.height);
      }
      for (const a of testCase.graphEdges.auxLinks ?? []) {
        rawAux.push({
          u: a.u,
          v: a.v,
          label: "", // NOTE: the colour tells the kind; the panel has a key
          highlight:
            a.kind === "dict" || a.kind === "conflict" ? "alert" : "accent",
          faint: true,
        });
      }
    }

    if (testCase.inputFormat === "edges") {
      testCase.graphParChild.nodes.map((u) => nodesToConceal.add(u));
    } else {
      testCase.graphEdges.nodes.map((u) => nodesToConceal.add(u));
    }

    if (hiddenCases.has(caseId)) {
      testCase.graphEdges.nodes.map((u) => nodesToConceal.add(u));
      testCase.graphParChild.nodes.map((u) => nodesToConceal.add(u));
    }

    rawNodes = [...rawNodes, ...testCase.graphEdges.nodes];
    rawNodes = [...rawNodes, ...testCase.graphParChild.nodes];

    rawEdges = [...rawEdges, ...testCase.graphEdges.edges];
    rawEdges = [...rawEdges, ...testCase.graphParChild.edges];

    // NOTE: only the active input format's loops are drawn (the other
    // format's nodes are concealed anyway)
    rawSelfLoops = [
      ...rawSelfLoops,
      ...testCase.graphEdges.selfLoops,
      ...testCase.graphParChild.selfLoops,
    ];

    testCase.graphEdges.adj.forEach((v, k) => {
      rawAdj.set(k, v);
    });
    testCase.graphParChild.adj.forEach((v, k) => {
      rawAdj.set(k, v);
    });

    testCase.graphEdges.rev.forEach((v, k) => {
      rawRev.set(k, v);
    });
    testCase.graphParChild.rev.forEach((v, k) => {
      rawRev.set(k, v);
    });

    testCase.graphEdges.edgeLabels.forEach((v, k) => {
      rawEdgeLabels.set(k, v);
    });
    testCase.graphParChild.edgeLabels.forEach((v, k) => {
      rawEdgeLabels.set(k, v);
    });

    testCase.graphEdges.nodeLabels.forEach((v, k) => {
      rawNodeLabels.set(k, v);
    });
    testCase.graphParChild.nodeLabels.forEach((v, k) => {
      rawNodeLabels.set(k, v);
    });

    testCase.graphEdges.nodeWeights.forEach((v, k) => {
      rawNodeWeights.set(k, v);
    });
    testCase.graphParChild.nodeWeights.forEach((v, k) => {
      rawNodeWeights.set(k, v);
    });
  });

  for (const e of rawEdges) {
    if (
      rawEdgeLabels.get(e) === undefined ||
      !isNumeric(rawEdgeLabels.get(e)!)
    ) {
      isEdgeNumeric = false;
      break;
    }
  }

  edgesNumeric = isEdgeNumeric;

  placement =
    rawCells.size > 0
      ? { positions: rawCells, gridWidth: cellsWide, gridHeight: cellsHigh }
      : undefined;
  auxGhosts = rawAux;

  updateNodes(rawNodes);
  updateEdges(rawEdges, rawSelfLoops);

  adj = new Map<string, string[]>(rawAdj);
  rev = new Map<string, string[]>(rawRev);

  adjSet = new Map<string, Set<string>>();

  adj.forEach((vs, u) => {
    adjSet.set(u, new Set<string>(vs));
  });

  fullAdjSet = new Map<string, Set<string>>();
  for (const u of nodes) {
    fullAdjSet.set(u, new Set<string>());
  }
  for (const u of nodes) {
    for (const v of adjSet.get(u)!) {
      if (u === v) {
        continue;
      }
      fullAdjSet.get(u)!.add(v);
      fullAdjSet.get(v)!.add(u);
    }
  }

  nodeLabels = new Map<string, string>(rawNodeLabels);
  nodeWeightMap = rawNodeWeights;
  edgeLabels = new Map<string, string>(rawEdgeLabels);

  let isBipartite: boolean;
  [isBipartite] = buildBipartite(nodes, adj);
  localStorage.setItem("isBipartite", isBipartite.toString());
  // NOTE: tells the Modes tab whether Topological Mode can be used
  localStorage.setItem(
    "isDag",
    String(topoOrder(nodes, (u) => adj.get(u) ?? []) !== undefined),
  );

  let curIdx = 0;
  testCaseMap.clear();

  testCases.forEach((_, rawNumber) => {
    testCaseMap.set(rawNumber, curIdx++);
  });

  buildSettings();
}

export function resizeGraph(width: number, height: number) {
  canvasWidth = width;
  canvasHeight = height;
}

export function updateDirected(d: boolean) {
  directed = d;
  buildSettings();
}

export function updateSettings(s: Settings) {
  settings = s;
  buildSettings();
}

function resetMisplacedNodes() {
  nodes.map((u) => {
    const node = nodeMap.get(u)!;
    // NOTE: clamp() keeps NaN, so a node that ever got a non-finite position
    // would stay invisible forever; give it a fresh one
    if (!Number.isFinite(node.pos.x) || !Number.isFinite(node.pos.y)) {
      node.pos = generateRandomCoords();
      node.vel = { x: 0, y: 0 };
    } else if (!node.inBounds()) {
      node.resetPos();
    }
  });
}

function renderNodes(renderer: GraphRenderer) {
  for (let i = 0; i < nodes.length; i++) {
    const u = nodes[i];

    if (nodesToConceal.has(u)) continue;

    const node = nodeMap.get(u)!;

    renderer.lineWidth = 2 * nodeBorderWidthHalf;
    renderer.lineCap = "round";

    renderer.strokeStyle = strokeColor;

    let isTransparent = colorMap === undefined;

    renderer.fillStyle =
      fillColors[
        colorMap === undefined
          ? 0
          : colorMap.get(nodes[i])! % FILL_COLORS_LENGTH
      ];

    if (nodeMap.get(nodes[i])!.markColor !== undefined) {
      isTransparent = false;
      const idx = nodeMap.get(nodes[i])!.markColor!;
      const color = settings.darkMode
        ? FILL_PALETTE_DARK[idx]
        : FILL_PALETTE_LIGHT[idx];
      renderer.fillStyle = color;
    }

    let vbccFillColor: { range: number[]; color: string }[] | undefined =
      undefined;

    if (vbccColorMap !== undefined && vbccColorMap.get(u) !== undefined) {
      isTransparent = false;
      vbccFillColor = [];

      let colorSet = new Set<string>();
      for (const i of vbccColorMap.get(u)!) {
        const color = fillColors[i.group % FILL_COLORS_LENGTH];
        colorSet.add(color);
      }
      let colorArr = Array.from(colorSet);
      const rangeSize = (2.0 * Math.PI) / colorArr.length;
      for (let i = 0; i < colorArr.length; i++) {
        vbccFillColor.push({
          range: [i * rangeSize, (i + 1) * rangeSize],
          color: colorArr[i],
        });
      }
    }

    if (settings.showBridges && cutMap !== undefined && cutMap.get(u)) {
      drawHexagon(
        renderer,
        node.pos,
        node.selected,
        nodeBorderWidthHalf,
        nodeRadius,
        isTransparent,
      );
    } else {
      drawCircle(
        renderer,
        node.pos,
        node.selected,
        nodeBorderWidthHalf,
        nodeRadius,
        isTransparent,
        vbccFillColor,
      );
    }

    // NOTE: the Checker rings a node that only one of the two graphs has
    if (algoOverlay?.nodeHighlights.has(u)) {
      renderer.strokeStyle = algoAlertColor;
      renderer.lineWidth = 2 * nodeBorderWidthHalf;
      renderer.beginPath();
      renderer.arc(
        node.pos.x,
        node.pos.y,
        nodeRadius + nodeBorderWidthHalf + 4,
        0,
        2 * Math.PI,
      );
      renderer.stroke();
    }

    renderer.textBaseline = "middle";
    renderer.textAlign = "center";

    const s = stripNode(u);

    renderer.font = `${settings.fontSize + 2}px JB`;
    renderer.fillStyle = textColor;
    renderer.fillText(
      isInteger(s) ? (parseInt(s, 10) + labelOffset).toString() : s,
      node!.pos.x,
      node!.pos.y + TEXT_Y_OFFSET,
    );
  }

  for (let i = 0; i < nodes.length; i++) {
    const u = nodes[i];

    if (nodesToConceal.has(u)) continue;
    const node = nodeMap.get(u)!;

    if (nodeLabels.has(nodes[i])) {
      drawOctagon(
        renderer,
        node.pos,
        nodeLabels.get(nodes[i])!,
        settings,
        nodeBorderWidthHalf,
        nodeRadius,
        nodeLabelColor,
        nodeLabelOutlineColor,
      );
    }

    // NOTE: node weight as small text at the top-right of the node
    const nodeWeight = nodeWeightMap.get(u);
    if (nodeWeight !== undefined) {
      const weightFontSize = Math.max(settings.fontSize - 3, 9);
      renderer.font = `${weightFontSize}px JB`;
      renderer.textBaseline = "middle";
      renderer.textAlign = "left";
      const wText = nodeWeight.toString();
      const wx = node.pos.x + nodeRadius * 0.75;
      const wy = node.pos.y - nodeRadius * 0.95;
      drawTextPill(renderer, wText, wx, wy, weightFontSize, "left");
      renderer.fillStyle = edgeLabelColor;
      renderer.fillText(wText, wx, wy);
    }

    const badges = algoOverlay?.badges.get(u);
    if (badges !== undefined && badges.length) {
      const badgeFontSize = Math.max(settings.fontSize - 3, 9);
      renderer.font = `${badgeFontSize}px JB`;
      renderer.textBaseline = "middle";
      renderer.textAlign = "center";
      const bText = badges.join(" ");
      const by =
        node.pos.y + nodeRadius + nodeBorderWidthHalf + badgeFontSize * 0.8;
      drawTextPill(renderer, bText, node.pos.x, by, badgeFontSize, "center");
      renderer.fillStyle = algoAccentColor;
      renderer.fillText(bText, node.pos.x, by);
    }
  }
}

// NOTE: a canvas-coloured plate behind small text (node weights, algorithm
// badges) so edges passing under it do not cut through the letters. The text
// is monospace, so its width is estimated from its length.
function drawTextPill(
  renderer: GraphRenderer,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  align: "left" | "center",
): void {
  const bg =
    mainCanvasEl === undefined
      ? undefined
      : getComputedStyle(mainCanvasEl).backgroundColor;
  if (bg === undefined || bg === "" || bg === "rgba(0, 0, 0, 0)") return;
  const w = 0.62 * fontSize * text.length + 4;
  const h = fontSize + 2;
  const x0 = align === "center" ? x - w / 2 : x - 2;
  const y0 = y - h / 2;
  renderer.fillStyle = bg;
  renderer.beginPath();
  renderer.moveTo(x0, y0);
  renderer.lineTo(x0 + w, y0);
  renderer.lineTo(x0 + w, y0 + h);
  renderer.lineTo(x0, y0 + h);
  renderer.closePath();
  renderer.fill();
}

function renderEdges(renderer: GraphRenderer) {
  let renderedEdges = [...edges];
  const seenEdges = new Set<string>();

  if (!settings.multiedgeMode) {
    renderedEdges = [];
    for (const e of edges) {
      const eBase = [e.split(" ")[0], e.split(" ")[1]].join(" ");
      if (parseInt(e.split(" ")[2]) === edgeToPos.get(eBase)) {
        renderedEdges.push(e);
      }
    }
  }

  for (const e of renderedEdges) {
    const u = e.split(" ")[0];
    const v = e.split(" ")[1];

    if (nodesToConceal.has(u)) continue;

    let pt1 = nodeMap.get(u)!.pos;
    let pt2 = nodeMap.get(v)!.pos;

    let toReverse = false;

    const nodePositions = new Array<Vector2D>();

    for (const other_u of nodes) {
      if (other_u === u || other_u === v) continue;
      nodePositions.push(nodeMap.get(other_u)!.pos);
    }

    if (e.split(" ")[0] > e.split(" ")[1]) {
      [pt1, pt2] = [pt2, pt1];
      toReverse = true;
    }

    const eBase = [e.split(" ")[0], e.split(" ")[1]].join(" ");
    const edr = settings.multiedgeMode ? parseInt(e.split(" ")[2]) : 0;
    const edrMax = edgeToPos.get(eBase);

    if (
      settings.treeMode &&
      backedgeMap !== undefined &&
      (edr !== 0 || backedgeMap.get(eBase))
    ) {
      renderer.setLineDash([2, 10]);
    }

    if (!edgeMap.has(e)) edgeMap.set(e, undefined);

    let finalColor = edgeColor;
    let ebccEdgeColor: string[] | undefined = undefined;

    if (vbccEdgeMap !== undefined && vbccEdgeMap.get(e) !== undefined) {
      const idx = vbccEdgeMap.get(e)!;
      const color = fillColors[idx % FILL_COLORS_LENGTH];
      finalColor = color;
    }

    if (ebccEdgeMap !== undefined && ebccEdgeMap.get(e) !== undefined) {
      const [idx1, idx2] = ebccEdgeMap.get(e)!;
      const color1 = fillColors[idx1 % FILL_COLORS_LENGTH];
      const color2 = fillColors[idx2 % FILL_COLORS_LENGTH];
      ebccEdgeColor = [color1, color2];
      if (toReverse) {
        ebccEdgeColor = [color2, color1];
      }
    }

    if (edgeMap.get(e)! !== undefined) {
      ebccEdgeColor = undefined; // NOTE: mask `ebccEdgeColor` if an edge is already colored

      const idx = edgeMap.get(e)!;
      const color = settings.darkMode
        ? FILL_PALETTE_DARK[idx]
        : FILL_PALETTE_LIGHT[idx];

      finalColor = color;
    }

    renderer.strokeStyle = strokeColor;

    let thickness = edgeBorderWidthHalf;

    if (
      edgesNumeric &&
      settings.showMSTs &&
      mstMap !== undefined &&
      mstMap.get(e)
    ) {
      thickness *= 2;
    }

    const algoHighlight = algoOverlay?.edges.get(e);
    if (algoHighlight !== undefined) {
      thickness *= 2;
      if (algoHighlight !== "bold" && edgeMap.get(e) === undefined) {
        finalColor =
          algoHighlight === "accent"
            ? algoAccentColor
            : algoHighlight === "cycle"
              ? algoCycleColor
              : algoAlertColor;
        ebccEdgeColor = undefined;
      }
    }

    if (
      algoHighlight === "dashed" ||
      algoHighlight === "cycle" ||
      algoHighlight === "alertDashed"
    ) {
      renderer.setLineDash([6, 6]);
    }

    let isSelected = false;

    let idealEdr = getIdealCurvature(edr);

    const hashedEdgeName = [eBase, edr.toString()].join(" ");
    seenEdges.add(hashedEdgeName);

    if (!edgeCurvatureMap.has(hashedEdgeName)) {
      edgeCurvatureMap.set(hashedEdgeName, idealEdr);
    }

    if (!settings.edgePhysics) {
      nodePositions.length = 0;
    }

    if (
      settings.showBridges &&
      bridgeMap !== undefined &&
      edrMax === 0 &&
      bridgeMap.get(eBase)
    ) {
      isSelected = drawBridge(
        renderer,
        pt1,
        pt2,
        thickness,
        nodeRadius,
        finalColor,
        mousePos,
      );
    } else {
      isSelected = drawLine(
        renderer,
        pt1,
        pt2,
        idealEdr,
        hashedEdgeName,
        edgeCurvatureMap,
        nodePositions,
        thickness,
        finalColor,
        mousePos,
        10,
        ebccEdgeColor,
      );
    }

    if (isSelected) {
      coloredEdge = e;
      prevColoredEdgeMS = performance.now();
    }

    renderer.setLineDash([]);

    let r = edgeCurvatureMap.get(hashedEdgeName)!;

    if (directed) {
      drawArrow(
        renderer,
        pt1,
        pt2,
        r,
        toReverse,
        thickness,
        nodeRadius,
        edgeColor,
      );
    }

    let labelReverse = false;
    if (!settings.multiedgeMode) labelReverse = toReverse;

    const algoText = algoOverlay?.edgeTexts.get(e);
    const label = algoText ?? edgeLabels.get(e);
    if (label !== undefined) {
      drawEdgeLabel(
        renderer,
        pt1,
        pt2,
        r,
        label,
        labelReverse,
        settings,
        nodeBorderWidthHalf,
        algoText !== undefined ? algoAccentColor : edgeLabelColor,
      );
    }
  }

  renderGhostEdges(renderer, seenEdges);

  edgeCurvatureMap.forEach((_, e) => {
    if (!seenEdges.has(e)) {
      edgeCurvatureMap.delete(e);
    }
  });

  renderSelfLoops(renderer);
}

// NOTE: hypothetical edges of an algorithm (e.g. the edge added to an MST),
// drawn dashed and bent like one more parallel edge so they stay visible
function renderGhostEdges(renderer: GraphRenderer, seenEdges: Set<string>) {
  for (const ghost of [...(algoOverlay?.ghostEdges ?? []), ...auxGhosts]) {
    let { u, v } = ghost;
    if (!nodeMap.has(u) || !nodeMap.has(v)) continue;
    if (nodesToConceal.has(u) || nodesToConceal.has(v)) continue;
    if (u > v) [u, v] = [v, u];

    const pt1 = nodeMap.get(u)!.pos;
    const pt2 = nodeMap.get(v)!.pos;

    const eBase = `${u} ${v}`;
    // NOTE: parent-child input keeps edges as "parent child", so look the
    // pair up in both orders; the ghost takes the next free curvature slot
    const slots = [edgeToPos.get(eBase), edgeToPos.get(`${v} ${u}`)].filter(
      (x): x is number => x !== undefined,
    );
    const k =
      slots.length === 0
        ? 0
        : settings.multiedgeMode
          ? slots.reduce((sum, x) => sum + x + 1, 0)
          : 1;
    const idealR = getIdealCurvature(k);
    const hashed = `${eBase} ghost`;
    seenEdges.add(hashed);
    if (!edgeCurvatureMap.has(hashed)) edgeCurvatureMap.set(hashed, idealR);

    const nodePositions: Vector2D[] = [];
    if (settings.edgePhysics) {
      for (const other of nodes) {
        if (other === u || other === v) continue;
        nodePositions.push(nodeMap.get(other)!.pos);
      }
    }

    const color =
      ghost.highlight === "accent"
        ? algoAccentColor
        : ghost.highlight === "alert"
          ? algoAlertColor
          : edgeColor;

    renderer.strokeStyle = strokeColor;
    renderer.setLineDash([6, 6]);
    drawLine(
      renderer,
      pt1,
      pt2,
      idealR,
      hashed,
      edgeCurvatureMap,
      nodePositions,
      edgeBorderWidthHalf * (ghost.faint ? 1 : 2),
      color,
      mousePos,
      0,
    );
    renderer.setLineDash([]);

    if (ghost.label === "") continue;
    drawEdgeLabel(
      renderer,
      pt1,
      pt2,
      edgeCurvatureMap.get(hashed)!,
      ghost.label,
      false,
      settings,
      nodeBorderWidthHalf,
      algoAccentColor,
    );
  }
}

function renderSelfLoops(renderer: GraphRenderer) {
  for (const e of selfLoops) {
    const [u, , kStr] = e.split(" ");
    const k = parseInt(kStr);

    if (nodesToConceal.has(u) || !nodeMap.has(u)) continue;
    if (!settings.multiedgeMode && k !== 0) continue;

    if (!edgeMap.has(e)) edgeMap.set(e, undefined);

    let color = edgeColor;
    const idx = edgeMap.get(e);
    if (idx !== undefined) {
      color = settings.darkMode ? FILL_PALETTE_DARK[idx] : FILL_PALETTE_LIGHT[idx];
    }
    // NOTE: a loop the Checker points out
    const loopHighlight = algoOverlay?.edges.get(e);
    if (loopHighlight === "alert" || loopHighlight === "alertDashed") {
      color = algoAlertColor;
    }

    const selected = drawSelfLoop(
      renderer,
      nodeMap.get(u)!.pos,
      k,
      directed,
      edgeBorderWidthHalf,
      nodeRadius,
      color,
      edgeLabels.get(e),
      edgeLabelColor,
      settings.fontSize,
      mousePos,
    );

    if (selected) {
      coloredEdge = e;
      prevColoredEdgeMS = performance.now();
    }
  }
}

function eraseAnnotation(
  ctxAnnotation: CanvasRenderingContext2D,
  mousePos: Vector2D,
) {
  ctxAnnotation.lineCap = "round";

  ctxAnnotation.globalAlpha = 1.0;

  ctxAnnotation.globalCompositeOperation = "destination-out";

  ctxAnnotation.beginPath();
  ctxAnnotation.arc(
    mousePos.x,
    mousePos.y,
    settings.eraserRadius,
    0,
    2 * Math.PI,
  );
  ctxAnnotation.fill();

  ctxAnnotation.globalCompositeOperation = "source-over";
}

function drawAnnotation(
  ctxAnnotation: CanvasRenderingContext2D,
  mousePos: Vector2D,
) {
  const idx = settings.markColor;

  ctxAnnotation.globalAlpha = 1.0 - settings.penTransparency / 100;

  ctxAnnotation.lineCap = "round";
  ctxAnnotation.lineJoin = "round";
  ctxAnnotation.lineWidth = settings.penThickness;

  if (settings.darkMode) {
    if (idx >= 3) {
      ctxAnnotation.strokeStyle = FILL_PALETTE_LIGHT[idx];
    } else if (idx == 2) {
      ctxAnnotation.strokeStyle = `hsl(${rainbowHue}, 70%, 70%)`;
      rainbowHue += Math.floor(Math.random() * 3) + 1;
    } else {
      ctxAnnotation.strokeStyle = EDGE_COLOR_DARK;
    }
  } else {
    if (idx >= 3) {
      ctxAnnotation.strokeStyle = FILL_PALETTE_DARK[idx];
    } else if (idx == 2) {
      ctxAnnotation.strokeStyle = `hsl(${rainbowHue}, 70%, 30%)`;
      rainbowHue += Math.floor(Math.random() * 3) + 1;
    } else {
      ctxAnnotation.strokeStyle = EDGE_COLOR_LIGHT;
    }
  }

  ctxAnnotation.fillStyle = ctxAnnotation.strokeStyle;

  if (toAnnotate % 2 == 0) {
    if (toAnnotate == 0) {
      ctxAnnotation.beginPath();
      ctxAnnotation.moveTo(
        annotationSecondLastPos.x,
        annotationSecondLastPos.y,
      );
      ctxAnnotation.quadraticCurveTo(
        annotationLastPos.x,
        annotationLastPos.y,
        mousePos.x,
        mousePos.y,
      );

      ctxAnnotation.stroke();
      ctxAnnotation.fill();
    }
    annotationSecondLastPos = annotationLastPos;
    annotationLastPos = mousePos;
  }

  toAnnotate++;
  toAnnotate %= 4;
}

function renderEraseIndicator(renderer: GraphRenderer) {
  if (settings.drawMode !== "erase") return;

  let curMS = performance.now() / 350;
  if (!inErase) curMS = 0;

  renderer.lineCap = "round";
  renderer.lineWidth = 2.0;
  renderer.strokeStyle = settings.darkMode ? NODE_LABEL_LIGHT : NODE_LABEL_DARK;

  renderer.setLineDash([2, 10]);

  renderer.beginPath();
  renderer.arc(
    mousePos.x,
    mousePos.y,
    settings.eraserRadius,
    0 + curMS,
    2 * Math.PI + curMS,
  );
  renderer.stroke();

  renderer.setLineDash([]);
}

function renderPenIndicator(renderer: GraphRenderer) {
  if (settings.drawMode !== "pen") return;

  renderer.lineCap = "round";
  renderer.lineWidth = 2.0;
  renderer.strokeStyle = settings.darkMode
    ? NODE_LABEL_OUTLINE_LIGHT
    : NODE_LABEL_OUTLINE_DARK;

  renderer.beginPath();
  renderer.arc(
    mousePos.x,
    mousePos.y,
    settings.penThickness / 2.0,
    0,
    2 * Math.PI,
  );
  renderer.stroke();
}

function renderTestcaseBoundingBoxes(renderer: GraphRenderer) {
  if (testCaseBoundingBoxes === undefined || !settings.testCaseBoundingBoxes)
    return;

  testCaseBoundingBoxes.forEach((bounds: Bounds, caseNumber: number) => {
    const fixedCaseNumber = testCaseMap.get(caseNumber)!;

    renderer.lineCap = "round";
    renderer.lineWidth = 2.0;
    renderer.strokeStyle = settings.darkMode
      ? FILL_COLORS_DARK[fixedCaseNumber % FILL_COLORS_LENGTH]
      : FILL_COLORS_LIGHT[fixedCaseNumber % FILL_COLORS_LENGTH];

    const PAD = casePad();
    renderer.setLineDash([2, 4]);

    renderer.textBaseline = "middle";
    renderer.textAlign = "left";

    renderer.font = `${settings.fontSize}px JB`;
    renderer.fillStyle = textColor;

    let yPrint = bounds.yMax + settings.nodeRadius + PAD + settings.fontSize;

    if (bounds.yMin - settings.nodeRadius - PAD - settings.fontSize >= 10) {
      yPrint = bounds.yMin - settings.nodeRadius - PAD - settings.fontSize;
    }

    // NOTE: keep the caption inside the canvas
    renderer.fillText(
      "#" + (fixedCaseNumber + 1).toString(),
      Math.max(4, bounds.xMin - settings.nodeRadius - PAD),
      clamp(yPrint, settings.fontSize, canvasHeight - 4),
    );

    renderer.beginPath();
    renderer.moveTo(
      bounds.xMin - settings.nodeRadius - PAD,
      bounds.yMin - settings.nodeRadius - PAD,
    );
    renderer.lineTo(
      bounds.xMin - settings.nodeRadius - PAD,
      bounds.yMax + settings.nodeRadius + PAD,
    );
    renderer.lineTo(
      bounds.xMax + settings.nodeRadius + PAD,
      bounds.yMax + settings.nodeRadius + PAD,
    );
    renderer.lineTo(
      bounds.xMax + settings.nodeRadius + PAD,
      bounds.yMin - settings.nodeRadius - PAD,
    );
    renderer.lineTo(
      bounds.xMin - settings.nodeRadius - PAD,
      bounds.yMin - settings.nodeRadius - PAD,
    );
    renderer.stroke();

    renderer.setLineDash([]);
  });
}

export function renderGraphToRenderer(renderer: GraphRenderer) {
  renderEdges(renderer);
  renderNodes(renderer);
  renderTestcaseBoundingBoxes(renderer);
}

export function animateGraph(
  canvas: HTMLCanvasElement,
  canvasAnnotation: HTMLCanvasElement,
  mainRenderer: GraphRenderer,
  indicatorRenderer: GraphRenderer,
  ctxAnnotation: CanvasRenderingContext2D,
) {
  mainCanvasEl = canvas;
  generateRandomCoords();

  // NOTE: the Arrange button of the Strings view: every node with a place
  // goes there at once (also in Lock Mode, where nothing moves by itself)
  window.addEventListener("arrangestrings", () => {
    const grid = positionMap ?? placement;
    if (grid === undefined) return;
    for (const [u, cell] of grid.positions) {
      const node = nodeMap.get(u);
      if (node === undefined) continue;
      node.pos = cellTarget(grid, cell);
      node.vel = { x: 0, y: 0 };
    }
  });

  canvasAnnotation.addEventListener("pointerdown", (event) => {
    event.preventDefault();

    mousePos = {
      x: event.offsetX,
      y: event.offsetY,
    };

    annotationSecondLastPos = mousePos;
    annotationLastPos = mousePos;

    const curMS = performance.now();

    if (
      curMS - saveMS >= 250 &&
      (settings.drawMode === "pen" || settings.drawMode === "erase")
    ) {
      pushHistory(annotationEntry(captureAnnotation()));
      saveMS = curMS;
    }

    if (settings.drawMode === "pen") {
      inAnnotation = true;
      inErase = false;
      toAnnotate = 0;
      drawAnnotation(ctxAnnotation, mousePos);
    } else if (settings.drawMode === "erase") {
      inErase = true;
      inAnnotation = false;
      eraseAnnotation(ctxAnnotation, mousePos);
    }
  });

  canvasAnnotation.addEventListener("pointerup", (event) => {
    event.preventDefault();
    inAnnotation = false;
    inErase = false;
  });

  canvasAnnotation.addEventListener("pointermove", (event) => {
    event.preventDefault();

    mousePos = {
      x: event.offsetX,
      y: event.offsetY,
    };

    if (settings.drawMode === "pen") {
      if (inAnnotation) drawAnnotation(ctxAnnotation, mousePos);
    } else if (settings.drawMode === "erase") {
      if (inErase) eraseAnnotation(ctxAnnotation, mousePos);
    }
  });

  canvasAnnotation.addEventListener("pointerleave", (event) => {
    event.preventDefault();
    inAnnotation = false;
    inErase = false;
  });

  // NOTE: the whole bitmap, so undo restores everything the pen layer holds
  const captureAnnotation = (): ImageData =>
    ctxAnnotation.getImageData(
      0,
      0,
      ctxAnnotation.canvas.width,
      ctxAnnotation.canvas.height,
    );

  const annotationEntry = (saved: ImageData): HistoryEntry => ({
    heavy: true,
    apply: () => {
      const current = captureAnnotation();
      // NOTE: a resize since the snapshot changes the bitmap size; paint it
      // into the top-left corner like putImageData always does
      ctxAnnotation.putImageData(saved, 0, 0);
      return annotationEntry(current);
    },
  });

  // NOTE: "Clear ALL Annotations" is undoable too
  annotationClear = () => {
    // NOTE: pen strokes and text blocks go in one undo step
    pushHistory(
      combineEntries(annotationEntry(captureAnnotation()), textsEntry()),
    );
    clearTexts();
    ctxAnnotation.clearRect(
      0,
      0,
      ctxAnnotation.canvas.width,
      ctxAnnotation.canvas.height,
    );
  };

  const nodeColorEntry = (u: string, color: number | undefined): HistoryEntry => ({
    apply: () => {
      const node = nodeMap.get(u);
      if (node === undefined) return nodeColorEntry(u, color);
      const current = node.markColor;
      node.markColor = color;
      return nodeColorEntry(u, current);
    },
  });

  const edgeColorEntry = (e: string, color: number | undefined): HistoryEntry => ({
    apply: () => {
      if (!edgeMap.has(e)) return edgeColorEntry(e, color);
      const current = edgeMap.get(e);
      edgeMap.set(e, color);
      return edgeColorEntry(e, current);
    },
  });

  // NOTE: Move tool: dragging empty space slides the whole drawing
  let panning = false;
  let panLast: Vector2D = { x: 0, y: 0 };

  const panBy = (dxRaw: number, dyRaw: number) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const u of nodes) {
      if (nodesToConceal.has(u)) continue;
      const p = nodeMap.get(u)!.pos;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    if (minX === Infinity) return;

    // NOTE: keep every visible node inside the canvas (and, with several
    // testcases, their frames too)
    const margin =
      testCaseBoundingBoxes !== undefined ? nodeRadius + casePad() : nodeRadius;
    const limit = (d: number, lo: number, hi: number) =>
      lo > hi ? 0 : clamp(d, lo, hi);
    const dx = limit(dxRaw, margin - minX, canvasWidth - margin - maxX);
    const dy = limit(dyRaw, margin - minY, canvasHeight - margin - maxY);

    for (const u of nodes) {
      const node = nodeMap.get(u)!;
      node.pos = { x: node.pos.x + dx, y: node.pos.y + dy };
    }
  };

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();

    if (draggedNodes.length === 0) prevMS = performance.now();

    mousePos = {
      x: event.offsetX,
      y: event.offsetY,
    };

    nodes.map((u) => {
      if (nodesToConceal.has(u)) return; // NOTE: hidden nodes can't be grabbed
      if (euclidDist(nodeMap.get(u)!.pos, mousePos) <= nodeRadius) {
        draggedNodes.push(u);
      }
    });

    if (draggedNodes.length) {
      draggedNodes = [draggedNodes[draggedNodes.length - 1]];
      canvas.style.cursor = "pointer";
    } else if (settings.drawMode === "move") {
      panning = true;
      panLast = mousePos;
      canvas.style.cursor = "grabbing";
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    event.preventDefault();

    mousePos = {
      x: event.offsetX,
      y: event.offsetY,
    };

    if (panning) {
      panBy(mousePos.x - panLast.x, mousePos.y - panLast.y);
      panLast = mousePos;
      return;
    }

    if (draggedNodes.length === 0) {
      let hasNode = false;
      nodes.map((u) => {
        if (euclidDist(nodeMap.get(u)!.pos, mousePos) <= nodeRadius) {
          hasNode = true;
        }
      });
      if (hasNode) {
        canvas.style.cursor = "pointer";
      } else {
        canvas.style.cursor = settings.drawMode === "move" ? "grab" : "default";
      }
    }
  });

  canvas.addEventListener("pointerup", (event) => {
    event.preventDefault();
    const curMS = performance.now();
    if (curMS - prevMS <= 200 && curMS - latestColorChangeMS > 200) {
      if (draggedNodes.length) {
        const u = draggedNodes[0];
        const sel = nodeMap.get(u)!.selected;
        if (settings.markedNodes) {
          nodeMap.get(u)!.selected = !sel;
          markOrder = markOrder.filter((x) => x !== u);
          if (!sel) markOrder.push(u);
          buildAlgoOverlay();
        }
        // NOTE: only the Paint tool colors; Move just drags and pans
        if (settings.drawMode === "node") {
          const prev = nodeMap.get(u)!.markColor;
          let next = prev;
          if (settings.markColor === 2) {
            next = undefined;
          } else if (settings.markColor >= 3) {
            next = settings.markColor;
          }
          if (next !== prev) {
            pushHistory(nodeColorEntry(u, prev));
            nodeMap.get(u)!.markColor = next;
          }
        }
        latestColorChangeMS = performance.now();
      } else if (coloredEdge) {
        if (settings.drawMode === "node") {
          const prev = edgeMap.get(coloredEdge);
          let next = prev;
          if (settings.markColor === 2) {
            next = undefined;
          } else if (settings.markColor >= 3) {
            next = settings.markColor;
          }
          if (next !== prev) {
            pushHistory(edgeColorEntry(coloredEdge, prev));
            edgeMap.set(coloredEdge, next);
          }
        }
        latestColorChangeMS = performance.now();
      }
    }
    watchSnapBack(draggedNodes[0], curMS - prevMS);
    draggedNodes = [];
    panning = false;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("pointerleave", (event) => {
    event.preventDefault();
    draggedNodes = [];
    panning = false;
    canvas.style.cursor = "default";
  });

  const animate = () => {
    setTimeout(() => {
      requestAnimationFrame(animate);

      mainRenderer.clearRect(0, 0, canvasWidth + 20, canvasHeight + 20);
      indicatorRenderer.clearRect(0, 0, canvasWidth + 20, canvasHeight + 20);

      resetMisplacedNodes();

      if (directed !== oldDirected) {
        buildSettings();
        oldDirected = directed;
      }

      draggedNodes.map((u) => {
        nodeMap.get(u)!.pos = {
          x: clamp(mousePos.x, nodeRadius, canvasWidth - nodeRadius),
          y: clamp(mousePos.y, nodeRadius, canvasHeight - nodeRadius),
        };
      });

      testCaseBoundingBoxes = buildTestCaseBoundingBoxes(
        nodeMap,
        nodesToConceal,
      );

      renderGraphToRenderer(mainRenderer);
      renderEraseIndicator(indicatorRenderer);
      renderPenIndicator(indicatorRenderer);

      if (performance.now() - prevColoredEdgeMS > 200) {
        coloredEdge = undefined;
      }

      if (!settings.lockMode) {
        updateVelocities();
      }
    }, 1000 / FPS);
  };
  animate();
}
