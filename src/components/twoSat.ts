import { MAX_ITEMS, Raw } from "./treeStructures";

/* NOTE: <<- Summary ->>
 * 2-SAT as an implication graph, built from clauses typed one per line.
 *
 * A clause is two literals (a unit clause is one): `x1 !x2`, `x1 or not x2`,
 * `(x1 ∨ ¬x2)`, `a | ~b`, or numbers `1 -2` (a leading - means NOT). A
 * variable is any name or integer.
 *
 * Variable i gives two nodes: 2i is "x" and 2i+1 is "¬x". A clause (a ∨ b)
 * adds the edges ¬a → b and ¬b → a, labelled with the clause number. The
 * strongly connected components (Tarjan) decide it: unsatisfiable when some x
 * and ¬x share a component, otherwise x is true when its component comes
 * later in topological order than ¬x's.
 */

export interface TwoSatRaw extends Raw {
  satisfiable?: boolean;
  conflicts: [number, number][]; // x, ¬x pairs in one component
}

const failSat = (error: string): TwoSatRaw => ({
  nodes: 1,
  edges: [],
  labels: [""],
  warnings: [],
  conflicts: [],
  error,
});

const noClauses = (): TwoSatRaw => ({
  nodes: 1,
  edges: [],
  labels: [""],
  warnings: ["One clause per line, e.g. x1 or !x2, or (a ∨ ¬b). A single literal is a unit clause."],
  conflicts: [],
});

type Literal = { name: string; neg: boolean };

// NOTE: returns the literals of one clause, or an error message
function parseClause(line: string): Literal[] | string {
  const tokens = line
    .replace(/[()[\],;&]|∨|\|\|?/g, " ")
    .replace(/[¬~!]/g, " ! ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
  const lits: Literal[] = [];
  let neg = false;
  for (const t of tokens) {
    const low = t.toLowerCase();
    if (low === "or") continue;
    if (low === "not" || t === "!") {
      neg = !neg;
      continue;
    }
    let name = t;
    let flip = neg;
    while (name.startsWith("-") && name.length > 1) {
      flip = !flip;
      name = name.slice(1);
    }
    if (!/^[A-Za-z_0-9][\w']*$/.test(name)) return `"${t}" is not a variable name.`;
    lits.push({ name, neg: flip });
    neg = false;
  }
  if (neg) return "NOT with nothing after it.";
  if (lits.length === 0 || lits.length > 2) {
    return lits.length === 0
      ? "no literal."
      : `${lits.length} literals; a clause has one or two.`;
  }
  return lits;
}

export function buildTwoSat(text: string): TwoSatRaw {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return noClauses();
  if (lines.length > MAX_ITEMS) {
    return failSat(`Too many clauses (${lines.length}, the limit is ${MAX_ITEMS}).`);
  }

  const index = new Map<string, number>();
  const names: string[] = [];
  const clauses: [number, number][] = []; // literal ids: 2v = v, 2v+1 = ¬v
  for (let i = 0; i < lines.length; i++) {
    const r = parseClause(lines[i]);
    if (typeof r === "string") return failSat(`Line ${i + 1}: ${r}`);
    const ids = r.map((l) => {
      let v = index.get(l.name);
      if (v === undefined) {
        v = names.length;
        index.set(l.name, v);
        names.push(l.name);
      }
      return 2 * v + (l.neg ? 1 : 0);
    });
    clauses.push([ids[0], ids.length === 2 ? ids[1] : ids[0]]);
  }

  const n = 2 * names.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  const labelOf = new Map<string, string[]>();
  const add = (u: number, v: number, clause: number) => {
    const k = `${u} ${v}`;
    const l = labelOf.get(k);
    if (l === undefined) {
      labelOf.set(k, [String(clause)]);
      adj[u].push(v);
    } else if (!l.includes(String(clause))) l.push(String(clause));
  };
  clauses.forEach(([a, b], i) => {
    add(a ^ 1, b, i + 1);
    add(b ^ 1, a, i + 1);
  });

  // NOTE: Tarjan; component numbers come out sinks first
  const comp = new Array<number>(n).fill(-1);
  const low = new Array<number>(n).fill(0);
  const num = new Array<number>(n).fill(-1);
  const onStack = new Array<boolean>(n).fill(false);
  const stack: number[] = [];
  let timer = 0;
  let comps = 0;
  const dfs = (u: number) => {
    num[u] = low[u] = timer++;
    stack.push(u);
    onStack[u] = true;
    for (const v of adj[u]) {
      if (num[v] === -1) {
        dfs(v);
        low[u] = Math.min(low[u], low[v]);
      } else if (onStack[v]) low[u] = Math.min(low[u], num[v]);
    }
    if (low[u] === num[u]) {
      for (;;) {
        const w = stack.pop()!;
        onStack[w] = false;
        comp[w] = comps;
        if (w === u) break;
      }
      comps++;
    }
  };
  for (let u = 0; u < n; u++) if (num[u] === -1) dfs(u);

  const conflicts: [number, number][] = [];
  for (let v = 0; v < names.length; v++) {
    if (comp[2 * v] === comp[2 * v + 1]) conflicts.push([2 * v, 2 * v + 1]);
  }
  const satisfiable = conflicts.length === 0;
  const truth = (lit: number) => comp[lit] < comp[lit ^ 1];

  // NOTE: layer = longest path in the condensation, so arrows point down
  const level = new Array<number>(comps).fill(0);
  const members: number[][] = Array.from({ length: comps }, () => []);
  for (let u = 0; u < n; u++) members[comp[u]].push(u);
  for (let c = comps - 1; c >= 0; c--) {
    for (const u of members[c]) {
      for (const v of adj[u]) {
        if (comp[v] !== c) level[comp[v]] = Math.max(level[comp[v]], level[c] + 1);
      }
    }
  }

  const literalName = (lit: number) => (lit & 1 ? "¬" : "") + names[lit >> 1];
  const labels: string[] = [];
  for (let lit = 0; lit < n; lit++) {
    labels.push(literalName(lit) + (satisfiable && truth(lit) ? "✓" : ""));
  }

  const edges: [number, number, string][] = [];
  for (let u = 0; u < n; u++) {
    for (const v of adj[u]) edges.push([u, v, labelOf.get(`${u} ${v}`)!.join(",")]);
  }

  const warnings: string[] = [];
  if (satisfiable) {
    warnings.push(
      "Satisfiable: " +
        names.map((nm, v) => `${nm}=${truth(2 * v) ? "T" : "F"}`).join(" ") +
        ". ✓ marks the true literals.",
    );
  } else {
    const shown = conflicts
      .slice(0, 3)
      .map(([x]) => names[x >> 1])
      .join(", ");
    warnings.push(
      `Unsatisfiable: ${shown}${conflicts.length > 3 ? ", …" : ""} and its negation lie in one strongly connected component (dashed red link).`,
    );
  }
  warnings.push("Edge labels are clause numbers; ¬a → b and ¬b → a for each clause (a ∨ b).");

  return {
    nodes: n,
    edges,
    labels,
    depth: depthsFromLevels(n, comp, level),
    warnings,
    satisfiable,
    conflicts,
  };
}

function depthsFromLevels(n: number, comp: number[], level: number[]): number[] {
  return Array.from({ length: n }, (_, u) => level[comp[u]] + 1);
}
