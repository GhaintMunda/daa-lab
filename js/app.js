/* DAA Lab · page wiring: routing, levels, playground, learn figure, home preview, photo solver. */
(function () {
  'use strict';
  const F = window.Fib;
  const B = window.BTree;
  const RB = window.RBTree;
  const BH = window.Binomial;
  const G = window.Greedy;
  const GR = window.Graph;
  const DP = window.DP;
  const BK = window.BT;
  const $ = (id) => document.getElementById(id);

  // ---------- small storage helper (per-viewer progress; the page works without it) ----------
  const KEY = 'daa-lab-progress-v1';
  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }
  function saveProgress(p) {
    try {
      localStorage.setItem(KEY, JSON.stringify(p));
    } catch (e) {
      /* storage blocked: progress just is not kept */
    }
  }
  const progress = loadProgress();

  // ---------- routing ----------
  // Views: home, solve, and one view per topic. Topic tabs are #<topic>-learn|levels|play|tricks.
  const TOPICS = {
    fib: 'Fibonacci heap',
    bt: 'B-tree',
    rb: 'Red-black tree',
    bh: 'Binomial heap',
    act: 'Activity selection',
    job: 'Job sequencing',
    fk: 'Fractional knapsack',
    huff: 'Huffman codes',
    kru: "Kruskal's algorithm",
    prim: "Prim's algorithm",
    sp: 'Shortest paths',
    dpm: 'Memoization and tabulation',
    mcm: 'Matrix chain multiplication',
    lcs: 'Longest common subsequence',
    k01: '0/1 knapsack',
    fw: 'All-pairs shortest paths',
    nq: 'n-Queens',
    sos: 'Sum of subsets',
    gc: 'Graph colouring',
    ham: 'Hamiltonian cycles',
    tsp: 'Travelling salesman',
  };
  const UNITS = { unit1: 'Data structures', greedy: 'Greedy method', dp: 'Dynamic programming', bk: 'Backtracking' };
  const views = ['home', 'solve', ...Object.keys(UNITS), ...Object.keys(TOPICS)];
  const inited = {};

  function route() {
    const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
    let view = 'home';
    let tab = null;
    let anchor = null;
    const m = /^(fib|bt|rb|bh|act|job|fk|huff|kru|prim|sp|dpm|mcm|lcs|k01|fw|nq|sos|gc|ham|tsp)-(learn|levels|play|tricks)$/.exec(hash);
    if (views.includes(hash)) view = hash;
    else if (m) {
      view = m[1];
      tab = m[2];
    } else if (hash) {
      const target = document.getElementById(hash);
      const panel = target && target.closest('[data-panel]');
      if (panel) {
        view = panel.closest('.view').id;
        tab = panel.dataset.panel;
        anchor = target;
      }
    }
    if (TOPICS[view] && !tab) tab = 'learn';

    views.forEach((v) => $(v).classList.toggle('is-on', v === view));
    const unit = $(view).dataset.unit || view;
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === unit) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (TOPICS[view]) {
      const v = $(view);
      v.querySelectorAll('[data-panel]').forEach((p) => p.classList.toggle('is-on', p.dataset.panel === tab));
      v.querySelectorAll('[data-tab]').forEach((a) => {
        if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
      init(view + '-' + tab);
    }
    if (view === 'home') init('home');
    miniActive = view === 'home';
    document.title = view === 'home' ? 'DAA Lab' : view === 'solve' ? 'Solve from a photo · DAA Lab' : `${TOPICS[view] || UNITS[view]} · DAA Lab`;
    // Section ids double as routes, so the browser also jumps to them; put the scroll where it belongs.
    const place = () => (anchor ? anchor.scrollIntoView({ block: 'start' }) : window.scrollTo(0, 0));
    place();
    requestAnimationFrame(place);
    lastPlace = place;
  }
  let lastPlace = null;
  window.addEventListener('load', () => lastPlace && setTimeout(lastPlace, 0));

  function init(name) {
    if (inited[name]) return;
    inited[name] = true;
    const fn = {
      home: initHome,
      'fib-learn': initLearn,
      'fib-levels': () => levelSection(FIB_LEVELS),
      'fib-play': initPlay,
      'bt-learn': initBtLearn,
      'bt-levels': () => levelSection(BT_LEVELS),
      'bt-play': initBtPlay,
      'rb-learn': initRbLearn,
      'rb-levels': () => levelSection(RB_LEVELS),
      'rb-play': initRbPlay,
      'bh-learn': initBhLearn,
      'bh-levels': () => levelSection(BH_LEVELS),
      'bh-play': initBhPlay,
      'act-levels': () => levelSection(greedyLevels('act', G.Activity, 'board')),
      'job-levels': () => levelSection(greedyLevels('job', G.Jobs, 'board')),
      'fk-levels': () => levelSection(greedyLevels('fk', G.Knap, 'board')),
      'huff-levels': () => levelSection(greedyLevels('huff', G.Huff, 'tree')),
      'act-play': initActPlay,
      'job-play': initJobPlay,
      'fk-play': initFkPlay,
      'huff-play': initHuffPlay,
      'kru-levels': () => levelSection(graphLevels('kru', GR.Kruskal)),
      'prim-levels': () => levelSection(graphLevels('prim', GR.Prim)),
      'sp-levels': () => levelSection(graphLevels('sp', GR.SP)),
      'kru-play': initKruPlay,
      'prim-play': initPrimPlay,
      'sp-play': initSpPlay,
      'dpm-levels': () => levelSection(dpLevels('dpm', DP.Memo)),
      'mcm-levels': () => levelSection(dpLevels('mcm', DP.MCM)),
      'lcs-levels': () => levelSection(dpLevels('lcs', DP.LCS)),
      'k01-levels': () => levelSection(dpLevels('k01', DP.K01)),
      'fw-levels': () => levelSection(dpLevels('fw', DP.FW)),
      'dpm-play': initDpmPlay,
      'mcm-play': initMcmPlay,
      'lcs-play': initLcsPlay,
      'k01-play': initK01Play,
      'fw-play': initFwPlay,
      'nq-levels': () => levelSection(bkLevels('nq', BK.Q, { StageClass: window.QBoard, legend: Q_LEGEND })),
      'sos-levels': () => levelSection(bkLevels('sos', BK.S, { legend: SOS_LEGEND })),
      'gc-levels': () => levelSection(bkLevels('gc', BK.C, { StageClass: window.GraphBoard, legend: GC_LEGEND })),
      'ham-levels': () => levelSection(bkLevels('ham', BK.H, { StageClass: window.GraphBoard, legend: HAM_LEGEND })),
      'tsp-levels': () => levelSection(bkLevels('tsp', BK.T, { StageClass: window.GraphBoard, legend: TSP_LEGEND })),
      'nq-play': initNqPlay,
      'sos-play': initSosPlay,
      'gc-play': initGcPlay,
      'ham-play': initHamPlay,
      'tsp-play': initTspPlay,
    }[name];
    if (fn) fn();
  }

  // ---------- home: a looping consolidation on the mini stage ----------
  let miniActive = false;
  function initHome() {
    const stage = new window.Stage($('mini-stage'), { label: 'Fibonacci heap consolidation, playing on a loop', duration: 600, fit: true });
    const steps = F.playLevel(F.LEVELS[2]).steps.filter((s) => s.phase !== 'Done');
    let i = 0;
    const show = () => {
      stage.show(steps[i], { animate: i !== 0 });
      $('mini-cap').textContent = steps[i].msg;
    };
    show();
    setInterval(() => {
      if (!miniActive || document.hidden) return;
      i = (i + 1) % steps.length;
      if (i === 0) stage.reset();
      show();
    }, 2600);
  }

  // ---------- learn: draw CLRS Figure 19.2(a) ----------
  function initLearn() {
    const h = F.fromSpec(F.FIG_19_2);
    const R = F.recorder(h);
    R.snap('', {});
    new window.Stage($('learn-stage'), { label: 'CLRS Figure 19.2: a Fibonacci heap with five trees' }).show(R.steps[0], { animate: false });
  }

  // ---------- levels (shared by every topic) ----------
  const BT_LEGEND = `<li><span class="sw sw--focus"></span>looking at now</li>
    <li><span class="sw sw--link sw--sq"></span>key on the move</li>
    <li><span class="sw sw--over sw--sq"></span>overflow (m keys)</li>
    <li><span class="sw sw--under sw--sq"></span>underflow (too few keys)</li>`;
  const FIB_LEVELS = {
    key: 'fib',
    levels: F.LEVELS,
    play: (lv) => F.playLevel(lv).steps,
    pick: 'level-pick',
    title: 'lvl-title',
    learn: 'lvl-learn',
    host: 'level-lab',
    prefix: 'lv',
    lab: { predict: false }, // Naman, 31 Oct: no predict mode in Fibonacci levels
  };
  const BT_LEVELS = {
    key: 'bt',
    levels: B.LEVELS,
    play: (lv) => B.playLevel(lv).steps,
    pick: 'bt-level-pick',
    title: 'bt-lvl-title',
    learn: 'bt-lvl-learn',
    host: 'bt-level-lab',
    prefix: 'blv',
    lab: { StageClass: window.BStage, legend: BT_LEGEND, label: 'B-tree level drawing' },
  };

  const RB_LEGEND = `<li><span class="sw sw--black"></span>black</li>
    <li><span class="sw sw--red"></span>red</li>
    <li><span class="sw sw--focus"></span>looking at now</li>
    <li><span class="sw sw--link"></span>involved in the move</li>
    <li><span class="sw sw--x"></span>x = double black</li>
    <li><label class="nil-tog"><input type="checkbox" class="nil-input">Show NIL leaves</label></li>`;
  const BH_LEGEND = `<li><span class="sw sw--focus"></span>looking at now</li>
    <li><span class="sw sw--link"></span>linked or swapped</li>
    <li><span class="sw sw--min"></span>minimum</li>
    <li><span class="btag-sw">B<sub>k</sub></span>tree type of each root</li>`;
  const RB_LEVELS = {
    key: 'rb',
    levels: RB.LEVELS,
    play: (lv) => RB.playLevel(lv).steps,
    pick: 'rb-level-pick',
    title: 'rb-lvl-title',
    learn: 'rb-lvl-learn',
    host: 'rb-level-lab',
    prefix: 'rlv',
    lab: { StageClass: window.RBStage, legend: RB_LEGEND, predict: false, label: 'Red-black tree level drawing' },
  };
  const BH_LEVELS = {
    key: 'bh',
    levels: BH.LEVELS,
    play: (lv) => BH.playLevel(lv).steps,
    pick: 'bh-level-pick',
    title: 'bh-lvl-title',
    learn: 'bh-lvl-learn',
    host: 'bh-level-lab',
    prefix: 'hlv',
    lab: { legend: BH_LEGEND, predict: false, label: 'Binomial heap level drawing' },
  };
  const GREEDY_LEGEND = `<li><span class="sw sw--focus sw--sq"></span>looking at now</li>
    <li><span class="sw sw--min sw--sq" style="background:var(--st-min-bg)"></span>chosen</li>
    <li><span class="sw sw--over sw--sq"></span>rejected</li>`;
  const HUFF_LEGEND = `<li><span class="sw sw--focus"></span>the two smallest</li>
    <li><span class="sw sw--link"></span>just merged</li>
    <li><span class="btag-sw">0 / 1</span>left / right edge</li>`;
  /** Level-section config for a greedy topic. kind: 'board' (GBoard) or 'tree' (Huffman on the heap stage). */
  function greedyLevels(key, M, kind) {
    return {
      key,
      levels: M.LEVELS,
      play: (lv) => M.play(lv),
      pick: `${key}-level-pick`,
      title: `${key}-lvl-title`,
      learn: `${key}-lvl-learn`,
      host: `${key}-level-lab`,
      prefix: `${key}lv`,
      lab: kind === 'board' ? { StageClass: window.GBoard, legend: GREEDY_LEGEND, predict: false } : { legend: HUFF_LEGEND, predict: false },
    };
  }
  const GRAPH_LEGEND = `<li><span class="sw sw--focus sw--sq"></span>looking at now</li>
    <li><span class="sw sw--min sw--sq" style="background:var(--st-min-bg)"></span>in the tree / finished</li>
    <li><span class="sw sw--link sw--dash"></span>best link so far</li>
    <li><span class="sw sw--over sw--dash"></span>rejected (cycle)</li>
    <li><span class="btag-sw">5</span>key or distance d</li>`;
  function graphLevels(key, M) {
    return {
      key,
      levels: M.LEVELS,
      play: (lv) => M.play(lv),
      pick: `${key}-level-pick`,
      title: `${key}-lvl-title`,
      learn: `${key}-lvl-learn`,
      host: `${key}-level-lab`,
      prefix: `${key}lv`,
      lab: { StageClass: window.GraphBoard, legend: GRAPH_LEGEND, predict: false, label: 'Graph level drawing' },
    };
  }
  const DP_LEGEND = `<li><span class="sw sw--focus sw--sq"></span>cell being filled</li>
    <li><span class="sw sw--link sw--sq"></span>cells it uses</li>
    <li><span class="sw sw--min sw--sq" style="background:var(--st-min-bg)"></span>answer path / changed</li>`;
  function dpLevels(key, M) {
    return {
      key,
      levels: M.LEVELS,
      play: (lv) => M.play(lv),
      pick: `${key}-level-pick`,
      title: `${key}-lvl-title`,
      learn: `${key}-lvl-learn`,
      host: `${key}-level-lab`,
      prefix: `${key}lv`,
      lab: { StageClass: window.DPBoard, legend: DP_LEGEND, predict: false, label: 'DP table' },
    };
  }
  const Q_LEGEND = `<li><span class="sw sw--focus sw--sq"></span>square being tested</li>
    <li><span class="sw sw--over"></span>attacking queen</li>
    <li><span class="sw sw--over sw--sq"></span>dead-end row</li>
    <li><span class="sw sw--min"></span>solution</li>`;
  const SOS_LEGEND = `<li><span class="sw sw--focus"></span>node being generated</li>
    <li><span class="btag-sw">1 / 0</span>take / leave out the weight</li>
    <li><span class="btag-sw">✓ ✗</span>solution / killed by a bound</li>`;
  const GC_LEGEND = `<li><span class="sw sw--focus"></span>vertex being coloured</li>
    <li><span class="sw sw--focus sw--sq"></span>clashing edge</li>
    <li><span class="btag-sw">1 2 3 4</span>colour number (red, green, blue, yellow)</li>`;
  const HAM_LEGEND = `<li><span class="sw sw--min sw--sq" style="background:var(--st-min-bg)"></span>path so far</li>
    <li><span class="sw sw--focus"></span>vertex just added</li>
    <li><span class="btag-sw">1 2 3</span>position in the path</li>`;
  const TSP_LEGEND = `<li><span class="sw sw--min sw--sq" style="background:var(--st-min-bg)"></span>path being built</li>
    <li><span class="sw sw--link sw--dash"></span>best tour so far</li>
    <li><span class="sw sw--focus"></span>city / pruned edge</li>`;
  function bkLevels(key, M, lab) {
    return {
      key,
      levels: M.LEVELS,
      play: (lv) => M.play(lv),
      pick: `${key}-level-pick`,
      title: `${key}-lvl-title`,
      learn: `${key}-lvl-learn`,
      host: `${key}-level-lab`,
      prefix: `${key}lv`,
      lab: Object.assign({ predict: false, label: 'Backtracking level drawing' }, lab),
    };
  }
  /** Wire the "Show NIL leaves" box in a red-black lab's legend. */
  function wireNil(host, player) {
    const box = host.querySelector('.nil-input');
    if (box) box.addEventListener('change', () => player.stage.setShowNil(box.checked));
  }

  function levelSection(cfg) {
    let current = null;
    const player = window.createLab(
      $(cfg.host),
      Object.assign({ prefix: cfg.prefix, label: 'Level drawing' }, cfg.lab || {}, {
        onDone: (score) => {
          if (!current) return;
          const p = (progress[cfg.key] = progress[cfg.key] || {});
          const prev = p[current.id] || {};
          const rec = { done: true, best: prev.best || null };
          if (score.predict && score.asked) {
            const pct = score.right / score.asked;
            if (!prev.best || pct > prev.best.pct) rec.best = { pct, right: score.right, asked: score.asked };
          }
          p[current.id] = rec;
          saveProgress(progress);
          render();
        },
      }),
    );
    function render() {
      const box = $(cfg.pick);
      box.innerHTML = '';
      for (const lv of cfg.levels) {
        const rec = progress[cfg.key] && progress[cfg.key][lv.id];
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'lvl';
        b.setAttribute('aria-pressed', String(current === lv));
        const best = rec && rec.best ? ` · ${rec.best.right}/${rec.best.asked}` : '';
        b.innerHTML = `<span class="lvl__n"><span>Level ${lv.id} · <span class="lvl__lvl" data-l="${lv.level}">${lv.level}</span></span>${
          rec && rec.done ? `<span class="lvl__done">✓${best}</span>` : ''
        }</span><span class="lvl__t"></span>`;
        b.querySelector('.lvl__t').textContent = lv.title;
        b.addEventListener('click', () => pick(lv));
        box.appendChild(b);
      }
    }
    function pick(lv) {
      current = lv;
      $(cfg.title).textContent = `Level ${lv.id}: ${lv.title}` + (lv.m ? ` · order m = ${lv.m}` : '');
      $(cfg.learn).textContent = lv.learn;
      player.load(cfg.play(lv), { animate: false });
      render();
    }
    wireNil($(cfg.host), player);
    render();
    const done = progress[cfg.key] || {};
    pick(cfg.levels.find((l) => !(done[l.id] && done[l.id].done)) || cfg.levels[0]);
  }

  // ---------- B-tree learn figure ----------
  function initBtLearn() {
    const t = B.apply(B.newTree(5), B.EXAM5.map((key) => ({ type: 'insert', key })));
    const R = B.recorder(t);
    R.snap('', {});
    new window.BStage($('bt-learn-stage'), { label: 'B-tree of order 5 with 20 keys' }).show(R.steps[0], { animate: false });
  }

  // ---------- B-tree playground ----------
  let bp = null;
  let bt = null;
  function initBtPlay() {
    bp = window.createLab($('bt-play-lab'), {
      prefix: 'bpg',
      StageClass: window.BStage,
      legend: BT_LEGEND,
      label: 'Playground B-tree',
      pick: (k) => {
        $('bt-key').value = String(k);
        $('bt-key').focus();
        berr('');
      },
    });
    const opts = () => ({ evenSplit: $('bt-even').value, replaceWith: $('bt-rep').value });
    const fresh = (spec, msg) => {
      const m = Number($('bt-m').value);
      bt = spec === 'exam' ? B.apply(B.newTree(5, opts()), B.EXAM5.map((key) => ({ type: 'insert', key }))) : B.newTree(m, opts());
      if (spec === 'exam') $('bt-m').value = '5';
      if (spec === 'random') bt = (() => {
        const r = B.randomTree(m);
        r.evenSplit = opts().evenSplit;
        r.replaceWith = opts().replaceWith;
        return r;
      })();
      syncEven();
      const R = B.recorder(bt);
      R.phase = 'Ready';
      R.snap(msg, {});
      bp.load(R.steps, { animate: false });
    };
    const syncEven = () => {
      $('bt-even-wrap').hidden = Number($('bt-m').value) % 2 === 1;
    };
    const parseKeys = () => {
      const raw = $('bt-key').value.trim();
      if (!raw) return null;
      const parts = raw.split(/[\s,]+/).filter(Boolean);
      const nums = parts.map(Number);
      if (!nums.length || nums.some((n) => !Number.isInteger(n))) return 'bad';
      return nums;
    };
    const runOps = (type) => {
      const keys = parseKeys();
      if (keys === null) return berr('Type a key, or several keys separated by commas.');
      if (keys === 'bad') return berr('Use whole numbers only, for example 25 or 1, 12, 8.');
      berr('');
      const R = B.recorder(bt);
      R.phase = 'Before';
      R.snap(`The tree before ${keys.length > 1 ? `these ${keys.length} operations` : 'this operation'}. Press Play or Next to watch each step.`, {});
      keys.forEach((key) => B.run(bt, { type, key }, R));
      bp.load(R.steps, { keepPositions: true, autoplay: !bp.predict });
      $('bt-key').value = '';
    };
    $('bt-insert').addEventListener('click', () => runOps('insert'));
    $('bt-delete').addEventListener('click', () => runOps('delete'));
    $('bt-search').addEventListener('click', () => runOps('search'));
    $('bt-key').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runOps('insert');
    });
    $('bt-key').addEventListener('input', () => berr(''));
    $('bt-m').addEventListener('change', () => fresh(null, `New empty B-tree of order ${$('bt-m').value}. Changing the order starts a new tree.`));
    $('bt-even').addEventListener('change', () => (bt.evenSplit = $('bt-even').value));
    $('bt-rep').addEventListener('change', () => (bt.replaceWith = $('bt-rep').value));
    $('bt-exam').addEventListener('click', () => fresh('exam', 'The order-5 exam tree (20 keys). Try deleting keys and predict what happens.'));
    $('bt-random').addEventListener('click', () => fresh('random', `A random B-tree of order ${$('bt-m').value} with 16 keys.`));
    $('bt-clear').addEventListener('click', () => fresh(null, `Empty tree of order ${$('bt-m').value}. Type keys like 1, 12, 8, 2 and press Insert.`));
    fresh('exam', 'The order-5 exam tree (20 keys). Type a key or a list (1, 12, 8) and press Insert, Delete or Search. Tap a key to copy it into the box.');
  }
  function berr(t) {
    $('bt-err').textContent = t || '';
  }

  // ---------- red-black learn figure + playground ----------
  function initRbLearn() {
    const t = RB.apply(RB.newTree(), RB.EXAM.map((key) => ({ type: 'insert', key })));
    const R = RB.recorder(t);
    R.snap('', {});
    new window.RBStage($('rb-learn-stage'), { label: 'Red-black tree with NIL leaves', showNil: true }).show(R.steps[0], { animate: false });
  }
  /** Shared key-list parser for the playgrounds: "25" or "1, 12, 8". */
  function parseKeyList(raw) {
    raw = raw.trim();
    if (!raw) return null;
    const nums = raw.split(/[\s,]+/).filter(Boolean).map(Number);
    if (!nums.length || nums.some((n) => !Number.isInteger(n))) return 'bad';
    return nums;
  }
  function initRbPlay() {
    const err = (t) => ($('rb-err').textContent = t || '');
    const lab = window.createLab($('rb-play-lab'), {
      prefix: 'rpg',
      StageClass: window.RBStage,
      legend: RB_LEGEND,
      predict: false,
      label: 'Playground red-black tree',
      pick: (k) => {
        $('rb-key').value = String(k);
        $('rb-key').focus();
        err('');
      },
    });
    wireNil($('rb-play-lab'), lab);
    let t = null;
    const fresh = (tree, msg) => {
      t = tree;
      const R = RB.recorder(t);
      R.phase = 'Ready';
      R.snap(msg, {});
      lab.load(R.steps, { animate: false });
    };
    const runOps = (type) => {
      const keys = parseKeyList($('rb-key').value);
      if (keys === null) return err('Type a key, or several keys separated by commas.');
      if (keys === 'bad') return err('Use whole numbers only, for example 25 or 10, 18, 7.');
      err('');
      const R = RB.recorder(t);
      R.phase = 'Before';
      R.snap(`The tree before ${keys.length > 1 ? `these ${keys.length} operations` : 'this operation'}. Press Play or Next to watch each step.`, {});
      keys.forEach((key) => RB.run(t, { type, key }, R));
      lab.load(R.steps, { keepPositions: true, autoplay: true });
      $('rb-key').value = '';
    };
    $('rb-insert').addEventListener('click', () => runOps('insert'));
    $('rb-delete').addEventListener('click', () => runOps('delete'));
    $('rb-search').addEventListener('click', () => runOps('search'));
    $('rb-key').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runOps('insert');
    });
    $('rb-key').addEventListener('input', () => err(''));
    $('rb-exam').addEventListener('click', () => fresh(RB.apply(RB.newTree(), RB.EXAM.map((key) => ({ type: 'insert', key }))), 'The level 5 tree (12 keys). Delete keys and watch the fix-up cases.'));
    $('rb-random').addEventListener('click', () => fresh(RB.randomTree(), 'A random red-black tree with 14 keys.'));
    $('rb-clear').addEventListener('click', () => fresh(RB.newTree(), 'Empty tree. Type keys like 10, 18, 7 and press Insert.'));
    fresh(RB.apply(RB.newTree(), RB.EXAM.map((key) => ({ type: 'insert', key }))), 'The level 5 tree. Type a key or a list (10, 18, 7) and press Insert, Delete or Search. Tap a node to copy its key.');
  }

  // ---------- binomial learn figure + playground ----------
  function initBhLearn() {
    const h = BH.fromSpec(BH.FIG);
    const R = BH.recorder(h);
    R.snap('', {});
    new window.Stage($('bh-learn-stage'), { label: 'CLRS Figure 19.3: a binomial heap with 13 nodes' }).show(R.steps[0], { animate: false });
  }
  function initBhPlay() {
    const err = (t) => ($('bh-err').textContent = t || '');
    let h = null;
    let sel = null;
    const findId = (id) => {
      let hit = null;
      const walk = (x) => {
        if (x.id === id) hit = x;
        x.children.forEach(walk);
      };
      h.roots.forEach(walk);
      return hit;
    };
    const showSel = () => {
      const x = sel && findId(sel);
      $('bh-sel').textContent = x ? `Selected: ${BH.fmt(x.key)}` : 'Tap a node to select it.';
    };
    const lab = window.createLab($('bh-play-lab'), {
      prefix: 'hpg',
      legend: BH_LEGEND,
      predict: false,
      label: 'Playground binomial heap',
      pick: (id) => {
        if (lab.i !== lab.steps.length - 1) return err('Go to the last step first, then pick a node.');
        err('');
        sel = sel === id ? null : id;
        lab.stage.setSelected(sel);
        showSel();
      },
    });
    const fresh = (heap, msg) => {
      h = heap;
      sel = null;
      lab.stage.setSelected(null);
      showSel();
      const R = BH.recorder(h);
      R.phase = 'Ready';
      R.snap(msg, {});
      lab.load(R.steps, { animate: false });
    };
    const doOps = (ops) => {
      err('');
      const R = BH.recorder(h);
      R.phase = 'Before';
      R.snap('The heap before this operation. Press Play or Next to watch each step.', {});
      try {
        ops.forEach((op) => BH.run(h, op, R));
      } catch (e) {
        return err(e.message);
      }
      if (sel && !findId(sel)) sel = null;
      lab.stage.setSelected(sel);
      showSel();
      lab.load(R.steps, { keepPositions: true, autoplay: true });
    };
    $('bh-insert').addEventListener('click', () => {
      const keys = parseKeyList($('bh-key').value);
      if (keys === null) return err('Type a key, or several keys separated by commas.');
      if (keys === 'bad') return err('Use whole numbers only, for example 25 or 14, 3, 27.');
      doOps(keys.map((key) => ({ type: 'insert', key })));
      $('bh-key').value = '';
    });
    $('bh-key').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('bh-insert').click();
    });
    $('bh-extract').addEventListener('click', () => (h.n ? doOps([{ type: 'extract' }]) : err('The heap is empty. Insert a key first.')));
    $('bh-min').addEventListener('click', () => (h.n ? doOps([{ type: 'minimum' }]) : err('The heap is empty. Insert a key first.')));
    $('bh-union').addEventListener('click', () => {
      const keys = new Set();
      while (keys.size < 3 + Math.floor(Math.random() * 5)) keys.add(1 + Math.floor(Math.random() * 98));
      doOps([{ type: 'union', h2: BH.apply(BH.newHeap(), [...keys].map((key) => ({ type: 'insert', key }))) }]);
    });
    $('bh-decrease').addEventListener('click', () => {
      const x = sel && findId(sel);
      if (!x) return err('Tap a node in the drawing to select it.');
      const v = $('bh-to').value.trim();
      if (v === '' || !Number.isFinite(Number(v))) return err('Type the new key next to Decrease key.');
      if (Number(v) > x.key) return err(`The new key must not be larger than ${BH.fmt(x.key)}.`);
      doOps([{ type: 'decrease', id: x.id, to: Number(v) }]);
      $('bh-to').value = '';
    });
    $('bh-delete').addEventListener('click', () => {
      const x = sel && findId(sel);
      if (!x) return err('Tap a node in the drawing to select it.');
      doOps([{ type: 'delete', id: x.id }]);
    });
    $('bh-fig').addEventListener('click', () => fresh(BH.fromSpec(BH.FIG), 'CLRS Figure 19.3 loaded (13 nodes).'));
    $('bh-random').addEventListener('click', () => fresh(BH.randomHeap(), 'A random binomial heap with 13 keys.'));
    $('bh-clear').addEventListener('click', () => fresh(BH.newHeap(), 'Empty heap. Type keys like 14, 3, 27 and press Insert.'));
    fresh(BH.fromSpec(BH.FIG), 'CLRS Figure 19.3. Insert keys (one or a list), extract the minimum, or tap a node to decrease or delete it.');
  }

  // ---------- playground ----------
  let pg = null;
  let pgHeap = null;
  let pgSel = null;
  function initPlay() {
    pg = window.createLab($('play-lab'), {
      prefix: 'pg',
      label: 'Playground heap',
      pick: (id) => {
        if (pg.i !== pg.steps.length - 1) return err('Go to the last step first, then pick a node.');
        err('');
        pgSel = pgSel === id ? null : id;
        pg.stage.setSelected(pgSel);
        showSel();
      },
    });
    pgHeap = F.fromSpec(F.FIG_19_2);
    startState('CLRS Figure 19.2(a). Insert keys, extract the minimum, or tap a node to decrease or delete it.');
    $('pg-insert').addEventListener('click', () => {
      const v = $('pg-key').value.trim();
      if (v === '' || !Number.isFinite(Number(v))) return err('Type a number in Key first.');
      doOp({ type: 'insert', key: Number(v) });
      $('pg-key').value = '';
    });
    $('pg-key').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('pg-insert').click();
    });
    $('pg-extract').addEventListener('click', () => {
      if (!pgHeap.n) return err('The heap is empty. Insert a key first.');
      doOp({ type: 'extract' });
    });
    $('pg-union').addEventListener('click', () => {
      const h2 = F.newHeap();
      const keys = new Set();
      while (keys.size < 5) keys.add(1 + Math.floor(Math.random() * 98));
      F.apply(h2, [...keys].map((key) => ({ type: 'insert', key })).concat([{ type: 'extract' }]));
      doOp({ type: 'union', h2 });
    });
    $('pg-decrease').addEventListener('click', () => {
      const x = pgSel && F.findById(pgHeap, pgSel);
      if (!x) return err('Tap a node in the drawing to select it.');
      const v = $('pg-to').value.trim();
      if (v === '' || !Number.isFinite(Number(v))) return err('Type the new key next to Decrease key.');
      if (Number(v) > x.key) return err(`The new key must not be larger than ${F.fmt(x.key)}.`);
      doOp({ type: 'decrease', id: x.id, to: Number(v) });
      $('pg-to').value = '';
    });
    $('pg-delete').addEventListener('click', () => {
      const x = pgSel && F.findById(pgHeap, pgSel);
      if (!x) return err('Tap a node in the drawing to select it.');
      doOp({ type: 'delete', id: x.id });
    });
    $('pg-random').addEventListener('click', () => {
      pgHeap = F.randomHeap();
      startState('Random challenge: 14 inserts, one extract-min and a few decrease-keys already ran, so some nodes are marked. Predict what your next operation does before you press Next.');
    });
    $('pg-fig').addEventListener('click', () => {
      pgHeap = F.fromSpec(F.FIG_19_2);
      startState('CLRS Figure 19.2(a) loaded.');
    });
    $('pg-clear').addEventListener('click', () => {
      pgHeap = F.newHeap();
      startState('Empty heap. Type a key and press Insert.');
    });
  }
  function startState(msg) {
    pgSel = null;
    pg.stage.setSelected(null);
    showSel();
    err('');
    const R = F.recorder(pgHeap);
    R.phase = 'Ready';
    R.snap(msg, {});
    pg.load(R.steps, { animate: false });
  }
  function doOp(op) {
    err('');
    const R = F.recorder(pgHeap);
    R.phase = 'Before';
    R.snap('The heap before this operation. Press Play or Next to watch each step.', {});
    try {
      F.run(pgHeap, op, R);
    } catch (e) {
      return err(e.message);
    }
    if (pgSel && !F.findById(pgHeap, pgSel)) pgSel = null;
    pg.stage.setSelected(pgSel);
    showSel();
    pg.load(R.steps, { keepPositions: true, autoplay: !pg.predict });
  }
  function showSel() {
    const x = pgSel && F.findById(pgHeap, pgSel);
    $('pg-sel').textContent = x ? `Selected: ${F.fmt(x.key)}${x.mark ? ' (marked)' : ''}` : 'Tap a node to select it.';
  }
  function err(t) {
    $('pg-err').textContent = t || '';
  }

  // ---------- greedy playgrounds ----------
  const ints = (raw) => {
    const parts = String(raw).split(/[\s,;]+/).filter(Boolean);
    const nums = parts.map(Number);
    return nums.length && nums.every((n) => Number.isInteger(n)) ? nums : null;
  };
  function greedyPlay(key, kind, legend) {
    return window.createLab($(`${key}-play-lab`), {
      prefix: `${key}pg`,
      StageClass: kind === 'board' ? window.GBoard : window.Stage,
      legend,
      predict: false,
      label: 'Playground',
    });
  }
  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  // ---------- graph playgrounds ----------
  /** Parse "a-b 4, b>c -2" into edges; '>' means directed. Returns {edges, directed} or {error}. */
  function parseEdges(raw, allowDirected) {
    const parts = String(raw).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
    if (!parts.length) return { error: 'Type at least one edge, for example a-b 4.' };
    const edges = [];
    let dir = null;
    for (const part of parts) {
      const m = /^([A-Za-z0-9]{1,3})\s*(->|→|>|-|–)\s*([A-Za-z0-9]{1,3})\s*[:=\s]\s*(-?\d+(?:\.\d+)?)$/.exec(part);
      if (!m) return { error: `"${part}" is not an edge. Write it like a-b 4${allowDirected ? ' or a>b 4' : ''}.` };
      const d = m[2] === '-' || m[2] === '–' ? false : true;
      if (d && !allowDirected) return { error: 'Kruskal and Prim work on undirected graphs: write edges with "-", like a-b 4.' };
      if (dir !== null && dir !== d) return { error: 'Use either "-" (undirected) or ">" (directed) for every edge, not a mix.' };
      dir = d;
      if (m[1] === m[3]) return { error: `${part}: an edge must join two different vertices.` };
      edges.push([m[1], m[3], Number(m[4])]);
    }
    const vs = new Set(edges.flatMap((e) => [e[0], e[1]]));
    if (vs.size > 12) return { error: 'Use at most 12 vertices so the drawing stays readable.' };
    if (edges.length > 30) return { error: 'Use at most 30 edges.' };
    return { edges, directed: !!dir };
  }
  function graphPlay(key) {
    return window.createLab($(`${key}-play-lab`), { prefix: `${key}pg`, StageClass: window.GraphBoard, legend: GRAPH_LEGEND, predict: false, label: 'Playground graph' });
  }
  function initKruPlay() {
    const lab = graphPlay('kru');
    const err = (t) => ($('kru-err').textContent = t || '');
    $('kru-run').addEventListener('click', () => {
      const g = parseEdges($('kru-in').value, false);
      if (g.error) return err(g.error);
      err('');
      lab.load(GR.kruskal(g, 'Your graph').steps, { autoplay: true });
    });
    $('kru-in').addEventListener('input', () => err(''));
    lab.load(GR.kruskal(GR.GRAPHS.CLRS23, 'CLRS Figure 23.4').steps, { animate: false });
  }
  function initPrimPlay() {
    const lab = graphPlay('prim');
    const err = (t) => ($('prim-err').textContent = t || '');
    $('prim-run').addEventListener('click', () => {
      const g = parseEdges($('prim-in').value, false);
      if (g.error) return err(g.error);
      const st = $('prim-start').value.trim();
      if (st && !g.edges.some((e) => e[0] === st || e[1] === st)) return err(`Start vertex ${st} is not in any edge.`);
      err('');
      lab.load(GR.prim(g, st || null, 'Your graph').steps, { autoplay: true });
    });
    ['prim-in', 'prim-start'].forEach((id) => $(id).addEventListener('input', () => err('')));
    lab.load(GR.prim(GR.GRAPHS.CLRS23, 'a', 'CLRS Figure 23.5').steps, { animate: false });
  }
  function initSpPlay() {
    const lab = graphPlay('sp');
    const err = (t) => ($('sp-err').textContent = t || '');
    $('sp-run').addEventListener('click', () => {
      const g = parseEdges($('sp-in').value, true);
      if (g.error) return err(g.error);
      const src = $('sp-src').value.trim();
      if (src && !g.edges.some((e) => e[0] === src || e[1] === src)) return err(`Source ${src} is not in any edge.`);
      err('');
      const algo = $('sp-algo').value;
      lab.load((algo === 'bf' ? GR.bellmanFord : GR.dijkstra)(g, src || null, 'Your graph').steps, { autoplay: true });
    });
    ['sp-in', 'sp-src'].forEach((id) => $(id).addEventListener('input', () => err('')));
    lab.load(GR.bellmanFord(GR.GRAPHS.PAPER_BF, '0', 'Your exam question').steps, { animate: false });
  }

  // ---------- DP playgrounds ----------
  function dpPlay(key) {
    return window.createLab($(`${key}-play-lab`), { prefix: `${key}pg`, StageClass: window.DPBoard, legend: DP_LEGEND, predict: false, label: 'Playground table' });
  }
  function initDpmPlay() {
    const lab = dpPlay('dpm');
    const err = (t) => ($('dpm-err').textContent = t || '');
    $('dpm-run').addEventListener('click', () => {
      const n = Number($('dpm-n').value);
      const fn = $('dpm-fn').value;
      const mode = $('dpm-mode').value;
      const max = mode === 'plain' && fn === 'fib' ? 7 : 12;
      if (!Number.isInteger(n) || n < 0 || n > max) return err(`Use a whole number n from 0 to ${max}${max === 7 ? ' (plain recursion for Fibonacci grows too fast to draw beyond that)' : ''}.`);
      err('');
      const r = mode === 'tab' ? DP.tab(fn, n, `${fn}(${n}), tabulation`) : DP.recTree(fn, n, mode, `${fn}(${n}), ${mode === 'memo' ? 'memoization' : 'plain recursion'}`);
      lab.load(r.steps, { autoplay: true, animate: false });
    });
    lab.load(DP.recTree('fib', 5, 'memo', 'fib(5), memoization').steps, { animate: false });
  }
  function initMcmPlay() {
    const lab = dpPlay('mcm');
    const err = (t) => ($('mcm-err').textContent = t || '');
    $('mcm-run').addEventListener('click', () => {
      const p = ints($('mcm-in').value);
      if (!p || p.some((x) => x < 1)) return err('Type positive whole numbers separated by commas.');
      if (p.length < 3 || p.length > 9) return err('Give between 3 and 9 numbers (2 to 8 matrices).');
      err('');
      lab.load(DP.mcm(p, 'Your chain').steps, { autoplay: true });
    });
    lab.load(DP.mcm([5, 4, 6, 2, 7], 'p = (5, 4, 6, 2, 7)').steps, { animate: false });
  }
  function initLcsPlay() {
    const lab = dpPlay('lcs');
    const err = (t) => ($('lcs-err').textContent = t || '');
    $('lcs-run').addEventListener('click', () => {
      const x = $('lcs-x').value.trim().replace(/\s+/g, '');
      const y = $('lcs-y').value.trim().replace(/\s+/g, '');
      if (!x || !y) return err('Type both strings.');
      if (x.length > 12 || y.length > 12) return err('Use at most 12 characters in each string.');
      err('');
      lab.load(DP.lcs(x, y, 'Your strings').steps, { autoplay: true });
    });
    lab.load(DP.lcs('ABCBDAB', 'BDCABA', 'CLRS example').steps, { animate: false });
  }
  function initK01Play() {
    const lab = dpPlay('k01');
    const err = (t) => ($('k01-err').textContent = t || '');
    $('k01-run').addEventListener('click', () => {
      const v = ints($('k01-v').value);
      const w = ints($('k01-w').value);
      const W = Number($('k01-cap').value);
      if (!v || !w || v.some((x) => x < 1) || w.some((x) => x < 1)) return err('Type positive whole numbers separated by commas for profits and weights.');
      if (v.length !== w.length) return err(`There are ${v.length} profits but ${w.length} weights.`);
      if (v.length > 8) return err('Use at most 8 items.');
      if (!Number.isInteger(W) || W < 1) return err('Capacity must be a positive whole number.');
      const g = [W, ...w].reduce((a, b) => { const f = (x, y) => (y ? f(y, x % y) : x); return f(a, b); });
      if (W / g > 30) return err('The table would need more than 30 columns. Use a smaller capacity.');
      err('');
      lab.load(DP.knap01(v, w, W, 'Your items').steps, { autoplay: true });
    });
    lab.load(DP.knap01([3, 4, 5, 6], [2, 3, 4, 5], 5, 'Common exam example').steps, { animate: false });
  }
  function initFwPlay() {
    const lab = dpPlay('fw');
    const err = (t) => ($('fw-err').textContent = t || '');
    $('fw-run').addEventListener('click', () => {
      const g = parseEdges($('fw-in').value, true);
      if (g.error) return err(g.error);
      let nodes = [...new Set(g.edges.flatMap((e) => [e[0], e[1]]))];
      if (nodes.length > 7) return err('Use at most 7 vertices.');
      if (nodes.every((x) => /^\d+$/.test(x))) nodes = nodes.sort((a, b) => a - b);
      const edges = g.directed ? g.edges : g.edges.flatMap((e) => [e, [e[1], e[0], e[2]]]);
      err('');
      lab.load(DP.floyd(nodes, edges, 'Your graph').steps, { autoplay: true });
    });
    const L = DP.FW.LEVELS[1];
    lab.load(DP.floyd(L.nodes, L.edges, 'Common exam example').steps, { animate: false });
  }

  // ---------- backtracking playgrounds ----------
  function bkPlay(key, StageClass, legend) {
    return window.createLab($(`${key}-play-lab`), { prefix: `${key}pg`, StageClass, legend, predict: false, label: 'Playground' });
  }
  function initNqPlay() {
    const lab = bkPlay('nq', window.QBoard, Q_LEGEND);
    const err = (t) => ($('nq-err').textContent = t || '');
    $('nq-run').addEventListener('click', () => {
      const n = Number($('nq-n').value);
      const all = $('nq-all').checked;
      if (!Number.isInteger(n) || n < 4 || n > 8) return err('Use n from 4 to 8.');
      if (all && n > 6) return err('All solutions works up to n = 6 (8-Queens has 92).');
      err('');
      lab.load(BK.queens(n, { all, detail: n <= 5 && !all, title: `${n}-Queens${all ? ', all solutions' : ''}` }).steps, { autoplay: true });
    });
    lab.load(BK.queens(4, { title: '4-Queens' }).steps, { animate: false });
  }
  function initSosPlay() {
    const lab = bkPlay('sos', window.Stage, SOS_LEGEND);
    const err = (t) => ($('sos-err').textContent = t || '');
    $('sos-run').addEventListener('click', () => {
      const w = ints($('sos-w').value);
      const m = Number($('sos-m').value);
      if (!w || w.some((x) => x < 1)) return err('Type positive whole numbers separated by commas.');
      if (w.length > 7) return err('Use at most 7 weights.');
      if (!Number.isInteger(m) || m < 1) return err('m must be a positive whole number.');
      err('');
      lab.load(BK.sumOfSubsets(w, m, `w = {${w.join(', ')}}, m = ${m}`).steps, { autoplay: true, animate: false });
    });
    lab.load(BK.sumOfSubsets([5, 10, 12, 13, 15, 18], 30, 'Horowitz–Sahni, m = 30').steps, { animate: false });
  }
  /** Parse "1-2, 2-3" (optional weights) into an undirected graph spec with vertices in first-seen order. */
  function parsePlainEdges(raw, needW) {
    const parts = String(raw).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
    if (!parts.length) return { error: 'Type at least one edge, for example 1-2.' };
    const edges = [];
    for (const part of parts) {
      const m = /^([A-Za-z0-9]{1,3})\s*[-–]\s*([A-Za-z0-9]{1,3})(?:\s*[:=\s]\s*(\d+))?$/.exec(part);
      if (!m) return { error: `"${part}" is not an edge. Write it like 1-2${needW ? ' 10' : ''}.` };
      if (m[1] === m[2]) return { error: `${part}: an edge must join two different vertices.` };
      if (needW && m[3] == null) return { error: `${part}: give a cost, like ${m[1]}-${m[2]} 10.` };
      edges.push(needW ? [m[1], m[2], Number(m[3])] : [m[1], m[2]]);
    }
    const nodes = [...new Set(edges.flatMap((e) => [e[0], e[1]]))];
    return { nodes, edges };
  }
  function initGcPlay() {
    const lab = bkPlay('gc', window.GraphBoard, GC_LEGEND);
    const err = (t) => ($('gc-err').textContent = t || '');
    $('gc-run').addEventListener('click', () => {
      const g = parsePlainEdges($('gc-in').value, false);
      if (g.error) return err(g.error);
      if (g.nodes.length > 8) return err('Use at most 8 vertices.');
      const m = Number($('gc-m').value);
      if (!Number.isInteger(m) || m < 1 || m > 4) return err('m must be 1, 2, 3 or 4.');
      err('');
      lab.load(BK.colouring(g, m, `Your graph, m = ${m}`).steps, { autoplay: true });
    });
    lab.load(BK.colouring(BK.GRAPHS.HS5, 3, 'Five vertices, m = 3').steps, { animate: false });
  }
  function initHamPlay() {
    const lab = bkPlay('ham', window.GraphBoard, HAM_LEGEND);
    const err = (t) => ($('ham-err').textContent = t || '');
    $('ham-run').addEventListener('click', () => {
      const g = parsePlainEdges($('ham-in').value, false);
      if (g.error) return err(g.error);
      if (g.nodes.length > 8) return err('Use at most 8 vertices.');
      if (g.nodes.length < 3) return err('A cycle needs at least 3 vertices.');
      err('');
      lab.load(BK.hamiltonian(g, 'Your graph').steps, { autoplay: true });
    });
    lab.load(BK.hamiltonian(BK.GRAPHS.H1, 'Five vertices').steps, { animate: false });
  }
  function initTspPlay() {
    const lab = bkPlay('tsp', window.GraphBoard, TSP_LEGEND);
    const err = (t) => ($('tsp-err').textContent = t || '');
    $('tsp-run').addEventListener('click', () => {
      const g = parsePlainEdges($('tsp-in').value, true);
      if (g.error) return err(g.error);
      if (g.nodes.length < 3 || g.nodes.length > 6) return err('Use 3 to 6 cities.');
      err('');
      const r = BK.tsp(g, 'Your cities');
      if (!r.tour) return err('No tour visits every city with these roads.');
      lab.load(r.steps, { autoplay: true });
    });
    lab.load(BK.tsp(BK.GRAPHS.TSP4, 'Four cities').steps, { animate: false });
  }

  function initActPlay() {
    const lab = greedyPlay('act', 'board', GREEDY_LEGEND);
    const err = (t) => ($('act-err').textContent = t || '');
    const run = (acts) => lab.load(G.Activity.run(acts, 'Your activities').steps, { autoplay: true });
    $('act-run').addEventListener('click', () => {
      const raw = $('act-in').value.trim();
      if (!raw) return err('Type activities as start-finish pairs, for example 1-4, 3-5, 0-6.');
      const acts = [];
      for (const part of raw.split(/[,;\n]+/).filter((x) => x.trim())) {
        const m = /^\s*(\d+)\s*[-–:\s]\s*(\d+)\s*$/.exec(part);
        if (!m) return err(`"${part.trim()}" is not a start-finish pair. Write it like 3-5.`);
        const s0 = Number(m[1]);
        const f0 = Number(m[2]);
        if (f0 <= s0) return err(`In ${part.trim()} the finish must be after the start.`);
        acts.push({ name: `a${acts.length + 1}`, s: s0, f: f0 });
      }
      if (acts.length > 16) return err('Use at most 16 activities so the timeline stays readable.');
      err('');
      run(acts);
    });
    $('act-in').addEventListener('input', () => err(''));
    $('act-rand').addEventListener('click', () => {
      const acts = Array.from({ length: randInt(6, 10) }, (_, i) => {
        const s0 = randInt(0, 12);
        return { name: `a${i + 1}`, s: s0, f: s0 + randInt(1, 5) };
      });
      $('act-in').value = acts.map((a) => `${a.s}-${a.f}`).join(', ');
      err('');
      run(acts);
    });
    lab.load(G.Activity.run(G.Activity.LEVELS[4].input, 'CLRS example').steps, { animate: false });
  }

  function initJobPlay() {
    const lab = greedyPlay('job', 'board', GREEDY_LEGEND);
    const err = (t) => ($('job-err').textContent = t || '');
    const run = (ps, ds) => lab.load(G.Jobs.run(ps.map((p, i) => ({ name: `J${i + 1}`, p, d: ds[i] })), 'Your jobs').steps, { autoplay: true });
    $('job-run').addEventListener('click', () => {
      const ps = ints($('job-p').value);
      const ds = ints($('job-d').value);
      if (!ps || !ds) return err('Type whole numbers separated by commas in both boxes.');
      if (ps.length !== ds.length) return err(`There are ${ps.length} profits but ${ds.length} deadlines. Give one deadline per job.`);
      if (ps.length > 12) return err('Use at most 12 jobs.');
      if (ps.some((x) => x <= 0) || ds.some((x) => x < 1)) return err('Profits must be positive and deadlines at least 1.');
      err('');
      run(ps, ds);
    });
    $('job-rand').addEventListener('click', () => {
      const n = randInt(5, 8);
      const ps = Array.from({ length: n }, () => randInt(5, 100));
      const ds = Array.from({ length: n }, () => randInt(1, 4));
      $('job-p').value = ps.join(', ');
      $('job-d').value = ds.join(', ');
      err('');
      run(ps, ds);
    });
    ['job-p', 'job-d'].forEach((id) => $(id).addEventListener('input', () => err('')));
    lab.load(G.Jobs.run(G.Jobs.LEVELS[1].input, 'Horowitz–Sahni example').steps, { animate: false });
  }

  function initFkPlay() {
    const lab = greedyPlay('fk', 'board', GREEDY_LEGEND);
    const err = (t) => ($('fk-err').textContent = t || '');
    const run = (vs, ws, W) => lab.load(G.Knap.run(vs.map((v, i) => ({ name: String(i + 1), v, w: ws[i] })), W, 'Your items').steps, { autoplay: true });
    $('fk-run').addEventListener('click', () => {
      const vs = ints($('fk-v').value);
      const ws = ints($('fk-w').value);
      const W = Number($('fk-cap').value);
      if (!vs || !ws) return err('Type whole numbers separated by commas for values and weights.');
      if (vs.length !== ws.length) return err(`There are ${vs.length} values but ${ws.length} weights. Give one weight per item.`);
      if (vs.length > 10) return err('Use at most 10 items.');
      if (vs.some((x) => x <= 0) || ws.some((x) => x <= 0)) return err('Values and weights must be positive.');
      if (!Number.isInteger(W) || W <= 0) return err('Type a positive whole-number capacity.');
      err('');
      run(vs, ws, W);
    });
    $('fk-rand').addEventListener('click', () => {
      const n = randInt(4, 6);
      const vs = Array.from({ length: n }, () => randInt(5, 60));
      const ws = Array.from({ length: n }, () => randInt(2, 20));
      const W = randInt(10, 40);
      $('fk-v').value = vs.join(', ');
      $('fk-w').value = ws.join(', ');
      $('fk-cap').value = W;
      err('');
      run(vs, ws, W);
    });
    ['fk-v', 'fk-w', 'fk-cap'].forEach((id) => $(id).addEventListener('input', () => err('')));
    lab.load(G.Knap.run(G.Knap.LEVELS[2].input, 20, 'Horowitz–Sahni example').steps, { animate: false });
  }

  function initHuffPlay() {
    const lab = greedyPlay('huff', 'tree', HUFF_LEGEND);
    const err = (t) => ($('huff-err').textContent = t || '');
    const run = (pairs, title) => {
      lab.stage.reset();
      lab.load(G.Huff.run(pairs, title).steps, { autoplay: true, animate: false });
    };
    $('huff-run').addEventListener('click', () => {
      const raw = $('huff-in').value.trim();
      if (!raw) return err('Type characters with frequencies, for example a:45, b:13, c:12.');
      const pairs = [];
      for (const part of raw.split(/[,;\n]+/).filter((x) => x.trim())) {
        const m = /^\s*(\S+?)\s*[:=]\s*(\d+)\s*$/.exec(part);
        if (!m) return err(`"${part.trim()}" should look like a:45.`);
        if (pairs.some((p) => p.ch === m[1])) return err(`${m[1]} appears twice. Give each character once.`);
        if (Number(m[2]) <= 0) return err('Frequencies must be positive.');
        pairs.push({ ch: m[1], f: Number(m[2]) });
      }
      if (pairs.length < 2) return err('Give at least two characters.');
      if (pairs.length > 12) return err('Use at most 12 characters so the tree fits.');
      err('');
      run(pairs, 'Your characters');
    });
    $('huff-wrun').addEventListener('click', () => {
      const w = $('huff-word').value.replace(/\s+/g, '');
      if (!w) return err('Type a word or a short sentence.');
      const counts = new Map();
      for (const c of w) counts.set(c, (counts.get(c) || 0) + 1);
      if (counts.size < 2) return err('The word needs at least two different characters.');
      if (counts.size > 12) return err('That has more than 12 different characters. Try something shorter.');
      err('');
      const pairs = [...counts].map(([ch, f]) => ({ ch, f }));
      $('huff-in').value = pairs.map((p) => `${p.ch}:${p.f}`).join(', ');
      run(pairs, `Encode "${w}"`);
    });
    ['huff-in', 'huff-word'].forEach((id) => $(id).addEventListener('input', () => err('')));
    lab.load(G.Huff.run(G.Huff.LEVELS[2].input, 'CLRS example').steps, { animate: false });
  }

  // ---------- photo solver ----------
  let sample = null;
  let ctl = null;
  let file = null;
  (async () => {
    const note = $('solve-avail');
    if (!window.claude || typeof window.claude.use !== 'function') {
      note.textContent = 'Photo solving works when DAA Lab is opened inside Claude (claude.ai or the Claude app).';
      return;
    }
    try {
      sample = await window.claude.use('sample');
    } catch (e) {
      sample = null;
    }
    if (!sample) {
      note.textContent = 'Photo solving is not available in this view. Open DAA Lab inside Claude to use it.';
      return;
    }
    const lim = await sample.limits().catch(() => null);
    if (!lim || !lim.images) {
      note.textContent = 'This view can only send text, so type the question in the box instead of using a photo.';
    }
  })();

  const fileInput = $('solve-file');
  const drop = $('drop');
  function setFile(f) {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return solveErr('Use a JPEG, PNG, WebP or GIF photo.');
    file = f;
    solveErr('');
    const img = $('solve-preview');
    img.src = URL.createObjectURL(f);
    img.hidden = false;
    $('drop-text').innerHTML = '<b>Photo ready.</b> Choose another to replace it.';
  }
  fileInput.addEventListener('change', () => setFile(fileInput.files[0]));
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('is-over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('is-over');
    setFile(e.dataTransfer.files[0]);
  });
  $('solve-note').addEventListener('input', () => solveErr(''));
  function solveErr(t) {
    $('solve-err').textContent = t || '';
  }

  // ---------- replay a solved question in the simulator ----------
  function stripSim(text) {
    const i = text.search(/```\s*simulation/i);
    return i < 0 ? text : text.slice(0, i).trimEnd();
  }
  function readSim(text) {
    const m = /```\s*simulation\s*\n([\s\S]*?)```/i.exec(text);
    if (!m) return null;
    try {
      return JSON.parse(m[1]);
    } catch (e) {
      return null;
    }
  }
  const isInt = (v) => Number.isInteger(v);
  /** Turn the answer's simulation block into recorded steps, or explain why it cannot be played. */
  function buildSimulation(sim) {
    if (!sim || typeof sim !== 'object') return { error: 'The answer did not include a simulation for this question.' };
    const greedy = buildGreedy(sim);
    if (greedy) return greedy;
    const ops = Array.isArray(sim.ops) ? sim.ops.slice(0, 60) : [];
    if (sim.topic === 'none' || (!ops.length && !sim.start)) return { error: 'This question is not one the lab can replay yet (graphs, dynamic programming and backtracking are coming next).' };
    for (const op of ops) {
      if (!op || typeof op.type !== 'string') return { error: 'The simulation in the answer was not in the expected shape.' };
      if ('key' in op && !isInt(op.key)) return { error: `The key ${op.key} is not a whole number.` };
      if ('to' in op && !isInt(op.to)) return { error: `The new key ${op.to} is not a whole number.` };
    }
    try {
      if (sim.topic === 'fibonacci') {
        const h = sim.start ? F.fromSpec(sim.start) : F.newHeap();
        const bad = F.check(h);
        if (bad.length) return { error: `The starting heap read from the question breaks a rule (${bad[0]}). Check the photo and try again.` };
        const R = F.recorder(h);
        R.phase = 'Start';
        R.snap(sim.start ? 'The starting heap from the question.' : 'The question starts from an empty heap.', {
          what: sim.start ? 'Starting heap from the question' : 'Empty heap',
          why: 'This is the structure the question gives you before the first operation.',
        });
        for (const op of ops) {
          if (!['insert', 'extract', 'decrease', 'delete'].includes(op.type)) return { error: `"${op.type}" is not a Fibonacci heap operation in this lab.` };
          F.run(h, op, R);
        }
        R.phase = 'Done';
        R.snap('That is the whole question. Compare the final heap with the written answer above.', { what: 'Final heap', why: 'Every operation in the question has been applied in order.' });
        return { topic: 'fib', steps: R.steps };
      }
      if (sim.topic === 'redblack') {
        const t = sim.start ? RB.fromSpec(sim.start) : RB.newTree();
        const bad = RB.check(t);
        if (bad.length) return { error: `The starting red-black tree read from the question breaks a rule (${bad[0]}). Check the photo and try again.` };
        const R = RB.recorder(t);
        R.phase = 'Start';
        R.snap(sim.start ? 'The starting red-black tree from the question.' : 'The question starts from an empty tree.', {
          what: sim.start ? 'Starting tree from the question' : 'Empty tree',
          why: 'This is the structure the question gives you before the first operation.',
        });
        for (const op of ops) {
          if (!['insert', 'delete', 'search'].includes(op.type)) return { error: `"${op.type}" is not a red-black tree operation in this lab.` };
          RB.run(t, op, R);
        }
        R.phase = 'Done';
        R.snap('That is the whole question. Compare the final tree with the written answer above.', { what: 'Final tree', why: 'Every operation in the question has been applied in order.' });
        return { topic: 'rb', steps: R.steps };
      }
      if (sim.topic === 'binomial') {
        const h = sim.start ? BH.fromSpec(sim.start) : BH.newHeap();
        const bad = BH.check(h);
        if (bad.length) return { error: `The starting binomial heap read from the question breaks a rule (${bad[0]}). Check the photo and try again.` };
        const R = BH.recorder(h);
        R.phase = 'Start';
        R.snap(sim.start ? 'The starting binomial heap from the question.' : 'The question starts from an empty heap.', {
          what: sim.start ? 'Starting heap from the question' : 'Empty heap',
          why: 'This is the structure the question gives you before the first operation.',
        });
        for (const op of ops) {
          if (!['insert', 'extract', 'minimum', 'decrease', 'delete'].includes(op.type)) return { error: `"${op.type}" is not a binomial heap operation in this lab.` };
          BH.run(h, op, R);
        }
        R.phase = 'Done';
        R.snap('That is the whole question. Compare the final heap with the written answer above.', { what: 'Final heap', why: 'Every operation in the question has been applied in order.' });
        return { topic: 'bh', steps: R.steps };
      }
      if (sim.topic === 'btree') {
        const m = Number(sim.order);
        if (!isInt(m) || m < 3 || m > 12) return { error: 'The answer did not give a usable B-tree order m (3 to 12).' };
        const opts = { evenSplit: sim.evenSplit === 'right' ? 'right' : 'left', replaceWith: sim.replaceWith === 'succ' ? 'succ' : 'pred' };
        const t = sim.start ? B.fromSpec(m, sim.start, opts) : B.newTree(m, opts);
        const bad = B.check(t);
        if (bad.length) return { error: `The starting B-tree read from the question breaks a rule (${bad[0]}). Check the photo and try again.` };
        const R = B.recorder(t);
        R.phase = 'Start';
        R.snap(sim.start ? `The starting B-tree of order ${m} from the question.` : `An empty B-tree of order ${m}.`, {});
        for (const op of ops) {
          if (!['insert', 'delete', 'search'].includes(op.type)) return { error: `"${op.type}" is not a B-tree operation in this lab.` };
          B.run(t, op, R);
        }
        R.phase = 'Done';
        R.snap('That is the whole question. Compare the final tree with the written answer above.', {});
        return { topic: 'bt', steps: R.steps, m };
      }
      return { error: 'This question is not about a Fibonacci heap, B-tree, red-black tree or binomial heap, so there is nothing to replay.' };
    } catch (e) {
      return { error: `The simulation could not be built: ${e.message}.` };
    }
  }
  /** Greedy questions carry their whole input; returns null for other topics. */
  function buildGreedy(sim) {
    const inp = sim.input;
    const posInts = (a, min) => Array.isArray(a) && a.length > 0 && a.every((x) => Number.isInteger(x) && x >= min);
    if (sim.topic === 'activity') {
      if (!Array.isArray(inp) || !inp.length || inp.length > 20 || !inp.every((p) => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]) && p[1] > p[0]))
        return { error: 'The activities read from the question were not valid start–finish pairs.' };
      return { topic: 'act', steps: G.Activity.run(inp.map(([s0, f0], i) => ({ name: `a${i + 1}`, s: s0, f: f0 })), 'The question').steps };
    }
    if (sim.topic === 'jobs') {
      const ps = inp && inp.profits;
      const ds = inp && inp.deadlines;
      if (!posInts(ps, 1) || !posInts(ds, 1) || ps.length !== ds.length || ps.length > 15) return { error: 'The jobs read from the question were not valid (one positive profit and deadline per job).' };
      return { topic: 'job', steps: G.Jobs.run(ps.map((p, i) => ({ name: `J${i + 1}`, p, d: ds[i] })), 'The question').steps };
    }
    if (sim.topic === 'fknapsack') {
      const vs = inp && inp.values;
      const ws = inp && inp.weights;
      const W = inp && inp.capacity;
      if (!posInts(vs, 1) || !posInts(ws, 1) || vs.length !== ws.length || !(W > 0) || vs.length > 12) return { error: 'The knapsack read from the question was not valid (positive values, weights and capacity).' };
      return { topic: 'fk', steps: G.Knap.run(vs.map((v, i) => ({ name: String(i + 1), v, w: ws[i] })), W, 'The question').steps };
    }
    if (sim.topic === 'huffman') {
      if (!Array.isArray(inp) || inp.length < 2 || inp.length > 16 || !inp.every((p) => Array.isArray(p) && p[0] != null && Number.isInteger(p[1]) && p[1] > 0))
        return { error: 'The characters and frequencies read from the question were not valid.' };
      return { topic: 'huff', steps: G.Huff.run(inp.map(([ch, f]) => ({ ch: String(ch), f })), 'The question').steps };
    }
    if (sim.topic === 'nqueens') {
      const n = inp && inp.n;
      if (!Number.isInteger(n) || n < 4 || n > 8) return { error: 'n-Queens replay works for n from 4 to 8.' };
      return { topic: 'nq', steps: BK.queens(n, { all: !!inp.all && n <= 6, detail: n <= 5 && !inp.all, title: 'The question' }).steps };
    }
    if (sim.topic === 'sumofsubsets') {
      const w = inp && inp.weights;
      const m = inp && inp.m;
      if (!posInts(w, 1) || w.length > 8 || !Number.isInteger(m) || m < 1) return { error: 'The weights and m read from the question were not valid.' };
      return { topic: 'sos', steps: BK.sumOfSubsets(w, m, 'The question').steps };
    }
    if (sim.topic === 'coloring' || sim.topic === 'hamiltonian' || sim.topic === 'tsp') {
      const es = inp && inp.edges;
      const need = sim.topic === 'tsp';
      if (!Array.isArray(es) || !es.length || !es.every((e) => Array.isArray(e) && e.length >= 2 && (!need || Number.isFinite(Number(e[2]))))) return { error: 'The edges read from the question were not valid.' };
      const edges = es.map((e) => (need ? [String(e[0]), String(e[1]), Number(e[2])] : [String(e[0]), String(e[1])]));
      const nodes = Array.isArray(inp.nodes) ? inp.nodes.map(String) : [...new Set(edges.flatMap((e) => [e[0], e[1]]))];
      if (nodes.length > (need ? 6 : 8)) return { error: 'The graph is too big to replay here.' };
      if (sim.topic === 'coloring') {
        const m = inp.m;
        if (!Number.isInteger(m) || m < 1 || m > 4) return { error: 'The number of colours m must be 1 to 4.' };
        return { topic: 'gc', steps: BK.colouring({ nodes, edges }, m, 'The question').steps };
      }
      if (sim.topic === 'hamiltonian') return { topic: 'ham', steps: BK.hamiltonian({ nodes, edges }, 'The question').steps };
      const r = BK.tsp({ nodes, edges }, 'The question');
      if (!r.tour) return { error: 'No tour visits every city with the costs read from the question.' };
      return { topic: 'tsp', steps: r.steps };
    }
    if (sim.topic === 'matrixchain') {
      const p = inp && inp.dims;
      if (!posInts(p, 1) || p.length < 3 || p.length > 9) return { error: 'The matrix dimensions read from the question were not valid (3 to 9 positive numbers).' };
      return { topic: 'mcm', steps: DP.mcm(p, 'The question').steps };
    }
    if (sim.topic === 'lcs') {
      const x = inp && String(inp.x || '');
      const y = inp && String(inp.y || '');
      if (!x || !y || x.length > 14 || y.length > 14) return { error: 'The two strings read from the question were not valid (1 to 14 characters each).' };
      return { topic: 'lcs', steps: DP.lcs(x, y, 'The question').steps };
    }
    if (sim.topic === 'knapsack01') {
      const vs = inp && inp.values;
      const ws = inp && inp.weights;
      const W = inp && inp.capacity;
      if (!posInts(vs, 1) || !posInts(ws, 1) || vs.length !== ws.length || !Number.isInteger(W) || W < 1 || vs.length > 10) return { error: 'The 0/1 knapsack read from the question was not valid.' };
      const g = [W, ...ws].reduce((a, b) => { const f = (x, y) => (y ? f(y, x % y) : x); return f(a, b); });
      if (W / g > 40) return { error: 'This knapsack needs more than 40 columns, too wide to draw here.' };
      return { topic: 'k01', steps: DP.knap01(vs, ws, W, 'The question').steps };
    }
    if (sim.topic === 'floyd') {
      const es = inp && inp.edges;
      if (!Array.isArray(es) || !es.length || !es.every((e) => Array.isArray(e) && e.length === 3 && Number.isFinite(Number(e[2])))) return { error: 'The edges read from the question were not valid [u, v, weight] triples.' };
      const E = es.map((e) => [String(e[0]), String(e[1]), Number(e[2])]);
      let nodes = Array.isArray(inp.nodes) ? inp.nodes.map(String) : [...new Set(E.flatMap((e) => [e[0], e[1]]))];
      if (!Array.isArray(inp.nodes) && nodes.every((x) => /^\d+$/.test(x))) nodes = nodes.sort((a, b) => a - b);
      if (nodes.length > 8) return { error: 'The graph has more than 8 vertices, too many for the matrices here.' };
      const edges = inp.directed === false ? E.flatMap((e) => [e, [e[1], e[0], e[2]]]) : E;
      return { topic: 'fw', steps: DP.floyd(nodes, edges, 'The question').steps };
    }
    if (['kruskal', 'prim', 'dijkstra', 'bellmanford'].includes(sim.topic)) {
      const es = inp && inp.edges;
      if (!Array.isArray(es) || !es.length || es.length > 30 || !es.every((e) => Array.isArray(e) && e.length === 3 && e[0] != null && e[1] != null && Number.isFinite(Number(e[2]))))
        return { error: 'The edges read from the question were not valid [u, v, weight] triples.' };
      const directed = sim.topic === 'dijkstra' || sim.topic === 'bellmanford' ? inp.directed !== false : false;
      const g = { edges: es.map((e) => [String(e[0]), String(e[1]), Number(e[2])]), directed };
      if (new Set(g.edges.flatMap((e) => [e[0], e[1]])).size > 12) return { error: 'The graph has more than 12 vertices, too many to draw here.' };
      const src = inp.source != null ? String(inp.source) : inp.start != null ? String(inp.start) : null;
      const steps = sim.topic === 'kruskal' ? GR.kruskal(g, 'The question').steps : sim.topic === 'prim' ? GR.prim(g, src, 'The question').steps : sim.topic === 'dijkstra' ? GR.dijkstra(g, src, 'The question').steps : GR.bellmanFord(g, src, 'The question').steps;
      return { topic: sim.topic === 'kruskal' ? 'kru' : sim.topic === 'prim' ? 'prim' : 'sp', algo: sim.topic, steps };
    }
    return null;
  }
  let solvedSim = null;
  function offerSimulation(text) {
    const box = $('solve-sim');
    const built = buildSimulation(readSim(text));
    solvedSim = built;
    $('solve-sim-lab').innerHTML = '';
    $('solve-sim-lab').hidden = true;
    if (built.error) {
      $('solve-sim-note').textContent = built.error;
      $('solve-sim-play').hidden = true;
    } else {
      const n = built.steps.length;
      $('solve-sim-note').textContent = {
        fib: `Fibonacci heap · ${n} steps, with the reason for each one. The replay follows CLRS: if your book starts consolidation at a different root, the final picture can differ.`,
        bt: `B-tree of order ${built.m} · ${n} steps. The replay splits bottom-up (on overflow) and uses the rules in the question; CLRS's top-down splitting can give a different tree.`,
        rb: `Red-black tree · ${n} steps, with the reason for each one. The replay follows CLRS, including the successor for deleting a node with two children.`,
        bh: `Binomial heap · ${n} steps, with the reason for each one. The replay follows CLRS (2nd ed.) union cases 1–4.`,
        act: `Activity selection · ${n} steps. Sorted by finish time; ties keep the question's order.`,
        job: `Job sequencing · ${n} steps. Sorted by profit; each job takes the latest free slot before its deadline.`,
        fk: `Fractional knapsack · ${n} steps. Sorted by value per weight; ties keep the question's order.`,
        huff: `Huffman codes · ${n} steps. Smaller tree on the left (0); a new tree goes after trees of equal weight, so codes may differ from your book but the total bits are the same.`,
        kru: `Kruskal · ${n} steps. Edges sorted by weight; ties keep the question's order. Vertices are placed on a circle, not where the question drew them.`,
        prim: `Prim · ${n} steps. Ties go to the vertex listed first. Vertices are placed on a circle, not where the question drew them.`,
        nq: `n-Queens · ${n} steps. Columns are tried left to right in each row.`,
        sos: `Sum of subsets · ${n} steps. Weights are sorted first; left edge = take, right edge = leave out.`,
        gc: `Graph colouring · ${n} steps. Vertices in the question's order, smallest legal colour first.`,
        ham: `Hamiltonian cycle · ${n} steps. Starts at the first vertex; neighbours tried in the question's order.`,
        tsp: `TSP by backtracking · ${n} steps. Starts at the first city; branches whose cost reaches the best tour are pruned.`,
        mcm: `Matrix chain · ${n} steps. The m and s tables fill diagonal by diagonal; ties in k keep the smallest k.`,
        lcs: `LCS · ${n} steps. Ties go up (↑), as in CLRS; another tie rule can give a different LCS of the same length.`,
        k01: `0/1 knapsack · ${n} steps. Table V[i, w], then the traceback.`,
        fw: `Floyd–Warshall · ${n} steps: D(0) to D(n).`,
        sp: `${built.algo === 'dijkstra' ? 'Dijkstra' : 'Bellman-Ford'} · ${n} steps.${built.algo === 'bellmanford' ? ' Edges are relaxed in the order the question lists them.' : ''} Vertices are placed on a circle, not where the question drew them.`,
      }[built.topic];
      $('solve-sim-play').hidden = false;
    }
    box.hidden = false;
  }
  $('solve-sim-play').addEventListener('click', () => {
    if (!solvedSim || solvedSim.error) return;
    const host = $('solve-sim-lab');
    host.hidden = false;
    const cfg = {
      fib: { predict: false },
      bt: { StageClass: window.BStage, legend: BT_LEGEND },
      rb: { StageClass: window.RBStage, legend: RB_LEGEND, predict: false },
      bh: { legend: BH_LEGEND, predict: false },
      act: { StageClass: window.GBoard, legend: GREEDY_LEGEND, predict: false },
      job: { StageClass: window.GBoard, legend: GREEDY_LEGEND, predict: false },
      fk: { StageClass: window.GBoard, legend: GREEDY_LEGEND, predict: false },
      huff: { legend: HUFF_LEGEND, predict: false },
      kru: { StageClass: window.GraphBoard, legend: GRAPH_LEGEND, predict: false },
      prim: { StageClass: window.GraphBoard, legend: GRAPH_LEGEND, predict: false },
      sp: { StageClass: window.GraphBoard, legend: GRAPH_LEGEND, predict: false },
      mcm: { StageClass: window.DPBoard, legend: DP_LEGEND, predict: false },
      nq: { StageClass: window.QBoard, legend: Q_LEGEND, predict: false },
      sos: { legend: SOS_LEGEND, predict: false },
      gc: { StageClass: window.GraphBoard, legend: GC_LEGEND, predict: false },
      ham: { StageClass: window.GraphBoard, legend: HAM_LEGEND, predict: false },
      tsp: { StageClass: window.GraphBoard, legend: TSP_LEGEND, predict: false },
      lcs: { StageClass: window.DPBoard, legend: DP_LEGEND, predict: false },
      k01: { StageClass: window.DPBoard, legend: DP_LEGEND, predict: false },
      fw: { StageClass: window.DPBoard, legend: DP_LEGEND, predict: false },
    }[solvedSim.topic];
    const player = window.createLab(host, Object.assign({ prefix: 'sim', label: 'Replay of the solved question' }, cfg));
    if (solvedSim.topic === 'rb') wireNil(host, player);
    player.load(solvedSim.steps, { animate: false });
    host.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  window.__buildSimulation = buildSimulation;

  const CONVENTIONS = `Use these conventions unless the question says otherwise:
- Fibonacci heaps and binomial heaps as in CLRS (3rd edition). Fibonacci heap: new roots go into the root list; extract-min moves the minimum's children to the root list, removes it, then CONSOLIDATE walks the root list once starting at the root right of the removed minimum, using a table A[degree]; LINK puts the larger root under the smaller one and unmarks it; CUT moves a node to the root list and unmarks it; CASCADING-CUT marks an unmarked parent and stops, cuts a marked parent and continues, and stops at a root. Potential Φ = t(H) + 2m(H).
- Red-black trees as in CLRS: NIL leaves are black; insert fix-up cases 1–3; delete fix-up cases 1–4.
- B-trees of order m: every node has at most m children and m − 1 keys; every internal node except the root has at least ⌈m/2⌉ children; the root has at least 2 children unless it is a leaf; all leaves are on the same level; a node that overflows splits at its median key, which moves up.
- Kruskal and Prim as in CLRS 23.2 (ties: Kruskal takes equal-weight edges in the order given; Prim takes the vertex listed first). Dijkstra as in CLRS 24.3, with the finished set S (a finished vertex is never updated). Bellman-Ford as in CLRS 24.1: V − 1 passes over all edges, then one check pass for a negative cycle. Show a table of d after each pass (Bellman-Ford) or each finished vertex (Dijkstra).
- Dynamic programming as in CLRS: matrix chain m and s tables filled by chain length, ties keep the smallest k; LCS c table with arrows, ↑ on ties; 0/1 knapsack table V[i, w] with traceback; Floyd–Warshall matrices D(0) … D(n).
- Backtracking as in Horowitz–Sahni: n-Queens x[k] = column of the queen in row k, columns tried left to right; sum of subsets with weights sorted increasing and the two bounds; m-colouring with NextValue; Hamiltonian cycle starting at vertex 1; TSP solved by backtracking with a cost bound unless the question names branch and bound or DP.`;

  // The answer ends with a machine-readable block so the page can replay the question in its simulator.
  const SIM_FORMAT = `After everything else, add one last fenced code block whose language tag is exactly \`simulation\`. It must contain only JSON describing the operations in the QUESTION (not your answer), so the page can replay them in its simulator:
{"topic": "fibonacci" | "btree" | "redblack" | "binomial" | "activity" | "jobs" | "fknapsack" | "huffman" | "kruskal" | "prim" | "dijkstra" | "bellmanford" | "matrixchain" | "lcs" | "knapsack01" | "floyd" | "nqueens" | "sumofsubsets" | "coloring" | "hamiltonian" | "tsp" | "none", "order": m, "evenSplit": "left" | "right", "replaceWith": "pred" | "succ", "start": <starting structure or null>, "ops": [ ... ]}
- "topic": "fibonacci" for Fibonacci heap questions, "btree" for B-tree questions, "redblack" for red-black tree questions, "binomial" for binomial heap questions, "none" for anything else (then "ops": []).
- Greedy questions use "input" instead of "start" and "ops": activity selection {"topic":"activity","input":[[s,f],...]}; job sequencing with deadlines {"topic":"jobs","input":{"profits":[...],"deadlines":[...]}}; fractional knapsack {"topic":"fknapsack","input":{"values":[...],"weights":[...],"capacity":m}}; Huffman codes {"topic":"huffman","input":[["a",45],["b",13],...]}; graph questions list every edge as [u, v, weight] with vertex names as strings: Kruskal {"topic":"kruskal","input":{"edges":[["a","b",4],...]}}; Prim {"topic":"prim","input":{"edges":[...],"start":"a"}}; Dijkstra or Bellman-Ford {"topic":"dijkstra" | "bellmanford","input":{"edges":[["0","1",5],...],"directed":true,"source":"0"}} (for Bellman-Ford list the edges in the order the question relaxes them, or in the order they appear); dynamic programming: matrix chain {"topic":"matrixchain","input":{"dims":[p0,p1,...,pn]}}; LCS {"topic":"lcs","input":{"x":"ABCBDAB","y":"BDCABA"}}; 0/1 knapsack {"topic":"knapsack01","input":{"values":[...],"weights":[...],"capacity":W}}; Floyd–Warshall {"topic":"floyd","input":{"nodes":["1","2",...],"edges":[["1","2",3],...],"directed":true}}. Use fknapsack only when fractions are allowed. Backtracking: n-Queens {"topic":"nqueens","input":{"n":4,"all":false}}; sum of subsets {"topic":"sumofsubsets","input":{"weights":[...],"m":30}}; graph colouring {"topic":"coloring","input":{"nodes":["1",...],"edges":[["1","2"],...],"m":3}}; Hamiltonian cycle {"topic":"hamiltonian","input":{"nodes":[...],"edges":[["1","2"],...]}}; TSP {"topic":"tsp","input":{"nodes":[...],"edges":[["1","2",10],...]}} listing every pair's cost.
- B-tree only: "order" is m (the most children a node may have; for CLRS minimum degree t use m = 2t); "evenSplit" says which middle key moves up when m is even (default "left"); "replaceWith" is "pred" or "succ" for deleting a key from an internal node (default "pred").
- "start": null if the question starts from an empty structure. Otherwise the starting structure drawn in the question:
  Fibonacci heap: the root list in order, each tree written as [key, [child trees], marked], e.g. [[23,[],false],[7,[],false],[3,[[18,[[39,[],true]],true],[52,[],false]],false]]
  B-tree: each node written as [[keys], [child nodes]]; a leaf is [[keys]], e.g. [[17],[[[3,8],[[[1,2]],[[5,7]],[[12,14,16]]]],[[28,48],[[[25,26]],[[29,45]],[[52,53,55,68]]]]]]
  Red-black tree: each node written as [key, "R" or "B", left, right] with null for NIL, e.g. [10,"B",[5,"R",null,null],[15,"R",null,null]]
  Binomial heap: the root list in increasing degree, each tree written as [key, [children]] with the children listed from highest degree to lowest (leftmost child first), e.g. [[10,[]],[1,[[12,[[18,[]]]],[25,[]]]]]
- "ops", in the order the question asks: {"type":"insert","key":k}, {"type":"extract"} (Fibonacci extract-min), {"type":"decrease","key":k,"to":newKey} (Fibonacci decrease-key), {"type":"delete","key":k}, {"type":"search","key":k} (B-tree, red-black tree), {"type":"minimum"} (binomial heap). Fibonacci and binomial heaps use insert, extract, decrease and delete; B-trees and red-black trees use insert, delete and search. Keys are integers. At most 60 operations.`;

  function buildPrompt(mode, note, hasImage) {
    const what = hasImage
      ? mode === 'solve'
        ? 'The attached photo shows an exam question. Solve it.'
        : "The attached photo shows the student's own answer to a question. Check it."
      : mode === 'solve'
        ? 'The student typed the question below instead of attaching a photo. Solve it.'
        : "The student typed their answer below instead of attaching a photo. Check it.";
    const job =
      mode === 'solve'
        ? 'Solve it step by step the way a full-marks exam answer would. Name the rule or case used at each step. Draw every intermediate structure as a text diagram inside a code block (trees top-down; a Fibonacci root list on one line; marked nodes with *; red-black nodes as 10(R) or 10(B)). End with the final structure and, where it fits, the time complexity.'
        : 'Go through the answer step by step and say for each step whether it is correct. Where a step is wrong, show the correct step, explain why, and redo the rest from there. End with a short verdict: what to fix before the exam.';
    return `You are a patient tutor for a university Design and Analysis of Algorithms (DAA) exam.
${what}
${hasImage ? `Student's note: ${note || '(none)'}` : `Student's text:\n${note}`}

${hasImage ? 'Start with a heading "Question" and write out the question as you read it from the photo. If part of the photo is unreadable, say exactly which part and use the most reasonable reading.' : 'Start with a heading "Question" and restate the question in one or two lines.'}
${CONVENTIONS}
${job}
Format: short markdown headings, numbered steps, code blocks for diagrams. Keep tables to at most 4 columns. If this is not a DAA question, say what you see and ask for the right photo.

${SIM_FORMAT}`;
  }

  const ERRORS = {
    not_granted: 'Claude was not allowed to run for this page, so it cannot solve photos here. You can allow it from the page’s permissions next time.',
    sampling_disabled: 'Claude is not available for this account.',
    rate_limited: 'Too many requests right now, or your usage limit was reached. Try again in a little while.',
    session_expired: 'Your session expired. Sign in to Claude again, then try once more.',
    image_rejected: 'That photo could not be read. Try a smaller or clearer JPEG or PNG.',
    images_unavailable: 'This view cannot send photos. Type the question in the box instead.',
    refused: 'Claude declined this request. Try a clearer photo of a DAA question.',
    empty_completion: 'No answer came back. Try again with a clearer photo or a shorter note.',
  };

  $('solve-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const mode = document.querySelector('input[name="mode"]:checked').value;
    const note = $('solve-note').value.trim();
    if (!file && !note) return solveErr('Choose a photo, or type the question in the box.');
    if (!sample) return solveErr('Photo solving works only when DAA Lab is opened inside Claude.');
    solveErr('');
    const out = $('solve-out');
    $('solve-sim').hidden = true;
    $('solve-sim-lab').innerHTML = '';
    out.innerHTML = '<p class="muted">Thinking… this can take up to a minute for a long question.</p>';
    ctl = new AbortController();
    $('solve-go').setAttribute('aria-busy', 'true');
    $('solve-go').disabled = true;
    $('solve-stop').hidden = false;
    try {
      const opts = {
        signal: ctl.signal,
        modelTier: 'complex',
        onText: ({ text }) => {
          out.innerHTML = renderMarkdown(stripSim(text));
        },
      };
      if (file) opts.images = [file];
      const { text, truncated } = await sample(buildPrompt(mode, note, !!file), opts);
      out.innerHTML = renderMarkdown(stripSim(text)) + (truncated ? '<p class="muted">The answer was cut short. Ask for one part at a time.</p>' : '');
      offerSimulation(text);
    } catch (er) {
      const keep = er && er.text ? renderMarkdown(stripSim(er.text)) : '';
      if (er && er.code === 'cancelled') out.innerHTML = keep + '<p class="muted">Stopped.</p>';
      else out.innerHTML = keep + `<p class="muted">${esc((er && ERRORS[er.code]) || 'Something went wrong while asking Claude. Try again.')}</p>`;
    } finally {
      $('solve-go').removeAttribute('aria-busy');
      $('solve-go').disabled = false;
      $('solve-stop').hidden = true;
    }
  });
  $('solve-stop').addEventListener('click', () => ctl && ctl.abort());

  // ---------- tiny, safe markdown renderer for answers ----------
  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  }
  function renderMarkdown(md) {
    const lines = md.replace(/\r/g, '').split('\n');
    let html = '';
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        html += `<pre>${esc(buf.join('\n'))}</pre>`;
        continue;
      }
      const hm = /^(#{1,4})\s+(.*)$/.exec(line);
      if (hm) {
        const lvl = Math.min(3, hm[1].length + 1);
        html += `<h${lvl}>${inline(hm[2])}</h${lvl}>`;
        i++;
        continue;
      }
      if (/^\s*\|.*\|\s*$/.test(line)) {
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
        const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const body = rows.filter((r) => !/^\s*\|[\s:|-]+\|\s*$/.test(r));
        if (body.length) {
          html += '<div class="tbl"><table><thead><tr>' + cells(body[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>';
          html += body.slice(1).map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('');
          html += '</tbody></table></div>';
        }
        continue;
      }
      if (/^\s*([-*]|\d+[.)])\s+/.test(line)) {
        const ordered = /^\s*\d+[.)]\s+/.test(line);
        const items = [];
        while (i < lines.length && /^\s*([-*]|\d+[.)])\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*([-*]|\d+[.)])\s+/, ''));
          i++;
        }
        html += `<${ordered ? 'ol' : 'ul'}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`;
        continue;
      }
      if (!line.trim()) {
        i++;
        continue;
      }
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|\s*([-*]|\d+[.)])\s|\s*\|)/.test(lines[i])) para.push(lines[i++]);
      if (!para.length) {
        // a line that looked like a block start but did not match a block: show it as text
        para.push(lines[i++]);
      }
      html += `<p>${inline(para.join(' '))}</p>`;
    }
    return html;
  }
  window.__renderMarkdown = renderMarkdown;

  window.addEventListener('hashchange', route);
  route();
})();
