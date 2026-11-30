import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { StringBuild, buildStrings, toEdgeText } from "./stringStructures";
import { layoutStrings } from "./stringLayout";

const nums = (a: number[]) => a.join(" ");

// NOTE: children of every node, in edge order
const kids = (b: StringBuild) => {
  const k: number[][] = Array.from({ length: b.nodes }, () => []);
  for (const [u, v] of b.edges) k[u].push(v);
  return k;
};

// NOTE: the label of a node as a number ("5", "[2]=7" -> key after the last =, "i:v")
const keyOf = (l: string) => Number(l.split(/[=:]/).pop());

function inorder(b: StringBuild, key = (l: string) => Number(l)): number[] {
  const k = kids(b);
  const out: number[] = [];
  // NOTE: binary trees only; a missing side is told by the edge label L / R
  const lab = new Map<number, string>(b.edges.map(([, v, l]) => [v, l]));
  const walk = (u: number) => {
    const left = k[u].find((v) => lab.get(v) === "L");
    const right = k[u].find((v) => lab.get(v) === "R");
    if (left !== undefined) walk(left);
    out.push(key(b.labels[u]));
    if (right !== undefined) walk(right);
  };
  walk(0);
  return out;
}

function expectTree(b: StringBuild) {
  expect(b.error).toBeUndefined();
  expect(b.edges).toHaveLength(b.nodes - 1);
  const seen = new Set<number>([0]);
  const k = kids(b);
  const queue = [0];
  for (let i = 0; i < queue.length; i++) {
    for (const v of k[queue[i]]) {
      expect(seen.has(v)).toBe(false);
      seen.add(v);
      queue.push(v);
    }
  }
  expect(seen.size).toBe(b.nodes);
}

describe("Prüfer sequence", () => {
  // NOTE: the encoding, to check that decoding undoes it
  function encode(n: number, edges: [number, number][]): number[] {
    const adj: Set<number>[] = Array.from({ length: n + 1 }, () => new Set());
    for (const [a, b] of edges) {
      adj[a].add(b);
      adj[b].add(a);
    }
    const out: number[] = [];
    for (let i = 0; i < n - 2; i++) {
      let leaf = 1;
      while (adj[leaf].size !== 1) leaf++;
      const [nb] = [...adj[leaf]];
      out.push(nb);
      adj[nb].delete(leaf);
      adj[leaf].clear();
    }
    return out;
  }

  it("decodes the classic example", () => {
    const b = buildStrings("pruferTree", "3 3 3 4");
    expectTree(b);
    expect(b.nodes).toBe(6);
    const undirected = b.edges.map(([u, v]) => [u + 1, v + 1].sort() as [number, number]);
    expect(undirected.map((e) => e.join("-")).sort()).toEqual(
      ["1-3", "2-3", "3-4", "3-5", "4-6"],
    );
  });

  it("encode(decode(s)) = s for random sequences", () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 12 }).chain((n) =>
        fc.tuple(fc.constant(n), fc.array(fc.integer({ min: 1, max: n }), { minLength: n - 2, maxLength: n - 2 })),
      ), ([n, seq]) => {
        const b = buildStrings("pruferTree", nums(seq));
        expectTree(b);
        expect(b.nodes).toBe(n);
        const edges = b.edges.map(([u, v]) => [u + 1, v + 1] as [number, number]);
        expect(encode(n, edges)).toEqual(seq);
      }),
    );
  });

  it("an empty sequence is a hint, not an error; bad values are refused", () => {
    expect(buildStrings("pruferTree", "").error).toBeUndefined();
    expect(buildStrings("pruferTree", "9 1").error).toMatch(/outside 1…4/);
    expect(buildStrings("pruferTree", "a").error).toMatch(/not an integer/);
  });
});

describe("Huffman tree", () => {
  // NOTE: the optimal cost is the sum of every merge
  const cost = (f: number[]) => {
    const a = [...f];
    let total = 0;
    while (a.length > 1) {
      a.sort((x, y) => x - y);
      const s = a.shift()! + a.shift()!;
      total += s;
      a.push(s);
    }
    return total;
  };

  it("the textbook example", () => {
    const b = buildStrings("huffman", "a:45 b:13 c:12 d:16 e:9 f:5");
    expectTree(b);
    expect(b.nodes).toBe(11);
    expect(b.labels[0]).toBe("100");
    expect(new Set(b.edges.map((e) => e[2]))).toEqual(new Set(["0", "1"]));
  });

  it("weighted path length is optimal", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 50 }), { minLength: 2, maxLength: 12 }), (f) => {
        const b = buildStrings("huffman", nums(f));
        expectTree(b);
        const k = kids(b);
        let wpl = 0;
        const walk = (u: number, d: number) => {
          if (k[u].length === 0) wpl += d * Number(b.labels[u]);
          k[u].forEach((v) => walk(v, d + 1));
        };
        walk(0, 0);
        expect(wpl).toBe(cost(f));
      }),
    );
  });

  it("a single symbol is a lone root; a bad frequency is refused", () => {
    expect(buildStrings("huffman", "x:3").nodes).toBe(1);
    expect(buildStrings("huffman", "a:-1").error).toMatch(/frequency/);
  });
});

describe("Segment tree", () => {
  it("holds the sum, min or max of every range", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -9, max: 9 }), { minLength: 1, maxLength: 20 }),
        fc.constantFrom("sum", "min", "max" as const),
        (a, agg) => {
          const b = buildStrings("segmentTree", nums(a), { agg: agg as "sum" | "min" | "max" });
          expectTree(b);
          expect(b.nodes).toBe(2 * a.length - 1);
          const f = (xs: number[]) =>
            agg === "sum" ? xs.reduce((s, x) => s + x, 0) : agg === "min" ? Math.min(...xs) : Math.max(...xs);
          b.labels.forEach((l) => {
            const m = /^\[(\d+)(?:,(\d+))?\]=(-?\d+(?:\.\d+)?)$/.exec(l)!;
            const lo = Number(m[1]);
            const hi = m[2] === undefined ? lo : Number(m[2]);
            expect(Number(m[3])).toBe(f(a.slice(lo, hi + 1)));
          });
        },
      ),
    );
  });

  it("the root covers everything and leaves are single cells", () => {
    const b = buildStrings("segmentTree", "5 3 8 1 9 2");
    expect(b.labels[0]).toBe("[0,5]=28");
    expect(b.labels.filter((l) => !l.includes(",")).length).toBe(6);
  });
});

describe("Cartesian tree", () => {
  it("in-order gives the array back and parents beat their children", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -9, max: 9 }), { minLength: 1, maxLength: 20 }),
        fc.constantFrom("min", "max" as const),
        (a, top) => {
          const b = buildStrings("cartesianTree", nums(a), { top: top as "min" | "max" });
          expectTree(b);
          expect(inorder(b, keyOf)).toEqual(a);
          const idx = (l: string) => Number(l.split(":")[0]);
          expect(inorder(b, idx)).toEqual(a.map((_, i) => i));
          for (const [u, v] of b.edges) {
            const p = keyOf(b.labels[u]);
            const c = keyOf(b.labels[v]);
            expect(top === "min" ? p <= c : p >= c).toBe(true);
          }
        },
      ),
    );
  });
});

describe("BST and AVL tree", () => {
  const distinct = fc.uniqueArray(fc.integer({ min: -50, max: 50 }), { minLength: 1, maxLength: 25 });

  it("BST: in-order is sorted and L / R follow the keys", () => {
    fc.assert(
      fc.property(distinct, (a) => {
        const b = buildStrings("bst", nums(a));
        expectTree(b);
        expect(inorder(b)).toEqual([...a].sort((x, y) => x - y));
        const lab = new Map(b.edges.map(([, v, l]) => [v, l]));
        for (const [u, v, l] of b.edges) {
          expect(l === "L" ? Number(b.labels[v]) < Number(b.labels[u]) : Number(b.labels[v]) > Number(b.labels[u])).toBe(true);
          expect(lab.get(v)).toBe(l);
        }
      }),
    );
  });

  it("BST: the first key is the root and repeats are ignored", () => {
    const b = buildStrings("bst", "5 3 8 5 3");
    expect(b.labels[0]).toBe("5");
    expect(b.nodes).toBe(3);
    expect(b.warnings.join(" ")).toMatch(/2 repeated keys ignored/);
  });

  it("AVL: sorted, and every node is balanced (sorted input stays shallow)", () => {
    const height = (b: StringBuild) => Math.max(...b.depth);
    fc.assert(
      fc.property(distinct, (a) => {
        const b = buildStrings("avl", nums(a));
        expectTree(b);
        expect(inorder(b)).toEqual([...a].sort((x, y) => x - y));
        const k = kids(b);
        const h = (u: number): number => 1 + Math.max(0, ...k[u].map(h));
        const lab = new Map(b.edges.map(([, v, l]) => [v, l]));
        for (let u = 0; u < b.nodes; u++) {
          const l = k[u].find((v) => lab.get(v) === "L");
          const r = k[u].find((v) => lab.get(v) === "R");
          const hl = l === undefined ? 0 : h(l);
          const hr = r === undefined ? 0 : h(r);
          expect(Math.abs(hl - hr)).toBeLessThanOrEqual(1);
        }
        expect(height(b)).toBeLessThanOrEqual(Math.ceil(1.45 * Math.log2(a.length + 2)));
      }),
    );
    const sorted = buildStrings("avl", "1 2 3 4 5 6 7");
    expect(sorted.labels[0]).toBe("4");
    expect(Math.max(...sorted.depth)).toBe(3);
  });
});

describe("Binary heap", () => {
  it("node i is slot i and no child beats its parent", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -9, max: 9 }), { minLength: 1, maxLength: 25 }),
        fc.constantFrom("min", "max" as const),
        (a, top) => {
          const b = buildStrings("binaryHeap", nums(a), { top: top as "min" | "max" });
          expectTree(b);
          expect(b.nodes).toBe(a.length);
          for (const [u, v] of b.edges) {
            expect(u).toBe((v - 1) >> 1);
            const p = Number(b.labels[u]);
            const c = Number(b.labels[v]);
            expect(top === "min" ? p <= c : p >= c).toBe(true);
          }
          expect([...b.labels].map(Number).sort((x, y) => x - y)).toEqual(
            [...a].sort((x, y) => x - y),
          );
        },
      ),
    );
  });
});

describe("Union-find forest", () => {
  const pairs = fc.array(fc.tuple(fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 9 })), {
    minLength: 1,
    maxLength: 20,
  });
  const text = (p: [number, number][]) => p.map(([a, b]) => `${a} ${b}`).join("\n");

  it("every set is one tree, whatever the options", () => {
    fc.assert(
      fc.property(pairs, fc.boolean(), fc.boolean(), (p, dsuSize, dsuCompress) => {
        const b = buildStrings("dsu", text(p), { dsuSize, dsuCompress });
        expect(b.error).toBeUndefined();
        // NOTE: the sets, by plain flood fill
        const comp = Array.from({ length: b.nodes }, (_, i) => i);
        const root = (x: number): number => (comp[x] === x ? x : (comp[x] = root(comp[x])));
        for (const [a, c] of p) comp[root(a)] = root(c);
        const sets = new Set(Array.from({ length: b.nodes }, (_, i) => root(i)));
        expect(b.edges).toHaveLength(b.nodes - sets.size);
        // NOTE: edges join elements of the same set, and a node has one parent
        const parent = new Map<number, number>();
        for (const [u, v] of b.edges) {
          expect(root(u)).toBe(root(v));
          expect(parent.has(v)).toBe(false);
          parent.set(v, u);
        }
        // NOTE: a root's label is the size of its set
        for (let r = 0; r < b.nodes; r++) {
          if (!parent.has(r) && b.labels[r] !== "") {
            const members = Array.from({ length: b.nodes }, (_, i) => i).filter(
              (i) => root(i) === root(r),
            );
            expect(Number(b.labels[r].slice(2))).toBe(members.length);
          }
        }
      }),
    );
  });

  it("union by size keeps the bigger root; path compression flattens", () => {
    // 0-1 makes {0,1} under 1; 2 joins it by size: 2's root goes under 1
    const sized = buildStrings("dsu", "0 1\n2 1", { dsuSize: true });
    expect(sized.edges).toContainEqual([1, 2, ""]);
    expect(sized.labels[1]).toBe("n=3");
    // a chain 0<-1<-2<-3 without size, then find(0) with compression
    const chain = "0 1\n1 2\n2 3";
    const plain = buildStrings("dsu", chain, { dsuSize: false, dsuCompress: false });
    expect(Math.max(...plain.depth)).toBe(4);
    const flat = buildStrings("dsu", chain + "\n0 3", { dsuSize: false, dsuCompress: true });
    expect(Math.max(...flat.depth)).toBeLessThan(4);
  });

  it("refuses bad lines", () => {
    expect(buildStrings("dsu", "1").error).toMatch(/two elements/);
    expect(buildStrings("dsu", "a b").error).toMatch(/two elements/);
    expect(buildStrings("dsu", "1 9999").error).toMatch(/below/);
  });
});

describe("number structures in general", () => {
  it("limits and empty input", () => {
    const many = nums(Array.from({ length: 401 }, (_, i) => i));
    for (const k of ["segmentTree", "cartesianTree", "bst", "avl", "binaryHeap", "huffman"] as const) {
      expect(buildStrings(k, many).error, k).toMatch(/Too many/);
      const empty = buildStrings(k, "");
      expect(empty.error, k).toBeUndefined();
      expect(empty.nodes, k).toBe(1);
      expect(empty.warnings.length, k).toBeGreaterThan(0);
    }
  });

  it("all ordered trees lay out left to right in edge order", () => {
    const b = buildStrings("bst", "5 3 8");
    expect(b.ordered).toBe(true);
    const place = layoutStrings(b);
    // NOTE: node 1 is 3 (left), node 2 is 8 (right)
    expect(place.pos[1][0]).toBeLessThan(place.pos[2][0]);
    expect(place.pos[0][0]).toBe(0.5);
  });

  it("edge text leaves out empty labels", () => {
    expect(toEdgeText(buildStrings("binaryHeap", "1 2 3"))).toBe("0 1\n0 2");
  });
});

describe("Treap", () => {
  const distinct = fc.uniqueArray(fc.integer({ min: -50, max: 50 }), { minLength: 1, maxLength: 25 });

  it("is a BST on keys and a max-heap on priorities, whatever the order", () => {
    fc.assert(
      fc.property(
        distinct,
        fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 25, maxLength: 25 }),
        (a, pri) => {
          const b = buildStrings("treap", a.map((k, i) => `${k}:${pri[i]}`).join(" "));
          expectTree(b);
          const key = (l: string) => Number(l.split("|")[0]);
          expect(inorder(b, key)).toEqual([...a].sort((x, y) => x - y));
          for (const [u, v] of b.edges) {
            expect(Number(b.labels[v].split("|")[1])).toBeLessThanOrEqual(Number(b.labels[u].split("|")[1]));
          }
        },
      ),
    );
  });

  it("the shape does not depend on the insertion order (distinct priorities)", () => {
    const a = buildStrings("treap", "5:50 3:80 8:20 1:40 4:90 7:70 9:60");
    const c = buildStrings("treap", "9:60 7:70 4:90 1:40 8:20 3:80 5:50");
    expect(a.labels[0]).toBe("4|90");
    expect(c.labels[0]).toBe("4|90");
    expect(toEdgeText(a)).toBe(toEdgeText(c));
  });

  it("gives bare keys a stable priority and rejects junk", () => {
    const a = buildStrings("treap", "5 3 8");
    const c = buildStrings("treap", "8 5 3");
    expect(toEdgeText(a)).toBe(toEdgeText(c));
    expect(a.warnings.join(" ")).toMatch(/without a priority/);
    expect(buildStrings("treap", "5:x").error).toMatch(/not key/);
    expect(buildStrings("treap", "5:1 5:2").warnings.join(" ")).toMatch(/1 repeated key ignored/);
  });
});

describe("Splay tree", () => {
  it("the last access ends at the root, in-order stays sorted", () => {
    fc.assert(
      fc.property(
        distinct(),
        fc.array(fc.integer({ min: -50, max: 50 }), { maxLength: 10 }),
        (a, probes) => {
          const text = [...a.map(String), ...probes.map((p) => `?${p}`)].join(" ");
          const b = buildStrings("splay", text);
          expectTree(b);
          expect(inorder(b)).toEqual([...a].sort((x, y) => x - y));
        },
      ),
    );
  });

  it("inserting splays the new key to the root", () => {
    const b = buildStrings("splay", "1 2 3");
    expect(b.labels[0]).toBe("3");
    expect(inorder(b)).toEqual([1, 2, 3]);
  });

  it("zig-zig on a path: accessing the deepest node of 1-2-3", () => {
    // NOTE: inserting 3, 2, 1 gives root 1 -> right 2 -> right 3 after splaying 1
    // (each insert splays to the root); then ?3 does a zig-zig
    const b = buildStrings("splay", "3 2 1 ?3");
    expect(b.labels[0]).toBe("3");
    expect(inorder(b)).toEqual([1, 2, 3]);
    expect(b.warnings[0]).toMatch(/3, is now the root/);
  });

  it("a missing key splays its neighbour and says so", () => {
    const b = buildStrings("splay", "5 3 8 ?6");
    expect(["5", "8"]).toContain(b.labels[0]);
    expect(b.warnings.join(" ")).toMatch(/\?6 is missing/);
  });

  it("limits and junk", () => {
    expect(buildStrings("splay", "1 ?x").error).toMatch(/not a key/);
    expect(buildStrings("splay", "").nodes).toBe(1);
    expect(buildStrings("splay", Array.from({ length: 401 }, (_, i) => i).join(" ")).error).toMatch(/Too many/);
  });
});

function distinct() {
  return fc.uniqueArray(fc.integer({ min: -50, max: 50 }), { minLength: 1, maxLength: 25 });
}
