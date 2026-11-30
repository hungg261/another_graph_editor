import { useEffect, useState } from "react";
import { GraphInfo, Settings } from "../types";
import { SettingsToggleSection } from "./SettingsToggleSection";
import { SettingsToggleSectionDimmed } from "./SettingsToggleSectionDimmed";
import {
  ALGOS,
  AlgoEntry,
  GROUPS,
  GroupId,
  NodeField,
  algoInfo,
  appliesTo,
  entryTitle,
  matchesQuery,
} from "./algoRegistry";
import { getGraphInfo } from "./animateGraph";
import { GraphStats } from "./GraphStatsPanel";
import { applyToggle, conflictsOf } from "./settingsConflicts";
import { isNumeric } from "./utils";

interface Props {
  directed: boolean;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  // NOTE: the testcase tabs in order; the number on a tab is its position
  tabs?: number[];
}

const ISO_TEXT = { yes: "yes", no: "no", unknown: "unknown (too large)" };

// NOTE: what the Checker found, under its two testcase pickers
function DiffSummary({ info }: { info: GraphInfo["diff"] }) {
  if (info === undefined || "error" in info) return <></>;
  const names = (list: string[]) =>
    list.length > 6 ? `${list.slice(0, 6).join(", ")} …` : list.join(", ");
  const line = (text: string) => <span key={text}>{text}</span>;
  const lines = [
    line(`Isomorphic: ${ISO_TEXT[info.iso]}`),
    info.extraEdges > 0 ? line(`Extra edges: ${info.extraEdges}`) : null,
    info.missingEdges > 0 ? line(`Missing edges: ${info.missingEdges}`) : null,
    info.weightMismatch > 0
      ? line(`Different weights: ${info.weightMismatch}`)
      : null,
    info.extraNodes.length > 0
      ? line(
          `Extra nodes (${info.extraNodes.length}): ${names(info.extraNodes)}`,
        )
      : null,
    info.missingNodes.length > 0
      ? line(
          `Missing nodes (${info.missingNodes.length}): ${names(info.missingNodes)}`,
        )
      : null,
  ];
  return (
    <div className="flex flex-col text-xs font-light" data-testid="diff-summary">
      {lines}
    </div>
  );
}

interface NodeInputProps {
  label: string;
  field: NodeField;
  list?: boolean;
  numeric?: boolean;
  graphInfo: GraphInfo | undefined;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}

// NOTE: small text box for picking a node by its displayed name
function NodeInput({
  label,
  field,
  list = false,
  numeric = false,
  graphInfo,
  settings,
  setSettings,
}: NodeInputProps) {
  const value = settings[field];
  const tokens = list
    ? value
        .trim()
        .split(/\s+/)
        .filter((t) => t.length)
    : value.trim() === ""
      ? []
      : [value.trim()];
  const valid = numeric
    ? tokens.every(isNumeric)
    : graphInfo === undefined ||
      tokens.every((t) => graphInfo.names.includes(t));

  return (
    <label className="flex items-center justify-between text-sm font-light">
      <span>{label}</span>
      <input
        type="text"
        value={value}
        placeholder={numeric ? "number" : list ? "marked" : "auto"}
        spellCheck={false}
        className={`${list ? "w-28" : "w-20"} bg-ovr border-2 rounded-md px-1
          text-center outline-none ${
          valid
              ? "border-border focus:border-border-hover"
              : "border-format-bad-border"
          }`}
        onChange={(e) => {
          const v = e.target.value;
          setSettings((s) => ({ ...s, [field]: v }));
        }}
      />
    </label>
  );
}

const OPEN_KEY = "algoGroupsOpen";

function loadOpenGroups(): Record<GroupId, boolean> {
  const fallback: Record<GroupId, boolean> = {
    connectivity: true,
    paths: false,
    flow: false,
    trees: false,
    checker: false,
  };
  try {
    const raw = localStorage.getItem(OPEN_KEY);
    if (raw !== null) return { ...fallback, ...JSON.parse(raw) };
  } catch {
    // NOTE: ignore broken storage, fall back to defaults
  }
  return fallback;
}

export function AlgorithmSettings({
  directed,
  settings,
  setSettings,
  tabs = [],
}: Props) {
  const [graphInfo, setGraphInfo] = useState<GraphInfo | undefined>(
    getGraphInfo(),
  );
  const [open, setOpen] = useState<Record<GroupId, boolean>>(loadOpenGroups);
  const [query, setQuery] = useState<string>("");

  useEffect(() => {
    const onInfo = (e: Event) => {
      setGraphInfo((e as CustomEvent<GraphInfo>).detail);
    };
    window.addEventListener("graphinfo", onInfo);
    return () => window.removeEventListener("graphinfo", onInfo);
  }, []);

  const searching = query.trim() !== "";

  // NOTE: managing what is on: a filter, "Turn all off" and its "Restore"
  const [onlyOn, setOnlyOn] = useState<boolean>(false);
  const [restorable, setRestorable] = useState<(keyof Settings)[]>([]);

  const isOn = (a: AlgoEntry) => Boolean(settings[a.settingsName]);
  // NOTE: counts an algorithm that is struck through but still on (it can be
  // switched off, and "On only" lists it); the group badges do not
  const onCount = ALGOS.filter((a) => appliesTo(a, directed) && isOn(a)).length;
  const anyOn = ALGOS.some(isOn);

  // NOTE: once something is on again, an old "Restore" would be a surprise
  useEffect(() => {
    if (anyOn) setRestorable([]);
  }, [anyOn]);
  // NOTE: nothing left to filter to
  useEffect(() => {
    if (onlyOn && onCount === 0) setOnlyOn(false);
  }, [onlyOn, onCount]);

  const turnAllOff = () => {
    setRestorable(ALGOS.filter(isOn).map((a) => a.settingsName));
    setSettings((s) =>
      ALGOS.reduce(
        (acc, a) =>
          acc[a.settingsName] ? applyToggle(acc, a.settingsName, false) : acc,
        s,
      ),
    );
  };

  // NOTE: never switches off something that is on now (e.g. a mode turned on
  // in the meantime): an algorithm that would clash with it stays off
  const restore = () => {
    setSettings((s) =>
      restorable.reduce(
        (acc, key) =>
          conflictsOf(key).some((c) => Boolean(acc[c]))
            ? acc
            : applyToggle(acc, key, true),
        s,
      ),
    );
    setRestorable([]);
  };
  const restorableShown = restorable.filter((k) =>
    ALGOS.some((a) => a.settingsName === k && appliesTo(a, directed)),
  ).length;

  const persistOpen = (next: Record<GroupId, boolean>) => {
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(next));
    } catch {
      // NOTE: storage may be unavailable (private mode)
    }
  };

  const toggleGroup = (id: GroupId) => {
    setOpen((o) => {
      const next = { ...o, [id]: !o[id] };
      persistOpen(next);
      return next;
    });
  };

  const allOpen = GROUPS.every((g) => open[g.id]);
  const setAllOpen = (value: boolean) => {
    const next = Object.fromEntries(GROUPS.map((g) => [g.id, value])) as Record<
      GroupId,
      boolean
    >;
    persistOpen(next);
    setOpen(next);
  };

  // NOTE: groups are all shown open while a filter is active
  const filtering = searching || onlyOn;

  const renderEntry = (a: AlgoEntry) => {
    const title = entryTitle(a, directed, graphInfo);

    if (!appliesTo(a, directed)) {
      // NOTE: only reachable while searching, so the user knows it exists
      return (
        <div key={a.toggleId} className="flex flex-col opacity-50">
          <span className="font-semibold text-base">{title}</span>
          <span className="text-xs font-light">
            {a.applies === "directed" ? "(directed only)" : "(undirected only)"}
          </span>
        </div>
      );
    }

    const Section = a.dimmed?.(graphInfo)
      ? SettingsToggleSectionDimmed
      : SettingsToggleSection;

    return (
      <div key={a.toggleId} className="flex flex-col space-y-1">
        <Section
          title={title}
          info={algoInfo(a.info(directed))}
          leftLabel="Hide"
          rightLabel="Show"
          toggleId={a.toggleId}
          directed={directed}
          gap="space-y-1"
          reason={a.dimmedReason}
          settingsName={a.settingsName}
          settings={settings}
          setSettings={setSettings}
        />
        {a.inputs !== undefined &&
        settings[a.settingsName] &&
        !a.dimmed?.(graphInfo) ? (
          <div className="flex flex-col space-y-1">
            {a.inputs.map((inp) => (
              <NodeInput
                key={inp.field}
                label={inp.label}
                field={inp.field}
                list={inp.list}
                numeric={inp.numeric}
                graphInfo={graphInfo}
                settings={settings}
                setSettings={setSettings}
              />
            ))}
          </div>
        ) : (
          <></>
        )}
        {a.layout !== undefined &&
        settings[a.settingsName] &&
        !a.dimmed?.(graphInfo) ? (
          (a.layout.needs?.(graphInfo) ?? true) ? (
            <SettingsToggleSection
              title={a.layout.title}
              leftLabel="Off"
              rightLabel="On"
              toggleId={a.layout.toggleId}
              gap="space-y-1"
              settingsName={a.layout.settingsName}
              settings={settings}
              setSettings={setSettings}
            />
          ) : (
            <SettingsToggleSectionDimmed
              title={a.layout.title}
              leftLabel="Off"
              rightLabel="On"
              toggleId={a.layout.toggleId}
              gap="space-y-1"
              reason={a.layout.reason}
              settingsName={a.layout.settingsName}
              settings={settings}
              setSettings={setSettings}
            />
          )
        ) : (
          <></>
        )}
        {a.tabPickers !== undefined &&
        settings[a.settingsName] &&
        !a.dimmed?.(graphInfo) ? (
          <div className="flex flex-col space-y-1">
            {a.tabPickers.map((p) => {
              // NOTE: the one actually compared (the panel's choice may have
              // been replaced, e.g. when that testcase is hidden)
              const diff = graphInfo?.diff;
              const effective =
                diff !== undefined && !("error" in diff)
                  ? p.field === "diffExpected"
                    ? diff.expected
                    : diff.output
                  : settings[p.field];
              return (
                <div
                  key={p.field}
                  className="flex flex-wrap items-center gap-1 text-sm"
                >
                  <span className="font-light mr-1">{p.label}</span>
                  {tabs.map((id, idx) => (
                    <button
                      key={id}
                      aria-label={`${p.label} testcase ${idx + 1}`}
                      aria-pressed={effective === id}
                      className={`px-2 rounded-md ${
                        effective === id
                          ? "bg-clear-hover"
                          : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                            hover:bg-opacity-50`
                      }`}
                      onClick={() =>
                        setSettings((s) => ({ ...s, [p.field]: id }))
                      }
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              );
            })}
            <DiffSummary info={graphInfo?.diff} />
          </div>
        ) : (
          <></>
        )}
        {a.choice !== undefined &&
        settings[a.settingsName] &&
        !a.dimmed?.(graphInfo) ? (
          <div className="flex flex-wrap gap-1 text-sm">
            {a.choice.options.map((o) => (
              <button
                key={o.value}
                className={`px-2 rounded-md ${
                  settings[a.choice!.field] === o.value
                    ? "bg-clear-hover"
                    : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                      hover:bg-opacity-50`
                  }`}
                onClick={() =>
                  setSettings((s) => ({ ...s, [a.choice!.field]: o.value }))
                }
              >
                {o.label}
              </button>
            ))}
          </div>
        ) : (
          <></>
        )}
      </div>
    );
  };

  const groups = GROUPS.map((grp) => {
    const entries = ALGOS.filter(
      (a) =>
        a.group === grp.id &&
        (searching ? matchesQuery(a, query) : appliesTo(a, directed)) &&
        (!onlyOn || (appliesTo(a, directed) && isOn(a))),
    );
    const activeCount = entries.filter(
      (a) =>
        appliesTo(a, directed) &&
        settings[a.settingsName] &&
        !a.dimmed?.(graphInfo),
    ).length;
    return { grp, entries, activeCount };
  }).filter((x) => x.entries.length > 0);

  return (
    <>
      <div
        className={
          settings.settingsFormat === "algos"
            ? `font-jetbrains flex flex-col border-2 rounded-lg bg-block
              shadow-shadow shadow border-border hover:border-border-hover p-3
              space-y-3`
            : "hidden"
        }
      >
        <GraphStats info={graphInfo} directed={directed} />

        <div className="relative flex items-center">
          <input
            type="text"
            value={query}
            id="algoSearch"
            spellCheck={false}
            placeholder="Search algorithms… (Ctrl+K)"
            className="w-full bg-ovr border-2 border-border rounded-md px-2
              py-0.5 pr-7 text-sm outline-none focus:border-border-hover"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
          />
          {searching ? (
            <button
              className="absolute right-2 text-sm text-border-hover
                hover:text-text"
              title="Clear"
              onClick={() => setQuery("")}
            >
              ✕
            </button>
          ) : (
            <></>
          )}
        </div>

        {/* NOTE: one quiet row; it only offers what can be done right now */}
        {onCount > 0 || restorableShown > 0 || !filtering ? (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2">
              {onCount > 0 ? (
                <button
                  aria-pressed={onlyOn}
                  title="Show only the algorithms that are on"
                  className={`px-2 rounded-md ${
                    onlyOn
                      ? "bg-clear-hover"
                      : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                        hover:bg-opacity-50`
                  }`}
                  onClick={() => setOnlyOn((v) => !v)}
                >
                  On only · {onCount}
                </button>
              ) : (
                <></>
              )}
              {onCount > 0 ? (
                <button
                  className="font-light text-border-hover hover:text-text"
                  onClick={turnAllOff}
                >
                  Turn all off
                </button>
              ) : restorableShown > 0 ? (
                <button
                  className="font-light text-border-hover hover:text-text"
                  title="Turn the algorithms back on that were just turned off"
                  onClick={restore}
                >
                  Restore {restorableShown}
                </button>
              ) : (
                <></>
              )}
            </span>
            {filtering ? (
              <></>
            ) : (
              <button
                className="font-light text-border-hover hover:text-text"
                onClick={() => setAllOpen(!allOpen)}
              >
                {allOpen ? "Collapse all" : "Expand all"}
              </button>
            )}
          </div>
        ) : (
          <></>
        )}

        {groups.length === 0 ? (
          <div className="text-sm font-light text-border-hover">No match</div>
        ) : (
          <></>
        )}

        {groups.map(({ grp, entries, activeCount }) => {
          const isOpen = filtering || open[grp.id];
          return (
            <div key={grp.id} className="flex flex-col space-y-3">
              <button
                className="flex items-center justify-between text-left
                  border-b-2 border-border hover:border-border-hover pb-1"
                onClick={() => toggleGroup(grp.id)}
                disabled={filtering}
              >
                <span className="font-semibold">
                  <span className="inline-block w-4">{isOpen ? "▾" : "▸"}</span>
                  {grp.name}
                </span>
                {activeCount > 0 ? (
                  <span
                    className="text-xs px-1.5 rounded-md bg-clear-hover border
                      border-clear-normal"
                  >
                    {activeCount} on
                  </span>
                ) : (
                  <></>
                )}
              </button>
              {isOpen ? entries.map(renderEntry) : <></>}
            </div>
          );
        })}
      </div>
    </>
  );
}
