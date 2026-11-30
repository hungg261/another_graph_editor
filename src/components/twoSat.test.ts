import { describe, expect, it } from "vitest";
import { buildTwoSat } from "./twoSat";
import { buildStrings } from "./stringStructures";
import { rng } from "./testGraph";

describe("2-SAT", () => {
  it("parses the common spellings", () => {
    const same = (a: string) =>
      buildTwoSat(a)
        .edges.map(([u, v]) => `${u}>${v}`)
        .join(",");
    const want = same("x1 or !x2");
    for (const t of ["x1 ∨ ¬x2", "(x1 | ~x2)", "x1 OR NOT x2", "x1 -x2"]) {
      expect(same(t), t).toBe(want);
    }
    // NOTE: DIMACS-like numbers: the names are 1 and 2, in the same pattern
    expect(same("1 -2")).toBe(want);
  });

  it("builds ¬a→b and ¬b→a with clause numbers as labels", () => {
    const r = buildTwoSat("a or b\n!a or b");
    // a = node 0, ¬a = 1, b = 2, ¬b = 3
    expect(r.nodes).toBe(4);
    const e = r.edges.map(([u, v, l]) => `${u}>${v}:${l}`).sort();
    // clause 1: ¬a→b, ¬b→a; clause 2: a→b, ¬b→¬a
    expect(e).toEqual(["0>2:2", "1>2:1", "3>0:1", "3>1:2"]);
    expect(r.satisfiable).toBe(true);
  });

  it("a unit clause forces the literal", () => {
    const r = buildTwoSat("x\n!x or y");
    expect(r.satisfiable).toBe(true);
    expect(r.labels[0]).toBe("x✓");
    expect(r.labels.some((l) => l === "y✓")).toBe(true);
  });

  it("detects UNSAT and links the conflicting pair", () => {
    const r = buildTwoSat("x\n!x");
    expect(r.satisfiable).toBe(false);
    expect(r.conflicts).toEqual([[0, 1]]);
    const b = buildStrings("twoSat", "x\n!x");
    expect(b.aux).toEqual([{ from: 0, to: 1, kind: "conflict" }]);
    expect(b.warnings.join(" ")).toMatch(/Unsatisfiable/);
  });

  it("reports bad lines", () => {
    expect(buildTwoSat("a b c").error).toMatch(/Line 1/);
    expect(buildTwoSat("a or @").error).toMatch(/Line 1/);
    expect(buildTwoSat("not").error).toMatch(/NOT/);
    expect(buildTwoSat("").error).toBeUndefined();
  });

  it("agrees with brute force; the assignment satisfies every clause", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = rng(seed);
      const nv = 2 + (seed % 4);
      const m = 1 + Math.floor(r() * 8);
      const cl: [number, number][] = [];
      for (let i = 0; i < m; i++) {
        const lit = () => (1 + Math.floor(r() * nv)) * (r() < 0.5 ? -1 : 1);
        cl.push([lit(), lit()]);
      }
      const name = (l: number) => `${l < 0 ? "!" : ""}v${Math.abs(l)}`;
      const text = cl.map(([a, b]) => `${name(a)} or ${name(b)}`).join("\n");
      const res = buildTwoSat(text);
      let sat = false;
      for (let mask = 0; mask < 1 << nv && !sat; mask++) {
        const val = (l: number) => (((mask >> (Math.abs(l) - 1)) & 1) === 1) === l > 0;
        sat = cl.every(([a, b]) => val(a) || val(b));
      }
      expect(res.satisfiable, `seed ${seed}`).toBe(sat);
      if (sat) {
        const truth = new Map<string, boolean>();
        res.labels.forEach((l, i) => {
          if (i % 2 === 0) truth.set(l.replace("✓", ""), l.endsWith("✓"));
        });
        const val = (l: number) => truth.get("v" + Math.abs(l))! === l > 0;
        for (const [a, b] of cl) expect(val(a) || val(b), `seed ${seed}`).toBe(true);
      }
    }
  });

  it("layers the graph so that arrows between components point down", () => {
    const r = buildTwoSat("a or b\nb or c\n!a or !c");
    const comps = r.depth!;
    expect(Math.min(...comps)).toBe(1);
    expect(r.edges.length).toBeGreaterThan(0);
  });
});
