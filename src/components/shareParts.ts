import { Settings } from "../types";
import { ALGOS } from "./algoRegistry";

/* NOTE: <<- Summary ->>
 * What a share link can carry besides the graph text (which is always in).
 * Pure, so it can be tested without a browser.
 *
 * - layout:      node positions, node / edge paint and marks. The receiver
 *                gets them as they were drawn and Lock Mode is switched on so
 *                the physics cannot move anything.
 * - modes:       tree / bipartite / grid / lock / fixed / multi-edge / ... .
 * - algos:       which algorithms are on, and their inputs (source, root, ...).
 *                Generated from the registry, so new algorithms are included.
 * - appearance:  dark mode, sizes, lengths and forces. Applied to the receiver
 *                for this visit only; they can keep or revert it.
 * - annotations: pen strokes and text blocks.
 */

export type SharePart =
  | "layout"
  | "modes"
  | "algos"
  | "appearance"
  | "annotations";

export type ShareParts = Record<SharePart, boolean>;

export const SHARE_PART_INFO: { id: SharePart; label: string; desc: string }[] =
  [
    {
      id: "layout",
      label: "Exact layout",
      desc: "Node positions, paint and marks, locked so nothing drifts.",
    },
    {
      id: "modes",
      label: "Modes",
      desc: "Tree, bipartite, grid, lock, fixed, multi-edge, ...",
    },
    {
      id: "algos",
      label: "Algorithms",
      desc: "Which are on, and their inputs (source, root, ...).",
    },
    {
      id: "appearance",
      label: "Appearance",
      desc: "Dark mode, sizes, edge length and forces.",
    },
    {
      id: "annotations",
      label: "Drawings",
      desc: "Pen strokes and text blocks. Makes the link longer.",
    },
  ];

export const GRAPH_ONLY: ShareParts = {
  layout: false,
  modes: false,
  algos: false,
  appearance: false,
  annotations: false,
};

export const EVERYTHING: ShareParts = {
  layout: true,
  modes: true,
  algos: true,
  appearance: true,
  annotations: true,
};

// NOTE: what "graph + algorithms + drawing" links of older versions meant
export const LEGACY_SESSION: ShareParts = {
  layout: true,
  modes: true,
  algos: true,
  appearance: false,
  annotations: true,
};

type Key = keyof Settings;

export const MODE_SETTINGS: Key[] = [
  "testCaseBoundingBoxes",
  "labelOffset",
  "treeMode",
  "bipartiteMode",
  "gridMode",
  "topoMode",
  "relaxedMode",
  "lockMode",
  "markedNodes",
  "fixedMode",
  "multiedgeMode",
  "edgePhysics",
];

// NOTE: every toggle and input of every registered algorithm
export const ALGO_SETTINGS: Key[] = (() => {
  const keys = new Set<Key>();
  for (const a of ALGOS) {
    keys.add(a.settingsName);
    for (const i of a.inputs ?? []) keys.add(i.field);
    if (a.choice !== undefined) keys.add(a.choice.field);
  }
  return [...keys];
})();

export const APPEARANCE_SETTINGS: Key[] = [
  "darkMode",
  "nodeRadius",
  "fontSize",
  "nodeBorderWidthHalf",
  "edgeBorderWidthHalf",
  "edgeLength",
  "edgeLabelSeparation",
  "tension",
  "nodeRepulsion",
  "markBorder",
];

// NOTE: appearance values that the settings panel keeps in localStorage
// under the same name; "Keep" writes these
export const PERSISTED_APPEARANCE: Key[] = APPEARANCE_SETTINGS.filter(
  (k) => k !== "markBorder",
);

export function settingKeys(parts: ShareParts): Key[] {
  return [
    ...(parts.modes ? MODE_SETTINGS : []),
    ...(parts.algos ? ALGO_SETTINGS : []),
    ...(parts.appearance ? APPEARANCE_SETTINGS : []),
  ];
}

export function hasAnySetting(parts: ShareParts): boolean {
  return parts.modes || parts.algos || parts.appearance;
}

export function hasSession(parts: ShareParts): boolean {
  return parts.layout || parts.annotations || hasAnySetting(parts);
}

export function partsToList(parts: ShareParts): SharePart[] {
  return SHARE_PART_INFO.map((p) => p.id).filter((id) => parts[id]);
}

// NOTE: untrusted (link / storage): unknown names are ignored
export function partsFromList(list: unknown): ShareParts {
  const out = { ...GRAPH_ONLY };
  if (!Array.isArray(list)) return out;
  const known = SHARE_PART_INFO.map((p) => p.id as string);
  for (const id of list) {
    if (typeof id === "string" && known.includes(id)) out[id as SharePart] = true;
  }
  return out;
}

const STORE_KEY = "shareParts";

export function loadShareParts(): ShareParts {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw !== null) return partsFromList(JSON.parse(raw));
  } catch {
    // NOTE: storage unavailable or corrupt: graph only
  }
  return { ...GRAPH_ONLY };
}

export function saveShareParts(parts: ShareParts): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(partsToList(parts)));
  } catch {
    // NOTE: storage may be unavailable
  }
}

/* <<- Validation of shared values ->> */

const NUMBER_KEYS = new Set<Key>([
  "labelOffset",
  "nodeRadius",
  "fontSize",
  "nodeBorderWidthHalf",
  "edgeBorderWidthHalf",
  "edgeLength",
  "edgeLabelSeparation",
  "tension",
  "nodeRepulsion",
]);

const MAX_TEXT = 200;

function choiceValues(key: Key): string[] | undefined {
  const a = ALGOS.find((x) => x.choice?.field === key);
  return a?.choice?.options.map((o) => o.value as string);
}

/* Keeps only the keys in `allowed` whose value has the right type. A link is
 * untrusted input, so nothing is taken on faith.
 */
export function sanitizeShared(
  raw: unknown,
  allowed: Iterable<Key>,
): Partial<Settings> {
  const out: Record<string, unknown> = {};
  if (raw === null || typeof raw !== "object") return out;
  const src = raw as Record<string, unknown>;
  for (const key of allowed) {
    if (!(key in src)) continue;
    const v = src[key];
    if (NUMBER_KEYS.has(key)) {
      if (typeof v === "number" && Number.isFinite(v)) {
        out[key] = Math.min(1000, Math.max(-1000, v));
      }
    } else if (key === "markBorder") {
      if (v === "single" || v === "double") out[key] = v;
    } else if (choiceValues(key) !== undefined) {
      if (typeof v === "string" && choiceValues(key)!.includes(v)) out[key] = v;
    } else if (
      key === "darkMode" ||
      key === "testCaseBoundingBoxes" ||
      key.endsWith("Mode") ||
      key.startsWith("show") ||
      key === "markedNodes" ||
      key === "edgePhysics"
    ) {
      if (typeof v === "boolean") out[key] = v;
    } else if (typeof v === "string" && v.length <= MAX_TEXT) {
      out[key] = v;
    }
  }
  return out as Partial<Settings>;
}
