/* DAA Lab · Dynamic programming engines: matrix chain multiplication (CLRS 15.2), longest common
   subsequence (CLRS 15.4), 0/1 knapsack (table method) and Floyd–Warshall all-pairs shortest paths (CLRS 25.2).
   Each run records steps whose board is one or more tables; cell classes: focus (being filled), dep (cells it
   uses), path (traceback), new (changed in this step), off (not used). */
(function (root) {
  'use strict';
  const INF = Infinity;
  const show = (x) => (x === INF ? '∞' : String(x));

  function rec(statsFn) {
    const R = {
      phase: '',
      steps: [],
      snap(msg, o) {
        R.steps.push({ phase: R.phase, msg, what: o.what || null, why: o.why || null, table: o.table || null, stats: statsFn ? statsFn() : null, board: { type: 'dp', tables: o.tables, note: o.note || null } });
      },
    };
    return R;
  }
  const grid = (r, c, v) => Array.from({ length: r }, () => Array(c).fill(v));

  // ================= MATRIX CHAIN MULTIPLICATION =================
  function mcm(p, title) {
    const n = p.length - 1;
    const m = grid(n + 1, n + 1, null);
    const s = grid(n + 1, n + 1, null);
    let filled = 0;
    const R = rec(() => [
      ['matrices', n],
      ['cells filled', `${filled} of ${(n * (n + 1)) / 2}`],
    ]);
    const tables = (focus, deps, path) => {
      const cls = (i, j) => (j < i ? 'off' : focus && focus[0] === i && focus[1] === j ? 'focus' : (deps || []).some(([a, b]) => a === i && b === j) ? 'dep' : (path || []).some(([a, b]) => a === i && b === j) ? 'path' : '');
      const mk = (T, label, diag) => ({
        label,
        corner: 'i \\ j',
        rows: Array.from({ length: n }, (_, i) => String(i + 1)),
        cols: Array.from({ length: n }, (_, j) => String(j + 1)),
        cells: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j < i ? '' : T[i + 1][j + 1] == null ? (diag && i === j ? '–' : '') : String(T[i + 1][j + 1])))),
        cls: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => cls(i + 1, j + 1))),
      });
      return [mk(m, 'm[i, j] = fewest scalar multiplications for Ai…Aj'), mk(s, 's[i, j] = best split k', true)];
    };
    const dims = Array.from({ length: n }, (_, i) => `A${i + 1}: ${p[i]}×${p[i + 1]}`).join(', ');
    R.phase = title || 'Matrix chain';
    R.snap(`${n} matrices: ${dims}. So p = (${p.join(', ')}). Multiplying a p×q matrix by a q×r matrix costs p·q·r scalar multiplications.`, {
      what: 'The input: dimensions p0 … pn',
      why: 'Goal: the parenthesization of A1·A2·…·An with the fewest scalar multiplications. The order of multiplying changes the cost a lot, but not the result.',
      tables: tables(),
    });
    for (let i = 1; i <= n; i++) m[i][i] = 0;
    filled = n;
    R.snap(`Chain length 1: m[i, i] = 0 for every i, because a single matrix needs no multiplication.`, {
      what: 'Diagonal: m[i, i] = 0',
      why: 'Base case of the recurrence. We fill the table by increasing chain length l, so every subproblem a cell needs is already solved.',
      tables: tables(),
    });
    for (let l = 2; l <= n; l++) {
      for (let i = 1; i <= n - l + 1; i++) {
        const j = i + l - 1;
        let best = INF;
        let bk = null;
        const tries = [];
        for (let k = i; k < j; k++) {
          const q = m[i][k] + m[k + 1][j] + p[i - 1] * p[k] * p[j];
          tries.push(`k=${k}: ${m[i][k]} + ${m[k + 1][j]} + ${p[i - 1]}·${p[k]}·${p[j]} = ${q}`);
          if (q < best) {
            best = q;
            bk = k;
          }
        }
        m[i][j] = best;
        s[i][j] = bk;
        filled++;
        R.snap(`m[${i}, ${j}] (A${i}…A${j}, length ${l}): ${tries.join('; ')}. Minimum ${best} at k = ${bk}, so s[${i}, ${j}] = ${bk}.`, {
          what: `m[${i},${j}] = ${best}, split at k = ${bk}`,
          why: `m[i, j] = min over i ≤ k < j of m[i, k] + m[k+1, j] + p(i−1)·p(k)·p(j): split the chain after Ak, multiply each half optimally (already in the table), then multiply the two results. The highlighted cells are the halves of the best split.`,
          tables: tables([i, j], [
            [i, bk],
            [bk + 1, j],
          ]),
        });
      }
    }
    const paren = (i, j) => (i === j ? `A${i}` : `(${paren(i, s[i][j])}${paren(s[i][j] + 1, j)})`);
    const path = [];
    const walk = (i, j) => {
      if (i === j) return;
      path.push([i, j]);
      walk(i, s[i][j]);
      walk(s[i][j] + 1, j);
    };
    walk(1, n);
    const P = paren(1, n);
    R.snap(`Done. Minimum cost m[1, ${n}] = ${m[1][n]} scalar multiplications. Read the order from s: s[1, ${n}] = ${s[1][n]} splits the whole chain, then split each part the same way: ${P}.`, {
      what: `Answer: ${m[1][n]}, order ${P}`,
      why: 'PRINT-OPTIMAL-PARENS(s, i, j): if i = j print Ai, else print "(", recurse on (i, s[i, j]) and (s[i, j]+1, j), print ")". Time Θ(n³), space Θ(n²).',
      tables: tables(null, null, path),
      note: `Optimal parenthesization: ${P}`,
    });
    return { steps: R.steps, cost: m[1][n], paren: P };
  }

  // ================= LONGEST COMMON SUBSEQUENCE =================
  function lcs(X, Y, title) {
    const mN = X.length;
    const nN = Y.length;
    const c = grid(mN + 1, nN + 1, null);
    const b = grid(mN + 1, nN + 1, '');
    const R = rec(() => [
      ['|X|', mN],
      ['|Y|', nN],
    ]);
    const perCell = mN * nN <= 49;
    const tbl = (focus, deps, path) => [
      {
        label: 'c[i, j] = length of an LCS of X[1..i] and Y[1..j], with the arrow b[i, j]',
        corner: '',
        rows: ['', ...X.split('').map((ch, i) => `${i + 1} ${ch}`)],
        cols: ['', ...Y.split('').map((ch, j) => `${j + 1} ${ch}`)],
        cells: c.map((row, i) => row.map((v, j) => (v == null ? '' : `${b[i][j]}${v}`))),
        cls: c.map((row, i) =>
          row.map((v, j) =>
            focus && focus.some(([a, bb]) => a === i && bb === j) ? 'focus' : (deps || []).some(([a, bb]) => a === i && bb === j) ? 'dep' : (path || []).some(([a, bb]) => a === i && bb === j) ? (b[i][j] === '↖' ? 'path match' : 'path') : '',
          ),
        ),
      },
    ];
    R.phase = title || 'LCS';
    R.snap(`X = ${X} (length ${mN}), Y = ${Y} (length ${nN}). A subsequence keeps the order of characters but may skip some.`, {
      what: 'The input: two strings',
      why: 'Goal: the longest sequence that is a subsequence of both strings. Trying every subsequence of X is 2^m work; DP fills an (m+1)×(n+1) table instead.',
      tables: tbl(),
    });
    for (let i = 0; i <= mN; i++) c[i][0] = 0;
    for (let j = 0; j <= nN; j++) c[0][j] = 0;
    R.snap('Row 0 and column 0 are 0: an empty string has an LCS of length 0 with anything.', { what: 'Base case: first row and column = 0', why: 'c[i, 0] = c[0, j] = 0.', tables: tbl() });
    for (let i = 1; i <= mN; i++) {
      const rowNotes = [];
      for (let j = 1; j <= nN; j++) {
        let msg;
        let deps;
        if (X[i - 1] === Y[j - 1]) {
          c[i][j] = c[i - 1][j - 1] + 1;
          b[i][j] = '↖';
          deps = [[i - 1, j - 1]];
          msg = `c[${i}, ${j}]: X${i} = Y${j} = ${X[i - 1]}, a match. c = c[${i - 1}, ${j - 1}] + 1 = ${c[i][j]}, arrow ↖.`;
        } else if (c[i - 1][j] >= c[i][j - 1]) {
          c[i][j] = c[i - 1][j];
          b[i][j] = '↑';
          deps = [
            [i - 1, j],
            [i, j - 1],
          ];
          msg = `c[${i}, ${j}]: ${X[i - 1]} ≠ ${Y[j - 1]}. Take the larger of up (${c[i - 1][j]}) and left (${c[i][j - 1]}): ${c[i][j]}, arrow ↑ (ties go up).`;
        } else {
          c[i][j] = c[i][j - 1];
          b[i][j] = '←';
          deps = [
            [i - 1, j],
            [i, j - 1],
          ];
          msg = `c[${i}, ${j}]: ${X[i - 1]} ≠ ${Y[j - 1]}. Left (${c[i][j - 1]}) is larger than up (${c[i - 1][j]}): ${c[i][j]}, arrow ←.`;
        }
        rowNotes.push(`${Y[j - 1]}:${b[i][j]}${c[i][j]}`);
        if (perCell)
          R.snap(msg, {
            what: X[i - 1] === Y[j - 1] ? `Match ${X[i - 1]}: diagonal + 1 = ${c[i][j]}` : `No match: max(up, left) = ${c[i][j]}`,
            why: X[i - 1] === Y[j - 1] ? 'If the last characters match, they end some LCS: take the LCS of both strings without them, plus 1.' : 'If they differ, an LCS drops the last character of X or of Y: take the better of the two smaller problems.',
            tables: tbl([[i, j]], deps),
          });
      }
      if (!perCell)
        R.snap(`Row ${i} (X${i} = ${X[i - 1]}): ${rowNotes.join(', ')}.`, {
          what: `Fill row ${i} (${X[i - 1]})`,
          why: 'Match → diagonal + 1 (↖). No match → the larger of up and left (↑ on a tie, else ←).',
          tables: tbl(Array.from({ length: nN }, (_, j) => [i, j + 1])),
        });
    }
    // traceback
    const path = [];
    let i = mN;
    let j = nN;
    let out = '';
    while (i > 0 && j > 0) {
      path.push([i, j]);
      if (b[i][j] === '↖') {
        out = X[i - 1] + out;
        i--;
        j--;
      } else if (b[i][j] === '↑') i--;
      else j--;
    }
    R.snap(`Trace back from c[${mN}, ${nN}] = ${c[mN][nN]} following the arrows. Every ↖ is a character of the LCS: read them from the end. LCS = "${out}", length ${c[mN][nN]}.`, {
      what: `Answer: LCS = ${out} (length ${c[mN][nN]})`,
      why: 'PRINT-LCS follows b from the bottom-right corner: ↖ prints the character and moves diagonally, ↑ moves up, ← moves left. Time Θ(mn) to fill, O(m + n) to trace back. Space Θ(mn).',
      tables: tbl(null, null, path),
      note: `LCS = ${out}, length ${c[mN][nN]}`,
    });
    return { steps: R.steps, len: c[mN][nN], lcs: out };
  }

  // ================= 0/1 KNAPSACK =================
  function knap01(vals, wts, W, title) {
    const n = vals.length;
    const g = [W, ...wts].reduce((a, x) => {
      const f = (x2, y) => (y ? f(y, x2 % y) : x2);
      return f(a, x);
    });
    const caps = Array.from({ length: W / g + 1 }, (_, k) => k * g);
    const V = grid(n + 1, caps.length, null);
    const R = rec(() => [
      ['items', n],
      ['capacity', W],
    ]);
    const perCell = n * caps.length <= 30;
    const tbl = (focus, deps, path) => [
      {
        label: `V[i, w] = best value using items 1..i with capacity w${g > 1 ? ` (columns step by ${g}, the gcd of the weights)` : ''}`,
        corner: 'i \\ w',
        rows: Array.from({ length: n + 1 }, (_, i) => (i === 0 ? '0' : `${i} (w${wts[i - 1]}, v${vals[i - 1]})`)),
        cols: caps.map(String),
        cells: V.map((row) => row.map((v) => (v == null ? '' : String(v)))),
        cls: V.map((row, i) => row.map((v, k) => (focus && focus.some(([a, b]) => a === i && b === k) ? 'focus' : (deps || []).some(([a, b]) => a === i && b === k) ? 'dep' : (path || []).some(([a, b]) => a === i && b === k) ? 'path' : ''))),
      },
    ];
    R.phase = title || '0/1 knapsack';
    R.snap(`Capacity ${W}, ${n} items: ${vals.map((v, i) => `item ${i + 1} (w ${wts[i]}, v ${vals[i]})`).join(', ')}. Each item is taken whole or not at all.`, {
      what: 'The input',
      why: 'Goal: the subset with total weight ≤ W and the largest value. Greedy by v/w can fail here (no fractions), so we use DP over (items considered, capacity).',
      tables: tbl(),
    });
    V[0] = caps.map(() => 0);
    for (let i = 1; i <= n; i++) V[i][0] = 0;
    R.snap('Row 0 (no items) and column 0 (no capacity) are 0.', { what: 'Base case: V[0, w] = V[i, 0] = 0', why: 'With nothing to take, or no room, the value is 0.', tables: tbl() });
    for (let i = 1; i <= n; i++) {
      const notes = [];
      for (let k = 1; k < caps.length; k++) {
        const w = caps[k];
        const skip = V[i - 1][k];
        let msg;
        let deps = [[i - 1, k]];
        if (wts[i - 1] > w) {
          V[i][k] = skip;
          msg = `V[${i}, ${w}]: item ${i} weighs ${wts[i - 1]} > ${w}, so it cannot fit. Copy from above: ${skip}.`;
        } else {
          const kk = (w - wts[i - 1]) / g;
          const take = V[i - 1][kk] + vals[i - 1];
          deps = [
            [i - 1, k],
            [i - 1, kk],
          ];
          V[i][k] = Math.max(skip, take);
          msg = `V[${i}, ${w}] = max(skip = V[${i - 1}, ${w}] = ${skip}, take = V[${i - 1}, ${w - wts[i - 1]}] + ${vals[i - 1]} = ${take}) = ${V[i][k]}.`;
        }
        notes.push(V[i][k]);
        if (perCell)
          R.snap(msg, {
            what: `V[${i},${w}] = ${V[i][k]}`,
            why: 'V[i, w] = V[i−1, w] if wi > w; otherwise max(V[i−1, w], V[i−1, w − wi] + vi): either leave item i out, or put it in and fill the remaining w − wi as well as possible with the earlier items.',
            tables: tbl([[i, k]], deps),
          });
      }
      if (!perCell)
        R.snap(`Row ${i} (item ${i}: w ${wts[i - 1]}, v ${vals[i - 1]}): ${caps.slice(1).map((w, k) => `${w}→${notes[k]}`).join(', ')}.`, {
          what: `Fill row ${i} (item ${i})`,
          why: 'For each capacity w: if the item does not fit, copy the cell above; otherwise take the larger of "skip" (above) and "take" (above, w − wi columns to the left, plus vi).',
          tables: tbl(caps.slice(1).map((_, k) => [i, k + 1])),
        });
    }
    // traceback
    const path = [];
    const chosen = [];
    let k = caps.length - 1;
    for (let i = n; i >= 1; i--) {
      path.push([i, k]);
      if (V[i][k] !== V[i - 1][k]) {
        chosen.unshift(i);
        k -= wts[i - 1] / g;
      }
    }
    const best = V[n][caps.length - 1];
    const xs = vals.map((_, i) => (chosen.includes(i + 1) ? 1 : 0));
    R.snap(`Trace back from V[${n}, ${W}] = ${best}: if V[i, w] ≠ V[i−1, w], item i was taken (go to w − wi); otherwise it was not. Items taken: ${chosen.join(', ')} (x = (${xs.join(', ')})), total weight ${chosen.reduce((a, i) => a + wts[i - 1], 0)}, value ${best}.`, {
      what: `Answer: value ${best}, items {${chosen.join(', ')}}`,
      why: `Time and space Θ(n·W) (pseudo-polynomial: it grows with the number W, not just with n). Here ${n + 1} × ${caps.length} cells.`,
      tables: tbl(null, null, path),
      note: `Take items {${chosen.join(', ')}}: value ${best}`,
    });
    return { steps: R.steps, value: best, items: chosen };
  }

  // ================= FLOYD–WARSHALL =================
  function floyd(nodes, edges, title) {
    const n = nodes.length;
    const idx = Object.fromEntries(nodes.map((v, i) => [v, i]));
    const D = grid(n, n, INF);
    const P = grid(n, n, null);
    for (let i = 0; i < n; i++) D[i][i] = 0;
    for (const [u, v, w] of edges) {
      D[idx[u]][idx[v]] = w;
      P[idx[u]][idx[v]] = u;
    }
    const R = rec(() => [['vertices', n]]);
    const tbl = (k, changed) => [
      {
        label: k == null ? 'D(0) = the weight matrix W' : `D(${k}): paths whose middle vertices are all in {${nodes.slice(0, k).join(', ')}}`,
        corner: '',
        rows: nodes.map(String),
        cols: nodes.map(String),
        cells: D.map((row) => row.map(show)),
        cls: D.map((row, i) => row.map((_, j) => ((changed || []).some(([a, b]) => a === i && b === j) ? 'new' : k != null && (i === k - 1 || j === k - 1) ? 'dep' : ''))),
      },
    ];
    R.phase = title || 'Floyd–Warshall';
    R.snap(`D(0) is the weight matrix: 0 on the diagonal, w(i, j) for each edge, ∞ where there is no edge.`, {
      what: 'Start: D(0) = W',
      why: 'Goal: the shortest distance between every pair of vertices. d(k)[i, j] = shortest i→j path using only vertices 1..k in the middle.',
      tables: tbl(null),
    });
    for (let k = 0; k < n; k++) {
      const changed = [];
      const notes = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          if (D[i][k] + D[k][j] < D[i][j]) {
            notes.push(`d[${nodes[i]},${nodes[j]}]: ${show(D[i][j])} → ${D[i][k]} + ${D[k][j]} = ${D[i][k] + D[k][j]}`);
            D[i][j] = D[i][k] + D[k][j];
            P[i][j] = P[k][j];
            changed.push([i, j]);
          }
        }
      R.snap(
        notes.length
          ? `k = ${nodes[k]}: allow ${nodes[k]} as a middle vertex. For each pair, d[i, j] = min(d[i, j], d[i, ${nodes[k]}] + d[${nodes[k]}, j]). Changes: ${notes.join('; ')}.`
          : `k = ${nodes[k]}: allow ${nodes[k]} as a middle vertex. No pair gets shorter through ${nodes[k]}, so D(${k + 1}) = D(${k}).`,
        {
          what: notes.length ? `D(${k + 1}): ${notes.length} entr${notes.length > 1 ? 'ies' : 'y'} improved via ${nodes[k]}` : `D(${k + 1}): nothing improves via ${nodes[k]}`,
          why: `d(k)[i, j] = min(d(k−1)[i, j], d(k−1)[i, k] + d(k−1)[k, j]). Shortcut: only row ${nodes[k]} and column ${nodes[k]} (highlighted) are used, and they do not change in this round.`,
          tables: tbl(k + 1, changed),
        },
      );
    }
    const neg = D.some((row, i) => row[i] < 0);
    R.snap(neg ? 'A diagonal entry is negative: the graph has a negative cycle, so shortest paths are not defined.' : `Done. D(${n}) holds the shortest distance between every pair of vertices.`, {
      what: neg ? 'Negative cycle detected' : `Answer: D(${n})`,
      why: 'Time Θ(n³): three nested loops over k, i, j. Space Θ(n²) (one matrix can be updated in place). Works with negative edges but not negative cycles.',
      tables: tbl(n),
    });
    return { steps: R.steps, D: D.map((r) => r.slice()), neg };
  }


  // ================= MEMOIZATION vs TABULATION (Fibonacci, factorial) =================
  let uid = 500000;
  function recTree(kind, n, mode, title, n2) {
    // kind 'fib' | 'fact'; mode 'plain' | 'memo'
    const memo = {};
    let calls = 0;
    let hits = 0;
    const roots = [];
    const R = {
      phase: title || '',
      steps: [],
      snap(msg, o) {
        const clone = (x) => ({ id: x.id, key: x.key, mark: false, label: x.label || null, edge: null, ch: x.ch.map(clone) });
        R.steps.push({
          phase: R.phase,
          msg,
          what: o.what || null,
          why: o.why || null,
          roots: roots.map(clone),
          min: null,
          focus: o.focus || [],
          link: o.link || [],
          table: mode === 'memo' ? { label: 'memo[ ] (cache)', cells: Object.keys(memo).length ? Object.keys(memo).sort((a, b) => a - b).map((k) => [`${kind === 'fib' ? 'F' : 'f'}(${k})`, memo[k]]) : [['empty', '–']] } : null,
          stats: [
            ['calls', calls],
            ...(mode === 'memo' ? [['cache hits', hits]] : []),
          ],
        });
      },
    };
    const F = kind === 'fib' ? 'fib' : 'fact';
    function call(k, parent) {
      calls++;
      const node = { id: ++uid, key: k, label: null, ch: [] };
      if (parent) parent.ch.push(node);
      else roots.push(node);
      if (mode === 'memo' && memo[k] != null) {
        hits++;
        node.label = `=${memo[k]} ✓`;
        R.snap(`${F}(${k}) is already in memo: return ${memo[k]} at once, no recursion.`, { focus: [node.id], link: [node.id], what: `Cache hit: ${F}(${k}) = ${memo[k]}`, why: 'Memoization: each subproblem is solved once and stored; every later call just looks it up in O(1).' });
        return memo[k];
      }
      const base = kind === 'fib' ? k <= 1 : k <= 1;
      if (base) {
        const v = kind === 'fib' ? k : 1;
        node.label = `=${v}`;
        if (mode === 'memo') memo[k] = v;
        R.snap(`${F}(${k}) is a base case: return ${v}.`, { focus: [node.id], what: `Base case ${F}(${k}) = ${v}`, why: kind === 'fib' ? 'F(0) = 0 and F(1) = 1 stop the recursion.' : '0! = 1! = 1 stops the recursion.' });
        return v;
      }
      R.snap(kind === 'fib' ? `Call ${F}(${k}): it needs ${F}(${k - 1}) and ${F}(${k - 2}).` : `Call ${F}(${k}): it needs ${F}(${k - 1}), then multiplies by ${k}.`, {
        focus: [node.id],
        what: `Call ${F}(${k})`,
        why: kind === 'fib' ? 'F(n) = F(n−1) + F(n−2). Top-down: start from the big problem and recurse into smaller ones.' : 'n! = n × (n−1)!. Top-down recursion.',
      });
      let v;
      if (kind === 'fib') v = call(k - 1, node) + call(k - 2, node);
      else v = k * call(k - 1, node);
      node.label = `=${v}`;
      if (mode === 'memo') memo[k] = v;
      R.snap(
        kind === 'fib'
          ? `${F}(${k}) = ${F}(${k - 1}) + ${F}(${k - 2}) = ${v}.${mode === 'memo' ? ` Store memo[${k}] = ${v}.` : ''}`
          : `${F}(${k}) = ${k} × ${F}(${k - 1}) = ${v}.${mode === 'memo' ? ` Store memo[${k}] = ${v}.` : ''}`,
        { focus: [node.id], what: `${F}(${k}) returns ${v}`, why: mode === 'memo' ? 'Save the answer before returning, so no one ever computes it again.' : 'Plain recursion forgets this answer as soon as it returns.' },
      );
      return v;
    }
    R.snap(
      mode === 'memo'
        ? `Top-down with memoization: compute ${F}(${n}) by recursion, but keep a table memo[ ] of answers already found.`
        : `Plain recursion: compute ${F}(${n}) straight from the recurrence, with no table.`,
      {
        what: mode === 'memo' ? 'Memoization (top-down DP)' : 'Plain recursion',
        why: mode === 'memo' ? 'Memoization = recursion + a cache. Before solving a subproblem, look it up; after solving it, store it.' : kind === 'fib' ? 'Watch how often the same call appears: that repeated work is what DP removes.' : 'Each value is needed once per call chain.',
      },
    );
    const v = call(n, null);
    if (n2 != null) {
      R.snap(`Now a second question: ${F}(${n2}). The memo still holds ${F}(1) … ${F}(${n}).`, { what: `Second query: ${F}(${n2})`, why: 'Factorial has no overlapping subproblems inside one call, so memoization only pays off when values are asked for again.' });
      call(n2, null);
    }
    const total = kind === 'fib' && mode === 'plain' ? ` Plain recursion makes ${calls} calls: it grows like φⁿ ≈ 1.618ⁿ (exponential), because the same subproblems are solved again and again.` : '';
    R.snap(`${F}(${n2 != null ? n2 : n}) = ${n2 != null ? (function f(k) { return k <= 1 ? 1 : k * f(k - 1); })(n2) : v}. Calls made: ${calls}${mode === 'memo' ? `, cache hits: ${hits}` : ''}.${total}`, {
      what: `Done: ${calls} calls`,
      why: mode === 'memo' ? (kind === 'fib' ? `With memo, each F(k) is computed once: O(n) time, O(n) space for the memo plus O(n) recursion stack.` : 'O(n) time and space. The second query cost only a few calls instead of starting from scratch.') : kind === 'fib' ? 'T(n) = T(n−1) + T(n−2) + O(1) gives exponential time O(φⁿ) (often written O(2ⁿ)). Memoization or tabulation brings it down to O(n).' : 'Factorial: O(n) time, O(n) stack.',
    });
    return { steps: R.steps, calls, hits, value: v };
  }

  function tab(kind, n, title) {
    const T = Array(n + 1).fill(null);
    const R = rec(() => [['cells filled', T.filter((x) => x != null).length]]);
    const name = kind === 'fib' ? 'F' : 'f';
    const tbl = (focus, deps) => [
      {
        label: kind === 'fib' ? 'F[i] = F[i−1] + F[i−2]' : 'f[i] = i × f[i−1]',
        corner: 'i',
        rows: [name],
        cols: T.map((_, i) => String(i)),
        cells: [T.map((v) => (v == null ? '' : String(v)))],
        cls: [T.map((_, i) => (focus === i ? 'focus' : (deps || []).includes(i) ? 'dep' : ''))],
      },
    ];
    R.phase = title || 'Tabulation';
    R.snap(`Bottom-up tabulation: make an array ${name}[0..${n}] and fill it from the smallest index up. No recursion at all.`, {
      what: 'Tabulation (bottom-up DP)',
      why: 'Solve the smallest subproblems first, so that every value a cell needs is already in the table when we reach it.',
      tables: tbl(),
    });
    if (kind === 'fib') {
      T[0] = 0;
      T[1] = 1;
      R.snap('Base cases: F[0] = 0, F[1] = 1.', { what: 'Fill the base cases', why: 'They start the table.', tables: tbl(1, [0]) });
      for (let i = 2; i <= n; i++) {
        T[i] = T[i - 1] + T[i - 2];
        R.snap(`F[${i}] = F[${i - 1}] + F[${i - 2}] = ${T[i - 1]} + ${T[i - 2]} = ${T[i]}.`, { what: `F[${i}] = ${T[i]}`, why: 'Each cell uses the two cells just before it, which are already filled. One addition per cell.', tables: tbl(i, [i - 1, i - 2]) });
      }
    } else {
      T[0] = 1;
      R.snap('Base case: f[0] = 1 (0! = 1).', { what: 'Fill the base case', why: 'It starts the table.', tables: tbl(0) });
      for (let i = 1; i <= n; i++) {
        T[i] = i * T[i - 1];
        R.snap(`f[${i}] = ${i} × f[${i - 1}] = ${i} × ${T[i - 1]} = ${T[i]}.`, { what: `f[${i}] = ${T[i]}`, why: 'Each cell uses only the cell before it.', tables: tbl(i, [i - 1]) });
      }
    }
    R.snap(`Done: ${name}[${n}] = ${T[n]}. ${n + 1} cells, each filled once.`, {
      what: `Answer: ${name}(${n}) = ${T[n]}`,
      why: kind === 'fib' ? 'O(n) time, O(n) space, no recursion stack. Since each cell needs only the last two, two variables are enough: O(1) space.' : 'O(n) time, O(n) space (or O(1) with one running product).',
      tables: tbl(n),
    });
    return { steps: R.steps, value: T[n] };
  }

  const MEMO_LEVELS = [
    { id: 1, title: 'Fibonacci: plain recursion', level: 'Easy', learn: 'fib(5) straight from F(n) = F(n−1) + F(n−2). It makes 15 calls; fib(2) alone is computed 3 times. This repeated work is called overlapping subproblems.', run: () => recTree('fib', 5, 'plain', 'fib(5), plain recursion') },
    { id: 2, title: 'Fibonacci: memoization (top-down)', level: 'Easy', learn: 'fib(6) with a memo table. The left branch computes each value once; every right-hand call is a cache hit (✓). 11 calls instead of 25.', run: () => recTree('fib', 6, 'memo', 'fib(6), memoization') },
    { id: 3, title: 'Fibonacci: tabulation (bottom-up)', level: 'Easy', learn: 'Fill F[0..10] from left to right: each cell is the sum of the two before it. No recursion. F(10) = 55.', run: () => tab('fib', 10, 'fib(10), tabulation') },
    { id: 4, title: 'Factorial: memoization', level: 'Medium', learn: 'fact(5) with a memo, then fact(7). Inside one call there is no repeated work; the memo pays off on the second question, which stops at fact(5) ✓.', run: () => recTree('fact', 5, 'memo', 'fact(5) then fact(7), memoization', 7) },
    { id: 5, title: 'Factorial: tabulation', level: 'Medium', learn: 'Fill f[0..6] with f[i] = i × f[i−1]. 6! = 720.', run: () => tab('fact', 6, 'fact(6), tabulation') },
    { id: 6, title: 'Boss: fib(6) without memo', level: 'Boss', learn: 'Plain recursion for fib(6): 25 calls, against 11 with memoization (level 2) and 7 table cells with tabulation. Compare the trees.', run: () => recTree('fib', 6, 'plain', 'fib(6), plain recursion') },
  ];

  // ================= levels =================
  const MCM_LEVELS = [
    { id: 1, title: 'Three matrices', level: 'Easy', learn: 'A1: 10×20, A2: 20×30, A3: 30×40. Only two orders exist: (A1A2)A3 costs 6000 + 12000 = 18000, A1(A2A3) costs 24000 + 8000 = 32000. The table finds 18000.', p: [10, 20, 30, 40] },
    { id: 2, title: 'Four matrices (common exam)', level: 'Medium', learn: 'p = (5, 4, 6, 2, 7): A1 5×4, A2 4×6, A3 6×2, A4 2×7. Answer 158 with ((A1(A2A3))A4).', p: [5, 4, 6, 2, 7] },
    { id: 3, title: 'Exam: four matrices', level: 'Medium', learn: 'p = (13, 5, 89, 3, 34): A1 13×5, A2 5×89, A3 89×3, A4 3×34. Answer 2856 with ((A1(A2A3))A4).', p: [13, 5, 89, 3, 34] },
    { id: 4, title: 'Five matrices', level: 'Hard', learn: 'p = (4, 10, 3, 12, 20, 7). Ten cells to fill, diagonal by diagonal. Answer 1344.', p: [4, 10, 3, 12, 20, 7] },
    { id: 5, title: 'Boss: the CLRS example', level: 'Boss', learn: 'CLRS Figure 15.5: p = (30, 35, 15, 5, 10, 20, 25), six matrices. Answer 15125 with ((A1(A2A3))((A4A5)A6)).', p: [30, 35, 15, 5, 10, 20, 25] },
  ];
  const LCS_LEVELS = [
    { id: 1, title: 'Short strings', level: 'Easy', learn: 'X = ABC, Y = AC. The LCS is AC (length 2).', X: 'ABC', Y: 'AC' },
    { id: 2, title: 'stone and longest', level: 'Medium', learn: 'X = STONE, Y = LONGEST. The LCS is ONE (length 3): O, N and E appear in this order in both words.', X: 'STONE', Y: 'LONGEST' },
    { id: 3, title: 'Common exam strings', level: 'Medium', learn: 'X = AGGTAB, Y = GXTXAYB. The LCS is GTAB (length 4).', X: 'AGGTAB', Y: 'GXTXAYB' },
    { id: 4, title: 'Boss: the CLRS example', level: 'Boss', learn: 'CLRS Figure 15.8: X = ABCBDAB, Y = BDCABA. The LCS is BCBA (length 4); with the CLRS tie rule (↑ on ties) the traceback gives BCBA.', X: 'ABCBDAB', Y: 'BDCABA' },
  ];
  const KNAP_LEVELS = [
    { id: 1, title: 'Three items', level: 'Easy', learn: 'W = 5, weights (2, 3, 4), values (3, 4, 5). Items 1 and 2 fit together (weight 5) for value 7.', v: [3, 4, 5], w: [2, 3, 4], W: 5 },
    { id: 2, title: 'Common exam: four items', level: 'Medium', learn: 'W = 5, weights (2, 3, 4, 5), values (3, 4, 5, 6). Answer 7 (items 1 and 2).', v: [3, 4, 5, 6], w: [2, 3, 4, 5], W: 5 },
    { id: 3, title: 'Exam paper: val [60, 100, 120] as 0/1', level: 'Medium', learn: 'Your paper question if it means 0/1 knapsack: W = 50, weights (10, 20, 30), values (60, 100, 120). Answer 220 (items 2 and 3), not 240: no fractions allowed. Columns go in steps of 10.', v: [60, 100, 120], w: [10, 20, 30], W: 50 },
    { id: 4, title: 'Exam paper: 10 kg as 0/1', level: 'Hard', learn: 'Your 10 kg question solved as 0/1 knapsack: weights (3, 3, 2, 5, 1), profits (10, 15, 10, 12, 8). Answer 43 (items 1, 2, 3, 5); the fractional answer was 45.4.', v: [10, 15, 10, 12, 8], w: [3, 3, 2, 5, 1], W: 10 },
    { id: 5, title: 'Boss: Horowitz–Sahni example', level: 'Boss', learn: 'n = 3, m = 6, weights (2, 3, 4), profits (1, 2, 5). Answer 6 (items 1 and 3).', v: [1, 2, 5], w: [2, 3, 4], W: 6 },
  ];
  const FW_LEVELS = [
    { id: 1, title: 'Three vertices (Horowitz–Sahni)', level: 'Easy', learn: 'Edges 1→2 (4), 1→3 (11), 2→1 (6), 2→3 (2), 3→1 (3). After k = 2, d[1, 3] drops from 11 to 6 (1→2→3); after k = 3, d[2, 1] drops from 6 to 5 (2→3→1).', nodes: ['1', '2', '3'], edges: [['1', '2', 4], ['1', '3', 11], ['2', '1', 6], ['2', '3', 2], ['3', '1', 3]] },
    { id: 2, title: 'Four vertices (common exam)', level: 'Medium', learn: 'Edges 1→2 (3), 1→4 (7), 2→1 (8), 2→3 (2), 3→1 (5), 3→4 (1), 4→1 (2). Four rounds, k = 1, 2, 3, 4.', nodes: ['1', '2', '3', '4'], edges: [['1', '2', 3], ['1', '4', 7], ['2', '1', 8], ['2', '3', 2], ['3', '1', 5], ['3', '4', 1], ['4', '1', 2]] },
    { id: 3, title: 'Negative edges (CLRS Figure 25.4)', level: 'Hard', learn: 'Five vertices with two negative edges (1→5 = −4, 4→3 = −5) but no negative cycle. Floyd–Warshall handles them.', nodes: ['1', '2', '3', '4', '5'], edges: [['1', '2', 3], ['1', '3', 8], ['1', '5', -4], ['2', '4', 1], ['2', '5', 7], ['3', '2', 4], ['4', '1', 2], ['4', '3', -5], ['5', '4', 6]] },
    { id: 4, title: 'Boss: negative cycle', level: 'Boss', learn: '1→2 (1), 2→3 (−3), 3→1 (1): the cycle weighs −1. A negative number appears on the diagonal.', nodes: ['1', '2', '3'], edges: [['1', '2', 1], ['2', '3', -3], ['3', '1', 1]] },
  ];

  const api = {
    mcm,
    lcs,
    knap01,
    floyd,
    MCM: { LEVELS: MCM_LEVELS, play: (lv) => mcm(lv.p, lv.title).steps },
    LCS: { LEVELS: LCS_LEVELS, play: (lv) => lcs(lv.X, lv.Y, lv.title).steps },
    K01: { LEVELS: KNAP_LEVELS, play: (lv) => knap01(lv.v, lv.w, lv.W, lv.title).steps },
    FW: { LEVELS: FW_LEVELS, play: (lv) => floyd(lv.nodes, lv.edges, lv.title).steps },
    Memo: { LEVELS: MEMO_LEVELS, play: (lv) => lv.run().steps },
    recTree,
    tab,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DP = api;
})(typeof window !== 'undefined' ? window : globalThis);
