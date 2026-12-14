/* ===== Pixel Logic: shade the grid from the number clues ===== */
(() => {
  const SIZES = [['small', '10×10', 10], ['large', '15×15', 15]];
  const runs = (line) => { const out = []; let c = 0; for (const v of line) { if (v === 1) c++; else if (c) { out.push(c); c = 0; } } if (c) out.push(c); return out.length ? out : [0]; };
  function lineSolve(cells, clue) {
    const n = cells.length, blocks = clue[0] === 0 ? [] : clue, memo = new Map();
    const rec = (k, pos) => {
      if (pos > n) pos = n;
      const key = k * 64 + pos; if (memo.has(key)) return memo.get(key);
      let res = null;
      if (k === blocks.length) {
        let m0 = 0, ok = true; for (let i = pos; i < n; i++) { if (cells[i] === 1) { ok = false; break; } m0 |= 1 << i; }
        res = ok ? [0, m0] : null;
      } else {
        const len = blocks[k]; let c1 = 0, c0 = 0, any = false;
        for (let s = pos; s + len <= n; s++) {
          if (s > pos && cells[s - 1] === 1) break;
          let fits = true; for (let i = s; i < s + len; i++) if (cells[i] === 0) { fits = false; break; }
          if (!fits) continue;
          if (s + len < n && cells[s + len] === 1) continue;
          const sub = rec(k + 1, s + len + 1);
          if (!sub) continue;
          any = true;
          let m0 = 0, m1 = 0;
          for (let i = pos; i < s; i++) m0 |= 1 << i;
          if (s + len < n) m0 |= 1 << (s + len);
          for (let i = s; i < s + len; i++) m1 |= 1 << i;
          c1 |= m1 | sub[0]; c0 |= m0 | sub[1];
        }
        res = any ? [c1, c0] : null;
      }
      memo.set(key, res); return res;
    };
    const r = rec(0, 0); if (!r) return null;
    return cells.map((v, i) => { const a = (r[0] >> i) & 1, b = (r[1] >> i) & 1; return a && !b ? 1 : b && !a ? 0 : v; });
  }
  function solveAll(N, rowsC, colsC, known) {
    const g = known.slice(); let changed = true;
    while (changed) {
      changed = false;
      for (let y = 0; y < N; y++) {
        const line = g.slice(y * N, y * N + N), out = lineSolve(line, rowsC[y]); if (!out) return null;
        out.forEach((v, x) => { if (g[y * N + x] !== v) { g[y * N + x] = v; changed = true; } });
      }
      for (let x = 0; x < N; x++) {
        const line = []; for (let y = 0; y < N; y++) line.push(g[y * N + x]);
        const out = lineSolve(line, colsC[x]); if (!out) return null;
        out.forEach((v, y) => { if (g[y * N + x] !== v) { g[y * N + x] = v; changed = true; } });
      }
    }
    return g;
  }
  function generate(seed, N) {
    const r = rng(seed);
    let best = null;
    for (let attempt = 0; attempt < 250; attempt++) {
      let g = new Array(N * N).fill(0);
      const dens = 0.5 + r() * 0.12;
      const sym = Math.floor(r() * 4); // 0 mirror left-right, 1 mirror top-bottom, 2 both, 3 rotational
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y * N + x] = r() < dens ? 1 : 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (sym === 0 && x >= Math.ceil(N / 2)) g[i] = g[y * N + (N - 1 - x)];
        if (sym === 1 && y >= Math.ceil(N / 2)) g[i] = g[(N - 1 - y) * N + x];
        if (sym === 2) { const xx = Math.min(x, N - 1 - x), yy = Math.min(y, N - 1 - y); g[i] = g[yy * N + xx]; }
        if (sym === 3 && (y > N - 1 - y || (y === N - 1 - y && x > N - 1 - x))) g[i] = g[(N - 1 - y) * N + (N - 1 - x)];
      }
      for (let it = 0; it < 2; it++) {
        const ng = g.slice();
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < N && xx >= 0 && xx < N) s += g[yy * N + xx]; }
          ng[y * N + x] = s >= 5 ? 1 : s <= 3 ? 0 : g[y * N + x];
        }
        g = ng;
      }
      const fill = g.reduce((a, b) => a + b, 0) / (N * N);
      if (fill < 0.35 || fill > 0.68) continue;
      const rowsC = [], colsC = [];
      for (let y = 0; y < N; y++) rowsC.push(runs(g.slice(y * N, y * N + N)));
      for (let x = 0; x < N; x++) { const col = []; for (let y = 0; y < N; y++) col.push(g[y * N + x]); colsC.push(runs(col)); }
      const res = solveAll(N, rowsC, colsC, new Array(N * N).fill(-1));
      if (res && res.every(v => v >= 0)) return { N, sol: g, rowsC, colsC, givens: [] };
      best = { N, sol: g, rowsC, colsC };
    }
    // no luck: reveal a few squares until the puzzle can be solved by logic
    const known = new Array(N * N).fill(-1), givens = [];
    for (let guard = 0; guard < N * N; guard++) {
      const res = solveAll(N, best.rowsC, best.colsC, known);
      const open = res.map((v, i) => v < 0 ? i : -1).filter(i => i >= 0);
      if (!open.length) break;
      const c = open[Math.floor(r() * open.length)]; known[c] = best.sol[c]; if (best.sol[c]) givens.push(c);
    }
    return Object.assign(best, { givens });
  }
  const cache = {};
  const puzzleFor = (day, sz) => { const k = day + sz; return cache[k] || (cache[k] = generate(hashStr('pixel' + day + sz), SIZES.find(s => s[0] === sz)[2])); };
  App.register('pixellogic', {
    name: 'Pixel Logic', color: '#16a34a', icon: ICONS.pixellogic,
    tagline: 'Use the number clues to reveal a hidden picture.',
    pool: null,
    isSolved: (d) => SIZES.some(([k]) => store.get(`px:${d}:${k}`, {}).done),
    isStarted: (d) => SIZES.some(([k]) => (store.get(`px:${d}:${k}`, {}).g || []).some(v => v === 1)),
    help: `<p>Shade squares to reveal a hidden picture.</p>
      <p>The numbers beside each row and above each column list the runs of shaded squares in that line, in order. "3 1" means a run of 3, then at least one gap, then a run of 1.</p>
      <p><b>Controls:</b> tap or drag to shade squares. Switch to <b>✕</b> to mark squares you know are empty. A clue fades once its line matches. Each puzzle can be solved with logic alone.</p>`,
    render(root, day) {
      let size = store.get('px:size', 'small');
      const tabs = h('div', { class: 'seg' });
      const area = h('div', { class: 'px-area' });
      root.append(h('div', { class: 'px-wrap' }, tabs, area));
      let cleanup = null;
      function drawTabs() { tabs.innerHTML = ''; SIZES.forEach(([k, label]) => tabs.appendChild(h('button', { class: 'seg-btn' + (k === size ? ' on' : '') + (store.get(`px:${day}:${k}`, {}).done ? ' done' : ''), onclick: () => { if (k === size) return; size = k; store.set('px:size', k); drawTabs(); mount(); } }, label))); }
      function mount() { if (cleanup) cleanup(); area.innerHTML = ''; cleanup = board(area, day, size, drawTabs); }
      drawTabs(); mount();
      return () => { if (cleanup) cleanup(); };
    }
  });
  function board(area, day, size, onDone) {
    const P = puzzleFor(day, size), N = P.N;
    const key = `px:${day}:${size}`;
    let st = store.get(key, null);
    if (!st || !st.g || st.g.length !== N * N) { st = { g: new Array(N * N).fill(-1), elapsed: 0, done: false }; P.givens.forEach(c => { st.g[c] = 1; }); }
    let tool = 'fill';
    const undo = [];
    const maxRow = Math.max(...P.rowsC.map(c => c.length)), maxCol = Math.max(...P.colsC.map(c => c.length));
    const timerEl = h('span', { class: 'px-timer' });
    const toolSeg = h('div', { class: 'seg small' });
    const drawTool = () => { toolSeg.innerHTML = ''; [['fill', '■ Shade'], ['x', '✕ Mark']].forEach(([k, l]) => toolSeg.appendChild(h('button', { class: 'seg-btn' + (tool === k ? ' on' : ''), onclick: () => { tool = k; drawTool(); } }, l))); };
    drawTool();
    const table = h('div', { class: 'px-table', style: { '--n': N, '--rc': maxRow, '--cc': maxCol } });
    const colClues = [], rowClues = [], cells = [];
    table.appendChild(h('div', { class: 'px-corner' }));
    for (let x = 0; x < N; x++) { const c = h('div', { class: 'px-cclue' + (x % 5 === 4 && x < N - 1 ? ' sep' : '') }, ...P.colsC[x].map(v => h('span', {}, String(v)))); colClues.push(c); table.appendChild(c); }
    for (let y = 0; y < N; y++) {
      const rc = h('div', { class: 'px-rclue' + (y % 5 === 4 && y < N - 1 ? ' sep' : '') }, ...P.rowsC[y].map(v => h('span', {}, String(v)))); rowClues.push(rc); table.appendChild(rc);
      for (let x = 0; x < N; x++) { const c = h('div', { class: 'px-cell' + (x % 5 === 4 && x < N - 1 ? ' sr' : '') + (y % 5 === 4 && y < N - 1 ? ' sb' : '') }); cells.push(c); table.appendChild(c); }
    }
    const after = h('div', { class: 'px-after' });
    area.append(h('div', { class: 'px-bar' }, timerEl, toolSeg, h('div', { class: 'px-tools' },
      h('button', { class: 'btn small', onclick: () => { const u = undo.pop(); if (u && !st.done) { st.g = u; save(); draw(); } } }, 'Undo'),
      h('button', { class: 'btn small', onclick: checkNow }, 'Check'))), h('div', { class: 'px-scroll' }, table), after);
    const save = () => store.set(key, st);
    function lineOf(kind, k) { const out = []; for (let i = 0; i < N; i++) out.push(kind === 'r' ? st.g[k * N + i] : st.g[i * N + k]); return out.map(v => v === 1 ? 1 : 0); }
    function draw() {
      cells.forEach((c, i) => { const v = st.g[i]; c.classList.toggle('on', v === 1); c.classList.toggle('x', v === 0); });
      for (let k = 0; k < N; k++) {
        rowClues[k].classList.toggle('ok', runs(lineOf('r', k)).join() === P.rowsC[k].join());
        colClues[k].classList.toggle('ok', runs(lineOf('c', k)).join() === P.colsC[k].join());
      }
      table.classList.toggle('solved', st.done);
      timerEl.textContent = fmtTime(st.elapsed);
    }
    function checkNow() {
      if (st.done) return;
      const wrong = st.g.map((v, i) => (v === 1 && !P.sol[i]) || (v === 0 && P.sol[i]) ? i : -1).filter(i => i >= 0);
      wrong.forEach(i => { cells[i].classList.add('wrong'); setTimeout(() => cells[i].classList.remove('wrong'), 1600); });
      toast(wrong.length ? `${wrong.length} square${wrong.length > 1 ? 's' : ''} wrong` : 'No mistakes so far!');
    }
    function checkWin() {
      if (P.sol.every((v, i) => (v === 1) === (st.g[i] === 1))) {
        st.done = true; save(); stop(); draw(); onDone && onDone();
        cells.forEach((c, i) => { c.style.animationDelay = ((Math.floor(i / N) + i % N) * 18) + 'ms'; c.classList.add('win'); });
        celebrate();
        after.innerHTML = '';
        after.append(h('p', { class: 'px-final' }, `Picture revealed in ${fmtTime(st.elapsed)}!`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Pixel Logic ${App.curLabel} (${N}×${N})\nSolved in ${fmtTime(st.elapsed)}`) }, 'Share'));
      }
    }
    const cellAt = (e) => { const r0 = cells[0].getBoundingClientRect(); const cw = r0.width + 1; const x = Math.floor((e.clientX - r0.left) / cw), y = Math.floor((e.clientY - r0.top) / cw); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1; };
    let start = -1, action = null, axis = null;
    table.addEventListener('pointerdown', (e) => {
      if (st.done) return;
      const i = cellAt(e); if (i < 0) return;
      e.preventDefault(); table.setPointerCapture && table.setPointerCapture(e.pointerId);
      undo.push(st.g.slice()); if (undo.length > 100) undo.shift();
      const v = st.g[i];
      action = tool === 'fill' ? (v === 1 ? -1 : 1) : (v === 0 ? -1 : 0);
      if (P.givens.includes(i)) action = null;
      start = i; axis = null;
      if (action !== null) { st.g[i] = action; draw(); }
    });
    table.addEventListener('pointermove', (e) => {
      if (start < 0 || action === null) return;
      const i = cellAt(e); if (i < 0) return;
      const sy = Math.floor(start / N), sx = start % N, y = Math.floor(i / N), x = i % N;
      if (!axis && (x !== sx || y !== sy)) axis = Math.abs(x - sx) >= Math.abs(y - sy) ? 'h' : 'v';
      if (!axis) return;
      const lo = axis === 'h' ? Math.min(sx, x) : Math.min(sy, y), hi = axis === 'h' ? Math.max(sx, x) : Math.max(sy, y);
      for (let k = lo; k <= hi; k++) { const c = axis === 'h' ? sy * N + k : k * N + sx; if (!P.givens.includes(c)) st.g[c] = action; }
      draw();
    });
    const end = () => { if (start < 0) return; start = -1; save(); checkWin(); };
    table.addEventListener('pointerup', end); table.addEventListener('pointercancel', end);
    let timer = setInterval(() => { if (st.done || document.hidden || openModalEl) return; st.elapsed++; timerEl.textContent = fmtTime(st.elapsed); if (st.elapsed % 5 === 0) save(); }, 1000);
    function stop() { clearInterval(timer); timer = null; }
    draw();
    if (st.done) { stop(); after.append(h('p', { class: 'px-final' }, `Picture revealed in ${fmtTime(st.elapsed)}!`)); }
    window.__pxDebug = { N, sol: P.sol, givens: P.givens };
    return () => { stop(); save(); };
  }
})();
