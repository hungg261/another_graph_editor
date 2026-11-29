import { PositionMap } from "../types";

/* NOTE: <<- Summary ->>
 * The familiar picture of a topological order: node number k of the order sits
 * in column k, so every arrow u → v points to the right (order[u] < order[v]).
 * The row of a node is the length of the longest path that ends in it, which
 * keeps nodes that are not ordered by the graph apart and stops arrows from
 * running through other nodes. Positions are grid cells, like Grid Mode.
 */
export function topoLayout(
  order: string[],
  succ: (u: string) => string[],
): PositionMap {
  const row = new Map<string, number>();
  for (const u of order) row.set(u, 0);
  for (const u of order) {
    for (const v of succ(u)) {
      if (row.has(v)) row.set(v, Math.max(row.get(v)!, row.get(u)! + 1));
    }
  }
  const positions = new Map<string, [number, number]>();
  order.forEach((u, i) => positions.set(u, [i, row.get(u)!]));
  return {
    positions,
    gridWidth: Math.max(1, order.length),
    gridHeight: Math.max(0, ...row.values()) + 1,
  };
}
