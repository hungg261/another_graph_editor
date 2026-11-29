import { HistoryEntry, pushHistory } from "./history";
import { TextAnnotation, clampSize, newTextId } from "./textAnnotations";

/* NOTE: <<- Summary ->>
 * Module-level store for the text layer, in the same spirit as the pen state
 * in animateGraph: the list of annotations, plus the small UI state the
 * toolbar and the canvas share (which block is selected, which one is being
 * edited). React reads it through useSyncExternalStore, so every change
 * replaces the object instead of mutating it. That also lets an undo entry
 * hold a plain snapshot.
 */

export interface Draft {
  ann: TextAnnotation;
  isNew: boolean;
}

export interface TextUi {
  selectedId: string | null;
  draft: Draft | null;
}

type Style = Partial<
  Pick<TextAnnotation, "bold" | "italic" | "strike" | "size" | "color">
>;

let texts: TextAnnotation[] = [];
let ui: TextUi = { selectedId: null, draft: null };
let version = 0;
const listeners = new Set<() => void>();

function emit(): void {
  version++;
  listeners.forEach((fn) => fn());
}

export const getTexts = (): TextAnnotation[] => texts;
export const getTextUi = (): TextUi => ui;
export const getTextVersion = (): number => version;

export function subscribeTexts(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/* ------------------------------ undo entries ----------------------------- */

const snapshotEntry = (saved: TextAnnotation[]): HistoryEntry => ({
  apply: () => {
    const current = texts;
    texts = saved;
    // NOTE: a block that no longer exists cannot stay selected or edited
    if (ui.selectedId !== null && !saved.some((t) => t.id === ui.selectedId)) {
      ui = { ...ui, selectedId: null };
    }
    if (ui.draft !== null && !ui.draft.isNew) {
      ui = { ...ui, draft: null };
    }
    emit();
    return snapshotEntry(current);
  },
});

/* NOTE: an entry that restores the text list to what it is right now; used to
 * build the single entry of "Clear ALL Annotations"
 */
export const textsEntry = (): HistoryEntry => snapshotEntry(texts);

function commit(next: TextAnnotation[]): void {
  pushHistory(snapshotEntry(texts));
  texts = next;
  emit();
}

/* NOTE: replaces the list without an undo entry (restoring a share, clear) */
export function setTexts(next: TextAnnotation[]): void {
  texts = next;
  ui = { selectedId: null, draft: null };
  emit();
}

export const clearTexts = (): void => setTexts([]);

/* -------------------------------- selection ------------------------------ */

export function select(id: string | null): void {
  if (ui.selectedId === id) return;
  ui = { ...ui, selectedId: id };
  emit();
}

/* -------------------------------- editing -------------------------------- */

export function startDraft(ann: TextAnnotation, isNew: boolean): void {
  ui = { selectedId: ann.id, draft: { ann: { ...ann }, isNew } };
  emit();
}

export function updateDraftText(text: string): void {
  if (ui.draft === null) return;
  ui = { ...ui, draft: { ...ui.draft, ann: { ...ui.draft.ann, text } } };
  emit();
}

/* NOTE: commit the draft: empty text deletes the block (or discards a new
 * one), otherwise it is added or updated with one undo entry
 */
export function finishDraft(): void {
  const d = ui.draft;
  if (d === null) return;
  const text = d.ann.text.replace(/\s+$/, "");
  ui = { selectedId: ui.selectedId, draft: null };
  if (text === "") {
    if (!d.isNew) commit(texts.filter((t) => t.id !== d.ann.id));
    ui = { selectedId: null, draft: null };
    emit();
    return;
  }
  const ann = { ...d.ann, text };
  if (d.isNew) {
    commit([...texts, ann]);
  } else {
    const old = texts.find((t) => t.id === ann.id);
    if (JSON.stringify(old) === JSON.stringify(ann)) emit();
    else commit(texts.map((t) => (t.id === ann.id ? ann : t)));
  }
}

/* ---------------------------- style, move, delete ------------------------ */

/* NOTE: the toolbar's B / I / S / size / colour: applies to the block being
 * edited, else to the selected one
 */
export function applyStyle(patch: Style): void {
  const fixed = { ...patch };
  if (fixed.size !== undefined) fixed.size = clampSize(fixed.size);
  if (ui.draft !== null) {
    ui = { ...ui, draft: { ...ui.draft, ann: { ...ui.draft.ann, ...fixed } } };
    emit();
  } else if (ui.selectedId !== null) {
    const id = ui.selectedId;
    commit(texts.map((t) => (t.id === id ? { ...t, ...fixed } : t)));
  }
}

export const hasTarget = (): boolean =>
  ui.draft !== null || ui.selectedId !== null;

export function targetAnnotation(): TextAnnotation | undefined {
  if (ui.draft !== null) return ui.draft.ann;
  return texts.find((t) => t.id === ui.selectedId);
}

/* NOTE: dragging calls moveTextTo for every pointer move and `commitMove`
 * once at the end, so a drag is a single undo step
 */
export function moveTextTo(id: string, x: number, y: number): void {
  texts = texts.map((t) => (t.id === id ? { ...t, x, y } : t));
  emit();
}

export function commitMove(before: TextAnnotation[]): void {
  if (before === texts) return;
  pushHistory(snapshotEntry(before));
}

export function deleteSelected(): void {
  const id = ui.selectedId;
  if (id === null || ui.draft !== null) return;
  commit(texts.filter((t) => t.id !== id));
  ui = { selectedId: null, draft: null };
  emit();
}

export function newAnnotation(
  x: number,
  y: number,
  base: Pick<TextAnnotation, "color" | "size" | "bold" | "italic" | "strike">,
): TextAnnotation {
  return { id: newTextId(), x, y, text: "", ...base };
}
