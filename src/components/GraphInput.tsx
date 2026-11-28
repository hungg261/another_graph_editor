import { parseGraphInputEdges } from "./parseGraphInput";
import { parseGraphInputParentChild } from "./parseGraphInput";
import { parseGraphInputMatrix, parseNodeWeights } from "./parseGraphInput";
import { useState, useEffect, useRef } from "react";
import { initialEdgesMode } from "./shareState";
import { convertGraph, warningText } from "./convertGraph";
import { InfoTitle } from "./InfoTitle";

import { EdgesMode, Settings } from "../types";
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
  settings: Settings;
  key: number;
  testCases: TestCases;
  setTestCases: React.Dispatch<React.SetStateAction<TestCases>>;
  inputId: number;
  currentId: number;
  directed: boolean;
  setDirected: React.Dispatch<React.SetStateAction<boolean>>;
  setRandomizer: React.Dispatch<React.SetStateAction<boolean>>;
  randomizerConfig: Randomizer;
}

export function GraphInput({
  settings,
  testCases,
  setTestCases,
  inputId,
  currentId,
  directed,
  setDirected,
  setRandomizer,
  randomizerConfig,
}: Props) {
  const [inputStatus, setInputStatus] = useState<boolean>(true);
  const [errorLine, setErrorLine] = useState<number | undefined>(undefined);
  const [extraOpen, setExtraOpen] = useState<boolean>(false);
  const [convertNote, setConvertNote] = useState<string | undefined>(undefined);
  const [parseTick, setParseTick] = useState<number>(0);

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
      const el = document.getElementById(id + inputId) as
        | HTMLTextAreaElement
        | null;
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
    g.nodeWeights = parseNodeWeights(sortNodes(g.nodes, false), weightsText());
  };

  const processNodeWeights = () => {
    if (testCases.get(inputId) === undefined) return;
    syncExtra();
    const text = weightsText();
    setTestCases((testCases) => {
      const newTestCases = new Map(testCases);
      const cur = newTestCases.get(inputId);
      if (cur === undefined) return testCases;
      const withWeights = (g: Graph): Graph => ({
        ...g,
        nodeWeights: parseNodeWeights(sortNodes(g.nodes, false), text),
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
      const edgesText = (
        document.getElementById("graphInputEdges" + inputId) as HTMLTextAreaElement
      ).value;
      const labelsText = (
        document.getElementById(
          "graphInputNodeLabelsEdges" + inputId,
        ) as HTMLTextAreaElement
      ).value;
      parsedGraph =
        edgesModeRef.current === "matrix"
          ? parseGraphInputMatrix(roots, edgesText, labelsText, inputId, directed)
          : parseGraphInputEdges(roots, edgesText, labelsText, inputId);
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
      );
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
      set("graphInputNodeLabelsEdges", r.nodeLabels ?? "");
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
      set("graphInputNodeLabelsParChild", r.nodeLabels ?? "");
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
  const summary = summarizeRandomizer(randomizerConfig, settings.language);

  useEffect(() => {
    setTimeout(() => {
      processGraphInput();
    }, 100);
  }, []);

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
      if (nodeLabels[i] !== "_") {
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

  const en = settings.language == "en";
  const inputFormat = testCases.get(inputId)?.inputFormat;
  const isParChild = inputFormat === "parentChild";
  const view: "edges" | "matrix" | "parentChild" = isParChild
    ? "parentChild"
    : edgesMode === "matrix"
      ? "matrix"
      : "edges";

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
  const chooseView = (v: "edges" | "matrix" | "parentChild") => {
    if (v === view) return;
    const tc = testCases.get(inputId);
    if (tc === undefined) return;
    setConvertNote(undefined);

    if (isParChild || inputStatus) {
      const source = isParChild ? tc.graphParChild : tc.graphEdges;
      const out = convertGraph(source, v, directed);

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
        setConvertNote(out.warnings.map((w) => warningText(w, en)).join(" · "));
      }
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

  const errorText =
    errorLine === undefined
      ? en
        ? "Invalid input"
        : "输入无效"
      : view === "matrix"
        ? en
          ? `line ${errorLine}: expected a square matrix of integers`
          : `第 ${errorLine} 行：应为整数方阵`
        : en
          ? `line ${errorLine}: expected "u v [w]"`
          : `第 ${errorLine} 行：应为 "u v [w]"`;

  const weightVsLabelInfo = en
    ? "Node weight: an integer attached to a node. The algorithms use it " +
      "(sw=, Σw=, Tree DP), it is drawn small at the node's top-right, and " +
      "it can be exported as a line of node values.\n" +
      "Node label: free text shown in a box above the node. It is only for " +
      "display (names, notes) and no algorithm reads it."
    : "点权：附在点上的整数。算法会使用它（sw=、Σw=、树形 DP），以小字显示在点的右上角，" +
      "导出时也可以输出为一行点权。\n" +
      "节点标签：显示在点上方方框里的任意文字，只用于展示（名字、备注），算法不会读取。";

  const labelsPlaceholder = en ? "TIP: '_' -> empty label" : "提示：'_' -> 空标签";

  const sectionTitle = (text: string, visible: boolean) => (
    <h4 className={visible ? "text-base font-semibold" : "hidden"}>{text}</h4>
  );

  return (
    <>
      <li
        className={
          inputId === currentId
            ? `font-jetbrains flex flex-col border-2 rounded-lg bg-block
              shadow-shadow shadow border-border p-3 space-y-3 list-none
              hover:border-border-hover mb-12`
            : "hidden"
        }
      >
        <div className="flex flex-wrap gap-1 text-sm">
          {(
            [
              ["edges", en ? "Edges" : "边集"],
              ["matrix", en ? "Matrix" : "矩阵"],
              ["parentChild", en ? "Parent-Child" : "父-子"],
            ] as ["edges" | "matrix" | "parentChild", string][]
          ).map(([v, label]) => (
            <button
              key={v}
              className={chip(view === v)}
              onClick={() => chooseView(v)}
            >
              {label}
            </button>
          ))}
        </div>

        {convertNote !== undefined ? (
          <div className="text-xs text-format-bad-border">{convertNote}</div>
        ) : (
          <></>
        )}

        <textarea
          wrap="off"
          name="graphInputEdges"
          id={"graphInputEdges" + inputId}
          data-edges-mode={edgesMode}
          placeholder={
            view === "matrix"
              ? "[n]\na11 a12 ...\na21 a22 ..."
              : "u v [w]\n..."
          }
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          rows={8}
          className={taClass(!isParChild, !inputStatus)}
        ></textarea>
        {!inputStatus && !isParChild ? (
          <div className="text-xs text-format-bad-border">{errorText}</div>
        ) : (
          <></>
        )}

        <div className={isParChild ? "flex flex-col space-y-3" : "hidden"}>
          {sectionTitle(en ? "Parent Array" : "父节点数组", true)}
          <textarea
            wrap="off"
            name="graphInputParent"
            id={"graphInputParent" + inputId}
            rows={1}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(true)}
          ></textarea>
          {sectionTitle(en ? "Child Array" : "子节点数组", true)}
          <textarea
            wrap="off"
            name="graphInputChild"
            id={"graphInputChild" + inputId}
            rows={1}
            defaultValue={"1 2 3 4 5 6 7 8 9"}
            onChange={processGraphInput}
            onKeyDown={handleTextAreaKeyDown}
            className={taClass(true)}
          ></textarea>
          {sectionTitle(en ? "Edge Labels" : "边标签", true)}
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

        <InfoTitle
          title={en ? "Node Weights" : "点权"}
          info={weightVsLabelInfo}
        />
        <textarea
          wrap="off"
          name="graphInputNodeWeights"
          id={"graphInputNodeWeights" + inputId}
          rows={1}
          onChange={processNodeWeights}
          onKeyDown={handleTextAreaKeyDown}
          placeholder={
            en ? "e.g. 5 3 _ 8  ('_' = none)" : "例如 5 3 _ 8（'_' 表示无）"
          }
          className={taClass(true)}
        ></textarea>

        <button
          className="text-left text-sm font-light text-border-hover
            hover:text-text"
          onClick={() => setExtraOpen((o) => !o)}
        >
          {extraOpen ? "▾" : "▸"}{" "}
          {en ? "Node labels · Roots" : "标签 · 根"}
        </button>
        <div className={extraOpen ? "flex flex-col space-y-3" : "hidden"}>
          <InfoTitle
            title={en ? "Node Labels" : "节点标签"}
            info={weightVsLabelInfo}
          />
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

          {sectionTitle(en ? "Roots" : "根", !directed)}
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
          {sortedNodes.length} {en ? "nodes" : "个点"}
          {sortedNodes.length ? ": " + sortedNodes.join(" ") : ""}
        </div>

        <div className="flex justify-between">
          <button
            className="bg-clear-normal hover:bg-clear-hover
              active:bg-clear-active inline rounded-md px-2 py-1
              whitespace-nowrap"
            onClick={() => {
              setConvertNote(undefined);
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
              for (const id of boxes) {
                const el = document.getElementById(
                  id + inputId,
                ) as HTMLTextAreaElement | null;
                if (el !== null) el.value = "";
              }
              processGraphInput();
            }}
          >
            {en ? "Clear" : "清除"}
          </button>
          <div
            className={`flex rounded-md overflow-hidden ${
              needsSetup ? "animate-pulse" : ""
            }`}
          >
            <button
              className="bg-randomize hover:bg-randomize-hover px-2 py-1
                whitespace-nowrap"
              title={
                en
                  ? "Generate a random graph into this tab (overwrites it)"
                  : "生成随机图（覆盖当前输入）"
              }
              onClick={fillRandomGraph}
            >
              {en ? "Random" : "随机"}
            </button>
            <button
              className="bg-randomize hover:bg-randomize-hover px-1.5 py-1
                border-l-2 border-block"
              title={en ? "Randomizer settings" : "随机化设置"}
              onClick={() => setRandomizer(true)}
            >
              ⚙
            </button>
          </div>
        </div>
        <button
          className="text-left text-sm font-light text-border-hover
            hover:text-text truncate"
          title={en ? "Randomizer settings" : "随机化设置"}
          onClick={() => setRandomizer(true)}
        >
          {summary}
        </button>
      </li>
    </>
  );
}
