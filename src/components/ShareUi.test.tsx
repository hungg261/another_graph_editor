// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Settings } from "../types";
import { ShareOptions } from "./ShareOptions";
import { SharedAppearanceBar } from "./SharedAppearanceBar";
import {
  EVERYTHING,
  GRAPH_ONLY,
  ShareParts,
  loadShareParts,
} from "./shareParts";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

let latest: ShareParts;
function Options({ start = GRAPH_ONLY }: { start?: ShareParts }) {
  const [parts, setParts] = useState(start);
  latest = parts;
  return <ShareOptions parts={parts} onChange={setParts} />;
}

const box = (label: RegExp) =>
  screen.getByText(label).closest("label")!.querySelector("input")!;

describe("ShareOptions", () => {
  it("shows five unchecked boxes by default", () => {
    render(<Options />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(5);
    for (const c of screen.getAllByRole("checkbox")) {
      expect((c as HTMLInputElement).checked).toBe(false);
    }
  });

  it("ticking a box updates the parts and remembers them", () => {
    render(<Options />);
    fireEvent.click(box(/Exact layout/));
    fireEvent.click(box(/Appearance/));
    expect(latest).toEqual({ ...GRAPH_ONLY, layout: true, appearance: true });
    expect(loadShareParts()).toEqual(latest);
    fireEvent.click(box(/Exact layout/));
    expect(latest.layout).toBe(false);
  });

  it("presets set everything or nothing", () => {
    render(<Options />);
    fireEvent.click(screen.getByText("Everything"));
    expect(latest).toEqual(EVERYTHING);
    for (const c of screen.getAllByRole("checkbox")) {
      expect((c as HTMLInputElement).checked).toBe(true);
    }
    fireEvent.click(screen.getByText("Graph only"));
    expect(latest).toEqual(GRAPH_ONLY);
    expect(loadShareParts()).toEqual(GRAPH_ONLY);
  });

  it("highlights the preset that matches", () => {
    render(<Options start={EVERYTHING} />);
    expect(screen.getByText("Everything").className).toContain("bg-clear-hover");
    expect(screen.getByText("Graph only").className).not.toMatch(/(^| )bg-clear-hover( |$)/);
  });
});

describe("SharedAppearanceBar", () => {
  const own = { darkMode: false, nodeRadius: 20 } as Partial<Settings>;
  const shared = { darkMode: true, nodeRadius: 40, markBorder: "single" } as Partial<Settings>;

  function Bar() {
    const [s, setS] = useState({ darkMode: true, nodeRadius: 40 } as unknown as Settings);
    return (
      <>
        <SharedAppearanceBar shared={shared} own={own} setSettings={setS} />
        <span data-testid="now">{JSON.stringify([s.darkMode, s.nodeRadius])}</span>
      </>
    );
  }

  it("Keep saves the sender's values like the panel does and hides the bar", () => {
    render(<Bar />);
    fireEvent.click(screen.getByText("Keep"));
    expect(localStorage.getItem("darkMode")).toBe("true");
    expect(localStorage.getItem("nodeRadius")).toBe("40");
    expect(localStorage.getItem("markBorder")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByTestId("now").textContent).toBe("[true,40]");
  });

  it("Use mine puts the viewer's values back and saves nothing", () => {
    render(<Bar />);
    fireEvent.click(screen.getByText("Use mine"));
    expect(screen.getByTestId("now").textContent).toBe("[false,20]");
    expect(localStorage.getItem("nodeRadius")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows a status message until the viewer chooses", () => {
    render(<Bar />);
    expect(screen.getByRole("status").textContent).toContain("sender's appearance");
  });

  it("still applies the values when storage is unavailable", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    render(<Bar />);
    expect(() => fireEvent.click(screen.getByText("Keep"))).not.toThrow();
    expect(screen.queryByRole("status")).toBeNull();
    spy.mockRestore();
  });
});
