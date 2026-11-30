import { describe, expect, it } from "vitest";
import {
  afterDelete,
  allHidden,
  allSelected,
  hideToggle,
  invertSelected,
  rangeSelected,
  toggleSelected,
} from "./tabSelection";

const set = (...x: number[]) => new Set(x);
const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);

describe("toggleSelected", () => {
  it("adds and removes without touching the original", () => {
    const a = set(1);
    expect(sorted(toggleSelected(a, 2))).toEqual([1, 2]);
    expect(sorted(toggleSelected(a, 1))).toEqual([]);
    expect(sorted(a)).toEqual([1]);
  });
});

describe("rangeSelected", () => {
  const tabs = [10, 11, 12, 13, 14];

  it("selects everything between the anchor and the click, both ways", () => {
    expect(sorted(rangeSelected(tabs, 11, 13, set()))).toEqual([11, 12, 13]);
    expect(sorted(rangeSelected(tabs, 13, 11, set()))).toEqual([11, 12, 13]);
  });

  it("adds to what was already selected", () => {
    expect(sorted(rangeSelected(tabs, 12, 13, set(10)))).toEqual([10, 12, 13]);
  });

  it("without an anchor (or a stale one) selects just the clicked tab", () => {
    expect(sorted(rangeSelected(tabs, undefined, 12, set()))).toEqual([12]);
    expect(sorted(rangeSelected(tabs, 99, 12, set(10)))).toEqual([10, 12]);
  });

  it("ignores a tab that is not there", () => {
    expect(sorted(rangeSelected(tabs, 11, 99, set(10)))).toEqual([10]);
  });
});

describe("select all / invert", () => {
  it("selects every tab", () => {
    expect(sorted(allSelected([3, 1, 2]))).toEqual([1, 2, 3]);
  });

  it("inverts against the tabs, not the old selection", () => {
    expect(sorted(invertSelected([1, 2, 3, 4], set(2, 4, 9)))).toEqual([1, 3]);
    expect(sorted(invertSelected([1, 2], set()))).toEqual([1, 2]);
  });
});

describe("afterDelete", () => {
  const tabs = [0, 1, 2, 3, 4];

  it("keeps the current tab when it survives", () => {
    expect(afterDelete(tabs, 3, set(0, 1))).toEqual({ tabs: [2, 3, 4], current: 3 });
  });

  it("moves to the nearest tab before when the current one goes", () => {
    expect(afterDelete(tabs, 3, set(3))).toEqual({ tabs: [0, 1, 2, 4], current: 2 });
    // NOTE: the nearest *remaining* one, skipping others that go as well
    expect(afterDelete(tabs, 3, set(2, 3))).toEqual({ tabs: [0, 1, 4], current: 1 });
  });

  it("moves to the first one after when nothing is left before", () => {
    expect(afterDelete(tabs, 0, set(0, 1))).toEqual({ tabs: [2, 3, 4], current: 2 });
  });

  it("refuses to delete every tab", () => {
    expect(afterDelete(tabs, 2, set(...tabs))).toBeUndefined();
  });

  it("ignores ids that are not tabs", () => {
    expect(afterDelete([5, 6], 5, set(9))).toEqual({ tabs: [5, 6], current: 5 });
  });

  it("falls back to the first tab when the current one is unknown", () => {
    expect(afterDelete([5, 6], 99, set(5))).toEqual({ tabs: [6], current: 6 });
  });
});

describe("hideToggle", () => {
  it("hides the selection when some of it is shown", () => {
    expect(sorted(hideToggle(set(1), set(1, 2)))).toEqual([1, 2]);
    expect(allHidden(set(1), set(1, 2))).toBe(false);
  });

  it("shows the selection again when all of it is hidden", () => {
    expect(sorted(hideToggle(set(1, 2, 7), set(1, 2)))).toEqual([7]);
    expect(allHidden(set(1, 2, 7), set(1, 2))).toBe(true);
  });

  it("does nothing for an empty selection", () => {
    expect(sorted(hideToggle(set(4), set()))).toEqual([4]);
    expect(allHidden(set(4), set())).toBe(false);
  });
});
