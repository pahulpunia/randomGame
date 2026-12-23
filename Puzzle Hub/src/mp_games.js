/* ===== Multiplayer games ===== */

/* ---------- Four in a Row ---------- */
(() => {
  const W = 7, H = 6;
  function winLine(b, i) {
    const x0 = i % W, y0 = Math.floor(i / W), v = b[i];
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const line = [i];
      for (const sg of [1, -1]) {
        let x = x0 + dx * sg, y = y0 + dy * sg;
        while (x >= 0 && x < W && y >= 0 && y < H && b[y * W + x] === v) { line.push(y * W + x); x += dx * sg; y += dy * sg; }
      }
      if (line.length >= 4) return line;
    }
    return null;
  }
  let lastShown = null;
  registerLive({
    id: 'fourrow', name: 'Four in a Row', color: '#e5484d', icon: ICONS.fourrow,
    tagline: 'Drop discs and line up four. Play a friend.',
    blurb: 'Take turns dropping discs. The first to get four in a row, across, down or diagonally, wins.',
    min: 2, max: 2, local: true,
    help: `<p>Two players take turns dropping a disc into one of the seven columns. It falls to the lowest open spot.</p>
      <p>Get <b>four of your discs in a row</b>, across, down or diagonally, to win. If the board fills up first, it's a draw.</p>
      <p><b>Playing with a friend:</b> tap <b>Create a room</b> and send them the 4-letter code (or the invite link). They open Four in a Row and tap <b>Join</b>. You can also pass one device back and forth.</p>`,
    init(players, r, prev) {
      const start = prev ? 1 - prev.start : 0;
      return { board: Array(W * H).fill(-1), turn: start, start, last: -1, win: null, line: [], scores: prev ? prev.scores.slice() : [0, 0] };
    },
    turnPid: (s) => s.players[s.turn].id,
    turnSeat: (s) => s.turn,
    reduce(s, a, pid) {
      if (typeof a.col !== 'number' || a.col < 0 || a.col >= W || s.players[s.turn].id !== pid) return null;
      let idx = -1;
      for (let y = H - 1; y >= 0; y--) if (s.board[y * W + a.col] < 0) { idx = y * W + a.col; break; }
      if (idx < 0) return null;
      const n = Object.assign({}, s, { board: s.board.slice(), last: idx, scores: s.scores.slice() });
      n.board[idx] = s.turn;
      const line = winLine(n.board, idx);
      if (line) { n.phase = 'over'; n.win = s.turn; n.line = line; n.scores[s.turn]++; }
      else if (n.board.every(v => v >= 0)) { n.phase = 'over'; n.win = 'draw'; }
      else n.turn = 1 - s.turn;
      return n;
    },
    view(box, ctx) {
      const { s, me, local } = ctx;
      const myTurn = s.phase === 'play' && (local || s.turn === me);
      box.appendChild(mpScores(ctx, s.scores, s.turn));
      if (s.phase === 'over') {
        const t = s.win === 'draw' ? "It's a draw!" : local ? `${s.players[s.win].name} wins!` : s.win === me ? 'You win! 🎉' : me < 0 ? `${s.players[s.win].name} wins!` : `${s.players[s.win].name} wins this one`;
        box.appendChild(h('div', { class: 'mp-turn big' }, t));
      } else box.appendChild(mpTurnLine(ctx, s.turn));
      const key = JSON.stringify([s.last, s.board.filter(v => v >= 0).length, s.players.map(p => p.id)]);
      const fresh = key !== lastShown; lastShown = key;
      const board = h('div', { class: 'fr-board' + (myTurn ? ' live' : ''), style: { '--me': ctx.color(local ? s.turn : Math.max(0, me)) } });
      for (let x = 0; x < W; x++) {
        const col = h('button', { class: 'fr-col', 'aria-label': 'Column ' + (x + 1), disabled: !myTurn || s.board[x] >= 0, onclick: () => ctx.act({ col: x }) });
        for (let y = 0; y < H; y++) {
          const i = y * W + x, v = s.board[i];
          const cell = h('div', { class: 'fr-cell' });
          if (v >= 0) {
            const disc = h('i', { class: 'fr-disc' + (s.line.includes(i) ? ' win' : ''), style: { background: ctx.color(v) } });
            if (i === s.last && fresh && motionOK()) { disc.classList.add('drop'); disc.style.setProperty('--rows', y + 1); }
            cell.appendChild(disc);
          }
          col.appendChild(cell);
        }
        board.appendChild(col);
      }
      box.appendChild(board);
      if (s.phase === 'over' && fresh && s.win !== 'draw' && (local || s.win === me)) celebrate(null, { noNext: true });
      App.setKeyHandler((e) => { const n = +e.key; if (myTurn && n >= 1 && n <= 7) ctx.act({ col: n - 1 }); });
    }
  });
})();

/* ---------- Dots and Boxes ---------- */
(() => {
  const geo = (s) => { const HN = (s.R + 1) * s.C; return { HN, edges: (r, c) => [r * s.C + c, (r + 1) * s.C + c, HN + r * (s.C + 1) + c, HN + r * (s.C + 1) + c + 1] }; };
  function boxesOf(s, l) {
    const { HN } = geo(s), out = [];
    if (l < HN) { const r = Math.floor(l / s.C), c = l % s.C; if (r > 0) out.push([r - 1, c]); if (r < s.R) out.push([r, c]); }
    else { const j = l - HN, r = Math.floor(j / (s.C + 1)), c = j % (s.C + 1); if (c > 0) out.push([r, c - 1]); if (c < s.C) out.push([r, c]); }
    return out;
  }
  let lastShown = null;
  registerLive({
    id: 'dotsboxes', name: 'Dots & Boxes', color: '#3b82f6', icon: ICONS.dotsboxes,
    tagline: 'Draw lines, close boxes, steal turns. 2 to 4 players.',
    blurb: 'Take turns drawing a line between two dots. Close a box to claim it and go again. Most boxes wins.',
    min: 2, max: 4, local: 2,
    help: `<p>Players take turns drawing one line between two neighboring dots.</p>
      <p>If your line <b>closes a box</b>, the box is yours and you <b>go again</b>. When every box is claimed, whoever has the most wins.</p>
      <p>Tip: try not to draw the third side of a box. That hands it to the next player!</p>
      <p>Two players get a 4×4 board; three or four players get 5×5. Create a room and share the code, or pass one device around.</p>`,
    init(players, r, prev) {
      const n = players.length, R = n <= 2 ? 4 : 5, C = R;
      const start = prev ? (prev.start + 1) % n : 0;
      return { R, C, lines: Array((R + 1) * C + R * (C + 1)).fill(-1), boxes: Array(R * C).fill(-1), turn: start, start, last: -1,
        scores: Array(n).fill(0), wins: prev && prev.wins && prev.wins.length === n ? prev.wins.slice() : Array(n).fill(0), winners: [] };
    },
    turnPid: (s) => s.players[s.turn].id,
    turnSeat: (s) => s.turn,
    reduce(s, a, pid) {
      const l = a.line;
      if (typeof l !== 'number' || l < 0 || l >= s.lines.length || s.lines[l] >= 0 || s.players[s.turn].id !== pid) return null;
      const n = Object.assign({}, s, { lines: s.lines.slice(), boxes: s.boxes.slice(), scores: s.scores.slice(), last: l });
      n.lines[l] = s.turn;
      const { edges } = geo(s);
      let got = false;
      for (const [r, c] of boxesOf(s, l)) {
        const b = r * s.C + c;
        if (n.boxes[b] < 0 && edges(r, c).every(e => n.lines[e] >= 0)) { n.boxes[b] = s.turn; n.scores[s.turn]++; got = true; }
      }
      if (!got) n.turn = (s.turn + 1) % s.players.length;
      if (n.boxes.every(b => b >= 0)) {
        const best = Math.max(...n.scores);
        n.winners = n.scores.map((v, i) => v === best ? i : -1).filter(i => i >= 0);
        n.wins = s.wins.slice(); if (n.winners.length === 1) n.wins[n.winners[0]]++;
        n.phase = 'over';
      }
      return n;
    },
    view(box, ctx) {
      const { s, me, local } = ctx;
      const myTurn = s.phase === 'play' && (local || s.turn === me);
      box.appendChild(mpScores(ctx, s.scores, s.turn));
      if (s.phase === 'over') {
        const w = s.winners;
        const t = w.length > 1 ? "It's a tie!" : local || me < 0 ? `${s.players[w[0]].name} wins!` : w[0] === me ? 'You win! 🎉' : `${s.players[w[0]].name} wins`;
        box.appendChild(h('div', { class: 'mp-turn big' }, t, s.wins.some(x => x) ? h('span', { class: 'mp-series' }, 'Series: ' + s.players.map((p, i) => `${p.name} ${s.wins[i]}`).join(' · ')) : null));
      } else box.appendChild(mpTurnLine(ctx, s.turn));
      const key = s.last + ':' + s.lines.filter(x => x >= 0).length;
      const fresh = key !== lastShown; lastShown = key;
      const U = 60, P = 18, Wd = P * 2 + s.C * U, Ht = P * 2 + s.R * U;
      const { HN } = geo(s);
      let svg = `<svg viewBox="0 0 ${Wd} ${Ht}" class="db-svg">`;
      for (let r = 0; r < s.R; r++) for (let c = 0; c < s.C; c++) {
        const o = s.boxes[r * s.C + c];
        if (o >= 0) svg += `<g class="db-box${fresh && motionOK() ? ' pop' : ''}"><rect x="${P + c * U + 4}" y="${P + r * U + 4}" width="${U - 8}" height="${U - 8}" rx="6" fill="${ctx.color(o)}" opacity=".26"/><text x="${P + c * U + U / 2}" y="${P + r * U + U / 2 + 7}" text-anchor="middle" font-size="21" font-weight="800" fill="${ctx.color(o)}">${(s.players[o].name[0] || '?').toUpperCase().replace(/[<&]/g, '')}</text></g>`;
      }
      const line = (l, x1, y1, x2, y2) => {
        const o = s.lines[l];
        if (o >= 0) return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ctx.color(o)}" stroke-width="7" stroke-linecap="round" class="${l === s.last ? 'db-last' : ''}"/>`;
        return `<g class="db-open" data-l="${l}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="hit" stroke="transparent" stroke-width="26"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="vis" stroke-width="6" stroke-linecap="round"/></g>`;
      };
      for (let r = 0; r <= s.R; r++) for (let c = 0; c < s.C; c++) svg += line(r * s.C + c, P + c * U, P + r * U, P + (c + 1) * U, P + r * U);
      for (let r = 0; r < s.R; r++) for (let c = 0; c <= s.C; c++) svg += line(HN + r * (s.C + 1) + c, P + c * U, P + r * U, P + c * U, P + (r + 1) * U);
      for (let r = 0; r <= s.R; r++) for (let c = 0; c <= s.C; c++) svg += `<circle cx="${P + c * U}" cy="${P + r * U}" r="6.5" class="db-dot"/>`;
      svg += '</svg>';
      const wrap = h('div', { class: 'db-board' + (myTurn ? ' live' : ''), style: { '--me': ctx.color(s.turn) }, html: svg });
      wrap.addEventListener('click', (e) => { const g = e.target.closest('[data-l]'); if (g && myTurn) ctx.act({ line: +g.dataset.l }); });
      box.appendChild(wrap);
      if (s.phase === 'over' && fresh && s.winners.length === 1 && (local || s.winners[0] === me)) celebrate(null, { noNext: true });
    }
  });
})();

/* ---------- Word Duel: race to the same hidden word ---------- */
(() => {
  const ANSWERS = DATA.wordle.answers;
  let GUESSES = null;
  const valid = (w) => { if (!GUESSES) GUESSES = new Set(DATA.wordle.guessList()); return GUESSES.has(w) || ANSWERS.includes(w); };
  function score(guess, ans) {
    const res = Array(5).fill('b'), counts = {};
    for (let i = 0; i < 5; i++) if (guess[i] === ans[i]) res[i] = 'g'; else counts[ans[i]] = (counts[ans[i]] || 0) + 1;
    for (let i = 0; i < 5; i++) if (res[i] !== 'g' && counts[guess[i]] > 0) { res[i] = 'y'; counts[guess[i]]--; }
    return res.join('');
  }
  const CLS = { g: 'correct', y: 'present', b: 'absent' };
  const ui = { typed: '', round: null, sent: -1, shownOver: null };
  registerLive({
    id: 'wordduel', name: 'Word Duel', color: '#3f9d6b', icon: ICONS.wordduel,
    tagline: 'Everyone races to the same hidden word. 2 to 6 players.',
    blurb: 'Everyone gets the same secret word. You see how close your friends are, but not their letters. First to solve it wins.',
    min: 2, max: 6, local: false,
    help: `<p>Everyone in the room gets the <b>same hidden five-letter word</b> and six guesses.</p>
      <p>Tiles turn <b style="color:var(--good)">green</b> (right letter, right spot), <b style="color:var(--near)">yellow</b> (in the word, wrong spot) or <b>black</b> (not in the word).</p>
      <p>You can watch everyone else's colors as they guess, but not their letters. <b>The first player to solve it wins.</b></p>
      <p>Create a room and share the code with up to five friends.</p>`,
    init(players, r, prev) {
      const boards = {}; players.forEach(p => { boards[p.id] = []; });
      return { secret: ANSWERS[Math.floor(r() * ANSWERS.length)], round: NetRoom.randId(6), boards, out: {}, winner: null, wins: prev ? Object.assign({}, prev.wins) : {} };
    },
    reduce(s, a, pid) {
      const w = String(a.guess || '').toLowerCase();
      const rows = s.boards[pid] || [];
      if (!/^[a-z]{5}$/.test(w) || !valid(w) || rows.length >= 6 || s.out[pid]) return null;
      const p = score(w, s.secret);
      const n = Object.assign({}, s, { boards: Object.assign({}, s.boards, { [pid]: rows.concat([{ w, p }]) }), out: Object.assign({}, s.out) });
      if (p === 'ggggg') { n.phase = 'over'; n.winner = pid; n.wins = Object.assign({}, s.wins, { [pid]: (s.wins[pid] || 0) + 1 }); }
      else if (rows.length + 1 >= 6) {
        n.out[pid] = 1;
        if (s.players.every(pl => n.out[pl.id])) n.phase = 'over';
      }
      return n;
    },
    view(box, ctx) {
      const { s, me } = ctx;
      const myId = me >= 0 ? s.players[me].id : null;
      const mine = myId ? s.boards[myId] || [] : [];
      if (ui.round !== s.round) { ui.round = s.round; ui.typed = ''; ui.sent = -1; }
      if (ui.sent >= 0 && mine.length > ui.sent) { ui.sent = -1; ui.typed = ''; }
      const canType = s.phase === 'play' && me >= 0 && !s.out[myId] && mine.length < 6 && ui.sent < 0;
      const winnerIdx = s.winner ? s.players.findIndex(p => p.id === s.winner) : -1;
      let status;
      if (s.phase === 'over') {
        const word = h('b', { class: 'wd-word' }, s.secret.toUpperCase());
        status = h('div', { class: 'mp-turn big' }, winnerIdx < 0 ? h('span', {}, 'Nobody got it! The word was ', word)
          : h('span', {}, s.winner === myId ? 'You got it first! 🎉 ' : `${s.players[winnerIdx].name} got it first. `, 'The word was ', word));
      } else status = h('div', { class: 'mp-turn' }, me < 0 ? 'Watching the race' : s.out[myId] ? "You're out of guesses. Watch the others!" : 'Race! First to find the word wins.');
      box.appendChild(status);
      // everyone else: colors only (letters show once the round is over)
      const others = s.players.map((p, i) => [p, i]).filter(([p]) => p.id !== myId);
      box.appendChild(h('div', { class: 'wd-others' }, ...others.map(([p, i]) => {
        const rows = s.boards[p.id] || [];
        const mini = h('div', { class: 'wd-mini' });
        for (let r = 0; r < 6; r++) {
          const row = rows[r];
          for (let c = 0; c < 5; c++) mini.appendChild(h('i', { class: row ? CLS[row.p[c]] : '' }, s.phase === 'over' && row ? row.w[c].toUpperCase() : ''));
        }
        const tag = s.winner === p.id ? '🏆 solved' : s.out[p.id] ? 'out' : ctx.away(i) ? 'reconnecting…' : `${rows.length}/6`;
        return h('div', { class: 'wd-other' + (s.winner === p.id ? ' won' : '') }, h('div', { class: 'wd-oname' }, h('i', { class: 'mp-dot', style: { background: ctx.color(i) } }), p.name, h('em', {}, tag), s.wins[p.id] ? h('span', { class: 'wd-w' }, '★' + s.wins[p.id]) : null), mini);
      })));
      if (me < 0) return;
      // my board
      const grid = h('div', { class: 'wd-grid' });
      const fresh = ui.shownRows !== mine.length + ':' + s.round; ui.shownRows = mine.length + ':' + s.round;
      for (let r = 0; r < 6; r++) {
        const row = mine[r];
        const typing = !row && r === mine.length;
        for (let c = 0; c < 5; c++) {
          const ch = row ? row.w[c] : typing ? (ui.typed[c] || '') : '';
          const t = h('div', { class: 'wd-tile' + (row ? ' ' + CLS[row.p[c]] : ch ? ' filled' : '') + (typing && ui.sent >= 0 ? ' sending' : '') }, ch.toUpperCase());
          if (row && r === mine.length - 1 && fresh && motionOK()) { t.classList.add('flip'); t.style.animationDelay = c * 90 + 'ms'; }
          grid.appendChild(t);
        }
      }
      box.appendChild(h('div', { class: 'wd-me' }, h('div', { class: 'wd-oname' }, h('i', { class: 'mp-dot', style: { background: ctx.color(me) } }), 'You', s.wins[myId] ? h('span', { class: 'wd-w' }, '★' + s.wins[myId]) : null), grid));
      const kb = makeKeyboard(key, { compact: true });
      const best = {};
      const rank = { g: 3, y: 2, b: 1 };
      mine.forEach(r => [...r.w].forEach((ch, i) => { if ((rank[r.p[i]] || 0) > (rank[best[ch]] || 0)) best[ch] = r.p[i]; }));
      for (const ch in best) if (kb.keys[ch]) kb.keys[ch].classList.add(CLS[best[ch]]);
      if (s.phase === 'play' && !s.out[myId]) box.appendChild(kb);
      function key(k) {
        if (!canType) return;
        if (k === 'Enter') {
          if (ui.typed.length < 5) { toast('Not enough letters'); return; }
          if (!valid(ui.typed)) { toast('Not in word list'); grid.classList.remove('shake'); void grid.offsetWidth; grid.classList.add('shake'); return; }
          ui.sent = mine.length; ctx.act({ guess: ui.typed }); ctx.redraw();
          return;
        }
        if (k === 'Backspace') ui.typed = ui.typed.slice(0, -1);
        else if (/^[a-z]$/i.test(k) && ui.typed.length < 5) ui.typed += k.toLowerCase();
        else return;
        const r = mine.length;
        for (let c = 0; c < 5; c++) {
          const t = grid.children[r * 5 + c]; const ch = ui.typed[c] || '';
          t.textContent = ch.toUpperCase(); t.className = 'wd-tile' + (ch ? ' filled' : '');
        }
      }
      App.setKeyHandler((e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Enter' || e.key === 'Backspace' || /^[a-z]$/i.test(e.key)) { e.preventDefault && e.preventDefault(); key(e.key); } });
      if (s.phase === 'over' && s.winner === myId && ui.shownOver !== s.round) { ui.shownOver = s.round; celebrate(null, { noNext: true }); }
    }
  });
})();

/* ---------- Ultimate Tic-Tac-Toe ---------- */
(() => {
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const lineOf = (arr, who) => LINES.find(l => l.every(i => arr[i] === who));
  const MARK = ['✕', '◯'];
  registerLive({
    id: 'ultimate', name: 'Ultimate Tic-Tac-Toe', color: '#8b5cf6', icon: ICONS.ultimate,
    tagline: 'Nine games of tic-tac-toe in one. Way more strategy.',
    blurb: 'Win small boards to claim squares on the big board. Where you play decides where your opponent must play next.',
    min: 2, max: 2, local: true,
    help: `<p>The big board is made of <b>nine small tic-tac-toe boards</b>. Win a small board to claim that square of the big board. Get three big squares in a row to win.</p>
      <p>The twist: <b>the spot you pick inside a small board sends your opponent to the matching small board.</b> Play in the top-right corner, and they must play in the top-right board.</p>
      <p>If you're sent to a board that's already finished, you can play anywhere.</p>`,
    init(players, r, prev) {
      const start = prev ? 1 - prev.start : 0;
      return { cells: Array(81).fill(-1), small: Array(9).fill(-1), next: -1, turn: start, start, last: -1, win: null, line: [], scores: prev ? prev.scores.slice() : [0, 0] };
    },
    turnPid: (s) => s.players[s.turn].id,
    turnSeat: (s) => s.turn,
    reduce(s, a, pid) {
      const c = a.cell;
      if (typeof c !== 'number' || c < 0 || c > 80 || s.players[s.turn].id !== pid || s.cells[c] >= 0) return null;
      const b = Math.floor(c / 9), pos = c % 9;
      if (s.small[b] !== -1 || (s.next >= 0 && s.next !== b)) return null;
      const n = Object.assign({}, s, { cells: s.cells.slice(), small: s.small.slice(), scores: s.scores.slice(), last: c });
      n.cells[c] = s.turn;
      const sub = n.cells.slice(b * 9, b * 9 + 9);
      if (lineOf(sub, s.turn)) n.small[b] = s.turn;
      else if (sub.every(v => v >= 0)) n.small[b] = 2;
      const big = lineOf(n.small, s.turn);
      if (big) { n.phase = 'over'; n.win = s.turn; n.line = big; n.scores[s.turn]++; return n; }
      if (n.small.every(v => v !== -1)) {
        const a0 = n.small.filter(v => v === 0).length, a1 = n.small.filter(v => v === 1).length;
        n.phase = 'over'; n.win = a0 === a1 ? 'draw' : a0 > a1 ? 0 : 1; if (n.win !== 'draw') n.scores[n.win]++; return n;
      }
      n.next = n.small[pos] === -1 ? pos : -1;
      n.turn = 1 - s.turn;
      return n;
    },
    view(box, ctx) {
      const { s, me, local } = ctx;
      const myTurn = s.phase === 'play' && (local || s.turn === me);
      box.appendChild(mpScores(ctx, s.scores, s.turn));
      if (s.phase === 'over') {
        const t = s.win === 'draw' ? "It's a draw!" : local || me < 0 ? `${s.players[s.win].name} wins!` : s.win === me ? 'You win! 🎉' : `${s.players[s.win].name} wins`;
        box.appendChild(h('div', { class: 'mp-turn big' }, t));
      } else {
        box.appendChild(mpTurnLine(ctx, s.turn));
        box.appendChild(h('div', { class: 'ut-hint' }, s.next >= 0 ? 'Play in the highlighted board' : 'Play in any open board'));
      }
      const big = h('div', { class: 'ut-big' });
      for (let b = 0; b < 9; b++) {
        const open = s.phase === 'play' && s.small[b] === -1 && (s.next < 0 || s.next === b);
        const sb = h('div', { class: 'ut-small' + (open ? ' open' : '') + (s.line.includes(b) ? ' winline' : ''), style: { '--tc': ctx.color(s.turn) } });
        for (let p = 0; p < 9; p++) {
          const c = b * 9 + p, v = s.cells[c];
          sb.appendChild(h('button', { class: 'ut-cell' + (c === s.last ? ' last' : ''), disabled: !(myTurn && open && v < 0), style: v >= 0 ? { color: ctx.color(v) } : {}, onclick: () => ctx.act({ cell: c }) }, v >= 0 ? MARK[v] : ''));
        }
        if (s.small[b] >= 0) sb.appendChild(h('div', { class: 'ut-won', style: { color: s.small[b] === 2 ? 'var(--muted)' : ctx.color(s.small[b]) } }, s.small[b] === 2 ? '–' : MARK[s.small[b]]));
        big.appendChild(sb);
      }
      box.appendChild(big);
    }
  });
})();

/* ---------- Mancala ---------- */
(() => {
  // pits 0-5 belong to seat 0 and 6 is its store; 7-12 belong to seat 1 and 13 is its store
  const store_ = (t) => t === 0 ? 6 : 13;
  const own = (t, i) => t === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12;
  registerLive({
    id: 'mancala', name: 'Mancala', color: '#b7791f', icon: ICONS.mancala,
    tagline: 'The ancient stone-sowing game. Capture the most.',
    blurb: 'Scoop up the stones in one of your pits and drop them one by one around the board. Most stones in your store wins.',
    min: 2, max: 2, local: true,
    help: `<p>Each player has six pits and a store (the big pit on their right). On your turn, pick one of your pits: its stones are dropped <b>one at a time</b> into the next pits, going counterclockwise (skipping your opponent's store).</p>
      <p><b>Land your last stone in your own store</b> and you go again. <b>Land it in an empty pit on your side</b> and you capture it plus everything in the pit across from it.</p>
      <p>When one side runs out of stones, the game ends and each player keeps what's left on their side. Most stones wins.</p>`,
    init(players, r, prev) {
      const start = prev ? 1 - prev.start : 0;
      const pits = Array(14).fill(4); pits[6] = 0; pits[13] = 0;
      return { pits, turn: start, start, last: [], win: null, note: '', scores: prev ? prev.scores.slice() : [0, 0] };
    },
    turnPid: (s) => s.players[s.turn].id,
    turnSeat: (s) => s.turn,
    reduce(s, a, pid) {
      const t = s.turn, i = a.pit;
      if (typeof i !== 'number' || s.players[t].id !== pid || !own(t, i) || !s.pits[i]) return null;
      const p = s.pits.slice(); let k = p[i]; p[i] = 0; let j = i; const trail = [];
      while (k) { j = (j + 1) % 14; if (j === store_(1 - t)) continue; p[j]++; k--; trail.push(j); }
      let again = j === store_(t), note = again ? 'again' : '';
      if (!again && own(t, j) && p[j] === 1 && p[12 - j] > 0) { p[store_(t)] += p[j] + p[12 - j]; note = 'capture:' + (p[12 - j] + 1); p[j] = 0; p[12 - j] = 0; }
      const n = Object.assign({}, s, { pits: p, last: trail, note, scores: s.scores.slice() });
      const side0 = p.slice(0, 6).reduce((x, y) => x + y, 0), side1 = p.slice(7, 13).reduce((x, y) => x + y, 0);
      if (!side0 || !side1) {
        p[6] += side0; p[13] += side1; for (const q of [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]) p[q] = 0;
        n.phase = 'over'; n.win = p[6] === p[13] ? 'draw' : p[6] > p[13] ? 0 : 1; if (n.win !== 'draw') n.scores[n.win]++;
        return n;
      }
      n.turn = again ? t : 1 - t;
      return n;
    },
    view(box, ctx) {
      const { s, me, local } = ctx;
      const myTurn = s.phase === 'play' && (local || s.turn === me);
      const bottom = local ? 0 : Math.max(0, me);       // your side is always at the bottom
      box.appendChild(mpScores(ctx, [s.pits[6], s.pits[13]], s.turn));
      if (s.phase === 'over') {
        const t = s.win === 'draw' ? "It's a tie!" : local || me < 0 ? `${s.players[s.win].name} wins!` : s.win === me ? 'You win! 🎉' : `${s.players[s.win].name} wins`;
        box.appendChild(h('div', { class: 'mp-turn big' }, t, h('span', { class: 'mp-series' }, `${s.pits[6]} – ${s.pits[13]}`)));
      } else {
        box.appendChild(mpTurnLine(ctx, s.turn));
        if (s.note) box.appendChild(h('div', { class: 'ut-hint' }, s.note === 'again' ? `${s.players[s.turn].name} landed in their store and goes again!` : `Capture! ${s.note.split(':')[1]} stones taken.`));
      }
      const topSeat = 1 - bottom;
      const pitsOf = (t) => t === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
      const pitEl = (i) => {
        const n = s.pits[i], clickable = myTurn && own(s.turn, i) && n > 0;
        const seeds = h('div', { class: 'mc-seeds' });
        for (let q = 0; q < Math.min(n, 14); q++) seeds.appendChild(h('i', { style: { '--r': (q * 137.5 % 360) + 'deg', '--d': (q ? 6 + (q % 4) * 4 : 0) + 'px' } }));
        return h('button', { class: 'mc-pit' + (clickable ? ' can' : '') + (s.last.includes(i) ? ' hit' : ''), disabled: !clickable, onclick: () => ctx.act({ pit: i }) }, seeds, h('b', {}, String(n)));
      };
      const storeEl = (t) => h('div', { class: 'mc-store', style: { '--pc': ctx.color(t) } }, h('b', {}, String(s.pits[store_(t)])), h('span', {}, s.players[t].name));
      // counterclockwise from the bottom player's point of view: bottom row left->right, top row right->left
      const topRow = h('div', { class: 'mc-row' }, ...pitsOf(topSeat).slice().reverse().map(pitEl));
      const botRow = h('div', { class: 'mc-row' }, ...pitsOf(bottom).map(pitEl));
      box.appendChild(h('div', { class: 'mc-board' }, storeEl(topSeat), h('div', { class: 'mc-rows' }, topRow, botRow), storeEl(bottom)));
    }
  });
})();
