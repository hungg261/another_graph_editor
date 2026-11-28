import { useEffect, useRef, useState } from "react";
import { Settings, TestCases } from "../types";
import { ShareMode, buildShareCode, shareUrl } from "./shareState";

interface Props {
  settings: Settings;
  directed: boolean;
  tabs: number[];
  testCases: TestCases;
}

/* NOTE: Share (graph only), a ▾ menu for the full-session link, and Import.
 * Lives in the corner bar.
 */
export function ShareButtons({
  settings,
  directed,
  tabs,
  testCases,
}: Props) {
  const en = settings.language === "en";
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [copied, setCopied] = useState<ShareMode | undefined>(undefined);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [menuOpen]);

  const share = async (mode: ShareMode) => {
    const url = shareUrl(
      await buildShareCode(mode, directed, tabs, testCases, settings),
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopied(mode);
      setTimeout(() => setCopied(undefined), 1500);
    } catch {
      window.prompt("URL", url);
    }
  };

  const btn = `flex items-center h-7 px-2 border-2 border-border bg-block
    hover:border-border-hover`;

  const item = (mode: ShareMode, title: string, desc: string) => (
    <button
      className="w-full text-left px-2 py-1 rounded-md hover:bg-clear-hover"
      onClick={() => share(mode)}
    >
      <div className="text-sm">
        {copied === mode ? (en ? "Copied!" : "已复制!") : title}
      </div>
      <div className="text-xs opacity-70">{desc}</div>
    </button>
  );

  return (
    <>
      <div ref={ref} className="relative flex">
        {menuOpen ? (
          <div
            className="absolute bottom-full mb-2 left-0 w-72 max-w-[90vw] z-30
              border-2 border-border-hover rounded-lg bg-block shadow
              shadow-shadow p-1 space-y-1"
          >
            {item(
              "graph",
              en ? "Copy link: graph only" : "复制链接：仅图",
              en ? "Just the input text of every tab." : "仅各标签页的输入文本。",
            )}
            {item(
              "session",
              en
                ? "Copy link: graph + algorithms + drawing"
                : "复制链接：图 + 算法 + 绘制",
              en
                ? "Also enabled algorithms, node positions, paint, marks and pen strokes, so you can keep working."
                : "同时包含已启用的算法、节点位置、涂色、标记和笔迹，可继续编辑。",
            )}
          </div>
        ) : (
          <></>
        )}
        <button
          className={`${btn} rounded-l-md`}
          title={
            en
              ? "Copy a link that reopens these inputs"
              : "复制可恢复当前输入的链接"
          }
          onClick={() => share("graph")}
        >
          {copied === "graph"
            ? en
              ? "Copied!"
              : "已复制!"
            : en
              ? "Share"
              : "分享"}
        </button>
        <button
          className={`${btn} rounded-r-md border-l-0 px-1 ${
            menuOpen ? "border-border-hover" : ""
          }`}
          title={en ? "More share options" : "更多分享选项"}
          onClick={() => setMenuOpen((o) => !o)}
        >
          ▾
        </button>
      </div>
    </>
  );
}
