/* ===== Crosswords (pocket, midsize, daily) ===== */
(() => {
  function numberGrid(grid) {
    const R = grid.length, C = grid[0].length;
    const nums = Array(R * C).fill(0), words = [];
    let n = 0;
    const open = (r, c) => r >= 0 && r < R && c >= 0 && c < C && grid[r][c] !== '#';
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (!open(r, c)) continue;
      const sa = !open(r, c - 1) && open(r, c + 1), sd = !open(r - 1, c) && open(r + 1, c);
      if (sa || sd) {
        n++; nums[r * C + c] = n;
        if (sa) { const cells = []; for (let x = c; open(r, x); x++) cells.push(r * C + x); words.push({ dir: 'A', num: n, cells }); }
        if (sd) { const cells = []; for (let y = r; open(y, c); y++) cells.push(y * C + c); words.push({ dir: 'D', num: n, cells }); }
      }
    }
    return { R, C, nums, words };
  }
  function make(id, name, puzzles, color, icon, tagline) {
    App.register(id, {
      name, color, icon, tagline,
      pool: puzzles.length,
      isSolved: (i) => store.get(id + ':' + i, {}).solved === true,
      isStarted: (i) => (store.get(id + ':' + i, {}).letters || []).some(x => x),
      help: `<p>Fill the grid so every across and down answer matches its clue.</p>
        <ul><li><b>Tap a square</b> to select it. Tap it again to switch between across and down.</li>
        <li><b>Type</b> with your keyboard or the on-screen keys. The cursor moves through the answer as you type.</li>
        <li><b>Tap the clue bar</b> or a clue in the list to jump to it. Use the arrows to move between clues.</li>
        <li><b>Keyboard shortcuts:</b> arrow keys move, Space switches direction, Tab or Enter jumps to the next clue, Backspace deletes.</li>
        <li>Stuck? Use <b>Check</b> to mark wrong letters, or <b>Reveal</b> to show answers.</li></ul>`,
      render(root, idx) {
        const P = puzzles[idx];
        const { R, C, nums, words } = numberGrid(P.grid);
        const key = id + ':' + idx;
        const sol = P.grid.join('');
        const st = store.get(key, null) || { letters: Array(R * C).fill(''), wrong: [], revealed: [], elapsed: 0, solved: false };
        const wrong = new Set(st.wrong), revealed = new Set(st.revealed);
        let dir = 'A', cur = sol.indexOf(sol.replace('#', '')[0]);
        cur = [...sol].findIndex(ch => ch !== '#');
        let warned = false;
        const wordAt = (i, d) => words.find(w => w.dir === d && w.cells.includes(i));
        const clueText = (w) => (P.clues[w.dir] || {})[w.num] || '';

        const timerEl = h('span', { class: 'xw-timer' }, fmtTime(st.elapsed));
        const menu = (label, items) => {
          const dd = h('div', { class: 'dd' });
          const btn = h('button', { class: 'btn small', onclick: (e) => { e.stopPropagation(); $$('.dd.open').forEach(x => x !== dd && x.classList.remove('open')); dd.classList.toggle('open'); } }, label + ' ▾');
          const list = h('div', { class: 'dd-list' }, ...items.map(([t, fn]) => h('button', { onclick: () => { dd.classList.remove('open'); fn(); } }, t)));
          dd.append(btn, list); return dd;
        };
        const toolbar = h('div', { class: 'xw-tools' }, timerEl, h('div', { class: 'xw-tool-btns' },
          menu('Check', [['Square', () => check([cur])], ['Word', () => check(wordAt(cur, dir).cells)], ['Puzzle', () => check(allCells())]]),
          menu('Reveal', [['Square', () => reveal([cur])], ['Word', () => reveal(wordAt(cur, dir).cells)], ['Puzzle', () => { if (confirm('Reveal the whole puzzle?')) reveal(allCells()); }]]),
          h('button', { class: 'btn small', onclick: () => { if (confirm('Clear all letters?')) { st.letters = Array(R * C).fill(''); wrong.clear(); revealed.clear(); st.solved = false; warned = false; save(); draw(); } } }, 'Clear')));
        const clueBar = h('div', { class: 'xw-cluebar' },
          h('button', { class: 'xw-cb-arrow', 'aria-label': 'Previous clue', onclick: () => jumpClue(-1) }, '‹'),
          h('div', { class: 'xw-cb-text', onclick: toggleDir }),
          h('button', { class: 'xw-cb-arrow', 'aria-label': 'Next clue', onclick: () => jumpClue(1) }, '›'));
        const gridEl = h('div', { class: 'xw-grid', style: { gridTemplateColumns: `repeat(${C}, 1fr)`, '--n': C } });
        const cellEls = [];
        for (let i = 0; i < R * C; i++) {
          const black = sol[i] === '#';
          const el = h('div', { class: 'xw-cell' + (black ? ' black' : '') },
            !black && nums[i] ? h('span', { class: 'xw-num' }, String(nums[i])) : null,
            black ? null : h('span', { class: 'xw-let' }));
          if (!black) el.addEventListener('pointerdown', (e) => { e.preventDefault(); select(i); });
          cellEls.push(el); gridEl.appendChild(el);
        }
        const listA = h('ol', { class: 'xw-list' }), listD = h('ol', { class: 'xw-list' });
        const clueLis = new Map();
        words.forEach(w => {
          const li = h('li', { onclick: () => { dir = w.dir; cur = w.cells.find(c => !st.letters[c]) ?? w.cells[0]; draw(); } }, h('b', {}, String(w.num)), ' ', clueText(w));
          clueLis.set(w.dir + w.num, li);
          (w.dir === 'A' ? listA : listD).appendChild(li);
        });
        const lists = h('div', { class: 'xw-lists' }, h('div', {}, h('h3', {}, 'Across'), listA), h('div', {}, h('h3', {}, 'Down'), listD));
        const kb = makeKeyboard(onKey, { compact: true, enterLabel: 'Next' });
        const showKb = isTouch() || ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
        root.append(h('div', { class: 'xw-wrap size-' + (C <= 5 ? 's' : C <= 9 ? 'm' : 'l') }, toolbar,
          h('div', { class: 'xw-body' }, h('div', { class: 'xw-left' }, clueBar, gridEl), lists)));
        if (showKb) root.append(kb);
        const closeMenus = () => $$('.dd.open').forEach(x => x.classList.remove('open'));
        document.addEventListener('click', closeMenus);

        function allCells() { return [...sol].map((c, i) => c === '#' ? -1 : i).filter(i => i >= 0); }
        function save() { st.wrong = [...wrong]; st.revealed = [...revealed]; store.set(key, st); }
        function select(i) {
          if (sol[i] === '#') return;
          if (i === cur) toggleDir();
          else { cur = i; if (!wordAt(cur, dir)) dir = dir === 'A' ? 'D' : 'A'; draw(); }
        }
        function toggleDir() { const nd = dir === 'A' ? 'D' : 'A'; if (wordAt(cur, nd)) { dir = nd; draw(); } }
        function draw() {
          const w = wordAt(cur, dir) || wordAt(cur, dir === 'A' ? 'D' : 'A');
          if (w) dir = w.dir;
          const ws = new Set(w ? w.cells : []);
          for (let i = 0; i < R * C; i++) {
            if (sol[i] === '#') continue;
            const el = cellEls[i];
            el.querySelector('.xw-let').textContent = st.letters[i];
            el.classList.toggle('word', ws.has(i));
            el.classList.toggle('cur', i === cur);
            el.classList.toggle('wrong', wrong.has(i) && !!st.letters[i]);
            el.classList.toggle('revealed', revealed.has(i));
          }
          gridEl.classList.toggle('solved', st.solved);
          if (w) {
            clueBar.querySelector('.xw-cb-text').innerHTML = '';
            clueBar.querySelector('.xw-cb-text').append(h('b', {}, w.num + (w.dir === 'A' ? 'A' : 'D')), ' ', clueText(w));
          }
          clueLis.forEach((li, k) => { li.classList.toggle('on', w && k === w.dir + w.num); li.classList.toggle('cross', !!wordAt(cur, dir === 'A' ? 'D' : 'A') && k === (dir === 'A' ? 'D' : 'A') + wordAt(cur, dir === 'A' ? 'D' : 'A').num); li.classList.toggle('filled', words.find(x => x.dir + x.num === k).cells.every(c => st.letters[c])); });
          const on = clueLis.get(w.dir + w.num);
          if (on && lists.offsetParent) { const p = on.parentElement; if (on.offsetTop < p.scrollTop || on.offsetTop > p.scrollTop + p.clientHeight - 30) p.scrollTop = on.offsetTop - 40; }
        }
        function jumpClue(d) {
          const order = words.filter(w => w.dir === 'A').concat(words.filter(w => w.dir === 'D'));
          const w = wordAt(cur, dir);
          let k = order.indexOf(w);
          for (let t = 0; t < order.length; t++) {
            k = (k + d + order.length) % order.length;
            const nw = order[k];
            const empty = nw.cells.find(c => !st.letters[c]);
            if (empty != null || t === order.length - 1) { dir = nw.dir; cur = empty ?? nw.cells[0]; break; }
          }
          draw();
        }
        function advance() {
          const w = wordAt(cur, dir);
          const pos = w.cells.indexOf(cur);
          const nextEmpty = w.cells.slice(pos + 1).find(c => !st.letters[c]);
          if (nextEmpty != null) cur = nextEmpty;
          else if (w.cells.some(c => !st.letters[c])) cur = w.cells.find(c => !st.letters[c]);
          else if (pos < w.cells.length - 1) cur = w.cells[pos + 1];
          else if (st.letters.some((l, i) => !l && sol[i] !== '#')) jumpClue(1);
        }
        function setLetter(ch) {
          if (st.solved) return;
          if (revealed.has(cur)) { advance(); draw(); return; }
          st.letters[cur] = ch.toUpperCase(); wrong.delete(cur);
          advance(); save(); draw(); checkDone();
        }
        function back() {
          if (st.solved) return;
          if (st.letters[cur] && !revealed.has(cur)) { st.letters[cur] = ''; wrong.delete(cur); }
          else {
            const w = wordAt(cur, dir); const pos = w.cells.indexOf(cur);
            if (pos > 0) { cur = w.cells[pos - 1]; if (!revealed.has(cur)) { st.letters[cur] = ''; wrong.delete(cur); } }
          }
          save(); draw();
        }
        function moveArrow(dr, dc) {
          const nd = dr ? 'D' : 'A';
          if (nd !== dir && wordAt(cur, nd)) { dir = nd; draw(); return; }
          let r = Math.floor(cur / C), c = cur % C;
          while (true) { r += dr; c += dc; if (r < 0 || r >= R || c < 0 || c >= C) return; if (sol[r * C + c] !== '#') { cur = r * C + c; break; } }
          if (!wordAt(cur, dir)) dir = dir === 'A' ? 'D' : 'A';
          draw();
        }
        function check(cells) {
          let bad = 0;
          cells.forEach(i => { if (st.letters[i] && st.letters[i] !== sol[i]) { wrong.add(i); bad++; } });
          save(); draw();
          toast(bad ? `${bad} incorrect letter${bad > 1 ? 's' : ''} marked` : 'Looks good so far!');
        }
        function reveal(cells) {
          cells.forEach(i => { if (st.letters[i] !== sol[i]) { st.letters[i] = sol[i]; revealed.add(i); wrong.delete(i); } });
          save(); draw(); checkDone();
        }
        function checkDone() {
          const full = [...sol].every((ch, i) => ch === '#' || st.letters[i]);
          if (!full) { warned = false; return; }
          const right = [...sol].every((ch, i) => ch === '#' || st.letters[i] === ch);
          if (right && !st.solved) {
            st.solved = true; save(); draw(); stopTimer();
            const helped = revealed.size > 0;
            App.later(() => {
              celebrate();
              modal('You solved it!', h('div', { class: 'xw-done' }, h('p', { class: 'big' }, fmtTime(st.elapsed)),
                h('p', {}, helped ? 'Solved with a little help from Reveal.' : 'Solved without any reveals. Nicely done!'),
                h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · ${name} · ${App.curLabel}\nSolved in ${fmtTime(st.elapsed)}${helped ? ' (with reveals)' : ''}`) }, 'Share')));
            }, 300);
          } else if (!right && !warned) { warned = true; toast('Almost! At least one square is wrong.', 2200); }
        }
        let timer = null;
        function startTimer() { if (st.solved || timer) return; timer = setInterval(() => { if (document.hidden || openModalEl) return; st.elapsed++; timerEl.textContent = fmtTime(st.elapsed); if (st.elapsed % 5 === 0) save(); }, 1000); }
        function stopTimer() { clearInterval(timer); timer = null; timerEl.textContent = fmtTime(st.elapsed); }
        function onKey(k) {
          if (k === 'Enter') return jumpClue(1);
          if (k === 'Backspace') return back();
          if (/^[a-z]$/i.test(k)) setLetter(k);
        }
        App.setKeyHandler((e) => {
          const k = e.key;
          if (/^[a-zA-Z]$/.test(k)) { e.preventDefault(); setLetter(k); }
          else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); back(); }
          else if (k === 'ArrowLeft') { e.preventDefault(); moveArrow(0, -1); }
          else if (k === 'ArrowRight') { e.preventDefault(); moveArrow(0, 1); }
          else if (k === 'ArrowUp') { e.preventDefault(); moveArrow(-1, 0); }
          else if (k === 'ArrowDown') { e.preventDefault(); moveArrow(1, 0); }
          else if (k === ' ') { e.preventDefault(); toggleDir(); }
          else if (k === 'Tab' || k === 'Enter') { e.preventDefault(); jumpClue(e.shiftKey ? -1 : 1); }
        });
        draw(); startTimer();
        if (st.solved) stopTimer();
        return () => { stopTimer(); save(); document.removeEventListener('click', closeMenus); };
      }
    });
  }
  make('pocket', 'Pocket Crossword', DATA.minis, '#4f8ef7', ICONS.crossword, 'A tiny crossword you can solve in a minute.');
  make('midsize', 'Midsize Crossword', DATA.midis, '#f08a5d', ICONS.midi, 'A step up from the pocket: a 9×9 grid.');
  if (DATA.dailies && DATA.dailies.length) make('dailycross', 'Daily Crossword', DATA.dailies, '#5b6b8c', ICONS.crossword, 'The full-size crossword for a longer solve.');
})();
