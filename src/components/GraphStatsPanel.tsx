import { useState } from "react";
import { GraphInfo, TestCaseStats } from "../types";

const OPEN_KEY = "graphStatsOpen";

function loadOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

interface Props {
  info: GraphInfo | undefined;
  directed: boolean;
}

function Chip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`px-1 rounded border text-xs ${
        ok
          ? "border-format-ok bg-format-ok"
          : "border-border text-border-hover line-through"
        }`}
    >
      {label}
    </span>
  );
}

function Row({
  s,
  directed,
  showId,
}: {
  s: TestCaseStats;
  directed: boolean;
  showId: boolean;
}) {
  const range = (a: number, b: number) => (a === b ? `${a}` : `${a}..${b}`);

  return (
    <div className="flex flex-col space-y-1 text-sm font-light">
      <div className="flex flex-wrap gap-x-3">
        {showId ? <span className="font-semibold">#{s.id}</span> : <></>}
        <span>n={s.n}</span>
        <span>m={s.m}</span>
        {directed ? (
          <>
            <span>in={range(s.minIn, s.maxIn)}</span>
            <span>out={range(s.minOut, s.maxOut)}</span>
          </>
        ) : (
          <span>deg={range(s.minDeg, s.maxDeg)}</span>
        )}
        <span>comp={s.components}</span>
        {s.nodeWeightMin !== undefined ? (
          <span>nw={range(s.nodeWeightMin, s.nodeWeightMax!)}</span>
        ) : (
          <></>
        )}
        {s.weightMin !== undefined ? (
          <span>w={range(s.weightMin, s.weightMax!)}</span>
        ) : (
          <></>
        )}
        {s.selfLoops ? (
          <span className="text-format-bad-border">
            self-loops={s.selfLoops}
          </span>
        ) : (
          <></>
        )}
        {s.multiEdges ? (
          <span className="text-format-bad-border">
            multi-edges={s.multiEdges}
          </span>
        ) : (
          <></>
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        <Chip ok={s.connected} label="connected" />
        {directed ? (
          <Chip ok={s.dag} label="DAG" />
        ) : (
          <>
            <Chip ok={s.tree} label="tree" />
            <Chip ok={s.forest} label="forest" />
            <Chip ok={s.bipartite} label="bipartite" />
          </>
        )}
      </div>
    </div>
  );
}

// NOTE: quick facts about every testcase, on top of the Algos tab. It folds
// away (and remembers that), leaving one line, because with many testcases it
// gets long.
export function GraphStats({ info, directed }: Props) {
  const [open, setOpen] = useState<boolean>(loadOpen);
  const stats = info?.stats ?? [];
  if (stats.length === 0) return <></>;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, String(next));
    } catch {
      // NOTE: storage may be unavailable (private mode)
    }
  };

  const summary =
    stats.length === 1
      ? `n=${stats[0].n} m=${stats[0].m}`
      : `${stats.length} testcases`;

  return (
    <div className="flex flex-col space-y-2 pb-2 border-b-2 border-border">
      <button
        className="flex items-baseline justify-between gap-2 text-left"
        aria-expanded={open}
        title={open ? "Hide the graph stats" : "Show the graph stats"}
        onClick={toggle}
      >
        <h4 className="font-semibold text-base">
          {open ? "▾" : "▸"} Graph Stats
        </h4>
        {open ? (
          <></>
        ) : (
          <span className="text-sm font-light text-border-hover">{summary}</span>
        )}
      </button>
      {open ? (
        // NOTE: many testcases scroll inside instead of pushing the algorithms
        // out of sight
        <div className="flex flex-col space-y-2 max-h-56 overflow-y-auto thin-scrollbar pr-1">
          {stats.map((s) => (
            <Row key={s.id} s={s} directed={directed} showId={stats.length > 1} />
          ))}
        </div>
      ) : (
        <></>
      )}
    </div>
  );
}
