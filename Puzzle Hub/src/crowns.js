/* ===== Crowns: one crown per row, column and color region ===== */
(() => {
  const COLORS = ['#ffb3ba', '#ffdfba', '#fff4a3', '#baffc9', '#bae1ff', '#d7c4ff', '#ffc4ec', '#c9f1ee', '#e6d3b3', '#cfd8dc'];
  const SIZE_BY_DOW = [9, 7, 7, 8, 8, 8, 9];
  const CROWN = '<svg viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor"/><circle cx="3" cy="7" r="1.6" fill="currentColor"/><circle cx="12" cy="4" r="1.6" fill="currentColor"/><circle cx="21" cy="7" r="1.6" fill="currentColor"/></svg>';
  function solutions(N, region, limit) {
    const out = [], cols = [];
    const colUsed = Array(N).fill(false), regUsed = Array(N).fill(false);
    const rec = (r, prevC) => {
      if (r === N) { out.push(cols.slice()); return out.length >= limit; }
      for (let c = 0; c < N; c++) {
        if (colUsed[c] || Math.abs(c - prevC) <= 1) continue;
        const g = region[r * N + c]; if (regUsed[g]) continue;
        colUsed[c] = regUsed[g] = true; cols.push(c);
        const stop = rec(r + 1, c);
        colUsed[c] = regUsed[g] = false; cols.pop();
        if (stop) return true;
      }
      return false;
    };
    rec(0, -9);
    return out;
  }
  function connectedWithout(N, region, g, skip) {
    const cells = []; for (let i = 0; i < N * N; i++) if (region[i] === g && i !== skip) cells.push(i);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), q = [cells[0]];
    while (q.length) { const u = q.pop(); for (const v of gridNeighbors(u, N, N)) if (v !== skip && region[v] === g && !seen.has(v)) { seen.add(v); q.push(v); } }
    return seen.size === cells.length;
  }
  function repair(N, region, sol, r) {
    const crownCells = new Set(sol.map((c, row) => row * N + c));
    for (let it = 0; it < 400; it++) {
      const sols = solutions(N, region, 2);
      if (sols.length === 1) return true;
      const alt = sols.find(s => s.join() !== sol.join());
      if (!alt) return false;
      const cand = shuffle(alt.map((c, row) => row * N + c).filter(c => !crownCells.has(c)), r);
      let moved = false;
      for (const c of cand) {
        const g = region[c];
        const opts = shuffle(gridNeighbors(c, N, N).map(v => region[v]).filter(x => x !== g), r);
        if (!opts.length || !connectedWithout(N, region, g, c)) continue;
        region[c] = opts[0]; moved = true; break;
      }
      if (!moved) return false;
    }
    return false;
  }
  function countSolutions(N, region, limit) {
    let count = 0;
    const colUsed = Array(N).fill(false), regUsed = Array(N).fill(false);
    const rec = (r, prevC) => {
      if (r === N) { count++; return count >= limit; }
      for (let c = 0; c < N; c++) {
        if (colUsed[c] || Math.abs(c - prevC) <= 1) continue;
        const g = region[r * N + c]; if (regUsed[g]) continue;
        colUsed[c] = regUsed[g] = true;
        const stop = rec(r + 1, c);
        colUsed[c] = regUsed[g] = false;
        if (stop) return true;
      }
      return false;
    };
    rec(0, -9);
    return count;
  }
  function generate(seed, N) {
    const r = rng(seed);
    let last = null;
    for (let attempt = 0; attempt < 200; attempt++) {
      // crown positions: a permutation with no two crowns touching
      const cols = [];
      const place = (row) => {
        if (row === N) return true;
        for (const c of shuffle([...Array(N).keys()], r)) {
          if (cols.includes(c) || (row && Math.abs(c - cols[row - 1]) <= 1)) continue;
          cols.push(c); if (place(row + 1)) return true; cols.pop();
        }
        return false;
      };
      if (!place(0)) continue;
      const region = Array(N * N).fill(-1);
      const weight = Array.from({ length: N }, () => 0.25 + r() * r() * 3);
      cols.forEach((c, row) => { region[row * N + c] = row; });
      let left = N * N - N;
      while (left > 0) {
        let tot = 0; const fr = [];
        for (let g = 0; g < N; g++) {
          const cand = [];
          for (let i = 0; i < N * N; i++) if (region[i] === g) {
            const y = Math.floor(i / N), x = i % N;
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dy, dx]) => { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < N && xx >= 0 && xx < N && region[yy * N + xx] < 0) cand.push(yy * N + xx); });
          }
          if (cand.length) { fr.push([g, cand]); tot += weight[g]; }
        }
        let pick = r() * tot, chosen = fr[0];
        for (const f of fr) { pick -= weight[f[0]]; if (pick <= 0) { chosen = f; break; } }
        const cell = chosen[1][Math.floor(r() * chosen[1].length)];
        region[cell] = chosen[0]; left--;
      }
      last = { N, region, sol: cols };
      if (repair(N, region, cols, r)) return last;
    }
    return last;
  }
  const genCache = {};
  const sizeFor = (day) => SIZE_BY_DOW[dateForIndex(day).getDay()];
  const puzzleFor = (day) => genCache[day] || (genCache[day] = generate(hashStr('crowns' + day), sizeFor(day)));
  App.register('crowns', {
    name: 'Crowns', color: '#b45bd6', icon: ICONS.crowns,
    tagline: 'One crown in every row, column and color.',
    pool: null,
    isSolved: (d) => store.get('cr:' + d, {}).done === true,
    isStarted: (d) => (store.get('cr:' + d, {}).marks || []).some(x => x),
    help: `<p>Place crowns so that every <b>row</b>, every <b>column</b> and every <b>color region</b> has exactly one crown.</p>
      <p>Crowns can't touch each other, not even diagonally.</p>
      <p><b>Controls:</b> tap a square once to mark it with ✕, tap again for a crown, and once more to clear it. Drag across squares to mark several at once.</p>
      <p>Turn on <b>Auto-✕</b> to cross off every square a new crown rules out. Each puzzle has exactly one solution, and you can always solve it with logic.</p>`,
    render(root, day) {
      const P = puzzleFor(day);
      const N = P.N;
      const key = 'cr:' + day;
      let st = store.get(key, null);
      if (!st || !st.marks || st.marks.length !== N * N) st = { marks: Array(N * N).fill(0), elapsed: 0, done: false };
      let auto = store.get('cr:auto', false);
      const undo = [];
      const timerEl = h('span', { class: 'cr-timer' });
      const grid = h('div', { class: 'cr-grid', style: { gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)` } });
      const cells = [];
      for (let i = 0; i < N * N; i++) {
        const y = Math.floor(i / N), x = i % N, g = P.region[i];
        const c = h('div', { class: 'cr-cell', style: { background: COLORS[g % COLORS.length] } });
        if (x < N - 1 && P.region[i + 1] !== g) c.classList.add('br');
        if (y < N - 1 && P.region[i + N] !== g) c.classList.add('bb');
        if (x === N - 1) c.classList.add('lastc');
        if (y === N - 1) c.classList.add('lastr');
        if (x === 0) c.classList.add('bl');
        if (y === 0) c.classList.add('bt');
        cells.push(c); grid.appendChild(c);
      }
      const autoBox = h('label', { class: 'switch-row' }, h('input', { type: 'checkbox', checked: auto, onchange: (e) => { auto = e.target.checked; store.set('cr:auto', auto); } }), h('span', { class: 'switch' }), 'Auto-✕');
      const after = h('div', { class: 'cr-after' });
      root.append(h('div', { class: 'cr-wrap' },
        h('div', { class: 'cr-bar' }, timerEl, h('div', { class: 'cr-tools' }, autoBox,
          h('button', { class: 'btn small', onclick: () => { const u = undo.pop(); if (u && !st.done) { st.marks = u; save(); draw(); } } }, 'Undo'),
          h('button', { class: 'btn small', onclick: () => { if (st.done) return; undo.push(st.marks.slice()); st.marks = Array(N * N).fill(0); save(); draw(); } }, 'Clear'))),
        grid, after));
      const save = () => store.set(key, st);
      function conflicts() {
        const bad = new Set(); const crowns = [];
        st.marks.forEach((m, i) => { if (m === 2) crowns.push(i); });
        for (let a = 0; a < crowns.length; a++) for (let b = a + 1; b < crowns.length; b++) {
          const i = crowns[a], j = crowns[b];
          const yi = Math.floor(i / N), xi = i % N, yj = Math.floor(j / N), xj = j % N;
          if (yi === yj || xi === xj || P.region[i] === P.region[j] || (Math.abs(yi - yj) <= 1 && Math.abs(xi - xj) <= 1)) { bad.add(i); bad.add(j); }
        }
        return { bad, crowns };
      }
      function draw() {
        const { bad } = conflicts();
        cells.forEach((c, i) => {
          const m = st.marks[i];
          c.classList.toggle('x', m === 1 || m === 3);
          c.classList.toggle('autox', m === 3);
          c.classList.toggle('crown', m === 2);
          c.classList.toggle('bad', bad.has(i));
          c.innerHTML = m === 2 ? CROWN : (m === 1 || m === 3) ? '<i>✕</i>' : '';
        });
        grid.classList.toggle('solved', st.done);
        timerEl.textContent = fmtTime(st.elapsed);
      }
      function autoMark(i) {
        const y = Math.floor(i / N), x = i % N;
        for (let j = 0; j < N * N; j++) {
          if (j === i || st.marks[j] !== 0) continue;
          const yj = Math.floor(j / N), xj = j % N;
          if (yj === y || xj === x || P.region[j] === P.region[i] || (Math.abs(yj - y) <= 1 && Math.abs(xj - x) <= 1)) st.marks[j] = 3;
        }
      }
      function check() {
        const { bad, crowns } = conflicts();
        if (crowns.length === N && !bad.size) {
          st.done = true; save(); draw(); stop();
          cells.forEach((c, i) => { if (st.marks[i] === 2) { c.style.animationDelay = (Math.floor(i / N) * 60) + 'ms'; c.classList.add('win'); } });
          celebrate(); showAfter();
        }
      }
      function showAfter() {
        after.innerHTML = '';
        if (!st.done) return;
        after.append(h('p', { class: 'cr-final' }, `Solved in ${fmtTime(st.elapsed)}!`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Crowns ${App.curLabel}\n👑 ${N}×${N} in ${fmtTime(st.elapsed)}`) }, 'Share'));
      }
      // pointer: tap cycles, drag paints ✕ (or erases ✕)
      let down = -1, paint = null, movedCell = false;
      const cellAt = (e) => { const b = grid.getBoundingClientRect(); const cw = grid.clientWidth / N, ch = grid.clientHeight / N; const x = Math.floor((e.clientX - b.left - grid.clientLeft) / cw), y = Math.floor((e.clientY - b.top - grid.clientTop) / ch); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1; };
      grid.addEventListener('pointerdown', (e) => {
        if (st.done) return;
        const i = cellAt(e); if (i < 0) return;
        e.preventDefault(); grid.setPointerCapture && grid.setPointerCapture(e.pointerId);
        down = i; movedCell = false;
        paint = st.marks[i] === 0 ? 1 : (st.marks[i] === 1 || st.marks[i] === 3) ? 0 : null;
        undo.push(st.marks.slice());
      });
      grid.addEventListener('pointermove', (e) => {
        if (down < 0 || paint === null) return;
        const i = cellAt(e); if (i < 0) return;
        if (i !== down || movedCell) {
          if (!movedCell) { movedCell = true; if (paint === 1 ? st.marks[down] === 0 : st.marks[down] !== 2) st.marks[down] = paint; }
          if (st.marks[i] !== 2 && (paint === 1 ? st.marks[i] === 0 : true)) st.marks[i] = paint;
          draw();
        }
      });
      grid.addEventListener('pointerup', (e) => {
        if (down < 0) return;
        const i = down; down = -1;
        if (movedCell) { save(); return; }
        const m = st.marks[i];
        st.marks[i] = m === 0 ? 1 : (m === 1 || m === 3) ? 2 : 0;
        if (st.marks[i] === 2 && auto) autoMark(i);
        if (m === 2) for (let j = 0; j < N * N; j++) if (st.marks[j] === 3) st.marks[j] = 0;
        if (m === 2 && auto) st.marks.forEach((v, j) => { if (v === 2) autoMark(j); });
        save(); draw(); check();
      });
      let timer = setInterval(() => { if (st.done || document.hidden || openModalEl) return; st.elapsed++; timerEl.textContent = fmtTime(st.elapsed); if (st.elapsed % 5 === 0) save(); }, 1000);
      function stop() { clearInterval(timer); timer = null; }
      draw(); showAfter();
      if (st.done) stop();
      window.__crDebug = { N, sol: P.sol, region: P.region };
      return () => { stop(); save(); };
    }
  });
})();
