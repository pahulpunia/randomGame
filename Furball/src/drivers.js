/* The computer's tank crews. think() runs five times a second: who can I see, who do I shoot at and where, where do I drive; step() does it.
   They see with their own eyes (hills, houses, woods and smoke hide you from them), need a moment to notice you, and their aim settles the longer they
   look at you. skill 0..1 sets all of that. goal: { x, z, name } is where the battle (front.js) sends them; they follow FIELD.flow there.
   Trucks and buildings (camp.js) are what the people have come for: the computers leave them alone unless they are close by, or somebody marks one. */
'use strict';
const _d1 = v3(), _d2 = v3(), _d3 = v3(), _d4 = v3(), _d5 = v3(), _way = { x: 0, z: 0 };
const WHY = ['', 'our shells bounce off it', 'it keeps our aircraft away', 'it holds the zone', 'it has knocked out several of us'];      // what a computer crew marks something for
class Driver {
  constructor(p, world, skill = 0.5, o = {}) { this.p = p; this.w = world; this.r = rng(p.id * 6151 + (o.seed || 1)); this.setSkill(skill); this.goal = null; this.aa = !!p.spec.stream; this.spray = lerp(2.4, 1, skill); p.pilot = this; this.fresh(); }
  setSkill(s) { this.skill = s; this.react = lerp(1.7, 0.45, s); this.err0 = lerp(0.020, 0.005, s); this.err1 = lerp(0.0042, 0.0007, s); this.settle = lerp(2.6, 0.9, s); this.far = lerp(520, 900, s); this.smart = s > 0.42; this.sure = false; }
  fresh() { this.tick = this.r() * 0.2; this.know = new Map(); this.look = 0; this.on = 0; this.err = v3(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5); this.errT = 0; this.stuck = 0; this.back = 0; this.backTurn = 1; this.spot = null; this.hide = 0; this.hold = 0; this.angle = (this.r() < 0.5 ? -1 : 1) * lerp(0.1, 0.5, this.r()); this.lastShot = -9; this.los = false; this.go = 0; this.turn = 0; this.want = null; this.turning = false; this.wait = 0; this.halt = 0; this.side = (this.r() < 0.5 ? -1 : 1) * lerp(1.2, 4.6, this.r()); this.zone = this.role = this.post = this.guard = this.there = null; this.near = false; }

  eyes(o) { return o.copy(this.p.pos).addScaledVector(this.p.u, this.p.spec.size[2] - 0.9); }
  // which of a tank's places can I get a shell through? Tries a few and takes the weakest one I can see
  weak(q, G) {
    if (q.kind !== 'tank') return null; const T = q.spec, A = Armour.of(T.id), tk = q.tk; if (T.box) { const m = A.mods.find(m => ENDS.has(m.k)); this.pierces = true; return [0, 1, 2].map(i => (m.lo[i] + m.hi[i]) / 2); } const g = T.cg, U = T.turret, pts = [[0, T.side[0][1] + 0.42 - g, 0, HULL], [0, T.split - g - 0.1, 0, HULL], [T.tub * 0.5, 0.9 - g, 0.6, HULL], [-T.tub * 0.5, 0.9 - g, -0.8, HULL], [0, (U.at[1] + U.at[2]) / 2 - g, 0, TOWER], [0.7, (U.at[1] + U.at[2]) / 2 - g, -0.3, TOWER], [-0.7, (U.at[1] + U.at[2]) / 2 - g, 0.4, TOWER], [0, T.gun.at[1] - g - 0.12, T.gun.at[0], TOWER]];
    _tq.copy(q.q).conjugate(); const from = this.eyes(_d1).sub(q.pos).applyQuaternion(_tq); let best = null, top = -1e9; for (const P of pts) { const h = [0, 0, 0]; Armour.outof(A, tk, P[3], P, false, h); const d = [h[0] - from.x, h[1] - from.y, h[2] - from.z], l = Math.hypot(...d); d[0] /= l; d[1] /= l; d[2] /= l; let need = 0; for (const e of Armour.through(A, tk, [from.x, from.y, from.z], d)) { if (!e.in || !e.S.planes[e.i][4]) continue; const pl = e.S.planes[e.i], c = Math.abs(pl[0] * e.v[0] + pl[1] * e.v[1] + pl[2] * e.v[2]); if (e.S.k === 'armour') { need += pl[4] / Math.max(0.14, c) * (c < 0.4 ? 1.5 : 1); break; } need += pl[4] / Math.max(0.3, c); } const s = clamp((G.pen * 0.93 - need) / 160, -1, 0.6) + (P[3] === HULL ? 0.12 : 0) + this.r() * 0.08; if (s > top) { top = s; best = h; } }
    this.pierces = top > 0.02; return best;
  }
  think() {
    const p = this.p, w = this.w, now = w.t, k = p.tk, eye = this.eyes(_d5);
    // look at two of them each time; what I noticed stays in mind for a few seconds
    const F = w.units.filter(q => q.alive && !q.gone && q.team !== p.team && (this.aa ? q.K.air || q.pos.distanceTo(p.pos) < 420 : !q.K.air || q.kind === 'heli' && q.agl < 70 && q.V < 16 && q.pos.distanceTo(p.pos) < 1000)); for (let n = 0; n < Math.min(3, F.length); n++) { const q = F[this.look++ % F.length], d = q.pos.distanceTo(p.pos); let e = this.know.get(q); if (!e) this.know.set(q, e = { seen: 0, t: -9, at: v3(), los: false }); const reach = this.aa ? 3200 : this.far * (q.lastFire && now - q.lastFire < 3 ? 1.5 : 1); e.los = d < reach && (q.K.air ? w.sees(eye, q.pos) : w.sees(eye, _d4.copy(q.pos).addScaledVector(YUP_, 0.6)) || w.sees(eye, _d4.copy(q.pos).addScaledVector(YUP_, 1.3))); const gap = 0.2 * F.length / 3; if (e.los) { gunLine(p, _d2, _d3); const off = Math.acos(clamp(_d4.copy(q.pos).sub(p.pos).normalize().dot(_d3), -1, 1)), need = this.react * (0.4 + d / 520) * (off > 1.2 ? 2.2 : 1) * (q.V > 4 ? 0.7 : 1.1) * (q.lastFire && now - q.lastFire < 4 ? 0.3 : 1); e.seen = Math.min(1.3, e.seen + gap / need); e.t = now; e.at.copy(q.pos); } else e.seen = Math.max(0, e.seen - gap * 0.35); }
    if (p.lastHit && now - p.lastHit.t < 0.5 && p.lastHit.by) { const by = p.lastHit.by.aboard || p.lastHit.by, e = by.alive && this.know.get(by); if (e) { e.seen = Math.max(e.seen, 0.8); e.at.copy(by.pos); e.t = now; } }
    // who to shoot at
    let best = null, top = -1e9; for (const [q, e] of this.know) { if (!q.alive || q.gone || e.seen < 1 || now - e.t > 5) continue; const d = q.pos.distanceTo(p.pos); if (q.spec.camp && !this.hunts && d > 180) { const m = w.marked(q, p.team); if (!m || !m.by.human) continue; } let s = -d / 320 + (e.los ? 2 : 0) - (this.aa ? q.K.air ? 0 : 3 : q.K.air ? 1.4 : 0) + (q === p.tgt ? 1.2 : 0) + (p.lastHit && p.lastHit.by === q ? 0.8 : 0) + (w.marks && w.marks.some(m => m.q === q && m.team === p.team) ? 1 : 0) + (q.spec.still ? -1.7 : q.spec.camp ? -1.2 : 0); if (q.human && w.maxOnHuman !== undefined) { let n = 0; for (const m of w.units) if (m !== p && m.alive && m.team === p.team && m.tgt === q) n++; if (n >= w.maxOnHuman && q !== p.tgt) s -= 3; } if (s > top) { top = s; best = q; } }
    if (best !== p.tgt) { p.tgt = best; this.on = 0; this.spot = null; if (best) w.emit('engage', { p, q: best }); } const t = p.tgt, e = t && this.know.get(t); this.los = !!(e && e.los); if (t && this.los && !this.aa) this.point(t); if (t && !this.aa && this.los && (!this.spot || this.r() < 0.3)) { const G = ROUNDS[p.spec.rounds[0]]; this.spot = this.smart ? this.weak(t, G) : [(this.r() - 0.5) * 1.4, 0.1 + (this.r() - 0.3) * 0.7, (this.r() - 0.5) * 2]; if (!this.smart) this.pierces = true; }
    // is there something in the line of fire that I would hit instead?
    this.clearShot = false; if (t && this.los) { gunLine(p, _d2, _d3, 0, p.spec.gun.len); this.at(t, _d4); const b = w.field && w.field.block(_d2, _d4); this.clearShot = !b || b.o.t === 'wall' || b.o.t === 'bale' || b.o.unit === t; const d = _d4.sub(_d2), l = d.length(); d.multiplyScalar(1 / l); for (const q of w.units) { if (q === p || q === t || q.team !== p.team || !q.alive || q.kind !== 'tank') continue; const x = _d1.copy(q.pos).sub(_d2), a = x.dot(d); if (a > 0 && a < l && x.addScaledVector(d, -a).length() < 2.6) this.clearShot = false; } }
    this.drive();
  }
  /* Ask for help from above. A mark is worth something only when it is rare, so a crew marks what its side can't deal with on the ground: a tank its shells
     bounce off, one that holds the zone they want, one that has knocked out several of theirs, a gun that keeps their own aircraft away. One at a time for
     the whole side, most of a minute apart, not the same target again soon, and only when somebody up there has something to drop on it. */
  point(t) {
    const w = this.w, p = this.p, G = this.goal; if (t.spec.camp || this.on < 4 || !w.marks) return; const c = (w.calls || (w.calls = [0, 1].map(() => ({ t: 20, had: new Map() }))))[p.team]; if (w.t < c.t || w.marks.some(m => m.team === p.team && m.q) || w.t - (c.had.get(t) || -99) < 100) return;
    const wings = w.units.filter(q => q.alive && !q.gone && q.team === p.team && q.K.air); if (!wings.some(q => q.store && (q.store.agm > 0 || q.store.bomb > 0 || q.store.rkt >= 7))) return;
    const holds = G && Math.hypot(t.pos.x - G.x, t.pos.z - G.z) < G.r * 1.6 + 40, hard = this.pierces === false && this.smart, flak = t.spec.stream && wings.some(q => q.pos.distanceTo(t.pos) < 3200), n = (hard ? 2 : 0) + (flak ? 2 : 0) + (holds ? 1.1 : 0) + Math.min(2, (t.spree || 0) * 0.55) + (p.tk.crew < p.spec.crew ? 0.5 : 0); if (n < 2) return;
    c.t = w.t + 45 + this.r() * 20; c.had.set(t, w.t); w.spot(p, t).why = hard ? 1 : flak ? 2 : holds ? 3 : 4;
  }
  // the place on the target I aim at, in the world
  at(t, o) { const s = this.spot; if (!s || t.kind !== 'tank') return o.copy(t.pos); return o.copy(t.pos).addScaledVector(t.r, s[0]).addScaledVector(t.u, s[1]).addScaledVector(t.f, -s[2]); }
  // where to drive
  /* Where to drive. Somebody to shoot at: at a post (Front.send says where) it comes forward to shoot and rolls back while the gun is loaded; on its way it
     stops for the shot and goes on afterwards; where it should be it stands and shoots. The hull turns towards the enemy once and then stays like that: only
     the turret follows him. */
  drive() {
    const p = this.p, w = this.w, k = p.tk, G = this.goal, t = p.tgt, F = w.field; this.go = 0; this.turn = 0; this.want = null; if (this.back > 0) { this.go = -0.8; this.turn = this.backTurn; return; }
    const d = t ? t.pos.distanceTo(p.pos) : 1e9, gd = G ? Math.hypot(G.x - p.pos.x, G.z - p.pos.z) : 0, in_ = G && gd < (G.r || 20) * 0.72, e = t && this.know.get(t), tx = e ? e.at.x - p.pos.x : 0, tz = e ? e.at.z - p.pos.z : 0, strong = p.spec.mass > 40, sees = t && this.los && d < this.far;
    // a ground missile on its way to me: smoke
    if (k.puffs > 0 && this.skill > 0.25 && w.missiles.some(m => m.tgt === p && !m.lost && m.k.guide === 'spot' && m.pos.distanceTo(p.pos) < 1300) && this.r() < lerp(0.10, 0.5, this.skill)) this.puff = true;
    // hit and hurt: smoke, and away from there. Without a gun it stays out of it until that is mended
    if (p.lastHit && w.t - p.lastHit.t < 0.6 && (k.crew < p.spec.crew || k.fire) && this.skill > 0.3 && k.puffs > 0) this.puff = true; if (k.noGun && sees && this.hide <= 0 && this.skill > 0.2) this.hide = 3;
    if (this.hide > 0) { this.go = -0.75; if (t) this.face(tx, tz); return; }
    // a gun against aircraft is no match for a tank: back, shooting
    if (this.aa) { if (t && t.K.ground && sees) { this.face(tx, tz); this.go = -0.8; if (d < 380 && t.spec.rounds && k.puffs > 0) this.puff = true; return; } }
    else if (G && G.post && (this.there = this.there === G.post && gd < 38 || gd < 7 ? G.post : null)) { this.peek(G.post, sees, tx, tz); return; }
    else if (sees) {
      const push = G && !in_, hard = this.smart && this.pierces === false, ready = k.loadT < 0.8 && !hard && (this.clearShot || k.miss > 0.3); this.halt = Math.max(0, (this.halt || 0) - 0.05);
      // on the way: a short stop for every shot. A heavy one that somebody near is aiming at turns its thick side to him instead and fights it out
      if (push && !(strong && !hard && t.tgt === p && d < 240)) { if (ready && this.halt < 3) { this.halt += 0.25; return; } this.go = p.spec.mass < 30 && !ready ? 1 : 0.9; this.follow(F, G); return; }
      this.face(tx, tz, this.angle * (strong && !k.low ? 1 : 0.3)); if ((!this.clearShot || k.low) && k.loadT < 0.8 && Math.abs(this.off(tx, tz)) < 0.8) this.go = 0.35; return;      // (something in the way, or the gun can't point that low: closer)
    }
    if (!G) return; if (in_ && !G.pass) { if (e && w.t - e.t < 12) this.face(tx, tz); else if (G.fx !== undefined) this.face(G.fx, G.fz, this.angle * 0.5); } else { this.go = 1; this.follow(F, G); }
  }
  // how far the nose is off that way, and turning it there: it starts when that is a lot and stops when it is right, so that it doesn't twitch
  off(x, z) { return wrapPi(Math.atan2(x, -z) - Math.atan2(this.p.f.x, -this.p.f.z)); }
  face(x, z, give = 0) { const a = Math.abs(wrapPi(this.off(x, z) + give)); this.turning = this.turning ? a > 0.07 : a > 0.32; if (this.turning) this.want = Math.atan2(x, -z) + give; }
  // at a post: in front to shoot (as far over the rise as the gun needs to point down), a tank's length further back while it is being loaded and somebody can see me
  peek(q, sees, tx, tz) {
    const p = this.p, k = p.tk, x = p.pos.x - q.x, z = p.pos.z - q.z, on = x * q.fx + z * q.fz, side = Math.abs(x * -q.fz + z * q.fx), over = this.over = clamp((this.over || 0) + (sees && k.low ? 0.9 : -0.03), 0, 20), to = sees && k.loadT > 1 && this.skill > 0.3 ? -12 : over; if (side > 7 && !sees) { this.go = 0.6; this.toward(q.x, q.z); return; }
    // (somebody well to the side of where the place looks: then only turn towards him)
    const by = sees ? (tx * q.fx + tz * q.fz) / (Math.hypot(tx, tz) || 1) : 1; if (by < 0.7) this.face(tx, tz); else this.face(q.fx, q.fz, this.angle * 0.3); if (by >= 0.7 && Math.abs(to - on) > 1.6 && Math.abs(this.off(q.fx, q.fz)) < 0.9) this.go = clamp((to - on) * 0.22, -0.85, 0.5);
  }
  // along the way everybody takes to that goal (FIELD.flow), but each on a side of its own
  follow(F, G) {
    const p = this.p, gd = Math.hypot(G.x - p.pos.x, G.z - p.pos.z); _way.x = G.x; _way.z = G.z; if (F && F.flow && gd > (G.via ? 90 : G.post ? 34 : 14) && (F.flows[G.name] || F.quota === undefined || F.quota-- > 0)) { const f = G.via ? F.flow(G.name, G.via.x, G.via.z) : F.flow(G.name, G.x, G.z); F.ahead(f, p.pos.x, p.pos.z, 3, _way); if (gd > 60) { const x = _way.x - p.pos.x, z = _way.z - p.pos.z, l = Math.hypot(x, z) || 1; _way.x -= z / l * this.side; _way.z += x / l * this.side; } } this.toward(_way.x, _way.z);
  }
  toward(x, z) {
    const p = this.p; let dx = x - p.pos.x, dz = z - p.pos.z, most = 1; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; // keep off the others, and keep a distance to the one in front
    for (const q of this.w.units) {
      if (q === p || q.kind !== 'tank' || q.gone) continue; const X = q.pos.x - p.pos.x, Z = q.pos.z - p.pos.z, d = Math.hypot(X, Z); if (d > 32 || d < 0.1) continue; const a = (X * p.f.x + Z * p.f.z) / d; if (a < 0.1) continue; if (q.alive && q.team === p.team && a > 0.8 && q.f.x * p.f.x + q.f.z * p.f.z > 0.4) { const v = Math.max(0, q.tk.v) / p.spec.vmax; most = Math.min(most, Math.max(v < 0.1 ? 0.4 : 0.15, lerp(v * 0.9, 1, clamp((d - 11) / 18, 0, 1)))); }
      if (d > 17) continue; const s = Math.sign(X * -p.f.z + Z * p.f.x) || (p.id & 1 ? 1 : -1), k = (1 - d / 17) * 1.5 * a; dx += p.f.z * s * k; dz -= p.f.x * s * k;
    }
    for (const h of this.w.husks) { const X = h.x - p.pos.x, Z = h.z - p.pos.z, d = Math.hypot(X, Z); if (d > 19 || d < 0.1) continue; const a = (X * p.f.x + Z * p.f.z) / d; if (a < 0) continue; const s = Math.sign(X * -p.f.z + Z * p.f.x) || (p.id & 1 ? 1 : -1), k = (1 - d / 19) * 2.6 * a; dx += p.f.z * s * k; dz -= p.f.x * s * k; }      // (burnt-out ones stand in the way too)
    this.want = Math.atan2(dx, -dz); const a = Math.abs(this.off(dx, dz)); this.go = Math.min(this.go, most) * (a > 1 ? 0 : clamp(1.25 - a * 1.1, 0.2, 1));
  }
  step(dt) {
    const p = this.p, c = p.ctl, k = p.tk, w = this.w; this.tick -= dt; if (this.tick <= 0) { this.tick += 0.2; this.think(); } c.fire = c.gun = c.msl = c.smoke = false; if (this.puff) { c.smoke = true; this.puff = false; if (this.skill > 0.45) this.hide = 3.4; } this.back = Math.max(0, this.back - dt); this.hide = Math.max(0, this.hide - dt);
    c.go = this.go; { const a = this.want === null ? 0 : wrapPi(this.want - Math.atan2(p.f.x, -p.f.z)); c.turn = this.want === null ? this.turn : Math.abs(a) < 0.02 ? 0 : clamp(a * 2.4 + k.yawV * 0.45, -1, 1); } c.brake = !this.go; // wheels turning but not moving
    if (Math.abs(this.go) > 0.3 && Math.abs(k.v) < 0.5 && !k.stall && !k.off[0] && !k.off[1] && !(k.seat.driver > 0)) { this.stuck += dt; if (this.stuck > 2.2) { this.stuck = 0; this.back = 1.3 + this.r() * 1.3; this.backTurn = this.free(); } } else this.stuck = Math.max(0, this.stuck - dt * 0.5);
    // a broken track is mended faster standing still
    if (k.off[0] || k.off[1]) { c.go = 0; c.turn = 0; }
    this.errT -= dt; if (this.errT <= 0) { this.errT = 0.7 + this.r() * 0.9; this.err.set(this.r() - 0.5, (this.r() - 0.5) * 0.7, this.r() - 0.5).multiplyScalar(2); }
    const t = p.tgt; if (!t || !t.alive) { this.on = 0; const look = this.know.size && [...this.know.values()].filter(e => w.t - e.t < 9).sort((a, b) => b.t - a.t)[0]; if (look) c.aim.copy(look.at).sub(p.pos).setY(0).normalize(); else c.aim.lerp(_d1.copy(p.f).setY(0).normalize(), 1 - Math.exp(-0.8 * dt)).normalize(); c.over = 0; return; }
    if (this.aa) { this.flak(t, dt); return; }
    if (this.los) this.on += dt; else this.on = Math.max(0, this.on - dt * 0.5); const e = this.know.get(t), G = ROUNDS[p.spec.rounds[k.round]], from = gunLine(p, _d2, _d3), at = this.los ? this.at(t, _d1) : _d1.copy(e ? e.at : t.pos), d = at.distanceTo(_d2), tof = d / (G.v * 0.95); if (this.los) at.addScaledVector(t.vel, tof * lerp(0.75, 1, this.skill)); const err = (this.err1 + this.err0 * Math.exp(-this.on / this.settle)) * (Math.abs(k.v) > 3 ? 2.2 : 1) * (t.V > 4 ? 1.5 : 1) * (t.K.air ? 2 : 1); at.addScaledVector(this.err, err * d); c.aim.copy(at).sub(_d2).normalize(); c.over = holdOver(G, d); c.round = 0;
    const T = t.spec; if (T.stream || T.mass < 25 && !this.smart) c.round = k.ammo[1] > 0 && this.p.id % 3 === 0 ? 1 : 0; if (this.los && this.clearShot && k.miss < 0.0025 + 0.9 / d && this.on > this.react * 0.8 && k.loadT <= 0) { this.wait += dt; if (this.wait > lerp(0.7, 0.08, this.skill)) { c.fire = true; this.wait = 0; this.on *= 0.35; this.halt = 0; if (this.skill > 0.5 && this.r() < 0.4 && k.crew < p.spec.crew) this.hide = 2.2; } } else this.wait = Math.max(0, this.wait - dt * 0.5);
  }
  // which way to swing the nose when something is in front of it: away from that (1: to the right)
  free() { const p = this.p, F = this.w.field; let s = 0, near = 9; if (F) F.near(p.pos.x, p.pos.z, 9, o => { const X = o.x - p.pos.x, Z = o.z - p.pos.z, d = F.off(o, p.pos.x, p.pos.z); if (o.t === 'tree' && o.bush || X * p.f.x + Z * p.f.z < 0 || d > near) return; near = d; s = X * -p.f.z + Z * p.f.x > 0 ? -1 : 1; }); return s || (this.r() < 0.5 ? -1 : 1); }
  // guns against aircraft: point where it will be
  flak(t, dt) { const p = this.p, c = p.ctl, k = p.tk, G = GUNS[p.spec.stream], d = t.pos.distanceTo(p.pos); if (this.los) this.on += dt; else this.on = Math.max(0, this.on - dt); leadDir(p, t, G, _d1); const err = (lerp(0.020, 0.005, this.skill) + 0.05 * Math.exp(-this.on / this.settle)); c.aim.copy(_d1).addScaledVector(this.err, err).normalize(); c.over = 0; const near = d < G.reach * lerp(0.75, 1, this.skill); this.burst = (this.burst || 0) - dt; if (this.burst < -lerp(1.6, 0.5, this.skill)) this.burst = 1 + this.r() * 1.2; c.gun = this.los && near && k.miss < 0.03 && this.on > this.react && this.burst > 0; c.msl = p.locked && t.K.air && this.los && d > 700 && this.w.t - (this.mslAt || -9) > lerp(16, 8, this.skill); if (c.msl) this.mslAt = this.w.t; }
}
const YUP_ = v3(0, 1, 0);
