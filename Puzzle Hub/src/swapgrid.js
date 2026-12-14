/* ===== Swapgrid: swap letters until all six words are right ===== */
(() => {
  const PUZ = DATA.waffles;
  const POS = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (!(r % 2 && c % 2)) POS.push(r * 5 + c);
  const WORDS = [0, 2, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)).concat([0, 2, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)));
  const EXTRA = 5;
  function scramble(sol, seed) {
    const r = rng(seed);
    for (let attempt = 0; attempt < 400; attempt++) {
      const moved = shuffle(POS, r).slice(0, 15);
      // split the 15 moved cells into 5 cycles of at least 2
      const lens = [3, 3, 3, 3, 3];
      for (let k = 0; k < 6; k++) { const a = Math.floor(r() * 5), b = Math.floor(r() * 5); if (lens[a] > 2 && a !== b) { lens[a]--; lens[b]++; } }
      const cur = sol.slice(); let p = 0;
      for (const L of lens) {
        const cyc = moved.slice(p, p + L); p += L;
        const first = cur[cyc[0]];
        for (let i = 0; i < L - 1; i++) cur[cyc[i]] = cur[cyc[i + 1]];
        cur[cyc[L - 1]] = first;
      }
      const wrong = POS.filter(q => cur[q] !== sol[q]).length;
      if (wrong < 13) continue;
      const par = minSwaps(cur, sol);
      if (par >= 9 && par <= 11) return { cur, par };
    }
    return { cur: sol.slice(), par: 0 };
  }
  function minSwaps(start, sol) {
    const cur = start.slice(); let n = 0;
    for (;;) {
      const bad = POS.filter(q => cur[q] !== sol[q]);
      if (!bad.length) return n;
      let done = false;
      for (const i of bad) {
        const j = bad.find(j => j !== i && cur[i] === sol[j] && cur[j] === sol[i]);
        if (j != null) { [cur[i], cur[j]] = [cur[j], cur[i]]; n++; done = true; break; }
      }
      if (done) continue;
      const i = bad[0]; const j = bad.find(j => j !== i && sol[j] === cur[i]);
      [cur[i], cur[j]] = [cur[j], cur[i]]; n++;
    }
  }
  function colors(cur, sol) {
    const col = {};
    POS.forEach(q => { col[q] = cur[q] === sol[q] ? 'g' : 'x'; });
    WORDS.forEach(cells => {
      const counts = {};
      cells.forEach(q => { if (cur[q] !== sol[q]) counts[sol[q]] = (counts[sol[q]] || 0) + 1; });
      cells.forEach(q => { if (col[q] !== 'g' && counts[cur[q]] > 0) { counts[cur[q]]--; col[q] = 'y'; } });
    });
    return col;
  }
  App.register('swapgrid', {
    name: 'Swapgrid', color: '#e2a62b', icon: ICONS.swapgrid,
    tagline: 'Swap letters until all six words fall into place.',
    pool: PUZ.length,
    isSolved: (i) => store.get('sg:' + i, {}).status === 'won',
    isStarted: (i) => (store.get('sg:' + i, {}).swaps || 0) > 0,
    help: `<p>The grid holds six five-letter words: three across and three down. All the right letters are already there, just in the wrong places.</p>
      <p>Tap two letters to swap them. Colors show how close each letter is:</p>
      <ul><li><span class="sg-chip g">Green</span>: right spot. Green letters lock in place.</li>
      <li><span class="sg-chip y">Yellow</span>: belongs in this row or column, but somewhere else. Letters at a crossing count for both words.</li>
      <li><span class="sg-chip x">Gray</span>: doesn't belong in this row or column.</li></ul>
      <p>Each puzzle can be solved in a set number of swaps. You get 5 spare swaps, and every spare swap left at the end earns a star.</p>`,
    render(root, idx) {
      const sol = PUZ[idx].join('').split('');
      const key = 'sg:' + idx;
      const gen = scramble(sol, hashStr('swapgrid' + idx));
      let st = store.get(key, null) || { cur: gen.cur, swaps: 0, status: 'playing' };
      const limit = gen.par + EXTRA;
      let sel = -1;
      const gridEl = h('div', { class: 'sg-grid' });
      const tiles = {};
      for (let q = 0; q < 25; q++) {
        if (!POS.includes(q)) { gridEl.appendChild(h('div', { class: 'sg-hole' })); continue; }
        const t = h('button', { class: 'sg-tile', onclick: () => tap(q) }, h('span', {}));
        tiles[q] = t; gridEl.appendChild(t);
      }
      const leftEl = h('div', { class: 'sg-left' });
      const after = h('div', { class: 'sg-after' });
      root.append(h('div', { class: 'sg-wrap' }, gridEl, leftEl, after));
      const save = () => store.set(key, st);
      function draw() {
        const col = colors(st.cur, sol);
        POS.forEach(q => {
          const t = tiles[q];
          t.querySelector('span').textContent = st.cur[q].toUpperCase();
          t.className = 'sg-tile ' + col[q] + (q === sel ? ' sel' : '');
          t.disabled = st.status !== 'playing' || col[q] === 'g';
        });
        const left = limit - st.swaps;
        leftEl.innerHTML = '';
        leftEl.append(h('b', {}, String(Math.max(0, left))), ` swap${left === 1 ? '' : 's'} left`, h('small', {}, `Perfect score: ${gen.par} swaps`));
      }
      function flip(a, b) {
        const ra = tiles[a].getBoundingClientRect(), rb = tiles[b].getBoundingClientRect();
        [[a, rb, ra], [b, ra, rb]].forEach(([q, from, to]) => {
          const t = tiles[q];
          if (!motionOK()) return;
          t.style.transition = 'none';
          t.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
          t.style.zIndex = 5;
          requestAnimationFrame(() => requestAnimationFrame(() => { t.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1)'; t.style.transform = ''; }));
          setTimeout(() => { t.style.zIndex = ''; }, 360);
        });
      }
      function tap(q) {
        if (st.status !== 'playing') return;
        if (sel < 0) { sel = q; draw(); return; }
        if (sel === q) { sel = -1; draw(); return; }
        const a = sel, b = q; sel = -1;
        [st.cur[a], st.cur[b]] = [st.cur[b], st.cur[a]];
        st.swaps++;
        if (POS.every(p => st.cur[p] === sol[p])) st.status = 'won';
        else if (st.swaps >= limit) st.status = 'lost';
        save(); draw(); flip(a, b);
        if (st.status === 'won') App.later(() => { gridEl.classList.add('win'); celebrate(); showAfter(); }, 380);
        if (st.status === 'lost') App.later(() => { st.cur = sol.slice(); save(); draw(); gridEl.classList.add('lost'); showAfter(); }, 600);
      }
      function stars() { return st.status === 'won' ? Math.max(0, limit - st.swaps) : 0; }
      function showAfter() {
        after.innerHTML = '';
        if (st.status === 'playing') return;
        const s = stars();
        after.append(
          h('div', { class: 'sg-stars' }, ...Array.from({ length: EXTRA }, (_, i) => h('span', { class: i < s ? 'on' : '' }, '★'))),
          h('p', { class: 'sg-final' }, st.status === 'won' ? (st.swaps <= gen.par ? 'Perfect! The fewest swaps possible.' : `Solved in ${st.swaps} swaps.`) : 'Out of swaps. Here are the words.'),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Swapgrid ${App.curLabel}\n${st.status === 'won' ? '⭐'.repeat(s) + '☆'.repeat(EXTRA - s) + ` (${st.swaps} swaps)` : 'Out of swaps'}`) }, 'Share'));
      }
      draw(); showAfter();
      if (st.status === 'won') gridEl.classList.add('win');
      App.later(() => { if (!document.body.contains(gridEl)) return; window.__sgDebug = { sol, POS }; }, 0);
    }
  });
})();
