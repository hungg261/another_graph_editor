import { useEffect, useRef } from "react";
import { LINE_HEIGHT, TextAnnotation } from "./textAnnotations";
import { MARKERS, toggleWrap } from "./textEditing";
import { annotationColor } from "./textRender";

/* NOTE: <<- Summary ->>
 * The floating box used to type or edit one text block, placed exactly where
 * the block is drawn. Ctrl+B / Ctrl+I / Ctrl+Shift+X wrap the selection in
 * Markdown markers; Esc or Ctrl+Enter finish (so does clicking elsewhere).
 */

interface Props {
  ann: TextAnnotation;
  dark: boolean;
  onChange: (text: string) => void;
  onDone: () => void;
}

export function TextEditor({ ann, dark, onChange, onDone }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // NOTE: only when the editor opens for this block. Focus is taken one tick
  // late: the mouse press that opened the editor still has to finish moving
  // focus to the page, which would blur the box and close it at once
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const t = window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }, 0);
    return () => window.clearTimeout(t);
  }, [ann.id]);

  const lines = ann.text.split("\n");
  const cols = Math.max(6, ...lines.map((l) => l.length + 1));

  const wrap = (marker: string) => {
    const el = ref.current;
    if (el === null) return;
    const r = toggleWrap(el.value, el.selectionStart, el.selectionEnd, marker);
    onChange(r.value);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.start, r.end);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.key === "Escape" || (mod && e.key === "Enter")) {
      e.preventDefault();
      onDone();
    } else if (mod && !e.shiftKey && key === "b") {
      e.preventDefault();
      wrap(MARKERS.bold);
    } else if (mod && !e.shiftKey && key === "i") {
      e.preventDefault();
      wrap(MARKERS.italic);
    } else if (mod && e.shiftKey && key === "x") {
      e.preventDefault();
      wrap(MARKERS.strike);
    }
  };

  return (
    <textarea
      ref={ref}
      value={ann.text}
      spellCheck={false}
      autoFocus
      rows={lines.length}
      placeholder="Type…"
      aria-label="Text annotation (basic Markdown: bold, italic, strikethrough, code, headings, lists)"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={onDone}
      className="absolute z-20 m-0 p-0 select-text border-0 bg-transparent resize-none
        overflow-hidden whitespace-pre outline-dashed outline-1
        outline-offset-2 outline-border-hover"
      style={{
        left: ann.x,
        top: ann.y,
        width: `${cols}ch`,
        fontFamily: "JB",
        fontSize: ann.size,
        fontWeight: ann.bold ? "bold" : "normal",
        fontStyle: ann.italic ? "italic" : "normal",
        lineHeight: LINE_HEIGHT,
        color: annotationColor(ann.color, dark),
        textDecoration: ann.strike ? "line-through" : "none",
      }}
    />
  );
}
