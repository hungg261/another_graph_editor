import { describe, expect, it } from "vitest";
import {
  clamp,
  getDefaultGraph,
  getHiddenPrefix,
  getIdealCurvature,
  getTestCase,
  isInteger,
  isNumeric,
  padNode,
  randInt,
  sortNodes,
  stripNode,
} from "./utils";

describe("padNode / stripNode / getHiddenPrefix / getTestCase", () => {
  it("round-trips for every tab index and format", () => {
    for (const fmt of ["edges", "parentChild"] as const)
      for (let tab = 0; tab < 5; tab++)
        for (const name of ["1", "42", "a", "x y"]) {
          const padded = padNode(name, tab, fmt);
          expect(stripNode(padded)).toBe(name);
          expect(getTestCase(padded)).toBe(tab);
          expect(getHiddenPrefix(padded)).toBe(padded.slice(0, padded.length - name.length));
        }
  });

  it("makes the same name in different tabs distinct", () => {
    expect(padNode("1", 0, "edges")).not.toBe(padNode("1", 1, "edges"));
    expect(padNode("1", 0, "edges")).not.toBe(padNode("1", 0, "parentChild"));
  });

  it("leaves plain names untouched", () => {
    expect(stripNode("abc")).toBe("abc");
    expect(stripNode("")).toBe("");
  });
});

describe("number predicates", () => {
  it("isNumeric accepts plain decimals only", () => {
    for (const s of ["0", "3", "-2", "0.75", "-0.5", "10"]) expect(isNumeric(s), s).toBe(true);
    for (const s of ["", "a", "1e3", ".5", "5.", "+1", "1 2", "--1", "∞"]) expect(isNumeric(s), s).toBe(false);
  });

  it("isInteger rejects padded and non-canonical forms", () => {
    expect(isInteger("12")).toBe(true);
    expect(isInteger("-3")).toBe(true);
    expect(isInteger("012")).toBe(false);
    expect(isInteger("1.0")).toBe(false);
    expect(isInteger("a")).toBe(false);
  });
});

describe("sortNodes", () => {
  it("sorts integers numerically before other names", () => {
    expect(sortNodes(["10", "b", "2", "a", "1"])).toEqual(["1", "2", "10", "a", "b"]);
  });

  it("keeps the hidden prefix when asked", () => {
    const nodes = ["⋅10", "⋅2", "⋅a"];
    expect(sortNodes(nodes, false)).toEqual(["⋅2", "⋅10", "⋅a"]);
    expect(sortNodes(nodes, true)).toEqual(["2", "10", "a"]);
  });

  it("handles empty input", () => {
    expect(sortNodes([])).toEqual([]);
  });
});

describe("small helpers", () => {
  it("clamp keeps values in range", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });

  it("randInt stays inclusive on both ends", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(randInt(3, 5));
    expect([...seen].sort()).toEqual([3, 4, 5]);
  });

  it("getIdealCurvature alternates sides with growing magnitude", () => {
    expect([0, 1, 2, 3, 4].map(getIdealCurvature)).toEqual([0, -1, 1, -2, 2]);
  });

  it("getDefaultGraph returns fresh, empty containers", () => {
    const a = getDefaultGraph();
    const b = getDefaultGraph();
    expect(a.nodes).toEqual([]);
    expect(a.adj.size).toBe(0);
    a.nodes.push("x");
    expect(b.nodes).toEqual([]);
  });
});
