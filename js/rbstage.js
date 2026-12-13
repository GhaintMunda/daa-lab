/* DAA Lab · RBStage: draws a red-black tree and animates rotations.
   Nodes are placed by in-order rank (x) and depth (y). A rotation never changes the in-order order, so
   during a rotation nodes only glide up or down, which makes the move easy to follow.
   NIL leaves can be shown as small black squares; the "double black" x of a delete is always shown. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const U = 50;
  const L = 74;
  const R = 19;
  const TOP = 40;
  const PAD = 34;

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const still = () => !(parseFloat(getComputedStyle(document.body).getPropertyValue('--kit-duration-slow')) > 0);

  class RBStage {
    constructor(host, opts = {}) {
      this.host = host;
      this.onPick = opts.onPick || null;
      this.duration = opts.duration || 560;
      this.fit = !!opts.fit;
      this.showNil = !!opts.showNil;
      this.svg = el('svg', { class: 'stage-svg', role: 'img', 'aria-label': opts.label || 'Red-black tree drawing' }, host);
      this.prev = new Map();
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
      this.prev = new Map();
    }
    setSelected(key) {
      this.selected = key;
      if (this.last) this.show(this.last, { animate: false });
    }
    setShowNil(v) {
      this.showNil = !!v;
      if (this.last) this.show(this.last, { animate: false });
    }

    show(step, opts = {}) {
      this.last = step;
      const animate = opts.animate !== false && !still();
      cancelAnimationFrame(this.raf);
      const db = step.dblack || null;
      const items = [];
      const edges = [];
      let depth = 0;
      const walk = (x, d, parentId, side) => {
        if (d > depth) depth = d;
        if (!x) {
          const isX = db && db.nilParent === parentId && db.side === side;
          if (parentId != null && (this.showNil || isX)) {
            const id = `nil-${parentId}-${side}`;
            items.push({ id, nil: true, d, dblack: isX });
            edges.push([parentId, id]);
          }
          return;
        }
        walk(x.l, d + 1, x.id, 'L');
        items.push({ id: x.id, key: x.key, c: x.c, d, dblack: !!(db && db.id === x.id) });
        if (parentId != null) edges.push([parentId, x.id]);
        walk(x.r, d + 1, x.id, 'R');
      };
      if (step.tree) walk(step.tree, 0, null, null);
      else depth = 0;
      const natural = PAD * 2 + Math.max(1, items.length) * U;
      const avail = this.host.clientWidth || natural;
      const W = Math.max(natural, avail);
      const off = (W - natural) / 2 + PAD + U / 2;
      const H = Math.max(TOP + depth * L + 50, 200);
      const target = new Map();
      items.forEach((it, i) => target.set(it.id, { x: off + i * U, y: TOP + it.d * L, it }));

      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const scale = this.fit && natural > avail ? avail / natural : 1;
      svg.setAttribute('width', W * scale);
      svg.setAttribute('height', H * scale);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const gE = el('g', {}, svg);
      const gN = el('g', {}, svg);
      if (!step.tree) {
        const t = el('text', { x: W / 2, y: TOP + 5, 'text-anchor': 'middle', class: 'empty-note' }, svg);
        t.textContent = 'empty tree (just NIL)';
      }
      const focus = new Set(step.focus || []);
      const link = new Set(step.link || []);
      const edgeEls = edges.map(([a, b]) => ({ a, b, line: el('line', { class: 'edge' + (String(b).startsWith('nil') ? ' edge--nil' : '') }, gE) }));
      const nodeEls = new Map();
      for (const [id, p] of target) {
        const it = p.it;
        const cls = ['rn'];
        if (it.nil) cls.push('is-nil');
        else cls.push(it.c === 'R' ? 'is-red' : 'is-black');
        if (focus.has(id)) cls.push('is-focus');
        if (link.has(id)) cls.push('is-link');
        if (it.dblack) cls.push('is-x');
        if (!it.nil && this.selected != null && String(this.selected) === String(it.key)) cls.push('is-sel');
        const g = el('g', { class: cls.join(' ') }, gN);
        el('circle', { class: 'halo', r: R + 10 }, g);
        if (it.nil) {
          el('rect', { class: 'body', x: -8, y: -8, width: 16, height: 16, rx: 2 }, g);
          if (it.dblack) el('rect', { class: 'ring', x: -13, y: -13, width: 26, height: 26, rx: 4 }, g);
        } else {
          if (it.dblack) el('circle', { class: 'ring', r: R + 5 }, g);
          el('circle', { class: 'body', r: R }, g);
          const t = el('text', { class: 'key', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
          t.textContent = it.key;
          if (this.onPick) {
            g.setAttribute('tabindex', '0');
            g.setAttribute('role', 'button');
            g.setAttribute('aria-label', `Key ${it.key}, ${it.c === 'R' ? 'red' : 'black'}`);
            g.addEventListener('click', () => this.onPick(it.key));
            g.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.onPick(it.key);
              }
            });
          }
        }
        if (it.dblack) {
          const t = el('text', { class: 'xlabel', 'text-anchor': 'middle', y: it.nil ? 28 : R + 20 }, g);
          t.textContent = 'x';
        }
        nodeEls.set(id, g);
      }
      const ghosts = [];
      if (animate) {
        for (const [id, q] of this.prev) {
          if (target.has(id) || q.nil) continue;
          const g = el('g', { class: 'rn is-gone' }, gN);
          el('circle', { class: 'body', r: R }, g);
          const t = el('text', { class: 'key', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
          t.textContent = q.key;
          g.setAttribute('transform', `translate(${q.x},${q.y})`);
          ghosts.push(g);
        }
      }
      const prev = this.prev;
      const frame = (e) => {
        const at = new Map();
        for (const [id, p] of target) {
          const q = prev.get(id);
          const x = q && animate ? q.x + (p.x - q.x) * e : p.x;
          const y = q && animate ? q.y + (p.y - q.y) * e : p.y;
          at.set(id, { x, y });
          const g = nodeEls.get(id);
          g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
          if (!q && animate) g.style.opacity = String(e);
        }
        for (const ed of edgeEls) {
          const a = at.get(ed.a);
          const b = at.get(ed.b);
          ed.line.setAttribute('x1', a.x);
          ed.line.setAttribute('y1', a.y);
          ed.line.setAttribute('x2', b.x);
          ed.line.setAttribute('y2', b.y);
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
      this.prev = new Map([...target].map(([id, p]) => [id, { x: p.x, y: p.y, key: p.it.key, nil: p.it.nil }]));
    }
  }
  root.RBStage = RBStage;
})(window);
