// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InputTab } from "./InputTab";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(onDuplicate = vi.fn()) {
  render(
    <InputTab
      key={2}
      tabId={2}
      positionIdx={0}
      currentId={2}
      tabs={[2]}
      setTabs={() => {}}
      setCurrentId={() => {}}
      setTestCases={() => {}}
      hidden={false}
      setHiddenTabs={() => {}}
      onDuplicate={onDuplicate}
    />,
  );
  return onDuplicate;
}

describe("InputTab", () => {
  it("has a Duplicate button that names its tab", () => {
    const onDuplicate = setup();
    fireEvent.click(screen.getByLabelText("Duplicate this testcase"));
    expect(onDuplicate).toHaveBeenCalledWith(2);
  });

  it("a lone tab cannot be deleted, but can be duplicated", () => {
    setup();
    expect(screen.queryByText("𝖷")).toBeNull();
    expect(screen.getByLabelText("Duplicate this testcase")).toBeTruthy();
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
