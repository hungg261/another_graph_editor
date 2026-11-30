import { EdgesMode, InputFormat } from "../types";
import { StringKind, StringOptions } from "./stringStructures";

/* NOTE: <<- Summary ->>
 * What other parts of the app may ask of a tab's input (GraphInput), without
 * going through React props: read it (to duplicate the tab), replace its
 * graph (the "Replace this tab" button), and hand a new tab what it should
 * start with (a duplicate).
 */

// NOTE: everything that makes up a tab's input; Undo keeps these too
export interface InputSnapshot {
  values: Record<string, string>;
  edgesMode: EdgesMode;
  matrixBase: 0 | 1;
  format: InputFormat;
  directed: boolean;
  strings: { kind: StringKind; options: StringOptions };
}

// NOTE: every box that holds user input; Clear / Random / view switches
// snapshot them so they can be undone
export const SNAPSHOT_BOXES = [
  "graphInputEdges",
  "graphInputParent",
  "graphInputChild",
  "graphInputEdgeLabels",
  "graphInputNodeWeights",
  "graphInputNodeLabelsEdges",
  "graphInputNodeLabelsParChild",
  "graphInputRootsEdges",
  "graphInputRootsParChild",
  "graphInputStrings",
];

export interface TabHandle {
  capture: () => InputSnapshot | undefined;
  // NOTE: edge list and node labels for the Edges view; undoable
  replace: (edges: string, labels: string) => void;
  // NOTE: puts a whole snapshot in (Smart paste); undoable
  restore: (snap: InputSnapshot) => void;
}

const handles = new Map<number, TabHandle>();

export function registerTab(id: number, handle: TabHandle): () => void {
  handles.set(id, handle);
  return () => {
    if (handles.get(id) === handle) handles.delete(id);
  };
}

export const tabHandle = (id: number): TabHandle | undefined => handles.get(id);

const pending = new Map<number, InputSnapshot>();

// NOTE: the new tab applies it when it appears, before anything else
export function queueSnapshot(id: number, snap: InputSnapshot): void {
  pending.set(id, snap);
}

export function takeSnapshot(id: number): InputSnapshot | undefined {
  const snap = pending.get(id);
  pending.delete(id);
  return snap;
}
