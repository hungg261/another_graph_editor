// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TestCases } from "../types";
import { initBuildMap, initNameMap, initPreviewMap } from "./presets";

/* NOTE: presets write into textareas found by id after a short timeout, so
 * the test provides those textareas and runs the timers. */
function runPreset(id: number, indexing: number, rows: string[][]) {
  let counter = 0;
  let tabs: number[] = [];
  let testCases: TestCases = new Map();
  let current = -1;
  const created: number[] = [];

  const setTestCaseNumber = (f: unknown) => {
    counter = typeof f === "function" ? (f as (n: number) => number)(counter) : (f as number);
  };
  const setTestCases = (f: unknown) => {
    testCases = typeof f === "function" ? (f as (m: TestCases) => TestCases)(testCases) : (f as TestCases);
  };
  const setTabs = (f: unknown) => {
    tabs = typeof f === "function" ? (f as (t: number[]) => number[])(tabs) : (f as number[]);
  };
  const setCurrentId = (f: unknown) => {
    current = typeof f === "function" ? (f as (n: number) => number)(current) : (f as number);
    created.push(current);
  };

  initBuildMap.get(id)!(
    indexing,
    rows,
    0,
    setTestCaseNumber as never,
    setTestCases as never,
    setTabs as never,
    setCurrentId as never,
  );
  return { state: () => ({ counter, tabs, testCases, current, created }) };
}

function textarea(id: string) {
  const t = document.createElement("textarea");
  t.id = id;
  document.body.appendChild(t);
  return t;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("preset tables", () => {
  it("every named preset has a build function and previews for both indexings", () => {
    expect(initNameMap.size).toBeGreaterThan(0);
    for (const [id, name] of initNameMap) {
      expect(name.length, `name ${id}`).toBeGreaterThan(0);
      expect(initBuildMap.has(id), `build ${id}`).toBe(true);
      expect(initPreviewMap.has(`${id} 0`), `preview ${id} 0`).toBe(true);
      expect(initPreviewMap.has(`${id} 1`), `preview ${id} 1`).toBe(true);
    }
  });

  it("has no build function without a name", () => {
    for (const id of initBuildMap.keys()) expect(initNameMap.has(id), `id ${id}`).toBe(true);
  });

  it("labels each preset as single or multiple", () => {
    for (const name of initNameMap.values()) expect(name).toMatch(/^\[(single|multiple)\]/);
  });
});

describe("preset builders", () => {
  it("single basic: one edges tab with the isolated nodes then the edges", () => {
    const run = runPreset(0, 1, [["3", "2"], ["1", "2"], ["2", "3"]]);
    const s = run.state();
    expect(s.tabs).toHaveLength(1);
    const tab = s.tabs[0];
    expect(s.testCases.get(tab)?.inputFormat).toBe("edges");

    const edges = textarea(`graphInputEdges${tab}`);
    textarea(`graphInputNodeLabelsEdges${tab}`);
    textarea(`graphInputRootsEdges${tab}`);
    textarea(`graphInputNodeWeights${tab}`);
    vi.advanceTimersByTime(200);
    expect(edges.value).toBe("1\n2\n3\n1 2\n2 3");
  });

  it("uses the chosen indexing for the declared nodes", () => {
    const run = runPreset(0, 0, [["2", "1"], ["0", "1"]]);
    const tab = run.state().tabs[0];
    const edges = textarea(`graphInputEdges${tab}`);
    vi.advanceTimersByTime(200);
    expect(edges.value).toBe("0\n1\n0 1");
  });

  it("single parent-child: a parent-child tab", () => {
    const run = runPreset(2, 1, [["3"], ["1", "2"], ["1", "3"]]);
    const s = run.state();
    expect(s.tabs).toHaveLength(1);
    expect(s.testCases.get(s.tabs[0])?.inputFormat).toBe("parentChild");
  });

  it("multiple basic: one tab per testcase, created over time", () => {
    const rows = [["2"], ["2", "1"], ["1", "2"], ["3", "2"], ["1", "2"], ["2", "3"]];
    const run = runPreset(4, 1, rows);
    expect(run.state().tabs).toHaveLength(0); // created by timers
    vi.advanceTimersByTime(500);
    const s = run.state();
    expect(s.tabs).toHaveLength(2);
    expect(s.counter).toBe(2);
    expect(new Set(s.tabs).size).toBe(2);
  });

  it("multiple basic with t = 0 leaves the tabs alone", () => {
    const run = runPreset(4, 1, [["0"]]);
    vi.advanceTimersByTime(500);
    expect(run.state().tabs).toEqual([]);
    expect(run.state().testCases.size).toBe(0);
  });
});
