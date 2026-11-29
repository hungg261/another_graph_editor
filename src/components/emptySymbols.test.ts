import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* NOTE: the module reads localStorage when it loads, so every test gets a
 * fresh copy with a fake storage installed first. */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

async function load(initial: Record<string, string> = {}) {
  const storage = fakeStorage(initial);
  vi.stubGlobal("localStorage", storage);
  vi.resetModules();
  const mod = await import("./emptySymbols");
  return { mod, storage };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe("isValidSymbol", () => {
  it("accepts 1-8 characters without whitespace", async () => {
    const { mod } = await load();
    for (const s of ["_", "0", "-", "none", "12345678", "∅"]) expect(mod.isValidSymbol(s), s).toBe(true);
    for (const s of ["", "123456789", "a b", "a\tb", " ", 3, null, undefined]) {
      expect(mod.isValidSymbol(s), String(s)).toBe(false);
    }
  });
});

describe("sanitizeEmpty", () => {
  it("keeps valid fields and falls back for the rest", async () => {
    const { mod } = await load();
    expect(mod.sanitizeEmpty({ matrix: "-", weight: "bad one", label: 5 }, mod.DEFAULT_EMPTY)).toEqual({
      matrix: "-",
      weight: "_",
      label: "_",
    });
  });

  it("copes with junk input", async () => {
    const { mod } = await load();
    for (const raw of [null, undefined, 3, "x", []]) {
      expect(mod.sanitizeEmpty(raw, mod.LEGACY_EMPTY)).toEqual(mod.LEGACY_EMPTY);
    }
  });
});

describe("store", () => {
  it("starts from the defaults without storage", async () => {
    const { mod } = await load();
    expect(mod.getEmptySymbols()).toEqual(mod.DEFAULT_EMPTY);
  });

  it("loads saved symbols and ignores corrupt storage", async () => {
    const saved = await load({ emptySymbols: JSON.stringify({ matrix: "0", weight: "-", label: "?" }) });
    expect(saved.mod.getEmptySymbols()).toEqual({ matrix: "0", weight: "-", label: "?" });
    const bad = await load({ emptySymbols: "{not json" });
    expect(bad.mod.getEmptySymbols()).toEqual(bad.mod.DEFAULT_EMPTY);
  });

  it("works with no localStorage at all", async () => {
    vi.stubGlobal("localStorage", undefined);
    vi.resetModules();
    const mod = await import("./emptySymbols");
    expect(mod.getEmptySymbols()).toEqual(mod.DEFAULT_EMPTY);
    expect(() => mod.setEmptySymbols({ matrix: "0" })).not.toThrow();
    expect(mod.getEmptySymbols().matrix).toBe("0");
  });

  it("applies and persists a change", async () => {
    const { mod, storage } = await load();
    mod.setEmptySymbols({ matrix: "0" });
    expect(mod.getEmptySymbols().matrix).toBe("0");
    expect(JSON.parse(storage.data.get("emptySymbols")!)).toEqual(mod.getEmptySymbols());
  });

  it("rejects invalid values and keeps the old one", async () => {
    const { mod } = await load();
    mod.setEmptySymbols({ matrix: "has space", weight: "" });
    expect(mod.getEmptySymbols()).toEqual(mod.DEFAULT_EMPTY);
  });

  it("persist=false changes this page only", async () => {
    const { mod, storage } = await load();
    mod.setEmptySymbols({ matrix: "0" }, false);
    expect(mod.getEmptySymbols().matrix).toBe("0");
    expect(storage.data.has("emptySymbols")).toBe(false);
  });

  it("does nothing, and does not save, when nothing changes", async () => {
    const { mod, storage } = await load();
    mod.setEmptySymbols({ matrix: "_" });
    expect(storage.data.has("emptySymbols")).toBe(false);
  });

  it("legacy links meant 0 = no edge but kept the other defaults", async () => {
    const { mod } = await load();
    expect(mod.LEGACY_EMPTY).toEqual({ matrix: "0", weight: "_", label: "_" });
  });
});
