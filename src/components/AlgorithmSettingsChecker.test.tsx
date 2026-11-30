// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DiffInfo, GraphInfo, Settings } from "../types";

// NOTE: animateGraph owns the canvas; the panel only needs its last info
vi.mock("./animateGraph", () => ({ getGraphInfo: () => undefined }));

import { AlgorithmSettings } from "./AlgorithmSettings";

const stat = (id: number) => ({ id });
const info = (diff?: DiffInfo | { error: string }, tabs = 2): GraphInfo =>
  ({
    nodeCount: 5,
    edgeCount: 4,
    hasTree: true,
    stats: Array.from({ length: tabs }, (_, i) => stat(i)),
    diff,
  }) as unknown as GraphInfo;

const diffInfo = (over: Partial<DiffInfo> = {}): DiffInfo => ({
  expected: 10,
  output: 11,
  iso: "yes",
  extraEdges: 1,
  missingEdges: 2,
  weightMismatch: 0,
  extraNodes: [],
  missingNodes: [],
  ...over,
});

let latest: Settings;

function Harness({ on = true }: { on?: boolean }) {
  const [settings, setSettings] = useState<Settings>({
    settingsFormat: "algos",
    showDiff: on,
    diffExpected: -1,
    diffOutput: -1,
  } as unknown as Settings);
  latest = settings;
  return (
    <AlgorithmSettings
      directed={false}
      settings={settings}
      setSettings={setSettings}
      tabs={[10, 11, 12]}
    />
  );
}

const sendInfo = (i: GraphInfo) =>
  act(() => {
    window.dispatchEvent(new CustomEvent("graphinfo", { detail: i }));
  });

beforeEach(() => {
  localStorage.clear();
  // NOTE: the Checker group is closed by default
  localStorage.setItem("algoGroupsOpen", JSON.stringify({ checker: true }));
});
afterEach(cleanup);

const heading = () => screen.queryByRole("heading", { name: /Compare Testcases/ });

describe("AlgorithmSettings: Checker", () => {
  it("lists Compare Testcases in its own group", () => {
    render(<Harness on={false} />);
    expect(screen.getByText("Checker")).toBeTruthy();
    expect(heading()).toBeTruthy();
  });

  it("offers every testcase for Expected and for Output, numbered by tab", () => {
    render(<Harness />);
    sendInfo(info(diffInfo()));
    for (const label of ["Expected", "Output"]) {
      for (const n of [1, 2, 3]) {
        expect(screen.getByLabelText(`${label} testcase ${n}`)).toBeTruthy();
      }
    }
  });

  it("marks the testcases actually compared, and a click picks another", () => {
    render(<Harness />);
    sendInfo(info(diffInfo()));
    const pressed = (name: string) =>
      screen.getByLabelText(name).getAttribute("aria-pressed");
    expect(pressed("Expected testcase 1")).toBe("true");
    expect(pressed("Output testcase 2")).toBe("true");
    expect(pressed("Output testcase 3")).toBe("false");

    fireEvent.click(screen.getByLabelText("Output testcase 3"));
    expect(latest.diffOutput).toBe(12);
    fireEvent.click(screen.getByLabelText("Expected testcase 2"));
    expect(latest.diffExpected).toBe(11);
  });

  it("puts the result in the title and the summary", () => {
    render(<Harness />);
    sendInfo(
      info(diffInfo({ iso: "no", extraNodes: ["9"], missingNodes: ["3", "4"] })),
    );
    // NOTE: the part after " · " is shown beside the title (see InfoTitle)
    expect(screen.getByText("not isomorphic, 1 extra, 2 missing")).toBeTruthy();
    const summary = screen.getByTestId("diff-summary").textContent!;
    expect(summary).toContain("Isomorphic: no");
    expect(summary).toContain("Extra edges: 1");
    expect(summary).toContain("Missing edges: 2");
    expect(summary).toContain("Extra nodes (1): 9");
    expect(summary).toContain("Missing nodes (2): 3, 4");
  });

  it("says identical when nothing differs", () => {
    render(<Harness />);
    sendInfo(info(diffInfo({ extraEdges: 0, missingEdges: 0 })));
    expect(screen.getByText("identical")).toBeTruthy();
  });

  it("shows the weight differences", () => {
    render(<Harness />);
    sendInfo(info(diffInfo({ extraEdges: 0, missingEdges: 0, weightMismatch: 3 })));
    expect(screen.getByTestId("diff-summary").textContent).toContain("Different weights: 3");
  });

  it("is struck through with fewer than two testcases", () => {
    render(<Harness />);
    sendInfo(info(undefined, 1));
    expect(screen.queryByLabelText("Expected testcase 1")).toBeNull();
    expect(heading()!.querySelector("s")).toBeTruthy();
    // NOTE: the reason is the tooltip of the whole switch
    expect(heading()!.closest("[title]")!.getAttribute("title")).toBe(
      "Needs at least 2 testcases",
    );
  });

  it("shows nothing below the switch while it is off", () => {
    render(<Harness on={false} />);
    sendInfo(info(diffInfo()));
    expect(screen.queryByLabelText("Expected testcase 1")).toBeNull();
  });
});
