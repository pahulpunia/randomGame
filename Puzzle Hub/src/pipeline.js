/* ===== Pipeline: connect matching dots and fill the whole board ===== */
(() => {
  const PALETTE = ['#e5484d', '#3b82f6', '#22a35a', '#f5b100', '#a855f7', '#f97316', '#14b8a6', '#ec4899', '#6b7280', '#8b5a2b'];
  const SIZE_BY_DOW = [8, 6, 6, 7, 7, 7, 8];
  function generate(seed, N) {
    const r = rng(seed), n = N * N;
    for (let attempt = 0; attempt < 200; attempt++) {
      const path = hamiltonianPath(N, N, r);
      const K = N + 1;
      // cut the path into K pieces, each at least 3 squares long
      const cuts = new Set();
      let guard = 0;
      while (cuts.size < K - 1 && guard++ < 2000) {
        const c = 3 + Math.floor(r() * (n - 5));
        const all = [0, ...[...cuts, c].sort((a, b) => a - b), n];
        let fine = true; for (let k = 0; k + 1 < all.length; k++) if (all[k + 1] - all[k] < 3) fine = false;
        if (fine) cuts.add(c);
      }
      if (cuts.size < K - 1) continue;
      const bounds = [0, ...[...cuts].sort((a, b) => a - b), n];
      const segs = []; for (let k = 0; k + 1 < bounds.length; k++) segs.push(path.slice(bounds[k], bounds[k + 1]));
      if (segs.some(s => gridNeighbors(s[0], N, N).includes(s[s.length - 1]))) continue;
      return { N, segs, ends: segs.map(s => [s[0], s[s.length - 1]]) };
    }
    return null;
  }
  const cache = {};
  const puzzleFor = (day) => cache[day] || (cache[day] = generate(hashStr('pipeline' + day), SIZE_BY_DOW[dateForIndex(day).getDay()]));
  App.register('pipeline', {
    name: 'Pipeline', color: '#3b82f6', icon: ICONS.pipeline,
    tagline: 'Connect the matching dots and fill every square.',
    pool: null,
    isSolved: (d) => store.get('pl:' + d, {}).done === true,
    isStarted: (d) => (store.get('pl:' + d, {}).paths || []).some(p => p && p.length > 1),
    help: `<p>Connect each pair of matching colored dots with a pipe.</p>
      <ul><li>Pipes move up, down, left and right, and they can't cross or overlap.</li>
      <li>To solve the puzzle, every pair must be connected <b>and</b> every square must be filled.</li></ul>
      <p><b>Controls:</b> drag from a dot to draw its pipe. Drag back to shorten it. Drawing through another pipe cuts that pipe. Tap a dot to clear its pipe.</p>`,
    render(root, day) {
      const P = puzzleFor(day), N = P.N, n = N * N, K = P.ends.length;
      const key = 'pl:' + day;
      let st = store.get(key, null);
      if (!st || !st.paths || st.paths.length !== K) st = { paths: P.ends.map(() => []), moves: 0, done: false };
      const endOf = new Map(); P.ends.forEach(([a, b], k) => { endOf.set(a, k); endOf.set(b, k); });
      const board = h('div', { class: 'pl-board', style: { gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)` } });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'pl-svg'); svg.setAttribute('viewBox', `0 0 ${N * 10} ${N * 10}`);
      const cells = [];
      for (let i = 0; i < n; i++) { const c = h('div', { class: 'pl-cell' }); cells.push(c); board.appendChild(c); }
      board.appendChild(svg);
      const statusEl = h('div', { class: 'pl-status' });
      const after = h('div', { class: 'pl-after' });
      root.append(h('div', { class: 'pl-wrap' }, statusEl, board,
        h('div', { class: 'pl-btns' }, h('button', { class: 'btn small', onclick: () => { if (st.done) return; st.paths = P.ends.map(() => []); save(); draw(); } }, 'Clear all')), after));
      const save = () => store.set(key, st);
      const owner = () => { const o = new Int16Array(n).fill(-1); st.paths.forEach((p, k) => p.forEach(c => { o[c] = k; })); P.ends.forEach(([a, b], k) => { if (o[a] < 0) o[a] = k; if (o[b] < 0) o[b] = k; }); return o; };
      const complete = (k) => { const p = st.paths[k]; if (p.length < 2) return false; const [a, b] = P.ends[k]; return (p[0] === a && p[p.length - 1] === b) || (p[0] === b && p[p.length - 1] === a); };
      function draw() {
        const o = owner();
        cells.forEach((c, i) => { c.style.background = st.paths[o[i]] && st.paths[o[i]].includes(i) ? PALETTE[o[i]] + '33' : ''; });
        svg.innerHTML = '';
        const NS = 'http://www.w3.org/2000/svg';
        st.paths.forEach((p, k) => {
          if (p.length > 1) {
            const pl = document.createElementNS(NS, 'polyline');
            pl.setAttribute('points', p.map(i => `${(i % N) * 10 + 5},${Math.floor(i / N) * 10 + 5}`).join(' '));
            pl.setAttribute('class', 'pl-line'); pl.setAttribute('stroke', PALETTE[k]); svg.appendChild(pl);
          }
        });
        P.ends.forEach(([a, b], k) => [a, b].forEach(c => {
          const dot = document.createElementNS(NS, 'circle');
          dot.setAttribute('cx', (c % N) * 10 + 5); dot.setAttribute('cy', Math.floor(c / N) * 10 + 5); dot.setAttribute('r', 3.4);
          dot.setAttribute('fill', PALETTE[k]); dot.setAttribute('class', 'pl-dot' + (complete(k) ? ' done' : '')); svg.appendChild(dot);
        }));
        const filled = owner().filter((v, i) => v >= 0 && (st.paths[v].includes(i) || (P.ends[v].includes(i) && st.paths[v].length > 1))).length;
        const connected = P.ends.filter((_, k) => complete(k)).length;
        statusEl.innerHTML = '';
        statusEl.append(h('span', {}, h('b', {}, `${connected}/${K}`), ' pipes'), h('span', {}, h('b', {}, `${Math.round(filled / n * 100)}%`), ' filled'));
        board.classList.toggle('solved', st.done);
      }
      let active = -1;
      const cellAt = (e, strict) => {
        const b = board.getBoundingClientRect(); const cw = b.width / N;
        const x = Math.floor((e.clientX - b.left) / cw), y = Math.floor((e.clientY - b.top) / cw);
        if (x < 0 || y < 0 || x >= N || y >= N) return -1;
        if (strict && Math.hypot(e.clientX - (b.left + (x + .5) * cw), e.clientY - (b.top + (y + .5) * cw)) > cw * .5) return -1;
        return y * N + x;
      };
      board.addEventListener('pointerdown', (e) => {
        if (st.done) return;
        const i = cellAt(e, false); if (i < 0) return;
        e.preventDefault(); board.setPointerCapture && board.setPointerCapture(e.pointerId);
        if (endOf.has(i)) { active = endOf.get(i); st.paths[active] = [i]; draw(); return; }
        const k = st.paths.findIndex(p => p.includes(i));
        if (k >= 0) { active = k; st.paths[k] = st.paths[k].slice(0, st.paths[k].indexOf(i) + 1); draw(); }
      });
      board.addEventListener('pointermove', (e) => {
        if (active < 0) return;
        const i = cellAt(e, true); if (i < 0) return;
        const p = st.paths[active], last = p[p.length - 1];
        if (i === last) return;
        const at = p.indexOf(i);
        if (at >= 0) { st.paths[active] = p.slice(0, at + 1); draw(); return; }
        if (!gridNeighbors(last, N, N).includes(i)) return;
        if (complete(active)) return;
        if (endOf.has(i) && endOf.get(i) !== active) return;
        st.paths.forEach((q, k) => { if (k !== active) { const j = q.indexOf(i); if (j >= 0) st.paths[k] = q.slice(0, j); } });
        p.push(i); draw();
      });
      const end = () => {
        if (active < 0) return;
        active = -1; st.moves++; save();
        const all = P.ends.every((_, k) => complete(k));
        const covered = new Set(st.paths.flat()).size === n;
        if (all && covered) { st.done = true; save(); draw(); celebrate(); showAfter(); }
        else if (all) toast('All connected! Now fill every square.', 2000);
      };
      board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
      function showAfter() {
        after.innerHTML = '';
        if (!st.done) return;
        after.append(h('p', { class: 'pl-final' }, `Perfect flow! ${st.moves} moves.`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Pipeline ${App.curLabel}\n🟥🟦🟩 ${N}×${N} in ${st.moves} moves`) }, 'Share'));
      }
      draw(); showAfter();
      window.__plDebug = { N, segs: P.segs };
    }
  });
})();
