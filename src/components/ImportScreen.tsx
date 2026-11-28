import { useRef, useState } from "react";
import { Settings } from "../types";
import { decodeShare, importShare } from "./shareState";

interface Props {
  settings: Settings;
  setImport: React.Dispatch<React.SetStateAction<boolean>>;
}

// NOTE: paste a share code / link, or upload a file saved from Export
export function ImportScreen({ settings, setImport }: Props) {
  const en = settings.language === "en";
  const [text, setText] = useState<string>("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  const run = async (input: string) => {
    const state = await decodeShare(input);
    if (state === undefined) {
      setError(
        en
          ? "Not a valid share code, link or file."
          : "不是有效的分享代码、链接或文件。",
      );
      return;
    }
    importShare(input);
  };

  return (
    <div
      className="fixed w-full h-full bg-ovr-darkened bg-opacity-80 z-50 flex
        font-jetbrains overflow-scroll"
      onClick={() => setImport(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setImport(false);
      }}
    >
      <div
        className="flex flex-col border-2 rounded-lg bg-block shadow-shadow
          shadow border-border hover:border-border-hover p-3 space-y-3 w-150
          max-w-[95vw] m-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <h4 className="text-base font-semibold">{en ? "Import" : "导入"}</h4>
          <button
            className="text-border-hover hover:text-text"
            onClick={() => setImport(false)}
          >
            ✕
          </button>
        </div>

        <hr className="border-dashed border-border" />

        <div className="text-sm opacity-80">
          {en
            ? "Paste a share code or link, or upload a file saved from Export. This replaces the current tabs."
            : "粘贴分享代码或链接，或上传从导出保存的文件。这会替换当前的标签页。"}
        </div>

        <textarea
          autoFocus
          rows={8}
          value={text}
          placeholder={en ? "Share code or link…" : "分享代码或链接…"}
          onChange={(e) => {
            setText(e.target.value);
            setError(undefined);
          }}
          className="bg-ovr font-jetbrains resize-none border-2 rounded-md px-2
            py-1 focus:outline-none text-sm border-border no-scrollbar
            break-all"
        ></textarea>

        {error !== undefined ? (
          <div className="text-sm text-format-bad-border">{error}</div>
        ) : (
          <></>
        )}

        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2 min-w-0">
            <input
              ref={fileRef}
              type="file"
              accept=".age,.json,.txt,application/json,text/plain"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file === undefined) return;
                setFileName(file.name);
                setError(undefined);
                run(await file.text());
              }}
            />
            <button
              className="bg-randomize hover:bg-randomize-hover
                active:bg-randomize-active rounded-md px-2 py-1 text-sm"
              onClick={() => fileRef.current?.click()}
            >
              {en ? "Upload file" : "上传文件"}
            </button>
            {fileName !== undefined ? (
              <span className="text-xs opacity-70 truncate">{fileName}</span>
            ) : (
              <></>
            )}
          </div>
          <button
            className="bg-clear-normal hover:bg-clear-hover active:bg-clear-active
              rounded-md px-2 py-1 text-sm disabled:opacity-50"
            disabled={!text.trim().length}
            onClick={() => run(text)}
          >
            {en ? "Import" : "导入"}
          </button>
        </div>
      </div>
    </div>
  );
}
