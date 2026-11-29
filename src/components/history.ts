/* NOTE: <<- Summary ->>
 * App-level undo / redo. Every undoable action pushes an entry; applying an
 * entry performs it and returns the entry that reverses it, so undo and redo
 * share one mechanism (undo pops from `past` and pushes the inverse to
 * `future`, redo does the opposite). Pushing a new action clears `future`.
 *
 * Entries that hold a full bitmap are flagged `heavy` and are capped
 * separately so the pen layer cannot eat the memory.
 */

export interface HistoryEntry {
  apply: () => HistoryEntry;
  heavy?: boolean;
}

/* NOTE: two entries that undo / redo as one step */
export function combineEntries(a: HistoryEntry, b: HistoryEntry): HistoryEntry {
  return {
    heavy: a.heavy === true || b.heavy === true,
    apply: () => combineEntries(a.apply(), b.apply()),
  };
}

const MAX_ENTRIES = 50;
const MAX_HEAVY = 10;

let past: HistoryEntry[] = [];
let future: HistoryEntry[] = [];
let version = 0;
const listeners = new Set<() => void>();

function emit(): void {
  version++;
  listeners.forEach((fn) => fn());
}

function trim(): void {
  while (past.length > MAX_ENTRIES) past.shift();
  let heavy = past.filter((e) => e.heavy).length;
  while (heavy > MAX_HEAVY) {
    const idx = past.findIndex((e) => e.heavy);
    past.splice(idx, 1);
    heavy--;
  }
}

export function pushHistory(entry: HistoryEntry): void {
  past.push(entry);
  future = [];
  trim();
  emit();
}

/* NOTE: take back an entry that was just pushed (a cancelled action leaves no
 * step behind); does nothing if something else was pushed after it */
export function discardHistory(entry: HistoryEntry): void {
  if (past[past.length - 1] !== entry) return;
  past.pop();
  emit();
}

export function undo(): void {
  const entry = past.pop();
  if (entry === undefined) return;
  future.push(entry.apply());
  emit();
}

export function redo(): void {
  const entry = future.pop();
  if (entry === undefined) return;
  past.push(entry.apply());
  trim();
  emit();
}

/* NOTE: forget everything (used by tests) */
export function resetHistory(): void {
  past = [];
  future = [];
  emit();
}

export const canUndo = (): boolean => past.length > 0;
export const canRedo = (): boolean => future.length > 0;

export function subscribeHistory(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const getHistoryVersion = (): number => version;
