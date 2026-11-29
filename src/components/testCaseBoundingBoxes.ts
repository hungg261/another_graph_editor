import { getTestCase } from "./utils";
import { Node } from "./animateGraph";

export interface Bounds {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

// NOTE: where a brand-new testcase's nodes should appear: the biggest free
// strip (right / left / below / above) around the testcases already on the
// canvas, kept `pad` away from them and from the canvas edge. If nothing is
// free it falls back to the side with the most room.
export function freeSpawnRegion(
  others: Bounds[],
  w: number,
  h: number,
  pad: number,
): Bounds {
  const whole: Bounds = { xMin: pad, yMin: pad, xMax: w - pad, yMax: h - pad };
  if (others.length === 0) return whole;

  const u: Bounds = {
    xMin: Math.min(...others.map((b) => b.xMin)),
    yMin: Math.min(...others.map((b) => b.yMin)),
    xMax: Math.max(...others.map((b) => b.xMax)),
    yMax: Math.max(...others.map((b) => b.yMax)),
  };

  const strips: Bounds[] = [
    { ...whole, xMin: u.xMax + pad },
    { ...whole, xMax: u.xMin - pad },
    { ...whole, yMin: u.yMax + pad },
    { ...whole, yMax: u.yMin - pad },
  ];
  const size = (b: Bounds) => Math.min(b.xMax - b.xMin, b.yMax - b.yMin) < 0
    ? -1
    : (b.xMax - b.xMin) * (b.yMax - b.yMin);

  let best = strips[0];
  for (const s of strips) if (size(s) > size(best)) best = s;
  if (size(best) >= 0) return best;

  // NOTE: no room anywhere: the widest side, squeezed to a point if needed
  const room = [w - u.xMax, u.xMin, h - u.yMax, u.yMin];
  const side = room.indexOf(Math.max(...room));
  const cx = Math.min(Math.max((u.xMin + u.xMax) / 2, pad), w - pad);
  const cy = Math.min(Math.max((u.yMin + u.yMax) / 2, pad), h - pad);
  if (side === 0) return { xMin: w - pad, xMax: w - pad, yMin: cy, yMax: cy };
  if (side === 1) return { xMin: pad, xMax: pad, yMin: cy, yMax: cy };
  if (side === 2) return { xMin: cx, xMax: cx, yMin: h - pad, yMax: h - pad };
  return { xMin: cx, xMax: cx, yMin: pad, yMax: pad };
}

export function buildTestCaseBoundingBoxes(
  nodeMap: Map<string, Node>,
  nodesToConceal: Set<string>,
) {
  const caseMap = new Map<number, Bounds>();

  nodeMap.forEach((node, u) => {
    if (nodesToConceal.has(u)) return;

    const testNumber = getTestCase(u);
    const x = node.pos.x;
    const y = node.pos.y;

    if (caseMap.get(testNumber) === undefined) {
      caseMap.set(testNumber, {
        xMin: x,
        xMax: x,
        yMin: y,
        yMax: y,
      });
    } else {
      caseMap.set(testNumber, {
        xMin: Math.min(caseMap.get(testNumber)!.xMin, x),
        xMax: Math.max(caseMap.get(testNumber)!.xMax, x),
        yMin: Math.min(caseMap.get(testNumber)!.yMin, y),
        yMax: Math.max(caseMap.get(testNumber)!.yMax, y),
      });
    }
  });

  if (caseMap.size <= 1) return undefined;
  return caseMap;
}
