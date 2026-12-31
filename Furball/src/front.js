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
const CMDS = ['free', 'follow', 'hold', 'z0', 'z1', 'z2', 'z3'];
const DRAIN = 500;      // holding one zone more than they do costs them all their tickets in so many seconds
const COST = { tank: 12, light: 9, aa: 9, heli: 9, jet: 10 };
// a jet that is lost isn't replaced at once: after so many seconds you can take the next one. (Until then there are tanks and helicopters)
const NEXT_JET = 40;
// practice: what stands about to shoot at, and what you can sit in (everything, from both sides)
const TARGETS = ['rottweiler', 'dachshund', 'pointer', 'munchkin', 'rottweiler', 'manul'], anything = jet => [0, 1].flatMap(t => CARS[t].tank).concat(...['light', 'aa', 'heli'].map(k => [...CARS[0][k], ...CARS[1][k]]), JETS[jet] ? jet : 'ocelot');
// is this a fight over a battlefield (alone, or with friends)?
const onLand = o => !!o && (o.mode === 'front' || o.mode === 'net' && o.what === 'ground');
const jobOf = id => { const s = SPECS[id]; return s.camp ? 'camp' : s.kind === 'jet' ? 'jet' : s.kind === 'heli' ? 'heli' : s.stream ? 'aa' : s.mass < 30 ? 'light' : 'tank'; };

class Front {
  constructor(o) { this.o = o; this.mode = 'front'; this.L = LEVELS[o.level] || LEVELS.normal; this.T = FRONTS[o.length] || FRONTS.normal; this.tickets0 = this.T.tickets; this.tickets = [this.tickets0, this.tickets0]; this.full = this.tickets.slice(); this.left = this.T.min * 60; this.queue = []; this.over = null; this.t = 0; this.r = rng(o.seed || Date.now()); this.zones = []; this.tellT = 0; this.sayT = 0; this.pair = 0; this.score = [0, 0]; this.orders = [null, null]; this.picking = false; this.front = o.seat === 'front'; this.hangar = 0; this.mis = isMission(o) ? new Mission(this) : null; this.free = isFree(o); if (this.free) { this.left = 1e9; this.orders = null; } }
  // the battlefield and its zones, with nobody there yet
  land() {
    const o = this.o, L = this.L, F = FIELD, w = this.w = new World({ ground: groundAt, cloudy: typeof Clouds === 'object' ? (a, b) => Clouds.between(a, b) : null, seed: Math.floor(this.r() * 1e6), sun: sunFor(o.time), cx: F.cx, cz: F.cz, radius: 6500, ceil: 5200, field: F, slick: GRIP[o.map] }); w.deep = (x, z) => Math.max(0, -F.at(x, z)); w.R0 = 1105; w.real = !!o.real; w.bases = [1, -1].map(s => ({ x: F.cx, z: F.cz + s * 1700, s }));      // (behind this line jets get new weapons)
    this.zones = this.free ? [] : F.zones.map(z => ({ ...z, own: -1, v: 0, hot: false, in: [0, 0] })); w.maxOnHuman = L.onYou; w.maxMslHuman = L.msl; w.missGap = L.missGap; w.humanPull = 0.4; return w;
  }
  build() {
    const o = this.o, L = this.L, w = this.land(), r = this.r, vary = s => clamp(s + (r() - 0.5) * 0.2, 0.05, 1), names = [[...CATS].sort(() => r() - 0.5), [...DOGS].sort(() => r() - 0.5)], used = [0, 0];
    const me = this.me = w.add(new Unit(o.car, o.team || 0, pilotName())); me.human = true; me.no = 7; me.paint = o.paint; me.kit = o.kit; me.assist = settings.assist && !o.real ? 1.9 * DEG : 0; me.job = jobOf(o.car); const n = o.n || 5; this.seats = [];
    if (this.free) TARGETS.forEach((id, i) => { const p = w.add(new Unit(id, 1, 'Target ' + (i + 1))); p.job = jobOf(id); p.no = 40 + i * 3; p.paint = 'hounds'; p.target = i + 1; });
    if (this.mis || this.free) me.team = 0; for (const team of this.free ? [] : this.mis ? [0] : [0, 1]) { const crew = CREWS.slice(0, n), own = team === me.team; if (own) { const i = crew.indexOf(me.job); crew.splice(i < 0 ? crew.length - 1 : i, 1); } crew.forEach((job, i) => { const id = pick(CARS[team][job], r), p = w.add(new Unit(id, team, names[team][used[team]++ % names[team].length])); p.job = job; p.no = (team ? 40 : 10) + i * 3; p.skill = vary(own ? L.mate : L.foe); p.paint = team ? 'hounds' : 'alley'; if (!own) p.hits_ = L.dmg; }); }
    if (this.mis) { FOES[this.mis.k].forEach((id, i) => { const p = w.add(new Unit(id, 1, names[1][i % names[1].length])); p.job = jobOf(id); p.no = 40 + i * 3; p.skill = vary(L.foe); p.paint = 'hounds'; p.hits_ = L.dmg; }); this.mis.ready(n); }
    for (const p of w.units) if (p !== me) { this.outfit(p); this.crew(p); } this.sit(me);
    const k = [0, 0]; for (const p of w.units) this.place(p, k[p.team]++, true); this.plan(); return w;
  }
  /* Where I sit in a helicopter: in the back, flying it, or in front with the gun and the guided missiles (this.front). A computer flies then */
  sit(p) {
    const w = this.w; if (this.front && p.kind === 'heli') { if (!p.mate || p.mate.unit !== p) w.board(p, p, true); if (!p.pilot) new HeliPilot(p, w, 0.8, { seed: 5 }); } else if (p.mate && p.mate.unit === p) { w.alight(p); p.pilot = null; }
  }
  // somebody to work it: the computer's driver or pilot for what it is
  crew(p) { if (p.human || this.free) return; p.pilot = null; if (p.spec.camp) { if (p.spec.wheeled) new Trucker(p, this.w, this.mis); } else if (p.K.ground) new Driver(p, this.w, p.skill, { seed: p.id }); else if (p.kind === 'heli') new HeliPilot(p, this.w, p.skill, { seed: p.id }); else { new Pilot(p, this.w, p.skill, { seed: p.id }); p.pilot.home = this; p.pilot.fighter = p.kit === 'air'; } }
  /* What a computer takes along: a jet to fight the other side's aircraft when nobody else does, otherwise something for the ground; helicopters mostly
     both kinds of weapon, or nothing but guided missiles. (Jets seldom take those: tanks are the helicopters' job) */
  outfit(p) {
    const S = p.spec.sets, r = this.r; if (!S || p.human) return; const w = this.w, air = t => w.units.filter(q => q !== p && q.team === t && q.K.air && (t !== p.team || q.kind === 'jet' && q.kit === 'air')).length, L = Object.keys(S).filter(k => k !== 'air');
    const M = L.filter(k => k !== 'agm'); p.kit = p.kind === 'heli' ? (r() < 0.45 ? 'mix' : r() < 0.9 ? 'hunt' : 'rkt') : air(1 - p.team) && r() < (air(p.team) ? 0.1 : 0.42) ? 'air' : r() < 0.25 || !M.length ? 'agm' : pick(M, r);
  }
  // the best of your side's places to start from: far from the enemy, nobody standing there
  place(p, i, first) {
    if (this.mis && this.mis.place(p, i, first)) return; const w = this.w, F = FIELD, r = this.r; if (p.kind === 'heli') { // over its own side's edge of the field, already in the air
      const s = this.side(p), x = F.cx + (r() - 0.5) * 1100 + this.apart(p) * 40, z = F.cz + s * (1060 + r() * 120), y = groundAt(x, z) + p.spec.legs + 26; p.reset(); p.place(v3(x, y, z), v3((F.cx - x) * 0.3, 0, F.cz - z).normalize(), first ? 0 : 20); p.gone = false; p.safeT = first ? 0 : 4; if (p.pilot) p.pilot.fresh(); if (p === this.me && this.onMe) this.onMe(p, first); return; }
    if (!p.K.ground) { const s = this.side(p), a = (r() - 0.5) * 1.3 + this.apart(p) * 0.12, d = first ? 3600 : 4600, x = F.cx + Math.sin(a) * d, z = F.cz + s * Math.cos(a) * d, y = Math.max(1500 + r() * 500, groundAt(x, z) + 900); p.reset(); p.place(v3(x, y, z), v3(F.cx - x, 0, F.cz - z).normalize(), 235); p.V = 235; p.safeT = first ? 0 : 3; p.gone = false; if (p.pilot) p.pilot.fresh(); if (p === this.me && this.onMe) this.onMe(p, first); return; }
    const S = p.target ? [this.stand(p)] : this.free ? [...F.spawns[0], ...F.spawns[1]] : this.mis && !p.team ? this.mis.starts() : F.spawns[p.team]; let best = null, top = -1e9; S.forEach((q, j) => { let near = 1e9, full = 0; for (const u of w.units) { if (u === p || !u.alive || u.gone || u.K.air) continue; const d = Math.hypot(u.pos.x - q.x, u.pos.z - q.z); if (u.team !== p.team) near = Math.min(near, d); else if (d < 34) full++; } const s = Math.min(near, 500) / 100 - full * 0.8 + (this.free ? j === (p.slot || 0) % S.length ? 3 : 0 : first ? -Math.abs(j - i % 3) * 3 : r() * 1.6); if (s > top) { top = s; best = q; } });
    const s = this.free ? best.z > F.cz ? -1 : 1 : p.team ? 1 : -1; let x = best.x, z = best.z; for (let k = 0; k < 24; k++) { const col = k % 4, row = Math.floor(k / 4), X = best.x + (col - 1.5) * 9 + (row & 1) * 3, Z = best.z - s * row * 11; let ok = groundAt(X, Z) > 0.05; for (const u of w.units) if (u !== p && u.K.ground && !u.gone && Math.hypot(u.pos.x - X, u.pos.z - Z) < 8.5) ok = false; if (ok) F.near(X, Z, 6, o => { if (o.t !== 'tree' && o.t !== 'bale' && F.off(o, X, Z) < 3.6 || o.t === 'tree' && Math.hypot(o.x - X, o.z - Z) < 4) ok = false; }); if (ok) { x = X; z = Z; break; } }
    p.reset(); p.place(v3(x, groundAt(x, z) + 1.2, z), v3((F.cx - x) / 1000, 0, s).normalize(), 0); p.gone = false; p.safeT = first ? 0 : 5; if (p.pilot) p.pilot.fresh(); if (p === this.me && this.onMe) this.onMe(p, first);
  }
  // which edge of the field it comes from: 1 the Cats', -1 the Hounds'
  side(p) { return this.free ? (p.slot || 0) & 1 ? -1 : 1 : p.team ? -1 : 1; }
  // (friends throw the same dice at the start: this keeps them from all beginning in one place)
  apart(p) { return this.free ? (p.slot || 0) % 5 - 2 : 0; }
  // where an empty tank stands: round one of the zones
  stand(p) { const n = p.target - 1, z = FIELD.zones[n % FIELD.zones.length], a = 0.9 + n * 2.1, d = z.r * 0.7 + 25 * (n % 3); return { x: z.x + Math.cos(a) * d, z: z.z + Math.sin(a) * d }; }
  // in practice: out of this one, and into something else
  another() { const p = this.me; if (!p.alive || p.gone || this.queue.some(q => q.p === p)) return; p.alive = false; p.gone = true; p.wreck = null; this.queue.push({ p, t: 0 }); this.picking = true; Game.eject(); }
  // come back in vehicle id
  back(p, id) { const w = this.w; if (p.wreck) { if (p.K.ground) w.leave(p); else w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone() }); p.wreck = null; } const other = p.spec.id !== id; if (other) { p.become(id); p.job = jobOf(id); } if (p === this.me && this.kit) p.kit = this.kit; this.outfit(p); if (!p.human && (other || p.kind === 'jet')) this.crew(p); if (p === this.me) this.sit(p); this.place(p, 0, false); w.emit('back', { p, other }); if (p === this.me) this.picking = false; }

  /* ---- orders ---- What somebody told the computers on their side to do: 'z0'... go to a zone (in a mission: for a truck or a building), 'follow' come with
     me, 'hold' keep what we have, 'free' decide for yourselves. A zone order is done when the zone is theirs and quiet. */
  command(k, by = this.me) {
    if (!this.orders) return;
    const n = /^z\d$/.test(k) ? +k[1] : -1; if (!CMDS.includes(k) || n >= this.zones.length) return; const L = this.w.units.filter(p => p.team === by.team && !p.human && p.alive && !p.gone && !p.spec.camp), d = p => p.pos.distanceTo(by.pos) + (p.K.air ? 4000 : 0); this.orders[by.team] = k === 'free' ? null : { k, z: n, by, quiet: 0 }; this.tellT = 0;
    this.w.emit('order', { k, by, z: n, p: L.sort((a, b) => d(a) - d(b))[0] || null });
  }
  obey(team, dt) { const O = this.orders[team]; if (!O) return; if (!this.w.units.includes(O.by)) { this.orders[team] = null; return; } if (O.z < 0) return; if (this.mis) { if (this.mis.base && !(this.mis.forts[O.z] && this.mis.forts[O.z].alive)) this.orders[team] = null; return; } const z = this.zones[O.z]; if (z.own === team && !z.hot && !this.w.units.some(q => q.alive && !q.gone && q.team !== team && q.K.ground && q.seenBy && Math.hypot(q.pos.x - z.x, q.pos.z - z.z) < 260)) O.quiet += dt; else O.quiet = 0; if (O.quiet > 12) { this.orders[team] = null; this.w.emit('order', { k: 'done', by: O.by, z: O.z, p: null }); } }
  // a place behind and beside the one it follows, the i-th of them. Far away it takes the way everybody takes to get there
  behind(p, O, i) { const l = O.by, a = Math.atan2(l.f.x, -l.f.z), side = (i & 1 ? 1 : -1) * (24 + (i >> 1) * 20), back = 26 + (i >> 1) * 20, x = l.pos.x - Math.sin(a) * back + Math.cos(a) * side, z = l.pos.z + Math.cos(a) * back + Math.sin(a) * side; p.pilot.goal = { x, z, r: 15, name: `L${Math.round(l.pos.x / 60)},${Math.round(l.pos.z / 60)}`, via: { x: l.pos.x, z: l.pos.z }, fx: l.f.x, fz: l.f.z }; }
  // what the pilots on a side look after: the place they were sent to, or whoever they follow
  care(team) {
    const O = this.orders[team], at = !O ? null : O.z >= 0 ? this.zones[O.z] : O.k === 'follow' ? O.by.pos : null; for (const p of this.w.units) { const D = p.pilot; if (!D || p.team !== team || !p.K.air) continue; D.care = at; if (p.kind === 'jet') { const f = O && O.k === 'follow' && O.by.kind === 'jet'; if (f) { D.lead = O.by; D.order = 'form'; D.slot = p.id % 4; } else if (D.lead && D.order === 'form') { D.lead = null; D.order = 'free'; } } }
  }

  // ---- who goes where ----
  plan() {
    if (this.free) return; this.care(0); this.care(1); if (this.mis) { this.mis.plan(); return; } for (const team of [0, 1]) this.send(team);
  }
  /* Where everybody on a side drives. First which zone: one that isn't ours wants company, a quiet one of ours wants nobody, one of ours with the enemy near it
     wants help; how far it is and how many go there already counts too. Then what to do there: some drive in and take it, coming from different sides, the
     others stand where they can see it and shoot (FIELD.posts). Anti-aircraft tanks stay behind the ones they look after. */
  send(team) {
    const w = this.w, O = this.orders[team], lead = O && O.k === 'follow' && O.by.alive && O.by.K.ground ? O.by : null, side = team ? -1 : 1, Z = this.zones, mine = w.units.filter(p => p.team === team && p.alive && !p.gone && p.K.ground), L = mine.filter(p => p.pilot && !p.pilot.aa), known = w.units.filter(q => q.team !== team && q.alive && !q.gone && q.K.ground && q.seenT !== undefined && w.t - q.seenT < 14);
    if (lead) { mine.filter(p => p.pilot).forEach((p, i) => this.behind(p, O, i)); return; } const foes = Z.map(z => known.filter(q => Math.hypot(q.pos.x - z.x, q.pos.z - z.z) < 330).length), at = Z.map(z => mine.filter(p => !p.pilot && Math.hypot(z.x - p.pos.x, z.z - p.pos.z) < 160).length * 0.7);
    const want = Z.map((z, i) => (z.own === team ? z.in[1 - team] || foes[i] ? 1.7 + Math.min(3, foes[i]) * 0.25 : -0.9 : 1.6 + (z.own === 1 - team ? 0.2 : 0)) + (O ? O.z === i ? 8 : O.k === 'hold' && z.own === team ? 3 : 0 : 0)), crew = Z.map(() => []);
    for (const p of L.sort((a, b) => a.id - b.id)) { const D = p.pilot; let best = 0, top = -1e9; Z.forEach((z, i) => { const s = want[i] - Math.hypot(z.x - p.pos.x, z.z - p.pos.z) / 620 - at[i] * 0.6 + (D.zone === i ? 0.45 : 0); if (s > top) { top = s; best = i; } }); at[best]++; if (D.zone !== best) { D.zone = best; D.role = null; D.post = null; D.near = false; } crew[best].push(p); }
    Z.forEach((z, i) => {
      const C = crew[i], quiet = z.own === team && !z.in[1 - team], posts = FIELD.posts && FIELD.posts[i][team] || [], far = p => Math.hypot(p.pos.x - z.x, p.pos.z - z.z);
      // one drives in for every one that covers it; light ones first, but whoever is in there already stays. Nobody has to sit in a zone that is ours
      const need = quiet ? 0 : Math.max(1, Math.ceil(C.length * (foes[i] ? 0.5 : 0.7))), rank = p => (far(p) < z.r * 1.3 ? -9 : 0) + (p.pilot.role === 'take' ? -1.5 : 0) + (p.job === 'light' ? -1 : 0) + far(p) / 400; let taken = 0; for (const p of [...C].sort((a, b) => rank(a) - rank(b))) {
        const D = p.pilot, role = taken < need || !posts.length ? 'take' : 'cover'; taken++; if (D.role !== role) { D.role = role; D.near = false; D.post = null; }
        if (role === 'cover') { if (!D.post) { let top = -1e9; for (const q of posts) { if (mine.some(m => m !== p && (m.pilot && m.pilot.post === q || Math.hypot(m.pos.x - q.x, m.pos.z - q.z) < 26))) continue; const s = q.s - Math.hypot(q.x - p.pos.x, q.z - p.pos.z) / 260 + D.r() * 0.5; if (s > top) { top = s; D.post = q; } } } const q = D.post; if (q) { D.goal = { x: q.x, z: q.z, r: 9, name: `P${i}${team}${posts.indexOf(q)}`, fx: q.fx, fz: q.fz, post: q }; continue; } }
        // from the side: first to a place beside the straight way, then in
        const lane = (p.id % 3 - 1), a = p.id * 2.4, k = 0.30 + (p.id % 3) * 0.17, d = far(p); if (d < 150) D.near = true; const wx = clamp(z.x + lane * 175, FIELD.cx - 900, FIELD.cx + 900), wz = z.z + side * 165; if (lane && !D.near && Math.hypot(wx - p.pos.x, wz - p.pos.z) < 60) D.near = true;
        D.goal = lane && !D.near && (p.pos.z - z.z) * side > 120 ? { x: wx, z: wz, r: 40, name: `W${i}${team}${lane}!`, fx: -lane * 0.7, fz: -side, pass: true } : { x: z.x + Math.cos(a) * z.r * k, z: z.z + Math.sin(a) * z.r * k, r: z.r * 0.75, name: z.k + (lane ? '!' : ''), fx: side * -0.2, fz: -side };
      }
    });
    // the ones with guns against aircraft: behind their own, where most of them are
    for (const p of mine) { const D = p.pilot; if (!D || !D.aa) continue; let best = Z[1], top = -1e9; Z.forEach((z, i) => { const s = crew[i].length * 0.6 + (O && O.z === i ? 5 : 0) - Math.hypot(z.x - p.pos.x, z.z - p.pos.z) / 500 + (D.guard === i ? 0.7 : 0); if (s > top) { top = s; best = z; D.guard = i; } }); D.goal = { x: best.x + (p.id % 2 ? 60 : -60), z: best.z + side * (best.own === team ? 150 : 270), r: 40, name: `G${D.guard}${team}${p.id % 2}${best.own === team ? 'n' : 'f'}`, fx: 0, fz: -side }; }
  }
  // can somebody on side `team` see q? A few pairs are looked at in every step
  watch() {
    const w = this.w, U = w.units, n = U.length; for (let k = 0; k < 3; k++) { this.pair = (this.pair + 1) % (n * n); const p = U[Math.floor(this.pair / n)], q = U[this.pair % n]; if (p.team === q.team || !p.alive || !q.alive || p.gone || q.gone) continue; const d = p.pos.distanceTo(q.pos), low = q.kind === 'heli', far = p.K.air ? (low ? 3600 : q.K.air ? 9000 : 2300) : low ? (p.spec.stream ? 3000 : 1700) : q.K.air ? 4200 : 1150; if (d > far) continue; const loud = q.lastFire !== undefined && w.t - q.lastFire < 2.5; if (q.K.air && !low || (p.K.air ? w.clear(p.pos, _f1.copy(q.pos).setY(q.pos.y + 1)) : d < 60 || w.sees(_f1.copy(p.pos).setY(p.pos.y + 1.5), _f2.copy(q.pos).setY(q.pos.y + 0.7))) && (d < 700 || loud || q.V > 2 || p.K.air || this.r() < 0.4)) q.seenT = w.t; }
    for (const q of U) q.seenBy = q.spec.camp || !!q.target || q.seenT !== undefined && w.t - q.seenT < 3.2 || !!w.marked(q, 1 - q.team);
  }
  step(dt) {
    this.t += dt; FIELD.quota = 1; if (this.over) { this.overT += dt; return; } if (this.free) { this.watch(); this.waiting(dt); this.edge(); return; } this.left -= dt; this.watch(); if ((this.tellT -= dt) <= 0) { this.tellT = this.orders.some(o => o && o.k === 'follow') ? 0.8 : 3.5; this.plan(); } this.obey(0, dt); this.obey(1, dt); if (this.mis) this.mis.step(dt); else this.hold(dt); this.waiting(dt); this.edge();
    if (this.mis) { const v = this.mis.verdict(); if (v !== null) this.end(v); return; } if (this.tickets[0] <= 0 || this.tickets[1] <= 0 || this.left <= 0) { const [a, b] = this.tickets; this.end(Math.abs(a - b) < 0.01 ? 2 : a > b ? 0 : 1); }
  }
  // how many of each side are in every zone
  count() { for (const z of this.zones) { const n = z.in; n[0] = n[1] = 0; for (const p of this.w.units) if (p.alive && !p.gone && p.K.ground && !(p.safeT > 0) && (p.pos.x - z.x) ** 2 + (p.pos.z - z.z) ** 2 < z.r * z.r) n[p.team]++; z.hot = n[0] > 0 && n[1] > 0; } }
  // the zones, and what they cost
  hold(dt) {
    const w = this.w; this.count(); for (const z of this.zones) { const n = z.in, was = z.own; if (!z.hot && n[0] + n[1]) { const t = n[0] ? 0 : 1, s = t ? -1 : 1, v = (0.05 + 0.028 * (Math.min(4, n[t]) - 1)) * dt; z.v = clamp(z.v + s * v, -1, 1); if (z.own >= 0 && Math.sign(z.v) !== (z.own ? -1 : 1)) { z.own = -1; w.emit('zone', { z, to: -1, was, by: t }); } if (Math.abs(z.v) >= 1 && z.own !== t) { z.own = t; w.emit('zone', { z, to: t, was, by: t }); for (const p of w.units) if (p.alive && p.team === t && p.K.ground && Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r) p.caps = (p.caps || 0) + 1; } } else if (!z.hot) { const to = z.own < 0 ? 0 : z.own ? -1 : 1; z.v += clamp(to - z.v, -0.03 * dt, 0.03 * dt); } }
    const own = [0, 1].map(t => this.zones.filter(z => z.own === t).length), d = own[0] - own[1]; if (d) this.tickets[d > 0 ? 1 : 0] -= Math.abs(d) * this.tickets0 / DRAIN * dt;
  }
  // the ones waiting to come back
  waiting(dt) { this.hangar = Math.max(0, this.hangar - dt); for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t > 0 || q.p === this.me && !q.go) continue; this.queue.splice(i, 1); this.back(q.p, q.go || this.next(q.p)); } }
  // nobody drives off the edge of the field
  edge() { const w = this.w; for (const p of w.units) if (p.K.ground && p.alive && !p.remote) { const x = clamp(p.pos.x, w.cx - w.R0, w.cx + w.R0), z = clamp(p.pos.z, w.cz - w.R0, w.cz + w.R0); if (x !== p.pos.x) { p.pos.x = x; p.vel.x *= 0.5; } if (z !== p.pos.z) { p.pos.z = z; p.vel.z *= 0.5; } } }
  // what a computer's crew comes back in: mostly the same job
  next(p) { return p.target ? p.spec.id : pick(CARS[p.team][p.job], this.r); }
  // you picked something: back as soon as the wait is over. front: the front seat of it
  choose(id, kit, front) { const q = this.queue.find(q => q.p === this.me); if (q) { q.go = id; q.t = Math.max(q.t, this.ready(id)); } this.kit = kit || null; this.front = !!front; this.picking = false; }
  end(winner) { if (this.over) return; this.over = { winner }; this.overT = 0; this.tickets = this.tickets.map(v => Math.max(0, v)); this.w.emit('over', { winner }); }
  event(e) {
    if (e.t === 'fire') e.p.lastFire = this.w.t; else if (e.t === 'gunOn') e.p.lastFire = this.w.t; if (e.t !== 'kill' || this.over) return; const p = e.p, me = p === this.me; this.score[p.team ? 0 : 1]++; const T = this.again(p); if (this.mis) { const t = this.mis.lost(p, e.by, true); if (t !== null) this.queue.push({ p, t }); } else { this.tickets[p.team] -= COST[p.job] || 8; this.queue.push({ p, t: T }); } if (me) this.picking = true;
  }
  // what you can come back in: your side's tanks and helicopters, and the jet you picked on the base
  picks() { if (this.free) return anything(this.o.jet); const C = CARS[this.me.team], j = this.o.jet && JETS[this.o.jet] ? this.o.jet : C.jet[0]; return [...C.tank, ...C.light, ...C.aa, ...C.heli, j]; }
  // seconds until you can have this one
  ready(id) { return this.free ? 0 : SPECS[id].kind === 'jet' ? this.hangar : 0; }
  // somebody lost what he sat in: when does he come back?
  again(p) { if (p === this.me && p.kind === 'jet') this.hangar = NEXT_JET; return this.free ? p === this.me ? 2 : 12 : p === this.me ? 5 : p.kind === 'jet' ? NEXT_JET * 0.6 + this.r() * 8 : 8 + this.r() * 5; }
  wait() { const q = this.queue.find(q => q.p === this.me); return q ? Math.max(0, q.t) : 0; }
  scoreline() { if (this.free) return { text: tallyOf(this.table(), 'Practice'), front: true }; return { teams: [{ name: 'Alley Cats', n: Math.ceil(this.tickets[0]) }, { name: 'Hounds', n: Math.ceil(this.tickets[1]) }], goal: this.tickets0, time: '', front: true }; }
  order() { return null; }
  table() { return this.w.units.filter(p => !p.spec.camp && !p.target && !(this.mis && this.mis.idle(p))).map(p => ({ p, name: p.name, team: p.team, spec: p.spec.n, kills: p.kills, assists: p.assists, deaths: p.deaths, caps: p.caps || 0, dmg: Math.round(p.hurtDone), me: p === this.me, pts: p.kills * 100 + p.assists * 40 + (p.caps || 0) * 60 + Math.round(p.hurtDone * 0.3) })).sort((a, b) => b.pts - a.pts); }
}
const _f1 = v3(), _f2 = v3();
