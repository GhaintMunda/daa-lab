/* DAA Lab · Binomial heap engine, as in CLRS (2nd ed.) chapter 19:
   BINOMIAL-LINK, BINOMIAL-HEAP-MERGE, BINOMIAL-HEAP-UNION (cases 1–4), INSERT (union with a one-node
   heap), MINIMUM (scan the roots), EXTRACT-MIN (remove the minimum root, reverse its children into H',
   union), DECREASE-KEY (swap keys upward) and DELETE (decrease to −∞, then extract-min).
   Root list is kept in increasing order of degree; a node's children are drawn leftmost = highest degree,
   as in the CLRS figures. Every step records what is done and why. */
(function (root) {
  'use strict';

  let uid = 0;
  const fmt = (k) => (k === -Infinity ? '−∞' : String(k));

  function newHeap() {
    return { roots: [], n: 0 };
  }
  function makeNode(h, key) {
    h.n++;
    return { id: ++uid, key, parent: null, children: [] };
  }
  const degree = (x) => x.children.length;

  /** spec: list of roots, each [key, [children...]] (children leftmost = highest degree) */
  function fromSpec(spec) {
    const h = newHeap();
    const build = (s, parent) => {
      const [key, kids = []] = Array.isArray(s) ? s : [s];
      const x = makeNode(h, key);
      x.parent = parent;
      x.children = kids.map((c) => build(c, x));
      return x;
    };
    h.roots = spec.map((s) => build(s, null));
    return h;
  }

  function clone(x) {
    return { id: x.id, key: x.key, mark: false, ch: x.children.map(clone) };
  }
  const binary = (n) => (n ? n.toString(2) : '0');
  function minRoot(h) {
    let m = null;
    for (const r of h.roots) if (!m || r.key < m.key) m = r;
    return m;
  }

  function recorder(h) {
    const R = {
      h,
      h2: null,
      h2Label: 'H2',
      phase: '',
      steps: [],
      snap(msg, o = {}) {
        const labels = {};
        for (const r of h.roots) labels[r.id] = `B${degree(r)}`;
        if (R.h2) for (const r of R.h2.roots) labels[r.id] = `B${degree(r)}`;
        R.steps.push({
          phase: R.phase,
          msg,
          roots: h.roots.map(clone),
          min: o.min ? o.min.id : null,
          minLabel: 'min',
          h2: R.h2 ? { roots: R.h2.roots.map(clone), min: null, label: R.h2Label } : null,
          bandLabel: R.h2 ? 'H' : '',
          rootLabels: labels,
          focus: (o.focus || []).filter(Boolean).map((x) => x.id),
          link: (o.link || []).filter(Boolean).map((x) => x.id),
          gone: (o.gone || []).map((x) => x.id),
          what: o.what || null,
          why: o.why || null,
          stats: [
            ['nodes n', h.n],
            ['n in binary', binary(h.n)],
            ['trees', h.roots.length],
            ['degrees', h.roots.map(degree).join(', ') || '–'],
          ],
        });
      },
    };
    return R;
  }

  /** BINOMIAL-LINK(y, z): y becomes the leftmost child of z. */
  function link(y, z) {
    y.parent = z;
    z.children.unshift(y);
  }

  /** Union h with h2 (h2 is consumed). */
  function union(h, h2, R, label) {
    R.h2 = h2;
    R.h2Label = label || 'H2';
    if (!h2.roots.length) {
      R.h2 = null;
      return;
    }
    R.snap(
      `Union H with ${R.h2Label}. H has trees of degree ${h.roots.map(degree).join(', ') || 'none'}; ${R.h2Label} has degree ${h2.roots.map(degree).join(', ')}.`,
      {
        focus: h2.roots,
        what: `Union H with ${R.h2Label}`,
        why: 'A binomial heap of n nodes has one B_k for each 1-bit of n in binary. Uniting two heaps works like adding two binary numbers: equal degrees are combined and carried, just like 1 + 1 = 10.',
      },
    );
    // MERGE by degree
    const a = h.roots;
    const b = h2.roots;
    const merged = [];
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
      if (j >= b.length || (i < a.length && degree(a[i]) <= degree(b[j]))) merged.push(a[i++]);
      else merged.push(b[j++]);
    }
    h.roots = merged;
    h.n += h2.n;
    h2.roots = [];
    h2.n = 0;
    R.h2 = null;
    R.snap(`MERGE: put all roots into one list sorted by degree: ${merged.map((r) => `${fmt(r.key)} (B${degree(r)})`).join(', ')}. Two roots may now share a degree.`, {
      what: 'Merge the root lists by degree',
      why: 'Like merging two sorted lists in merge sort. After this, trees of the same degree sit next to each other, so the next pass can find and link them in one sweep.',
    });
    let k = 0; // index of x
    while (k + 1 < h.roots.length) {
      const x = h.roots[k];
      const next = h.roots[k + 1];
      const after = h.roots[k + 2];
      const dx = degree(x);
      if (dx !== degree(next)) {
        R.snap(`x = ${fmt(x.key)} (B${dx}), next = ${fmt(next.key)} (B${degree(next)}): different degrees. CASE 1: move on.`, {
          focus: [x, next],
          what: 'Case 1: different degrees, move on',
          why: 'Only trees of equal degree can be linked. x is the only tree of its degree here, so it stays.',
        });
        k++;
        continue;
      }
      if (after && degree(after) === dx) {
        R.snap(`x = ${fmt(x.key)}, next = ${fmt(next.key)} and the one after (${fmt(after.key)}) are all B${dx}. CASE 2: move on, and link the last two.`, {
          focus: [x, next, after],
          what: `Case 2: three B${dx} in a row, move on`,
          why: 'Three trees of one degree happen when a carry meets two equal trees (like 1 + 1 + 1 in binary). Keep the first one (that bit stays 1) and let the next two combine into the carry.',
        });
        k++;
        continue;
      }
      if (x.key <= next.key) {
        h.roots.splice(k + 1, 1);
        link(next, x);
        R.snap(`x = ${fmt(x.key)} and next = ${fmt(next.key)} are both B${dx}, and ${fmt(x.key)} ≤ ${fmt(next.key)}. CASE 3: LINK, ${fmt(next.key)} becomes the leftmost child of ${fmt(x.key)}, making a B${dx + 1}.`, {
          focus: [x],
          link: [x, next],
          what: `Case 3: link ${fmt(next.key)} under ${fmt(x.key)} → B${dx + 1}`,
          why: 'Two B_k joined under the smaller root make one B_(k+1): heap order holds because the root stays the smaller key, and the new tree has 2^(k+1) nodes. This is the carry in the binary addition.',
        });
      } else {
        h.roots.splice(k, 1);
        link(x, next);
        R.snap(`x = ${fmt(x.key)} and next = ${fmt(next.key)} are both B${dx}, and ${fmt(x.key)} > ${fmt(next.key)}. CASE 4: LINK, ${fmt(x.key)} becomes the leftmost child of ${fmt(next.key)}, making a B${dx + 1}; ${fmt(next.key)} is the new x.`, {
          focus: [next],
          link: [next, x],
          what: `Case 4: link ${fmt(x.key)} under ${fmt(next.key)} → B${dx + 1}`,
          why: 'Same as case 3, but the smaller key is the second tree, so it must be the new root to keep heap order.',
        });
      }
    }
    R.snap(`Done: one tree per degree (${h.roots.map((r) => 'B' + degree(r)).join(', ')}). n = ${h.n} = ${binary(h.n)} in binary.`, {
      what: 'Union finished',
      why: `Every 1-bit of n in binary (${binary(h.n)}) has exactly one tree, so there are at most ⌊lg n⌋ + 1 roots. Union costs O(log n).`,
    });
  }

  function insert(h, key, R) {
    const h2 = newHeap();
    const x = makeNode(h2, key);
    h2.roots = [x];
    R.h2 = h2;
    R.h2Label = "H'";
    R.snap(`Make a one-node heap H' holding ${fmt(key)} (a B0).`, {
      focus: [x],
      what: `Make H' = {${fmt(key)}}`,
      why: 'Insert reuses union: a single node is a binomial heap with one B0. Uniting it with H is exactly "add 1 to n in binary".',
    });
    R.h2 = null;
    union(h, h2, R, "H'");
  }

  function minimum(h, R) {
    if (!h.roots.length) {
      R.snap('The heap is empty.', { what: 'No minimum', why: 'There are no roots.' });
      return null;
    }
    let m = h.roots[0];
    for (const r of h.roots) if (r.key < m.key) m = r;
    R.snap(`Scan the ${h.roots.length} roots (${h.roots.map((r) => fmt(r.key)).join(', ')}): the smallest is ${fmt(m.key)}.`, {
      min: m,
      focus: [m],
      what: `Minimum = ${fmt(m.key)}`,
      why: 'Every tree is heap-ordered, so its smallest key is its root. The minimum is the smallest root; with at most ⌊lg n⌋ + 1 roots this scan is O(log n). (There is no H.min pointer in the CLRS binomial heap.)',
    });
    return m;
  }

  function extractMin(h, R) {
    const x = minimum(h, R);
    if (!x) return null;
    h.roots.splice(h.roots.indexOf(x), 1);
    h.n -= 1 + countBelow(x);
    const kids = x.children.slice().reverse();
    kids.forEach((c) => (c.parent = null));
    x.children = [];
    const h2 = newHeap();
    h2.roots = kids;
    h2.n = kids.reduce((a, c) => a + 1 + countBelow(c), 0);
    R.h2 = h2;
    R.h2Label = "H'";
    R.snap(
      kids.length
        ? `Remove ${fmt(x.key)} from the root list. Its children (${kids
            .slice()
            .reverse()
            .map((c) => `${fmt(c.key)} B${degree(c)}`)
            .join(', ')}) are B${kids.length - 1} … B0; reverse them into a new heap H' sorted by increasing degree.`
        : `Remove ${fmt(x.key)} from the root list. It has no children, so H' is empty.`,
      {
        gone: [x],
        focus: kids,
        what: `Remove ${fmt(x.key)}; its children form H'`,
        why: "The children of a B_k root are B_(k−1), …, B1, B0: they are already a valid binomial heap, just listed in decreasing degree. Reversing the list puts them in the order a root list needs.",
      },
    );
    R.h2 = null;
    if (kids.length) union(h, h2, R, "H'");
    else
      R.snap(`Done. n = ${h.n}.`, { what: 'Extract-min finished', why: 'Nothing to union.' });
    return x;
  }
  function countBelow(x) {
    return x.children.reduce((a, c) => a + 1 + countBelow(c), 0);
  }

  function decreaseKey(h, x, k, R) {
    if (k > x.key) throw new Error(`new key ${fmt(k)} is greater than current key ${fmt(x.key)}`);
    const old = x.key;
    x.key = k;
    R.snap(`Change the key ${fmt(old)} to ${fmt(k)}.`, {
      focus: [x],
      what: `Lower ${fmt(old)} to ${fmt(k)}`,
      why: 'The key got smaller, so it may now be smaller than its parent: heap order can only break on the way up.',
    });
    let y = x;
    let z = y.parent;
    while (z && y.key < z.key) {
      const a = y.key;
      const b = z.key;
      y.key = b;
      z.key = a;
      R.snap(`${fmt(a)} < its parent ${fmt(b)}: SWAP the two keys. ${fmt(a)} moves up one level.`, {
        focus: [z],
        link: [y, z],
        what: `Swap ${fmt(a)} with its parent ${fmt(b)}`,
        why: 'Like bubbling up in a binary heap. The tree shape never changes, only the keys move, and a binomial tree has height k ≤ lg n, so this takes O(log n).',
      });
      y = z;
      z = y.parent;
    }
    R.snap(z ? `${fmt(y.key)} ≥ its parent ${fmt(z.key)}: heap order holds. Done.` : `${fmt(y.key)} reached the root of its tree. Done.`, {
      focus: [y],
      what: 'Heap order restored',
      why: z ? 'Bubbling stops as soon as the parent is not larger.' : 'A root has no parent, so there is nothing more to compare.',
    });
  }

  function del(h, x, R) {
    const k = x.key;
    R.snap(`DELETE ${fmt(k)} = DECREASE-KEY(${fmt(k)}, −∞), then EXTRACT-MIN.`, {
      focus: [x],
      what: `Delete ${fmt(k)} in two moves`,
      why: '−∞ is smaller than every key, so it bubbles up to a root and is then the minimum; extract-min removes it. Both parts are O(log n).',
    });
    const p = R.phase;
    R.phase = `${p} · part 1: decrease-key to −∞`;
    decreaseKey(h, x, -Infinity, R);
    R.phase = `${p} · part 2: extract-min`;
    extractMin(h, R);
    R.phase = p;
  }

  function find(h, op) {
    let hit = null;
    const walk = (x) => {
      if (hit) return;
      if ((op.id != null && x.id === op.id) || (op.id == null && x.key === op.key)) hit = x;
      x.children.forEach(walk);
    };
    h.roots.forEach(walk);
    if (!hit) throw new Error(`no node with key ${fmt(op.key)}`);
    return hit;
  }

  function run(h, op, R) {
    if (op.type === 'insert') {
      R.phase = `Insert ${fmt(op.key)}`;
      insert(h, op.key, R);
    } else if (op.type === 'extract') {
      R.phase = 'Extract-min';
      extractMin(h, R);
    } else if (op.type === 'minimum') {
      R.phase = 'Minimum';
      minimum(h, R);
    } else if (op.type === 'union') {
      R.phase = 'Union(H, H2)';
      union(h, op.h2, R, 'H2');
    } else if (op.type === 'decrease') {
      const x = find(h, op);
      R.phase = `Decrease-key ${fmt(x.key)} → ${fmt(op.to)}`;
      decreaseKey(h, x, op.to, R);
    } else if (op.type === 'delete') {
      const x = find(h, op);
      R.phase = `Delete ${fmt(x.key)}`;
      del(h, x, R);
    }
  }
  function apply(h, ops) {
    const R = recorder(h);
    ops.forEach((op) => run(h, op, R));
    return h;
  }

  function check(h) {
    const errs = [];
    let count = 0;
    const walk = (x, parent) => {
      count++;
      if (x.parent !== parent) errs.push(`bad parent pointer at ${fmt(x.key)}`);
      const k = degree(x);
      x.children.forEach((c, i) => {
        if (c.key < x.key) errs.push(`heap order broken: ${fmt(c.key)} under ${fmt(x.key)}`);
        if (degree(c) !== k - 1 - i) errs.push(`child ${i} of ${fmt(x.key)} should have degree ${k - 1 - i}`);
        walk(c, x);
      });
    };
    let last = -1;
    for (const r of h.roots) {
      if (degree(r) <= last) errs.push('root degrees not strictly increasing');
      last = degree(r);
      walk(r, null);
      if (1 + countBelow(r) !== 2 ** degree(r)) errs.push(`tree at ${fmt(r.key)} is not a binomial tree`);
    }
    if (count !== h.n) errs.push(`n is ${h.n} but there are ${count} nodes`);
    return errs;
  }
  function shape(h) {
    const s = (x) => [x.key, x.children.map(s)];
    return h.roots.map(s);
  }

  // ---------- levels ----------
  // CLRS (2nd ed.) Figure 19.3(a): 13 nodes = 1101 in binary → B0, B2, B3.
  const FIG = [10, [1, [[12, [18]], 25]], [6, [[8, [[11, [27]], 17]], [14, [38]], 29]]];
  const ins = (keys) => keys.map((key) => ({ type: 'insert', key }));

  const LEVELS = [
    {
      id: 1,
      title: 'Building B0 to B3',
      level: 'Easy',
      learn: 'Insert 5, 9, 3, 12, 7, 15, 1, 10 into an empty heap. Watch the trees B0, B1, B2 and finally one B3 appear: n = 8 = 1000 in binary, so one tree is left.',
      build: () => ({ h: newHeap() }),
      ops: () => ins([5, 9, 3, 12, 7, 15, 1, 10]),
    },
    {
      id: 2,
      title: 'Insert is binary +1',
      level: 'Easy',
      learn: 'The heap has 7 nodes (111 in binary: B0, B1, B2). Insert 4: the carry runs all the way up, like 111 + 1 = 1000, leaving a single B3.',
      build: () => ({ h: apply(newHeap(), ins([20, 8, 14, 3, 17, 11, 6])) }),
      ops: () => ins([4]),
    },
    {
      id: 3,
      title: 'Union: cases 1 to 4',
      level: 'Medium',
      learn: 'H has 7 nodes (111: B0, B1, B2) and H2 has 14 nodes (1110: B1, B2, B3). 7 + 14 = 21 = 10101 in binary, so the result is a B0, a B2 and a B4. All four union cases appear.',
      build: () => ({ h: apply(newHeap(), ins([12, 30, 7, 25, 18, 41, 9])), h2: apply(newHeap(), ins([15, 28, 6, 33, 22, 44, 13, 19, 36, 11, 27, 50, 40, 2])) }),
      ops: (ctx) => [{ type: 'union', h2: ctx.h2 }],
    },
    {
      id: 4,
      title: 'Minimum and extract-min',
      level: 'Medium',
      learn: 'CLRS Figure 19.3: 13 nodes in a B0, B2 and B3. Find the minimum by scanning the roots, then extract it: its children become H\' and are united back in.',
      build: () => ({ h: fromSpec(FIG) }),
      ops: () => [{ type: 'minimum' }, { type: 'extract' }],
    },
    {
      id: 5,
      title: 'Extract-min from a B3',
      level: 'Hard',
      learn: 'A heap of 11 nodes (B0, B1, B3). The minimum is the B3 root, so its three children B2, B1, B0 all go back into the heap, and the union has several carries.',
      build: () => ({ h: apply(newHeap(), ins([16, 4, 27, 13, 9, 30, 2, 21, 35, 19, 8])) }),
      ops: () => [{ type: 'extract' }],
    },
    {
      id: 6,
      title: 'Decrease-key bubbles up',
      level: 'Medium',
      learn: 'In the Figure 19.3 heap, decrease 27 to 7. It is smaller than its parent 11, then smaller than 8, so it swaps up twice and stops under 6.',
      build: () => ({ h: fromSpec(FIG) }),
      ops: () => [{ type: 'decrease', key: 27, to: 7 }],
    },
    {
      id: 7,
      title: 'Delete',
      level: 'Hard',
      learn: 'Delete 17 from the Figure 19.3 heap: decrease it to −∞, bubble it to the root of the B3, then extract-min splits that B3 into H\' and unions it back.',
      build: () => ({ h: fromSpec(FIG) }),
      ops: () => [{ type: 'delete', key: 17 }],
    },
    {
      id: 8,
      title: 'Boss: full exam question',
      level: 'Boss',
      learn: 'Insert 14, 3, 27, 8, 19, 5, 40 (n = 7). Then extract-min, decrease 40 to 2, and delete 19. Every operation in one run.',
      build: () => ({ h: newHeap() }),
      ops: () => ins([14, 3, 27, 8, 19, 5, 40]).concat([{ type: 'extract' }, { type: 'decrease', key: 40, to: 2 }, { type: 'delete', key: 19 }]),
    },
  ];

  function playLevel(level) {
    const ctx = level.build();
    const R = recorder(ctx.h);
    R.phase = 'Start';
    if (ctx.h2) {
      R.h2 = ctx.h2;
      R.h2Label = 'H2';
    }
    R.snap(level.learn, { what: 'Starting heap', why: 'Each root is labelled with its tree type B_k (a binomial tree with 2^k nodes).' });
    R.h2 = null;
    for (const op of level.ops(ctx)) run(ctx.h, op, R);
    R.phase = 'Done';
    R.snap('Level complete. Press Restart to watch it again, or pick the next level.', {});
    return { steps: R.steps, heap: ctx.h };
  }
  function randomHeap(rand = Math.random) {
    const used = new Set();
    while (used.size < 13) used.add(1 + Math.floor(rand() * 98));
    return apply(newHeap(), ins([...used]));
  }

  const api = { newHeap, fromSpec, recorder, run, apply, check, shape, LEVELS, FIG, playLevel, randomHeap, minRoot, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Binomial = api;
})(typeof window !== 'undefined' ? window : globalThis);
