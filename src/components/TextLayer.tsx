import { RefObject, useEffect, useRef, useSyncExternalStore } from "react";
import { Settings } from "../types";
import { TextEditor } from "./TextEditor";
import { isTyping } from "./useShortcuts";
import { hitTest } from "./textAnnotations";
import { measureText, redrawTextCanvas } from "./textRender";
import {
  commitMove,
  deleteSelected,
  finishDraft,
  getTextUi,
  getTexts,
  moveTextTo,
  newAnnotation,
  select,
  startDraft,
  subscribeTexts,
  updateDraftText,
} from "./textStore";

/* NOTE: <<- Summary ->>
 * The text layer: a canvas that redraws the whole list whenever it changes,
 * plus the pointer handling that is active in Text mode.
 *
 * - click empty space: new block, with the editor open
 * - click a block: edit it; drag a block: move it (one undo step)
 */

interface Props {
  canvasRef: RefObject<HTMLCanvasElement>;
  settings: Settings;
}

const DRAG_THRESHOLD = 3;

export function TextLayer({ canvasRef, settings }: Props) {
  const texts = useSyncExternalStore(subscribeTexts, getTexts);
  const ui = useSyncExternalStore(subscribeTexts, getTextUi);
  const active = settings.drawMode === "text";
  const drag = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    before: ReturnType<typeof getTexts>;
    moved: boolean;
  } | null>(null);

  const editingId = ui.draft?.ann.id;

  const redraw = () => {
    const canvas = canvasRef.current;
    if (canvas !== null) {
      redrawTextCanvas(
        canvas,
        getTexts(),
        settings.darkMode,
        getTextUi().draft?.ann.id,
      );
    }
  };

  // NOTE: the canvas follows the size of the stage (window resize, expanding
  // the canvas), so keep its bitmap in step and draw again
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    document.fonts?.ready.then(redraw);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.darkMode]);

  useEffect(redraw, [texts, editingId, settings.darkMode]);

  // NOTE: Esc / Ctrl+Enter end the edit even when the box does not have focus
  // (so the key never reaches its own handler); ignored while an IME is
  // composing, since Enter then confirms the composition
  const editing = ui.draft !== null;
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "Escape" || (mod && e.key === "Enter")) {
        e.preventDefault();
        finishDraft();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [editing]);

  // NOTE: Delete removes the selected block, Esc drops the selection
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping() || getTextUi().draft !== null) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (getTextUi().selectedId === null) return;
        e.preventDefault();
        deleteSelected();
      } else if (e.key === "Escape") {
        select(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    if (getTextUi().draft !== null) finishDraft();
    const p = point(e);
    const id = hitTest(getTexts(), p.x, p.y, measureText);
    if (id === null) {
      select(null);
      startDraft(
        newAnnotation(Math.round(p.x), Math.round(p.y), {
          color: settings.markColor,
          size: settings.textSize,
          bold: settings.textBold,
          italic: settings.textItalic,
          strike: settings.textStrike,
        }),
        true,
      );
      return;
    }
    const ann = getTexts().find((t) => t.id === id)!;
    select(id);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id,
      startX: p.x,
      startY: p.y,
      origX: ann.x,
      origY: ann.y,
      before: getTexts(),
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    const p = point(e);
    if (d === null) {
      e.currentTarget.style.cursor =
        hitTest(getTexts(), p.x, p.y, measureText) === null ? "text" : "move";
      return;
    }
    const dx = p.x - d.startX;
    const dy = p.y - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    d.moved = true;
    moveTextTo(d.id, Math.round(d.origX + dx), Math.round(d.origY + dy));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d === null) return;
    if (d.moved) {
      commitMove(d.before);
    } else {
      const ann = getTexts().find((t) => t.id === d.id);
      if (ann !== undefined) startDraft(ann, false);
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        onPointerDown={active ? onPointerDown : undefined}
        onPointerMove={active ? onPointerMove : undefined}
        onPointerUp={active ? onPointerUp : undefined}
        onPointerCancel={active ? onPointerUp : undefined}
        className={`rounded-lg touch-none top-0 bottom-0 left-0 right-0 w-full
          h-full absolute ${active ? "" : "pointer-events-none"}`}
      ></canvas>
      {ui.draft !== null && (
        <TextEditor
          key={ui.draft.ann.id}
          ann={ui.draft.ann}
          dark={settings.darkMode}
          onChange={updateDraftText}
          onDone={finishDraft}
        />
      )}
    </>
  );
}
