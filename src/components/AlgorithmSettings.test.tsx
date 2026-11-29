// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GraphInfo, Settings } from "../types";

// NOTE: animateGraph owns the canvas; the panel only needs its last info
vi.mock("./animateGraph", () => ({ getGraphInfo: () => undefined }));

import { AlgorithmSettings } from "./AlgorithmSettings";
import { ALGOS } from "./algoRegistry";

const info = (over: Partial<GraphInfo>): GraphInfo =>
  ({
    nodeCount: 5,
    edgeCount: 4,
    hasTree: true,
    stats: [],
    ...over,
  }) as GraphInfo;

let latest: Settings;

function Harness({ directed = false }: { directed?: boolean }) {
  const [settings, setSettings] = useState<Settings>({
    settingsFormat: "algos",
    showBridges: false,
    showTreeDiameter: false,
    showMSTs: false,
    treeRoot: "",
  } as unknown as Settings);
  latest = settings;
  return (
    <AlgorithmSettings
      directed={directed}
      settings={settings}
      setSettings={setSettings}
    />
  );
}

const sendInfo = (i: GraphInfo) =>
  act(() => {
    window.dispatchEvent(new CustomEvent("graphinfo", { detail: i }));
  });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("isEdgeNumeric", "true");
});
afterEach(cleanup);

const heading = (re: RegExp) => screen.queryByRole("heading", { name: re });
const search = () => screen.getByPlaceholderText(/Search algorithms/) as HTMLInputElement;

describe("AlgorithmSettings", () => {
  it("opens only the Connectivity group by default", () => {
    render(<Harness />);
    expect(heading(/Bridges/)).toBeTruthy();
    expect(heading(/Tree Diameter/)).toBeNull();
  });

  it("expands and collapses a group, and remembers it", () => {
    const { unmount } = render(<Harness />);
    fireEvent.click(screen.getByText("Trees"));
    expect(heading(/Tree Diameter/)).toBeTruthy();
    unmount();
    render(<Harness />);
    expect(heading(/Tree Diameter/)).toBeTruthy();
    fireEvent.click(screen.getByText("Trees"));
    expect(heading(/Tree Diameter/)).toBeNull();
  });

  it("search shows matches from closed groups and disables the headers", () => {
    render(<Harness />);
    fireEvent.change(search(), { target: { value: "diameter" } });
    expect(heading(/Tree Diameter/)).toBeTruthy();
    expect(heading(/Bridges/)).toBeNull();
    const header = screen.getByText("Trees").closest("button")!;
    expect(header.disabled).toBe(true);
  });

  it("says 'No match' and clears with the ✕ button or Escape", () => {
    render(<Harness />);
    fireEvent.change(search(), { target: { value: "zzzzzz" } });
    expect(screen.getByText("No match")).toBeTruthy();
    fireEvent.click(screen.getByTitle("Clear"));
    expect(search().value).toBe("");
    fireEvent.change(search(), { target: { value: "bridge" } });
    fireEvent.keyDown(search(), { key: "Escape" });
    expect(search().value).toBe("");
  });

  it("shows algorithms of the other direction as 'only' while searching", () => {
    render(<Harness directed={false} />);
    fireEvent.change(search(), { target: { value: "topological" } });
    expect(screen.getByText("(directed only)")).toBeTruthy();
  });

  it("hides algorithms of the other direction when not searching", () => {
    render(<Harness directed={false} />);
    fireEvent.click(screen.getByText("Paths & Cycles"));
    expect(heading(/Topological Sort/)).toBeNull();
  });

  it("turning a toggle on updates the settings and shows the group count", () => {
    render(<Harness />);
    expect(latest.showBridges).toBe(false);
    fireEvent.click(document.getElementById(ALGOS.find((a) => a.settingsName === "showBridges")!.toggleId)!);
    expect(Object.values(latest).some((v) => v === true)).toBe(true);
    expect(screen.getByText("1 on")).toBeTruthy();
  });

  it("a gated algorithm is struck through and cannot be turned on", () => {
    render(<Harness />);
    sendInfo(info({ hasTree: false }));
    fireEvent.click(screen.getByText("Trees"));
    const title = heading(/Tree Diameter/)!;
    expect(title.querySelector("s")).toBeTruthy();
    const before = { ...latest };
    const row = title.closest("div.flex.flex-col")!;
    const show = [...row.querySelectorAll("span")].find((s) => s.textContent === "Show")!;
    fireEvent.click(show);
    expect(latest.showTreeDiameter).toBe(before.showTreeDiameter);
  });

  it("the same algorithm is available again once the graph has a tree", () => {
    render(<Harness />);
    sendInfo(info({ hasTree: false }));
    fireEvent.click(screen.getByText("Trees"));
    expect(heading(/Tree Diameter/)!.querySelector("s")).toBeTruthy();
    sendInfo(info({ hasTree: true }));
    expect(heading(/Tree Diameter/)!.querySelector("s")).toBeNull();
  });

  it("is hidden when another settings tab is selected", () => {
    const Other = () => {
      const [s, set] = useState({ settingsFormat: "modes" } as unknown as Settings);
      return <AlgorithmSettings directed={false} settings={s} setSettings={set} />;
    };
    const { container } = render(<Other />);
    expect(container.firstElementChild!.className).toContain("hidden");
  });

  it("Topological Sort carries the same switch as Topological Mode in Modes", () => {
    localStorage.setItem("algoGroupsOpen", JSON.stringify({ paths: true }));
    render(<Harness directed />);
    sendInfo(info({ isDAG: true }));
    // NOTE: the arrange switch only shows once the algorithm is on
    expect(screen.queryByText("Arrange in topological order")).toBeNull();
    fireEvent.click(document.getElementById("settingsShowTopoSort")!);
    expect(screen.getByText("Arrange in topological order")).toBeTruthy();
    expect(latest.topoMode).toBeFalsy();
    fireEvent.click(document.getElementById("settingsTopoModeAlgo")!);
    expect(latest.topoMode).toBe(true);
  });

  it("the arrange switch is greyed out when the graph has a cycle", () => {
    localStorage.setItem("algoGroupsOpen", JSON.stringify({ paths: true }));
    render(<Harness directed />);
    sendInfo(info({ isDAG: false }));
    fireEvent.click(document.getElementById("settingsShowTopoSort")!);
    const sw = document.getElementById("settingsTopoModeAlgo") as HTMLInputElement;
    fireEvent.click(sw);
    expect(latest.topoMode).toBeFalsy();
  });
});
