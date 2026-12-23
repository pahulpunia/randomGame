/* ===== Multiplayer: rooms, a shared game state, and the lobby screen =====
   The rooms are libs/netroom (build.py pastes netroom.js in before this file): one player (the earliest to join
   who is still here) is the "host": it applies moves and broadcasts the whole game state. Everyone keeps a copy,
   so if the host leaves, the next player carries on. A room uses one connection at a time, found automatically
   (the drop-down in the room's top bar picks one by hand; everyone on Auto follows).                         */
const MP_COLORS = ['#e5484d', '#3b82f6', '#22a35a', '#f5a524', '#a855f7', '#14b8a6'];
const MP_APP = 'puzzlehub';                   // room channels are puzzlehub/v1/<game>/<code>, as before
const mpDefaultName = () => 'Player ' + NetRoom.myId(MP_APP).slice(0, 3).toUpperCase();

function registerLive(def) {
  App.register(def.id, Object.assign({}, def, {
    live: true,
    render(root) {
      let sess = null, warnT = 0;
      let barEl = null, warnEl = null, netEl = null, pickEl = null, pplEl = null;   // the room's top bar (see bar())
      let shownLobby = null;                      // what the lobby showed last (see draw())
      const wrap = h('div', { class: 'mp-wrap' });
      root.appendChild(wrap);
      const name = () => store.get('mp:name', '') || '';
      const end = () => { if (sess) sess.close(); sess = null; barEl = warnEl = null; warnT = 0; App.setKeyHandler(null); };

      function start() {
        end();
        wrap.innerHTML = '';
        const nameIn = h('input', { class: 'mp-input', placeholder: 'Your name', maxlength: '16', value: name(), autocomplete: 'off' });
        const codeIn = h('input', { class: 'mp-input mp-code-in', placeholder: 'CODE', maxlength: '6', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
        const saveName = () => { const n = nameIn.value.trim().slice(0, 16); store.set('mp:name', n); return n || mpDefaultName(); };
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
          h('button', { class: 'btn primary mp-big', onclick: () => join(NetRoom.newCode()) }, 'Create a room'),
          h('div', { class: 'mp-or' }, h('span', {}, 'or join a friend')),
          h('div', { class: 'mp-row' }, codeIn, h('button', { class: 'btn', onclick: () => join(codeIn.value) }, 'Join')),
          def.local ? h('button', { class: 'btn mp-local', onclick: () => playLocal() }, 'Play on this device (pass and play)') : null,
          h('p', { class: 'mp-fine' }, 'Rooms find a free game server that works on your network by themselves, and move to another if it drops.')));
        if (!name()) setTimeout(() => nameIn.focus(), 80);
      }

      function playLocal() {
        end();
        const n = def.local === true ? 2 : def.local;
        sess = NetRoom.local(def, Array.from({ length: n }, (_, i) => 'Player ' + (i + 1)), draw);
        draw();
      }

      function enterRoom(code, myName) {
        end();
        App.setHash('/' + def.id + '?room=' + code, false);
        sess = NetRoom.session(def, code, myName, draw, { app: MP_APP });
        draw();
      }

      // The bar above a room. It's built once per room and updated in place by status(), so the connection
      // drop-down (NetRoom's route picker: Auto, or one server by hand) isn't rebuilt while someone has it open.
      function bar() {
        if (sess.local) return h('div', { class: 'mp-bar' }, h('span', { class: 'mp-chip' }, 'Pass and play'), h('span', { class: 'mp-grow' }), h('button', { class: 'btn small', onclick: start }, 'Quit'));
        pickEl = NetRoom.picker(sess, { className: 'mp-picker', title: 'Connection: Auto finds a server that works on your network. If the game keeps dropping, pick another one (everyone on Auto follows).' });
        netEl = h('span', { class: 'mp-net' }, h('i'), pickEl);
        pplEl = h('span', { class: 'mp-chip' });
        return h('div', { class: 'mp-bar' },
          h('button', { class: 'mp-chip mp-codechip', title: 'Copy invite link', onclick: () => invite(sess.code) }, h('span', { class: 'mp-roomw' }, 'Room '), h('b', {}, sess.code)),
          pplEl, h('span', { class: 'mp-grow' }), netEl,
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

      function status() {
        if (!barEl || sess.local) return;
        const up = sess.net.upCount(), route = sess.net.route;
        netEl.classList.toggle('up', !!up);
        netEl.title = route ? route + (up ? ': connected' : ': reconnecting…') : 'Looking for a server…';
        pickEl.refresh();
        pplEl.textContent = `👥 ${sess.people().length}`;
        if (!up) { if (!warnT) warnT = Date.now(); } else warnT = 0;
        const show = warnT && Date.now() - warnT > 10000;
        if (show && !warnEl) { warnEl = h('div', { class: 'mp-warn' }, "Can't reach a game server right now. Check your internet, or pick another connection in the menu above. We'll keep trying."); barEl.after(warnEl); }
        if (!show && warnEl) { warnEl.remove(); warnEl = null; }
      }
      function draw(why) {
        if (!sess) return;
        const s = sess.state;
        if (!barEl) { wrap.innerHTML = ''; warnEl = null; barEl = bar(); wrap.appendChild(barEl); }
        status();
        const body = [...wrap.children].filter(c => c !== barEl && c !== warnEl);
        // connection changes and the 2.5 s tick only touch the bar; a tick redraws the lobby only if its player list
        // changed (someone timed out), so the rows don't replay their fade-in every few seconds
        const lobbyKey = s && s.phase === 'lobby' ? JSON.stringify([sess.people(), sess.isHost()]) : null;
        if ((why === 'links' || why === 'tick') && body.length && !(why === 'tick' && lobbyKey && lobbyKey !== shownLobby)) return;
        shownLobby = lobbyKey;
        body.forEach(c => c.remove());
        App.setKeyHandler(null);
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
      if (room) enterRoom(room, name() || mpDefaultName()); else start();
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
