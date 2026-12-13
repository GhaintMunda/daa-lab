/* DAA Lab · Greedy engines: activity selection (CLRS 16.1), job sequencing with deadlines
   (Horowitz–Sahni JS), fractional knapsack (Horowitz–Sahni / CLRS 16.2) and Huffman codes (CLRS 16.3).
   Each run records steps: a picture of the board, what is done and why. Ties keep the input order
   (stable sorting), and the page says so. */
(function (root) {
  'use strict';

  const num = (x) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100));
  function frac(a, b) {
    const g = (x, y) => (y ? g(y, x % y) : x);
    const d = g(a, b);
    return b / d === 1 ? String(a / d) : `${a / d}/${b / d}`;
  }
  const stableSort = (arr, cmp) =>
    arr
      .map((v, i) => [v, i])
      .sort((x, y) => cmp(x[0], y[0]) || x[1] - y[1])
      .map((p) => p[0]);

  function makeRecorder(boardFn, statsFn) {
    const R = {
      phase: '',
      steps: [],
      snap(msg, o = {}) {
        R.steps.push(
          Object.assign(
            { phase: R.phase, msg, what: o.what || null, why: o.why || null, focus: o.focus || [], table: o.table || null, stats: statsFn() },
            boardFn(o),
          ),
        );
      },
    };
    return R;
  }

  // ================= ACTIVITY SELECTION =================
  const Activity = (function () {
    function run(input, title) {
      const acts = input.map((a, i) => ({ id: a.name || `a${i + 1}`, name: a.name || `a${i + 1}`, s: a.s, f: a.f, state: 'pending' }));
      let order = acts.map((a) => a.id);
      let lastF = null;
      const chosen = [];
      const R = makeRecorder(
        (o) => ({
          board: {
            type: 'activity',
            acts: acts.map((a) => Object.assign({}, a)),
            order: order.slice(),
            lastF,
            focus: o.focus || [],
          },
        }),
        () => [
          ['activities', acts.length],
          ['selected', chosen.length],
          ['last finish', lastF == null ? '–' : lastF],
        ],
      );
      R.phase = title || 'Activity selection';
      R.snap(`${acts.length} activities, each with a start time s and finish time f. Two activities are compatible if one finishes no later than the other starts (f ≤ s).`, {
        what: 'The input',
        why: 'Goal: choose the largest possible set of activities that do not overlap, for example the most meetings that fit in one room.',
      });
      const sorted = stableSort(acts, (x, y) => x.f - y.f).map((a) => a.id);
      const already = sorted.every((id, i) => id === order[i]);
      order = sorted;
      R.snap(
        already
          ? 'The activities are already sorted by finish time, so no sorting is needed.'
          : `Sort the activities by finish time: ${sorted.map((id) => acts.find((a) => a.id === id).name).join(', ')}. Ties keep their input order.`,
        {
          what: already ? 'Already sorted by finish time' : 'Sort by finish time',
          why: 'The greedy choice is "the activity that finishes first". It leaves the most time for everything after it. Sorting once (O(n log n)) lets us make that choice by scanning left to right.',
        },
      );
      order.forEach((id, i) => {
        const a = acts.find((x) => x.id === id);
        if (i === 0) {
          a.state = 'chosen';
          chosen.push(a.name);
          lastF = a.f;
          R.snap(`Select ${a.name} (${a.s}–${a.f}), the activity that finishes first. Last finish time = ${a.f}.`, {
            focus: [id],
            what: `Select ${a.name}: it finishes first`,
            why: 'Greedy-choice property: some optimal answer always contains the earliest-finishing activity. Swap it in for the first activity of any optimal answer and nothing overlaps, so it is always safe.',
          });
          return;
        }
        if (a.s >= lastF) {
          a.state = 'chosen';
          chosen.push(a.name);
          R.snap(`${a.name} starts at ${a.s} ≥ last finish ${lastF}: compatible. Select it. Last finish time = ${a.f}.`, {
            focus: [id],
            what: `Select ${a.name}`,
            why: `It does not overlap anything already chosen, and among the activities still left it is the one that finishes first (the list is sorted). After choosing, the rest is the same problem on a smaller time range: optimal substructure.`,
          });
          lastF = a.f;
        } else {
          a.state = 'rejected';
          R.snap(`${a.name} starts at ${a.s} < last finish ${lastF}: it overlaps the last selected activity. Reject it.`, {
            focus: [id],
            what: `Reject ${a.name}`,
            why: 'It overlaps an activity we already chose. Because we always kept the earliest finisher, dropping this one can never make the answer smaller.',
          });
        }
      });
      R.snap(`Done. Selected ${chosen.length} activities: {${chosen.join(', ')}}. That is the maximum possible.`, {
        what: `Answer: {${chosen.join(', ')}}`,
        why: 'Time: O(n log n) for sorting plus O(n) for the single scan (O(n) alone if the input is already sorted by finish time).',
      });
      return { steps: R.steps, chosen };
    }
    const A = (pairs) => pairs.map(([s, f], i) => ({ name: `a${i + 1}`, s, f }));
    const LEVELS = [
      { id: 1, title: 'All compatible', level: 'Easy', learn: 'Four activities that touch but never overlap: (1, 3), (3, 5), (5, 7), (8, 9). One may start exactly when another finishes, so all four are chosen.', input: A([[1, 3], [3, 5], [5, 7], [8, 9]]) },
      { id: 2, title: 'Some overlap', level: 'Easy', learn: 'Four activities already sorted by finish time. Watch the "last finish" line: anything starting before it is rejected.', input: A([[1, 4], [3, 5], [0, 6], [5, 7]]) },
      { id: 3, title: 'Exam paper: six activities', level: 'Easy', learn: 'From your paper: activities [1,2] [3,4] [0,6] [5,7] [5,9] [8,9]. Sort by finish time, select the earliest-finishing activity, then keep selecting the next activity whose start is not before the last selected finish. Answer: [1,2], [3,4], [5,7], [8,9]: 4 activities.', input: A([[1, 2], [3, 4], [0, 6], [5, 7], [5, 9], [8, 9]]) },
      { id: 4, title: 'Sort first', level: 'Easy', learn: 'The input is not sorted. The first step sorts it by finish time; the scan is the same as before.', input: A([[5, 9], [1, 2], [3, 4], [0, 6], [5, 7], [8, 9]]) },
      { id: 5, title: 'The CLRS example', level: 'Medium', learn: 'CLRS section 16.1: eleven activities. The answer is {a1, a4, a8, a11}.', input: A([[1, 4], [3, 5], [0, 6], [5, 7], [3, 9], [5, 9], [6, 10], [8, 11], [8, 12], [2, 14], [12, 16]]) },
      { id: 6, title: 'Ties in finish time', level: 'Medium', learn: 'Two pairs of activities finish at the same time. Ties keep their input order; any choice among them still gives the same number of activities.', input: A([[2, 5], [1, 5], [5, 8], [4, 8], [8, 10]]) },
      { id: 7, title: 'Why not earliest start?', level: 'Medium', learn: 'a1 = (0, 10) starts first. Picking by earliest start would take only a1. Picking by earliest finish takes three activities.', input: A([[0, 10], [1, 2], [3, 4], [5, 6]]) },
      { id: 8, title: 'Why not shortest?', level: 'Hard', learn: 'a2 = (4, 7) is the shortest, but it overlaps both others. Picking by shortest duration gives 1; picking by earliest finish gives 2.', input: A([[1, 5], [4, 7], [6, 10]]) },
      { id: 9, title: 'Boss: exam question', level: 'Boss', learn: 'Twelve unsorted activities, as in an exam: sort, scan, and write down the selected set.', input: A([[1, 3], [2, 5], [4, 7], [1, 8], [5, 9], [8, 10], [9, 11], [11, 14], [13, 16], [3, 6], [6, 12], [14, 15]]) },
    ];
    return { run, LEVELS, play: (lv) => run(lv.input, lv.title).steps };
  })();

  // ================= JOB SEQUENCING WITH DEADLINES =================
  const Jobs = (function () {
    function run(input, title) {
      const jobs = input.map((j, i) => ({ id: j.name || `J${i + 1}`, name: j.name || `J${i + 1}`, p: j.p, d: j.d, state: 'pending', slot: null }));
      const n = jobs.length;
      const b = Math.min(n, Math.max(...jobs.map((j) => j.d)));
      const slots = Array(b + 1).fill(null); // slots[1..b]
      let order = jobs.map((j) => j.id);
      let profit = 0;
      const R = makeRecorder(
        (o) => ({ board: { type: 'jobs', jobs: jobs.map((j) => Object.assign({}, j)), order: order.slice(), slots: slots.slice(1), focusSlot: o.slot || null } }),
        () => [
          ['jobs', n],
          ['time slots', b],
          ['scheduled', slots.filter(Boolean).length],
          ['profit', profit],
        ],
      );
      R.phase = title || 'Job sequencing';
      R.snap(`${n} jobs. Each takes one unit of time, earns profit p if it finishes by its deadline d, and only one job runs at a time. There are ${b} time slots (the largest deadline, capped at n).`, {
        what: 'The input',
        why: 'Goal: pick a set of jobs that can all meet their deadlines with the largest total profit, and an order to run them.',
      });
      const sorted = stableSort(jobs, (x, y) => y.p - x.p).map((j) => j.id);
      order = sorted;
      R.snap(`Sort the jobs by profit, largest first: ${sorted.map((id) => jobs.find((j) => j.id === id).name).join(', ')}.`, {
        what: 'Sort by profit (high to low)',
        why: 'The greedy choice is "the most profitable job first". If a job can still be fitted in, taking it never hurts, because every later job is worth at most as much.',
      });
      for (const id of order) {
        const j = jobs.find((x) => x.id === id);
        let t = Math.min(j.d, b);
        const tried = [];
        while (t >= 1 && slots[t]) {
          tried.push(t);
          t--;
        }
        if (t >= 1) {
          slots[t] = j.name;
          j.state = 'chosen';
          j.slot = t;
          profit += j.p;
          R.snap(
            `${j.name} (profit ${j.p}, deadline ${j.d}): ${tried.length ? `slot${tried.length > 1 ? 's' : ''} ${tried.join(', ')} ${tried.length > 1 ? 'are' : 'is'} taken, so ` : ''}put it in slot ${t} (time ${t - 1}–${t}), the latest free slot not after its deadline. Profit so far: ${profit}.`,
            {
              focus: [id],
              slot: t,
              what: `Schedule ${j.name} in slot ${t}`,
              why: 'Putting each job as late as possible keeps the earlier slots free for jobs with tighter deadlines that may still come.',
            },
          );
        } else {
          j.state = 'rejected';
          R.snap(`${j.name} (profit ${j.p}, deadline ${j.d}): every slot from 1 to ${Math.min(j.d, b)} is already taken. It cannot finish in time, so reject it.`, {
            focus: [id],
            what: `Reject ${j.name}`,
            why: 'All slots up to its deadline hold jobs with at least as much profit, so swapping it in could not increase the total.',
          });
        }
      }
      const seq = slots.slice(1).filter(Boolean);
      const rejected = jobs.filter((j) => j.state === 'rejected').map((j) => j.name);
      const gantt = slots
        .slice(1)
        .map((nm, i) => [`${i}–${i + 1}`, nm || 'idle']);
      R.snap(`Done. Gantt chart: ${gantt.map(([t, nm]) => `${t} ${nm}`).join(' | ')}. Run the jobs in slot order: ${seq.join(' → ')}. Total profit = ${profit}${rejected.length ? `. Rejected: ${rejected.join(', ')}` : ''}.`, {
        table: { label: 'Gantt chart (time → job)', cells: gantt },
        what: `Answer: ${seq.join(', ')}, profit ${profit}`,
        why: 'Time: O(n log n) to sort plus O(n · b) for the slot search in this simple version (O(n²) in the worst case). With a disjoint-set structure the slot search becomes almost linear.',
      });
      return { steps: R.steps, profit, seq };
    }
    const J = (ps, ds) => ps.map((p, i) => ({ name: `J${i + 1}`, p, d: ds[i] }));
    const LEVELS = [
      { id: 1, title: 'Every job fits', level: 'Easy', learn: 'Three jobs with deadlines 1, 2 and 3. Each gets its own slot, so all are scheduled.', input: J([40, 30, 20], [3, 1, 2]) },
      { id: 2, title: 'Horowitz–Sahni example', level: 'Easy', learn: 'n = 4, profits (100, 10, 15, 27), deadlines (2, 1, 2, 1). The answer is {J1, J4} with profit 127, run as J4 then J1.', input: J([100, 10, 15, 27], [2, 1, 2, 1]) },
      { id: 3, title: 'Latest free slot', level: 'Medium', learn: 'Profits (20, 15, 10, 5, 1), deadlines (2, 2, 1, 3, 3). Watch each job slide to the latest free slot before its deadline.', input: J([20, 15, 10, 5, 1], [2, 2, 1, 3, 3]) },
      { id: 4, title: 'Same deadline for all', level: 'Easy', learn: 'Four jobs, all with deadline 1. Only one slot exists, so only the most profitable job is done.', input: J([25, 60, 40, 10], [1, 1, 1, 1]) },
      { id: 5, title: 'Exam paper: six jobs + Gantt chart', level: 'Medium', learn: 'From your paper: J1–J6, deadlines (5, 3, 3, 2, 4, 2), profits (200, 180, 190, 300, 120, 100). Sort by profit, put each job in the latest free slot before its deadline, then draw the Gantt chart. Answer: J2, J4, J3, J5, J1 with profit 990; J6 is rejected.', input: J([200, 180, 190, 300, 120, 100], [5, 3, 3, 2, 4, 2]) },
      { id: 6, title: 'Exam: seven jobs', level: 'Medium', learn: 'Profits (3, 5, 20, 18, 1, 6, 30), deadlines (1, 3, 4, 3, 2, 1, 2): a common exam question.', input: J([3, 5, 20, 18, 1, 6, 30], [1, 3, 4, 3, 2, 1, 2]) },
      { id: 7, title: 'Ties in profit', level: 'Medium', learn: 'Two jobs share each profit value. Ties keep the input order; say so in the exam.', input: J([50, 50, 30, 30, 10], [2, 1, 2, 3, 3]) },
      { id: 8, title: 'Deadlines beyond n', level: 'Hard', learn: 'Deadlines up to 9 but only 5 jobs: there are never more than n useful slots, so the slots are capped at 5.', input: J([12, 9, 7, 5, 4], [9, 4, 9, 2, 5]) },
      { id: 9, title: 'Boss: nine jobs', level: 'Boss', learn: 'Nine jobs with mixed deadlines: sorting, sliding to the latest free slot, and several rejections.', input: J([15, 27, 10, 100, 150, 30, 60, 80, 45], [7, 4, 2, 1, 3, 4, 1, 2, 5]) },
    ];
    return { run, LEVELS, play: (lv) => run(lv.input, lv.title).steps };
  })();

  // ================= FRACTIONAL KNAPSACK =================
  const Knap = (function () {
    function run(input, W, title) {
      const items = input.map((it, i) => ({ id: it.name || `i${i + 1}`, name: it.name || `${i + 1}`, v: it.v, w: it.w, ratio: it.v / it.w, x: 0, state: 'pending' }));
      let rem = W;
      let value = 0;
      let order = items.map((it) => it.id);
      const R = makeRecorder(
        (o) => ({ board: { type: 'knap', items: items.map((it) => Object.assign({}, it)), order: order.slice(), W, rem } }),
        () => [
          ['capacity', W],
          ['space left', num(rem)],
          ['value', num(value)],
          ['items', items.length],
        ],
      );
      R.phase = title || 'Fractional knapsack';
      R.snap(`A knapsack of capacity ${W} and ${items.length} items, each with a value v and a weight w. You may take any fraction of an item and get that fraction of its value.`, {
        what: 'The input',
        why: 'Goal: fill the knapsack (total weight ≤ capacity) with the largest total value.',
      });
      order = stableSort(items, (a, b) => b.ratio - a.ratio).map((it) => it.id);
      R.snap(`Compute value per unit weight v/w for each item and sort, highest first: ${order
        .map((id) => {
          const it = items.find((x) => x.id === id);
          return `${it.name} (${num(it.ratio)})`;
        })
        .join(', ')}.`, {
        what: 'Sort by v/w (high to low)',
        why: 'Each unit of capacity should hold the most value it can. The item with the best value per unit weight is the best use of space, so it goes in first.',
      });
      for (const id of order) {
        const it = items.find((x) => x.id === id);
        if (rem <= 0) {
          it.state = 'skipped';
          continue;
        }
        if (it.w <= rem) {
          it.x = 1;
          it.state = 'full';
          rem -= it.w;
          value += it.v;
          R.snap(`Item ${it.name} (v = ${it.v}, w = ${it.w}) fits completely: take all of it. Space left ${num(rem)}, value ${num(value)}.`, {
            focus: [id],
            what: `Take all of item ${it.name}`,
            why: 'It has the best v/w among the items left, and the whole item fits, so no other choice could add more value for this space.',
          });
        } else {
          it.x = rem / it.w;
          it.xText = frac(Math.round(rem * 1000), Math.round(it.w * 1000));
          it.state = 'part';
          value += it.v * it.x;
          R.snap(`Item ${it.name} (v = ${it.v}, w = ${it.w}) does not fit: only ${num(rem)} space is left. Take ${frac(Math.round(rem * 1000), Math.round(it.w * 1000))} of it, worth ${it.v} × ${frac(Math.round(rem * 1000), Math.round(it.w * 1000))} = ${num(it.v * it.x)}. The knapsack is full.`, {
            focus: [id],
            what: `Take ${frac(Math.round(rem * 1000), Math.round(it.w * 1000))} of item ${it.name}`,
            why: 'Fractions are allowed, so we fill the last bit of space with the best item left. At most one item is ever split.',
          });
          rem = 0;
        }
      }
      items.forEach((it) => {
        if (it.state === 'pending') it.state = 'skipped';
      });
      const xs = items.map((it) => (it.x === 1 ? '1' : it.x === 0 ? '0' : it.xText));
      R.snap(`Done. x = (${xs.join(', ')}) in input order. Total value = ${num(value)}${rem > 0 ? `, with ${num(rem)} space unused because every item fit` : ''}.`, {
        what: `Answer: value ${num(value)}`,
        why: 'Time: O(n log n) for sorting plus O(n) for the single pass. This greedy is optimal for the fractional problem only; for 0/1 knapsack (no fractions) it can fail, which is why 0/1 knapsack needs dynamic programming.',
      });
      return { steps: R.steps, value, xs: items.map((it) => it.x) };
    }
    const K = (vs, ws) => vs.map((v, i) => ({ name: String(i + 1), v, w: ws[i] }));
    const LEVELS = [
      { id: 1, title: 'Everything fits', level: 'Easy', learn: 'Capacity 30, three items with total weight 25. Every item fits whole, so the greedy order does not even matter here.', input: K([20, 30, 15], [10, 5, 10]), W: 30 },
      { id: 2, title: 'Exam paper: val [60, 100, 120], W = 50', level: 'Easy', learn: 'From your paper (also CLRS 16.2): val[] = [60, 100, 120], wt[] = [10, 20, 30], capacity 50. Fractional answer: 240 (items 1 and 2 whole, 2/3 of item 3). If the question were 0/1 knapsack, the answer would be 220 (items 2 and 3): see level 8.', input: K([60, 100, 120], [10, 20, 30]), W: 50 },
      { id: 3, title: 'Horowitz–Sahni example', level: 'Medium', learn: 'm = 20, profits (25, 24, 15), weights (18, 15, 10). The answer is 31.5 with x = (0, 1, 1/2).', input: K([25, 24, 15], [18, 15, 10]), W: 20 },
      { id: 4, title: 'Exam paper: 5 items, 10 kg', level: 'Medium', learn: 'From your paper: capacity 10 kg, weights (3, 3, 2, 5, 1), profits (10, 15, 10, 12, 8). Ratios: 3.33, 5, 5, 2.4, 8. Take items 5, 2, 3, 1 whole and 1/5 of item 4. Answer: profit 45.4. (If no fractions were allowed, the 0/1 answer is 43: items 1, 2, 3, 5.)', input: K([10, 15, 10, 12, 8], [3, 3, 2, 5, 1]), W: 10 },
      { id: 5, title: 'Ratio, not value', level: 'Medium', learn: 'Item 1 has the biggest value but the worst v/w. Sorting by value would lose; sorting by v/w wins.', input: K([100, 60, 50], [50, 20, 10]), W: 40 },
      { id: 6, title: 'Only a fraction fits', level: 'Easy', learn: 'Capacity 6 but the best item weighs 10: the knapsack takes 3/5 of it and is full.', input: K([50, 20], [10, 5]), W: 6 },
      { id: 7, title: 'Ties in v/w', level: 'Medium', learn: 'Two items have the same v/w. Either order gives the same total value; this lab keeps the input order.', input: K([30, 18, 20, 10], [10, 6, 5, 10]), W: 18 },
      { id: 8, title: 'Where 0/1 greedy fails', level: 'Hard', learn: 'The CLRS example again, capacity 50. Fractional greedy gets 240. If items could not be split, greedy by v/w would get only 160 while the best 0/1 answer is 220: so 0/1 knapsack needs DP.', input: K([60, 100, 120], [10, 20, 30]), W: 50 },
      { id: 9, title: 'Boss: seven items', level: 'Boss', learn: 'n = 7, m = 15, profits (10, 5, 15, 7, 6, 18, 3), weights (2, 3, 5, 7, 1, 4, 1): a classic exam question with answer 55.33.', input: K([10, 5, 15, 7, 6, 18, 3], [2, 3, 5, 7, 1, 4, 1]), W: 15 },
    ];
    return { run, LEVELS, play: (lv) => run(lv.input, lv.W, lv.title).steps };
  })();

  // ================= HUFFMAN CODES =================
  const Huff = (function () {
    let uid = 100000;
    function run(input, title) {
      const leaves = input.map((c) => ({ id: ++uid, key: c.f, label: c.ch, ch: [] }));
      let Q = stableSort(leaves, (a, b) => a.key - b.key);
      const clone = (x) => ({ id: x.id, key: x.key, mark: false, label: x.label || null, edge: x.edge || null, ch: x.ch.map(clone) });
      let codes = null;
      const R = makeRecorder(
        (o) => ({ roots: Q.map(clone), min: null, focus: o.focus || [], link: o.link || [], table: o.table || null }),
        () => [
          ['characters', input.length],
          ['trees in Q', Q.length],
          ['merges', input.length - Q.length],
          ['total freq', input.reduce((a, c) => a + c.f, 0)],
        ],
      );
      R.phase = title || 'Huffman code';
      R.snap(`${input.length} characters with their frequencies. Each starts as a one-node tree. The min-priority queue Q keeps the trees ordered by frequency (left = smallest).`, {
        what: 'Put every character in Q',
        why: 'Goal: a prefix code (no code is the start of another) that minimises the total number of bits, Σ freq × code length. Rare characters should get long codes and frequent ones short codes.',
      });
      let step = 0;
      while (Q.length > 1) {
        step++;
        const x = Q[0];
        const y = Q[1];
        R.snap(`Merge ${step}: take the two smallest trees, ${x.label || x.key} (${x.key}) and ${y.label || y.key} (${y.key}).`, {
          focus: [x.id, y.id],
          what: `Extract the two smallest: ${x.key} and ${y.key}`,
          why: 'Greedy choice: the two least frequent characters can always be the two deepest leaves, as siblings, in some optimal tree. So merging them first is safe.',
        });
        Q = Q.slice(2);
        x.edge = '0';
        y.edge = '1';
        const z = { id: ++uid, key: x.key + y.key, label: null, ch: [x, y] };
        // insert z after any tree of equal frequency (stable)
        let i = 0;
        while (i < Q.length && Q[i].key <= z.key) i++;
        Q.splice(i, 0, z);
        R.snap(`New node with frequency ${x.key} + ${y.key} = ${z.key}: ${x.key} becomes its left child (edge 0) and ${y.key} its right child (edge 1). Put it back into Q in frequency order.`, {
          link: [z.id, x.id, y.id],
          what: `New tree of weight ${z.key}`,
          why: 'The merged pair now acts like one character whose frequency is their sum. The problem has one character fewer but the same form: optimal substructure.',
        });
      }
      // codes
      codes = [];
      const walk = (x, code) => {
        if (!x.ch.length) codes.push([x.label, code || '0']);
        else x.ch.forEach((c) => walk(c, code + c.edge));
      };
      if (Q[0]) walk(Q[0], '');
      const byInput = input.map((c) => codes.find((r) => r[0] === c.ch));
      const bits = input.reduce((a, c) => a + c.f * byInput.find((r) => r[0] === c.ch)[1].length, 0);
      R.snap(`One tree is left: the Huffman tree. Read each code from the root: left edge = 0, right edge = 1. Total cost B(T) = Σ freq × code length = ${bits} bits.`, {
        what: 'Read off the codes',
        why: 'Every character sits at a leaf, so no code is a prefix of another. With n characters there are n − 1 merges; using a binary min-heap for Q, the whole algorithm takes O(n log n).',
        table: { label: 'Codes', cells: byInput.map(([c, code]) => [c, code]) },
      });
      const total = input.reduce((a, c) => a + c.f, 0);
      const fixed = Math.max(1, Math.ceil(Math.log2(input.length)));
      const avg = bits / total;
      R.snap(`Average bits per character = B(T) / total frequency = ${bits} / ${total} = ${num(avg)} bits. A fixed-length code needs ⌈log₂ ${input.length}⌉ = ${fixed} bits per character (${fixed * total} bits), so Huffman saves ${num(((fixed * total - bits) / (fixed * total)) * 100)}%.`, {
        what: `Average = ${bits} / ${total} = ${num(avg)} bits per character`,
        why: 'Exam answer format: write each code, then Σ (frequency × code length) for the total bits, then divide by the total frequency for the average. Compare with the fixed-length code to show the saving.',
        table: { label: 'freq × length', cells: byInput.map(([c, code]) => [c, `${input.find((x) => x.ch === c).f} × ${code.length} = ${input.find((x) => x.ch === c).f * code.length}`]) },
      });
      return { steps: R.steps, codes: byInput, bits, avg };
    }
    const H = (pairs) => pairs.map(([ch, f]) => ({ ch, f }));
    const LEVELS = [
      { id: 1, title: 'Two characters', level: 'Easy', learn: 'a:3, b:5. One merge, and each character gets a 1-bit code.', input: H([['a', 3], ['b', 5]]) },
      { id: 2, title: 'Three characters', level: 'Easy', learn: 'x:2, y:3, z:6. The two rare ones merge first, so the common one gets the shortest code.', input: H([['x', 2], ['y', 3], ['z', 6]]) },
      { id: 3, title: 'Exam paper: a–f, average bits', level: 'Medium', learn: 'From your paper (also CLRS Figure 16.5): a:45, b:13, c:12, d:16, e:9, f:5. Build the Huffman tree, read the codes, and find the average bits per character: 224 / 100 = 2.24 bits, against 3 bits for a fixed-length code.', input: H([['a', 45], ['b', 13], ['c', 12], ['d', 16], ['e', 9], ['f', 5]]) },
      { id: 4, title: 'Equal frequencies', level: 'Easy', learn: 'Four characters, each frequency 10. The tree is perfectly balanced and every code has 2 bits, like a fixed-length code.', input: H([['p', 10], ['q', 10], ['r', 10], ['s', 10]]) },
      { id: 5, title: 'Very skewed frequencies', level: 'Medium', learn: 'Frequencies 1, 1, 2, 3, 5, 8 (Fibonacci numbers) build the most lopsided tree: codes of length 1 up to 5.', input: H([['a', 1], ['b', 1], ['c', 2], ['d', 3], ['e', 5], ['f', 8]]) },
      { id: 6, title: 'Encode a word', level: 'Medium', learn: 'The word MISSISSIPPI: M:1, I:4, S:4, P:2. Huffman needs 21 bits; a fixed 2-bit code needs 22.', input: H([['M', 1], ['P', 2], ['I', 4], ['S', 4]]) },
      { id: 7, title: 'Ties', level: 'Hard', learn: 'Several trees share a frequency. This lab puts a new tree after existing trees of the same weight. Other tie rules give different codes but the same total cost.', input: H([['a', 4], ['b', 4], ['c', 4], ['d', 2], ['e', 2]]) },
      { id: 8, title: 'Boss: seven characters', level: 'Boss', learn: 'A:10, E:15, I:12, O:3, U:4, S:13, T:1: a classic exam question with seven characters.', input: H([['A', 10], ['E', 15], ['I', 12], ['O', 3], ['U', 4], ['S', 13], ['T', 1]]) },
    ];
    return { run, LEVELS, play: (lv) => run(lv.input, lv.title).steps };
  })();

  const api = { Activity, Jobs, Knap, Huff, num, frac };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Greedy = api;
})(typeof window !== 'undefined' ? window : globalThis);
