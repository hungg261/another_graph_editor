import { TestCases } from "../types";
import { GraphInput } from "./GraphInput";
import { InputTab } from "./InputTab";
import { createTestCase } from "./createTestCase";
import { Randomizer } from "../types";
import { StructureBuilder } from "./StructureBuilder";
import { BuilderMode, BuilderModeSwitch } from "./BuilderModeSwitch";
import { TransformPanel } from "./TransformPanel";
import { toEdgeLines, toLabelLines } from "./graphTransforms";
import { queueSnapshot, tabHandle } from "./tabHandles";
import { TabSelectionBar } from "./TabSelectionBar";
import {
  afterDelete,
  allHidden,
  allSelected,
  hideToggle,
  invertSelected,
  rangeSelected,
  toggleSelected,
} from "./tabSelection";

import { useEffect, useState } from "react";

interface Props {
  tabs: number[];
  setTabs: React.Dispatch<React.SetStateAction<number[]>>;
  inputs: number[];
  setInputs: React.Dispatch<React.SetStateAction<number[]>>;
  testCases: TestCases;
  setTestCases: React.Dispatch<React.SetStateAction<TestCases>>;
  testCaseNumber: number;
  setTestCaseNumber: React.Dispatch<React.SetStateAction<number>>;
  currentId: number;
  setCurrentId: React.Dispatch<React.SetStateAction<number>>;
  directed: boolean;
  setDirected: React.Dispatch<React.SetStateAction<boolean>>;
  setInit: React.Dispatch<React.SetStateAction<boolean>>;
  setRandomizer: React.Dispatch<React.SetStateAction<boolean>>;
  randomizerConfig: Randomizer;
  relaxed: boolean;
  setRelaxed: (on: boolean) => void;
  builderMode: BuilderMode;
  setBuilderMode: (m: BuilderMode) => void;
  builderOpen: boolean;
  setBuilderOpen: React.Dispatch<React.SetStateAction<boolean>>;
  hiddenTabs: Set<number>;
  setHiddenTabs: React.Dispatch<React.SetStateAction<Set<number>>>;
}

export function InputTabs({
  tabs,
  setTabs,
  inputs,
  setInputs,
  testCases,
  setTestCases,
  testCaseNumber,
  setTestCaseNumber,
  currentId,
  setCurrentId,
  directed,
  setDirected,
  setInit,
  setRandomizer,
  randomizerConfig,
  relaxed,
  setRelaxed,
  builderMode,
  setBuilderMode,
  builderOpen,
  setBuilderOpen,
  hiddenTabs,
  setHiddenTabs,
}: Props) {
  useEffect(() => {
    const newInputs: number[] = [];
    testCases.forEach((_, caseNumber) => {
      newInputs.push(caseNumber);
    });
    setInputs(newInputs);
  }, [testCases]);

  // NOTE: selecting several testcases (see tabSelection): a mode with its own
  // bar; a plain click picks tabs instead of showing them while it is on
  const [selecting, setSelecting] = useState<boolean>(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [anchor, setAnchor] = useState<number | undefined>(undefined);

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
    setAnchor(undefined);
  };

  // NOTE: a tab that is gone cannot stay selected
  useEffect(() => {
    setSelected((sel) => {
      const kept = [...sel].filter((t) => tabs.includes(t));
      return kept.length === sel.size ? sel : new Set(kept);
    });
    setAnchor((a) => (a !== undefined && tabs.includes(a) ? a : undefined));
  }, [tabs]);

  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        setSelecting(false);
        setSelected(new Set());
        setAnchor(undefined);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting]);

  const onSelect = (id: number, mods: { ctrl: boolean; shift: boolean }) => {
    setSelecting(true);
    if (mods.shift) {
      // NOTE: the range runs from the last tab picked (or the one shown)
      const from = anchor ?? currentId;
      setAnchor(from);
      setSelected((sel) => rangeSelected(tabs, from, id, sel));
    } else {
      setAnchor(id);
      setSelected((sel) => toggleSelected(sel, id));
    }
  };

  // NOTE: one way to delete, for the ✕ of a tab and for the selection
  const deleteTabs = (ids: Set<number>) => {
    const left = afterDelete(tabs, currentId, ids);
    if (left === undefined) return;
    setCurrentId(left.current);
    setTabs(left.tabs);
    setTestCases((cases) => {
      const next = new Map(cases);
      for (const id of ids) next.delete(id);
      return next;
    });
    setHiddenTabs((hidden) => {
      const next = new Set(hidden);
      for (const id of ids) next.delete(id);
      return next.size === hidden.size ? hidden : next;
    });
  };

  // NOTE: each copy starts from everything the original's input holds; the
  // i-th copy is tab testCaseNumber + i + 1 (createTestCase counts up)
  const duplicateTabs = (ids: number[]) => {
    ids.forEach((id, i) => {
      const snap = tabHandle(id)?.capture();
      if (snap !== undefined) queueSnapshot(testCaseNumber + i + 1, snap);
      createTestCase(
        testCaseNumber + i,
        setTestCaseNumber,
        setTestCases,
        setTabs,
        setCurrentId,
        undefined,
        undefined,
        // NOTE: the new tab must start in the format it is copied into, or its
        // first parse would read the wrong boxes
        snap?.format ?? "edges",
      );
    });
  };

  return (
    <>
      <div
        className="font-jetbrains flex flex-col m-0 lg:absolute lg:top-4
          lg:bottom-14 lg:w-1/4 hover:border-border-hover lg:left-1/24
          xl:left-5/200 xl:w-1/5 space-y-3 z-10 w-[95%] mx-auto mt-4 lg:m-0
          lg:overflow-y-auto lg:overflow-x-hidden lg:pb-2 lg:pr-1 thin-scrollbar
          [&>*]:shrink-0"
      >
        <div className="flex space-x-3 items-start">
          {/* NOTE: only the tabs scroll; + and Init always stay visible. The
              padding on every side leaves room for the corner buttons of a
              tab, which stick out of it and would be clipped otherwise */}
          <div
            className="flex space-x-3 overflow-x-auto no-scrollbar pt-2 pr-2
              pb-2 pl-2 -mb-2 min-w-0 flex-1"
          >
            {tabs.map((tab, idx) => (
              <InputTab
                key={tab}
                tabId={tab}
                positionIdx={idx}
                currentId={currentId}
                tabs={tabs}
                setCurrentId={setCurrentId}
                hidden={hiddenTabs.has(tab)}
                setHiddenTabs={setHiddenTabs}
                onDuplicate={(id) => duplicateTabs([id])}
                onDelete={(id) => deleteTabs(new Set([id]))}
                selecting={selecting}
                selected={selected.has(tab)}
                onSelect={onSelect}
              />
            ))}
          </div>
          <div className="flex space-x-2 shrink-0 mt-2">
            <button
              className="hover:bg-format-ok-hover duration-150 ease-in-out
                transition hover:rounded-3xl bg-format-ok rounded-md px-2 py-1
                w-7 h-7 inline-flex items-center justify-center border-2
                border-format-ok-border active:bg-format-ok-active
                font-semibold"
              title="Add a testcase"
              onClick={() => {
                createTestCase(
                  testCaseNumber,
                  setTestCaseNumber,
                  setTestCases,
                  setTabs,
                  setCurrentId,
                  {
                    nodeLabels: "",
                    roots: "",
                    edges: "",
                  },
                  undefined,
                );
              }}
            >
              +
            </button>
            <button
              className={`h-7 border-2 border-border bg-block
                hover:border-border-hover hover:bg-bg-tab-hover rounded-md px-2
                py-1 inline-flex items-center justify-center
                active:bg-tab-active font-semibold`}
              onClick={() => setInit(true)}
            >
              Init
            </button>
          </div>
        </div>

        <div
          className="flex items-center text-sm gap-1"
          title="Applies to every testcase"
        >
          {(
            [
              [false, "Undirected"],
              [true, "Directed"],
            ] as [boolean, string][]
          ).map(([d, label]) => (
            <button
              key={label}
              className={`px-2 rounded-md ${
              directed === d
                  ? "bg-clear-hover"
                  : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                    hover:bg-opacity-50`
              }`}
              onClick={() => setDirected(d)}
            >
              {label}
            </button>
          ))}
          {/* NOTE: only worth a button once there are several testcases */}
          {tabs.length >= 3 ? (
            <button
              className={`ml-auto text-xs font-light ${
                selecting ? "text-text" : "text-border-hover hover:text-text"
              }`}
              aria-pressed={selecting}
              title="Select several testcases (or Ctrl-click, Shift-click)"
              onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
            >
              Select
            </button>
          ) : (
            <></>
          )}
        </div>

        {selecting ? (
          <TabSelectionBar
            count={selected.size}
            total={tabs.length}
            allHidden={allHidden(hiddenTabs, selected)}
            onAll={() => setSelected(allSelected(tabs))}
            onInvert={() => setSelected(invertSelected(tabs, selected))}
            onToggleHidden={() =>
              setHiddenTabs((hidden) => hideToggle(hidden, selected))
            }
            onDuplicate={() => {
              duplicateTabs(tabs.filter((t) => selected.has(t)));
              stopSelecting();
            }}
            onDelete={() => {
              deleteTabs(selected);
              stopSelecting();
            }}
            onDone={stopSelecting}
          />
        ) : (
          <></>
        )}

        {builderOpen && builderMode === "text" ? (
          <StructureBuilder
            key={currentId}
            currentId={currentId}
            relaxed={relaxed}
            setRelaxed={setRelaxed}
            close={() => setBuilderOpen(false)}
            switcher={
              <BuilderModeSwitch mode={builderMode} setMode={setBuilderMode} />
            }
          />
        ) : (
          <></>
        )}
        {builderOpen && builderMode === "graph" ? (
          <TransformPanel
            key={currentId}
            graph={(() => {
              const tc = testCases.get(currentId);
              if (tc === undefined) return undefined;
              return tc.inputFormat === "parentChild"
                ? tc.graphParChild
                : tc.graphEdges;
            })()}
            directed={directed}
            close={() => setBuilderOpen(false)}
            switcher={
              <BuilderModeSwitch mode={builderMode} setMode={setBuilderMode} />
            }
            replace={(r, emptyLabel) =>
              tabHandle(currentId)?.replace(
                toEdgeLines(r),
                toLabelLines(r, emptyLabel),
              )
            }
            create={(r, emptyLabel) => {
              createTestCase(
                testCaseNumber,
                setTestCaseNumber,
                setTestCases,
                setTabs,
                setCurrentId,
                {
                  nodeLabels: toLabelLines(r, emptyLabel),
                  roots: "",
                  edges: toEdgeLines(r),
                },
                undefined,
              );
            }}
          />
        ) : (
          <></>
        )}

        <ul>
          {inputs.map((input) => (
            <GraphInput
              key={input}
              testCases={testCases}
              setTestCases={setTestCases}
              inputId={input}
              currentId={currentId}
              directed={directed}
              setDirected={setDirected}
              setRandomizer={setRandomizer}
              randomizerConfig={randomizerConfig}
              hidden={builderOpen}
            />
          ))}
        </ul>
      </div>
    </>
  );
}
