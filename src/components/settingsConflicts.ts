import { Settings } from "../types";

import { ALGOS } from "./algoRegistry";

/* NOTE: <<- Summary ->>
 * Single source of truth for toggles that exclude each other: turning on the
 * key on the left turns off every key listed for it. Used by both toggle
 * components to apply the rule and to explain it on hover.
 */

type Key = keyof Settings;

export const CONFLICTS: Partial<Record<Key, Key[]>> = {
  bipartiteMode: [
    "treeMode",
    "gridMode",
    "topoMode",
    "showComponents",
    "showVBCC",
    "showEBCC",
  ],
  treeMode: ["bipartiteMode", "gridMode", "topoMode"],
  gridMode: ["treeMode", "bipartiteMode", "topoMode"],
  topoMode: ["treeMode", "bipartiteMode", "gridMode"],
  showComponents: ["bipartiteMode", "showVBCC", "showEBCC"],
  showBridges: ["showVBCC", "showEBCC"],
  showVBCC: ["showEBCC", "bipartiteMode", "showComponents", "showBridges"],
  showEBCC: ["showVBCC", "bipartiteMode", "showComponents", "showBridges"],
};

const MODE_NAMES: Partial<Record<Key, string>> = {
  treeMode: "Tree Mode",
  bipartiteMode: "Bipartite Mode",
  gridMode: "Grid Mode",
  topoMode: "Topological Mode",
};

export function conflictsOf(key: Key): Key[] {
  return CONFLICTS[key] ?? [];
}

export function settingName(key: Key, directed: boolean): string {
  const mode = MODE_NAMES[key];
  if (mode !== undefined) return mode;
  const algo = ALGOS.find((a) => a.settingsName === key);
  if (algo !== undefined) return algo.name(directed);
  return String(key);
}

// NOTE: settings that are mirrored to localStorage when toggled
const PERSISTED: Key[] = ["darkMode", "markedNodes", "edgePhysics"];

export function applyToggle(
  prev: Settings,
  key: Key,
  value: boolean,
): Settings {
  const next: Settings = { ...prev, [key]: value };
  if (value) {
    for (const other of conflictsOf(key)) {
      (next[other] as boolean) = false;
    }
  }
  if (PERSISTED.includes(key)) {
    try {
      localStorage.setItem(key, String(next[key]));
    } catch {
      // NOTE: storage may be unavailable (private mode)
    }
  }
  return next;
}
