/* The computer's helicopter pilots. With guided missiles they pick a place to shoot from (far enough away, on their own side, out of sight of the guns that
   are made for them, best with a hill in front), fly there low, come up until they see the target, shoot, drop down again and look for another place. With
   rockets and the gun they come in low and fast, fire on the way and turn off before they are over it. think() runs five times a second and decides, step() does
   it with the same controls you have (heli.js). skill 0..1 sets how fast they notice, aim and shoot. What a friend marked comes first.
   With a person in the front seat (p.mate) they fly for him: to where he can see what he has picked, and they stay up longer there. The gun and the guided
   missiles are his then, only the rockets are still theirs. */
'use strict';
const _i1 = v3(), _i2 = v3(), _i3 = v3(), _i4 = v3();
class HeliPilot {
  constructor(p, world, skill = 0.5, o = {}) { this.p = p; this.w = world; this.r = rng(p.id * 4243 + (o.seed || 1)); this.setSkill(skill); p.pilot = this; this.fresh(); }
  // who it goes for. (With a person in front p.gt is the pilot's own business: what that one has picked is in p.mate)
  get gt() { return this.p.mate ? this.goal : this.p.gt; } set gt(q) { if (this.p.mate) this.goal = q; else this.p.gt = q; }
  // what the one in front has been looking at for a while
  asked() { const M = this.p.mate, q = M && M.gt && M.gt.alive && !M.gt.gone ? M.gt : null; if (q !== this.eyed) { this.eyed = q; this.eyedT = this.w.t; } return q && this.w.t - this.eyedT > 2.5 ? q : null; }
  setSkill(s) { this.skill = s; this.react = lerp(1.4, 0.35, s); this.err0 = lerp(0.022, 0.004, s); this.spray = lerp(2.2, 1, s); this.rush = lerp(0.55, 0.92, s); }
  fresh() { this.tick = this.r() * 0.2; this.st = 'go'; this.t = 0; this.post = null; this.way = this.r() < 0.5 ? -1 : 1; this.flrAt = -9; this.seen = new Map(); this.inbound = null; this.shots = 0; this.on = 0; this.los = false; this.err = v3(); this.errT = 0; this.burst = 0; this.said = null; this.hop = 0; this.dry = 0; this.goal = this.eyed = null; this.eyedT = 0; this.n0 = 0; }
  fair(q) { const w = this.w; return !q || !q.human || w.missGap === undefined || w.t - (q.agmAt || -99) > w.missGap * 4 + 18; }

  // who to go for: something on the ground, or another helicopter
  choose() {
    const p = this.p, w = this.w, was = this.gt, his = this.asked(); let best = null, top = -1e9, first = null; for (const q of w.units) {
      if (!q.alive || q.gone || q.team === p.team || !(q.K.ground || q.kind === 'heli')) continue; const m = w.marked(q, p.team), d = q.pos.distanceTo(p.pos); if (!m && q.seenBy === false && d > 700 || q.spec.camp && q !== his && !(m && m.by.human)) continue;
      let s = (m ? (m.by.human ? 5 : 1.5) : 0) - d / 900 + (q === was ? 1.3 : 0) + (q === his ? 9 : 0) + (q.spec.stream && this.p.store && this.p.store.agm > 0 ? 1.1 : 0) - (q.V > 7 ? 0.3 : 0) + (q.spec.camp ? -1.1 : 0) - (this.care && !(m && m.by.human) ? Math.min(3.5, Math.max(0, Math.hypot(q.pos.x - this.care.x, q.pos.z - this.care.z) - 260) / 240) : 0), on = 0; for (const o of w.air) if (o !== p && o.alive && o.team === p.team && (o.pilot instanceof HeliPilot ? o.pilot.gt : o.gt) === q) on++; s -= on * 1.1; if (q.human && w.maxOnHuman !== undefined && on >= w.maxOnHuman) s -= 6; if (s > top) { top = s; best = q; first = m; } }
    if (best !== was) { this.gt = best; p.gLock = 0; p.gLocked = false; if (!(p.mate && this.post && best && this.fits(this.post, best))) this.post = null; this.on = 0; if (best && first && first.by !== p && !first.told) { first.told = p; w.emit('answer', { p, m: first }); } }
  }
  // what to use on it from there
  arm(q) { const S = this.p.store || {}, k = S.rkt >= 7; if (this.p.mate) return S.agm > 0 && (!k || this.r() < 0.8) ? 'agm' : k ? 'rkt' : 'gun'; const a = S.agm > 0 && this.fair(q); return a && (!k || this.r() < 0.62) ? 'agm' : k ? 'rkt' : a ? 'agm' : 'gun'; }
  // the anti-aircraft tanks its side knows of
  flak() { const p = this.p, w = this.w; return w.units.filter(q => q.team !== p.team && q.alive && !q.gone && q.spec.stream && (q.seenT === undefined ? q.seenBy : w.t - q.seenT < 30)); }
  // a place to shoot from
  find(q) {
    const p = this.p, w = this.w, r = this.r, side = p.team ? -1 : 1, A = this.flak(), near = this.use === 'agm' ? A.length ? [1450, 2500] : [1000, 1900] : this.use === 'rkt' ? [1150, 1600] : [900, 1300], home = Math.atan2(0, side); let best = null, top = -1e9; for (let i = 0; i < 14; i++) {
      const a = home + (r() + r() - 1) * 1.4 * (r() < 0.5 ? 1 : -1), d = lerp(near[0], near[1], r()), x = clamp(q.pos.x + Math.sin(a) * d, w.cx - 1600, w.cx + 1600), z = clamp(q.pos.z + Math.cos(a) * d, w.cz - 1750, w.cz + 1750), g = w.ground(x, z), D = Math.hypot(x - q.pos.x, z - q.pos.z); if (D < near[0] * 0.75) continue;
      // how high it has to come up to see the target there, and which of their guns see it then
      let s = -Math.hypot(x - p.pos.x, z - p.pos.z) / 800 - Math.abs(a - home) * 0.35, see = 0; for (const h of [14, 26, 42, 60]) if (this.look(_i1.set(x, g + h, z), q)) { see = h; break; } s += see ? -see / 60 : -4; for (const o of A) { const e = Math.hypot(o.pos.x - x, o.pos.z - z); if (e < 2100 && (o === q || this.look(_i1.set(x, g + (see || 40), z), o))) s -= 1.2 + (2100 - e) / 700; }
      for (const o of w.units) if (o.alive && !o.gone && o.team !== p.team && o !== q && !o.K.air && Math.hypot(o.pos.x - x, o.pos.z - z) < 480) s -= 1; for (const o of w.air) if (o !== p && o.kind === 'heli' && o.alive && Math.hypot(o.pos.x - x, o.pos.z - z) < 180) s -= 2; if (s > top) { top = s; best = { x, z, see: see || 40 }; } } return best;
  }
  // can it shoot at q from place P too? (A person in front looks at one after the other: no need to move for every one of them)
  fits(P, q) { const w = this.w, d = Math.hypot(P.x - q.pos.x, P.z - q.pos.z); return d > 650 && d < 2300 && this.look(_i1.set(P.x, w.ground(P.x, P.z) + P.see, P.z), q); }
  look(from, q) { return this.w.field ? !(this.w.field.hill(from, _i2.copy(q.pos).setY(q.pos.y + 1.4), 12) !== null) : true; }

  think() {
    const p = this.p, w = this.w, now = w.t, s = this.skill; this.inbound = null; let soon = 99; for (const m of w.missiles) { if (m.tgt !== p || m.lost) continue; if (!this.seen.has(m)) this.seen.set(m, now + this.react * lerp(0.5, 1.4, this.r())); if (now < this.seen.get(m)) continue; const d = m.pos.distanceTo(p.pos) / Math.max(80, m.vel.length()); if (d < soon) { soon = d; this.inbound = m; } } if (this.seen.size > 10) this.seen.clear(); this.soon = soon;
    // something in the air in front of it: for the heat-seekers
    let a = null, ad = 3000; for (const q of w.air) { if (!q.alive || q.gone || q.team === p.team || q.hidden > 0.6) continue; const d = q.pos.distanceTo(p.pos); if (d < ad && offNose(p, q) < 0.6) { a = q; ad = d; } } if (a !== p.tgt) { p.tgt = a; p.lockT = 0; }
    if (!this.gt || !this.gt.alive || this.gt.gone || (this.hop -= 0.2) <= 0) { this.hop = 2.5; if (this.st !== 'pop' || !this.gt || !this.gt.alive || this.gt.gone) this.choose(); } const q = this.gt; if (!q) { this.los = false; return; }
    if (!this.post) { this.use = this.arm(q); this.post = this.find(q); this.to('go'); this.shots = 0; }
    this.los = w.spies(p, q); this.watched = this.flak().some(o => o.pos.distanceTo(p.pos) < 1900 && w.spies(p, o)); if (p.store && this.use !== 'gun' && !(p.mate && this.use === 'agm')) p.arm = this.use; if (p.store && !(p.store.agm > 0) && !(p.store.rkt >= 7) && this.dry < now) { this.dry = now + 25; w.emit('empty', { p }); }
  }

  // what it does next. (With a person in front that is told to him: 'plan')
  to(st) { this.st = st; this.t = 0; if (st === 'pop' || st === 'run') this.on = 0; if (this.p.mate) { this.n0 = this.p.mate.n; this.w.emit('plan', { p: this.p, st, use: this.use, q: this.gt }); } }

  step(dt) {
    const p = this.p, c = p.ctl, w = this.w, T = p.spec, h = p.hl, s = this.skill, M = p.mate, G = this.gt, q = G && G.alive && !G.gone ? G : null; if (M && this.use === 'agm') this.shots = M.n - this.n0; this.tick -= dt; if (this.tick <= 0) { this.tick += 0.2; this.think(); } this.t += dt; c.gun = c.msl = c.flr = c.drop = false; c.up = 0;
    if (this.inbound && this.inbound.k.guide === 'heat' && this.soon < 3.4 && p.flr > 0 && w.t - this.flrAt > lerp(2.8, 1.4, s)) { c.flr = true; this.flrAt = w.t; } c.msl = p.locked && p.msl > 0 && w.t - (this.mslAt || -9) > lerp(9, 4, s); if (c.msl) this.mslAt = w.t;
    // ---- where to ----
    let x, z, high = 26, face = null; const P = this.post, home = p.team ? -1 : 1; if (!q || !P) { x = w.cx + this.way * 380; z = w.cz + home * 950; high = 34; } else { x = P.x; z = P.z; }
    const far = Math.hypot(x - p.pos.x, z - p.pos.z), d = q ? q.pos.distanceTo(p.pos) : 1e9, dive = this.use !== 'agm'; let fast = 0; if (q && P) {
      if (this.st === 'go') { high = far > 260 ? 22 : 16; if (far < 90 || dive && this.los && d > 850 && d < 1500) { this.to(dive ? 'run' : 'pop'); this.shots = 0; } if (this.t > 50) this.post = null; if (far < 420 || this.los && d < 2000) face = q; }
      // up until it sees it, no higher than it has to; somebody's flak sees me: down at once
      else if (this.st === 'pop') { face = q; high = this.los ? clamp(h.hold || 20, 12, 70) : Math.min(P.see + 14, 8 + this.t * 8, 74); const over = this.shots >= (this.use === 'agm' ? M ? 3 : 2 : 1) && (M ? w.t - M.firedT > 1.5 : this.t > 1.2 + (this.doneT || 0)), lit = p.lastHit && w.t - p.lastHit.t < 1.2 || this.shots && this.watched; if (this.t > (M ? 30 : this.shots ? 6 : 12) || over || lit) { this.to('hide'); this.way = this.r() < 0.5 ? -1 : 1; } }
      // in, low and fast, and away before it is over it
      else if (this.st === 'run') { face = q; high = clamp(20 + d * 0.012, 24, 40); const a = Math.atan2(q.pos.x - p.pos.x, -(q.pos.z - p.pos.z)); x = q.pos.x + Math.sin(a) * 700; z = q.pos.z - Math.cos(a) * 700; fast = 0.72; if (d < (this.use === 'rkt' ? 430 : 300) || this.t > 26 || p.lastHit && w.t - p.lastHit.t < 0.5 && p.hp < p.hpMax * 0.6) { this.to('hide'); this.way = this.r() < 0.5 ? -1 : 1; } }
      else { const a = Math.atan2(q.pos.x - p.pos.x, -(q.pos.z - p.pos.z)); high = 13; if (!dive) face = q; x = p.pos.x + Math.cos(a) * this.way * 220 - (dive ? Math.sin(a) * 260 : 0); z = p.pos.z + Math.sin(a) * this.way * 220 + (dive ? Math.cos(a) * 260 : 0); if (this.t > (dive ? 8 : lerp(6, 3.2, s))) { this.post = null; this.choose(); } } }
    if (this.inbound && this.soon < 6) { high = 11; const a = Math.atan2(p.f.x, -p.f.z); x = p.pos.x + Math.cos(a) * this.way * 300; z = p.pos.z + Math.sin(a) * this.way * 300; }
    // ---- fly there ----
    let dx = x - p.pos.x, dz = z - p.pos.z; const l = Math.hypot(dx, dz) || 1, v = Math.min(T.vmax * (fast || this.rush), l * 0.5, Math.sqrt(2 * 2.5 * Math.max(0.5, l - 8))); dx *= v / l; dz *= v / l; for (const o of w.air) { if (o === p || o.kind !== 'heli' || !o.alive || o.gone) continue; const X = p.pos.x - o.pos.x, Z = p.pos.z - o.pos.z, e = Math.hypot(X, Z); if (e < 45 && e > 0.1) { dx += X / e * (45 - e) * 0.6; dz += Z / e * (45 - e) * 0.6; } }
    if (face) c.aim.copy(face.pos).sub(p.pos).normalize(); else if (v > 4) c.aim.set(dx, 0, dz).normalize(); const a = Math.atan2(c.aim.x, -c.aim.z), S = Math.sin(a), C = Math.cos(a), f = S * dx - C * dz, b = C * dx + S * dz; c.fwd = clamp(f / (f > 0 ? T.vmax : T.vback), -1, 1); c.side = clamp(b / T.vside, -1, 1); h.hold = damp(h.hold === null ? 20 : h.hold, high, 1.6, dt);
    // ---- aim and shoot ----
    this.errT -= dt; if (this.errT <= 0) { this.errT = 0.6 + this.r() * 0.8; this.err.set(this.r() - 0.5, (this.r() - 0.5) * 0.6, this.r() - 0.5).multiplyScalar(2); } if (!q) { c.at.copy(p.pos).addScaledVector(c.aim, 900); return; }
    const tof = d / (this.use === 'rkt' && this.st === 'run' ? 360 : 700), at = c.at.copy(q.pos).addScaledVector(q.vel, tof * lerp(0.6, 1, s)); at.y += 0.6; if (this.los) this.on += dt; else this.on = Math.max(0, this.on - dt * 2); at.addScaledVector(this.err, (this.err0 + 0.03 * Math.exp(-this.on / 1.2)) * d);
    if ((this.st === 'pop' || this.st === 'run') && this.los && this.on > this.react * 0.6) {
      if (this.use === 'agm') { if (!M && p.gLocked && d > GLOCK.min) { c.drop = (w.n + p.id) % 30 === 0 && this.fair(q); if (c.drop && p.dropCd <= 0) { this.shots++; this.doneT = this.t + 0.8; if (q.human) q.agmAt = w.t; this.tellAway(q); } } }
      else if (this.use === 'rkt' && this.st === 'run' && d < 1050 && offNose(p, q) < 0.42 && !this.friendNear(at, 24)) { c.drop = true; if (!this.shots) { this.shots = 1; this.doneT = this.t + lerp(0.5, 1.1, this.r()); this.tellAway(q); } }
    }
    this.burst -= dt; if (this.burst < -lerp(1.5, 0.5, s)) this.burst = 0.7 + this.r() * 0.9; c.gun = this.los && d < 1050 && h.miss < 0.03 && this.on > this.react && this.burst > 0 && !this.friendNear(at, 9) && (q.kind !== 'tank' || q.spec.mass < 45 || d < 600);
  }
  tellAway(q) { const m = this.w.marked(q, this.p.team); if (m && m.by.human && this.said !== m) { this.said = m; this.w.emit('away', { p: this.p, m }); } }
  friendNear(at, r) { for (const q of this.w.units) if (q.alive && !q.gone && q.team === this.p.team && q.K.ground && q.pos.distanceTo(at) < r) return true; return false; }
}
