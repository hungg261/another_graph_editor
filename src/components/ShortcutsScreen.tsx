import { useEffect } from "react";
import { Settings } from "../types";

interface Props {
  settings: Settings;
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
  en: string;
  cn: string;
}

const SECTIONS: { en: string; cn: string; rows: Row[] }[] = [
  {
    en: "Tools",
    cn: "工具",
    rows: [
      { keys: [["Alt", "1"]], en: "Move (drag nodes, pan)", cn: "移动（拖动点、平移）" },
      { keys: [["Alt", "2"]], en: "Paint", cn: "涂色" },
      { keys: [["Alt", "3"]], en: "Pen", cn: "画笔" },
      { keys: [["Alt", "4"]], en: "Eraser", cn: "橡皮擦" },
    ],
  },
  {
    en: "Edit",
    cn: "编辑",
    rows: [
      { keys: [["Ctrl", "Z"]], en: "Undo", cn: "撤销" },
      {
        keys: [["Ctrl", "Y"], ["Ctrl", "Shift", "Z"]],
        en: "Redo",
        cn: "重做",
      },
    ],
  },
  {
    en: "General",
    cn: "通用",
    rows: [
      { keys: [["Ctrl", "K"]], en: "Search algorithms", cn: "搜索算法" },
      { keys: [["Ctrl", "/"]], en: "Show / hide this list", cn: "显示 / 隐藏此列表" },
      { keys: [["Esc"]], en: "Close a dialog", cn: "关闭对话框" },
    ],
  },
];

export function ShortcutsScreen({ settings, close }: Props) {
  const en = settings.language === "en";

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
          <h4 className="text-base font-semibold">
            {en ? "Keyboard shortcuts" : "键盘快捷键"}
          </h4>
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
          <div key={section.en} className="flex flex-col space-y-2">
            <div
              className="text-sm font-bold uppercase tracking-wide px-2 py-0.5
                rounded-md bg-clear-hover"
            >
              {en ? section.en : section.cn}
            </div>
            {section.rows.map((row) => (
              <div
                key={row.en}
                className="flex items-center gap-2 text-sm px-2"
              >
                <span className="whitespace-nowrap">{en ? row.en : row.cn}</span>
                {/* NOTE: dashed leader line from the action to its keys */}
                <span
                  aria-hidden
                  className="flex-1 min-w-4 border-b-2 border-dashed
                    border-border"
                ></span>
                <span className="flex flex-wrap justify-end items-center gap-x-2 gap-y-1">
                  {row.keys.map((keys, i) => (
                    <span key={i} className="inline-flex items-center gap-2">
                      {i > 0 ? (
                        <span className="opacity-60">{en ? "or" : "或"}</span>
                      ) : (
                        <></>
                      )}
                      {combo(keys)}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}

        <div className="text-xs font-light opacity-70">
          {en
            ? "Undo / redo are left to the browser while you type in a text box."
            : "在文本框中输入时，撤销 / 重做由浏览器处理。"}
        </div>
      </div>
    </div>
  );
}
