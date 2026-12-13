/* DAA Lab · GBoard: boards for greedy problems that are not trees.
   activity: a timeline with one bar per activity and a "last finish" line
   jobs:     a row of time slots and job cards that slide into them
   knap:     the items sorted by value per weight, and the knapsack filling up from the bottom
   Elements are kept between steps (keyed by id), so CSS transitions move them smoothly; with reduced
   motion the kit's duration tokens are 0 and every change is instant. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const fmt = (x) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100));

  class GBoard {
    constructor(host, opts = {}) {
      this.host = host;
      this.svg = el('svg', { class: 'stage-svg gboard', role: 'img', 'aria-label': opts.label || 'Greedy board' }, host);
      this.keep = new Map();
      this.last = null;
      this.type = null;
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
    /** get or create a kept element; it survives between steps so transitions run */
    k(key, make) {
      let e = this.keep.get(key);
      if (!e) {
        e = make();
        e.dataset.fresh = '1';
        this.keep.set(key, e);
      }
      this.used.add(key);
      return e;
    }
    show(step) {
      this.last = step;
      const b = step.board;
      if (!b) return;
      if (b.type !== this.type) {
        while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
        this.keep = new Map();
        this.type = b.type;
      }
      this.used = new Set();
      const avail = this.host.clientWidth || 640;
      const focus = new Set(b.focus || step.focus || []);
      if (b.type === 'activity') this.activity(b, avail, focus);
      else if (b.type === 'jobs') this.jobs(b, avail, focus);
      else if (b.type === 'knap') this.knap(b, avail, focus);
      for (const [key, e] of this.keep) {
        if (!this.used.has(key)) {
          e.remove();
          this.keep.delete(key);
        }
      }
      // let fresh elements appear without sliding in from 0,0
      requestAnimationFrame(() => {
        for (const e of this.keep.values()) delete e.dataset.fresh;
      });
    }

    size(W, H) {
      this.svg.setAttribute('width', W);
      this.svg.setAttribute('height', H);
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    }

    // ---------- activity selection: timeline ----------
    activity(b, avail, focus) {
      const n = b.acts.length;
      const maxT = Math.max(...b.acts.map((a) => a.f)) + 1;
      const left = 104;
      const W = Math.max(avail, 560);
      const scale = (W - left - 24) / maxT;
      const top = 44;
      const RH = 36;
      const H = top + n * RH + 16;
      this.size(W, H);
      const X = (t) => left + t * scale;
      const axis = this.k('axis', () => el('g', { class: 'g-axis' }, this.svg));
      axis.innerHTML = '';
      const every = maxT <= 20 ? 1 : maxT <= 40 ? 2 : 5;
      for (let t = 0; t <= maxT; t += every) {
        el('line', { x1: X(t), x2: X(t), y1: top - 10, y2: H - 8, class: 'g-grid' }, axis);
        const tx = el('text', { x: X(t), y: top - 16, 'text-anchor': 'middle', class: 'g-tick' }, axis);
        tx.textContent = t;
      }
      b.order.forEach((id, row) => {
        const a = b.acts.find((x) => x.id === id);
        const g = this.k('act-' + id, () => {
          const g = el('g', { class: 'g-act' }, this.svg);
          el('rect', { class: 'g-bar', height: RH - 12, rx: 6, y: 6 }, g);
          el('text', { class: 'g-lbl', x: 10, y: RH / 2 + 1, 'dominant-baseline': 'central' }, g);
          return g;
        });
        g.setAttribute('class', `g-act is-${a.state}${focus.has(id) ? ' is-focus' : ''}`);
        g.style.transform = `translate(0px, ${top + row * RH}px)`;
        const r = g.querySelector('rect');
        r.setAttribute('x', X(a.s));
        r.setAttribute('width', Math.max(4, (a.f - a.s) * scale));
        g.querySelector('text').textContent = `${a.name}  ${a.s}–${a.f}`;
      });
      const line = this.k('lastf', () => {
        const g = el('g', { class: 'g-lastf' }, this.svg);
        el('line', {}, g);
        el('text', { 'text-anchor': 'start' }, g);
        return g;
      });
      if (b.lastF == null) line.style.opacity = '0';
      else {
        line.style.opacity = '1';
        line.style.transform = `translate(${X(b.lastF)}px, 0px)`;
        const ln = line.querySelector('line');
        ln.setAttribute('x1', 0);
        ln.setAttribute('x2', 0);
        ln.setAttribute('y1', top - 4);
        ln.setAttribute('y2', H - 6);
        const tx = line.querySelector('text');
        tx.setAttribute('x', 4);
        tx.setAttribute('y', H - 8);
        tx.textContent = `last finish ${b.lastF}`;
      }
      this.svg.appendChild(line);
    }

    // ---------- job sequencing: slots + cards ----------
    jobs(b, avail, focus) {
      const SW = 92;
      const SH = 60;
      const GAP = 10;
      const nSlots = b.slots.length;
      const perRow = Math.max(3, Math.floor((avail - 32) / (SW + GAP)));
      const W = Math.max(avail, 32 + Math.max(nSlots, Math.min(perRow, b.order.length)) * (SW + GAP));
      const slotY = 34;
      const listY = slotY + SH + 64;
      const rows = Math.ceil(b.order.length / perRow);
      const H = listY + rows * (SH + GAP) + 16;
      this.size(W, H);
      const head = this.k('head', () => el('g', {}, this.svg));
      head.innerHTML = '';
      const t1 = el('text', { x: 16, y: 20, class: 'g-cap' }, head);
      t1.textContent = 'Time slots (this row is the Gantt chart)';
      const t2 = el('text', { x: 16, y: listY - 14, class: 'g-cap' }, head);
      t2.textContent = 'Jobs (sorted by profit once sorting is done)';
      b.slots.forEach((name, i) => {
        const g = this.k('slot-' + i, () => {
          const g = el('g', { class: 'g-slot' }, this.svg);
          el('rect', { width: SW, height: SH, rx: 10 }, g);
          el('text', { x: SW / 2, y: SH + 16, 'text-anchor': 'middle', class: 'g-tick' }, g);
          return g;
        });
        g.setAttribute('class', `g-slot${b.focusSlot === i + 1 ? ' is-focus' : ''}`);
        g.setAttribute('transform', `translate(${16 + i * (SW + GAP)},${slotY})`);
        g.querySelector('text').textContent = `slot ${i + 1} · ${i}–${i + 1}`;
      });
      let listIdx = 0;
      b.order.forEach((id) => {
        const j = b.jobs.find((x) => x.id === id);
        const idx = j.state === 'chosen' ? -1 : listIdx++; // waiting and rejected jobs close up the gaps
        const g = this.k('job-' + id, () => {
          const g = el('g', { class: 'g-job' }, this.svg);
          el('rect', { width: SW, height: SH, rx: 10 }, g);
          el('text', { x: SW / 2, y: 22, 'text-anchor': 'middle', class: 'g-jname' }, g);
          el('text', { x: SW / 2, y: 44, 'text-anchor': 'middle', class: 'g-jsub' }, g);
          return g;
        });
        g.setAttribute('class', `g-job is-${j.state}${focus.has(id) ? ' is-focus' : ''}`);
        let x;
        let y;
        if (j.state === 'chosen') {
          x = 16 + (j.slot - 1) * (SW + GAP);
          y = slotY;
        } else {
          x = 16 + (idx % perRow) * (SW + GAP);
          y = listY + Math.floor(idx / perRow) * (SH + GAP);
        }
        g.style.transform = `translate(${x}px, ${y}px)`;
        const ts = g.querySelectorAll('text');
        ts[0].textContent = j.name;
        ts[1].textContent = `p ${j.p} · d ${j.d}`;
        this.svg.appendChild(g);
      });
    }

    // ---------- fractional knapsack: items + bag ----------
    knap(b, avail, focus) {
      const RH = 46;
      const listW = Math.min(360, Math.max(260, avail - 190));
      const stacked = avail < listW + 190;
      const bagH = 260;
      const bagW = 120;
      const n = b.order.length;
      const listH = 30 + n * RH;
      const bagX = stacked ? 40 : listW + 50;
      const bagY = stacked ? listH + 40 : 40;
      const W = Math.max(avail, stacked ? listW + 32 : listW + 50 + bagW + 80);
      const H = Math.max(listH + 16, bagY + bagH + 40);
      this.size(W, H);
      const head = this.k('head', () => el('g', {}, this.svg));
      head.innerHTML = '';
      const c1 = el('text', { x: 16, y: 20, class: 'g-cap' }, head);
      c1.textContent = 'Items (value v, weight w, v/w)';
      const c2 = el('text', { x: bagX, y: bagY - 16, class: 'g-cap' }, head);
      c2.textContent = `Knapsack, capacity ${b.W}`;
      b.order.forEach((id, row) => {
        const it = b.items.find((x) => x.id === id);
        const g = this.k('item-' + id, () => {
          const g = el('g', { class: 'g-item' }, this.svg);
          el('rect', { width: listW - 16, height: RH - 8, rx: 10 }, g);
          el('text', { x: 14, y: (RH - 8) / 2, 'dominant-baseline': 'central', class: 'g-jname' }, g);
          el('text', { x: 70, y: (RH - 8) / 2, 'dominant-baseline': 'central', class: 'g-jsub' }, g);
          el('text', { x: listW - 30, y: (RH - 8) / 2, 'dominant-baseline': 'central', 'text-anchor': 'end', class: 'g-take' }, g);
          return g;
        });
        g.setAttribute('class', `g-item is-${it.state}${focus.has(id) ? ' is-focus' : ''}`);
        g.style.transform = `translate(16px, ${30 + row * RH}px)`;
        const ts = g.querySelectorAll('text');
        ts[0].textContent = `item ${it.name}`;
        ts[1].textContent = `v ${it.v} · w ${it.w} · v/w ${fmt(it.ratio)}`;
        ts[2].textContent = it.state === 'full' ? 'all' : it.state === 'part' ? it.xText || fmt(it.x) : it.state === 'skipped' ? 'none' : '';
      });
      const bag = this.k('bag', () => {
        const g = el('g', { class: 'g-bag' }, this.svg);
        el('rect', { class: 'g-bagbox', width: bagW, height: bagH, rx: 12 }, g);
        el('text', { class: 'g-tick', 'text-anchor': 'middle' }, g);
        return g;
      });
      bag.setAttribute('transform', `translate(${bagX},${bagY})`);
      const used = b.W - b.rem;
      const lbl = bag.querySelector('text');
      lbl.setAttribute('x', bagW / 2);
      lbl.setAttribute('y', bagH + 18);
      lbl.textContent = `used ${fmt(used)} of ${b.W}`;
      let yAcc = bagH;
      for (const id of b.order) {
        const it = b.items.find((x) => x.id === id);
        const key = 'seg-' + id;
        if (!(it.x > 0)) continue;
        const h = ((it.x * it.w) / b.W) * bagH;
        const g = this.k(key, () => {
          const g = el('g', { class: 'g-seg' }, this.svg);
          el('rect', { x: 4, width: bagW - 8, rx: 6 }, g);
          el('text', { x: bagW / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'g-segt' }, g);
          return g;
        });
        g.setAttribute('class', `g-seg is-${it.state}`);
        g.setAttribute('transform', `translate(${bagX},${bagY})`);
        const r = g.querySelector('rect');
        r.setAttribute('y', yAcc - h + 2);
        r.setAttribute('height', Math.max(2, h - 4));
        const t = g.querySelector('text');
        t.setAttribute('y', yAcc - h / 2);
        t.textContent = h > 18 ? `item ${it.name}${it.state === 'part' ? ' (' + (it.xText || fmt(it.x)) + ')' : ''}` : '';
        yAcc -= h;
        this.svg.appendChild(g);
      }
    }
  }
  root.GBoard = GBoard;
})(window);
