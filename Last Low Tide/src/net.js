/* Playing with friends, 2 to 4 on one island, over libs/netroom (free public relays, no server).
   One player keeps the island (the host): the clock, the creatures, damage to buildings and the lighthouse are worked out
   there and sent round ten times a second. Everyone moves themselves, carries their own things, and works out their own
   hits. Anything done to the world is an op: a small function that runs on your screen at once and then on everybody
   else's, so there is one copy of the rules for playing alone and together. If the host leaves, the next player's copy of
   the island becomes the real one. Everyone keeps a save.
   Messages: hi (let me in), ro (who is here), p (where I am), o (ops), s (the host's snapshot), y (slow sync), c (what I
   carry, for the save), t (to one player), k (a piece of something long), by (bye). */
'use strict';
const NET_V = 5, SEATS = 4, NICKS = ['Heron', 'Limpet', 'Wrack', 'Cockle', 'Plover'], TOOL_IDS = [...Object.keys(TOOLS), ...Object.keys(ITEMS).filter(usable), 'hammer'], cm = v => Math.round(v * 100);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
Object.assign(P, { id: 'me', seat: 0, name: cleanName(RG && RG.isSet('name') ? RG.get('name') : store.get('name', '') || RG && RG.playerName()) || 'You', swings: 0, down: 0, helping: 0 });
const Net = {
  on: false, host: false, room: null, code: '', hostId: null, term: 0, phase: 'off', list: [], out: [], evs: [], dirty: new Set(), beat: null, seq: 0, t: 0, fastK: 1, target: null, err: '', parts: {}, pids: 0, ready: new Set(), was: new Set(), last: new Map(), uid: store.get('uid', null) || (() => { const u = Math.random().toString(36).slice(2, 10); store.set('uid', u); return u; })(),
  // is this screen the one that decides? (always, when you're alone)
  auth() { return !this.on || this.host; }, pid() { return `${this.base}${(++this.pids).toString(36)}`; }, base: Math.random().toString(36).slice(2, 6) + '-',

  // ---- doing things to the world ----
  op(name, ...a) { OPS[name](null, ...a); if (this.on) this.out.push([name, ...a]); }, push(name, ...a) { if (this.on) this.out.push([name, ...a]); },
  emit(name, ...a) { if (this.on && this.host) this.evs.push([name, ...a]); }, say(text, big) { UI.toast(text, big); this.emit('say', text, big ? 1 : 0); }, mark(p) { if (this.on && this.host) this.dirty.add(p); },
  tell(to, name, ...a) { if (this.room) this.room.send('t', { to, n: name, a }); },

  // ---- opening and joining ----
  config() { try { const q = new URLSearchParams(location.search), l = q.get('local'); if (l) NetRoom.configure({ routes: l.split(',').map((port, i) => ({ name: 'Local ' + (i + 1), type: 'mqtt', url: `ws://127.0.0.1:${port}/mqtt` })) }); } catch (e) {} },
  link() { return location.href.split(/[?#]/)[0] + '?' + (/[?&]local=[^&]+/.exec(location.search) ? /local=[^&]+/.exec(location.search)[0] + '&' : '') + 'island=' + this.code; },
  connect(code) { this.shut(); if (typeof NetRoom === 'undefined') { this.err = 'This page can\'t open network connections.'; return false; } this.code = code; this.on = true; this.err = ''; this.room = NetRoom.open({ app: 'last-low-tide', game: 'coop', code, onMsg: m => this.take(m), onLinks: () => UI.links() }); P.id = this.room.id; Crew.others = []; this.beat = new Beat(); Ticker.start(); Rooms.here(code); return true; },
  // keep an island open to friends. phase: 'lobby' (a new one, waiting to begin) or 'play'
  open(phase) { if (!this.connect(NetRoom.newCode(4))) return; Object.assign(this, { host: true, hostId: P.id, phase, term: 1, listed: store.get(this.fresh ? 'listed' : 'listedOwn', !!this.fresh) }); P.seat = 0; this.list = [this.mine()]; this.last.clear(); this.roster(); },
  join(code) { code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 4) { this.err = 'Island codes are 4 letters or numbers.'; return UI.friends(); } if (!this.connect(code)) return UI.friends(); Object.assign(this, { host: false, hostId: null, hostAt: 0, mine0: null, phase: 'joining', term: 0, list: [], since: Date.now(), knockT: 0 }); UI.lobby(); this.knock(); },
  mine() { return { id: P.id, seat: P.seat, name: P.name, skin: settings.skin, uid: this.uid }; },
  knock() { this.knockT = Date.now(); this.room.send('hi', { v: NET_V, n: P.name, u: this.uid, s: settings.skin }); },
  shut() { if (this.room) { const r = this.room; try { this.flush(); r.send('by', {}); } catch (e) {} setTimeout(() => r.close(), 200); } for (const q of Crew.others) if (q.mate) q.mate.dispose(); Crew.others = []; UI.tags(); Object.assign(this, { on: false, host: false, room: null, hostId: null, phase: 'off', list: [], out: [], evs: [], parts: {}, target: null }); this.dirty.clear(); this.ready.clear(); this.last.clear(); this.was.clear(); Object.assign(P, { id: 'me', seat: 0, uid: this.uid, down: 0 }); Ticker.stop(); Rooms.sync(); Rooms.here(null); },
  fail(why) { const inGame = G.state !== 'title'; this.shut(); this.err = why; if (inGame) Game.toTitle(); UI.friends(); },
  leave() { this.shut(); },

  // you changed your name or your hands
  renew() { if (!this.on || !this.room) return; if (!this.host) return this.room.send('hi', { v: NET_V, n: P.name, u: this.uid, s: settings.skin, x: 1 }); const l = this.list.find(q => q.id === P.id); if (l) { l.name = P.name = this.unique(P.name, P.id); l.skin = settings.skin; this.roster(); } },

  // two of the same name would be hard to tell apart
  unique(name, id) { const used = this.list.filter(q => q.id !== id).map(q => q.name.toLowerCase()), free = n => !used.includes(n.toLowerCase()); if (free(name)) return name; if (NICKS.includes(name)) { const n = NICKS.find(free); if (n) return n; } for (let i = 2; ; i++) if (free(`${name.slice(0, 12)} ${i}`)) return `${name.slice(0, 12)} ${i}`; },

  // ---- who is here ----
  roster() { Rooms.sync(); if (this.host && this.room) this.room.send('ro', { t: this.term, ph: this.phase, d: this.phase === 'lobby' ? UI.setup.diff : G.diff, day: this.phase === 'play' ? G.day : 0, l: this.list.map(q => [q.id, q.seat, q.name, q.skin, q.uid]) }); },
  seat(list) {      // makes Crew.others match the list
    this.list = list; for (const l of list) this.was.add(l.id); for (const q of [...Crew.others]) if (!list.some(l => l.id === q.id)) this.gone(q); for (const l of list) { if (l.id === P.id) { P.seat = l.seat; P.uid = l.uid; P.name = l.name; continue; } let q = Crew.by(l.id); if (!q || q === P) { q = { id: l.id, x: 0, y: -50, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, hp: 100, tool: 'hands', swings: 0, dead: true, away: true, ground: true, at: 0 }; Crew.others.push(q); this.last.set(l.id, Date.now()); if (G.state === 'play' && this.list.length > 1 && this.phase === 'play' && !this.hush) { UI.toast(`${l.name} washed up on your island`, true); Snd.play('horn', 0.5); } } Object.assign(q, { seat: l.seat, name: l.name, skin: l.skin, uid: l.uid }); }
    UI.crewList(); if (UI.lobbyOn) UI.lobby();
  },
  gone(q) { Crew.others = Crew.others.filter(o => o !== q); for (const p of Build.list) if (p.by && p.by.delete(q.id)) Motion.wake(p); if (q.mate) q.mate.dispose(); if (P.watch === q) P.watch = null; for (const c of Mobs.list) { if (c.holds === q) c.holds = null; if (c.tgt === q) c.tgt = null; if (c.who === q) c.who = null; } UI.tags(); },
  bye(id) { const l = this.list.find(q => q.id === id); if (!l) return; if (G.state === 'play') UI.toast(`${l.name} left the island`, true); const wasHost = id === this.hostId; this.last.delete(id); this.ready.delete(id); this.seat(this.list.filter(q => q.id !== id)); if (this.host) this.roster(); else if (wasHost) this.elect(); },
  // the host is gone: whoever has the lowest seat keeps the island from here on
  elect() { if (this.phase !== 'play') return this.fail('The island\'s keeper left.'); const first = [...this.list].sort((a, b) => a.seat - b.seat)[0]; if (!first) return; this.hostId = first.id; this.hostAt = Date.now(); this.beat = new Beat(); for (const c of Mobs.list) c.trail = null; if (first.id !== P.id) return; this.host = true; this.term++; this.target = null; this.fastK = 1; for (const c of Mobs.list) { c.cd = 1; c.bold = 0; if (c.kind === 'gulper') { c.phase = 'circle'; c.pt = 3; } if (c.kind === 'under') { c.roarT = 9; Mobs.boss = c; } } this.roster(); if (this.list.length > 1) UI.toast('You\'re keeping the island now', true); },

  // ---- messages in ----
  take(m) {
    const d = m.d, f = m.f; if (!this.on || !d) return; if (this.last.has(f)) this.last.set(f, Date.now());
    if (m.k === 'by') return this.bye(f);
    if (m.k === 'ro') {
      if (this.host && f !== P.id) {
        if (!this.list.some(q => q.id === f) && !this.was.has(f)) { if (this.list.length < 2) { this.open(this.phase); if (UI.lobbyOn) UI.lobby(); else if (UI.open === 'pause') UI.pause(); } return; }   // strangers who happen to have the same code: take another
        // two of us think we keep this island (somebody's connection dropped for a while): the one with more people wins, then the one who kept it first
        const a = d.l.length - this.list.length; if (a < 0 || (a === 0 && (d.t > this.term || (d.t === this.term && f > P.id)))) return; Object.assign(this, { host: false, hush: true, phase: 'loading', since: Date.now(), target: null, term: d.t, hostAt: 0, mine0: Game.char() });
      }
      if (this.hostId && this.hostId !== f && Date.now() - (this.hostAt || 0) < 3500) return; if (this.hostId !== f) { this.beat = new Beat(); for (const c of Mobs.list) c.trail = null; } this.term = d.t; this.hostId = f; this.hostAt = Date.now(); this.last.set(f, Date.now()); const was = this.phase, list = d.l.map(([id, seat, name, skin, uid]) => ({ id, seat, name: cleanName(name) || 'Friend', skin, uid })); if (!list.some(q => q.id === P.id)) { if (this.phase !== 'joining' && Date.now() - (this.knockT || 0) > 1000) this.knock(); return; }
      if (was !== 'play') { G.diff = d.d; this.day = d.day; } if (was === 'lobby' && d.ph === 'play') { this.phase = 'loading'; this.since = Date.now(); this.knock(); } this.seat(list); if (was === 'joining') { this.since = Date.now(); this.phase = d.ph === 'play' ? 'loading' : 'lobby'; Snd.play('part'); UI.lobby(); } this.hush = false; return;
    }
    if (m.k === 'hi') { if (this.host) this.admit(f, d); return; }
    if (m.k === 'no') { if (d.to === P.id) this.fail(d.why); return; }
    if (m.k === 'k') { const key = f + d.i; if (d.to !== P.id) return; const b = this.parts[key] = this.parts[key] || []; b[d.j] = d.s; if (b.filter(x => x !== undefined).length === d.n) { delete this.parts[key]; const o = JSON.parse(b.join('')); TELL[d.w](f, o); } return; }
    const q = Crew.others.find(o => o.id === f); if (!q && m.k !== 't') return;
    if (m.k === 'p') return this.place(q, d); if (m.k === 'c') { if (d.u) G.guests[d.u] = d.c; return; }
    if (m.k === 'o') { if (this.phase === 'play' && G.state !== 'title') for (const [n, ...a] of d) if (Object.hasOwn(OPS, n)) OPS[n](q, ...a); return; }
    if (m.k === 't') { if ((d.to === P.id || d.to === '*') && Object.hasOwn(TELL, d.n)) TELL[d.n](f, ...d.a); return; }
    if (f !== this.hostId || this.host || this.phase !== 'play') return; this.hostAt = Date.now(); if (m.k === 's') this.snap(d); if (m.k === 'y') this.sync(d);
  },
  admit(id, d) {
    const l = this.list.find(q => q.id === id); this.last.set(id, Date.now()); if (l) { l.name = this.unique(cleanName(d.n) || l.name, id); l.skin = clamp(d.s | 0, 0, 4); if (this.phase === 'play' && !d.x && Date.now() - (l.sent || 0) > 8000) this.welcome(l); return this.roster(); } const no = why => this.room.send('no', { to: id, why });
    if (d.v !== NET_V) return no('You have different versions of the game. Both of you, refresh the page.'); if (this.list.length >= SEATS) return no('That island is full (4 players).'); if (this.phase === 'play' && G.state === 'won') return no('They have just been rescued. Ask for a new island.');
    let s = 0; while (this.list.some(q => q.seat === s)) s++; let u = String(d.u || id); if (u === this.uid || this.list.some(q => q.uid === u)) u += s; const n = { id, seat: s, name: this.unique(cleanName(d.n) || 'Friend ' + s, id), skin: clamp(d.s | 0, 0, 4), uid: u }; this.seat([...this.list, n]); this.roster(); if (this.phase === 'play') this.welcome(n); if (UI.lobbyOn) Snd.play('part');
  },
  // sends someone the whole island
  welcome(l) { l.sent = Date.now(); const s = Game.pack(), mine = s.guests[l.uid]; for (const k of ['p', 'inv']) delete s[k]; s.guests = Object.assign({}, s.guests, { [this.uid]: Game.char() }); s.char = mine || null; s.crew = G.crew; this.long(l.id, 'island', s); this.syncT = 0; },
  long(to, what, o) { const s = JSON.stringify(o), n = Math.ceil(s.length / 7000), i = Math.random().toString(36).slice(2, 7); for (let j = 0; j < n; j++) setTimeout(() => this.room && this.room.send('k', { to, w: what, i, j, n, s: s.slice(j * 7000, (j + 1) * 7000) }), j * 45); },
  now() { return G.manual ? this.t : performance.now() / 1000; },
  place(q, [t, x, y, z, yaw, pitch, f, tool, sw, hp, draw]) { if (hp < q.hp - 2 && !q.dead && !q.down && !(f & 1056)) hear(f & 64 ? 'dying' : q.hp - hp > 16 ? 'pain' : 'ouch', 0.9, x / 100, z / 100, 45);   // you hear it when they are hit
    if (hp < q.hp - 1 && !q.dead) q.ouch = Math.min(1, 0.4 + (q.hp - hp) / 40); if (!q.beat) { q.beat = new Beat(); q.trail = []; } q.beat.add(t / 1e3); mark(q.trail, t / 1e3, x / 100, y / 100, z / 100, yaw / 100, pitch / 100); if (q.trail.length === 1) { q.x = x / 100; q.y = y / 100; q.z = z / 100; q.yaw = yaw / 100; } Object.assign(q, { ground: !!(f & 1), swim: !!(f & 2), crouch: !!(f & 4), sprint: !!(f & 8), torch: !!(f & 16), dead: !!(f & 32), down: !!(f & 64), sleeping: !!(f & 128), coat: !!(f & 256), vest: !!(f & 512), away: !!(f & 1024), busy: !!(f & 2048), eating: !!(f & 4096), tool: TOOL_IDS[tool] || 'hands', swings: sw, hp, draw: draw / 10 }); },
  snap(d) {
    this.beat.add(d.c / 1e3); this.target = d.t / 1e4; this.fastK = d.f || 1; const b = G.beacon, lit = b.lit; [b.lit, b.hp, b.oil, b.nights, b.dark, b.broken] = [!!d.b[0], d.b[1], d.b[2] / 100, d.b[3], d.b[4] / 100, !!d.b[5]]; if (lit !== b.lit) UI.dirty = true;
    if (d.e) for (const [n, ...a] of d.e) if (Object.hasOwn(EVS, n)) EVS[n](...a); if (d.d) for (const [id, hp] of d.d) { const p = Build.by(id); if (p) { if (hp < p.hp) p.shake = 0.25; p.hp = hp; } } Mobs.unpack(d.m, !!d.a, d.c / 1e3);
  },
  // now and then: how full, how hot, how grown; and a check that we have the same buildings
  sync(d) { for (const [id, a] of d.p) { const p = Build.by(id); if (p) for (const k in a) p[k] = a[k]; } Object.assign(G, { crew: d.crew }); for (const k in d.pt) G.parts[k] = true; for (const k in d.ft) G.fitted[k] = true; for (const k in d.pl) G.plans[k] = true; this.odd = d.h === this.hash() ? 0 : (this.odd || 0) + 1; if (this.odd > 1) { this.odd = 0; this.tell(this.hostId, 'need'); } if (d.day !== G.day && Math.abs(dayOf(G.time) - d.day) < 1 && G.day < d.day) Game.newDay(); },
  hash() { let h = 7; for (const s of [...Build.list.map(p => p.id + (p.steel ? '*' : '') + (p.kind === 'chest' ? JSON.stringify([Object.keys(p.items).sort().map(k => [k, p.items[k]]), p.tools.map(t => t.join()).sort()]) : '')), ...Sacks.list.map(s => s.id), Object.keys(G.taken).sort().join()].sort()) for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; },

  // ---- messages out, and everything that has to happen as time goes by ----
  fast() { if (!this.on) return P.sleeping ? 9 : 1; if (this.host) this.fastK = Crew.up().length && Crew.up().every(q => q.sleeping) ? 9 : 1; return this.fastK; },
  // a friend's clock is nudged towards the host's, so that nothing on it happens twice
  clock(dt) { if (this.target === null) return; this.target += dt / HOUR; const e = this.target - G.time; if (Math.abs(e) > 0.35) G.time = this.target; else G.time += clamp(e, -0.02, 0.02) * Math.min(1, dt * 4); },
  state() { const f = (P.ground ? 1 : 0) | (P.swim ? 2 : 0) | (P.crouch ? 4 : 0) | (P.sprint ? 8 : 0) | (P.torch ? 16 : 0) | (P.dead ? 32 : 0) | (P.down > 0 ? 64 : 0) | (P.sleeping ? 128 : 0) | (Inv.gear.coat ? 256 : 0) | (Inv.gear.vest ? 512 : 0) | (G.state !== 'play' ? 1024 : 0) | (UI.open ? 2048 : 0) | (Rig.eat ? 4096 : 0); return [cm(P.x), cm(P.y), cm(P.z), cm(P.yaw % TAU), cm(P.pitch), f, TOOL_IDS.indexOf(Build.kind ? 'hammer' : P.hand || P.tool), P.swings & 255, Math.round(P.hp), Math.round((P.draw || 0) * 10)]; },
  flush() { if (this.out.length && this.room) { this.room.send('o', this.out); this.out = []; } },
  step(dt) {
    if (!this.on || !this.room) return; this.t += dt; this.beatT = (this.beatT || 0) - dt; const now = Date.now();
    if (this.beatT <= 0) { this.beatT = 1; Rooms.sync(); if (this.host) this.roster(); else if (this.phase === 'joining') { this.knock(); if (now - this.since > 32000) return this.fail(this.room.route ? 'No island with that code. Check it, and that your friend still has it open.' : 'Could not reach the relays. Check your internet connection.'); } else if (this.phase === 'loading') { if (now - this.knockT > 9000) this.knock(); if (now - this.since > 45000) return this.fail('Found the island, but it never arrived. Try again, or pick another connection.'); }
      if (this.host && this.phase === 'intro') this.start();
      for (const l of [...this.list]) if (l.id !== P.id && now - (this.last.get(l.id) || now) > (l.id === this.hostId ? 9000 : 14000)) { this.bye(l.id); if (!this.on) return; } UI.crewList(); }
    if (this.phase !== 'play' && this.phase !== 'intro') return; const s = this.state(), key = s.join(); this.sendT = (this.sendT || 0) - dt; if (this.sendT <= 0 && (key !== this.sentP || this.t - (this.sentAt || 0) > 1)) { this.sendT = 0.1; this.sentP = key; this.sentAt = this.t; this.room.send('p', [Math.round(this.now() * 1e3), ...s]); } this.outT = (this.outT || 0) - dt; if (this.outT <= 0) { this.outT = 0.05; this.flush(); }
    if (!this.host || this.phase !== 'play' || G.state === 'intro') return; this.snapT = (this.snapT || 0) - dt; this.syncT = (this.syncT || 0) - dt;
    if (this.snapT <= 0 && Crew.others.length) { this.snapT = 0.1; this.seq++; const all = this.seq % 10 === 0, b = G.beacon, o = { c: Math.round(this.now() * 1e3), t: Math.round(G.time * 1e4), f: this.fastK, m: Mobs.pack(all), b: [b.lit ? 1 : 0, Math.round(b.hp), cm(b.oil), b.nights, cm(b.dark || 0), b.broken ? 1 : 0] }; if (all) o.a = 1; if (this.evs.length) { o.e = this.evs; this.evs = []; } if (this.dirty.size) { o.d = [...this.dirty].filter(p => Build.list.includes(p)).map(p => [p.id, Math.round(p.hp)]); this.dirty.clear(); } this.room.send('s', o); } else if (!Crew.others.length) { this.evs.length = 0; this.dirty.clear(); }
    if (this.syncT <= 0 && Crew.others.length) { this.syncT = 4; this.flush(); this.room.send('y', { p: Build.list.filter(p => LIVE.test(p.kind)).map(p => { const a = { hp: Math.round(p.hp) }; for (const k of ['fuel', 'water', 'grown', 'catch', 'ammo']) if (p[k] !== undefined) a[k] = +p[k].toFixed(2); return [p.id, a]; }), h: this.hash(), crew: G.crew, day: G.day, pt: G.parts, ft: G.fitted, pl: G.plans }); }
  },
  // the opening is over here; the island starts once it is over for everyone
  woke() { this.awake = true; if (!this.host) { this.tell(this.hostId, 'awake'); if (this.phase === 'play') { Game.enter(); return; } } else this.ready.add(P.id); UI.waiting(); this.start(); },
  start() { if (!this.host || this.phase !== 'intro' || !this.awake) return; const late = Date.now() - this.since > 70000; if (!late && this.list.some(l => this.cast.includes(l.id) && !this.ready.has(l.id))) return; this.phase = 'play'; this.roster(); this.tell('*', 'start'); Game.enter(); },
  begin() { const seed = 1 + Math.floor(Math.random() * 99999); this.cast = this.list.map(l => l.id); this.flush(); G.crew = this.list.length; this.tell('*', 'go', seed, G.diff, G.crew); TELL.go(P.id, seed, G.diff, G.crew); }
};
const LIVE = /^(campfire|catcher|planter|pot|ballista)$/;

// ---- what can be done to the world. who: the friend who did it, or null if it was you ----
const OPS = {
  take(who, id) { const n = Nodes[id]; if (!n) return; if (n.alive) { if (n.kind !== 'palm' && n.kind !== 'boulder') Motion.fly(n, who || P); killNode(n); if (who) hear('pickup', 0.5, n.x, n.z, 20); } G.taken[id] = G.day; },
  chop(who, id, pow) { const n = Nodes[id]; if (!n || !n.alive) return; n.hp -= pow; { const q = who || P; Motion.shake(n, q.x, q.z, pow > 3 ? 1.5 : 1); } if (who) { hear(n.kind === 'palm' ? 'chop' : 'mine', 0.9, n.x, n.z, 40); FX.burst(n.x, n.y + 1, n.z, 5, { color: n.kind === 'palm' ? '#d9b98a' : '#b9bec0', speed: 2.4, size: 0.1, g: 9 }); } if (n.hp <= 0) { killNode(n); G.taken[id] = G.day; } },
  build(who, p) { if (Build.by(p.id) || !HP[p.kind] || ![p.x, p.y, p.z, p.ry].every(Number.isFinite)) return; { const q = Build.add(Object.assign({}, p)); q.pop = 0; Motion.wake(q); } if (who) hear('build', 1, p.x, p.z, 40); else Snd.play('build'); FX.burst(p.x, p.y + 0.3, p.z, 12, { color: '#d9c79a', speed: 2.5, size: 0.25, a: 0.5 }); },
  pull(who, id) { const p = Build.by(id); if (p) Build.remove(p, true); }, door(who, id, open) { const p = Build.by(id); if (p) { Build.swing(p, open); hear('creak', 1, p.x, p.z, 30); hear('plank', 1.4, p.x, p.z, 30); } },
  // somebody has a chest open, or has let the lid down again
  lid(who, id, on) { const p = Build.by(id); if (!p || !p.lid) return; p.by = p.by || new Set(); const k = who ? who.id : P.id; if (on) p.by.add(k); else p.by.delete(k); if (on) hear('lid', 0.9, p.x, p.z, 22); Motion.wake(p); },
  fuel(who, id) { const p = Build.by(id); if (!p) return; if (p.fuel <= 0) hear('ignite', 1, p.x, p.z, 30); p.fuel = Math.min(330, Math.max(0, p.fuel) + 48); hear('thunk', 0.8, p.x, p.z, 30); }, cook(who, id, n) { const p = Build.by(id); if (!p) return; const on = p.cook > 0; p.cooking = (on ? p.cooking : 0) + n; p.cook = (on ? p.cook : 3) + n * 1.5; p.chef = who ? who.uid : P.uid || Net.uid; hear('ignite', 1, p.x, p.z, 30); }, tink(who, x, z) { if (who) hear('clang', 0.55, x, z, 45); },
  mend(who, id) { const p = Build.by(id); if (!p) return; p.hp = Math.min(HP[p.kind], p.hp + HP[p.kind] * 0.34); hear('build', 1, p.x, p.z, 30); Net.mark(p); }, drink(who, id) { const p = Build.by(id); if (p) p.water = Math.max(0, p.water - 1); }, pot(who, id, left) { const p = Build.by(id); if (p) p.catch = left; }, pick(who, id) { const p = Build.by(id); if (p) p.grown = 0; }, ammo(who, id, n) { const p = Build.by(id); if (p) p.ammo = Math.min(30, p.ammo + n); },
  put(who, id, item, k) { const p = Build.by(id); if (!p || !p.items || !ITEMS[item]) return; p.items[item] = Math.max(0, (p.items[item] || 0) + k); if (!p.items[item]) delete p.items[item]; UI.dirty = true; },
  // the same for tools and clothes, one at a time (w: the hits left in it)
  stash(who, id, item, w) { const p = Build.by(id), t = tidyKit([[item, w]])[0]; if (p && p.tools && t) p.tools.push(t); UI.dirty = true; }, fetch(who, id, item, w) { const p = Build.by(id); if (p && p.tools) pluck(p.tools, item, w); UI.dirty = true; },
  plate(who, id) { const p = Build.by(id); if (!p || p.steel) return; Build.plate(p); hear('rivet', 1, p.x, p.z, 45); FX.burst(p.x, p.y + 0.8, p.z, 16, { color: '#ffe0a0', speed: 3, up: 1.5, size: 0.06, g: 8, glow: 2, life: 0.6 }); },
  part(who, id) { const w = G.sites.find(q => q.id === id); if (!w || w.taken) return; w.taken = true; w.glow.visible = false; G.parts[w.part] = true; const plans = RECIPES.filter(r => r.plan === id), n = PARTS[w.part].n; if (plans.length) G.plans[id] = true; Snd.play('part'); UI.toast(who ? `${who.name} found the ${n.toLowerCase()}. It goes in the lighthouse` : `${n} found. Take it up to the lighthouse`, true); if (plans.length) UI.plans(plans); UI.dirty = true; },
  page(who, id) { if (!who) return; const p = PAGES.find(q => q.id === id); if (!p) return; Pages.find(id); UI.toast(`${who.name} found a page: ${p.t}. It's in the Keeper's log`); },
  fit(who, k) { G.fitted[k] = true; hear('metal', 1, Beacon.px, Beacon.pz, 90); Snd.play('part'); const n = NPARTS - Object.keys(G.fitted).length; UI.toast(`${who ? `${who.name} fitted the ${PARTS[k].n.toLowerCase()}. ` : ''}${n ? `${n} more to find` : 'Every part is in. It needs lamp oil, and walls'}`, true); UI.dirty = true; },
  oil() { G.beacon.oil = Math.min(8, G.beacon.oil + 1); hear('drink', 1, Beacon.px, Beacon.pz, 20); }, patch() { G.beacon.hp = Math.min(300, G.beacon.hp + 80); hear('metal', 1, Beacon.px, Beacon.pz, 30); }, relight() { const b = G.beacon; b.broken = false; b.hp = 200; b.lit = b.oil > 0; hear('ignite', 1, Beacon.px, Beacon.pz, 60); },
  light() { const b = G.beacon; b.lit = true; b.hp = Math.max(b.hp, 300); Snd.play('horn'); Snd.play('ignite'); UI.toast(`Keep it burning for ${LIGHT_NIGHTS} nights. Everything out there can see it now`, true); UI.dirty = true; },
  bell(who, id) { const w = G.sites.find(q => q.id === id); Mobs.bell = HOUR * 8; if (!w) return; w.swing = 3; hear('bell', 1.4, w.x, w.z, 260); Mobs.scare(12, w.x, w.z, 75); },
  sack(who, s) { Sacks.add(s); }, unsack(who, id, left, kit) { Sacks.keep(id, left, kit); }, toss(who, kind, ...n) { if (who) hear('swing', 1, n[0], n[2], 25); if (kind === 'flare') hear('flare', 1, n[0], n[2], 60); Shots.thrown(kind, V(n[0], n[1], n[2]), V(n[3], n[4], n[5]), !!who); }, loose(who, ...n) { hear('bow', 1, n[0], n[2], 30); Shots.arrow(V(n[0], n[1], n[2]), V(n[3], n[4], n[5]), 0, null, true); },
  up(who, id) { const q = Crew.by(id); if (id === P.id) Game.up(who); else if (q) { q.down = false; UI.toast(who ? `${who.name} got ${q.name} back up` : `${q.name} is back up`); } }, chat(who, text) { UI.chat(who || P, text); }, ping(who, x, y, z) { UI.ping(who || P, x, y, z); }, fell(who) { if (who) { UI.toast(`${who.name} is down! Get to them`, true); Snd.play('horn', 0.6); } }
};
// ---- what the host tells everyone happened ----
const EVS = {
  say(t, big) { UI.toast(t, !!big); }, cry(n, v, x, z, r) { hear(n, v, x, z, r); }, quake(k, x, z, r) { P.shake = Math.max(P.shake, clamp(k * (1.1 - Math.hypot(x - P.x, z - P.z) / r), 0, 1.2)); }, die(id, kind, alpha, x, z) { const c = Mobs.list.find(q => q.id === id); if (c) { c.dead = DYING[kind]; if (P.held === c) P.held = null; } if (kind !== 'crab') G.stats.kills++; Mobs.spoils(kind, !!alpha, x, z); }, glob(...n) { Shots.glob(V(n[0], n[1], n[2]), V(n[3], n[4], n[5]), n[6], 0); }, bolt(id, ...n) { const p = Build.by(id); if (p) p.ammo = Math.max(0, p.ammo - 1); hear('bow', 0.7, n[0], n[2], 40); Shots.arrow(V(n[0], n[1], n[2]), V(n[3], n[4], n[5]), 0, null, true); },
  gone(id) { const p = Build.by(id); if (p) Build.remove(p, true); }, ring(id, x, z) { const p = Build.by(id); if (p) Build.ring(p, x, z); }, dawn(crew, held, nights) { Game.morning(!!held, nights, crew); }, win() { Game.win(); }, allDown() { Game.allDown(); }, ashore(time) { Game.ashore(time); }, stay() { Game.stay(true); }
};
// ---- said to one player ----
const TELL = {
  ow(f, d, why, from, soft) { hurtPlayer(+d || 0, esc(String(why).slice(0, 60)), from ? { x: from[0], z: from[1], kind: from[2] } : null, !!soft); }, grab(f, id, row) { let c = Mobs.list.find(q => q.id === id); if (!c && row) { Mobs.unpack([row], false, null); c = Mobs.list.find(q => q.id === id); } if (c) Mobs.grab(c); }, hit(f, id, d, flee, shot) { const c = Mobs.list.find(q => q.id === id), q = Crew.by(f); if (!c || c.dead || !q || !Net.host) return; if (flee && !/wader|under/.test(c.kind)) c.flee = flee; Mobs.hurt(c, clamp(d, 0, 60), q, { shot: !!shot }); }, free(f, id) { const c = Mobs.list.find(q => q.id === id); if (c) { c.holds = null; c.gone = 0; } },
  need(f) { if (Net.host) Net.long(f, 'pieces', { p: Game.pack().pieces, s: Sacks.save(), t: G.taken, day: G.day }); },
  // our copy had gone wrong somewhere: here is how it should be
  pieces(f, o) { if (o.day === G.day) { for (const id in o.t) { const n = Nodes[id]; if (n && n.alive) killNode(n, true); } G.taken = o.t; } if (UI.open === 'chest') UI.toggle(false); Build.stop(); Build.clear(); for (const p of o.p) Build.add(p); Sacks.load(o.s); },
  island(f, s) { if (f !== Net.hostId || Net.phase === 'play') return; Net.phase = 'play'; Net.hush = false; UI.lobbyOn = false; if (Net.mine0) s.char = Net.mine0; Net.mine0 = null; Game.join(s); },
  go(f, seed, diff, crew) { if (Net.phase !== 'lobby') return; Object.assign(Net, { phase: 'intro', since: Date.now(), awake: false }); Net.ready.clear(); G.crew = crew; G.diff = diff; G.slot = 'coop'; UI.lobbyOn = false; if (Net.host) Net.roster(); Game.fresh(seed, UI.setup.keep); Intro.play(() => { G.time = 6.1; G.sea = tideAt(G.time); if (!Intro.landed) Game.toBeach(); Net.woke(); }); },
  awake(f) { Net.ready.add(f); Net.start(); }, start() { if (Net.phase !== 'intro') return; Net.phase = 'play'; if (Net.awake) Game.enter(); }
};
// ---- the island goes on while the one keeping it has another tab in front: a worker's timer isn't slowed in the background ----
const Ticker = { w: null, start() { if (this.w || !window.Worker) return; try { this.w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); this.w.onmessage = () => { if (document.hidden && Net.on && !G.manual) catchUp(); }; } catch (e) { this.w = null; } }, stop() { if (this.w) this.w.terminate(); this.w = null; } };

// only things this game knows, and only sensible amounts of them
const tidy = (o, known) => { const r = {}; for (const k in o || {}) if (Object.hasOwn(known, k) && o[k] > 0) r[k] = o[k] === true ? true : Math.min(+o[k], 999); return r; };
// ---- what is left where someone fell, or was put down for a friend: sacks, until the next high tide reaches them ----
// what is left of something you built: broken boards, thrown together
const wreckage = seed => { const g = new Geo(Math.floor(seed * 97) || 1); g.jit = 0.1; for (let i = 0; i < 8; i++) { const a = i * 0.79 + g.r() * 0.5, l = 0.7 + g.r() * 0.75; g.at((g.r() - 0.5) * 0.5, 0.07 + i * 0.045, (g.r() - 0.5) * 0.5, (g.r() - 0.5) * 0.5, a, (g.r() - 0.5) * 0.45).box(l, 0.05, 0.17, 0, 0, 0, ['#a97a48', '#8f6a41', '#b98a55', '#7d5a37'][i % 4]); } return g.at().build(); };
const Sacks = {
  list: [],
  add(s) { if (!s || this.list.some(q => q.id === s.id)) return; const b = Object.assign({}, s, { items: tidy(s.items, ITEMS), kit: tidyKit(s.kit) }); if (!Object.keys(b.items).length && !b.kit.length) return; const m = new THREE.Group(), q = new THREE.Mesh(b.by === 'wreck' ? wreckage(b.x) : new Geo(14).blob(0, 0.26, 0, 0.36, 0.3, 0.32, '#c9b68c', 0.12, 1).path([[0, 0.48, 0, 0.14], [0, 0.56, 0, 0.06], [0, 0.66, 0, 0.12]], 7, '#b9a578').wrap(0.55, 0.57, 0.075, 0.03, 1, '#a8432f').build(), MAT.flat), g = glowSprite(0xffd36b, 1.6); q.castShadow = true; g.position.y = 0.4; m.add(q, g); m.position.set(b.x, b.y, b.z); scene.add(m); Motion.pop(m); Object.defineProperty(b, 'mesh', { enumerable: false, value: m }); this.list.push(b); },
  keep(id, left, kit) { const b = this.list.find(q => q.id === id); if (!b) return; b.items = tidy(left, ITEMS); b.kit = tidyKit(kit); if (!Object.keys(b.items).length && !b.kit.length) this.remove(b); }, remove(b) { this.list = this.list.filter(q => q !== b); scene.remove(b.mesh); b.mesh.children[0].geometry.dispose(); }, clear() { for (const b of [...this.list]) this.remove(b); }, save() { return this.list.map(({ id, x, y, z, day, by, gift, items, kit }) => ({ id, x, y, z, day, by, gift, items, kit })); }, load(l) { this.clear(); for (const s of l || []) if (s) this.add(Object.assign({ id: Net.pid() }, s)); },
  // puts something down at your feet (w: the hits left in a tool), in the sack that is there if there is one
  give(k, n, w) { const thing = !ITEMS[k], x = P.x - Math.sin(P.yaw) * 1.1, z = P.z - Math.cos(P.yaw) * 1.1, s = this.list.find(b => Math.hypot(b.x - x, b.z - z) < 2.2 && Math.abs(b.y - P.y) < 2); if (s) Net.op('unsack', s.id, thing ? s.items : Object.assign({}, s.items, { [k]: (s.items[k] || 0) + n }), thing ? [...s.kit, [k, Math.round(w || 0)]] : s.kit); else Net.op('sack', { id: Net.pid(), x: +x.toFixed(2), y: +Col.ground(x, z, P.y + 0.3).toFixed(2), z: +z.toFixed(2), day: G.day + (hourOf(G.time) < 20.4 ? 0 : 1), by: P.uid || Net.uid, gift: 1, items: thing ? {} : { [k]: n }, kit: thing ? [[k, Math.round(w || 0)]] : [] }); UI.dirty = true; return true; },
  // the sea comes for what is lying about below tonight's water
  tide(day) { let mine = false; for (const b of [...this.list]) if (day >= b.day && peakOf(day) > b.y) { mine = mine || b.by === Net.uid; this.remove(b); } if (mine) UI.toast('The tide has taken what you dropped'); }, mine() { return this.list.find(b => b.by === Net.uid && !b.gift); }
};
