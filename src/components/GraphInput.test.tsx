// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Randomizer, TestCases } from "../types";
import { DEFAULT_EMPTY, setEmptySymbols } from "./emptySymbols";
import { getDefaultGraph } from "./utils";

// NOTE: shareState pulls in the canvas; GraphInput only reads the initial view
vi.mock("./shareState", () => ({
  initialEdgesMode: () => "list",
  initialMatrixBase: () => 1,
  initialStrings: () => undefined,
}));

import { GraphInput } from "./GraphInput";

const randomizer: Randomizer = {
  indexing: 1,
  nodeCount: "5",
  nodeCountMax: "5",
  nodeRandom: false,
  edgeCount: "4",
  edgeCountMax: "4",
  edgeRandom: false,
  connected: false,
  selfLoops: false,
  multiEdges: false,
  kind: "general",
  direction: "undirected",
  shuffle: true,
  hasNodeLabel: false,
  nodeLabelMin: "1",
  nodeLabelMax: "9",
  hasEdgeLabel: false,
  edgeLabelMin: "1",
  edgeLabelMax: "9",
  hasNodeWeight: false,
  nodeWeightMin: "1",
  nodeWeightMax: "9",
};

let testCases: TestCases;
let directedNow = false;

function Harness({ directed: d = false }: { directed?: boolean }) {
  const [tcs, setTcs] = useState<TestCases>(
    () =>
      new Map([
        [
          0,
          {
            graphEdges: getDefaultGraph(),
            graphParChild: getDefaultGraph(),
            inputFormat: "edges" as const,
          },
        ],
      ]),
  );
  const [directed, setDirected] = useState(d);
  testCases = tcs;
  directedNow = directed;
  return (
    <GraphInput
      key={0}
      testCases={tcs}
      setTestCases={setTcs}
      inputId={0}
      currentId={0}
      directed={directed}
      setDirected={setDirected}
      setRandomizer={() => {}}
      randomizerConfig={randomizer}
    />
  );
}

const edgesBox = () => document.getElementById("graphInputEdges0") as HTMLTextAreaElement;
const parentBox = () => document.getElementById("graphInputParent0") as HTMLTextAreaElement;
const childBox = () => document.getElementById("graphInputChild0") as HTMLTextAreaElement;
const chip = (name: string) => screen.getByRole("button", { name });

function typeEdges(text: string) {
  fireEvent.change(edgesBox(), { target: { value: text } });
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  act(() => setEmptySymbols(DEFAULT_EMPTY, false));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GraphInput", () => {
  it("parses typed edges into the testcase graph", () => {
    render(<Harness />);
    typeEdges("1 2\n2 3");
    const g = testCases.get(0)!.graphEdges;
    expect([...g.nodes].sort()).toEqual(["1", "2", "3"]);
    expect(g.edges).toHaveLength(2);
  });

  it("flags invalid input instead of replacing the graph", () => {
    render(<Harness />);
    typeEdges("1 2");
    typeEdges("1 2 3 4 5");
    expect(edgesBox().className).toContain("format-bad");
  });

  it("starts on the Edges view with Edges selected", () => {
    render(<Harness />);
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("list");
    expect(screen.queryByText("0-indexed")).toBeNull();
  });

  it("Edges -> Matrix rewrites the box as a matrix and shows the index chips", () => {
    render(<Harness />);
    typeEdges("1 2\n2 3");
    fireEvent.click(chip("Matrix"));
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("matrix");
    expect(screen.getByText("0-indexed")).toBeTruthy();
    expect(screen.getByText("1-indexed")).toBeTruthy();
    const lines = edgesBox().value.split("\n");
    // NOTE: just the rows, no "n" line; no edge between 1 and 3 -> empty symbol
    expect(lines).toEqual(["_ 1 _", "1 _ 1", "_ 1 _"]);
    expect(testCases.get(0)!.graphEdges.edges).toHaveLength(2);
  });

  it("Matrix -> Edges returns the same graph", () => {
    render(<Harness />);
    typeEdges("1 2\n2 3");
    fireEvent.click(chip("Matrix"));
    fireEvent.click(chip("Edges"));
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("list");
    const pairs = edgesBox()
      .value.split("\n")
      .filter((l) => /^\d+ \d+/.test(l));
    expect(pairs.sort()).toEqual(["1 2", "2 3"]);
  });

  it("asks before renumbering when the names do not fit a matrix", () => {
    render(<Harness />);
    typeEdges("a b\nb c");
    fireEvent.click(chip("Matrix"));
    expect(screen.getByText(/would be\s+renumbered/)).toBeTruthy();
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("list");

    fireEvent.click(chip("Cancel"));
    expect(screen.queryByText(/would be\s+renumbered/)).toBeNull();
    expect(edgesBox().value).toBe("a b\nb c");

    fireEvent.click(chip("Matrix"));
    fireEvent.click(chip("Renumber"));
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("matrix");
    expect(edgesBox().value).toBe("_ 1 _\n1 _ 1\n_ 1 _");
  });

  it("Edges -> Parent-Child fills the parent and child arrays", () => {
    render(<Harness />);
    typeEdges("1 2\n1 3");
    fireEvent.click(chip("Parent-Child"));
    expect(testCases.get(0)!.inputFormat).toBe("parentChild");
    const parents = parentBox().value.split(/\s+/);
    const children = childBox().value.split(/\s+/);
    expect(parents).toHaveLength(2);
    expect(children).toHaveLength(2);
    expect(parents.every((p) => p === "1")).toBe(true);
    expect(children.sort()).toEqual(["2", "3"]);
  });

  it("Parent-Child -> Edges keeps the tree", () => {
    render(<Harness />);
    typeEdges("1 2\n2 3");
    fireEvent.click(chip("Parent-Child"));
    fireEvent.click(chip("Edges"));
    expect(testCases.get(0)!.inputFormat).toBe("edges");
    const pairs = edgesBox()
      .value.split("\n")
      .filter((l) => /^\d+ \d+/.test(l))
      .sort();
    expect(pairs).toEqual(["1 2", "2 3"]);
  });

  it("does not change anything when clicking the active view", () => {
    render(<Harness />);
    typeEdges("1 2");
    fireEvent.click(chip("Edges"));
    expect(edgesBox().value).toBe("1 2");
  });

  it("re-reads a matrix when the empty symbol changes", () => {
    render(<Harness />);
    typeEdges("1 2");
    fireEvent.click(chip("Matrix"));
    fireEvent.change(edgesBox(), { target: { value: "2\n_ 5\n5 _" } });
    expect(testCases.get(0)!.graphEdges.edges).toHaveLength(1);
    act(() => setEmptySymbols({ matrix: "0" }, false));
    fireEvent.change(edgesBox(), { target: { value: "2\n0 5\n5 0" } });
    // NOTE: with "0" as the empty symbol the zeros are no edge, 5 is one
    expect(testCases.get(0)!.graphEdges.edges).toHaveLength(1);
  });
});

describe("GraphInput: Strings view", () => {
  const stringsBox = () =>
    document.getElementById("graphInputStrings0") as HTMLTextAreaElement;
  const graph = () => testCases.get(0)!.graphEdges;
  const typeStrings = (text: string) =>
    fireEvent.change(stringsBox(), { target: { value: text } });
  const openStrings = () => fireEvent.click(chip("Strings"));
  const pickStructure = (id: string) =>
    fireEvent.change(screen.getByLabelText("Structure"), { target: { value: id } });

  it("opens with an example, directed, and builds the graph", () => {
    render(<Harness />);
    openStrings();
    expect(stringsBox().value).toBe("he\nshe\nhis\nhers");
    expect(directedNow).toBe(true);
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("strings");
    expect(edgesBox().className).toContain("hidden");
    expect(stringsBox().className).not.toContain("hidden");
    // NOTE: he, she, his, hers: the root and 9 distinct prefixes
    expect(graph().nodes).toHaveLength(10);
    expect(graph().edges).toHaveLength(9);
    expect(screen.getByText(/10 nodes · 9 edges/)).toBeTruthy();
  });

  it("keeps what the user already typed instead of the example", () => {
    render(<Harness />);
    fireEvent.change(stringsBox(), { target: { value: "abc" } });
    openStrings();
    expect(stringsBox().value).toBe("abc");
    expect(graph().nodes).toHaveLength(4);
  });

  it("rebuilds the graph as the user types", () => {
    render(<Harness />);
    openStrings();
    typeStrings("ab\nac");
    expect(graph().nodes).toHaveLength(4);
    expect(edgesBox().value).toBe("0 1 a\n1 2 b\n1 3 c");
    expect([...graph().edgeLabels.values()].sort()).toEqual(["a", "b", "c"]);
  });

  it("labels the end of each word and gives layers", () => {
    render(<Harness />);
    openStrings();
    typeStrings("ab\nb");
    expect([...graph().nodeLabels.values()].sort()).toEqual(["#1", "#2"]);
    // NOTE: a and b under the root; the root sits between its two children
    const place = graph().placement!;
    expect(place.pos.get("0")).toEqual([0.5, 0]);
    expect(place.pos.get("2")).toEqual([0, 2]);
    expect(place.pos.get("3")).toEqual([1, 1]);
    expect([place.width, place.height]).toEqual([2, 3]);
    expect(graph().auxLinks).toEqual([]);
  });

  it("Aho-Corasick brings dashed failure links, which can be hidden", () => {
    render(<Harness />);
    openStrings();
    pickStructure("ahoCorasick");
    expect(graph().auxLinks!.some((a) => a.kind === "fail")).toBe(true);
    expect(screen.getByText(/dashed links/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("failure links"));
    expect(graph().auxLinks!.some((a) => a.kind === "fail")).toBe(false);
  });

  it("changing the structure swaps an untouched example, not the user's text", () => {
    render(<Harness />);
    openStrings();
    pickStructure("bitTrie");
    expect(stringsBox().value).toBe("1\n5\n6\n7");
    expect(stringsBox().getAttribute("data-kind")).toBe("bitTrie");
    typeStrings("2\n3");
    pickStructure("trie");
    expect(stringsBox().value).toBe("2\n3");
  });

  it("the bit trie width option rebuilds the graph", () => {
    render(<Harness />);
    openStrings();
    pickStructure("bitTrie");
    typeStrings("1");
    expect(graph().nodes).toHaveLength(2);
    fireEvent.change(screen.getByLabelText(/Bits/), { target: { value: "4" } });
    expect(graph().nodes).toHaveLength(5);
    expect(JSON.parse(stringsBox().getAttribute("data-options")!).bits).toBe(4);
  });

  it("shows why a structure is refused and keeps a lone root", () => {
    render(<Harness />);
    openStrings();
    pickStructure("suffixTrie");
    typeStrings("a".repeat(80));
    expect(screen.getByText(/Too big/)).toBeTruthy();
    expect(graph().nodes).toEqual(["0"]);
  });

  it("Strings -> Edges keeps the generated edges as ordinary text", () => {
    render(<Harness />);
    openStrings();
    typeStrings("ab");
    fireEvent.click(chip("Edges"));
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("list");
    expect(edgesBox().className).not.toContain("hidden");
    expect(edgesBox().value.split("\n")).toEqual(
      expect.arrayContaining(["0 1 a", "1 2 b"]),
    );
    typeEdges("0 1 a\n1 2 b\n2 3 c");
    expect(graph().nodes).toHaveLength(4);
    expect(graph().placement).toBeUndefined();
    expect(graph().auxLinks).toBeUndefined();
  });

  it("Strings -> Matrix converts the built graph", () => {
    render(<Harness />);
    openStrings();
    typeStrings("a");
    fireEvent.click(chip("Matrix"));
    expect(edgesBox().getAttribute("data-edges-mode")).toBe("matrix");
    expect(edgesBox().value.split("\n")).toHaveLength(2);
  });

  it("Clear empties the strings, not the generated edges box", () => {
    render(<Harness />);
    openStrings();
    fireEvent.click(screen.getByText("Clear"));
    expect(stringsBox().value).toBe("");
    expect(graph().nodes).toEqual(["0"]);
  });

  it("works from Parent-Child too", () => {
    render(<Harness />);
    typeEdges("1 2");
    fireEvent.click(chip("Parent-Child"));
    openStrings();
    expect(testCases.get(0)!.inputFormat).toBe("edges");
    expect(graph().nodes.length).toBeGreaterThan(1);
  });
});
