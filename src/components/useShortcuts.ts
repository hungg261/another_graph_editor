import { useEffect, useRef } from "react";
import { Settings } from "../types";
import { redo, undo } from "./history";
import { resolveShortcut } from "./shortcutMap";

/* NOTE: <<- Summary ->>
 * One global keydown listener for every keyboard shortcut (see
 * ShortcutsScreen for the list shown to the user).
 *
 * - Ctrl/Cmd+Z, Ctrl+Y, Ctrl+Shift+Z: undo / redo. Left alone while a text
 *   box has focus, so the browser's own text undo keeps working there.
 * - Ctrl/Cmd+/: shortcuts list.
 * - Ctrl/Cmd+K: jump to the algorithm search.
 * - Alt/Option+1..5, or V / B / P / E / T: Move / Paint / Pen / Eraser / Text.
 *
 * Everything except undo / redo uses a modifier no text box needs, so it also
 * works while typing. Alt+digit is matched on `e.code`,
 * since Option+digit types a symbol on macOS. Letters are matched by what
 * they type, so QWERTZ / AZERTY keep their own Z, Y and K.
 */

export const isTyping = (): boolean => {
  const el = document.activeElement;
  return (
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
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
      const modal = document.getElementById("modal-root");
      const action = resolveShortcut({
        key: e.key,
        code: e.code,
        ctrl: e.ctrlKey,
        meta: e.metaKey,
        alt: e.altKey,
        shift: e.shiftKey,
        typing: isTyping(),
        modalOpen: modal !== null && modal.childElementCount > 0,
      });
      if (action === null) return;
      e.preventDefault();
      switch (action.type) {
        case "tool":
          setSettings((s) => ({ ...s, drawMode: action.tool }));
          break;
        case "shortcuts":
          toggleRef.current();
          break;
        case "search":
          focusSearch();
          break;
        case "undo":
          undo();
          break;
        case "redo":
          redo();
          break;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSettings]);
}
