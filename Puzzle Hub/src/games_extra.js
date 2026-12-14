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
