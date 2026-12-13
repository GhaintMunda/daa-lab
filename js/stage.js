/* DAA Lab · Stage: draws a forest of heap trees as SVG and animates nodes between steps.
   Nodes are keyed by id, so a node that is linked or cut glides from its old place to its new one.
   Motion length comes from the kit's --kit-duration-slow token, so reduced motion and data-motion="off"
   (both set it to 0 ms) make every change instant. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const U = 56; // horizontal unit per leaf
  const L = 76; // level height
  const R = 19; // node radius
  const TOP = 70; // room for the H.min pointer
  const PAD = 34;
  const GAP = 0.45; // gap between trees, in units
  const BAND_GAP = 64;
  const fmtKey = (k) => (k === -Infinity || k === '−∞' ? '−∞' : String(k));

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const width = (n) => (n.ch.length ? n.ch.reduce((a, c) => a + width(c), 0) : 1);

  function layoutBand(trees, top) {
    const pos = new Map();
    const edges = [];
    let x = 0;
    let depth = 0;
    const place = (n, x0, d) => {
      let cx;
      if (!n.ch.length) cx = x0 + 0.5;
      else {
        let xx = x0;
        const xs = [];
        for (const c of n.ch) {
          xs.push(place(c, xx, d + 1));
          xx += width(c);
          edges.push([n.id, c.id]);
        }
        cx = (xs[0] + xs[xs.length - 1]) / 2;
      }
      pos.set(n.id, { ux: cx, d, n });
      if (d > depth) depth = d;
      return cx;
    };
    const rootIds = [];
    for (const t of trees) {
      place(t, x, 0);
      rootIds.push(t.id);
      x += width(t) + GAP;
    }
    return { pos, edges, rootIds, units: Math.max(0, x - GAP), depth, top };
  }

  function prefersStill() {
    const v = getComputedStyle(document.body).getPropertyValue('--kit-duration-slow').trim();
    const ms = parseFloat(v);
    return !(ms > 0);
  }

  class Stage {
    constructor(host, opts = {}) {
      this.host = host;
      this.onPick = opts.onPick || null;
      this.duration = opts.duration || 520;
      this.fit = !!opts.fit;
      this.svg = el('svg', { class: 'stage-svg', role: 'img', 'aria-label': opts.label || 'Heap drawing' }, host);
      this.prev = new Map(); // id -> {x,y,key,mark}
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

    setSelected(id) {
      this.selected = id;
      if (this.last) this.show(this.last, { animate: false });
    }

    show(step, opts = {}) {
      this.last = step;
      const animate = opts.animate !== false && !prefersStill();
      cancelAnimationFrame(this.raf);

      const top0 = step.bandLabel != null ? step.bandLabel : step.h2 ? 'H1' : '';
      const bands = [{ label: step.h2 ? top0 : '', roots: step.roots, min: step.min }];
      if (step.h2) bands.push({ label: step.h2.label || 'H2', roots: step.h2.roots, min: step.h2.min });
      const rootLabels = step.rootLabels || null;
      let top = TOP;
      const lays = bands.map((b) => {
        const lay = layoutBand(b.roots, top);
        top += (lay.depth + 1) * L + BAND_GAP;
        return Object.assign(lay, b);
      });
      const contentUnits = Math.max(1, ...lays.map((l) => l.units));
      const natural = PAD * 2 + contentUnits * U;
      const avail = this.host.clientWidth || natural;
      const W = Math.max(natural, avail);
      const ox = (W - natural) / 2 + PAD;
      const H = Math.max(top - BAND_GAP + 10, 200);

      const target = new Map();
      for (const lay of lays) {
        for (const [id, p] of lay.pos) {
          target.set(id, { x: ox + p.ux * U, y: lay.top + p.d * L, n: p.n });
        }
      }

      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      // fit: shrink a wide drawing to the box (used on the small home preview); otherwise the stage scrolls
      const scale = this.fit && natural > avail ? avail / natural : 1;
      svg.setAttribute('width', W * scale);
      svg.setAttribute('height', H * scale);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

      const gBands = el('g', { class: 'bands' }, svg);
      const gEdges = el('g', { class: 'edges' }, svg);
      const gNodes = el('g', { class: 'nodes' }, svg);
      const gTop = el('g', { class: 'ptrs' }, svg);

      // band labels and root-list rails
      const rails = [];
      for (const lay of lays) {
        if (lay.label) {
          const t = el('text', { x: 12, y: lay.top - 44, class: 'band-label' }, gBands);
          t.textContent = lay.label;
        }
        if (lay.rootIds.length > 1) {
          const line = el('line', { class: 'rail' }, gBands);
          rails.push({ line, a: lay.rootIds[0], b: lay.rootIds[lay.rootIds.length - 1], y: lay.top });
        }
        if (!lay.roots.length) {
          const t = el('text', { x: ox, y: lay.top + 5, class: 'empty-note' }, gBands);
          t.textContent = 'empty heap';
        }
      }

      const focus = new Set(step.focus || []);
      const linkSet = new Set(step.link || []);
      const gone = new Set(step.gone || []);
      const mins = new Set(lays.map((l) => l.min).filter((x) => x != null));

      const edgeEls = [];
      for (const lay of lays) {
        for (const [a, b] of lay.edges) {
          const hot = linkSet.has(a) && linkSet.has(b);
          const line = el('line', { class: 'edge' + (hot ? ' is-hot' : '') }, gEdges);
          const childNode = lay.pos.get(b).n;
          let tag = null;
          if (childNode.edge) {
            tag = el('text', { class: 'edge-tag', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, gEdges);
            tag.textContent = childNode.edge;
          }
          edgeEls.push({ line, a, b, tag });
        }
      }

      const nodeEls = new Map();
      for (const [id, p] of target) {
        const n = p.n;
        const cls = ['nd'];
        if (n.mark) cls.push('is-marked');
        if (mins.has(id)) cls.push('is-min');
        if (focus.has(id)) cls.push('is-focus');
        if (linkSet.has(id)) cls.push('is-link');
        if (gone.has(id)) cls.push('is-gone');
        if (this.selected === id) cls.push('is-sel');
        const g = el('g', { class: cls.join(' '), 'data-id': id }, gNodes);
        el('circle', { class: 'halo', r: R + 10 }, g);
        el('circle', { class: 'body', r: R }, g);
        if (n.mark) el('circle', { class: 'mark-dot', r: 5, cx: R - 3, cy: -R + 3 }, g);
        const t = el('text', { class: 'key', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
        t.textContent = fmtKey(n.key);
        if (n.label) {
          const lb = el('text', { class: 'nd-label', 'text-anchor': 'middle', y: R + 16 }, g);
          lb.textContent = n.label;
        }
        if (rootLabels && rootLabels[id]) {
          const b = el('text', { class: 'btag', x: R + 3, y: -R + 2 }, g);
          b.textContent = rootLabels[id];
        }
        if (this.onPick) {
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'button');
          g.setAttribute('aria-label', `Node ${fmtKey(n.key)}${n.mark ? ', marked' : ''}`);
          g.addEventListener('click', () => this.onPick(id));
          g.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              this.onPick(id);
            }
          });
        }
        nodeEls.set(id, g);
      }

      // nodes that vanished (an extracted minimum) fade out where they were
      const ghosts = [];
      if (animate) {
        for (const [id, p] of this.prev) {
          if (target.has(id)) continue;
          const g = el('g', { class: 'nd is-gone ghost' }, gNodes);
          el('circle', { class: 'body', r: R }, g);
          const t = el('text', { class: 'key', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
          t.textContent = fmtKey(p.key);
          g.setAttribute('transform', `translate(${p.x},${p.y})`);
          ghosts.push(g);
        }
      }

      const ptrs = [];
      for (const lay of lays) {
        if (lay.min == null || !target.has(lay.min)) continue;
        const g = el('g', { class: 'minptr' }, gTop);
        const t = el('text', { 'text-anchor': 'middle', y: -50 }, g);
        t.textContent = step.minLabel || (lay.label ? `${lay.label}.min` : 'H.min');
        el('line', { x1: 0, y1: -42, x2: 0, y2: -R - 6 }, g);
        el('path', { d: `M -5 ${-R - 12} L 0 ${-R - 5} L 5 ${-R - 12}` }, g);
        ptrs.push({ g, id: lay.min });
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
        for (const { line, a, b, tag } of edgeEls) {
          const pa = at.get(a);
          const pb = at.get(b);
          line.setAttribute('x1', pa.x);
          line.setAttribute('y1', pa.y);
          line.setAttribute('x2', pb.x);
          line.setAttribute('y2', pb.y);
          if (tag) {
            // 0/1 label just beside the middle of the edge
            const mx = (pa.x + pb.x) / 2 + (pb.x < pa.x ? -10 : 10);
            tag.setAttribute('x', mx);
            tag.setAttribute('y', (pa.y + pb.y) / 2 - 4);
          }
        }
        for (const r of rails) {
          r.line.setAttribute('x1', at.get(r.a).x - R - 8);
          r.line.setAttribute('x2', at.get(r.b).x + R + 8);
          r.line.setAttribute('y1', r.y);
          r.line.setAttribute('y2', r.y);
        }
        for (const p of ptrs) {
          const q = at.get(p.id);
          p.g.setAttribute('transform', `translate(${q.x.toFixed(1)},${q.y.toFixed(1)})`);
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

      const next = new Map();
      for (const [id, p] of target) next.set(id, { x: p.x, y: p.y, key: p.n.key });
      this.prev = next;
    }

    reset() {
      this.prev = new Map();
    }
  }

  root.Stage = Stage;
})(window);
