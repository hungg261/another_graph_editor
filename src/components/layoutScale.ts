/* NOTE: <<- Summary ->>
 * Fits positions that were saved on one canvas into another (a share link
 * opened in a smaller window). Pure, so it can be tested.
 *
 * - fitCloud: for a group of points (the graph's nodes). When they already
 *   fit nothing changes; otherwise the whole group is shrunk (never
 *   enlarged) just enough and centred. Works without knowing the old size.
 * - fitByCanvas: for things anchored to the old canvas (text blocks), given
 *   its size. The same shrink-and-centre, then clamped inside.
 */

export interface Size {
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export const validSize = (s: Size | undefined): s is Size =>
  s !== undefined &&
  Number.isFinite(s.w) &&
  Number.isFinite(s.h) &&
  s.w > 0 &&
  s.h > 0;

const finite = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y);

const clamp = (v: number, lo: number, hi: number) =>
  hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

export function fitCloud(pts: Point[], to: Size, margin: number): Point[] {
  if (!validSize(to)) return pts.map((p) => ({ ...p }));
  const ok = pts.filter(finite);
  const centre = { x: to.w / 2, y: to.h / 2 };
  if (ok.length === 0) return pts.map(() => ({ ...centre }));

  const minX = Math.min(...ok.map((p) => p.x));
  const maxX = Math.max(...ok.map((p) => p.x));
  const minY = Math.min(...ok.map((p) => p.y));
  const maxY = Math.max(...ok.map((p) => p.y));

  const fits =
    minX >= margin &&
    maxX <= to.w - margin &&
    minY >= margin &&
    maxY <= to.h - margin;
  if (fits) return pts.map((p) => (finite(p) ? { ...p } : { ...centre }));

  const bw = maxX - minX;
  const bh = maxY - minY;
  const sx = bw > 0 ? Math.max(to.w - 2 * margin, 1) / bw : Infinity;
  const sy = bh > 0 ? Math.max(to.h - 2 * margin, 1) / bh : Infinity;
  const s = Math.min(1, sx, sy);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return pts.map((p) =>
    finite(p)
      ? {
          x: clamp((p.x - cx) * s + centre.x, margin, to.w - margin),
          y: clamp((p.y - cy) * s + centre.y, margin, to.h - margin),
        }
      : { ...centre },
  );
}

export function fitByCanvas(
  p: Point,
  from: Size | undefined,
  to: Size,
  margin: number,
): Point {
  if (!validSize(to)) return { ...p };
  if (!finite(p)) return { x: margin, y: margin };
  let { x, y } = p;
  if (validSize(from)) {
    const s = Math.min(1, to.w / from.w, to.h / from.h);
    if (s < 1) {
      x = (x - from.w / 2) * s + to.w / 2;
      y = (y - from.h / 2) * s + to.h / 2;
    }
  }
  return {
    x: clamp(x, 0, to.w - margin),
    y: clamp(y, 0, to.h - margin),
  };
}
