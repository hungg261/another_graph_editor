import { parseGraphInputEdges } from "./parseGraphInput";
import { parseGraphInputParentChild } from "./parseGraphInput";
import { parseGraphInputMatrix } from "./parseGraphInput";
import { useState, useEffect, useRef } from "react";
import { initialEdgesMode } from "./shareState";

import { EdgesMode, Settings } from "../types";
import { ParsedGraph } from "../types";
import { TestCases } from "../types";
import { Randomizer } from "../types";
import { isInteger, padNode, randInt, sortNodes } from "./utils";

import {
  generateRandomGraph,
  generateRandomNodeLabels,
  resolveRandomizer,
  summarizeRandomizer,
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
  const [randomizerError, setRandomizerError] = useState<string | undefined>(
    undefined,
  );

  const [edgesMode, setEdgesMode] = useState<EdgesMode>(() =>
    initialEdgesMode(inputId),
  );
  const edgesModeRef = useRef<EdgesMode>(edgesMode);
  edgesModeRef.current = edgesMode;

  const processGraphInput = () => {
    if (testCases.get(inputId) === undefined) return;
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
      } else {
        setInputStatus(true);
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
      } else {
        setInputStatus(true);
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

  // NOTE: fills the edges / parent-child textareas of this tab with a
  // random graph built from the Randomizer configuration
  const fillRandomGraph = () => {
    if (randomizerConfig.nodeCount.trim() === "") {
      // NOTE: nothing to generate yet, so let the user configure it
      setRandomizer(true);
      return;
    }
    const inputFormat = testCases.get(inputId)!.inputFormat;
    try {
      const cfg = resolveRandomizer(randomizerConfig);
      const graphEdges = generateRandomGraph(cfg);
      let nodeLabels = "";
      if (cfg.hasNodeLabel) {
        nodeLabels = generateRandomNodeLabels(cfg);
      }
      let edgeL = 0;
      let edgeR = 0;
      if (cfg.hasEdgeLabel) {
        if (
          !isInteger(cfg.edgeLabelMin) ||
          !isInteger(cfg.edgeLabelMax)
        ) {
          throw Error("invalid edge label range");
        }
        edgeL = parseInt(cfg.edgeLabelMin);
        edgeR = parseInt(cfg.edgeLabelMax);
        if (edgeR < edgeL) {
          throw Error("invalid edge label range");
        }
      }
      const left = new Set<number>();
      for (
        let u = 0;
        u < parseInt(cfg.nodeCount);
        u++
      ) {
        left.add(u + cfg.indexing);
      }
      for (const e of graphEdges) {
        left.delete(e[0]);
        left.delete(e[1]);
      }
      if (inputFormat === "edges") {
        let edges = document.getElementById(
          "graphInputEdges" + inputId,
        ) as HTMLTextAreaElement;
        let ans = "";
        for (const u of left) ans += u + "\n";
        for (let i = 0; i < graphEdges.length; i++) {
          ans += graphEdges[i].join(" ");
          if (cfg.hasEdgeLabel) {
            ans += " " + randInt(edgeL, edgeR);
          }
          if (i != graphEdges.length - 1) ans += "\n";
        }
        edges.value = ans;
        (
          document.getElementById(
            "graphInputNodeLabelsEdges" + inputId,
          ) as HTMLTextAreaElement
        ).value = nodeLabels;
      } else {
        let ps = document.getElementById(
          "graphInputParent" + inputId,
        ) as HTMLTextAreaElement;
        let cs = document.getElementById(
          "graphInputChild" + inputId,
        ) as HTMLTextAreaElement;
        let pAns = "";
        let cAns = "";
        let eAns = "";
        for (let i = 0; i < graphEdges.length; i++) {
          pAns += graphEdges[i][0];
          cAns += graphEdges[i][1];
          if (cfg.hasEdgeLabel) {
            eAns += randInt(edgeL, edgeR);
          }
          if (i != graphEdges.length - 1) {
            pAns += " ";
            cAns += " ";
            if (cfg.hasEdgeLabel) {
              eAns += " ";
            }
          }
        }
        for (const u of left) {
          pAns += " " + u;
          cAns += " " + u;
        }
        ps.value = pAns;
        cs.value = cAns;
        (
          document.getElementById(
            "graphInputNodeLabelsParChild" + inputId,
          ) as HTMLTextAreaElement
        ).value = nodeLabels;
        (
          document.getElementById(
            "graphInputEdgeLabels" + inputId,
          ) as HTMLTextAreaElement
        ).value = eAns;
      }
      setRandomizerError(undefined);
      processGraphInput();
    } catch (error: any) {
      console.log(error);
      if (error.message === `n must be an integer >= 0!`) {
        setRandomizerError(
          settings.language === "en"
            ? `n must be an integer >= 0!`
            : `n 必须是非负整数!`,
        );
      }
      if (error.message === `m must be an integer >= 0!`) {
        setRandomizerError(
          settings.language === "en"
            ? `m must be an integer >= 0!`
            : `m 必须是非负整数!`,
        );
      }
      if (error.message === `too many edges!`) {
        setRandomizerError(
          settings.language === "en"
            ? `too many edges!`
            : `边的数量过多!`,
        );
      }
      if (error.message === `insufficient edges!`) {
        setRandomizerError(
          settings.language === "en"
            ? `insufficient edges!`
            : `边的数量过少!`,
        );
      }
      if (error.message === `invalid node count range`) {
        setRandomizerError(
          settings.language === "en"
            ? `invalid node count range`
            : `节点数的范围不合法`,
        );
      }
      if (error.message === `invalid edge count range`) {
        setRandomizerError(
          settings.language === "en"
            ? `invalid edge count range`
            : `边数的范围不合法`,
        );
      }
      if (error.message === `invalid node label range`) {
        setRandomizerError(
          settings.language === "en"
            ? `invalid node label range`
            : `节点标签的范围不合法`,
        );
      }
      if (error.message === `invalid edge label range`) {
        setRandomizerError(
          settings.language === "en"
            ? `invalid edge label range`
            : `边的标签的范围不合法`,
        );
      }
    }

  };

  const fillRef = useRef(fillRandomGraph);
  fillRef.current = fillRandomGraph;

  useEffect(() => {
    const onRandomize = (e: Event) => {
      if ((e as CustomEvent<number>).detail === inputId) fillRef.current();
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

  const processNodeLabels = () => {
    if (testCases.get(inputId) === undefined) return;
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
        <h4 className="text-base font-semibold">
          {settings.language == "en" ? "Current Nodes" : "节点"}
        </h4>
        <textarea
          wrap="off"
          rows={1}
          name="graphInputCurrentNodes"
          id={"graphInputCurrentNodes" + inputId}
          onChange={processNodeLabels}
          value={
            testCases.get(inputId) === undefined
              ? ""
              : testCases.get(inputId)!.inputFormat === "edges"
                ? sortNodes(testCases.get(inputId)!.graphEdges.nodes).join(" ")
                : sortNodes(testCases.get(inputId)!.graphParChild.nodes).join(
                    " ",
                  )
          }
          readOnly
          className="bg-ovr font-semibold font-jetbrains resize-none border-2
            rounded-md px-2 py-1 border-single focus:outline-none text-lg
            text-current-nodes border-border w-auto no-scrollbar"
        ></textarea>

        <h4 className="text-base font-semibold">
          {settings.language == "en" ? "Node Labels" : "节点标签"}
        </h4>
        <textarea
          wrap="off"
          name="graphInputNodeLabelsEdges"
          id={"graphInputNodeLabelsEdges" + inputId}
          rows={1}
          onChange={processNodeLabels}
          onKeyDown={handleTextAreaKeyDown}
          placeholder={
            settings.language == "en"
              ? "TIP: '_' -> empty label"
              : "提示：'_' -> 空标签"
          }
          className={
            testCases.get(inputId)?.inputFormat === "edges"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active placeholder-placeholder
                w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>
        <textarea
          wrap="off"
          name="graphInputNodeLabelsParChild"
          id={"graphInputNodeLabelsParChild" + inputId}
          rows={1}
          onChange={processNodeLabels}
          onKeyDown={handleTextAreaKeyDown}
          placeholder={
            settings.language == "en"
              ? "TIP: '_' -> empty label"
              : "提示：'_' -> 空标签"
          }
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active placeholder-placeholder
                w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <br />

        <div className="flex font-light text-sm justify-between">
          <span>
            <span>
              {testCases.get(inputId)?.inputFormat === "edges" ? (
                <span className="text-selected p-0 hover:cursor-pointer">
                  {settings.language == "en" ? "Edges" : "边集"}
                </span>
              ) : (
                <span
                  className="p-0 hover:cursor-pointer"
                  onClick={() => {
                    setTestCases((testCases) => {
                      const newTestCases = new Map(testCases);
                      newTestCases.set(inputId, {
                        graphEdges: newTestCases.get(inputId)!.graphEdges,
                        graphParChild:
                          newTestCases.get(inputId)!.graphParChild!,
                        inputFormat: "edges",
                      });
                      return newTestCases;
                    });
                    let checkbox = document.getElementById(
                      "inputFormatCheckbox" + inputId,
                    ) as HTMLInputElement;
                    checkbox.checked = false;
                  }}
                >
                  {settings.language == "en" ? "Edges" : "边集"}
                </span>
              )}
            </span>
            <span> | </span>
            <span>
              {testCases.get(inputId)?.inputFormat === "parentChild" ? (
                <span className="text-selected p-0 hover:cursor-pointer">
                  {settings.language == "en" ? "Parent-Child" : "父亲-子节点"}
                </span>
              ) : (
                <span
                  className="p-0 hover:cursor-pointer"
                  onClick={() => {
                    setTestCases((testCases) => {
                      const newTestCases = new Map(testCases);
                      newTestCases.set(inputId, {
                        graphEdges: newTestCases.get(inputId)!.graphEdges,
                        graphParChild:
                          newTestCases.get(inputId)!.graphParChild!,
                        inputFormat: "parentChild",
                      });
                      return newTestCases;
                    });
                    let checkbox = document.getElementById(
                      "inputFormatCheckbox" + inputId,
                    ) as HTMLInputElement;
                    checkbox.checked = true;
                  }}
                >
                  {settings.language == "en" ? "Parent-Child" : "父亲-子节点"}
                </span>
              )}
            </span>
          </span>
          <label className="relative inline w-9">
            <input
              onClick={() => {
                setTestCases((testCases) => {
                  const newTestCases = new Map(testCases);
                  const oldInputFormat = newTestCases.get(inputId)!.inputFormat;

                  newTestCases.set(inputId, {
                    graphEdges: newTestCases.get(inputId)!.graphEdges,
                    graphParChild: newTestCases.get(inputId)!.graphParChild!,
                    inputFormat:
                      oldInputFormat === "edges" ? "parentChild" : "edges",
                  });
                  return newTestCases;
                });
              }}
              type="checkbox"
              defaultChecked={
                testCases.get(inputId)?.inputFormat === "parentChild"
              }
              id={"inputFormatCheckbox" + inputId}
              className="peer invisible"
            />
            <span
              className="absolute top-0 left-0 w-9 h-5 cursor-pointer
                rounded-full bg-toggle-uncheck border-none transition-all
                duration-75 hover:bg-toggle-hover peer-checked:bg-toggle-check"
            ></span>
            <span
              className="absolute top-0.5 left-0.5 w-4 h-4 bg-toggle-circle
                rounded-full transition-all duration-75 cursor-pointer
                peer-checked:translate-x-4"
            ></span>
          </label>
        </div>

        <div className="flex font-light text-sm justify-between">
          <span>
            <span>
              {!directed ? (
                <span className="text-selected p-0 hover:cursor-pointer">
                  {settings.language == "en" ? "Undirected" : "无向"}
                </span>
              ) : (
                <span
                  className="p-0 hover:cursor-pointer"
                  onClick={() => {
                    setDirected(false);
                    let checkbox = document.getElementById(
                      "directedCheckbox" + inputId,
                    ) as HTMLInputElement;
                    checkbox.checked = false;
                  }}
                >
                  {settings.language == "en" ? "Undirected" : "无向"}
                </span>
              )}
            </span>
            <span> | </span>
            <span>
              {directed ? (
                <span className="text-selected p-0 hover:cursor-pointer">
                  {settings.language == "en" ? "Directed" : "有向"}
                </span>
              ) : (
                <span
                  className="p-0 hover:cursor-pointer"
                  onClick={() => {
                    setDirected(true);
                    let checkbox = document.getElementById(
                      "directedCheckbox" + inputId,
                    ) as HTMLInputElement;
                    checkbox.checked = true;
                  }}
                >
                  {settings.language == "en" ? "Directed" : "有向"}
                </span>
              )}
            </span>
          </span>
          <label className="relative inline w-9">
            <input
              onClick={() => setDirected(!directed)}
              type="checkbox"
              id={"directedCheckbox" + inputId}
              className="peer invisible"
              defaultChecked={directed}
            />
            <span
              className="absolute top-0 left-0 w-9 h-5 cursor-pointer
                rounded-full bg-toggle-uncheck border-none transition-all
                duration-75 hover:bg-toggle-hover peer-checked:bg-toggle-check"
            ></span>
            <span
              className="absolute top-0.5 left-0.5 w-4 h-4 bg-toggle-circle
                rounded-full transition-all duration-75 cursor-pointer
                peer-checked:translate-x-4"
            ></span>
          </label>
        </div>

        <br />

        <h4
          className={
            !directed && testCases.get(inputId)?.inputFormat === "edges"
              ? "text-base font-semibold"
              : "hidden"
          }
        >
          {settings.language == "en" ? "Roots" : "根"}
        </h4>
        <textarea
          wrap="off"
          name="graphInputRootsEdges"
          id={"graphInputRootsEdges" + inputId}
          rows={1}
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          className={
            !directed && testCases.get(inputId)?.inputFormat === "edges"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <h4
          className={
            !directed && testCases.get(inputId)?.inputFormat === "parentChild"
              ? "text-base font-semibold"
              : "hidden"
          }
        >
          {settings.language == "en" ? "Roots" : "根"}
        </h4>
        <textarea
          wrap="off"
          name="graphInputRootsParChild"
          id={"graphInputRootsParChild" + inputId}
          rows={1}
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          className={
            !directed && testCases.get(inputId)?.inputFormat === "parentChild"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <div
          className={
            testCases.get(inputId)?.inputFormat === "edges"
              ? "flex justify-between items-center"
              : "hidden"
          }
        >
          <h4 className="text-base font-semibold">
            {edgesMode === "matrix"
              ? settings.language == "en"
                ? "Adjacency Matrix"
                : "邻接矩阵"
              : settings.language == "en"
                ? "Edges"
                : "边集"}
          </h4>
          <div className="text-sm">
            {(["list", "matrix"] as EdgesMode[]).map((m, i) => (
              <button
                key={m}
                className={`px-2 ${i === 0 ? "rounded-l-md" : "rounded-r-md"} ${
                  edgesMode === m
                    ? "bg-clear-hover"
                    : `bg-ovr-darkened bg-opacity-50 hover:bg-clear-hover
                      hover:bg-opacity-50`
                }`}
                onClick={() => setEdgesMode(m)}
              >
                {m === "list"
                  ? settings.language == "en"
                    ? "List"
                    : "列表"
                  : settings.language == "en"
                    ? "Matrix"
                    : "矩阵"}
              </button>
            ))}
          </div>
        </div>
        <textarea
          wrap="off"
          name="graphInputEdges"
          id={"graphInputEdges" + inputId}
          data-edges-mode={edgesMode}
          placeholder={
            edgesMode === "matrix" ? "[n]\na11 a12 ...\na21 a22 ..." : undefined
          }
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          rows={8}
          className={
            testCases.get(inputId)?.inputFormat === "edges"
              ? `font-semibold font-jetbrains resize-none border-2 rounded-md
                px-2 py-1 border-single focus:outline-none text-lg border-border
                focus:border-border-active bg-ovr w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <h4
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? "text-base font-semibold"
              : "hidden"
          }
        >
          {settings.language == "en" ? "Parent Array" : "父节点数组"}
        </h4>
        <textarea
          wrap="off"
          name="graphInputParent"
          id={"graphInputParent" + inputId}
          rows={1}
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <h4
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? "text-base font-semibold"
              : "hidden"
          }
        >
          {settings.language == "en" ? "Child Array" : "子节点数组"}
        </h4>
        <textarea
          wrap="off"
          name="graphInputChild"
          id={"graphInputChild" + inputId}
          rows={1}
          defaultValue={"1 2 3 4 5 6 7 8 9"}
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <h4
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? "text-base font-semibold"
              : "hidden"
          }
        >
          {settings.language == "en" ? "Edge Labels" : "边标签"}
        </h4>
        <textarea
          wrap="off"
          name="graphInputEdgeLabels"
          id={"graphInputEdgeLabels" + inputId}
          rows={1}
          onChange={processGraphInput}
          onKeyDown={handleTextAreaKeyDown}
          className={
            testCases.get(inputId)?.inputFormat === "parentChild"
              ? `bg-ovr font-semibold font-jetbrains resize-none border-2
                rounded-md px-2 py-1 border-single focus:outline-none text-lg
                border-border focus:border-border-active w-auto no-scrollbar`
              : "hidden"
          }
        ></textarea>

        <div className="flex justify-between">
          <button
            className="bg-clear-normal hover:bg-clear-hover
              active:bg-clear-active inline rounded-md px-2 py-1
              whitespace-nowrap"
            onClick={() => {
              if (testCases.get(inputId)?.inputFormat === "edges") {
                (
                  document.getElementById(
                    "graphInputEdges" + inputId,
                  ) as HTMLTextAreaElement
                ).value = "";
              } else {
                (
                  document.getElementById(
                    "graphInputParent" + inputId,
                  ) as HTMLTextAreaElement
                ).value = "";
              }
              processGraphInput();
            }}
          >
            {settings.language == "en" ? "Clear" : "清除"}
          </button>
          {inputStatus ? (
            <span
              className="font-jetbrains bg-format-ok rounded-md text-right px-2
                py-1 flex items-center whitespace-nowrap"
            >
              {settings.language == "en" ? "Format ✓" : "格式 ✓"}
            </span>
          ) : (
            <span
              className="font-jetbrains bg-format-bad rounded-md text-right px-2
                py-1 flex items-center whitespace-nowrap"
            >
              {settings.language == "en" ? "Format 𝗫" : "格式 𝗫"}
            </span>
          )}
          <div
            className={`flex rounded-md overflow-hidden ${
              needsSetup ? "animate-pulse" : ""
            }`}
          >
            <button
              className="bg-randomize hover:bg-randomize-hover px-2 py-1
                whitespace-nowrap"
              title={
                settings.language == "en"
                  ? "Generate a random graph into this tab (overwrites it)"
                  : "生成随机图（覆盖当前输入）"
              }
              onClick={fillRandomGraph}
            >
              {settings.language == "en" ? "Random" : "随机"}
            </button>
            <button
              className="bg-randomize hover:bg-randomize-hover px-1.5 py-1
                border-l-2 border-block"
              title={
                settings.language == "en"
                  ? "Randomizer settings"
                  : "随机化设置"
              }
              onClick={() => setRandomizer(true)}
            >
              ⚙
            </button>
          </div>
        </div>
        <button
          className="text-left text-sm font-light text-border-hover
            hover:text-text truncate"
          title={
            settings.language == "en" ? "Randomizer settings" : "随机化设置"
          }
          onClick={() => setRandomizer(true)}
        >
          {summary}
        </button>
        {randomizerError ? (
          <footer className="text-format-bad-border">
            ERROR: {randomizerError}
          </footer>
        ) : (
          <></>
        )}
      </li>
    </>
  );
}
