import { describe, expect, it } from "vitest";
import { fitByCanvas, fitCloud, validSize } from "./layoutScale";

const to = { w: 400, h: 300 };

describe("fitCloud", () => {
  it("leaves points that already fit exactly as they are", () => {
    const pts = [
      { x: 30, y: 40 },
      { x: 300, y: 200 },
    ];
    expect(fitCloud(pts, to, 20)).toEqual(pts);
  });

  it("shrinks and centres points from a bigger canvas", () => {
    const pts = [
      { x: 100, y: 100 },
      { x: 900, y: 700 },
    ];
    const out = fitCloud(pts, to, 20);
    for (const p of out) {
      expect(p.x).toBeGreaterThanOrEqual(20);
      expect(p.x).toBeLessThanOrEqual(380);
      expect(p.y).toBeGreaterThanOrEqual(20);
      expect(p.y).toBeLessThanOrEqual(280);
    }
    // keeps the shape: same aspect ratio, centred
    expect((out[1].x - out[0].x) / (out[1].y - out[0].y)).toBeCloseTo(800 / 600);
    expect((out[0].x + out[1].x) / 2).toBeCloseTo(200);
    expect((out[0].y + out[1].y) / 2).toBeCloseTo(150);
  });

  it("never enlarges", () => {
    // too far right but small: moved, not scaled up
    const pts = [
      { x: 500, y: 100 },
      { x: 540, y: 140 },
    ];
    const out = fitCloud(pts, to, 20);
    expect(out[1].x - out[0].x).toBeCloseTo(40);
    expect(out[1].y - out[0].y).toBeCloseTo(40);
  });

  it("handles a single point and identical points", () => {
    expect(fitCloud([{ x: 900, y: 900 }], to, 20)).toEqual([{ x: 200, y: 150 }]);
    const out = fitCloud(
      [
        { x: 900, y: 900 },
        { x: 900, y: 900 },
      ],
      to,
      20,
    );
    expect(out).toEqual([
      { x: 200, y: 150 },
      { x: 200, y: 150 },
    ]);
  });

  it("puts non-finite points in the middle", () => {
    const out = fitCloud(
      [
        { x: NaN, y: 5 },
        { x: 100, y: 100 },
      ],
      to,
      20,
    );
    expect(out[0]).toEqual({ x: 200, y: 150 });
    expect(out[1]).toEqual({ x: 100, y: 100 });
    expect(fitCloud([{ x: NaN, y: NaN }], to, 20)).toEqual([{ x: 200, y: 150 }]);
  });

  it("returns an empty list for no points and copies for a bad canvas", () => {
    expect(fitCloud([], to, 20)).toEqual([]);
    const pts = [{ x: 1, y: 2 }];
    expect(fitCloud(pts, { w: 0, h: 0 }, 20)).toEqual(pts);
  });

  it("copes with a canvas smaller than the margins", () => {
    const out = fitCloud([{ x: 50, y: 50 }, { x: 90, y: 90 }], { w: 30, h: 30 }, 20);
    for (const p of out) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });
});

describe("fitByCanvas", () => {
  it("keeps a point when the canvas did not shrink", () => {
    expect(fitByCanvas({ x: 50, y: 60 }, { w: 400, h: 300 }, to, 10)).toEqual({
      x: 50,
      y: 60,
    });
    expect(fitByCanvas({ x: 50, y: 60 }, { w: 300, h: 200 }, to, 10)).toEqual({
      x: 50,
      y: 60,
    });
  });

  it("scales about the centre when the canvas shrank", () => {
    const p = fitByCanvas({ x: 800, y: 600 }, { w: 800, h: 600 }, to, 10);
    // factor 0.5: the far corner lands at the middle plus half the offset
    expect(p.x).toBeCloseTo(390); // clamped by the margin: 200 + 200 -> 390
    expect(p.y).toBeCloseTo(290);
    const q = fitByCanvas({ x: 400, y: 300 }, { w: 800, h: 600 }, to, 10);
    expect(q).toEqual({ x: 200, y: 150 });
  });

  it("clamps into the canvas without a known size", () => {
    expect(fitByCanvas({ x: 5000, y: -20 }, undefined, to, 10)).toEqual({
      x: 390,
      y: 0,
    });
  });

  it("repairs non-finite input", () => {
    expect(fitByCanvas({ x: NaN, y: 1 }, undefined, to, 10)).toEqual({
      x: 10,
      y: 10,
    });
  });
});

describe("validSize", () => {
  it("accepts only positive finite sizes", () => {
    expect(validSize({ w: 1, h: 1 })).toBe(true);
    expect(validSize({ w: 0, h: 1 })).toBe(false);
    expect(validSize({ w: NaN, h: 1 })).toBe(false);
    expect(validSize(undefined)).toBe(false);
  });
});
