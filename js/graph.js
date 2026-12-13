/* DAA Lab · Graph engines: Kruskal and Prim (minimum spanning tree, CLRS 23.2), Dijkstra and
   Bellman-Ford (single-source shortest paths, CLRS 24.1 and 24.3).
   Each run records steps: a picture of the graph (edge and vertex states), a table, what is done and why.
   Tie rules (stated on the page): Kruskal sorts edges stably (ties keep the input order); Prim and
   Dijkstra pick the smallest key, ties going to the vertex listed first. Dijkstra here is the usual exam
   version with a "finished" set S: a finished vertex is never updated again. */
(function (root) {
  'use strict';

  const INF = Infinity;
  const show = (x) => (x === INF ? '∞' : String(x));
  const stableSort = (arr, cmp) =>
    arr
      .map((v, i) => [v, i])
      .sort((x, y) => cmp(x[0], y[0]) || x[1] - y[1])
      .map((p) => p[0]);

  /** Normalise a graph: {nodes:[{id,x,y}]|[id], edges:[{u,v,w}]|[[u,v,w]], directed}. Missing positions → a circle. */
  function graph(spec) {
    const edges = (spec.edges || []).map((e, i) => (Array.isArray(e) ? { u: String(e[0]), v: String(e[1]), w: Number(e[2]) } : { u: String(e.u), v: String(e.v), w: Number(e.w) })).map((e, i) => Object.assign(e, { id: 'e' + i }));
    let nodes = (spec.nodes || []).map((n) => (typeof n === 'object' ? { id: String(n.id), x: n.x, y: n.y } : { id: String(n) }));
    for (const e of edges) for (const id of [e.u, e.v]) if (!nodes.find((n) => n.id === id)) nodes.push({ id });
    if (nodes.some((n) => n.x == null || n.y == null)) {
      const k = nodes.length;
      nodes = nodes.map((n, i) => ({ id: n.id, x: 2 + 2 * Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / k), y: 2 + 2 * Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / k) }));
    }
    return { nodes, edges, directed: !!spec.directed };
  }
  function adj(G) {
    const A = new Map(G.nodes.map((n) => [n.id, []]));
    for (const e of G.edges) {
      A.get(e.u).push({ to: e.v, w: e.w, e });
      if (!G.directed) A.get(e.v).push({ to: e.u, w: e.w, e });
    }
    return A;
  }
  const ename = (G, e) => (G.directed ? `${e.u}→${e.v}` : `${e.u}–${e.v}`);

  function makeRecorder(G, statsFn) {
    const st = { node: {}, badge: {}, edge: {}, list: null };
    const R = {
      phase: '',
      steps: [],
      st,
      snap(msg, o = {}) {
        R.steps.push({
          phase: R.phase,
          msg,
          what: o.what || null,
          why: o.why || null,
          table: o.table || null,
          stats: statsFn ? statsFn() : null,
          board: {
            type: 'graph',
            directed: G.directed,
            nodes: G.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y, state: st.node[n.id] || '', badge: st.badge[n.id] != null ? st.badge[n.id] : null, focus: (o.fn || []).includes(n.id) })),
            edges: G.edges.map((e) => ({ id: e.id, u: e.u, v: e.v, w: e.w, state: (o.fe || []).includes(e.id) ? 'focus' : st.edge[e.id] || '' })),
            list: st.list ? st.list.map((x) => Object.assign({}, x, { state: (o.fe || []).includes(x.id) ? 'focus' : x.state })) : null,
            listLabel: st.listLabel || null,
          },
        });
      },
    };
    return R;
  }

  // ================= KRUSKAL =================
  function kruskal(spec, title) {
    const G = graph(spec);
    const n = G.nodes.length;
    const parent = Object.fromEntries(G.nodes.map((x) => [x.id, x.id]));
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const sets = () => {
      const m = new Map();
      for (const x of G.nodes) {
        const r = find(x.id);
        if (!m.has(r)) m.set(r, []);
        m.get(r).push(x.id);
      }
      return [...m.values()];
    };
    const setTable = () => ({ label: 'Disjoint sets (trees of the forest)', cells: sets().map((s, i) => [`S${i + 1}`, `{${s.join(', ')}}`]) });
    const tree = [];
    let cost = 0;
    const R = makeRecorder(G, () => [
      ['vertices', n],
      ['edges in tree', `${tree.length} of ${n - 1}`],
      ['cost', cost],
    ]);
    R.phase = title || 'Kruskal';
    R.snap(`An undirected weighted graph with ${n} vertices and ${G.edges.length} edges. Each vertex starts as its own tree, so we have a forest of ${n} single-vertex trees.`, {
      what: 'The input: every vertex is its own set',
      why: 'Goal: a spanning tree (connects all vertices, no cycle, exactly V − 1 edges) of minimum total weight. Kruskal grows a forest and keeps joining two different trees with the cheapest edge.',
      table: setTable(),
    });
    const sorted = stableSort(G.edges, (a, b) => a.w - b.w);
    R.st.list = sorted.map((e) => ({ id: e.id, text: `${ename(G, e)} ${e.w}`, state: '' }));
    R.st.listLabel = 'Edges sorted by weight';
    R.snap(`Sort all edges by weight, smallest first: ${sorted.map((e) => `${ename(G, e)}(${e.w})`).join(', ')}. Ties keep the order the edges were given.`, {
      what: 'Sort the edges by weight',
      why: 'The greedy choice is "the cheapest edge that does not make a cycle". Sorting once (O(E log E)) lets us take edges in that order.',
      table: setTable(),
    });
    for (const e of sorted) {
      const item = R.st.list.find((x) => x.id === e.id);
      if (tree.length === n - 1) {
        item.state = 'skip';
        continue;
      }
      const ru = find(e.u);
      const rv = find(e.v);
      if (ru !== rv) {
        parent[ru] = rv;
        tree.push(e);
        cost += e.w;
        R.st.edge[e.id] = 'tree';
        item.state = 'tree';
        R.st.node[e.u] = R.st.node[e.v] = 'in';
        R.snap(`Edge ${ename(G, e)} (${e.w}): ${e.u} and ${e.v} are in different sets, so it joins two trees without a cycle. Add it and unite the sets. Cost so far ${cost}.`, {
          fe: [e.id],
          fn: [e.u, e.v],
          what: `Accept ${ename(G, e)} (${e.w})`,
          why: 'FIND-SET(u) ≠ FIND-SET(v): the ends are in different trees. It is the cheapest edge left that crosses between two trees, so by the cut property it is safe to add.',
          table: setTable(),
        });
        if (tree.length === n - 1) {
          R.st.list.forEach((x) => {
            if (!x.state) x.state = 'skip';
          });
          R.snap(`The tree now has ${n - 1} = V − 1 edges, so it spans every vertex. Every remaining edge would make a cycle; we can stop.`, {
            what: 'V − 1 edges: the spanning tree is complete',
            why: 'A tree on V vertices always has exactly V − 1 edges. Any extra edge would close a cycle.',
            table: setTable(),
          });
        }
      } else {
        R.st.edge[e.id] = 'reject';
        item.state = 'reject';
        R.snap(`Edge ${ename(G, e)} (${e.w}): ${e.u} and ${e.v} are already in the same set. Adding it would make a cycle, so reject it.`, {
          fe: [e.id],
          fn: [e.u, e.v],
          what: `Reject ${ename(G, e)} (${e.w}): it makes a cycle`,
          why: 'FIND-SET(u) = FIND-SET(v): there is already a path between them through chosen edges. A tree has no cycles.',
          table: setTable(),
        });
      }
    }
    const span = tree.length === n - 1;
    R.snap(`Done. ${span ? 'Minimum spanning tree' : 'The graph is not connected, so this is a minimum spanning forest'}: ${tree.map((e) => `${ename(G, e)}(${e.w})`).join(', ')}. Total cost = ${cost}.`, {
      what: `Answer: cost ${cost}`,
      why: 'Time: O(E log E) to sort the edges, plus almost O(E) for the disjoint-set operations with union by rank and path compression. O(E log E) = O(E log V).',
      table: { label: 'MST edges', cells: tree.map((e) => [ename(G, e), e.w]).concat([['total', cost]]) },
    });
    return { steps: R.steps, cost, tree: tree.map((e) => [e.u, e.v, e.w]) };
  }

  // ================= PRIM =================
  function prim(spec, start, title) {
    const G = graph(spec);
    const A = adj(G);
    const n = G.nodes.length;
    const r = start != null && G.nodes.find((x) => x.id === String(start)) ? String(start) : G.nodes[0].id;
    const key = Object.fromEntries(G.nodes.map((x) => [x.id, INF]));
    const pi = Object.fromEntries(G.nodes.map((x) => [x.id, null]));
    const piEdge = {};
    const inT = new Set();
    let cost = 0;
    const tbl = () => ({ label: 'key[v] (π[v] = cheapest link into the tree)', cells: G.nodes.map((x) => [x.id, inT.has(x.id) ? `✓ ${show(key[x.id])}${pi[x.id] ? ' · ' + pi[x.id] : ''}` : `${show(key[x.id])}${pi[x.id] ? ' · ' + pi[x.id] : ''}`]) });
    const R = makeRecorder(G, () => [
      ['vertices', n],
      ['in tree', inT.size],
      ['cost', cost],
    ]);
    const badges = () => G.nodes.forEach((x) => (R.st.badge[x.id] = inT.has(x.id) ? null : show(key[x.id])));
    R.phase = title || 'Prim';
    key[r] = 0;
    badges();
    R.st.node[r] = 'src';
    R.snap(`Start Prim from ${r}: key[${r}] = 0 and every other key = ∞. key[v] is the weight of the cheapest edge joining v to the tree built so far.`, {
      fn: [r],
      what: `Start at ${r}: key ${r} = 0, others ∞`,
      why: 'Goal: a minimum spanning tree. Prim grows one tree from a start vertex and always adds the cheapest edge leaving it. Any start vertex gives the same total cost.',
      table: tbl(),
    });
    while (inT.size < n) {
      let u = null;
      for (const x of G.nodes) if (!inT.has(x.id) && key[x.id] < INF && (u === null || key[x.id] < key[u])) u = x.id;
      if (u === null) {
        R.snap('No vertex outside the tree has a finite key: the graph is not connected, so Prim stops with a spanning tree of this component only.', { what: 'Graph not connected', why: 'Prim can only reach vertices joined to the start by some path.', table: tbl() });
        break;
      }
      inT.add(u);
      R.st.node[u] = 'in';
      if (pi[u]) {
        cost += key[u];
        R.st.edge[piEdge[u]] = 'tree';
      }
      badges();
      // fringe edges that lost to this one stay as plain edges
      for (const x of G.nodes) if (!inT.has(x.id) && piEdge[x.id] && R.st.edge[piEdge[x.id]] !== 'cand') R.st.edge[piEdge[x.id]] = 'cand';
      R.snap(
        pi[u]
          ? `EXTRACT-MIN gives ${u} (key ${key[u]}): add edge ${pi[u]}–${u} (${key[u]}) to the tree. Cost so far ${cost}.`
          : `EXTRACT-MIN gives ${u} (key 0): it is the root of the tree.`,
        {
          fn: [u],
          fe: pi[u] ? [piEdge[u]] : [],
          what: pi[u] ? `Add ${u} through ${pi[u]}–${u} (${key[u]})` : `Take ${u} first`,
          why: pi[u] ? 'It is the cheapest edge between the tree and the rest of the graph (smallest key). By the cut property that edge is always in some minimum spanning tree.' : 'The start vertex has key 0, so it comes out of the queue first.',
          table: tbl(),
        },
      );
      const ups = [];
      for (const { to, w, e } of A.get(u)) {
        if (inT.has(to)) continue;
        if (w < key[to]) {
          if (piEdge[to]) R.st.edge[piEdge[to]] = '';
          ups.push(`key[${to}]: ${show(key[to])} → ${w}`);
          key[to] = w;
          pi[to] = u;
          piEdge[to] = e.id;
          R.st.edge[e.id] = 'cand';
        }
      }
      badges();
      if (inT.size < n) {
        R.snap(
          ups.length
            ? `Check ${u}'s neighbours outside the tree and lower their keys where ${u} offers a cheaper link: ${ups.join(', ')}.`
            : `Check ${u}'s neighbours outside the tree: none gets a cheaper link through ${u}, so no key changes.`,
          {
            fn: [u],
            what: ups.length ? `Update keys: ${ups.join(', ')}` : 'No key changes',
            why: 'After adding a vertex, each outside neighbour v may now be closer to the tree: if w(u, v) < key[v], set key[v] = w(u, v) and π[v] = u (DECREASE-KEY). Blue edges are the current best links.',
            table: tbl(),
          },
        );
      }
    }
    const tree = G.nodes.filter((x) => pi[x.id] && inT.has(x.id)).map((x) => [pi[x.id], x.id, key[x.id]]);
    R.snap(`Done. Minimum spanning tree: ${tree.map(([a, b, w]) => `${a}–${b}(${w})`).join(', ')}. Total cost = ${cost}.`, {
      what: `Answer: cost ${cost}`,
      why: 'Time: O(E log V) with a binary min-heap (each DECREASE-KEY is O(log V)); O(V²) with a simple array, which is better for dense graphs; O(E + V log V) with a Fibonacci heap.',
      table: { label: 'MST edges (π[v]–v)', cells: tree.map(([a, b, w]) => [`${a}–${b}`, w]).concat([['total', cost]]) },
    });
    return { steps: R.steps, cost, tree };
  }

  // ================= BELLMAN-FORD =================
  /** Plain Bellman-Ford distances (no recording), used to check Dijkstra. */
  function bfDist(G, s) {
    const d = Object.fromEntries(G.nodes.map((x) => [x.id, INF]));
    d[s] = 0;
    const E = G.directed ? G.edges : G.edges.flatMap((e) => [e, { u: e.v, v: e.u, w: e.w }]);
    for (let i = 1; i < G.nodes.length; i++) for (const e of E) if (d[e.u] + e.w < d[e.v]) d[e.v] = d[e.u] + e.w;
    const neg = E.some((e) => d[e.u] + e.w < d[e.v]);
    return { d, neg };
  }

  function bellmanFord(spec, source, title) {
    const G = graph(spec);
    const n = G.nodes.length;
    const s = source != null && G.nodes.find((x) => x.id === String(source)) ? String(source) : G.nodes[0].id;
    const E = G.directed ? G.edges.map((e) => ({ e, u: e.u, v: e.v, w: e.w })) : G.edges.flatMap((e) => [{ e, u: e.u, v: e.v, w: e.w }, { e, u: e.v, v: e.u, w: e.w }]);
    const d = Object.fromEntries(G.nodes.map((x) => [x.id, INF]));
    const pi = Object.fromEntries(G.nodes.map((x) => [x.id, null]));
    const piE = {};
    let pass = 0;
    const tbl = () => ({ label: 'd[v] (π[v] = previous vertex on the path)', cells: G.nodes.map((x) => [x.id, `${show(d[x.id])}${pi[x.id] ? ' · ' + pi[x.id] : ''}`]) });
    const R = makeRecorder(G, () => [
      ['vertices', n],
      ['pass', pass ? `${pass} of ${n - 1}` : '–'],
      ['source', s],
    ]);
    const paint = () => {
      G.nodes.forEach((x) => (R.st.badge[x.id] = show(d[x.id])));
      G.edges.forEach((e) => (R.st.edge[e.id] = ''));
      for (const v in piE) R.st.edge[piE[v]] = 'tree';
    };
    R.phase = title || 'Bellman-Ford';
    d[s] = 0;
    R.st.node[s] = 'src';
    paint();
    R.st.list = E.map((x, i) => ({ id: x.e.id, text: `${x.u}→${x.v} ${x.w}`, state: '' }));
    R.st.listLabel = 'Edge order used in every pass';
    R.snap(`INITIALIZE-SINGLE-SOURCE: d[${s}] = 0, every other d = ∞. Each pass relaxes every edge once, in the fixed order listed below the graph. We need at most V − 1 = ${n - 1} passes.`, {
      fn: [s],
      what: `Source ${s}: d = 0, others ∞`,
      why: 'Goal: the shortest distance from the source to every vertex, even with negative edge weights. A shortest path has at most V − 1 edges, and pass i fixes every vertex whose shortest path uses i edges.',
      table: tbl(),
    });
    let changedLast = true;
    for (pass = 1; pass <= n - 1; pass++) {
      const changes = [];
      for (const x of E) {
        const { u, v, w } = x;
        const item = R.st.list.find((l) => l.id === x.e.id);
        if (d[u] !== INF && d[u] + w < d[v]) {
          const old = d[v];
          d[v] = d[u] + w;
          pi[v] = u;
          piE[v] = x.e.id;
          changes.push(`d[${v}] ${show(old)} → ${d[v]}`);
          paint();
          R.snap(`Pass ${pass}, edge ${u}→${v} (${w}): d[${u}] + w = ${d[u]} + ${w < 0 ? '(' + w + ')' : w} = ${d[v]} < ${show(old)}, so update d[${v}] = ${d[v]} and π[${v}] = ${u}.`, {
            fe: [x.e.id],
            fn: [v],
            what: `Relax ${u}→${v}: d[${v}] = ${d[v]}`,
            why: 'RELAX(u, v, w): if going through u is shorter than the best path known to v, use it. Negative weights are fine here; we simply compare numbers.',
            table: tbl(),
          });
        } else if (pass === 1) {
          R.snap(
            d[u] === INF
              ? `Pass 1, edge ${u}→${v} (${w}): d[${u}] = ∞, so this edge cannot help yet. No change.`
              : `Pass 1, edge ${u}→${v} (${w}): d[${u}] + w = ${d[u] + w} is not less than d[${v}] = ${show(d[v])}. No change.`,
            {
              fe: [x.e.id],
              what: `Relax ${u}→${v}: no change`,
              why: d[u] === INF ? 'u has not been reached yet. Later passes will try this edge again once d[u] is known; that is why we repeat the passes.' : 'The path through u is not shorter than the one we already know.',
              table: tbl(),
            },
          );
        }
        void item;
      }
      R.snap(
        changes.length
          ? `End of pass ${pass}: ${changes.length} change${changes.length > 1 ? 's' : ''} (${changes.join(', ')}).`
          : `End of pass ${pass}: nothing changed. The distances are final, so the remaining passes would change nothing either${pass < n - 1 ? ' (the book still runs all V − 1 passes; the answer is the same)' : ''}.`,
        {
          what: changes.length ? `Pass ${pass} done` : `Pass ${pass}: no change, distances are final`,
          why: changes.length ? `After pass ${pass}, every vertex whose shortest path has at most ${pass} edge${pass > 1 ? 's' : ''} has its correct distance.` : 'If one full pass changes nothing, no later pass can, because each pass sees exactly the same numbers.',
          table: tbl(),
        },
      );
      changedLast = changes.length > 0;
      if (!changedLast) break;
    }
    pass = Math.min(pass, n - 1);
    // negative-cycle check: one more look at every edge
    const bad = E.find((x) => d[x.u] !== INF && d[x.u] + x.w < d[x.v]);
    if (bad) {
      R.snap(`Negative-cycle check: edge ${bad.u}→${bad.v} can still be relaxed (${d[bad.u]} + ${bad.w} < ${d[bad.v]}) after V − 1 passes. So the graph has a negative-weight cycle reachable from ${s}: shortest paths are not defined. Return FALSE.`, {
        fe: [bad.e.id],
        what: 'Negative cycle found: return FALSE',
        why: 'Without negative cycles, V − 1 passes always finish the job. If an edge can still improve a distance, going round some cycle keeps lowering the cost forever.',
        table: tbl(),
      });
      return { steps: R.steps, d, negCycle: true };
    }
    R.snap(`Negative-cycle check: no edge can lower any d any more, so there is no negative cycle. Return TRUE. Shortest distances from ${s}: ${G.nodes.map((x) => `${x.id} = ${show(d[x.id])}`).join(', ')}.`, {
      what: 'Answer: no negative cycle; distances are final',
      why: 'Time: O(V · E), since each of the V − 1 passes relaxes all E edges. Slower than Dijkstra (O((V + E) log V)) but it works with negative edges and detects negative cycles.',
      table: tbl(),
    });
    return { steps: R.steps, d, negCycle: false };
  }

  // ================= DIJKSTRA =================
  function dijkstra(spec, source, title) {
    const G = graph(spec);
    const A = adj(G);
    const n = G.nodes.length;
    const s = source != null && G.nodes.find((x) => x.id === String(source)) ? String(source) : G.nodes[0].id;
    const d = Object.fromEntries(G.nodes.map((x) => [x.id, INF]));
    const pi = Object.fromEntries(G.nodes.map((x) => [x.id, null]));
    const piE = {};
    const S = new Set();
    const tbl = () => ({ label: 'd[v] (✓ = finished, in S)', cells: G.nodes.map((x) => [x.id, `${S.has(x.id) ? '✓ ' : ''}${show(d[x.id])}${pi[x.id] ? ' · ' + pi[x.id] : ''}`]) });
    const R = makeRecorder(G, () => [
      ['vertices', n],
      ['finished |S|', S.size],
      ['source', s],
    ]);
    const paint = () => {
      G.nodes.forEach((x) => {
        R.st.badge[x.id] = show(d[x.id]);
        R.st.node[x.id] = S.has(x.id) ? 'in' : x.id === s ? 'src' : '';
      });
      G.edges.forEach((e) => (R.st.edge[e.id] = ''));
      for (const v in piE) R.st.edge[piE[v]] = S.has(v) ? 'tree' : 'cand';
    };
    R.phase = title || 'Dijkstra';
    d[s] = 0;
    paint();
    R.snap(`Start Dijkstra from ${s}: d[${s}] = 0, every other d = ∞. S (the finished vertices) is empty.`, {
      fn: [s],
      what: `Source ${s}: d = 0, others ∞`,
      why: 'Goal: shortest distances from the source when every edge weight is ≥ 0. Dijkstra finishes one vertex at a time, always the closest unfinished one.',
      table: tbl(),
    });
    const negs = [];
    while (S.size < n) {
      let u = null;
      for (const x of G.nodes) if (!S.has(x.id) && d[x.id] < INF && (u === null || d[x.id] < d[u])) u = x.id;
      if (u === null) {
        R.snap('Every vertex left has d = ∞: it cannot be reached from the source.', { what: 'Unreachable vertices stay ∞', why: 'No path leads there.', table: tbl() });
        break;
      }
      S.add(u);
      paint();
      R.snap(`EXTRACT-MIN: ${u} has the smallest d among unfinished vertices (${d[u]}). Put ${u} in S: d[${u}] = ${d[u]} is now final.`, {
        fn: [u],
        what: `Finish ${u} with d = ${d[u]}`,
        why: 'With no negative edges, any other path to u would leave the finished set through a vertex that is at least as far away, so it cannot be shorter. That is the greedy choice.',
        table: tbl(),
      });
      const ups = [];
      const late = [];
      for (const { to, w, e } of A.get(u)) {
        if (S.has(to)) {
          if (d[u] + w < d[to]) late.push({ to, w, e, val: d[u] + w });
          continue;
        }
        if (d[u] + w < d[to]) {
          ups.push(`d[${to}]: ${show(d[to])} → ${d[u] + w}`);
          d[to] = d[u] + w;
          pi[to] = u;
          piE[to] = e.id;
        }
      }
      paint();
      if (ups.length || S.size < n)
        R.snap(ups.length ? `Relax the edges out of ${u} to unfinished vertices: ${ups.join(', ')}.` : `Relax the edges out of ${u}: no unfinished vertex gets closer.`, {
          fn: [u],
          what: ups.length ? `Relax from ${u}: ${ups.join(', ')}` : `Relax from ${u}: no change`,
          why: 'RELAX(u, v, w): if d[u] + w < d[v], a path through u is shorter, so update d[v] and π[v] = u.',
          table: tbl(),
        });
      for (const x of late) {
        negs.push(x);
        R.snap(`Edge ${u}→${x.to} has weight ${x.w}: it would lower d[${x.to}] from ${d[x.to]} to ${x.val}, but ${x.to} is already finished. Dijkstra never updates a finished vertex, so d[${x.to}] = ${d[x.to]} stays, and it is wrong.`, {
          fe: [x.e.id],
          fn: [x.to],
          what: `Negative edge ${u}→${x.to} comes too late`,
          why: 'Dijkstra assumes a finished distance can never improve. A negative edge breaks that assumption: a longer-looking path can become shorter later. Use Bellman-Ford instead.',
          table: tbl(),
        });
      }
    }
    const truth = bfDist(G, s);
    const wrong = truth.neg ? [] : G.nodes.filter((x) => truth.d[x.id] !== d[x.id]);
    R.snap(
      wrong.length
        ? `Dijkstra's answer: ${G.nodes.map((x) => `${x.id} = ${show(d[x.id])}`).join(', ')}. The true shortest distances are ${G.nodes.map((x) => `${x.id} = ${show(truth.d[x.id])}`).join(', ')}: ${wrong.map((x) => x.id).join(', ')} ${wrong.length > 1 ? 'are' : 'is'} wrong because of the negative edge.`
        : `Done. Shortest distances from ${s}: ${G.nodes.map((x) => `${x.id} = ${show(d[x.id])}`).join(', ')}. Follow π back from any vertex to read its path.`,
      {
        what: wrong.length ? 'Dijkstra gives a wrong answer here' : 'Answer: all distances final',
        why: wrong.length
          ? 'Advantage of Bellman-Ford over Dijkstra: it handles negative edge weights and detects negative cycles. Dijkstra is faster but needs all weights ≥ 0.'
          : 'Time: O((V + E) log V) with a binary min-heap, O(V²) with an array. Correct only when all edge weights are ≥ 0.',
        table: tbl(),
      },
    );
    return { steps: R.steps, d, wrong: wrong.map((x) => x.id), truth: truth.d };
  }

  // ================= graphs and levels =================
  const N = (pairs) => pairs.map(([id, x, y]) => ({ id, x, y }));
  const SQUARE = { nodes: N([['A', 0, 0], ['B', 2, 0], ['C', 2, 1.5], ['D', 0, 1.5]]), edges: [['A', 'B', 1], ['B', 'C', 2], ['C', 'D', 3], ['D', 'A', 4], ['A', 'C', 5]] };
  const HOUSE = { nodes: N([['A', 1, 0], ['B', 0, 1], ['C', 2, 1], ['D', 0, 2.4], ['E', 2, 2.4]]), edges: [['A', 'B', 3], ['A', 'C', 1], ['B', 'C', 7], ['B', 'D', 5], ['C', 'D', 4], ['C', 'E', 2], ['D', 'E', 6]] };
  // CLRS Figure 23.4 / 23.5 (your slides). Edge order puts equal weights in the CLRS order.
  const CLRS23 = {
    nodes: N([['a', 0, 1], ['b', 1, 0], ['c', 2.2, 0], ['d', 3.4, 0], ['e', 4.4, 1], ['f', 3.4, 2], ['g', 2.2, 2], ['h', 1, 2], ['i', 1.6, 1]]),
    edges: [['h', 'g', 1], ['c', 'i', 2], ['g', 'f', 2], ['a', 'b', 4], ['c', 'f', 4], ['i', 'g', 6], ['c', 'd', 7], ['h', 'i', 7], ['a', 'h', 8], ['b', 'c', 8], ['d', 'e', 9], ['e', 'f', 10], ['b', 'h', 11], ['d', 'f', 14]],
  };
  const TIES = { nodes: N([['P', 0, 0], ['Q', 2, 0], ['R', 2, 2], ['S', 0, 2]]), edges: [['P', 'Q', 2], ['Q', 'R', 2], ['R', 'S', 2], ['S', 'P', 2], ['P', 'R', 3]] };
  const SIX = {
    nodes: N([['1', 0, 1], ['2', 1.2, 0], ['3', 2.6, 0], ['4', 3.8, 1], ['5', 2.6, 2], ['6', 1.2, 2]]),
    edges: [['1', '2', 6], ['1', '6', 3], ['2', '3', 2], ['2', '6', 4], ['3', '4', 3], ['3', '5', 6], ['4', '5', 1], ['5', '6', 5], ['2', '5', 7]],
  };
  // Horowitz–Sahni Figure 4.6 style: the classic 7-vertex exam graph, MST cost 99.
  const HS7 = {
    nodes: N([['1', 1.3, 0], ['2', 2.7, 0.7], ['3', 2.7, 2.2], ['4', 1.4, 3], ['5', 0.1, 2.2], ['6', 0, 0.7], ['7', 1.4, 1.5]]),
    edges: [['1', '2', 28], ['1', '6', 10], ['2', '3', 16], ['2', '7', 14], ['3', '4', 12], ['4', '5', 22], ['4', '7', 18], ['5', '6', 25], ['5', '7', 24]],
  };

  const KRUSKAL_LEVELS = [
    { id: 1, title: 'Four vertices', level: 'Easy', learn: 'A square with one diagonal. Take edges from cheapest up; the fourth edge would close a cycle, so stop at V − 1 = 3 edges. Cost 6.', g: SQUARE },
    { id: 2, title: 'Five vertices', level: 'Easy', learn: 'Seven edges, five vertices: the tree needs 4. Watch the disjoint sets merge as each edge is accepted.', g: HOUSE },
    { id: 3, title: 'Exam paper: CLRS graph (your slide)', level: 'Medium', learn: 'Your Kruskal slide, CLRS Figure 23.4: 9 vertices, 14 edges. Accept h–g, c–i, g–f, a–b, c–f, reject i–g, accept c–d, reject h–i, accept a–h, reject b–c, accept d–e. Cost 37.', g: CLRS23 },
    { id: 4, title: 'Ties: more than one MST', level: 'Medium', learn: 'Four edges of weight 2. Any three of them make a minimum spanning tree of cost 6. With distinct weights the MST would be unique.', g: TIES },
    { id: 5, title: 'Merging bigger sets', level: 'Hard', learn: 'Six vertices. Later edges join trees that already have several vertices, and the cycle test is "same set?", not "already touched?".', g: SIX },
    { id: 6, title: 'Boss: classic 7-vertex exam graph', level: 'Boss', learn: 'The common exam graph (Horowitz–Sahni): edges 10, 12, 14, 16, 18, 22, 24, 25, 28. Kruskal accepts 10, 12, 14, 16, rejects 18, accepts 22, rejects 24, accepts 25. Cost 99.', g: HS7 },
  ];
  const PRIM_LEVELS = [
    { id: 1, title: 'Four vertices', level: 'Easy', learn: 'The square from Kruskal level 1, started at A. Prim grows one tree; the keys under each vertex show its cheapest link to the tree.', g: SQUARE, start: 'A' },
    { id: 2, title: 'Five vertices', level: 'Easy', learn: 'Start at A. C joins first (key 1), and its edges lower key[E] to 2 and key[D] to 4. Later B offers D an edge of 5, which is ignored because 5 > 4. Cost 10.', g: HOUSE, start: 'A' },
    { id: 3, title: 'Exam paper: CLRS graph from a (your slide)', level: 'Medium', learn: 'Your Prim slide, CLRS Figure 23.5, root a. Order added: a, b, c, i, f, g, h, d, e. When c and h both have key 8, c is taken (listed first; CLRS does the same). Cost 37.', g: CLRS23, start: 'a' },
    { id: 4, title: 'Any start, same cost', level: 'Medium', learn: 'The same CLRS graph started from e instead. The order changes, the total cost (37) does not.', g: CLRS23, start: 'e' },
    { id: 5, title: 'Keys keep dropping', level: 'Hard', learn: 'Six vertices from 1. Several keys are lowered more than once before their vertex joins the tree.', g: SIX, start: '1' },
    { id: 6, title: 'Boss: classic 7-vertex exam graph', level: 'Boss', learn: 'The Horowitz–Sahni graph from vertex 1. Prim adds 1–6 (10), 6–5 (25), 5–4 (22), 4–3 (12), 3–2 (16), 2–7 (14). Cost 99, the same as Kruskal.', g: HS7, start: '1' },
  ];

  // Your Bellman-Ford question
  const PAPER_BF = { directed: true, nodes: N([['0', 0, 1.6], ['1', 1.2, 0.6], ['2', 1.2, 2.6], ['3', 3, 0.6], ['4', 3, 2.6]]), edges: [['0', '1', 5], ['1', '2', 1], ['1', '3', 2], ['2', '4', 1], ['4', '3', -1]] };
  const PAPER_BF_REV = { directed: true, nodes: PAPER_BF.nodes, edges: PAPER_BF.edges.slice().reverse() };
  const SMALL_D = { directed: true, nodes: N([['A', 0, 1], ['B', 1.6, 0], ['C', 1.6, 2], ['D', 3.2, 1]]), edges: [['A', 'B', 4], ['A', 'C', 1], ['C', 'B', 2], ['B', 'D', 1], ['C', 'D', 5]] };
  // CLRS Figure 24.6 (Dijkstra)
  const CLRS_DIJ = {
    directed: true,
    nodes: N([['s', 0, 1], ['t', 1.6, 0], ['x', 3.4, 0], ['y', 1.6, 2], ['z', 3.4, 2]]),
    edges: [['s', 't', 10], ['s', 'y', 5], ['t', 'x', 1], ['t', 'y', 2], ['y', 't', 3], ['y', 'x', 9], ['y', 'z', 2], ['x', 'z', 4], ['z', 'x', 6], ['z', 's', 7]],
  };
  // CLRS Figure 24.4 (Bellman-Ford), edges in the CLRS order
  const CLRS_BF = {
    directed: true,
    nodes: N([['s', 0, 1], ['t', 1.6, 0], ['x', 3.4, 0], ['y', 1.6, 2], ['z', 3.4, 2]]),
    edges: [['t', 'x', 5], ['t', 'y', 8], ['t', 'z', -4], ['x', 't', -2], ['y', 'x', -3], ['y', 'z', 9], ['z', 'x', 7], ['z', 's', 2], ['s', 't', 6], ['s', 'y', 7]],
  };
  const NEGCYC = { directed: true, nodes: N([['S', 0, 1], ['A', 1.6, 0], ['B', 3.2, 1], ['C', 1.6, 2]]), edges: [['S', 'A', 4], ['A', 'B', -2], ['B', 'C', 1], ['C', 'A', -1]] };

  const SP_LEVELS = [
    { id: 1, title: 'Dijkstra: four vertices', level: 'Easy', learn: 'All weights are positive. From A, the direct edge A→B (4) loses to A→C→B (1 + 2 = 3). Dijkstra finishes the closest vertex each time.', g: SMALL_D, src: 'A', algo: 'dijkstra' },
    { id: 2, title: 'Dijkstra: the CLRS example', level: 'Medium', learn: 'CLRS Figure 24.6 from s. Vertices finish in the order s, y, z, t, x with d = 0, 5, 7, 8, 9.', g: CLRS_DIJ, src: 's', algo: 'dijkstra' },
    { id: 3, title: 'Bellman-Ford: four vertices', level: 'Easy', learn: 'The level 1 graph with Bellman-Ford: relax every edge in a fixed order, pass after pass, until a pass changes nothing.', g: SMALL_D, src: 'A', algo: 'bf' },
    { id: 4, title: 'Exam paper: Bellman-Ford (your question)', level: 'Medium', learn: 'Your question: edges 0→1 (5), 1→2 (1), 1→3 (2), 2→4 (1), 4→3 (−1), source 0. Answer: d(0) = 0, d(1) = 5, d(2) = 6, d(3) = 6 via 0→1→2→4→3, d(4) = 7. No negative cycle.', g: PAPER_BF, src: '0', algo: 'bf' },
    { id: 5, title: 'Exam paper: why not Dijkstra?', level: 'Medium', learn: 'The same graph with Dijkstra. Vertex 3 is finished with d = 7 before the edge 4→3 (−1) is seen, so Dijkstra answers 7 instead of 6. This is the "advantage of Bellman-Ford over Dijkstra" part of your question.', g: PAPER_BF, src: '0', algo: 'dijkstra' },
    { id: 6, title: 'Why V − 1 passes?', level: 'Hard', learn: 'Your graph again, but the edges are relaxed in the worst order (4→3 first, 0→1 last). Now each pass fixes only one more vertex, and all V − 1 = 4 passes are needed.', g: PAPER_BF_REV, src: '0', algo: 'bf' },
    { id: 7, title: 'Bellman-Ford: the CLRS example', level: 'Hard', learn: 'CLRS Figure 24.4 with negative edges, from s, edges in the CLRS order. Answer: d(t) = 2, d(x) = 4, d(y) = 7, d(z) = −2.', g: CLRS_BF, src: 's', algo: 'bf' },
    { id: 8, title: 'Boss: negative cycle', level: 'Boss', learn: 'A→B→C→A has total weight −2 + 1 − 1 = −2. Distances keep dropping every pass, and the extra check after V − 1 passes finds an edge that still relaxes: return FALSE.', g: NEGCYC, src: 'S', algo: 'bf' },
  ];

  const api = {
    graph,
    kruskal,
    prim,
    bellmanFord,
    dijkstra,
    bfDist,
    GRAPHS: { SQUARE, HOUSE, CLRS23, TIES, SIX, HS7, PAPER_BF, SMALL_D, CLRS_DIJ, CLRS_BF, NEGCYC },
    Kruskal: { LEVELS: KRUSKAL_LEVELS, play: (lv) => kruskal(lv.g, lv.title).steps },
    Prim: { LEVELS: PRIM_LEVELS, play: (lv) => prim(lv.g, lv.start, lv.title).steps },
    SP: { LEVELS: SP_LEVELS, play: (lv) => (lv.algo === 'bf' ? bellmanFord(lv.g, lv.src, lv.title) : dijkstra(lv.g, lv.src, lv.title)).steps },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Graph = api;
})(typeof window !== 'undefined' ? window : globalThis);
