import { describe, expect, it } from "vitest";
import { newOverlay } from "./graphAlgoUtils";
import { buildTopoSort, isDAG } from "./graphTopoSort";
import { makeGraph, randomLines } from "./testGraph";

const badges = (ov: ReturnType<typeof newOverlay>, u: string) =>
  ov.badges.get(u) ?? [];

describe("buildTopoSort", () => {
  it("numbers a chain in order", () => {
    const { g } = makeGraph("1 2\n2 3\n3 4", true);
    const ov = newOverlay();
    buildTopoSort(g, ov);
    expect(["1", "2", "3", "4"].map((u) => badges(ov, u))).toEqual([
      ["#1"],
      ["#2"],
      ["#3"],
      ["#4"],
    ]);
  });

  it("picks the lexicographically smallest order", () => {
    // 3 and 1 are both sources; 1 must come first, then 2 (freed), then 3
    const { g } = makeGraph("3 4\n1 2\n2 4", true);
    const ov = newOverlay();
    buildTopoSort(g, ov);
    expect(badges(ov, "1")).toEqual(["#1"]);
    expect(badges(ov, "2")).toEqual(["#2"]);
    expect(badges(ov, "3")).toEqual(["#3"]);
    expect(badges(ov, "4")).toEqual(["#4"]);
  });

  it("compares node names numerically (2 before 10)", () => {
    const { g } = makeGraph("10\n2", true);
    const ov = newOverlay();
    buildTopoSort(g, ov);
    expect(badges(ov, "2")).toEqual(["#1"]);
    expect(badges(ov, "10")).toEqual(["#2"]);
  });

  it("highlights a cycle in alert color instead of numbering", () => {
    const { g, edges } = makeGraph("1 2\n2 3\n3 1\n3 4", true);
    const ov = newOverlay();
    buildTopoSort(g, ov);
    expect([...ov.badges.values()].flat()).toEqual(["cycle"]);
    const alert = edges.filter((e) => ov.edges.get(e) === "alert");
    expect(alert).toHaveLength(3);
    expect(ov.edges.get("3 4 0")).toBeUndefined();
  });

  it("treats a self-loop as a cycle", () => {
    const { g } = makeGraph("1 2", true);
    // self-loops are kept apart by the app, so build the arc by hand
    g.arcs.get("1")!.push({ to: "1", edge: "1 1 0", w: 1 });
    expect(isDAG(g)).toBe(false);
  });

  it("does nothing on an empty graph", () => {
    const { g } = makeGraph("", true);
    const ov = newOverlay();
    buildTopoSort(g, ov);
    expect(ov.badges.size).toBe(0);
  });
});

describe("isDAG", () => {
  it("agrees with buildTopoSort on random graphs", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { g } = makeGraph(randomLines(seed, 7, 8), true);
      const ov = newOverlay();
      buildTopoSort(g, ov);
      const numbered = [...ov.badges.values()].every((b) =>
        b[0].startsWith("#"),
      );
      expect(isDAG(g)).toBe(numbered);
    }
  });
});
