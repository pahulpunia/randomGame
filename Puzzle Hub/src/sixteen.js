/* ===== Sixteen: find words in a 4x4 grid of letters ===== */
(() => {
  const N = 4;
  const BAG = 'eeeeeeeeeeeeaaaaaaaaaiiiiiiiioooooooonnnnnnrrrrrrtttttttllllssssssuuuuddddgggcccmmmpppbbhhhffwwyykv';
  const RANKS = [['Rookie', 0], ['Spotter', 5], ['Seeker', 12], ['Finder', 20], ['Sleuth', 30], ['Hawkeye', 40], ['Word Wizard', 60]];
  const SOLVED_AT = 5; // reaching Hawkeye marks the day as solved
  const pts = (w) => w.length >= 8 ? 8 : [0, 0, 0, 0, 1, 2, 3, 5][w.length];
  const cache = {};
  const adj = (a, b) => a !== b && Math.abs(Math.floor(a / N) - Math.floor(b / N)) <= 1 && Math.abs(a % N - b % N) <= 1;
  function solve(grid) {
    const set = new Set(grid);
    const words = dictWords().filter(w => w.length >= 4 && w.length <= 16 && [...w].every(c => set.has(c)));
    const trie = {};
    for (const w of words) { let n = trie; for (const ch of w) n = n[ch] || (n[ch] = {}); n.$ = w; }
    const found = new Set();
    const dfs = (i, node, used) => {
      const n = node[grid[i]]; if (!n) return;
      if (n.$) found.add(n.$);
      used |= 1 << i;
      for (let j = 0; j < N * N; j++) if (!(used & (1 << j)) && adj(i, j)) dfs(j, n, used);
    };
    for (let i = 0; i < N * N; i++) dfs(i, trie, 0);
    return [...found].sort((a, b) => b.length - a.length || a.localeCompare(b));
  }
  function puzzle(day) {
    if (cache[day]) return cache[day];
    for (let k = 0; k < 60; k++) {
      const r = rng(hashStr('sixteen' + day + ':' + k));
      const grid = Array.from({ length: N * N }, () => BAG[Math.floor(r() * BAG.length)]);
      const v = grid.filter(c => 'aeiou'.includes(c)).length;
      if (v < 4 || v > 7) continue;
      const words = solve(grid);
      if (words.length >= 45 && words.length <= 220) return (cache[day] = { grid, words });
    }
    const grid = 'tearsnilohdcupmb'.split(''); return (cache[day] = { grid, words: solve(grid) });
  }
  const total = (ws) => ws.reduce((a, w) => a + pts(w), 0);
  App.register('sixteen', {
    name: 'Sixteen', color: '#ef6f6c', icon: ICONS.sixteen,
    tagline: 'How many words can you trace in 16 letters?',
    pool: null,
    isSolved: (d) => { const s = store.get('sx:' + d, null); if (!s) return false; const P = puzzle(d); return total(s.found) >= Math.ceil(total(P.words) * RANKS[SOLVED_AT][1] / 100); },
    isStarted: (d) => (store.get('sx:' + d, {}).found || []).length > 0,
    help: `<p>Find words by connecting letters that touch, including diagonally. Each letter can be used once per word.</p>
      <ul><li>Words need at least 4 letters.</li><li>Drag across the letters, tap them one by one (tap the last letter again to submit), or type on a keyboard.</li></ul>
      <p><b>Points:</b> 4 letters = 1, 5 = 2, 6 = 3, 7 = 5, and 8 or more = 8. Reach <b>Hawkeye</b> (40% of the points) to mark the day solved.</p>`,
    render(root, day) {
      const P = puzzle(day);
      const key = 'sx:' + day;
      const st = store.get(key, { found: [] });
      const max = total(P.words);
      const wordSet = new Set(P.words);
      let path = [], dragging = false, moved = false, typed = '';
      const wordEl = h('div', { class: 'sx-word' });
      const board = h('div', { class: 'sx-board' });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'sx-lines'); svg.setAttribute('viewBox', '0 0 40 40');
      board.appendChild(svg);
      const cells = P.grid.map((ch, i) => { const c = h('div', { class: 'sx-cell' }, h('span', {}, ch.toUpperCase())); board.appendChild(c); return c; });
      const rankEl = h('div', { class: 'sx-rank' });
      const listEl = h('div', { class: 'sx-list' });
      root.append(h('div', { class: 'sx-wrap' },
        h('div', { class: 'sx-main' }, wordEl, board, h('button', { class: 'link-btn', onclick: showAll }, 'Show all words')),
        h('div', { class: 'sx-side' }, rankEl, listEl)));
      const save = () => store.set(key, st);
      const score = () => total(st.found);
      function rankIdx(s) { let r = 0; RANKS.forEach(([n, p], i) => { if (s >= Math.ceil(max * p / 100)) r = i; }); return r; }
      function drawPath() {
        cells.forEach((c, i) => c.classList.toggle('sel', path.includes(i)));
        svg.innerHTML = '';
        if (path.length > 1) {
          const p = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
          p.setAttribute('points', path.map(i => `${(i % N) * 10 + 5},${Math.floor(i / N) * 10 + 5}`).join(' '));
          p.setAttribute('class', 'sx-line'); svg.appendChild(p);
        }
        const w = path.length ? path.map(i => P.grid[i]).join('') : typed;
        wordEl.textContent = w.toUpperCase();
        wordEl.classList.remove('msg');
      }
      function drawSide() {
        const s = score(), r = rankIdx(s);
        rankEl.innerHTML = '';
        rankEl.append(h('div', { class: 'sx-rank-top' }, h('b', {}, RANKS[r][0]), h('span', {}, `${s} points · ${st.found.length} of ${P.words.length} words`)),
          h('div', { class: 'sx-bar' }, h('i', { style: { width: Math.min(100, s / max * 100) + '%' } }), ...RANKS.slice(1).map(([n, p]) => h('em', { style: { left: p + '%' }, title: n }))));
        listEl.innerHTML = '';
        const sorted = st.found.slice().sort((a, b) => b.length - a.length || a.localeCompare(b));
        listEl.append(h('div', { class: 'sx-list-h' }, 'Your words'), sorted.length ? h('div', { class: 'sx-words' }, ...sorted.map(w => h('span', { class: w.length >= 7 ? 'big' : '' }, w))) : h('p', { class: 'sx-empty' }, 'Words you find will show up here.'));
      }
      function flash(msg, good) { wordEl.textContent = msg; wordEl.classList.add('msg'); wordEl.classList.toggle('good', !!good); App.later(() => { if (!path.length && !typed) { wordEl.textContent = ''; wordEl.classList.remove('msg', 'good'); } }, 900); }
      function submitWord(w, cellsUsed) {
        path = []; typed = ''; drawPath();
        if (w.length < 4) { if (w.length > 1) flash('Too short'); return; }
        if (st.found.includes(w)) { flash('Already found'); return; }
        if (!wordSet.has(w)) { flash('Not in word list'); return; }
        const before = rankIdx(score());
        st.found.push(w); save(); drawSide();
        (cellsUsed || []).forEach((i, k) => App.later(() => { cells[i].classList.remove('pop'); void cells[i].offsetWidth; cells[i].classList.add('pop'); }, k * 35));
        flash(`${w.toUpperCase()} +${pts(w)}`, true);
        const after = rankIdx(score());
        if (after > before && after >= SOLVED_AT) { celebrate(); toast(`You reached ${RANKS[after][0]}!`, 2000); }
      }
      function findPath(w) {
        const go = (i, k, used) => { if (P.grid[i] !== w[k]) return null; const u = used.concat(i); if (k === w.length - 1) return u; for (let j = 0; j < N * N; j++) if (!u.includes(j) && adj(i, j)) { const r = go(j, k + 1, u); if (r) return r; } return null; };
        for (let i = 0; i < N * N; i++) { const r = go(i, 0, []); if (r) return r; }
        return null;
      }
      function cellAt(x, y, strict) {
        const b = board.getBoundingClientRect(); const cw = b.width / N;
        const c = Math.floor((x - b.left) / cw), r = Math.floor((y - b.top) / cw);
        if (r < 0 || r >= N || c < 0 || c >= N) return -1;
        if (strict && Math.hypot(x - (b.left + (c + .5) * cw), y - (b.top + (r + .5) * cw)) > cw * .42) return -1;
        return r * N + c;
      }
      let tapLast = false, startCell = -1;
      board.addEventListener('pointerdown', (e) => {
        const i = cellAt(e.clientX, e.clientY, false); if (i < 0) return;
        e.preventDefault(); typed = '';
        board.setPointerCapture && board.setPointerCapture(e.pointerId);
        tapLast = path.length > 1 && i === path[path.length - 1];
        dragging = true; moved = false; startCell = i;
        if (tapLast) return;
        if (path.includes(i)) path = path.slice(0, path.indexOf(i) + 1);
        else if (path.length && adj(path[path.length - 1], i)) path.push(i);
        else path = [i];
        drawPath();
      });
      board.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const i = cellAt(e.clientX, e.clientY, true); if (i < 0) return;
        const last = path[path.length - 1]; if (i === last) return;
        if (path.length > 1 && i === path[path.length - 2]) { path.pop(); moved = true; drawPath(); return; }
        if (!path.includes(i) && adj(last, i)) { path.push(i); moved = true; drawPath(); }
      });
      board.addEventListener('pointerup', () => {
        if (!dragging) return; dragging = false;
        if (moved || tapLast) { const p = path.slice(); submitWord(p.map(i => P.grid[i]).join(''), p); }
      });
      board.addEventListener('pointercancel', () => { dragging = false; });
      function showAll() {
        modal('All words', h('div', {}, h('p', {}, `${P.words.length} words worth ${max} points. Found words are checked.`),
          h('ul', { class: 'hc-all' }, ...P.words.slice().sort().map(w => h('li', { class: st.found.includes(w) ? 'got' : '' }, w)))), { wide: true });
      }
      App.setKeyHandler((e) => {
        const k = e.key;
        if (k === 'Enter') { e.preventDefault(); if (path.length) { const p = path.slice(); submitWord(p.map(i => P.grid[i]).join(''), p); } else if (typed) { const p = findPath(typed); if (!p && typed.length >= 4) { const w = typed; path = []; typed = ''; drawPath(); flash(`Can't trace ${w.toUpperCase()}`); } else submitWord(typed, p); } }
        else if (k === 'Backspace') { e.preventDefault(); if (path.length) path.pop(); else typed = typed.slice(0, -1); drawPath(); }
        else if (k === 'Escape') { path = []; typed = ''; drawPath(); }
        else if (/^[a-zA-Z]$/.test(k)) { path = []; typed += k.toLowerCase(); drawPath(); const p = findPath(typed); cells.forEach((c, i) => c.classList.toggle('sel', !!p && p.includes(i))); }
      });
      drawPath(); drawSide();
      window.__sxDebug = { words: P.words, grid: P.grid };
    }
  });
})();
