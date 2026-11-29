import { GraphInfo, TestCaseStats } from "../types";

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

// NOTE: quick facts about every testcase, always shown on top of the Algos tab
export function GraphStats({ info, directed }: Props) {
  const stats = info?.stats ?? [];
  if (stats.length === 0) return <></>;

  return (
    <div className="flex flex-col space-y-2 pb-2 border-b-2 border-border">
      <h4 className="font-semibold text-base">Graph Stats</h4>
      {stats.map((s) => (
        <Row key={s.id} s={s} directed={directed} showId={stats.length > 1} />
      ))}
    </div>
  );
}
