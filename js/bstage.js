/* DAA Lab · BStage: draws a B-tree as rows of node boxes and animates every change.
   Node boxes are keyed by node id and keys are keyed by value, so during a split you see the median key
   glide up into the parent, and during a borrow you see keys rotate through the parent.
   Same interface as Stage (show, reset, setSelected). Motion follows --kit-duration-slow. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const CW = 36; // key cell width
  const PAD = 6; // inner padding of a node box
  const NH = 36; // node height
  const LH = 92; // level height
  const GX = 18; // gap between sibling subtrees
  const TOP = 30;
  const SIDE = 26;

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const boxW = (n) => Math.max(1, n.keys.length) * CW + PAD * 2;
  function subW(n) {
    if (!n.ch.length) return boxW(n);
    const kids = n.ch.reduce((a, c) => a + subW(c), 0) + GX * (n.ch.length - 1);
    return Math.max(boxW(n), kids);
  }
  function stillMotion() {
    const ms = parseFloat(getComputedStyle(document.body).getPropertyValue('--kit-duration-slow'));
    return !(ms > 0);
  }

  class BStage {
    constructor(host, opts = {}) {
      this.host = host;
      this.onPick = opts.onPick || null;
      this.duration = opts.duration || 560;
      this.fit = !!opts.fit;
      this.svg = el('svg', { class: 'stage-svg', role: 'img', 'aria-label': opts.label || 'B-tree drawing' }, host);
      this.prevNodes = new Map();
      this.prevKeys = new Map();
      this.last = null;
      this.raf = 0;
      this.selected = null;
      if (typeof ResizeObserver !== 'undefined') {
        let w = host.clientWidth;
        new ResizeObserver(() => {
          if (Math.abs(host.clientWidth - w) > 4 && this.last) {
            w = host.clientWidth;
            this.show(this.last, { animate: false });
          }
        }).observe(host);
      }
    }
    reset() {
      this.prevNodes = new Map();
      this.prevKeys = new Map();
    }
    setSelected(key) {
      this.selected = key;
      if (this.last) this.show(this.last, { animate: false });
    }

    show(step, opts = {}) {
      this.last = step;
      const animate = opts.animate !== false && !stillMotion();
      cancelAnimationFrame(this.raf);
      const tree = step.tree;

      // layout
      const nodes = new Map(); // id -> {cx, y, w, n, parent, slot}
      let depth = 0;
      const place = (n, left, d, parent, slot) => {
        const sw = subW(n);
        let cx;
        if (!n.ch.length) cx = left + sw / 2;
        else {
          const kidsW = n.ch.reduce((a, c) => a + subW(c), 0) + GX * (n.ch.length - 1);
          let x = left + (sw - kidsW) / 2;
          const cs = n.ch.map((c, i) => {
            const r = place(c, x, d + 1, n.id, i);
            x += subW(c) + GX;
            return r;
          });
          cx = (cs[0] + cs[cs.length - 1]) / 2;
        }
        nodes.set(n.id, { cx, y: TOP + d * LH, w: boxW(n), n, parent, slot });
        if (d > depth) depth = d;
        return cx;
      };
      const natural = (tree ? subW(tree) : 200) + SIDE * 2;
      const avail = this.host.clientWidth || natural;
      const W = Math.max(natural, avail);
      const off = (W - natural) / 2 + SIDE;
      if (tree) place(tree, off, 0, null, 0);
      const H = Math.max(TOP + depth * LH + NH + 30, 180);

      const keys = new Map(); // value -> {x, y, nodeId}
      for (const [id, p] of nodes) {
        const x0 = p.cx - p.w / 2 + PAD;
        p.n.keys.forEach((k, j) => keys.set(k, { x: x0 + CW * (j + 0.5), y: p.y + NH / 2, nodeId: id }));
      }

      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const scale = this.fit && natural > avail ? avail / natural : 1;
      svg.setAttribute('width', W * scale);
      svg.setAttribute('height', H * scale);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const gE = el('g', { class: 'edges' }, svg);
      const gN = el('g', { class: 'bnodes' }, svg);
      const gK = el('g', { class: 'bkeys' }, svg);

      if (!tree) {
        const t = el('text', { x: W / 2, y: TOP + NH / 2, 'text-anchor': 'middle', class: 'empty-note' }, svg);
        t.textContent = 'empty tree';
      }

      const focus = new Set(step.focus || []);
      const over = new Set(step.over || []);
      const under = new Set(step.under || []);
      const hot = new Set((step.hotKeys || []).map(String));

      const nodeEls = new Map();
      for (const [id, p] of nodes) {
        const cls = ['bn'];
        if (focus.has(id)) cls.push('is-focus');
        if (over.has(id)) cls.push('is-over');
        if (under.has(id)) cls.push('is-under');
        const g = el('g', { class: cls.join(' ') }, gN);
        const rect = el('rect', { rx: 9, height: NH }, g);
        const seps = [];
        for (let j = 1; j < p.n.keys.length; j++) seps.push(el('line', { class: 'cellsep' }, g));
        nodeEls.set(id, { g, rect, seps });
      }
      const edgeEls = [];
      for (const [id, p] of nodes) {
        if (p.parent == null) continue;
        edgeEls.push({ line: el('line', { class: 'edge' }, gE), parent: p.parent, slot: p.slot, child: id });
      }
      const keyEls = new Map();
      for (const [k, p] of keys) {
        const cls = ['bk'];
        if (hot.has(String(k))) cls.push('is-hot');
        if (this.selected != null && String(this.selected) === String(k)) cls.push('is-sel');
        const g = el('g', { class: cls.join(' '), 'data-key': k }, gK);
        el('rect', { class: 'chip', x: -CW / 2 + 3, y: -NH / 2 + 4, width: CW - 6, height: NH - 8, rx: 6 }, g);
        const t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
        t.textContent = k;
        if (this.onPick) {
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'button');
          g.setAttribute('aria-label', `Key ${k}`);
          g.addEventListener('click', () => this.onPick(k));
          g.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              this.onPick(k);
            }
          });
        }
        keyEls.set(k, g);
      }
      const ghosts = [];
      if (animate) {
        for (const [k, q] of this.prevKeys) {
          if (keys.has(k)) continue;
          const g = el('g', { class: 'bk is-gone' }, gK);
          el('rect', { class: 'chip', x: -CW / 2 + 3, y: -NH / 2 + 4, width: CW - 6, height: NH - 8, rx: 6 }, g);
          const t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
          t.textContent = k;
          g.setAttribute('transform', `translate(${q.x},${q.y})`);
          ghosts.push(g);
        }
      }

      const pN = this.prevNodes;
      const pK = this.prevKeys;
      const lerp = (a, b, e) => a + (b - a) * e;
      const frame = (e) => {
        const at = new Map();
        for (const [id, p] of nodes) {
          const q = pN.get(id);
          const cx = q && animate ? lerp(q.cx, p.cx, e) : p.cx;
          const y = q && animate ? lerp(q.y, p.y, e) : p.y;
          const w = q && animate ? lerp(q.w, p.w, e) : p.w;
          at.set(id, { cx, y, w });
          const ne = nodeEls.get(id);
          ne.rect.setAttribute('x', cx - w / 2);
          ne.rect.setAttribute('y', y);
          ne.rect.setAttribute('width', w);
          ne.seps.forEach((s, j) => {
            const sx = cx - w / 2 + PAD + CW * (j + 1);
            s.setAttribute('x1', sx);
            s.setAttribute('x2', sx);
            s.setAttribute('y1', y + 7);
            s.setAttribute('y2', y + NH - 7);
          });
          if (!q && animate) ne.g.style.opacity = String(e);
        }
        for (const ed of edgeEls) {
          const a = at.get(ed.parent);
          const b = at.get(ed.child);
          const x1 = a.cx - a.w / 2 + PAD + CW * ed.slot;
          ed.line.setAttribute('x1', x1);
          ed.line.setAttribute('y1', a.y + NH);
          ed.line.setAttribute('x2', b.cx);
          ed.line.setAttribute('y2', b.y);
        }
        for (const [k, p] of keys) {
          const q = pK.get(k);
          const x = q && animate ? lerp(q.x, p.x, e) : p.x;
          const y = q && animate ? lerp(q.y, p.y, e) : p.y;
          const g = keyEls.get(k);
          g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
          if (!q && animate) g.style.opacity = String(e);
        }
        for (const g of ghosts) g.style.opacity = String(1 - e);
      };
      if (!animate) frame(1);
      else {
        const t0 = performance.now();
        const D = this.duration;
        const tick = (now) => {
          const t = Math.min(1, (now - t0) / D);
          const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          frame(e);
          if (t < 1) this.raf = requestAnimationFrame(tick);
          else ghosts.forEach((g) => g.remove());
        };
        frame(0);
        this.raf = requestAnimationFrame(tick);
      }
      this.prevNodes = new Map([...nodes].map(([id, p]) => [id, { cx: p.cx, y: p.y, w: p.w }]));
      this.prevKeys = new Map([...keys].map(([k, p]) => [k, { x: p.x, y: p.y }]));
    }
  }
  root.BStage = BStage;
})(window);
