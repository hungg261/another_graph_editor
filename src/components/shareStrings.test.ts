import { afterEach, describe, expect, it, vi } from "vitest";
import type { SharedState, SharedTab } from "./shareState";
import { DEFAULT_OPTIONS } from "./stringStructures";

vi.mock("./animateGraph", () => ({
  getGraphLayout: () => ({ nodes: {}, edges: {}, markOrder: [] }),
  getCanvasSize: () => undefined,
  setPendingLayout: () => {},
}));

type Mod = typeof import("./shareState");

async function open(state: SharedState): Promise<Mod> {
  const mod0 = await import("./shareState");
  const code = await mod0.encodeState(state);
  vi.stubGlobal("sessionStorage", {
    getItem: () => null,
    removeItem: () => {},
    setItem: () => {},
  });
  vi.stubGlobal("localStorage", undefined);
  vi.stubGlobal("window", { location: { hash: "#z=" + code, pathname: "/" } });
  vi.resetModules();
  const mod = await import("./shareState");
  await mod.loadShared();
  return mod;
}

const tab = (over: Partial<SharedTab> = {}): SharedTab => ({
  format: "edges",
  edgesMode: "list",
  matrixBase: 0,
  roots: "",
  edges: "0 1 a",
  nodeLabels: "",
  nodeWeights: "",
  parent: "",
  child: "",
  edgeLabels: "",
  ...over,
});

const state = (tabs: SharedTab[]): SharedState => ({
  v: 2,
  directed: true,
  tabs,
  empty: { matrix: "_", weight: "_", label: "_" },
});

afterEach(() => vi.unstubAllGlobals());

describe("sharing a tab in the Strings view", () => {
  it("brings back the view, the structure and its options", async () => {
    const m = await open(
      state([
        tab({
          edgesMode: "strings",
          strings: "he\nshe",
          stringKind: "ahoCorasick",
          stringOpts: { ...DEFAULT_OPTIONS, fail: false, bits: 8 },
        }),
        tab(),
      ]),
    );
    expect(m.initialEdgesMode(0)).toBe("strings");
    expect(m.initialStrings(0)).toEqual({
      kind: "ahoCorasick",
      options: { ...DEFAULT_OPTIONS, fail: false, bits: 8 },
    });
    expect(m.initialEdgesMode(1)).toBe("list");
    expect(m.initialStrings(1)).toBeUndefined();
  });

  it("does not trust the structure or options in a link", async () => {
    const m = await open(
      state([
        tab({
          edgesMode: "strings",
          stringKind: "nope" as never,
          stringOpts: { bits: 1e9, fail: "yes", maxLabel: -4 } as never,
        }),
        tab({
          edgesMode: "strings",
          stringKind: "trie",
          stringOpts: { bits: 1e9, fail: "yes", maxLabel: -4 } as never,
        }),
      ]),
    );
    expect(m.initialStrings(0)).toBeUndefined();
    expect(m.initialStrings(1)?.options).toEqual({
      ...DEFAULT_OPTIONS,
      bits: 64,
      maxLabel: 1,
    });
  });

  it("an unknown view name falls back to the edge list", async () => {
    const m = await open(state([tab({ edgesMode: "weird" as never })]));
    expect(m.initialEdgesMode(0)).toBe("list");
  });

  it("older links without any strings fields still open", async () => {
    const m = await open(state([tab()]));
    expect(m.initialEdgesMode(0)).toBe("list");
    expect(m.initialStrings(0)).toBeUndefined();
  });
});
