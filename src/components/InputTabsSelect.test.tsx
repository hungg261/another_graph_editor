// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Randomizer, TestCases } from "../types";
import { getDefaultGraph } from "./utils";
import { InputSnapshot, registerTab, takeSnapshot } from "./tabHandles";

// NOTE: the input boxes are not what is under test here
vi.mock("./GraphInput", () => ({ GraphInput: () => null }));

import { InputTabs } from "./InputTabs";

const randomizer = {} as Randomizer;

let state: {
  tabs: number[];
  currentId: number;
  testCases: TestCases;
  hidden: Set<number>;
  testCaseNumber: number;
};

function Harness({ ids, hide = [] as number[], current = 0 }: { ids: number[]; hide?: number[]; current?: number }) {
  const [tabs, setTabs] = useState(ids);
  const [inputs, setInputs] = useState<number[]>(ids);
  const [testCases, setTestCases] = useState<TestCases>(
    () =>
      new Map(
        ids.map((id) => [
          id,
          {
            graphEdges: getDefaultGraph(),
            graphParChild: getDefaultGraph(),
            inputFormat: "edges" as const,
          },
        ]),
      ),
  );
  const [testCaseNumber, setTestCaseNumber] = useState(Math.max(...ids));
  const [currentId, setCurrentId] = useState(current);
  const [directed, setDirected] = useState(false);
  const [hidden, setHidden] = useState(new Set(hide));
  state = { tabs, currentId, testCases, hidden, testCaseNumber };
  return (
    <InputTabs
      tabs={tabs}
      setTabs={setTabs}
      inputs={inputs}
      setInputs={setInputs}
      testCases={testCases}
      setTestCases={setTestCases}
      testCaseNumber={testCaseNumber}
      setTestCaseNumber={setTestCaseNumber}
      currentId={currentId}
      setCurrentId={setCurrentId}
      directed={directed}
      setDirected={setDirected}
      setInit={() => {}}
      setRandomizer={() => {}}
      randomizerConfig={randomizer}
      relaxed={false}
      setRelaxed={() => {}}
      builderMode="text"
      setBuilderMode={() => {}}
      builderOpen={false}
      setBuilderOpen={() => {}}
      hiddenTabs={hidden}
      setHiddenTabs={setHidden}
    />
  );
}

// NOTE: the label on a tab is its position, 1-based
const tab = (position: number) => screen.getByText(String(position)).closest("button")!;
const ctrl = (position: number) => fireEvent.click(tab(position), { ctrlKey: true });
const shift = (position: number) => fireEvent.click(tab(position), { shiftKey: true });
const bar = () => screen.queryByRole("toolbar", { name: "Selected testcases" });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("InputTabs: selecting several testcases", () => {
  it("has no Select button until there are three testcases", () => {
    render(<Harness ids={[0, 1]} />);
    expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
    cleanup();
    render(<Harness ids={[0, 1, 2]} />);
    expect(screen.getByRole("button", { name: "Select" })).toBeTruthy();
  });

  it("shows no bar and does not change a plain click's meaning", () => {
    render(<Harness ids={[0, 1, 2]} />);
    expect(bar()).toBeNull();
    fireEvent.click(tab(2));
    expect(state.currentId).toBe(1);
    expect(bar()).toBeNull();
  });

  it("Ctrl-click starts selecting without changing the shown testcase", () => {
    render(<Harness ids={[0, 1, 2, 3]} />);
    ctrl(2);
    expect(bar()).toBeTruthy();
    expect(screen.getByText("1 selected")).toBeTruthy();
    expect(state.currentId).toBe(0);
    ctrl(4);
    expect(screen.getByText("2 selected")).toBeTruthy();
    ctrl(2);
    expect(screen.getByText("1 selected")).toBeTruthy();
  });

  it("Shift-click selects the range from the last one picked", () => {
    render(<Harness ids={[0, 1, 2, 3, 4]} />);
    ctrl(2);
    shift(4);
    expect(screen.getByText("3 selected")).toBeTruthy();
    // NOTE: a plain click picks too, while selecting
    fireEvent.click(tab(5));
    expect(screen.getByText("4 selected")).toBeTruthy();
    expect(state.currentId).toBe(0);
  });

  it("Shift-click with nothing picked starts from the shown testcase", () => {
    render(<Harness ids={[0, 1, 2, 3]} current={1} />);
    shift(4);
    expect(screen.getByText("3 selected")).toBeTruthy();
  });

  it("the Select button enters and leaves the mode", () => {
    render(<Harness ids={[0, 1, 2]} />);
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    expect(bar()).toBeTruthy();
    expect(screen.getByText("0 selected")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    expect(bar()).toBeNull();
  });

  it("Esc and Done leave selecting and forget the selection", () => {
    render(<Harness ids={[0, 1, 2]} />);
    ctrl(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(bar()).toBeNull();
    ctrl(1);
    expect(screen.getByText("1 selected")).toBeTruthy();
    fireEvent.click(screen.getByText("Done"));
    expect(bar()).toBeNull();
  });

  it("All and Invert", () => {
    render(<Harness ids={[0, 1, 2, 3]} />);
    ctrl(1);
    fireEvent.click(screen.getByText("Invert"));
    expect(screen.getByText("3 selected")).toBeTruthy();
    fireEvent.click(screen.getByText("All"));
    expect(screen.getByText("4 selected")).toBeTruthy();
  });

  it("deletes exactly the selected testcases, after asking", () => {
    render(<Harness ids={[0, 1, 2, 3, 4]} current={3} hide={[1, 4]} />);
    ctrl(2); // id 1
    ctrl(4); // id 3, the one being shown
    fireEvent.click(screen.getByRole("button", { name: "Delete 2" }));
    // NOTE: nothing is gone before the answer
    expect(state.tabs).toEqual([0, 1, 2, 3, 4]);
    fireEvent.click(screen.getByText("Yes"));

    expect(state.tabs).toEqual([0, 2, 4]);
    expect([...state.testCases.keys()]).toEqual([0, 2, 4]);
    // NOTE: the shown one went, so the nearest remaining before it is shown
    expect(state.currentId).toBe(2);
    // NOTE: a deleted tab is not left behind as hidden
    expect([...state.hidden]).toEqual([4]);
    expect(bar()).toBeNull();
  });

  it("Cancel deletes nothing", () => {
    render(<Harness ids={[0, 1, 2]} />);
    ctrl(1);
    fireEvent.click(screen.getByRole("button", { name: "Delete 1" }));
    fireEvent.click(screen.getByText("Cancel"));
    expect(state.tabs).toEqual([0, 1, 2]);
    expect(bar()).toBeTruthy();
  });

  it("will not delete every testcase", () => {
    render(<Harness ids={[0, 1, 2]} />);
    ctrl(1);
    fireEvent.click(screen.getByText("All"));
    const del = screen.getByRole("button", { name: "Delete 3" }) as HTMLButtonElement;
    expect(del.disabled).toBe(true);
    fireEvent.click(del);
    expect(state.tabs).toEqual([0, 1, 2]);
  });

  it("hides the selection, keeps it selected, and shows it again", () => {
    render(<Harness ids={[0, 1, 2]} hide={[2]} />);
    ctrl(1);
    ctrl(3);
    fireEvent.click(screen.getByLabelText("Hide the selected testcases"));
    expect([...state.hidden].sort()).toEqual([0, 2]);
    expect(screen.getByText("2 selected")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Show the selected testcases"));
    expect([...state.hidden]).toEqual([]);
  });

  it("duplicates the selected testcases in order, one new tab each", () => {
    const snap = (n: string) =>
      ({ values: { graphInputEdges: n }, format: "edges" }) as unknown as InputSnapshot;
    const off = [0, 1, 2].map((id) =>
      registerTab(id, {
        capture: () => snap(`tab ${id}`),
        replace: () => {},
        restore: () => {},
      }),
    );
    render(<Harness ids={[0, 1, 2]} />);
    ctrl(3); // click order must not matter: copies follow tab order
    ctrl(1);
    fireEvent.click(screen.getByLabelText("Duplicate the selected testcases"));
    act(() => void vi.runAllTimers());

    expect(state.tabs).toEqual([0, 1, 2, 3, 4]);
    expect(state.testCaseNumber).toBe(4);
    expect(takeSnapshot(3)?.values.graphInputEdges).toBe("tab 0");
    expect(takeSnapshot(4)?.values.graphInputEdges).toBe("tab 2");
    expect(bar()).toBeNull();
    off.forEach((f) => f());
  });

  it("the ✕ of a single tab deletes just that tab", () => {
    render(<Harness ids={[0, 1, 2]} current={2} />);
    fireEvent.pointerOver(tab(3));
    const crosses = screen.getAllByText("𝖷");
    // NOTE: one ✕ per tab, in tab order
    fireEvent.click(crosses[2]);
    expect(state.tabs).toEqual([0, 1]);
    expect(state.currentId).toBe(1);
    expect([...state.testCases.keys()]).toEqual([0, 1]);
  });

  it("Invert leaves out what was selected", () => {
    render(<Harness ids={[0, 1, 2, 3]} />);
    ctrl(2);
    ctrl(3);
    fireEvent.click(screen.getByText("Invert"));
    expect(screen.getByText("2 selected")).toBeTruthy();
  });
});
