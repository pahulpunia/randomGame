/* ===== Multiplayer: rooms, a shared game state, and the lobby screen =====
   One player (the earliest to join who is still here) is the "host": it applies moves and broadcasts
   the whole game state. Everyone keeps a copy, so if the host leaves, the next player carries on.    */
const MP_COLORS = ['#e5484d', '#3b82f6', '#22a35a', '#f5a524', '#a855f7', '#14b8a6'];
const ROOM_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function liveSession(def, code, myName, onChange) {
  const peers = new Map();                    // id -> { n: name, j: joined, last }
  const joined = Date.now();
  let state = null, v = 0, lastAid = 0, closed = false;
  let pending = [];
  const net = Net.open(def.id, code, onMsg, () => onChange('links'));
  const me = net.id;
  peers.set(me, { n: myName, j: joined, last: Infinity });

  const alive = () => [...peers.entries()].filter(([id, p]) => id === me || Date.now() - p.last < 11000)
    .sort((a, b) => a[1].j - b[1].j || (a[0] < b[0] ? -1 : 1));
  const hostId = () => alive()[0][0];
  const isHost = () => hostId() === me;
  const hello = () => net.send('hi', { n: peers.get(me).n, j: joined, v });
  const pushState = () => { if (state) net.send('st', { v, s: state }); };

  function onMsg(m) {
    if (closed) return;
    const p = peers.get(m.f);
    if (m.k === 'bye') { peers.delete(m.f); onChange('peers'); return; }
    if (m.k === 'hi') {
      const fresh = !p || Date.now() - p.last > 11000;
      peers.set(m.f, { n: String(m.d.n || 'Player').slice(0, 16), j: +m.d.j || Date.now(), last: Date.now() });
      if (fresh) { hello(); if (isHost()) pushState(); onChange('peers'); }
      else if (p.n !== m.d.n) onChange('peers');
      return;
    }
    if (p) p.last = Date.now();
    if (m.k === 'st') {
      const d = m.d;
      if (!d || !d.s) return;
      if (d.v > v || (d.v === v && m.f === hostId() && !isHost())) {
        state = d.s; v = d.v;
        const done = (state.acks && state.acks[me]) || 0;
        pending = pending.filter(a => a.aid > done);
        onChange('state');
      } else if (d.v < v && isHost()) pushState();
    } else if (m.k === 'act' && isHost()) apply(m.f, m.d);
  }

  function apply(pid, x) {
    if (!state || !x) return;
    const acks = Object.assign({}, state.acks);
    if (x.aid <= (acks[pid] || 0)) { pushState(); return; }
    acks[pid] = x.aid;
    let next = null;
    try { next = generic(state, x.a, pid); } catch (e) { console.warn(e); }
    state = Object.assign({}, next || state, { acks });
    v++;
    pushState(); onChange('state');
  }
  function generic(s, a, pid) {
    const seated = (s.players || []).some(p => p.id === pid);
    if (a.start && s.phase === 'lobby' && pid === hostId()) {
      const players = alive().slice(0, def.max).map(([id, p]) => ({ id, name: p.n }));
      if (players.length < def.min) return null;
      return Object.assign(def.init(players, rng((Math.random() * 2 ** 31) | 0), null), { phase: 'play', players });
    }
    if (a.rematch && s.phase === 'over' && seated) {
      const players = s.players.map(p => ({ id: p.id, name: (peers.get(p.id) || {}).n || p.name }));
      return Object.assign(def.init(players, rng((Math.random() * 2 ** 31) | 0), s), { phase: 'play', players });
    }
    if (a.lobby && pid === hostId()) return { phase: 'lobby' };
    if (s.phase !== 'play' || !seated) return null;
    return def.reduce(s, a, pid);
  }
  function act(a) {
    const aid = lastAid = Math.max(Date.now(), lastAid + 1);
    if (isHost()) { apply(me, { aid, a }); return; }
    pending.push({ aid, a });
    net.send('act', { aid, a });
  }

  const tick = setInterval(() => {
    if (closed) return;
    hello();
    const before = peers.size;
    for (const [id, p] of peers) if (id !== me && Date.now() - p.last > 30000) peers.delete(id);
    if (isHost()) {
      if (!state) { state = { phase: 'lobby' }; v = Math.max(v, 1); onChange('state'); }
      pushState();
    } else pending.forEach(x => net.send('act', x));
    if (peers.size !== before) onChange('peers');
    onChange('tick');
  }, 2500);
  hello();
  setTimeout(() => { if (!closed && !state && isHost()) { state = { phase: 'lobby' }; v = 1; pushState(); onChange('state'); } }, 1600);

  return {
    me, code, net,
    get state() { return state; },
    get pending() { return pending.length; },
    isHost, hostId, act,
    people: () => alive().map(([id, p]) => ({ id, name: p.n, host: id === alive()[0][0], me: id === me })),
    present: (id) => alive().some(([x]) => x === id),
    rename(n) { peers.get(me).n = n; hello(); onChange('peers'); },
    close() { if (closed) return; net.send('bye', {}); closed = true; clearInterval(tick); setTimeout(() => net.close(), 150); }
  };
}

/* the same interface, for passing one device around */
function localSession(def, names, onChange) {
  const players = names.map((n, i) => ({ id: 'L' + i, name: n }));
  let state = Object.assign(def.init(players, rng((Math.random() * 2 ** 31) | 0), null), { phase: 'play', players });
  const s = {
    local: true, me: null,
    get state() { return state; },
    isHost: () => true,
    act(a) {
      let next = null;
      if (a.rematch && state.phase === 'over') next = Object.assign(def.init(players, rng((Math.random() * 2 ** 31) | 0), state), { phase: 'play', players });
      else if (state.phase === 'play') next = def.reduce(state, a, def.turnPid(state));
      if (next) { state = next; onChange('state'); }
    },
    people: () => players.map(p => ({ id: p.id, name: p.name })),
    present: () => true,
    close() {}
  };
  return s;
}

function registerLive(def) {
  App.register(def.id, Object.assign({}, def, {
    live: true,
    render(root) {
      let sess = null, warnT = 0;
      const wrap = h('div', { class: 'mp-wrap' });
      root.appendChild(wrap);
      const name = () => store.get('mp:name', '') || '';
      const end = () => { if (sess) sess.close(); sess = null; App.setKeyHandler(null); };

      function start() {
        end();
        wrap.innerHTML = '';
        const nameIn = h('input', { class: 'mp-input', placeholder: 'Your name', maxlength: '16', value: name(), autocomplete: 'off' });
        const codeIn = h('input', { class: 'mp-input mp-code-in', placeholder: 'CODE', maxlength: '6', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
        const saveName = () => { const n = nameIn.value.trim().slice(0, 16); store.set('mp:name', n); return n || 'Player ' + Net.myId().slice(0, 3).toUpperCase(); };
        const join = (code) => {
          code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (code.length < 4) { toast('Room codes have 4 letters'); codeIn.focus(); return; }
          enterRoom(code, saveName());
        };
        codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(codeIn.value); });
        wrap.append(h('div', { class: 'mp-card mp-start' },
          h('div', { class: 'mp-hero', html: def.icon }),
          h('h2', {}, def.name),
          h('p', { class: 'mp-sub' }, def.blurb),
          h('label', { class: 'mp-label' }, 'Your name'), nameIn,
          h('button', { class: 'btn primary mp-big', onclick: () => join(randId(4, ROOM_ABC)) }, 'Create a room'),
          h('div', { class: 'mp-or' }, h('span', {}, 'or join a friend')),
          h('div', { class: 'mp-row' }, codeIn, h('button', { class: 'btn', onclick: () => join(codeIn.value) }, 'Join')),
          def.local ? h('button', { class: 'btn mp-local', onclick: () => playLocal() }, 'Play on this device (pass and play)') : null,
          h('p', { class: 'mp-fine' }, 'Rooms connect through four separate servers at once, so a game keeps working even if some of them are down.')));
        if (!name()) setTimeout(() => nameIn.focus(), 80);
      }

      function playLocal() {
        end();
        const n = def.local === true ? 2 : def.local;
        sess = localSession(def, Array.from({ length: n }, (_, i) => 'Player ' + (i + 1)), draw);
        draw();
      }

      function enterRoom(code, myName) {
        end();
        App.setHash('/' + def.id + '?room=' + code, false);
        sess = liveSession(def, code, myName, draw);
        draw();
      }

      function bar() {
        if (sess.local) return h('div', { class: 'mp-bar' }, h('span', { class: 'mp-chip' }, 'Pass and play'), h('span', { class: 'mp-grow' }), h('button', { class: 'btn small', onclick: start }, 'Quit'));
        const up = sess.net.upCount(), tot = sess.net.links.length;
        const dots = h('span', { class: 'mp-links', title: sess.net.links.map(l => l.name + (l.up ? ': connected' : ': not connected')).join('\n') },
          ...sess.net.links.map(l => h('i', { class: l.up ? 'up' : '' })), h('b', {}, `${up}/${tot}`));
        dots.onclick = () => modal('Connections', h('div', { class: 'mp-linklist' },
          h('p', {}, 'Every move is sent through all of these at once. The game works as long as at least one is connected.'),
          ...sess.net.links.map(l => h('div', { class: 'mp-link' + (l.up ? ' up' : '') }, h('i', {}), h('b', {}, l.name === 'Direct' ? 'Direct (PeerJS)' : l.name), h('span', {}, l.up ? 'Connected' : 'Trying…')))));
        return h('div', { class: 'mp-bar' },
          h('button', { class: 'mp-chip mp-codechip', title: 'Copy invite link', onclick: () => invite(sess.code) }, 'Room ', h('b', {}, sess.code)),
          h('span', { class: 'mp-chip' }, `👥 ${sess.people().length}`),
          h('span', { class: 'mp-grow' }), dots,
          h('button', { class: 'btn small', onclick: () => { start(); App.setHash('/' + def.id, false); } }, 'Leave'));
      }

      function invite(code) {
        const url = location.href.split('#')[0] + '#/' + def.id + '?room=' + code;
        const text = `Play ${def.name} with me! Room code ${code}\n${url}`;
        if (navigator.share && isTouch()) { navigator.share({ title: def.name, text, url }).catch(() => {}); return; }
        const done = () => toast('Invite link copied');
        try { navigator.clipboard.writeText(url).then(done, () => modal('Invite', h('p', {}, url))); } catch (e) { modal('Invite', h('p', {}, url)); }
      }

      function lobby() {
        const ppl = sess.people();
        const host = sess.isHost();
        const enough = ppl.length >= def.min;
        return h('div', { class: 'mp-card mp-lobby' },
          h('div', { class: 'mp-label' }, 'Room code'),
          h('div', { class: 'mp-bigcode' }, ...sess.code.split('').map(c => h('span', {}, c))),
          h('div', { class: 'mp-row center' },
            h('button', { class: 'btn', onclick: () => invite(sess.code) }, navigator.share && isTouch() ? 'Share invite' : 'Copy invite link')),
          h('div', { class: 'mp-label' }, `Players (${ppl.length}${def.max < 9 ? ' of up to ' + def.max : ''})`),
          h('div', { class: 'mp-people' }, ...ppl.map((p, i) => h('div', { class: 'mp-person' + (i >= def.max ? ' extra' : '') },
            h('span', { class: 'mp-av', style: { background: MP_COLORS[i % MP_COLORS.length] } }, (p.name[0] || '?').toUpperCase()),
            h('b', {}, p.name), p.me ? h('em', {}, 'you') : null, p.host ? h('span', { class: 'mp-host' }, '👑 host') : null,
            i >= def.max ? h('em', {}, 'watching') : null))),
          host ? h('button', { class: 'btn primary mp-big', disabled: !enough, onclick: () => sess.act({ start: true }) }, enough ? 'Start game' : `Waiting for ${def.min - ppl.length} more…`)
            : h('p', { class: 'mp-wait' }, h('span', { class: 'mp-spin' }), `Waiting for ${ppl.find(p => p.host).name} to start`),
          h('p', { class: 'mp-fine' }, 'Send your friends the code. They open this game and tap Join.'));
      }

      let barEl = null, warnEl = null;
      function status() {
        if (sess.local) return;
        const nb = bar(); if (barEl && barEl.parentNode) barEl.replaceWith(nb); barEl = nb;
        if (!sess.net.upCount()) { if (!warnT) warnT = Date.now(); } else warnT = 0;
        const show = warnT && Date.now() - warnT > 10000;
        if (show && !warnEl) { warnEl = h('div', { class: 'mp-warn' }, "Can't reach any game server right now. Check your internet; we'll keep trying."); barEl.after(warnEl); }
        if (!show && warnEl) { warnEl.remove(); warnEl = null; }
      }
      function draw(why) {
        if (!sess) return;
        const s = sess.state;
        if ((why === 'links' || why === 'tick') && wrap.firstChild) { status(); if (why === 'tick' && s && s.phase === 'lobby') { /* keep the lobby fresh */ } else return; }
        wrap.innerHTML = ''; barEl = null; warnEl = null;
        App.setKeyHandler(null);
        if (!sess.local) { barEl = bar(); wrap.appendChild(barEl); status(); }
        if (!s) { wrap.appendChild(h('div', { class: 'mp-card mp-connecting' }, h('span', { class: 'mp-spin' }), 'Connecting to room ' + sess.code + '…')); return; }
        if (s.phase === 'lobby') { wrap.appendChild(lobby()); return; }
        const meSeat = sess.local ? def.turnSeat(s) : s.players.findIndex(p => p.id === sess.me);
        const box = h('div', { class: 'mp-game' });
        wrap.appendChild(box);
        def.view(box, {
          s, me: meSeat, local: !!sess.local,
          act: (a) => sess.act(a),
          away: (i) => !sess.local && !sess.present(s.players[i].id),
          color: (i) => MP_COLORS[i % MP_COLORS.length],
          isHost: sess.isHost(),
          redraw: () => draw('state')
        });
        if (s.phase === 'over') {
          box.appendChild(h('div', { class: 'mp-row center mp-after' },
            meSeat >= 0 || sess.local ? h('button', { class: 'btn primary', onclick: () => sess.act({ rematch: true }) }, 'Rematch') : null,
            !sess.local && sess.isHost() ? h('button', { class: 'btn', onclick: () => sess.act({ lobby: true }) }, 'Back to lobby') : null));
        }
      }

      const room = App.pendingRoom; App.pendingRoom = null;
      if (room) enterRoom(room, name() || 'Player ' + Net.myId().slice(0, 3).toUpperCase()); else start();
      const leave = () => end();
      window.addEventListener('pagehide', leave);
      return () => { window.removeEventListener('pagehide', leave); end(); };
    }
  }));
}

/* tiny helpers shared by the games */
function mpTurnLine(ctx, turn, verbYou = 'Your turn', verbThem = 'turn') {
  const { s, me, local } = ctx;
  const p = s.players[turn];
  const dot = h('i', { class: 'mp-dot', style: { background: ctx.color(turn) } });
  if (local) return h('div', { class: 'mp-turn' }, dot, `${p.name}'s turn`);
  if (turn === me) return h('div', { class: 'mp-turn you' }, dot, verbYou);
  return h('div', { class: 'mp-turn' }, dot, `${p.name}'s ${verbThem}`, ctx.away(turn) ? h('em', {}, ' (reconnecting…)') : null);
}
function mpScores(ctx, scores, turn) {
  return h('div', { class: 'mp-scores' }, ...ctx.s.players.map((p, i) => h('div', { class: 'mp-score' + (i === turn && ctx.s.phase === 'play' ? ' now' : '') + (ctx.away(i) ? ' away' : ''), style: { '--pc': ctx.color(i) } },
    h('span', { class: 'mp-av', style: { background: ctx.color(i) } }, (p.name[0] || '?').toUpperCase()),
    h('span', { class: 'mp-sn' }, p.name + (i === ctx.me && !ctx.local ? ' (you)' : '')), h('b', {}, String(scores[i] || 0)))));
}
