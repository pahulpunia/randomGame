/* Guess the Doodle: players take turns drawing a secret word; everyone else guesses in the chat.
   Game logic (init/reduce/advance/join) runs on the host only. Strokes don't go through the state: the artist
   sends them as numbered events ({t:'op'}), and anyone who misses some asks for them again ({t:'need'}).   */
(function () {
  'use strict';
  const CHOOSE_MS = 15000, REVEAL_MS = 6500;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const isLetter = (c) => /[\p{L}\p{N}]/u.test(c);
  const mask = (chars, shown) => chars.map((c, i) => isLetter(c) ? (shown.includes(i) ? c : '_') : c).join('');
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function pushChat(s, m) { const ci = (s.ci || 0) + 1; return Object.assign({}, s, { chat: [...(s.chat || []), Object.assign({ i: ci }, m)].slice(-40), ci }); }
  const sys = (s, t, k = 'sys') => pushChat(s, { t, k });
  const seatedHere = (s) => s.order.filter(present);

  function pickWords(s) {
    const pool = s.customOnly ? s.custom : WORDS.concat(s.custom, s.custom);
    const used = new Set(s.used.map(norm));
    let left = pool.filter(w => !used.has(norm(w)));
    if (left.length < 3) left = pool.slice();
    const out = [];
    for (const w of shuffle(left)) { if (!out.some(o => norm(o) === norm(w))) out.push(w); if (out.length === 3) break; }
    return out;
  }

  function nextTurn(s, now) {
    if (seatedHere(s).length < 2) return finish(s, 'Not enough players left. Game over!');
    let round = s.round, t = s.turn;
    for (let guard = 0; guard < s.order.length * 2 + 2; guard++) {
      t++;
      if (t >= s.order.length) { t = 0; round++; }
      if (round > s.rounds) return finish(s);
      const id = s.order[t];
      if (!present(id)) continue;
      let n = Object.assign({}, s, {
        round, turn: t, drawer: id, sub: 'choose', choices: pickWords(s).map(obf), word: null, pattern: '',
        hints: [], hintAt: [], guessed: {}, turnPts: {}, tk: rid(10), deadline: now + CHOOSE_MS, total: CHOOSE_MS, reveal: null, why: null
      });
      if (t === 0 || round !== s.round) n = sys(n, `Round ${round} of ${s.rounds}`, 'round');
      return sys(n, `${nameOf(s, id)} is picking a word`);
    }
    return finish(s);
  }
  function choose(s, i, now) {
    const w = deobf(s.choices[i]), chars = Array.from(w);
    const L = chars.filter(isLetter).length;
    let nh = L <= 3 ? 0 : L <= 5 ? 1 : L <= 8 ? 2 : 3;
    nh = Math.max(0, Math.min(nh, L - 2));
    const T = s.drawTime * 1000;
    const fr = [[], [0.55], [0.45, 0.72], [0.38, 0.58, 0.78]][nh];
    const n = Object.assign({}, s, {
      sub: 'draw', word: obf(w), choices: null, pattern: mask(chars, []), hints: [], hintAt: fr.map(f => now + Math.round(T * f)),
      deadline: now + T, total: T, used: [...s.used, w].slice(-100)
    });
    return sys(n, `${nameOf(s, s.drawer)} is drawing now!`, 'draw');
  }
  function hint(s) {
    const chars = Array.from(deobf(s.word));
    const hidden = chars.map((c, i) => isLetter(c) && !s.hints.includes(i) ? i : -1).filter(i => i >= 0);
    if (hidden.length <= 1) return Object.assign({}, s, { hintAt: [] });
    const hints = [...s.hints, hidden[Math.floor(Math.random() * hidden.length)]];
    return Object.assign({}, s, { hints, pattern: mask(chars, hints), hintAt: s.hintAt.slice(1) });
  }
  function endTurn(s, now, why) {
    const w = deobf(s.word);
    const n = Object.assign({}, s, { sub: 'reveal', reveal: w, why, deadline: now + REVEAL_MS, total: REVEAL_MS, hintAt: [] });
    return sys(n, `The word was "${w}"`, 'reveal');
  }
  function finish(s, msg) {
    return sys(Object.assign({}, s, { sub: 'final', deadline: null, drawer: null, choices: null }), msg || 'Game over!', 'round');
  }
  function allGuessed(s) {
    const g = s.order.filter(id => id !== s.drawer && present(id));
    return g.every(id => s.guessed[id] != null);
  }

  const Guess = {
    init(players, cfg, now) {
      const custom = cfg.words.split(',').map(w => w.trim().replace(/\s+/g, ' ').slice(0, 30)).filter(w => norm(w));
      const order = shuffle(players.map(p => p.id));
      const s = {
        gid: rid(8), players, order, scores: Object.fromEntries(order.map(id => [id, 0])),
        round: 1, rounds: cfg.rounds, drawTime: cfg.drawTime, custom, customOnly: cfg.customOnly && custom.length >= 3,
        turn: -1, used: [], chat: [], ci: 0, sub: 'start'
      };
      return nextTurn(sys(s, `New game: ${cfg.rounds} rounds, ${cfg.drawTime} seconds to draw.`, 'round'), now);
    },
    join(s, p) {
      if (s.order.includes(p.id) || s.sub === 'final') return null;
      return sys(Object.assign({}, s, { players: [...s.players, p], order: [...s.order, p.id], scores: Object.assign({}, s.scores, { [p.id]: 0 }) }), `${p.name} joined the game`);
    },
    advance(s, now) {
      if (s.sub === 'choose') {
        if (!present(s.drawer)) return nextTurn(sys(s, `${nameOf(s, s.drawer)} left, skipping their turn`), now);
        if (now >= s.deadline) return choose(s, Math.floor(Math.random() * s.choices.length), now);
      } else if (s.sub === 'draw') {
        if (!present(s.drawer)) return endTurn(s, now, 'left');
        if (now >= s.deadline) return endTurn(s, now, 'time');
        if (allGuessed(s)) return endTurn(s, now, 'all');
        if (s.hintAt.length && now >= s.hintAt[0]) return hint(s);
      } else if (s.sub === 'reveal') {
        if (now >= s.deadline) return nextTurn(s, now);
      }
      return null;
    },
    reduce(s, a, pid, now) {
      if (a.choose != null) {
        if (s.sub !== 'choose' || pid !== s.drawer || !s.choices || !s.choices[a.choose]) return null;
        return choose(s, a.choose, now);
      }
      if (typeof a.say === 'string') {
        const text = a.say.replace(/\s+/g, ' ').trim().slice(0, 100), n = nameOf(s, pid);
        if (!text) return null;
        if (s.sub !== 'draw') return pushChat(s, { n, p: pid, t: text });
        if (pid === s.drawer || s.guessed[pid] != null) return pushChat(s, { n, p: pid, t: text, k: 'g' });
        const w = norm(deobf(s.word)), g = norm(text);
        if (g === w || (' ' + g + ' ').includes(' ' + w + ' ')) {
          const k = Object.keys(s.guessed).length;
          const pts = Math.round((50 + 250 * Math.max(0, s.deadline - now) / s.total + Math.max(0, 50 - 15 * k)) / 5) * 5;
          const dp = Math.max(10, 50 - 10 * k);
          const scores = Object.assign({}, s.scores, { [pid]: (s.scores[pid] || 0) + pts, [s.drawer]: (s.scores[s.drawer] || 0) + dp });
          const turnPts = Object.assign({}, s.turnPts, { [pid]: pts, [s.drawer]: (s.turnPts[s.drawer] || 0) + dp });
          let n2 = Object.assign({}, s, { scores, turnPts, guessed: Object.assign({}, s.guessed, { [pid]: pts }) });
          n2 = pushChat(n2, { t: `${n} guessed the word!`, k: 'ok', p: pid });
          return allGuessed(n2) ? endTurn(n2, now, 'all') : n2;
        }
        let n2 = pushChat(s, { n, p: pid, t: text });
        if (w.length >= 4 && lev(g, w) <= (w.length >= 7 ? 2 : 1)) n2 = pushChat(n2, { t: `"${text}" is very close!`, k: 'close', to: pid });
        return n2;
      }
      return null;
    }
  };

  /* ---------- live strokes ---------- */
  const Net = {
    tk: null, drawer: false, board: null, recv: [], applied: 0, askT: 0, lastAsk: 0, lastAns: {}, lastHead: 0, saveT: 0,
    setTurn(tk, amDrawer, midDraw) {
      if (tk === this.tk && amDrawer === this.drawer) return;
      const fresh = tk !== this.tk;
      this.tk = tk; this.drawer = amDrawer;
      if (!fresh) return;
      clearTimeout(this.askT); this.lastAns = {};
      let ops = [];
      if (amDrawer) try { ops = JSON.parse(sessionStorage.getItem('dp:ops:' + tk) || '[]'); } catch (e) {}
      this.board.reset(ops);
      this.recv = amDrawer ? this.board.ops : []; this.applied = this.recv.length;
      if (!amDrawer && midDraw) this.askSoon(300);
    },
    local(o) {
      if (!this.drawer || !this.tk) return;
      this.recv = this.board.ops; this.applied = this.recv.length;
      App.room.emit({ t: 'op', k: this.tk, i: this.recv.length - 1, o });
      clearTimeout(this.saveT);
      const tk = this.tk;
      this.saveT = setTimeout(() => { try { sessionStorage.setItem('dp:ops:' + tk, JSON.stringify(this.board.ops)); } catch (e) {} }, 700);
    },
    sendFrom(from) {
      const ops = this.board.ops;
      for (let i = from; i < ops.length; i += 120) App.room.emit({ t: 'ops', k: this.tk, from: i, list: ops.slice(i, i + 120) });
    },
    drain() {
      while (this.recv[this.applied] !== undefined) { this.board.apply(this.recv[this.applied]); this.applied++; }
      if (this.recv.length > this.applied) this.askSoon(700);
    },
    askSoon(ms) { clearTimeout(this.askT); this.askT = setTimeout(() => this.ask(), ms); },
    ask() {
      if (this.drawer || !this.tk || Date.now() - this.lastAsk < 600) return;
      this.lastAsk = Date.now();
      App.room.emit({ t: 'need', k: this.tk, from: this.applied });
    },
    heartbeat() {
      if (!this.drawer || !this.tk || Date.now() - this.lastHead < 2000) return;
      this.lastHead = Date.now();
      App.room.emit({ t: 'head', k: this.tk, n: this.board.ops.length });
    },
    onEvent(d) {
      if (!this.board || d.k !== this.tk) return;
      if (d.t === 'op' && !this.drawer) { if (this.recv[d.i] === undefined) this.recv[d.i] = d.o; this.drain(); }
      else if (d.t === 'ops' && !this.drawer && Array.isArray(d.list)) { d.list.forEach((o, j) => { if (this.recv[d.from + j] === undefined) this.recv[d.from + j] = o; }); this.drain(); }
      else if (d.t === 'need' && this.drawer) {
        const f = Math.max(0, d.from | 0);
        if (Date.now() - (this.lastAns[f] || 0) < 500) return;
        this.lastAns[f] = Date.now(); this.sendFrom(f);
      } else if (d.t === 'head' && !this.drawer && d.n > this.applied) this.askSoon(50);
    }
  };
  Guess.onEvent = (d) => { if (['op', 'ops', 'need', 'head'].includes(d.t)) Net.onEvent(d); };

  /* ---------- screen ---------- */
  Guess.View = function () {
    const timer = timerEl();
    const roundEl = h('div', { class: 'g-round' });
    const wordEl = h('div', { class: 'g-word' });
    const top = h('div', { class: 'g-top card' }, timer, roundEl, wordEl);
    const plist = h('ol', { class: 'g-players' });
    const canvas = h('canvas', { class: 'board' });
    const overlay = h('div', { class: 'overlay', hidden: true });
    const wrap = h('div', { class: 'board-wrap' }, canvas, overlay);
    const tbHost = h('div', { class: 'tb-host' });
    const stage = h('div', { class: 'g-stage' }, wrap, tbHost);
    const msgs = h('div', { class: 'msgs' });
    const input = h('input', { class: 'field', maxlength: 100, autocomplete: 'off', placeholder: 'Type your guess here...' });
    let lastSend = 0;
    const form = h('form', { class: 'chat-form', onsubmit: (e) => {
      e.preventDefault();
      const t = input.value.trim(); if (!t || Date.now() - lastSend < 250) return;
      lastSend = Date.now(); App.room.act({ say: t }); input.value = '';
    } }, input);
    const chat = h('div', { class: 'g-chat card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Chat')), msgs, form);
    const el = h('div', { class: 'guess' }, top, h('div', { class: 'g-side card' }, plist), stage, chat);

    const board = new Doodle.Board(canvas, { onOp: (o) => Net.local(o) });
    Net.board = board; Net.tk = null;
    const tb = Doodle.toolbar(board, tbHost);
    let gid = null, lastI = 0, ovSig = '', plSig = '', joinAsked = null, lastSub = null, s = null;

    function update(st) {
      s = st;
      const me = App.room.me;
      if (s.gid !== gid) { gid = s.gid; lastI = 0; msgs.replaceChildren(); ovSig = ''; Net.tk = null; }
      if (!s.order.includes(me) && joinAsked !== gid && s.sub !== 'final') { joinAsked = gid; App.room.act({ join: true }); }
      const amDrawer = s.drawer === me, drawing = s.sub === 'draw';
      if (s.tk) Net.setTurn(s.tk, amDrawer, drawing);
      board.setEditable(amDrawer && drawing);
      el.classList.toggle('is-drawer', amDrawer && drawing);
      if (lastSub !== s.sub + s.tk) {
        if (s.sub === 'choose' && amDrawer) Sfx.turn();
        if (s.sub === 'reveal' && lastSub) Sfx.end();
        lastSub = s.sub + s.tk;
      }

      roundEl.replaceChildren(s.sub === 'final' ? h('b', {}, 'Game over') : h('span', {}, 'Round ', h('b', {}, `${s.round}/${s.rounds}`)));
      if (s.sub === 'draw' && amDrawer) wordEl.replaceChildren(h('small', {}, 'Draw this'), h('strong', { class: 'secret', text: deobf(s.word) }));
      else if (s.sub === 'draw') {
        const parts = s.pattern.split(' ').map(p => Array.from(p).length);
        wordEl.replaceChildren(h('small', {}, 'Guess this'), h('div', { class: 'blanks' }, Array.from(s.pattern).map(c => h('span', { class: c === ' ' ? 'gap' : c === '_' ? 'b' : 'l', text: c === '_' ? '' : c }))),
          h('sup', { class: 'len', text: parts.join(' ') }));
      } else if (s.sub === 'reveal') wordEl.replaceChildren(h('small', {}, 'The word was'), h('strong', { text: s.reveal }));
      else if (s.sub === 'choose') wordEl.replaceChildren(h('small', {}, amDrawer ? 'Your turn!' : `${nameOf(s, s.drawer)}'s turn`), h('strong', { class: 'muted', text: 'Picking a word...' }));
      else wordEl.replaceChildren(h('strong', {}, 'Final scores'));

      // players, best first
      const rows = s.order.map(id => ({ id, name: nameOf(s, id), score: s.scores[id] || 0, on: present(id) })).sort((a, b) => b.score - a.score);
      const sig = JSON.stringify([rows, s.drawer, s.guessed, s.sub]);
      if (sig !== plSig) {
        plSig = sig;
        let rank = 0, prev = null;
        plist.replaceChildren(...rows.map((r, i) => {
          if (r.score !== prev) { rank = i + 1; prev = r.score; }
          const got = s.guessed && s.guessed[r.id] != null && s.sub !== 'final';
          return h('li', { class: [r.id === me ? 'me' : '', got ? 'got' : '', r.on ? '' : 'off', r.id === s.drawer ? 'drawing' : ''].join(' ') },
            h('span', { class: 'rank', text: '#' + rank }), avatar(r.id, r.name),
            h('span', { class: 'who' }, h('span', { class: 'pname', text: r.name + (r.id === me ? ' (you)' : '') }), h('span', { class: 'pts', text: r.score + ' pts' })),
            r.id === s.drawer && s.sub !== 'final' ? h('span', { class: 'badge', title: 'Drawing', html: ICONS.pencil }) : got ? h('span', { class: 'badge ok', title: 'Guessed it', html: ICONS.check }) : null);
        }));
      }

      // overlay on the board
      const osig = [s.sub, s.tk, amDrawer, s.sub === 'final' ? JSON.stringify(s.scores) + App.room.isHost() : ''].join('|');
      if (osig !== ovSig) { ovSig = osig; drawOverlay(amDrawer); }

      // chat
      const canGhost = amDrawer || (s.guessed && s.guessed[me] != null);
      for (const m of s.chat || []) {
        if (m.i <= lastI) continue;
        lastI = m.i;
        if (m.k === 'g' && !canGhost) continue;
        if (m.k === 'close' && m.to !== me) continue;
        if (m.k === 'ok') Sfx.good();
        const line = m.n != null
          ? h('div', { class: 'msg ' + (m.k || '') }, h('b', { text: m.n + ': ', style: { color: `hsl(${hue(m.p)} 55% 38%)` } }), h('span', { text: m.t }))
          : h('div', { class: 'msg ' + (m.k || 'sys'), text: m.t });
        msgs.appendChild(line);
      }
      while (msgs.children.length > 120) msgs.firstChild.remove();
      msgs.scrollTop = msgs.scrollHeight;
      input.placeholder = drawing && amDrawer ? 'Chat (only players who guessed see this)' : drawing && canGhost ? 'You got it! Chat with the others who did' : drawing ? 'Type your guess here...' : 'Chat...';
      tbHost.hidden = !(amDrawer && drawing);
      tick();
    }

    function drawOverlay(amDrawer) {
      const sub = s.sub;
      overlay.hidden = sub === 'draw';
      overlay.className = 'overlay ' + sub;
      if (sub === 'choose') {
        overlay.replaceChildren(amDrawer
          ? h('div', { class: 'ov-card' }, h('h2', {}, 'Pick a word to draw'), h('div', { class: 'choices' },
              s.choices.map((c, i) => h('button', { class: 'btn big choice', onclick: () => App.room.act({ choose: i }) }, deobf(c)))),
              h('p', { class: 'muted' }, 'A random one is picked when time runs out.'))
          : h('div', { class: 'ov-card' }, avatar(s.drawer, nameOf(s, s.drawer), 64), h('h2', {}, `${nameOf(s, s.drawer)} is picking a word...`)));
      } else if (sub === 'reveal') {
        const why = { time: "Time's up!", all: 'Everyone got it!', left: 'The artist left.' }[s.why] || '';
        const pts = s.order.map(id => [id, s.turnPts[id] || 0]).sort((a, b) => b[1] - a[1]);
        overlay.replaceChildren(h('div', { class: 'ov-card' }, h('p', { class: 'why', text: why }), h('small', {}, 'The word was'), h('h2', { class: 'reveal-word', text: s.reveal }),
          h('ul', { class: 'turn-pts' }, pts.map(([id, p]) => h('li', { class: p ? 'plus' : '' }, h('span', { text: nameOf(s, id) + (id === s.drawer ? ' (artist)' : '') }), h('b', { text: p ? '+' + p : '0' }))))));
      } else if (sub === 'final') {
        const rows = s.order.map(id => [id, s.scores[id] || 0]).sort((a, b) => b[1] - a[1]);
        const pod = [1, 0, 2].filter(i => rows[i]).map(i => h('div', { class: 'pod p' + (i + 1) }, avatar(rows[i][0], nameOf(s, rows[i][0]), i ? 52 : 68),
          h('b', { text: nameOf(s, rows[i][0]) }), h('span', { text: rows[i][1] + ' pts' }), h('div', { class: 'step', text: i + 1 })));
        const host = App.room.isHost();
        overlay.replaceChildren(h('div', { class: 'ov-card final' }, h('h2', {}, 'Game over!'), h('div', { class: 'podium' }, pod),
          rows.length > 3 ? h('ol', { class: 'rest', start: 4 }, rows.slice(3).map(([id, p]) => h('li', {}, h('span', { text: nameOf(s, id) }), h('b', { text: p + ' pts' })))) : null,
          host ? h('div', { class: 'row center' },
            h('button', { class: 'btn big primary', onclick: () => { App.room.act({ lobby: true }); App.room.act({ start: true }); } }, 'Play again'),
            h('button', { class: 'btn big', onclick: () => App.room.act({ lobby: true }) }, 'Back to lobby'))
            : h('p', { class: 'muted' }, 'Waiting for the host to start another game...')));
        Sfx.end();
      } else overlay.replaceChildren();
    }

    let lastSec = -1;
    function tick() {
      if (!s) return;
      setTimer(timer, s.sub === 'final' ? null : s.deadline, s.total);
      Net.heartbeat();
      const left = s.deadline ? Math.ceil((s.deadline - App.room.now()) / 1000) : -1;
      if (s.sub === 'draw' && left <= 5 && left > 0 && left !== lastSec) Sfx.tick();
      lastSec = left;
    }
    return { el, update, tick, destroy() { tb.destroy(); Net.board = null; Net.tk = null; } };
  };

  MODES.guess = Guess;
})();
