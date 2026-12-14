/* ===== Word Search, Fill-In, and the three daily quizzes ===== */

/* ---------- Word Search ---------- */
(() => {
  const N = 12, COUNT = 12;
  const THEMES = DATA.extra.themes;
  const FREQ = 'EEEEEEEEEEEETTTTTTTTTAAAAAAAAOOOOOOOIIIIIIINNNNNNNSSSSSSRRRRRRHHHHHLLLLDDDDCCCUUUMMMWWFFGGYYPPBVK';
  const DIRS = [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]];
  function make(idx) {
    const cyc = Math.floor(idx / THEMES.length);
    const order = shuffle(THEMES.map((_, i) => i), rng(hashStr('ws-order-' + cyc)));
    const [title, words] = THEMES[order[idx % THEMES.length]];
    const r = rng(hashStr('ws-' + idx));
    for (let attempt = 0; attempt < 40; attempt++) {
      const grid = Array(N * N).fill('');
      const pick = shuffle(words.filter(w => w.length <= N), r).slice(0, COUNT + 6).sort((a, b) => b.length - a.length);
      const placed = [];
      for (const w of pick) {
        if (placed.length >= COUNT) break;
        let ok = false;
        for (let t = 0; t < 200 && !ok; t++) {
          const [dx, dy] = DIRS[Math.floor(r() * (attempt < 20 ? 8 : 4))];
          const x = Math.floor(r() * N), y = Math.floor(r() * N);
          const ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
          if (ex < 0 || ey < 0 || ex >= N || ey >= N) continue;
          let fits = true;
          for (let i = 0; i < w.length; i++) { const c = grid[(y + dy * i) * N + x + dx * i]; if (c && c !== w[i]) { fits = false; break; } }
          if (!fits) continue;
          for (let i = 0; i < w.length; i++) grid[(y + dy * i) * N + x + dx * i] = w[i];
          placed.push({ w, x, y, dx, dy }); ok = true;
        }
      }
      if (placed.length < COUNT) continue;
      for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = FREQ[Math.floor(r() * FREQ.length)];
      return { title, grid, words: placed };
    }
    return null;
  }
  const COLORS = ['#ff8fa3', '#7cc6fe', '#8ee3a6', '#ffd166', '#c3a6ff', '#7ee8e0', '#ffb07c', '#b8e986', '#f7a8e0', '#a0c4ff', '#ffe08a', '#9be7c4'];
  App.register('wordsearch', {
    name: 'Word Search', color: '#ec6f8e', icon: ICONS.wordsearch,
    tagline: 'A new themed grid every day. Find all twelve.',
    pool: null,
    isSolved: (i) => store.get('ws:' + i, {}).done === true,
    isStarted: (i) => (store.get('ws:' + i, {}).found || []).length > 0,
    help: `<p>Find the twelve hidden words. They all fit today's theme.</p>
      <p>Words can run <b>across, down, diagonally, and backwards</b>.</p>
      <p>Drag from the first letter to the last. You can also tap the first letter and then the last one.</p>`,
    stats() { modal('Statistics', statsView('wordsearch')); },
    render(root, idx) {
      const P = make(idx);
      const key = 'ws:' + idx;
      const st = store.get(key, { found: [], t0: 0, secs: 0, done: false });
      if (!st.t0) st.t0 = Date.now();
      const save = () => store.set(key, st);
      const gridEl = h('div', { class: 'ws-grid', style: { '--n': N } });
      const marks = h('div', { class: 'ws-marks' });
      const listEl = h('div', { class: 'ws-list' });
      const info = h('div', { class: 'ws-info' });
      const after = h('div', { class: 'ws-after' });
      const board = h('div', { class: 'ws-board' }, marks, gridEl);
      root.append(h('div', { class: 'ws-wrap' }, h('div', { class: 'ws-theme' }, h('span', {}, 'Theme'), h('b', {}, P.title)), info, board, listEl, after));
      P.grid.forEach((ch, i) => gridEl.appendChild(h('div', { class: 'ws-cell', 'data-i': i }, ch)));
      const cells = [...gridEl.children];
      function capsule(x1, y1, x2, y2, color, cls) {
        const cx = (x1 + x2 + 1) / 2 / N * 100, cy = (y1 + y2 + 1) / 2 / N * 100;
        const len = Math.hypot(x2 - x1, y2 - y1) + 0.86, ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        return h('i', { class: 'ws-cap ' + (cls || ''), style: { left: cx + '%', top: cy + '%', width: len / N * 100 + '%', height: 0.86 / N * 100 + '%', transform: `translate(-50%,-50%) rotate(${ang}deg)`, background: color } });
      }
      function draw() {
        marks.innerHTML = '';
        P.words.forEach((w, k) => {
          if (!st.found.includes(w.w)) return;
          marks.appendChild(capsule(w.x, w.y, w.x + w.dx * (w.w.length - 1), w.y + w.dy * (w.w.length - 1), COLORS[k % COLORS.length]));
        });
        listEl.innerHTML = '';
        P.words.map(w => w.w).sort().forEach(w => listEl.appendChild(h('span', { class: st.found.includes(w) ? 'found' : '' }, w)));
        info.textContent = `${st.found.length} of ${P.words.length} found`;
        if (st.done) {
          after.innerHTML = '';
          after.append(h('p', { class: 'ws-done' }, `All found in ${fmtTime(st.secs)}! 🎉`),
            h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Word Search ${App.curLabel}\n${P.title}: all 12 in ${fmtTime(st.secs)}`) }, 'Share'));
        }
      }
      // selecting: drag, or tap the two ends
      let a = null, tapStart = null, live = null;
      const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.classList.contains('ws-cell') ? +el.dataset.i : null; };
      function lineTo(i0, i1) {
        const x0 = i0 % N, y0 = Math.floor(i0 / N), x1 = i1 % N, y1 = Math.floor(i1 / N);
        let dx = x1 - x0, dy = y1 - y0;
        const len = Math.max(Math.abs(dx), Math.abs(dy));
        if (!len) return [i0];
        // snap to the nearest of the eight directions
        const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        const sx = Math.round(Math.cos(ang)), sy = Math.round(Math.sin(ang));
        const out = [];
        for (let k = 0; k <= len; k++) { const x = x0 + sx * k, y = y0 + sy * k; if (x < 0 || y < 0 || x >= N || y >= N) break; out.push(y * N + x); }
        return out;
      }
      function showLive(path) {
        if (live) live.remove(); live = null;
        if (!path || path.length < 1) return;
        const s = path[0], e = path[path.length - 1];
        live = capsule(s % N, Math.floor(s / N), e % N, Math.floor(e / N), 'var(--accent)', 'live');
        marks.appendChild(live);
      }
      function tryPath(path) {
        if (!path || path.length < 2) return false;
        const word = path.map(i => P.grid[i]).join('');
        const rev = [...word].reverse().join('');
        const hit = P.words.find(w => !st.found.includes(w.w) && (w.w === word || w.w === rev) &&
          (() => { const s = w.y * N + w.x, e = (w.y + w.dy * (w.w.length - 1)) * N + w.x + w.dx * (w.w.length - 1); return (path[0] === s && path[path.length - 1] === e) || (path[0] === e && path[path.length - 1] === s); })());
        if (!hit) return false;
        st.found.push(hit.w); vibrate(25);
        if (st.found.length === P.words.length) { st.done = true; st.secs = Math.round((Date.now() - st.t0) / 1000); statsRecord('wordsearch', idx, true); App.later(() => celebrate(root), 250); }
        save(); draw();
        return true;
      }
      gridEl.addEventListener('pointerdown', (e) => {
        if (st.done) return;
        const i = cellAt(e); if (i == null) return;
        e.preventDefault();
        a = i; showLive([i]);
        gridEl.setPointerCapture && gridEl.setPointerCapture(e.pointerId);
      });
      gridEl.addEventListener('pointermove', (e) => { if (a == null) return; const i = cellAt(e); if (i != null) showLive(lineTo(a, i)); });
      const up = (e) => {
        if (a == null) return;
        const i = cellAt(e); const start = a; a = null;
        if (i == null || i === start) {
          if (tapStart != null && tapStart !== start) { const ok = tryPath(lineTo(tapStart, start)); tapStart = null; showLive(null); if (!ok) toast('Not one of the words'); return; }
          tapStart = start; cells.forEach(c => c.classList.remove('tap')); cells[start].classList.add('tap'); showLive([start]); return;
        }
        tapStart = null; cells.forEach(c => c.classList.remove('tap'));
        const path = lineTo(start, i); showLive(null);
        if (!tryPath(path) && path.length > 2) { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
      };
      gridEl.addEventListener('pointerup', up);
      gridEl.addEventListener('pointercancel', () => { a = null; showLive(null); });
      draw();
    }
  });
})();

/* ---------- Fill-In: every word is given; work out where each one goes ---------- */
(() => {
  const PUZ = DATA.extra.fillins.map(p => p.map(s => { const [w, x, y, d] = s.split(','); return { w: w.toUpperCase(), x: +x, y: +y, d }; }));
  App.register('fillin', {
    name: 'Fill-In', color: '#2f8f9d', icon: ICONS.fillin,
    tagline: 'All the answers are given. Fit them into the grid.',
    pool: null,
    isSolved: (i) => store.get('fi:' + i, {}).done === true,
    isStarted: (i) => Object.keys(store.get('fi:' + i, {}).at || {}).length > 1,
    help: `<p>Every word in the grid is listed below it. Your job is to work out where each one goes.</p>
      <p>Tap a spot in the grid to select it (tap again to switch between across and down), then tap a word of the right length to put it there. Tap the word again to take it back out.</p>
      <p>Letters that clash where two words cross turn red. One word is placed for you to get started.</p>`,
    stats() { modal('Statistics', statsView('fillin')); },
    render(root, idx) {
      const S = PUZ[idx % PUZ.length];
      const W = Math.max(...S.map(s => s.x + (s.d === 'a' ? s.w.length : 1)));
      const H = Math.max(...S.map(s => s.y + (s.d === 'd' ? s.w.length : 1)));
      const cellsOf = (s) => Array.from({ length: s.w.length }, (_, k) => (s.y + (s.d === 'd' ? k : 0)) * W + s.x + (s.d === 'a' ? k : 0));
      const SC = S.map(cellsOf);
      const starter = S.reduce((b, s, i) => s.w.length > S[b].w.length ? i : b, 0);
      const key = 'fi:' + idx;
      const st = store.get(key, null) || { at: { [starter]: starter }, done: false, hints: 0 };   // slot -> word index
      const save = () => store.set(key, st);
      let sel = -1;
      const used = new Set(); for (const k in st.at) used.add(st.at[k]);
      const gridEl = h('div', { class: 'fi-grid', style: { '--w': W, '--h': H } });
      const words = h('div', { class: 'fi-words' });
      const after = h('div', { class: 'fi-after' });
      const tip = h('p', { class: 'fi-tip' });
      root.append(h('div', { class: 'fi-wrap' }, gridEl, tip, words, h('div', { class: 'fi-btns' }, h('button', { class: 'btn small', onclick: hint }, 'Hint'), h('button', { class: 'btn small', onclick: () => { st.at = { [starter]: starter }; st.done = false; save(); sel = -1; draw(); } }, 'Clear')), after));
      function letters() {
        const L = {}, clash = new Set();
        for (const k in st.at) {
          const w = S[st.at[k]].w;
          SC[k].forEach((c, j) => { if (L[c] && L[c] !== w[j]) clash.add(c); else L[c] = w[j]; });
        }
        return { L, clash };
      }
      function draw() {
        const { L, clash } = letters();
        const on = new Set(sel >= 0 ? SC[sel] : []);
        const all = new Set(SC.flat());
        gridEl.innerHTML = '';
        for (let i = 0; i < W * H; i++) {
          if (!all.has(i)) { gridEl.appendChild(h('div', { class: 'fi-cell off' })); continue; }
          const c = h('div', { class: 'fi-cell' + (on.has(i) ? ' sel' : '') + (clash.has(i) ? ' clash' : '') + (st.done ? ' done' : '') }, L[i] || '');
          c.addEventListener('click', () => pick(i));
          gridEl.appendChild(c);
        }
        const groups = {};
        S.forEach((s, i) => { (groups[s.w.length] = groups[s.w.length] || []).push(i); });
        words.innerHTML = '';
        const need = sel >= 0 ? S[sel].w.length : 0;
        Object.keys(groups).sort((a, b) => a - b).forEach(len => {
          words.appendChild(h('div', { class: 'fi-group' }, h('div', { class: 'fi-glabel' }, len + ' letters'),
            h('div', { class: 'fi-chips' }, ...groups[len].map(wi => S[wi].w).map((w, j) => {
              const wi = groups[len].slice().sort((p, q) => S[p].w < S[q].w ? -1 : 1)[j];
              const word = S[wi].w;
              const isUsed = used.has(wi);
              const inSel = sel >= 0 && st.at[sel] === wi;
              return h('button', { class: 'fi-chip' + (isUsed ? ' used' : '') + (inSel ? ' insel' : ''), disabled: st.done || wi === starter || (need && +len !== need && !inSel) || (!need && !isUsed), onclick: () => place(wi) }, word);
            }))));
        });
        tip.textContent = st.done ? '' : sel >= 0 ? `Pick a ${S[sel].w.length}-letter word for the highlighted spot.` : 'Tap a spot in the grid to choose where a word goes.';
        if (st.done) {
          after.innerHTML = '';
          after.append(h('p', { class: 'fi-donemsg' }, st.hints ? `Solved with ${st.hints} hint${st.hints > 1 ? 's' : ''}! 🎉` : 'Solved! 🎉'),
            h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Fill-In ${App.curLabel}\n✅ ${S.length} words${st.hints ? ` · ${st.hints} hint${st.hints > 1 ? 's' : ''}` : ''}`) }, 'Share'));
        }
      }
      function pick(i) {
        if (st.done) return;
        const slots = SC.map((c, k) => c.includes(i) ? k : -1).filter(k => k >= 0);
        if (!slots.length) return;
        sel = slots.includes(sel) && slots.length > 1 ? slots[(slots.indexOf(sel) + 1) % slots.length] : slots.includes(sel) ? sel : slots[0];
        if (sel === starter && slots.length > 1) sel = slots.find(k => k !== starter);
        if (sel === starter) { toast('That word was placed for you'); sel = -1; }
        draw();
      }
      function place(wi) {
        if (sel < 0) {           // tapping a used word with nothing selected: take it out
          for (const k in st.at) if (st.at[k] === wi && +k !== starter) { delete st.at[k]; used.delete(wi); }
          save(); draw(); return;
        }
        if (st.at[sel] === wi) { delete st.at[sel]; used.delete(wi); save(); draw(); return; }
        for (const k in st.at) if (st.at[k] === wi) delete st.at[k];
        if (st.at[sel] != null) used.delete(st.at[sel]);
        st.at[sel] = wi; used.add(wi);
        sel = -1;
        check(); save(); draw();
      }
      function check() {
        if (Object.keys(st.at).length !== S.length) return;
        if (letters().clash.size) return;
        st.done = true; statsRecord('fillin', idx, true);
        App.later(() => celebrate(root), 200);
      }
      function hint() {
        if (st.done) return;
        const k = S.findIndex((s, i) => st.at[i] !== i);
        if (k < 0) return;
        for (const s in st.at) if (st.at[s] === k || +s === k) { used.delete(st.at[s]); delete st.at[s]; }
        st.at[k] = k; used.add(k); st.hints = (st.hints || 0) + 1; sel = -1;
        check(); save(); draw();
      }
      draw();
    }
  });
})();

/* ---------- daily quizzes ---------- */
function makeQuiz(def) {
  App.register(def.id, {
    name: def.name, color: def.color, icon: def.icon, tagline: def.tagline, pool: null, help: def.help,
    isSolved: (i) => (store.get(def.id + ':' + i, {}).ans || []).length >= 10,
    isStarted: (i) => (store.get(def.id + ':' + i, {}).ans || []).length > 0,
    stats() { modal('Statistics', statsView(def.id, [10, 9, 8, 7, 6, 5, '0-4'])); },
    render(root, idx) {
      const Q = def.gen(rng(hashStr(def.id + '-' + idx)), idx);
      const key = def.id + ':' + idx;
      const st = store.get(key, { ans: [] });
      const save = () => store.set(key, st);
      const wrap = h('div', { class: 'qz-wrap' });
      root.appendChild(wrap);
      let shown = false;
      function draw() {
        wrap.innerHTML = ''; App.setKeyHandler(null);
        const i = st.ans.length;
        const dots = h('div', { class: 'qz-dots' }, ...Q.map((_, k) => h('i', { class: k < i ? (st.ans[k] === Q[k].answer ? 'ok' : 'no') : k === i ? 'now' : '' })));
        if (i >= Q.length && !shown) return done(dots);
        const k = shown ? i - 1 : i, q = Q[k];
        const opts = h('div', { class: 'qz-opts' + (q.options.length === 2 ? ' two' : '') }, ...q.options.map((o, j) => {
          const cls = shown ? (j === q.answer ? ' right' : j === st.ans[k] ? ' wrong' : ' dim') : '';
          return h('button', { class: 'qz-opt' + cls, disabled: shown, onclick: () => answer(j) }, h('span', { class: 'qz-key' }, 'ABCD'[j]), h('span', { class: 'qz-ot' }, o), q.sub && shown ? h('small', {}, q.sub[j]) : null);
        }));
        wrap.append(dots, h('div', { class: 'qz-card' + (shown ? '' : ' in') },
          h('div', { class: 'qz-num' }, `Question ${k + 1} of ${Q.length}`),
          q.big ? h('div', { class: 'qz-big' }, q.big) : null,
          h('div', { class: 'qz-q' }, q.q), opts,
          shown ? h('div', { class: 'qz-fb ' + (st.ans[k] === q.answer ? 'ok' : 'no') }, st.ans[k] === q.answer ? 'Correct! ' : 'Not quite. ', q.note || '') : null,
          shown ? h('button', { class: 'btn primary qz-next', onclick: next }, k + 1 >= Q.length ? 'See results' : 'Next') : null));
        App.setKeyHandler((e) => {
          if (shown && (e.key === 'Enter' || e.key === ' ')) next();
          else if (!shown) { const j = 'abcd'.indexOf(e.key.toLowerCase()); const n = +e.key; if (j >= 0 && j < q.options.length) answer(j); else if (n >= 1 && n <= q.options.length) answer(n - 1); }
        });
      }
      function answer(j) {
        if (shown) return;
        st.ans.push(j); save(); shown = true;
        vibrate(st.ans[st.ans.length - 1] === Q[st.ans.length - 1].answer ? 20 : [40, 40, 40]);
        if (st.ans.length >= Q.length) {
          const score = st.ans.filter((a, k) => a === Q[k].answer).length;
          statsRecord(def.id, idx, score >= 5, score >= 5 ? (score >= 10 ? 10 : score) : '0-4');
        }
        draw();
      }
      function next() { shown = false; draw(); }
      function done(dots) {
        const score = st.ans.filter((a, k) => a === Q[k].answer).length;
        const msg = score === 10 ? 'Perfect score!' : score >= 8 ? 'Excellent!' : score >= 6 ? 'Nice work!' : score >= 4 ? 'Not bad!' : 'Tough one today.';
        wrap.append(dots, h('div', { class: 'qz-card qz-end' },
          h('div', { class: 'qz-score' }, String(score), h('small', {}, ' / 10')), h('div', { class: 'qz-msg' }, msg),
          h('div', { class: 'qz-review' }, ...Q.map((q, k) => h('div', { class: 'qz-row ' + (st.ans[k] === q.answer ? 'ok' : 'no') },
            h('span', {}, st.ans[k] === q.answer ? '✓' : '✗'), h('div', {}, h('div', { class: 'qz-rq' }, q.short || q.q), h('b', {}, q.options[q.answer]))))),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · ${def.name} ${App.curLabel}\n${st.ans.map((a, k) => a === Q[k].answer ? '🟩' : '🟥').join('')} ${score}/10`) }, 'Share')));
        if (score >= 8 && !st.cele) { st.cele = 1; save(); App.later(() => celebrate(root), 250); }
      }
      draw();
    }
  });
}
(() => {
  const C = DATA.extra.countries;
  const withCap = C.filter(c => c.cap);
  const fmtN = (n) => n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : Math.round(n / 1000) + ' thousand';
  const choose = (r, arr, n, not) => shuffle(arr.filter(x => !not.includes(x)), r).slice(0, n);
  function opts(r, right, pool) { const o = shuffle([right, ...choose(r, pool, 3, [right])], r); return { options: o, answer: o.indexOf(right) }; }

  makeQuiz({
    id: 'capitals', name: 'Capital Quiz', color: '#d9822b', icon: ICONS.capitals,
    tagline: 'Ten capital city questions. Starts easy, ends hard.',
    help: `<p>Ten multiple-choice questions about the world's capital cities. Some ask for a country's capital, some ask which country a capital belongs to.</p><p>Questions start with big, well-known countries and get harder. Tap an answer (or press A–D).</p>`,
    gen(r) {
      const tiers = [withCap.slice(0, 50), withCap.slice(0, 100), withCap];
      const picked = [];
      for (let k = 0; k < 10; k++) {
        const pool = tiers[k < 4 ? 0 : k < 8 ? 1 : 2].filter(c => !picked.includes(c));
        picked.push(pool[Math.floor(r() * pool.length)]);
      }
      return picked.map((c, k) => {
        const same = withCap.filter(x => x.ct === c.ct && x !== c);
        const pool = same.length >= 3 ? same : withCap.filter(x => x !== c);
        if (k % 3 === 2) {
          const o = opts(r, c.n, pool.map(x => x.n));
          return Object.assign(o, { q: `${c.cap} is the capital of which country?`, short: c.cap, note: `${c.cap} is the capital of ${c.n}.` });
        }
        const o = opts(r, c.cap, pool.map(x => x.cap));
        return Object.assign(o, { q: `What is the capital of ${c.n}?`, short: c.n, note: `The capital of ${c.n} is ${c.cap}.` });
      });
    }
  });

  makeQuiz({
    id: 'moreless', name: 'More or Less', color: '#5b8def', icon: ICONS.moreless,
    tagline: 'Which country has more people? Which is bigger?',
    help: `<p>Ten head-to-head questions. Each one shows two countries: pick the one with <b>more people</b> or the <b>bigger area</b>, whichever the question asks.</p><p>After you answer you'll see the real numbers. Populations are recent estimates.</p>`,
    gen(r) {
      const known = C.filter(c => c.pop >= 1.5e6 && c.area >= 5000);
      const out = [];
      while (out.length < 10) {
        const area = out.length % 3 === 1;
        const val = (c) => area ? c.area : c.pop;
        const a = known[Math.floor(r() * known.length)], b = known[Math.floor(r() * known.length)];
        if (a === b || out.some(q => q.pair.includes(a.n) || q.pair.includes(b.n))) continue;
        const ratio = Math.max(val(a), val(b)) / Math.min(val(a), val(b));
        const want = out.length < 4 ? [2.5, 30] : out.length < 8 ? [1.6, 6] : [1.3, 2.2];
        if (ratio < want[0] || ratio > want[1]) continue;
        const right = val(a) > val(b) ? 0 : 1;
        const show = (c) => area ? Math.round(c.area).toLocaleString() + ' km²' : fmtN(c.pop) + ' people';
        out.push({ pair: [a.n, b.n], q: area ? 'Which country is bigger (land area)?' : 'Which country has more people?', short: `${a.n} vs ${b.n}` + (area ? ' (area)' : ' (people)'),
          options: [a.n, b.n], answer: right, sub: [show(a), show(b)], note: `${a.n}: ${show(a)} · ${b.n}: ${show(b)}` });
      }
      return out;
    }
  });

  const E = DATA.extra.elements.map(([sym, name], i) => ({ sym, name, z: i + 1 }));
  const FAMOUS = new Set(['Au', 'Ag', 'Hg', 'Pb', 'Pt', 'U', 'Pu', 'Rn', 'W', 'Sn', 'I', 'Ra', 'Xe', 'Kr', 'Ti', 'Ni', 'Zn', 'Cu', 'Fe', 'Co']);
  const pool = E.filter(e => e.z <= 38 || FAMOUS.has(e.sym));
  makeQuiz({
    id: 'periodic', name: 'Element Quiz', color: '#14a37f', icon: ICONS.periodic,
    tagline: 'Ten questions about the periodic table.',
    help: `<p>Ten questions about chemical elements: symbols, names and atomic numbers.</p><p>For example: which element has the symbol <b>Fe</b>? (Iron!) Tap an answer or press A–D.</p>`,
    gen(r) {
      const picked = shuffle(pool.slice(), r).slice(0, 10);
      return picked.map((e, k) => {
        const near = shuffle(pool.filter(x => x !== e), r);
        const kind = k % 4;
        if (kind === 0) { const o = opts(r, e.name, near.map(x => x.name)); return Object.assign(o, { big: e.sym, q: `Which element has the symbol ${e.sym}?`, short: `Symbol ${e.sym}`, note: `${e.sym} is ${e.name}, element number ${e.z}.` }); }
        if (kind === 1) {
          const similar = near.filter(x => x.sym[0] === e.sym[0] || x.name[0] === e.name[0]).concat(near);
          const o = opts(r, e.sym, [...new Set(similar.map(x => x.sym))].slice(0, 6));
          return Object.assign(o, { q: `What is the chemical symbol for ${e.name}?`, short: e.name, note: `${e.name}'s symbol is ${e.sym}.` });
        }
        if (kind === 2) { const o = opts(r, e.name, near.filter(x => Math.abs(x.z - e.z) <= 12).map(x => x.name).concat(near.map(x => x.name))); return Object.assign(o, { big: String(e.z), q: `Which element has atomic number ${e.z}?`, short: `Atomic number ${e.z}`, note: `Element ${e.z} is ${e.name} (${e.sym}).` }); }
        const other = near.find(x => Math.abs(x.z - e.z) >= 3);
        const two = shuffle([e, other], r), right = two[0].z > two[1].z ? 0 : 1;
        return { q: 'Which element has more protons (a higher atomic number)?', short: `${two[0].name} vs ${two[1].name}`, options: two.map(x => x.name), answer: right, sub: two.map(x => `#${x.z}`), note: `${two[0].name} is #${two[0].z}, ${two[1].name} is #${two[1].z}.` };
      });
    }
  });
})();
