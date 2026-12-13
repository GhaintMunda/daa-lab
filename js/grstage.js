/* DAA Lab · GraphBoard: draws a weighted graph for Kruskal, Prim, Dijkstra and Bellman-Ford.
   Edges: plain, cand (best link so far, blue), tree (chosen, green), reject (red dashed), focus (now, amber).
   Vertices: plain, src (start), in (in the tree / finished), with an optional badge above (key or d).
   An optional chip list under the graph shows the sorted edges (Kruskal) or the edge order (Bellman-Ford).
   Directed graphs get arrowheads; a pair u→v, v→u is drawn as two parallel lines. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const R = 19;

  class GraphBoard {
    constructor(host, opts = {}) {
      this.host = host;
      this.svg = el('svg', { class: 'stage-svg grboard', role: 'img', 'aria-label': opts.label || 'Graph' }, host);
      this.last = null;
      if (typeof ResizeObserver !== 'undefined') {
        let w = host.clientWidth;
        new ResizeObserver(() => {
          if (Math.abs(host.clientWidth - w) > 4 && this.last) {
            w = host.clientWidth;
            this.show(this.last);
          }
        }).observe(host);
      }
    }
    reset() {}
    setSelected() {}
    show(step) {
      this.last = step;
      const b = step.board;
      if (!b || b.type !== 'graph') return;
      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const avail = Math.max(300, this.host.clientWidth || 640);
      const xs = b.nodes.map((n) => n.x);
      const ys = b.nodes.map((n) => n.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const spanX = Math.max(0.5, Math.max(...xs) - minX);
      const spanY = Math.max(0.5, Math.max(...ys) - minY);
      const pad = 44;
      const top = 40; // room for badges above the top row
      const scale = Math.max(52, Math.min(140, (avail - 2 * pad) / spanX, 380 / spanY));
      const gw = spanX * scale + 2 * pad;
      const gh = spanY * scale + top + pad - 6;
      const P = {};
      const offX = Math.max(0, (avail - gw) / 2);
      b.nodes.forEach((n) => (P[n.id] = { x: offX + pad + (n.x - minX) * scale, y: top + (n.y - minY) * scale }));

      // edge chip list
      let listH = 0;
      const chips = [];
      if (b.list && b.list.length) {
        const CW = 86;
        const CH = 28;
        const G = 6;
        const perRow = Math.max(3, Math.floor((avail - 24) / (CW + G)));
        b.list.forEach((c, i) => chips.push({ c, x: 12 + (i % perRow) * (CW + G), y: gh + 30 + Math.floor(i / perRow) * (CH + G), w: CW, h: CH }));
        listH = 34 + Math.ceil(b.list.length / perRow) * (CH + G);
      }
      const W = Math.max(avail, gw);
      const H = gh + listH + 8;
      svg.setAttribute('width', W);
      svg.setAttribute('height', H);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

      const has = new Set(b.edges.map((e) => `${e.u}>${e.v}`));
      const gE = el('g', { class: 'gv-edges' }, svg);
      const gL = el('g', { class: 'gv-wts' }, svg);
      const order = { '': 0, reject: 1, cand: 2, tree: 3, focus: 4 };
      const edges = b.edges.slice().sort((a, c) => order[a.state] - order[c.state]);
      for (const e of edges) {
        const a = P[e.u];
        const c = P[e.v];
        let dx = c.x - a.x;
        let dy = c.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        const nx = -dy;
        const ny = dx;
        const pair = b.directed && has.has(`${e.v}>${e.u}`);
        const off = pair ? 6 : 0;
        const x1 = a.x + dx * R + nx * off;
        const y1 = a.y + dy * R + ny * off;
        const x2 = c.x - dx * (R + (b.directed ? 3 : 0)) + nx * off;
        const y2 = c.y - dy * (R + (b.directed ? 3 : 0)) + ny * off;
        const g = el('g', { class: `gv-edge${e.state ? ' is-' + e.state : ''}` }, gE);
        el('line', { x1, y1, x2, y2 }, g);
        if (b.directed) {
          const ax = x2;
          const ay = y2;
          const s = 9;
          el('polygon', { points: `${ax},${ay} ${ax - dx * s * 1.4 + nx * s * 0.7},${ay - dy * s * 1.4 + ny * s * 0.7} ${ax - dx * s * 1.4 - nx * s * 0.7},${ay - dy * s * 1.4 - ny * s * 0.7}`, class: 'gv-arrow' }, g);
        }
        // weight label
        if (e.w == null) continue;
        const t = b.directed ? 0.42 : 0.5;
        const lo = pair ? 16 : 0;
        const lx = a.x + (c.x - a.x) * t + nx * lo;
        const ly = a.y + (c.y - a.y) * t + ny * lo;
        const txt = String(e.w);
        const lw = 10 + txt.length * 8;
        const lg = el('g', { class: `gv-w${e.state ? ' is-' + e.state : ''}` }, gL);
        el('rect', { x: lx - lw / 2, y: ly - 10, width: lw, height: 20, rx: 6 }, lg);
        const tt = el('text', { x: lx, y: ly + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, lg);
        tt.textContent = txt;
      }
      const gN = el('g', { class: 'gv-nodes' }, svg);
      for (const n of b.nodes) {
        const p = P[n.id];
        const g = el('g', { class: `gv-node${n.state ? ' is-' + n.state : ''}${n.focus ? ' is-focus' : ''}`, transform: `translate(${p.x},${p.y})` }, gN);
        el('circle', { r: R + 6, class: 'halo' }, g);
        el('circle', { r: R, class: 'body' }, g);
        const t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'id' }, g);
        t.textContent = n.id;
        if (n.badge != null) {
          const bw = 12 + String(n.badge).length * 8;
          const bg = el('g', { class: 'gv-badge', transform: `translate(0,${-R - 14})` }, g);
          el('rect', { x: -bw / 2, y: -10, width: bw, height: 20, rx: 10 }, bg);
          const bt = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', y: 1 }, bg);
          bt.textContent = n.badge;
        }
      }
      if (chips.length) {
        const cap = el('text', { x: 12, y: gh + 18, class: 'g-cap' }, svg);
        cap.textContent = b.listLabel || 'Edges';
        for (const { c, x, y, w, h } of chips) {
          const g = el('g', { class: `gv-chip${c.state ? ' is-' + c.state : ''}`, transform: `translate(${x},${y})` }, svg);
          el('rect', { width: w, height: h, rx: 8 }, g);
          const t = el('text', { x: w / 2, y: h / 2 + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
          t.textContent = c.text + (c.state === 'tree' ? ' ✓' : c.state === 'reject' ? ' ✗' : '');
        }
      }
    }
  }
  root.GraphBoard = GraphBoard;
})(window);
