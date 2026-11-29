import { describe, expect, it } from "vitest";
import { convertGraph } from "./convertGraph";
import { parseGraphInputEdges, parseGraphInputMatrix } from "./parseGraphInput";
import { Graph } from "../types";

const edges = (text: string): Graph =>
  parseGraphInputEdges("", text, "", 0).graph!;

describe("convertGraph to matrix", () => {
  it("writes the empty symbol for missing edges", () => {
    const out = convertGraph(edges("0 1\n1 2"), "matrix", false, 0, "_");
    expect(out.edges).toBe("_ 1 _\n1 _ 1\n_ 1 _");
    expect(out.warnings).toEqual([]);
  });

  it("keeps a weight of 0 when 0 is not the symbol", () => {
    const out = convertGraph(edges("0 1 0\n1 2 4"), "matrix", false, 0, "_");
    expect(out.edges).toBe("_ 0 _\n0 _ 4\n_ 4 _");
    expect(out.warnings).toEqual([]);
  });

  it("drops weights equal to the symbol and says so", () => {
    const out = convertGraph(edges("0 1 0\n1 2 4"), "matrix", false, 0, "0");
    expect(out.edges).toBe("0 1 0\n1 0 1\n0 1 0");
    expect(out.warnings).toContain("weights");
  });

  it("round-trips through the parser", () => {
    const g = edges("0 1 3\n1 2 0\n2 2 5");
    const out = convertGraph(g, "matrix", true, 0, "_");
    const back = parseGraphInputMatrix("", out.edges!, "", 0, true, 0, "_");
    expect(back.status).toBe("OK");
    expect([...back.graph!.edges].sort()).toEqual([...g.edges].sort());
    expect(back.graph!.selfLoops).toEqual(g.selfLoops);
    for (const e of [...g.edges, ...g.selfLoops]) {
      expect(back.graph!.edgeLabels.get(e)).toBe(g.edgeLabels.get(e));
    }
  });
});
