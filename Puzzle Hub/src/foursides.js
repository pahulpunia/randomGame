/* ===== Four Sides: connect letters around a square ===== */
(() => {
  const PUZ = DATA.lbox;
  App.register('foursides', {
    name: 'Four Sides', color: '#f26d6d', icon: ICONS.foursides,
    tagline: 'Chain words to use every letter around the box.',
    pool: PUZ.length,
    isSolved: (i) => store.get('fs:' + i, {}).solved === true,
    isStarted: (i) => (store.get('fs:' + i, {}).words || []).length > 0,
    help: `<p>Use every letter around the square to make a chain of words.</p>
      <ul><li>Tap letters (or type) to spell words of at least 3 letters.</li>
      <li>Two letters in a row can't come from the same side.</li>
      <li>The last letter of each word becomes the first letter of the next word.</li>
      <li>Letters can be reused.</li></ul>
      <p>Try to use all 12 letters in the target number of words or fewer. Tap <b>Delete</b> on the first letter of a word to undo the previous word.</p>`,
    render(root, idx) {
      const P = PUZ[idx];
      const key = 'fs:' + idx;
      const par = P.n > 700 ? 4 : 5;
      const sideOf = {};
      P.sides.forEach((s, i) => [...s].forEach(ch => sideOf[ch] = i));
      const allLetters = P.sides.join('');
      const st = store.get(key, { words: [], solved: false });
      let cur = st.words.length ? st.words[st.words.length - 1].slice(-1) : '';
      const pos = {};
      const coords = [[30, 18], [50, 18], [70, 18]];
      P.sides.forEach((s, side) => [...s].forEach((ch, k) => {
        const t = 30 + k * 20;
        pos[ch] = side === 0 ? [t, 18] : side === 1 ? [82, t] : side === 2 ? [100 - t, 82] : [18, 100 - t];
      }));
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'fs-svg');
      const wordEl = h('div', { class: 'fs-cur' });
      const chainEl = h('div', { class: 'fs-chain' });
      const parEl = h('div', { class: 'fs-par' }, `Try to solve in ${par} words`);
      const after = h('div', { class: 'fs-after' });
      root.append(h('div', { class: 'fs-wrap' },
        h('div', { class: 'fs-top' }, wordEl, chainEl, parEl),
        h('div', { class: 'fs-box' }, svg),
        h('div', { class: 'fs-btns' },
          h('button', { class: 'btn', onclick: restart }, 'Restart'),
          h('button', { class: 'btn', onclick: del }, 'Delete'),
          h('button', { class: 'btn primary', onclick: submit }, 'Enter')),
        after));
      function el(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
      function draw() {
        svg.innerHTML = '';
        svg.appendChild(el('rect', { x: 18, y: 18, width: 64, height: 64, class: 'fs-square' }));
        const used = new Set(st.words.join('') + cur);
        const pathLines = (word, cls) => { for (let i = 1; i < word.length; i++) { const [x1, y1] = pos[word[i - 1]], [x2, y2] = pos[word[i]]; svg.appendChild(el('line', { x1, y1, x2, y2, class: cls })); } };
        st.words.forEach(w => pathLines(w, 'fs-line done'));
        pathLines(cur, 'fs-line now');
        for (const ch of allLetters) {
          const [x, y] = pos[ch];
          const side = sideOf[ch];
          const lx = side === 1 ? x + 9 : side === 3 ? x - 9 : x, ly = side === 0 ? y - 7.5 : side === 2 ? y + 10.5 : y + 1.6;
          const isLast = cur && cur[cur.length - 1] === ch;
          const g = el('g', { class: 'fs-letter' + (used.has(ch) ? ' used' : '') + (cur.includes(ch) ? ' incur' : '') + (isLast ? ' last' : ''), 'data-ch': ch });
          g.appendChild(el('circle', { cx: x, cy: y, r: 3.4, class: 'fs-dot' }));
          g.appendChild(el('circle', { cx: (x + lx) / 2, cy: (y + ly - 1.6) / 2 + 0.8, r: 8, class: 'fs-hit' }));
          const t = el('text', { x: lx, y: ly, class: 'fs-text' }); t.textContent = ch.toUpperCase(); g.appendChild(t);
          g.addEventListener('pointerdown', (e) => { e.preventDefault(); add(ch); });
          svg.appendChild(g);
        }
        wordEl.innerHTML = '';
        wordEl.append(h('span', {}, cur.toUpperCase()), h('span', { class: 'caret' }));
        chainEl.textContent = st.words.length ? st.words.map(w => w.toUpperCase()).join(' – ') : '';
        const left = [...allLetters].filter(c => !used.has(c)).length;
        parEl.textContent = st.solved ? `Solved in ${st.words.length} word${st.words.length > 1 ? 's' : ''}!` : (st.words.length ? `${left} letter${left === 1 ? '' : 's'} left · target ${par} words` : `Try to solve in ${par} words`);
      }
      function nudge() { wordEl.classList.remove('shake'); void wordEl.offsetWidth; wordEl.classList.add('shake'); }
      function add(ch) {
        if (st.solved) return;
        if (!(ch in sideOf)) return;
        const last = cur[cur.length - 1];
        if (last && sideOf[last] === sideOf[ch]) { nudge(); return; }
        if (cur.length >= 20) return;
        cur += ch; draw();
      }
      function del() {
        if (st.solved) return;
        if (cur.length > 1) cur = cur.slice(0, -1);
        else if (cur.length === 1 && st.words.length) { cur = st.words.pop(); save(); }
        else cur = '';
        draw();
      }
      function restart() { if (st.solved) return; st.words = []; cur = ''; save(); draw(); }
      function save() { store.set(key, st); }
      function submit() {
        if (st.solved || !cur) return;
        if (cur.length < 3) { toast('Too short'); nudge(); return; }
        if (!inDict(cur)) { toast('Not a word'); nudge(); return; }
        st.words.push(cur);
        cur = cur.slice(-1);
        const used = new Set(st.words.join(''));
        if ([...allLetters].every(c => used.has(c))) {
          st.solved = true; cur = '';
          save(); draw(); showAfter(); celebrate();
          return;
        }
        save(); draw();
      }
      function showAfter() {
        after.innerHTML = '';
        if (!st.solved) return;
        const n = st.words.length;
        after.append(h('p', { class: 'fs-final' }, n <= par ? (n <= 2 ? 'Incredible! A two-word solve.' : 'You hit the target. Great job!') : 'Solved! Can you do it in fewer words next time?'),
          h('p', { class: 'fs-ours' }, 'Our solution: ' + P.solution.map(w => w.toUpperCase()).join(' – ')),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Four Sides · ${App.curLabel}\nSolved in ${n} word${n > 1 ? 's' : ''} (target ${par})`) }, 'Share'));
      }
      App.setKeyHandler((e) => {
        const k = e.key;
        if (k === 'Enter') { e.preventDefault(); submit(); }
        else if (k === 'Backspace') { e.preventDefault(); del(); }
        else if (/^[a-zA-Z]$/.test(k)) { const ch = k.toLowerCase(); if (ch in sideOf) add(ch); else nudge(); }
      });
      draw(); showAfter();
    }
  });
})();
