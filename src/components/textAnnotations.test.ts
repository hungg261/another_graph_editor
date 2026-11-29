import { describe, expect, it } from "vitest";
import {
  TextAnnotation,
  deserializeTexts,
  hitTest,
  layoutText,
  parseBlocks,
  parseInlineMarkdown,
  serializeTexts,
} from "./textAnnotations";

const plain = { bold: false, italic: false, strike: false, code: false };
const fmt = (s: string) =>
  parseInlineMarkdown(s).map((r) => [
    r.text,
    (r.bold ? "b" : "") + (r.italic ? "i" : "") + (r.strike ? "s" : "") + (r.code ? "c" : ""),
  ]);

// width = characters * size, so layout is easy to predict
const measure = (text: string, font: string) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)![1]);
  return text.length * size;
};

const ann = (over: Partial<TextAnnotation> = {}): TextAnnotation => ({
  id: "a",
  x: 10,
  y: 20,
  text: "hi",
  color: 0,
  size: 10,
  bold: false,
  italic: false,
  strike: false,
  ...over,
});

describe("parseInlineMarkdown", () => {
  it("returns one plain run for plain text", () => {
    expect(parseInlineMarkdown("hello")).toEqual([{ text: "hello", ...plain }]);
  });

  it("parses bold, italic, strike and code", () => {
    expect(fmt("**a**")).toEqual([["a", "b"]]);
    expect(fmt("*a*")).toEqual([["a", "i"]]);
    expect(fmt("_a_")).toEqual([["a", "i"]]);
    expect(fmt("~~a~~")).toEqual([["a", "s"]]);
    expect(fmt("`a`")).toEqual([["a", "c"]]);
  });

  it("handles mixed text", () => {
    expect(fmt("x **b** y")).toEqual([
      ["x ", ""],
      ["b", "b"],
      [" y", ""],
    ]);
  });

  it("nests markers", () => {
    expect(fmt("***x***")).toEqual([["x", "bi"]]);
    expect(fmt("**a *b* c**")).toEqual([
      ["a ", "b"],
      ["b", "bi"],
      [" c", "b"],
    ]);
    expect(fmt("~~**x**~~")).toEqual([["x", "bs"]]);
  });

  it("keeps unclosed markers as literal text", () => {
    expect(fmt("**a")).toEqual([["**a", ""]]);
    expect(fmt("a * b")).toEqual([["a * b", ""]]);
    expect(fmt("****")).toEqual([["****", ""]]);
  });

  it("honours backslash escapes", () => {
    expect(fmt("\\*a\\*")).toEqual([["*a*", ""]]);
  });

  it("does not parse markers inside code", () => {
    expect(fmt("`**a**`")).toEqual([["**a**", "c"]]);
  });

  it("leaves snake_case alone", () => {
    expect(fmt("snake_case_name")).toEqual([["snake_case_name", ""]]);
  });

  it("applies base flags", () => {
    const runs = parseInlineMarkdown("a *b*", {
      bold: true,
      italic: false,
      strike: false,
    });
    expect(runs.map((r) => [r.text, r.bold, r.italic])).toEqual([
      ["a ", true, false],
      ["b", true, true],
    ]);
  });
});

describe("parseBlocks", () => {
  it("detects headings", () => {
    const b = parseBlocks("# a\n## b\n### c\n#### d");
    expect(b.map((x) => [x.kind, x.level])).toEqual([
      ["heading", 1],
      ["heading", 2],
      ["heading", 3],
      ["text", 0],
    ]);
    expect(b[0].runs[0].bold).toBe(true);
  });

  it("detects bullets and numbered lines", () => {
    const b = parseBlocks("- a\n* b\n3. c");
    expect(b.map((x) => [x.kind, x.number])).toEqual([
      ["bullet", 0],
      ["bullet", 0],
      ["ordered", 3],
    ]);
    expect(b[2].runs[0].text).toBe("c");
  });

  it("keeps blank lines as empty text blocks", () => {
    const b = parseBlocks("a\n\nb");
    expect(b).toHaveLength(3);
    expect(b[1].kind).toBe("text");
    expect(b[1].runs).toEqual([]);
  });

  it("does not treat *italic* at line start as a bullet", () => {
    const b = parseBlocks("*a* b");
    expect(b[0].kind).toBe("text");
    expect(b[0].runs[0].italic).toBe(true);
  });
});

describe("layoutText", () => {
  it("places a single run at the annotation position", () => {
    const l = layoutText(ann(), measure);
    expect(l.runs).toHaveLength(1);
    expect(l.runs[0]).toMatchObject({ text: "hi", x: 10, y: 20, width: 20 });
    expect(l.box).toEqual({ x: 10, y: 20, w: 20, h: 13 });
  });

  it("advances x across runs and y across lines", () => {
    const l = layoutText(ann({ text: "a**b**\nc" }), measure);
    expect(l.runs.map((r) => [r.text, r.x, r.y])).toEqual([
      ["a", 10, 20],
      ["b", 20, 20],
      ["c", 10, 33],
    ]);
    expect(l.box.h).toBeCloseTo(26);
  });

  it("uses bold/italic in the font string", () => {
    const l = layoutText(ann({ text: "***x***" }), measure);
    expect(l.runs[0].font).toBe("italic bold 10px JB");
  });

  it("makes headings larger and bold", () => {
    const l = layoutText(ann({ text: "# T" }), measure);
    expect(l.runs[0].size).toBe(16);
    expect(l.runs[0].font).toBe("bold 16px JB");
  });

  it("adds a marker for bullets and numbered lines", () => {
    const l = layoutText(ann({ text: "- a\n2. b" }), measure);
    expect(l.runs.map((r) => r.text)).toEqual(["• ", "a", "2. ", "b"]);
    expect(l.runs[1].x).toBe(10 + 20);
  });

  it("applies the block-level flags to every run", () => {
    const l = layoutText(ann({ bold: true, strike: true }), measure);
    expect(l.runs[0].font).toBe("bold 10px JB");
    expect(l.runs[0].strike).toBe(true);
  });
});

describe("hitTest", () => {
  const a = ann({ id: "a", x: 0, y: 0, text: "hello" }); // 50 x 13
  const b = ann({ id: "b", x: 20, y: 0, text: "hello" }); // overlaps a

  it("hits inside the box and misses outside", () => {
    expect(hitTest([a], 10, 5, measure)).toBe("a");
    expect(hitTest([a], 200, 5, measure)).toBeNull();
    expect(hitTest([a], 10, 100, measure)).toBeNull();
  });

  it("allows a little padding", () => {
    expect(hitTest([a], -3, 5, measure)).toBe("a");
    expect(hitTest([a], -10, 5, measure)).toBeNull();
  });

  it("returns the topmost annotation", () => {
    expect(hitTest([a, b], 30, 5, measure)).toBe("b");
    expect(hitTest([b, a], 30, 5, measure)).toBe("a");
  });
});

describe("serialize / deserialize", () => {
  it("round-trips", () => {
    const t = [ann({ id: "x", text: "**a**", bold: true, color: 5, size: 24 })];
    expect(deserializeTexts(JSON.parse(JSON.stringify(serializeTexts(t))))).toEqual(t);
  });

  it("returns [] for non-arrays", () => {
    expect(deserializeTexts(undefined)).toEqual([]);
    expect(deserializeTexts({})).toEqual([]);
    expect(deserializeTexts("x")).toEqual([]);
  });

  it("drops invalid entries and fills defaults", () => {
    const out = deserializeTexts([
      null,
      5,
      { text: "" },
      { text: 3 },
      { text: "ok", x: "bad", size: 9999, color: -4, bold: "yes" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      text: "ok",
      x: 0,
      y: 0,
      size: 96,
      color: 0,
      bold: false,
      italic: false,
      strike: false,
    });
    expect(out[0].id).not.toBe("");
  });

  it("caps count and text length", () => {
    const many = Array.from({ length: 500 }, () => ({ text: "a" }));
    expect(deserializeTexts(many)).toHaveLength(200);
    const long = deserializeTexts([{ text: "a".repeat(100000) }]);
    expect(long[0].text).toHaveLength(5000);
  });
});
