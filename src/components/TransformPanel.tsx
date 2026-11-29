import { useMemo, useState } from "react";
import { Graph } from "../types";
import { useEmptySymbols } from "./emptySymbols";
import {
  TRANSFORMS,
  TransformKind,
  TransformResult,
  sourceOf,
  transformGraph,
} from "./graphTransforms";

interface Props {
  graph: Graph | undefined; // the graph of the open tab
  directed: boolean;
  close: () => void;
  // NOTE: puts the result into a new tab (the tab it came from is untouched)
  create: (r: TransformResult, emptyLabel: string) => void;
  // NOTE: the result takes the place of this tab's graph (Undo brings it back)
  replace: (r: TransformResult, emptyLabel: string) => void;
  switcher?: React.ReactNode;
}

export function TransformPanel({
  graph,
  directed,
  close,
  create,
  replace,
  switcher,
}: Props) {
  const empty = useEmptySymbols();
  const [kind, setKind] = useState<TransformKind>("complement");

  const source = useMemo(
    () => (graph === undefined ? undefined : sourceOf(graph, directed)),
    [graph, directed],
  );
  const result = useMemo(
    () => (source === undefined ? undefined : transformGraph(kind, source)),
    [source, kind],
  );
  const info = TRANSFORMS.find((t) => t.id === kind)!;

  const blocked = (needs?: "directed" | "undirected") =>
    (needs === "directed" && !directed) || (needs === "undirected" && directed);

  const btn =
    "px-2 py-0.5 rounded-md bg-ovr-darkened bg-opacity-50 " +
    "hover:bg-clear-hover hover:bg-opacity-50 whitespace-nowrap";

  return (
    <section
      aria-label="Transform graph"
      className="font-jetbrains flex flex-col border-2 rounded-lg bg-block
        shadow-shadow shadow border-border p-3 space-y-3 hover:border-border-hover
        mb-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-base font-semibold">Build from…</h4>
        <button className={btn + " text-xs"} onClick={close}>
          Close
        </button>
      </div>
      {switcher}

      <div className="text-xs font-light text-border-hover">
        {source === undefined || source.nodes.length === 0
          ? "This tab has no graph yet."
          : `This tab: ${source.nodes.length} nodes · ${
              source.edges.filter((e) => e.u !== e.v).length
            } edges · ${directed ? "directed" : "undirected"}`}
      </div>

      <label className="flex items-center gap-2 text-xs">
        <span className="font-light">Make</span>
        <select
          aria-label="Transformation"
          value={kind}
          onChange={(e) => setKind(e.target.value as TransformKind)}
          className="flex-1 min-w-0 bg-ovr font-jetbrains border-2
            border-border rounded-md px-1 py-0.5 focus:outline-none
            focus:border-border-active"
        >
          {TRANSFORMS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {blocked(t.needs) ? ` (needs ${t.needs})` : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="text-xs font-light">{info.hint}</div>

      <div className="flex flex-col gap-1 text-xs">
        {result === undefined ? (
          <></>
        ) : result.error !== undefined ? (
          <div className="text-format-bad-border">{result.error}</div>
        ) : (
          <>
            <div className="font-light text-border-hover">
              Result: {result.nodes.length} nodes · {result.edges.length} edges
            </div>
            {result.notes.map((n) => (
              <div key={n} className="font-light">
                {n}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-1 text-xs">
        <button
          disabled={result === undefined || result.error !== undefined}
          className="px-2 py-0.5 rounded-md bg-randomize hover:bg-randomize-hover
            whitespace-nowrap disabled:opacity-40"
          title="Put the result into a new tab; this tab stays as it is"
          onClick={() => {
            if (result !== undefined && result.error === undefined) {
              create(result, empty.label);
            }
          }}
        >
          Open in new tab
        </button>
        <button
          disabled={result === undefined || result.error !== undefined}
          className={btn + " disabled:opacity-40"}
          title="Put the result in place of this tab's graph; Undo brings the old one back"
          onClick={() => {
            if (result !== undefined && result.error === undefined) {
              replace(result, empty.label);
            }
          }}
        >
          Replace this tab
        </button>
      </div>
      <div className="text-xs font-light">
        The result is an ordinary graph, so it can be changed or transformed
        again. Replacing keeps the panel open, so you can go on (Undo goes back
        one step at a time). Directed / undirected stays as it is for every
        tab.
      </div>
    </section>
  );
}
