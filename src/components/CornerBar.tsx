import { useEffect, useRef, useState } from "react";
import { Settings } from "../types";

interface Props {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  extra?: React.ReactNode;
}

// NOTE: compact language toggle + GitHub link in the bottom-left corner
export function CornerBar({ settings, setSettings, extra }: Props) {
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
            border-2 border-border-hover rounded-lg bg-block shadow shadow-shadow
            px-3 py-2 text-xs space-y-2"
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
        <img
          width={16}
          src={
            settings.darkMode
              ? "github-mark/github-mark-white.svg"
              : "github-mark/github-mark.svg"
          }
          alt="GitHub"
        />
      </a>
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
