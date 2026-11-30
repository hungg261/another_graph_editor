import { InputTabs } from "./components/InputTabs";

import { GraphCanvas } from "./components/GraphCanvas";
import { GraphSettings } from "./components/GraphSettings";

import { CornerBar } from "./components/CornerBar";
import { InitScreen } from "./components/InitScreen";
import { RandomizerScreen } from "./components/RandomizerScreen";
import { LayoutHint } from "./components/LayoutHint";
import { SmartPasteHint } from "./components/SmartPasteHint";
import { BuilderMode } from "./components/BuilderModeSwitch";
import { ExportScreen } from "./components/ExportScreen";
import { ImportScreen } from "./components/ImportScreen";
import { ShareButtons } from "./components/ShareButtons";
import { SharedAppearanceBar } from "./components/SharedAppearanceBar";
import { ModalPortal } from "./components/ModalPortal";
import { ShortcutsScreen } from "./components/ShortcutsScreen";
import { useShortcuts } from "./components/useShortcuts";

import { Settings } from "./types";
import { SettingsFormat } from "./types";
import { TestCase, TestCases } from "./types";
import { Randomizer, RandomDirection, GraphKind } from "./types";
import { KINDS } from "./components/generator";
import { SettingsFormatList } from "./types";

import { getDefaultGraph } from "./components/utils";

import { useEffect, useRef, useState } from "react";
import {
  applySharedInputs,
  sharedDirected,
  sharedSettings,
  sharedAppearance,
  sharedTestCases,
} from "./components/shareState";

function loadKind(): GraphKind {
  const saved = localStorage.getItem("randomizerKind");
  const found = KINDS.find((k) => k.id === saved);
  if (found !== undefined) return found.id;
  // NOTE: older versions had a "tree" toggle instead of graph kinds
  return localStorage.getItem("randomizerTree") === "true" ? "tree" : "general";
}

function loadDirection(): RandomDirection {
  const saved = localStorage.getItem("randomizerDirection");
  return saved === "directed" || saved === "random" ? saved : "undirected";
}

function App() {
  // NOTE: the shared state is decoded before the first render (main.tsx)
  const [SHARED] = useState(sharedTestCases);
  const SHARED_IDS = SHARED === undefined ? [0] : [...SHARED.keys()];

  const [testCaseNumber, setTestCaseNumber] = useState<number>(
    SHARED_IDS.length - 1,
  );
  const [currentId, setCurrentId] = useState<number>(0);
  const [testCases, setTestCases] = useState<TestCases>(() => {
    if (SHARED !== undefined) return SHARED;
    const init = new Map<number, TestCase>();
    init.set(0, {
      graphEdges: getDefaultGraph(),
      graphParChild: getDefaultGraph(),
      inputFormat: "edges",
    });
    return init;
  });

  const [directed, setDirected] = useState<boolean>(sharedDirected() ?? false);

  const [tabs, setTabs] = useState<number[]>(SHARED_IDS);
  const [inputs, setInputs] = useState<number[]>(SHARED_IDS);

  // NOTE: tabs whose graph is temporarily hidden on the canvas (not saved)
  const [hiddenTabs, setHiddenTabs] = useState<Set<number>>(new Set());
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  useEffect(() => applySharedInputs(), []);

  // NOTE: the language toggle was removed; drop the key it used to leave behind
  useEffect(() => {
    try {
      localStorage.removeItem("language");
    } catch {
      // storage can be unavailable (private mode); nothing to clean up then
    }
  }, []);

  // NOTE: the viewer's own settings, before a link's were applied on top
  const ownSettings = useRef<Settings | undefined>(undefined);
  const [sharedLook] = useState(sharedAppearance);

  const [settings, setSettings] = useState<Settings>(() => {
    const base: Settings = {
    drawMode: "move",
    expandedCanvas: false,
    markBorder: "double",
    markColor: 1,
    labelOffset: 0,
    darkMode:
      localStorage.getItem("darkMode") !== null
        ? localStorage.getItem("darkMode") === "true"
        : false,
    nodeRadius:
      localStorage.getItem("nodeRadius") !== null
        ? Number.parseInt(localStorage.getItem("nodeRadius")!)
        : 21,
    fontSize:
      localStorage.getItem("fontSize") !== null
        ? Number.parseInt(localStorage.getItem("fontSize")!)
        : 15,
    nodeBorderWidthHalf:
      localStorage.getItem("nodeBorderWidthHalf") !== null
        ? Number.parseFloat(localStorage.getItem("nodeBorderWidthHalf")!)
        : 1,
    edgeBorderWidthHalf:
      localStorage.getItem("edgeBorderWidthHalf") !== null
        ? Number.parseFloat(localStorage.getItem("edgeBorderWidthHalf")!)
        : 1,
    edgeLength:
      localStorage.getItem("edgeLength") !== null
        ? Number.parseFloat(localStorage.getItem("edgeLength")!)
        : 80,
    edgeLabelSeparation:
      localStorage.getItem("edgeLabelSeparation") !== null
        ? Number.parseFloat(localStorage.getItem("edgeLabelSeparation")!)
        : 14,
    penThickness:
      localStorage.getItem("penThickness") !== null
        ? Number.parseFloat(localStorage.getItem("penThickness")!)
        : 1,
    penTransparency:
      localStorage.getItem("penTransparency") !== null
        ? Number.parseFloat(localStorage.getItem("penTransparency")!)
        : 0,
    eraserRadius:
      localStorage.getItem("eraserRadius") !== null
        ? Number.parseFloat(localStorage.getItem("eraserRadius")!)
        : 10,
    textSize:
      localStorage.getItem("textSize") !== null
        ? Number.parseFloat(localStorage.getItem("textSize")!)
        : 20,
    textBold: localStorage.getItem("textBold") === "true",
    textItalic: localStorage.getItem("textItalic") === "true",
    textStrike: localStorage.getItem("textStrike") === "true",
    tension:
      localStorage.getItem("tension") !== null
        ? Number.parseFloat(localStorage.getItem("tension")!)
        : 1.6,
    nodeRepulsion:
      localStorage.getItem("nodeRepulsion") !== null
        ? Number.parseFloat(localStorage.getItem("nodeRepulsion")!)
        : 0.24,
    testCaseBoundingBoxes: true,
    showComponents: false,
    showEBCC: false,
    showVBCC: false,
    showBridges: false,
    showMSTs: false,
    showSecondMST: false,
    showMSTQuery: false,
    showShortestPaths: false,
    showTopoSort: false,
    showTreeDiameter: false,
    showTreeInfo: false,
    showEuler: false,
    showFlow: false,
    showMatching: false,
    showMinCostFlow: false,
    showKShortest: false,
    showDiff: false,
    showDfsOrder: false,
    showCycle: false,
    showCondensation: false,
    showCentroid: false,
    showHLD: false,
    showSack: false,
    showCentroidDecomp: false,
    showVirtualTree: false,
    showTreeDp: false,
    spSource: "",
    spTarget: "",
    treeRoot: "",
    lcaU: "",
    lcaV: "",
    flowSource: "",
    flowSink: "",
    mcfSource: "",
    mcfSink: "",
    ksSource: "",
    ksTarget: "",
    ksK: "3",
    diffExpected: -1,
    diffOutput: -1,
    matchingKind: "max",
    dfsRoot: "",
    vtNodes: "",
    treeDpKind: "mis",
    secondMstKind: "strict",
    mqU: "",
    mqV: "",
    mqW: "",
    treeMode: false,
    bipartiteMode: false,
    lockMode: false,
    markedNodes:
      localStorage.getItem("markedNodes") !== null
        ? localStorage.getItem("markedNodes") == "true"
        : false,
    fixedMode: false,
    multiedgeMode: true,
    edgePhysics:
      localStorage.getItem("edgePhysics") !== null
        ? localStorage.getItem("edgePhysics") == "true"
        : true,
    settingsFormat:
      localStorage.getItem("settingsFormat") !== null &&
      SettingsFormatList.includes(
        localStorage.getItem("settingsFormat") as string,
      )
        ? (localStorage.getItem("settingsFormat") as SettingsFormat)
        : "modes",
    gridMode: false,
    topoMode: false,
    relaxedMode: false,
    };
    ownSettings.current = base;
    return { ...base, ...sharedSettings() };
  });

  const [init, setInit] = useState<boolean>(false);
  const [randomizer, setRandomizer] = useState<boolean>(false);
  const [builderOpen, setBuilderOpen] = useState<boolean>(false);
  const [builderMode, setBuilderMode] = useState<BuilderMode>("text");
  // NOTE: the panel works on one tab; another tab starts without it
  useEffect(() => setBuilderOpen(false), [currentId]);
  useEffect(() => {
    const open = () => {
      setBuilderMode("text");
      setBuilderOpen(true);
    };
    window.addEventListener("openbuilder", open);
    return () => window.removeEventListener("openbuilder", open);
  }, []);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);

  useShortcuts(setSettings, () => setShortcutsOpen((open) => !open));

  const [randomizerConfig, setRandomizerConfig] = useState<Randomizer>({
    indexing:
      localStorage.getItem("randomizerIndexing") !== null
        ? parseInt(localStorage.getItem("randomizerIndexing")!)
        : 0,
    nodeCount:
      localStorage.getItem("randomizerNodeCount") !== null
        ? localStorage.getItem("randomizerNodeCount")!
        : "",
    edgeCount:
      localStorage.getItem("randomizerEdgeCount") !== null
        ? localStorage.getItem("randomizerEdgeCount")!
        : "",
    nodeCountMax: localStorage.getItem("randomizerNodeCountMax") ?? "",
    nodeRandom: localStorage.getItem("randomizerNodeRandom") === "true",
    edgeCountMax: localStorage.getItem("randomizerEdgeCountMax") ?? "",
    edgeRandom: localStorage.getItem("randomizerEdgeRandom") === "true",
    connected:
      localStorage.getItem("randomizerConnected") !== null
        ? localStorage.getItem("randomizerConnected")! == "true"
        : false,
    selfLoops: localStorage.getItem("randomizerSelfLoops") === "true",
    multiEdges: localStorage.getItem("randomizerMultiEdges") === "true",
    kind: loadKind(),
    direction: loadDirection(),
    shuffle: localStorage.getItem("randomizerShuffle") !== "false",
    hasNodeLabel:
      localStorage.getItem("randomizerHasNodeLabel") !== null
        ? localStorage.getItem("randomizerHasNodeLabel")! == "true"
        : false,
    nodeLabelMin:
      localStorage.getItem("randomizerNodeLabelMin") !== null
        ? localStorage.getItem("randomizerNodeLabelMin")!
        : "1",
    nodeLabelMax:
      localStorage.getItem("randomizerNodeLabelMax") !== null
        ? localStorage.getItem("randomizerNodeLabelMax")!
        : "10",
    hasEdgeLabel:
      localStorage.getItem("randomizerHasEdgeLabel") !== null
        ? localStorage.getItem("randomizerHasEdgeLabel")! == "true"
        : false,
    edgeLabelMin:
      localStorage.getItem("randomizerEdgeLabelMin") !== null
        ? localStorage.getItem("randomizerEdgeLabelMin")!
        : "1",
    edgeLabelMax:
      localStorage.getItem("randomizerEdgeLabelMax") !== null
        ? localStorage.getItem("randomizerEdgeLabelMax")!
        : "20",
    hasNodeWeight: localStorage.getItem("randomizerHasNodeWeight") === "true",
    nodeWeightMin: localStorage.getItem("randomizerNodeWeightMin") ?? "1",
    nodeWeightMax: localStorage.getItem("randomizerNodeWeightMax") ?? "10",
  });

  return (
    <>
      <div
        className={
          settings.darkMode
            ? `dark bg-ovr text-text absolute w-full flex flex-col lg:block
              lg:h-screen overflow-x-hidden overflow-y-auto lg:overflow-hidden
              no-scrollbar`
            : `light bg-ovr text-text absolute w-full flex flex-col lg:block
              lg:h-screen overflow-x-hidden overflow-y-auto lg:overflow-hidden
              no-scrollbar`
        }
      >
        {/* NOTE: modals render here (see ModalPortal), above every column */}
        <div id="modal-root"></div>

        {init ? (
          <ModalPortal>
            <InitScreen
              setInit={setInit}
              testCaseNumber={testCaseNumber}
              setTestCaseNumber={setTestCaseNumber}
              setTestCases={setTestCases}
              setTabs={setTabs}
              setCurrentId={setCurrentId}
            />
          </ModalPortal>
        ) : (
          <></>
        )}

        <LayoutHint settings={settings} setSettings={setSettings} />
        <SmartPasteHint
          directed={directed}
          testCaseNumber={testCaseNumber}
          setTestCaseNumber={setTestCaseNumber}
          setTestCases={setTestCases}
          setTabs={setTabs}
          setCurrentId={setCurrentId}
        />

        {randomizer ? (
          <ModalPortal>
            <RandomizerScreen
              setRandomizer={setRandomizer}
              randomizerConfig={randomizerConfig}
              setRandomizerConfig={setRandomizerConfig}
              currentId={currentId}
              setDirected={setDirected}
            />
          </ModalPortal>
        ) : (
          <></>
        )}

        {exportOpen ? (
          <ModalPortal>
            <ExportScreen
              settings={settings}
              setExport={setExportOpen}
              testCases={testCases}
              directed={directed}
              tabs={tabs}
              currentId={currentId}
            />
          </ModalPortal>
        ) : (
          <></>
        )}

        {importOpen ? (
          <ModalPortal>
            <ImportScreen setImport={setImportOpen} />
          </ModalPortal>
        ) : (
          <></>
        )}

        {shortcutsOpen ? (
          <ModalPortal>
            <ShortcutsScreen close={() => setShortcutsOpen(false)} />
          </ModalPortal>
        ) : (
          <></>
        )}

        <InputTabs
          tabs={tabs}
          setTabs={setTabs}
          inputs={inputs}
          setInputs={setInputs}
          testCases={testCases}
          setTestCases={setTestCases}
          testCaseNumber={testCaseNumber}
          setTestCaseNumber={setTestCaseNumber}
          currentId={currentId}
          setCurrentId={setCurrentId}
          directed={directed}
          setDirected={setDirected}
          setInit={setInit}
          setRandomizer={setRandomizer}
          randomizerConfig={randomizerConfig}
          relaxed={settings.relaxedMode}
          setRelaxed={(on) => setSettings((s) => ({ ...s, relaxedMode: on }))}
          builderMode={builderMode}
          setBuilderMode={setBuilderMode}
          builderOpen={builderOpen}
          setBuilderOpen={setBuilderOpen}
          hiddenTabs={hiddenTabs}
          setHiddenTabs={setHiddenTabs}
        />

        <div className="relative z-0 order-first lg:order-none">
          <GraphCanvas
            testCases={testCases}
            directed={directed}
            settings={settings}
            setSettings={setSettings}
            setExport={setExportOpen}
            setImport={setImportOpen}
            hiddenTabs={hiddenTabs}
          />
        </div>

        {settings.expandedCanvas ? (
          <></>
        ) : (
          <GraphSettings
            tabs={tabs}
            hasPlacement={[...testCases.values()].some(
              (t) => t.graphEdges.placement !== undefined,
            )}
            directed={directed}
            settings={settings}
            setSettings={setSettings}
          />
        )}

        {sharedLook !== undefined && ownSettings.current !== undefined ? (
          <ModalPortal>
            <SharedAppearanceBar
              shared={sharedLook}
              own={ownSettings.current}
              setSettings={setSettings}
            />
          </ModalPortal>
        ) : (
          <></>
        )}

        <CornerBar
          onShortcuts={() => setShortcutsOpen(true)}
          extra={
            <ShareButtons
              settings={settings}
              directed={directed}
              tabs={tabs}
              testCases={testCases}
            />
          }
        />
      </div>
    </>
  );
}

export default App;
