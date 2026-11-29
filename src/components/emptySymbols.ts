import { useSyncExternalStore } from "react";

/* NOTE: <<- Summary ->>
 * The "empty symbol" of each input box: a token that means "nothing here".
 * - matrix: a cell with this token is "no edge" (any integer, 0 included, is
 *   an edge of that weight)
 * - weight: a node weight with this token means "no weight"
 * - label: a node label with this token means "no label"
 *
 * One value shared by all tabs, kept in localStorage and carried by share
 * links. A symbol is 1..8 characters without whitespace.
 */

export interface EmptySymbols {
  matrix: string;
  weight: string;
  label: string;
}

export const DEFAULT_EMPTY: EmptySymbols = {
  matrix: "_",
  weight: "_",
  label: "_",
};

// NOTE: what links made before this setting existed meant (0 = no edge)
export const LEGACY_EMPTY: EmptySymbols = { ...DEFAULT_EMPTY, matrix: "0" };

const KEY = "emptySymbols";
const MAX_LENGTH = 8;

export function isValidSymbol(s: unknown): s is string {
  return (
    typeof s === "string" &&
    s.length >= 1 &&
    s.length <= MAX_LENGTH &&
    !/\s/.test(s)
  );
}

// NOTE: untrusted input (storage, share links): keep valid fields only
export function sanitizeEmpty(raw: unknown, fallback: EmptySymbols): EmptySymbols {
  const r = (raw ?? {}) as Partial<Record<keyof EmptySymbols, unknown>>;
  const pick = (k: keyof EmptySymbols) =>
    isValidSymbol(r[k]) ? (r[k] as string) : fallback[k];
  return { matrix: pick("matrix"), weight: pick("weight"), label: pick("label") };
}

function load(): EmptySymbols {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) return sanitizeEmpty(JSON.parse(raw), DEFAULT_EMPTY);
  } catch {
    // NOTE: storage unavailable or corrupt: use the defaults
  }
  return DEFAULT_EMPTY;
}

let current: EmptySymbols = load();
const listeners = new Set<() => void>();

export function getEmptySymbols(): EmptySymbols {
  return current;
}

/* `persist: false` is for a shared link: it applies to this page only and
 * leaves the viewer's own saved symbols alone.
 */
export function setEmptySymbols(
  patch: Partial<EmptySymbols>,
  persist = true,
): void {
  const next = sanitizeEmpty({ ...current, ...patch }, current);
  if (
    next.matrix === current.matrix &&
    next.weight === current.weight &&
    next.label === current.label
  ) {
    return;
  }
  current = next;
  if (persist) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // NOTE: not saved, still applied
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useEmptySymbols(): EmptySymbols {
  return useSyncExternalStore(subscribe, getEmptySymbols);
}
