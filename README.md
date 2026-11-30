# Another Graph Editor

The UI and docs are English only. The last version with a Simplified Chinese
UI and README is kept, unmaintained, on the
[`archive/zh-final`](https://github.com/hungg261/another_graph_editor/tree/archive/zh-final)
branch (tag `zh-final`).

> [!NOTE]
> This is a **personal fork** of [anAcc22/another_graph_editor](https://github.com/anAcc22/another_graph_editor),
> maintained for my own use (competitive programming practice). All credit for
> the original editor goes to its author; this fork adds algorithms, CP tools
> and UI changes on top. Bugs in the original features are best reported
> upstream, and this fork does not offer official support.

A graph editor inspired by [CS Academy's graph editor](https://csacademy.com/app/graph_editor/),
built for competitive programming: paste a test case, see the graph, run an
algorithm on it, and copy it back out in the format your solution reads.

Made with React, TypeScript, Tailwind CSS, and HTML Canvas.

<p align="center">
    <img src="screenshots/main.png?" />
</p>

<p align="center">
<em>A Multi-Component Graph</em>
</p>

## Features at a Glance

| Area | What you get |
| --- | --- |
| **Input** | Edge list, LeetCode-style lists, parent/child arrays, adjacency matrix, node labels, edge weights, multiple testcases (tabs), **Smart paste** that recognises contest input (`n m` headers, trees, parent arrays, `t` tests …) |
| **Graphs** | Directed / undirected, multi-edges, label offset (0- ↔ 1-indexed) |
| **Build from…** | Turn the current graph into its complement, line graph, condensation, block-cut tree… in a new tab, or type strings or numbers and get a trie, bit trie, Aho-Corasick, suffix trie / tree / automaton, Prüfer tree, Huffman tree, segment tree, Cartesian tree, BST, AVL tree, treap, splay tree, binary heap, union-find forest or a 2-SAT implication graph as a graph, tidily laid out |
| **Layouts** | Force-directed, tree, bipartite, grid; lock, fix or relax nodes |
| **Algorithms** | 26 algorithms in five groups (components, paths, flow & matching, trees, checker) with search; the checker compares two testcases and tells whether they are isomorphic |
| **CP tools** | Graph stats, export as problem input / DOT, share / import links and files (pick what to include), random graph generator with presets |
| **Look** | Light / dark theme, node colouring, pen and text annotations, adjustable sizes, PNG / SVG download |

## Input

Pick **Edges**, **Matrix** or **Parent-Child** at the top of a tab
and type away. If the text cannot be parsed, the box turns red and names the first bad
line. Directed / undirected is switched on the row just below the tabs and
applies to every tab. Switching between the three views **converts** the current graph (nodes,
directions, labels) instead of re-reading the old text; the matrix view can lose
information (non-0…n-1 names are renumbered, parallel edges merge, missing,
non-integer or empty-symbol weights are dropped) and says so under the buttons.

Self-loops (`u u`, or the matrix diagonal) are drawn as a small circle on the
node, with their weight; they are kept in exports but **ignored by the
algorithms** and cannot be put in the parent/child view.

| Format | Syntax |
| --- | --- |
| **Edges** | One edge per line: `u v` or `u v w` (`w` is the edge label / weight). `u` or `u u` alone adds a single node. |
| **LeetCode style** | A single line such as `[[2,4],[1,3],[2,1],[4,3]]` (no spaces inside). Works inside *Edges*. |
| **Matrix** | The same box read as an adjacency matrix: `n` rows of `n` cells, optionally preceded by a line with just `n`. Nodes are `0 … n-1` (or `1 … n`). A cell is either the **empty symbol** (default `_`, no edge) or an integer, and every integer — `0` included — is an edge; values other than 1 become the weight. Undirected graphs use the upper triangle (`a[i][j]` or else `a[j][i]`). Set the empty symbol to `0` for a classic 0/1 matrix. |
| **Parent-Child** | Two arrays `p` and `c`, where `p[i] → c[i]` is an edge, plus an optional array of edge labels. |
| **Node weights** | Integers in sorted node order (paste an array `a` straight in), drawn small at the top-right of each node and used by the algorithms. The empty symbol (default `_`) skips a node. One box per tab, always visible and shared by all three views. |
| **Node labels** | (Under the collapsed *Node labels · Roots*, which opens by itself when filled.) Free text shown in a box above a node, in sorted node order. Use the empty symbol (default `_`) to skip a node. Labels are only for display — no algorithm reads them. The **(i)** next to both titles explains the difference. |
| **Roots** | Roots for *Tree Mode*; if two nodes of one tree are listed, the first wins. |

**Empty symbols.** The **∅** chip at the right of the *Edges / Matrix /
Parent-Child* row opens one box each for the matrix, the node weights and the
node labels (default `_`; 1–8 characters, no spaces — e.g. `0`, `-1`, `INF`).
They are shared by every tab, remembered in the browser and carried by share
links (links made before this setting existed open with `0` for the matrix).
A matrix that has `0` cells but no empty symbol shows a **Use 0 as empty**
shortcut.

### Smart paste

Contest inputs usually come with a header the editor would read as an edge.
After you **paste** into the *Edges* box, the editor checks the whole text and,
when it fits one of the layouts below *exactly* (every count matches, every
node is in range), shows a small note in the bottom-right corner, for
example **Looks like tree, n = 5**. Nothing changes until you accept it:

| | |
| --- | --- |
| **Enter** | Apply the suggestion. No newline is typed, and **Ctrl+Z** undoes it. |
| **Esc** | Dismiss it. |
| **Apply** / **✕** | The same, with the mouse. |

Enter and Esc only work as the *very next key* after the paste (and while no
other part of the page was clicked); any other key, or editing the text, puts
them back to normal, and the note goes away by itself after about 15 seconds,
so typing is never interrupted. Because a few texts fit two readings, the
suggestion is never applied on its own.

| Layout | What it becomes |
| --- | --- |
| `n m`, then `m` lines `u v` | The edges, plus the nodes that have no edge |
| `n m`, then `m` lines `u v w` | Weighted edges |
| `n m`, a line of `n` weights, then `m` edges | Edges and node weights |
| `n m s t` (extra numbers after `m`), then `m` edges | The edges; the extra numbers are named in the note |
| `n`, then `n-1` edges that really form a tree (also with `w`, or with a line of `n` node weights first) | The tree; `n-1` lines with a cycle are left alone |
| `n`, then `n-1` parents (of nodes 2…n), or `n` parents with one `0` / `-1` for the root | A **Parent-Child** tab |
| `n`, then `n` numbers `a₁ … aₙ` (each node points to one node) | A **functional graph**: edges `i → aᵢ`, and *Directed* is switched on |
| `n`, then `n` lines `k v₁ … vₖ` | An adjacency list, nodes `1 … n` or `0 … n-1`; a symmetric one becomes undirected edges, otherwise directed |
| any of the above followed by `q` and `q` query lines | The graph; the queries are left out |
| `t`, then `t` tests, each in any layout above | The first test fills the current tab and every other test becomes a new tab right after it (at most 50) |

Nodes are `0 … n-1` when a `0` appears, otherwise `1 … n`. Only the Edges view
is checked; pasting into the Matrix or Parent-Child boxes does nothing special.

### Build from…

The **Build…** button at the bottom of a tab (next to *Random*) opens a
**Build from…** panel with two halves, **From text** (this section) and
**From graph** (the next one). The panel at the top of the left column, in place of the input
boxes. Pick a structure and type one string per line: the tab turns into that
structure **as you type** (on an empty tab it starts with an example; a tab that already has a graph keeps it until you change something in the panel), with a live node / edge
count under the box. The tab becomes **directed** so edges point from parent to
child, and **Undo** brings back what it held before (one step for the whole
session). When you like the result, **Cancel** throws the changes away and puts the tab back as it was (no Undo step is left); **Done** closes the panel and keeps the
graph (the tab then shows *Built from …* with **Edit…** to reopen the panel),
while **Keep as edges** turns it into a plain edge list you can edit by hand
(the tidy placement and dashed links are then dropped). The graph is an ordinary
one, so you can switch to *Edges* or *Matrix*, share it, export it, or run the
algorithms on it. Nodes are named `0 … n-1` and the root is `0`.
Dashed arrows are drawn over the graph but are not edges, so algorithms ignore
them; a line under the box tells which colour is which.

**Layout.** Each structure is placed on a tidy grid instead of being left to the
physics. Trees (trie, bit trie, Aho-Corasick, suffix trie / tree and all the number structures below) get one row
per depth, the leaves in consecutive columns and every parent centred over its
children, with siblings ordered by label (a bit trie has `0` on the left and
`1` on the right; the number structures keep their own left-to-right order, so a BST has smaller keys on the left). The suffix automaton gets one row per depth with the order
inside a row chosen to cut crossings. Nodes are pulled to their place like in
Grid Mode, so after dragging nodes around, **Arrange** puts them all back at
once (it also works in Lock Mode). Several built tabs sit side by side. If a
tree has more leaves than fit in the canvas the nodes squeeze together; use
**Expand Canvas** or use fewer strings. Prefer to move nodes freely? Turn on
**Relaxed Layout** (below; the panel has the same switch, **Relax**, and the two always agree); after you drag nodes that keep snapping back, a
small hint at the bottom of the screen offers it once.

| Structure | Input | Result |
| --- | --- | --- |
| **Trie** | One word per line. | One node per distinct prefix, edges labelled with a character. A word's last node is labelled `#k` (its line number; `#1,3` if words repeat). |
| **Bit trie** | One non-negative integer per line (up to 64 bits). | Every number written in the same number of bits, most significant first, edges `0` / `1`. **Bits** sets the width (0 = just enough). A leaf is labelled `=v`. |
| **Aho-Corasick** | One pattern per line. | The trie plus dashed **failure links** (longest proper suffix that is a prefix of some word) and **dictionary links** (nearest word ending that way, when it differs from the failure link). Links to the root are not drawn. Each kind can be switched off. |
| **Suffix trie** | One string (only the first line is used). | All suffixes, one character per edge, ended by a terminator (`$`, or another character if `$` is in the text). A leaf is labelled `sK`, the suffix starting at position `K` (1-based). Limited to about 1500 nodes, so about 53 characters. |
| **Suffix tree** | One string (the first line, up to 700 characters). | The suffix trie with paths compressed: an edge is a substring, cut to **Label length** characters followed by `…`. Dashed **suffix links** between internal nodes can be switched off. |
| **Suffix automaton** | One string (the first line, up to 700 characters). | The smallest automaton of all substrings. A node is labelled with its `len`, and `★` marks the terminal states (those accepting a suffix). Edges with the same ends are merged (`a,b`). Dashed **suffix links** point to the next shorter class. |

The **Numbers** group takes numbers (separated by blanks, commas or lines; at most 400):

| Structure | Input | Result |
| --- | --- | --- |
| **Prüfer sequence → tree** | `n-2` numbers from `1…n`. | The one tree with `n` nodes that has this Prüfer sequence, rooted at node 1 (drawn as node `0`; the label shows the original name). |
| **Huffman tree** | `symbol:frequency` tokens (a plain number is a frequency without a symbol). | The two smallest frequencies are joined again and again (ties go to the older one). Edges are `0` (left) and `1` (right); a leaf is `symbol:freq`, an inner node holds the sum. |
| **Segment tree** | An array. | Node `[l,r]=v` covers a range and holds its **sum, min or max** (your choice); a leaf is `[i]=v`. |
| **Cartesian tree** | An array. | The root holds the **min or max** (leftmost on ties), left and right are the trees of the parts on each side. Labels are `index:value`; the in-order walk gives the array back. |
| **Binary search tree** | Keys in insertion order. | Edges `L` / `R`; repeated keys are ignored. |
| **AVL tree** | Keys in insertion order. | The same, rotated after every insertion so the two sides of any node differ in height by at most 1. |
| **Treap** | `key:priority` tokens in insertion order (a key alone gets a priority from its value, so the picture is the same for any order). | A BST on the keys and a max-heap on the priorities, edges `L` / `R`, labels `key\|priority`; repeated keys are ignored. |
| **Splay tree** | Operations in order: a key inserts it, `?key` looks it up. | After every operation the node (or, for a missing `?key`, the last node on its way) is rotated to the root with zig, zig-zig and zig-zag steps. Edges `L` / `R`; the last access is the root. |
| **Binary heap** | Values in insertion order. | Each value is pushed and sifted up (min or max on top). Node `i` is slot `i` of the array, the children of `i` are `2i+1` and `2i+2`; the array is shown under the box. |
| **Union-find forest** | One union `a b` per line, elements `0, 1, 2…`. | Arrows go from a root down to the elements hanging from it; a root of a set with more than one element is labelled `n=size`. **Union by size** and **path compression** can be switched on and off. |

The **Logic** group has one structure:

| Structure | Input | Result |
| --- | --- | --- |
| **2-SAT implication graph** | One clause per line: `x1 or !x2`, `(a ∨ ¬b)`, `p \| ~q` or numbers like `1 -2` (a single literal is a unit clause; at most 400 clauses). | Two nodes per variable (`x` and `¬x`); a clause `(a ∨ b)` adds `¬a → b` and `¬b → a`, labelled with the clause number. The strongly connected components decide it: if some `x` and `¬x` share one it is unsatisfiable and a dashed red link joins them, otherwise `✓` marks the true literals and the assignment is listed under the box. Arrows point down the layers of the condensation. |

A blank inside a word is shown as `␣`. Anything bigger than 1500 nodes is
refused with a message instead of being drawn. Choosing another structure
replaces an untouched example, but never text you typed.

<p align="center">
    <img src="screenshots/buildFromText.png?" />
</p>

<p align="center">
<em>Building an Aho-Corasick Automaton with Build from…</em>
</p>

### Transform a graph

The **From graph** half of the panel makes a new graph out of the one in the
current tab. Pick a transformation: the panel shows the size of the result,
and **Open in new tab** puts it into a new tab. The tab you came from is not
touched, and the result is an ordinary graph, so it can be edited or
transformed again. **Replace this tab** puts the result in place of the
current tab's graph instead (its node weights and roots go, since the nodes are
new; **Undo** brings everything back) and keeps the panel open, so you can
chain transformations. Directed / undirected stays as it is (the setting is shared
by every tab), so a transformation that needs the other setting is greyed out
with its reason. Self-loops are ignored, like in the algorithms.

| Transformation | Needs | Result |
| --- | --- | --- |
| **Complement** | | The same nodes; two are joined exactly when they were not. Weights are dropped. |
| **Transpose** | directed | Every edge `u → v` becomes `v → u`; weights are kept. |
| **Line graph** | | One node per edge (named `1…m`, labelled with its ends); two are joined when the edges share an end, or, in a directed graph, when the first ends where the second starts. |
| **Square** | | `u` and `v` are joined when they are at most 2 steps apart. |
| **Transitive closure** | | `u → v` when `v` can be reached from `u` (undirected: when they share a component). |
| **Condensation** | directed | One node per strongly connected component (`1…k`, sources first, labelled with its members) and an edge when an arrow goes from one to another: a DAG. |
| **Bridge tree** | undirected | One node per 2-edge-connected component and one edge per bridge (a bridge keeps its weight). Parallel edges are not bridges. |
| **Block-cut tree** | undirected | One node per block (`B1…Bk`, labelled with its members) and one per cut vertex (keeps its name), each block joined to the cut vertices inside it. |

A result with more than 1500 nodes or 4000 edges is refused (the complement of
a sparse graph with a hundred nodes is already that big).


> [!IMPORTANT]
> If a problem's input starts with `n m` (as on [Codeforces](https://codeforces.com/)),
> **omit** that line when pasting edges. A matrix may keep its leading `n`.
> For parent arrays, make sure `p` lines up with `c`. The `0..`, `1..` and `2..`
> buttons next to **Parent Array** fill the empty array: `c` from the length of
> `p` (`2..` for a tree given as `p₂ … pₙ`), or `p` from the length of `c` when
> only `c` has numbers (`1..` / `0..` for a functional graph `i → fᵢ`: paste
> `f` into Child). A `-1` in `p` marks a root.

The **Init** button opens 10 built-in sample presets (with 0- / 1-indexed
switching and a live preview, including multi-testcase and node-weight
examples).

<p align="center">
    <img src="screenshots/parentChild.png?" />
</p>

<p align="center">
<em>The Parent-Child Input Format</em>
</p>

<p align="center">
    <img src="screenshots/leetcode.png?" />
</p>

<p align="center">
<em>LeetCode-Style Edge Lists Work Under Edges</em>
</p>

<p align="center">
    <img src="screenshots/matrix.png?" />
</p>

<p align="center">
<em>Adjacency Matrix Input and Node Weights</em>
</p>

### Multiple Testcases

Click the green **+** to add a tab; each tab holds its own graph and they are
drawn together (a new tab's graph appears in the free space beside the others,
not on top of them). Hover a tab to reveal three small buttons: the red cross that
deletes it, the **eye** that temporarily hides that testcase's graph on the
canvas (handy when graphs overlap; the tab number is struck through while
hidden), and the **two squares** that **duplicate** it. A duplicate is a new
tab with everything the original holds: its input boxes, the Edges / Matrix /
Parent-Child view, node weights and labels, and a built structure with its
options. Hidden graphs are also skipped by the algorithms, and hiding is not
saved.

**Selecting several testcases.** `Ctrl`/`⌘`-click a tab (or **Select**, at the
right of the *Undirected / Directed* row, shown once there are three or more
tabs) to start selecting; while selecting, a plain click picks or drops a tab,
`Shift`-click picks the range from the last one picked (or from the shown tab),
and the tabs' small corner buttons step aside. A bar appears under the tabs:

| Control | What it does |
| --- | --- |
| **All** / **Invert** | Select every tab, or swap the selection (the quick way to delete *all but a few*) |
| **eye** icon | Hide the selected graphs on the canvas, or show them again when they are all hidden; the selection stays |
| **two squares** icon | Duplicate every selected tab, in tab order |
| **Delete N** | Asks `Delete N? Yes · Cancel` in place, then deletes them. At least one testcase always stays, so it is greyed out when everything is selected |
| **Done** or `Esc` | Leave selecting |

If the tab being shown is deleted, the nearest remaining tab before it (else
after it) is shown. Delete and Duplicate end the selection.

> [!CAUTION]
> Deleting a tab destroys its graph data.

### Node Colouring

Open the colour button at the top left of the toolbar, pick a colour in the
palette, then click nodes to paint them. The first circle resets the cursor,
the red circle below it clears a node's colour. Painted colours override those
produced by *Components* or *Bipartite Mode*. The same colour is used by the
Pen and the Text tool.

### Drawing and Text

The toolbar above the canvas has five tools, each with a single-key hotkey
(ignored while typing) and an `Alt+digit` one that also works while typing:

| Tool | Keys | What it does |
|---|---|---|
| **Move** | `V`, `Alt+1` | Drag nodes; drag empty space to pan |
| **Paint** | `B`, `Alt+2` | Click nodes / edges to paint them |
| **Pen** | `P`, `Alt+3` | Freehand drawing; *Thickness* and *Transparency* appear under the toolbar |
| **Eraser** | `E`, `Alt+4` | Erases pen strokes; *Radius* appears under the toolbar |
| **Text** | `T`, `Alt+5` | Click the canvas to type a text block |

The `⋯` menu holds **Clear ALL Annotations** (pen strokes and text, one undo
step) and **Expand / Contract Canvas**.

With the **Text** tool, click empty space to start a block and click an
existing block to edit it; drag a block to move it. Finish with `Esc`,
`Ctrl+Enter` or by clicking elsewhere. An empty block is removed. The options
under the toolbar set the size (px), **B** bold, **I** italic and **S**
strikethrough, and the colour comes from the palette; with a block selected or
open they change that block, otherwise the next one. Inside a block you can
use a small Markdown subset (no math, links or images):

| Write | Result |
|---|---|
| `**text**` | bold (`Ctrl+B` wraps the selection) |
| `*text*` or `_text_` | italic (`Ctrl+I`) |
| `~~text~~` | strikethrough (`Ctrl+Shift+X`) |
| `` `code` `` | code |
| `# `, `## `, `### ` at line start | heading |
| `- ` / `* ` or `1. ` at line start | bullet / numbered list |
| `\*` | a literal `*` |

`Delete` removes the selected block. Text blocks are undoable like everything
else, and `Ctrl+/` shows the full shortcut list.

## Settings Panels

There are three tabs: **Modes**, **Algos**, and **Appearance**.

### Modes

| Mode | What it does | Notes |
| --- | --- | --- |
| Label Offset | Shifts the displayed numbers by −2 … +2 | Converts 0- ↔ 1-indexed |
| Tree Mode | Lays nodes out in layers from the roots; non-trees show a DFS tree with back edges dotted | Undirected only |
| Bipartite Mode | Colours and positions the two sides | Only available if the graph is bipartite |
| Grid Mode | Arranges nodes on a grid | |
| Topological Mode | Directed acyclic graphs: the k-th node of the topological order (the `#k` of Topological Sort) goes in column k, so every arrow points to the right; its row is the longest path ending in it. It is also under *Topological Sort* in Algos (the same switch) | Directed only; greyed out if the graph has a cycle. With many nodes or testcases the columns get narrow: use Expand Canvas |
| Relaxed Layout | Tree / Bipartite / Grid / Topological Mode and built structures only pull nodes softly toward their layer or cell, so you can drag nodes away and they stay. Greyed out unless one of those layouts is active | Rigid: nodes are held on their layer or cell |
| Lock Mode | Freezes every node in place | By default nodes repel and edges pull |
| Mark / Unmark Nodes on Click | Click a node to mark it (double border); marked nodes can pick the source / target / root for algorithms | |
| Fixed Mode | Keeps marked nodes in place | Needs marking |
| Multiedge Mode | Allows several edges between two nodes | On by default; off keeps only the first |
| Edge Physics | Nodes push nearby edges, curving them | |

<p align="center">
    <img src="screenshots/twoRootBefore.png?" />
</p>

<p align="center">
<em>Tree Mode: Node 1 is the Original Root</em>
</p>

<p align="center">
    <img src="screenshots/twoRootAfter.png?" />
</p>

<p align="center">
<em>Typing `2` under *Roots* makes Node 2 the Root</em>
</p>

<p align="center">
    <img src="screenshots/dfsTree.png?" />
</p>

<p align="center">
<em>A DFS Tree With Bridges and Cut Vertices Shown</em>
</p>

<p align="center">
    <img src="screenshots/bipartite.png?" />
</p>

<p align="center">
<em>Bipartite Mode</em>
</p>

### Algos

At the top, **Graph Stats** (click its title to fold it away; it then shows
just `n` and `m`, or the number of testcases, and the choice is remembered) lists for every testcase `n`, `m`, degrees (in/out
when directed), components, weight range and multi-edges, and
whether it is connected / a tree / a forest / bipartite / a DAG.

Below it the algorithms sit in five collapsible groups (the open/closed state
is remembered). The search box filters by name and keywords (`dinic`,
`lca`, `scc` …); algorithms that do not apply to the
current graph type still show up, dimmed. Every title has an **(i)** tooltip
explaining the output.

An algorithm that would show nothing for the current graph is **struck
through and locked** instead of silently doing nothing; hover it to see why.
If it was already on, it stays on (struck through, can be switched off) and
wakes up again once the graph fits. The group badge only counts algorithms that
are on *and* usable.

A quiet row under the search box helps to keep track of what is on. It only
offers what applies right now:

| Control | What it does |
| --- | --- |
| **On only · N** | Shows only the algorithms that are on (combines with the search box; every group is opened while it is active). It also lists a struck-through algorithm that is still on, so you can switch it off, which the group badge does not count. It lets go by itself when nothing is on any more |
| **Turn all off** | Switches every algorithm off (modes such as Tree Mode are not touched) |
| **Restore N** | Appears after *Turn all off* and turns exactly those algorithms back on. It never switches off something that is on now: an algorithm that clashes with, say, a mode you turned on meanwhile stays off. Turning any algorithm on by hand forgets it |
| **Expand all** / **Collapse all** | Opens or closes every group at once (remembered like opening one by hand); one link that says whichever applies |

| Struck through when | Algorithms |
| --- | --- |
| No component is a tree (connected, `m = n - 1`, ≥ 2 nodes) | Tree diameter, rooted tree, centroid, HLD, sack, centroid decomposition, virtual tree, tree DP |
| Some edge has no numeric weight | Minimum spanning tree, second best MST, interactive MST |
| Fewer than 2 nodes | Max flow / min cut, min-cost max-flow, k shortest paths |
| No edges | Euler path / circuit |
| No nodes | Shortest paths, DFS order |
| Fewer than 2 testcases | Compare Testcases |

Topological sort (cycle) stays available: it shows a counterexample instead.
Maximum matching works on every undirected graph; the weighted choices fall
back to maximum size when the graph is not bipartite or an edge has no
numeric weight, and the title says why (`size only: …`).

The result is also written on the title: component count, `d=` to the target,
`diam=`, DFS edge-type counts (`B F C` when directed), MST total weight, and
bridge / cut-vertex counts, next to the ones that already had one (flow,
`|M|`, girth, SCC, HLD chains, tree DP …).

| Group | Algorithm | Graph | Shows | Nodes |
| --- | --- | --- | --- | --- |
| Connectivity | Components / SCC | both | One colour per (strongly) connected component | |
| | SCC condensation | directed | `scc=k` in topological order of the condensed DAG; edges between SCCs bold | |
| | Edge-biconnected components | undirected | Node colour per component | |
| | Vertex-biconnected components | undirected | Edge colour per component; cut vertices get several colours | |
| | Bridges and cut vertices | undirected | Bridges as double lines, cut vertices as hexagons | |
| Paths & Cycles | Shortest paths | both | `d=` distances (and the target's in the title), shortest-path tree bold, path to the target highlighted; picks BFS / 0-1 BFS / Dijkstra / Bellman-Ford from the weights (`d=-∞` for negative cycles) | source, target |
| | Topological sort | directed | `#k` order (Kahn); otherwise one cycle in red | **Arrange in topological order** (same as Topological Mode) lays the DAG out in that order |
| | Euler path / circuit | both | `#k` on edges in walk order, `start` / `end`; if none exists, the offending nodes are marked | |
| | DFS order and edge types | both | `[tin,tout]`; tree edges bold, back (`B`), forward (`F`) and cross (`C`) edges labelled | root |
| | Shortest cycle (girth) | both | Shortest cycle in red | |
| | K shortest paths | both | Yen's algorithm: the k-th shortest loopless path in the accent colour, the shorter ones dashed; weights are the edge labels when every edge has a non-negative number, otherwise 1 each; title `#k len=…` (or `only j`); k up to 50 (default 3) | source, target, k |
| Flow & Matching | Max flow / min cut | both | `flow/capacity` on edges (weights, or 1 each), min cut in red, total flow | source, sink |
| | Min-cost max-flow | both | Edge label `cap:cost` (a plain number is a cost with capacity 1, no label is capacity 1 and cost 0); edges show `flow/cap·$cost`, used edges bold, title `flow=… cost=…`; negative costs are fine on directed graphs | source, sink |
| | Maximum matching | undirected | Bipartite: `L` / `R` sides and matched edges (Hopcroft–Karp). Not bipartite: Edmonds' blossom algorithm, with a Gallai–Edmonds badge per node (`D` missed by some maximum matching, `A` next to `D`, `C` the rest) and dashed edges inside shrunk blossoms. **Max weight** / **Min weight** (bipartite, numeric weight on every edge): the heaviest matching of any size, or the lightest among the maximum ones (the assignment problem), title `w=…` | |
| Trees | Minimum spanning tree(s) | undirected | MST edges bold, total weight in the title; needs a numeric weight (integer or decimal) on every edge | |
| | Second best MST | undirected | The cheapest tree that differs from the MST by one edge swap (Kruskal + max edge on the tree path): added edge blue (`+w`), removed edge red (`−w`), the cycle dashed; title shows `total=… (+Δ)` or `none`. Choose **Strict (>)** or **Non-strict (≥)**; needs a numeric weight on every edge | |
| | Interactive MST | undirected | Pretends an edge u–v of weight w is added (drawn dashed, not really added): if it closes a cycle and is lighter than the heaviest tree edge on it, that edge turns red and the title shows `old → new`; otherwise `unchanged`, `joins trees` or `self-loop` | u, v, w (typed, or two marked nodes) |
| | Tree diameter | undirected | Diameter endpoints and centre | |
| | Rooted tree | undirected | `dep`, `sz` (and `sw` = subtree weight) per node; LCA query with `dist=` and `Σw=` | root, u, v |
| | Tree centroid | undirected | Centroid(s) with `max=` | |
| | Heavy-light decomposition | undirected | Heavy edges bold, light dashed, `pos=` in HLD order, chain `head`s; number of chains a u–v path crosses | root, u, v |
| | Sack (DSU on tree) | undirected | Heavy child edges bold, `moves=` = light edges above a node (≤ log₂ n), total vs. n·log₂ n | root |
| | Centroid decomposition | undirected | `lvl=` in the centroid tree, first centroid `C` and its cut edges | |
| | Virtual tree | undirected | Key nodes plus the LCAs they need (`key` / `lca+`), compressed paths highlighted | root, keys (or marked nodes) |
| | Tree DP | undirected | Max independent set / min vertex cover (✓ nodes) or max matching (edges), weighted by node / edge weights when given | MIS · cover · matching |
| Checker | Compare Testcases | both | Two shown testcases, **Expected** and **Output** (default: the first two; pick others by tab number). Edges only in the Output are red, edges only in the Expected are red and dashed, an edge with the same ends but another weight is red on both sides and shows `5 ≠ 7`; a node only one side has is ringed in red and badged `extra` / `missing`. Title: `identical`, or `isomorphic` / `not isomorphic` with the extra and missing edge counts; the panel lists the counts and node names | Expected, Output (tab numbers) |

**Compare Testcases** (the checker). Nodes are matched by name and edges by
their ends (either order when undirected; parallel edges are counted, and
self-loops too), so it answers "is my output the same graph as the answer".
**Isomorphic** answers the other question — are they the same graph *up to
renaming the nodes* — and ignores weights and labels. It is exact, but a huge
adversarial graph may answer `unknown (too large)`. A hidden testcase (the
eye) is skipped: if you picked one, the next shown testcase is compared
instead.

**Node weights** (their own box, not the labels) feed the algorithms: Rooted
Tree adds `sw=` and `Σw=`, Tree DP maximises / minimises the total weight.
Matching in Tree DP uses edge weights when every edge has a non-negative
numeric one. Edge weights may be decimals (`0.5`, `-2.25`); only max flow
needs whole numbers for its capacities, otherwise every edge counts as 1.

Algorithms that take nodes read them from the small text boxes under the
toggle (leave empty for the default) or from nodes you **marked** on the
canvas (first = source/u, second = target/v). When several testcases are
shown and a source / sink / target is left empty, Max flow, Min-cost max-flow
and K shortest paths use the smallest and largest node of one testcase (the
first with two nodes, or the one that holds the end you did set), so tabs are
never joined by the default.

> [!NOTE]
> Algorithms that label edges (Euler, flow, DFS) replace the edge's own
> weight text while enabled.

Some toggles exclude each other. Hovering a toggle that would switch others
off outlines them in red, and the **⇄** icon next to its title lists exactly
what turns off:

| Turning on … | … turns off |
| --- | --- |
| Bipartite Mode | Tree Mode, Grid Mode, Components, VBCC, EBCC |
| Tree Mode, Grid Mode, Topological Mode | each other and Bipartite Mode |
| Components | Bipartite Mode, VBCC, EBCC |
| Bridges | VBCC, EBCC |
| VBCC, EBCC | each other, Bipartite Mode, Components, Bridges |

<p align="center">
    <img src="screenshots/mst.png?" />
</p>

<p align="center">
<em>A Minimum Spanning Tree</em>
</p>

<p align="center">
    <img src="screenshots/algos.png?" />
</p>

<p align="center">
<em>Graph Stats &amp; Shortest Paths (Dark Mode)</em>
</p>

### Appearance

Light / dark theme and sliders for node radius, font size, edge length, border
widths and more. Settings are saved in `localStorage`.

## Competitive Programming Tools

### Random Graphs

The **Random** button fills the current tab with a random graph; the **⚙**
button (and the summary line under it) opens the configuration. Errors are
shown live inside the dialog and **Generate** stays disabled until the
configuration is valid.

| Preset | Parameters | Directed version |
| --- | --- | --- |
| General | n, m, *connected* | each edge gets a random direction |
| Tree | n | edges point away from a random root |
| Binary tree | n | parent → child |
| Path / Star / Cycle | n (cycle: n ≥ 3) | along the path / centre → leaf / around the cycle |
| Complete | n | random tournament |
| Bipartite | n, m, *connected* | left → right |
| DAG | n, m, *connected* | always directed |
| Grid | rows, cols | right / down |
| Functional | n ≥ 2 | always directed (`i → f(i)`) |

- **Direction:** undirected, directed or random per generation. Generating
  also switches the whole editor to that mode.
- **Ranges:** the **⚄** button next to a count turns it into a `min => max`
  range that is drawn on every generation (with *connected*, an impossibly
  small `m` is raised to `n - 1`).
- Optional **node weights** and **edge weights**, each with its own range
  (pre-filled with `1 => 10` and `1 => 20` the first time) or the **Perm**
  chip: a random permutation of `1 … n` (nodes) or `1 … m` (edges), so every
  weight is different (handy for a unique MST, HLD, Cartesian trees…),
  0- / 1-indexing, and *Shuffle ids* to relabel nodes and mix the edge order.
  `Esc` closes the dialog.
- Graphs are simple by default. **Self-loops** (general graphs) and
  **Multi-edges** (general, DAG, bipartite) are off by default; turn them on
  to generate such graphs (m is then limited only by the 10 000-edge cap).
  Output is capped at 10 000 nodes and 10 000 edges.

<p align="center">
    <img src="screenshots/randomizer.png?" />
</p>

<p align="center">
<em>Random Graph Generator Configuration</em>
</p>

### Export

The **Export** button under the canvas turns the graph back into text you can
paste into a solution or a stress test.

| Format | Output |
| --- | --- |
| Edge list | `n m`, then `u v [w]` per edge |
| Adjacency list | `n`, then `deg v₁ v₂ …` per node (weights as `v:w`) |
| Matrix | `n`, then the `n × n` matrix (parallel edges add up) |
| Parent array | `n`, then each node's parent (undirected trees, rooted at the smallest node) |
| DOT | Graphviz `graph` / `digraph` |

Options: keep names / 0-indexed / 1-indexed, include edge weights, include
node weights (a line `a₁ … aₙ` right after the header, `[w=…]` in DOT), and
export all testcases with the count `t` first.

<p align="center">
    <img src="screenshots/export.png?" />
</p>

<p align="center">
<em>Export Input &amp; Share Code</em>
</p>

### Share, Import and Export Code

**Share** (bottom left) copies a link that reopens the graph. The `▾` next to
it picks what goes into the link. The graph itself is always there: every tab
exactly as typed (inputs, input format, matrix mode, empty symbols, directed /
undirected). Tick any of these to add more (the choice is remembered):

| Option | What the link carries |
| --- | --- |
| **Exact layout** | Node positions, painted nodes / edges and marked nodes. The receiver gets them as drawn and **Lock Mode** is switched on, so the physics cannot move anything (switch it off to keep moving nodes). On a smaller window the whole drawing is shrunk evenly to fit. |
| **Modes** | Tree, bipartite, grid, lock, fixed, multi-edge, mark-on-click, edge physics, testcase boxes and label offset. |
| **Algorithms** | Which algorithms are on, and their inputs (source, root, query nodes, DP kind, ...). New algorithms are included automatically. |
| **Appearance** | Dark mode, node / font / border sizes, edge length and label distance, tension and repulsion. It is applied for the visit only: a bar offers **Keep** (save it like your own settings) or **Use mine**. |
| **Drawings** | Pen strokes and text blocks. This makes the link longer. |

**Graph only** and **Everything** are one-click presets. Links made by older
versions still open: their "graph + algorithms + drawing" option is read as
layout + modes + algorithms + drawings.

Everything lives in the URL hash, so nothing is uploaded anywhere.

The same data is available as a plain code: choose **Share code** in the
Export dialog (with the same **Graph only** / **Everything** presets and
selective checkboxes, plus a live character count) to **Copy** it or
**Download file** (readable JSON, `.age`). The **Import** button next to Export
takes a pasted code or link, or an uploaded file, and replaces the current tabs
with it.

### Image Download

**PNG** / **SVG** under the canvas open a preview dialog. Pick the background
(canvas colour, transparent, or a custom colour) and whether *pen & text
annotations* are included, then download. In SVG, text stays real text.

## Development

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check and build into dist/
npm run lint
```

The app is a static Vite build (`base: "/"`). The repository includes a
`vercel.json`, so importing it into [Vercel](https://vercel.com/) works with
the default settings; any static host serving `dist/` will do. If you host it
under a sub-path, change `base` in `vite.config.ts`.

## Credits

The same credits are shown in the app (**Credits**, bottom left).

- [anAcc22/another_graph_editor](https://github.com/anAcc22/another_graph_editor), the original project this fork is based on
- [CS Academy's Graph Editor](https://csacademy.com/app/graph_editor/)
- [Codeforces](https://codeforces.com/)
- [Atcoder](https://atcoder.jp/)
- [USACO Guide](https://usaco.guide/)
- [-is-this-fft-'s Blog on the DFS Tree](https://codeforces.com/blog/entry/68138)
