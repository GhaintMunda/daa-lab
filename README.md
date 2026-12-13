# DAA Lab

An interactive, browser-based visualizer for the data structures and algorithms in a Design and Analysis of Algorithms (DAA) course. Each topic is shown step by step, with a panel that explains what changes at every step and why.

Built to prepare for the DAA course exam at Woxsen University.

## Topics

**Advanced data structures** (insert and delete, animated)
- B-tree (defined by order *m*)
- Red-black tree
- Binomial heap
- Fibonacci heap

**Greedy method**
- Activity selection, job sequencing with deadlines, fractional knapsack
- Minimum spanning trees: Kruskal, Prim
- Single-source shortest paths: Dijkstra, Bellman-Ford
- Huffman coding

**Dynamic programming**
- 0/1 knapsack
- Matrix chain multiplication
- Longest common subsequence
- All-pairs shortest paths (Floyd-Warshall)

**Backtracking**
- N-Queens, graph colouring, Hamiltonian cycles, sum of subsets, travelling salesperson

## Features

- **Learn** – definition, rules, and time and space complexity for each structure
- **Levels 1–8** – worked examples ordered from easy to hard
- **Playground** – enter your own values and watch each operation run
- **Tricks and cautions** – common exam mistakes and how to avoid them

## Run it

No build step and no dependencies. Clone the repo and open `index.html` in a browser:

```bash
git clone https://github.com/GhaintMunda/daa-lab.git
cd daa-lab
open index.html        # macOS; on Linux use xdg-open
```

## Project structure

Each algorithm has an **engine** (the logic, which records every step with an explanation) and a **board** (which draws and animates those steps).

```
index.html            page layout, topic content and styles
js/app.js             routing, levels, playground, photo solver
js/player.js          steps through recorded snapshots, with Predict mode

Engines
js/btree.js           B-tree of order m: insert (bottom-up split), delete (borrow / merge)
js/rbtree.js          red-black tree, CLRS ch. 13: insert fixup cases 1–3, delete fixup cases 1–4
js/bheap.js           binomial heap, CLRS ch. 19: union, insert, extract-min, decrease-key, delete
js/fib.js             Fibonacci heap, CLRS ch. 19: extract-min + consolidate, cut, cascading cut
js/greedy.js          activity selection, job sequencing, fractional knapsack, Huffman codes
js/graph.js           Kruskal, Prim, Dijkstra, Bellman-Ford
js/dp.js              matrix chain, LCS, 0/1 knapsack, Floyd-Warshall
js/bt.js              backtracking: n-Queens, sum of subsets, graph colouring, Hamiltonian cycles, TSP

Boards (drawing)
js/stage.js           heap forests and recursion trees (SVG)
js/bstage.js          B-tree node rows (keys glide up on a split)
js/rbstage.js         red-black tree with animated rotations
js/grstage.js         weighted graphs
js/gstage.js          timelines, job slots and knapsack fill
js/dpstage.js         DP tables
js/qboard.js          n-Queens chessboard

kit/                  CSS and self-hosted fonts
```

## Note

The "solve a question from a photo" option on the question board needs an AI model and only works when the page is opened inside the Claude app. Everything else runs fully in the browser.
