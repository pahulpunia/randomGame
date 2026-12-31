/* A ground battle with friends in it (net.js has the room, the clock and everything about jets). Who decides what:
     - where a vehicle is, what is left of it and when it is lost: the machine it sits at. The host's has all the computers.
     - what a shell, rocket, bomb or ground missile does: the machine it was fired from works it out (Armour.shot) and tells the target's ('p').
       Houses, walls and trees the same way ('a').
     - zones, tickets, how a mission goes (mission.js) and the end: the host's, told twice a second ('z').
   A tank driven elsewhere is driven here too, with the same pedals and springs, and pulled towards where it really is (TankMover), so its tracks,
   dust and rocking need no messages of their own.
   Two people in one helicopter: crew[i].w says whose front seat i sits in (f: in his own, a computer on his machine flies it). The pilot's machine flies it as ever. The gunner's tells it where he aims ('n') and
   works out what he hits; his own unit is nowhere meanwhile and only stands for him (World.board). */
'use strict';
const RIDES = Object.keys(SPECS), OUTS = ['past', 'outside', 'bounce', 'stopped', 'through', 'blast'], THINGS = ['crush', 'ruin', 'fell'], SAYS = ['answer', 'away', 'empty'], SHELLS = Object.keys(ROUNDS);
const AIR_N = 16, TANK_N = 14;      // whole numbers per vehicle on the wire: Net.pack's 14, weapons left (and where a helicopter's gun points), what it is; or packTank's (positions in centimetres)
// who sits where when the battle begins: people in what they picked, computers in the seats that are left
function groundCrew(o, side, names, rand) {
  if (isFree(o)) { const L = [...side[0], ...side[1]]; for (const c of L) { const k = c.front ? L.findIndex(q => q !== c && isHeli(q.j) && !q.front && !L.some(r => r.w >= 0 && L[r.w] === q)) : -1; c.w = k; } for (const c of L) { c.f = c.front && c.w < 0 ? 1 : 0; delete c.front; } const crew = [...L, ...TARGETS.map((j, i) => ({ id: null, n: 'Target ' + (i + 1), t: 1, j, p: 'hounds' }))]; return { crew, sc: [0, 0], st: crew.map(() => [0, 0, 0, 0]) }; }
  const task = isMission(o), crew = []; for (const t of task ? [0] : [0, 1]) { const L = task ? [...side[0], ...side[1]] : side[t], jobs = o.fill ? CREWS.slice(0, Math.max(1, o.n)) : [], n0 = crew.length; for (const c of L) { const k = c.front ? L.findIndex((q, i) => q !== c && isHeli(q.j) && !q.front && !L.some(r => r.w === n0 + i)) : -1; c.w = k < 0 ? -1 : n0 + k; } for (const c of L) { c.f = c.front && c.w < 0 ? 1 : 0; delete c.front; } crew.push(...L); for (const c of L) { if (c.w >= 0) continue; const i = jobs.indexOf(jobOf(c.j)); if (jobs.length) jobs.splice(i < 0 ? jobs.length - 1 : i, 1); } jobs.forEach((job, i) => { const C = CARS[t][job]; crew.push({ id: null, n: names[t][i % 12], t, j: C[Math.floor(rand() * C.length)], p: t ? 'hounds' : 'alley' }); }); } if (task) FOES[o.task].forEach((j, i) => crew.push({ id: null, n: names[1][i % 12], t: 1, j, p: 'hounds' })); return { crew, sc: [0, 0], st: crew.map(() => [0, 0, 0, 0]) };
}
const _n1 = v3(), _nq = new Q4(), isHeli = j => Object.hasOwn(HELIS, j);

/* A tank driven on somebody else's machine. */
class TankMover {
  constructor(p, t = 0) { this.p = p; this.s = false; this.fresh = true; this.t = t; this.line = null; this.silent = this.dead = 0; this.x = this.z = this.vx = this.vz = this.yaw = this.spin = this.go = this.tn = this.ay = this.ap = this.fl = 0; this.tg = -1; }
  stale(t) { const dt = t - this.t; return this.t > 0 && dt <= 0 && dt > -5000; }
  push(t, d, i, W, L) {
    const p = this.p, k = p.tk, dt = (t - this.t) / 1000; if (this.stale(t)) return; if (dt < 0) this.fresh = true; this.line = L;
    const fl = this.fl = d[i + 1], alive = !!(fl & 8); this.t = t; this.s = true; this.silent = 0; this.tg = d[i + 2]; this.x = d[i + 3] / 100; this.z = d[i + 4] / 100; this.vx = clamp(d[i + 5] / 100, -40, 40); this.vz = clamp(d[i + 6] / 100, -40, 40); this.yaw = d[i + 7] / 1e3; this.spin = clamp(d[i + 8] / 1e3, -3, 3); this.go = clamp(((d[i + 9] >> 5) - 10) / 10, -1, 1); this.tn = clamp(((d[i + 9] & 31) - 10) / 10, -1, 1); this.ay = d[i + 10] / 1e4; this.ap = clamp(d[i + 11] / 1e4, -1.5, 1.5);
    if (fl & 64) { p.gone = true; if (p.spec.camp) p.alive = false; return; }      // it isn't there any more, but nobody shot it
    // what is left of every part: 0 broken, 3 fine
    if (alive && p.alive) { let m = d[i + 12], news = false; const A = Armour.of(p.spec.id).mods; for (let j = 0; j < A.length; j++) { const v = m % 4; m = Math.floor(m / 4); const T = TOUGH[A[j].k]; if (part(k.mods[j], T) !== v) { k.mods[j] = v ? T * v / 3 : -1; news = true; } } if (news) tankFeel(p); if (fl & 32) k.fire = k.fire || 0.01; else k.fire = 0; }
    if (alive && !p.alive && (this.dead += dt) > 0.5) { Game.battle.returns(p, p.spec.id, p.sortie, t); return; } if (!alive && p.alive && p.age > 0.6 && (this.dead += dt) > 0.5) W.kill(p, 'shell', null, { helped: [], loss: 'still', blind: true }); if (alive === p.alive) this.dead = 0; if (alive && p.alive) { p.heard = true; if (p.gone) { p.gone = false; this.snap(W, this.x, this.z, this.yaw, this.vx, this.vz); } }
  }
  // there it is, all at once
  snap(W, x, z, yaw, vx, vz) { const p = this.p; p.pos.set(x, W.ground(x, z) + p.spec.cg, z); p.f.set(Math.sin(yaw), 0, -Math.cos(yaw)); p.K.stand(p, W); p.vel.set(vx, 0, vz); p.tk.yaw = wrapPi(yaw - this.ay); p.tk.pit = this.ap; this.fresh = false; }
  step(dt, W) {
    const p = this.p, k = p.tk, c = p.ctl; if (!this.s || !p.alive) return; this.silent += dt; if (this.silent > 9) { p.gone = true; return; } if (p.gone) return;
    const age = clamp(Net.age(this.line, this.t), 0, 0.9), a = this.spin * Math.min(age, 0.5), yaw = this.yaw + a, C = Math.cos(a / 2), S = Math.sin(a / 2), vx = this.vx * C - this.vz * S, vz = this.vz * C + this.vx * S, x = this.x + vx * age, z = this.z + vz * age;
    if (this.fresh || Math.hypot(x - p.pos.x, z - p.pos.z) > 12) this.snap(W, x, z, yaw, vx, vz);
    c.go = this.go; c.turn = this.tn; c.brake = !this.go; for (let i = 0; i < 3; i++) rollTank(p, dt / 3, W);
    const e = 1 - Math.exp(-4.5 * dt), g = 1 - Math.exp(-6 * dt); p.pos.x += (x - p.pos.x) * e; p.pos.z += (z - p.pos.z) * e; p.vel.x += (vx - p.vel.x) * g; p.vel.z += (vz - p.vel.z) * g; const off = wrapPi(yaw - Math.atan2(p.f.x, -p.f.z)); p.q.premultiply(_nq.setFromAxisAngle(YUP, -off * g)).normalize(); axes(p);
    p.w.set(k.W.dot(p.r), k.W.dot(p.u), -k.W.dot(p.f)); p.V = p.vel.length(); p.vh.copy(p.V > 0.5 ? p.vel : p.f).normalize(); p.pow = damp(p.pow, k.stall ? 0 : 0.25 + 0.75 * Math.min(1, Math.abs(c.go) * 0.85 + Math.abs(c.turn) * 0.4), 2.5, dt); if (k.fire) k.fire += dt;
    c.aim.set(Math.sin(this.ay) * Math.cos(this.ap), Math.sin(this.ap), -Math.cos(this.ay) * Math.cos(this.ap)); c.over = 0; k.seat.gunner = 0; layGun(p, dt, W); c.gun = !!(this.fl & 1); p.locked = !!(this.fl & 16); p.ammo = 99; p.tgt = Game.battle.slots[this.tg] || null;
  }
}
// how much is left of a part, in four steps
const part = (v, T) => !(v > 0) ? 0 : v < T * 0.45 ? 1 : v < T * 0.8 ? 2 : 3;

class NetFront extends Front {
  constructor(o) { super(o); this.net = true; this.S = Net.S; this.slots = []; this.things = []; this.small = new Map(); this.zT = 0; this.turnT = 0; this.asked = 0; this.front = Net.pick.s === 'front'; }
  build() {
    const S = this.S, w = this.land(); w.net = true; w.auth = p => !p.remote; w.maxOnHuman = this.L.onYou + 1; w.maxMslHuman = this.L.msl + 1; Net.host1 = Net.host; S.crew.forEach((c, i) => this.seat(c, i)); if (this.mis) this.mis.ready(S.crew.filter(c => !c.t).length, S.crew.filter(c => c.id).length);
    // at the very start every machine puts everybody in the same place, by the same dice; later, only its own
    const young = !this.free && Net.ms() < 25000 && !S.st.some(v => v[0] + v[2]), k = [0, 0]; for (const p of this.slots) { const i = k[p.team]++; if ((young || !p.remote || p.spec.still) && !p.empty) this.place(p, i, young); if (p.remote && !p.spec.still) p.gone = !p.alive || p.K.air || !young; if (p.remote && !young) p.sortie = -1; } this.seats(); if (!this.me.aboard) this.sit(this.me); this.asked = young ? 0 : 3; if (!this.free) this.plan(); return w;
  }
  seat(c, i) { const p = this.w.add(new Unit(c.j, c.t, c.n)); p.slot = i; p.job = jobOf(c.j); this.slots[i] = p; p.reset(); this.give(p, c); return p; }
  mover(p, t) { return p.K.ground ? new TankMover(p, t) : new Mover(p, t); }
  // who has this one from now on
  give(p, c) {
    const L = this.L, mine = c.id ? c.id === Net.me : Net.host; if (this.free) { p.target = !c.id && c.t ? p.slot - this.S.crew.findIndex(q => !q.id && q.t) + 1 : 0; p.empty = !c.id && !c.t; } p.pid = c.id; p.human = !!c.id; if (!p.spec.camp) p.name = c.n; p.paint = c.p; p.no = c.id === Net.me ? 7 : 10 + p.slot * 3; p.hits_ = c.id ? 1 : L.dmg; p.assist = 0; p.skill = clamp((this.mis && !p.team ? L.mate : L.foe) + (rng(p.slot + 3)() - 0.5) * 0.2, 0.05, 1);
    if (mine) { p.sortie = Math.max(0, p.sortie); if (p.remote && p.alive && p.load) this.took(p); else if (c.id) p.kit = UI.kit(p.spec.id); else this.outfit(p); p.remote = false; if (c.id) { p.pilot = null; this.me = p; p.assist = settings.assist && !this.o.real ? 1.9 * DEG : 0; if (Game.battle === this && Game.world === this.w && Game.me !== p && !(c.w >= 0)) Game.take(p); if (Game.battle === this && !(c.w >= 0)) this.sit(p); } else if (!p.pilot) this.crew(p); } else { p.pilot = null; p.remote = this.mover(p); if (p.alive) p.gone = true; }
    if (p.empty) vacate(p);
  }
  // somebody else flew this one until now: which of its loadouts was it?
  took(p) { const S = p.spec.sets; p.kit = S ? Object.keys(S).find(k => LOADS.every(w => w === 'heat' || !!S[k][w] === !!p.load[w])) || Object.keys(S)[0] : null; if (S) p.load = S[p.kit]; }
  /* Who sits in whose front seat. (A place is only taken once that one has a helicopter on this machine too, and whoever has just come back in something of his
     own doesn't sit down again because the news about it is late: ownT) */
  seats() {
    this.S.crew.forEach((c, i) => { const p = this.slots[i], H = c.w >= 0 && !(p && p.ownT > this.t) ? this.slots[c.w] : null; if (!p) return; if (p.aboard && p.aboard !== H) this.w.alight(p.aboard); if (!H || H.kind !== 'heli' || H.mate && H.mate.unit === p) return; this.w.board(H, p, c.id === Net.me); });
    // (everybody for himself: my side is me and whoever shares my helicopter)
    if (this.free) { const C = this.S.crew, root = i => C[i] && C[i].w >= 0 ? C[i].w : i, mine = this.me ? root(this.me.slot) : -1; this.slots.forEach((p, i) => { p.team = root(i) === mine ? 0 : 1; }); }
  }
  /* me in somebody's front seat: I am where he is. When it is shot down I can wait until he comes with the next one, or take something of my own; and so I can when
     nothing has come from him for a while (Mover: gone) */
  ride(dt) {
    for (const p of this.slots) if (p.aboard) { p.pos.copy(p.aboard.pos); p.vel.copy(p.aboard.vel); p.f.copy(p.aboard.f); } if ((this.seatT = (this.seatT || 0) - dt) <= 0) { this.seatT = 0.3; this.seats(); } const me = this.me, H = me.aboard, q = this.queue.find(q => q.p === me); if (H) { if (H.alive && !H.gone && !(q && q.go)) { if (q) this.queue = this.queue.filter(o => o !== q); this.picking = false; this.alone = 0; if (Game.me !== H || Game.spectating) Game.take(H); if (H.remote && H.remote.silent > 1.2) Hud.note('Waiting for ' + H.name, HC.warn, 0.5); } else if (!q && !this.stay && (H.alive ? H.gone && H.remote && H.remote.silent > 3 : (this.alone = (this.alone || 0) + dt) > 1)) { this.queue.push({ p: me, t: 2 }); this.picking = true; if (H.alive) Hud.note('No connection to ' + H.name, HC.foe, 5); Game.eject(); } }
    else if (!me.alive && !q) { this.queue.push({ p: me, t: 2 }); this.picking = true; Game.eject(); }
    for (const p of this.slots) { const M = p.mate; if (M && !M.mine && M.unit !== p && !p.remote && this.t - (M.heardT || 0) > 1) M.gun = false; }
  }
  // whose front seat is free: friends on my side who fly a helicopter
  rides() { return this.S.crew.map((c, i) => ({ slot: i, name: c.n, id: c.j, up: !!this.slots[i] && this.slots[i].alive && !this.slots[i].gone, mine: this.me.aboard === this.slots[i], ok: c.id && c.id !== Net.me && c.t === this.me.team && isHeli(c.j) && !(c.w >= 0) && !c.f && !this.S.crew.some(q => q.w === i && q.id !== Net.me) })).filter(r => r.ok); }
  join(slot) { this.me.ownT = 0; Net.room.act({ board: [this.me.slot, slot] }); }
  // the shared state moved on: somebody came, or left
  sync(s) {
    if (s.phase === 'play' && !s.crew.some(c => c.id === Net.me) && performance.now() - Net.seatT > 3000) { Net.seatT = performance.now(); Net.join(); }
    this.S = s; s.crew.forEach((c, i) => {
      let p = this.slots[i]; if (!p) { p = this.seat(c, i); if (this.mis) this.mis.cats++; if (p.remote) { p.gone = true; p.sortie = -1; } else this.place(p, 0, false); Game.addView(p); return; } const mine = c.id ? c.id === Net.me : Net.host, was = p.pid; if (was === c.id && mine === !p.remote) return;
      this.give(p, c); if (was !== c.id && p.spec.id !== c.j) { if (mine) this.back(p, c.j); else this.returns(p, c.j); return; } if (was !== c.id) { Game.dropView(p); Game.addView(p); }
      if (mine && this.mis && p.team) { this.mis.adopt(p); return; } if (p.empty) return;
      if (mine) { if (!p.alive && !this.queue.some(q => q.p === p)) this.queue.push({ p, t: 3, go: p.spec.id }); if (p.alive && p.gone && !this.found(p)) this.place(p, 0, false); if (p.alive && p.K.ground) p.tk.W.set(0, 0, 0); }
    }); this.seats(); if (this.mis && Net.host) this.mis.more(s.crew.filter(c => c.id).length); if (s.phase === 'over' && !this.over) this.end(s.w);
  }
  step(dt) {
    this.t += dt; FIELD.quota = 1; if (this.over) { this.overT += dt; return; } if (this.free) { this.watch(); this.queue = this.queue.filter(q => !q.p.remote && !q.p.empty); this.ride(dt); this.waiting(dt); this.edge(); return; } this.left = Math.max(0, (this.mis ? this.mis.time : this.T.min * 60) - Math.max(0, Net.ms()) / 1000); this.watch(); if ((this.tellT -= dt) <= 0) { this.tellT = this.orders.some(o => o && o.k === 'follow') ? 0.8 : 3.5; this.plan(); } if (Net.host) { this.obey(0, dt); this.obey(1, dt); }
    if (this.mis && Net.host) { this.mis.step(dt); const v = this.called ? null : this.mis.verdict(); if (v !== null) { this.called = true; this.tellZones(); Net.room.act({ end: v }); } } else if (Net.host) { this.hold(dt); if (!this.called && (this.tickets[0] <= 0 || this.tickets[1] <= 0 || this.left <= 0)) { this.called = true; const [a, b] = this.tickets; Net.room.act({ end: Math.abs(a - b) < 0.01 ? 2 : a > b ? 0 : 1 }); } } else this.follow(dt);
    if (this.queue.some(q => q.p.remote)) this.queue = this.queue.filter(q => !q.p.remote); this.ride(dt); this.waiting(dt); this.edge();
  }
  // the zones as the host told them, carried on in between
  follow(dt) { const T = this.told; if (this.mis) { if (T) for (const t of [0, 1]) this.tickets[t] = T.n[t]; if (!this.mis.on) this.mis.wt = Math.max(0, this.mis.wt - dt); this.mis.sign(); return; } this.count(); if (!T) return; T.t += dt; const own = [0, 1].map(t => this.zones.filter(z => z.own === t).length), d = own[0] - own[1]; if (d) T.n[d > 0 ? 1 : 0] -= Math.abs(d) * this.tickets0 / DRAIN * dt; for (const t of [0, 1]) this.tickets[t] = Math.max(0, damp(this.tickets[t], T.n[t], 5, dt)); this.zones.forEach((z, i) => { z.v = damp(z.v, T.v[i], 5, dt); }); }
  // orders: the host's machine drives the computers, so it hears them from everybody, and tells everybody
  command(k, by = this.me) { if (!this.orders) return; if (!Net.host) { Net.room.emit(['w', CMDS.indexOf(k)]); return; } super.command(k, by); Net.room.emit(['c', CMDS.indexOf(k), by.slot, -1]); }
  orderFrom(pid, k) { const p = this.slots.find(q => q.pid === pid); if (p && CMDS[k]) this.command(CMDS[k], p); }
  back(p, id) { if (p.aboard) this.w.alight(p.aboard); if (p.mate && !isHeli(id)) this.w.alight(p); p.ownT = this.t + 4; super.back(p, id); p.sortie = p.sortie + 1 & 63; Net.room.emit(['b', p.slot, RIDES.indexOf(id), p.sortie, Net.stamp()]); const c = this.S.crew[p.slot], f = p === this.me && this.front && isHeli(id) ? 1 : 0; if (c && (c.j !== id || c.w >= 0 || (c.f || 0) !== f)) Net.room.act({ car: [p.slot, id, f] }); }
  // somebody else's is back, maybe in something different
  returns(p, id, n, t) { const w = this.w; p.sortie = n; if (p.aboard) w.alight(p.aboard); if (p.mate && !isHeli(id)) w.alight(p); p.ownT = this.t + 4; if (p.wreck) { if (p.K.ground) w.leave(p); else w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone() }); p.wreck = null; } const other = p.spec.id !== id; if (other) { p.become(id); p.job = jobOf(id); } else p.reset(); p.remote = this.mover(p, t); p.gone = true; p.heard = false; p.safeT = 5; w.emit('back', { p, other }); }
  // it was somebody else's and now it is ours, and we had lost sight of it: carry on where it was
  found(p) { if (!p.heard) return false; p.gone = false; if (p.K.ground) p.K.stand(p, this.w); return true; }
  picks() { if (this.free) return anything(Net.pick.j); const C = CARS[this.me.team], j = JETS[Net.pick.j] ? Net.pick.j : C.jet[0]; return [...C.tank, ...C.light, ...C.aa, ...C.heli, j]; }

  // ---- telling the others ----
  frame(dt, r, hz) {
    const W = this.w, own = Net.sendT <= 0, ai = Net.aiT <= 0 && r.isHost(); { const H = this.me.aboard, M = H && H.mate; if (own && M && M.mine && H.remote && H.alive && !H.gone) r.emit(['n', H.slot, M.gun ? 1 : 0, Math.round(M.at.x * 10), Math.round(M.at.y * 10), Math.round(M.at.z * 10), M.gt && M.gt.slot !== undefined ? M.gt.slot : -1, M.gLocked ? 1 : 0], { fast: true }); }
    if (own || ai) { const L = ['s', Net.stamp()]; if (ai) this.turnT ^= 1; for (const p of W.units) { if (p.remote || p.aboard || p.slot === undefined || (p === this.me ? !own : !ai) || Net.hush(p)) continue; if (p.spec.still && p.told < 1 && (p.calm = (p.calm || 0) + 1) % 6) continue; if (p.K.ground) { if (p !== this.me && (p.slot & 1) !== this.turnT && p.told < 1) continue; this.packTank(p, L); } else { Net.pack(p, L); const S = p.store || {}; L.push((S.agm || 0) + 32 * (S.bomb || 0) + 1024 * Math.ceil((S.rkt || 0) / 7) + (p.hl ? 65536 * (Math.round((p.hl.gy / 6 + 0.5) * 255) + 256 * Math.round((p.hl.gp / 3 + 0.5) * 255)) : 0), RIDES.indexOf(p.spec.id)); } } if (own) Net.sendT = 1 / hz; if (ai) Net.aiT = 1.5 / hz; if (L.length > 2) r.emit(L, { fast: true }); }
    if ((this.flushT = (this.flushT || 0) - dt) <= 0) { this.flushT = 0.1; if (this.things.length) r.emit(['a', ...this.things.splice(0, 240)]); for (const q of this.small.values()) this.tellHit(q); this.small.clear(); }
    if (r.isHost()) { if ((this.zT -= dt) <= 0) this.tellZones(); } else if (this.asked > 0 && (this.asked -= dt) <= 0) r.emit(['j?']);
  }
  tellZones() { this.zT = 0.5; if (this.free) return; Net.room.emit(['z', Math.round(this.tickets[0] * 10), Math.round(this.tickets[1] * 10), ...(this.mis ? this.mis.tell() : this.zones.flatMap(z => [z.own, Math.round(z.v * 100)]))]); }
  packTank(p, L) {
    const k = p.tk, c = p.ctl, A = Armour.of(p.spec.id).mods; let m = 0; for (let j = A.length - 1; j >= 0; j--) m = m * 4 + part(k.mods[j], TOUGH[A[j].k]);
    L.push(p.slot, 256 | (p.gunOn ? 1 : 0) | (p.alive ? 8 : 0) | (p.locked ? 16 : 0) | (k.fire > 0 ? 32 : 0) | (p.gone ? 64 : 0) | (p.sortie & 63) << 9, p.tgt && p.tgt.slot !== undefined ? p.tgt.slot : -1, Math.round(p.pos.x * 100), Math.round(p.pos.z * 100), Math.round(p.vel.x * 100), Math.round(p.vel.z * 100), Math.round(Math.atan2(p.f.x, -p.f.z) * 1e3), Math.round(-k.yawV * 1e3) || 0, (Math.round(clamp(c.go, -1, 1) * 10) + 10) * 32 + Math.round(clamp(c.turn, -1, 1) * 10) + 10, Math.round(Math.atan2(c.aim.x, -c.aim.z) * 1e4), Math.round((Math.asin(clamp(c.aim.y, -1, 1)) + (c.over || 0)) * 1e4), m, RIDES.indexOf(p.spec.id));
  }
  // what a shell of ours did to somebody else's tank (R: armour.js)
  tellHit(e) {
    const R = e.R, cm = v => Math.round(v * 100), G = e.G; if (!R.harm.length && R.out === 'past') return; Net.room.emit(['p', e.by.slot, e.p.slot, HOWS.indexOf(e.how), G ? SHELLS.findIndex(k => ROUNDS[k] === G) + 2 || 1 : 0, OUTS.indexOf(R.out), R.harm.flatMap(([i, v]) => [i, Math.round(v * 10)]), String(R.name || ''), Math.round(R.eff || 0), Math.round(R.ang || 0), (R.at || [0, 0, 0]).map(cm), (R.dir || [0, -1, 0]).map(cm), R.off ? R.off.map(cm) : 0, R.n ? R.n.map(cm) : 0, R.path.flat().map(cm), R.bits.length ? [...R.bits[0][0], ...R.bits.slice(0, 14).flatMap(b => b[1])].map(cm) : [], cm(R.yaw), cm(R.pit)]);
  }
  event(e) {
    const r = Net.room, p = e.p; if (e.t === 'fire' || e.t === 'gunOn') p.lastFire = this.w.t; if (!r || this.over) return; const R1 = v => Math.round(v * 10) / 10;
    switch (e.t) {
      case 'kill': { const T = p.remote ? 0 : this.again(p); if (p === this.me.aboard && !this.queue.some(q => q.p === this.me)) { this.queue.push({ p: this.me, t: this.again(this.me) }); this.picking = true; } if (this.mis) { const t = this.mis.lost(p, e.by, Net.host); if (Net.host) { this.zT = Math.min(this.zT, 0.05); if (p.spec.camp && e.by && !e.by.team && e.by.slot !== undefined) r.act({ caps: [e.by.slot] }); } if (p.remote) return; if (t !== null) this.queue.push({ p, t }); if (p === this.me) this.picking = true; Net.tellKill(e); return; }
        if (Net.host) { this.tickets[p.team] -= COST[p.job] || 8; this.zT = Math.min(this.zT, 0.05); } if (p.remote) return; this.queue.push({ p, t: T }); if (p === this.me) this.picking = true; Net.tellKill(e); return; }
      case 'claim': if (!e.R) break; if (e.G || e.R.out === 'blast') { this.tellHit(e); return; } { const k = e.by.slot * 100 + p.slot, q = this.small.get(k); if (!q) this.small.set(k, { p, by: e.by, how: e.how, G: null, R: { ...e.R, harm: e.R.harm.map(h => [...h]), bits: [] } }); else for (const [i, v] of e.R.harm) { const h = q.R.harm.find(h => h[0] === i); if (h) h[1] += v; else q.R.harm.push([i, v]); } } return;
      case 'fire': if (!p.remote) r.emit(['g', p.slot, p.tk.round, ...e.pos.toArray().map(v => Math.round(v * 100) / 100), ...e.dir.toArray().map(v => Math.round(v * 1e5))]); return;
      case 'smoke': if (!p.remote) r.emit(['y', p.slot, ...e.L.flatMap(s => [R1(s.x), R1(s.z)])]); return;
      case 'crush': case 'ruin': case 'fell': if (e.by && !e.by.remote && e.o.i !== undefined) this.things.push(THINGS.indexOf(e.t), e.o.i, e.t === 'fell' ? Math.round(e.o.dir * 100) : 0, e.t === 'fell' ? Math.round((e.v || 0.5) * 100) : 0); return;
      case 'order': if (e.k === 'done' && Net.host) r.emit(['c', -1, e.by.slot, e.z]); return;
      case 'spot': { const m = e.m; if (!m.by.remote) r.emit(['q', m.by.slot, m.q ? m.q.slot : -1, R1(m.pos.x), R1(m.pos.y), R1(m.pos.z), m.why || 0]); return; }
      case 'answer': case 'away': if (!p.remote && e.m.by.remote && e.m.by.human) r.emit(['v', SAYS.indexOf(e.t), p.slot, e.m.by.slot]); return; case 'empty': if (!p.remote) r.emit(['v', SAYS.indexOf(e.t), p.slot, -1]); return;
      case 'zone': if (Net.host && e.to >= 0) { const L = this.slots.filter(q => q.alive && !q.gone && q.team === e.to && q.K.ground && Math.hypot(q.pos.x - e.z.x, q.pos.z - e.z.z) < e.z.r).map(q => q.slot); if (L.length) r.act({ caps: L }); this.tellZones(); } return;
    } if (p && p.K && p.K.ground && e.t !== 'launch') return; Net.relay(e);
  }
  // ---- what the others say. True: it was for me ----
  hear(k, d, f, owns, num) {
    const W = this.w, P = i => this.slots[i], theirs = i => { const p = P(i); return p && p.remote && owns(i) ? p : null; }, F = FIELD.things;
    switch (k) {
      case 's': { if (!Number.isFinite(d[1])) return true; const L = Net.line(f, d[1]); for (let i = 2; i + 1 < d.length;) { const land = !!(d[i + 1] & 256), n = land ? TANK_N : AIR_N; if (i + n > d.length || !num(i, i + n)) break; const p = theirs(d[i]), id = RIDES[d[i + n - 1]]; if (p && id && SPECS[id].kind === 'tank' === land && !p.remote.stale(d[1])) { const same = p.sortie < 0 || p.sortie === (d[i + 1] >> 9 & 63); if (p.spec.id !== id && same) { if (d[i + 1] & 8 && (p.odd = (p.odd || 0) + 1) > 2) { p.odd = 0; this.returns(p, id, d[i + 1] >> 9 & 63, d[1] - 1); } } else p.odd = 0; if (SPECS[id].kind === p.kind || !same) { Net.news(p, d[1], d, i, W, L, id); if (!land && p.store) { const c = d[i + 14] | 0, I = p.mate && p.mate.mine; if (!I || W.t - p.mate.firedT > 1.5) p.store.agm = c & 31; p.store.bomb = c >> 5 & 31; p.store.rkt = (c >> 10 & 63) * 7; if (!p.load.own) p.load = { heat: 2, agm: 0, rkt: 0, bomb: 0, own: true }; for (const k of ['agm', 'rkt', 'bomb']) p.load[k] = Math.max(p.load[k], p.store[k]); if (p.hl && !I) { p.hl.gy = ((c >> 16 & 255) / 255 - 0.5) * 6; p.hl.gp = ((c >> 24 & 255) / 255 - 0.5) * 3; } } } } i += n; } return true; }
      case 'p': {
        const by = theirs(d[1]), p = P(d[2]), how = HOWS[d[3]]; if (!by || !p || p.remote || !p.K.ground || !p.alive || !how) return true; const A = Armour.of(p.spec.id), M = A.mods.length, nums = (a, n) => Array.isArray(a) && a.length <= n && a.every(Number.isFinite) ? a : [], h = nums(d[6], 60), harm = [], three = a => { const q = nums(a, 3); return q.length === 3 ? q.map(v => v / 100) : null; }; for (let i = 0; i + 1 < h.length; i += 2) if (Number.isInteger(h[i]) && h[i] >= 0 && h[i] < M) harm.push([h[i], clamp(h[i + 1] / 10, 0, 600)]);
        const path = nums(d[14], 6), bits = nums(d[15], 45), at = three(d[10]) || [0, 0, 0], G = d[4] > 1 ? ROUNDS[SHELLS[d[4] - 2]] || null : d[4] === 1 ? { k: 'jet', cal: 130, n: '' } : null, R = { k: G ? G.k : 'small', out: OUTS[d[5]] || 'outside', name: String(d[7] || '').replace(/[<>&"]/g, '').slice(0, 30), eff: +d[8] || 0, ang: +d[9] || 0, harm, at, dir: three(d[11]) || [0, -1, 0], off: three(d[12]), n: three(d[13]), path: [], bits: [], yaw: d[16] / 100 || 0, pit: d[17] / 100 || 0 }; for (let i = 0; i + 2 < path.length; i += 3) R.path.push(path.slice(i, i + 3).map(v => v / 100)); for (let i = 3; i + 2 < bits.length; i += 3) R.bits.push([bits.slice(0, 3).map(v => v / 100), bits.slice(i, i + 3).map(v => v / 100)]); W.pierce(p, R, by, how, _n1.set(...at).applyQuaternion(p.q).add(p.pos), G, true); return true; }
      // where somebody in a front seat aims, whether he shoots, and what he has picked
      case 'n': { const p = P(d[1]), M = p && p.mate; if (M && !M.mine && M.unit.pid === f && num(2, 8)) { M.gun = !!d[2]; M.at.set(d[3] / 10, d[4] / 10, d[5] / 10); M.gt = P(d[6]) || null; M.gLocked = !!d[7]; M.heardT = this.t; } return true; }
      case 'g': { const p = theirs(d[1]); if (p && p.alive && p.K.ground && p.spec.rounds && p.spec.rounds[d[2]] && num(3, 9)) p.K.fire(p, W, { r: d[2], p: [d[3], d[4], d[5]], d: [d[6] / 1e5, d[7] / 1e5, d[8] / 1e5] }); return true; }
      case 'y': { const p = theirs(d[1]); if (p && num(2, 12)) W.smoke(p, d.slice(2, 12)); return true; }
      case 'a': for (let i = 1; i + 3 < d.length; i += 4) { const o = F[d[i + 1]]; if (!o || !num(i, i + 4)) continue; if (d[i] === 0) { if (o.t === 'wall' || o.t === 'bale') W.crush(o); } else if (d[i] === 1) { if (o.t === 'house') W.batter(o, 1e9); } else if (o.t === 'tree') W.fell(o, -Math.sin(d[i + 2] / 100), Math.cos(d[i + 2] / 100), clamp(d[i + 3] / 100, 0.1, 2)); } return true;
      case 'c': { const by = P(d[2]); if (!by || !this.orders || Net.host || f !== Net.room.hostId()) return true; if (d[1] === -1) { this.orders[by.team] = null; W.emit('order', { k: 'done', by, z: d[3] | 0, p: null }); } else if (CMDS[d[1]]) super.command(CMDS[d[1]], by); return true; }
      case 'q': { const by = theirs(d[1]), q = P(d[2]); if (by && num(3, 6) && !(q && q.team === by.team)) W.spot(by, q && q.alive ? q : null, _n1.set(d[3], d[4], d[5])).why = WHY[d[6]] ? d[6] : 0; return true; }
      case 'v': { const p = theirs(d[2]), t = SAYS[d[1]], by = P(d[3]); if (p && t === 'empty') W.emit(t, { p }); else if (p && t && by) W.emit(t, { p, m: { by, q: p.gt || null, team: by.team } }); return true; }
      case 'b': { const p = theirs(d[1]), id = RIDES[d[2]]; if (p && id && num(3, 5) && d[3] !== p.sortie && !p.remote.stale(d[4]) && !SPECS[id].drone && !!SPECS[id].camp === !!p.spec.camp) { Net.missed(p, W); this.returns(p, id, d[3] & 63, d[4]); } return true; }
      case 'z': if (this.mis) { if (f === Net.room.hostId() && !Net.host && num(1, 10)) { this.told = { t: 0, n: [d[1] / 10, d[2] / 10] }; this.full[0] = Math.max(this.full[0], d[1] / 10); this.mis.hear(d, 3, !this.heard); this.heard = true; } return true; } if (f === Net.room.hostId() && !Net.host && num(1, 3 + this.zones.length * 2)) { const T = this.told = { t: 0, n: [d[1] / 10, d[2] / 10], v: this.zones.map((z, i) => clamp(d[4 + i * 2] / 100, -1, 1)) }; if (!this.heard) { this.heard = true; this.tickets = T.n.slice(); this.zones.forEach((z, i) => { z.v = T.v[i]; }); } this.zones.forEach((z, i) => { const to = clamp(d[3 + i * 2] | 0, -1, 1); if (to !== z.own) { const was = z.own; z.own = to; W.emit('zone', { z, to, was, by: to < 0 ? 1 - was : to }); } }); } return true;
      // somebody came late: what is broken by now
      case 'j?': if (Net.host) { const L = []; for (const o of F) if (o.ruin) L.push(1, o.i, 0, 0); else if (o.gone) L.push(0, o.i, 0, 0); else if (o.fall) L.push(2, o.i, Math.round(o.dir * 100), 100); for (let i = 0; i < L.length; i += 800) Net.room.emit(['a', ...L.slice(i, i + 800)]); this.tellZones(); } return true;
    } return false;
  }
  table() { const s = this.S; return s.crew.map((c, i) => Object.hasOwn(CAMP, c.j) || this.free && !c.id || this.mis && this.slots[i] && this.mis.idle(this.slots[i], s.st[i]) ? null : ({ p: this.slots[i], name: c.n, team: c.t, spec: c.w >= 0 ? 'Gunner' : SPECS[this.slots[i] ? this.slots[i].spec.id : c.j].n, kills: s.st[i][0], assists: s.st[i][1], deaths: s.st[i][2], caps: s.st[i][3] || 0, me: c.id === Net.me, person: !!c.id, pts: s.st[i][0] * 100 + s.st[i][1] * 40 + (s.st[i][3] || 0) * 60 - s.st[i][2] })).filter(Boolean).sort((a, b) => b.pts - a.pts); }
}
