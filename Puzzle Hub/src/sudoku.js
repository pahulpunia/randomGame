/* ===== Sudoku ===== */
(() => {
  const LEVELS = [['easy', 'Easy', 38], ['medium', 'Medium', 30], ['hard', 'Hard', 25]];
  const BOX = (i) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
  const PEERS = Array.from({ length: 81 }, (_, i) => {
    const s = new Set();
    for (let j = 0; j < 81; j++) if (j !== i && (Math.floor(j / 9) === Math.floor(i / 9) || j % 9 === i % 9 || BOX(j) === BOX(i))) s.add(j);
    return [...s];
  });
  function solveCount(g, limit, r) {
    // g: array of 81 (0 empty). returns count up to limit; fills g with first solution if r provided
    const rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
    for (let i = 0; i < 81; i++) if (g[i]) { const b = 1 << g[i]; rows[Math.floor(i / 9)] |= b; cols[i % 9] |= b; boxes[BOX(i)] |= b; }
    let count = 0; let first = null;
    function rec() {
      let best = -1, bestMask = 0, bestN = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = ~(rows[Math.floor(i / 9)] | cols[i % 9] | boxes[BOX(i)]) & 0x3fe;
        let n = 0; for (let x = m; x; x &= x - 1) n++;
        if (n < bestN) { bestN = n; best = i; bestMask = m; if (n <= 1) break; }
      }
      if (best < 0) { count++; if (!first) first = g.slice(); return count >= limit; }
      if (!bestN) return false;
      let digits = []; for (let d = 1; d <= 9; d++) if (bestMask & (1 << d)) digits.push(d);
      if (r) digits = shuffle(digits, r);
      const ri = Math.floor(best / 9), ci = best % 9, bi = BOX(best);
      for (const d of digits) {
        const b = 1 << d;
        g[best] = d; rows[ri] |= b; cols[ci] |= b; boxes[bi] |= b;
        const stop = rec();
        g[best] = 0; rows[ri] &= ~b; cols[ci] &= ~b; boxes[bi] &= ~b;
        if (stop) return true;
      }
      return false;
    }
    rec();
    return { count, first };
  }
  function generate(seed, clues) {
    const r = rng(seed);
    const solution = solveCount(Array(81).fill(0), 1, r).first;
    const puzzle = solution.slice();
    const order = shuffle([...Array(41).keys()], r); // remove symmetric pairs
    let filled = 81;
    for (const i of order) {
      if (filled <= clues) break;
      const j = 80 - i;
      const a = puzzle[i], b = puzzle[j];
      puzzle[i] = 0; puzzle[j] = 0;
      if (solveCount(puzzle.slice(), 2).count !== 1) { puzzle[i] = a; puzzle[j] = b; }
      else filled -= (i === j ? 1 : 2);
    }
    return { puzzle, solution };
  }
  App.register('sudoku', {
    name: 'Sudoku', color: '#f29e38', icon: ICONS.sudoku,
    tagline: 'Fill the grid so every row, column and box has 1–9.',
    pool: null,
    isSolved: (i) => LEVELS.some(([k]) => store.get(`sd:${i}:${k}`, {}).done),
    isStarted: (i) => LEVELS.some(([k]) => { const s = store.get(`sd:${i}:${k}`, null); return !!s && !!s.vals && s.vals.some((v, j) => v !== s.puzzle[j]); }),
    help: `<p>Fill every empty square with a digit from 1 to 9.</p>
      <ul><li>Each row, each column and each 3×3 box must contain every digit exactly once.</li>
      <li>Tap a square, then tap a number (or type it).</li>
      <li>Turn on <b>Notes</b> to pencil in possible digits. Placing a number clears matching notes from its row, column and box.</li>
      <li>Repeated digits in a row, column or box turn red.</li>
      <li><b>Hint</b> fills in the selected square (or a random empty one).</li></ul>
      <p>Each day has an Easy, Medium and Hard puzzle. Every puzzle has exactly one solution.</p>`,
    render(root, idx) {
      let level = store.get('sd:level', 'easy');
      const tabs = h('div', { class: 'seg' });
      const area = h('div', { class: 'sd-area' });
      root.append(h('div', { class: 'sd-wrap' }, tabs, area));
      let cleanup = null;
      function drawTabs() {
        tabs.innerHTML = '';
        LEVELS.forEach(([k, label]) => tabs.appendChild(h('button', { class: 'seg-btn' + (k === level ? ' on' : '') + (store.get(`sd:${idx}:${k}`, {}).done ? ' done' : ''), onclick: () => { if (k === level) return; level = k; store.set('sd:level', k); drawTabs(); mount(); } }, label)));
      }
      function mount() {
        if (cleanup) cleanup();
        area.innerHTML = '';
        cleanup = board(area, idx, level, drawTabs);
      }
      drawTabs(); mount();
      return () => { if (cleanup) cleanup(); };
    }
  });
  function board(area, idx, level, onDone) {
    const L = LEVELS.find(x => x[0] === level);
    const key = `sd:${idx}:${level}`;
    let G = null;
    const saved = store.get(key, null);
    if (saved && saved.puzzle) G = { puzzle: saved.puzzle, solution: saved.solution };
    else G = generate(hashStr('sudoku' + idx + level), L[2]);
    const st = saved || { puzzle: G.puzzle, solution: G.solution, vals: G.puzzle.slice(), notes: Array(81).fill(0), elapsed: 0, done: false, hints: 0 };
    let sel = st.vals.findIndex(v => !v);
    let notesMode = false;
    const undo = [];
    const timerEl = h('span', { class: 'sd-timer' });
    const gridEl = h('div', { class: 'sd-grid' });
    const cells = [];
    for (let i = 0; i < 81; i++) {
      const c = h('button', { class: 'sd-cell', onpointerdown: (e) => { e.preventDefault(); sel = i; draw(); } });
      const r = Math.floor(i / 9), col = i % 9;
      if (col % 3 === 2 && col < 8) c.classList.add('br');
      if (r % 3 === 2 && r < 8) c.classList.add('bb');
      cells.push(c); gridEl.appendChild(c);
    }
    const notesBtn = h('button', { class: 'btn small toggle', onclick: () => { notesMode = !notesMode; draw(); } }, 'Notes: Off');
    const pad = h('div', { class: 'sd-pad' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => h('button', { class: 'sd-num', onclick: () => input(d) }, h('b', {}, String(d)), h('small', { class: 'sd-left' }))));
    const after = h('div', { class: 'sd-after' });
    area.append(h('div', { class: 'sd-bar' }, timerEl, h('div', { class: 'sd-actions' },
      h('button', { class: 'btn small', onclick: doUndo }, 'Undo'),
      h('button', { class: 'btn small', onclick: () => input(0) }, 'Erase'),
      notesBtn,
      h('button', { class: 'btn small', onclick: hint }, 'Hint'))),
      h('div', { class: 'sd-play' }, gridEl, pad), after);
    const save = () => store.set(key, st);
    function conflicts() {
      const bad = new Set();
      for (let i = 0; i < 81; i++) if (st.vals[i]) for (const p of PEERS[i]) if (st.vals[p] === st.vals[i]) { bad.add(i); }
      return bad;
    }
    function draw() {
      const bad = conflicts();
      const sv = sel >= 0 ? st.vals[sel] : 0;
      for (let i = 0; i < 81; i++) {
        const c = cells[i], v = st.vals[i];
        c.className = c.className.replace(/ ?(given|user|sel|peer|same|bad|notes)\b/g, '');
        if (st.puzzle[i]) c.classList.add('given'); else if (v) c.classList.add('user');
        if (i === sel) c.classList.add('sel');
        else if (sel >= 0 && PEERS[sel].includes(i)) c.classList.add('peer');
        if (sv && v === sv && i !== sel) c.classList.add('same');
        if (bad.has(i) && !st.puzzle[i]) c.classList.add('bad');
        if (v) c.textContent = String(v);
        else if (st.notes[i]) {
          c.classList.add('notes'); c.innerHTML = '';
          for (let d = 1; d <= 9; d++) c.appendChild(h('i', {}, st.notes[i] & (1 << d) ? String(d) : ''));
        } else c.textContent = '';
      }
      notesBtn.textContent = 'Notes: ' + (notesMode ? 'On' : 'Off');
      notesBtn.classList.toggle('on', notesMode);
      $$('.sd-num', pad).forEach((b, k) => {
        const d = k + 1; const used = st.vals.filter(v => v === d).length;
        b.classList.toggle('full', used >= 9);
        b.querySelector('.sd-left').textContent = used >= 9 ? '' : String(9 - used);
      });
      gridEl.classList.toggle('solved', st.done);
      timerEl.textContent = fmtTime(st.elapsed);
    }
    function push() { undo.push({ vals: st.vals.slice(), notes: st.notes.slice() }); if (undo.length > 200) undo.shift(); }
    function doUndo() { if (st.done) return; const u = undo.pop(); if (!u) return; st.vals = u.vals; st.notes = u.notes; save(); draw(); }
    function input(d) {
      if (st.done || sel < 0 || st.puzzle[sel]) return;
      push();
      if (d === 0) { st.vals[sel] = 0; st.notes[sel] = 0; }
      else if (notesMode && !st.vals[sel]) { st.notes[sel] ^= (1 << d); }
      else {
        st.vals[sel] = st.vals[sel] === d ? 0 : d;
        if (st.vals[sel]) { st.notes[sel] = 0; PEERS[sel].forEach(p => st.notes[p] &= ~(1 << d)); }
      }
      save(); draw(); checkDone();
    }
    function hint() {
      if (st.done) return;
      let i = sel >= 0 && !st.puzzle[sel] && st.vals[sel] !== st.solution[sel] ? sel : -1;
      if (i < 0) { const empties = st.vals.map((v, k) => (v !== st.solution[k] ? k : -1)).filter(k => k >= 0); if (!empties.length) return; i = empties[Math.floor(Math.random() * empties.length)]; }
      push();
      st.vals[i] = st.solution[i]; st.notes[i] = 0; PEERS[i].forEach(p => st.notes[p] &= ~(1 << st.solution[i]));
      st.hints++; sel = i; save(); draw(); checkDone();
    }
    function checkDone() {
      if (st.vals.every((v, i) => v === st.solution[i])) {
        st.done = true; save(); draw(); stop(); onDone && onDone();
        celebrate();
        after.innerHTML = '';
        after.append(h('p', { class: 'sd-final' }, `Solved in ${fmtTime(st.elapsed)}${st.hints ? ` with ${st.hints} hint${st.hints > 1 ? 's' : ''}` : ''}!`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Sudoku (${L[1]}) ${fmtDate(dateForIndex(idx))}\nSolved in ${fmtTime(st.elapsed)}`) }, 'Share'));
      } else if (st.vals.every(v => v)) toast('Every square is filled, but something is off.');
    }
    let timer = setInterval(() => { if (st.done || document.hidden || openModalEl) return; st.elapsed++; timerEl.textContent = fmtTime(st.elapsed); if (st.elapsed % 5 === 0) save(); }, 1000);
    function stop() { clearInterval(timer); timer = null; }
    App.setKeyHandler((e) => {
      const k = e.key;
      if (/^[1-9]$/.test(k)) { e.preventDefault(); input(+k); }
      else if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); input(0); }
      else if (k === 'n' || k === 'N') { notesMode = !notesMode; draw(); }
      else if (k.startsWith('Arrow')) {
        e.preventDefault();
        if (sel < 0) sel = 0;
        const r = Math.floor(sel / 9), c = sel % 9;
        if (k === 'ArrowUp') sel = ((r + 8) % 9) * 9 + c; if (k === 'ArrowDown') sel = ((r + 1) % 9) * 9 + c;
        if (k === 'ArrowLeft') sel = r * 9 + (c + 8) % 9; if (k === 'ArrowRight') sel = r * 9 + (c + 1) % 9;
        draw();
      } else if ((k === 'z' || k === 'Z') && (e.ctrlKey || e.metaKey)) doUndo();
    });
    if (!saved) save();
    draw();
    if (st.done) { stop(); after.append(h('p', { class: 'sd-final' }, `Solved in ${fmtTime(st.elapsed)}!`)); }
    return () => { stop(); save(); };
  }
})();
