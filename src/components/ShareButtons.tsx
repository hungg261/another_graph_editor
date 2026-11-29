import { useEffect, useRef, useState } from "react";
import { Settings, TestCases } from "../types";
import { buildShareCode, shareUrl } from "./shareState";
import { ShareParts, loadShareParts, partsToList } from "./shareParts";
import { ShareOptions } from "./ShareOptions";

interface Props {
  settings: Settings;
  directed: boolean;
  tabs: number[];
  testCases: TestCases;
}

/* NOTE: Share copies a link with the parts picked in the ▾ menu (the graph
 * only, at first). Lives in the corner bar.
 */
export function ShareButtons({ settings, directed, tabs, testCases }: Props) {
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [parts, setParts] = useState<ShareParts>(loadShareParts);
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

  const share = async () => {
    const url = shareUrl(
      await buildShareCode(parts, directed, tabs, testCases, settings),
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("URL", url);
    }
  };

  const btn = `flex items-center h-7 px-2 border-2 border-border bg-block
    hover:border-border-hover`;

  const extras = partsToList(parts).length;

  return (
    <>
      <div ref={ref} className="relative flex">
        {menuOpen ? (
          <div
            className="absolute bottom-full mb-2 left-0 w-80 max-w-[90vw] z-30
              border-2 border-border-hover rounded-lg bg-block shadow
              shadow-shadow p-1 space-y-1"
          >
            <ShareOptions parts={parts} onChange={setParts} />
            <button
              className="w-full text-left px-2 py-1 rounded-md bg-clear-normal
                hover:bg-clear-hover text-sm"
              onClick={share}
            >
              {copied ? "Copied!" : "Copy link"}
            </button>
          </div>
        ) : (
          <></>
        )}
        <button
          className={`${btn} rounded-l-md`}
          title={
            extras === 0
              ? "Copy a link that reopens these inputs"
              : `Copy a link with the graph and ${extras} more part${extras === 1 ? "" : "s"} (change in ▾)`
          }
          onClick={share}
        >
          {copied ? "Copied!" : "Share"}
        </button>
        <button
          className={`${btn} rounded-r-md border-l-0 px-1 ${
            menuOpen ? "border-border-hover" : "" }`}
          title="More share options"
          onClick={() => setMenuOpen((o) => !o)}
        >
          ▾
        </button>
      </div>
    </>
  );
}
