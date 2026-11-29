import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Settings } from "../types";
import type { SharedState, SharedTab, ShareInput } from "./shareState";
import {
  ALGO_SETTINGS,
  APPEARANCE_SETTINGS,
  EVERYTHING,
  GRAPH_ONLY,
  MODE_SETTINGS,
  ShareParts,
} from "./shareParts";

// NOTE: the canvas module is not needed to read or write a share state
const setPendingLayout = vi.fn();
vi.mock("./animateGraph", () => ({
  getGraphLayout: () => ({ nodes: {}, edges: {}, markOrder: [] }),
  getCanvasSize: () => undefined,
  setPendingLayout: (...a: unknown[]) => setPendingLayout(...a),
}));

type Mod = typeof import("./shareState");

async function load(hash = "", pending?: string): Promise<Mod> {
  const store = new Map<string, string>();
  if (pending !== undefined) store.set("pendingShare", pending);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal("localStorage", undefined);
  vi.stubGlobal("window", { location: { hash, pathname: "/" } });
  vi.resetModules();
  return import("./shareState");
}

const tab = (over: Partial<SharedTab> = {}): SharedTab => ({
  format: "edges",
  edgesMode: "list",
  matrixBase: 0,
  roots: "",
  edges: "1 2\n2 3",
  nodeLabels: "",
  nodeWeights: "",
  parent: "",
  child: "",
  edgeLabels: "",
  ...over,
});

// NOTE: every settings key, with a recognisable value
const settings = (): Settings => {
  const s: Record<string, unknown> = {};
  for (const k of MODE_SETTINGS) s[k] = true;
  for (const k of ALGO_SETTINGS) {
    s[k] = k.startsWith("show") ? true : k === "treeDpKind" ? "cover" : k === "secondMstKind" ? "edge" : "v";
  }
  for (const k of APPEARANCE_SETTINGS) {
    s[k] = k === "markBorder" ? "single" : k === "darkMode" ? true : 7;
  }
  s.drawMode = "pen";
  s.penThickness = 9;
  return s as unknown as Settings;
};

const input = (over: Partial<ShareInput> = {}): ShareInput => ({
  directed: true,
  tabs: [
    tab({ layout: { nodes: { "1": { x: 1, y: 2, c: 3, s: true } }, edges: { "1 2 0": 2 } } }),
    tab({ edges: "a b" }),
  ],
  empty: { matrix: "_", weight: "_", label: "_" },
  settings: settings(),
  markOrder: [[0, "1"]],
  annotation: { data: "data:image/png;base64,AAAA", w: 10, h: 10 },
  texts: [
    { id: "t", x: 1, y: 2, text: "hi", color: 1, size: 12, bold: false, italic: false, strike: false },
  ],
  canvas: { w: 800, h: 600 },
  ...over,
});

const only = (p: keyof ShareParts): ShareParts => ({ ...GRAPH_ONLY, [p]: true });

let mod: Mod;
beforeEach(async () => {
  setPendingLayout.mockClear();
  mod = await load();
});
afterEach(() => vi.unstubAllGlobals());

describe("assembleShareState", () => {
  it("graph only: just the text, directed flag and empty symbols", () => {
    const s = mod.assembleShareState(GRAPH_ONLY, input());
    expect(s.v).toBe(2);
    expect(s.directed).toBe(true);
    expect(s.parts).toBeUndefined();
    expect(s.session).toBeUndefined();
    expect(s.tabs.map((t) => t.edges)).toEqual(["1 2\n2 3", "a b"]);
    expect(s.tabs.every((t) => t.layout === undefined)).toBe(true);
    expect(s.empty).toEqual({ matrix: "_", weight: "_", label: "_" });
  });

  it("layout: per-tab layout, marks, canvas and the exact flag", () => {
    const s = mod.assembleShareState(only("layout"), input());
    expect(s.parts).toEqual(["layout"]);
    expect(s.tabs[0].layout?.nodes["1"]).toEqual({ x: 1, y: 2, c: 3, s: true });
    expect(s.session?.exact).toBe(true);
    expect(s.session?.markOrder).toEqual([[0, "1"]]);
    expect(s.session?.canvas).toEqual({ w: 800, h: 600 });
    expect(s.session?.settings).toEqual({});
    expect(s.session?.annotation).toBeUndefined();
    expect(s.session?.texts).toBeUndefined();
  });

  it("modes only: the mode keys and nothing else", () => {
    const s = mod.assembleShareState(only("modes"), input());
    expect(Object.keys(s.session!.settings).sort()).toEqual([...MODE_SETTINGS].sort());
    expect(s.session?.exact).toBeUndefined();
    expect(s.session?.markOrder).toEqual([]);
    expect(s.tabs[0].layout).toBeUndefined();
    expect(s.session?.canvas).toBeUndefined();
  });

  it("algos only: toggles and their inputs", () => {
    const s = mod.assembleShareState(only("algos"), input());
    expect(Object.keys(s.session!.settings).sort()).toEqual([...ALGO_SETTINGS].sort());
  });

  it("appearance only: never leaks tool state", () => {
    const s = mod.assembleShareState(only("appearance"), input());
    const keys = Object.keys(s.session!.settings);
    expect(keys.sort()).toEqual([...APPEARANCE_SETTINGS].sort());
    expect(keys).not.toContain("drawMode");
    expect(keys).not.toContain("penThickness");
  });

  it("annotations only: strokes, text and canvas size, no layout", () => {
    const s = mod.assembleShareState(only("annotations"), input());
    expect(s.session?.annotation?.w).toBe(10);
    expect(s.session?.texts).toHaveLength(1);
    expect(s.session?.canvas).toEqual({ w: 800, h: 600 });
    expect(s.session?.exact).toBeUndefined();
    expect(s.tabs[0].layout).toBeUndefined();
  });

  it("omits empty annotations", () => {
    const s = mod.assembleShareState(only("annotations"), input({ annotation: undefined, texts: [] }));
    expect(s.session?.annotation).toBeUndefined();
    expect(s.session?.texts).toBeUndefined();
  });

  it("everything: all parts present", () => {
    const s = mod.assembleShareState(EVERYTHING, input());
    expect(s.parts).toHaveLength(5);
    expect(s.session?.exact).toBe(true);
    expect(s.session?.annotation).toBeDefined();
    expect(Object.keys(s.session!.settings)).toHaveLength(
      MODE_SETTINGS.length + ALGO_SETTINGS.length + APPEARANCE_SETTINGS.length,
    );
  });

  it("does not mutate its input", () => {
    const i = input();
    const copy = JSON.stringify(i);
    mod.assembleShareState(GRAPH_ONLY, i);
    expect(JSON.stringify(i)).toBe(copy);
  });

  it("links get shorter the fewer parts they carry", async () => {
    const sizes: number[] = [];
    for (const p of [GRAPH_ONLY, only("modes"), EVERYTHING]) {
      sizes.push((await mod.encodeState(mod.assembleShareState(p, input()))).length);
    }
    expect(sizes[0]).toBeLessThan(sizes[1]);
    expect(sizes[1]).toBeLessThan(sizes[2]);
  });
});

describe("encode / decode", () => {
  it("round-trips every combination of parts", async () => {
    const ids: (keyof ShareParts)[] = ["layout", "modes", "algos", "appearance", "annotations"];
    for (let mask = 0; mask < 32; mask++) {
      const parts = { ...GRAPH_ONLY };
      ids.forEach((id, i) => (parts[id] = ((mask >> i) & 1) === 1));
      const state = mod.assembleShareState(parts, input());
      const code = await mod.encodeState(state);
      expect(await mod.decodeShare(code), `mask ${mask}`).toEqual(JSON.parse(JSON.stringify(state)));
    }
  });

  it("accepts a link, a #z= hash, the bare code and the file JSON", async () => {
    const state = mod.assembleShareState(only("modes"), input());
    const code = await mod.encodeState(state);
    const want = JSON.parse(JSON.stringify(state));
    expect(await mod.decodeShare(`https://x.test/app#z=${code}`)).toEqual(want);
    expect(await mod.decodeShare(`#z=${code}`)).toEqual(want);
    expect(await mod.decodeShare(`z=${code}`)).toEqual(want);
    expect(await mod.decodeShare(`  ${code}\n`)).toEqual(want);
    expect(await mod.decodeShare(JSON.stringify(state, null, 2))).toEqual(want);
  });

  it("accepts the uncompressed g= form (old links and no compression support)", async () => {
    const state = mod.assembleShareState(GRAPH_ONLY, input());
    const b64 = btoa(JSON.stringify(state)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(await mod.decodeShare("g=" + b64)).toEqual(JSON.parse(JSON.stringify(state)));
    expect(await mod.decodeShare("https://x.test/#g=" + b64)).toBeDefined();
  });

  it("rejects junk", async () => {
    for (const bad of ["", "   ", "{", "{}", '{"v":3,"tabs":[{}]}', '{"v":2,"tabs":[]}', "not a code", "z=@@@@"]) {
      expect(await mod.decodeShare(bad), bad).toBeUndefined();
    }
  });

  it("shareUrl puts the code in the hash", () => {
    vi.stubGlobal("window", { location: { href: "https://x.test/app?a=1" } });
    expect(mod.shareUrl("abc")).toBe("https://x.test/app?a=1#z=abc");
    expect(mod.shareUrl("g=abc")).toBe("https://x.test/app?a=1#g=abc");
  });
});

describe("partsOf", () => {
  const base = (): SharedState => ({ v: 2, directed: false, tabs: [tab()] });

  it("graph only without session or parts", () => {
    expect(mod.partsOf(base())).toEqual(GRAPH_ONLY);
  });

  it("older sessions mean layout + modes + algos + drawings", () => {
    const s: SharedState = { ...base(), session: { settings: {}, markOrder: [] } };
    expect(mod.partsOf(s)).toEqual({
      layout: true,
      modes: true,
      algos: true,
      appearance: false,
      annotations: true,
    });
  });

  it("explicit parts win", () => {
    const s: SharedState = { ...base(), parts: ["appearance"], session: { settings: {}, markOrder: [] } };
    expect(mod.partsOf(s)).toEqual({ ...GRAPH_ONLY, appearance: true });
  });
});

describe("opening a link", () => {
  async function open(parts: ShareParts, over: Partial<ShareInput> = {}, edit?: (s: SharedState) => void) {
    const state = mod0().assembleShareState(parts, input(over));
    edit?.(state);
    const code = await mod0().encodeState(state);
    const m = await load("#z=" + code);
    await m.loadShared();
    return m;
  }
  const mod0 = () => mod;

  it("graph only: nothing but the graph", async () => {
    const m = await open(GRAPH_ONLY);
    expect(m.sharedSettings()).toBeUndefined();
    expect(m.sharedAppearance()).toBeUndefined();
    expect(m.sharedDirected()).toBe(true);
    expect(m.sharedTestCases()?.size).toBe(2);
  });

  it("exact layout turns Lock Mode on", async () => {
    const m = await open(only("layout"));
    expect(m.sharedSettings()).toEqual({ lockMode: true });
  });

  it("layout + modes: lock wins over the sender's own lock setting", async () => {
    const m = await open({ ...GRAPH_ONLY, layout: true, modes: true }, { settings: { ...settings(), lockMode: false } });
    expect(m.sharedSettings()?.lockMode).toBe(true);
    expect(m.sharedSettings()?.treeMode).toBe(true);
  });

  it("modes without layout leave lock alone", async () => {
    const m = await open(only("modes"), { settings: { ...settings(), lockMode: false } });
    expect(m.sharedSettings()?.lockMode).toBe(false);
  });

  it("older session links keep their behaviour: no forced lock, no appearance", async () => {
    const m = await open(EVERYTHING, {}, (s) => {
      delete s.parts;
      delete s.session!.exact;
    });
    const got = m.sharedSettings()!;
    expect(got.lockMode).toBe(true); // the sender's own value, unchanged
    expect(got.darkMode).toBeUndefined();
    expect(m.sharedAppearance()).toBeUndefined();
  });

  it("older link whose sender had Lock off stays off", async () => {
    const m = await open(EVERYTHING, { settings: { ...settings(), lockMode: false } }, (s) => {
      delete s.parts;
      delete s.session!.exact;
    });
    expect(m.sharedSettings()?.lockMode).toBe(false);
  });

  it("appearance is reported separately and kept out of the work settings when not asked", async () => {
    const m = await open(only("appearance"));
    expect(m.sharedAppearance()).toMatchObject({ darkMode: true, nodeRadius: 7, markBorder: "single" });
    const m2 = await open(only("modes"));
    expect(m2.sharedAppearance()).toBeUndefined();
  });

  it("ignores settings the link carries beyond its declared parts", async () => {
    const m = await open(only("modes"), {}, (s) => {
      Object.assign(s.session!.settings, { darkMode: true, showBridges: true, drawMode: "pen" });
    });
    const got = m.sharedSettings()!;
    expect(got.darkMode).toBeUndefined();
    expect(got.showBridges).toBeUndefined();
    expect((got as Record<string, unknown>).drawMode).toBeUndefined();
  });

  it("drops badly typed values from an untrusted link", async () => {
    const m = await open(EVERYTHING, {}, (s) => {
      Object.assign(s.session!.settings, { treeMode: "yes", nodeRadius: "big", treeDpKind: "nope" });
    });
    const got = m.sharedSettings()!;
    expect(got.treeMode).toBeUndefined();
    expect(got.nodeRadius).toBeUndefined();
    expect(got.treeDpKind).toBeUndefined();
    expect(m.sharedAppearance()?.nodeRadius).toBeUndefined();
  });

  it("only places a layout when the link carries one", async () => {
    vi.useFakeTimers();
    try {
      const withLayout = await open(only("layout"));
      withLayout.applySharedInputs();
      expect(setPendingLayout).toHaveBeenCalledTimes(1);
      const layout = setPendingLayout.mock.calls[0][0];
      expect(layout.nodes["1"]).toEqual({ x: 1, y: 2, c: 3, s: true });
      expect(layout.markOrder).toEqual(["1"]);

      setPendingLayout.mockClear();
      const without = await open(only("modes"));
      without.applySharedInputs();
      expect(setPendingLayout).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("applies the sender's empty symbols to this page only", async () => {
    const m = await open(GRAPH_ONLY, { empty: { matrix: "0", weight: "-", label: "?" } });
    expect(m.sharedDirected()).toBe(true);
    const es = await import("./emptySymbols");
    expect(es.getEmptySymbols()).toEqual({ matrix: "0", weight: "-", label: "?" });
  });

  it("opens an import that was stored for the reload", async () => {
    const state = mod.assembleShareState(only("modes"), input());
    const m = await load("", JSON.stringify(state));
    await m.loadShared();
    expect(m.sharedSettings()?.treeMode).toBe(true);
  });

  it("a broken link opens as an empty page, not a crash", async () => {
    const m = await load("#z=garbage!!");
    await m.loadShared();
    expect(m.sharedTestCases()).toBeUndefined();
    expect(m.sharedSettings()).toBeUndefined();
    expect(m.sharedAppearance()).toBeUndefined();
  });
});
