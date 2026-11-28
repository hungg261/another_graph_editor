import { useEffect, useRef, useState } from "react";
import { Settings } from "../types";

interface Props {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  extra?: React.ReactNode;
  onShortcuts?: () => void;
}

// NOTE: compact language toggle + GitHub link in the bottom-left corner
export function CornerBar({
  settings,
  setSettings,
  extra,
  onShortcuts,
}: Props) {
  const en = settings.language === "en";
  const [creditsOpen, setCreditsOpen] = useState<boolean>(false);
  const barRef = useRef<HTMLDivElement>(null);

  // NOTE: close the credits popover on Esc or a click outside the bar
  useEffect(() => {
    if (!creditsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCreditsOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setCreditsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [creditsOpen]);

  const link = (href: string, text: string) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-selected hover:underline"
    >
      {text}
    </a>
  );

  const toggleLanguage = () => {
    const next = settings.language === "en" ? "cn" : "en";
    setSettings((s) => ({ ...s, language: next }));
    localStorage.setItem("language", next);
  };

  return (
    <div
      ref={barRef}
      className={`relative lg:fixed lg:bottom-2 lg:left-2 flex justify-center
        lg:justify-start space-x-2 z-20 font-jetbrains text-sm
        transition-opacity my-3 lg:my-0 ${
          creditsOpen ? "opacity-100" : "opacity-70 hover:opacity-100"
        }`}
    >
      {creditsOpen ? (
        <div
          className="absolute bottom-full mb-2 left-0 w-80 max-w-[90vw] z-30
            max-h-[70vh] overflow-y-auto border-2 border-border-hover
            rounded-lg bg-block shadow shadow-shadow px-3 py-2 text-xs
            space-y-2"
        >
          <div className="font-semibold text-sm">
            {en ? "Credits" : "致谢"}
          </div>
          <p>
            {en ? "Fork of " : "本项目 fork 自 "}
            {link(
              "https://github.com/anAcc22/another_graph_editor",
              "anAcc22/another_graph_editor",
            )}
            {en
              ? " by anAcc22 (nyavim), MIT License. All credit for the original editor goes to its author."
              : "，原作者 anAcc22（nyavim），MIT 许可证。原编辑器的功劳全部归原作者。"}
          </p>
          <p>
            {en ? "This fork: " : "本 fork："}
            {link(
              "https://github.com/hungg261/another_graph_editor",
              "hungg261/another_graph_editor",
            )}
            {en
              ? ", a personal version with extra algorithms and CP tools."
              : "，个人版本，增加了算法和竞赛工具。"}
          </p>
          <p>
            {en ? "Inspired by " : "灵感来自 "}
            {link(
              "https://csacademy.com/app/graph_editor/",
              en ? "CS Academy's graph editor" : "CS Academy 图形编辑器",
            )}
            {en ? "." : "。"}
          </p>
        </div>
      ) : (
        <></>
      )}
      <button
        className="flex items-center h-7 px-2 border-2 border-border rounded-md
          bg-block hover:border-border-hover"
        title={settings.language === "en" ? "切换到中文" : "Switch to English"}
        onClick={toggleLanguage}
      >
        <span
          className={settings.language === "en" ? "text-selected" : "text-text"}
        >
          EN
        </span>
        <span className="mx-1">·</span>
        <span
          className={settings.language === "cn" ? "text-selected" : "text-text"}
        >
          中
        </span>
      </button>
      <a
        className="flex items-center justify-center h-7 w-7 border-2 border-border
          rounded-md bg-block hover:border-border-hover"
        href="https://github.com/hungg261/another_graph_editor"
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub"
      >
        {/* NOTE: currentColor follows the theme's text color, so the mark
            stays visible in both light and dark */}
        <svg
          width={16}
          height={16}
          viewBox="0 0 98 96"
          xmlns="http://www.w3.org/2000/svg"
          className="fill-current text-text"
          aria-label="GitHub"
          role="img"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z"
          />
        </svg>
      </a>
      {onShortcuts !== undefined ? (
        <button
          className="flex items-center justify-center h-7 w-7 border-2
            border-border rounded-md bg-block hover:border-border-hover"
          title={en ? "Keyboard shortcuts (Ctrl+/)" : "键盘快捷键 (Ctrl+/)"}
          aria-label={en ? "Keyboard shortcuts" : "键盘快捷键"}
          onClick={onShortcuts}
        >
          <svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="stroke-text"
          >
            <rect
              x="2"
              y="4"
              width="20"
              height="16"
              rx="2"
              strokeWidth="2"
            />
            <path
              d="M6 8h.001M10 8h.001M14 8h.001M18 8h.001M8 12h.001M12 12h.001M16 12h.001M7 16h10"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ) : (
        <></>
      )}
      {extra}
      <button
        className={`flex items-center h-7 px-2 border-2 rounded-md bg-block
          hover:border-border-hover ${
            creditsOpen ? "border-border-hover" : "border-border"
          }`}
        title={en ? "Credits" : "致谢"}
        onClick={() => setCreditsOpen((o) => !o)}
      >
        {en ? "Credits" : "致谢"}
      </button>
    </div>
  );
}
