/* ===== Fourfold: four hidden words, nine guesses ===== */
(() => {
  const ANSWERS = DATA.wordle.answers;
  let GUESSES = null;
  const valid = (w) => { if (!GUESSES) GUESSES = new Set(DATA.wordle.guessList()); return GUESSES.has(w) || ANSWERS.includes(w); };
  const MAXG = 9;
  const EM = ['0️⃣', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
  function score(guess, ans) {
    const res = Array(5).fill('absent'), counts = {};
    for (let i = 0; i < 5; i++) if (guess[i] === ans[i]) res[i] = 'correct'; else counts[ans[i]] = (counts[ans[i]] || 0) + 1;
    for (let i = 0; i < 5; i++) if (res[i] !== 'correct' && counts[guess[i]] > 0) { res[i] = 'present'; counts[guess[i]]--; }
    return res;
  }
  function targets(day) {
    const r = rng(hashStr('fourfold' + day)); const picks = [];
    while (picks.length < 4) { const w = ANSWERS[Math.floor(r() * ANSWERS.length)]; if (!picks.includes(w)) picks.push(w); }
    return picks;
  }
  App.register('fourfold', {
    name: 'Fourfold', color: '#2f9e8f', icon: ICONS.fourfold,
    tagline: 'Four hidden words at once. Nine guesses.',
    pool: null,
    isSolved: (d) => store.get('ff:' + d, {}).status === 'won',
    isStarted: (d) => (store.get('ff:' + d, {}).guesses || []).length > 0,
    help: `<p>Find <b>four</b> hidden five-letter words at the same time. You have <b>9 guesses</b>, and every guess is played on all four boards.</p>
      <p>Each board colors your guess on its own: <span class="ff-chip correct">green</span> means the right letter in the right spot, <span class="ff-chip present">yellow</span> means the letter is in that word but somewhere else.</p>
      <p>Once you solve a board it stops taking guesses. Each key on the keyboard is split into four corners, one per board, so you can see which letters are still in play for each word.</p>`,
    stats() { modal('Statistics', statsView('fourfold', [4, 5, 6, 7, 8, 9])); },
    render(root, day) {
      const T = targets(day);
      const key = 'ff:' + day;
      const st = store.get(key, { guesses: [], status: 'playing' });
      let cur = '', busy = false;
      const solvedAt = (b) => st.guesses.indexOf(T[b]);
      const boards = [0, 1, 2, 3].map(b => {
        const el = h('div', { class: 'ff-board' });
        const rows = [];
        for (let r = 0; r < MAXG; r++) {
          const row = h('div', { class: 'ff-row' }); const tiles = [];
          for (let c = 0; c < 5; c++) { const t = h('div', { class: 'ff-tile' }); tiles.push(t); row.appendChild(t); }
          rows.push({ row, tiles }); el.appendChild(row);
        }
        return { el, rows };
      });
      const kb = makeKeyboard(onKey, { compact: true });
      for (const ch in kb.keys) { const k = kb.keys[ch]; k.classList.add('ff-key'); k.prepend(h('span', { class: 'ff-q' }, h('i', {}), h('i', {}), h('i', {}), h('i', {}))); }
      const msg = h('div', { class: 'ff-msg' });
      root.append(h('div', { class: 'ff-wrap' }, h('div', { class: 'ff-grid' }, ...boards.map(b => b.el)), msg), kb);
      function draw(animRow) {
        boards.forEach((B, b) => {
          const sa = solvedAt(b);
          B.el.classList.toggle('solved', sa >= 0);
          B.rows.forEach(({ row, tiles }, r) => {
            row.classList.remove('cur', 'dead');
            let word = '', sc = null;
            if (r < st.guesses.length && (sa < 0 || r <= sa)) { word = st.guesses[r]; sc = score(word, T[b]); }
            else if (r === st.guesses.length && sa < 0 && st.status === 'playing') { word = cur; row.classList.add('cur'); }
            else if (sa >= 0 && r > sa) row.classList.add('dead');
            tiles.forEach((t, c) => {
              t.textContent = word[c] || '';
              t.className = 'ff-tile' + (word[c] ? ' filled' : '') + (sc ? ' ' + sc[c] : '');
              if (sc && r === animRow) { t.style.animationDelay = (c * 90) + 'ms'; t.classList.add('reveal'); }
            });
          });
          if (st.status === 'lost' && sa < 0) B.el.dataset.ans = T[b].toUpperCase(); else delete B.el.dataset.ans;
        });
        const rank = { absent: 1, present: 2, correct: 3 };
        for (const ch in kb.keys) {
          const qs = kb.keys[ch].querySelectorAll('.ff-q i');
          let allDead = true;
          T.forEach((tw, b) => {
            const sa = solvedAt(b); let best = '';
            st.guesses.forEach((g, r) => { if (sa >= 0 && r > sa) return; const sc = score(g, tw); for (let i = 0; i < 5; i++) if (g[i] === ch && (!best || rank[sc[i]] > rank[best])) best = sc[i]; });
            qs[b].className = (best || '') + (sa >= 0 ? ' done' : '');
            if (best !== 'absent' && sa < 0) allDead = false;
          });
          const used = st.guesses.some(g => g.includes(ch));
          kb.keys[ch].classList.toggle('dead', used && allDead);
        }
        msg.textContent = st.status === 'won' ? `Solved all four in ${st.guesses.length}!` : st.status === 'lost' ? 'Out of guesses. The missing words are shown on their boards.' : `${MAXG - st.guesses.length} guesses left`;
      }
      function shake() { boards.forEach(B => { const r = B.rows[st.guesses.length]; if (r) { r.row.classList.remove('shake'); void r.row.offsetWidth; r.row.classList.add('shake'); } }); vibrate(70); }
      function submit() {
        if (cur.length < 5) { shake(); toast('Not enough letters'); return; }
        if (!valid(cur)) { shake(); toast('Not in word list'); return; }
        st.guesses.push(cur); cur = '';
        const n = st.guesses.length;
        const allSolved = T.every((_, b) => solvedAt(b) >= 0);
        if (allSolved) st.status = 'won'; else if (n >= MAXG) st.status = 'lost';
        store.set(key, st);
        busy = true; draw(n - 1);
        App.later(() => {
          busy = false;
          if (st.status === 'won') { statsRecord('fourfold', day, true, n); celebrate(); showEnd(); }
          else if (st.status === 'lost') { statsRecord('fourfold', day, false); showEnd(); }
        }, 450);
      }
      function showEnd() {
        if (root.querySelector('.ff-end')) return;
        root.querySelector('.ff-wrap').appendChild(h('div', { class: 'ff-end' },
          h('button', { class: 'btn primary', onclick: () => {
            const nums = T.map((_, b) => { const sa = solvedAt(b); return sa >= 0 ? EM[sa + 1] : '🟥'; });
            shareResult(`${SITE_NAME} · Fourfold ${App.curLabel}\n${nums[0]}${nums[1]}\n${nums[2]}${nums[3]}`);
          } }, 'Share'),
          h('button', { class: 'btn', onclick: () => App.games.fourfold.stats() }, 'Stats')));
      }
      function onKey(k) {
        if (busy || st.status !== 'playing') return;
        if (k === 'Enter') return submit();
        if (k === 'Backspace') { cur = cur.slice(0, -1); draw(); return; }
        if (/^[a-z]$/.test(k) && cur.length < 5) { cur += k; draw(); }
      }
      App.setKeyHandler((e) => {
        if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); onKey(e.key); }
        else if (/^[a-zA-Z]$/.test(e.key)) onKey(e.key.toLowerCase());
      });
      draw();
      if (st.status !== 'playing') showEnd();
    }
  });
})();
