/* DAA Lab · Backtracking engines (Horowitz–Sahni style): n-Queens, sum of subsets, graph colouring,
   Hamiltonian cycles, and the travelling salesman problem by backtracking with a bound.
   Boards: 'queens' (chessboard), a recursion/state-space tree (heap Stage format) for sum of subsets,
   and 'graph' (GraphBoard) for colouring, Hamiltonian cycles and TSP. */
(function (root) {
  'use strict';

  // ================= N-QUEENS =================
  function queens(n, opts = {}) {
    const all = !!opts.all;
    const detail = opts.detail != null ? opts.detail : n <= 5;
    const x = Array(n + 1).fill(0);
    const sols = [];
    let nodes = 0;
    const R = { phase: opts.title || `${n}-Queens`, steps: [] };
    const snap = (msg, o = {}) =>
      R.steps.push({
        phase: R.phase,
        msg,
        what: o.what || null,
        why: o.why || null,
        stats: [
          ['n', n],
          ['placements tried', nodes],
          ['solutions', sols.length],
        ],
        table: o.table || null,
        board: { type: 'queens', n, x: x.slice(1), test: o.test || null, hit: o.hit || null, dead: o.dead || null, solved: !!o.solved },
      });
    const conflict = (k, i) => {
      for (let j = 1; j < k; j++) {
        if (x[j] === i) return { j, why: 'same column' };
        if (Math.abs(x[j] - i) === Math.abs(j - k)) return { j, why: 'same diagonal' };
      }
      return null;
    };
    snap(`Place ${n} queens on an ${n}×${n} board so that no two attack each other. One queen per row; x[k] = the column of the queen in row k.`, {
      what: 'The problem and the solution vector',
      why: 'Explicit constraint: x[k] ∈ {1..n}. Implicit constraints: no two queens in the same column or on the same diagonal (|x[j] − x[k]| = |j − k|). Backtracking builds x row by row and drops a branch as soon as a constraint fails.',
    });
    let k = 1;
    x[1] = 0;
    let guard = 0;
    while (k >= 1 && guard++ < 5000) {
      let placed = false;
      const rejected = [];
      for (let i = x[k] + 1; i <= n; i++) {
        nodes++;
        const c = conflict(k, i);
        if (!c) {
          x[k] = i;
          placed = true;
          break;
        }
        rejected.push(`${i} (${c.why} as queen ${c.j})`);
        if (detail) {
          x[k] = 0;
          snap(`Row ${k}, column ${i}: attacked by the queen in row ${c.j} (column ${x[c.j]}), ${c.why}. Try the next column.`, {
            test: [k, i],
            hit: [c.j, x[c.j]],
            what: `Row ${k}, col ${i}: attacked (${c.why})`,
            why: 'Place(k, i) fails, so this branch of the state-space tree is bounded (killed) without going deeper.',
          });
        }
      }
      if (placed) {
        snap(
          `Row ${k}: put the queen in column ${x[k]}${!detail && rejected.length ? ` (columns ${rejected.join(', ')} are attacked)` : ''}. No queen above attacks it.`,
          { test: [k, x[k]], what: `Queen ${k} → column ${x[k]}`, why: 'It passes the column and both diagonal checks, so we go one level deeper in the state-space tree (next row).' },
        );
        if (k === n) {
          sols.push(x.slice(1));
          snap(`All ${n} queens are placed: x = (${x.slice(1).join(', ')}). That is a solution.`, {
            solved: true,
            what: `Solution ${sols.length}: x = (${x.slice(1).join(', ')})`,
            why: all ? 'We want every solution, so keep going: move the last queen on and continue backtracking.' : 'The first solution is found. Backtracking could continue to find the others.',
          });
          if (!all) break;
          // continue search from this row
        } else {
          k++;
          x[k] = 0;
        }
      } else {
        x[k] = 0;
        snap(`Row ${k} has no safe column${!detail && rejected.length ? ` (${rejected.join(', ')})` : ''}. Dead end: backtrack to row ${k - 1} and move its queen to the next column.`, {
          dead: k,
          what: k > 1 ? `Dead end in row ${k}: backtrack` : 'Row 1 is exhausted: the search is over',
          why: 'Every column in this row is attacked, so no solution extends the current partial placement. Undo the last choice and try the next option there.',
        });
        k--;
      }
    }
    snap(
      all ? `Search complete: ${sols.length} solution${sols.length === 1 ? '' : 's'}: ${sols.map((s) => `(${s.join(', ')})`).join(', ')}. ${nodes} placements were tried.` : `Answer: x = (${(sols[0] || []).join(', ')}). ${nodes} placements were tried instead of the ${n}^${n} = ${Math.pow(n, n)} that brute force would check.`,
      {
        solved: sols.length > 0,
        what: all ? `${sols.length} solutions` : `Answer: x = (${(sols[0] || []).join(', ')})`,
        why: 'Worst case is still exponential (about n! placements), but bounding kills most branches early. 4-queens has 2 solutions, 8-queens has 92.',
      },
    );
    return { steps: R.steps, sols, nodes };
  }

  // ================= SUM OF SUBSETS =================
  let uid = 700000;
  function sumOfSubsets(wIn, m, title) {
    const w = wIn.slice().sort((a, b) => a - b);
    const n = w.length;
    const total = w.reduce((a, b) => a + b, 0);
    const sols = [];
    let nodes = 1;
    const rootNode = { id: ++uid, key: 0, label: null, edge: null, ch: [] };
    const R = { phase: title || 'Sum of subsets', steps: [] };
    const clone = (x) => ({ id: x.id, key: x.key, mark: false, label: x.label || null, edge: x.edge || null, ch: x.ch.map(clone) });
    const snap = (msg, o = {}) =>
      R.steps.push({
        phase: R.phase,
        msg,
        what: o.what || null,
        why: o.why || null,
        roots: [clone(rootNode)],
        min: null,
        focus: o.focus || [],
        link: o.link || [],
        table: o.table || { label: 'x (in sorted order)', cells: w.map((v, i) => [`w${i + 1}=${v}`, o.x ? (o.x[i] == null ? '–' : o.x[i]) : '–']) },
        stats: [
          ['target m', m],
          ['nodes', nodes],
          ['solutions', sols.length],
        ],
      });
    snap(`Weights in increasing order: ${w.join(', ')}; target m = ${m}. Each tree node shows the sum s chosen so far; a left edge (1) takes the next weight, a right edge (0) leaves it out.`, {
      focus: [rootNode.id],
      what: 'Root: s = 0, nothing chosen',
      why: `Goal: every subset of the weights that adds up to exactly m. Bounding: kill a node if s + next weight > m (too big), or if s + all remaining weights < m (can never reach m). Total of all weights = ${total}.`,
    });
    if (total < m) {
      snap(`All weights together sum to ${total} < ${m}: no subset can reach m.`, { what: 'No solution', why: 'Bound at the root.' });
      return { steps: R.steps, sols, nodes };
    }
    const x = Array(n).fill(null);
    function visit(node, s, k, r) {
      // k: index of the weight being decided; r: sum of w[k..n-1]
      // include
      const ns = s + w[k];
      x[k] = 1;
      const inc = { id: ++uid, key: ns, label: null, edge: '1', ch: [] };
      node.ch.push(inc);
      nodes++;
      if (ns === m) {
        inc.label = '✓';
        const set = w.filter((_, i) => x[i] === 1 && i <= k);
        sols.push(set);
        snap(`Take w${k + 1} = ${w[k]}: s = ${s} + ${w[k]} = ${m} = m. Solution: {${set.join(', ')}}.`, {
          focus: [inc.id],
          link: [inc.id],
          x: x.map((v, i) => (i <= k ? v : 0)),
          what: `Solution {${set.join(', ')}}`,
          why: 'The sum is exactly m. Record it; the remaining weights are set to 0. Then backtrack to look for more solutions.',
        });
      } else if (ns > m || (k + 1 < n && ns + w[k + 1] > m) || k + 1 >= n) {
        inc.label = '✗';
        snap(`Take w${k + 1} = ${w[k]}: s = ${ns}. ${ns > m ? `${ns} > ${m}: too big.` : k + 1 >= n ? 'No weights are left and s ≠ m.' : `Even the smallest next weight overshoots: ${ns} + ${w[k + 1]} = ${ns + w[k + 1]} > ${m}.`} Kill this node.`, {
          focus: [inc.id],
          x: x.slice(),
          what: `Kill: s = ${ns} cannot become ${m}`,
          why: 'Bounding function: s + w(k+1) ≤ m must hold to go on. The weights are sorted, so if the next one is too big, all later ones are too.',
        });
      } else {
        snap(`Take w${k + 1} = ${w[k]}: s = ${s} + ${w[k]} = ${ns}. Still below ${m}, and ${ns} + ${w[k + 1]} ≤ ${m}, so go deeper.`, {
          focus: [inc.id],
          x: x.slice(),
          what: `x${k + 1} = 1: s = ${ns}`,
          why: 'Left child: include the weight. The node passes the bound, so we explore below it (depth-first).',
        });
        visit(inc, ns, k + 1, r - w[k]);
      }
      // exclude
      x[k] = 0;
      for (let i = k + 1; i < n; i++) x[i] = null;
      const rest = r - w[k];
      const exc = { id: ++uid, key: s, label: null, edge: '0', ch: [] };
      if (k + 1 >= n) return;
      node.ch.push(exc);
      nodes++;
      if (s + rest < m || s + w[k + 1] > m) {
        exc.label = '✗';
        snap(`Leave out w${k + 1} = ${w[k]}: s stays ${s}. ${s + rest < m ? `Even taking every remaining weight gives ${s} + ${rest} = ${s + rest} < ${m}.` : `The next weight ${w[k + 1]} already overshoots: ${s} + ${w[k + 1]} > ${m}.`} Kill this node.`, {
          focus: [exc.id],
          x: x.slice(),
          what: `Kill: s = ${s} without w${k + 1} cannot reach ${m}`,
          why: 'Bounding function: s + (sum of the remaining weights) ≥ m must hold, otherwise m is out of reach on this branch.',
        });
        return;
      }
      snap(`Leave out w${k + 1} = ${w[k]}: s stays ${s}; the remaining weights (${rest}) can still reach ${m}. Go deeper.`, {
        focus: [exc.id],
        x: x.slice(),
        what: `x${k + 1} = 0: s = ${s}`,
        why: 'Right child: exclude the weight. It passes the bound s + remaining ≥ m.',
      });
      visit(exc, s, k + 1, rest);
    }
    visit(rootNode, 0, 0, total);
    snap(`Search complete. ${sols.length ? `Solutions: ${sols.map((s) => `{${s.join(', ')}}`).join(', ')}.` : 'No subset sums to m.'} The tree has ${nodes} nodes, against 2^${n + 1} − 1 = ${Math.pow(2, n + 1) - 1} for the full tree.`, {
      what: sols.length ? `${sols.length} solution${sols.length > 1 ? 's' : ''}` : 'No solution',
      why: 'Worst case O(2ⁿ), but the two bounds prune most of the tree. Sorting the weights first is what makes the "too big" test work for all later weights at once.',
    });
    return { steps: R.steps, sols, nodes };
  }

  // ================= graph helpers =================
  function gboard(G, st, o = {}) {
    return {
      type: 'graph',
      directed: !!G.directed,
      nodes: G.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y, state: st.node[n.id] || '', badge: st.badge[n.id] != null ? st.badge[n.id] : null, focus: (o.fn || []).includes(n.id) })),
      edges: G.edges.map((e) => ({ id: e.id, u: e.u, v: e.v, w: e.w, state: (o.fe || []).includes(e.id) ? 'focus' : st.edge[e.id] || '' })),
      list: null,
    };
  }
  function mkGraph(spec) {
    const k = spec.nodes.length;
    const nodes = spec.nodes.map((n, i) => (typeof n === 'object' ? n : { id: String(n), x: 2 + 2 * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / k), y: 2 + 2 * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / k) }));
    const edges = spec.edges.map((e, i) => ({ id: 'e' + i, u: String(e[0]), v: String(e[1]), w: e[2] != null ? e[2] : null }));
    const adj = new Map(nodes.map((n) => [n.id, new Set()]));
    for (const e of edges) {
      adj.get(e.u).add(e.v);
      adj.get(e.v).add(e.u);
    }
    const dir = !!spec.directed;
    const eid = (a, b) => (edges.find((e) => (e.u === a && e.v === b) || (!dir && e.u === b && e.v === a)) || {}).id;
    return { nodes, edges, adj, eid, directed: dir };
  }

  // ================= GRAPH COLOURING =================
  const CNAME = ['', 'red', 'green', 'blue', 'yellow'];
  function colouring(spec, m, title) {
    const G = mkGraph(spec);
    const V = G.nodes.map((n) => n.id);
    const n = V.length;
    const x = Object.fromEntries(V.map((v) => [v, 0]));
    const st = { node: {}, badge: {}, edge: {} };
    let tries = 0;
    let found = null;
    const R = { phase: title || `${m}-colouring`, steps: [] };
    const paint = () => V.forEach((v) => ((st.node[v] = x[v] ? 'c' + x[v] : ''), (st.badge[v] = x[v] ? String(x[v]) : null)));
    const snap = (msg, o = {}) => {
      paint();
      R.steps.push({
        phase: R.phase,
        msg,
        what: o.what || null,
        why: o.why || null,
        stats: [
          ['colours m', m],
          ['tries', tries],
        ],
        table: { label: 'x[k] = colour of vertex k', cells: V.map((v) => [v, x[v] ? `${x[v]} ${CNAME[x[v]] || ''}` : '–']) },
        board: gboard(G, st, o),
      });
    };
    snap(`Colour the ${n} vertices with at most m = ${m} colours so that no edge joins two vertices of the same colour. Vertices are coloured in the order ${V.join(', ')}; colours are numbered 1 to ${m}.`, {
      what: `m-colouring with m = ${m}`,
      why: 'x[k] ∈ {1..m} is the colour of vertex k. Backtracking: give vertex k the smallest colour that no already-coloured neighbour has; if none is left, go back and change the previous vertex.',
    });
    let k = 0;
    let guard = 0;
    while (k >= 0 && k < n && guard++ < 3000) {
      const v = V[k];
      let ok = false;
      for (let c = x[v] + 1; c <= m; c++) {
        tries++;
        const bad = [...G.adj.get(v)].find((u) => x[u] === c);
        if (!bad) {
          x[v] = c;
          ok = true;
          snap(`Vertex ${v}: colour ${c} (${CNAME[c] || c}) is not used by any coloured neighbour. Assign it.`, { fn: [v], what: `x[${v}] = ${c}`, why: 'NextValue(k): the colour is legal, so move on to the next vertex.' });
          break;
        }
        x[v] = 0;
        snap(`Vertex ${v}: colour ${c} clashes with neighbour ${bad}, which already has colour ${c}. Try the next colour.`, {
          fn: [v, bad],
          fe: [G.eid(v, bad)],
          what: `Vertex ${v}: colour ${c} clashes with ${bad}`,
          why: 'Adjacent vertices must get different colours, so this branch is killed.',
        });
      }
      if (ok) {
        k++;
      } else {
        x[v] = 0;
        snap(k > 0 ? `Vertex ${v}: all ${m} colours clash. Backtrack: uncolour ${v} and give vertex ${V[k - 1]} its next colour.` : `Vertex ${v} has no colours left: the search is over.`, {
          fn: [v],
          what: k > 0 ? `Dead end at ${v}: backtrack to ${V[k - 1]}` : 'Search exhausted',
          why: 'No legal colour for this vertex under the current choices, so an earlier choice must change.',
        });
        k--;
      }
    }
    if (k === n) found = V.map((v) => x[v]);
    snap(found ? `All vertices are coloured: x = (${found.join(', ')}). A valid ${m}-colouring.` : `No valid colouring with ${m} colours exists: every branch was killed. The graph needs more than ${m} colours.`, {
      what: found ? `Answer: x = (${found.join(', ')})` : `Not ${m}-colourable`,
      why: 'The state-space tree has up to mⁿ leaves; for each node NextValue checks up to n neighbours, so the worst case is O(n·mⁿ). The smallest m that works is the chromatic number.',
    });
    return { steps: R.steps, found, tries };
  }

  // ================= HAMILTONIAN CYCLE =================
  function hamiltonian(spec, title, opts = {}) {
    const G = mkGraph(spec);
    const V = G.nodes.map((n) => n.id);
    const n = V.length;
    const path = [V[0]];
    const used = new Set([V[0]]);
    const st = { node: {}, badge: {}, edge: {} };
    const sols = [];
    let tries = 0;
    const R = { phase: title || 'Hamiltonian cycle', steps: [] };
    const paint = (closing) => {
      V.forEach((v) => {
        st.node[v] = used.has(v) ? 'in' : '';
        st.badge[v] = path.includes(v) ? String(path.indexOf(v) + 1) : null;
      });
      G.edges.forEach((e) => (st.edge[e.id] = ''));
      for (let i = 1; i < path.length; i++) st.edge[G.eid(path[i - 1], path[i])] = 'tree';
      if (closing) st.edge[G.eid(path[path.length - 1], path[0])] = 'tree';
    };
    const snap = (msg, o = {}) => {
      paint(o.closing);
      R.steps.push({ phase: R.phase, msg, what: o.what || null, why: o.why || null, stats: [['vertices', n], ['tries', tries], ['cycles found', sols.length]], table: { label: 'x[1..k] = path so far', cells: path.map((v, i) => [`x${i + 1}`, v]) }, board: gboard(G, st, o) });
    };
    snap(`Find a cycle that visits every vertex exactly once and returns to the start. Start at x1 = ${V[0]}; the badge on each vertex shows its position in the path.`, {
      fn: [V[0]],
      what: `Start at ${V[0]}`,
      why: 'A Hamiltonian cycle can start anywhere, so fix x1 = the first vertex. Then x[k] must be adjacent to x[k−1], not used before, and x[n] must be adjacent to x1.',
    });
    const want = opts.all ? Infinity : 1;
    function extend() {
      if (sols.length >= want) return;
      const last = path[path.length - 1];
      if (path.length === n) {
        tries++;
        if (G.adj.get(last).has(path[0])) {
          sols.push(path.concat([path[0]]));
          snap(`All ${n} vertices are in the path and ${last} is adjacent to ${path[0]}: close the cycle ${path.join(' → ')} → ${path[0]}.`, { closing: true, fe: [G.eid(last, path[0])], what: `Cycle: ${path.join('-')}-${path[0]}`, why: 'Every vertex visited once and the last one joins the first: a Hamiltonian cycle.' });
        } else snap(`All ${n} vertices are used, but ${last} is not adjacent to ${path[0]}: the path cannot close. Backtrack.`, { fn: [last, path[0]], what: 'Path cannot close: backtrack', why: 'A Hamiltonian path is not enough; the cycle needs the edge back to the start.' });
        return;
      }
      const cand = V.filter((v) => G.adj.get(last).has(v));
      for (const v of cand) {
        if (sols.length >= want) return;
        tries++;
        if (used.has(v)) continue;
        path.push(v);
        used.add(v);
        snap(`From ${last}, go to ${v} (adjacent and not visited yet). x${path.length} = ${v}.`, { fn: [v], fe: [G.eid(last, v)], what: `x${path.length} = ${v}`, why: 'NextValue(k): the vertex is joined to the previous one and is not already in the path.' });
        extend();
        if (sols.length >= want) return;
        path.pop();
        used.delete(v);
        snap(`Back at ${last}: remove ${v} from the path and try ${last}'s next neighbour.`, { fn: [last], what: `Backtrack: drop ${v}`, why: 'Nothing below this choice led to a cycle, so undo it.' });
      }
      if (!cand.some((v) => !used.has(v)) && path.length < n) {
        // no unvisited neighbour: dead end already shown by the caller's backtrack
      }
    }
    extend();
    snap(sols.length ? `${opts.all ? `Hamiltonian cycles found: ${sols.length} (each also traversed backwards). ` : ''}Answer: ${sols[0].join(' → ')}.` : 'Every branch was tried: this graph has no Hamiltonian cycle.', {
      closing: sols.length > 0 && path.length === n,
      what: sols.length ? `Answer: ${sols[0].join('-')}` : 'No Hamiltonian cycle',
      why: 'Worst case O(n!) paths; the adjacency and "not used" checks cut most of them. Deciding whether a graph has a Hamiltonian cycle is NP-complete.',
    });
    return { steps: R.steps, sols };
  }

  // ================= TSP (backtracking with a bound) =================
  function tsp(spec, title) {
    const G = mkGraph(spec);
    const M = spec.matrix || null; // cost matrix (slide-style input): M[i][j] = cost of going i -> j
    const cell = (a, b) => (M ? `cost[${a}][${b}] = ${M[+a][+b]}` : `cost ${a}–${b} = ${W(a, b)}`);
    const V = G.nodes.map((n) => n.id);
    const n = V.length;
    const W = (a, b) => {
      const e = G.edges.find((e2) => (e2.u === a && e2.v === b) || (!G.directed && e2.u === b && e2.v === a));
      return e ? e.w : Infinity;
    };
    const path = [V[0]];
    const used = new Set([V[0]]);
    let cost = 0;
    let best = Infinity;
    let bestTour = null;
    let leaves = 0;
    let pruned = 0;
    const st = { node: {}, badge: {}, edge: {} };
    const R = { phase: title || 'TSP', steps: [] };
    const paint = (closing) => {
      V.forEach((v) => {
        st.node[v] = path.includes(v) ? 'in' : '';
        st.badge[v] = path.includes(v) ? String(path.indexOf(v) + 1) : null;
      });
      G.edges.forEach((e) => (st.edge[e.id] = ''));
      if (bestTour) for (let i = 1; i < bestTour.length; i++) st.edge[G.eid(bestTour[i - 1], bestTour[i])] = 'cand';
      for (let i = 1; i < path.length; i++) st.edge[G.eid(path[i - 1], path[i])] = 'tree';
      if (closing) st.edge[G.eid(path[path.length - 1], path[0])] = 'tree';
    };
    const snap = (msg, o = {}) => {
      paint(o.closing);
      R.steps.push({
        phase: R.phase,
        msg,
        what: o.what || null,
        why: o.why || null,
        stats: [
          ['cost so far', cost],
          ['best tour', best === Infinity ? '∞' : best],
          ['pruned', pruned],
        ],
        table: M
          ? { label: 'Cost matrix (row = from, column = to) and best tour', cells: M.map((row, i) => [`from ${i}`, row.map((v, j) => `→${j}: ${i === j ? '–' : v}`).join('   ')]).concat([['best tour', bestTour ? `${bestTour.join('→')} = ${best}` : 'none yet']]) }
          : { label: 'Best tour so far', cells: bestTour ? [['tour', bestTour.join('→')], ['cost', best]] : [['tour', 'none yet'], ['cost', '∞']] },
        board: gboard(G, st, o),
      });
    };
    if (M)
      snap(`Read the cost matrix: row i, column j is the cost of travelling from city i to city j. The diagonal is 0 (staying put). The matrix is not symmetric here, so i→j and j→i can cost different amounts: each pair of cities has two arrows with their own costs.`, {
        fn: [],
        what: `Input: ${n} cities, cost matrix ${JSON.stringify(M)}`,
        why: 'TSP asks for the cheapest cycle that visits every city exactly once and returns to the start. With a one-way (asymmetric) matrix, direction matters: tour 0→1→2→0 and its reverse 0→2→1→0 are different tours with different costs.',
      });
    snap(`Find the cheapest tour that starts at ${V[0]}, visits every city once and returns to ${V[0]}. Green = the path being built, blue dashed = the best complete tour so far.`, {
      fn: [V[0]],
      what: `Start at city ${V[0]}`,
      why: 'Backtracking explores tours depth-first. Bound: if the cost of a partial path already reaches the best complete tour found, no extension can be cheaper, so the branch is pruned.',
    });
    function go() {
      const last = path[path.length - 1];
      if (path.length === n) {
        const total = cost + W(last, path[0]);
        leaves++;
        if (total < best) {
          const prev = best;
          best = total;
          bestTour = path.concat([path[0]]);
          snap(`All ${n} cities visited, so close the cycle: return ${last} → ${path[0]} (${cell(last, path[0])}). Tour ${path.join(' → ')} → ${path[0]} costs ${cost} + ${W(last, path[0])} = ${total}. Better than the best so far (${prev === Infinity ? '∞, none yet' : prev}): it becomes the new best.`, { closing: true, what: `New best tour: ${total}`, why: `A tour must come back to the start city, so the return edge ${last}→${path[0]} is added. Every later branch must now beat ${total} to be worth exploring.` });
        } else snap(`Complete tour ${path.join(' → ')} → ${path[0]}: cost ${total}, not better than ${best}. Discard it.`, { closing: true, what: `Tour ${total} ≥ best ${best}`, why: 'Keep the cheaper tour found earlier.' });
        return;
      }
      for (const v of V) {
        if (used.has(v)) continue;
        const c = W(last, v);
        if (c === Infinity) continue;
        if (cost + c >= best) {
          pruned++;
          snap(`Try ${last} → ${v} (${cell(last, v)}): the path would cost ${cost} + ${c} = ${cost + c}, which is already ≥ the best tour ${best}. Prune this branch without going deeper.`, { fn: [v], fe: [G.eid(last, v)], what: `Prune ${last}→${v}: ${cost + c} ≥ ${best}`, why: 'Bounding: costs only grow as the tour gets longer, so this branch cannot beat the best tour.' });
          continue;
        }
        path.push(v);
        used.add(v);
        cost += c;
        snap(`Go from ${last} to ${v} (${cell(last, v)}). Path ${path.join(' → ')}, cost so far ${cost - c} + ${c} = ${cost}.`, { fn: [v], fe: [G.eid(last, v)], what: `${last} → ${v}: cost so far ${cost}`, why: `${v} is not visited yet and ${cost} is still below the best tour (${best === Infinity ? '∞, none found yet' : best}), so the branch is worth extending.` });
        go();
        path.pop();
        used.delete(v);
        cost -= c;
      }
    }
    go();
    if (M) {
      const rest = V.slice(1);
      const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));
      const all = perms(rest).map((p) => {
        const t = [V[0]].concat(p, [V[0]]);
        const parts = t.slice(1).map((v, i) => M[+t[i]][+v]);
        return { t, parts, sum: parts.reduce((a, b) => a + b, 0) };
      });
      R.steps.push({
        phase: R.phase,
        msg: `Check by listing every tour from ${V[0]}: ${all.map((x) => `${x.t.join('→')} = ${x.parts.join(' + ')} = ${x.sum}`).join(';  ')}. The minimum is ${best}, matching the backtracking answer.`,
        what: `All ${all.length} tour${all.length > 1 ? 's' : ''} checked: minimum ${best}`,
        why: all.length > 1 ? 'Backtracking only fully built the tours it needed: the others were pruned once their partial cost reached the best. Listing all (n − 1)! tours confirms the pruned ones really were worse.' : 'With 2 cities there is only one possible tour (go and come back), so it is the answer: 111 + 112, using both directions of the matrix.',
        stats: [['cost so far', '-'], ['best tour', best], ['pruned', pruned]],
        table: { label: 'Every possible tour', cells: all.map((x) => [x.t.join('→'), `${x.parts.join(' + ')} = ${x.sum}${x.sum === best ? '  ✓ minimum' : ''}`]) },
        board: R.steps[R.steps.length - 1].board,
      });
    }
    snap(`Done. Optimal tour: ${bestTour.join(' → ')} with cost ${best}. ${leaves} complete tour${leaves === 1 ? ' was' : 's were'} evaluated and ${pruned} branch${pruned === 1 ? ' was' : 'es were'} pruned (without pruning there are (n − 1)! = ${[...Array(n - 1).keys()].reduce((a, i) => a * (i + 1), 1)} tours to try).`, {
      what: `Answer: ${bestTour.join('-')}, cost ${best}`,
      why: 'Backtracking is O(n!) in the worst case. Branch and bound (with reduced cost matrices) prunes more using a lower bound; DP (Held–Karp) solves TSP in O(n²·2ⁿ).',
    });
    return { steps: R.steps, best, tour: bestTour };
  }

  // ================= levels =================
  const N = (pairs) => pairs.map(([id, x, y]) => ({ id, x, y }));
  const Q_LEVELS = [
    { id: 1, title: '4-Queens: first solution', level: 'Easy', learn: 'Every attempt is shown. The first solution is x = (2, 4, 1, 3): queen 1 in column 2, queen 2 in column 4, and so on.', run: () => queens(4, { title: '4-Queens' }) },
    { id: 2, title: '4-Queens: all solutions', level: 'Medium', learn: 'Keep backtracking after the first solution. 4-Queens has exactly 2 solutions: (2, 4, 1, 3) and its mirror (3, 1, 4, 2).', run: () => queens(4, { all: true, detail: false, title: '4-Queens, all solutions' }) },
    { id: 3, title: '5-Queens', level: 'Medium', learn: 'Five queens: the first solution is found quickly, x = (1, 3, 5, 2, 4), with no backtracking at all.', run: () => queens(5, { title: '5-Queens' }) },
    { id: 4, title: 'Boss: 6-Queens', level: 'Boss', learn: '6-Queens needs a lot of backtracking (rejected columns are listed in each step). Its first solution is (2, 4, 6, 1, 3, 5). For 8-Queens the first solution is (1, 5, 8, 6, 3, 7, 2, 4).', run: () => queens(6, { detail: false, title: '6-Queens' }) },
  ];
  const S_LEVELS = [
    { id: 1, title: 'Three weights', level: 'Easy', learn: 'w = {1, 2, 3}, m = 3. Two solutions: {1, 2} and {3}.', run: () => sumOfSubsets([1, 2, 3], 3, 'w = {1, 2, 3}, m = 3') },
    { id: 2, title: 'Common exam: {3, 5, 6, 7}, m = 15', level: 'Medium', learn: 'One solution, {3, 5, 7}. Watch the "too big" and "cannot reach" bounds kill most nodes.', run: () => sumOfSubsets([3, 5, 6, 7], 15, 'w = {3, 5, 6, 7}, m = 15') },
    { id: 3, title: 'Horowitz–Sahni: m = 30', level: 'Hard', learn: 'w = (5, 10, 12, 13, 15, 18), m = 30. Solutions {5, 10, 15}, {5, 12, 13} and {12, 18}: in H-S notation (1,1,0,0,1), (1,0,1,1) and (0,0,1,0,0,1).', run: () => sumOfSubsets([5, 10, 12, 13, 15, 18], 30, 'Horowitz–Sahni, m = 30') },
    { id: 4, title: 'No solution', level: 'Medium', learn: 'w = {2, 4, 6}, m = 5: every subset sum is even, so the search ends with no solution.', run: () => sumOfSubsets([2, 4, 6], 5, 'w = {2, 4, 6}, m = 5') },
  ];
  const C4 = { nodes: N([['1', 0, 0], ['2', 2, 0], ['3', 2, 2], ['4', 0, 2]]), edges: [['1', '2'], ['2', '3'], ['3', '4'], ['4', '1']] };
  const HS5 = { nodes: N([['a', 1, 0], ['b', 0, 1], ['c', 2, 1], ['d', 0.4, 2.4], ['e', 1.6, 2.4]]), edges: [['a', 'b'], ['a', 'c'], ['b', 'c'], ['b', 'd'], ['c', 'e'], ['d', 'e'], ['c', 'd']] };
  const K4 = { nodes: N([['1', 0, 0], ['2', 2, 0], ['3', 2, 2], ['4', 0, 2]]), edges: [['1', '2'], ['1', '3'], ['1', '4'], ['2', '3'], ['2', '4'], ['3', '4']] };
  const MAP = { nodes: N([['1', 1.2, 0], ['2', 0, 0.5], ['3', 1.2, 1.2], ['4', 0.4, 2.4], ['5', 2, 2.4], ['6', 2.4, 0.5]]), edges: [['1', '2'], ['1', '3'], ['1', '6'], ['3', '4'], ['3', '5'], ['3', '6'], ['4', '5'], ['5', '6']] };
  const C_LEVELS = [
    { id: 1, title: 'A square with 2 colours', level: 'Easy', learn: 'A 4-cycle is bipartite, so 2 colours are enough: x = (1, 2, 1, 2).', run: () => colouring(C4, 2, 'Square, m = 2') },
    { id: 2, title: 'Five vertices, 3 colours', level: 'Medium', learn: 'Triangles (a-b-c, b-c-d, c-d-e) force 3 colours. Watch each clash with a neighbour push the vertex to the next colour. Answer x = (1, 2, 3, 1, 2).', run: () => colouring(HS5, 3, 'Five vertices, m = 3') },
    { id: 3, title: 'K4 with 3 colours: impossible', level: 'Hard', learn: 'Every pair of the 4 vertices is joined, so 4 colours are needed. With m = 3 backtracking tries every branch and fails.', run: () => colouring(K4, 3, 'K4, m = 3') },
    { id: 4, title: 'Boss: backtracking needed', level: 'Boss', learn: 'Six vertices, m = 3. Vertex 6 and then vertex 5 hit dead ends, so earlier colours must change twice. Answer x = (1, 2, 2, 3, 1, 3).', run: () => colouring(MAP, 3, 'Map, m = 3') },
  ];
  const H1 = { nodes: N([['1', 1, 0], ['2', 2.2, 0.9], ['3', 1.8, 2.3], ['4', 0.2, 2.3], ['5', -0.2, 0.9]]), edges: [['1', '2'], ['1', '3'], ['2', '3'], ['2', '4'], ['3', '5'], ['4', '5'], ['1', '5']] };
  // Horowitz–Sahni Figure 7.11 style graph G1: 8 vertices
  const HS8 = {
    nodes: N([['1', 0, 0], ['2', 1.2, 0], ['3', 2.4, 0], ['4', 3.6, 0], ['8', 0, 1.6], ['7', 1.2, 1.6], ['6', 2.4, 1.6], ['5', 3.6, 1.6]]),
    edges: [['1', '2'], ['2', '3'], ['3', '4'], ['1', '8'], ['2', '8'], ['2', '7'], ['3', '7'], ['3', '6'], ['4', '5'], ['5', '6'], ['6', '7'], ['7', '8']],
  };
  const NOHAM = { nodes: N([['1', 0, 0], ['2', 2, 0], ['3', 1, 1], ['4', 0, 2], ['5', 2, 2]]), edges: [['1', '2'], ['1', '3'], ['2', '3'], ['3', '4'], ['3', '5'], ['4', '5']] };
  const H_LEVELS = [
    { id: 1, title: 'Five vertices', level: 'Easy', learn: 'Start at 1 and extend the path one neighbour at a time. The first try (1-2-3-5-4) cannot close, so the search backtracks and finds 1-2-4-5-3-1.', run: () => hamiltonian(H1, 'Five vertices') },
    { id: 2, title: 'Eight vertices', level: 'Medium', learn: 'Two rows of four vertices. Trying neighbours in order 1, 2, 3, … the search goes along the top row and back along the bottom: 1-2-3-4-5-6-7-8-1.', run: () => hamiltonian(HS8, 'H-S graph G1') },
    { id: 3, title: 'No Hamiltonian cycle', level: 'Hard', learn: 'Vertex 3 joins two triangles: any cycle through all vertices would have to pass through 3 twice. Backtracking tries everything and reports no cycle.', run: () => hamiltonian(NOHAM, 'Two triangles joined at 3') },
  ];
  const TSP4 = { nodes: N([['1', 0, 0], ['2', 2.4, 0], ['3', 0, 1.8], ['4', 2.4, 1.8]]), edges: [['1', '2', 10], ['1', '3', 15], ['1', '4', 20], ['2', '3', 35], ['2', '4', 25], ['3', '4', 30]] };
  const TSP5 = {
    nodes: N([['A', 1.2, 0], ['B', 2.4, 0.9], ['C', 1.9, 2.3], ['D', 0.5, 2.3], ['E', 0, 0.9]]),
    edges: [['A', 'B', 3], ['A', 'C', 4], ['A', 'D', 2], ['A', 'E', 7], ['B', 'C', 4], ['B', 'D', 6], ['B', 'E', 3], ['C', 'D', 5], ['C', 'E', 8], ['D', 'E', 6]],
  };
  // cost matrix -> one-way (directed) graph; cost[i][j] = cost of going i -> j
  const fromMatrix = (m, pos) => ({
    directed: true,
    matrix: m,
    nodes: m.map((_, i) => ({ id: String(i), x: pos[i][0], y: pos[i][1] })),
    edges: m.flatMap((row, i) => row.map((w, j) => (i !== j ? [String(i), String(j), w] : null)).filter(Boolean)),
  });
  const TSP_S2 = fromMatrix([[0, 111], [112, 0]], [[0, 0], [2.6, 0]]);
  const TSP_S3 = fromMatrix([[0, 1000, 5000], [5000, 0, 1000], [1000, 5000, 0]], [[1.3, 0], [2.6, 2], [0, 2]]);
  const T_LEVELS = [
    { id: 1, title: 'Exam slide: cost = [[0,111],[112,0]]', level: 'Easy', learn: 'Cost matrix: cost[i][j] is the cost of going from city i to city j, so it can differ by direction (0→1 = 111 but 1→0 = 112). The only tour is 0 → 1 → 0, cost 111 + 112 = 223.', run: () => tsp(TSP_S2, 'Slide example 1') },
    { id: 2, title: 'Exam slide: 3 cities, answer 3000', level: 'Easy', learn: 'cost = [[0,1000,5000],[5000,0,1000],[1000,5000,0]]. Each pair has two arrows with different costs. Tour 0 → 1 → 2 → 0 costs 1000 + 1000 + 1000 = 3000; the other tour 0 → 2 → 1 → 0 would cost 15000, and it is pruned at the first step because 5000 ≥ 3000.', run: () => tsp(TSP_S3, 'Slide example 2') },
    { id: 3, title: 'Four cities (classic)', level: 'Easy', learn: 'The classic 4-city example: costs 1-2 = 10, 1-3 = 15, 1-4 = 20, 2-3 = 35, 2-4 = 25, 3-4 = 30. Best tour 1-2-4-3-1 with cost 80.', run: () => tsp(TSP4, 'Four cities') },
    { id: 4, title: 'Boss: five cities with pruning', level: 'Boss', learn: 'Five cities. Once a good tour is known, many partial paths are pruned because they already cost too much. Best tour cost 19.', run: () => tsp(TSP5, 'Five cities') },
  ];

  const api = {
    queens,
    sumOfSubsets,
    colouring,
    hamiltonian,
    tsp,
    GRAPHS: { C4, HS5, K4, MAP, H1, HS8, NOHAM, TSP4, TSP5, TSP_S2, TSP_S3 },
    Q: { LEVELS: Q_LEVELS, play: (lv) => lv.run().steps },
    S: { LEVELS: S_LEVELS, play: (lv) => lv.run().steps },
    C: { LEVELS: C_LEVELS, play: (lv) => lv.run().steps },
    H: { LEVELS: H_LEVELS, play: (lv) => lv.run().steps },
    T: { LEVELS: T_LEVELS, play: (lv) => lv.run().steps },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BT = api;
})(typeof window !== 'undefined' ? window : globalThis);
