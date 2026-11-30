// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InputTab } from "./InputTab";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

interface Opts {
  onDuplicate?: ReturnType<typeof vi.fn>;
  onDelete?: ReturnType<typeof vi.fn>;
  onSelect?: ReturnType<typeof vi.fn>;
  setCurrentId?: ReturnType<typeof vi.fn>;
  tabs?: number[];
  selecting?: boolean;
  selected?: boolean;
}

function setup(o: Opts = {}) {
  const fns = {
    onDuplicate: o.onDuplicate ?? vi.fn(),
    onDelete: o.onDelete ?? vi.fn(),
    onSelect: o.onSelect ?? vi.fn(),
    setCurrentId: o.setCurrentId ?? vi.fn(),
  };
  render(
    <InputTab
      key={2}
      tabId={2}
      positionIdx={0}
      currentId={2}
      tabs={o.tabs ?? [2]}
      setCurrentId={fns.setCurrentId}
      hidden={false}
      setHiddenTabs={() => {}}
      onDuplicate={fns.onDuplicate}
      onDelete={fns.onDelete}
      selecting={o.selecting}
      selected={o.selected}
      onSelect={fns.onSelect}
    />,
  );
  return fns;
}

describe("InputTab", () => {
  it("has a Duplicate button that names its tab", () => {
    const { onDuplicate } = setup();
    fireEvent.click(screen.getByLabelText("Duplicate this testcase"));
    expect(onDuplicate).toHaveBeenCalledWith(2);
  });

  it("a lone tab cannot be deleted, but can be duplicated", () => {
    setup();
    expect(screen.queryByText("𝖷")).toBeNull();
    expect(screen.getByLabelText("Duplicate this testcase")).toBeTruthy();
  });

  it("the ✕ asks to delete this tab, by its id", () => {
    const { onDelete } = setup({ tabs: [2, 5] });
    fireEvent.click(screen.getByText("𝖷"));
    expect(onDelete).toHaveBeenCalledWith(2);
  });

  describe("selecting several tabs", () => {
    const tab = () => screen.getByText("1").closest("button")!;

    it("a plain click still shows the tab", () => {
      const { setCurrentId, onSelect } = setup();
      fireEvent.click(tab());
      expect(setCurrentId).toHaveBeenCalledWith(2);
      expect(onSelect).not.toHaveBeenCalled();
    });

    it("Ctrl-, ⌘- and Shift-click select instead of showing it", () => {
      const { setCurrentId, onSelect } = setup();
      fireEvent.click(tab(), { ctrlKey: true });
      expect(onSelect).toHaveBeenLastCalledWith(2, { ctrl: true, shift: false });
      fireEvent.click(tab(), { metaKey: true });
      expect(onSelect).toHaveBeenLastCalledWith(2, { ctrl: true, shift: false });
      fireEvent.click(tab(), { shiftKey: true });
      expect(onSelect).toHaveBeenLastCalledWith(2, { ctrl: false, shift: true });
      expect(setCurrentId).not.toHaveBeenCalled();
    });

    it("while selecting, even a plain click picks the tab", () => {
      const { setCurrentId, onSelect } = setup({ selecting: true });
      fireEvent.click(tab());
      expect(onSelect).toHaveBeenCalledWith(2, { ctrl: false, shift: false });
      expect(setCurrentId).not.toHaveBeenCalled();
    });

    it("shows whether it is selected, and only while selecting", () => {
      setup({ selecting: true, selected: true, tabs: [2, 5] });
      expect(tab().getAttribute("aria-pressed")).toBe("true");
      expect(tab().className).toContain("outline");
    });

    it("is not marked as pressed when it is not selecting", () => {
      setup();
      expect(tab().hasAttribute("aria-pressed")).toBe(false);
      expect(tab().className).not.toContain("outline");
    });

    it("the corner buttons step aside while selecting", () => {
      setup({ selecting: true, tabs: [2, 5] });
      expect(screen.queryByLabelText("Duplicate this testcase")).toBeNull();
      expect(screen.queryByText("𝖷")).toBeNull();
      expect(screen.queryByTitle(/this testcase on the canvas/)).toBeNull();
    });
  });

  describe("corner buttons", () => {
    const tab = () => screen.getByText("1").closest("button")!;
    const dup = () => screen.getByLabelText("Duplicate this testcase");
    const shown = () => dup().className.includes("visible opacity-100") && !dup().className.includes("invisible");

    it("appear the moment the pointer is over the tab", () => {
      setup();
      expect(shown()).toBe(false);
      fireEvent.pointerOver(tab());
      expect(shown()).toBe(true);
    });

    it("hide after a short grace period, so the pointer can reach them", () => {
      setup();
      fireEvent.pointerOver(tab());
      fireEvent.pointerOut(tab());
      expect(shown()).toBe(true);
      act(() => void vi.advanceTimersByTime(200));
      expect(shown()).toBe(false);
    });

    it("coming back before the grace period ends cancels the hide", () => {
      setup();
      fireEvent.pointerOver(tab());
      fireEvent.pointerOut(tab());
      act(() => void vi.advanceTimersByTime(100));
      fireEvent.pointerOver(tab());
      act(() => void vi.advanceTimersByTime(500));
      expect(shown()).toBe(true);
    });

    it("stay while the pointer is on one of them", () => {
      setup();
      fireEvent.pointerOver(tab());
      fireEvent.pointerOut(tab());
      fireEvent.pointerOver(dup());
      act(() => void vi.advanceTimersByTime(500));
      expect(shown()).toBe(true);
    });
  });
});
