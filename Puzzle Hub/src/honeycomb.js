/* ===== Honeycomb: make words from seven letters ===== */
(() => {
  const PUZ = DATA.bee;
  const RANKS = [['Starter', 0], ['Warming Up', 2], ['Getting There', 5], ['Decent', 8], ['Solid', 15], ['Nice', 25], ['Great', 40], ['Amazing', 50], ['Brilliant', 70], ['Perfect Hive', 100]];
  const scoreWord = (w) => (w.length === 4 ? 1 : w.length) + (new Set(w).size === 7 ? 7 : 0);
  const cache = {};
  function beeWords(i) {
    if (cache[i]) return cache[i];
    const P = PUZ[i], letters = P.center + P.outer;
    return (cache[i] = dictWords().filter(w => w.length >= 4 && w.includes(P.center) && [...w].every(c => letters.includes(c))));
  }
  App.register('honeycomb', {
    name: 'Honeycomb', color: '#f2b233', icon: ICONS.honeycomb,
    tagline: 'How many words can you make with seven letters?',
    pool: PUZ.length,
    isStarted: (i) => (store.get('hc:' + i, {}).found || []).length > 0,
    isSolved: (i) => { const s = store.get('hc:' + i, null); if (!s) return false; const max = beeWords(i).reduce((a, w) => a + scoreWord(w), 0); return s.found.reduce((a, w) => a + scoreWord(w), 0) >= Math.round(max * 0.7); },
    help: `<p>Create words using letters from the hive.</p>
      <ul><li>Words must contain at least 4 letters.</li><li>Words must include the center letter.</li><li>Letters can be used more than once.</li><li>Proper nouns, hyphenated words and offensive words are not included.</li></ul>
      <p><b>Score points</b> to increase your rank.</p>
      <ul><li>4-letter words are worth 1 point each.</li><li>Longer words earn 1 point per letter.</li><li>Each puzzle includes at least one word that uses every letter, worth 7 extra points.</li></ul>
      <p>Reach <b>Brilliant</b> (70% of the points) to mark the puzzle as solved on the home screen.</p>`,
    render(root, idx) {
      const P = PUZ[idx];
      const key = 'hc:' + idx;
      const words = beeWords(idx);
      const wordSet = new Set(words);
      const letters = P.center + P.outer;
      const maxScore = words.reduce((a, w) => a + scoreWord(w), 0);
      const st = store.get(key, { found: [] });
      let outer = P.outer.split('');
      let input = '';
      const inputEl = h('div', { class: 'hc-input' });
      const hive = h('div', { class: 'hc-hive' });
      const rankName = h('span', { class: 'hc-rank-name' });
      const rankBar = h('div', { class: 'hc-rank-bar' });
      const scoreEl = h('span', { class: 'hc-score' });
      const foundHead = h('button', { class: 'hc-found-head', onclick: () => foundBox.classList.toggle('open') });
      const foundList = h('div', { class: 'hc-found-list' });
      const foundBox = h('div', { class: 'hc-found' }, foundHead, foundList);
      const rankRow = h('button', { class: 'hc-rank', onclick: showRanks }, rankName, rankBar, scoreEl);
      root.append(h('div', { class: 'hc-wrap' },
        h('div', { class: 'hc-top' }, rankRow, foundBox),
        h('div', { class: 'hc-play' }, inputEl, hive,
          h('div', { class: 'hc-btns' },
            h('button', { class: 'btn', onclick: () => { input = input.slice(0, -1); drawInput(); } }, 'Delete'),
            h('button', { class: 'btn round', 'aria-label': 'Shuffle', onclick: () => { outer = shuffle(outer); drawHive(true); }, html: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>' }),
            h('button', { class: 'btn', onclick: submit }, 'Enter')),
          h('button', { class: 'link-btn', onclick: giveUp }, 'Show all answers'))));
      const hexPos = [[0, 0], [0, -1], [0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5]];
      function drawHive(anim) {
        hive.innerHTML = '';
        const ls = [P.center, ...outer];
        ls.forEach((ch, i) => {
          const [x, y] = hexPos[i];
          const cell = h('button', { class: 'hc-cell' + (i === 0 ? ' center' : '') + (anim && i ? ' fade' : ''), style: { left: `calc(50% + ${x * 34}% - 18%)`, top: `calc(50% + ${y * 34}% - 15.6%)` }, onclick: () => add(ch) },
            h('span', {}, ch.toUpperCase()));
          hive.appendChild(cell);
        });
      }
      function drawInput() {
        inputEl.innerHTML = '';
        for (const ch of input) inputEl.appendChild(h('span', { class: ch === P.center ? 'c' : letters.includes(ch) ? '' : 'bad' }, ch.toUpperCase()));
        inputEl.appendChild(h('span', { class: 'caret' }));
      }
      function curScore() { return st.found.reduce((a, w) => a + scoreWord(w), 0); }
      function rankFor(s) { let r = 0; RANKS.forEach(([n, p], i) => { if (s >= Math.round(maxScore * p / 100)) r = i; }); return r; }
      function drawStatus() {
        const s = curScore(), r = rankFor(s);
        rankName.textContent = RANKS[r][0];
        rankBar.innerHTML = '';
        RANKS.forEach((_, i) => rankBar.appendChild(h('i', { class: i < r ? 'past' : i === r ? 'now' : '' }, i === r ? String(s) : '')));
        scoreEl.textContent = '';
        const sorted = st.found.slice().sort();
        foundHead.innerHTML = '';
        foundHead.append(h('span', {}, `You have found ${st.found.length} word${st.found.length === 1 ? '' : 's'}`), h('span', { class: 'hc-peek' }, sorted.slice(-6).map(w => w[0].toUpperCase() + w.slice(1)).join('  ')), h('span', { class: 'chev' }, '▾'));
        foundList.innerHTML = '';
        const ul = h('ul', {});
        sorted.forEach(w => ul.appendChild(h('li', { class: new Set(w).size === 7 ? 'pg' : '' }, w[0].toUpperCase() + w.slice(1))));
        foundList.appendChild(ul);
      }
      function add(ch) { if (input.length >= 19) return; input += ch; drawInput(); }
      function fail(msg) { toast(msg, 1100); inputEl.classList.remove('shake'); void inputEl.offsetWidth; inputEl.classList.add('shake'); App.later(() => { input = ''; drawInput(); }, 500); }
      function submit() {
        const w = input;
        if (!w) return;
        if (w.length < 4) return fail('Too short');
        if ([...w].some(c => !letters.includes(c))) return fail('Bad letters');
        if (!w.includes(P.center)) return fail('Missing center letter');
        if (st.found.includes(w)) return fail('Already found');
        if (!wordSet.has(w)) return fail('Not in word list');
        const before = rankFor(curScore());
        st.found.push(w); store.set(key, st);
        const pts = scoreWord(w);
        const pang = new Set(w).size === 7;
        toast(pang ? `Pangram! +${pts}` : (w.length === 4 ? 'Good! +1' : w.length < 7 ? `Nice! +${pts}` : `Awesome! +${pts}`), 1200);
        input = ''; drawInput(); drawStatus();
        const after = rankFor(curScore());
        if (after > before && after >= 8) { App.later(() => { celebrate(); toast(`You reached ${RANKS[after][0]}!`, 2200); }, 600); }
      }
      function showRanks() {
        const s = curScore();
        modal('Rankings', h('div', {}, h('p', {}, 'Ranks are based on a percentage of possible points in a puzzle. The minimum scores for this puzzle are:'),
          h('table', { class: 'hc-ranks' }, ...RANKS.slice().reverse().map(([n, p]) => h('tr', { class: s >= Math.round(maxScore * p / 100) ? 'got' : '' }, h('td', {}, n), h('td', {}, String(Math.round(maxScore * p / 100))))))));
      }
      function giveUp() {
        const box = h('div', {}, h('p', {}, `This puzzle has ${words.length} words worth ${maxScore} points. Found words are checked.`),
          h('ul', { class: 'hc-all' }, ...words.map(w => h('li', { class: (st.found.includes(w) ? 'got ' : '') + (new Set(w).size === 7 ? 'pg' : '') }, w))));
        modal('All answers', box, { wide: true });
      }
      App.setKeyHandler((e) => {
        const k = e.key;
        if (k === 'Enter') { e.preventDefault(); submit(); }
        else if (k === 'Backspace') { e.preventDefault(); input = input.slice(0, -1); drawInput(); }
        else if (k === ' ') { e.preventDefault(); outer = shuffle(outer); drawHive(true); }
        else if (/^[a-zA-Z]$/.test(k)) add(k.toLowerCase());
      });
      drawHive(); drawInput(); drawStatus();
    }
  });
})();
