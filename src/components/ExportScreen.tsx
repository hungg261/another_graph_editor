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

const FORMATS: { id: View; label: string }[] = [
  { id: "edges", label: "Edge list" },
  { id: "adjList", label: "Adj. list" },
  { id: "matrix", label: "Matrix" },
  { id: "parent", label: "Parent array" },
  { id: "dot", label: "DOT" },
  { id: "code", label: "Share code" },
];

const SHARE_MODES: { id: ShareMode; label: string }[] = [
  { id: "graph", label: "graph only" },
  { id: "session", label: "graph + algorithms + drawing" },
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

const INDEXINGS: { id: ExportIndexing; label: string }[] = [
  { id: "keep", label: "keep" },
  { id: 0, label: "0-indexed" },
  { id: 1, label: "1-indexed" },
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
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 text-sm">
      {items.map((it) => (
        <button
          key={String(it.id)}
          className={`px-2 rounded-md ${
          value === it.id
              ? "bg-clear-hover"
              : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                hover:bg-opacity-50`
          }`}
          onClick={() => onChange(it.id)}
        >
          {it.label}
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
      className="fixed inset-0 bg-ovr-darkened bg-opacity-80 z-[100] flex
        font-jetbrains overflow-auto p-2"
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
          <h4 className="text-base font-semibold">Export Input</h4>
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
            />
            <div className="text-xs opacity-70">
              Paste it into Import, or download it as a file and upload it
              there.
            </div>
          </>
        ) : (
          <Segmented
            items={INDEXINGS}
            value={opt.indexing}
            onChange={(indexing) => update({ indexing })}
          />
        )}
        <div className={codeView ? "hidden" : "flex space-x-4"}>
          {check("weights", opt.weights, (weights) => update({ weights }))}
          {check("node weights", opt.nodeWeights !== false, (nodeWeights) =>
            update({ nodeWeights }),
          )}
          {check("all testcases (t first)", opt.multiTest, (multiTest) =>
            update({ multiTest }),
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
            codeView ? "break-all" : "" }`}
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
              Download file
            </button>
          ) : (
            <></>
          )}
          <button
            className="bg-clear-normal hover:bg-clear-hover
              active:bg-clear-active rounded-md px-2 py-1 text-sm
              disabled:opacity-50"
            disabled={error !== undefined}
            onClick={() => {
              navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
