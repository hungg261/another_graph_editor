import { describe, expect, it } from "vitest";
import { detectShortestPathAlgo } from "./graphShortestPaths";
import { makeGraph } from "./testGraph";

describe("detectShortestPathAlgo", () => {
  it("uses BFS without weights", () => {
    expect(detectShortestPathAlgo(makeGraph(["1 2", "2 3"]).g)).toBe("BFS");
  });

  it("uses 0-1 BFS when every weight is 0 or 1", () => {
    expect(detectShortestPathAlgo(makeGraph(["1 2 0", "2 3 1"]).g)).toBe(
      "0-1 BFS",
    );
  });

  it("uses Dijkstra for other non-negative weights", () => {
    expect(detectShortestPathAlgo(makeGraph(["1 2 5", "2 3 1"]).g)).toBe(
      "Dijkstra",
    );
  });

  it("uses Bellman-Ford when a weight is negative", () => {
    expect(detectShortestPathAlgo(makeGraph(["1 2 -1", "2 3 1"], true).g)).toBe(
      "Bellman-Ford",
    );
  });
});
