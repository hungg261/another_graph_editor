import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPTIONS,
  MAX_NODES,
  MAX_TEXT,
  STRING_KINDS,
  StringBuild,
  buildStrings,
  isStringKind,
  kindInfo,
  parseLines,
  sanitizeOptions,
  toEdgeText,
  toLabelsText,
} from "./stringStructures";
import { rng } from "./testGraph";

/* NOTE: follows `word` from the root along edges whose label lists the
 * characters (single characters, comma separated). undefined = no such path. */
function walk(b: StringBuild, word: string[], from = 0): number | undefined {
  let u = from;
  for (const c of word) {
    const e = b.edges.find(([x, , l]) => x === u && l.split(",").includes(c));
    if (e === undefined) return undefined;
    u = e[1];
  }
  return u;
}

function randomWord(r: () => number, alphabet: string, max: number): string {
  const n = 1 + Math.floor(r() * max);
  let s = "";
  for (let i = 0; i < n; i++) s += alphabet[Math.floor(r() * alphabet.length)];
  return s;
}

const prefixes = (w: string) => Array.from({ length: w.length }, (_, i) => w.slice(0, i + 1));
const substrings = (s: string) => {
  const out = new Set<string>();
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) out.add(s.slice(i, j));
  return out;
};

describe("parseLines / kinds / options", () => {
  it("trims and drops blank lines, any line ending", () => {
    expect(parseLines(" a \r\n\r\n b\n  \nc")).toEqual(["a", "b", "c"]);
    expect(parseLines("")).toEqual([]);
  });

  it("describes every kind", () => {
    expect(new Set(STRING_KINDS.map((k) => k.id)).size).toBe(STRING_KINDS.length);
    for (const k of STRING_KINDS) {
      expect(isStringKind(k.id)).toBe(true);
      expect(kindInfo(k.id)).toBe(k);
      expect(k.hint.length).toBeGreaterThan(10);
      // NOTE: the example must build without a message of its own
      const b = buildStrings(k.id, k.example);
      expect(b.error, k.id).toBeUndefined();
      expect(b.nodes, k.id).toBeGreaterThan(1);
    }
    expect(isStringKind("nope")).toBe(false);
    expect(kindInfo("nope" as never)).toBe(STRING_KINDS[0]);
  });

  it("sanitizes options from untrusted input", () => {
    expect(sanitizeOptions(null)).toEqual(DEFAULT_OPTIONS);
    expect(sanitizeOptions({ bits: 99, maxLabel: 0, fail: "x", dict: false })).toEqual({
      ...DEFAULT_OPTIONS,
      bits: 64,
      maxLabel: 1,
      dict: false,
    });
    expect(sanitizeOptions({ bits: 1.5, maxLabel: 1e6 }).maxLabel).toBe(40);
    expect(sanitizeOptions({ bits: 1.5 }).bits).toBe(0);
  });
});

describe("trie", () => {
  it("has one node per distinct prefix, plus the root", () => {
    const r = rng(1);
    for (let t = 0; t < 60; t++) {
      const words = Array.from({ length: 1 + Math.floor(r() * 6) }, () => randomWord(r, "abc", 5));
      const b = buildStrings("trie", words.join("\n"));
      const distinct = new Set(words.flatMap(prefixes));
      expect(b.nodes).toBe(1 + distinct.size);
      expect(b.edges).toHaveLength(b.nodes - 1);
      expect(b.labels).toHaveLength(b.nodes);
      expect(b.depth).toHaveLength(b.nodes);
    }
  });

  it("spells every word and marks its end", () => {
    const words = ["he", "she", "his", "hers", "he"];
    const b = buildStrings("trie", words.join("\n"));
    words.forEach((w, i) => {
      const end = walk(b, Array.from(w))!;
      expect(end).toBeDefined();
      expect(b.labels[end].replace("#", "").split(",")).toContain(String(i + 1));
    });
    // NOTE: "he" twice shares a node, listing both indices
    expect(b.labels[walk(b, ["h", "e"])!]).toBe("#1,5");
    expect(b.warnings.join()).toMatch(/1 repeated word /);
    expect(b.labels[0]).toBe("");
  });

  it("is a tree: root has depth 1, children one more", () => {
    const b = buildStrings("trie", "abc\nabd\nx");
    expect(b.depth[0]).toBe(1);
    for (const [u, v] of b.edges) expect(b.depth[v]).toBe(b.depth[u] + 1);
  });

  it("is a lone root without input", () => {
    const b = buildStrings("trie", "  \n");
    expect(b.nodes).toBe(1);
    expect(b.edges).toEqual([]);
    expect(b.warnings.length).toBe(1);
    expect(b.error).toBeUndefined();
  });

  it("handles blanks inside a word, unicode and long label lists", () => {
    const b = buildStrings("trie", "a b\nđường");
    expect(b.edges.map((e) => e[2])).toContain("␣");
    expect(walk(b, Array.from("đường"))).toBeDefined();
    const many = buildStrings("trie", Array(6).fill("x").join("\n"));
    expect(many.labels[1]).toBe("#1,2,3,4+");
  });

  it("refuses an enormous trie instead of freezing", () => {
    const words = Array.from({ length: 400 }, (_, i) => String(i).padStart(4, "0") + "abcdefghij");
    const b = buildStrings("trie", words.join("\n"));
    expect(b.error).toMatch(/Too big/);
    expect(b.nodes).toBe(1);
  });
});

describe("Aho-Corasick", () => {
  function reference(words: string[]) {
    const nodes = new Map<string, number>(); // prefix -> id (same numbering as the trie)
    const all = new Set(words.flatMap(prefixes));
    const order = [...all];
    order.forEach((p) => nodes.set(p, 0));
    const isWord = new Set(words);
    const fail = (p: string): string => {
      for (let i = 1; i < p.length; i++) {
        if (all.has(p.slice(i))) return p.slice(i);
      }
      return "";
    };
    const dict = (p: string): string | undefined => {
      for (let f = fail(p); f !== ""; f = fail(f)) if (isWord.has(f)) return f;
      return undefined;
    };
    return { all, fail, dict };
  }

  it("matches the textbook example (he, she, his, hers)", () => {
    const b = buildStrings("ahoCorasick", "he\nshe\nhis\nhers");
    const node = (w: string) => walk(b, Array.from(w))!;
    const link = (kind: string, w: string) =>
      b.aux.find((a) => a.kind === kind && a.from === node(w))?.to;
    expect(link("fail", "she")).toBe(node("he"));
    expect(link("fail", "hers")).toBe(node("s")); // "s" starts "she"
    expect(link("fail", "sh")).toBe(node("h"));
    expect(link("fail", "his")).toBe(node("s"));
    expect(link("fail", "s")).toBeUndefined(); // fail = root, not drawn
    expect(link("fail", "he")).toBeUndefined();
    expect(link("dict", "she")).toBeUndefined(); // its fail link is already a word
  });

  it("failure and dictionary links match a brute-force suffix search", () => {
    const r = rng(7);
    for (let t = 0; t < 80; t++) {
      const words = Array.from({ length: 1 + Math.floor(r() * 5) }, () => randomWord(r, "ab", 5));
      const b = buildStrings("ahoCorasick", words.join("\n"));
      const ref = reference(words);
      const idOf = (p: string) => walk(b, Array.from(p))!;
      for (const p of ref.all) {
        const u = idOf(p);
        const f = ref.fail(p);
        const got = b.aux.find((a) => a.kind === "fail" && a.from === u);
        if (f === "") expect(got, `fail ${p}`).toBeUndefined();
        else expect(got?.to, `fail ${p}`).toBe(idOf(f));

        const d = ref.dict(p);
        const gd = b.aux.find((a) => a.kind === "dict" && a.from === u);
        // NOTE: shown only when it differs from the failure link
        if (d === undefined || d === f) expect(gd, `dict ${p}`).toBeUndefined();
        else expect(gd?.to, `dict ${p}`).toBe(idOf(d));
      }
    }
  });

  it("links never point deeper or at themselves", () => {
    const b = buildStrings("ahoCorasick", "aaaa\naab\nbaa");
    for (const a of b.aux) {
      expect(a.to).not.toBe(a.from);
      expect(b.depth[a.to]).toBeLessThan(b.depth[a.from]);
    }
  });

  it("can hide each kind of link", () => {
    // NOTE: zyx fails to yx (not a word), whose own failure link is the word x
    const text = "x\nyxw\nzyx";
    const both = buildStrings("ahoCorasick", text);
    expect(both.aux.some((a) => a.kind === "fail")).toBe(true);
    expect(both.aux.some((a) => a.kind === "dict")).toBe(true);
    expect(buildStrings("ahoCorasick", text, { fail: false }).aux.every((a) => a.kind === "dict")).toBe(true);
    expect(buildStrings("ahoCorasick", text, { dict: false }).aux.every((a) => a.kind === "fail")).toBe(true);
    expect(buildStrings("ahoCorasick", text, { fail: false, dict: false }).aux).toEqual([]);
  });

  it("has the same tree as the plain trie", () => {
    const a = buildStrings("ahoCorasick", "ab\nabc\nb");
    const t = buildStrings("trie", "ab\nabc\nb");
    expect(a.edges).toEqual(t.edges);
    expect(a.labels).toEqual(t.labels);
  });
});

describe("bit trie", () => {
  it("uses just enough bits and labels the numbers", () => {
    const b = buildStrings("bitTrie", "1\n5\n6\n7");
    // 7 = 111 -> 3 bits, paths of length 3
    expect(Math.max(...b.depth)).toBe(4);
    const leaf = (v: number) => walk(b, v.toString(2).padStart(3, "0").split(""))!;
    for (const v of [1, 5, 6, 7]) expect(b.labels[leaf(v)]).toBe("=" + v);
    expect(walk(b, ["0", "1", "1"])).toBeUndefined(); // 3 is absent
    expect(new Set(b.edges.map((e) => e[2]))).toEqual(new Set(["0", "1"]));
  });

  it("honours a wider fixed width and warns about numbers that do not fit", () => {
    const b = buildStrings("bitTrie", "1\n9", { bits: 3 });
    expect(b.warnings.join()).toMatch(/9 needs more than 3 bits/);
    expect(Math.max(...b.depth)).toBe(4);
    expect(Math.max(...buildStrings("bitTrie", "1", { bits: 8 }).depth)).toBe(9);
  });

  it("shares paths and lists duplicates once", () => {
    const b = buildStrings("bitTrie", "2\n3\n2");
    expect(b.labels[walk(b, ["1", "0"])!]).toBe("=2");
    expect(b.nodes).toBe(1 + 1 + 2); // root, "1", "10", "11"
  });

  it("skips what is not a number and keeps the rest", () => {
    const b = buildStrings("bitTrie", "4\nx\n-3\n1.5\n0");
    expect(b.warnings.filter((w) => w.startsWith("Line"))).toHaveLength(3);
    expect(b.nodes).toBeGreaterThan(1);
    expect(b.error).toBeUndefined();
  });

  it("handles 0, huge numbers and the 64-bit limit", () => {
    const zero = buildStrings("bitTrie", "0");
    expect(zero.nodes).toBe(2);
    const big = buildStrings("bitTrie", "18446744073709551615");
    expect(big.nodes).toBe(65);
    expect(buildStrings("bitTrie", "18446744073709551616").error).toMatch(/64 bits/);
    expect(buildStrings("bitTrie", "1", { bits: 80 }).error).toMatch(/64 bits/);
  });

  it("is a lone root without valid numbers", () => {
    const b = buildStrings("bitTrie", "a\nb");
    expect(b.nodes).toBe(1);
    expect(b.warnings).toHaveLength(2);
  });

  it("random numbers: every path exists, node count = distinct prefixes", () => {
    const r = rng(3);
    for (let t = 0; t < 50; t++) {
      const nums = Array.from({ length: 1 + Math.floor(r() * 8) }, () => Math.floor(r() * 64));
      const b = buildStrings("bitTrie", nums.join("\n"), { bits: 6 });
      const prefs = new Set<string>();
      for (const v of nums) {
        const s = v.toString(2).padStart(6, "0");
        for (let i = 1; i <= 6; i++) prefs.add(s.slice(0, i));
      }
      expect(b.nodes).toBe(1 + prefs.size);
      for (const v of nums) expect(walk(b, v.toString(2).padStart(6, "0").split(""))).toBeDefined();
    }
  });
});

describe("suffix trie", () => {
  it("has one node per distinct substring of the text with its terminator", () => {
    const r = rng(11);
    for (let t = 0; t < 40; t++) {
      const s = randomWord(r, "ab", 7);
      const b = buildStrings("suffixTrie", s);
      expect(b.nodes, s).toBe(1 + substrings(s + "$").size);
      // NOTE: every suffix is a path and its end is labelled with its start
      for (let i = 0; i < s.length + 1; i++) {
        const end = walk(b, Array.from((s + "$").slice(i)))!;
        expect(b.labels[end]).toBe("s" + (i + 1));
      }
    }
  });

  it("picks a terminator that is not in the text", () => {
    const b = buildStrings("suffixTrie", "a$b");
    expect(b.warnings.join()).toContain("Terminator: #");
    expect(b.edges.some((e) => e[2] === "#")).toBe(true);
  });

  it("uses only the first line", () => {
    const b = buildStrings("suffixTrie", "ab\ncd");
    expect(b.warnings.join()).toMatch(/Only the first line/);
    expect(walk(b, ["c"])).toBeUndefined();
  });

  it("refuses long text, which would have about n squared / 2 nodes", () => {
    const b = buildStrings("suffixTrie", "a".repeat(80));
    expect(b.error).toMatch(/Too big/);
    expect(b.error).toMatch(/suffix tree/);
  });
});

describe("suffix tree", () => {
  const big = { maxLabel: 1000 };

  /** the string spelled from the root to every node */
  function paths(b: StringBuild): string[] {
    const out = new Array<string>(b.nodes).fill("");
    const q = [0];
    for (let i = 0; i < q.length; i++)
      for (const [u, v, l] of b.edges) if (u === q[i]) {
        out[v] = out[u] + l;
        q.push(v);
      }
    return out;
  }

  it("banana: 7 leaves, the classic shape", () => {
    const b = buildStrings("suffixTree", "banana", big);
    const leaves = b.labels.filter((l) => l.startsWith("s"));
    expect(leaves.sort()).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7"]);
    // NOTE: root: $ a banana$ na; "a": $ na; "ana": $ na$; "na": $ na$
    expect(b.edges.map((e) => e[2]).sort()).toEqual(
      ["$", "$", "$", "$", "a", "banana$", "na", "na", "na$", "na$"].sort(),
    );
    expect(b.nodes).toBe(11);
  });

  it("every suffix can be read from the root and ends at its leaf", () => {
    const r = rng(5);
    for (let t = 0; t < 80; t++) {
      const s = randomWord(r, "abc", 9);
      const b = buildStrings("suffixTree", s, big);
      const p = paths(b);
      const full = s + "$";
      for (let i = 0; i <= s.length; i++) {
        const leaf = p.indexOf(full.slice(i));
        expect(leaf, `${s} suffix ${i}`).toBeGreaterThan(0);
        expect(b.labels[leaf]).toBe("s" + (i + 1));
      }
    }
  });

  it("is compressed: leaves = n+1, no unary internal node, at most 2n+2 nodes", () => {
    const r = rng(6);
    for (let t = 0; t < 80; t++) {
      const s = randomWord(r, "ab", 10);
      const b = buildStrings("suffixTree", s, big);
      const children = new Array<number>(b.nodes).fill(0);
      for (const [u] of b.edges) children[u]++;
      const leaves = children.filter((c) => c === 0).length;
      expect(leaves).toBe(s.length + 1);
      for (let u = 1; u < b.nodes; u++) if (children[u] > 0) expect(children[u]).toBeGreaterThanOrEqual(2);
      expect(b.nodes).toBeLessThanOrEqual(2 * (s.length + 1));
      // NOTE: the edges leaving a node start with different characters
      for (let u = 0; u < b.nodes; u++) {
        const first = b.edges.filter((e) => e[0] === u).map((e) => e[2][0]);
        expect(new Set(first).size).toBe(first.length);
      }
    }
  });

  it("suffix links drop the first character", () => {
    const r = rng(9);
    for (let t = 0; t < 60; t++) {
      const s = randomWord(r, "ab", 10);
      const b = buildStrings("suffixTree", s, big);
      const p = paths(b);
      for (const a of b.aux) {
        expect(a.kind).toBe("suffix");
        expect(p[a.to], `${s}: ${p[a.from]}`).toBe(p[a.from].slice(1));
      }
      // NOTE: every internal non-root node has one
      const internal = new Set(b.edges.map((e) => e[0]));
      for (const u of internal) if (u !== 0) expect(b.aux.some((a) => a.from === u)).toBe(true);
    }
  });

  it("truncates long edge labels and can hide suffix links", () => {
    const b = buildStrings("suffixTree", "abcdefghij", { maxLabel: 3, suffix: false });
    expect(b.edges.some((e) => e[2].endsWith("…"))).toBe(true);
    expect(b.edges.every((e) => Array.from(e[2]).length <= 4)).toBe(true);
    expect(b.aux).toEqual([]);
  });

  it("works for one character and for unicode", () => {
    expect(buildStrings("suffixTree", "a", big).nodes).toBe(3);
    const b = buildStrings("suffixTree", "đđa", big);
    expect(b.labels.filter((l) => l.startsWith("s"))).toHaveLength(4);
  });

  it("limits the text length", () => {
    expect(buildStrings("suffixTree", "a".repeat(MAX_TEXT + 1)).error).toMatch(/At most/);
    const ok = buildStrings("suffixTree", "ab".repeat(100), big);
    expect(ok.error).toBeUndefined();
    expect(ok.nodes).toBeLessThanOrEqual(MAX_NODES);
  });
});

describe("suffix automaton", () => {
  const isSuffix = (s: string, w: string) => s.endsWith(w);

  it("accepts exactly the substrings, and terminal states exactly the suffixes", () => {
    const r = rng(21);
    for (let t = 0; t < 120; t++) {
      const s = randomWord(r, "abc", 8);
      const b = buildStrings("suffixAutomaton", s);
      const subs = substrings(s);
      // NOTE: every short word over the alphabet
      const words: string[] = [""];
      for (let len = 1; len <= 4; len++) {
        const prev = words.filter((w) => w.length === len - 1);
        for (const w of prev) for (const c of "abc") words.push(w + c);
      }
      for (const w of words) {
        const end = walk(b, Array.from(w));
        const inSubs = w === "" || subs.has(w);
        expect(end !== undefined, `${s} ~ "${w}"`).toBe(inSubs);
        if (end !== undefined) {
          expect(b.labels[end].endsWith("★"), `${s} terminal "${w}"`).toBe(isSuffix(s, w));
        }
      }
    }
  });

  it("has at most 2n-1 states and 3n-4 transitions, and the right lens", () => {
    const r = rng(22);
    for (let t = 0; t < 80; t++) {
      const s = randomWord(r, "ab", 10);
      const b = buildStrings("suffixAutomaton", s);
      if (s.length >= 2) expect(b.nodes).toBeLessThanOrEqual(2 * s.length - 1);
      if (s.length >= 3) {
        // NOTE: edges merge parallel transitions, so count characters
        const transitions = b.edges.reduce((n, e) => n + e[2].split(",").length, 0);
        expect(transitions).toBeLessThanOrEqual(3 * s.length - 4);
      }
      expect(b.labels[0]).toMatch(/^0/);
      const lens = b.labels.map((l) => parseInt(l));
      expect(Math.max(...lens)).toBe(s.length);
    }
  });

  it("banana has 10 states, one suffix link each but the root", () => {
    const b = buildStrings("suffixAutomaton", "banana");
    expect(b.nodes).toBe(10);
    expect(b.aux).toHaveLength(9);
    for (const a of b.aux) expect(parseInt(b.labels[a.to])).toBeLessThan(parseInt(b.labels[a.from]));
  });

  it("suffix links go to a state with a shorter len and end at the root", () => {
    const b = buildStrings("suffixAutomaton", "abcbcbc");
    for (const a of b.aux) {
      expect(parseInt(b.labels[a.to])).toBeLessThan(parseInt(b.labels[a.from]));
      expect(a.kind).toBe("suffix");
    }
    for (let u = 1; u < b.nodes; u++) {
      let x = u;
      for (let steps = 0; x !== 0; steps++) {
        expect(steps).toBeLessThan(b.nodes);
        x = b.aux.find((a) => a.from === x)!.to;
      }
    }
    expect(buildStrings("suffixAutomaton", "abcbcbc", { suffix: false }).aux).toEqual([]);
  });

  it("merges parallel transitions into one edge with a comma list", () => {
    const b = buildStrings("suffixAutomaton", "aab");
    const seen = new Set<string>();
    for (const [u, v] of b.edges) {
      expect(seen.has(u + ">" + v)).toBe(false);
      seen.add(u + ">" + v);
    }
  });

  it("is reachable everywhere (layers all set)", () => {
    const b = buildStrings("suffixAutomaton", "mississippi");
    expect(b.depth.every((d) => d >= 1)).toBe(true);
    expect(b.depth[0]).toBe(1);
  });
});

describe("text for the input boxes", () => {
  it("edge text: one 'u v label' line per edge, or just the root", () => {
    expect(toEdgeText(buildStrings("trie", ""))).toBe("0");
    expect(toEdgeText(buildStrings("trie", "ab"))).toBe("0 1 a\n1 2 b");
  });

  it("label text: one token per node, the empty symbol for none", () => {
    const b = buildStrings("trie", "ab");
    expect(toLabelsText(b, "_")).toBe("_ _ #1");
    expect(toLabelsText(buildStrings("trie", ""), "_")).toBe("");
    expect(toLabelsText(b, "-")).toBe("- - #1");
  });

  it("never produces a token with a blank in it", () => {
    for (const kind of STRING_KINDS) {
      const b = buildStrings(kind.id, "a b\nc d");
      expect(toEdgeText(b).split("\n").every((l) => l.split(" ").length === 3 || l === "0"), kind.id).toBe(true);
      expect(toLabelsText(b, "_").split(" ").length === 1 || toLabelsText(b, "_").split(" ").length === b.nodes).toBe(true);
    }
  });
});
