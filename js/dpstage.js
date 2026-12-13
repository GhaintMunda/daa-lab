/* DAA Lab · DPBoard: draws DP tables (HTML tables that scroll sideways inside the board when wide).
   Steps with board.type 'dp' show tables; steps with roots (recursion trees) are drawn by the heap Stage. */
(function (root) {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  class DPBoard {
    constructor(host, opts = {}) {
      this.host = host;
      this.tbox = document.createElement('div');
      this.tbox.className = 'dpb';
      this.tbox.setAttribute('role', 'img');
      this.tbox.setAttribute('aria-label', opts.label || 'DP table');
      this.sbox = document.createElement('div');
      host.appendChild(this.tbox);
      host.appendChild(this.sbox);
      this.tree = null;
      this.opts = opts;
    }
    reset() {
      if (this.tree) this.tree.reset();
    }
    setSelected() {}
    show(step, o) {
      const b = step.board;
      if (b && b.type === 'dp') {
        this.sbox.hidden = true;
        this.tbox.hidden = false;
        let h = '';
        for (const t of b.tables) {
          h += `<div class="dpt-wrap"><p class="g-cap dpt-cap">${esc(t.label)}</p><div class="dpt-scroll"><table class="dpt"><thead><tr><th class="dpt-corner">${esc(t.corner || '')}</th>${t.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>`;
          t.cells.forEach((row, i) => {
            h += `<tr><th>${esc(t.rows[i])}</th>${row.map((v, j) => `<td class="${esc(t.cls[i][j] || '')}">${esc(v)}</td>`).join('')}</tr>`;
          });
          h += '</tbody></table></div></div>';
        }
        if (b.note) h += `<p class="dpt-note">${esc(b.note)}</p>`;
        this.tbox.innerHTML = h;
      } else {
        this.tbox.hidden = true;
        this.sbox.hidden = false;
        if (!this.tree) this.tree = new root.Stage(this.sbox, { label: 'Recursion tree', fit: true });
        this.tree.show(step, o);
      }
    }
  }
  root.DPBoard = DPBoard;
})(window);
