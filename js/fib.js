/* DAA Lab · Fibonacci heap engine.
   Follows CLRS (3rd ed.) chapter 19 exactly: FIB-HEAP-INSERT, UNION, EXTRACT-MIN, CONSOLIDATE, LINK,
   DECREASE-KEY, CUT, CASCADING-CUT, DELETE. Every operation records snapshots (steps) with an explanation,
   and optional "predict" questions, so the player can replay it slowly.
   Root-list order matches the CLRS figures: a new root goes just left of H.min, the children of the
   removed min take its place, and CONSOLIDATE starts at the root right of the removed min. */
(function (root) {
  'use strict';

  let uid = 0;
  const fmt = (k) => (k === -Infinity ? '−∞' : String(k));

  function newHeap() {
    return { roots: [], min: null, n: 0 };
  }

  function makeNode(h, key, mark) {
    const x = { id: ++uid, key, parent: null, children: [], mark: !!mark };
    h.n++;
    return x;
  }

  /** Build a heap from a nested spec: [key, [children...], marked?] or a bare number. Min = smallest root. */
  function fromSpec(spec) {
    const h = newHeap();
    const build = (s, parent) => {
      const [key, kids = [], mark = false] = Array.isArray(s) ? s : [s];
      const x = makeNode(h, key, mark);
      x.parent = parent;
      x.children = kids.map((c) => build(c, x));
      return x;
    };
    h.roots = spec.map((s) => build(s, null));
    h.min = h.roots.reduce((m, r) => (m === null || r.key < m.key ? r : m), null);
    return h;
  }

  function clone(x) {
    return { id: x.id, key: x.key, mark: x.mark, ch: x.children.map(clone) };
  }
  function countNodes(x) {
    return 1 + x.children.reduce((a, c) => a + countNodes(c), 0);
  }
  function countMarks(x) {
    return (x.mark ? 1 : 0) + x.children.reduce((a, c) => a + countMarks(c), 0);
  }
  function findByKey(h, key) {
    let hit = null;
    const walk = (x) => {
      if (hit) return;
      if (x.key === key) hit = x;
      x.children.forEach(walk);
    };
    h.roots.forEach(walk);
    return hit;
  }
  function findById(h, id) {
    let hit = null;
    const walk = (x) => {
      if (hit) return;
      if (x.id === id) hit = x;
      x.children.forEach(walk);
    };
    h.roots.forEach(walk);
    return hit;
  }

  /** Recorder: collects steps. Each step is a full picture of the heap(s) plus the explanation. */
  function recorder(h) {
    const R = {
      h,
      h2: null,
      phase: '',
      steps: [],
      snap(msg, o = {}) {
        const t = h.roots.length;
        const m = h.roots.reduce((a, r) => a + countMarks(r), 0);
        R.steps.push({
          phase: R.phase,
          msg,
          roots: h.roots.map(clone),
          min: o.min !== undefined ? o.min : h.min ? h.min.id : null,
          h2: R.h2 ? { roots: R.h2.roots.map(clone), min: R.h2.min ? R.h2.min.id : null } : null,
          A: o.A ? o.A.map((x) => (x ? fmt(x.key) : null)) : null,
          focus: o.focus || [],
          link: o.link || [],
          gone: o.gone || [],
          quiz: o.quiz || null,
          what: o.what || null, // short headline for the step popup
          why: o.why || null, // the reason, shown under it
          stats: { n: h.n, t, m, phi: t + 2 * m },
        });
      },
    };
    return R;
  }

  /** Put x into the root list just left of H.min (CLRS figures place new roots there). */
  function addRoot(h, x) {
    x.parent = null;
    const i = h.min ? h.roots.indexOf(h.min) : -1;
    if (i < 0) h.roots.push(x);
    else h.roots.splice(i, 0, x);
  }

  // ---------- INSERT ----------
  function insert(h, key, R) {
    const old = h.min;
    const x = makeNode(h, key, false);
    addRoot(h, x);
    R.snap(
      `Make a new node ${fmt(key)}: degree 0, no parent, no child, unmarked. Add it to the root list as a one-node tree. No comparisons, no bubbling up.`,
      {
        focus: [x.id],
        min: old ? old.id : null,
        what: `Add ${fmt(key)} to the root list as a one-node tree`,
        why: 'Insert is lazy. A Fibonacci heap never merges trees on insert: adding one root to the circular root list changes a few pointers, so it costs O(1). All the tidying is saved for extract-min.',
      },
    );
    let msg;
    if (!old) {
      h.min = x;
      msg = `The heap was empty, so H.min now points to ${fmt(key)}. n = ${h.n}. Cost O(1).`;
    } else if (key < old.key) {
      h.min = x;
      msg = `${fmt(key)} < old minimum ${fmt(old.key)}, so H.min moves to ${fmt(key)}. n = ${h.n}. Cost O(1).`;
    } else {
      msg = `${fmt(key)} ≥ minimum ${fmt(old.key)}, so H.min stays on ${fmt(old.key)}. n = ${h.n}. Cost O(1).`;
    }
    R.snap(msg, {
      focus: [x.id],
      what: !old || key < old.key ? `Point H.min at ${fmt(key)}` : `Keep H.min on ${fmt(old.key)}`,
      why: 'H.min must always point at the smallest root, so Minimum answers in O(1). One comparison is enough: the new key against the old minimum.',
      quiz: old
        ? {
            q: `You inserted ${fmt(key)}. The minimum is ${fmt(old.key)}. Does H.min change?`,
            opts: [`Yes, H.min moves to ${fmt(key)}`, `No, H.min stays on ${fmt(old.key)}`],
            a: key < old.key ? 0 : 1,
          }
        : null,
    });
    return x;
  }

  // ---------- UNION ----------
  function union(h, h2, R) {
    R.h2 = h2;
    R.snap(
      `Two Fibonacci heaps: H1 (top) with minimum ${h.min ? fmt(h.min.key) : 'none'} and H2 (bottom) with minimum ${h2.min ? fmt(h2.min.key) : 'none'}. Union just joins their root lists.`,
      { what: 'Look at the two heaps', why: 'Union (meld) makes one heap holding every key of both. A Fibonacci heap does it without comparing or moving any trees.' },
    );
    const m1 = h.min;
    const m2 = h2.min;
    h.roots = h.roots.concat(h2.roots);
    h.n += h2.n;
    R.h2 = null;
    R.snap(
      `Concatenate the two circular root lists: a constant number of pointer changes. No trees are merged and no keys are compared yet.`,
      {
        focus: h2.roots.map((r) => r.id),
        min: m1 ? m1.id : null,
        what: "Splice H2's root list into H1's",
        why: 'Both root lists are circular doubly linked lists, so joining them is four pointer changes, O(1). The trees stay exactly as they were: they will only be merged later, by consolidation.',
      },
    );
    if (!m1 || (m2 && m2.key < m1.key)) h.min = m2;
    else h.min = m1;
    R.snap(
      `Keep the smaller of the two minimums: H.min = ${fmt(h.min.key)}. n = ${h.n}. Union costs O(1) (the potential does not change).`,
      {
        focus: [h.min.id],
        what: `H.min = ${fmt(h.min.key)}, the smaller of the two minimums`,
        why: "The smallest key of the union is the smaller of the two heaps' minimums, so one comparison finds it. Φ = t + 2m does not change, so union is O(1) amortized too.",
        quiz:
          m1 && m2
            ? {
                q: `H1's minimum is ${fmt(m1.key)} and H2's is ${fmt(m2.key)}. Which one is H.min after the union?`,
                opts: [fmt(m1.key), fmt(m2.key)],
                a: h.min === m1 ? 0 : 1,
              }
            : null,
      },
    );
    h2.roots = [];
    h2.min = null;
    h2.n = 0;
  }

  // ---------- LINK (used by CONSOLIDATE) ----------
  function link(h, y, x) {
    h.roots.splice(h.roots.indexOf(y), 1);
    y.parent = x;
    x.children.unshift(y);
    y.mark = false;
  }

  // ---------- EXTRACT-MIN + CONSOLIDATE ----------
  function extractMin(h, R) {
    const z = h.min;
    if (!z) {
      R.snap('The heap is empty, so there is nothing to extract.', { what: 'Nothing to extract', why: 'H.min is NIL only when the heap has no nodes.' });
      return null;
    }
    R.snap(`H.min points to ${fmt(z.key)}. This is the node we remove.`, {
      focus: [z.id],
      what: `Pick the minimum, ${fmt(z.key)}`,
      why: 'H.min always points at the smallest key, so finding the node to remove costs nothing extra.',
    });

    const kids = z.children.slice();
    const zi = h.roots.indexOf(z);
    kids.forEach((c) => {
      c.parent = null;
    });
    h.roots.splice(zi, 0, ...kids);
    z.children = [];
    R.snap(
      kids.length
        ? `Every child of ${fmt(z.key)} (${kids.map((c) => fmt(c.key)).join(', ')}) moves to the root list, in the place of ${fmt(z.key)}. Their parent pointers become NIL. Marks stay as they are.`
        : `${fmt(z.key)} has no children, so nothing moves up.`,
      {
        focus: kids.map((c) => c.id),
        gone: [z.id],
        what: kids.length ? `Move ${fmt(z.key)}'s children up to the root list` : `${fmt(z.key)} has no children to move`,
        why: kids.length
          ? `Removing ${fmt(z.key)} would leave its children without a parent. Each child is already a valid min-heap-ordered tree, so it can simply become a root.`
          : 'Only children would need a new home. A node with no children can be removed directly.',
      },
    );

    const at = h.roots.indexOf(z);
    h.roots.splice(at, 1);
    h.n--;
    if (!h.roots.length) {
      h.min = null;
      R.snap(`Remove ${fmt(z.key)}. It was the only node, so the heap is now empty.`, { what: 'The heap is now empty', why: 'There are no roots left, so there is nothing to consolidate and H.min becomes NIL.' });
      return z;
    }
    const start = at % h.roots.length;
    const order = h.roots.slice(start).concat(h.roots.slice(0, start));
    h.min = null;
    const A = [];
    R.snap(
      `Remove ${fmt(z.key)} (n = ${h.n}). Now CONSOLIDATE: walk the root list starting at the root right of ${fmt(z.key)} (${fmt(order[0].key)}) and go round once. Table A[d] remembers the root seen with degree d. Two roots of the same degree are linked.`,
      {
        A,
        min: null,
        focus: [order[0].id],
        what: `Remove ${fmt(z.key)} and start CONSOLIDATE`,
        why: 'Lazy inserts and cuts may have left many roots. Consolidation links trees until every root has a different degree, leaving at most D(n) + 1 = O(log n) roots. This is where the work saved by the lazy operations is paid.',
      },
    );

    for (const w of order) {
      let x = w;
      let d = x.children.length;
      if (!A[d]) {
        A[d] = x;
        R.snap(`Root ${fmt(x.key)} has degree ${d}. A[${d}] is empty, so store ${fmt(x.key)} in A[${d}].`, {
          A,
          min: null,
          focus: [x.id],
          what: `Store ${fmt(x.key)} in A[${d}]`,
          why: `A[d] remembers the one root seen so far with degree d. No other root of degree ${d} has been seen, so ${fmt(x.key)} can stay as it is.`,
          quiz: {
            q: `Root ${fmt(x.key)} has degree ${d}. What does CONSOLIDATE do with it?`,
            opts: [`A[${d}] is empty: store it there`, `Link it with the tree in A[${d}]`],
            a: 0,
          },
        });
        continue;
      }
      R.snap(`Root ${fmt(x.key)} has degree ${d}. A[${d}] already holds ${fmt(A[d].key)}, also degree ${d}, so the two must be linked.`, {
        A,
        min: null,
        focus: [x.id, A[d].id],
        what: `${fmt(x.key)} and ${fmt(A[d].key)} clash in A[${d}]`,
        why: 'After consolidation no two roots may have the same degree. Linking equal degrees is what keeps every degree at most O(log n), and so keeps the root list short.',
      });
      while (A[d]) {
        let y = A[d];
        const xk = x.key;
        const yk = y.key;
        const quiz = {
          q: `${fmt(xk)} and ${fmt(yk)} both have degree ${d}. How are they linked?`,
          opts: [`${fmt(yk)} becomes a child of ${fmt(xk)}`, `${fmt(xk)} becomes a child of ${fmt(yk)}`],
          a: xk > yk ? 1 : 0,
        };
        if (x.key > y.key) {
          const t = x;
          x = y;
          y = t;
        }
        link(h, y, x);
        A[d] = null;
        d++;
        const next = A[d];
        R.snap(
          `LINK: the larger root ${fmt(y.key)} becomes a child of the smaller root ${fmt(x.key)} (and ${fmt(y.key)} is unmarked). A[${d - 1}] is cleared. ${fmt(x.key)} now has degree ${d}` +
            (next ? `, and A[${d}] holds ${fmt(next.key)}, so link again.` : '.'),
          {
            A,
            min: null,
            link: [x.id, y.id],
            quiz,
            what: `LINK: ${fmt(y.key)} goes under ${fmt(x.key)}`,
            why: `The smaller key stays on top so heap order holds. ${fmt(y.key)} is unmarked because it has just become a child of another node, so its mark history starts again.`,
          },
        );
      }
      A[d] = x;
      R.snap(`A[${d}] is empty, so store ${fmt(x.key)} in A[${d}].`, {
        A,
        min: null,
        focus: [x.id],
        what: `Store ${fmt(x.key)} (now degree ${d}) in A[${d}]`,
        why: `The new tree has a degree no other root has yet, so the chain of links stops here.`,
      });
    }

    let m = null;
    for (const r of h.roots) if (m === null || r.key < m.key) m = r;
    h.min = m;
    const keys = h.roots.map((r) => fmt(r.key));
    const opts = pickOptions(keys, fmt(m.key));
    R.snap(
      `Consolidation is done: the roots ${keys.join(', ')} all have different degrees. Scan them: the smallest is ${fmt(m.key)}, so H.min = ${fmt(m.key)}.`,
      {
        A,
        focus: [m.id],
        what: `New H.min = ${fmt(m.key)}`,
        why: 'H.min was unknown during consolidation. One scan of the remaining roots (at most D(n) + 1 of them) finds the smallest. Amortized cost of extract-min: O(log n).',
        quiz: { q: 'Consolidation is finished. Which root becomes the new H.min?', opts, a: opts.indexOf(fmt(m.key)) },
      },
    );
    return z;
  }

  function pickOptions(keys, answer) {
    const others = [...new Set(keys.filter((k) => k !== answer))].slice(0, 3);
    const all = others.concat([answer]);
    return all.sort((a, b) => (a === '−∞' ? -1 : b === '−∞' ? 1 : Number(a) - Number(b)));
  }

  // ---------- DECREASE-KEY + CUT + CASCADING-CUT ----------
  function cut(h, x, y) {
    y.children.splice(y.children.indexOf(x), 1);
    addRoot(h, x);
    x.mark = false;
  }

  const CASCADE_OPTS = ['Mark it and stop', 'Cut it too and check its parent', 'Nothing: it is a root, so stop'];

  function decreaseKey(h, x, k, R) {
    if (k > x.key) throw new Error(`new key ${fmt(k)} is greater than current key ${fmt(x.key)}`);
    const old = x.key;
    x.key = k;
    const y = x.parent;
    R.snap(`Change the key of ${fmt(old)} to ${fmt(k)}.`, {
      focus: [x.id],
      what: `Lower the key ${fmt(old)} to ${fmt(k)}`,
      why: "The key only gets smaller, so it is still smaller than all its children. The only thing that can break is the link to its parent.",
    });
    if (y && x.key < y.key) {
      const pk = y.key;
      cut(h, x, y);
      R.snap(
        `${fmt(k)} < its parent ${fmt(pk)}, so heap order is broken. CUT: remove ${fmt(k)} (with its whole subtree) from ${fmt(pk)}'s child list, add it to the root list, and unmark it. ${fmt(pk)} now has degree ${y.children.length}.`,
        {
          focus: [x.id],
          link: [y.id],
          what: `CUT ${fmt(k)} away from ${fmt(pk)}`,
          why: 'A binary heap would bubble the key up in O(log n). A Fibonacci heap just detaches the subtree and makes it a root: roots have no parent, so heap order holds again in O(1).',
          quiz: {
            q: `${fmt(k)}'s parent is ${fmt(pk)}. Is heap order broken?`,
            opts: [`Yes: cut ${fmt(k)} to the root list`, 'No: nothing to fix'],
            a: 0,
          },
        },
      );
      cascadingCut(h, y, R);
    } else if (y) {
      R.snap(`${fmt(k)} ≥ its parent ${fmt(y.key)}, so heap order still holds. Nothing to cut.`, {
        focus: [x.id],
        what: 'No cut needed',
        why: `Heap order only compares a child with its parent. ${fmt(k)} is still not smaller than ${fmt(y.key)}, so the tree stays as it is.`,
        quiz: {
          q: `${fmt(k)}'s parent is ${fmt(y.key)}. Is heap order broken?`,
          opts: [`Yes: cut ${fmt(k)} to the root list`, 'No: nothing to fix'],
          a: 1,
        },
      });
    } else {
      R.snap(`${fmt(k)} is a root, so heap order cannot break. Only H.min may need an update.`, {
        focus: [x.id],
        what: 'A root: nothing to cut',
        why: 'A root has no parent, so no parent can be larger than it.',
      });
    }
    const before = h.min;
    if (x.key < h.min.key) h.min = x;
    R.snap(
      h.min === x && before !== x
        ? `${fmt(k)} < the old minimum ${fmt(before.key)}, so H.min = ${fmt(k)}. Decrease-key is O(1) amortized.`
        : `H.min stays on ${fmt(h.min.key)}. Decrease-key is O(1) amortized.`,
      {
        focus: [h.min.id],
        what: h.min === x && before !== x ? `H.min moves to ${fmt(k)}` : `H.min stays on ${fmt(h.min.key)}`,
        why: 'The lowered key might now be the smallest in the whole heap, so compare it once with H.min. The whole decrease-key is O(1) amortized.',
        quiz:
          before !== x
            ? {
                q: `Last check: the minimum was ${fmt(before.key)}. Does H.min change?`,
                opts: [`Yes, to ${fmt(k)}`, `No, it stays ${fmt(before.key)}`],
                a: x.key < before.key ? 0 : 1,
              }
            : null,
      },
    );
  }

  function cascadingCut(h, y, R) {
    for (;;) {
      const z = y.parent;
      if (!z) {
        R.snap(`${fmt(y.key)} is a root, so the cascading cut stops here. Roots are never marked by it.`, {
          focus: [y.id],
          what: `Stop at the root ${fmt(y.key)}`,
          why: 'Marks exist to limit how many children a node loses while it is someone\'s child. A root is nobody\'s child, so there is nothing to cut it from and no need to mark it.',
          quiz: { q: `${fmt(y.key)} just lost a child, and ${fmt(y.key)} is a root. What happens?`, opts: CASCADE_OPTS, a: 2 },
        });
        return;
      }
      if (!y.mark) {
        y.mark = true;
        R.snap(`${fmt(y.key)} was unmarked: this is the first child it has lost. MARK ${fmt(y.key)} and stop.`, {
          focus: [y.id],
          what: `MARK ${fmt(y.key)}`,
          why: 'Losing one child is allowed. The mark remembers it, so that if this node loses a second child it will be noticed and cut.',
          quiz: { q: `${fmt(y.key)} just lost a child. It is not a root and it is NOT marked. What happens?`, opts: CASCADE_OPTS, a: 0 },
        });
        return;
      }
      cut(h, y, z);
      R.snap(
        `${fmt(y.key)} was already marked, so this is its second lost child. CASCADING CUT: move ${fmt(y.key)} to the root list and unmark it. Then check its old parent ${fmt(z.key)}.`,
        {
          focus: [y.id],
          link: [z.id],
          what: `CASCADING CUT: ${fmt(y.key)} moves to the root list`,
          why: 'A node that loses two children could leave its tree too thin. Cutting it keeps the rule that a node of degree k has at least F(k+2) nodes below it, which is what keeps degrees O(log n).',
          quiz: { q: `${fmt(y.key)} just lost a child. It is not a root and it is ALREADY marked. What happens?`, opts: CASCADE_OPTS, a: 1 },
        },
      );
      y = z;
    }
  }

  // ---------- DELETE ----------
  function del(h, x, R) {
    const k = x.key;
    R.snap(`DELETE ${fmt(k)} = DECREASE-KEY(${fmt(k)}, −∞), so it becomes the minimum, then EXTRACT-MIN.`, {
      focus: [x.id],
      what: `Delete ${fmt(k)} in two moves`,
      why: '−∞ is smaller than every key. After decrease-key it is H.min, and extract-min already knows how to remove the minimum. No new code is needed for delete.',
    });
    const p = R.phase;
    R.phase = `${p} · part 1: decrease-key to −∞`;
    decreaseKey(h, x, -Infinity, R);
    R.phase = `${p} · part 2: extract-min`;
    extractMin(h, R);
    R.phase = p;
  }

  // ---------- one operation description → steps ----------
  function run(h, op, R) {
    if (op.type === 'insert') {
      R.phase = `Insert ${fmt(op.key)}`;
      insert(h, op.key, R);
    } else if (op.type === 'extract') {
      R.phase = 'Extract-min';
      extractMin(h, R);
    } else if (op.type === 'union') {
      R.phase = 'Union(H1, H2)';
      union(h, op.h2, R);
    } else if (op.type === 'decrease') {
      const x = op.id != null ? findById(h, op.id) : findByKey(h, op.key);
      if (!x) throw new Error(`no node with key ${fmt(op.key)}`);
      R.phase = `Decrease-key ${fmt(x.key)} → ${fmt(op.to)}`;
      decreaseKey(h, x, op.to, R);
    } else if (op.type === 'delete') {
      const x = op.id != null ? findById(h, op.id) : findByKey(h, op.key);
      if (!x) throw new Error(`no node with key ${fmt(op.key)}`);
      R.phase = `Delete ${fmt(x.key)}`;
      del(h, x, R);
    }
  }

  /** Run a list of ops silently (no steps kept). */
  function apply(h, ops) {
    const R = recorder(h);
    ops.forEach((op) => run(h, op, R));
    return h;
  }

  // ---------- invariant checks (used by tests and by the page in debug) ----------
  function check(h, opts = {}) {
    const errs = [];
    let count = 0;
    const walk = (x, parent) => {
      count++;
      if (x.parent !== parent) errs.push(`bad parent pointer at ${fmt(x.key)}`);
      for (const c of x.children) {
        if (c.key < x.key) errs.push(`heap order broken: ${fmt(c.key)} under ${fmt(x.key)}`);
        walk(c, x);
      }
      // Fibonacci size bound: size(x) >= F(degree + 2)
      const size = countNodes(x);
      if (size < fibNum(x.children.length + 2)) errs.push(`size bound broken at ${fmt(x.key)}`);
    };
    h.roots.forEach((r) => walk(r, null));
    if (count !== h.n) errs.push(`n is ${h.n} but there are ${count} nodes`);
    if (h.roots.length) {
      if (!h.min || !h.roots.includes(h.min)) errs.push('H.min is not a root');
      else if (h.roots.some((r) => r.key < h.min.key)) errs.push('H.min is not the minimum');
    } else if (h.min) errs.push('H.min set on an empty heap');
    if (opts.distinctDegrees) {
      const seen = new Set();
      for (const r of h.roots) {
        if (seen.has(r.children.length)) errs.push(`two roots of degree ${r.children.length}`);
        seen.add(r.children.length);
      }
    }
    return errs;
  }
  function fibNum(k) {
    let a = 0;
    let b = 1;
    for (let i = 0; i < k; i++) [a, b] = [b, a + b];
    return a;
  }

  /** Shape of a heap as plain data (for tests): [[key, [children], marked], ...] */
  function shape(h) {
    const s = (x) => [x.key, x.children.map(s), x.mark];
    return h.roots.map(s);
  }

  // ---------- levels: easy → hard ----------
  // CLRS Figure 19.2(a) heap (3rd ed.). Figure 19.3 inserts 21 into it.
  const FIG_19_2 = [23, 7, [3, [[18, [[39, [], true]], true], 52, [38, [41]]]], [17, [30]], [24, [[26, [35], true], 46]]];

  const AFTER_19_4 = [{ type: 'insert', key: 21 }, { type: 'extract' }];
  const LEVELS = [
    {
      id: 1,
      title: 'Lazy insert',
      level: 'Easy',
      learn: 'Insert never merges trees. It drops a one-node tree into the root list and checks H.min. That is why it is O(1).',
      build: () => ({ h: newHeap() }),
      ops: () => [7, 3, 12, 5, 1].map((key) => ({ type: 'insert', key })),
    },
    {
      id: 2,
      title: 'Union of two heaps',
      level: 'Easy',
      learn: 'Union joins two root lists and keeps the smaller minimum. Nothing else moves, so it is O(1).',
      build: () => ({
        h: fromSpec([10, [3, [8]], 21]),
        h2: fromSpec([[2, [[6, [9]], 4]], 15]),
      }),
      ops: (ctx) => [{ type: 'union', h2: ctx.h2 }],
    },
    {
      id: 3,
      title: 'First extract-min',
      level: 'Easy',
      learn: 'Seven inserted keys sit as seven one-node trees. Extract-min removes 3 and then consolidation links equal degrees until every root has a different degree.',
      build: () => ({ h: fromSpec([10, 5, 20, 3, 15, 8, 12]) }),
      ops: () => [{ type: 'extract' }],
    },
    {
      id: 4,
      title: 'Extract-min with children',
      level: 'Medium',
      learn: 'When the minimum has children, they move up to the root list first. Then consolidation runs over all roots.',
      build: () => ({ h: fromSpec([8, [2, [[6, [13]], 4]], [9, [12]], 17, 11]) }),
      ops: () => [{ type: 'extract' }],
    },
    {
      id: 5,
      title: 'Two extract-mins in a row',
      level: 'Medium',
      learn: 'Insert 9, 4, 17, 2, 11, 6, 14, 8, then extract the minimum twice. The first extract-min does the big clean-up; the second starts from a tidy heap, so it has far fewer roots to consolidate.',
      build: () => ({ h: newHeap() }),
      ops: () => [9, 4, 17, 2, 11, 6, 14, 8].map((key) => ({ type: 'insert', key })).concat([{ type: 'extract' }, { type: 'extract' }]),
    },
    {
      id: 6,
      title: 'Textbook consolidation',
      level: 'Medium',
      learn: 'CLRS Figures 19.3–19.4: insert 21, then extract-min. Eight roots meet in the table A and chains of links build trees of degree 3. Compare your answer with the book.',
      build: () => ({ h: fromSpec(FIG_19_2) }),
      ops: () => AFTER_19_4,
    },
    {
      id: 7,
      title: 'Decrease-key without a cut',
      level: 'Medium',
      learn: 'Not every decrease-key cuts. Lower 46 to 30: it is still not smaller than its parent 24, so nothing moves. Then lower the root 7 to 2: a root cannot break heap order, but H.min moves.',
      build: () => ({ h: apply(fromSpec(FIG_19_2), AFTER_19_4) }),
      ops: () => [
        { type: 'decrease', key: 46, to: 30 },
        { type: 'decrease', key: 7, to: 2 },
      ],
    },
    {
      id: 8,
      title: 'Cut and mark',
      level: 'Hard',
      learn: 'CLRS Figure 19.5(a)–(b). Decrease 46 to 15: heap order breaks, so 15 is cut. Its parent 24 loses its first child and gets marked.',
      build: () => ({ h: apply(fromSpec(FIG_19_2), AFTER_19_4) }),
      ops: () => [{ type: 'decrease', key: 46, to: 15 }],
    },
    {
      id: 9,
      title: 'Cascading cut',
      level: 'Hard',
      learn: 'CLRS Figure 19.5(c)–(e). Decrease 35 to 5. Its parent 26 is already marked, so 26 is cut too, then 24 (marked in level 8) is cut. The chain stops at the root 7.',
      build: () => ({ h: apply(fromSpec(FIG_19_2), AFTER_19_4.concat([{ type: 'decrease', key: 46, to: 15 }])) }),
      ops: () => [{ type: 'decrease', key: 35, to: 5 }],
    },
    {
      id: 10,
      title: 'A long chain of cuts',
      level: 'Hard',
      learn: 'Earlier cuts left 8, 10 and 15 marked, one under the other. Decrease 20 to 1: every marked ancestor is cut in turn until the root 3 stops the chain. Then extract-min tidies the five new roots.',
      build: () => ({ h: fromSpec([[3, [[8, [[10, [[15, [20], true]], true]], true], 30]], 6]) }),
      ops: () => [{ type: 'decrease', key: 20, to: 1 }, { type: 'extract' }],
    },
    {
      id: 11,
      title: 'Boss: delete',
      level: 'Boss',
      learn: 'Delete 52 = decrease-key to −∞ (a cut that marks 21), then extract-min with a big consolidation.',
      build: () => ({
        h: apply(fromSpec(FIG_19_2), AFTER_19_4.concat([
          { type: 'decrease', key: 46, to: 15 },
          { type: 'decrease', key: 35, to: 5 },
        ])),
      }),
      ops: () => [{ type: 'delete', key: 52 }],
    },
    {
      id: 12,
      title: 'Boss: full exam question',
      level: 'Boss',
      learn: 'A whole exam question in one go. Insert 12, 7, 25, 3, 18, 9, 30, 15, 21, 5 into an empty heap. Extract-min. Decrease 30 to 4, then 21 to 6. Finally delete 15, which sets off a cascading cut before its extract-min.',
      build: () => ({ h: newHeap() }),
      ops: () =>
        [12, 7, 25, 3, 18, 9, 30, 15, 21, 5]
          .map((key) => ({ type: 'insert', key }))
          .concat([
            { type: 'extract' },
            { type: 'decrease', key: 30, to: 4 },
            { type: 'decrease', key: 21, to: 6 },
            { type: 'delete', key: 15 },
          ]),
    },
  ];

  /** Build a level and record all its steps. */
  function playLevel(level) {
    const ctx = level.build();
    const R = recorder(ctx.h);
    R.phase = 'Start';
    if (ctx.h2) R.h2 = ctx.h2;
    R.snap(level.learn, {});
    R.h2 = null;
    for (const op of level.ops(ctx)) run(ctx.h, op, R);
    R.phase = 'Done';
    R.snap('Level complete. Press Restart to watch it again, or pick the next level.', {});
    return { steps: R.steps, heap: ctx.h };
  }

  /** A random heap that already has some structure and marked nodes. */
  function randomHeap(rand = Math.random) {
    const h = newHeap();
    const used = new Set();
    while (used.size < 14) used.add(1 + Math.floor(rand() * 98));
    const ops = [...used].map((key) => ({ type: 'insert', key }));
    ops.push({ type: 'extract' });
    apply(h, ops);
    for (let i = 0; i < 3; i++) {
      const deep = [];
      const walk = (x) => {
        if (x.parent && x.parent.parent) deep.push(x);
        x.children.forEach(walk);
      };
      h.roots.forEach(walk);
      if (!deep.length) break;
      const x = deep[Math.floor(rand() * deep.length)];
      apply(h, [{ type: 'decrease', id: x.id, to: Math.max(1, x.parent.key - 1) }]);
    }
    return h;
  }

  const api = { FIG_19_2, newHeap, fromSpec, recorder, run, apply, check, shape, LEVELS, playLevel, randomHeap, findById, findByKey, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fib = api;
})(typeof window !== 'undefined' ? window : globalThis);
