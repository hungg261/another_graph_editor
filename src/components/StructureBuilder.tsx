import { useMemo, useState } from "react";
import {
  DEFAULT_OPTIONS,
  STRING_KINDS,
  StringKind,
  StringOptions,
  buildStrings,
  isStringKind,
  kindInfo,
  sanitizeOptions,
} from "./stringStructures";

// NOTE: what the dialog sends to the tab that is open (GraphInput listens)
export interface BuildRequest {
  id: number;
  kind: StringKind;
  text: string;
  options: StringOptions;
}

interface Props {
  close: () => void;
  currentId: number;
}

// NOTE: when the tab already holds a built structure, "Edit" starts from it
function initial(currentId: number): {
  kind: StringKind;
  text: string;
  options: StringOptions;
} {
  const box = document.getElementById(
    "graphInputStrings" + currentId,
  ) as HTMLTextAreaElement | null;
  const edges = document.getElementById(
    "graphInputEdges" + currentId,
  ) as HTMLTextAreaElement | null;
  if (box !== null && edges?.dataset.edgesMode === "strings") {
    const kind = isStringKind(box.dataset.kind) ? box.dataset.kind : "trie";
    let options = DEFAULT_OPTIONS;
    try {
      options = sanitizeOptions(JSON.parse(box.dataset.options ?? "{}"));
    } catch {
      // NOTE: keep the defaults
    }
    return { kind, text: box.value, options };
  }
  return {
    kind: "trie",
    text: kindInfo("trie").example,
    options: DEFAULT_OPTIONS,
  };
}

export function StructureBuilder({ close, currentId }: Props) {
  const start = useMemo(() => initial(currentId), [currentId]);
  const [kind, setKind] = useState<StringKind>(start.kind);
  const [text, setText] = useState<string>(start.text);
  const [opts, setOpts] = useState<StringOptions>(start.options);

  const build = useMemo(() => buildStrings(kind, text, opts), [kind, text, opts]);

  // NOTE: a new structure brings its own example unless the box holds
  // something of the user's (an example of any structure counts as nothing)
  const chooseKind = (k: StringKind) => {
    if (k === kind) return;
    if (text.trim() === "" || STRING_KINDS.some((x) => x.example === text)) {
      setText(kindInfo(k).example);
    }
    setKind(k);
  };

  const patch = (p: Partial<StringOptions>) => setOpts({ ...opts, ...p });

  const send = () => {
    const detail: BuildRequest = {
      id: currentId,
      kind,
      text,
      options: opts,
    };
    window.dispatchEvent(new CustomEvent("buildstructure", { detail }));
    close();
  };

  const numberInput =
    "bg-ovr border-2 border-border rounded-md px-1 w-14 focus:outline-none " +
    "focus:border-border-active";

  const links = [
    build.aux.some((a) => a.kind === "fail") ? "blue = failure link" : "",
    build.aux.some((a) => a.kind === "dict") ? "red = dictionary link" : "",
    build.aux.some((a) => a.kind === "suffix") ? "blue = suffix link" : "",
  ].filter((t) => t !== "");

  return (
    <div
      className="fixed inset-0 bg-ovr-darkened bg-opacity-80 z-[100] flex
        font-jetbrains overflow-auto p-2"
      onClick={close}
    >
      <div
        role="dialog"
        aria-label="Build from…"
        className="font-jetbrains flex flex-col border-2 rounded-lg bg-block
          shadow-shadow shadow border-border hover:border-border-hover p-3
          space-y-3 w-150 max-w-full m-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h4 className="text-base font-semibold">Build from…</h4>
        <div className="text-xs font-light">
          Type some text and it becomes a graph in the current tab. The result
          is an ordinary edge list, so every algorithm and view works on it.
        </div>

        <label className="flex items-center gap-2 text-sm">
          <span className="font-light">Structure</span>
          <select
            aria-label="Structure"
            value={kind}
            onChange={(e) => chooseKind(e.target.value as StringKind)}
            className="flex-1 min-w-0 bg-ovr font-jetbrains border-2
              border-border rounded-md px-1 py-0.5 focus:outline-none
              focus:border-border-active"
          >
            {STRING_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <div className="text-xs font-light">{kindInfo(kind).hint}</div>

        <textarea
          wrap="off"
          aria-label="Input"
          value={text}
          rows={6}
          placeholder={kindInfo(kind).placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.blur();
          }}
          className="bg-ovr font-semibold font-jetbrains resize-none border-2
            rounded-md px-2 py-1 border-border focus:outline-none
            focus:border-border-active text-lg placeholder-placeholder
            no-scrollbar"
        ></textarea>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {kind === "bitTrie" ? (
            <label className="flex items-center gap-1">
              Bits
              <input
                type="number"
                min={0}
                max={64}
                value={opts.bits}
                title="Width of every number; 0 = just enough"
                onChange={(e) =>
                  patch({
                    bits: Math.min(
                      64,
                      Math.max(0, Math.floor(Number(e.target.value)) || 0),
                    ),
                  })
                }
                className={numberInput}
              />
              <span className="font-light">(0 = auto)</span>
            </label>
          ) : (
            <></>
          )}
          {kind === "ahoCorasick" ? (
            <>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={opts.fail}
                  onChange={(e) => patch({ fail: e.target.checked })}
                />
                failure links
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={opts.dict}
                  onChange={(e) => patch({ dict: e.target.checked })}
                />
                dictionary links
              </label>
            </>
          ) : (
            <></>
          )}
          {kind === "suffixTree" || kind === "suffixAutomaton" ? (
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={opts.suffix}
                onChange={(e) => patch({ suffix: e.target.checked })}
              />
              suffix links
            </label>
          ) : (
            <></>
          )}
          {kind === "suffixTree" ? (
            <label className="flex items-center gap-1">
              Label length
              <input
                type="number"
                min={1}
                max={40}
                value={opts.maxLabel}
                onChange={(e) =>
                  patch({
                    maxLabel: Math.min(
                      40,
                      Math.max(1, Math.floor(Number(e.target.value)) || 1),
                    ),
                  })
                }
                className={numberInput}
              />
            </label>
          ) : (
            <></>
          )}
        </div>

        <div className="flex flex-col gap-1 text-xs">
          {build.error !== undefined ? (
            <div className="text-format-bad-border">{build.error}</div>
          ) : (
            <div className="font-light text-border-hover">
              {build.nodes} nodes · {build.edges.length} edges
              {build.aux.length > 0 ? ` · ${build.aux.length} dashed links` : ""}
            </div>
          )}
          {links.length > 0 ? (
            <div className="font-light">Dashed arrows: {links.join(", ")}.</div>
          ) : (
            <></>
          )}
          {build.warnings.map((w) => (
            <div key={w} className="font-light">
              {w}
            </div>
          ))}
        </div>

        <div className="flex justify-between items-center gap-2">
          <span className="text-xs font-light">
            Replaces this tab's graph (Undo brings it back).
          </span>
          <div className="flex gap-2">
            <button
              className="bg-clear-normal hover:bg-clear-hover
                active:bg-clear-active rounded-md px-2 py-1"
              onClick={close}
            >
              Cancel
            </button>
            <button
              disabled={build.error !== undefined}
              className="bg-randomize hover:bg-randomize-hover rounded-md px-2
                py-1 disabled:opacity-40"
              onClick={send}
            >
              Build
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
