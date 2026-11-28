import { describe, expect, it } from "vitest";
import { buildMSTs } from "./graphMSTs";
import { makeGraph } from "./testGraph";

function mstWeight(lines: string[]): { total: number; picked: number } {
  const { nodes, edges, edgeLabels } = makeGraph(lines);
  const map = buildMSTs(nodes, [...edges], edgeLabels);
  let total = 0;
  let picked = 0;
  for (const [e, inTree] of map) {
    if (inTree) {
      total += Number(edgeLabels.get(e));
      picked++;
    }
  }
  return { total, picked };
}

describe("buildMSTs", () => {
  it("picks the cheapest spanning tree", () => {
    const r = mstWeight(["1 2 1", "2 3 2", "1 3 3", "3 4 4", "2 4 7"]);
    expect(r).toEqual({ total: 7, picked: 3 });
  });

  it("builds a spanning forest when the graph is disconnected", () => {
    const r = mstWeight(["1 2 5", "2 3 1", "1 3 2", "4 5 9"]);
    expect(r).toEqual({ total: 12, picked: 3 });
  });

  it("ignores the more expensive of parallel edges", () => {
    const r = mstWeight(["1 2 5", "1 2 3"]);
    expect(r).toEqual({ total: 3, picked: 1 });
  });

  it("handles negative and decimal weights", () => {
    const r = mstWeight(["1 2 -1", "2 3 0.5", "1 3 0.25"]);
    expect(r.total).toBeCloseTo(-0.75);
  });
});
