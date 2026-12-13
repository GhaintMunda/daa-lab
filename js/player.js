/* DAA Lab · Player: steps through recorded snapshots slowly, with Predict mode questions. */
(function (root) {
  'use strict';

  const SPEEDS = { slow: 3600, normal: 2200, fast: 1100 };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /** Builds the lab markup (stage + narration + controls) into host and returns a Player. */
  function createLab(host, opts = {}) {
    const p = opts.prefix || 'lab';
    host.innerHTML = `
      <div class="lab">
        <div class="lab__stage">
          <div class="stage" id="${p}-stage"></div>
          <div class="why" id="${p}-why" role="status" aria-live="polite" hidden>
            <p class="why__row"><span class="why__tag">What is happening</span><span class="why__what" id="${p}-what"></span></p>
            <p class="why__row"><span class="why__tag why__tag--why">Why</span><span class="why__why" id="${p}-whytext"></span></p>
          </div>
          <ul class="legend" aria-label="Colour key">
            ${
              opts.legend ||
              `<li><span class="sw sw--min"></span>H.min</li>
            <li><span class="sw sw--focus"></span>acting now</li>
            <li><span class="sw sw--link"></span>linked or cut</li>
            <li><span class="sw sw--mark"></span>marked</li>
            ${opts.pick ? '<li><span class="sw sw--sel"></span>selected</li>' : ''}`
            }
          </ul>
        </div>
        <section class="narr" aria-live="polite" aria-labelledby="${p}-phase">
          <div class="narr__top">
            <p class="narr__phase" id="${p}-phase"></p>
            <p class="narr__count" id="${p}-count"></p>
          </div>
          <div class="narr__bar"><span id="${p}-bar"></span></div>
          <p class="narr__fb" id="${p}-fb" hidden></p>
          <p class="narr__msg" id="${p}-msg"></p>
          <div class="quiz" id="${p}-quiz" hidden></div>
          <div class="atable" id="${p}-A" hidden></div>
          <dl class="stats" id="${p}-stats"></dl>
          <p class="narr__lim" id="${p}-lim" hidden></p>
          <div class="ctrl" role="group" aria-label="Step controls">
            <button class="k-btn k-btn--ghost ib" type="button" id="${p}-restart" aria-label="Restart">⟲</button>
            <button class="k-btn k-btn--ghost ib" type="button" id="${p}-prev" aria-label="Previous step">←</button>
            <button class="k-btn" type="button" id="${p}-play">Play</button>
            <button class="k-btn k-btn--ghost" type="button" id="${p}-next">Next →</button>
          </div>
          <div class="ctrl2">
            <label class="sel"><span>Speed</span>
              <select class="k-input" id="${p}-speed">
                <option value="slow" selected>Slow</option><option value="normal">Normal</option><option value="fast">Fast</option>
              </select>
            </label>
            <label class="tog"${opts.predict === false ? ' hidden' : ''}><input type="checkbox" id="${p}-predict"><span>Predict mode</span></label>
            <span class="score" id="${p}-score" hidden></span>
          </div>
          <details class="log"><summary>All steps so far</summary><ol id="${p}-log"></ol></details>
        </section>
      </div>`;
    const $ = (id) => host.querySelector('#' + p + '-' + id);
    const StageClass = opts.StageClass || root.Stage;
    const stage = new StageClass($('stage'), { onPick: opts.pick || null, label: opts.label });
    return new Player($, stage, opts);
  }

  class Player {
    constructor($, stage, opts) {
      this.$ = $;
      this.stage = stage;
      this.opts = opts;
      this.steps = [];
      this.i = 0;
      this.answered = new Map();
      this.timer = 0;
      this.playing = false;
      this.pendingQuiz = -1;
      $('prev').addEventListener('click', () => this.prev());
      $('next').addEventListener('click', () => this.next());
      $('restart').addEventListener('click', () => this.restart());
      $('play').addEventListener('click', () => (this.playing ? this.pause() : this.play()));
      $('speed').addEventListener('change', () => {
        if (this.playing) {
          this.pause();
          this.play();
        }
      });
      $('predict').addEventListener('change', () => {
        this.renderScore();
        if (!$('predict').checked) this.hideQuiz();
      });
      this.$('stage').parentElement.parentElement.addEventListener('keydown', (e) => {
        if (e.target.closest('input,select,textarea')) return;
        if (e.key === 'ArrowRight') this.next();
        else if (e.key === 'ArrowLeft') this.prev();
      });
    }

    get predict() {
      return this.$('predict').checked;
    }
    set predict(v) {
      this.$('predict').checked = !!v;
    }

    load(steps, o = {}) {
      this.pause();
      this.steps = steps;
      this.answered = new Map();
      this.pendingQuiz = -1;
      this.hideQuiz();
      this.$('fb').hidden = true;
      if (o.keepPositions !== true) this.stage.reset();
      this.go(0, { animate: o.animate !== false });
      this.renderScore();
      if (o.autoplay) this.play();
    }

    restart() {
      this.pause();
      this.stage.reset();
      this.answered = new Map();
      this.renderScore();
      this.hideQuiz();
      this.$('fb').hidden = true;
      this.go(0, { animate: false });
    }

    go(i, o = {}) {
      if (!this.steps.length) return;
      this.i = Math.max(0, Math.min(this.steps.length - 1, i));
      const s = this.steps[this.i];
      this.stage.show(s, { animate: o.animate !== false });
      const $ = this.$;
      $('phase').textContent = s.phase || '';
      $('count').textContent = `Step ${this.i + 1} of ${this.steps.length}`;
      $('bar').style.width = `${((this.i + 1) / this.steps.length) * 100}%`;
      $('msg').textContent = s.msg;
      if (!o.keepFeedback) $('fb').hidden = true;
      const A = $('A');
      if (s.A) {
        const n = Math.max(s.A.length, 1);
        let h = '<span class="atable__lbl">Table A[degree]</span><div class="atable__row">';
        for (let d = 0; d < n; d++) {
          const v = s.A[d];
          h += `<span class="acell${v != null ? ' is-full' : ''}"><b>A[${d}]</b>${v != null ? esc(v) : '–'}</span>`;
        }
        A.innerHTML = h + '</div>';
        A.hidden = false;
      } else if (s.table) {
        // a small labelled table, e.g. Huffman codes
        let h = `<span class="atable__lbl">${esc(s.table.label)}</span><div class="atable__row">`;
        for (const [k, v] of s.table.cells) h += `<span class="acell is-full"><b>${esc(k)}</b>${esc(v)}</span>`;
        A.innerHTML = h + '</div>';
        A.hidden = false;
      } else A.hidden = true;
      const st = s.stats;
      if (Array.isArray(st)) $('stats').innerHTML = st.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
      else
        $('stats').innerHTML = st
          ? `<div><dt>nodes n</dt><dd>${st.n}</dd></div><div><dt>trees t(H)</dt><dd>${st.t}</dd></div><div><dt>marked m(H)</dt><dd>${st.m}</dd></div><div><dt>Φ = t + 2m</dt><dd>${st.phi}</dd></div>`
          : '';
      // step popup under the stage: what is being done and why
      const why = $('why');
      if (s.what || s.why) {
        $('what').textContent = s.what || '';
        $('whytext').textContent = s.why || '';
        $('whytext').parentElement.hidden = !s.why;
        why.hidden = false;
        why.classList.remove('is-pop');
        void why.offsetWidth; // restart the pop-in
        why.classList.add('is-pop');
      } else why.hidden = true;
      $('lim').textContent = s.limits || '';
      $('lim').hidden = !s.limits;
      const log = $('log');
      log.innerHTML = this.steps
        .slice(0, this.i + 1)
        .map((x, k) => `<li><button type="button" data-k="${k}">${esc(x.phase ? x.phase + ': ' : '')}${esc(x.msg)}</button></li>`)
        .join('');
      log.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.go(+b.dataset.k)));
      $('prev').disabled = this.i === 0;
      $('next').textContent = this.i >= this.steps.length - 1 ? 'Done' : 'Next →';
      if (this.i >= this.steps.length - 1) {
        this.pause();
        if (this.opts.onDone) this.opts.onDone(this.score());
      }
      if (this.opts.onStep) this.opts.onStep(this.i, s);
    }

    next() {
      if (this.pendingQuiz >= 0) return;
      if (this.i >= this.steps.length - 1) return;
      const k = this.i + 1;
      const s = this.steps[k];
      if (this.predict && s.quiz && !this.answered.has(k)) {
        this.pause();
        this.askQuiz(k);
        return;
      }
      this.go(k);
    }

    prev() {
      if (this.pendingQuiz >= 0) this.hideQuiz();
      this.pause();
      this.go(this.i - 1, { animate: true });
    }

    play() {
      if (this.i >= this.steps.length - 1) this.go(0, { animate: false });
      this.playing = true;
      this.$('play').textContent = 'Pause';
      const tick = () => {
        if (!this.playing) return;
        this.next();
        if (this.pendingQuiz >= 0 || this.i >= this.steps.length - 1) return this.pause();
        this.timer = setTimeout(tick, SPEEDS[this.$('speed').value] || SPEEDS.slow);
      };
      this.timer = setTimeout(tick, Math.min(900, SPEEDS[this.$('speed').value]));
    }

    pause() {
      this.playing = false;
      clearTimeout(this.timer);
      this.$('play').textContent = 'Play';
    }

    askQuiz(k) {
      const q = this.steps[k].quiz;
      this.pendingQuiz = k;
      const box = this.$('quiz');
      box.innerHTML = `<p class="quiz__q"><span class="quiz__tag">Predict</span>${esc(q.q)}</p><div class="quiz__opts">${q.opts
        .map((o, j) => `<button class="k-btn k-btn--ghost" type="button" data-j="${j}">${esc(o)}</button>`)
        .join('')}</div>`;
      box.hidden = false;
      box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.answer(+b.dataset.j)));
      this.$('next').disabled = true;
      const first = box.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }

    answer(j) {
      const k = this.pendingQuiz;
      if (k < 0) return;
      const q = this.steps[k].quiz;
      const ok = j === q.a;
      this.answered.set(k, ok);
      this.hideQuiz();
      this.go(k, { keepFeedback: true });
      const fb = this.$('fb');
      fb.className = 'narr__fb ' + (ok ? 'is-ok' : 'is-no');
      fb.textContent = ok ? `Right: ${q.opts[q.a]}.` : `Not quite. You chose "${q.opts[j]}". The answer is "${q.opts[q.a]}".`;
      fb.hidden = false;
      this.renderScore();
    }

    hideQuiz() {
      this.pendingQuiz = -1;
      this.$('quiz').hidden = true;
      this.$('quiz').innerHTML = '';
      this.$('next').disabled = false;
    }

    score() {
      let right = 0;
      for (const v of this.answered.values()) if (v) right++;
      return { right, asked: this.answered.size, total: this.steps.filter((s) => s.quiz).length, predict: this.predict };
    }

    renderScore() {
      const el = this.$('score');
      if (!this.predict) {
        el.hidden = true;
        return;
      }
      const s = this.score();
      el.textContent = `${s.right} / ${s.asked} right`;
      el.hidden = false;
    }
  }

  root.createLab = createLab;
})(window);
