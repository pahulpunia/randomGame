/* ===== Wordweave: find the themed words hidden in a letter grid ===== */
(() => {
  const PUZ = DATA.strands;
  const R = 8, C = 6;
  App.register('wordweave', {
    name: 'Wordweave', color: '#3fa7e0', icon: ICONS.wordweave,
    tagline: 'Uncover hidden words and reveal the theme.',
    pool: PUZ.length,
    isSolved: (i) => store.get('ww:' + i, {}).status === 'won',
    isStarted: (i) => { const s = store.get('ww:' + i, null); return !!s && (s.found.length + s.bonus.length) > 0; },
    help: `<p>Find theme words to fill the board.</p>
      <ul><li>Theme words stay highlighted in <span class="ww-chip theme">blue</span> when found.</li>
      <li>The <span class="ww-chip span">thread</span> describes the puzzle's theme and touches two opposite sides of the board. It shows up in yellow.</li>
      <li>Theme words fill the whole board. No letters are left over and no words overlap.</li></ul>
      <p><b>How to spell:</b> drag across letters, or tap them one at a time. Letters must touch, including diagonally. To submit by tapping, tap the last letter again.</p>
      <p><b>Hints:</b> find non-theme words of 4 or more letters to fill the hint meter. Every 3 words earns a hint, which circles the letters of a theme word. Use another hint and the word's path appears.</p>`,
    render(root, idx) {
      const P = PUZ[idx];
      const key = 'ww:' + idx;
      const isWord = (w) => w.length >= 4 && inDict(w);
      const themeWords = Object.keys(P.place);
      const st = store.get(key, { found: [], bonus: [], hintsUsed: 0, hint: null, log: [], status: 'playing' });
      let path = [];
      let dragging = false, moved = false, startCell = -1;

      const wordEl = h('div', { class: 'ww-word' });
      const progEl = h('div', { class: 'ww-prog' });
      const board = h('div', { class: 'ww-board' });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ww-lines'); svg.setAttribute('viewBox', `0 0 ${C * 10} ${R * 10}`); svg.setAttribute('preserveAspectRatio', 'none');
      board.appendChild(svg);
      const cells = [];
      for (let i = 0; i < R * C; i++) {
        const el = h('div', { class: 'ww-cell', 'data-i': i }, h('span', {}, P.grid[Math.floor(i / C)][i % C]));
        cells.push(el); board.appendChild(el);
      }
      const hintBtn = h('button', { class: 'btn ww-hint', onclick: useHint }, h('span', { class: 'ww-meter' }), h('span', { class: 'ww-hint-label' }, 'Hint'));
      const after = h('div', { class: 'ww-after' });
      root.append(h('div', { class: 'ww-wrap' },
        h('div', { class: 'ww-side' },
          h('div', { class: 'ww-themebox' }, h('div', { class: 'ww-theme-k' }, "Today's theme"), h('div', { class: 'ww-theme' }, P.clue)),
          progEl, hintBtn, after),
        h('div', { class: 'ww-main' }, wordEl, board)));

      const rc = (i) => [Math.floor(i / C), i % C];
      const adj = (a, b) => { const [r1, c1] = rc(a), [r2, c2] = rc(b); return a !== b && Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1; };
      const wordOf = (p) => p.map(i => P.grid[Math.floor(i / C)][i % C]).join('');
      const save = () => store.set(key, st);
      const isSpan = (w) => w === P.span;

      function line(p, cls) {
        let d = '';
        p.forEach((i, k) => { const [r, c] = rc(i); d += (k ? 'L' : 'M') + (c * 10 + 5) + ' ' + (r * 10 + 5); });
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        el.setAttribute('d', d); el.setAttribute('class', 'ww-line ' + cls);
        svg.appendChild(el);
      }
      function draw() {
        svg.innerHTML = '';
        cells.forEach(c => c.className = 'ww-cell');
        st.found.forEach(w => {
          const cls = isSpan(w) ? 'span' : 'theme';
          P.place[w].forEach(i => cells[i].classList.add(cls));
          line(P.place[w], cls);
        });
        if (st.hint && !st.found.includes(st.hint.word)) {
          P.place[st.hint.word].forEach(i => cells[i].classList.add('hinted'));
          if (st.hint.level > 1) line(P.place[st.hint.word], 'hintline');
        }
        path.forEach(i => cells[i].classList.add('sel'));
        if (path.length > 1) line(path, 'sel');
        wordEl.textContent = path.length ? wordOf(path) : '';
        wordEl.classList.toggle('empty', !path.length);
        const themeCount = themeWords.length;
        progEl.innerHTML = `<b>${st.found.length}</b> of <b>${themeCount}</b> theme words found.`;
        const earned = Math.floor(st.bonus.length / 3) - st.hintsUsed;
        const frac = (st.bonus.length % 3) / 3;
        hintBtn.disabled = st.status !== 'playing' || earned <= 0;
        hintBtn.classList.toggle('ready', earned > 0 && st.status === 'playing');
        hintBtn.querySelector('.ww-meter').style.width = (earned > 0 ? 100 : frac * 100) + '%';
        hintBtn.querySelector('.ww-hint-label').textContent = earned > 1 ? `Hint (${earned})` : 'Hint';
        board.classList.toggle('done', st.status === 'won');
      }
      function flash(msg) { wordEl.textContent = msg; wordEl.classList.add('msg'); App.later(() => { wordEl.classList.remove('msg'); draw(); }, 900); }
      function submit() {
        const p = path.slice(); path = [];
        if (p.length < 4) { if (p.length > 1) flash('Too short'); draw(); return; }
        const w = wordOf(p);
        // a theme word counts even when traced along another path that spells it; its own path on the board lights up
        const exact = themeWords.find(t => t === w);
        if (exact) {
          if (st.found.includes(exact)) { flash('Already found'); return; }
          st.found.push(exact); st.log.push(isSpan(exact) ? 'S' : 'T');
          if (st.hint && st.hint.word === exact) st.hint = null;
          save(); draw();
          flash(isSpan(exact) ? 'THREAD!' : 'Nice!');
          p.forEach((i, k) => App.later(() => { cells[i].classList.remove('pulse'); void cells[i].offsetWidth; cells[i].classList.add('pulse'); }, k * 40));
          if (st.found.length === themeWords.length) { st.status = 'won'; save(); App.later(() => { draw(); showAfter(); celebrate(); }, 700); }
          return;
        }
        const lw = w.toLowerCase();
        if (isWord(lw) || themeWords.includes(w)) {
          if (st.bonus.includes(lw)) { flash('Already found'); return; }
          st.bonus.push(lw); save(); draw();
          const earned = Math.floor(st.bonus.length / 3) - st.hintsUsed;
          flash(st.bonus.length % 3 === 0 && earned > 0 ? 'Hint earned!' : 'Not a theme word');
          return;
        }
        flash('Not in word list');
      }
      function useHint() {
        const earned = Math.floor(st.bonus.length / 3) - st.hintsUsed;
        if (earned <= 0 || st.status !== 'playing') return;
        if (st.hint && !st.found.includes(st.hint.word)) {
          if (st.hint.level >= 2) { toast('The path is already showing'); return; }
          st.hint.level = 2;
        } else {
          const left = themeWords.filter(w => !st.found.includes(w) && !isSpan(w));
          const pick = left.length ? left[0] : P.span;
          st.hint = { word: pick, level: 1 };
        }
        st.hintsUsed++; st.log.push('H'); save(); draw();
      }
      function showAfter() {
        after.innerHTML = '';
        if (st.status !== 'won') return;
        const hints = st.log.filter(x => x === 'H').length;
        after.append(h('p', { class: 'ww-final' }, hints ? `Solved with ${hints} hint${hints > 1 ? 's' : ''}.` : 'Perfect! Solved without hints.'),
          h('button', { class: 'btn primary', onclick: () => {
            const em = { T: '🔵', S: '🟡', H: '💡' };
            const rows = []; for (let i = 0; i < st.log.length; i += 4) rows.push(st.log.slice(i, i + 4).map(x => em[x]).join(''));
            shareResult(`${SITE_NAME} · Wordweave ${App.curLabel}\n“${P.clue}”\n${rows.join('\n')}`);
          } }, 'Share results'));
      }
      // pointer handling
      function cellAt(x, y, strict) {
        const b = board.getBoundingClientRect();
        const cw = b.width / C, ch = b.height / R;
        const c = Math.floor((x - b.left) / cw), r = Math.floor((y - b.top) / ch);
        if (r < 0 || r >= R || c < 0 || c >= C) return -1;
        if (strict) {
          const cx = b.left + (c + 0.5) * cw, cy = b.top + (r + 0.5) * ch;
          if (Math.hypot(x - cx, y - cy) > Math.min(cw, ch) * 0.42) return -1;
        }
        return r * C + c;
      }
      function down(e) {
        if (st.status !== 'playing') return;
        const i = cellAt(e.clientX, e.clientY, false);
        if (i < 0) return;
        e.preventDefault();
        board.setPointerCapture && board.setPointerCapture(e.pointerId);
        dragging = true; moved = false; startCell = i;
        const last = path[path.length - 1];
        if (path.length && i === last) { return; } // may be a tap-to-submit
        if (path.includes(i)) { path = path.slice(0, path.indexOf(i) + 1); }
        else if (path.length && adj(last, i)) path.push(i);
        else path = [i];
        draw();
      }
      function move(e) {
        if (!dragging) return;
        const i = cellAt(e.clientX, e.clientY, true);
        if (i < 0) return;
        const last = path[path.length - 1];
        if (i === last) return;
        if (path.length > 1 && i === path[path.length - 2]) { path.pop(); moved = true; draw(); return; }
        if (!path.includes(i) && adj(last, i)) { path.push(i); moved = true; draw(); }
      }
      function up(e) {
        if (!dragging) return;
        dragging = false;
        if (moved) { submit(); return; }
        const i = cellAt(e.clientX, e.clientY, false);
        if (i === startCell && path.length && i === path[path.length - 1] && path.length > 1 && wasTapOnLast) submit();
        wasTapOnLast = false;
      }
      let wasTapOnLast = false;
      board.addEventListener('pointerdown', (e) => { const i = cellAt(e.clientX, e.clientY, false); wasTapOnLast = path.length > 1 && i === path[path.length - 1]; down(e); });
      board.addEventListener('pointermove', move);
      board.addEventListener('pointerup', up);
      board.addEventListener('pointercancel', () => { dragging = false; });
      App.setKeyHandler((e) => { if (e.key === 'Enter' && path.length) submit(); if (e.key === 'Escape' || e.key === 'Backspace') { path = []; draw(); } });
      draw(); showAfter();
    }
  });
})();
