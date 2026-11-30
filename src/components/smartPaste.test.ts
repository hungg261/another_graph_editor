import { describe, expect, it } from "vitest";
import { detectPaste, smartPasteKey } from "./smartPaste";

const lines = (...l: string[]) => l.join("\n");

describe("detectPaste: n m header", () => {
  it("strips the header of a plain edge list", () => {
    const s = detectPaste(lines("4 3", "1 2", "2 3", "3 4"))!;
    expect(s.cases).toHaveLength(1);
    expect(s.cases[0].kind).toBe("nm");
    expect(s.cases[0].edges).toBe("1 2\n2 3\n3 4");
    expect(s.directed).toBe(false);
  });

  it("adds the nodes that have no edge", () => {
    const s = detectPaste(lines("5 2", "1 2", "2 3"))!;
    expect(s.cases[0].edges).toBe("4\n5\n1 2\n2 3");
  });

  it("reads 0-based ids", () => {
    const s = detectPaste(lines("3 2", "0 1", "1 2"))!;
    expect(s.cases[0].edges).toBe("0 1\n1 2");
  });

  it("keeps weights as the third column", () => {
    const s = detectPaste(lines("3 2", "1 2 7", "2 3 -4"))!;
    expect(s.cases[0].kind).toBe("nmWeighted");
    expect(s.cases[0].edges).toBe("1 2 7\n2 3 -4");
  });

  it("reads node weights on their own line", () => {
    const s = detectPaste(lines("4 3", "5 6 7 8", "1 2", "2 3", "3 4"))!;
    expect(s.cases[0].kind).toBe("nmNodeWeights");
    expect(s.cases[0].nodeWeights).toBe("5 6 7 8");
    expect(s.cases[0].edges).toBe("1 2\n2 3\n3 4");
  });

  it("accepts extra header numbers such as a source and a target", () => {
    const s = detectPaste(lines("4 3 1 4", "1 2", "2 3", "3 4"))!;
    expect(s.cases[0].label).toContain("+ 1 4");
    expect(s.cases[0].edges).toBe("1 2\n2 3\n3 4");
  });

  it("ignores a trailing block of queries", () => {
    const s = detectPaste(lines("3 2", "1 2", "2 3", "2", "1 3", "2 3"))!;
    expect(s.ignoredQueries).toBe(2);
    expect(s.cases[0].edges).toBe("1 2\n2 3");
  });
});

describe("detectPaste: nothing to suggest", () => {
  it("leaves a plain edge list alone", () => {
    expect(detectPaste(lines("1 2", "2 3", "3 4"))).toBeNull();
  });

  it("needs the edge count to match exactly", () => {
    expect(detectPaste(lines("4 3", "1 2", "2 3"))).toBeNull();
    expect(detectPaste(lines("4 2", "1 2", "2 3", "3 4"))).toBeNull();
  });

  it("needs every id to be in range", () => {
    expect(detectPaste(lines("3 2", "1 2", "2 9"))).toBeNull();
  });

  it("rejects n - 1 lines that are not a tree", () => {
    expect(detectPaste(lines("4", "1 2", "2 3", "3 1"))).toBeNull();
    expect(detectPaste(lines("4", "1 2", "1 2", "3 4"))).toBeNull();
  });

  it("is not fooled by words or empty text", () => {
    expect(detectPaste("")).toBeNull();
    expect(detectPaste("5")).toBeNull();
    expect(detectPaste(lines("3 2", "a b", "b c"))).toBeNull();
  });
});

describe("detectPaste: trees", () => {
  it("recognises n followed by n - 1 edges", () => {
    const s = detectPaste(lines("5", "1 2", "1 3", "3 4", "3 5"))!;
    expect(s.cases[0].kind).toBe("tree");
    expect(s.cases[0].edges).toBe("1 2\n1 3\n3 4\n3 5");
    expect(s.summary).toBe("tree, n = 5");
  });

  it("keeps edge weights of a tree", () => {
    const s = detectPaste(lines("3", "1 2 5", "2 3 6"))!;
    expect(s.cases[0].edges).toBe("1 2 5\n2 3 6");
  });

  it("reads a tree with a weight per node", () => {
    const s = detectPaste(lines("3", "10 20 30", "1 2", "2 3"))!;
    expect(s.cases[0].kind).toBe("treeNodeWeights");
    expect(s.cases[0].nodeWeights).toBe("10 20 30");
  });
});

describe("detectPaste: arrays", () => {
  it("reads a parent array of 2..n as Parent-Child", () => {
    const s = detectPaste(lines("5", "1 1 2 2"))!;
    expect(s.cases[0].kind).toBe("parentArray");
    expect(s.cases[0].format).toBe("parentChild");
    expect(s.cases[0].parent).toBe("1 1 2 2");
    expect(s.cases[0].child).toBe("2 3 4 5");
  });

  it("reads a parent array with a root marker", () => {
    const s = detectPaste(lines("4", "0 1 1 2"))!;
    expect(s.cases[0].kind).toBe("parentArray");
    expect(s.cases[0].parent).toBe("1 1 2");
    expect(s.cases[0].child).toBe("2 3 4");
    const m = detectPaste(lines("4", "2 -1 2 3"))!;
    expect(m.cases[0].parent).toBe("2 2 3");
    expect(m.cases[0].child).toBe("1 3 4");
  });

  it("does not take a cycle for a parent array", () => {
    expect(detectPaste(lines("3", "2 1"))).toBeNull();
  });

  it("reads a functional graph as directed edges", () => {
    const s = detectPaste(lines("4", "2 3 1 3"))!;
    expect(s.cases[0].kind).toBe("functional");
    expect(s.cases[0].edges).toBe("1 2\n2 3\n3 1\n4 3");
    expect(s.directed).toBe(true);
  });

  it("reads a 0-based functional graph", () => {
    const s = detectPaste(lines("3", "1 2 0"))!;
    expect(s.cases[0].kind).toBe("functional");
    expect(s.cases[0].edges).toBe("0 1\n1 2\n2 0");
  });

  it("prefers the parent array when one 0 marks the root", () => {
    expect(detectPaste(lines("3", "0 1 1"))!.cases[0].kind).toBe("parentArray");
  });
});

describe("detectPaste: adjacency list", () => {
  it("merges a symmetric list into undirected edges", () => {
    const s = detectPaste(lines("3", "1 2", "2 1 3", "1 2"))!;
    expect(s.cases[0].kind).toBe("adjList");
    expect(s.cases[0].edges).toBe("1 2\n2 3");
    expect(s.directed).toBe(false);
  });

  it("keeps an asymmetric list directed", () => {
    const s = detectPaste(lines("3", "1 2", "1 3", "0"))!;
    expect(s.cases[0].edges).toBe("1 2\n2 3");
    expect(s.directed).toBe(true);
  });

  it("reads a 0-based list (0 .. n-1)", () => {
    const s = detectPaste(lines("3", "1 1", "2 0 2", "1 1"))!;
    expect(s.cases[0].kind).toBe("adjList");
    expect(s.cases[0].edges).toBe("0 1\n1 2");
    expect(s.directed).toBe(false);
  });

  it("rejects a list that fits neither 0..n-1 nor 1..n", () => {
    expect(detectPaste(lines("2", "1 3", "1 1"))?.cases[0].kind).not.toBe(
      "adjList",
    );
  });
});

describe("detectPaste: several tests", () => {
  it("splits t cases of n m + edges", () => {
    const s = detectPaste(
      lines("2", "3 2", "1 2", "2 3", "2 1", "1 2"),
    )!;
    expect(s.cases).toHaveLength(2);
    expect(s.cases[0].edges).toBe("1 2\n2 3");
    expect(s.cases[1].edges).toBe("1 2");
    expect(s.summary).toBe("2 tests (n m header)");
  });

  it("splits t trees, each checked on its own", () => {
    const s = detectPaste(
      lines("2", "3", "1 2", "2 3", "2", "1 2"),
    )!;
    expect(s.cases.map((c) => c.kind)).toEqual(["tree", "tree"]);
    expect(
      detectPaste(lines("2", "3", "1 2", "1 2", "2", "1 2")),
    ).toBeNull();
  });

  it("allows a different layout in every case", () => {
    const s = detectPaste(
      lines("3", "3", "1 2", "2 3", "3 2", "1 2", "2 3", "4", "1 1 2"),
    )!;
    expect(s.cases.map((c) => c.kind)).toEqual(["tree", "nm", "parentArray"]);
  });

  it("needs all t cases and nothing after them", () => {
    expect(detectPaste(lines("3", "2", "1 2", "2", "1 2"))).toBeNull();
    expect(
      detectPaste(lines("1", "2", "1 2", "9 9 9")),
    ).toBeNull();
  });

  it("prefers the single-graph reading when it fits", () => {
    const s = detectPaste(lines("3", "1 2", "2 3"))!;
    expect(s.cases).toHaveLength(1);
    expect(s.cases[0].kind).toBe("tree");
  });
});

describe("smartPasteKey", () => {
  it("does nothing when no suggestion is armed", () => {
    expect(smartPasteKey("Enter", false)).toBe("ignore");
    expect(smartPasteKey("Escape", false)).toBe("ignore");
  });

  it("applies on Enter and dismisses on Escape", () => {
    expect(smartPasteKey("Enter", true)).toBe("apply");
    expect(smartPasteKey("Escape", true)).toBe("dismiss");
  });

  it("disarms on any other key, so Enter types a newline again", () => {
    expect(smartPasteKey("a", true)).toBe("disarm");
    expect(smartPasteKey("Enter", true, true)).toBe("disarm");
  });

  it("ignores bare modifier keys", () => {
    expect(smartPasteKey("Shift", true)).toBe("ignore");
    expect(smartPasteKey("Control", true)).toBe("ignore");
  });
});
