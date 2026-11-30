import { parseGraphInputEdges } from "./parseGraphInput";
import { parseGraphInputParentChild } from "./parseGraphInput";
import { parseGraphInputMatrix, parseNodeWeights } from "./parseGraphInput";
import { useState, useEffect, useRef } from "react";
import {
  initialEdgesMode,
  initialMatrixBase,
  initialStrings,
} from "./shareState";
import { layoutStrings } from "./stringLayout";
import { BuildRequest } from "./StructureBuilder";
import {
  InputSnapshot,
  SNAPSHOT_BOXES,
  registerTab,
  takeSnapshot,
} from "./tabHandles";
import { detectPaste } from "./smartPaste";
import {
  DEFAULT_OPTIONS,
  StringBuild,
  StringKind,
  StringOptions,
  buildStrings,
  kindInfo,
  toEdgeText,
  toLabelsText,
} from "./stringStructures";
import { convertGraph, matrixBaseFor, warningText } from "./convertGraph";
import { HistoryEntry, discardHistory, pushHistory } from "./history";
import { InfoTitle } from "./InfoTitle";
import { EmptySymbolMenu } from "./EmptySymbolMenu";
import { setEmptySymbols, useEmptySymbols } from "./emptySymbols";

import { EdgesMode } from "../types";
import { Graph, ParsedGraph } from "../types";
import { TestCases } from "../types";
import { Randomizer } from "../types";
import { padNode, sortNodes } from "./utils";

import {
  RandomResult,
  generateRandom,
  summarizeRandomizer,
  validateRandomizer,
} from "./generator";

interface Props {
  key: number;
  testCases: TestCases;
  setTestCases: React.Dispatch<React.SetStateAction<TestCases>>;
  inputId: number;
  currentId: number;
  directed: boolean;
  setDirected: React.Dispatch<React.SetStateAction<boolean>>;
  setRandomizer: React.Dispatch<React.SetStateAction<boolean>>;
  randomizerConfig: Randomizer;
  hidden?: boolean; // the Build panel stands in for this card
}

// NOTE: what the child array holds until the user types in it
const DEFAULT_CHILD = "1 2 3 4 5 6 7 8 9";

export function GraphInput({
  testCases,
  setTestCases,
  inputId,
  currentId,
  directed,
  setDirected,
  setRandomizer,
  randomizerConfig,
  hidden,
}: Props) {
  const [inputStatus, setInputStatus] = useState<boolean>(true);
  const [errorLine, setErrorLine] = useState<number | undefined>(undefined);
  const [extraOpen, setExtraOpen] = useState<boolean>(false);
  const [convertNote, setConvertNote] = useState<string | undefined>(undefined);
  const [parseTick, setParseTick] = useState<number>(0);
  // NOTE: shown when a matrix has 0s but no cell with the empty symbol
  const [zeroHint, setZeroHint] = useState<boolean>(false);

  // NOTE: what means "nothing here"; the ref is for the callbacks below
  const empty = useEmptySymbols();
  const emptyRef = useRef(empty);
  emptyRef.current = empty;

  // NOTE: open the Node labels / Roots section whenever it has content, so
  // text that arrives from Random, Init or a share link is never hidden
  const syncExtra = () => {
    const ids = [
      "graphInputNodeLabelsEdges",
      "graphInputNodeLabelsParChild",
      "graphInputRootsEdges",
      "graphInputRootsParChild",
    ];
    const filled = ids.some((id) => {
      const el = document.getElementById(
        id + inputId,
      ) as HTMLTextAreaElement | null;
      return el !== null && el.value.trim() !== "";
    });
    if (filled) setExtraOpen(true);
  };

  // NOTE: node weights come from their own box, shared by all three views
  const weightsText = () =>
    (
      document.getElementById(
        "graphInputNodeWeights" + inputId,
      ) as HTMLTextAreaElement | null
    )?.value ?? "";

  const attachWeights = (g: Graph) => {
    g.nodeWeights = parseNodeWeights(
      sortNodes(g.nodes, false),
      weightsText(),
      emptyRef.current.weight,
    );
  };

  const processNodeWeights = () => {
    if (testCases.get(inputId) === undefined) return;
    syncExtra();
    const text = weightsText();
    const symbol = emptyRef.current.weight;
    setTestCases((testCases) => {
      const newTestCases = new Map(testCases);
      const cur = newTestCases.get(inputId);
      if (cur === undefined) return testCases;
      const withWeights = (g: Graph): Graph => ({
        ...g,
        nodeWeights: parseNodeWeights(sortNodes(g.nodes, false), text, symbol),
      });
      newTestCases.set(inputId, {
        ...cur,
        graphEdges: withWeights(cur.graphEdges),
        graphParChild: withWeights(cur.graphParChild),
      });
      return newTestCases;
    });
  };

  const [edgesMode, setEdgesMode] = useState<EdgesMode>(() =>
    initialEdgesMode(inputId),
  );
  const edgesModeRef = useRef<EdgesMode>(edgesMode);
  edgesModeRef.current = edgesMode;

  // NOTE: the matrix names its nodes base..base+n-1 (0 or 1)
  const [matrixBase, setMatrixBase] = useState<0 | 1>(() =>
    initialMatrixBase(inputId),
  );
  const matrixBaseRef = useRef<0 | 1>(matrixBase);
  matrixBaseRef.current = matrixBase;

  // NOTE: the Strings view: which structure, its options, and what the last
  // build said (for the status line and the layered layout)
  const sharedStrings = initialStrings(inputId);
  const [strKind, setStrKind] = useState<StringKind>(
    sharedStrings?.kind ?? "trie",
  );
  const [strOpts, setStrOpts] = useState<StringOptions>(
    sharedStrings?.options ?? DEFAULT_OPTIONS,
  );
  const strKindRef = useRef<StringKind>(strKind);
  strKindRef.current = strKind;
  const strOptsRef = useRef<StringOptions>(strOpts);
  strOptsRef.current = strOpts;
  const [strStatus, setStrStatus] = useState<StringBuild | undefined>(
    undefined,
  );
  const strBuildRef = useRef<StringBuild | undefined>(undefined);

  // NOTE: shown when the matrix would have to rename the nodes
  const [renumberPrompt, setRenumberPrompt] = useState<boolean>(false);

  const captureInput = (): InputSnapshot | undefined => {
    const tc = testCases.get(inputId);
    if (tc === undefined) return undefined;
    const values: Record<string, string> = {};
    for (const id of SNAPSHOT_BOXES) {
      const el = document.getElementById(
        id + inputId,
      ) as HTMLTextAreaElement | null;
      if (el !== null) values[id] = el.value;
    }
    return {
      values,
      edgesMode: edgesModeRef.current,
      matrixBase: matrixBaseRef.current,
      format: tc.inputFormat,
      directed,
      strings: { kind: strKindRef.current, options: strOptsRef.current },
    };
  };

  // NOTE: puts a snapshot back and returns the one it replaced (undefined if
  // this tab is gone), so the history entry can be applied both ways
  const applyInput = (snap: InputSnapshot): InputSnapshot | undefined => {
    const previous = captureInput();
    if (previous === undefined) return undefined;
    for (const [id, value] of Object.entries(snap.values)) {
      const el = document.getElementById(
        id + inputId,
      ) as HTMLTextAreaElement | null;
      if (el !== null) el.value = value;
    }
    edgesModeRef.current = snap.edgesMode;
    setEdgesMode(snap.edgesMode);
    matrixBaseRef.current = snap.matrixBase;
    setMatrixBase(snap.matrixBase);
    strKindRef.current = snap.strings.kind;
    setStrKind(snap.strings.kind);
    strOptsRef.current = snap.strings.options;
    setStrOpts(snap.strings.options);
    setConvertNote(undefined);
    setRenumberPrompt(false);
    setFormat(snap.format);
    setDirected(snap.directed);
    setParseTick((t) => t + 1);
    return previous;
  };
  const applyInputRef = useRef(applyInput);
  applyInputRef.current = applyInput;

  const inputEntry = (snap: InputSnapshot): HistoryEntry => ({
    apply: () => inputEntry(applyInputRef.current(snap) ?? snap),
  });

  const recordInput = () => {
    const snap = captureInput();
    if (snap !== undefined) pushHistory(inputEntry(snap));
  };

  const recordInputRef = useRef(recordInput);
  recordInputRef.current = recordInput;

  const boxOf = (id: string) =>
    document.getElementById(id + inputId) as HTMLTextAreaElement | null;

  // NOTE: Strings view: builds the structure and writes it, as edges and node
  // labels, into the boxes the normal parser reads
  const regenerateStrings = () => {
    const build = buildStrings(
      strKindRef.current,
      boxOf("graphInputStrings")?.value ?? "",
      strOptsRef.current,
    );
    strBuildRef.current = build;
    setStrStatus(build);
    const edges = boxOf("graphInputEdges");
    if (edges !== null) edges.value = toEdgeText(build);
    const labels = boxOf("graphInputNodeLabelsEdges");
    if (labels !== null) {
      labels.value = toLabelsText(build, emptyRef.current.label);
    }
    const roots = boxOf("graphInputRootsEdges");
    if (roots !== null) roots.value = "";
  };

  // NOTE: the layered layout and the dashed links come with the graph
  const attachStrings = (g: Graph) => {
    const build = strBuildRef.current;
    if (build === undefined) return;
    const pad = (i: number) => padNode(String(i), inputId, "edges");
    const place = layoutStrings(build);
    g.placement = {
      pos: new Map(place.pos.map((p, i) => [pad(i), p])),
      width: place.width,
      height: place.height,
    };
    g.auxLinks = build.aux.map((a) => ({
      u: pad(a.from),
      v: pad(a.to),
      kind: a.kind,
    }));
  };

  const processGraphInput = () => {
    if (testCases.get(inputId) === undefined) return;
    syncExtra();
    const inputFormat = testCases.get(inputId)!.inputFormat;

    let parsedGraph: ParsedGraph;

    let roots = "";

    if (!directed) {
      roots =
        inputFormat === "edges"
          ? (
              document.getElementById(
                "graphInputRootsEdges" + inputId,
              ) as HTMLTextAreaElement
            ).value
          : (
              document.getElementById(
                "graphInputRootsParChild" + inputId,
              ) as HTMLTextAreaElement
            ).value;
    }

    if (inputFormat === "edges") {
      if (edgesModeRef.current === "strings") regenerateStrings();
      const edgesText = (
        document.getElementById(
          "graphInputEdges" + inputId,
        ) as HTMLTextAreaElement
      ).value;
      const labelsText = (
        document.getElementById(
          "graphInputNodeLabelsEdges" + inputId,
        ) as HTMLTextAreaElement
      ).value;
      const symbols = emptyRef.current;
      const isMatrix = edgesModeRef.current === "matrix";
      if (isMatrix && symbols.matrix !== "0") {
        const cells = edgesText.split(/\s+/);
        setZeroHint(cells.includes("0") && !cells.includes(symbols.matrix));
      } else {
        setZeroHint(false);
      }
      parsedGraph = isMatrix
        ? parseGraphInputMatrix(
            roots,
            edgesText,
            labelsText,
            inputId,
            directed,
            matrixBaseRef.current,
            symbols.matrix,
            symbols.label,
          )
        : parseGraphInputEdges(
            roots,
            edgesText,
            labelsText,
            inputId,
            symbols.label,
          );
      if (parsedGraph.status === "BAD") {
        setInputStatus(false);
        setErrorLine(parsedGraph.line);
      } else {
        setInputStatus(true);
        setErrorLine(undefined);
        attachWeights(parsedGraph.graph!);
        if (edgesModeRef.current === "strings") {
          attachStrings(parsedGraph.graph!);
        }
        setTestCases((testCases) => {
          const newTestCases = new Map(testCases);
          newTestCases.set(inputId, {
            graphEdges: parsedGraph.graph!,
            graphParChild: newTestCases.get(inputId)!.graphParChild!,
            inputFormat: "edges",
          });
          return newTestCases;
        });
      }
    } else {
      parsedGraph = parseGraphInputParentChild(
        roots,
        (
          document.getElementById(
            "graphInputParent" + inputId,
          ) as HTMLTextAreaElement
        ).value,
        (
          document.getElementById(
            "graphInputChild" + inputId,
          ) as HTMLTextAreaElement
        ).value,
        (
          document.getElementById(
            "graphInputEdgeLabels" + inputId,
          ) as HTMLTextAreaElement
        ).value,
        (
          document.getElementById(
            "graphInputNodeLabelsParChild" + inputId,
          ) as HTMLTextAreaElement
        ).value,
        inputId,
        emptyRef.current.label,
      );
      setZeroHint(false);
      if (parsedGraph.status === "BAD") {
        setInputStatus(false);
        setErrorLine(parsedGraph.line);
      } else {
        setInputStatus(true);
        setErrorLine(undefined);
        attachWeights(parsedGraph.graph!);
        setTestCases((testCases) => {
          const newTestCases = new Map(testCases);
          newTestCases.set(inputId, {
            graphEdges: newTestCases.get(inputId)!.graphEdges!,
            graphParChild: parsedGraph.graph!,
            inputFormat: "parentChild",
          });
          return newTestCases;
        });
      }
    }
  };

  // NOTE: writes a generated graph into this tab's textareas
  const writeRandomGraph = (r: RandomResult) => {
    recordInput();
    const inputFormat = testCases.get(inputId)!.inputFormat;

    const isolated = new Set<number>();
    for (let u = 0; u < r.n; u++) isolated.add(u + r.indexing);
    for (const [u, v] of r.edges) {
      isolated.delete(u);
      isolated.delete(v);
    }

    const set = (id: string, value: string) => {
      (document.getElementById(id + inputId) as HTMLTextAreaElement).value =
        value;
    };

    if (inputFormat === "edges") {
      // NOTE: the output is an edge list, so leave matrix mode
      edgesModeRef.current = "list";
      setEdgesMode("list");
      const lines = [...isolated].map(String);
      r.edges.forEach(([u, v], i) => {
        lines.push(r.weights ? `${u} ${v} ${r.weights[i]}` : `${u} ${v}`);
      });
      set("graphInputEdges", lines.join("\n"));
      set("graphInputNodeLabelsEdges", "");
    } else {
      const parents = r.edges.map(([u]) => u);
      const children = r.edges.map(([, v]) => v);
      for (const u of isolated) {
        parents.push(u);
        children.push(u);
      }
      set("graphInputParent", parents.join(" "));
      set("graphInputChild", children.join(" "));
      set("graphInputEdgeLabels", r.weights ? r.weights.join(" ") : "");
      set("graphInputNodeLabelsParChild", "");
    }
    set("graphInputNodeWeights", r.nodeWeights ?? "");
    processGraphInput();
  };

  // NOTE: the Random button; a configuration that does not validate opens
  // the dialog, which shows what is wrong
  const fillRandomGraph = () => {
    if (validateRandomizer(randomizerConfig) !== undefined) {
      setRandomizer(true);
      return;
    }
    try {
      const result = generateRandom(randomizerConfig);
      setDirected(result.directed);
      writeRandomGraph(result);
    } catch {
      setRandomizer(true);
    }
  };

  // NOTE: the dialog's Generate button sends its result here
  const writeRef = useRef(writeRandomGraph);
  writeRef.current = writeRandomGraph;

  useEffect(() => {
    const onRandomize = (e: Event) => {
      const d = (e as CustomEvent<{ id: number; result: RandomResult }>).detail;
      if (d.id === inputId) writeRef.current(d.result);
    };
    window.addEventListener("randomize", onRandomize);
    return () => window.removeEventListener("randomize", onRandomize);
  }, [inputId]);

  const needsSetup = randomizerConfig.nodeCount.trim() === "";
  const summary = summarizeRandomizer(randomizerConfig);

  // NOTE: a duplicated tab starts from the tab it was copied from
  useEffect(() => {
    const start = takeSnapshot(inputId);
    if (start !== undefined) applyInputRef.current(start);
    setTimeout(() => {
      processGraphInput();
    }, 100);
  }, []);

  // NOTE: what the rest of the app may ask of this tab (see tabHandles)
  const replaceRef = useRef((_edges: string, _labels: string) => {});
  replaceRef.current = (edgesText: string, labelsText: string) => {
    recordInput();
    const put = (id: string, value: string) => {
      const el = boxOf(id);
      if (el !== null) el.value = value;
    };
    // NOTE: the old node names are gone, so what hangs on them goes too
    put("graphInputEdges", edgesText);
    put("graphInputNodeLabelsEdges", labelsText);
    put("graphInputRootsEdges", "");
    put("graphInputNodeWeights", "");
    put("graphInputStrings", "");
    setConvertNote(undefined);
    setRenumberPrompt(false);
    setFormat("edges");
    edgesModeRef.current = "list";
    setEdgesMode("list");
    setParseTick((t) => t + 1);
  };
  const captureRef = useRef(captureInput);
  captureRef.current = captureInput;
  useEffect(
    () =>
      registerTab(inputId, {
        capture: () => captureRef.current(),
        replace: (e, l) => replaceRef.current(e, l),
        restore: (snap) => {
          recordInputRef.current();
          applyInputRef.current(snap);
        },
      }),
    [inputId],
  );

  // NOTE: re-read on List <-> Matrix, and on directed changes for matrices
  // (they are read differently for directed / undirected graphs)
  const lastModeRef = useRef<EdgesMode>(edgesMode);
  useEffect(() => {
    const modeChanged = lastModeRef.current !== edgesMode;
    lastModeRef.current = edgesMode;
    if (modeChanged || edgesMode === "matrix") processGraphInput();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directed, edgesMode]);

  useEffect(() => {
    if (parseTick > 0) processGraphInput();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parseTick]);

  // NOTE: another empty symbol changes how every box is read
  const lastEmptyRef = useRef(empty);
  useEffect(() => {
    const last = lastEmptyRef.current;
    lastEmptyRef.current = empty;
    if (
      last.matrix !== empty.matrix ||
      last.weight !== empty.weight ||
      last.label !== empty.label
    ) {
      processGraphInput();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empty]);

  const processNodeLabels = () => {
    if (testCases.get(inputId) === undefined) return;
    syncExtra();
    const inputFormat = testCases.get(inputId)!.inputFormat;

    let currentNodes = (
      document.getElementById(
        "graphInputCurrentNodes" + inputId,
      ) as HTMLTextAreaElement
    ).value
      .trim()
      .split(/\s+/)
      .filter((u) => u.length);

    currentNodes = sortNodes(currentNodes);
    currentNodes = currentNodes.map((u) => padNode(u, inputId, inputFormat));

    const nodeLabels = (
      inputFormat === "edges"
        ? (document.getElementById(
            "graphInputNodeLabelsEdges" + inputId,
          ) as HTMLTextAreaElement)
        : (document.getElementById(
            "graphInputNodeLabelsParChild" + inputId,
          ) as HTMLTextAreaElement)
    ).value
      .trim()
      .split(/\s+/)
      .filter((u) => u.length);

    const len = Math.min(currentNodes.length, nodeLabels.length);

    let mp = new Map<string, string>();

    for (let i = 0; i < len; i++) {
      if (nodeLabels[i] !== emptyRef.current.label) {
        mp.set(currentNodes[i], nodeLabels[i]);
      }
    }

    if (inputFormat === "edges") {
      setTestCases((testCases) => {
        const newTestCases = new Map(testCases);
        newTestCases.set(inputId, {
          graphEdges: {
            ...newTestCases.get(inputId)!.graphEdges!,
            nodeLabels: mp,
          },
          graphParChild: newTestCases.get(inputId)!.graphParChild!,
          inputFormat: "edges",
        });
        return newTestCases;
      });
    } else {
      setTestCases((testCases) => {
        const newTestCases = new Map(testCases);
        newTestCases.set(inputId, {
          graphEdges: newTestCases.get(inputId)!.graphEdges!,
          graphParChild: {
            ...newTestCases.get(inputId)!.graphParChild!,
            nodeLabels: mp,
          },
          inputFormat: "parentChild",
        });
        return newTestCases;
      });
    }
  };

  const handleTextAreaKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (e.key === "Escape") {
      e.currentTarget.blur();
    }
  };

  // NOTE: Smart paste: after a paste, look at the whole box and tell the
  // suggestion corner what it holds (null clears an older suggestion). The
  // input event of the paste itself comes first, and dismisses.
  const handlePaste = () => {
    if (edgesModeRef.current !== "list") return;
    setTimeout(() => {
      const box = boxOf("graphInputEdges");
      if (box === null) return;
      window.dispatchEvent(
        new CustomEvent("smartpaste", {
          detail: { id: inputId, suggestion: detectPaste(box.value) },
        }),
      );
    }, 0);
  };

  const inputFormat = testCases.get(inputId)?.inputFormat;
  const isParChild = inputFormat === "parentChild";
  const view: "edges" | "matrix" | "parentChild" | "strings" = isParChild
    ? "parentChild"
    : edgesMode === "matrix"
      ? "matrix"
      : edgesMode === "strings"
        ? "strings"
        : "edges";

  // NOTE: fills start, start+1, ... into the array that is still empty: the
  // child array when the parent array is filled (a tree p2..pn), otherwise
  // the parent array when the child array holds numbers (a functional graph
  // i -> f_i). The untouched default child text counts as empty. A parent of
  // -1 marks a root, so it becomes the child itself (a lone node).
  const fillArray = (start: number) => {
    const parentBox = boxOf("graphInputParent");
    const childBox = boxOf("graphInputChild");
    if (parentBox === null || childBox === null) return;
    const words = (s: string) => s.split(/\s+/).filter((u) => u.length);
    const parents = words(parentBox.value);
    const children =
      childBox.value.trim() === DEFAULT_CHILD ? [] : words(childBox.value);
    const seq = (k: number) =>
      Array.from({ length: k }, (_, i) => String(start + i));

    if (parents.length > 0) {
      recordInput();
      const filled = seq(parents.length);
      parentBox.value = parents
        .map((p, i) => (p === "-1" ? filled[i] : p))
        .join(" ");
      childBox.value = filled.join(" ");
    } else if (children.length > 0) {
      recordInput();
      parentBox.value = seq(children.length).join(" ");
    } else {
      return;
    }
    processGraphInput();
  };

  const setFormat = (format: "edges" | "parentChild") => {
    setTestCases((testCases) => {
      const newTestCases = new Map(testCases);
      const cur = newTestCases.get(inputId);
      if (cur === undefined) return testCases;
      newTestCases.set(inputId, {
        graphEdges: cur.graphEdges,
        graphParChild: cur.graphParChild,
        inputFormat: format,
      });
      return newTestCases;
    });
  };

  // NOTE: switching view rewrites the boxes of the new view from the graph
  // of the old one, so both views always describe the same graph. If the
  // current text is invalid there is no graph to convert and nothing changes.
  const chooseView = (
    v: "edges" | "matrix" | "parentChild",
    confirmedRenumber = false,
  ) => {
    if (v === view) return;
    const tc = testCases.get(inputId);
    if (tc === undefined) return;
    setConvertNote(undefined);
    setRenumberPrompt(false);

    let base = matrixBaseRef.current;

    if (isParChild || inputStatus) {
      const source = isParChild ? tc.graphParChild : tc.graphEdges;

      // NOTE: the matrix names nodes 0..n-1 or 1..n; keep the graph's own
      // names when they already fit, otherwise ask before renumbering
      if (v === "matrix") {
        const fit = matrixBaseFor(source, base);
        if (fit === undefined && !confirmedRenumber) {
          setRenumberPrompt(true);
          return;
        }
        if (fit !== undefined) base = fit;
      }

      recordInput();
      const out = convertGraph(source, v, directed, base, empty.matrix);

      const box = (id: string) =>
        document.getElementById(id + inputId) as HTMLTextAreaElement | null;
      const set = (id: string, value: string) => {
        const el = box(id);
        if (el !== null) el.value = value;
      };

      if (v === "parentChild") {
        set("graphInputParent", out.parent ?? "");
        set("graphInputChild", out.child ?? "");
        set("graphInputEdgeLabels", out.edgeLabels ?? "");
      } else {
        set("graphInputEdges", out.edges ?? "");
      }

      // NOTE: node labels and roots live in separate boxes per format
      const from = isParChild ? "ParChild" : "Edges";
      const to = v === "parentChild" ? "ParChild" : "Edges";
      const labels = box("graphInputNodeLabels" + from)?.value ?? "";
      const roots = (box("graphInputRoots" + from)?.value ?? "")
        .trim()
        .split(/\s+/)
        .filter((t) => t.length)
        .map((t) => out.rename.get(t) ?? t)
        .join(" ");
      set("graphInputNodeLabels" + to, labels);
      set("graphInputRoots" + to, roots);

      if (out.warnings.length > 0) {
        setConvertNote(out.warnings.map((w) => warningText(w)).join(" · "));
      }
    }

    if (v === "matrix") {
      matrixBaseRef.current = base;
      setMatrixBase(base);
    }

    if (v === "parentChild") {
      setFormat("parentChild");
    } else {
      setFormat("edges");
      edgesModeRef.current = v === "matrix" ? "matrix" : "list";
      setEdgesMode(edgesModeRef.current);
    }
    setParseTick((t) => t + 1);
  };

  // NOTE: the "Build from…" dialog sends its result here. The structure
  // replaces the graph (undo brings it back); arrows show which way the edges
  // go, so it starts directed.
  const buildBase = useRef<
    { snap: InputSnapshot; entry: HistoryEntry } | undefined
  >(undefined);
  const applyBuild = (d: BuildRequest) => {
    if (d.record !== false) {
      const snap = captureInput();
      if (snap !== undefined) {
        const entry = inputEntry(snap);
        pushHistory(entry);
        buildBase.current = { snap, entry };
      }
    }
    const box = boxOf("graphInputStrings");
    if (box !== null) box.value = d.text;
    strKindRef.current = d.kind;
    setStrKind(d.kind);
    strOptsRef.current = d.options;
    setStrOpts(d.options);
    setConvertNote(undefined);
    setRenumberPrompt(false);
    if (!directed) setDirected(true);
    setFormat("edges");
    edgesModeRef.current = "strings";
    setEdgesMode("strings");
    setParseTick((t) => t + 1);
  };
  const applyBuildRef = useRef(applyBuild);
  applyBuildRef.current = applyBuild;

  useEffect(() => {
    const onBuild = (e: Event) => {
      const d = (e as CustomEvent<BuildRequest>).detail;
      if (d.id === inputId) applyBuildRef.current(d);
    };
    // NOTE: "Keep as edges" of the Build panel
    const onKeep = (e: Event) => {
      const d = (e as CustomEvent<{ id: number }>).detail;
      if (d.id === inputId) keepAsEdgesRef.current();
    };
    // NOTE: "Cancel" of the Build panel: back to what the tab held before
    const onCancel = (e: Event) => {
      const d = (e as CustomEvent<{ id: number; changed: boolean }>).detail;
      if (d.id !== inputId) return;
      const base = buildBase.current;
      buildBase.current = undefined;
      if (!d.changed || base === undefined) return;
      discardHistory(base.entry);
      applyInputRef.current(base.snap);
    };
    window.addEventListener("buildstructure", onBuild);
    window.addEventListener("keepasedges", onKeep);
    window.addEventListener("cancelbuild", onCancel);
    return () => {
      window.removeEventListener("buildstructure", onBuild);
      window.removeEventListener("keepasedges", onKeep);
      window.removeEventListener("cancelbuild", onCancel);
    };
  }, [inputId]);

  const keepAsEdgesRef = useRef(() => {});
  keepAsEdgesRef.current = () => chooseView("edges");

  const openBuilder = () => window.dispatchEvent(new Event("openbuilder"));

  // NOTE: 0-indexed <-> 1-indexed matrix; the text stays, the node names shift
  const chooseBase = (b: 0 | 1) => {
    if (b === matrixBaseRef.current) return;
    recordInput();
    matrixBaseRef.current = b;
    setMatrixBase(b);
    setParseTick((t) => t + 1);
  };

  const sortedNodes = sortNodes(
    isParChild
      ? (testCases.get(inputId)?.graphParChild.nodes ?? [])
      : (testCases.get(inputId)?.graphEdges.nodes ?? []),
  );

  // NOTE: one class list for every textarea; `bad` paints the border red
  const taClass = (visible: boolean, bad = false) =>
    visible
      ? `bg-ovr font-semibold font-jetbrains resize-none border-2 rounded-md
        px-2 py-1 border-single focus:outline-none text-lg placeholder-placeholder
        w-auto no-scrollbar ${
          bad
            ? "border-format-bad-border"
            : "border-border focus:border-border-active"
        }`
      : "hidden";

  const chip = (selected: boolean) =>
    `px-2 rounded-md ${
      selected
        ? "bg-clear-hover"
        : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
          hover:bg-opacity-50`
    }`;

  // NOTE: the view switcher: equal-width cells that share one row
  const segChip = (selected: boolean) =>
    `px-1 py-0.5 rounded-md flex-auto text-center whitespace-nowrap ${
      selected
        ? "bg-clear-hover"
        : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
          hover:bg-opacity-50`
    }`;

  const errorText =
    errorLine === undefined
      ? "Invalid input"
      : view === "matrix"
        ? `line ${errorLine}: expected a square matrix of integers or '${empty.matrix}'`
        : `line ${errorLine}: expected "u v [w]"`;

  const weightVsLabelInfo =
    "Node weight: an integer attached to a node. The algorithms use it " +
    "(sw=, Σw=, Tree DP), it is drawn small at the node's top-right, and " +
    "it can be exported as a line of node values.\n" +
    "Node label: free text shown in a box above the node. It is only for " +
    "display (names, notes) and no algorithm reads it.";

  const labelsPlaceholder = `TIP: '${empty.label}' -> empty label`;

  const sectionTitle = (text: string, visible: boolean) => (
    <h4 className={visible ? "text-base font-semibold" : "hidden"}>{text}</h4>
  );

  return (
    <>
      <li
        className={
          inputId === currentId && hidden !== true
            ? `font-jetbrains flex flex-col border-2 rounded-lg bg-block
              shadow-shadow shadow border-border p-3 space-y-3 list-none
              hover:border-border-hover mb-2`
            : "hidden"
        }
      >
        {/* NOTE: one row of equal chips; "Parent-Child" is shortened in the
            narrow sidebar of mid-size windows (the full name stays as the
            accessible name) */}
        <div className="flex gap-1 text-xs">
          {(
            [
              ["edges", "Edges"],
              ["matrix", "Matrix"],
              ["parentChild", "Parent-Child"],
            ] as ["edges" | "matrix" | "parentChild", string][]
          ).map(([v, label]) => (
            <button
              key={v}
              aria-label={label}
              title={label}
              className={segChip(view === v)}
              onClick={() => chooseView(v)}
            >
              {v === "parentChild" ? (
                <>
                  <span className="hidden xl:inline 2xl:hidden">Parent</span>
                  <span className="xl:hidden 2xl:inline">{label}</span>
                </>
              ) : (
                label
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="font-light text-border-hover">Empty symbol</span>
          <EmptySymbolMenu />
        </div>

        {view === "matrix" ? (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="font-light text-border-hover">Nodes</span>
            {([0, 1] as (0 | 1)[]).map((b) => (
              <button
                key={b}
                className={chip(matrixBase === b)}
                onClick={() => chooseBase(b)}
              >
                {`${b}-indexed`}
              </button>
            ))}
          </div>
        ) : (
          <></>
        )}

        {renumberPrompt ? (
          <div className="flex flex-col gap-1 text-xs">
            <span className="text-format-bad-border">
              A matrix needs nodes named 0…n-1 or 1…n, so your nodes would be
              renumbered. Continue?
            </span>
            <div className="flex gap-1">
              <button
                className={chip(true)}
                onClick={() => chooseView("matrix", true)}
              >
                Renumber
              </button>
              <button
                className={chip(false)}
                onClick={() => setRenumberPrompt(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <></>
        )}

        {convertNote !== undefined ? (
          <div className="text-xs text-format-bad-border">{convertNote}</div>
        ) : (
          <></>
        )}

        {view === "strings" ? (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span>
              Built from <b>{kindInfo(strKind).name}</b>
            </span>
            <div className="flex gap-1">
              <button
                className={chip(false)}
                title="Open the Build panel"
                onClick={openBuilder}
              >
                Edit…
              </button>
              <button
                className={chip(false)}
                title="Keep the graph as a plain edge list"
                onClick={() => chooseView("edges")}
              >
                To Edges
              </button>
            </div>
          </div>
        ) : (
          <></>
        )}

        {/* NOTE: always mounted, so Share and Undo can read it */}
        <textarea
          wrap="off"
          name="graphInputStrings"
          id={"graphInputStrings" + inputId}
          data-kind={strKind}
          data-options={JSON.stringify(strOpts)}
          placeholder={kindInfo(strKind).placeholder}
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          rows={6}
          className={taClass(false)}
        ></textarea>

        {view === "strings" ? (
          <div className="flex flex-col gap-1 text-xs">
            {strStatus !== undefined ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-light text-border-hover">
                    {strStatus.nodes} nodes · {strStatus.edges.length} edges
                    {strStatus.aux.length > 0
                      ? ` · ${strStatus.aux.length} dashed links`
                      : ""}
                  </span>
                  <button
                    className={chip(false)}
                    title="Put every node back on its tidy place (also works in Lock Mode)"
                    onClick={() =>
                      window.dispatchEvent(new Event("arrangestrings"))
                    }
                  >
                    Arrange
                  </button>
                </div>
                {strStatus.aux.length > 0 ? (
                  <div className="font-light">
                    Dashed arrows:{" "}
                    {[
                      strStatus.aux.some((a) => a.kind === "fail")
                        ? "blue = failure link"
                        : "",
                      strStatus.aux.some((a) => a.kind === "dict")
                        ? "red = dictionary link"
                        : "",
                      strStatus.aux.some((a) => a.kind === "suffix")
                        ? "blue = suffix link"
                        : "",
                      strStatus.aux.some((a) => a.kind === "conflict")
                        ? "red = x and ¬x conflict"
                        : "",
                    ]
                      .filter((t) => t !== "")
                      .join(", ")}
                    .
                  </div>
                ) : (
                  <></>
                )}
                {strStatus.error !== undefined ? (
                  <div className="text-format-bad-border">
                    {strStatus.error}
                  </div>
                ) : (
                  <></>
                )}
                {strStatus.warnings.map((w) => (
                  <div key={w} className="font-light">
                    {w}
                  </div>
                ))}
              </>
            ) : (
              <></>
            )}
          </div>
        ) : (
          <></>
        )}

        <textarea
          wrap="off"
          name="graphInputEdges"
          id={"graphInputEdges" + inputId}
          data-edges-mode={edgesMode}
          data-matrix-base={matrixBase}
          placeholder={
            view === "matrix"
              ? `[n]\na11 a12 ...\na21 a22 ...\n('${empty.matrix}' = no edge)`
              : "u v [w]\n..."
          }
          onChange={() => {
            // NOTE: an edit means the suggestion made for the paste is stale
            window.dispatchEvent(new Event("smartpastedismiss"));
            processGraphInput();
          }}
          onPaste={handlePaste}
          onKeyDown={handleTextAreaKeyDown}
          rows={8}
          className={taClass(!isParChild && view !== "strings", !inputStatus)}
        ></textarea>
        {!inputStatus && !isParChild && view !== "strings" ? (
          <div className="text-xs text-format-bad-border">{errorText}</div>
        ) : (
          <></>
        )}
        {zeroHint && view === "matrix" ? (
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-light">
              Here 0 is an edge of weight 0 and '{empty.matrix}' is "no edge".
            </span>
            <button
              className={`${chip(false)} self-start`}
              onClick={() => setEmptySymbols({ matrix: "0" })}
            >
              Use 0 as empty
            </button>
          </div>
        ) : (
          <></>
        )}

        <div className={isParChild ? "flex flex-col space-y-3" : "hidden"}>
          <div className="flex items-center justify-between">
            {sectionTitle("Parent Array", true)}
            <div className="flex gap-1 text-xs">
              {[0, 1, 2].map((s) => (
                <button
                  key={s}
                  className={chip(false)}
                  title={`Fill the empty array with ${s}, ${s + 1}, ${s + 2}, … (the child array if the parent array has numbers, otherwise the parent array)`}
                  onClick={() => fillArray(s)}
                >
                  {s}..
                </button>
              ))}
            </div>
          </div>
          <textarea
            wrap="off"
            name="graphInputParent"
            id={"graphInputParent" + inputId}
            rows={1}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(true)}
          ></textarea>
          {sectionTitle("Child Array", true)}
          <textarea
            wrap="off"
            name="graphInputChild"
            id={"graphInputChild" + inputId}
            rows={1}
            defaultValue={DEFAULT_CHILD}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(true)}
          ></textarea>
          {sectionTitle("Edge Labels", true)}
          <textarea
            wrap="off"
            name="graphInputEdgeLabels"
            id={"graphInputEdgeLabels" + inputId}
            rows={1}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(true)}
          ></textarea>
        </div>

        <InfoTitle title="Node Weights" info={weightVsLabelInfo} />
        <textarea
          wrap="off"
          name="graphInputNodeWeights"
          id={"graphInputNodeWeights" + inputId}
          rows={1}
          onChange={processNodeWeights}
          onKeyDown={handleTextAreaKeyDown}
          placeholder={`e.g. 5 3 ${empty.weight} 8  ('${empty.weight}' = none)`}
          className={taClass(true)}
        ></textarea>

        <button
          className="text-left text-sm font-light text-border-hover
            hover:text-text"
          onClick={() => setExtraOpen((o) => !o)}
        >
          {extraOpen ? "▾" : "▸"} Node labels · Roots
        </button>
        <div className={extraOpen ? "flex flex-col space-y-3" : "hidden"}>
          <InfoTitle title="Node Labels" info={weightVsLabelInfo} />
          <textarea
            wrap="off"
            name="graphInputNodeLabelsEdges"
            id={"graphInputNodeLabelsEdges" + inputId}
            rows={1}
            onChange={processNodeLabels}
            onKeyDown={handleTextAreaKeyDown}
            placeholder={labelsPlaceholder}
            className={taClass(!isParChild)}
          ></textarea>
          <textarea
            wrap="off"
            name="graphInputNodeLabelsParChild"
            id={"graphInputNodeLabelsParChild" + inputId}
            rows={1}
            onChange={processNodeLabels}
            onKeyDown={handleTextAreaKeyDown}
            placeholder={labelsPlaceholder}
            className={taClass(isParChild)}
          ></textarea>

          {sectionTitle("Roots", !directed)}
          <textarea
            wrap="off"
            name="graphInputRootsEdges"
            id={"graphInputRootsEdges" + inputId}
            rows={1}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(!directed && !isParChild)}
          ></textarea>
          <textarea
            wrap="off"
            name="graphInputRootsParChild"
            id={"graphInputRootsParChild" + inputId}
            rows={1}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(!directed && isParChild)}
          ></textarea>
        </div>

        {/* NOTE: read by processNodeLabels; the visible summary is below */}
        <textarea
          readOnly
          className="hidden"
          name="graphInputCurrentNodes"
          id={"graphInputCurrentNodes" + inputId}
          value={sortedNodes.join(" ")}
          onChange={processNodeLabels}
        ></textarea>
        <div
          className="text-xs font-light text-border-hover truncate"
          title={sortedNodes.join(" ")}
        >
          {sortedNodes.length} nodes
          {sortedNodes.length ? ": " + sortedNodes.join(" ") : ""}
        </div>

        <div className="flex justify-between">
          <button
            className="bg-clear-normal hover:bg-clear-hover
              active:bg-clear-active inline rounded-md px-2 py-1
              whitespace-nowrap"
            onClick={() => {
              setConvertNote(undefined);
              // NOTE: a built structure goes back to an empty edge list
              // (undo restores the structure, mode included)
              if (view === "strings") {
                recordInput();
                for (const id of [
                  "graphInputStrings",
                  "graphInputEdges",
                  "graphInputNodeLabelsEdges",
                  "graphInputRootsEdges",
                ]) {
                  const el = boxOf(id);
                  if (el !== null) el.value = "";
                }
                strBuildRef.current = undefined;
                edgesModeRef.current = "list";
                setEdgesMode("list");
                processGraphInput();
                return;
              }
              // NOTE: clear every box that holds the graph itself (node
              // labels and roots are kept)
              const boxes =
                inputFormat === "edges"
                  ? ["graphInputEdges"]
                  : [
                      "graphInputParent",
                      "graphInputChild",
                      "graphInputEdgeLabels",
                    ];
              const hasText = boxes.some(
                (id) =>
                  (
                    document.getElementById(
                      id + inputId,
                    ) as HTMLTextAreaElement | null
                  )?.value.trim() !== "",
              );
              if (hasText) recordInput();
              for (const id of boxes) {
                const el = document.getElementById(
                  id + inputId,
                ) as HTMLTextAreaElement | null;
                if (el !== null) el.value = "";
              }
              processGraphInput();
            }}
          >
            Clear
          </button>
          <button
            className="bg-clear-normal hover:bg-clear-hover
              active:bg-clear-active inline rounded-md px-2 py-1
              whitespace-nowrap"
            title="Open the Build panel: a trie, suffix tree, automaton… from text"
            onClick={openBuilder}
          >
            Build…
          </button>
          <div
            className={`flex rounded-md overflow-hidden ${
              needsSetup ? "animate-pulse" : "" }`}
          >
            <button
              className="bg-randomize hover:bg-randomize-hover px-2 py-1
                whitespace-nowrap"
              title="Generate a random graph into this tab (overwrites it)"
              onClick={fillRandomGraph}
            >
              Random
            </button>
            <button
              className="bg-randomize hover:bg-randomize-hover px-1.5 py-1
                border-l-2 border-block"
              title="Randomizer settings"
              onClick={() => setRandomizer(true)}
            >
              ⚙
            </button>
          </div>
        </div>
        <button
          className="text-left text-sm font-light text-border-hover
            hover:text-text line-clamp-2 break-words"
          title={`Randomizer settings: ${summary}`}
          onClick={() => setRandomizer(true)}
        >
          {summary}
        </button>
      </li>
    </>
  );
}
