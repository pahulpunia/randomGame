/* A ground battle, with everything in it: tanks, anti-aircraft tanks and aircraft on both sides, three zones on the battlefield (field.js) between them.
   A zone is taken by driving a tank into it and staying; the side with fewer zones loses tickets all the time, and every vehicle lost costs some
   more. No tickets left: lost. After a loss you pick what to come back in. No graphics in here: the tests and tools/headless.mjs run it in Node.

   Everybody sits on a seat: { p: unit, team, job }. job: tank, light, aa, jet, heli. CARS says what each side has for a job.
   With o.task it is one of the missions instead (mission.js): this.mis then says what this file would otherwise decide itself. */
'use strict';
const CARS = [{ tank: ['manul'], light: ['munchkin'], aa: ['birder'], jet: ['ocelot', 'caracal', 'lynx'], heli: ['oncilla'] }, { tank: ['rottweiler'], light: ['dachshund'], aa: ['pointer'], jet: ['jackal', 'mastiff'], heli: ['saluki'] }];
const JOBS = { tank: 'Battle tank', light: 'Light tank', aa: 'Anti-air', heli: 'Helicopter', jet: 'Jet' };
// who sits where, seat by seat
const CREWS = ['tank', 'light', 'heli', 'tank', 'jet', 'aa', 'tank', 'light', 'tank', 'jet'];
const FRONTS = { short: { n: 'Quick', tickets: 160, min: 7 }, normal: { n: 'Normal', tickets: 300, min: 12 }, long: { n: 'Long', tickets: 550, min: 20 } };
const COST = { tank: 12, light: 9, aa: 9, heli: 9, jet: 10 };
// a jet that is lost isn't replaced at once: after so many seconds you can take the next one. (Until then there are tanks and helicopters)
const NEXT_JET = 40;
// is this a fight over a battlefield (alone, or with friends)?
const onLand = o => !!o && (o.mode === 'front' || o.mode === 'net' && o.what === 'ground');
const jobOf = id => { const s = SPECS[id]; return s.camp ? 'camp' : s.kind === 'jet' ? 'jet' : s.kind === 'heli' ? 'heli' : s.stream ? 'aa' : s.mass < 30 ? 'light' : 'tank'; };

class Front {
  constructor(o) { this.o = o; this.mode = 'front'; this.L = LEVELS[o.level] || LEVELS.normal; this.T = FRONTS[o.length] || FRONTS.normal; this.tickets0 = this.T.tickets; this.tickets = [this.tickets0, this.tickets0]; this.full = this.tickets.slice(); this.left = this.T.min * 60; this.queue = []; this.over = null; this.t = 0; this.r = rng(o.seed || Date.now()); this.zones = []; this.tellT = 0; this.sayT = 0; this.pair = 0; this.score = [0, 0]; this.picking = false; this.hangar = 0; this.mis = isMission(o) ? new Mission(this) : null; }
  // the battlefield and its zones, with nobody there yet
  land() {
    const o = this.o, L = this.L, F = FIELD, w = this.w = new World({ ground: groundAt, cloudy: typeof Clouds === 'object' ? (a, b) => Clouds.between(a, b) : null, seed: Math.floor(this.r() * 1e6), sun: sunFor(o.time), cx: F.cx, cz: F.cz, radius: 6500, ceil: 5200, field: F, slick: GRIP[o.map] }); w.deep = (x, z) => Math.max(0, -F.at(x, z)); w.R0 = 1105; w.bases = [1, -1].map(s => ({ x: F.cx, z: F.cz + s * 1700, s }));      // (behind this line jets get new weapons)
    this.zones = F.zones.map(z => ({ ...z, own: -1, v: 0, hot: false, in: [0, 0] })); w.maxOnHuman = L.onYou; w.maxMslHuman = L.msl; w.missGap = L.missGap; w.humanPull = 0.4; return w;
  }
  build() {
    const o = this.o, L = this.L, w = this.land(), r = this.r, vary = s => clamp(s + (r() - 0.5) * 0.2, 0.05, 1), names = [[...CATS].sort(() => r() - 0.5), [...DOGS].sort(() => r() - 0.5)], used = [0, 0];
    const me = this.me = w.add(new Unit(o.car, o.team || 0, pilotName())); me.human = true; me.no = 7; me.paint = o.paint; me.kit = o.kit; me.assist = settings.assist ? 1.9 * DEG : 0; me.job = jobOf(o.car); const n = o.n || 5; this.seats = [];
    if (this.mis) me.team = 0; for (const team of this.mis ? [0] : [0, 1]) { const crew = CREWS.slice(0, n), own = team === me.team; if (own) { const i = crew.indexOf(me.job); crew.splice(i < 0 ? crew.length - 1 : i, 1); } crew.forEach((job, i) => { const id = pick(CARS[team][job], r), p = w.add(new Unit(id, team, names[team][used[team]++ % names[team].length])); p.job = job; p.no = (team ? 40 : 10) + i * 3; p.skill = vary(own ? L.mate : L.foe); p.paint = team ? 'hounds' : 'alley'; if (!own) p.hits_ = L.dmg; }); }
    if (this.mis) { FOES[this.mis.k].forEach((id, i) => { const p = w.add(new Unit(id, 1, names[1][i % names[1].length])); p.job = jobOf(id); p.no = 40 + i * 3; p.skill = vary(L.foe); p.paint = 'hounds'; p.hits_ = L.dmg; }); this.mis.ready(n); }
    for (const p of w.units) if (p !== me) { this.outfit(p); this.crew(p); }
    const k = [0, 0]; for (const p of w.units) this.place(p, k[p.team]++, true); this.plan(); return w;
  }
  // somebody to work it: the computer's driver or pilot for what it is
  crew(p) { if (p.human) return; p.pilot = null; if (p.spec.camp) { if (p.spec.wheeled) new Trucker(p, this.w, this.mis); } else if (p.K.ground) new Driver(p, this.w, p.skill, { seed: p.id }); else if (p.kind === 'heli') new HeliPilot(p, this.w, p.skill, { seed: p.id }); else { new Pilot(p, this.w, p.skill, { seed: p.id }); p.pilot.home = this; p.pilot.fighter = p.kit === 'air'; } }
  /* What a computer takes along: a jet to fight the other side's aircraft when nobody else does, otherwise something for the ground; helicopters mostly
     both kinds of weapon. */
  outfit(p) {
    const S = p.spec.sets, r = this.r; if (!S || p.human) return; const w = this.w, air = t => w.units.filter(q => q !== p && q.team === t && q.K.air && (t !== p.team || q.kind === 'jet' && q.kit === 'air')).length, L = Object.keys(S).filter(k => k !== 'air');
    p.kit = p.kind === 'heli' ? (r() < 0.5 ? 'mix' : r() < 0.7 ? 'hunt' : 'rkt') : air(1 - p.team) && r() < (air(p.team) ? 0.1 : 0.42) ? 'air' : pick(L, r);
  }
  // the best of your side's places to start from: far from the enemy, nobody standing there
  place(p, i, first) {
    if (this.mis && this.mis.place(p, i, first)) return; const w = this.w, F = FIELD, r = this.r; if (p.kind === 'heli') { // over its own side's edge of the field, already in the air
      const s = p.team ? -1 : 1, x = F.cx + (r() - 0.5) * 1100, z = F.cz + s * (1060 + r() * 120), y = groundAt(x, z) + p.spec.legs + 26; p.reset(); p.place(v3(x, y, z), v3((F.cx - x) * 0.3, 0, F.cz - z).normalize(), first ? 0 : 20); p.gone = false; p.safeT = first ? 0 : 4; if (p.pilot) p.pilot.fresh(); if (p === this.me && this.onMe) this.onMe(p, first); return; }
    if (!p.K.ground) { const s = p.team ? -1 : 1, a = (r() - 0.5) * 1.3, d = first ? 3600 : 4600, x = F.cx + Math.sin(a) * d, z = F.cz + s * Math.cos(a) * d, y = Math.max(1500 + r() * 500, groundAt(x, z) + 900); p.reset(); p.place(v3(x, y, z), v3(F.cx - x, 0, F.cz - z).normalize(), 235); p.V = 235; p.safeT = first ? 0 : 3; p.gone = false; if (p.pilot) p.pilot.fresh(); if (p === this.me && this.onMe) this.onMe(p, first); return; }
    const S = this.mis && !p.team ? this.mis.starts() : F.spawns[p.team]; let best = null, top = -1e9; S.forEach((q, j) => { let near = 1e9, full = 0; for (const u of w.units) { if (u === p || !u.alive || u.gone || u.K.air) continue; const d = Math.hypot(u.pos.x - q.x, u.pos.z - q.z); if (u.team !== p.team) near = Math.min(near, d); else if (d < 34) full++; } const s = Math.min(near, 500) / 100 - full * 0.8 + (first ? -Math.abs(j - i % 3) * 3 : r() * 1.6); if (s > top) { top = s; best = q; } });
    const s = p.team ? 1 : -1; let x = best.x, z = best.z; for (let k = 0; k < 24; k++) { const col = k % 4, row = Math.floor(k / 4), X = best.x + (col - 1.5) * 9 + (row & 1) * 3, Z = best.z - s * row * 11; let ok = groundAt(X, Z) > 0.05; for (const u of w.units) if (u !== p && u.K.ground && !u.gone && Math.hypot(u.pos.x - X, u.pos.z - Z) < 8.5) ok = false; if (ok) F.near(X, Z, 6, o => { if (o.t !== 'tree' && o.t !== 'bale' && F.off(o, X, Z) < 3.6 || o.t === 'tree' && Math.hypot(o.x - X, o.z - Z) < 4) ok = false; }); if (ok) { x = X; z = Z; break; } }
    p.reset(); p.place(v3(x, groundAt(x, z) + 1.2, z), v3((F.cx - x) / 1000, 0, s).normalize(), 0); p.gone = false; p.safeT = first ? 0 : 5; if (p.pilot) p.pilot.fresh(); if (p === this.me && this.onMe) this.onMe(p, first);
  }
  // come back in vehicle id
  back(p, id) { const w = this.w; if (p.wreck) { if (p.K.ground) w.leave(p); else w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone() }); p.wreck = null; } const other = p.spec.id !== id; if (other) { p.become(id); p.job = jobOf(id); } if (p === this.me && this.kit) p.kit = this.kit; this.outfit(p); if (!p.human && (other || p.kind === 'jet')) this.crew(p); this.place(p, 0, false); w.emit('back', { p, other }); if (p === this.me) this.picking = false; }

  // ---- who goes where ----
  plan() {
    if (this.mis) { this.mis.plan(); return; } const w = this.w; for (const team of [0, 1]) {
      const L = w.units.filter(p => p.team === team && p.alive && !p.gone && p.K.ground && p.pilot), at = this.zones.map(() => 0); for (const p of w.units) if (p.team === team && p.alive && p.human && p.K.ground) { this.zones.forEach((z, i) => { if (Math.hypot(z.x - p.pos.x, z.z - p.pos.z) < 160) at[i] += 0.7; }); }
      for (const p of L) { const D = p.pilot; if (D.aa) { const z = this.zones.map((z, i) => [Math.hypot(z.x - p.pos.x, z.z - p.pos.z) + (z.own === team ? -400 : 0), z]).sort((a, b) => a[0] - b[0])[0][1], s = team ? -1 : 1; D.goal = { x: z.x, z: z.z + s * 90, r: 45, name: z.k + team, fx: 0, fz: -s }; continue; }
        let best = 0, top = -1e9; this.zones.forEach((z, i) => { const d = Math.hypot(z.x - p.pos.x, z.z - p.pos.z), mine = z.own === team, s = (mine ? z.in[1 - team] ? 2.2 : 0.2 : 1.9) - d / 520 - at[i] * 0.75 + (D.zone === i ? 0.7 : 0) + (p.job === 'light' && !mine ? 0.4 : 0); if (s > top) { top = s; best = i; } }); at[best]++; D.zone = best; const z = this.zones[best], a = p.id * 2.4, k = 0.30 + (p.id % 3) * 0.16; D.goal = { x: z.x + Math.cos(a) * z.r * k, z: z.z + Math.sin(a) * z.r * k, r: z.r * 0.75, name: z.k, fx: (team ? 1 : -1) * 0.2, fz: team ? 1 : -1 }; }
    }
  }
  // can somebody on side `team` see q? A few pairs are looked at in every step
  watch() {
    const w = this.w, U = w.units, n = U.length; for (let k = 0; k < 3; k++) { this.pair = (this.pair + 1) % (n * n); const p = U[Math.floor(this.pair / n)], q = U[this.pair % n]; if (p.team === q.team || !p.alive || !q.alive || p.gone || q.gone) continue; const d = p.pos.distanceTo(q.pos), low = q.kind === 'heli', far = p.K.air ? (low ? 3600 : q.K.air ? 9000 : 2300) : low ? (p.spec.stream ? 3000 : 1700) : q.K.air ? 4200 : 1150; if (d > far) continue; const loud = q.lastFire !== undefined && w.t - q.lastFire < 2.5; if (q.K.air && !low || (p.K.air ? w.clear(p.pos, _f1.copy(q.pos).setY(q.pos.y + 1)) : d < 60 || w.sees(_f1.copy(p.pos).setY(p.pos.y + 1.5), _f2.copy(q.pos).setY(q.pos.y + 0.7))) && (d < 700 || loud || q.V > 2 || p.K.air || this.r() < 0.4)) q.seenT = w.t; }
    for (const q of U) q.seenBy = q.spec.camp || q.seenT !== undefined && w.t - q.seenT < 3.2 || !!w.marked(q, 1 - q.team);
  }
  step(dt) {
    this.t += dt; if (this.over) { this.overT += dt; return; } this.left -= dt; this.watch(); if ((this.tellT -= dt) <= 0) { this.tellT = 3.5; this.plan(); } if (this.mis) this.mis.step(dt); else this.hold(dt); this.waiting(dt); this.edge();
    if (this.mis) { const v = this.mis.verdict(); if (v !== null) this.end(v); return; } if (this.tickets[0] <= 0 || this.tickets[1] <= 0 || this.left <= 0) { const [a, b] = this.tickets; this.end(Math.abs(a - b) < 0.01 ? 2 : a > b ? 0 : 1); }
  }
  // how many of each side are in every zone
  count() { for (const z of this.zones) { const n = z.in; n[0] = n[1] = 0; for (const p of this.w.units) if (p.alive && !p.gone && p.K.ground && !(p.safeT > 0) && (p.pos.x - z.x) ** 2 + (p.pos.z - z.z) ** 2 < z.r * z.r) n[p.team]++; z.hot = n[0] > 0 && n[1] > 0; } }
  // the zones, and what they cost
  hold(dt) {
    const w = this.w; this.count(); for (const z of this.zones) { const n = z.in, was = z.own; if (!z.hot && n[0] + n[1]) { const t = n[0] ? 0 : 1, s = t ? -1 : 1, v = (0.05 + 0.028 * (Math.min(4, n[t]) - 1)) * dt; z.v = clamp(z.v + s * v, -1, 1); if (z.own >= 0 && Math.sign(z.v) !== (z.own ? -1 : 1)) { z.own = -1; w.emit('zone', { z, to: -1, was, by: t }); } if (Math.abs(z.v) >= 1 && z.own !== t) { z.own = t; w.emit('zone', { z, to: t, was, by: t }); for (const p of w.units) if (p.alive && p.team === t && p.K.ground && Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r) p.caps = (p.caps || 0) + 1; } } else if (!z.hot) { const to = z.own < 0 ? 0 : z.own ? -1 : 1; z.v += clamp(to - z.v, -0.03 * dt, 0.03 * dt); } }
    const own = [0, 1].map(t => this.zones.filter(z => z.own === t).length), d = own[0] - own[1]; if (d) this.tickets[d > 0 ? 1 : 0] -= Math.abs(d) * this.tickets0 / 330 * dt;
  }
  // the ones waiting to come back
  waiting(dt) { this.hangar = Math.max(0, this.hangar - dt); for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t > 0 || q.p === this.me && !q.go) continue; this.queue.splice(i, 1); this.back(q.p, q.go || this.next(q.p)); } }
  // nobody drives off the edge of the field
  edge() { const w = this.w; for (const p of w.units) if (p.K.ground && p.alive && !p.remote) { const x = clamp(p.pos.x, w.cx - w.R0, w.cx + w.R0), z = clamp(p.pos.z, w.cz - w.R0, w.cz + w.R0); if (x !== p.pos.x) { p.pos.x = x; p.vel.x *= 0.5; } if (z !== p.pos.z) { p.pos.z = z; p.vel.z *= 0.5; } } }
  // what a computer's crew comes back in: mostly the same job
  next(p) { return pick(CARS[p.team][p.job], this.r); }
  // you picked something: back as soon as the wait is over
  choose(id, kit) { const q = this.queue.find(q => q.p === this.me); if (q) { q.go = id; q.t = Math.max(q.t, this.ready(id)); } this.kit = kit || null; this.picking = false; }
  end(winner) { if (this.over) return; this.over = { winner }; this.overT = 0; this.tickets = this.tickets.map(v => Math.max(0, v)); this.w.emit('over', { winner }); }
  event(e) {
    if (e.t === 'fire') e.p.lastFire = this.w.t; else if (e.t === 'gunOn') e.p.lastFire = this.w.t; if (e.t !== 'kill' || this.over) return; const p = e.p, me = p === this.me; this.score[p.team ? 0 : 1]++; const T = this.again(p); if (this.mis) { const t = this.mis.lost(p, e.by, true); if (t !== null) this.queue.push({ p, t }); } else { this.tickets[p.team] -= COST[p.job] || 8; this.queue.push({ p, t: T }); } if (me) this.picking = true;
  }
  // what you can come back in: your side's tanks and helicopters, and the jet you picked on the base
  picks() { const C = CARS[this.me.team], j = this.o.jet && JETS[this.o.jet] ? this.o.jet : C.jet[0]; return [...C.tank, ...C.light, ...C.aa, ...C.heli, j]; }
  // seconds until you can have this one
  ready(id) { return SPECS[id].kind === 'jet' ? this.hangar : 0; }
  // somebody lost what he sat in: when does he come back?
  again(p) { if (p === this.me && p.kind === 'jet') this.hangar = NEXT_JET; return p === this.me ? 5 : p.kind === 'jet' ? NEXT_JET * 0.6 + this.r() * 8 : 8 + this.r() * 5; }
  wait() { const q = this.queue.find(q => q.p === this.me); return q ? Math.max(0, q.t) : 0; }
  scoreline() { return { teams: [{ name: 'Alley Cats', n: Math.ceil(this.tickets[0]) }, { name: 'Hounds', n: Math.ceil(this.tickets[1]) }], goal: this.tickets0, time: '', front: true }; }
  order() { return null; }
  table() { return this.w.units.filter(p => !p.spec.camp && !(this.mis && this.mis.idle(p))).map(p => ({ p, name: p.name, team: p.team, spec: p.spec.n, kills: p.kills, assists: p.assists, deaths: p.deaths, caps: p.caps || 0, dmg: Math.round(p.hurtDone), me: p === this.me, pts: p.kills * 100 + p.assists * 40 + (p.caps || 0) * 60 + Math.round(p.hurtDone * 0.3) })).sort((a, b) => b.pts - a.pts); }
}
const _f1 = v3(), _f2 = v3();
