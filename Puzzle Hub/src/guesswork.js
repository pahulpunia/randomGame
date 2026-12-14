/* ===== Guesswork: guess the five-letter word in six tries ===== */
(() => {
  const ANSWERS = DATA.wordle.answers;
  let GUESSES = null;
  const valid = (w) => { if (!GUESSES) GUESSES = new Set(DATA.wordle.guessList()); return GUESSES.has(w) || ANSWERS.includes(w); };
  const WIN_MSG = ['Unreal!', 'Brilliant!', 'Superb!', 'Great job!', 'Nice!', 'Close call!'];
  function score(guess, ans) {
    const res = Array(5).fill('absent'), counts = {};
    for (let i = 0; i < 5; i++) if (guess[i] === ans[i]) res[i] = 'correct'; else counts[ans[i]] = (counts[ans[i]] || 0) + 1;
    for (let i = 0; i < 5; i++) if (res[i] !== 'correct' && counts[guess[i]] > 0) { res[i] = 'present'; counts[guess[i]]--; }
    return res;
  }
  App.register('guesswork', {
    name: 'Guesswork', color: '#3f9d6b', icon: ICONS.guesswork,
    tagline: 'Find the hidden five-letter word in six tries.',
    pool: ANSWERS.length,
    isSolved: (i) => (store.get('gw:' + i, {}).status === 'won'),
    isStarted: (i) => (store.get('gw:' + i, {}).guesses || []).length > 0,
    help: `<p>Guess the hidden word in 6 tries. Each guess must be a real five-letter word.</p>
      <p>After each guess, the tiles change color to show how close you were:</p>
      <div class="gw-help-row"><span class="gw-mini correct">C</span><span class="gw-mini">R</span><span class="gw-mini">A</span><span class="gw-mini">N</span><span class="gw-mini">E</span></div>
      <p><b>C</b> is in the word and in the right spot.</p>
      <div class="gw-help-row"><span class="gw-mini">P</span><span class="gw-mini present">L</span><span class="gw-mini">U</span><span class="gw-mini">S</span><span class="gw-mini">H</span></div>
      <p><b>L</b> is in the word but in a different spot.</p>
      <div class="gw-help-row"><span class="gw-mini">G</span><span class="gw-mini">R</span><span class="gw-mini">A</span><span class="gw-mini absent">P</span><span class="gw-mini">E</span></div>
      <p><b>P</b> is not in the word at all.</p>
      <p><b>Hard mode:</b> any revealed hints must be used in later guesses. Turn it on with the switch under the board.</p>
      <p>Tap the date at the top to play an earlier day.</p>`,
    stats() { modal('Statistics', statsView('guesswork', [1, 2, 3, 4, 5, 6])); },
    render(root, idx) {
      const answer = ANSWERS[idx];
      const key = 'gw:' + idx;
      const st = store.get(key, { guesses: [], status: 'playing' });
      let cur = '';
      let busy = false;
      let hard = store.get('gw:hard', false);
      const board = h('div', { class: 'gw-board' });
      const rows = [];
      for (let r = 0; r < 6; r++) {
        const row = h('div', { class: 'gw-row' });
        const tiles = [];
        for (let c = 0; c < 5; c++) { const t = h('div', { class: 'gw-tile' }, h('div', { class: 'gw-face front' }), h('div', { class: 'gw-face back' })); tiles.push(t); row.appendChild(t); }
        rows.push({ row, tiles }); board.appendChild(row);
      }
      const kb = makeKeyboard(onKey);
      const hardToggle = h('label', { class: 'switch-row' }, h('input', { type: 'checkbox', checked: hard, onchange: (e) => {
        if (st.guesses.length && st.status === 'playing') { e.target.checked = hard; toast('Hard mode can only be changed at the start'); return; }
        hard = e.target.checked; store.set('gw:hard', hard);
      } }), h('span', { class: 'switch' }), 'Hard mode');
      const shareBtn = h('button', { class: 'btn primary', style: { display: 'none' }, onclick: share }, 'Share results');
      root.append(h('div', { class: 'gw-wrap' }, board, h('div', { class: 'gw-under' }, hardToggle, shareBtn)), kb);

      function setTile(r, c, ch, state, flip) {
        const t = rows[r].tiles[c];
        t.querySelector('.front').textContent = ch || '';
        t.querySelector('.back').textContent = ch || '';
        t.classList.toggle('filled', !!ch);
        if (state) {
          t.querySelector('.back').className = 'gw-face back ' + state;
          if (flip) { t.style.transitionDelay = (c * 300) + 'ms'; requestAnimationFrame(() => t.classList.add('flip')); }
          else { t.style.transitionDelay = '0ms'; t.classList.add('flip', 'noanim'); }
        }
      }
      function paintKeys() {
        const rank = { absent: 1, present: 2, correct: 3 }, best = {};
        st.guesses.forEach(g => score(g, answer).forEach((s, i) => { if (!best[g[i]] || rank[s] > rank[best[g[i]]]) best[g[i]] = s; }));
        for (const ch in kb.keys) { kb.keys[ch].classList.remove('correct', 'present', 'absent'); if (best[ch]) kb.keys[ch].classList.add(best[ch]); }
      }
      function drawAll() {
        st.guesses.forEach((g, r) => { const sc = score(g, answer); for (let c = 0; c < 5; c++) setTile(r, c, g[c], sc[c], false); });
        paintKeys();
        if (st.status !== 'playing') { shareBtn.style.display = ''; }
      }
      function drawCur() {
        const r = st.guesses.length; if (r >= 6) return;
        for (let c = 0; c < 5; c++) setTile(r, c, cur[c] || '', null);
      }
      function shake() { const r = rows[st.guesses.length].row; r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); vibrate(80); }
      function hardCheck(g) {
        for (const prev of st.guesses) {
          const sc = score(prev, answer);
          for (let i = 0; i < 5; i++) if (sc[i] === 'correct' && g[i] !== prev[i]) return `Letter ${i + 1} must be ${prev[i].toUpperCase()}`;
          const need = {};
          for (let i = 0; i < 5; i++) if (sc[i] !== 'absent') need[prev[i]] = (need[prev[i]] || 0) + 1;
          for (const ch in need) { const have = g.split('').filter(x => x === ch).length; if (have < need[ch]) return `Guess must contain ${ch.toUpperCase()}`; }
        }
        return null;
      }
      function submit() {
        if (cur.length < 5) { shake(); toast('Not enough letters'); return; }
        if (!valid(cur)) { shake(); toast('Not in word list'); return; }
        if (hard) { const msg = hardCheck(cur); if (msg) { shake(); toast(msg); return; } }
        const r = st.guesses.length, g = cur, sc = score(g, answer);
        st.guesses.push(g); cur = '';
        busy = true;
        for (let c = 0; c < 5; c++) setTile(r, c, g[c], sc[c], true);
        const won = g === answer;
        if (won) st.status = 'won'; else if (st.guesses.length === 6) st.status = 'lost';
        store.set(key, st);
        App.later(() => {
          paintKeys(); busy = false;
          if (won) {
            rows[r].tiles.forEach((t, i) => App.later(() => t.classList.add('bounce'), i * 100));
            toast(WIN_MSG[r], 2200);
            statsRecord('guesswork', idx, true, r + 1);
            shareBtn.style.display = '';
            App.later(() => { celebrate(); modal('Statistics', statsView('guesswork', [1, 2, 3, 4, 5, 6], r + 1)); }, 2000);
          } else if (st.status === 'lost') {
            toast(answer.toUpperCase(), 4000);
            statsRecord('guesswork', idx, false);
            shareBtn.style.display = '';
            App.later(() => modal('Statistics', statsView('guesswork', [1, 2, 3, 4, 5, 6])), 2500);
          }
        }, 1700);
      }
      function onKey(k) {
        if (busy || st.status !== 'playing') return;
        if (k === 'Enter') return submit();
        if (k === 'Backspace') { cur = cur.slice(0, -1); drawCur(); return; }
        if (/^[a-z]$/.test(k) && cur.length < 5) { cur += k; drawCur(); const t = rows[st.guesses.length].tiles[cur.length - 1]; t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
      }
      function share() {
        const n = st.status === 'won' ? st.guesses.length : 'X';
        const em = { correct: '🟩', present: '🟨', absent: '⬛' };
        const lines = st.guesses.map(g => score(g, answer).map(s => em[s]).join(''));
        shareResult(`${SITE_NAME} · Guesswork ${App.curLabel} ${n}/6${hard ? '*' : ''}\n\n${lines.join('\n')}`);
      }
      App.setKeyHandler((e) => {
        const k = e.key;
        if (k === 'Enter' || k === 'Backspace') { e.preventDefault(); onKey(k); }
        else if (/^[a-zA-Z]$/.test(k)) onKey(k.toLowerCase());
      });
      drawAll(); drawCur();
      if (st.status === 'lost') toast(answer.toUpperCase(), 3000);
    }
  });
})();
