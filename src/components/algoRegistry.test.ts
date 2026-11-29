import { describe, expect, it } from "vitest";
import { Settings } from "../types";
import { algoInfo } from "./algoInfo";
import { ALGOS, appliesTo, entryTitle, matchesQuery } from "./algoRegistry";
import { CONFLICTS, applyToggle, conflictsOf, settingName } from "./settingsConflicts";

describe("ALGOS registry invariants", () => {
  it("has unique toggle ids and settings names", () => {
    const ids = ALGOS.map((a) => a.toggleId);
    const names = ALGOS.map((a) => a.settingsName);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it("gives every entry a non-empty name for both directions it applies to", () => {
    for (const a of ALGOS) {
      for (const directed of [false, true]) {
        if (!appliesTo(a, directed)) continue;
        expect(a.name(directed).length, a.toggleId).toBeGreaterThan(0);
      }
    }
  });

  it("has help text for every entry", () => {
    for (const a of ALGOS) {
      for (const directed of [false, true]) {
        if (!appliesTo(a, directed)) continue;
        const text = algoInfo(a.info(directed));
        expect(typeof text, a.toggleId).toBe("string");
        expect(text.length, a.toggleId).toBeGreaterThan(10);
      }
    }
  });

  it("only gates with a reason", () => {
    for (const a of ALGOS) {
      if (a.dimmed !== undefined) {
        expect(a.dimmedReason, a.toggleId).toBeTruthy();
      }
    }
  });
});

describe("appliesTo / entryTitle / matchesQuery", () => {
  const dir = ALGOS.find((a) => a.applies === "directed")!;
  const undir = ALGOS.find((a) => a.applies === "undirected")!;
  const both = ALGOS.find((a) => a.applies === "both")!;

  it("filters by direction", () => {
    expect(appliesTo(dir, true)).toBe(true);
    expect(appliesTo(dir, false)).toBe(false);
    expect(appliesTo(undir, true)).toBe(false);
    expect(appliesTo(undir, false)).toBe(true);
    expect(appliesTo(both, true)).toBe(true);
    expect(appliesTo(both, false)).toBe(true);
  });

  it("falls back to the plain name without a title function", () => {
    const plain = ALGOS.find((a) => a.title === undefined)!;
    expect(entryTitle(plain, false, undefined)).toBe(plain.name(false));
  });

  it("matches by name and keywords, every word must hit", () => {
    expect(matchesQuery(both, "")).toBe(true);
    expect(matchesQuery(both, "   ")).toBe(true);
    expect(matchesQuery(both, both.name(false).toLowerCase())).toBe(true);
    expect(matchesQuery(both, both.name(false).toUpperCase())).toBe(true);
    expect(matchesQuery(both, "zzzz-not-a-word")).toBe(false);
    expect(matchesQuery(both, `${both.name(false)} zzzz-not-a-word`)).toBe(false);
  });

  it("finds Dijkstra-style searches through keywords", () => {
    const hits = ALGOS.filter((a) => matchesQuery(a, "path")).map((a) => a.toggleId);
    expect(hits.length).toBeGreaterThan(0);
  });
});

describe("settingsConflicts", () => {
  const base = { darkMode: false } as Settings;

  it("is symmetric for the three layout modes", () => {
    for (const a of ["treeMode", "bipartiteMode", "gridMode"] as const)
      for (const b of ["treeMode", "bipartiteMode", "gridMode"] as const)
        if (a !== b) expect(conflictsOf(a), `${a}/${b}`).toContain(b);
  });

  it("only references real settings keys that differ from the owner", () => {
    for (const [key, others] of Object.entries(CONFLICTS)) {
      expect(others).not.toContain(key);
      expect(new Set(others).size).toBe(others!.length);
    }
  });

  it("turns off every conflicting toggle when switching one on", () => {
    const prev = { ...base, treeMode: true, gridMode: true } as Settings;
    const next = applyToggle(prev, "bipartiteMode", true);
    expect(next.bipartiteMode).toBe(true);
    expect(next.treeMode).toBe(false);
    expect(next.gridMode).toBe(false);
    expect(prev.treeMode).toBe(true); // input is not mutated
  });

  it("does not touch conflicts when switching off", () => {
    const prev = { ...base, treeMode: true, bipartiteMode: false } as Settings;
    const next = applyToggle(prev, "gridMode", false);
    expect(next.treeMode).toBe(true);
    expect(next.gridMode).toBe(false);
  });

  it("names modes and algorithms for the hover text", () => {
    expect(settingName("treeMode", false)).toBe("Tree Mode");
    const a = ALGOS[0];
    expect(settingName(a.settingsName, false)).toBe(a.name(false));
    expect(settingName("lockMode", false)).toBe("lockMode");
  });
});
