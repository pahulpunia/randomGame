/* ===== Halves: balance two symbols in every row and column ===== */
(() => {
  const N = 6;
  const SYM = [
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="#f4a024"/><circle cx="9.3" cy="9.2" r="2.6" fill="#ffd27a"/></svg>',
    '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3.5" fill="#4b5bd6"/><rect x="6.8" y="6.8" width="5" height="5" rx="1.4" fill="#8f9bff"/></svg>'
  ];
  function okAt(g, i) {
    const y = Math.floor(i / N), x = i % N, v = g[i];
    let rc = 0, cc = 0;
    for (let k = 0; k < N; k++) { if (g[y * N + k] === v) rc++; if (g[k * N + x] === v) cc++; }
    if (rc > N / 2 || cc > N / 2) return false;
    for (let s = -2; s <= 0; s++) {
      const xs = [x + s, x + s + 1, x + s + 2]; if (xs[0] >= 0 && xs[2] < N && xs.every(xx => g[y * N + xx] === v)) return false;
      const ys = [y + s, y + s + 1, y + s + 2]; if (ys[0] >= 0 && ys[2] < N && ys.every(yy => g[yy * N + x] === v)) return false;
    }
    return true;
  }
  function count(givens, signs, limit) {
    const g = givens.slice(); let n = 0;
    const by = {}; signs.forEach(([a, b, t]) => { (by[a] = by[a] || []).push([b, t]); (by[b] = by[b] || []).push([a, t]); });
    const rec = (i) => {
      while (i < N * N && g[i] >= 0) i++;
      if (i === N * N) { n++; return n >= limit; }
      for (const v of [0, 1]) {
        g[i] = v;
        if (okAt(g, i) && (by[i] || []).every(([j, t]) => g[j] < 0 || (t === '=' ? g[j] === v : g[j] !== v))) { if (rec(i + 1)) { g[i] = -1; return true; } }
        g[i] = -1;
      }
      return false;
    };
    // givens must be consistent first
    for (let i = 0; i < N * N; i++) if (g[i] >= 0 && !okAt(g, i)) return 0;
    rec(0);
    return n;
  }
  function generate(seed) {
    const r = rng(seed);
    const sol = Array(N * N).fill(-1);
    const fill = (i) => { if (i === N * N) return true; for (const v of r() < 0.5 ? [0, 1] : [1, 0]) { sol[i] = v; if (okAt(sol, i) && fill(i + 1)) return true; } sol[i] = -1; return false; };
    fill(0);
    const edges = [];
    for (let i = 0; i < N * N; i++) { if (i % N < N - 1) edges.push([i, i + 1]); if (i < N * (N - 1)) edges.push([i, i + N]); }
    const signs = shuffle(edges, r).slice(0, 9 + Math.floor(r() * 4)).map(([a, b]) => [a, b, sol[a] === sol[b] ? '=' : '×']);
    const givens = sol.slice();
    for (const c of shuffle([...Array(N * N).keys()], r)) {
      const keep = givens[c]; givens[c] = -1;
      if (count(givens, signs, 2) !== 1) givens[c] = keep;
    }
    return { sol, givens, signs };
  }
  const cache = {};
  const puzzleFor = (day) => cache[day] || (cache[day] = generate(hashStr('halves' + day)));
  App.register('halves', {
    name: 'Halves', color: '#4b5bd6', icon: ICONS.halves,
    tagline: 'Balance circles and squares in every line.',
    pool: null,
    isSolved: (d) => store.get('hv:' + d, {}).done === true,
    isStarted: (d) => (store.get('hv:' + d, {}).g || []).some((v, i) => v >= 0 && puzzleFor(d).givens[i] < 0),
    help: `<p>Fill the grid with <b>circles</b> and <b>squares</b>.</p>
      <ul><li>Each row and column has the same number of each: three circles and three squares.</li>
      <li>No more than two of the same symbol can sit next to each other in a row or column.</li>
      <li><b>=</b> between two squares means they match. <b>×</b> means they're different.</li></ul>
      <p>Tap a square to cycle through circle, square and empty. Gray squares are given and can't be changed. Every puzzle has one solution.</p>`,
    render(root, day) {
      const P = puzzleFor(day);
      const key = 'hv:' + day;
      let st = store.get(key, null);
      if (!st || !st.g || st.g.length !== N * N) st = { g: P.givens.slice(), elapsed: 0, done: false };
      const undo = [];
      const timerEl = h('span', { class: 'hv-timer' });
      const grid = h('div', { class: 'hv-grid', style: { gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)` } });
      const cells = [];
      for (let i = 0; i < N * N; i++) {
        const c = h('button', { class: 'hv-cell' + (P.givens[i] >= 0 ? ' given' : ''), onclick: () => tap(i) });
        cells.push(c); grid.appendChild(c);
      }
      const signEls = P.signs.map(([a, b, t]) => {
        const horiz = b === a + 1;
        const y = Math.floor(a / N), x = a % N;
        const el = h('span', { class: 'hv-sign', style: { left: `calc(${(x + (horiz ? 1 : 0.5)) * 100 / N}%)`, top: `calc(${(y + (horiz ? 0.5 : 1)) * 100 / N}%)` } }, t === '=' ? '=' : '×');
        grid.appendChild(el); return el;
      });
      const after = h('div', { class: 'hv-after' });
      root.append(h('div', { class: 'hv-wrap' },
        h('div', { class: 'hv-bar' }, timerEl, h('div', { class: 'hv-tools' },
          h('button', { class: 'btn small', onclick: () => { const u = undo.pop(); if (u && !st.done) { st.g = u; save(); draw(); } } }, 'Undo'),
          h('button', { class: 'btn small', onclick: () => { if (st.done) return; undo.push(st.g.slice()); st.g = P.givens.slice(); save(); draw(); } }, 'Clear'))),
        grid, after));
      const save = () => store.set(key, st);
      let errTimer = null, showErr = new Set(), badSigns = new Set();
      function errors() {
        const bad = new Set(), bs = new Set(), g = st.g;
        for (let k = 0; k < N; k++) {
          for (const v of [0, 1]) {
            const row = [...Array(N).keys()].map(x => k * N + x), col = [...Array(N).keys()].map(y => y * N + k);
            [row, col].forEach(line => { const hit = line.filter(i => g[i] === v); if (hit.length > N / 2) hit.forEach(i => bad.add(i)); });
          }
          for (let s = 0; s + 2 < N; s++) {
            const tr = [k * N + s, k * N + s + 1, k * N + s + 2], tc = [s * N + k, (s + 1) * N + k, (s + 2) * N + k];
            [tr, tc].forEach(t => { if (g[t[0]] >= 0 && t.every(i => g[i] === g[t[0]])) t.forEach(i => bad.add(i)); });
          }
        }
        P.signs.forEach(([a, b, t], si) => { if (g[a] >= 0 && g[b] >= 0 && (t === '=' ? g[a] !== g[b] : g[a] === g[b])) { bs.add(si); bad.add(a); bad.add(b); } });
        return { bad, bs };
      }
      function draw() {
        cells.forEach((c, i) => {
          const v = st.g[i];
          c.innerHTML = v >= 0 ? SYM[v] : '';
          c.classList.toggle('bad', showErr.has(i));
        });
        signEls.forEach((el, si) => el.classList.toggle('bad', badSigns.has(si)));
        grid.classList.toggle('solved', st.done);
        timerEl.textContent = fmtTime(st.elapsed);
      }
      function tap(i) {
        if (st.done || P.givens[i] >= 0) return;
        undo.push(st.g.slice());
        st.g[i] = st.g[i] === -1 ? 0 : st.g[i] === 0 ? 1 : -1;
        const c = cells[i]; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
        save();
        const { bad, bs } = errors();
        // clear fixed errors right away, show new ones after a short pause
        showErr = new Set([...showErr].filter(x => bad.has(x))); badSigns = new Set([...badSigns].filter(x => bs.has(x)));
        draw();
        clearTimeout(errTimer);
        errTimer = setTimeout(() => { const e = errors(); showErr = e.bad; badSigns = e.bs; draw(); }, 700);
        if (st.g.every(v => v >= 0) && !bad.size) {
          st.done = true; save(); stop(); draw();
          cells.forEach((c, k) => { c.style.animationDelay = ((Math.floor(k / N) + k % N) * 40) + 'ms'; c.classList.add('win'); });
          celebrate(); showAfter();
        }
      }
      function showAfter() {
        after.innerHTML = '';
        if (!st.done) return;
        after.append(h('p', { class: 'hv-final' }, `Balanced in ${fmtTime(st.elapsed)}!`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Halves ${App.curLabel}\n🟠🟦 solved in ${fmtTime(st.elapsed)}`) }, 'Share'));
      }
      let timer = setInterval(() => { if (st.done || document.hidden || openModalEl) return; st.elapsed++; timerEl.textContent = fmtTime(st.elapsed); if (st.elapsed % 5 === 0) save(); }, 1000);
      function stop() { clearInterval(timer); timer = null; }
      draw(); showAfter();
      if (st.done) stop();
      window.__hvDebug = { sol: P.sol, givens: P.givens };
      return () => { stop(); clearTimeout(errTimer); save(); };
    }
  });
})();
