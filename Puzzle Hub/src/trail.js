/* ===== Trail: one path through every square, in number order ===== */
(() => {
  const SIZE_BY_DOW = [7, 6, 6, 6, 6, 6, 7];
  function countTrail(N, cps, limit, budget) {
    const n = N * N, final = cps[cps.length - 1];
    const order = new Map(cps.map((c, k) => [c, k]));
    const vis = new Uint8Array(n), path = [cps[0]];
    vis[cps[0]] = 1;
    let count = 0, nodes = 0, alt = null, solution = null;
    const ok = (cur) => {
      // every empty square must stay reachable, and only the final square may be a dead end
      const seen = new Uint8Array(n); const q = []; let reach = 0, empty = 0;
      for (let i = 0; i < n; i++) if (!vis[i]) empty++;
      for (const j of gridNeighbors(cur, N, N)) if (!vis[j] && !seen[j]) { seen[j] = 1; q.push(j); }
      while (q.length) { const u = q.pop(); reach++; for (const j of gridNeighbors(u, N, N)) if (!vis[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
      if (reach !== empty) return false;
      for (let u = 0; u < n; u++) {
        if (vis[u]) continue;
        let a = 0; for (const j of gridNeighbors(u, N, N)) if (!vis[j] || j === cur) a++;
        if (a === 0 || (a === 1 && u !== final)) return false;
      }
      return true;
    };
    const rec = (next) => {
      if (++nodes > budget) throw new Error('budget');
      const cur = path[path.length - 1];
      if (path.length === n) {
        if (cur === final) { count++; if (count === 1) solution = path.slice(); else alt = path.slice(); }
        return count >= limit;
      }
      if (cur === final || !ok(cur)) return false;
      for (const j of gridNeighbors(cur, N, N)) {
        if (vis[j]) continue;
        const k = order.get(j);
        if (k !== undefined && k !== next) continue;
        vis[j] = 1; path.push(j);
        const stop = rec(k !== undefined ? next + 1 : next);
        path.pop(); vis[j] = 0;
        if (stop) return true;
      }
      return false;
    };
    rec(1);
    return { count, alt, solution };
  }
  function generate(seed, N) {
    const r = rng(seed);
    const n = N * N;
    const path = hamiltonianPath(N, N, r);
    const idxs = new Set([0, n - 1]);
    const want = N + 1;
    let guard = 0;
    while (idxs.size < want && guard++ < 500) { const k = 2 + Math.floor(r() * (n - 4)); if (![...idxs].some(x => Math.abs(x - k) < 3)) idxs.add(k); }
    for (let loop = 0; loop < 60; loop++) {
      const sorted = [...idxs].sort((a, b) => a - b);
      const cps = sorted.map(k => path[k]);
      let res = null;
      try { res = countTrail(N, cps, 2, 120000); } catch (e) { res = null; }
      if (res && res.count === 1) return { N, path, cps };
      if (res && res.alt) { let d = 0; while (d < n && res.alt[d] === path[d]) d++; idxs.add(Math.min(n - 2, Math.max(1, d))); }
      else { let best = 0, at = 1; for (let i = 0; i + 1 < sorted.length; i++) { const gap = sorted[i + 1] - sorted[i]; if (gap > best) { best = gap; at = sorted[i] + Math.floor(gap / 2); } } idxs.add(at); }
    }
    const sorted = [...idxs].sort((a, b) => a - b);
    return { N, path, cps: sorted.map(k => path[k]) };
  }
  const cache = {};
  const puzzleFor = (day) => cache[day] || (cache[day] = generate(hashStr('trail' + day), SIZE_BY_DOW[dateForIndex(day).getDay()]));
  App.register('trail', {
    name: 'Trail', color: '#ff7a45', icon: ICONS.trail,
    tagline: 'Draw one path through every square, in number order.',
    pool: null,
    isSolved: (d) => store.get('tr:' + d, {}).done === true,
    isStarted: (d) => (store.get('tr:' + d, {}).path || []).length > 1,
    help: `<p>Draw a single path that starts at <b>1</b>, passes through the numbers in order and ends on the highest number.</p>
      <p>The path has to fill <b>every square</b> exactly once and can only move up, down, left or right.</p>
      <p><b>Controls:</b> drag from 1 to draw. Drag backward to undo, or tap any square on your path to cut it back to that point. Each puzzle has exactly one solution.</p>`,
    render(root, day) {
      const P = puzzleFor(day), N = P.N, n = N * N;
      const key = 'tr:' + day;
      const order = new Map(P.cps.map((c, k) => [c, k]));
      let st = store.get(key, null);
      if (!st || !st.path) st = { path: [], elapsed: 0, done: false };
      const timerEl = h('span', { class: 'tr-timer' });
      const board = h('div', { class: 'tr-board', style: { gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)`, '--n': N } });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'tr-svg'); svg.setAttribute('viewBox', `0 0 ${N * 10} ${N * 10}`);
      const cells = [];
      for (let i = 0; i < n; i++) { const c = h('div', { class: 'tr-cell' }, order.has(i) ? h('span', { class: 'tr-num' }, String(order.get(i) + 1)) : null); cells.push(c); board.appendChild(c); }
      board.appendChild(svg);
      const after = h('div', { class: 'tr-after' });
      root.append(h('div', { class: 'tr-wrap' },
        h('div', { class: 'tr-bar' }, timerEl, h('span', { class: 'tr-count' }), h('button', { class: 'btn small', onclick: () => { if (st.done) return; st.path = []; save(); draw(); } }, 'Clear')),
        board, after));
      const save = () => store.set(key, st);
      const adj = (a, b) => gridNeighbors(a, N, N).includes(b);
      const cpsIn = () => st.path.filter(c => order.has(c)).length;
      function draw() {
        const inPath = new Set(st.path);
        cells.forEach((c, i) => { c.classList.toggle('on', inPath.has(i)); c.classList.toggle('head', st.path[st.path.length - 1] === i && !st.done); });
        svg.innerHTML = '';
        if (st.path.length > 1) {
          const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
          pl.setAttribute('points', st.path.map(i => `${(i % N) * 10 + 5},${Math.floor(i / N) * 10 + 5}`).join(' '));
          pl.setAttribute('class', 'tr-line'); svg.appendChild(pl);
        }
        board.classList.toggle('solved', st.done);
        root.querySelector('.tr-count').textContent = `${st.path.length}/${n} squares`;
        timerEl.textContent = fmtTime(st.elapsed);
      }
      function nudge(i) { const c = cells[i]; c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); vibrate(40); }
      function tryAdd(i) {
        const last = st.path[st.path.length - 1];
        if (st.path.includes(i) || !adj(last, i)) return false;
        if (order.has(i) && order.get(i) !== cpsIn()) { nudge(i); return false; }
        if (last === P.cps[P.cps.length - 1]) return false;
        st.path.push(i); return true;
      }
      function check() {
        if (st.path.length === n && st.path[n - 1] === P.cps[P.cps.length - 1] && cpsIn() === P.cps.length) {
          st.done = true; save(); stop(); draw(); celebrate(); showAfter();
        }
      }
      function showAfter() {
        after.innerHTML = '';
        if (!st.done) return;
        after.append(h('p', { class: 'tr-final' }, `Trail complete in ${fmtTime(st.elapsed)}!`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Trail ${App.curLabel}\n🧭 ${N}×${N} in ${fmtTime(st.elapsed)}`) }, 'Share'));
      }
      const cellAt = (e, strict) => {
        const b = board.getBoundingClientRect(); const cw = b.width / N;
        const x = Math.floor((e.clientX - b.left) / cw), y = Math.floor((e.clientY - b.top) / cw);
        if (x < 0 || y < 0 || x >= N || y >= N) return -1;
        if (strict && Math.hypot(e.clientX - (b.left + (x + .5) * cw), e.clientY - (b.top + (y + .5) * cw)) > cw * .48) return -1;
        return y * N + x;
      };
      let drawing = false;
      board.addEventListener('pointerdown', (e) => {
        if (st.done) return;
        const i = cellAt(e, false); if (i < 0) return;
        e.preventDefault(); board.setPointerCapture && board.setPointerCapture(e.pointerId);
        if (!st.path.length) { if (i === P.cps[0]) { st.path = [i]; drawing = true; draw(); } else { nudge(P.cps[0]); toast('Start at 1'); } return; }
        const k = st.path.indexOf(i);
        if (k >= 0) { st.path = st.path.slice(0, k + 1); drawing = true; draw(); return; }
        if (tryAdd(i)) { drawing = true; draw(); check(); }
      });
      board.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        const i = cellAt(e, true); if (i < 0) return;
        const L = st.path.length;
        if (L > 1 && i === st.path[L - 2]) { st.path.pop(); draw(); return; }
        if (tryAdd(i)) { draw(); check(); }
      });
      const end = () => { if (drawing) { drawing = false; save(); } };
      board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
      let timer = setInterval(() => { if (st.done || document.hidden || openModalEl) return; st.elapsed++; timerEl.textContent = fmtTime(st.elapsed); if (st.elapsed % 5 === 0) save(); }, 1000);
      function stop() { clearInterval(timer); timer = null; }
      draw(); showAfter();
      if (st.done) stop();
      window.__trDebug = { N, path: P.path, cps: P.cps };
      return () => { stop(); save(); };
    }
  });
})();
