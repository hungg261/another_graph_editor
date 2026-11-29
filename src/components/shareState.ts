import {
  EdgesMode,
  InputFormat,
  Settings,
  TestCase,
  TestCases,
} from "../types";
import { getDefaultGraph, padNode, stripNode } from "./utils";
import {
  TextAnnotation,
  deserializeTexts,
  serializeTexts,
} from "./textAnnotations";
import { getTexts, setTexts } from "./textStore";
import {
  EmptySymbols,
  LEGACY_EMPTY,
  getEmptySymbols,
  sanitizeEmpty,
  setEmptySymbols,
} from "./emptySymbols";
import { Size, fitByCanvas, validSize } from "./layoutScale";
import {
  StringKind,
  StringOptions,
  isStringKind,
  sanitizeOptions,
} from "./stringStructures";
import {
  LEGACY_SESSION,
  SharePart,
  ShareParts,
  hasSession,
  partsFromList,
  partsToList,
  sanitizeShared,
  settingKeys,
  APPEARANCE_SETTINGS,
} from "./shareParts";
import {
  GraphLayout,
  NodeLayout,
  getGraphLayout,
  getCanvasSize,
  setPendingLayout,
} from "./animateGraph";

/* NOTE: <<- Summary ->>
 * Share links / codes / files hold the raw text of every input tab (plus
 * directed / format). On top of that the sender picks which parts to carry
 * (see shareParts.ts): exact layout, modes, algorithms, appearance, drawings.
 * Links of older versions had a single "session" mode, read as LEGACY_SESSION.
 *
 * - code: base64url of the deflate-compressed JSON (no compression support:
 *   base64url of the plain JSON, prefixed with "g=")
 * - link: `#z=<code>` (legacy links: `#g=<base64url JSON>`)
 * - file: the plain JSON
 *
 * The state is read once at startup (`loadShared`). Importing stores the code
 * in sessionStorage and reloads, so the normal startup path rebuilds the tabs.
 */

// NOTE: per-tab drawing; node names are stripped (no testcase padding)
interface TabLayout {
  nodes: Record<string, NodeLayout>;
  edges: Record<string, number>;
}

export interface SharedTab {
  format: InputFormat;
  edgesMode: EdgesMode;
  matrixBase?: 0 | 1; // NOTE: absent in older links, which meant 0
  roots: string;
  edges: string;
  nodeLabels: string;
  nodeWeights: string;
  parent: string;
  child: string;
  edgeLabels: string;
  layout?: TabLayout;
  // NOTE: tabs in the Strings view (absent in older links)
  strings?: string;
  stringKind?: StringKind;
  stringOpts?: StringOptions;
}

export interface Annotation {
  data: string; // PNG data URL
  w: number; // CSS size of the canvas it was drawn on
  h: number;
}

export interface SessionState {
  // NOTE: new links only; the layout was saved to be kept as it is, so the
  // receiver gets Lock Mode. Older links just fit the layout to the canvas.
  exact?: boolean;
  settings: Partial<Settings>;
  markOrder: [number, string][]; // [tab index, stripped node]
  annotation?: Annotation;
  texts?: TextAnnotation[]; // text annotations (structured, not a bitmap)
  canvas?: Size; // CSS size of the canvas the positions were saved on
}

export interface SharedState {
  v: 1 | 2;
  directed: boolean;
  tabs: SharedTab[];
  // NOTE: absent in older links, whose matrices meant 0 = no edge
  empty?: EmptySymbols;
  // NOTE: absent in older links: a session then means LEGACY_SESSION
  parts?: SharePart[];
  session?: SessionState;
}

// NOTE: which parts a state carries
export function partsOf(state: SharedState): ShareParts {
  if (state.parts !== undefined) return partsFromList(state.parts);
  return state.session !== undefined
    ? { ...LEGACY_SESSION }
    : partsFromList([]);
}

/* <<- Encoding ->> */

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const canCompress =
  typeof CompressionStream !== "undefined" &&
  typeof DecompressionStream !== "undefined";

export async function encodeState(state: SharedState): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  if (!canCompress) return "g=" + bytesToBase64Url(bytes);
  return bytesToBase64Url(
    await pipe(bytes, new CompressionStream("deflate-raw")),
  );
}

function validate(state: unknown): SharedState | undefined {
  const s = state as SharedState | undefined;
  if (s === undefined || s === null || typeof s !== "object") return undefined;
  if (s.v !== 1 && s.v !== 2) return undefined;
  if (!Array.isArray(s.tabs) || !s.tabs.length) return undefined;
  return s;
}

/* Accepts a code, a share link (`...#z=` / `...#g=`), a bare hash, or the
 * JSON of a downloaded file. Returns undefined when it can't be read.
 */
export async function decodeShare(
  input: string,
): Promise<SharedState | undefined> {
  let text = input.trim();
  if (!text.length) return undefined;

  try {
    if (text.startsWith("{")) return validate(JSON.parse(text));

    const hashAt = text.indexOf("#");
    if (hashAt !== -1) text = text.substring(hashAt + 1);

    if (text.startsWith("g=")) {
      const bytes = base64UrlToBytes(text.substring(2));
      return validate(JSON.parse(new TextDecoder().decode(bytes)));
    }
    if (text.startsWith("z=")) text = text.substring(2);

    const bytes = base64UrlToBytes(text);
    if (canCompress) {
      try {
        const raw = await pipe(bytes, new DecompressionStream("deflate-raw"));
        return validate(JSON.parse(new TextDecoder().decode(raw)));
      } catch {
        // NOTE: maybe an uncompressed code without its prefix
      }
    }
    return validate(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return undefined;
  }
}

/* <<- Startup ->> */

const PENDING_KEY = "pendingShare";

let shared: SharedState | undefined = undefined;

// NOTE: call (and await) before the first render
export async function loadShared(): Promise<void> {
  let pending: string | null = null;
  try {
    pending = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // NOTE: storage may be unavailable
  }
  if (pending !== null) shared = await decodeShare(pending);
  if (shared === undefined && window.location.hash.length > 1) {
    shared = await decodeShare(window.location.hash);
  }
  // NOTE: the link's symbols apply to this page only; the viewer's saved
  // ones stay as they were. Older links used 0 = no edge.
  if (shared !== undefined) {
    setEmptySymbols(sanitizeEmpty(shared.empty, LEGACY_EMPTY), false);
  }
}

// NOTE: validated by the caller (`decodeShare`); reloads the page
export function importShare(text: string): void {
  try {
    sessionStorage.setItem(PENDING_KEY, text);
  } catch {
    // NOTE: no storage: fall back to the URL hash
    const s = text.trim();
    window.location.hash = s.startsWith("{") ? "" : s.replace(/^.*#/, "");
  }
  history.replaceState(null, "", window.location.pathname);
  window.location.reload();
}

export function sharedDirected(): boolean | undefined {
  return shared?.directed;
}

export function sharedSettings(): Partial<Settings> | undefined {
  if (shared?.session === undefined) return undefined;
  const parts = partsOf(shared);
  const out = sanitizeShared(shared.session.settings, settingKeys(parts));
  // NOTE: an exact layout is only exact if the physics leaves it alone
  if (parts.layout && shared.session.exact === true) out.lockMode = true;
  return out;
}

// NOTE: the appearance the link brings, if any; the app shows a Keep / Revert
// bar for it
export function sharedAppearance(): Partial<Settings> | undefined {
  if (shared?.session === undefined) return undefined;
  if (!partsOf(shared).appearance) return undefined;
  const out = sanitizeShared(shared.session.settings, APPEARANCE_SETTINGS);
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sharedTestCases(): TestCases | undefined {
  if (shared === undefined) return undefined;
  const map = new Map<number, TestCase>();
  shared.tabs.forEach((t, i) =>
    map.set(i, {
      graphEdges: getDefaultGraph(),
      graphParChild: getDefaultGraph(),
      inputFormat: t.format === "parentChild" ? "parentChild" : "edges",
    }),
  );
  return map;
}

export function initialEdgesMode(id: number): EdgesMode {
  const mode = shared?.tabs[id]?.edgesMode;
  return mode === "matrix" || mode === "strings" ? mode : "list";
}

// NOTE: the structure and options of a tab that was shared in the Strings view
export function initialStrings(
  id: number,
): { kind: StringKind; options: StringOptions } | undefined {
  const t = shared?.tabs[id];
  if (t === undefined || !isStringKind(t.stringKind)) return undefined;
  return { kind: t.stringKind, options: sanitizeOptions(t.stringOpts) };
}

export function initialMatrixBase(id: number): 0 | 1 {
  return shared?.tabs[id]?.matrixBase === 1 ? 1 : 0;
}

/* <<- Pen annotations ->>
 * GraphCanvas owns the annotation canvas and registers how to read / restore
 * it here.
 */
interface AnnotationIO {
  get: () => Annotation | undefined;
  restore: (a: Annotation) => void;
}

let annotationIO: AnnotationIO | undefined = undefined;

export function registerAnnotationIO(io: AnnotationIO): void {
  annotationIO = io;
}

const FIELDS: [keyof SharedTab, string[]][] = [
  ["roots", ["graphInputRootsEdges", "graphInputRootsParChild"]],
  ["edges", ["graphInputEdges"]],
  ["nodeLabels", ["graphInputNodeLabelsEdges", "graphInputNodeLabelsParChild"]],
  ["parent", ["graphInputParent"]],
  ["child", ["graphInputChild"]],
  ["edgeLabels", ["graphInputEdgeLabels"]],
  ["nodeWeights", ["graphInputNodeWeights"]],
  ["strings", ["graphInputStrings"]],
];

// NOTE: id of the textarea holding `field` for a tab of this format
function fieldId(field: keyof SharedTab, format: InputFormat): string {
  const ids = FIELDS.find(([f]) => f === field)![1];
  return ids.length === 1 || format === "edges" ? ids[0] : ids[1];
}

function padEdge(e: string, tab: number, format: InputFormat): string {
  const [u, v, k] = e.split(" ");
  return [padNode(u, tab, format), padNode(v, tab, format), k].join(" ");
}

function stripEdge(e: string): string {
  const [u, v, k] = e.split(" ");
  return [stripNode(u), stripNode(v), k].join(" ");
}

// NOTE: the shared layout, re-padded for the new testcase ids
function pendingLayout(state: SharedState): GraphLayout {
  const layout: GraphLayout = { nodes: {}, edges: {}, markOrder: [] };
  state.tabs.forEach((t, i) => {
    if (t.layout === undefined) return;
    for (const [u, n] of Object.entries(t.layout.nodes ?? {})) {
      layout.nodes[padNode(u, i, t.format)] = n;
    }
    for (const [e, c] of Object.entries(t.layout.edges ?? {})) {
      layout.edges[padEdge(e, i, t.format)] = c;
    }
  });
  for (const [i, u] of state.session?.markOrder ?? []) {
    const t = state.tabs[i];
    if (t !== undefined) layout.markOrder.push(padNode(u, i, t.format));
  }
  return layout;
}

/* Fills the textareas of a shared state. GraphInput parses its textareas
 * 100ms after mounting, so this runs first (same trick as createTestCase).
 */
export function applySharedInputs(): void {
  if (shared === undefined) return;
  const state = shared;
  const parts = partsOf(state);
  if (state.session !== undefined && parts.layout) {
    setPendingLayout(pendingLayout(state));
  }
  setTimeout(() => {
    state.tabs.forEach((t, i) => {
      for (const [field] of FIELDS) {
        if (field === "layout") continue;
        const el = document.getElementById(
          fieldId(field, t.format) + i,
        ) as HTMLTextAreaElement | null;
        if (el !== null) el.value = String(t[field] ?? "");
      }
    });
    history.replaceState(null, "", window.location.pathname);
  }, 50);
  const annotation = parts.annotations ? state.session?.annotation : undefined;
  if (annotation !== undefined) {
    // NOTE: after the canvases got their final size
    setTimeout(() => annotationIO?.restore(annotation), 300);
  }
  // NOTE: links are untrusted input, so the list is validated field by field
  const texts = parts.annotations ? deserializeTexts(state.session?.texts) : [];
  if (texts.length > 0) {
    // NOTE: blocks are anchored to the sender's canvas; keep them in view here
    const from = validSize(state.session?.canvas)
      ? state.session!.canvas
      : undefined;
    const here = getCanvasSize();
    setTexts(
      here === undefined
        ? texts
        : texts.map((t) => ({ ...t, ...fitByCanvas(t, from, here, 20) })),
    );
  }
}

/* <<- Building ->> */

// NOTE: what `buildShareState` reads from the page; kept apart from the
// assembling so that part can be tested without a DOM
export interface ShareInput {
  directed: boolean;
  tabs: SharedTab[]; // with `layout` filled in when it is available
  empty: EmptySymbols;
  settings: Settings;
  markOrder: [number, string][];
  annotation?: Annotation;
  texts?: TextAnnotation[];
  canvas?: Size;
}

/* Keeps only what `parts` asks for. The graph text is always kept. */
export function assembleShareState(
  parts: ShareParts,
  input: ShareInput,
): SharedState {
  const state: SharedState = {
    v: 2,
    directed: input.directed,
    tabs: input.tabs.map((t) => {
      const { layout, ...rest } = t;
      return parts.layout && layout !== undefined ? { ...rest, layout } : rest;
    }),
    empty: input.empty,
  };
  const list = partsToList(parts);
  if (list.length > 0) state.parts = list;
  if (!hasSession(parts)) return state;

  const settings: Record<string, unknown> = {};
  for (const k of settingKeys(parts)) settings[k] = input.settings[k];
  const session: SessionState = {
    settings: settings as Partial<Settings>,
    markOrder: parts.layout ? input.markOrder : [],
  };
  if (parts.layout) session.exact = true;
  if (parts.annotations) {
    if (input.annotation !== undefined) session.annotation = input.annotation;
    if (input.texts !== undefined && input.texts.length > 0) {
      session.texts = input.texts;
    }
  }
  if ((parts.layout || parts.annotations) && input.canvas !== undefined) {
    session.canvas = input.canvas;
  }
  state.session = session;
  return state;
}

function value(id: string): string {
  const el = document.getElementById(id) as HTMLTextAreaElement | null;
  return el?.value ?? "";
}

export function buildShareState(
  parts: ShareParts,
  directed: boolean,
  tabs: number[],
  testCases: TestCases,
  settings: Settings,
): SharedState {
  const ids = tabs.filter((id) => testCases.has(id));
  const layout = parts.layout ? getGraphLayout() : undefined;
  const owner = new Map<string, number>(); // padded node -> tab index

  const sharedTabs = ids.map((id, i) => {
    const testCase = testCases.get(id)!;
    const format = testCase.inputFormat;
    const el = document.getElementById("graphInputEdges" + id);
    const mode = el?.getAttribute("data-edges-mode");
    const tab = {
      format,
      edgesMode: mode === "matrix" || mode === "strings" ? mode : "list",
      matrixBase: el?.getAttribute("data-matrix-base") === "1" ? 1 : 0,
    } as SharedTab;
    for (const [field] of FIELDS) {
      (tab[field] as string) = value(fieldId(field, format) + id);
    }
    if (tab.edgesMode === "strings") {
      const box = document.getElementById("graphInputStrings" + id);
      const kind = box?.getAttribute("data-kind");
      if (isStringKind(kind)) tab.stringKind = kind;
      try {
        tab.stringOpts = sanitizeOptions(
          JSON.parse(box?.getAttribute("data-options") ?? "null"),
        );
      } catch {
        // NOTE: unreadable options: the receiver uses the defaults
      }
    } else {
      delete tab.strings; // NOTE: keep links of other tabs short
    }

    if (layout !== undefined) {
      const graph =
        format === "edges" ? testCase.graphEdges : testCase.graphParChild;
      const tabLayout: TabLayout = { nodes: {}, edges: {} };
      for (const u of graph.nodes) {
        const n = layout.nodes[u];
        if (n === undefined) continue;
        tabLayout.nodes[stripNode(u)] = n;
        owner.set(u, i);
      }
      for (const e of [...graph.edges, ...graph.selfLoops]) {
        const c = layout.edges[e];
        if (c !== undefined) tabLayout.edges[stripEdge(e)] = c;
      }
      tab.layout = tabLayout;
    }
    return tab;
  });

  const canvas = getCanvasSize();
  return assembleShareState(parts, {
    directed,
    tabs: sharedTabs,
    empty: getEmptySymbols(),
    settings,
    markOrder: (layout?.markOrder ?? [])
      .filter((u) => owner.has(u))
      .map((u): [number, string] => [owner.get(u)!, stripNode(u)]),
    annotation: parts.annotations ? annotationIO?.get() : undefined,
    texts: parts.annotations ? serializeTexts(getTexts()) : undefined,
    canvas:
      canvas === undefined
        ? undefined
        : { w: Math.round(canvas.w), h: Math.round(canvas.h) },
  });
}

export async function buildShareCode(
  parts: ShareParts,
  directed: boolean,
  tabs: number[],
  testCases: TestCases,
  settings: Settings,
): Promise<string> {
  return encodeState(
    buildShareState(parts, directed, tabs, testCases, settings),
  );
}

export function shareUrl(code: string): string {
  const url = new URL(window.location.href);
  url.hash = code.startsWith("g=") ? code : "z=" + code;
  return url.toString();
}

// NOTE: readable JSON, what "Download file" saves
export function shareFileText(
  parts: ShareParts,
  directed: boolean,
  tabs: number[],
  testCases: TestCases,
  settings: Settings,
): string {
  return JSON.stringify(
    buildShareState(parts, directed, tabs, testCases, settings),
    null,
    2,
  );
}

export function downloadText(name: string, text: string, type: string): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
