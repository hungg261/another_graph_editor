// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GraphInfo, Settings } from "../types";

// NOTE: animateGraph owns the canvas; the panel only needs its last info
vi.mock("./animateGraph", () => ({ getGraphInfo: () => undefined }));

import { AlgorithmSettings } from "./AlgorithmSettings";
import { ALGOS } from "./algoRegistry";

const toggle = (name: keyof Settings) =>
  document.getElementById(ALGOS.find((a) => a.settingsName === name)!.toggleId)!;

let latest: Settings;
let patch: (p: Partial<Settings>) => void;

function Harness({
  on = [] as (keyof Settings)[],
  directed = false,
}: {
  on?: (keyof Settings)[];
  directed?: boolean;
}) {
  const [settings, setSettings] = useState<Settings>(() => {
    const base = Object.fromEntries(ALGOS.map((a) => [a.settingsName, false]));
    for (const k of on) base[k] = true;
    return { ...base, settingsFormat: "algos", bipartiteMode: false } as unknown as Settings;
  });
  latest = settings;
  patch = (p) => setSettings((s) => ({ ...s, ...p }));
  return (
    <AlgorithmSettings
      directed={directed}
      settings={settings}
      setSettings={setSettings}
    />
  );
}

const sendInfo = (i: Partial<GraphInfo>) =>
  act(() => {
    window.dispatchEvent(
      new CustomEvent("graphinfo", {
        detail: { nodeCount: 5, edgeCount: 4, hasTree: true, stats: [], ...i },
      }),
    );
  });

const btn = (name: string | RegExp) => screen.queryByRole("button", { name });
const heading = (name: string | RegExp) => screen.queryByRole("heading", { name });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("AlgorithmSettings: managing what is on", () => {
  it("offers only Expand all when nothing is on", () => {
    render(<Harness />);
    expect(btn(/On only/)).toBeNull();
    expect(btn("Turn all off")).toBeNull();
    expect(btn("Restore")).toBeNull();
    expect(btn("Expand all")).toBeTruthy();
  });

  it("offers On only and Turn all off once something is on", () => {
    render(<Harness on={["showBridges", "showComponents"]} />);
    expect(btn("On only · 2")).toBeTruthy();
    expect(btn("Turn all off")).toBeTruthy();
  });

  it("On only lists what is on, from closed groups too, and opens them all", () => {
    render(<Harness on={["showBridges", "showTreeDiameter"]} />);
    // NOTE: Trees is closed by default
    expect(heading(/Tree Diameter/)).toBeNull();
    fireEvent.click(btn(/On only/)!);
    expect(heading(/Tree Diameter/)).toBeTruthy();
    expect(heading(/Bridges/)).toBeTruthy();
    expect(heading("Components")).toBeNull();
    expect(btn(/On only/)!.getAttribute("aria-pressed")).toBe("true");
    // NOTE: the groups cannot be folded while filtering, nor expanded en masse
    expect((screen.getByText("Trees").closest("button") as HTMLButtonElement).disabled).toBe(true);
    expect(btn("Expand all")).toBeNull();
    expect(btn("Collapse all")).toBeNull();
  });

  it("On only turns off again to show everything", () => {
    render(<Harness on={["showBridges"]} />);
    fireEvent.click(btn(/On only/)!);
    expect(heading("Components")).toBeNull();
    fireEvent.click(btn(/On only/)!);
    expect(heading("Components")).toBeTruthy();
  });

  it("On only combines with the search box", () => {
    render(<Harness on={["showBridges", "showComponents"]} />);
    fireEvent.click(btn(/On only/)!);
    fireEvent.change(screen.getByPlaceholderText(/Search algorithms/), {
      target: { value: "bridge" },
    });
    expect(heading(/Bridges/)).toBeTruthy();
    expect(heading("Components")).toBeNull();
  });

  it("On only does not list an algorithm that is off, however well it matches", () => {
    render(<Harness on={["showBridges"]} />);
    fireEvent.click(btn(/On only/)!);
    fireEvent.change(screen.getByPlaceholderText(/Search algorithms/), {
      target: { value: "component" },
    });
    expect(heading("Components")).toBeNull();
    expect(screen.getByText("No match")).toBeTruthy();
  });

  it("counts an algorithm that is struck through but still on", () => {
    render(<Harness on={["showTreeDiameter"]} />);
    sendInfo({ hasTree: false });
    // NOTE: the group badge skips it ...
    expect(screen.queryByText("1 on")).toBeNull();
    // ... but the filter finds it, so it can be switched off
    expect(btn("On only · 1")).toBeTruthy();
    fireEvent.click(btn(/On only/)!);
    expect(heading(/Tree Diameter/)!.querySelector("s")).toBeTruthy();
  });

  it("does not count algorithms of the other direction", () => {
    render(<Harness on={["showCondensation", "showBridges"]} directed={false} />);
    expect(btn("On only · 1")).toBeTruthy();
  });

  it("the filter lets go by itself when the last algorithm goes", () => {
    render(<Harness on={["showBridges"]} />);
    fireEvent.click(btn(/On only/)!);
    fireEvent.click(toggle("showBridges"));
    expect(btn(/On only/)).toBeNull();
    expect(heading("Components")).toBeTruthy();
  });
});

describe("AlgorithmSettings: Turn all off and Restore", () => {
  const isOn = (k: keyof Settings) => Boolean(latest[k]);

  it("turns every algorithm off, even one of the other direction", () => {
    render(<Harness on={["showBridges", "showComponents", "showCondensation"]} />);
    fireEvent.click(btn("Turn all off")!);
    expect(ALGOS.some((a) => isOn(a.settingsName))).toBe(false);
    expect(btn("Turn all off")).toBeNull();
    expect(btn(/On only/)).toBeNull();
  });

  it("leaves modes alone", () => {
    render(<Harness on={["showBridges"]} />);
    act(() => patch({ bipartiteMode: true }));
    fireEvent.click(btn("Turn all off")!);
    expect(latest.bipartiteMode).toBe(true);
  });

  it("Restore brings back exactly what was on", () => {
    render(<Harness on={["showBridges", "showShortestPaths"]} />);
    fireEvent.click(btn("Turn all off")!);
    expect(btn("Restore 2")).toBeTruthy();
    fireEvent.click(btn("Restore 2")!);
    expect(isOn("showBridges")).toBe(true);
    expect(isOn("showShortestPaths")).toBe(true);
    expect(isOn("showComponents")).toBe(false);
    expect(btn(/Restore/)).toBeNull();
    expect(btn("On only · 2")).toBeTruthy();
  });

  it("Restore never switches off a mode that was turned on meanwhile", () => {
    render(<Harness on={["showComponents", "showBridges"]} />);
    fireEvent.click(btn("Turn all off")!);
    // NOTE: Bipartite Mode and Components exclude each other
    act(() => patch({ bipartiteMode: true }));
    fireEvent.click(btn(/Restore/)!);
    expect(latest.bipartiteMode).toBe(true);
    expect(isOn("showComponents")).toBe(false);
    // NOTE: an algorithm with no clash comes back
    expect(isOn("showBridges")).toBe(true);
  });

  it("turning an algorithm on by hand drops the Restore", () => {
    render(<Harness on={["showBridges"]} />);
    fireEvent.click(btn("Turn all off")!);
    fireEvent.click(toggle("showComponents"));
    fireEvent.click(toggle("showComponents"));
    // NOTE: it is off again, but what "Restore" meant is long gone
    expect(btn(/Restore/)).toBeNull();
  });

  it("Restore counts what the current direction shows", () => {
    render(<Harness on={["showBridges", "showCondensation"]} directed={false} />);
    fireEvent.click(btn("Turn all off")!);
    expect(btn("Restore 1")).toBeTruthy();
    fireEvent.click(btn("Restore 1")!);
    // NOTE: the one of the other direction is restored too
    expect(isOn("showCondensation")).toBe(true);
  });
});

describe("AlgorithmSettings: Expand all / Collapse all", () => {
  const open = () => JSON.parse(localStorage.getItem("algoGroupsOpen") ?? "{}");

  it("opens every group, and says Collapse all afterwards", () => {
    render(<Harness />);
    expect(heading(/Tree Diameter/)).toBeNull();
    fireEvent.click(btn("Expand all")!);
    expect(heading(/Tree Diameter/)).toBeTruthy();
    expect(heading("Shortest Paths")).toBeTruthy();
    expect(btn("Expand all")).toBeNull();
    expect(btn("Collapse all")).toBeTruthy();
  });

  it("closes every group again and remembers it", () => {
    render(<Harness />);
    fireEvent.click(btn("Expand all")!);
    fireEvent.click(btn("Collapse all")!);
    expect(heading(/Bridges/)).toBeNull();
    expect(Object.values(open()).every((v) => v === false)).toBe(true);
    expect(btn("Expand all")).toBeTruthy();
  });

  it("is one control: with only some groups open it offers Expand all", () => {
    render(<Harness />);
    expect(btn("Expand all")).toBeTruthy();
    expect(btn("Collapse all")).toBeNull();
  });

  it("is not shown while searching", () => {
    render(<Harness />);
    fireEvent.change(screen.getByPlaceholderText(/Search algorithms/), {
      target: { value: "bridge" },
    });
    expect(btn("Expand all")).toBeNull();
    expect(btn("Collapse all")).toBeNull();
  });
});
