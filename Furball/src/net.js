/* Flying with friends, through libs/netroom (no server of our own). Everybody's machine flies their own jet, and the host's also flies the
   computer pilots; the others are told where each one is (25 times a second when the browsers are linked directly, about ten through a relay) and
   work out the rest in between (Mover). Gun hits are decided where the shooter sits (what you see is what you hit), missiles where the target sits
   (so flares and hard turns count), and going down where the jet's own pilot sits. That machine also tells the others where the jet has holes ('d')
   and what came off it ('t'). The score, who flies what and when it ends live in the room's shared state, which the host keeps. A ground battle has
   more to tell: netfront.js.
   News can be late, overtake each other or get lost. So: positions carry their sender's clock (line: how that compares with ours), whoever is lost is
   told again and again until he is back (hush), and every vehicle says which sortie it is on (p.sortie), so that a loss or a return nobody heard about
   is noticed with the next number that gets through (news). */
'use strict';
const ownKey = (T, k, or) => typeof k === 'string' && Object.hasOwn(T, k) ? k : or, plainName = s => String(s || 'Pilot').replace(/[<>&"]/g, '').slice(0, 16) || 'Pilot';
const Net = window.Net = {
  room: null, live: false, code: '', picks: {}, pick: { t: null }, auto: true, made: false, round: 0, clk: 0, clkR: 0, clkT: 0, clkOff: 0, seatT: 0, joined: 0, sendT: 0, aiT: 0, claims: new Map(), marks: [], claimT: 0, copied: 0,
  lines: {}, pals: [], hz: 8, waysT: 0,
  o: Object.assign({ what: 'sky', task: 'war', map: 'isles', time: 'morning', sky: 'puffs', n: 4, level: 'normal', fleet: 'modern', length: 'normal', fill: true, listed: true, real: false, free: false }, store.get('room', {})),
  RATE: { mqtt: 10, peer: 14, torrent: 14, rtdb: 5, nostr: 4 },
  name() { const n = String(settings.name || (RG && RG.playerName && RG.playerName()) || '').trim().slice(0, 16); return n || 'Pilot ' + (10 + Math.floor(this.luck * 89)); }, luck: Math.random(),
  get me() { return this.room ? this.room.me : null; }, get host() { return !!this.room && this.room.isHost(); }, get S() { return this.room ? this.room.state : null; }, get playing() { const s = this.S; return !!s && s.phase === 'play'; },

  // ---- the room ----
  enter(code, made = false) {
    this.quit(); this.code = code; this.made = made; this.auto = true; this.clkR = 0; this.picks = {}; this.lines = {}; this.pals = []; this.pick = { t: null, j: UI.set.jet, p: UI.set.paint, c: SPECS[UI.set.car] ? jobOf(UI.set.car) : 'tank', s: UI.set.seat }; this.joined = Date.now(); this.round = 0; this.host1 = false;
    this.room = NetRoom.session(NET_GAME, code, this.name(), why => this.on(why), { title: 'Furball', listed: this.o.listed, fast: true, onEvent: (d, f) => { try { this.msg(d, f); } catch (e) { console.warn('net: ' + e.message); } } }); UI.show('room');
  },
  rename() { if (this.room && this.room.rename) this.room.rename(this.name()); },
  quit() { if (!this.room) return; const r = this.room; this.room = null; this.live = false; r.close(); },
  choose(k, v) { this.pick[k] = v; if (k === 't') this.auto = false; this.tell(); UI.room(); if (this.playing && k === 'j' && this.S.o.what !== 'ground') this.room.act({ j: v, p: this.pick.p }); },
  option(k, v) { if (!this.host) return; this.o[k] = k === 'n' ? +v : v; if (k === 'map' && MAPS[v] || k === 'what') this.o.time = this.o.what === 'ground' ? 'noon' : MAPS[this.o.map].day; if (k === 'what' && this.auto) this.pick.t = 0; store.set('room', this.o); this.tell(); UI.room(); },
  tell() { const r = this.room; if (!r) return; this.picks[r.me] = { ...this.pick }; r.emit(['me', this.pick.t, this.pick.j, this.pick.p, this.auto ? 1 : 0, this.pick.c, this.pick.s === 'front' ? 1 : 0]); if (r.isHost()) r.emit(['o', this.o]); },
  // the friend who would fly me if we began now: the first on my side who picked a helicopter and not its front seat
  flier() { if (!this.room) return null; const L = this.people().filter(p => p.c === 'heli' && (this.coop || p.t === this.pick.t)), F = L.filter(p => p.s === 'front'), P = L.filter(p => p.s !== 'front'), q = P[F.findIndex(p => p.me)]; return q ? q.name : null; },
  // everyone here and the side they're on, for the page
  people() { return this.room.people().map(p => ({ ...p, name: plainName(p.name), ...(this.picks[p.id] || {}) })); },
  on(why) {
    const r = this.room; if (!r) return; const s = r.state;
    if (why === 'tick') {
      // someone new sits down on the side with fewer people
      const n = [0, 0], up = r.net.upCount() > 0, L = this.people(); if (!up) this.joined = Date.now(); for (const p of L) if (!p.me && (p.t === 0 || p.t === 1)) n[p.t]++; const t = this.pick.t;
      // (in a ground battle friends start on one side, against the computers)
      const pals = this.ground && (this.playing ? s.o.fill : this.o.fill), boss = L.find(p => p.host && !p.me); if (t === null && (this.made || Date.now() - this.joined > 2400)) this.pick.t = pals ? (boss && boss.t === 1 ? 1 : 0) : n[0] <= n[1] ? 0 : 1; if (this.coop && this.pick.t === 1) this.pick.t = 0;
      else if (pals && this.auto && boss && !this.playing && (boss.t === 0 || boss.t === 1)) this.pick.t = boss.t;
      // two who sat down at the same moment: the last of them moves over
      else if (!this.coop && t !== null && this.auto && !this.made && !this.playing && n[t] + 1 - n[1 - t] > 1 && !L.some(p => !p.me && p.t === t && p.auto && p.id > r.me)) this.pick.t = 1 - t;
      this.ways(); this.tell(); if (this.playing && r.isHost()) { for (const c of s.crew) if (c.id && !r.present(c.id)) { r.act({ drop: c.id }); break; } }
    }
    if (why === 'state' && s) {
      this.tidy(s); if (s.phase === 'play' && s.crew && s.r !== this.round && s.crew.some(c => c.id === r.me)) { this.round = s.r; this.soilT = 2; this.odd = {}; Game.begin({ ...s.o, mode: 'net', seed: s.seed, cloudSeed: s.cs, jet: s.o.what === 'ground' ? this.pick.j : s.crew.find(c => c.id === r.me).j }); return; }
      if (s.phase === 'lobby' && this.round) { this.round = 0; this.live = false; Game.leave('room'); return; } if (this.live && s.crew && Game.battle && Game.battle.sync) Game.battle.sync(s);
    }
    if (this.live && s && s.crew && Game.battle && Game.battle.sync && r.isHost() !== this.host1) { this.host1 = r.isHost(); if (this.host1) r.act({ t0: Math.round(Date.now() - this.ms()) }); Game.battle.sync(r.state); } // the new host's clock counts from now on
    if (UI.page === 'room') UI.room(why); else if (UI.page === 'over' && why !== 'tick') UI.overNet();
  },
  start() { this.room.act({ start: true }); }, again() { this.room.act({ rematch: true }); }, back() { this.room.act({ lobby: true }); }, join() { this.tell(); this.room.act({ join: true }); },
  type() { const r = this.room.net.routes().find(q => q.active); return r ? r.type : 'mqtt'; },
  // milliseconds since take-off, the same for everybody. Clocks differ, and the estimate jumps when somebody else becomes the host: follow it gently
  ms() {
    const s = this.S; if (!s || !s.t0) return 0; const t = performance.now(), off = this.room.now() - s.t0 - t; if (this.clkR !== s.r) { this.clkR = s.r; this.clkOff = off; this.clkBad = 0; } else { const d = off - this.clkOff, dt = Math.min(1000, t - this.clkT); if (Math.abs(d) < 1500) { this.clkOff += d * (1 - Math.exp(-dt / 900)); this.clkBad = 0; } else if ((this.clkBad += dt) > 3000) { this.clkOff = off; this.clkBad = 0; } }
    this.clkT = t; return t + this.clkOff;
  },
  // ---- how news travels ----
  // my own clock, in milliseconds: what everybody stamps their news with. (now: with fractions; the world stands at the last step, a little behind it)
  now: () => performance.timeOrigin + performance.now() - 1.79e12, stamp() { return Math.round(this.now() - (Game.acc || 0) * 1000); },
  // something stamped t came in from f. Clocks differ, so what counts is how much longer it took than the quickest of the last ten seconds (lo; jit: how much that varies, s)
  line(f, t) {
    const L = this.lines[f] || (this.lines[f] = { win: [], lo: 0, jit: 0.03, heard: 0, half: 0.04, odd: 0 }), now = this.now(), d = now - t, W = L.win; if (!W.length) L.lo = d;
    if (d - L.lo > 4000) { if (!L.odd) L.odd = now; else if (now - L.odd > 1500) W.length = L.odd = 0; } else L.odd = 0;      // (their computer slept, or its clock was put back)
    const w = W[W.length - 1]; if (!w || now - w.t > 2000) { W.push({ t: now, d }); if (W.length > 5) W.shift(); } else if (d < w.d) w.d = d;
    L.lo = W.reduce((a, q) => Math.min(a, q.d), Infinity); L.jit = Math.min(1, Math.max((d - L.lo) / 1000, L.jit * Math.exp((L.heard - now) / 4000))); L.heard = now; return L;
  },
  // how long ago (s) something with that stamp was true
  age(L, t) { return (this.now() - t - L.lo) / 1000 + L.half; },
  // twice a second: how far everybody is, and how often it's worth telling them something
  ways() {
    const r = this.room; this.pals = this.people().filter(p => !p.me).map(p => { const w = r.way(p.id), L = this.lines[p.id]; if (L && w.rtt !== null) L.half = clamp(w.rtt / 2000, 0, 0.5); return { id: p.id, name: p.name, ms: w.rtt, direct: w.direct, quiet: w.quiet / 1000 }; });
    this.hz = this.pals.length && this.pals.every(p => p.direct) ? 25 : this.RATE[this.type()] || 8;
  },
  // eight heights, to compare: everybody has to fly over the same ground (land.js), or one is up in the air where the other one is in the grass
  soilT: 2, soil() { const x = FIELD.on ? FIELD.cx : 0, z = FIELD.on ? FIELD.cz : 0, d = FIELD.on ? 640 : 7000, L = []; for (let i = 0; i < 9; i++) if (i !== 4) L.push(Math.round(groundAt(x + (i % 3 - 1) * d + 5, z + (Math.floor(i / 3) - 1) * d + 5) * 10)); return L; },
  sameSoil(f, d) {
    const a = this.soil(), w = this.people().find(p => p.id === f); let most = 0; for (let i = 0; i < 8; i++) most = Math.max(most, Number.isFinite(d[i + 1]) ? Math.abs(d[i + 1] - a[i]) / 10 : 0); if (most < 1.5) { delete this.odd[f]; return; }
    if (!this.odd[f]) { console.warn(`${w ? w.name : f} has another ground: ${most.toFixed(1)} m apart`, a.join(), d.slice(1, 9).join()); Hud.note(`${w ? w.name : 'Somebody'} flies over a different ground than you. Reload the page, both of you`, HC.hot, 9); } this.odd[f] = most;
  }, odd: {},
  // how we are linked, in words, for the room and the pause page
  words() { const via = this.room && this.room.net.route; return this.pals.map(p => p.quiet > 8 ? `No connection to ${p.name} right now` : p.direct ? `${p.name}: linked directly${p.ms === null ? '' : `, ${Math.round(p.ms)} ms`}${this.odd[p.id] ? ', but over a different ground: reload the page' : ''}` : `${p.name}: ${via ? 'through ' + via : 'connecting'}${p.ms === null ? '' : `, ${Math.round(p.ms)} ms`}`); },
  // whoever is lost is told again and again until he is back (more slowly after a while). True: not this time
  hush(p) { if (p.alive) { p.told = 0; return false; } const n = p.told = (p.told || 0) + 1; return n > 4 && n % (n < 60 ? 4 : 12) > 0; },
  /* One vehicle's numbers (at i in d, stamped t) from the machine it sits at; id: what it is, in a ground battle. On another sortie than we thought: it has been
     lost, and may be back, and the messages about that didn't get here, or not yet. */
  news(p, t, d, i, W, L, id) {
    const B = Game.battle, fl = d[i + 1], n = fl >> 9 & 63, up = !!(fl & 8); if (p.remote.stale(t)) return; if (p.sortie < 0) p.sortie = n;
    if (n !== p.sortie) { this.missed(p, W); p.sortie = n; if (up) { if (B.returns) B.returns(p, id || p.spec.id, n, t - 1); else p.remote.back(W, n, t - 1); } }
    if (!id || SPECS[id].kind === p.kind) p.remote.push(t, d, i, W, L);
  },
  missed(p, W) { if (p.alive && !p.gone && !p.spec.camp) W.kill(p, p.K.ground ? 'shell' : 'gun', null, { helped: [], loss: p.K.ground ? 'still' : 'burst', blind: true }); },

  // whatever arrives from another machine is checked before it's used
  opts(o) { o = o || {}; return { what: o.what === 'ground' ? 'ground' : 'sky', task: ownKey(TASKS, o.task, 'war'), map: ownKey(MAPS, o.map, 'isles'), time: ownKey(TIMES, o.time, 'morning'), sky: ownKey(SKIES, o.sky, 'puffs'), n: clamp(Math.round(+o.n) || 4, 1, 10), level: ownKey(LEVELS, o.level, 'normal'), fleet: ownKey(FLEET, o.fleet, 'modern'), length: ownKey(LENGTHS, o.length, 'normal'), fill: !!o.fill, listed: !!o.listed, real: !!o.real, free: !!o.free }; },
  jet(j) { const k = ownKey(JETS, j, 'ocelot'); return JETS[k].drone ? 'ocelot' : k; },
  // a ground battle is on, or about to be
  get ground() { const s = this.S; return (s && s.phase !== 'lobby' && s.o ? s.o : this.o).what === 'ground'; },
  // a mission, or everybody for himself: there are no sides to pick
  get coop() { const s = this.S, o = s && s.phase !== 'lobby' && s.o ? s.o : this.o; return o.what === 'ground' ? o.task !== 'war' : !!o.free; },
  // the vehicle for job c on side t (j: the jet they like), and whether j is a vehicle at all
  car(c, t, j) { const L = CARS[t][ownKey(JOBS, c, 'tank')]; return c === 'jet' || !L.length ? this.jet(j) : L[0]; }, ride(j, t) { const k = ownKey(SPECS, j, CARS[t].tank[0]); return SPECS[k].drone || SPECS[k].camp ? CARS[t].tank[0] : k; },
  tidy(s) {
    if (!s || !Array.isArray(s.crew)) return; const land = !!s.o && s.o.what === 'ground', n = v => Math.max(0, Math.round(+v) || 0), sc = s.sc || [], st = s.st || []; s.o = this.opts(s.o); s.sc = [n(sc[0]), n(sc[1])]; s.t0 = +s.t0 || Date.now(); s.r = n(s.r) || 1; s.seed = n(s.seed) || 1; s.cs = n(s.cs) || 1;
    s.crew = s.crew.slice(0, 32).map(c => { c = c || {}; return { id: c.id ? String(c.id) : null, n: plainName(c.n), t: c.t ? 1 : 0, j: s.o.what === 'ground' ? !c.id && Object.hasOwn(CAMP, c.j) ? c.j : this.ride(c.j, c.t ? 1 : 0) : this.jet(c.j), p: ownKey(PAINTS, c.p, 'alley'), w: Number.isInteger(c.w) ? c.w : -1, f: c.f ? 1 : 0 }; }); s.crew.forEach((c, i) => { const h = s.crew[c.w]; if (c.w >= 0 && !(land && c.id && h && h !== c && h.t === c.t && isHeli(h.j) && !(h.w >= 0) && !h.f)) c.w = -1; }); s.st = s.crew.map((c, i) => [0, 1, 2, 3].map(k => n(st[i] && st[i][k])));
  },

  // ---- while flying ----
  frame(dt) {
    const B = Game.battle, W = Game.world, r = this.room; if (!this.live || !r || !W || !B.slots) return; if ((this.waysT -= dt) <= 0) { this.waysT = 0.5; this.ways(); } if ((this.soilT -= dt) <= 0) { this.soilT = 12; r.emit(['g', ...this.soil()]); } const hz = this.hz; this.sendT -= dt; this.aiT -= dt; this.claimT -= dt;
    if (this.claimT <= 0 && this.claims.size) { this.claimT = 0.1; const L = ['h']; for (const [k, q] of this.claims) L.push(...k.split(':').map(Number), Math.round(q.d * 10), ...this.where(q.s), Math.max(0, HOWS.indexOf(q.how))); this.claims.clear(); r.emit(L); }
    if (this.claimT <= 0.05 && this.marks.length) { r.emit(['d', ...this.marks.splice(0, 60)]); }
    if (B.frame) { B.frame(dt, r, hz); return; } const own = this.sendT <= 0, ai = this.aiT <= 0 && r.isHost(); if (!own && !ai) return; const L = ['s', this.stamp()]; for (const p of W.units) { if (p.remote || (p === Game.me ? !own : !ai) || p.slot === undefined || this.hush(p)) continue; this.pack(p, L); }
    if (own) this.sendT = 1 / hz; if (ai) this.aiT = 1.5 / hz; if (L.length > 2) r.emit(L, { fast: true });
  },
  // something happened to one of ours: tell the others (what tanks add to this is in netfront.js)
  relay(e) {
    const r = this.room, p = e.p, A = v => [v.x, v.y, v.z].map(n => Math.round(n * 10) / 10);
    switch (e.t) {
      case 'claim': { const k = e.by.slot + ':' + p.slot, q = this.claims.get(k) || { d: 0 }; q.d += e.dmg; q.s = e.s || q.s; q.how = e.how; this.claims.set(k, q); break; }
      case 'hit': if (!p.remote && e.s) this.marks.push(p.slot, e.by ? e.by.slot : -1, Math.round(e.how === 'missile' ? Math.max(400, e.dmg * 10) : Math.min(399, e.dmg * 10)), ...this.where(e.s)); break; case 'tear': if (!p.remote) r.emit(['t', p.slot, e.zone, Math.round(e.u * 100)]); break; case 'home': if (!p.remote) r.emit(['u', p.slot]); break;
      case 'launch': if (!e.m.own.remote) r.emit(['m', this.stamp(), p.slot, e.q ? e.q.slot : -1, e.m.id, ...A(e.m.pos), ...A(e.m.vel), ...(e.arm ? [LOADS.indexOf(e.arm), ...[e.m.dir.x, e.m.dir.y, e.m.dir.z].map(v => Math.round(v * 1e4))] : [])]); break;
      case 'mslEnd': if (e.m.k.he) { if (!e.m.own.remote) r.emit(['x', e.m.id, 1, ...A(e.m.pos)]); } else if (e.m.who && !e.m.who.remote) r.emit(['e', e.m.id, e.m.hit ? 1 : 0]); break; case 'flares': if (!p.remote) r.emit(['f', p.slot]); break;
    }
  },
  tellKill(e) { const A = v => [v.x, v.y, v.z].map(n => Math.round(n * 10) / 10), p = e.p; this.room.emit(['k', p.slot, e.by ? e.by.slot : -1, e.how, e.helped.map(h => h.slot), Math.max(0, LOSSES.indexOf(e.loss)), ...A(e.pos), ...A(e.vel), p.sortie, this.stamp()]); this.room.act({ k: [p.slot, e.by ? e.by.slot : -1, e.helped.map(h => h.slot)] }); },
  // a place on a jet in four whole numbers (its own axes, centimetres; which part and how far along), and back again
  where(s) { return s ? [Math.round(s.x * 100), Math.round(s.y * 100), Math.round(s.z * 100), s.zone * 128 + Math.round(clamp(s.u, 0, 0.99) * 127)] : [0, 0, 0, 0]; },
  place(d, i) { const z = Math.min(PARTS - 1, d[i + 3] >> 7); return { x: clamp(d[i] / 100, -9, 9), y: clamp(d[i + 1] / 100, -3, 5), z: clamp(d[i + 2] / 100, -14, 14), zone: Math.max(0, z), u: (d[i + 3] & 127) / 127 }; },
  // how much is left of every part, three bits each: 7 is all of it
  cuts(p) { let k = 0; for (let z = 1; z < PARTS; z++) k = k * 8 + Math.round(clamp(p.dmg.cut[z], 0, 1) * 7); return k; },
  // one jet in fourteen whole numbers (the second: what its hands do, whether it is up, and in the bits from 512 up which sortie this is)
  pack(p, L) { const q = p.q.w < 0 ? -1 : 1, c = p.ctl; L.push(p.slot, (p.gunOn ? 1 : 0) | (p.abk > 0.4 ? 2 : 0) | (p.brk > 0.3 ? 4 : 0) | (p.alive ? 8 : 0) | (p.locked ? 16 : 0) | (Math.round(clamp(p.pow, 0, 1) * 7) << 5) | (p.sortie & 63) << 9, p.tgt && p.tgt.slot !== undefined ? p.tgt.slot : -1, Math.round(p.pos.x * 100), Math.round(p.pos.y * 100), Math.round(p.pos.z * 100), Math.round(p.vel.x * 100), Math.round(p.vel.y * 100), Math.round(p.vel.z * 100), Math.round(p.q.x * q * 1e5), Math.round(p.q.y * q * 1e5), Math.round(p.q.z * q * 1e5), Math.round(100 * p.hp / p.hpMax), this.cuts(p)); },
  N: 14,
  msg(d, f) {
    if (!Array.isArray(d)) return; const r = this.room, k = d[0]; if (!r) return;
    if (k === 'me') { this.picks[f] = { t: d[1] === 0 || d[1] === 1 ? d[1] : null, j: this.jet(d[2]), p: ownKey(PAINTS, d[3], 'alley'), auto: !!d[4], c: ownKey(JOBS, d[5], 'tank'), s: d[6] ? 'front' : null }; if (UI.page === 'room') UI.room('peers'); return; }
    if (k === 'o') { if (f === r.hostId() && !r.isHost()) { this.o = this.opts(d[1]); if (UI.page === 'room') UI.room('peers'); } return; }
    const B = Game.battle, W = Game.world, S = this.S; if (!this.live || !B || !B.slots || !W || !S.crew) return; if (k === 'g') { this.sameSoil(f, d); return; } const owns = i => { const c = S.crew[i]; return !!c && (c.id ? c.id === f : f === r.hostId()); }, P = i => B.slots[i], num = (a, b) => { for (let i = a; i < b; i++) if (!Number.isFinite(d[i])) return false; return true; };
    if (B.hear && B.hear(k, d, f, owns, num)) return;
    switch (k) {
      case 's': { if (!Number.isFinite(d[1])) break; const L = this.line(f, d[1]); for (let i = 2; i + this.N <= d.length; i += this.N) { const p = P(d[i]); if (p && p.remote && owns(d[i]) && num(i, i + this.N)) this.news(p, d[1], d, i, W, L); } break; }
      case 'h': for (let i = 1; i + 7 < d.length; i += 8) { const by = P(d[i]), p = P(d[i + 1]); if (by && p && !p.remote && p.K.air && by.remote && owns(d[i]) && num(i, i + 8)) { const s = this.place(d, i + 3); if (p.dmg.cut[s.zone] < s.u) s.u = p.dmg.cut[s.zone]; W.hurt(p, clamp(d[i + 2] / 10, 0, 400), by, HOWS[d[i + 7]] || 'gun', p.pos, true, s); } } break;
      // holes in somebody else's jet, told by whoever flies it. Those I made myself I have already seen
      case 'u': { const p = P(d[1]); if (p && p.remote && p.kind === 'jet' && p.alive && owns(d[1])) { p.dmg = freshDamage(); p.hp = p.hpMax; W.emit('home', { p }); } break; }
      case 'd': for (let i = 1; i + 6 < d.length; i += 7) { const p = P(d[i]), by = P(d[i + 1]); if (p && p.remote && p.K.air && owns(d[i]) && num(i, i + 7) && !(by && !by.remote && d[i + 2] < 400)) W.emit('mark', { p, how: d[i + 2] >= 400 ? 'missile' : 'gun', dmg: clamp(d[i + 2] / 10, 0, 90), s: this.place(d, i + 3) }); } break;
      case 't': { const p = P(d[1]); if (p && p.remote && p.K.air && owns(d[1]) && num(2, 4) && d[2] > 0 && d[2] < PARTS) W.tear(p, d[2] | 0, clamp(d[3] / 100, 0.02, 0.95), null, '', true); break; }
      case 'k': { const p = P(d[1]); if (!p || !p.remote || !owns(d[1]) || !p.alive || p.sortie >= 0 && d[12] !== p.sortie) break; if (d[13] > p.remote.t) p.remote.t = d[13]; if (num(6, 12)) { p.pos.set(d[6], d[7], d[8]); p.vel.set(d[9], d[10], d[11]); } const loss = LOSSES[d[5] | 0] || 'burn'; if (p.tk) p.tk.boom = loss === 'toss' || loss === 'blow'; W.kill(p, HOWS.includes(d[3]) ? d[3] : 'gun', P(d[2]) || null, { helped: (d[4] || []).map(P).filter(Boolean), loss }); break; }
      case 'b': { const p = P(d[1]); if (p && p.remote && owns(d[1]) && num(3, 5) && d[3] !== p.sortie && !p.remote.stale(d[4])) { this.missed(p, W); p.remote.back(W, d[3] & 63, d[4]); } break; }
      case 'm': { const p = P(d[2]), t = P(d[3]), A = d.length > 11 && num(11, 15) ? LOADS[d[11]] : 'heat', M = A === 'agm' && p && p.mate; if (!p || !(M ? M.unit.pid === f && M.unit.remote : p.remote && owns(d[2])) || !num(4, 11)) break; if (!A || A === 'heat' && (!t || !p.rails) || A !== 'heat' && !p.store) break; const m = A === 'heat' ? W.launch(p, t, d[4]) : W.loose(p, A, t || null, { id: d[4], p: [d[5], d[6], d[7]], v: [d[8], d[9], d[10]], d: [d[12] / 1e4, d[13] / 1e4, d[14] / 1e4] }), age = clamp(this.age(this.line(f, d[1]), d[1]), 0, 0.6); m.vel.set(d[8], d[9], d[10]); m.dir.copy(m.vel).normalize(); m.pos.set(d[5], d[6], d[7]).addScaledVector(m.vel, age); break; }
      case 'e': { const m = W.missiles.find(m => m.id === d[1]); if (!m || !m.who || !m.who.remote || !owns(m.who.slot)) break; if (d[2]) { W.emit('boom', { pos: m.who.pos.clone(), size: 1, m, vel: m.who.vel.clone() }); m.hit = true; m.t = 99; } else m.lost = m.lost || m.t; break; }
      // something for the ground came down, or lost its way in smoke
      case 'x': { const m = W.missiles.find(m => m.id === d[1]); if (!m || !m.k.he || !m.own.remote || !owns(m.own.slot) || !num(2, 6)) break; m.t = 99; if (d[2]) W.explode(m.pos.set(d[3], d[4], d[5]).clone(), m.k.he, m.own, m.arm); else { m.t = 0; m.tgt = null; } break; }
      case 'f': { const p = P(d[1]); if (p && p.remote && p.K.air && owns(d[1])) { p.flrQ = 6; p.flrN = 0; W.emit('flares', { p }); } break; }
      case 'w': if (r.isHost()) B.orderFrom(f, d[1]); break;
    }
  }
};

// ways to be hit and ways to go down, as numbers on the wire
const HOWS = ['gun', 'shell', 'missile', 'agm', 'rkt', 'bomb', 'fire', 'ground', 'bump'], LOSSES = ['burn', 'burst', 'wing', 'tail', 'toss', 'blow', 'still', 'spin'];

/* What the host's machine keeps for everybody: seats, score, the end. */
const NET_GAME = {
  id: 'furball11', app: 'randomgame', title: 'Furball', min: 1, max: 12,   // id: a new number whenever machines have to speak a different language
  init(players, rand, prev) {
    const o = { ...Net.o }, side = [[], []], mix = L => L.map(v => [rand(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]), F = FLEET[o.fleet] || FLEET.modern, names = [mix(CATS), mix(DOGS)];
    for (const p of players) { const k = Net.picks[p.id] || {}, w = prev && prev.crew ? prev.crew.find(c => c.id === p.id) : null, t = Net.coop ? 0 : k.t === 0 || k.t === 1 ? k.t : w ? w.t : side[0].length <= side[1].length ? 0 : 1; side[t].push({ id: p.id, n: plainName(p.name), t, j: o.what === 'ground' ? Net.car(k.c, t, k.j) : k.j || (w ? w.j : 'ocelot'), p: k.p || 'alley', front: o.what === 'ground' && k.c === 'heli' && k.s === 'front' }); }
    if (o.what === 'ground') return { o, r: 1 + Math.floor(rand() * 1e9), seed: 1 + Math.floor(rand() * 1e6), cs: 1 + Math.floor(rand() * 40), t0: Date.now() + 1500, w: null, ...groundCrew(o, side, names, rand) };
    const crew = []; for (const t of [0, 1]) { const L = side[t], n = o.free ? L.length : o.fill ? Math.max(o.n, L.length) : L.length || side[1 - t].length; crew.push(...L); for (let i = L.length; i < n; i++) crew.push({ id: null, n: names[t][i % 12], t, j: F[t ? 'dogs' : 'cats'][i % F[t ? 'dogs' : 'cats'].length], p: t ? 'hounds' : 'alley' }); }
    return { o, r: 1 + Math.floor(rand() * 1e9), seed: 1 + Math.floor(rand() * 1e6), cs: 1 + Math.floor(rand() * 40), t0: Date.now() + 1500, crew, sc: [0, 0], st: crew.map(() => [0, 0, 0]), w: null };
  },
  reduce(s, a, pid) {
    const boss = pid === Net.room.hostId(), over = w => ({ w, phase: 'over' }), land = s.o.what === 'ground';
    if (a.k) { const [i, by, help] = a.k, c = s.crew[i]; if (!c || !(c.id ? c.id === pid : boss)) return null; const st = s.st.map(v => v.slice()), sc = s.sc.slice(), goal = (LENGTHS[s.o.length] || LENGTHS.normal).goal; st[i][2]++; if (st[by]) st[by][0]++; for (const h of help || []) if (st[h]) st[h][1]++; sc[c.t ? 0 : 1]++; return { ...s, st, sc, ...(land || s.o.free ? {} : sc[0] >= goal ? over(0) : sc[1] >= goal ? over(1) : {}) }; }
    if (a.t0 && boss) return { ...s, t0: a.t0 };
    // a ground battle: who came back in what, who took a zone, and the end
    if (a.car && land) { const [i, j, f] = a.car, c = s.crew[i]; if (!c || !(c.id ? c.id === pid : boss) || Object.hasOwn(CAMP, c.j)) return null; const to = Net.ride(j, c.t); return { ...s, crew: s.crew.map(q => q === c ? { ...c, j: to, w: -1, f: f ? 1 : 0 } : q.w === i && (f || !isHeli(to)) ? { ...q, w: -1 } : q) }; }
    // somebody sits down in the front seat of a friend's helicopter
    if (a.board && land) { const [i, w] = a.board, c = s.crew[i], h = s.crew[w]; if (!c || c.id !== pid || !h || !h.id || h === c || h.t !== c.t || !isHeli(h.j) || h.w >= 0 || h.f || s.crew.some(q => q !== c && q.w === w)) return null; return { ...s, crew: s.crew.map(q => q === c ? { ...c, w } : q) }; }
    if (a.caps && boss) return { ...s, st: s.st.map((v, i) => a.caps.includes(i) ? [v[0], v[1], v[2], (v[3] || 0) + 1] : v) };
    if (a.end !== undefined && boss && land) return { ...s, ...over(a.end === 0 || a.end === 1 ? a.end : 2) };
    if (a.time && boss) return { ...s, ...over(s.sc[0] === s.sc[1] ? 2 : s.sc[0] > s.sc[1] ? 0 : 1) };
    if (a.drop && boss) { const taken = new Set(s.crew.map(c => c.n)); return { ...s, crew: s.crew.map(c => c.id === a.drop ? { ...c, id: null, w: -1, f: 0, n: (c.t ? DOGS : CATS).find(n => !taken.has(n)) || c.n } : c), players: s.players.filter(p => p.id !== a.drop) }; }
    if (a.j && !land) return { ...s, crew: s.crew.map(c => c.id === pid ? { ...c, j: Net.jet(a.j), p: ownKey(PAINTS, a.p, c.p) } : c) };
    return null;
  },
  // a latecomer takes over a computer pilot's jet, on the side with fewer people
  join(s, p) {
    const land = s.o.what === 'ground', n = [0, 0]; for (const c of s.crew) if (c.id) n[c.t]++; const k = Net.picks[p.id] || {}, want = isMission(s.o) || isFree(s.o) ? 0 : (k.t === 0 || k.t === 1) && (land && s.o.fill || Math.abs(n[k.t] + 1 - n[1 - k.t]) < 3) ? k.t : n[0] <= n[1] ? 0 : 1, crew = s.crew.slice(), st = s.st.map(v => v.slice()), j = land ? Net.car(k.c, want, k.j) : k.j || 'ocelot', w = land && k.c === 'heli' && k.s === 'front' ? crew.findIndex((c, i) => c.id && c.t === want && isHeli(c.j) && !(c.w >= 0) && !c.f && !crew.some(q => q.w === i)) : -1; let i = w >= 0 ? -1 : land ? crew.findIndex(c => !c.id && c.t === want && jobOf(c.j) === jobOf(j)) : -1; if (i < 0 && w < 0) i = crew.findIndex(c => !c.id && c.t === want); const c = { id: p.id, n: plainName(p.name), t: want, j, p: k.p || 'alley', w, f: land && k.c === 'heli' && k.s === 'front' && w < 0 ? 1 : 0 };
    if (i < 0) { if (crew.length >= 32) return null; crew.push(c); st.push([0, 0, 0, 0]); } else crew[i] = c; return { ...s, crew, st, players: [...s.players, p] };
  }
};

/* A jet or a helicopter flown on somebody else's machine: where it was told to be, carried on along its curve to now, and eased towards when it was wrong.
   The one I sit in myself (the front seat) is played back a moment behind instead (follow): it goes exactly where it went over there, and as smoothly. */
class Mover {
  constructor(p, t = 0) { this.p = p; this.s = null; this.fresh = true; this.pos = v3(); this.vel = v3(); this.q = new Q4(); this.acc = v3(); this.w = v3(); this.t = t; this.line = null; this.log = []; this.gap = 0.1; this.D = 0.15; this.T = 0; this.h0 = 1000; this.oq = new Q4(); this.dead = 0; this.silent = 0; }
  // something newer has overtaken it (more than five seconds back: their clock was put back)
  stale(t) { const dt = t - this.t; return this.t > 0 && dt <= 0 && dt > -5000; }
  push(t, d, i, W, L) {
    const p = this.p, dt = (t - this.t) / 1000; if (this.stale(t)) return; if (dt < 0) { this.fresh = true; this.log.length = 0; } this.line = L;
    const fl = d[i + 1], alive = !!(fl & 8), v = _mv.set(d[i + 6] / 100, d[i + 7] / 100, d[i + 8] / 100), x = d[i + 9] / 1e5, y = d[i + 10] / 1e5, z = d[i + 11] / 1e5, q = _mq.set(x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))).normalize();
    if (this.s && dt > 0 && dt < 0.9 && !this.fresh) { this.acc.copy(v).sub(this.vel).multiplyScalar(1 / dt).clampLength(0, 120); const r = _mr.copy(this.q).conjugate().premultiply(q); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); const a = 2 * Math.acos(clamp(r.w, -1, 1)), s = Math.sqrt(Math.max(1e-9, 1 - r.w * r.w)); this.w.set(r.x / s, r.y / s, r.z / s).multiplyScalar(a > 1e-4 ? clamp(a / dt, 0, 5) : 0); } else { this.acc.set(0, 0, 0); this.w.set(0, 0, 0); }
    if (this.s && dt > 0 && dt < 1) this.gap += (dt - this.gap) * 0.1;
    this.t = t; this.s = true; this.silent = 0; this.pos.set(d[i + 3] / 100, d[i + 4] / 100, d[i + 5] / 100); this.vel.copy(v); this.q.copy(q); this.h0 = this.pos.y - W.ground(this.pos.x, this.pos.z) - (p.spec.legs || 0);
    if (p.mate && p.mate.mine) { this.log.push({ t, pos: this.pos.clone(), vel: v.clone(), q: q.clone() }); if (this.log.length > 60) this.log.shift(); } else this.log.length = 0; this.fl = fl; this.hp = d[i + 12] / 100; this.tg = d[i + 2];
    // parts that are gone over there and still here: we came later, or the message was lost
    if (alive && p.alive) { let k = d[i + 13] | 0; for (let z = PARTS - 1; z > 0; z--) { const c = (d[i + 13] / 8 ** (PARTS - 1 - z)) % 8 | 0; if (c < 7 && p.dmg.cut[z] > c / 7 + 0.12) { if ((this.gone = (this.gone || 0) + 1) > 3) { this.gone = 0; W.tearQuiet(p, z, Math.max(0.05, c / 7)); } } } }
    // told by the numbers alone, in case the message about it got lost
    if (alive && !p.alive && (this.dead += dt) > 0.35) this.back(W, p.sortie, t); if (!alive && p.alive && p.age > 0.6 && (this.dead += dt) > 0.35) W.kill(p, 'gun', null, { helped: [], loss: 'burst', blind: true }); if (alive === p.alive) this.dead = 0; if (alive && p.alive) p.heard = true; if (alive && p.alive && p.gone) { p.gone = false; this.fresh = true; p.pos.copy(this.pos); p.q.copy(q); axes(p); p.vel.copy(v); }
  }
  back(W, n, t) { const p = this.p; if (Game.battle.returns) { Game.battle.returns(p, p.spec.id, n, t); return; } p.sortie = n; this.t = t; if (p.wreck) W.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone() }); p.wreck = null; p.reset(); p.gone = !this.s; p.safeT = 3; this.fresh = true; this.dead = 0; W.emit('back', { p }); }
  step(dt, W) {
    const p = this.p, aboard = !!(p.mate && p.mate.mine); if (!this.s || !p.alive) return; this.silent += dt; if (this.silent > (aboard ? 4 : 7)) { p.gone = true; return; } if (p.gone) return;
    const heli = p.kind === 'heli', V = Math.max(heli ? 0.01 : 40, this.vel.length()), vel = _mv; this.oq.copy(p.q); if (aboard && this.log.length) this.follow(dt, vel); else this.lead(dt, vel, V, heli);
    // never into the ground: when news is late, the way it was going may well lead there
    const low = W.ground(p.pos.x, p.pos.z) + (p.spec.legs || 0) + clamp(this.h0, 0, 6) * 0.6; if (p.pos.y < low) { p.pos.y = low; if (vel.y < 0) vel.y = 0; }
    p.vel.copy(vel); axes(p); const r = _mr.copy(this.oq).conjugate().multiply(p.q); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); p.w.set(r.x, r.y, r.z).multiplyScalar(2 / dt).clampLength(0, 6); p.acc.copy(this.acc); p.V = V; p.M = V / SOUND; if (heli && V < 2) p.vh.copy(p.f); else p.vh.copy(vel).multiplyScalar(1 / V); p.gs = _ma.copy(this.acc).setY(this.acc.y + G0).length() / G0; p.alpha = 0.02 + p.gs * 0.018; p.lift.copy(p.u);
    const f = this.fl, c = p.ctl; c.gun = !!(f & 1); p.abk = damp(p.abk, f & 2 ? 1 : 0, 6, dt); p.brk = damp(p.brk, f & 4 ? 1 : 0, 6, dt); p.pow = damp(p.pow, (f >> 5 & 7) / 7, 5, dt); p.locked = !!(f & 16); p.hp = this.hp * p.hpMax; if (!(p.mate && p.mate.mine)) p.ammo = 99; p.tgt = Game.battle.slots[this.tg] || null; p.agl = p.pos.y - W.ground(p.pos.x, p.pos.z) - (p.spec.legs || 0); if (heli) p.hl.load = p.gs;
  }
  // where it must be by now. Without news for long, it comes to rest
  lead(dt, vel, V, heli) {
    const p = this.p, age = clamp(Net.age(this.line, this.t), 0, 1.1), k = 1 - ss(0.8, 1.1, age), to = _mp.copy(this.pos).addScaledVector(this.vel, age).addScaledVector(this.acc, 0.5 * Math.min(age, 0.6) ** 2 + Math.max(0, age - 0.6) * 0.6), a = this.w.length() * Math.min(age, 0.45), q = _mq.copy(this.q); if (a > 1e-4) q.premultiply(_mr.setFromAxisAngle(_ma.copy(this.w).normalize(), a));
    vel.copy(this.vel).addScaledVector(this.acc, Math.min(age, 0.6)).setLength(heli ? Math.max(0.01, V * k) : V); if (this.fresh || to.distanceTo(p.pos) > 320) { p.pos.copy(to); p.q.copy(q); this.fresh = false; } else { p.pos.addScaledVector(vel, dt); to.addScaledVector(vel, dt); p.pos.lerp(to, 1 - Math.exp(-6.5 * dt)); p.q.slerp(q, 1 - Math.exp(-11 * dt)); }
  }
  // where it was, D seconds behind the news: long enough that the next numbers are nearly always here already. If they aren't, on for a moment, and then it hangs in the air
  follow(dt, vel) {
    const p = this.p, G = this.log, L = this.line, want = clamp(this.gap * 1.25 + L.jit * 1.1 + 0.015, 0.06, 0.7); this.D += clamp(want - this.D, -0.05 * dt, (want - this.D > 0.1 ? 0.6 : 0.15) * dt);
    const at = Net.now() - L.lo - this.D * 1000; this.T += dt * 1000; if (this.fresh || !(Math.abs(at - this.T) < 500)) { this.T = at; this.fresh = false; } else this.T += (at - this.T) * (1 - Math.exp(-2.5 * dt)); const T = this.T; while (G.length > 1 && G[1].t <= T) G.shift(); const a = G[0], b = G[1];
    if (b && T > a.t) { const h = (b.t - a.t) / 1000, u = (T - a.t) / 1000 / h, v = u * u, w = v * u, m = 6 * (v - u) / h; vel.copy(a.pos).sub(b.pos).multiplyScalar(m).addScaledVector(a.vel, 3 * v - 4 * u + 1).addScaledVector(b.vel, 3 * v - 2 * u); p.pos.copy(a.pos).multiplyScalar(2 * w - 3 * v + 1).addScaledVector(a.vel, (w - 2 * v + u) * h).addScaledVector(b.pos, 3 * v - 2 * w).addScaledVector(b.vel, (w - v) * h); _mq.copy(a.q).slerp(b.q, u); }
    else { const k = clamp((T - a.t) / 1000, 0, 0.6); vel.copy(a.vel).multiplyScalar(1 - k / 0.6); p.pos.copy(a.pos).addScaledVector(a.vel, k - k * k / 1.2); _mq.copy(a.q); }
    p.q.slerp(_mq, 1 - Math.exp(-28 * dt));
  }
}
const _mv = v3(), _mp = v3(), _ma = v3(), _mq = new Q4(), _mr = new Q4();

// whoever sat here has gone home, and no computer takes over (free flight)
const vacate = p => { p.pilot = null; p.alive = false; p.gone = true; p.wreck = null; };

/* The rules, when some of the jets are other people. */
class NetBattle extends Battle {
  constructor(o) { super({ ...o, mode: 'team' }); this.net = true; this.S = Net.S; }
  build() {
    const S = this.S, o = this.o, L = this.L, D = MAPS[o.map], w = this.w = new World({ ground: groundAt, cloudy: (a, b) => Clouds.between(a, b), seed: Math.floor(this.r() * 1e6), sun: sunFor(o.time), cx: D.home[0], cz: D.home[1], radius: 13500, ceil: 9500 });
    this.ax = this.r() * TAU; w.net = true; w.real = !!o.real; w.auth = p => !p.remote; w.maxOnHuman = L.onYou + 1; w.maxMslHuman = L.msl + 1; w.missGap = L.missGap; w.humanPull = 0.2; this.slots = []; this.score = S.sc.slice(); Net.host1 = Net.host; const n = [0, 0];
    const young = S.sc[0] + S.sc[1] === 0 && Net.ms() < 15000; S.crew.forEach((c, i) => { const p = this.seat(c, i), k = n[c.t]++; if (!p.remote && !p.empty) this.place(p, k, young); else if (!young) p.sortie = -1; }); this.lead(); return w;
  }
  seat(c, i) { const p = this.w.add(new Unit(c.j, c.t, c.n)); p.slot = i; this.slots[i] = p; this.give(p, c); return p; }
  // who flies this one from now on
  give(p, c) {
    const L = this.L, mine = c.id ? c.id === Net.me : Net.host; if (this.free) { p.team = c.id === Net.me ? 0 : 1; p.empty = !c.id; } p.pid = c.id; p.human = !!c.id; p.name = c.n; p.paint = c.p; p.no = c.id === Net.me ? 7 : 10 + p.slot * 3; p.tough = c.id ? 1.2 : 1; p.hits_ = c.id ? 1 : L.dmg; p.assist = 0;
    if (mine) { p.remote = false; p.sortie = Math.max(0, p.sortie); if (c.id) { p.pilot = null; this.me = p; p.assist = settings.assist && !this.o.real ? 1.9 * DEG : 0; if (Game.battle === this && Game.world === this.w && Game.me !== p) Game.take(p); } else if (!p.pilot) new Pilot(p, this.w, clamp(L.foe + (rng(p.slot + 3)() - 0.5) * 0.2, 0.05, 1), { seed: p.slot }); } else { p.pilot = null; p.remote = new Mover(p); if (p.alive) p.gone = true; }
    if (p.empty) vacate(p);
  }
  // computer pilots fly with the people on their side
  lead() { for (const t of [0, 1]) { const H = this.slots.filter(p => p.team === t && p.human), A = this.slots.filter(p => p.team === t && !p.human); A.forEach((p, i) => { p.mine = false; if (!p.pilot) return; const l = H.length ? H[i % H.length] : A[i - i % 4]; p.pilot.lead = l === p ? null : l; p.pilot.slot = Math.floor(i / Math.max(1, H.length)) % 3; }); } }
  // the shared state moved on
  sync(s) {
    // the room thought we had gone (a bad line, a sleeping computer): sit down again
    if (s.phase === 'play' && !s.crew.some(c => c.id === Net.me) && performance.now() - Net.seatT > 3000) { Net.seatT = performance.now(); Net.join(); }
    this.S = s; this.score = s.sc.slice(); let again = false; s.crew.forEach((c, i) => {
      let p = this.slots[i]; if (!p) { p = this.seat(c, i); if (p.remote) p.sortie = -1; Game.addView(p); again = true; return; } const mine = c.id ? c.id === Net.me : Net.host, was = p.pid; if (was !== c.id || mine === !!p.remote) { this.give(p, c); again = true; if (!mine && was !== c.id && p.alive) { p.gone = true; } if (mine && !p.alive && !p.empty && !this.queue.some(q => q.p === p)) this.queue.push({ p, t: 3 }); if (mine && p.alive && p.gone) this.place(p, 0, false); }
      if (p.spec.id !== c.j || p.paint !== c.p || was !== c.id) { p.want = c; if (p.remote || !p.alive) this.dress(p); }
    }); if (again) this.lead(); if (s.phase === 'over' && !this.over) this.end(s.w);
  }
  // a different jet or coat of paint: put on while nobody is in it
  dress(p) { const c = p.want; if (!c) return; p.want = null; p.name = c.n; p.paint = c.p; if (p.spec.id !== c.j) { p.spec = JETS[c.j]; const h = p.hp / p.hpMax; p.reset(); p.hp = p.hpMax * (p.remote ? h : 1); } const v = Game.views.get(p); if (v) { v.fx.dispose(); v.dispose(); Game.views.delete(p); p.view = null; } Game.addView(p); }
  step(dt) {
    this.t += dt; if (this.over) { this.overT += dt; return; } this.left = this.free ? 1e9 : Math.max(0, this.T.min * 60 - Net.ms() / 1000); if (this.left <= 0 && Net.host && !this.called) { this.called = true; Net.room.act({ time: 1 }); }
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i], p = q.p; if (this.stay && p === this.me) { q.t = Math.max(q.t, 2.5); continue; } q.t -= dt; if (q.t > 0) continue; this.queue.splice(i, 1); if (p.remote || p.empty) continue; if (p.wreck) { this.w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone() }); p.wreck = null; } if (p.want) this.dress(p); this.place(p, 0, false); p.sortie = p.sortie + 1 & 63; this.w.emit('back', { p }); Net.room.emit(['b', p.slot, 0, p.sortie, Net.stamp()]); }
  }
  event(e) {
    const p = e.p; if (!Net.room || this.over) return; if (e.t !== 'kill') { Net.relay(e); return; } if (p.remote) return; this.queue.push({ p, t: p === this.me ? 5.2 : 6 + this.r() * 3 }); Net.tellKill(e);
  }
  scoreline() { const o = super.scoreline(); return o; }
  table() { const s = this.S; return s.crew.map((c, i) => ({ p: this.slots[i], name: c.n, team: c.t, spec: JETS[c.j].n, kills: s.st[i][0], assists: s.st[i][1], deaths: s.st[i][2], me: c.id === Net.me, person: !!c.id, pts: s.st[i][0] * 100 + s.st[i][1] * 40 - s.st[i][2] })).filter(q => q.person || !this.free).sort((a, b) => b.pts - a.pts); }
  order(k) { const o = { 1: 'attack', 2: 'cover', 3: 'form', 4: 'free' }[k], by = this.slots.find(p => p.team === this.me.team && !p.human && p.alive); if (!by) return null; if (Net.host) this.orderFrom(Net.me, k); else Net.room.emit(['w', k]); return { o, by }; }
  orderFrom(pid, k) { const o = { 1: 'attack', 2: 'cover', 3: 'form', 4: 'free' }[k]; if (o) for (const p of this.slots) if (p.pilot && p.pilot.lead && p.pilot.lead.pid === pid) { p.pilot.order = o; p.pilot.stale = 9; } }
}
