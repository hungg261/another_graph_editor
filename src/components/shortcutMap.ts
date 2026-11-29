import type { Settings } from "../types";

/* NOTE: <<- Summary ->>
 * Pure key -> action mapping used by useShortcuts (kept free of DOM access so
 * it can be tested). See ShortcutsScreen for the list shown to the user.
 *
 * - Alt/Option+1..5: Move / Paint / Pen / Eraser / Text, also while typing.
 *   Matched on `code`, since Option+digit types a symbol on macOS.
 * - V / B / P / E / T: the same tools, with no modifier and not while typing
 *   or while a dialog is open.
 * - Ctrl/Cmd+/, K, Z, Y, Shift+Z: shortcuts list, search, undo, redo (undo
 *   and redo are left to the browser while a text box has focus).
 * Letters are matched by what they type, so QWERTZ / AZERTY keep their own
 * Z, Y and K; the physical key is only a fallback when the layout gives no
 * Latin letter (e.g. an IME).
 */

export type DrawMode = Settings["drawMode"];

export const TOOLS: DrawMode[] = ["move", "node", "pen", "erase", "text"];
export const TOOL_CODES = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"];

const TOOL_LETTERS: Record<string, DrawMode> = {
  v: "move",
  b: "node",
  p: "pen",
  e: "erase",
  t: "text",
};

export type ShortcutAction =
  | { type: "tool"; tool: DrawMode }
  | { type: "shortcuts" }
  | { type: "search" }
  | { type: "undo" }
  | { type: "redo" };

export interface KeyInfo {
  key: string;
  code: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  typing: boolean; // a text box has focus
  modalOpen?: boolean;
}

export function resolveShortcut(k: KeyInfo): ShortcutAction | null {
  const mod = k.ctrl || k.meta;
  const key = k.key.toLowerCase();
  const letter = (l: string, code: string) =>
    key === l || (!/^[a-z]$/.test(key) && k.code === code);

  if (k.alt && !mod && !k.shift) {
    const idx = TOOL_CODES.indexOf(k.code);
    return idx >= 0 ? { type: "tool", tool: TOOLS[idx] } : null;
  }

  if (!mod && !k.alt && !k.shift) {
    if (k.typing || k.modalOpen) return null;
    const tool = TOOL_LETTERS[key];
    if (tool !== undefined) return { type: "tool", tool };
    const byCode: Record<string, DrawMode> = {
      KeyV: "move",
      KeyB: "node",
      KeyP: "pen",
      KeyE: "erase",
      KeyT: "text",
    };
    if (!/^[a-z]$/.test(key) && byCode[k.code] !== undefined) {
      return { type: "tool", tool: byCode[k.code] };
    }
    return null;
  }

  if (!mod || k.alt) return null;

  if (key === "/" || k.code === "Slash") return { type: "shortcuts" };
  if (letter("k", "KeyK")) return { type: "search" };
  if (letter("z", "KeyZ")) {
    if (k.typing) return null;
    return { type: k.shift ? "redo" : "undo" };
  }
  if (letter("y", "KeyY")) {
    if (k.typing) return null;
    return { type: "redo" };
  }
  return null;
}
