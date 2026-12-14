/* ===== Linkup: sort sixteen words into four groups of four ===== */
(() => {
  const LEVEL_COLORS = ['#f9c74f', '#7dcfb6', '#79a7f2', '#c38df0'];
  const LEVEL_EMOJI = ['🟨', '🟩', '🟦', '🟪'];
  function make(id, name, puzzles, color, icon, tagline) {
    App.register(id, {
      name, color, icon, tagline,
      pool: puzzles.length,
      isSolved: (i) => store.get(id + ':' + i, {}).status === 'won',
      isStarted: (i) => (store.get(id + ':' + i, {}).guesses || []).length > 0,
      help: `<p>Find groups of four items that share something in common.</p>
        <p>Select four items and tap <b>Submit</b> to check if your guess is correct. Find all four groups without making 4 mistakes.</p>
        <p><b>Example categories</b></p><ul><li>Fish: Bass, Trout, Salmon, Cod</li><li>___ ball: Foot, Basket, Snow, Meat</li></ul>
        <p>Categories will always be more specific than "5-letter words" or "names". Each puzzle has exactly one solution, so watch out for words that seem to fit more than one group.</p>
        <p>Each group gets a color, from <span class="lu-chip" style="background:${LEVEL_COLORS[0]}">most direct</span> to <span class="lu-chip" style="background:${LEVEL_COLORS[3]}">trickiest</span>.</p>`,
      stats() { modal('Statistics', statsView(id, ['Perfect', '1 mistake', '2 mistakes', '3 mistakes'])); },
      render(root, idx) {
        const P = puzzles[idx];
        const key = id + ':' + idx;
        const allWords = P.groups.flatMap(g => g.words);
        const st = store.get(key, null) || { order: shuffle(allWords, rng(hashStr(id + idx))), solved: [], guesses: [], mistakes: 0, status: 'playing' };
        let sel = [];
        const solvedWrap = h('div', { class: 'lu-solved' });
        const grid = h('div', { class: 'lu-grid' });
        const dots = h('div', { class: 'lu-dots' });
        const btnShuffle = h('button', { class: 'btn', onclick: () => { st.order = shuffle(st.order); save(); drawGrid(); } }, 'Shuffle');
        const btnDesel = h('button', { class: 'btn', onclick: () => { sel = []; drawGrid(); } }, 'Deselect all');
        const btnSubmit = h('button', { class: 'btn primary', onclick: submit }, 'Submit');
        const controls = h('div', { class: 'lu-controls' }, btnShuffle, btnDesel, btnSubmit);
        const after = h('div', { class: 'lu-after' });
        root.append(h('div', { class: 'lu-wrap' }, h('p', { class: 'lu-prompt' }, 'Create four groups of four!'), solvedWrap, grid,
          h('div', { class: 'lu-mistakes' }, 'Mistakes remaining: ', dots), controls, after));
        function save() { store.set(key, st); }
        const fit = (w) => { const L = w.length; return L <= 6 ? '' : L <= 8 ? 'm' : L <= 10 ? 's' : 'xs'; };
        function groupBar(g, anim) {
          return h('div', { class: 'lu-bar' + (anim ? ' pop' : ''), style: { background: LEVEL_COLORS[g.level] } },
            h('div', { class: 'lu-bar-name' }, g.name), h('div', { class: 'lu-bar-words' }, g.words.join(', ')));
        }
        function drawSolved(animLast) {
          solvedWrap.innerHTML = '';
          st.solved.forEach((gi, i) => solvedWrap.appendChild(groupBar(P.groups[gi], animLast && i === st.solved.length - 1)));
        }
        function drawGrid() {
          grid.innerHTML = '';
          const solvedWords = new Set(st.solved.flatMap(gi => P.groups[gi].words));
          st.order.filter(w => !solvedWords.has(w)).forEach(w => {
            grid.appendChild(h('button', { class: 'lu-tile ' + fit(w) + (sel.includes(w) ? ' sel' : ''), 'data-w': w, onclick: () => toggle(w) }, w));
          });
          dots.innerHTML = '';
          for (let i = 0; i < 4; i++) dots.appendChild(h('span', { class: 'lu-dot' + (i < 4 - st.mistakes ? '' : ' used') }));
          btnSubmit.disabled = sel.length !== 4 || st.status !== 'playing';
          btnDesel.disabled = !sel.length;
          controls.style.display = st.status === 'playing' ? '' : 'none';
        }
        function toggle(w) {
          if (st.status !== 'playing') return;
          if (sel.includes(w)) sel = sel.filter(x => x !== w);
          else if (sel.length < 4) sel.push(w);
          drawGrid();
        }
        function finish(won) {
          st.status = won ? 'won' : 'lost'; save();
          statsRecord(id, idx, won, won ? ['Perfect', '1 mistake', '2 mistakes', '3 mistakes'][st.mistakes] : null);
          drawGrid(); showAfter();
          if (won) App.later(() => celebrate(), 300);
        }
        function showAfter() {
          after.innerHTML = '';
          if (st.status === 'playing') return;
          after.append(h('p', { class: 'lu-final' }, st.status === 'won' ? (st.mistakes === 0 ? 'Perfect! No mistakes.' : 'Solved! Nice work.') : 'Next time! Here are the answers.'),
            h('div', { class: 'lu-controls' }, h('button', { class: 'btn primary', onclick: share }, 'Share results'), h('button', { class: 'btn', onclick: () => modal('Statistics', statsView(id, ['Perfect', '1 mistake', '2 mistakes', '3 mistakes'])) }, 'View stats')));
        }
        function submit() {
          if (sel.length !== 4 || st.status !== 'playing') return;
          const keyG = sel.slice().sort().join('|');
          if (st.guesses.some(g => g.slice().sort().join('|') === keyG)) { toast('Already guessed!'); return; }
          st.guesses.push(sel.slice());
          const tiles = sel.map(w => grid.querySelector(`[data-w="${CSS.escape(w)}"]`));
          tiles.forEach((t, i) => App.later(() => { t.classList.remove('hop'); void t.offsetWidth; t.classList.add('hop'); }, i * 90));
          const gi = P.groups.findIndex(g => g.words.every(w => sel.includes(w)));
          App.later(() => {
            if (gi >= 0) {
              st.solved.push(gi); sel = []; save(); drawSolved(true); drawGrid();
              if (st.solved.length === 4) finish(true);
            } else {
              const oneAway = P.groups.some(g => g.words.filter(w => sel.includes(w)).length === 3);
              if (oneAway) toast('One away...');
              tiles.forEach(t => { t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); });
              vibrate(90);
              st.mistakes++; save();
              App.later(() => {
                drawGrid();
                if (st.mistakes >= 4) {
                  sel = [];
                  const rest = P.groups.map((g, i) => i).filter(i => !st.solved.includes(i)).sort((a, b) => P.groups[a].level - P.groups[b].level);
                  let k = 0;
                  const reveal = () => { if (k < rest.length) { st.solved.push(rest[k++]); drawSolved(true); drawGrid(); App.later(reveal, 650); } else finish(false); };
                  reveal();
                }
              }, 450);
            }
          }, 420);
        }
        function share() {
          const lines = st.guesses.map(g => g.map(w => LEVEL_EMOJI[P.groups.find(gr => gr.words.includes(w)).level]).join(''));
          shareResult(`${SITE_NAME} · ${name} · ${App.curLabel}\n${lines.join('\n')}`);
        }
        drawSolved(false); drawGrid(); showAfter();
        App.setKeyHandler((e) => { if (e.key === 'Enter') submit(); });
      }
    });
  }
  make('linkup', 'Linkup', DATA.linkup, '#a77fe0', ICONS.linkup, 'Sort sixteen words into four hidden groups.');
  make('linkupsports', 'Linkup: Sports', DATA.linkupSports, '#ff8f5a', ICONS.linkupSports, 'The grouping game, all about sports.');
})();
