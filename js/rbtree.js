/* DAA Lab · Red-black tree engine, exactly as CLRS (3rd ed.) chapter 13:
   RB-INSERT + RB-INSERT-FIXUP (cases 1–3 and their mirrors), RB-DELETE with RB-TRANSPLANT (two-child
   case uses the successor) + RB-DELETE-FIXUP (cases 1–4 and their mirrors). A single sentinel T.nil
   (black) stands for every NIL leaf, as in the book. Keys are kept distinct.
   Every step records what is done and why, for the player's popup. */
(function (root) {
  'use strict';

  let uid = 0;
  const R_ = 'R';
  const B_ = 'B';

  function newTree() {
    const nil = { id: 0, key: null, color: B_, isNil: true };
    nil.left = nil.right = nil.p = nil;
    return { nil, root: nil, n: 0 };
  }
  function makeNode(t, key, color) {
    t.n++;
    return { id: ++uid, key, color: color || R_, left: t.nil, right: t.nil, p: t.nil };
  }
  /** spec: [key, 'R'|'B', leftSpec|null, rightSpec|null] */
  function fromSpec(spec) {
    const t = newTree();
    const build = (s, parent) => {
      if (!s) return t.nil;
      const [key, color, l, r] = s;
      const x = makeNode(t, key, color === 'R' ? R_ : B_);
      x.p = parent;
      x.left = build(l, x);
      x.right = build(r, x);
      return x;
    };
    t.root = build(spec, t.nil);
    return t;
  }

  const name = (x) => String(x.key);
  const col = (c) => (c === R_ ? 'red' : 'black');
  function clone(t, x) {
    return x === t.nil ? null : { id: x.id, key: x.key, c: x.color, l: clone(t, x.left), r: clone(t, x.right) };
  }
  function height(t, x = t.root) {
    return x === t.nil ? 0 : 1 + Math.max(height(t, x.left), height(t, x.right));
  }
  function blackHeight(t) {
    let bh = 0;
    for (let x = t.root; x !== t.nil; x = x.left) if (x.color === B_) bh++;
    return bh;
  }

  function recorder(t) {
    const R = {
      t,
      phase: '',
      steps: [],
      snap(msg, o = {}) {
        let dblack = null;
        if (o.x) {
          if (o.x === t.nil) dblack = { nilParent: t.nil.p.id, side: t.nil.p.left === t.nil ? 'L' : 'R' };
          else dblack = { id: o.x.id };
        }
        R.steps.push({
          phase: R.phase,
          msg,
          tree: clone(t, t.root),
          focus: (o.focus || []).filter((n) => n && n !== t.nil).map((n) => n.id),
          link: (o.link || []).filter((n) => n && n !== t.nil).map((n) => n.id),
          gone: o.goneKey != null ? [o.goneKey] : [],
          dblack,
          what: o.what || null,
          why: o.why || null,
          stats: [
            ['nodes n', t.n],
            ['height', height(t)],
            ['black-height', blackHeight(t)],
            ['root', t.root === t.nil ? '–' : `${t.root.key} (${t.root.color})`],
          ],
        });
      },
    };
    return R;
  }

  // ---------- rotations (CLRS LEFT-ROTATE / RIGHT-ROTATE) ----------
  function leftRotate(t, x) {
    const y = x.right;
    x.right = y.left;
    if (y.left !== t.nil) y.left.p = x;
    y.p = x.p;
    if (x.p === t.nil) t.root = y;
    else if (x === x.p.left) x.p.left = y;
    else x.p.right = y;
    y.left = x;
    x.p = y;
  }
  function rightRotate(t, x) {
    const y = x.left;
    x.left = y.right;
    if (y.right !== t.nil) y.right.p = x;
    y.p = x.p;
    if (x.p === t.nil) t.root = y;
    else if (x === x.p.right) x.p.right = y;
    else x.p.left = y;
    y.right = x;
    x.p = y;
  }

  // ---------- INSERT ----------
  function insert(t, k, R) {
    let y = t.nil;
    let x = t.root;
    const path = [];
    while (x !== t.nil) {
      y = x;
      path.push(x.key);
      if (k === x.key) {
        R.snap(`${k} is already in the tree. This lab keeps keys distinct, so nothing is inserted.`, {
          focus: [x],
          what: `${k} is already there`,
          why: 'A search tree with distinct keys has exactly one place for each key.',
        });
        return;
      }
      x = k < x.key ? x.left : x.right;
    }
    const z = makeNode(t, k, R_);
    z.p = y;
    if (y === t.nil) t.root = z;
    else if (k < y.key) y.left = z;
    else y.right = z;
    R.snap(
      y === t.nil
        ? `The tree is empty, so ${k} becomes the root. Every new node starts red.`
        : `Walk down like a binary search tree: ${path.join(' → ')}. ${k} ${k < y.key ? '<' : '>'} ${y.key}, so ${k} becomes the ${k < y.key ? 'left' : 'right'} child of ${y.key}, coloured red.`,
      {
        focus: [z],
        what: `Insert ${k} as a red ${y === t.nil ? 'root' : 'leaf'}`,
        why: 'A new node is coloured red so every path keeps the same number of black nodes (property 5). Only "no two reds in a row" (property 4) or "root is black" (property 2) can break, and the fix-up repairs those.',
      },
    );
    fixInsert(t, z, R);
  }

  function fixInsert(t, z, R) {
    while (z.p.color === R_) {
      const p = z.p;
      const g = p.p;
      const leftSide = p === g.left;
      const u = leftSide ? g.right : g.left;
      const side = leftSide ? 'left' : 'right';
      const other = leftSide ? 'right' : 'left';
      if (u.color === R_) {
        p.color = B_;
        u.color = B_;
        g.color = R_;
        R.snap(
          `${name(z)} and its parent ${name(p)} are both red. The uncle ${name(u)} is red too: CASE 1, recolour. ${name(p)} and ${name(u)} turn black, the grandparent ${name(g)} turns red. Then check again from ${name(g)}.`,
          {
            focus: [g],
            link: [p, u, z],
            what: `Case 1: red uncle ${name(u)}, so recolour`,
            why: `Moving the black down from ${name(g)} to both of its children keeps every path's black count the same and removes the red-red pair. But ${name(g)} is now red and may clash with its own parent, so the problem moves two levels up.`,
          },
        );
        z = g;
        continue;
      }
      const inner = leftSide ? z === p.right : z === p.left;
      if (inner) {
        R.snap(
          `${name(z)} and its parent ${name(p)} are both red, and the uncle ${u === t.nil ? 'NIL' : name(u)} is black. ${name(z)} is the ${other} child of a ${side} child (a zig-zag): CASE 2.`,
          {
            focus: [z],
            link: [p],
            what: `Case 2: black uncle, zig-zag at ${name(z)}`,
            why: 'Case 2 cannot be fixed with one rotation. First rotate at the parent to straighten the zig-zag into a line; that turns it into case 3.',
          },
        );
        z = p;
        if (leftSide) leftRotate(t, z);
        else rightRotate(t, z);
        R.snap(`${leftSide ? 'LEFT' : 'RIGHT'}-ROTATE at ${name(z)}: now ${name(z.p)} sits above ${name(z)} and the three nodes form a straight line. Continue with case 3 at ${name(z)}.`, {
          focus: [z],
          link: [z.p],
          what: `${leftSide ? 'Left' : 'Right'}-rotate at ${name(z)}`,
          why: 'A rotation only re-hangs three subtrees; the in-order order of keys stays the same, so it is still a valid search tree. No colours change, so black counts are unchanged.',
        });
      }
      const p2 = z.p;
      const g2 = p2.p;
      p2.color = B_;
      g2.color = R_;
      if (leftSide) rightRotate(t, g2);
      else leftRotate(t, g2);
      R.snap(
        `CASE 3: ${name(z)} and its red parent ${name(p2)} are in a straight line and the uncle is black. Colour ${name(p2)} black and ${name(g2)} red, then ${leftSide ? 'RIGHT' : 'LEFT'}-ROTATE at ${name(g2)}. ${name(p2)} is now on top with two red children, so the fix-up stops.`,
        {
          focus: [p2],
          link: [g2, z],
          what: `Case 3: recolour, then ${leftSide ? 'right' : 'left'}-rotate at ${name(g2)}`,
          why: `${name(p2)} moves up into ${name(g2)}'s place and is black, as ${name(g2)} was, so every path still has the same number of black nodes. The red-red pair is gone and ${name(p2)} is black, so nothing above can break.`,
        },
      );
    }
    if (t.root.color === R_) {
      t.root.color = B_;
      R.snap(`The root ${name(t.root)} is red, so colour it black.`, {
        focus: [t.root],
        what: 'Colour the root black',
        why: 'Property 2 says the root is black. Recolouring the root adds one black to every path at once, so property 5 still holds.',
      });
    } else {
      R.snap(`No red node has a red parent and the root is black. All five properties hold.`, {
        what: 'Insert finished',
        why: 'The fix-up loop runs only while the new red node has a red parent; that is no longer true.',
      });
    }
  }

  // ---------- DELETE ----------
  function transplant(t, u, v) {
    if (u.p === t.nil) t.root = v;
    else if (u === u.p.left) u.p.left = v;
    else u.p.right = v;
    v.p = u.p;
  }
  function minimum(t, x) {
    while (x.left !== t.nil) x = x.left;
    return x;
  }

  function del(t, k, R) {
    let z = t.root;
    while (z !== t.nil && z.key !== k) z = k < z.key ? z.left : z.right;
    if (z === t.nil) {
      R.snap(`${k} is not in the tree, so there is nothing to delete.`, { what: `${k} not found`, why: 'The search reached a NIL leaf.' });
      return false;
    }
    R.snap(`Found ${k} (${col(z.color)}).`, {
      focus: [z],
      what: `Delete ${k}`,
      why: 'Deletion first removes the node like in a binary search tree, then repairs colours if a black node disappeared from some path.',
    });
    let y = z;
    let yOrig = y.color;
    let x;
    let how;
    if (z.left === t.nil) {
      x = z.right;
      transplant(t, z, z.right);
      how = `${k} has no left child, so its right ${x === t.nil ? 'NIL' : 'child ' + name(x)} takes its place.`;
    } else if (z.right === t.nil) {
      x = z.left;
      transplant(t, z, z.left);
      how = `${k} has no right child, so its left child ${name(x)} takes its place.`;
    } else {
      y = minimum(t, z.right);
      yOrig = y.color;
      R.snap(`${k} has two children. Its successor is ${name(y)}, the smallest key in its right subtree. ${name(y)} will take ${k}'s place and ${k}'s colour.`, {
        focus: [z],
        link: [y],
        what: `Two children: use the successor ${name(y)}`,
        why: `The successor has no left child, so it is easy to take out. Moving it into ${k}'s place keeps the keys in order. In effect the node removed from the tree is ${name(y)}'s old position, so ${name(y)}'s original colour (${col(yOrig)}) decides whether a fix-up is needed.`,
      });
      x = y.right;
      if (y.p === z) x.p = y;
      else {
        transplant(t, y, y.right);
        y.right = z.right;
        y.right.p = y;
      }
      transplant(t, z, y);
      y.left = z.left;
      y.left.p = y;
      y.color = z.color;
      how = `${name(y)} moves into ${k}'s place and takes ${k}'s colour; ${name(y)}'s old spot is filled by its right ${x === t.nil ? 'NIL' : 'child ' + name(x)}.`;
    }
    t.n--;
    if (yOrig === R_) {
      R.snap(`${how} The node taken out was red.`, {
        focus: [y === z ? x : y],
        goneKey: k,
        what: 'A red node was removed: done',
        why: 'Removing a red node changes no path\'s black count and cannot create two reds in a row or a red root, so all five properties still hold.',
      });
      return true;
    }
    const xr = x !== t.nil && x.color === R_;
    R.snap(`${how} The node taken out was black, so every path through it lost one black node. x = ${x === t.nil ? 'NIL' : name(x)} now carries an "extra black"${xr ? ' (it is red, so it is "red-and-black")' : ''}.`, {
      focus: [y === z ? x : y],
      x,
      goneKey: k,
      what: xr ? `A black node was removed: x = ${name(x)} is red-and-black` : `A black node was removed: x = ${x === t.nil ? 'NIL' : name(x)} is double black`,
      why: xr
        ? 'Property 5 (equal black counts) is broken on the paths through x. But x is red, so it can simply absorb the missing black by turning black: no rotations needed.'
        : 'Property 5 (equal black counts) is now broken on the paths through x. Pretend x holds one extra black; RB-DELETE-FIXUP pushes that extra black up or away until it can be dropped.',
    });
    fixDelete(t, x, R);
    return true;
  }

  function fixDelete(t, x, R) {
    while (x !== t.root && x.color === B_) {
      const leftSide = x === x.p.left;
      let w = leftSide ? x.p.right : x.p.left;
      const p = x.p;
      const xn = x === t.nil ? 'NIL' : name(x);
      const toward = leftSide ? 'LEFT' : 'RIGHT';
      const away = leftSide ? 'RIGHT' : 'LEFT';
      if (w.color === R_) {
        w.color = B_;
        p.color = R_;
        if (leftSide) leftRotate(t, p);
        else rightRotate(t, p);
        w = leftSide ? p.right : p.left;
        R.snap(`CASE 1: x's sibling is red. Colour it black and the parent ${name(p)} red, then ${toward}-ROTATE at ${name(p)}. x's new sibling is ${w === t.nil ? 'NIL' : name(w)}, which is black.`, {
          focus: [p],
          link: [w],
          x,
          what: `Case 1: red sibling, rotate at ${name(p)}`,
          why: 'With a red sibling none of the other cases apply. Swapping colours and rotating keeps black counts the same and gives x a black sibling, so case 2, 3 or 4 follows.',
        });
      }
      const near = leftSide ? w.left : w.right;
      const far = leftSide ? w.right : w.left;
      if (near.color === B_ && far.color === B_) {
        w.color = R_;
        const pWasRed = p.color === R_;
        x = p;
        R.snap(
          `CASE 2: the sibling ${name(w)} is black and both its children are black. Colour ${name(w)} red and move the extra black up to the parent ${name(p)}.` +
            (pWasRed ? ` ${name(p)} is red, so the loop stops and it will just turn black.` : ` ${name(p)} is black, so it becomes the new double-black x.`),
          {
            focus: [p],
            link: [w],
            x,
            what: `Case 2: black sibling with black children, push the extra black up`,
            why: `Taking one black off both sides (x drops its extra black, ${name(w)} turns red) keeps the two sides equal. The parent now owes one black to the paths below it, so it carries the extra black.`,
          },
        );
        continue;
      }
      if (far.color === B_) {
        near.color = B_;
        w.color = R_;
        if (leftSide) rightRotate(t, w);
        else leftRotate(t, w);
        const w2 = leftSide ? p.right : p.left;
        R.snap(`CASE 3: the sibling ${name(w)} is black, its far child is black and its near child ${name(near)} is red. Colour ${name(near)} black and ${name(w)} red, then ${away}-ROTATE at ${name(w)}. The new sibling ${name(w2)} has a red far child: case 4 next.`, {
          focus: [w2],
          link: [w],
          x,
          what: `Case 3: rotate at the sibling ${name(w)}`,
          why: 'Case 3 is only a set-up step: it turns the red child to the far side, which is exactly what case 4 needs. Black counts do not change.',
        });
        w = w2;
      }
      const far2 = leftSide ? w.right : w.left;
      w.color = p.color;
      p.color = B_;
      far2.color = B_;
      if (leftSide) leftRotate(t, p);
      else rightRotate(t, p);
      R.snap(`CASE 4: the sibling ${name(w)} is black with a red far child ${name(far2)}. ${name(w)} takes the parent's colour, the parent ${name(p)} and ${name(far2)} turn black, then ${toward}-ROTATE at ${name(p)}. The extra black is gone: stop.`, {
        focus: [w],
        link: [p, far2],
        what: `Case 4: recolour and ${toward.toLowerCase()}-rotate at ${name(p)}`,
        why: `The rotation puts a black node (${name(p)}) on x's side, paying off the extra black. ${name(w)} takes the old top colour and ${name(far2)} turns black, so the paths on the other side keep their counts. That finishes the fix-up.`,
      });
      x = t.root;
    }
    const was = x.color;
    x.color = B_;
    if (x === t.root && was === B_) {
      R.snap(x === t.nil ? 'The tree is empty.' : `The extra black reached the root (or was paid off). Colour the root black. All five properties hold.`, {
        focus: [x],
        what: 'Fix-up finished',
        why: 'An extra black on the root can simply be dropped: it is on every path, so removing it keeps all paths equal.',
      });
    } else {
      R.snap(`x = ${name(x)} is red, so colour it black. That restores the missing black on its paths. All five properties hold.`, {
        focus: [x],
        what: `Colour ${name(x)} black`,
        why: 'A red node carrying an extra black becomes plain black: exactly one black is added back to every path through it.',
      });
    }
  }

  function search(t, k, R) {
    let x = t.root;
    const path = [];
    while (x !== t.nil && x.key !== k) {
      path.push(x.key);
      x = k < x.key ? x.left : x.right;
    }
    R.snap(x === t.nil ? `Search ${k}: ${path.join(' → ') || 'empty'} → NIL. Not found.` : `Search ${k}: ${path.concat([k]).join(' → ')}. Found.`, {
      focus: x === t.nil ? [] : [x],
      what: x === t.nil ? `${k} not found` : `Found ${k}`,
      why: 'Search ignores colours: it is an ordinary binary search tree search, O(log n) because the height is at most 2 log(n + 1).',
    });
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

  function check(t) {
    const errs = [];
    if (t.nil.color !== B_) errs.push('NIL must be black');
    if (t.root !== t.nil && t.root.color !== B_) errs.push('root is not black');
    if (t.root !== t.nil && t.root.p !== t.nil) errs.push('root has a parent');
    let count = 0;
    const walk = (x, lo, hi) => {
      if (x === t.nil) return 1;
      count++;
      if ((lo != null && x.key <= lo) || (hi != null && x.key >= hi)) errs.push(`search order broken at ${x.key}`);
      for (const c of [x.left, x.right]) if (c !== t.nil && c.p !== x) errs.push(`bad parent pointer at ${c.key}`);
      if (x.color === R_ && (x.left.color === R_ || x.right.color === R_)) errs.push(`red ${x.key} has a red child`);
      const a = walk(x.left, lo, x.key);
      const b = walk(x.right, x.key, hi);
      if (a !== b) errs.push(`black heights differ under ${x.key}`);
      return a + (x.color === B_ ? 1 : 0);
    };
    walk(t.root, null, null);
    if (count !== t.n) errs.push(`n is ${t.n} but the tree has ${count} nodes`);
    return errs;
  }
  function keysInOrder(t) {
    const out = [];
    const walk = (x) => {
      if (x === t.nil) return;
      walk(x.left);
      out.push(x.key);
      walk(x.right);
    };
    walk(t.root);
    return out;
  }
  function shape(t) {
    const s = (x) => (x === t.nil ? null : [x.key, x.color, s(x.left), s(x.right)]);
    return s(t.root);
  }

  // ---------- levels ----------
  const ins = (keys) => keys.map((key) => ({ type: 'insert', key }));
  const EXAM = [10, 18, 7, 15, 16, 30, 25, 40, 60, 2, 1, 70];
  const examTree = () => apply(newTree(), ins(EXAM));

  const LEVELS = [
    {
      id: 1,
      title: 'Red leaves, black root',
      level: 'Easy',
      learn: 'Insert 10, 5 and 15. Every new node is red; the first one becomes the root and is recoloured black. 5 and 15 get a black parent, so nothing needs fixing.',
      build: () => newTree(),
      ops: () => ins([10, 5, 15]),
    },
    {
      id: 2,
      title: 'Case 1: red uncle',
      level: 'Easy',
      learn: 'Insert 3 under the red node 5. Its uncle 15 is red too, so it is case 1: recolour, and the red moves up to the root, which turns black again.',
      build: () => fromSpec([10, 'B', [5, 'R', null, null], [15, 'R', null, null]]),
      ops: () => ins([3]),
    },
    {
      id: 3,
      title: 'Case 3: one rotation',
      level: 'Medium',
      learn: 'Insert 3 below the red 5 in the tree 10 → 5. The uncle is NIL (black) and 3, 5, 10 lie in a straight line: case 3, recolour and rotate once at 10.',
      build: () => fromSpec([10, 'B', [5, 'R', null, null], null]),
      ops: () => ins([3]),
    },
    {
      id: 4,
      title: 'Case 2 then 3: zig-zag',
      level: 'Medium',
      learn: 'Insert 7 below the red 5 in the tree 10 → 5. Now 7, 5, 10 make a zig-zag: case 2 rotates at 5 to straighten it, then case 3 rotates at 10.',
      build: () => fromSpec([10, 'B', [5, 'R', null, null], null]),
      ops: () => ins([7]),
    },
    {
      id: 5,
      title: 'Exam question: build a tree',
      level: 'Hard',
      learn: 'The classic exam question: insert 10, 18, 7, 15, 16, 30, 25, 40, 60, 2, 1, 70 into an empty red-black tree. Every case appears, including a case 1 recolour that climbs to the root.',
      build: () => newTree(),
      ops: () => ins(EXAM),
    },
    {
      id: 6,
      title: 'Delete: the easy cases',
      level: 'Medium',
      learn: 'Start from the level 5 tree. Delete 1 (a red leaf: no fix-up), then 60 (black, but its red child 70 takes its place and simply turns black), then 7 (red again).',
      build: examTree,
      ops: () => [1, 60, 7].map((key) => ({ type: 'delete', key })),
    },
    {
      id: 7,
      title: 'Delete: double black',
      level: 'Hard',
      learn: 'All four delete fix-up cases. Delete 1 (red, easy). Delete 15: a black leaf goes, its NIL is double black, and the sibling\'s red child is on the near side, so case 3 then case 4. Delete 18: the sibling is red, so case 1, then case 2.',
      build: examTree,
      ops: () => [1, 15, 18].map((key) => ({ type: 'delete', key })),
    },
    {
      id: 8,
      title: 'Boss: delete the root and more',
      level: 'Boss',
      learn: 'Delete 16, the root: it has two children, so its successor 18 takes its place, and losing black 18 starts a fix-up (cases 1 and 2). Then delete 25 and 30, which ends in a case 4 rotation.',
      build: examTree,
      ops: () => [16, 25, 30].map((key) => ({ type: 'delete', key })),
    },
  ];

  function playLevel(level) {
    const t = level.build();
    const R = recorder(t);
    R.phase = 'Start';
    R.snap(level.learn, { what: 'Starting tree', why: 'Every level starts from a valid red-black tree (or an empty one).' });
    for (const op of level.ops()) run(t, op, R);
    R.phase = 'Done';
    R.snap('Level complete. Press Restart to watch it again, or pick the next level.', {});
    return { steps: R.steps, tree: t };
  }
  function randomTree(rand = Math.random) {
    const t = newTree();
    const used = new Set();
    while (used.size < 14) used.add(1 + Math.floor(rand() * 98));
    return apply(t, ins([...used]));
  }

  const api = { newTree, fromSpec, recorder, run, apply, check, keysInOrder, shape, LEVELS, EXAM, playLevel, randomTree, blackHeight, height };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RBTree = api;
})(typeof window !== 'undefined' ? window : globalThis);
