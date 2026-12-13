/* DAA Lab · QBoard: an n×n chessboard for n-Queens. Queens sit in their columns; the square being tested is
   amber, the queen that attacks it is ringed in red with a dashed line, a dead-end row is tinted red, and a
   finished board turns green. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  class QBoard {
    constructor(host, opts = {}) {
      this.host = host;
      this.svg = el('svg', { class: 'stage-svg qboard', role: 'img', 'aria-label': opts.label || 'Chessboard' }, host);
    }
    reset() {}
    setSelected() {}
    show(step) {
      const b = step.board;
      if (!b || b.type !== 'queens') return;
      const svg = this.svg;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const avail = Math.max(280, this.host.clientWidth || 600);
      const C = Math.max(36, Math.min(64, Math.floor((avail - 60) / b.n)));
      const L = 34;
      const T = 30;
      const W = Math.max(avail, L + b.n * C + 16);
      const H = T + b.n * C + 16;
      svg.setAttribute('width', W);
      svg.setAttribute('height', H);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const ox = Math.max(L, (W - b.n * C) / 2);
      for (let c = 1; c <= b.n; c++) {
        const t = el('text', { x: ox + (c - 0.5) * C, y: T - 10, 'text-anchor': 'middle', class: 'g-tick' }, svg);
        t.textContent = c;
      }
      for (let r = 1; r <= b.n; r++) {
        const t = el('text', { x: ox - 12, y: T + (r - 0.5) * C, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'g-tick' }, svg);
        t.textContent = r;
        for (let c = 1; c <= b.n; c++) {
          let cls = 'q-sq' + ((r + c) % 2 ? ' is-dark' : '');
          if (b.dead === r) cls += ' is-dead';
          if (b.test && b.test[0] === r && b.test[1] === c) cls += ' is-test';
          el('rect', { x: ox + (c - 1) * C, y: T + (r - 1) * C, width: C, height: C, class: cls }, svg);
        }
      }
      const ctr = (r, c) => [ox + (c - 0.5) * C, T + (r - 0.5) * C];
      if (b.hit && b.test) {
        const [x1, y1] = ctr(b.hit[0], b.hit[1]);
        const [x2, y2] = ctr(b.test[0], b.test[1]);
        el('line', { x1, y1, x2, y2, class: 'q-attack' }, svg);
      }
      b.x.forEach((col, i) => {
        if (!col) return;
        const [cx, cy] = ctr(i + 1, col);
        const g = el('g', { class: 'q-queen' + (b.solved ? ' is-solved' : '') + (b.hit && b.hit[0] === i + 1 ? ' is-hit' : '') }, svg);
        el('circle', { cx, cy, r: C * 0.36 }, g);
        const t = el('text', { x: cx, y: cy + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', style: `font-size:${Math.round(C * 0.46)}px` }, g);
        t.textContent = '♛';
      });
      if (b.test && !b.x[b.test[0] - 1]) {
        const [cx, cy] = ctr(b.test[0], b.test[1]);
        const t = el('text', { x: cx, y: cy + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'q-ghost', style: `font-size:${Math.round(C * 0.46)}px` }, svg);
        t.textContent = '♛';
      }
    }
  }
  root.QBoard = QBoard;
})(window);
