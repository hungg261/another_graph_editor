import { beforeEach, describe, expect, it } from "vitest";
import {
  HistoryEntry,
  canRedo,
  canUndo,
  getHistoryVersion,
  pushHistory,
  redo,
  resetHistory,
  subscribeHistory,
  undo,
} from "./history";

/* NOTE: a counter whose entries set it back and forth, like a text snapshot */
function makeState() {
  const state = { value: 0 };
  const entry = (restore: number, heavy = false): HistoryEntry => ({
    heavy,
    apply: () => {
      const current = state.value;
      state.value = restore;
      return entry(current, heavy);
    },
  });
  const change = (to: number, heavy = false) => {
    const prev = state.value;
    state.value = to;
    pushHistory(entry(prev, heavy));
  };
  return { state, change };
}

beforeEach(() => resetHistory());

describe("history", () => {
  it("undoes and redoes a change", () => {
    const { state, change } = makeState();
    change(1);
    change(2);
    expect(state.value).toBe(2);
    undo();
    expect(state.value).toBe(1);
    undo();
    expect(state.value).toBe(0);
    redo();
    expect(state.value).toBe(1);
    redo();
    expect(state.value).toBe(2);
  });

  it("a new push clears the redo stack", () => {
    const { state, change } = makeState();
    change(1);
    undo();
    expect(canRedo()).toBe(true);
    change(5);
    expect(canRedo()).toBe(false);
    expect(state.value).toBe(5);
  });

  it("undo and redo with nothing to do are no-ops", () => {
    const v = getHistoryVersion();
    undo();
    expect(canUndo()).toBe(false);
    expect(getHistoryVersion()).toBe(v);
  });

  it("keeps only the last 50 entries", () => {
    const { state, change } = makeState();
    for (let i = 1; i <= 60; i++) change(i);
    let n = 0;
    while (canUndo()) {
      undo();
      n++;
    }
    expect(n).toBe(50);
    expect(state.value).toBe(10);
  });

  it("keeps at most 10 heavy entries", () => {
    const { state, change } = makeState();
    for (let i = 1; i <= 15; i++) change(i, true);
    let n = 0;
    while (canUndo()) {
      undo();
      n++;
    }
    expect(n).toBe(10);
    expect(state.value).toBeGreaterThan(0);
  });

  it("notifies subscribers and stops after unsubscribe", () => {
    const { change } = makeState();
    let calls = 0;
    const off = subscribeHistory(() => calls++);
    change(1);
    undo();
    expect(calls).toBe(2);
    off();
    change(2);
    expect(calls).toBe(2);
  });
});
