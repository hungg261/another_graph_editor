import { InputFormat, TestCases } from "../types";
import { getDefaultGraph } from "./utils";

export interface EdgesParams {
  nodeLabels: string;
  nodeWeights?: string;
  roots: string;
  edges: string;
}

export interface ParChildParams {
  nodeLabels: string;
  nodeWeights?: string;
  roots: string;
  parent: string;
  child: string;
  edgeLabels: string;
}

export function createTestCase(
  testCaseNumber: number,
  setTestCaseNumber: React.Dispatch<React.SetStateAction<number>>,
  setTestCases: React.Dispatch<React.SetStateAction<TestCases>>,
  setTabs: React.Dispatch<React.SetStateAction<number[]>>,
  setCurrentId: React.Dispatch<React.SetStateAction<number>>,
  edges: EdgesParams | undefined,
  parChild: ParChildParams | undefined,
  // NOTE: for a tab that gets neither (a duplicate fills itself in)
  format: InputFormat = "parentChild",
) {
  const newTabId = testCaseNumber + 1;
  setTestCaseNumber((testCaseNumber) => testCaseNumber + 1);

  setTestCases((testCases) => {
    const newTestCases = new Map(testCases);
    newTestCases.set(newTabId, {
      graphEdges: getDefaultGraph(),
      graphParChild: getDefaultGraph(),
      inputFormat: edges ? "edges" : parChild ? "parentChild" : format,
    });
    return newTestCases;
  });

  setTabs((tabs) => [...tabs, newTabId]);
  setCurrentId(newTabId);

  if (edges) {
    construct("graphInputNodeLabelsEdges", edges.nodeLabels, newTabId);
    construct("graphInputRootsEdges", edges.roots, newTabId);
    construct("graphInputEdges", edges.edges, newTabId);
    construct("graphInputNodeWeights", edges.nodeWeights ?? "", newTabId);
  }

  if (parChild) {
    construct("graphInputNodeLabelsParChild", parChild.nodeLabels, newTabId);
    construct("graphInputRootsParChild", parChild.roots, newTabId);
    construct("graphInputParent", parChild.parent, newTabId);
    construct("graphInputChild", parChild.child, newTabId);
    construct("graphInputEdgeLabels", parChild.edgeLabels, newTabId);
    construct("graphInputNodeWeights", parChild.nodeWeights ?? "", newTabId);
  }
}

function construct(htmlId: string, value: string, newTabId: number) {
  setTimeout(() => {
    let target = document.getElementById(
      htmlId + newTabId,
    ) as HTMLTextAreaElement;
    if (target === null) return;
    target.value = value;
  }, 50);
}
