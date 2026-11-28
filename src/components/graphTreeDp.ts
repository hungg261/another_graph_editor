import { AlgoOverlay, TreeDpKind } from "../types";
import { ArcGraph, addBadge, highlightEdge } from "./graphAlgoUtils";
import { treeComponents } from "./graphTrees";
import { rootTree } from "./graphTreeTricks";

/* NOTE: <<- Summary ->>
 * Classic DP on every tree component (undirected graphs only):
 *
 * - "mis":      maximum (weight) independent set
 * - "cover":    minimum (weight) vertex cover
 * - "matching": maximum (weight) matching
 *
 * Node weights come from integer node labels when every node of a tree has
 * one (otherwise every node weighs 1). Matching uses the edge weights when
 * they are all non-negative integers (otherwise every edge weighs 1).
 * Isolated nodes count as one-node trees.
 */

export interface TreeDpResult {
  value: number;
  chosenNodes: Set<string>;
  chosenEdges: Set<string>;
}

export function solveTreeDp(
  g: ArcGraph,
  kind: TreeDpKind,
  nodeWeights: Map<string, number>,
): TreeDpResult {
  const chosenNodes = new Set<string>();
  const chosenEdges = new Set<string>();
  let value = 0;

  const comps = treeComponents(g);
  const inTree = new Set(comps.flat());

  // NOTE: isolated nodes are one-node trees
  for (const u of g.nodes) {
    if (inTree.has(u) || g.arcs.get(u)!.length > 0) continue;
    const w = nodeWeights.get(u) ?? 1;
    if (kind === "mis" && w > 0) {
      chosenNodes.add(u);
      value += w;
    }
    if (kind === "cover" && w < 0) {
      chosenNodes.add(u);
      value += w;
    }
  }

  for (const comp of comps) {
    const t = rootTree(g, comp, undefined);
    const weighted = comp.every((u) => nodeWeights.has(u));
    const w = (u: string) => (weighted ? nodeWeights.get(u)! : 1);
    const edgeW = (c: string) => {
      if (!(g.weighted && !g.hasNegative)) return 1;
      const p = t.parent.get(c)!;
      return g.arcs.get(p)!.find((a) => a.edge === t.parEdge.get(c))!.w;
    };

    const dp0 = new Map<string, number>(); // u not taken / not matched
    const dp1 = new Map<string, number>(); // u taken / matched to a child
    const pick = new Map<string, string>(); // matching: child matched to u

    for (let i = t.order.length - 1; i >= 0; i--) {
      const u = t.order[i];
      const kids = t.children.get(u)!;
      if (kind === "mis") {
        let a = 0;
        let b = w(u);
        for (const c of kids) {
          a += Math.max(dp0.get(c)!, dp1.get(c)!);
          b += dp0.get(c)!;
        }
        dp0.set(u, a);
        dp1.set(u, b);
      } else if (kind === "cover") {
        let a = 0;
        let b = w(u);
        for (const c of kids) {
          a += dp1.get(c)!;
          b += Math.min(dp0.get(c)!, dp1.get(c)!);
        }
        dp0.set(u, a);
        dp1.set(u, b);
      } else {
        const best = (c: string) => Math.max(dp0.get(c)!, dp1.get(c)!);
        let a = 0;
        for (const c of kids) a += best(c);
        let b = -Infinity;
        for (const c of kids) {
          const cand = a - best(c) + dp0.get(c)! + edgeW(c);
          if (cand > b) {
            b = cand;
            pick.set(u, c);
          }
        }
        dp0.set(u, a);
        dp1.set(u, b);
      }
    }

    const r = t.root;
    if (kind === "cover") value += Math.min(dp0.get(r)!, dp1.get(r)!);
    else value += Math.max(dp0.get(r)!, dp1.get(r)!);

    // NOTE: rebuild one optimal solution from the root down
    if (kind === "matching") {
      const stack: [string, boolean][] = [[r, true]];
      while (stack.length) {
        const [u, canMatch] = stack.pop()!;
        const m = canMatch && dp1.get(u)! > dp0.get(u)! ? pick.get(u) : undefined;
        if (m !== undefined) chosenEdges.add(t.parEdge.get(m)!);
        for (const c of t.children.get(u)!) stack.push([c, c !== m]);
      }
    } else {
      const take = new Map<string, boolean>();
      for (const u of t.order) {
        const p = t.parent.get(u);
        let x: boolean;
        if (kind === "mis") {
          x = p !== undefined && take.get(p)! ? false : dp1.get(u)! > dp0.get(u)!;
        } else {
          x = p !== undefined && !take.get(p)! ? true : dp1.get(u)! < dp0.get(u)!;
        }
        take.set(u, x);
        if (x) chosenNodes.add(u);
      }
    }
  }

  return { value, chosenNodes, chosenEdges };
}

export function buildTreeDp(
  g: ArcGraph,
  kind: TreeDpKind,
  nodeWeights: Map<string, number>,
  ov: AlgoOverlay,
): void {
  if (g.nodes.length === 0) return;
  const res = solveTreeDp(g, kind, nodeWeights);
  for (const u of res.chosenNodes) addBadge(ov, u, "✓");
  for (const e of res.chosenEdges) highlightEdge(ov, e, "accent");
  ov.info.treeDp = { kind, value: res.value };
}
