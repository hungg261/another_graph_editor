import { useEffect, useRef } from "react";
import { Settings } from "../types";
import { redo, undo } from "./history";

/* NOTE: <<- Summary ->>
 * One global keydown listener for every keyboard shortcut (see
 * ShortcutsScreen for the list shown to the user).
 *
 * - Ctrl/Cmd+Z, Ctrl+Y, Ctrl+Shift+Z: undo / redo. Left alone while a text
 *   box has focus, so the browser's own text undo keeps working there.
 * - Ctrl/Cmd+/: shortcuts list.
 * - Ctrl/Cmd+K: jump to the algorithm search.
 * - Alt/Option+1..4: Move / Paint / Pen / Eraser.
 *
 * Everything except undo / redo uses a modifier no text box needs, so it also
 * works while typing. Alt+digit is matched on `e.code`,
 * since Option+digit types a symbol on macOS. Letters are matched by what
 * they type, so QWERTZ / AZERTY keep their own Z, Y and K.
 */

const TOOLS: Settings["drawMode"][] = ["move", "node", "pen", "erase"];
const TOOL_CODES = ["Digit1", "Digit2", "Digit3", "Digit4"];

export const isTyping = (): boolean => {
  const el = document.activeElement;
  return (
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLInputElement ||
    (el instanceof HTMLElement && el.isContentEditable)
  );
};

export function useShortcuts(
  setSettings: React.Dispatch<React.SetStateAction<Settings>>,
  toggleShortcuts: () => void,
): void {
  // NOTE: the listener is installed once and always calls the latest toggle
  const toggleRef = useRef(toggleShortcuts);
  toggleRef.current = toggleShortcuts;

  useEffect(() => {
    const focusSearch = () => {
      // NOTE: the right column is unmounted while the canvas is expanded
      setSettings((s) => ({ ...s, settingsFormat: "algos", expandedCanvas: false }));
      try {
        localStorage.setItem("settingsFormat", "algos");
      } catch {
        // NOTE: storage can be blocked; the tab still switches
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const el = document.getElementById(
            "algoSearch",
          ) as HTMLInputElement | null;
          if (el === null) return;
          el.focus();
          el.select();
          el.scrollIntoView({ block: "nearest" });
        }),
      );
    };

    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      // NOTE: a letter is matched by what it types; the physical key is only
      // a fallback when the layout gives no Latin letter (e.g. an IME)
      const letter = (l: string, code: string) =>
        key === l || (!/^[a-z]$/.test(key) && e.code === code);

      if (e.altKey && !mod && !e.shiftKey) {
        const idx = TOOL_CODES.indexOf(e.code);
        if (idx >= 0) {
          e.preventDefault();
          setSettings((s) => ({ ...s, drawMode: TOOLS[idx] }));
        }
        return;
      }

      if (!mod || e.altKey) return;

      if (key === "/" || e.code === "Slash") {
        e.preventDefault();
        toggleRef.current();
      } else if (letter("k", "KeyK")) {
        e.preventDefault();
        focusSearch();
      } else if (letter("z", "KeyZ")) {
        if (isTyping()) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (letter("y", "KeyY")) {
        if (isTyping()) return;
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSettings]);
}
