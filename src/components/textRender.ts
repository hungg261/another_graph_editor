import { CanvasRenderer, GraphRenderer } from "./drawingTools";
import { FILL_PALETTE_DARK, FILL_PALETTE_LIGHT } from "./palettes";
import { Measure, TextAnnotation, drawText } from "./textAnnotations";

/* NOTE: <<- Summary ->>
 * The DOM-facing half of the text layer: measuring with a real canvas
 * context, the palette index -> CSS colour rule, and drawing the whole list
 * onto a canvas or any other GraphRenderer (the SVG export).
 */

let measureCtx: CanvasRenderingContext2D | null = null;

export const measureText: Measure = (text, font) => {
  if (measureCtx === null) {
    measureCtx = document.createElement("canvas").getContext("2d");
    if (measureCtx === null) return text.length * 10;
  }
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
};

/* NOTE: same meaning as the pen: >= 3 palette swatch, 2 rainbow (a fixed
 * purple here, since text cannot cycle), else the default ink colour
 */
export function annotationColor(index: number, dark: boolean): string {
  if (index >= 3) {
    return (dark ? FILL_PALETTE_LIGHT : FILL_PALETTE_DARK)[index];
  }
  if (index === 2) return dark ? "hsl(290, 70%, 70%)" : "hsl(290, 70%, 35%)";
  return dark ? "hsl(0, 0%, 98%)" : "hsl(0, 0%, 10%)";
}

export function drawAllTexts(
  r: GraphRenderer,
  texts: TextAnnotation[],
  dark: boolean,
  skipId?: string,
): void {
  for (const t of texts) {
    if (t.id === skipId) continue;
    drawText(r, t, measureText, (i) => annotationColor(i, dark));
  }
}

/* NOTE: clears and redraws the text canvas; the bitmap is in device pixels, so
 * the context is scaled to CSS pixels first
 */
export function redrawTextCanvas(
  canvas: HTMLCanvasElement,
  texts: TextAnnotation[],
  dark: boolean,
  skipId?: string,
): void {
  const ctx = canvas.getContext("2d");
  if (ctx === null) return;
  const rect = canvas.getBoundingClientRect();
  const k = rect.width > 0 ? canvas.width / rect.width : 1;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  drawAllTexts(new CanvasRenderer(canvas), texts, dark, skipId);
}
