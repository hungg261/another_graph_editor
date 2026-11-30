import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_OPTIONS,
  KindInfo,
  STRING_KINDS,
  StringKind,
  StringOptions,
  buildStrings,
  isStringKind,
  kindInfo,
  sanitizeOptions,
} from "./stringStructures";

// NOTE: what the panel sends to the tab that is open (GraphInput listens).
// Every change is sent at once; only the first of a session goes to Undo.
export interface BuildRequest {
  id: number;
  kind: StringKind;
  text: string;
  options: StringOptions;
  record?: boolean;
}

interface Props {
  close: () => void;
  currentId: number;
  // NOTE: the same switch as Relaxed Layout in Modes, so both stay in step
  relaxed: boolean;
  setRelaxed: (on: boolean) => void;
  switcher?: React.ReactNode; // the From text | From graph tabs
}

interface Draft {
  kind: StringKind;
  text: string;
  options: StringOptions;
}

// NOTE: when the tab already holds a built structure, the panel starts from it
function initial(currentId: number): {
  draft: Draft;
  built: boolean;
  empty: boolean; // the tab holds no graph of its own
} {
  const filled = ["graphInputEdges", "graphInputParent"].some(
    (id) =>
      ((document.getElementById(id + currentId) as HTMLTextAreaElement | null)
        ?.value ?? "").trim() !== "",
  );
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
    return {
      draft: { kind, text: box.value, options },
      built: true,
      empty: false,
    };
  }
  return {
    draft: {
      kind: "trie",
      text: kindInfo("trie").example,
      options: DEFAULT_OPTIONS,
    },
    built: false,
    empty: !filled,
  };
}

export function StructureBuilder({
  close,
  currentId,
  relaxed,
  setRelaxed,
  switcher,
}: Props) {
  const start = useMemo(() => initial(currentId), [currentId]);
  const [draft, setDraft] = useState<Draft>(start.draft);
  const recorded = useRef<boolean>(false);

  const build = useMemo(
    () => buildStrings(draft.kind, draft.text, draft.options),
    [draft],
  );

  const send = (d: Draft) => {
    const detail: BuildRequest = {
      id: currentId,
      ...d,
      record: !recorded.current,
    };
    recorded.current = true;
    window.dispatchEvent(new CustomEvent("buildstructure", { detail }));
  };

  // NOTE: opening the panel on an empty tab builds the example at once, so
  // there is something to look at and change. A tab that already holds a
  // graph keeps it until something is changed here.
  useEffect(() => {
    if (!start.built && start.empty) send(start.draft);
  }, []);

  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    send(next);
  };

  // NOTE: a new structure brings its own example unless the box holds
  // something of the user's (an example of any structure counts as nothing)
  const chooseKind = (k: StringKind) => {
    if (k === draft.kind) return;
    const swap =
      draft.text.trim() === "" ||
      STRING_KINDS.some((x) => x.example === draft.text);
    update({ kind: k, ...(swap ? { text: kindInfo(k).example } : {}) });
  };

  const patch = (p: Partial<StringOptions>) =>
    update({ options: { ...draft.options, ...p } });

  const opts = draft.options;
  const numberInput =
    "bg-ovr border-2 border-border rounded-md px-1 w-14 focus:outline-none " +
    "focus:border-border-active";
  const pick =
    "bg-ovr border-2 border-border rounded-md px-1 focus:outline-none " +
    "focus:border-border-active";
  const btn =
    "px-2 py-0.5 rounded-md bg-ovr-darkened bg-opacity-50 " +
    "hover:bg-clear-hover hover:bg-opacity-50 whitespace-nowrap";

  const links = [
    build.aux.some((a) => a.kind === "fail") ? "blue = failure link" : "",
    build.aux.some((a) => a.kind === "dict") ? "red = dictionary link" : "",
    build.aux.some((a) => a.kind === "suffix") ? "blue = suffix link" : "",
    build.aux.some((a) => a.kind === "conflict")
      ? "red = x and ¬x conflict"
      : "",
  ].filter((t) => t !== "");

  return (
    <section
      aria-label="Build from…"
      className="font-jetbrains flex flex-col border-2 rounded-lg bg-block
        shadow-shadow shadow border-border p-3 space-y-3 hover:border-border-hover
        mb-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-base font-semibold">Build from…</h4>
        <div className="flex gap-1">
          <button
            className={btn + " text-xs"}
            title="Throw the changes away and put the tab back as it was"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("cancelbuild", {
                  detail: { id: currentId, changed: recorded.current },
                }),
              );
              close();
            }}
          >
            Cancel
          </button>
          <button
            className={btn + " text-xs"}
            title="Keep the graph and go back to the input boxes"
            onClick={close}
          >
            Done
          </button>
        </div>
      </div>

      {switcher}

      <label className="flex items-center gap-2 text-xs">
        <span className="font-light">Structure</span>
        <select
          aria-label="Structure"
          value={draft.kind}
          onChange={(e) => chooseKind(e.target.value as StringKind)}
          className="flex-1 min-w-0 bg-ovr font-jetbrains border-2
            border-border rounded-md px-1 py-0.5 focus:outline-none
            focus:border-border-active"
        >
          {(["Strings", "Numbers", "Logic"] as KindInfo["group"][]).map((g) => (
            <optgroup key={g} label={g}>
              {STRING_KINDS.filter((k) => k.group === g).map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="text-xs font-light">{kindInfo(draft.kind).hint}</div>

      <textarea
        wrap="off"
        aria-label="Input"
        value={draft.text}
        rows={6}
        placeholder={kindInfo(draft.kind).placeholder}
        onChange={(e) => update({ text: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        className="bg-ovr font-semibold font-jetbrains resize-none border-2
          rounded-md px-2 py-1 border-border focus:outline-none
          focus:border-border-active text-lg placeholder-placeholder
          no-scrollbar"
      ></textarea>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {draft.kind === "bitTrie" ? (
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
        {draft.kind === "ahoCorasick" ? (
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
        {draft.kind === "suffixTree" || draft.kind === "suffixAutomaton" ? (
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
        {draft.kind === "segmentTree" ? (
          <label className="flex items-center gap-1">
            Node holds
            <select
              aria-label="Node holds"
              value={opts.agg}
              onChange={(e) => patch({ agg: e.target.value as StringOptions["agg"] })}
              className={pick}
            >
              <option value="sum">sum</option>
              <option value="min">min</option>
              <option value="max">max</option>
            </select>
          </label>
        ) : (
          <></>
        )}
        {draft.kind === "cartesianTree" || draft.kind === "binaryHeap" ? (
          <label className="flex items-center gap-1">
            On top
            <select
              aria-label="On top"
              value={opts.top}
              onChange={(e) => patch({ top: e.target.value as StringOptions["top"] })}
              className={pick}
            >
              <option value="min">min</option>
              <option value="max">max</option>
            </select>
          </label>
        ) : (
          <></>
        )}
        {draft.kind === "dsu" ? (
          <>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={opts.dsuSize}
                onChange={(e) => patch({ dsuSize: e.target.checked })}
              />
              union by size
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={opts.dsuCompress}
                onChange={(e) => patch({ dsuCompress: e.target.checked })}
              />
              path compression
            </label>
          </>
        ) : (
          <></>
        )}
        {draft.kind === "suffixTree" ? (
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

      <div className="flex flex-wrap gap-1 text-xs">
        <button
          className={btn}
          title="Put every node back on its tidy place (also works in Lock Mode)"
          onClick={() => window.dispatchEvent(new Event("arrangestrings"))}
        >
          Arrange
        </button>
        <button
          role="switch"
          aria-checked={relaxed}
          title="Nodes only pull softly toward their place, so you can drag them away (same switch as Relaxed Layout in Modes)"
          className={
            relaxed
              ? "px-2 py-0.5 rounded-md bg-clear-hover whitespace-nowrap"
              : btn
          }
          onClick={() => setRelaxed(!relaxed)}
        >
          Relax: {relaxed ? "on" : "off"}
        </button>
        <button
          className={btn}
          title="Turn the graph into a plain edge list you can edit by hand"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("keepasedges", { detail: { id: currentId } }),
            );
            close();
          }}
        >
          Keep as edges
        </button>
      </div>
      {!start.built && !start.empty && !recorded.current ? (
        <div className="text-xs text-format-bad-border">
          This tab already has a graph. It stays until you change something
          here (Cancel keeps it).
        </div>
      ) : (
        <></>
      )}
      <div className="text-xs font-light">
        Changes apply to the graph as you type. Undo brings back what the tab
        held before.
      </div>
    </section>
  );
}
