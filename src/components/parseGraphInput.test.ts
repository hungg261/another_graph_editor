import { describe, expect, it } from "vitest";
import {
  parseGraphInputEdges,
  parseGraphInputMatrix,
  parseNodeWeights,
} from "./parseGraphInput";
import { Graph } from "../types";

// NOTE: testcase 0, so node names carry no hidden prefix
const matrix = (
  text: string,
  empty: string,
  directed = false,
  base: 0 | 1 = 0,
) => parseGraphInputMatrix("", text, "", 0, directed, base, empty);

const ok = (r: ReturnType<typeof matrix>): Graph => {
  expect(r.status).toBe("OK");
  return r.graph!;
};

describe("parseGraphInputMatrix", () => {
  it("reads 0 as an edge of weight 0 when the empty symbol is _", () => {
    const g = ok(matrix("_ 0 5\n0 _ _\n5 _ _", "_"));
    expect([...g.edges].sort()).toEqual(["0 1 0", "0 2 0"]);
    expect(g.edgeLabels.get("0 1 0")).toBe("0");
    expect(g.edgeLabels.get("0 2 0")).toBe("5");
  });

  it("keeps the classic 0/1 reading when the empty symbol is 0", () => {
    const g = ok(matrix("0 1 1\n1 0 0\n1 0 0", "0"));
    expect([...g.edges].sort()).toEqual(["0 1 0", "0 2 0"]);
    expect(g.edgeLabels.size).toBe(0);
  });

  it("treats 1 as a plain edge when no other value is used", () => {
    const g = ok(matrix("_ 1\n1 _", "_"));
    expect(g.edges).toEqual(["0 1 0"]);
    expect(g.edgeLabels.size).toBe(0);
  });

  it("makes a non-empty diagonal cell a self-loop", () => {
    const g = ok(matrix("0 _\n_ _", "_"));
    expect(g.selfLoops).toEqual(["0 0 0"]);
    expect(g.edges).toEqual([]);
  });

  it("takes the lower triangle when the upper one is empty (undirected)", () => {
    const g = ok(matrix("_ _\n7 _", "_"));
    expect(g.edges).toEqual(["0 1 0"]);
    expect(g.edgeLabels.get("0 1 0")).toBe("7");
  });

  it("keeps both directions apart when directed", () => {
    const g = ok(matrix("_ 3\n4 _", "_", true));
    expect(g.edges.length).toBe(2);
  });

  it("accepts any symbol, such as -1", () => {
    const g = ok(matrix("-1 2\n2 -1", "-1"));
    expect(g.edges).toEqual(["0 1 0"]);
    expect(g.edgeLabels.get("0 1 0")).toBe("2");
  });

  it("rejects a token that is neither the symbol nor an integer", () => {
    const r = matrix("_ x\nx _", "_");
    expect(r.status).toBe("BAD");
    expect(r.line).toBe(1);
  });

  it("rejects _ when the symbol is something else", () => {
    expect(matrix("_ 1\n1 _", "0").status).toBe("BAD");
  });

  it("skips the optional leading n and honours 1-indexing", () => {
    const g = ok(matrix("2\n_ 1\n1 _", "_", false, 1));
    expect([...g.nodes].sort()).toEqual(["1", "2"]);
    expect(g.edges).toEqual(["1 2 0"]);
  });
});

describe("node labels", () => {
  it("skips the empty symbol and keeps other tokens", () => {
    const labelled = (labels: string, empty: string) =>
      parseGraphInputEdges("", "1 2\n2 3", labels, 0, empty).graph!;
    const a = labelled("a _ c", "_");
    expect([...a.nodeLabels.entries()]).toEqual([
      ["1", "a"],
      ["3", "c"],
    ]);
    const b = labelled("a _ c", "c");
    expect([...b.nodeLabels.entries()]).toEqual([
      ["1", "a"],
      ["2", "_"],
    ]);
  });
});

describe("parseNodeWeights", () => {
  const nodes = ["1", "2", "3"];

  it("skips the default symbol", () => {
    expect([...parseNodeWeights(nodes, "5 _ 3").entries()]).toEqual([
      ["1", 5],
      ["3", 3],
    ]);
  });

  it("skips a custom symbol that is a valid number", () => {
    expect([...parseNodeWeights(nodes, "5 -1 3", "-1").entries()]).toEqual([
      ["1", 5],
      ["3", 3],
    ]);
  });

  it("still skips non-integers", () => {
    expect(parseNodeWeights(nodes, "x 2 y").size).toBe(1);
  });
});
