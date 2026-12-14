/* ===== Mosaic: clear the board by matching tile layers ===== */
(() => {
  const COLS = 4, ROWS = 6, N = COLS * ROWS;
  const PALETTES = [
    { base: ['#ffd166', '#95e1c3', '#a0c4ff', '#ffadad', '#cdb4ff', '#ffcf9e'], ink: ['#1d3557', '#e63946', '#2a9d8f', '#6a4c93', '#f77f00', '#3a5a40'] },
    { base: ['#f6bd60', '#84dcc6', '#9ec1ff', '#f7a1c4', '#c3b1e1', '#b9e769'], ink: ['#22223b', '#d62828', '#0f7173', '#7b2cbf', '#e76f51', '#283618'] },
    { base: ['#fec89a', '#a8e6cf', '#bde0fe', '#ffafcc', '#e2c2ff', '#fff07c'], ink: ['#1b263b', '#c1121f', '#2d6a4f', '#5a189a', '#ee6c4d', '#355070'] },
    { base: ['#ffe066', '#7bdff2', '#f4a3a3', '#b8e0a8', '#d5b3f5', '#ffbe86'], ink: ['#2b2d42', '#d90429', '#118ab2', '#6d597a', '#e85d04', '#386641'] }
  ];
  const RING = [
    (c) => `<circle cx="50" cy="50" r="27" fill="none" stroke="${c}" stroke-width="7"/>`,
    (c) => `<path d="M50 19L81 50L50 81L19 50Z" fill="none" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>`,
    (c) => `<rect x="24" y="24" width="52" height="52" rx="7" fill="none" stroke="${c}" stroke-width="7"/>`,
    (c) => `<path d="M50 20L76 35v30L50 80L24 65V35Z" fill="none" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>`,
    (c) => `<path d="M50 21L81 75H19Z" fill="none" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>`,
    (c) => `<path d="M50 18c9 12 9 52 0 64M18 50c12-9 52-9 64 0" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`
  ];
  const CORE = [
    (c) => `<circle cx="50" cy="50" r="10" fill="${c}"/>`,
    (c) => `<path d="M44 37h12v7h7v12h-7v7H44v-7h-7V44h7z" fill="${c}"/>`,
    (c) => `<path d="M50 37L63 50L50 63L37 50Z" fill="${c}"/>`,
    (c) => `<rect x="40" y="40" width="20" height="20" rx="3" fill="${c}"/>`,
    (c) => `<path d="M50 38L62 60H38Z" fill="${c}"/>`,
    (c) => `<path d="M50 61c-9-6-14-10-14-16a7 7 0 0 1 14-2a7 7 0 0 1 14 2c0 6-5 10-14 16z" fill="${c}"/>`
  ];
  function generate(seed) {
    const r = rng(seed);
    const pal = PALETTES[Math.floor(r() * PALETTES.length)];
    const layer = (k) => {
      // choose k variants with even counts summing to N
      const counts = Array(k).fill(2); let left = N - 2 * k;
      while (left > 0) { counts[Math.floor(r() * k)] += 2; left -= 2; }
      const arr = []; counts.forEach((n, v) => { for (let i = 0; i < n; i++) arr.push(v); });
      return shuffle(arr, r);
    };
    const baseIdx = shuffle([0, 1, 2, 3, 4, 5], r), ringIdx = shuffle([0, 1, 2, 3, 4, 5], r), coreIdx = shuffle([0, 1, 2, 3, 4, 5], r), inkIdx = shuffle([0, 1, 2, 3, 4, 5], r);
    const b = layer(5), g = layer(5), c = layer(5);
    return {
      pal, baseIdx, ringIdx, coreIdx, inkIdx,
      tiles: Array.from({ length: N }, (_, i) => [b[i], g[i], c[i]])
    };
  }
  App.register('mosaic', {
    name: 'Mosaic', color: '#8f6ad6', icon: ICONS.mosaic,
    tagline: 'Match patterns and build the longest combo.',
    pool: null,
    isSolved: (i) => store.get('mo:' + i, {}).done === true,
    isStarted: (i) => (store.get('mo:' + i, {}).moves || 0) > 0,
    help: `<p>Clear the board by matching tiles that share a design.</p>
      <ul><li>Each tile has up to three layers: a background color, an outline shape and a center shape.</li>
      <li>Tap a tile, then tap another tile that shares at least one layer. The matching layers disappear from both tiles.</li>
      <li>The second tile stays selected. Keep matching from it to build a <b>combo</b>.</li>
      <li>Tapping a tile with nothing in common ends your combo. So does emptying the selected tile.</li></ul>
      <p>The board can always be cleared. The goal is the longest combo you can manage.</p>`,
    render(root, idx) {
      const key = 'mo:' + idx;
      const G = generate(hashStr('mosaic' + idx));
      const fresh = () => ({ tiles: G.tiles.map(t => t.slice()), sel: -1, combo: 0, best: 0, moves: 0, done: false });
      let st = store.get(key, null) || fresh();
      const boardEl = h('div', { class: 'mo-board', style: { gridTemplateColumns: `repeat(${COLS}, 1fr)` } });
      const comboEl = h('div', { class: 'mo-stat' }), bestEl = h('div', { class: 'mo-stat' }), movesEl = h('div', { class: 'mo-stat' });
      const after = h('div', { class: 'mo-after' });
      root.append(h('div', { class: 'mo-wrap' },
        h('div', { class: 'mo-stats' }, comboEl, bestEl, movesEl),
        boardEl,
        h('div', { class: 'mo-btns' }, h('button', { class: 'btn', onclick: () => { if (confirm('Start this board over?')) { st = fresh(); save(); draw(); after.innerHTML = ''; } } }, 'Restart')),
        after));
      const tileEls = [];
      for (let i = 0; i < N; i++) { const t = h('button', { class: 'mo-tile', onclick: () => tap(i) }); tileEls.push(t); boardEl.appendChild(t); }
      function svgFor(t) {
        const [b, g, c] = t;
        let s = '<svg viewBox="0 0 100 100">';
        s += `<rect x="3" y="3" width="94" height="94" rx="14" fill="${b >= 0 ? G.pal.base[G.baseIdx[b]] : 'var(--tile-empty)'}"/>`;
        if (g >= 0) s += RING[G.ringIdx[g]](G.pal.ink[G.inkIdx[g]]);
        if (c >= 0) s += CORE[G.coreIdx[c]](G.pal.ink[G.inkIdx[(c + 2) % 6]]);
        return s + '</svg>';
      }
      const empty = (t) => t.every(x => x < 0);
      function draw() {
        st.tiles.forEach((t, i) => {
          const el = tileEls[i];
          el.innerHTML = empty(t) ? '' : svgFor(t);
          el.classList.toggle('gone', empty(t));
          el.classList.toggle('sel', st.sel === i);
          el.disabled = empty(t) || st.done;
        });
        comboEl.innerHTML = `<b>${st.combo}</b><span>Combo</span>`;
        bestEl.innerHTML = `<b>${st.best}</b><span>Best combo</span>`;
        movesEl.innerHTML = `<b>${st.moves}</b><span>Matches</span>`;
      }
      function save() { store.set(key, st); }
      function tap(i) {
        if (st.done || empty(st.tiles[i])) return;
        if (st.sel < 0) { st.sel = i; save(); draw(); return; }
        if (st.sel === i) { st.sel = -1; st.combo = 0; save(); draw(); return; }
        const a = st.tiles[st.sel], b = st.tiles[i];
        const shared = [0, 1, 2].filter(L => a[L] >= 0 && a[L] === b[L]);
        if (!shared.length) {
          st.combo = 0; st.sel = i; save(); draw();
          const el = tileEls[i]; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
          return;
        }
        shared.forEach(L => { a[L] = -1; b[L] = -1; });
        st.moves++; st.combo++; st.best = Math.max(st.best, st.combo);
        [st.sel, i].forEach(k => { const el = tileEls[k]; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); });
        if (empty(b)) { st.sel = -1; st.combo = 0; } else st.sel = i;
        if (st.tiles.every(empty)) { st.done = true; st.sel = -1; }
        save(); draw();
        if (st.done) { celebrate(); showAfter(); }
      }
      function showAfter() {
        after.innerHTML = '';
        if (!st.done) return;
        after.append(h('p', { class: 'mo-final' }, `Board cleared! Your best combo was ${st.best}.`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Mosaic ${fmtDate(dateForIndex(idx))}\nBest combo: ${st.best} · ${st.moves} matches`) }, 'Share'));
      }
      draw(); showAfter();
    }
  });
})();
