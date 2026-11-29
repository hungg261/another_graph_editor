import { describe, expect, it } from "vitest";
import { freeSpawnRegion } from "./testCaseBoundingBoxes";

const inside = (
  r: { xMin: number; xMax: number; yMin: number; yMax: number },
  w: number,
  h: number,
) => r.xMin >= 0 && r.yMin >= 0 && r.xMax <= w && r.yMax <= h && r.xMin <= r.xMax && r.yMin <= r.yMax;

describe("freeSpawnRegion", () => {
  it("is the whole canvas when nothing else is there", () => {
    expect(freeSpawnRegion([], 800, 600, 20)).toEqual({
      xMin: 20,
      yMin: 20,
      xMax: 780,
      yMax: 580,
    });
  });

  it("goes to the right of a box on the left", () => {
    const r = freeSpawnRegion([{ xMin: 50, xMax: 250, yMin: 50, yMax: 500 }], 800, 600, 20);
    expect(r.xMin).toBeGreaterThanOrEqual(270);
    expect(r.xMax).toBe(780);
  });

  it("goes below a box that spans the width", () => {
    const r = freeSpawnRegion([{ xMin: 20, xMax: 780, yMin: 20, yMax: 200 }], 800, 600, 20);
    expect(r.yMin).toBeGreaterThanOrEqual(220);
  });

  it("falls back to a point inside the canvas when nothing is free", () => {
    const r = freeSpawnRegion([{ xMin: 0, xMax: 800, yMin: 0, yMax: 600 }], 800, 600, 20);
    expect(inside(r, 800, 600)).toBe(true);
  });
});
