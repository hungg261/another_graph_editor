// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PasteSuggestion, detectPaste } from "./smartPaste";
import { InputSnapshot, registerTab, takeSnapshot } from "./tabHandles";
import { SmartPasteHint } from "./SmartPasteHint";

const single = detectPaste("3 2\n1 2\n2 3")!;
const multi = detectPaste("2\n3\n1 2\n2 3\n2 1\n1 2")!;

let restore: ReturnType<typeof vi.fn>;
let unregister: () => void;
let props: ReturnType<typeof makeProps>;

const makeProps = (testCaseNumber = 0) => ({
  directed: false,
  testCaseNumber,
  setTestCaseNumber: vi.fn(),
  setTestCases: vi.fn(),
  setTabs: vi.fn(),
  setCurrentId: vi.fn(),
});

const show = (suggestion: PasteSuggestion | null, id = 0) =>
  act(
    () =>
      void window.dispatchEvent(
        new CustomEvent("smartpaste", { detail: { id, suggestion } }),
      ),
  );
const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.body, { key: k, ...init });

beforeEach(() => {
  vi.useFakeTimers();
  restore = vi.fn();
  unregister = registerTab(0, {
    capture: () => undefined,
    replace: () => {},
    restore: restore as unknown as (s: InputSnapshot) => void,
  });
  props = makeProps();
  render(<SmartPasteHint {...props} />);
});
afterEach(() => {
  unregister();
  cleanup();
  vi.useRealTimers();
});

describe("SmartPasteHint", () => {
  it("is hidden until a paste is recognised", () => {
    expect(screen.queryByRole("status")).toBeNull();
    show(single);
    expect(screen.getByRole("status").textContent).toContain("n m header");
  });

  it("clicking Apply writes the test into the tab", () => {
    show(single);
    fireEvent.click(screen.getByText(/Apply/));
    const snap = restore.mock.calls[0][0] as InputSnapshot;
    expect(snap.values.graphInputEdges).toBe("1 2\n2 3");
    expect(snap.format).toBe("edges");
    expect(screen.getByRole("status").textContent).toContain("Ctrl+Z");
  });

  it("Enter applies, and no newline is typed", () => {
    show(single);
    expect(key("Enter")).toBe(false); // preventDefault was called
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it("Esc dismisses without applying", () => {
    show(single);
    expect(key("Escape")).toBe(false);
    expect(restore).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("any other key hands Enter back to the text box", () => {
    show(single);
    key("a");
    expect(key("Enter")).toBe(true); // left alone
    expect(restore).not.toHaveBeenCalled();
    // NOTE: still clickable
    fireEvent.click(screen.getByText(/Apply/));
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it("a click elsewhere hands Enter back too", () => {
    show(single);
    fireEvent.mouseDown(document.body);
    expect(key("Enter")).toBe(true);
    expect(restore).not.toHaveBeenCalled();
  });

  it("Ctrl+Enter is not Enter", () => {
    show(single);
    expect(key("Enter", { ctrlKey: true })).toBe(true);
    expect(restore).not.toHaveBeenCalled();
  });

  it("editing the text withdraws the suggestion", () => {
    show(single);
    act(() => void window.dispatchEvent(new Event("smartpastedismiss")));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a paste with nothing to suggest clears an older suggestion", () => {
    show(single);
    show(null);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("goes away by itself", () => {
    show(single);
    act(() => void vi.advanceTimersByTime(16000));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does nothing for a tab that no longer exists", () => {
    show(single, 7);
    key("Enter");
    expect(restore).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("turns Directed on for a functional graph, never off", () => {
    show(detectPaste("3\n2 3 1")!);
    key("Enter");
    expect((restore.mock.calls[0][0] as InputSnapshot).directed).toBe(true);
  });
});

describe("SmartPasteHint: several tests", () => {
  it("fills this tab and adds a tab for each other test after it", () => {
    cleanup();
    props = makeProps(4);
    render(<SmartPasteHint {...props} />);
    show(multi);
    key("Enter");

    expect((restore.mock.calls[0][0] as InputSnapshot).values.graphInputEdges)
      .toBe("1 2\n2 3");
    // NOTE: the new tab is 5; it starts from the second test
    expect(takeSnapshot(5)?.values.graphInputEdges).toBe("1 2");
    expect(props.setTestCaseNumber).toHaveBeenCalledTimes(1);
    expect(props.setCurrentId).toHaveBeenLastCalledWith(0);

    const calls = props.setTabs.mock.calls;
    const place = calls[calls.length - 1][0] as (t: number[]) => number[];
    expect(place([0, 1, 5])).toEqual([0, 5, 1]);
    expect(screen.getByRole("status").textContent).toContain("2 testcases");
  });
});
