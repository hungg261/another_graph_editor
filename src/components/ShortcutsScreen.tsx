import { useEffect } from "react";

interface Props {
  close: () => void;
}

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

// NOTE: "Ctrl" / "Alt" are written for Windows / Linux and shown as ⌘ / ⌥ on Mac
const keyLabel = (k: string): string =>
  isMac ? k.replace("Ctrl", "⌘").replace("Alt", "⌥") : k;

interface Row {
  keys: string[][]; // alternatives, each a combination
  label: string;
}

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Tools",
    rows: [
      {
        keys: [["V"], ["Alt", "1"]],
        label: "Move (drag nodes, pan)",
      },
      { keys: [["B"], ["Alt", "2"]], label: "Paint" },
      { keys: [["P"], ["Alt", "3"]], label: "Pen" },
      { keys: [["E"], ["Alt", "4"]], label: "Eraser" },
      { keys: [["T"], ["Alt", "5"]], label: "Text" },
    ],
  },
  {
    title: "Text (while typing a text block)",
    rows: [
      { keys: [["Ctrl", "B"]], label: "Bold" },
      { keys: [["Ctrl", "I"]], label: "Italic" },
      { keys: [["Ctrl", "Shift", "X"]], label: "Strikethrough" },
      { keys: [["Ctrl", "Enter"], ["Esc"]], label: "Finish" },
      { keys: [["Delete"]], label: "Delete the selected text block" },
    ],
  },
  {
    title: "Edit",
    rows: [
      { keys: [["Ctrl", "Z"]], label: "Undo" },
      {
        keys: [
          ["Ctrl", "Y"],
          ["Ctrl", "Shift", "Z"],
        ],
        label: "Redo",
      },
    ],
  },
  {
    title: "Testcases",
    rows: [
      { keys: [["Ctrl", "Click"]], label: "Select several testcases" },
      { keys: [["Shift", "Click"]], label: "Select a range of testcases" },
      { keys: [["Esc"]], label: "Leave selecting" },
    ],
  },
  {
    title: "Smart paste (right after pasting a contest input)",
    rows: [
      { keys: [["Enter"]], label: "Apply the suggestion" },
      { keys: [["Esc"]], label: "Dismiss it" },
    ],
  },
  {
    title: "General",
    rows: [
      { keys: [["Ctrl", "K"]], label: "Search algorithms" },
      { keys: [["Ctrl", "/"]], label: "Show / hide this list" },
      { keys: [["Esc"]], label: "Close a dialog" },
    ],
  },
];

export function ShortcutsScreen({ close }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const combo = (keys: string[]) => (
    <span className="inline-flex items-center gap-1">
      {keys.map((k, i) => (
        <kbd
          key={i}
          className="border-2 border-border rounded-md px-1.5 text-xs bg-ovr
            font-semibold"
        >
          {keyLabel(k)}
        </kbd>
      ))}
    </span>
  );

  return (
    <div
      className="fixed inset-0 bg-ovr-darkened bg-opacity-80 z-[100] flex
        font-jetbrains overflow-auto p-2"
      onClick={close}
    >
      <div
        className="flex flex-col border-2 rounded-lg bg-block shadow-shadow
          shadow border-border hover:border-border-hover p-3 space-y-3 w-100
          max-w-[95vw] m-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <h4 className="text-base font-semibold">Keyboard shortcuts</h4>
          <button
            className="text-border-hover hover:text-text"
            onClick={close}
            title="Esc"
          >
            ✕
          </button>
        </div>

        <hr className="border-dashed border-border" />

        {SECTIONS.map((section) => (
          <div key={section.title} className="flex flex-col space-y-2">
            <div
              className="text-sm font-bold uppercase tracking-wide px-2 py-0.5
                rounded-md bg-clear-hover"
            >
              {section.title}
            </div>
            {section.rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center gap-2 text-sm px-2"
              >
                <span className="whitespace-nowrap">{row.label}</span>
                {/* NOTE: dashed leader line from the action to its keys */}
                <span
                  aria-hidden
                  className="flex-1 min-w-4 border-b-2 border-dashed
                    border-border"
                ></span>
                <span
                  className="flex flex-wrap justify-end items-center gap-x-2
                    gap-y-1"
                >
                  {row.keys.map((keys, i) => (
                    <span key={i} className="inline-flex items-center gap-2">
                      {i > 0 ? <span className="opacity-60">or</span> : <></>}
                      {combo(keys)}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}

        <div className="text-xs font-light opacity-70">
          Undo / redo are left to the browser while you type in a text box.
        </div>
      </div>
    </div>
  );
}
