import { useEffect, useState } from "react";
import { Randomizer, RandomDirection } from "../types";
import {
  KINDS,
  generateRandom,
  kindInfo,
  randErrText,
  summarizeRandomizer,
  validateRandomizer,
} from "./generator";

interface Props {
  setRandomizer: React.Dispatch<React.SetStateAction<boolean>>;
  randomizerConfig: Randomizer;
  setRandomizerConfig: React.Dispatch<React.SetStateAction<Randomizer>>;
  currentId: number;
  setDirected: React.Dispatch<React.SetStateAction<boolean>>;
}

const handleTextAreaKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Escape" || e.key === "Enter") {
    e.currentTarget.blur();
  }
};

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // NOTE: storage may be unavailable
  }
}

// NOTE: label + switch, same look as the other toggles in this dialog
function ToggleRow({
  label,
  title,
  id,
  checked,
  onChange,
}: {
  label: string;
  title: string;
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex justify-between items-center">
      <div title={title}>{label}</div>
      <label className="relative inline w-12">
        <input
          type="checkbox"
          checked={checked}
          id={id}
          className="peer invisible"
          onChange={() => onChange(!checked)}
        />
        <span
          className="absolute top-0 left-0 w-12 h-6 cursor-pointer rounded-full
            bg-toggle-uncheck border-none transition-all duration-75
            hover:bg-toggle-hover peer-checked:bg-toggle-check"
        ></span>
        <span
          className="absolute top-0.5 left-0.5 w-5 h-5 bg-toggle-circle
            rounded-full transition-all duration-75 cursor-pointer
            peer-checked:translate-x-6"
        ></span>
      </label>
    </div>
  );
}

interface CountFieldProps {
  label: string;
  idBase: string; // "randomizerNodeCount" / "randomizerEdgeCount"
  storeBase: string; // "randomizerNode" / "randomizerEdge"
  value: string;
  max: string;
  random: boolean;
  onChange: (patch: { value?: string; max?: string; random?: boolean }) => void;
}

const COUNT_INPUT =
  "outline-none px-2 py-1 bg-ovr-darkened rounded-md w-12 opacity-50 " +
  "focus:opacity-100 text-center";

// NOTE: a number box with a dice button; when the dice is on it becomes a
// [min, max] range and a random value in that range is drawn each time
function CountField({
  label,
  idBase,
  storeBase,
  value,
  max,
  random,
  onChange,
}: CountFieldProps) {
  const store = (key: string, v: string) => {
    try {
      localStorage.setItem(storeBase + key, v);
    } catch {
      // NOTE: storage may be unavailable
    }
  };

  return (
    <div className="flex justify-between items-center">
      <div>{label}</div>
      <div className="flex items-center space-x-2">
        <input
          type="text"
          id={idBase}
          defaultValue={value}
          placeholder={random ? "min" : ""}
          className={COUNT_INPUT}
          onKeyDown={handleTextAreaKeyDown}
          onChange={(e) => {
            onChange({ value: e.target.value });
            store("Count", e.target.value);
          }}
        ></input>
        {random ? (
          <>
            <div className="font-bold text-toggle-uncheck">{"=>"}</div>
            <input
              type="text"
              id={idBase + "Max"}
              defaultValue={max}
              placeholder="max"
              className={COUNT_INPUT}
              onKeyDown={handleTextAreaKeyDown}
              onChange={(e) => {
                onChange({ max: e.target.value });
                store("CountMax", e.target.value);
              }}
            ></input>
          </>
        ) : (
          <></>
        )}
        <button
          className={`w-7 h-7 rounded-md border-2 inline-flex items-center
            justify-center ${
            random
                ? "bg-randomize border-randomize"
                : "border-border hover:border-border-hover"
            }`}
          title={
            random
              ? "Random in a range (click for a fixed value)"
              : "Click to pick a random value in a range"
          }
          onClick={() => {
            onChange({ random: !random });
            store("Random", String(!random));
          }}
        >
          ⚄
        </button>
      </div>
    </div>
  );
}

export function RandomizerScreen({
  setRandomizer,
  randomizerConfig,
  setRandomizerConfig,
  currentId,
  setDirected,
}: Props) {
  const info = kindInfo(randomizerConfig.kind);
  const grid = info.params === "grid";
  const err = validateRandomizer(randomizerConfig);
  const [genError, setGenError] = useState<string | undefined>(undefined);
  useEffect(() => setGenError(undefined), [randomizerConfig]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRandomizer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setRandomizer]);
  const shownError = err !== undefined ? randErrText(err) : genError;

  const direction: RandomDirection = info.directedOnly
    ? "directed"
    : randomizerConfig.direction;

  const chip = (selected: boolean) =>
    `px-2 rounded-md ${
      selected
        ? "bg-clear-hover"
        : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
          hover:bg-opacity-50`
    }`;

  return (
    <>
      <div
        className="fixed inset-0 bg-ovr-darkened bg-opacity-80 z-[100] flex
          font-jetbrains overflow-auto p-2"
        onClick={() => setRandomizer(false)}
      >
        <div
          className={`font-jetbrains flex flex-col border-2 rounded-lg bg-block
            shadow-shadow shadow border-border hover:border-border-hover p-3
            space-y-3 w-150 m-auto`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center">
            <h4 className="text-base font-semibold">
              Randomizer Configuration
            </h4>
            <div>
              <button
                className={
                  randomizerConfig.indexing === 0
                    ? "px-2 bg-clear-hover rounded-l-md"
                    : `px-2 bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                      hover:bg-opacity-50 rounded-l-md`
                }
                onClick={() => {
                  setRandomizerConfig({ ...randomizerConfig, indexing: 0 });
                  localStorage.setItem("randomizerIndexing", "0");
                }}
              >
                0-indexed
              </button>
              <button
                className={
                  randomizerConfig.indexing === 1
                    ? "px-2 bg-clear-hover rounded-r-md"
                    : `px-2 bg-ovr-darkened bg-opacity-50 rounded-r-md
                      hover:bg-clear-hover hover:bg-opacity-50`
                }
                onClick={() => {
                  setRandomizerConfig({ ...randomizerConfig, indexing: 1 });
                  localStorage.setItem("randomizerIndexing", "1");
                }}
              >
                1-indexed
              </button>
            </div>
          </div>

          <hr className="border-dashed border-border" />

          <div className="flex-col space-y-3">
            <div className="flex flex-col space-y-2">
              <div className="flex flex-wrap gap-1 text-sm">
                {KINDS.map((k) => (
                  <button
                    key={k.id}
                    className={chip(randomizerConfig.kind === k.id)}
                    onClick={() => {
                      setRandomizerConfig((c) => ({ ...c, kind: k.id }));
                      store("randomizerKind", k.id);
                    }}
                  >
                    {k.name}
                  </button>
                ))}
              </div>
              <div className="text-xs font-light text-border-hover">
                {info.hint}
              </div>
            </div>

            <div className="flex justify-between items-center">
              <div title="Generating switches the whole editor to this direction">
                Direction
              </div>
              <div className="flex text-sm gap-1 items-center">
                {info.directedOnly ? (
                  <span className="text-xs font-light text-border-hover">
                    (always directed)
                  </span>
                ) : (
                  <></>
                )}
                {(
                  [
                    ["undirected", "Undirected"],
                    ["directed", "Directed"],
                    ["random", "Random"],
                  ] as [RandomDirection, string][]
                ).map(([d, label]) => (
                  <button
                    key={d}
                    disabled={info.directedOnly}
                    className={`${chip(direction === d)} ${
                    info.directedOnly ? "cursor-not-allowed opacity-60" : "" }`}
                    onClick={() => {
                      setRandomizerConfig((c) => ({ ...c, direction: d }));
                      store("randomizerDirection", d);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <CountField
              label={grid ? "Rows (r)" : "Node Count (n)"}
              idBase="randomizerNodeCount"
              storeBase="randomizerNode"
              value={randomizerConfig.nodeCount}
              max={randomizerConfig.nodeCountMax}
              random={randomizerConfig.nodeRandom}
              onChange={(p) =>
                setRandomizerConfig((c) => ({
                  ...c,
                  ...(p.value !== undefined && { nodeCount: p.value }),
                  ...(p.max !== undefined && { nodeCountMax: p.max }),
                  ...(p.random !== undefined && { nodeRandom: p.random }),
                }))
              }
            />

            {info.params === "n" ? (
              <></>
            ) : (
              <CountField
                label={grid ? "Cols (c)" : "Edge Count (m)"}
                idBase="randomizerEdgeCount"
                storeBase="randomizerEdge"
                value={randomizerConfig.edgeCount}
                max={randomizerConfig.edgeCountMax}
                random={randomizerConfig.edgeRandom}
                onChange={(p) =>
                  setRandomizerConfig((c) => ({
                    ...c,
                    ...(p.value !== undefined && { edgeCount: p.value }),
                    ...(p.max !== undefined && { edgeCountMax: p.max }),
                    ...(p.random !== undefined && { edgeRandom: p.random }),
                  }))
                }
              />
            )}

            {info.params !== "nm" ? (
              <></>
            ) : (
              <div className="flex justify-between items-center">
                <div>Connected</div>
                <label className="relative inline w-12">
                  <input
                    type="checkbox"
                    checked={randomizerConfig.connected}
                    id="randomizerConnected"
                    className="peer invisible"
                    onChange={() => {
                      const flipped = !randomizerConfig.connected;
                      setRandomizerConfig({
                        ...randomizerConfig,
                        connected: flipped,
                      });
                      localStorage.setItem(
                        "randomizerConnected",
                        flipped ? "true" : "false",
                      );
                    }}
                  />
                  <span
                    className="absolute top-0 left-0 w-12 h-6 cursor-pointer
                      rounded-full bg-toggle-uncheck border-none transition-all
                      duration-75 hover:bg-toggle-hover
                      peer-checked:bg-toggle-check"
                  ></span>
                  <span
                    className="absolute top-0.5 left-0.5 w-5 h-5
                      bg-toggle-circle rounded-full transition-all duration-75
                      cursor-pointer peer-checked:translate-x-6"
                  ></span>
                </label>
              </div>
            )}

            {info.id === "general" ? (
              <ToggleRow
                label="Self-loops"
                title="Allow edges from a node to itself (drawn, ignored by algorithms)"
                id="randomizerSelfLoops"
                checked={randomizerConfig.selfLoops}
                onChange={(v) => {
                  setRandomizerConfig({ ...randomizerConfig, selfLoops: v });
                  store("randomizerSelfLoops", String(v));
                }}
              />
            ) : (
              <></>
            )}

            {info.id === "general" ||
            info.id === "dag" ||
            info.id === "bipartite" ? (
              <ToggleRow
                label="Multi-edges"
                title="Allow repeated edges between the same pair of nodes"
                id="randomizerMultiEdges"
                checked={randomizerConfig.multiEdges}
                onChange={(v) => {
                  setRandomizerConfig({ ...randomizerConfig, multiEdges: v });
                  store("randomizerMultiEdges", String(v));
                }}
              />
            ) : (
              <></>
            )}

            <div className="flex justify-between items-center">
              <div title="Randomly relabel nodes and shuffle the edge order">
                Shuffle ids
              </div>
              <label className="relative inline w-12">
                <input
                  type="checkbox"
                  checked={randomizerConfig.shuffle}
                  id="randomizerShuffle"
                  className="peer invisible"
                  onChange={() => {
                    const flipped = !randomizerConfig.shuffle;
                    setRandomizerConfig({
                      ...randomizerConfig,
                      shuffle: flipped,
                    });
                    localStorage.setItem(
                      "randomizerShuffle",
                      flipped ? "true" : "false",
                    );
                  }}
                />
                <span
                  className="absolute top-0 left-0 w-12 h-6 cursor-pointer
                    rounded-full bg-toggle-uncheck border-none transition-all
                    duration-75 hover:bg-toggle-hover
                    peer-checked:bg-toggle-check"
                ></span>
                <span
                  className="absolute top-0.5 left-0.5 w-5 h-5 bg-toggle-circle
                    rounded-full transition-all duration-75 cursor-pointer
                    peer-checked:translate-x-6"
                ></span>
              </label>
            </div>

            <div className="flex justify-between items-center">
              <div>Node Label</div>
              <label className="relative inline w-12">
                <input
                  type="checkbox"
                  checked={randomizerConfig.hasNodeLabel}
                  id="randomizerHasNodeLabel"
                  className="peer invisible"
                  onChange={() => {
                    const flipped = !randomizerConfig.hasNodeLabel;
                    setRandomizerConfig({
                      ...randomizerConfig,
                      hasNodeLabel: flipped,
                    });
                    localStorage.setItem(
                      "randomizerHasNodeLabel",
                      flipped ? "true" : "false",
                    );
                  }}
                />
                <span
                  className="absolute top-0 left-0 w-12 h-6 cursor-pointer
                    rounded-full bg-toggle-uncheck border-none transition-all
                    duration-75 hover:bg-toggle-hover
                    peer-checked:bg-toggle-check"
                ></span>
                <span
                  className="absolute top-0.5 left-0.5 w-5 h-5 bg-toggle-circle
                    rounded-full transition-all duration-75 cursor-pointer
                    peer-checked:translate-x-6"
                ></span>
              </label>
            </div>

            {!randomizerConfig.hasNodeLabel ? (
              <></>
            ) : (
              <div className="flex justify-between items-center">
                <div>Inclusive Range [min, max]</div>
                <div className="flex space-x-3 items-center">
                  <input
                    type="text"
                    id="randomizerNodeLabelMin"
                    defaultValue={randomizerConfig.nodeLabelMin}
                    className="outline-none px-2 py-1 bg-ovr-darkened rounded-md
                      w-12 opacity-50 focus:opacity-100 text-center"
                    onKeyDown={handleTextAreaKeyDown}
                    onChange={(e) => {
                      setRandomizerConfig({
                        ...randomizerConfig,
                        nodeLabelMin: e.target.value,
                      });
                      localStorage.setItem(
                        "randomizerNodeLabelMin",
                        e.target.value,
                      );
                    }}
                  ></input>
                  <div className="font-bold text-toggle-uncheck">{"=>"}</div>
                  <input
                    type="text"
                    id="randomizerNodeLabelMax"
                    defaultValue={randomizerConfig.nodeLabelMax}
                    className="outline-none px-2 py-1 bg-ovr-darkened rounded-md
                      w-12 opacity-50 focus:opacity-100 text-center"
                    onKeyDown={handleTextAreaKeyDown}
                    onChange={(e) => {
                      setRandomizerConfig({
                        ...randomizerConfig,
                        nodeLabelMax: e.target.value,
                      });
                      localStorage.setItem(
                        "randomizerNodeLabelMax",
                        e.target.value,
                      );
                    }}
                  ></input>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center">
              <div title="Give every node a random integer weight (written to Node weights)">
                Node Weights
              </div>
              <label className="relative inline w-12">
                <input
                  type="checkbox"
                  checked={randomizerConfig.hasNodeWeight}
                  id="randomizerHasNodeWeight"
                  className="peer invisible"
                  onChange={() => {
                    const flipped = !randomizerConfig.hasNodeWeight;
                    setRandomizerConfig((c) => ({
                      ...c,
                      hasNodeWeight: flipped,
                    }));
                    store("randomizerHasNodeWeight", String(flipped));
                  }}
                />
                <span
                  className="absolute top-0 left-0 w-12 h-6 cursor-pointer
                    rounded-full bg-toggle-uncheck border-none transition-all
                    duration-75 hover:bg-toggle-hover
                    peer-checked:bg-toggle-check"
                ></span>
                <span
                  className="absolute top-0.5 left-0.5 w-5 h-5 bg-toggle-circle
                    rounded-full transition-all duration-75 cursor-pointer
                    peer-checked:translate-x-6"
                ></span>
              </label>
            </div>

            {!randomizerConfig.hasNodeWeight ? (
              <></>
            ) : (
              <div className="flex justify-between items-center">
                <div>Weight range [min, max]</div>
                <div className="flex space-x-3 items-center">
                  <input
                    type="text"
                    placeholder="min"
                    id="randomizerNodeWeightMin"
                    defaultValue={randomizerConfig.nodeWeightMin}
                    className="outline-none px-2 py-1 bg-ovr-darkened rounded-md
                      w-12 opacity-50 focus:opacity-100 text-center"
                    onKeyDown={handleTextAreaKeyDown}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRandomizerConfig((c) => ({ ...c, nodeWeightMin: v }));
                      store("randomizerNodeWeightMin", v);
                    }}
                  ></input>
                  <div className="font-bold text-toggle-uncheck">{"=>"}</div>
                  <input
                    type="text"
                    placeholder="max"
                    id="randomizerNodeWeightMax"
                    defaultValue={randomizerConfig.nodeWeightMax}
                    className="outline-none px-2 py-1 bg-ovr-darkened rounded-md
                      w-12 opacity-50 focus:opacity-100 text-center"
                    onKeyDown={handleTextAreaKeyDown}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRandomizerConfig((c) => ({ ...c, nodeWeightMax: v }));
                      store("randomizerNodeWeightMax", v);
                    }}
                  ></input>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center">
              <div title="Give every edge a random integer weight (off = unweighted)">
                Edge Weights
              </div>
              <label className="relative inline w-12">
                <input
                  type="checkbox"
                  checked={randomizerConfig.hasEdgeLabel}
                  id="randomizerHasEdgeLabel"
                  className="peer invisible"
                  onChange={() => {
                    const flipped = !randomizerConfig.hasEdgeLabel;
                    setRandomizerConfig({
                      ...randomizerConfig,
                      hasEdgeLabel: flipped,
                    });
                    localStorage.setItem(
                      "randomizerHasEdgeLabel",
                      flipped ? "true" : "false",
                    );
                  }}
                />
                <span
                  className="absolute top-0 left-0 w-12 h-6 cursor-pointer
                    rounded-full bg-toggle-uncheck border-none transition-all
                    duration-75 hover:bg-toggle-hover
                    peer-checked:bg-toggle-check"
                ></span>
                <span
                  className="absolute top-0.5 left-0.5 w-5 h-5 bg-toggle-circle
                    rounded-full transition-all duration-75 cursor-pointer
                    peer-checked:translate-x-6"
                ></span>
              </label>
            </div>

            {!randomizerConfig.hasEdgeLabel ? (
              <></>
            ) : (
              <div className="flex justify-between items-center">
                <div>Weight range [min, max]</div>
                <div className="flex space-x-3 items-center">
                  <input
                    type="text"
                    placeholder="min"
                    id="randomizerEdgeLabelMin"
                    defaultValue={randomizerConfig.edgeLabelMin}
                    className="outline-none px-2 py-1 bg-ovr-darkened rounded-md
                      w-12 opacity-50 focus:opacity-100 text-center"
                    onKeyDown={handleTextAreaKeyDown}
                    onChange={(e) => {
                      setRandomizerConfig({
                        ...randomizerConfig,
                        edgeLabelMin: e.target.value,
                      });
                      localStorage.setItem(
                        "randomizerEdgeLabelMin",
                        e.target.value,
                      );
                    }}
                  ></input>
                  <div className="font-bold text-toggle-uncheck">{"=>"}</div>
                  <input
                    type="text"
                    placeholder="max"
                    id="randomizerEdgeLabelMax"
                    defaultValue={randomizerConfig.edgeLabelMax}
                    className="outline-none px-2 py-1 bg-ovr-darkened rounded-md
                      w-12 opacity-50 focus:opacity-100 text-center"
                    onKeyDown={handleTextAreaKeyDown}
                    onChange={(e) => {
                      setRandomizerConfig({
                        ...randomizerConfig,
                        edgeLabelMax: e.target.value,
                      });
                      localStorage.setItem(
                        "randomizerEdgeLabelMax",
                        e.target.value,
                      );
                    }}
                  ></input>
                </div>
              </div>
            )}
          </div>

          {shownError !== undefined ? (
            <div
              className="border-2 border-format-bad-border rounded-md px-2 py-1
                text-sm text-format-bad-border"
            >
              {shownError}
            </div>
          ) : (
            <div className="text-sm font-light text-border-hover truncate">
              {summarizeRandomizer(randomizerConfig)}
            </div>
          )}

          <div className="flex justify-around">
            <button
              className="h-7 bg-randomize hover:bg-randomize-hover rounded-md
                px-2 py-1 inline-flex items-center justify-center font-semibold
                disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={err !== undefined}
              title="Generate into the current tab (overwrites it)"
              onClick={() => {
                try {
                  const result = generateRandom(randomizerConfig);
                  setDirected(result.directed);
                  setRandomizer(false);
                  window.dispatchEvent(
                    new CustomEvent("randomize", {
                      detail: { id: currentId, result },
                    }),
                  );
                } catch (e) {
                  setGenError(e instanceof Error ? e.message : String(e));
                }
              }}
            >
              Generate
            </button>
            <button
              className={`h-7 border-2 border-format-ok-border bg-block
                rounded-md px-2 py-1 inline-flex items-center justify-center
                hover:bg-format-ok-border hover:bg-opacity-20
                active:bg-opacity-50 font-semibold text-format-ok-border`}
              onClick={() => {
                setRandomizer(false);
              }}
            >
              Exit
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
