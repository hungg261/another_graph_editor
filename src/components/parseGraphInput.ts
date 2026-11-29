import { ParsedGraph } from "../types";
import { padNode, sortNodes } from "./utils";

/* function isConvertibleToNum(s: string): boolean {
  for (const c of s) {
    if (!(c >= "0" && c <= "9")) {
      return false;
    }
  }
  return true;
} */

interface LeetcodeParsed {
  status: "ok" | "bad";
  edges: Array<string[]>;
}

function parseLeetcodeStyle(s: string): LeetcodeParsed {
  if (s.length >= 4 && s[0] === "[" && s[1] === "[") {
    if (s[s.length - 1] === "]" && s[s.length - 2] === "]") {
      return {
        status: "ok",
        edges: s
          .substring(2, s.length - 2)
          .split("],[")
          .map((t) => t.split(",")),
      };
    }
  }
  return {
    status: "bad",
    edges: [],
  };
}

export function parseGraphInputParentChild(
  roots: string,
  parent: string,
  child: string,
  labels: string,
  nodeLabels: string,
  testCaseNumber: number,
  labelEmpty = "_", // NOTE: a node label equal to this means "no label"
): ParsedGraph {
  const p = parent
    .trim()
    .split(/\s+/)
    .filter((u) => u.length);

  const c = child
    .trim()
    .split(/\s+/)
    .filter((u) => u.length);

  const l = labels
    .trim()
    .split(/\s+/)
    .filter((u) => u.length);

  const nl = nodeLabels
    .trim()
    .split(/\s+/)
    .filter((u) => u.length);

  const edgeCnt = Math.min(p.length, c.length);

  let nodes = new Array<string>();
  let adj = new Map<string, string[]>();
  let rev = new Map<string, string[]>();
  let edgeToPos = new Map<string, number>();
  let edges = new Array<string>();
  let edgeLabels = new Map<string, string>();

  roots
    .trim()
    .split(/\s+/)
    .map((u) => {
      const pu = padNode(u, testCaseNumber, "parentChild");
      if (u.length && !nodes.includes(pu)) {
        nodes.push(pu);
        adj.set(pu, []);
      }
    });

  for (let i = 0; i < edgeCnt; i++) {
    const pi = padNode(p[i], testCaseNumber, "parentChild");
    const ci = padNode(c[i], testCaseNumber, "parentChild");
    if (pi === ci && !nodes.includes(pi)) {
      nodes.push(pi);
      adj.set(pi, []);
    } else {
      if (!nodes.includes(pi)) {
        nodes.push(pi);
        adj.set(pi, [ci]);
      } else {
        adj.set(pi, [...adj.get(pi)!, ci]);
      }

      if (!nodes.includes(ci)) {
        nodes.push(ci);
        adj.set(ci, []);
      }

      let edgeBase = "";

      if (pi <= ci) {
        edgeBase = [pi, ci].join(" ");
      } else {
        edgeBase = [ci, pi].join(" ");
      }

      if (edgeToPos.get(edgeBase) === undefined) {
        edgeToPos.set(edgeBase, 0);
      } else {
        edgeToPos.set(edgeBase, edgeToPos.get(edgeBase)! + 1);
      }

      edges.push([pi, ci, edgeToPos.get(edgeBase)].join(" "));

      if (i < l.length) {
        edgeLabels.set([pi, ci, edgeToPos.get(edgeBase)].join(" "), l[i]);
      }
    }
  }

  for (const [u, vs] of adj.entries()) {
    if (!rev.has(u)) {
      rev.set(u, []);
    }
    for (const v of vs) {
      if (rev.has(v)) {
        rev.set(v, [...rev.get(v)!, u]);
      } else {
        rev.set(v, [u]);
      }
    }
  }

  const sortedNodes = sortNodes(nodes, false);

  const len = Math.min(sortedNodes.length, nl.length);

  let mp = new Map<string, string>();

  for (let i = 0; i < len; i++) {
    if (nl[i] !== labelEmpty) {
      mp.set(sortedNodes[i], nl[i]);
    }
  }

  return {
    status: "OK",
    graph: {
      nodes,
      adj,
      rev,
      edges,
      selfLoops: [],
      edgeLabels,
      nodeLabels: mp,
      nodeWeights: new Map<string, number>(),
    },
  };
}

export function parseGraphInputEdges(
  roots: string,
  input: string,
  nodeLabels: string,
  testCaseNumber: number,
  labelEmpty = "_", // NOTE: a node label equal to this means "no label"
): ParsedGraph {
  const leetcodes: { parts: string[]; line: number }[] = [];
  const raw: string[][] = [];
  const lineOf: number[] = []; // input line of raw[i]

  input.split("\n").forEach((s, idx) => {
    const sTrimmed = s.trim().split(/\s+/);
    const leet = parseLeetcodeStyle(sTrimmed[0]);
    if (sTrimmed.length == 1 && leet.status === "ok") {
      for (const l of leet.edges) leetcodes.push({ parts: l, line: idx + 1 });
      return;
    }
    if (sTrimmed[0].length) {
      raw.push(sTrimmed);
      lineOf.push(idx + 1);
    }
  });

  for (const { parts, line } of leetcodes) {
    if (parts[0].length) {
      raw.push(parts);
      lineOf.push(line);
    }
  }

  let nodes = new Array<string>();
  let adj = new Map<string, string[]>();
  let rev = new Map<string, string[]>();
  let edgeToPos = new Map<string, number>();
  let edges = new Array<string>();
  const selfLoops = new Array<string>();
  const loopCount = new Map<string, number>();
  let edgeLabels = new Map<string, string>();

  roots
    .trim()
    .split(/\s+/)
    .map((u) => {
      const pu = padNode(u, testCaseNumber, "edges");
      if (u.length && !nodes.includes(pu)) {
        nodes.push(pu);
        adj.set(pu, []);
      }
    });

  for (let ri = 0; ri < raw.length; ri++) {
    const e = raw[ri];
    if (e.length == 1) {
      const pu = padNode(e[0], testCaseNumber, "edges");
      if (!nodes.includes(pu)) {
        nodes.push(pu);
        adj.set(pu, []);
      }
    } else if (e.length <= 3) {
      const pu = padNode(e[0], testCaseNumber, "edges");
      const pv = padNode(e[1], testCaseNumber, "edges");
      if (pu === pv) {
        // NOTE: self-loop: kept apart from `edges`, so algorithms skip it
        if (!nodes.includes(pu)) {
          nodes.push(pu);
          adj.set(pu, []);
        }
        const k = loopCount.get(pu) ?? 0;
        loopCount.set(pu, k + 1);
        const key = [pu, pu, k].join(" ");
        selfLoops.push(key);
        if (e.length === 3) edgeLabels.set(key, e[2]);
      } else {
        if (!nodes.includes(pu)) {
          nodes.push(pu);
          adj.set(pu, [pv]);
        } else if (!adj.get(pu)!.includes(pv)) {
          adj.set(pu, [...adj.get(pu)!, pv]);
        }

        if (!nodes.includes(pv)) {
          nodes.push(pv);
          adj.set(pv, []);
        }

        let edgeBase = "";

        if (pu <= pv) {
          edgeBase = [pu, pv].join(" ");
        } else {
          edgeBase = [pv, pu].join(" ");
        }

        if (edgeToPos.get(edgeBase) === undefined) {
          edgeToPos.set(edgeBase, 0);
        } else {
          edgeToPos.set(edgeBase, edgeToPos.get(edgeBase)! + 1);
        }

        edges.push([pu, pv, edgeToPos.get(edgeBase)].join(" "));

        if (e.length === 3) {
          edgeLabels.set([pu, pv, edgeToPos.get(edgeBase)].join(" "), e[2]);
        }
      }
    } else {
      return {
        status: "BAD",
        line: lineOf[ri],
      };
    }
  }

  for (const [u, vs] of adj.entries()) {
    if (!rev.has(u)) {
      rev.set(u, []);
    }
    for (const v of vs) {
      if (rev.has(v)) {
        rev.set(v, [...rev.get(v)!, u]);
      } else {
        rev.set(v, [u]);
      }
    }
  }

  const sortedNodes = sortNodes(nodes, false);

  const nl = nodeLabels
    .trim()
    .split(/\s+/)
    .filter((u) => u.length);

  const len = Math.min(sortedNodes.length, nl.length);

  let mp = new Map<string, string>();

  for (let i = 0; i < len; i++) {
    if (nl[i] !== labelEmpty) {
      mp.set(sortedNodes[i], nl[i]);
    }
  }

  return {
    status: "OK",
    graph: {
      nodes,
      adj,
      rev,
      edges,
      selfLoops,
      edgeLabels,
      nodeLabels: mp,
      nodeWeights: new Map<string, number>(),
    },
  };
}

/* NOTE: <<- Summary ->>
 * Adjacency matrix: n rows of n cells, optionally preceded by a line holding
 * just n. Nodes are 0..n-1 (or 1..n when `base` is 1). A cell is either the
 * `empty` symbol (no edge) or an integer, 0 included, which is an edge. If any
 * edge value is not 1 the values become the edge labels (weights). Undirected
 * graphs take the pair i <= j when a[i][j] or else a[j][i] is not empty.
 * Passing "0" as `empty` gives the classic 0/1 matrix.
 *
 * The matrix is rewritten as an edge list and parsed by
 * `parseGraphInputEdges`, so both formats build identical graphs.
 */
export function parseGraphInputMatrix(
  roots: string,
  input: string,
  nodeLabels: string,
  testCaseNumber: number,
  directed: boolean,
  base: 0 | 1 = 0, // NOTE: name of the first node (row 1 is node `base`)
  empty = "0", // NOTE: a cell equal to this means "no edge"
  labelEmpty = "_", // NOTE: a node label equal to this means "no label"
): ParsedGraph {
  const lineOf: number[] = [];
  let rows = input
    .split("\n")
    .map((s, idx) => ({ text: s.trim(), line: idx + 1 }))
    .filter((r) => r.text.length)
    .map((r) => {
      lineOf.push(r.line);
      return r.text.split(/\s+/);
    });

  if (
    rows.length >= 1 &&
    rows[0].length === 1 &&
    parseInt(rows[0][0]).toString() === rows[0][0] &&
    parseInt(rows[0][0]) === rows.length - 1
  ) {
    rows = rows.slice(1);
    lineOf.shift();
  }

  const n = rows.length;
  for (let i = 0; i < n; i++) {
    const r = rows[i];
    if (r.length !== n) return { status: "BAD", line: lineOf[i] };
    for (const x of r) {
      if (x !== empty && parseInt(x).toString() !== x) {
        return { status: "BAD", line: lineOf[i] };
      }
    }
  }

  // NOTE: null = no edge
  const a = rows.map((r) => r.map((x) => (x === empty ? null : parseInt(x))));
  const weighted = a.some((r) => r.some((x) => x !== null && x !== 1));

  const lines: string[] = [];
  for (let i = 0; i < n; i++) lines.push((i + base).toString());

  for (let i = 0; i < n; i++) {
    for (let j = directed ? 0 : i; j < n; j++) {
      const w = directed ? a[i][j] : (a[i][j] ?? a[j][i]);
      if (w === null) continue;
      const u = i + base;
      const v = j + base;
      lines.push(weighted ? `${u} ${v} ${w}` : `${u} ${v}`);
    }
  }

  return parseGraphInputEdges(
    roots,
    lines.join("\n"),
    nodeLabels,
    testCaseNumber,
    labelEmpty,
  );
}

/* NOTE: node weights are given in sorted node order, like node labels: the
 * i-th number belongs to the i-th node. The `empty` symbol (or anything that
 * is not an integer) leaves that node without a weight.
 */
export function parseNodeWeights(
  sortedNodes: string[],
  text: string,
  empty = "_",
): Map<string, number> {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter((t) => t.length);
  const out = new Map<string, number>();
  const len = Math.min(sortedNodes.length, tokens.length);
  for (let i = 0; i < len; i++) {
    const t = tokens[i];
    if (t !== empty && parseInt(t).toString() === t) {
      out.set(sortedNodes[i], parseInt(t));
    }
  }
  return out;
}
