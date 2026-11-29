import { describe, expect, it } from "vitest";
import { Graph, TestCase, TestCases } from "../types";
import { ExportOptions, exportGraphs } from "./exportGraph";
import { getDefaultGraph, padNode } from "./utils";

/* NOTE: builds a Graph the way the parser would, from "u v [w]" lines */
function graphOf(lines: string[], tab = 0, nodeWeights?: Record<string, number>): Graph {
  const g = getDefaultGraph() as Graph;
  const count = new Map<string, number>();
  const add = (u: string) => {
    if (!g.nodes.includes(u)) g.nodes.push(u);
  };
  for (const line of lines) {
    const [x, y, label] = line.split(" ");
    const a = padNode(x, tab, "edges");
    add(a);
    if (y === undefined) continue;
    const b = padNode(y, tab, "edges");
    add(b);
    const key0 = `${a} ${b}`;
    const r = count.get(key0) ?? 0;
    count.set(key0, r + 1);
    const key = `${key0} ${r}`;
    (a === b ? g.selfLoops : g.edges).push(key);
    if (label !== undefined) g.edgeLabels.set(key, label);
  }
  for (const [u, w] of Object.entries(nodeWeights ?? {})) {
    g.nodeWeights.set(padNode(u, tab, "edges"), w);
  }
  return g;
}

function tcs(...graphs: Graph[]): { map: TestCases; tabs: number[] } {
  const map: TestCases = new Map();
  graphs.forEach((g, i) => {
    const tc: TestCase = {
      graphEdges: g,
      graphParChild: getDefaultGraph() as Graph,
      inputFormat: "edges",
    };
    map.set(i, tc);
  });
  return { map, tabs: graphs.map((_, i) => i) };
}

const opt = (o: Partial<ExportOptions>): ExportOptions => ({
  format: "edges",
  indexing: "keep",
  weights: true,
  multiTest: false,
  ...o,
});

describe("exportGraphs", () => {
  const triangle = ["1 2 5", "2 3 6", "3 1 7"];

  it("edges: header, then one line per edge", () => {
    const { map, tabs } = tcs(graphOf(triangle));
    expect(exportGraphs(map, false, opt({}), tabs).text).toBe("3 3\n1 2 5\n2 3 6\n1 3 7".replace("1 3 7", "3 1 7"));
  });

  it("can drop weights", () => {
    const { map, tabs } = tcs(graphOf(triangle));
    expect(exportGraphs(map, false, opt({ weights: false }), tabs).text).toBe(
      "3 3\n1 2\n2 3\n3 1",
    );
  });

  it("renumbers to 0- or 1-based in sorted order", () => {
    const { map, tabs } = tcs(graphOf(["10 20", "20 30"]));
    expect(exportGraphs(map, false, opt({ indexing: 1 }), tabs).text).toBe("3 2\n1 2\n2 3");
    expect(exportGraphs(map, false, opt({ indexing: 0 }), tabs).text).toBe("3 2\n0 1\n1 2");
  });

  it("strips the hidden testcase prefix when keeping names", () => {
    const { map, tabs } = tcs(graphOf(["1 2"], 3));
    expect(exportGraphs(map, false, opt({}), tabs).text).toBe("2 1\n1 2");
  });

  it("adjList: lists both directions when undirected", () => {
    const { map, tabs } = tcs(graphOf(["1 2", "1 3"]));
    expect(exportGraphs(map, false, opt({ format: "adjList", weights: false }), tabs).text).toBe(
      "3\n2 2 3\n1 1\n1 1",
    );
    expect(exportGraphs(map, true, opt({ format: "adjList", weights: false }), tabs).text).toBe(
      "3\n2 2 3\n0\n0",
    );
  });

  it("adjList: attaches weights as v:w", () => {
    const { map, tabs } = tcs(graphOf(["1 2 9"]));
    expect(exportGraphs(map, true, opt({ format: "adjList" }), tabs).text).toBe("2\n1 2:9\n0");
  });

  it("matrix: symmetric when undirected, counts parallel edges", () => {
    const { map, tabs } = tcs(graphOf(["1 2", "1 2", "2 3"]));
    expect(exportGraphs(map, false, opt({ format: "matrix", weights: false }), tabs).text).toBe(
      "3\n0 2 0\n2 0 1\n0 1 0",
    );
    expect(exportGraphs(map, true, opt({ format: "matrix", weights: false }), tabs).text).toBe(
      "3\n0 2 0\n0 0 1\n0 0 0",
    );
  });

  it("matrix: integer weights fill the cell", () => {
    const { map, tabs } = tcs(graphOf(["1 2 7"]));
    expect(exportGraphs(map, true, opt({ format: "matrix" }), tabs).text).toBe("2\n0 7\n0 0");
  });

  it("parent: roots at the first node, -1 / 0 as 'none'", () => {
    const { map, tabs } = tcs(graphOf(["1 2", "1 3", "3 4"]));
    expect(exportGraphs(map, false, opt({ format: "parent", indexing: 0 }), tabs).text).toBe(
      "4\n-1 0 0 2",
    );
    expect(exportGraphs(map, false, opt({ format: "parent", indexing: 1 }), tabs).text).toBe(
      "4\n0 1 1 3",
    );
  });

  it("parent: reports what is wrong", () => {
    const cyc = tcs(graphOf(["1 2", "2 3", "3 1"]));
    expect(exportGraphs(cyc.map, false, opt({ format: "parent" }), cyc.tabs).error).toMatch(/not a tree/);
    const forest = tcs(graphOf(["1 2", "3 4"]));
    expect(exportGraphs(forest.map, false, opt({ format: "parent" }), forest.tabs).error).toMatch(/not a tree/);
    const dir = tcs(graphOf(["1 2"]));
    expect(exportGraphs(dir.map, true, opt({ format: "parent" }), dir.tabs).error).toMatch(/undirected/);
  });

  it("dot: graph vs digraph with quoted names and labels", () => {
    const { map, tabs } = tcs(graphOf(["1 2 x"]));
    expect(exportGraphs(map, false, opt({ format: "dot" }), tabs).text).toBe(
      'graph G {\n  "1";\n  "2";\n  "1" -- "2" [label="x"];\n}',
    );
    expect(exportGraphs(map, true, opt({ format: "dot", weights: false }), tabs).text).toBe(
      'digraph G {\n  "1";\n  "2";\n  "1" -> "2";\n}',
    );
  });

  it("node weights: extra line after the header, can be turned off", () => {
    const { map, tabs } = tcs(graphOf(["1 2"], 0, { 1: 5, 2: 6 }));
    expect(exportGraphs(map, false, opt({}), tabs).text).toBe("2 1\n5 6\n1 2");
    expect(exportGraphs(map, false, opt({ nodeWeights: false }), tabs).text).toBe("2 1\n1 2");
  });

  it("self-loops are exported as edges", () => {
    const { map, tabs } = tcs(graphOf(["1 1", "1 2"]));
    expect(exportGraphs(map, true, opt({ weights: false }), tabs).text).toBe("2 2\n1 2\n1 1"); // NOTE: loops come after the regular edges
  });

  it("multiTest prints the count first and every testcase in tab order", () => {
    const { map, tabs } = tcs(graphOf(["1 2"], 0), graphOf(["1 2", "2 3"], 1));
    expect(exportGraphs(map, false, opt({ multiTest: true, weights: false }), tabs).text).toBe(
      "2\n2 1\n1 2\n3 2\n1 2\n2 3",
    );
    expect(exportGraphs(map, false, opt({ weights: false }), [1, 0]).text).toBe("3 2\n1 2\n2 3");
  });

  it("skips tabs that no longer exist", () => {
    const { map } = tcs(graphOf(["1 2"]));
    expect(exportGraphs(map, false, opt({}), [9, 0]).text).toBe("2 1\n1 2");
  });

  it("tags the failing testcase number in multiTest", () => {
    const { map, tabs } = tcs(graphOf(["1 2"]), graphOf(["1 2", "2 3", "3 1"]));
    const out = exportGraphs(map, false, opt({ format: "parent", multiTest: true }), tabs);
    expect(out.text).toBe("");
    expect(out.error).toMatch(/^#2: /);
  });

  it("is empty for no testcases", () => {
    expect(exportGraphs(new Map(), false, opt({}), []).text).toBe("");
  });
});
