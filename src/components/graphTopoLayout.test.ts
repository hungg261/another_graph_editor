import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { topoOrder } from "./graphTopoSort";
import { topoLayout } from "./graphTopoLayout";

const succOf = (edges: [string, string][]) => (u: string) =>
  edges.filter(([a]) => a === u).map(([, b]) => b);

// NOTE: a random DAG: edges only go from a smaller to a larger rank, then the
// names are shuffled so the order is not the numbering
const dags = fc
  .integer({ min: 1, max: 10 })
  .chain((n) =>
    fc.tuple(
      fc.shuffledSubarray(Array.from({ length: n }, (_, i) => String(i)), {
        minLength: n,
        maxLength: n,
      }),
      fc.array(fc.tuple(fc.integer({ min: 0, max: n - 1 }), fc.integer({ min: 0, max: n - 1 })), {
        maxLength: 20,
      }),
    ),
  )
  .map(([names, pairs]) => ({
    nodes: [...names].sort((a, b) => Number(a) - Number(b)),
    edges: pairs
      .filter(([a, b]) => a < b)
      .map(([a, b]) => [names[a], names[b]] as [string, string]),
  }));

describe("topoOrder", () => {
  it("takes the smallest ready node every time", () => {
    // 3 -> 1, 3 -> 2: 3 must come first, then 1 before 2
    expect(topoOrder(["1", "2", "3"], succOf([["3", "1"], ["3", "2"]]))).toEqual(["3", "1", "2"]);
    expect(topoOrder(["1", "2", "10"], () => [])).toEqual(["1", "2", "10"]);
  });

  it("is undefined when there is a cycle", () => {
    expect(topoOrder(["1", "2"], succOf([["1", "2"], ["2", "1"]]))).toBeUndefined();
    expect(topoOrder(["1"], succOf([["1", "1"]]))).toBeUndefined();
  });

  it("every arrow goes forward, for any DAG", () => {
    fc.assert(
      fc.property(dags, ({ nodes, edges }) => {
        const order = topoOrder(nodes, succOf(edges))!;
        expect(order).toBeDefined();
        expect([...order].sort()).toEqual([...nodes].sort());
        const at = new Map(order.map((u, i) => [u, i]));
        for (const [u, v] of edges) expect(at.get(u)!).toBeLessThan(at.get(v)!);
      }),
    );
  });
});

describe("topoLayout", () => {
  it("column k holds the k-th node, so every arrow points right and down", () => {
    fc.assert(
      fc.property(dags, ({ nodes, edges }) => {
        const succ = succOf(edges);
        const order = topoOrder(nodes, succ)!;
        const lay = topoLayout(order, succ);
        expect(lay.gridWidth).toBe(nodes.length);
        order.forEach((u, i) => expect(lay.positions.get(u)![0]).toBe(i));
        for (const [u, v] of edges) {
          const [xu, yu] = lay.positions.get(u)!;
          const [xv, yv] = lay.positions.get(v)!;
          expect(xu).toBeLessThan(xv);
          expect(yu).toBeLessThan(yv);
        }
        // NOTE: the row is the longest path that ends in the node
        const longest = (u: string): number =>
          Math.max(0, ...edges.filter(([, b]) => b === u).map(([a]) => longest(a) + 1));
        for (const u of nodes) expect(lay.positions.get(u)![1]).toBe(longest(u));
        expect(lay.gridHeight).toBe(Math.max(...nodes.map((u) => lay.positions.get(u)![1])) + 1);
      }),
    );
  });

  it("a path is a staircase, unrelated nodes share the first row", () => {
    const lay = topoLayout(["a", "b", "c", "x"], succOf([["a", "b"], ["b", "c"]]));
    expect([...lay.positions]).toEqual([
      ["a", [0, 0]],
      ["b", [1, 1]],
      ["c", [2, 2]],
      ["x", [3, 0]],
    ]);
    expect([lay.gridWidth, lay.gridHeight]).toEqual([4, 3]);
  });

  it("an empty graph still has a 1x1 grid", () => {
    const lay = topoLayout([], () => []);
    expect([lay.gridWidth, lay.gridHeight]).toEqual([1, 1]);
  });
});
