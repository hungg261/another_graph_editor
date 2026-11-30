import { PastedCase } from "./smartPaste";
import { DEFAULT_OPTIONS } from "./stringStructures";
import { InputSnapshot, SNAPSHOT_BOXES } from "./tabHandles";

// NOTE: a recognised test as the input state of one tab. Every box is set,
// so nothing of what the tab held before is left behind.
export function caseSnapshot(c: PastedCase, directed: boolean): InputSnapshot {
  const values: Record<string, string> = {};
  for (const id of SNAPSHOT_BOXES) values[id] = "";
  if (c.format === "edges") {
    values.graphInputEdges = c.edges ?? "";
  } else {
    values.graphInputParent = c.parent ?? "";
    values.graphInputChild = c.child ?? "";
  }
  values.graphInputNodeWeights = c.nodeWeights ?? "";
  return {
    values,
    edgesMode: "list",
    matrixBase: 1,
    format: c.format,
    directed,
    strings: { kind: "trie", options: DEFAULT_OPTIONS },
  };
}
