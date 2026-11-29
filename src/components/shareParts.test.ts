import { afterEach, describe, expect, it, vi } from "vitest";
import { ALGOS } from "./algoRegistry";
import {
  ALGO_SETTINGS,
  APPEARANCE_SETTINGS,
  EVERYTHING,
  GRAPH_ONLY,
  LEGACY_SESSION,
  MODE_SETTINGS,
  PERSISTED_APPEARANCE,
  SHARE_PART_INFO,
  hasAnySetting,
  hasSession,
  loadShareParts,
  partsFromList,
  partsToList,
  saveShareParts,
  sanitizeShared,
  settingKeys,
} from "./shareParts";

// NOTE: what the single "session" mode of older links carried
const OLD_SESSION_SETTINGS = [
  "testCaseBoundingBoxes",
  "showComponents",
  "showEBCC",
  "showVBCC",
  "showBridges",
  "showMSTs",
  "showSecondMST",
  "showMSTQuery",
  "showShortestPaths",
  "showTopoSort",
  "showTreeDiameter",
  "showTreeInfo",
  "showEuler",
  "showFlow",
  "showMatching",
  "showDfsOrder",
  "showCycle",
  "showCondensation",
  "showCentroid",
  "showHLD",
  "showSack",
  "showCentroidDecomp",
  "showVirtualTree",
  "showTreeDp",
  "spSource",
  "spTarget",
  "treeRoot",
  "lcaU",
  "lcaV",
  "flowSource",
  "flowSink",
  "dfsRoot",
  "vtNodes",
  "treeDpKind",
  "secondMstKind",
  "mqU",
  "mqV",
  "mqW",
  "labelOffset",
  "treeMode",
  "bipartiteMode",
  "gridMode",
  "lockMode",
  "markedNodes",
  "fixedMode",
  "multiedgeMode",
  "edgePhysics",
];

afterEach(() => vi.unstubAllGlobals());

describe("setting groups", () => {
  it("modes + algos cover everything older session links carried", () => {
    const now = new Set<string>([...MODE_SETTINGS, ...ALGO_SETTINGS]);
    for (const k of OLD_SESSION_SETTINGS) expect(now.has(k), k).toBe(true);
  });

  it("do not overlap", () => {
    const all = [...MODE_SETTINGS, ...ALGO_SETTINGS, ...APPEARANCE_SETTINGS];
    expect(new Set(all).size).toBe(all.length);
  });

  it("algos include the toggle and every input of each registry entry", () => {
    for (const a of ALGOS) {
      expect(ALGO_SETTINGS).toContain(a.settingsName);
      for (const i of a.inputs ?? []) expect(ALGO_SETTINGS).toContain(i.field);
      if (a.choice) expect(ALGO_SETTINGS).toContain(a.choice.field);
    }
  });

  it("appearance never includes work state or pen tools", () => {
    for (const k of ["drawMode", "markColor", "penThickness", "settingsFormat"]) {
      expect(APPEARANCE_SETTINGS).not.toContain(k);
    }
  });

  it("persisted appearance is a subset of appearance", () => {
    for (const k of PERSISTED_APPEARANCE) expect(APPEARANCE_SETTINGS).toContain(k);
    expect(PERSISTED_APPEARANCE).not.toContain("markBorder");
  });

  it("settingKeys follows the chosen parts", () => {
    expect(settingKeys(GRAPH_ONLY)).toEqual([]);
    expect(settingKeys({ ...GRAPH_ONLY, modes: true })).toEqual(MODE_SETTINGS);
    expect(settingKeys({ ...GRAPH_ONLY, appearance: true })).toEqual(APPEARANCE_SETTINGS);
    expect(settingKeys({ ...GRAPH_ONLY, layout: true, annotations: true })).toEqual([]);
    expect(settingKeys(EVERYTHING)).toHaveLength(
      MODE_SETTINGS.length + ALGO_SETTINGS.length + APPEARANCE_SETTINGS.length,
    );
  });
});

describe("parts helpers", () => {
  it("lists parts in a stable order and reads them back", () => {
    expect(partsToList(GRAPH_ONLY)).toEqual([]);
    expect(partsToList(EVERYTHING)).toEqual(SHARE_PART_INFO.map((p) => p.id));
    for (const p of [GRAPH_ONLY, EVERYTHING, LEGACY_SESSION, { ...GRAPH_ONLY, algos: true }]) {
      expect(partsFromList(partsToList(p))).toEqual(p);
    }
  });

  it("ignores junk in a list", () => {
    expect(partsFromList(["modes", "nope", 3, null])).toEqual({ ...GRAPH_ONLY, modes: true });
    expect(partsFromList("modes")).toEqual(GRAPH_ONLY);
    expect(partsFromList(undefined)).toEqual(GRAPH_ONLY);
    expect(partsFromList(["__proto__", "toString"])).toEqual(GRAPH_ONLY);
  });

  it("hasSession / hasAnySetting", () => {
    expect(hasSession(GRAPH_ONLY)).toBe(false);
    expect(hasSession({ ...GRAPH_ONLY, annotations: true })).toBe(true);
    expect(hasSession({ ...GRAPH_ONLY, layout: true })).toBe(true);
    expect(hasAnySetting({ ...GRAPH_ONLY, layout: true })).toBe(false);
    expect(hasAnySetting({ ...GRAPH_ONLY, algos: true })).toBe(true);
  });

  it("legacy sessions had layout, modes, algos and drawings but no appearance", () => {
    expect(LEGACY_SESSION).toEqual({
      layout: true,
      modes: true,
      algos: true,
      appearance: false,
      annotations: true,
    });
  });
});

describe("remembered choice", () => {
  const fake = (init: Record<string, string> = {}) => {
    const data = new Map(Object.entries(init));
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      data,
    };
  };

  it("defaults to graph only", () => {
    vi.stubGlobal("localStorage", fake());
    expect(loadShareParts()).toEqual(GRAPH_ONLY);
  });

  it("round-trips through storage", () => {
    const st = fake();
    vi.stubGlobal("localStorage", st);
    saveShareParts({ ...GRAPH_ONLY, layout: true, appearance: true });
    expect(JSON.parse(st.data.get("shareParts")!)).toEqual(["layout", "appearance"]);
    expect(loadShareParts()).toEqual({ ...GRAPH_ONLY, layout: true, appearance: true });
  });

  it("survives corrupt or missing storage", () => {
    vi.stubGlobal("localStorage", fake({ shareParts: "{oops" }));
    expect(loadShareParts()).toEqual(GRAPH_ONLY);
    vi.stubGlobal("localStorage", undefined);
    expect(loadShareParts()).toEqual(GRAPH_ONLY);
    expect(() => saveShareParts(EVERYTHING)).not.toThrow();
  });
});

describe("sanitizeShared", () => {
  const all = [...MODE_SETTINGS, ...ALGO_SETTINGS, ...APPEARANCE_SETTINGS];

  it("keeps well-typed values", () => {
    const out = sanitizeShared(
      {
        treeMode: true,
        showBridges: false,
        nodeRadius: 20,
        darkMode: true,
        markBorder: "single",
        spSource: "a",
        treeDpKind: "cover",
        labelOffset: -3,
      },
      all,
    );
    expect(out).toEqual({
      treeMode: true,
      showBridges: false,
      nodeRadius: 20,
      darkMode: true,
      markBorder: "single",
      spSource: "a",
      treeDpKind: "cover",
      labelOffset: -3,
    });
  });

  it("drops wrong types", () => {
    const out = sanitizeShared(
      {
        treeMode: "yes",
        nodeRadius: "20",
        darkMode: 1,
        markBorder: "triple",
        spSource: 5,
        treeDpKind: "bogus",
        tension: NaN,
        edgeLength: Infinity,
      },
      all,
    );
    expect(out).toEqual({});
  });

  it("drops keys that are not allowed", () => {
    const out = sanitizeShared({ treeMode: true, darkMode: true, drawMode: "pen" }, MODE_SETTINGS);
    expect(out).toEqual({ treeMode: true });
  });

  it("clamps absurd numbers and long text", () => {
    const out = sanitizeShared(
      { nodeRadius: 1e9, fontSize: -1e9, spSource: "x".repeat(500), vtNodes: "x".repeat(200) },
      all,
    );
    expect(out.nodeRadius).toBe(1000);
    expect(out.fontSize).toBe(-1000);
    expect(out.spSource).toBeUndefined();
    expect(out.vtNodes).toBe("x".repeat(200));
  });

  it("tolerates non-objects", () => {
    for (const raw of [null, undefined, 3, "x", []]) {
      expect(sanitizeShared(raw, all)).toEqual({});
    }
  });
});
