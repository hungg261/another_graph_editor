import { useEffect, useState } from "react";
import { Settings, TestCases } from "../types";
import {
  ExportFormat,
  ExportIndexing,
  ExportOptions,
  exportGraphs,
} from "./exportGraph";
import {
  ShareMode,
  buildShareCode,
  downloadText,
  shareFileText,
} from "./shareState";

interface Props {
  settings: Settings;
  setExport: React.Dispatch<React.SetStateAction<boolean>>;
  testCases: TestCases;
  directed: boolean;
  tabs: number[];
  currentId: number;
}

// NOTE: "code" is the share code (see shareState), not a problem format
type View = ExportFormat | "code";

const FORMATS: { id: View; en: string; cn: string }[] = [
  { id: "edges", en: "Edge list", cn: "边列表" },
  { id: "adjList", en: "Adj. list", cn: "邻接表" },
  { id: "matrix", en: "Matrix", cn: "邻接矩阵" },
  { id: "parent", en: "Parent array", cn: "父节点数组" },
  { id: "dot", en: "DOT", cn: "DOT" },
  { id: "code", en: "Share code", cn: "分享代码" },
];

const SHARE_MODES: { id: ShareMode; en: string; cn: string }[] = [
  { id: "graph", en: "graph only", cn: "仅图" },
  { id: "session", en: "graph + algorithms + drawing", cn: "图 + 算法 + 绘制" },
];

function loadFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveFlag(key: string, v: string): void {
  try {
    localStorage.setItem(key, v);
  } catch {
    // NOTE: storage may be unavailable
  }
}

const INDEXINGS: { id: ExportIndexing; en: string; cn: string }[] = [
  { id: "keep", en: "keep", cn: "保持" },
  { id: 0, en: "0-indexed", cn: "0-索引" },
  { id: 1, en: "1-indexed", cn: "1-索引" },
];

function loadOptions(): ExportOptions {
  const fallback: ExportOptions = {
    format: "edges",
    indexing: "keep",
    weights: true,
    multiTest: false,
    nodeWeights: true,
  };
  try {
    const raw = localStorage.getItem("exportOptions");
    if (raw !== null) return { ...fallback, ...JSON.parse(raw) };
  } catch {
    // NOTE: ignore broken storage
  }
  return fallback;
}

function Segmented<T extends string | number>({
  items,
  value,
  onChange,
  lang,
}: {
  items: { id: T; en: string; cn: string }[];
  value: T;
  onChange: (v: T) => void;
  lang: "en" | "cn";
}) {
  return (
    <div className="flex flex-wrap gap-1 text-sm">
      {items.map((it) => (
        <button
          key={String(it.id)}
          className={`px-2 rounded-md ${
            value === it.id
              ? "bg-clear-hover"
              : "bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover hover:bg-opacity-50"
          }`}
          onClick={() => onChange(it.id)}
        >
          {it[lang]}
        </button>
      ))}
    </div>
  );
}

export function ExportScreen({
  settings,
  setExport,
  testCases,
  directed,
  tabs,
  currentId,
}: Props) {
  const [opt, setOpt] = useState<ExportOptions>(loadOptions);
  const [copied, setCopied] = useState<boolean>(false);
  const [codeView, setCodeView] = useState<boolean>(
    () => loadFlag("exportCodeView") === "true",
  );
  const [shareMode, setShareMode] = useState<ShareMode>(() =>
    loadFlag("exportShareMode") === "session" ? "session" : "graph",
  );
  const [code, setCode] = useState<string>("");
  const en = settings.language === "en";
  const lang = settings.language;

  const update = (patch: Partial<ExportOptions>) => {
    setOpt((o) => {
      const next = { ...o, ...patch };
      try {
        localStorage.setItem("exportOptions", JSON.stringify(next));
      } catch {
        // NOTE: storage may be unavailable
      }
      return next;
    });
  };

  const order = opt.multiTest ? tabs : [currentId];
  const exported = exportGraphs(testCases, directed, opt, order);
  const text = codeView ? code : exported.text;
  const error = codeView ? undefined : exported.error;

  useEffect(() => {
    if (!codeView) return;
    let alive = true;
    buildShareCode(shareMode, directed, tabs, testCases, settings).then(
      (c) => alive && setCode(c),
    );
    return () => {
      alive = false;
    };
  }, [codeView, shareMode, directed, tabs, testCases, settings]);

  const check = (
    label: string,
    checked: boolean,
    onChange: (v: boolean) => void,
  ) => (
    <label className="flex items-center space-x-2 text-sm cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <div
      className="fixed w-full h-full bg-ovr-darkened bg-opacity-80 z-50 flex
        font-jetbrains overflow-scroll"
      onClick={() => setExport(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setExport(false);
      }}
    >
      <div
        className="flex flex-col border-2 rounded-lg bg-block shadow-shadow
          shadow border-border hover:border-border-hover p-3 space-y-3 w-150
          max-w-[95vw] m-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <h4 className="text-base font-semibold">
            {en ? "Export Input" : "导出输入"}
          </h4>
          <button
            className="text-border-hover hover:text-text"
            onClick={() => setExport(false)}
          >
            ✕
          </button>
        </div>

        <hr className="border-dashed border-border" />

        <Segmented
          items={FORMATS}
          value={codeView ? "code" : opt.format}
          onChange={(v) => {
            setCodeView(v === "code");
            saveFlag("exportCodeView", String(v === "code"));
            if (v !== "code") update({ format: v });
          }}
          lang={lang}
        />
        {codeView ? (
          <>
            <Segmented
              items={SHARE_MODES}
              value={shareMode}
              onChange={(m) => {
                setShareMode(m);
                saveFlag("exportShareMode", m);
              }}
              lang={lang}
            />
            <div className="text-xs opacity-70">
              {en
                ? "Paste it into Import, or download it as a file and upload it there."
                : "粘贴到导入中，或下载为文件后在导入中上传。"}
            </div>
          </>
        ) : (
          <Segmented
            items={INDEXINGS}
            value={opt.indexing}
            onChange={(indexing) => update({ indexing })}
            lang={lang}
          />
        )}
        <div className={codeView ? "hidden" : "flex space-x-4"}>
          {check(en ? "weights" : "边权", opt.weights, (weights) =>
            update({ weights }),
          )}
          {check(
            en ? "node weights" : "点权",
            opt.nodeWeights !== false,
            (nodeWeights) => update({ nodeWeights }),
          )}
          {check(
            en ? "all testcases (t first)" : "所有测试用例（首行 t）",
            opt.multiTest,
            (multiTest) => update({ multiTest }),
          )}
        </div>

        {error !== undefined ? (
          <div className="text-sm text-format-bad-border">ERROR: {error}</div>
        ) : (
          <></>
        )}

        <textarea
          readOnly
          wrap={codeView ? "soft" : "off"}
          rows={12}
          value={text}
          className={`bg-ovr font-jetbrains resize-none border-2 rounded-md px-2
            py-1 focus:outline-none text-sm border-border no-scrollbar ${
              codeView ? "break-all" : ""
            }`}
        ></textarea>

        <div className="flex justify-end space-x-2">
          {codeView ? (
            <button
              className="bg-randomize hover:bg-randomize-hover
                active:bg-randomize-active rounded-md px-2 py-1 text-sm"
              onClick={() =>
                downloadText(
                  "graph" + Date.now() + ".age",
                  shareFileText(shareMode, directed, tabs, testCases, settings),
                  "application/json",
                )
              }
            >
              {en ? "Download file" : "下载文件"}
            </button>
          ) : (
            <></>
          )}
          <button
            className="bg-clear-normal hover:bg-clear-hover active:bg-clear-active
              rounded-md px-2 py-1 text-sm disabled:opacity-50"
            disabled={error !== undefined}
            onClick={() => {
              navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? (en ? "Copied!" : "已复制!") : en ? "Copy" : "复制"}
          </button>
        </div>
      </div>
    </div>
  );
}
