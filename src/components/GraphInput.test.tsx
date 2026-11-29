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
