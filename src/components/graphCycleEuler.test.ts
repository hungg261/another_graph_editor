import { describe, expect, it } from "vitest";
import { newOverlay } from "./graphAlgoUtils";
import { buildGirth } from "./graphCycle";
import { buildEuler } from "./graphEuler";
import { makeGraph, randomLines } from "./testGraph";

/* NOTE: girth by "remove an edge, shortest way back" */
function refGirth(edges: string[], directed: boolean): number | null {
  const dist = (skip: string, from: string, to: string): number => {
    const d = new Map([[from, 0]]);
    const q = [from];
    for (let i = 0; i < q.length; i++) {
      for (const e of edges) {
        if (e === skip) continue;
        const [u, v] = e.split(" ");
        const next = u === q[i] ? v : !directed && v === q[i] ? u : undefined;
        if (next !== undefined && !d.has(next)) {
          d.set(next, d.get(q[i])! + 1);
          q.push(next);
        }
      }
    }
    return d.get(to) ?? Infinity;
  };
  let best = Infinity;
  for (const e of edges) {
    const [u, v] = e.split(" ");
    best = Math.min(best, 1 + dist(e, directed ? v : u, directed ? u : v));
  }
  return best === Infinity ? null : best;
}

describe("buildGirth", () => {
  it("is null for a tree", () => {
    const tg = makeGraph("1 2\n2 3\n2 4");
    const ov = newOverlay();
    buildGirth(tg.g, false, ov);
    expect(ov.info.girth).toBeNull();
    expect(ov.edges.size).toBe(0);
  });

  it("finds a triangle and marks it", () => {
    const tg = makeGraph("1 2\n2 3\n3 1\n3 4\n4 5");
    const ov = newOverlay();
    buildGirth(tg.g, false, ov);
    expect(ov.info.girth).toBe(3);
    expect(tg.edges.filter((e) => ov.edges.get(e) === "alert")).toHaveLength(
      3,
    );
    expect(ov.edges.get("4 5 0")).toBeUndefined();
  });

  it("treats parallel undirected edges as a 2-cycle", () => {
    const tg = makeGraph("1 2\n1 2");
    const ov = newOverlay();
    buildGirth(tg.g, false, ov);
    expect(ov.info.girth).toBe(2);
  });

  it("respects direction", () => {
    const tg = makeGraph("1 2\n2 3\n1 3", true); // DAG
    const ov = newOverlay();
    buildGirth(tg.g, true, ov);
    expect(ov.info.girth).toBeNull();
  });

  it("matches the reference on random graphs", () => {
    for (const directed of [false, true]) {
      for (let seed = 1; seed <= 80; seed++) {
        const tg = makeGraph(randomLines(seed, 7, 8), directed);
        const ov = newOverlay();
        buildGirth(tg.g, directed, ov);
        expect(ov.info.girth, `seed ${seed} directed=${directed}`).toBe(
          refGirth(tg.edges, directed),
        );
      }
    }
  });
});

/* NOTE: brute force: is there a walk using every edge exactly once? */
function hasEulerTrail(edges: string[], directed: boolean): boolean {
  if (edges.length === 0) return false;
  const used = new Array<boolean>(edges.length).fill(false);
  const go = (at: string, left: number): boolean => {
    if (left === 0) return true;
    for (let i = 0; i < edges.length; i++) {
      if (used[i]) continue;
      const [u, v] = edges[i].split(" ");
      const to = u === at ? v : !directed && v === at ? u : undefined;
      if (to === undefined) continue;
      used[i] = true;
      if (go(to, left - 1)) return true;
      used[i] = false;
    }
    return false;
  };
  const starts = new Set(edges.flatMap((e) => e.split(" ").slice(0, 2)));
  return [...starts].some((s) => go(s, edges.length));
}

describe("buildEuler", () => {
  it("recognizes a circuit", () => {
    const tg = makeGraph("1 2\n2 3\n3 1");
    const ov = newOverlay();
    buildEuler(tg.g, false, ov);
    expect(ov.info.euler).toBe("circuit");
  });

  it("recognizes a path", () => {
    const tg = makeGraph("1 2\n2 3");
    const ov = newOverlay();
    buildEuler(tg.g, false, ov);
    expect(ov.info.euler).toBe("path");
  });

  it("reports none and explains the odd nodes", () => {
    const tg = makeGraph("1 2\n1 3\n1 4");
    const ov = newOverlay();
    buildEuler(tg.g, false, ov);
    expect(ov.info.euler).toBe("none");
    expect(ov.badges.size).toBeGreaterThan(0);
  });

  it("flags edges split over several components", () => {
    const tg = makeGraph("1 2\n2 1\n3 4\n4 3");
    const ov = newOverlay();
    buildEuler(tg.g, false, ov);
    expect(ov.info.euler).toBe("none");
    expect([...ov.badges.values()].flat()).toContain("split");
  });

  it("does nothing without edges", () => {
    const tg = makeGraph("1\n2");
    const ov = newOverlay();
    buildEuler(tg.g, false, ov);
    expect(ov.info.euler).toBeUndefined();
  });

  it("directed: needs in = out, or one start and one end", () => {
    const circuit = makeGraph("1 2\n2 3\n3 1", true);
    const ov1 = newOverlay();
    buildEuler(circuit.g, true, ov1);
    expect(ov1.info.euler).toBe("circuit");

    const path = makeGraph("1 2\n2 3", true);
    const ov2 = newOverlay();
    buildEuler(path.g, true, ov2);
    expect(ov2.info.euler).toBe("path");

    const none = makeGraph("1 2\n1 3", true);
    const ov3 = newOverlay();
    buildEuler(none.g, true, ov3);
    expect(ov3.info.euler).toBe("none");
  });

  it("matches a brute-force trail search on random graphs", () => {
    for (const directed of [false, true]) {
      for (let seed = 1; seed <= 100; seed++) {
        const tg = makeGraph(
          randomLines(seed, 5, 4 + (seed % 4), { multi: true }),
          directed,
        );
        if (tg.edges.length === 0) continue;
        const ov = newOverlay();
        buildEuler(tg.g, directed, ov);
        expect(
          ov.info.euler !== "none",
          `seed ${seed} directed=${directed}`,
        ).toBe(hasEulerTrail(tg.edges, directed));
      }
    }
  });
});
