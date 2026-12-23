/* Doodle Party: room, lobby and the pieces both games share.
   One NetRoom session per room. The host picks a game in the lobby; its state carries `mode` ('guess' or
   'phone') and the game's own fields. Each game file registers MODES[mode] = { init, reduce, advance, join, View }. */
'use strict';
const MODES = {};
const Q = new URLSearchParams(location.search);
// For tests against local relays (node libs/netroom/test/relays.mjs): ?local=9101,9102&peer=9000
if (Q.get('local')) NetRoom.configure({
  mqtt: Q.get('local').split(',').map((p, i) => ({ name: 'Local ' + (i + 1), url: `ws://127.0.0.1:${p}/mqtt` })),
  usePeer: !!Q.get('peer'),
  peer: Q.get('peer') ? { host: '127.0.0.1', port: +Q.get('peer'), path: '/', secure: false } : {}
});

/* ---------- small helpers ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
const rid = (n = 8) => NetRoom.randId(n);
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Words in the state are lightly scrambled so they don't show up by accident in a console or a network log.
const obf = (w) => w == null ? null : btoa(encodeURIComponent(w).split('').reverse().join(''));
const deobf = (x) => { try { return decodeURIComponent(atob(x).split('').reverse().join('')); } catch (e) { return ''; } };
const present = (id) => App.room ? App.room.present(id) : true;
const nameOf = (s, id) => ((s.players || []).find(p => p.id === id) || {}).name || 'Someone';
const hue = (id) => { let x = 7; for (const c of String(id)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 360; };
function avatar(id, name, size) {
  const a = h('span', { class: 'av', text: (name || '?').trim().charAt(0).toUpperCase() || '?' });
  a.style.setProperty('--h', hue(id)); if (size) a.style.setProperty('--s', size + 'px');
  return a;
}
function fmtTime(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 100 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); }
function timerEl() { return h('div', { class: 'timer' }, h('b')); }
function setTimer(el, deadline, total) {
  if (!el) return;
  if (!deadline) { el.hidden = true; return; }
  el.hidden = false;
  const left = deadline - App.room.now();
  el.firstChild.textContent = fmtTime(left);
  el.classList.toggle('long', el.firstChild.textContent.length > 3);
  el.style.setProperty('--p', Math.max(0, Math.min(1, left / (total || 1))));
  el.classList.toggle('hurry', left < 10500 && left > 0);
}
function toast(text) {
  const t = h('div', { class: 'toast', text }); document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), 1800); setTimeout(() => t.remove(), 2300);
}
// tiny sound effects (no files)
const Sfx = {
  ctx: null, on: localStorage.getItem('dp:sound') !== 'off',
  tone(freqs, dur = 0.09, type = 'triangle', vol = 0.12) {
    if (!this.on) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      let t = this.ctx.currentTime;
      for (const f of freqs) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur); t += dur * 0.8;
      }
    } catch (e) {}
  },
  good() { this.tone([660, 880, 1175]); }, tick() { this.tone([520], 0.05, 'square', 0.04); },
  turn() { this.tone([392, 523]); }, end() { this.tone([523, 392, 330], 0.14); }
};

/* ---------- the one room definition; the game in play decides the rest ---------- */
const DEFAULT_CFG = { mode: 'guess', rounds: 3, drawTime: 80, words: '', customOnly: false, speed: 'normal' };
function cleanCfg(c) {
  c = Object.assign({}, DEFAULT_CFG, c || {});
  return {
    mode: MODES[c.mode] ? c.mode : 'guess',
    rounds: Math.max(1, Math.min(8, +c.rounds || 3)),
    drawTime: Math.max(30, Math.min(240, +c.drawTime || 80)),
    words: String(c.words || '').slice(0, 2000),
    customOnly: !!c.customOnly,
    speed: ['fast', 'normal', 'slow'].includes(c.speed) ? c.speed : 'normal'
  };
}
const Def = {
  id: 'party', app: 'doodle-party', min: 2, max: 12,
  init(players, rand, prev) {
    const cfg = cleanCfg(App.cfg);
    return Object.assign(MODES[cfg.mode].init(players, cfg, Date.now()), { mode: cfg.mode, players });
  },
  reduce(s, a, pid) {
    const M = MODES[s.mode]; if (!M) return null;
    if (a.tick) return M.advance(s, Date.now());
    return M.reduce(s, a, pid, Date.now());
  },
  join(s, p) { const M = MODES[s.mode]; return M && M.join ? M.join(s, p, Date.now()) : null; }
};

/* ---------- app ---------- */
const App = {
  room: null, view: null, viewKey: null, cfg: cleanCfg(JSON.parse(localStorage.getItem('dp:cfg') || 'null')),
  name: localStorage.getItem('dp:name') || '',
  stage: null,

  boot() {
    this.stage = document.getElementById('app');
    const code = (Q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code && (Q.get('name') || this.name)) this.join(code, Q.get('name') || this.name);
    else this.home(code);
    // the host keeps the game moving (deadlines, hints, players who left)
    setInterval(() => {
      const r = this.room; if (!r || !r.isHost()) return;
      const s = r.state; if (!s || s.phase !== 'play' || !MODES[s.mode]) return;
      if (MODES[s.mode].advance(s, Date.now())) r.act({ tick: 1 });
    }, 250);
    // ...and tells everyone which game and settings are picked in the lobby
    setInterval(() => { const r = this.room; if (r && r.isHost() && r.state && r.state.phase === 'lobby') r.emit({ t: 'cfg', cfg: this.cfg }); }, 2000);
    setInterval(() => { if (this.view && this.view.tick) this.view.tick(); }, 200);
    window.addEventListener('beforeunload', () => { /* keep the seat: NetRoom keeps our id for a reload */ });
  },

  setUrl(code) {
    const q = new URLSearchParams(location.search); q.delete('name');
    if (code) q.set('room', code); else q.delete('room');
    const s = q.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  },
  inviteLink() {
    const q = new URLSearchParams(); q.set('room', this.room.code);
    for (const k of ['local', 'peer']) if (Q.get(k)) q.set(k, Q.get(k));
    return location.origin + location.pathname + '?' + q;
  },

  join(code, name) {
    this.name = name.trim().slice(0, 16) || 'Player';
    localStorage.setItem('dp:name', this.name);
    if (this.room) this.room.close();
    this.room = NetRoom.session(Def, code, this.name, () => this.render(), { onEvent: (d, from) => this.onEvent(d, from) });
    window.__room = this.room;
    this.setUrl(code);
    this.chrome();
    this.render();
  },
  leave() {
    if (this.room) this.room.close();
    this.room = null; window.__room = null;
    if (this.view && this.view.destroy) this.view.destroy();
    this.view = null; this.viewKey = null;
    this.setUrl(null);
    this.home('');
  },
  onEvent(d, from) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'cfg') {
      if (from === this.room.hostId() && !this.room.isHost()) { this.cfg = cleanCfg(d.cfg); if (this.viewKey === 'lobby') this.render(); }
      return;
    }
    for (const m in MODES) if (MODES[m].onEvent) MODES[m].onEvent(d, from);
  },

  /* home screen */
  home(code) {
    document.body.dataset.screen = 'home';
    const name = h('input', { class: 'field', placeholder: 'Your name', maxlength: 16, value: this.name, autocomplete: 'off' });
    const codeIn = h('input', { class: 'field code', placeholder: 'ROOM', maxlength: 6, value: code || '', autocomplete: 'off', spellcheck: 'false' });
    codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    const need = () => { if (name.value.trim()) return true; name.focus(); name.classList.add('shake'); setTimeout(() => name.classList.remove('shake'), 500); return false; };
    const create = () => need() && this.join(NetRoom.newCode(4), name.value);
    const join = () => { if (!need()) return; if (codeIn.value.length < 3) { codeIn.focus(); return; } this.join(codeIn.value, name.value); };
    codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') (codeIn.value ? join() : create()); });
    this.stage.replaceChildren(h('div', { class: 'home' },
      h('div', { class: 'hero' },
        h('div', { class: 'logo', html: LOGO_SVG }),
        h('h1', {}, 'Doodle ', h('span', {}, 'Party')),
        h('p', { class: 'sub' }, 'Draw badly with your friends. No sign-up, just share the room code.')),
      h('div', { class: 'card join-card' },
        h('label', { class: 'lbl' }, 'Your name'), name,
        h('button', { class: 'btn big primary', onclick: create }, 'Create a room'),
        h('div', { class: 'or' }, h('span', {}, 'or join one')),
        h('div', { class: 'row' }, codeIn, h('button', { class: 'btn big', onclick: join }, 'Join'))),
      h('div', { class: 'modes' },
        h('div', { class: 'mode-tile mt-guess' }, h('div', { class: 'mt-ico', html: ICONS.guess }), h('div', { class: 'mt-txt' }, h('h3', {}, 'Guess the Doodle'),
          h('p', {}, 'One person draws a secret word, everyone else races to guess it in the chat. Faster guesses score more.'))),
        h('div', { class: 'mode-tile mt-phone' }, h('div', { class: 'mt-ico', html: ICONS.phone }), h('div', { class: 'mt-txt' }, h('h3', {}, 'Doodle Telephone'),
          h('p', {}, 'Write a sentence, draw someone else\'s, describe someone else\'s drawing... then watch how wrong it all went.'))))
    ));
    setTimeout(() => (name.value ? codeIn : name).focus(), 50);
  },

  /* the bar above every room screen */
  chrome() {
    document.body.dataset.screen = 'room';
    const codeChip = h('button', { class: 'code-chip', title: 'Copy invite link', onclick: () => this.copyInvite() }, h('small', {}, 'Room'), h('b', { text: this.room.code }), h('i', { html: ICONS.copy }));
    // connection: a status dot and NetRoom's route picker (Auto, or one server by hand; the room follows)
    this.linkDot = h('i'); this.picker = NetRoom.picker(this.room, { title: 'Connection (Auto picks one that works)' });
    this.linksEl = h('div', { class: 'links' }, this.linkDot, this.picker);
    this.soundBtn = h('button', { class: 'icon-btn', title: 'Sound', onclick: () => { Sfx.on = !Sfx.on; localStorage.setItem('dp:sound', Sfx.on ? 'on' : 'off'); this.soundBtn.innerHTML = Sfx.on ? ICONS.sound : ICONS.mute; } });
    this.soundBtn.innerHTML = Sfx.on ? ICONS.sound : ICONS.mute;
    this.main = h('main', { class: 'room-main' });
    this.stage.replaceChildren(
      h('header', { class: 'topbar' },
        h('div', { class: 'tb-brand', html: LOGO_SVG + '<span>Doodle <b>Party</b></span>' }),
        codeChip, h('div', { class: 'grow' }), this.linksEl, this.soundBtn,
        h('button', { class: 'btn small ghost', onclick: () => { if (confirm('Leave this room?')) this.leave(); } }, 'Leave')),
      this.main);
    this.viewKey = null;
  },
  copyInvite() {
    const link = this.inviteLink();
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Invite link copied!'), () => prompt('Copy this link:', link));
  },

  render() {
    if (!this.room) return;
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this.draw(); });
  },
  draw() {
    const r = this.room; if (!r) return;
    const n = r.net.upCount();
    this.linkDot.className = n ? 'up' : ''; this.linkDot.title = r.net.route ? r.net.route + (n ? ' (connected)' : ' (reconnecting...)') : 'Looking for a connection...';
    this.linksEl.classList.toggle('bad', n === 0); this.picker.refresh();
    const s = r.state;
    let key = !s ? 'wait' : s.phase === 'lobby' ? 'lobby' : (MODES[s.mode] ? s.mode : 'wait');
    if (key !== this.viewKey) {
      if (this.view && this.view.destroy) this.view.destroy();
      this.viewKey = key;
      this.view = key === 'wait' ? Waiting() : key === 'lobby' ? Lobby() : MODES[key].View();
      this.main.replaceChildren(this.view.el);
      this.main.dataset.view = key;
    }
    if (this.view.update) this.view.update(s);
  }
};

function Waiting() {
  const el = h('div', { class: 'waiting card' }, h('div', { class: 'spinner' }), h('h2', {}, 'Joining room...'),
    h('p', { class: 'muted' }, 'Connecting to the other players. If nobody else is in this room yet, it opens in a moment.'));
  return { el, update() {
    const n = App.room.net.upCount();
    el.querySelector('p').textContent = n ? 'Connected. Waiting for the room to answer...' : 'Looking for a connection...';
  } };
}

/* ---------- lobby ---------- */
function Lobby() {
  const el = h('div', { class: 'lobby' });
  const players = h('div', { class: 'card lobby-players' });
  const games = h('div', { class: 'card lobby-game' });
  el.append(players, games);
  let lastSig = '';
  const host = () => App.room.isHost();
  const set = (k, v) => {
    if (!host()) return;
    App.cfg = cleanCfg(Object.assign({}, App.cfg, { [k]: v }));
    localStorage.setItem('dp:cfg', JSON.stringify(App.cfg));
    App.room.emit({ t: 'cfg', cfg: App.cfg });
    lastSig = ''; App.render();
  };
  const seg = (k, opts) => h('div', { class: 'seg' }, opts.map(([v, label]) =>
    h('button', { class: App.cfg[k] === v ? 'on' : '', disabled: !host(), onclick: () => set(k, v) }, label)));

  function update() {
    const r = App.room, ppl = r.people();
    const sig = JSON.stringify([ppl, App.cfg, host()]);
    if (sig === lastSig) return; lastSig = sig;
    const me = ppl.find(p => p.me);
    players.replaceChildren(...[
      h('div', { class: 'card-head' }, h('h2', {}, 'Players'), h('span', { class: 'count' }, `${ppl.length}/${Def.max}`)),
      h('ul', { class: 'plist' }, ppl.map(p => h('li', { class: p.me ? 'me' : '' }, avatar(p.id, p.name), h('span', { class: 'pname', text: p.name }),
        p.host ? h('span', { class: 'tag host', title: 'Host', html: ICONS.crown }) : null, p.me ? h('span', { class: 'tag', text: 'you' }) : null))),
      ppl.length < 2 ? h('p', { class: 'muted hint' }, 'Waiting for friends to join...') : null,
      h('div', { class: 'invite' },
        h('div', { class: 'big-code', title: 'Room code', text: r.code }),
        h('button', { class: 'btn', onclick: () => App.copyInvite() }, h('span', { html: ICONS.copy }), ' Copy invite link'),
        h('button', { class: 'btn ghost small', onclick: () => { const n = prompt('Your name', me.name); if (n && n.trim()) { App.name = n.trim().slice(0, 16); localStorage.setItem('dp:name', App.name); r.rename(App.name); } } }, 'Change my name'))].filter(Boolean));

    const c = App.cfg, M = c.mode;
    const tile = (m, title, desc) => h('div', { class: `mode-tile pick mt-${m} ${M === m ? 'on' : ''} ${host() ? 'can' : (M !== m ? 'off' : '')}`, role: 'button', tabindex: host() ? 0 : -1,
      onclick: () => set('mode', m), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set('mode', m); } } },
      h('div', { class: 'mt-ico', html: ICONS[m] }), h('div', { class: 'mt-txt' }, h('h3', {}, title), h('p', {}, desc)));
    const settings = M === 'guess' ? [
      h('div', { class: 'setting' }, h('label', {}, 'Rounds'), seg('rounds', [[2, '2'], [3, '3'], [4, '4'], [5, '5']])),
      h('div', { class: 'setting' }, h('label', {}, 'Drawing time'), seg('drawTime', [[60, '60s'], [80, '80s'], [100, '100s'], [120, '120s'], [150, '150s']])),
      h('div', { class: 'setting col' }, h('label', {}, 'Your own words ', h('small', {}, '(optional, separated by commas)')),
        host() ? h('textarea', { class: 'field', rows: 2, placeholder: 'mr. whiskers, our school, pizza friday', value: c.words, onchange: (e) => set('words', e.target.value) })
          : h('div', { class: 'muted', text: c.words ? `${c.words.split(',').filter(w => w.trim()).length} custom words added` : 'None' }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.customOnly, disabled: !host(), onchange: (e) => set('customOnly', e.target.checked) }), ' Use only these words'))
    ] : [
      h('div', { class: 'setting' }, h('label', {}, 'Speed'), seg('speed', [['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Relaxed']])),
      h('p', { class: 'muted' }, 'Everyone writes a sentence, then the books get passed around: draw what you read, describe what you see. ',
        h('b', {}, 'Best with 4 or more players.'))
    ];
    const enough = ppl.length >= 2;
    games.replaceChildren(
      h('div', { class: 'card-head' }, h('h2', {}, host() ? 'Pick a game' : 'Game')),
      h('div', { class: 'mode-pick' },
        tile('guess', 'Guess the Doodle', 'Take turns drawing a secret word while everyone guesses.'),
        tile('phone', 'Doodle Telephone', 'Write, draw, describe, repeat. Then laugh at the results.')),
      h('div', { class: 'settings' }, settings),
      host() ? h('button', { class: 'btn big primary start', disabled: !enough, onclick: () => r.act({ start: true }) }, enough ? 'Start game' : 'Need at least 2 players')
        : h('p', { class: 'waiting-host' }, h('span', { class: 'dots' }), ` Waiting for ${(ppl.find(p => p.host) || {}).name || 'the host'} to start`));
  }
  return { el, update };
}

/* ---------- art ---------- */
const LOGO_SVG = '<svg viewBox="0 0 48 48" class="logo-svg"><rect x="4" y="8" width="34" height="30" rx="5" fill="#fff" stroke="currentColor" stroke-width="3"/><path d="M10 30c4-9 8-12 11-6s6 4 10-6" fill="none" stroke="#e8412c" stroke-width="3.2" stroke-linecap="round"/><path d="M30 6l12 12-14 14-7 2 2-7z" fill="#f7c82f" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M38 14l-6-6" stroke="currentColor" stroke-width="3"/></svg>';
const ICONS = {
  guess: '<svg viewBox="0 0 48 48"><rect x="5" y="9" width="28" height="22" rx="4" fill="#fff" stroke="currentColor" stroke-width="3"/><circle cx="19" cy="20" r="5" fill="#f7c82f" stroke="currentColor" stroke-width="2.5"/><path d="M27 31l12 0a4 4 0 0 0 4-4v-9a4 4 0 0 0-4-4h-3" fill="none" stroke="currentColor" stroke-width="3"/><text x="38" y="26" font-size="12" font-weight="900" text-anchor="middle" fill="currentColor">?</text><path d="M14 31l-3 7 8-7" fill="#fff" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>',
  phone: '<svg viewBox="0 0 48 48"><rect x="4" y="12" width="18" height="24" rx="3" fill="#fff" stroke="currentColor" stroke-width="3" transform="rotate(-8 13 24)"/><rect x="26" y="12" width="18" height="24" rx="3" fill="#ffcf8a" stroke="currentColor" stroke-width="3" transform="rotate(8 35 24)"/><path d="M9 20h8M9 25h6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" transform="rotate(-8 13 24)"/><circle cx="35" cy="23" r="4" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M21 6c3-3 7-3 9 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M29 3l1 3-3 1" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  crown: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#f7c82f" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M14.5 3.5l6 6L10 20H4v-6z" fill="#f7c82f" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sound: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 21V5" stroke="currentColor" stroke-width="2"/></svg>',
  dice: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>'
};
