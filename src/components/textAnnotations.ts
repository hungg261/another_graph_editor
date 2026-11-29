import type { GraphRenderer } from "./drawingTools";

/* NOTE: <<- Summary ->>
 * Text annotations for the canvas: data model, a small Markdown subset,
 * layout, hit-testing, drawing and (de)serialization. No DOM access here, so
 * it can be unit-tested in node; text width is measured through an injected
 * function.
 *
 * Markdown subset: **bold**, *italic* / _italic_, ~~strike~~, `code`,
 * `\` escapes, "# " / "## " / "### " headings, "- " / "* " bullets and
 * "1. " numbered lines. The block-level bold / italic / strike flags apply to
 * the whole text, markers add to them.
 */

export interface TextAnnotation {
  id: string;
  x: number; // top-left, canvas CSS pixels
  y: number;
  text: string;
  color: number; // palette index, same meaning as Settings.markColor
  size: number; // px
  bold: boolean;
  italic: boolean;
  strike: boolean;
}

export interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
}

export type BlockKind = "text" | "heading" | "bullet" | "ordered";

export interface TextBlock {
  kind: BlockKind;
  level: number; // heading level 1..3, else 0
  number: number; // ordered-list number, else 0
  runs: TextRun[];
}

export interface LaidRun {
  text: string;
  x: number; // absolute, left edge
  y: number; // absolute, top of the line
  width: number;
  size: number;
  font: string;
  strike: boolean;
  code: boolean;
}

export interface TextLayout {
  runs: LaidRun[];
  box: { x: number; y: number; w: number; h: number };
}

export type Measure = (text: string, font: string) => number;

export const FONT_FAMILY = "JB";
export const LINE_HEIGHT = 1.3;
export const HEADING_SCALE = [1, 1.6, 1.35, 1.15];
export const HIT_PADDING = 4;
export const MAX_TEXTS = 200;
export const MAX_TEXT_LENGTH = 5000;
export const MIN_SIZE = 8;
export const MAX_SIZE = 96;

type Flags = Pick<TextRun, "bold" | "italic" | "strike">;

/* ---------------------------- inline Markdown ---------------------------- */

const SPECIAL = new Set(["\\", "*", "_", "~", "`"]);
const isWordChar = (c: string | undefined) =>
  c !== undefined && /[A-Za-z0-9]/.test(c);

/* NOTE: index where the marker that opened at `i` closes, or -1 */
function findClose(s: string, i: number, marker: string): number {
  const from = i + marker.length;
  if (marker === "`") {
    const j = s.indexOf("`", from);
    return j > from ? j : -1;
  }
  if (marker === "**" || marker === "~~") {
    let j = s.indexOf(marker, from);
    if (j === -1) return -1;
    // NOTE: a run like `***` closes with its last two characters so that
    // `***x***` is bold + italic
    const ch = marker[0];
    while (s[j + 2] === ch) j++;
    return j > from ? j : -1;
  }
  // single * or _ : skip doubled markers
  const ch = marker;
  for (let j = from; j < s.length; j++) {
    if (s[j] === "\\") {
      j++;
      continue;
    }
    if (s[j] !== ch) continue;
    if (s[j - 1] === ch || s[j + 1] === ch) continue;
    if (j === from) continue;
    if (ch === "_" && isWordChar(s[j + 1])) continue;
    return j;
  }
  return -1;
}

function pushRun(out: TextRun[], text: string, flags: Flags, code: boolean) {
  if (text === "") return;
  const last = out[out.length - 1];
  if (
    last !== undefined &&
    last.bold === flags.bold &&
    last.italic === flags.italic &&
    last.strike === flags.strike &&
    last.code === code
  ) {
    last.text += text;
  } else {
    out.push({ text, ...flags, code });
  }
}

function parseInto(s: string, flags: Flags, out: TextRun[]): void {
  let buf = "";
  const flush = () => {
    pushRun(out, buf, flags, false);
    buf = "";
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\" && i + 1 < s.length && SPECIAL.has(s[i + 1])) {
      buf += s[i + 1];
      i += 2;
      continue;
    }
    let marker = "";
    if (c === "*" || c === "~") {
      marker = s[i + 1] === c ? c + c : c === "*" ? "*" : "";
    } else if (c === "_" || c === "`") {
      marker = c;
    }
    // NOTE: `_` only opens at a word start, so snake_case stays plain
    if (marker === "_" && isWordChar(s[i - 1])) marker = "";
    if (marker !== "") {
      const j = findClose(s, i, marker);
      if (j !== -1) {
        flush();
        const inner = s.slice(i + marker.length, j);
        if (marker === "`") {
          pushRun(out, inner, flags, true);
        } else if (marker === "**") {
          parseInto(inner, { ...flags, bold: true }, out);
        } else if (marker === "~~") {
          parseInto(inner, { ...flags, strike: true }, out);
        } else {
          parseInto(inner, { ...flags, italic: true }, out);
        }
        i = j + marker.length;
        continue;
      }
    }
    buf += c;
    i++;
  }
  flush();
}

export function parseInlineMarkdown(
  line: string,
  base: Flags = { bold: false, italic: false, strike: false },
): TextRun[] {
  const out: TextRun[] = [];
  parseInto(line, base, out);
  return out;
}

/* ------------------------------- blocks -------------------------------- */

export function parseBlocks(
  text: string,
  base: Flags = { bold: false, italic: false, strike: false },
): TextBlock[] {
  return text.split("\n").map((raw): TextBlock => {
    const line = raw.replace(/\r$/, "");
    let m = /^(#{1,3})\s+(.*)$/.exec(line);
    if (m !== null) {
      return {
        kind: "heading",
        level: m[1].length,
        number: 0,
        runs: parseInlineMarkdown(m[2], { ...base, bold: true }),
      };
    }
    m = /^\s*[-*]\s+(.*)$/.exec(line);
    if (m !== null) {
      return {
        kind: "bullet",
        level: 0,
        number: 0,
        runs: parseInlineMarkdown(m[1], base),
      };
    }
    m = /^\s*(\d+)\.\s+(.*)$/.exec(line);
    if (m !== null) {
      return {
        kind: "ordered",
        level: 0,
        number: parseInt(m[1], 10),
        runs: parseInlineMarkdown(m[2], base),
      };
    }
    return {
      kind: "text",
      level: 0,
      number: 0,
      runs: parseInlineMarkdown(line, base),
    };
  });
}

/* ------------------------------- layout -------------------------------- */

export const fontString = (
  size: number,
  bold: boolean,
  italic: boolean,
): string => `${italic ? "italic " : ""}${bold ? "bold " : ""}${size}px ${FONT_FAMILY}`;

export function layoutText(ann: TextAnnotation, measure: Measure): TextLayout {
  const blocks = parseBlocks(ann.text, {
    bold: ann.bold,
    italic: ann.italic,
    strike: ann.strike,
  });
  const runs: LaidRun[] = [];
  let y = ann.y;
  let maxW = 0;

  for (const block of blocks) {
    const size = Math.round(ann.size * HEADING_SCALE[block.level] * 100) / 100;
    const lineH = size * LINE_HEIGHT;
    let x = ann.x;

    const marker =
      block.kind === "bullet"
        ? "• "
        : block.kind === "ordered"
          ? `${block.number}. `
          : "";
    if (marker !== "") {
      const font = fontString(size, ann.bold, ann.italic);
      const width = measure(marker, font);
      runs.push({
        text: marker,
        x,
        y,
        width,
        size,
        font,
        strike: false,
        code: false,
      });
      x += width;
    }

    for (const r of block.runs) {
      const font = fontString(size, r.bold, r.italic);
      const width = measure(r.text, font);
      runs.push({
        text: r.text,
        x,
        y,
        width,
        size,
        font,
        strike: r.strike,
        code: r.code,
      });
      x += width;
    }

    maxW = Math.max(maxW, x - ann.x);
    y += lineH;
  }

  return {
    runs,
    box: { x: ann.x, y: ann.y, w: maxW, h: y - ann.y },
  };
}

/* NOTE: topmost (last) annotation whose box, grown by HIT_PADDING, holds the
 * point; null when none does
 */
export function hitTest(
  texts: TextAnnotation[],
  px: number,
  py: number,
  measure: Measure,
): string | null {
  for (let i = texts.length - 1; i >= 0; i--) {
    const { box } = layoutText(texts[i], measure);
    if (
      px >= box.x - HIT_PADDING &&
      px <= box.x + Math.max(box.w, MIN_SIZE) + HIT_PADDING &&
      py >= box.y - HIT_PADDING &&
      py <= box.y + box.h + HIT_PADDING
    ) {
      return texts[i].id;
    }
  }
  return null;
}

/* ------------------------------- drawing ------------------------------- */

/* NOTE: draws one annotation through any renderer (canvas or SVG);
 * `colorOf` turns the palette index into a CSS colour
 */
export function drawText(
  r: GraphRenderer,
  ann: TextAnnotation,
  measure: Measure,
  colorOf: (index: number) => string,
): void {
  const { runs } = layoutText(ann, measure);
  const color = colorOf(ann.color);
  r.textAlign = "left";
  r.textBaseline = "top";
  for (const run of runs) {
    if (run.code) {
      r.fillStyle = "rgba(128,128,128,0.25)";
      r.beginPath();
      r.moveTo(run.x, run.y);
      r.lineTo(run.x + run.width, run.y);
      r.lineTo(run.x + run.width, run.y + run.size * LINE_HEIGHT);
      r.lineTo(run.x, run.y + run.size * LINE_HEIGHT);
      r.closePath();
      r.fill();
    }
    r.font = run.font;
    r.fillStyle = color;
    r.fillText(run.text, run.x, run.y);
    if (run.strike) {
      const yy = run.y + run.size * 0.62;
      r.strokeStyle = color;
      r.lineWidth = Math.max(1, run.size / 14);
      r.beginPath();
      r.moveTo(run.x, yy);
      r.lineTo(run.x + run.width, yy);
      r.stroke();
    }
  }
}

/* ---------------------------- serialization ---------------------------- */

export const clampSize = (n: number): number =>
  Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(n)));

let idCounter = 0;
export const newTextId = (): string =>
  `t${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export function serializeTexts(texts: TextAnnotation[]): TextAnnotation[] {
  return texts.map((t) => ({ ...t }));
}

const num = (v: unknown, d: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : d;

/* NOTE: shared links are untrusted input, so every field is validated and
 * anything unusable is dropped or replaced by a default
 */
export function deserializeTexts(data: unknown): TextAnnotation[] {
  if (!Array.isArray(data)) return [];
  const out: TextAnnotation[] = [];
  for (const item of data.slice(0, MAX_TEXTS)) {
    if (typeof item !== "object" || item === null) continue;
    const o = item as Record<string, unknown>;
    if (typeof o.text !== "string" || o.text === "") continue;
    out.push({
      id: typeof o.id === "string" && o.id !== "" ? o.id : newTextId(),
      x: num(o.x, 0),
      y: num(o.y, 0),
      text: o.text.slice(0, MAX_TEXT_LENGTH),
      color: Math.max(0, Math.floor(num(o.color, 0))),
      size: clampSize(num(o.size, 20)),
      bold: o.bold === true,
      italic: o.italic === true,
      strike: o.strike === true,
    });
  }
  return out;
}
