/* DAA Lab · B-tree of order m engine.
   Definition used (Knuth / most Indian syllabi): every node has at most m children and m − 1 keys; every
   node except the root has at least ⌈m/2⌉ children (so at least ⌈m/2⌉ − 1 keys); the root has at least
   2 children unless it is a leaf; all leaves are on the same level.
   Insert is bottom-up: put the key in its leaf, and while a node holds m keys, split it at the median and
   push the median up. Delete: a key in an internal node is replaced by its in-order predecessor (or
   successor, an option), then the leaf key is removed; an underflow borrows from the left sibling, else the
   right sibling, else merges with a sibling (left first), and a merge can underflow the parent in turn.
   Every operation records steps for the player. */
(function (root) {
  'use strict';

  let uid = 0;

  function newTree(m, opts = {}) {
    if (!(m >= 3)) throw new Error('order m must be at least 3');
    return {
      m,
      root: null,
      n: 0,
      evenSplit: opts.evenSplit || 'left', // which middle key moves up when m is even
      replaceWith: opts.replaceWith || 'pred', // in-order predecessor or successor for internal deletes
    };
  }
  const minKeys = (t) => Math.ceil(t.m / 2) - 1;
  const maxKeys = (t) => t.m - 1;
  const node = (keys = [], children = []) => ({ id: ++uid, keys, children });
  const isLeaf = (x) => x.children.length === 0;

  function splitIndex(t) {
    // index (0-based) of the key that moves up when a node holds m keys
    if (t.m % 2 === 1) return (t.m - 1) / 2;
    return t.evenSplit === 'right' ? t.m / 2 : t.m / 2 - 1;
  }

  /** Build from nested spec: [keys, [childSpecs]] */
  function fromSpec(m, spec, opts) {
    const t = newTree(m, opts);
    const build = (s) => {
      const [keys, kids = []] = s;
      t.n += keys.length;
      return node(keys.slice(), kids.map(build));
    };
    t.root = spec ? build(spec) : null;
    return t;
  }

  function clone(x) {
    return { id: x.id, keys: x.keys.slice(), ch: x.children.map(clone) };
  }
  function height(t) {
    let h = 0;
    let x = t.root;
    if (!x) return -1;
    while (!isLeaf(x)) {
      x = x.children[0];
      h++;
    }
    return h;
  }
  function countNodes(x) {
    return x ? 1 + x.children.reduce((a, c) => a + countNodes(c), 0) : 0;
  }

  function recorder(t) {
    const R = {
      t,
      phase: '',
      steps: [],
      snap(msg, o = {}) {
        R.steps.push({
          phase: R.phase,
          msg,
          tree: t.root ? clone(t.root) : null,
          focus: o.focus || [], // node ids
          hotKeys: o.hotKeys || [], // key values to highlight
          over: o.over || [], // node ids that overflow
          under: o.under || [], // node ids that underflow
          quiz: o.quiz || null,
          stats: [
            ['order m', t.m],
            ['keys n', t.n],
            ['height h', Math.max(0, height(t))],
            ['nodes', countNodes(t.root)],
          ],
          limits: `Each node: ${minKeys(t)}–${maxKeys(t)} keys (root: 1–${maxKeys(t)})`,
        });
      },
    };
    return R;
  }

  const list = (a) => '[' + a.join(', ') + ']';

  /** Which child to follow for key k in node x, plus a description of the range. */
  function childIndex(x, k) {
    let i = 0;
    while (i < x.keys.length && k > x.keys[i]) i++;
    return i;
  }
  function rangeLabel(x, i) {
    if (i === 0) return `left of ${x.keys[0]} (keys < ${x.keys[0]})`;
    if (i === x.keys.length) return `right of ${x.keys[x.keys.length - 1]} (keys > ${x.keys[x.keys.length - 1]})`;
    return `between ${x.keys[i - 1]} and ${x.keys[i]}`;
  }
  function childQuiz(x, k, i) {
    const opts = [];
    for (let j = 0; j <= x.keys.length; j++) opts.push(rangeLabel(x, j));
    // keep at most 4 options around the answer
    let lo = Math.max(0, Math.min(i - 1, opts.length - 4));
    const sub = opts.slice(lo, lo + 4);
    return { q: `Searching for ${k} in node ${list(x.keys)}. Which child do we go down to?`, opts: sub, a: i - lo };
  }

  // ---------- SEARCH (used by insert/delete; also an operation on its own) ----------
  function search(t, k, R) {
    let x = t.root;
    const path = [];
    while (x) {
      path.push(x);
      const i = childIndex(x, k);
      if (i < x.keys.length && x.keys[i] === k) {
        if (R) R.snap(`${k} is in node ${list(x.keys)}: found.`, { focus: [x.id], hotKeys: [k] });
        return { x, i, path };
      }
      if (isLeaf(x)) {
        if (R) R.snap(`${k} is not in leaf ${list(x.keys)}, and a leaf has no children, so ${k} is not in the tree.`, { focus: [x.id] });
        return { x: null, path };
      }
      if (R) R.snap(`Compare ${k} with ${list(x.keys)}: it lies ${rangeLabel(x, i)}, so go down to that child.`, { focus: [x.id], quiz: childQuiz(x, k, i) });
      x = x.children[i];
    }
    return { x: null, path };
  }

  // ---------- INSERT ----------
  function insert(t, k, R) {
    if (!t.root) {
      t.root = node([k]);
      t.n = 1;
      R.snap(`The tree is empty, so ${k} becomes the root: a single leaf ${list([k])}.`, { focus: [t.root.id], hotKeys: [k] });
      return;
    }
    // walk down to the leaf, recording the path
    const path = [];
    let x = t.root;
    for (;;) {
      if (x.keys.includes(k)) {
        R.snap(`${k} is already in node ${list(x.keys)}. A B-tree here keeps distinct keys, so nothing is inserted.`, { focus: [x.id], hotKeys: [k] });
        return;
      }
      path.push(x);
      if (isLeaf(x)) break;
      const i = childIndex(x, k);
      R.snap(`Insert ${k}: compare with ${list(x.keys)}. ${k} lies ${rangeLabel(x, i)}, so go down to that child.`, {
        focus: [x.id],
        quiz: null, // path questions live in search and delete; insert asks about overflow and the median
      });
      x = x.children[i];
    }
    const i = childIndex(x, k);
    x.keys.splice(i, 0, k);
    t.n++;
    const overflow = x.keys.length > maxKeys(t);
    R.snap(
      `New keys always go into a leaf. Put ${k} into leaf in sorted order: ${list(x.keys)}. ` +
        (overflow
          ? `It now has ${x.keys.length} keys, more than m − 1 = ${maxKeys(t)}: overflow.`
          : `It has ${x.keys.length} keys, at most m − 1 = ${maxKeys(t)}, so no split is needed. Done.`),
      {
        focus: [x.id],
        hotKeys: [k],
        over: overflow ? [x.id] : [],
        // ask only when the leaf is at or past its limit: the one case people get wrong (full vs overflow)
        quiz:
          x.keys.length >= maxKeys(t)
            ? {
                q: `Order m = ${t.m}, so a node may hold at most ${maxKeys(t)} keys. After adding ${k} the leaf holds ${x.keys.length}. Does it overflow?`,
                opts: ['Yes: split it', 'No: done'],
                a: overflow ? 0 : 1,
              }
            : null,
      },
    );
    // split upwards
    let level = path.length - 1;
    while (x.keys.length > maxKeys(t)) {
      const s = splitIndex(t);
      const med = x.keys[s];
      const opts = pickKeys(x.keys, med);
      const parent = level > 0 ? path[level - 1] : null;
      const leftKeys = x.keys.slice(0, s);
      const rightKeys = x.keys.slice(s + 1);
      const evenNote =
        t.m % 2 === 0 ? ` (m is even, so there are two middle keys; this lab is set to move the ${t.evenSplit} one up)` : '';
      const right = node(rightKeys, isLeaf(x) ? [] : x.children.slice(s + 1));
      x.keys = leftKeys;
      if (!isLeaf(x)) x.children = x.children.slice(0, s + 1);
      if (!parent) {
        const r = node([med], [x, right]);
        t.root = r;
        R.snap(
          `SPLIT the root at its median ${med}${evenNote}: left ${list(leftKeys)}, right ${list(rightKeys)}. ${med} moves up into a new root, so the tree grows one level taller (B-trees grow at the root, never at the leaves).`,
          {
            focus: [r.id],
            hotKeys: [med],
            quiz: { q: `This node holds ${t.m} keys. Which key moves up when it splits?`, opts, a: opts.indexOf(med) },
          },
        );
        break;
      }
      const ci = parent.children.indexOf(x);
      parent.keys.splice(ci, 0, med);
      parent.children.splice(ci + 1, 0, right);
      const pOver = parent.keys.length > maxKeys(t);
      R.snap(
        `SPLIT at the median ${med}${evenNote}: left ${list(leftKeys)}, right ${list(rightKeys)}. ${med} moves up into the parent, which becomes ${list(parent.keys)}.` +
          (pOver ? ` The parent now has ${parent.keys.length} keys: it overflows too, so split again.` : ` The parent has ${parent.keys.length} ≤ ${maxKeys(t)} keys, so we stop.`),
        {
          focus: [parent.id],
          hotKeys: [med],
          over: pOver ? [parent.id] : [],
          quiz: { q: `This node holds ${t.m} keys. Which key moves up when it splits?`, opts, a: opts.indexOf(med) },
        },
      );
      x = parent;
      level--;
    }
  }

  function pickKeys(keys, answer) {
    const i = keys.indexOf(answer);
    let lo = Math.max(0, Math.min(i - 1, keys.length - 4));
    return keys.slice(lo, lo + 4).map(Number);
  }

  // ---------- DELETE ----------
  function del(t, k, R) {
    if (!t.root) {
      R.snap('The tree is empty, so there is nothing to delete.', {});
      return false;
    }
    // find with a recorded path
    const path = [];
    const idx = [];
    let x = t.root;
    let found = -1;
    for (;;) {
      path.push(x);
      const i = childIndex(x, k);
      if (i < x.keys.length && x.keys[i] === k) {
        found = i;
        break;
      }
      if (isLeaf(x)) {
        R.snap(`${k} is not in leaf ${list(x.keys)}, so ${k} is not in the tree. Nothing to delete.`, { focus: [x.id] });
        return false;
      }
      R.snap(`Delete ${k}: compare with ${list(x.keys)}. ${k} lies ${rangeLabel(x, i)}, so go down to that child.`, {
        focus: [x.id],
        quiz: childQuiz(x, k, i),
      });
      idx.push(i);
      x = x.children[i];
    }

    let leaf = x;
    if (!isLeaf(x)) {
      const usePred = t.replaceWith !== 'succ';
      // walk to the in-order predecessor (rightmost of left subtree) or successor (leftmost of right subtree)
      let y = x.children[usePred ? found : found + 1];
      path.push(y);
      idx.push(usePred ? found : found + 1);
      while (!isLeaf(y)) {
        const j = usePred ? y.children.length - 1 : 0;
        y = y.children[j];
        path.push(y);
        idx.push(j);
      }
      const rep = usePred ? y.keys[y.keys.length - 1] : y.keys[0];
      const pred = predOf(x, found);
      const succ = succOf(x, found);
      const opts = [String(pred), String(succ), `${k} cannot be deleted from an internal node`];
      R.snap(
        `${k} is in an internal node ${list(x.keys)}, so we cannot just remove it (its children need a separator). Replace it with its in-order ${usePred ? 'predecessor' : 'successor'} ${rep}: the ${usePred ? 'largest key in its left' : 'smallest key in its right'} subtree, which always sits in a leaf.`,
        {
          focus: [x.id, y.id],
          hotKeys: [k, rep],
          quiz: {
            q: `${k} is in an internal node. With the ${usePred ? 'predecessor' : 'successor'} rule, which key takes its place?`,
            opts,
            a: usePred ? 0 : 1,
          },
        },
      );
      x.keys[found] = rep;
      y.keys.splice(usePred ? y.keys.length - 1 : 0, 1);
      t.n--;
      leaf = y;
      R.snap(`${rep} moves up into ${k}'s place: ${list(x.keys)}. Its old copy is removed from the leaf, which is now ${list(y.keys)}.`, {
        focus: [y.id],
        hotKeys: [rep],
        under: y.keys.length < minKeys(t) ? [y.id] : [],
      });
    } else {
      x.keys.splice(found, 1);
      t.n--;
      R.snap(`${k} is in a leaf, so remove it directly. The leaf is now ${list(x.keys)}.`, {
        focus: [x.id],
        under: x !== t.root && x.keys.length < minKeys(t) ? [x.id] : [],
      });
    }
    fixUnderflow(t, path, idx, leaf, R);
    return true;
  }
  function predOf(x, i) {
    let y = x.children[i];
    while (!isLeaf(y)) y = y.children[y.children.length - 1];
    return y.keys[y.keys.length - 1];
  }
  function succOf(x, i) {
    let y = x.children[i + 1];
    while (!isLeaf(y)) y = y.children[0];
    return y.keys[0];
  }

  const FIX_OPTS = ['Nothing: it still has enough keys', 'Borrow from the left sibling', 'Borrow from the right sibling', 'Merge with a sibling'];

  function fixUnderflow(t, path, idx, x, R) {
    const min = minKeys(t);
    let level = path.indexOf(x);
    for (;;) {
      if (x === t.root) {
        if (x.keys.length === 0) {
          if (isLeaf(x)) {
            t.root = null;
            R.snap('The root lost its last key and has no children: the tree is now empty.', {});
          } else {
            t.root = x.children[0];
            R.snap(`The root is now empty, so its only child becomes the new root. The tree shrinks by one level (B-trees shrink at the root too).`, {
              focus: [t.root.id],
            });
          }
        } else {
          R.snap(`${list(x.keys)} is the root. The root only needs at least 1 key, so it is fine. Done.`, { focus: [x.id] });
        }
        return;
      }
      if (x.keys.length >= min) {
        R.snap(`${list(x.keys)} has ${x.keys.length} key${x.keys.length === 1 ? '' : 's'}, at least the minimum ⌈m/2⌉ − 1 = ${min}. No underflow. Done.`, {
          focus: [x.id],
          quiz: { q: `Minimum keys per node is ${min}. The node has ${x.keys.length}. What happens?`, opts: FIX_OPTS, a: 0 },
        });
        return;
      }
      const parent = path[level - 1];
      const i = parent.children.indexOf(x);
      const L = i > 0 ? parent.children[i - 1] : null;
      const Rs = i < parent.children.length - 1 ? parent.children[i + 1] : null;
      let a;
      if (L && L.keys.length > min) a = 1;
      else if (Rs && Rs.keys.length > min) a = 2;
      else a = 3;
      const sib = (s) => (s ? `${list(s.keys)} (${s.keys.length} key${s.keys.length === 1 ? '' : 's'})` : 'none');
      R.snap(
        `UNDERFLOW: ${list(x.keys)} has ${x.keys.length} key${x.keys.length === 1 ? '' : 's'}, fewer than the minimum ${min}. Look at the siblings: left ${sib(L)}, right ${sib(Rs)}. A sibling can lend a key only if it has more than ${min}.`,
        { under: [x.id], focus: [L, Rs].filter(Boolean).map((s) => s.id), quiz: { q: `The node underflows. Left sibling: ${sib(L)}. Right sibling: ${sib(Rs)}. Minimum is ${min}. What fixes it?`, opts: FIX_OPTS, a } },
      );
      if (a === 1) {
        const sep = parent.keys[i - 1];
        const up = L.keys.pop();
        x.keys.unshift(sep);
        parent.keys[i - 1] = up;
        if (!isLeaf(L)) x.children.unshift(L.children.pop());
        R.snap(
          `BORROW FROM LEFT (rotate right): the separator ${sep} comes down from the parent into the node, and the left sibling's largest key ${up} goes up to take its place${isLeaf(x) ? '' : ' (the sibling\'s last child moves across too)'}. Node: ${list(x.keys)}, parent: ${list(parent.keys)}. Done.`,
          { focus: [x.id, L.id, parent.id], hotKeys: [sep, up] },
        );
        return;
      }
      if (a === 2) {
        const sep = parent.keys[i];
        const up = Rs.keys.shift();
        x.keys.push(sep);
        parent.keys[i] = up;
        if (!isLeaf(Rs)) x.children.push(Rs.children.shift());
        R.snap(
          `BORROW FROM RIGHT (rotate left): the separator ${sep} comes down from the parent into the node, and the right sibling's smallest key ${up} goes up to take its place${isLeaf(x) ? '' : ' (the sibling\'s first child moves across too)'}. Node: ${list(x.keys)}, parent: ${list(parent.keys)}. Done.`,
          { focus: [x.id, Rs.id, parent.id], hotKeys: [sep, up] },
        );
        return;
      }
      // merge
      let left;
      let right;
      let sepIdx;
      if (L) {
        left = L;
        right = x;
        sepIdx = i - 1;
      } else {
        left = x;
        right = Rs;
        sepIdx = i;
      }
      const sep = parent.keys[sepIdx];
      left.keys = left.keys.concat([sep], right.keys);
      left.children = left.children.concat(right.children);
      parent.keys.splice(sepIdx, 1);
      parent.children.splice(sepIdx + 1, 1);
      const pUnder = parent !== t.root && parent.keys.length < min;
      R.snap(
        `MERGE: neither sibling can lend, so join the node, the separator ${sep} from the parent, and the ${L ? 'left' : 'right'} sibling into one node ${list(left.keys)} (${left.keys.length} ≤ ${maxKeys(t)} keys). The parent loses ${sep} and one child: ${list(parent.keys)}.` +
          (pUnder ? ' Now the parent has too few keys, so fix the parent the same way.' : ''),
        { focus: [left.id], hotKeys: [sep], under: pUnder ? [parent.id] : [] },
      );
      x = parent;
      level--;
    }
  }

  function run(t, op, R) {
    if (op.type === 'insert') {
      R.phase = `Insert ${op.key}`;
      insert(t, op.key, R);
    } else if (op.type === 'delete') {
      R.phase = `Delete ${op.key}`;
      del(t, op.key, R);
    } else if (op.type === 'search') {
      R.phase = `Search ${op.key}`;
      search(t, op.key, R);
    }
  }
  function apply(t, ops) {
    const R = recorder(t);
    ops.forEach((op) => run(t, op, R));
    return t;
  }

  // ---------- invariants ----------
  function check(t) {
    const errs = [];
    if (!t.root) {
      if (t.n !== 0) errs.push('empty tree but n ≠ 0');
      return errs;
    }
    let leafDepth = -1;
    let count = 0;
    const walk = (x, d, lo, hi) => {
      count += x.keys.length;
      if (x.keys.length > maxKeys(t)) errs.push(`node ${list(x.keys)} has more than ${maxKeys(t)} keys`);
      if (x !== t.root && x.keys.length < minKeys(t)) errs.push(`node ${list(x.keys)} has fewer than ${minKeys(t)} keys`);
      if (x === t.root && x.keys.length < 1) errs.push('root has no keys');
      for (let i = 1; i < x.keys.length; i++) if (!(x.keys[i - 1] < x.keys[i])) errs.push(`keys not sorted in ${list(x.keys)}`);
      for (const k of x.keys) if ((lo != null && k <= lo) || (hi != null && k >= hi)) errs.push(`key ${k} out of range in ${list(x.keys)}`);
      if (isLeaf(x)) {
        if (leafDepth < 0) leafDepth = d;
        else if (leafDepth !== d) errs.push('leaves on different levels');
      } else {
        if (x.children.length !== x.keys.length + 1) errs.push(`node ${list(x.keys)} has ${x.children.length} children`);
        x.children.forEach((c, i) => walk(c, d + 1, i === 0 ? lo : x.keys[i - 1], i === x.keys.length ? hi : x.keys[i]));
      }
    };
    walk(t.root, 0, null, null);
    if (count !== t.n) errs.push(`n is ${t.n} but the tree holds ${count} keys`);
    return errs;
  }
  function keysInOrder(t) {
    const out = [];
    const walk = (x) => {
      if (!x) return;
      if (isLeaf(x)) return out.push(...x.keys);
      x.keys.forEach((k, i) => {
        walk(x.children[i]);
        out.push(k);
      });
      walk(x.children[x.children.length - 1]);
    };
    walk(t.root);
    return out;
  }
  function shape(t) {
    const s = (x) => (isLeaf(x) ? [x.keys.slice()] : [x.keys.slice(), x.children.map(s)]);
    return t.root ? s(t.root) : null;
  }

  // ---------- levels ----------
  // The classic exam sequence: build a B-tree of order 5 from these 20 keys.
  const EXAM5 = [1, 12, 8, 2, 25, 5, 14, 28, 17, 7, 52, 16, 48, 68, 3, 26, 29, 53, 55, 45];
  const ins = (keys) => keys.map((key) => ({ type: 'insert', key }));
  const examTree = () => apply(newTree(5), ins(EXAM5));

  const LEVELS = [
    {
      id: 1,
      title: 'Insert into a leaf',
      level: 'Easy',
      m: 5,
      learn: 'Order m = 5: a node holds at most 4 keys. Insert 10, 20, 5 and 15. Each key goes into the leaf in sorted order, and no node is full yet.',
      build: () => newTree(5),
      ops: () => ins([10, 20, 5, 15]),
    },
    {
      id: 2,
      title: 'Your first split',
      level: 'Easy',
      m: 5,
      learn: 'The leaf [5, 10, 15, 20] is full. Insert 12: the leaf holds 5 keys, one too many, so it splits at its median and the median becomes a new root.',
      build: () => fromSpec(5, [[5, 10, 15, 20]]),
      ops: () => ins([12]),
    },
    {
      id: 3,
      title: 'Order 3 from scratch',
      level: 'Medium',
      m: 3,
      learn: 'Order 3 (a 2-3 tree): each node holds 1 or 2 keys. Insert 10, 20, 30, 40, 50, 60, 70 and watch splits push keys up until the root splits twice.',
      build: () => newTree(3),
      ops: () => ins([10, 20, 30, 40, 50, 60, 70]),
    },
    {
      id: 4,
      title: 'Exam question: order 5',
      level: 'Hard',
      m: 5,
      learn: 'The classic exam question: build a B-tree of order 5 by inserting 1, 12, 8, 2, 25, 5, 14, 28, 17, 7, 52, 16, 48, 68, 3, 26, 29, 53, 55, 45. Twenty inserts, several splits, and one split that climbs to the root.',
      build: () => newTree(5),
      ops: () => ins(EXAM5),
    },
    {
      id: 5,
      title: 'Delete from a leaf',
      level: 'Easy',
      m: 5,
      learn: 'Start from the level 4 tree (order 5, so every node except the root needs at least ⌈5/2⌉ − 1 = 2 keys). Delete 53, then 14: each sits in a leaf with a key to spare, so it is simply removed.',
      build: examTree,
      ops: () => [53, 14].map((key) => ({ type: 'delete', key })),
    },
    {
      id: 6,
      title: 'Delete from an internal node',
      level: 'Medium',
      m: 5,
      learn: 'Delete 17 from an internal node: it is replaced by its in-order predecessor (the largest key in its left subtree), which is then removed from its leaf.',
      build: examTree,
      ops: () => [{ type: 'delete', key: 17 }],
    },
    {
      id: 7,
      title: 'Underflow: borrow',
      level: 'Hard',
      m: 5,
      learn: 'Delete 45: its leaf drops to 1 key, and the right sibling has a key to spare, so a key rotates left through the parent. Then insert 6, delete 14 and delete 12: this time the left sibling lends a key.',
      build: examTree,
      ops: () => [{ type: 'delete', key: 45 }, { type: 'insert', key: 6 }, { type: 'delete', key: 14 }, { type: 'delete', key: 12 }],
    },
    {
      id: 8,
      title: 'Boss: merge and shrink',
      level: 'Boss',
      m: 5,
      learn: 'Delete 17 from the root (replaced by its predecessor 16), then delete 1. No sibling has a key to spare, so two leaves merge, the parent underflows and merges too, the root empties, and the tree loses a level.',
      build: examTree,
      ops: () => [17, 1].map((key) => ({ type: 'delete', key })),
    },
  ];

  function playLevel(level, opts) {
    const t = level.build();
    if (opts && opts.evenSplit) t.evenSplit = opts.evenSplit;
    const R = recorder(t);
    R.phase = 'Start';
    R.snap(level.learn, {});
    for (const op of level.ops()) run(t, op, R);
    R.phase = 'Done';
    R.snap('Level complete. Press Restart to watch it again, or turn on Predict to test yourself.', {});
    return { steps: R.steps, tree: t };
  }

  function randomTree(m, rand = Math.random) {
    const t = newTree(m);
    const used = new Set();
    while (used.size < 16) used.add(1 + Math.floor(rand() * 98));
    apply(t, ins([...used]));
    return t;
  }

  const api = { newTree, fromSpec, recorder, run, apply, check, keysInOrder, shape, search, minKeys, maxKeys, splitIndex, LEVELS, EXAM5, playLevel, randomTree, height };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BTree = api;
})(typeof window !== 'undefined' ? window : globalThis);
