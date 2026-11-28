import { describe, expect, it } from "vitest";
import {
  compareNodes,
  displayName,
  findDirectedCycle,
  formatNumber,
  resolveNode,
  twoColor,
  weakComponents,
} from "./graphAlgoUtils";
import { makeGraph } from "./testGraph";

describe("compareNodes", () => {
  it("orders numeric names numerically", () => {
    expect(["10", "2", "1"].sort(compareNodes)).toEqual(["1", "2", "10"]);
  });

  it("groups nodes by their hidden testcase prefix first", () => {
    expect(compareNodes("⋅1", "2")).not.toBe(0);
    expect(["2", "⋅1"].sort(compareNodes)).toEqual(
      ["⋅1", "2"].sort(compareNodes),
    );
  });
});

describe("formatNumber", () => {
  it("hides float noise and prints infinities", () => {
    expect(formatNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatNumber(Infinity)).toBe("∞");
    expect(formatNumber(-Infinity)).toBe("-∞");
    expect(formatNumber(5)).toBe("5");
  });
});

describe("displayName / resolveNode", () => {
  it("applies the label offset to integer names only", () => {
    expect(displayName("3", 1)).toBe("4");
    expect(displayName("a", 1)).toBe("a");
  });

  it("resolves a typed name to a visible node", () => {
    const { g } = makeGraph(["0 1", "1 2"]);
    expect(resolveNode(g, " 1 ", 0)).toBe("1");
    expect(resolveNode(g, "1", 1)).toBe("0");
    expect(resolveNode(g, "", 0)).toBeUndefined();
    expect(resolveNode(g, "9", 0)).toBeUndefined();
  });
});

describe("weakComponents", () => {
  it("splits a forest into its components", () => {
    const { g } = makeGraph(["1 2", "2 3", "4 5", "6"]);
    const comps = weakComponents(g, false);
    expect(comps.map((c) => c.join(","))).toEqual(["1,2,3", "4,5", "6"]);
  });
});

describe("findDirectedCycle", () => {
  it("returns undefined for a DAG", () => {
    const { g } = makeGraph(["1 2", "2 3", "1 3"], true);
    expect(findDirectedCycle(g)).toBeUndefined();
  });

  it("finds a cycle", () => {
    const { g } = makeGraph(["1 2", "2 3", "3 1", "3 4"], true);
    const cyc = findDirectedCycle(g);
    expect(cyc).toBeDefined();
    expect(cyc!.length).toBe(3);
  });
});

describe("twoColor", () => {
  it("2-colors an even cycle", () => {
    const { g } = makeGraph(["1 2", "2 3", "3 4", "4 1"]);
    const { side, oddCycle } = twoColor(g);
    expect(oddCycle).toBeUndefined();
    expect(side.get("1")).toBe(side.get("3"));
    expect(side.get("1")).not.toBe(side.get("2"));
  });

  it("reports an odd cycle", () => {
    const { g } = makeGraph(["1 2", "2 3", "3 1"]);
    const { oddCycle } = twoColor(g);
    expect(oddCycle).toBeDefined();
    expect(oddCycle!.length).toBe(3);
  });
});
