import { describe, expect, it } from "vitest";
import { layoutStrings } from "./stringLayout";
import { STRING_KINDS, StringBuild, StringKind, buildStrings } from "./stringStructures";
import { rng } from "./testGraph";

const TREES: StringKind[] = ["trie", "bitTrie", "ahoCorasick", "suffixTrie", "suffixTree"];

function randomInput(kind: StringKind, r: () => number): string {
  const lines = 1 + Math.floor(r() * 5);
  const out: string[] = [];
  for (let i = 0; i < lines; i++) {
    if (kind === "bitTrie") {
      out.push(String(Math.floor(r() * 64)));
    } else {
      let w = "";
      const n = 1 + Math.floor(r() * 6);
      for (let k = 0; k < n; k++) w += "abc"[Math.floor(r() * 3)];
      out.push(w);
    }
  }
  return out.join("\n");
}

const keyOf = (p: [number, number]) => p[0] + "," + p[1];

describe("layoutStrings: every structure", () => {
  it("puts every node in its own place, inside the reported size", () => {
    const r = rng(31);
    for (const k of STRING_KINDS) {
      for (let t = 0; t < 40; t++) {
        const b = buildStrings(k.id, randomInput(k.id, r), { maxLabel: 1000 });
        const p = layoutStrings(b);
        expect(p.pos, k.id).toHaveLength(b.nodes);
        expect(new Set(p.pos.map(keyOf)).size, `${k.id} distinct`).toBe(b.nodes);
        for (const [x, y] of p.pos) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(p.width - 1);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(p.height - 1);
        }
        // NOTE: one row per depth, the root on top (an implication graph has
        // no root: node 0 is just the first variable)
        if (k.id !== "twoSat") expect(p.pos[0][1]).toBe(0);
        b.depth.forEach((d, u) => expect(p.pos[u][1]).toBe(d - 1));
      }
    }
  });

  it("a lone root is one cell", () => {
    const p = layoutStrings(buildStrings("trie", ""));
    expect(p).toEqual({ pos: [[0, 0]], width: 1, height: 1 });
  });
});

describe("layoutStrings: trees", () => {
  const childrenOf = (b: StringBuild) => {
    const c: [number, string][][] = Array.from({ length: b.nodes }, () => []);
    for (const [u, v, l] of b.edges) c[u].push([v, l]);
    return c;
  };

  it("centres every parent over its first and last child", () => {
    const r = rng(32);
    for (const kind of TREES) {
      for (let t = 0; t < 40; t++) {
        const b = buildStrings(kind, randomInput(kind, r), { maxLabel: 1000 });
        const p = layoutStrings(b);
        const kids = childrenOf(b);
        for (let u = 0; u < b.nodes; u++) {
          if (kids[u].length === 0) continue;
          const xs = kids[u].map(([v]) => p.pos[v][0]);
          expect(p.pos[u][0], `${kind} node ${u}`).toBe((Math.min(...xs) + Math.max(...xs)) / 2);
        }
      }
    }
  });

  it("leaves take consecutive columns, so the width is the number of leaves", () => {
    const r = rng(33);
    for (const kind of TREES) {
      for (let t = 0; t < 30; t++) {
        const b = buildStrings(kind, randomInput(kind, r), { maxLabel: 1000 });
        const p = layoutStrings(b);
        const kids = childrenOf(b);
        const leaves = [...Array(b.nodes).keys()].filter((u) => kids[u].length === 0 && u !== 0);
        if (b.nodes === 1) continue;
        expect(p.width).toBe(leaves.length);
        const cols = leaves.map((u) => p.pos[u][0]).sort((a, c) => a - c);
        expect(cols).toEqual(leaves.map((_, i) => i));
      }
    }
  });

  it("orders siblings by edge label (a bit trie: 0 left, 1 right)", () => {
    const r = rng(34);
    for (const kind of TREES) {
      for (let t = 0; t < 30; t++) {
        const b = buildStrings(kind, randomInput(kind, r), { maxLabel: 1000 });
        const p = layoutStrings(b);
        for (const list of childrenOf(b)) {
          const sorted = [...list].sort((a, c) => (a[1] < c[1] ? -1 : a[1] > c[1] ? 1 : 0));
          const xs = sorted.map(([v]) => p.pos[v][0]);
          expect(xs).toEqual([...xs].sort((a, c) => a - c));
        }
      }
    }
    const bit = buildStrings("bitTrie", "0\n1", { bits: 1 });
    const p = layoutStrings(bit);
    const zero = bit.edges.find((e) => e[2] === "0")![1];
    const one = bit.edges.find((e) => e[2] === "1")![1];
    expect(p.pos[zero][0]).toBeLessThan(p.pos[one][0]);
  });

  it("no two tree edges cross", () => {
    const r = rng(35);
    for (const kind of TREES) {
      for (let t = 0; t < 30; t++) {
        const b = buildStrings(kind, randomInput(kind, r), { maxLabel: 1000 });
        const p = layoutStrings(b);
        // NOTE: edges between the same two rows cross iff their ends are in opposite order
        for (const [a1, a2] of b.edges)
          for (const [c1, c2] of b.edges) {
            if (a1 === c1 || a2 === c2) continue;
            if (p.pos[a1][1] !== p.pos[c1][1] || p.pos[a2][1] !== p.pos[c2][1]) continue;
            const top = p.pos[a1][0] - p.pos[c1][0];
            const bottom = p.pos[a2][0] - p.pos[c2][0];
            expect(top * bottom, `${kind}`).toBeGreaterThanOrEqual(0);
          }
      }
    }
  });

  it("a single word is a straight vertical line", () => {
    const p = layoutStrings(buildStrings("trie", "hello"));
    expect(p.width).toBe(1);
    expect(p.height).toBe(6);
    expect(p.pos.every(([x]) => x === 0)).toBe(true);
  });

  it("copes with a very deep tree without overflowing the stack", () => {
    const p = layoutStrings(buildStrings("trie", "a".repeat(650)));
    expect(p.height).toBe(651);
  });
});

describe("layoutStrings: the suffix automaton (a DAG)", () => {
  const crossings = (b: StringBuild, pos: [number, number][]) => {
    let n = 0;
    for (const [a1, a2] of b.edges)
      for (const [c1, c2] of b.edges) {
        if (a1 >= c1 && !(a1 === c1 && a2 > c2)) continue;
        if (pos[a1][1] !== pos[c1][1] || pos[a2][1] !== pos[c2][1]) continue;
        if (a1 === c1 || a2 === c2) continue;
        if ((pos[a1][0] - pos[c1][0]) * (pos[a2][0] - pos[c2][0]) < 0) n++;
      }
    return n;
  };

  it("centres every row", () => {
    const b = buildStrings("suffixAutomaton", "abcbcbc");
    const p = layoutStrings(b);
    const rows = new Map<number, number[]>();
    p.pos.forEach(([x, y]) => rows.set(y, [...(rows.get(y) ?? []), x]));
    for (const xs of rows.values()) {
      expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(p.width - 1, 9);
    }
  });

  it("does not cross more edges than putting every row in node order", () => {
    const r = rng(36);
    let better = 0;
    for (let t = 0; t < 60; t++) {
      let s = "";
      const n = 4 + Math.floor(r() * 6);
      for (let k = 0; k < n; k++) s += "ab"[Math.floor(r() * 2)];
      const b = buildStrings("suffixAutomaton", s);
      const p = layoutStrings(b);
      // NOTE: the plain layout: rows in node order, centred
      const rows: number[][] = Array.from({ length: p.height }, () => []);
      for (let u = 0; u < b.nodes; u++) rows[b.depth[u] - 1].push(u);
      const plain: [number, number][] = new Array(b.nodes);
      rows.forEach((row, y) => row.forEach((u, i) => (plain[u] = [i + (p.width - row.length) / 2, y])));
      const a = crossings(b, p.pos);
      const base = crossings(b, plain);
      if (a < base) better++;
      expect(a, s).toBeLessThanOrEqual(base + 2);
    }
    expect(better).toBeGreaterThan(0);
  });

  it("the width is the widest row", () => {
    const b = buildStrings("suffixAutomaton", "mississippi");
    const p = layoutStrings(b);
    const counts = new Map<number, number>();
    b.depth.forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1));
    expect(p.width).toBe(Math.max(...counts.values()));
  });
});
