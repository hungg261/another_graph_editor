/* NOTE: <<- Summary ->>
 * Recognises the usual competitive-programming input layouts in pasted text
 * (a header line such as "n m", a tree given as "n" + n-1 edges, a parent
 * array, a functional graph, an adjacency list, "t" test cases ...) and turns
 * them into what the input boxes expect. Pure: no DOM, no React.
 *
 * It only ever *suggests*. A layout is recognised when every count in it
 * matches the text exactly and every node id is in range, so a plain edge
 * list is left alone; the few texts that fit two readings are why the user
 * confirms the suggestion.
 */

export type PasteKind =
  | "nm"
  | "nmWeighted"
  | "nmNodeWeights"
  | "tree"
  | "treeNodeWeights"
  | "parentArray"
  | "functional"
  | "adjList";

export interface PastedCase {
  kind: PasteKind;
  // NOTE: e.g. "tree, n = 6"
  label: string;
  format: "edges" | "parentChild";
  // NOTE: edge list; nodes without an edge come first, one per line
  edges?: string;
  nodeWeights?: string;
  // NOTE: parent-child arrays
  parent?: string;
  child?: string;
  edgeCount: number;
  directed: boolean;
}

export interface PasteSuggestion {
  summary: string;
  // NOTE: some case is a directed graph (functional graph, adjacency list)
  directed: boolean;
  cases: PastedCase[];
  // NOTE: lines of a trailing "q" + q queries that are left out
  ignoredQueries: number;
}

interface Block {
  case: PastedCase;
  next: number;
}

type Lines = string[][];

const MAX_CASES = 50;
const MAX_NODES = 1_000_000;
const INT = /^-?\d+$/;
const NUM = /^-?(\d+\.?\d*|\.\d+)$/;

const isInt = (t: string) => INT.test(t);
const isNum = (t: string) => NUM.test(t);

function ints(tokens: string[] | undefined): number[] | null {
  if (tokens === undefined) return null;
  const out: number[] = [];
  for (const t of tokens) {
    if (!isInt(t)) return null;
    out.push(Number(t));
  }
  return out;
}

function allNumeric(tokens: string[] | undefined, count: number): boolean {
  return (
    tokens !== undefined && tokens.length === count && tokens.every(isNum)
  );
}

// NOTE: `count` lines of "u v" or "u v w" starting at `from`; one width only
function readEdges(lines: Lines, from: number, count: number) {
  if (count < 0 || from + count > lines.length) return null;
  const pairs: [number, number][] = [];
  const weights: string[] = [];
  let width = 0;
  for (let i = 0; i < count; i++) {
    const t = lines[from + i];
    if (t.length < 2 || t.length > 3) return null;
    if (width === 0) width = t.length;
    else if (t.length !== width) return null;
    if (!isInt(t[0]) || !isInt(t[1])) return null;
    if (t.length === 3) {
      if (!isNum(t[2])) return null;
      weights.push(t[2]);
    }
    pairs.push([Number(t[0]), Number(t[1])]);
  }
  return { pairs, weights: width === 3 ? weights : null };
}

// NOTE: 0 anywhere means 0-based; every id must then fit 0..n-1 (or 1..n)
function baseFor(ids: number[], n: number): 0 | 1 | null {
  const base = ids.includes(0) ? 0 : 1;
  return ids.every((x) => x >= base && x < base + n) ? base : null;
}

function flat(pairs: [number, number][]): number[] {
  const out: number[] = [];
  for (const [u, v] of pairs) out.push(u, v);
  return out;
}

// NOTE: n - 1 edges, no loop, no cycle: that already makes it connected
function isTree(n: number, base: number, pairs: [number, number][]): boolean {
  if (pairs.length !== n - 1) return false;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const [u, v] of pairs) {
    const a = find(u - base);
    const b = find(v - base);
    if (a === b) return false;
    parent[a] = b;
  }
  return true;
}

function edgesText(
  n: number,
  base: number,
  pairs: [number, number][],
  weights: string[] | null,
): string {
  const used = new Set<number>();
  for (const [u, v] of pairs) {
    used.add(u);
    used.add(v);
  }
  const lines: string[] = [];
  for (let i = 0; i < n; i++) if (!used.has(base + i)) lines.push(`${base + i}`);
  pairs.forEach(([u, v], i) => {
    lines.push(weights ? `${u} ${v} ${weights[i]}` : `${u} ${v}`);
  });
  return lines.join("\n");
}

function edgeCase(
  kind: PasteKind,
  label: string,
  n: number,
  base: number,
  pairs: [number, number][],
  weights: string[] | null,
  nodeWeights?: string[],
  directed = false,
): PastedCase {
  return {
    kind,
    label,
    format: "edges",
    edges: edgesText(n, base, pairs, weights),
    nodeWeights: nodeWeights?.join(" "),
    edgeCount: pairs.length,
    directed,
  };
}

// NOTE: every way the block starting at `pos` can be read, most likely first
function candidates(lines: Lines, pos: number): Block[] {
  const head = ints(lines[pos]);
  if (head === null || head.length === 0) return [];
  const out: Block[] = [];
  const n = head[0];
  if (n < 1 || n > MAX_NODES) return out;

  if (head.length >= 2 && head.length <= 4) {
    // NOTE: "n m", optionally followed by more numbers (a source, a target)
    const m = head[1];
    if (m >= 0 && m <= lines.length) {
      const extra = head.length > 2 ? ` (+ ${head.slice(2).join(" ")})` : "";
      const plain = readEdges(lines, pos + 1, m);
      if (plain !== null) {
        const base = baseFor(flat(plain.pairs), n);
        if (base !== null) {
          const weighted = plain.weights !== null;
          out.push({
            case: edgeCase(
              weighted ? "nmWeighted" : "nm",
              `n m${extra} header, ${m} ${weighted ? "weighted " : ""}edges`,
              n,
              base,
              plain.pairs,
              plain.weights,
            ),
            next: pos + 1 + m,
          });
        }
      }
      // NOTE: "n m", a line with a weight per node, then the edges
      if (allNumeric(lines[pos + 1], n)) {
        const withNodes = readEdges(lines, pos + 2, m);
        if (withNodes !== null) {
          const base = baseFor(flat(withNodes.pairs), n);
          if (base !== null) {
            out.push({
              case: edgeCase(
                "nmNodeWeights",
                `n m${extra} header, node weights, ${m} edges`,
                n,
                base,
                withNodes.pairs,
                withNodes.weights,
                lines[pos + 1],
              ),
              next: pos + 2 + m,
            });
          }
        }
      }
    }
    return out;
  }

  if (head.length !== 1) return out;

  // NOTE: "n" and n - 1 edges that really form a tree
  const treeEdges = readEdges(lines, pos + 1, n - 1);
  if (treeEdges !== null) {
    const base = baseFor(flat(treeEdges.pairs), n);
    if (base !== null && isTree(n, base, treeEdges.pairs)) {
      out.push({
        case: edgeCase(
          "tree",
          `tree, n = ${n}`,
          n,
          base,
          treeEdges.pairs,
          treeEdges.weights,
        ),
        next: pos + n,
      });
    }
  }

  const arr = ints(lines[pos + 1]);

  // NOTE: "n" and a parent array: n - 1 parents of 2..n, or n parents of
  // 1..n where the root has 0 or -1
  if (arr !== null && (arr.length === n - 1 || arr.length === n)) {
    const withRoot = arr.length === n;
    const parents: number[] = [];
    const children: number[] = [];
    let roots = 0;
    arr.forEach((p, i) => {
      const child = withRoot ? i + 1 : i + 2;
      if (withRoot && (p === 0 || p === -1)) roots++;
      else {
        parents.push(p);
        children.push(child);
      }
    });
    const valid =
      (!withRoot || roots === 1) && parents.every((p) => p >= 1 && p <= n);
    if (valid && n >= 2) {
      const pairs = parents.map((p, i): [number, number] => [p, children[i]]);
      if (isTree(n, 1, pairs)) {
        out.push({
          case: {
            kind: "parentArray",
            label: `parent array, n = ${n}`,
            format: "parentChild",
            parent: parents.join(" "),
            child: children.join(" "),
            edgeCount: pairs.length,
            directed: false,
          },
          next: pos + 2,
        });
      }
    }
  }

  // NOTE: "n" and n targets: node i points to a_i
  if (arr !== null && arr.length === n && n >= 1) {
    const base = baseFor(arr, n);
    if (base !== null) {
      const pairs = arr.map((a, i): [number, number] => [base + i, a]);
      out.push({
        case: {
          ...edgeCase(
            "functional",
            `functional graph, n = ${n}`,
            n,
            base,
            pairs,
            null,
            undefined,
            true,
          ),
        },
        next: pos + 2,
      });
    }
  }

  // NOTE: "n", a weight per node, n - 1 edges that form a tree
  if (allNumeric(lines[pos + 1], n)) {
    const rest = readEdges(lines, pos + 2, n - 1);
    if (rest !== null) {
      const base = baseFor(flat(rest.pairs), n);
      if (base !== null && isTree(n, base, rest.pairs)) {
        out.push({
          case: edgeCase(
            "treeNodeWeights",
            `tree with node weights, n = ${n}`,
            n,
            base,
            rest.pairs,
            rest.weights,
            lines[pos + 1],
          ),
          next: pos + 1 + n,
        });
      }
    }
  }

  // NOTE: "n" and n lines "k v1 .. vk"
  if (pos + 1 + n <= lines.length) {
    const rows: number[][] = [];
    let ok = true;
    for (let i = 0; i < n && ok; i++) {
      const row = ints(lines[pos + 1 + i]);
      if (row === null || row[0] !== row.length - 1 || row[0] < 0) {
        ok = false;
        break;
      }
      rows.push(row.slice(1));
    }
    // NOTE: a 0 among the neighbours means the nodes are 0..n-1
    const base = ok ? baseFor(rows.flat(), n) : null;
    if (base === null) ok = false;
    if (ok && base !== null) {
      const pairs: [number, number][] = [];
      const seen = new Set<string>();
      rows.forEach((row, i) => {
        for (const v of row) pairs.push([base + i, v]);
      });
      for (const [u, v] of pairs) seen.add(`${u} ${v}`);
      const symmetric = pairs.every(([u, v]) => seen.has(`${v} ${u}`));
      const shown = symmetric
        ? pairs.filter(([u, v]) => u <= v)
        : pairs;
      out.push({
        case: edgeCase(
          "adjList",
          `adjacency list, n = ${n}`,
          n,
          base,
          shown,
          null,
          undefined,
          !symmetric,
        ),
        next: pos + 1 + n,
      });
    }
  }

  return out;
}

function parseMulti(
  lines: Lines,
  pos: number,
  left: number,
  budget: { steps: number },
): PastedCase[] | null {
  if (left === 0) return pos === lines.length ? [] : null;
  if (budget.steps-- <= 0) return null;
  for (const b of candidates(lines, pos)) {
    const rest = parseMulti(lines, b.next, left - 1, budget);
    if (rest !== null) return [b.case, ...rest];
  }
  return null;
}

function describe(cases: PastedCase[], ignored: number): string {
  let head: string;
  if (cases.length === 1) head = cases[0].label;
  else {
    const kinds = [...new Set(cases.map((c) => c.label.split(",")[0]))];
    head = `${cases.length} tests (${kinds.join(", ")})`;
  }
  return ignored > 0 ? `${head} · ${ignored} query lines ignored` : head;
}

function finish(cases: PastedCase[], ignored = 0): PasteSuggestion | null {
  // NOTE: a bare number or a header with nothing behind it is not a graph
  if (!cases.some((c) => c.edgeCount > 0)) return null;
  return {
    summary: describe(cases, ignored),
    directed: cases.some((c) => c.directed),
    cases,
    ignoredQueries: ignored,
  };
}

export function detectPaste(text: string): PasteSuggestion | null {
  if (text.length > 4_000_000) return null;
  const lines: Lines = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s !== "")
    .map((s) => s.split(/\s+/));
  if (lines.length < 2) return null;

  for (const b of candidates(lines, 0)) {
    if (b.next === lines.length) return finish([b.case]);
    // NOTE: "q" and q query lines after the graph
    const q = ints(lines[b.next]);
    if (
      q !== null &&
      q.length === 1 &&
      q[0] >= 1 &&
      lines.length - b.next - 1 === q[0]
    ) {
      return finish([b.case], q[0]);
    }
  }

  // NOTE: "t" and t test cases, one after the other
  const t = ints(lines[0]);
  if (t !== null && t.length === 1 && t[0] >= 1 && t[0] <= MAX_CASES) {
    const cases = parseMulti(lines, 1, t[0], { steps: 20000 });
    if (cases !== null) return finish(cases);
  }
  return null;
}

// NOTE: what Enter / Esc / anything else does while a suggestion is showing;
// only the first keys after a paste count, so typing is never hijacked
export type PasteKeyAction = "apply" | "dismiss" | "disarm" | "ignore";

export function smartPasteKey(
  key: string,
  armed: boolean,
  modified = false,
): PasteKeyAction {
  if (!armed) return "ignore";
  if (key === "Shift" || key === "Control" || key === "Alt" || key === "Meta") {
    return "ignore";
  }
  if (modified) return "disarm";
  if (key === "Enter") return "apply";
  if (key === "Escape") return "dismiss";
  return "disarm";
}
