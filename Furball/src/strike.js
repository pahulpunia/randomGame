/* Aircraft against what stands on the ground: where a rocket or bomb would come down (fallAt, for your display and for the computer), which target to
   pick, and how the computer's pilots attack one: fly out until there is room, turn in, dive, shoot, climb away, and again. What a friend has marked
   comes first. Pilot (ai.js) calls strike() when nobody is on its tail and there is something to do down there. */
'use strict';
const _s1 = v3(), _s2 = v3(), _s3 = v3(), _s4 = v3(), _s5 = v3();
/* Rocket or bomb A leaves p now: where does it hit the ground? Fills out, says after how many seconds (null: not near here). */
function fallAt(p, A, w, out, far = 18) {
  const K = MISSILES[A], v = _s1.copy(p.vel), at = _s2.copy(p.pos).addScaledVector(p.u, p.K.leave ? -0.4 : -1.3); if (p.K.leave) p.K.leave(p, A, p.K.nose(p), v); else if (A === 'bomb') v.addScaledVector(p.u, -5); else v.addScaledVector(p.K.nose(p), 46);
  for (let t = 0, h = 1 / 30; t < far; t += h) { const V = v.length(), k = (t > 0.12 && t < K.boost ? K.push : 0) - K.cd * V * V * airAt(at.y); v.addScaledVector(_s3.copy(v).multiplyScalar(1 / V), k * h); v.y -= G0 * h; at.addScaledVector(v, h); const g = w.ground(at.x, at.z); if (at.y < g) { out.copy(at); out.y = g; return t; } }
  return null;
}
// what to go for down there: marked ones first, then what is nearest to where dir points. skip: not this one again
function nextGround(p, w, dir, skip) {
  let best = null, top = -1e9; for (const q of w.units) { if (!q.alive || q.gone || q.team === p.team || q === skip || !(q.K.ground || q.kind === 'heli')) continue; const m = w.marked(q, p.team); if (!m && q.seenBy === false) continue; _s4.copy(q.pos).sub(p.pos); const d = _s4.length(), a = Math.acos(clamp(_s4.dot(dir) / d, -1, 1)); if (d > (m ? 9000 : 5200)) continue; const s = (m ? 1.1 : 0) - a * 1.7 - d / 6000 + (q.spec.stream ? 0.15 : 0); if (s > top) { top = s; best = q; } } return best || (skip && skip.alive ? skip : null);
}

Object.assign(Pilot.prototype, {
  // is there work on the ground for me? Sets p.gt
  duty() {
    const p = this.p, w = this.w, S = p.store; if (!S || !w.field || p.spec.drone) return false; const air = p.kit === 'air'; if (!air && S.agm * 3 + S.bomb * 2 + S.rkt / 4 < 2) return false;
    if (p.gt && (!p.gt.alive || p.gt.gone)) p.gt = null; if (p.gt && (this.dutyT = (this.dutyT || 0) - 0.12) > 0) return true; this.dutyT = 1.6;
    let best = null, top = -1e9, first = null; for (const q of w.units) {
      if (!q.alive || q.gone || q.team === p.team || !(q.K.ground && !air || q.kind === 'heli')) continue; const m = w.marked(q, p.team); if (!m && q.seenBy === false) continue; let s = (m ? (m.by.human ? 6 : 1.6) : 0) - q.pos.distanceTo(p.pos) / 3500 + (q === p.gt ? 1.6 : 0) + (q.spec.stream ? 0.5 : 0) - (p.arm === 'bomb' ? q.V > 3 ? 1.4 : 0 : q.V > 6 ? 0.3 : 0) + (q.spec.camp ? -1.1 : 0) - (this.care && !(m && m.by.human) ? Math.min(3.5, Math.max(0, Math.hypot(q.pos.x - this.care.x, q.pos.z - this.care.z) - 260) / 240) : 0); if (q.spec.camp && !(m && m.by.human)) continue; let on = 0; for (const o of w.air) if (o !== p && o.alive && o.team === p.team && o.gt === q) on++; s -= on * 1.3; if (q.human && w.maxOnHuman !== undefined && on >= Math.min(2, w.maxOnHuman)) s -= 6; if (s > top) { top = s; best = q; first = m; } }
    if (best !== p.gt) { p.gt = best; p.gLock = 0; p.gLocked = false; this.run = null; if (best && first && first.by !== p && !first.told) { first.told = p; w.emit('answer', { p, m: first }); } } return !!best;
  },
  // nothing left for the ground: home for more, and back when everything hangs there again
  rearming() {
    const p = this.p, S = p.store, L = p.load; if (!L || p.kit === 'air' || !this.w.baseOf(p)) return false; if (this.rearm) this.rearm = LOADS.some(k => k !== 'heat' && S[k] < L[k]);
    else if (S.agm * 3 + S.bomb * 2 + S.rkt / 4 < 2 && !(this.run && this.run.st === 'out')) { this.rearm = true; this.run = null; p.gt = null; this.w.emit('empty', { p }); } return this.rearm;
  },
  homeward(dir) {
    const p = this.p, b = this.w.baseOf(p), deep = (p.pos.z - b.z) * b.s; if (deep < 500) dir.set(clamp((b.x - p.pos.x) / 5000, -0.4, 0.4), 0, b.s); else dir.copy(p.vh).setY(0).addScaledVector(p.r, 0.5); dir.normalize(); dir.y = clamp((1300 - p.agl) / 3000, -0.2, 0.25); dir.normalize(); goSpeed(p, p.spec.vc * 1.6);
  },
  // which weapon for the next run
  arm() { const p = this.p, S = p.store; if (p.gt && p.gt.kind === 'heli') { p.arm = S.agm > 0 && this.r() < 0.55 && this.fair(p.gt) ? 'agm' : 'heat'; return; } p.arm = S.agm > 0 && (this.r() < 0.5 || !S.bomb && !S.rkt) && this.fair(p.gt) ? 'agm' : S.bomb > 0 && p.gt && p.gt.V < 5 && this.r() < 0.6 ? 'bomb' : S.rkt >= 6 ? 'rkt' : S.bomb > 0 ? 'bomb' : S.agm > 0 ? 'agm' : 'rkt'; },
  // a person isn't shot at with guided missiles again and again
  fair(q) { const w = this.w; return !q || !q.human || w.missGap === undefined || w.t - (q.agmAt || -99) > w.missGap * 4 + 18; },
  strike(dir, dt) {
    const p = this.p, w = this.w, c = p.ctl, J = p.spec, q = p.gt, s = this.skill; if (!q) return false; let R = this.run; if (!R) { this.arm(); R = this.run = { st: 'in', t: 0, shots: 0 }; } R.t += dt;
    const to = _s4.copy(q.pos).setY(q.pos.y + 0.8).sub(p.pos), d = to.length(), flat = Math.hypot(to.x, to.z), high = -to.y; to.multiplyScalar(1 / d); const room = p.arm === 'agm' ? 2700 : 2300, off = Math.acos(clamp(to.dot(p.f), -1, 1)); let quick = false;
    if (R.st === 'in') {
      // far enough away, high enough, and pointing at it?
      if (flat > room && off < 0.75 || R.t > 26 && flat > 1500) { R.st = 'run'; R.t = 0; } else if (flat > room) { dir.copy(to); dir.y = clamp((q.pos.y + 1150 - p.pos.y) / 2200, -0.25, 0.35); dir.normalize(); goSpeed(p, J.vc * 1.2); c.glim = 7; }
      else { _s5.copy(p.vh).setY(0).normalize(); const out = _s3.copy(to).setY(0).normalize().negate(); dir.copy(_s5).lerp(out, flat < 900 ? 0.15 : 0.5); if (dir.lengthSq() < 0.05) dir.copy(p.r).setY(0); dir.normalize(); dir.y = clamp((q.pos.y + 1200 - p.pos.y) / 1500, -0.2, 0.4); dir.normalize(); goSpeed(p, J.vc * 1.3); c.glim = 7; }
    } else if (R.st === 'run') {
      quick = true; dir.copy(to); goSpeed(p, J.vc * (p.arm === 'bomb' ? 1.05 : 1.15), false); const near = p.arm === 'agm' ? 1050 : p.arm === 'bomb' ? 900 : 640; let done = d < near || p.agl < 190 && high < 260 || off > 1.2 && R.t > 3;
      if (p.arm === 'heat') { // a helicopter: with the gun, and a heat-seeker if it sees the engines
        done = d < 340 || p.agl < 90 || off > 1.2 && R.t > 3; p.tgt = q; leadDir(p, q, GUNS[J.gun], dir); dir.add(this.err).normalize(); this.shoot(dir, d, dt, 1.3); if (c.gun) R.shots++; this.missile(q, d, off, 1);
      } else if (p.arm === 'agm') { if (p.gLocked && d < lerp(2900, 3900, s) && R.t > lerp(1.6, 0.5, s)) { c.drop = (w.n + p.id) % 40 === 0; if (c.drop) { R.shots++; if (q.human) q.agmAt = w.t; } } if (R.shots && !(p.store.agm > 0 && R.shots < 1)) done = true; }
      else {
        // bring the place where it would come down onto the target, a little at a time: the way it flies follows its nose only slowly
        const bomb = p.arm === 'bomb', t = fallAt(p, p.arm, w, _s5, 14), C = R.corr || (R.corr = v3(0, bomb ? 0 : 0.02, 0)); if (t !== null) {
          const at = _s3.copy(q.pos).addScaledVector(q.vel, t * lerp(0.4, 1, s)), h = _s1.copy(p.vh).setY(0).normalize(), x = _s5.x - at.x, z = _s5.z - at.z, along = x * h.x + z * h.z, side = x * -h.z + z * h.x, e = Math.hypot(x, z), clearOf = !this.friendNear(at, bomb ? 40 : 26); if (bomb) at.y += 200; at.sub(p.pos).normalize(); const id = _s5.sub(p.pos).normalize(); _s2.copy(at).sub(id);
          if (bomb) { // it aims at a place high over the target, so the spot where they would land runs up to it and past it. Only the line has to be right
            const k = clamp(-side / Math.max(400, flat), -0.12, 0.12); C.x += -h.z * k * 0.3 * dt; C.z += h.x * k * 0.3 * dt; dir.copy(at).add(C); dir.x += -h.z * k * 1.0; dir.z += h.x * k * 1.0; dir.normalize(); // a row of them, its middle on the target
            const n = p.load.bomb > 4 ? 4 : 2; if (R.row === undefined && along > -12 - 14 * (n - 1) && along < 45 && Math.abs(side) < lerp(30, 20, s) && clearOf) R.row = p.store.bomb; if (R.row) { c.drop = true; R.shots = R.row - p.store.bomb; if (R.shots >= n || !p.store.bomb) { c.drop = false; done = true; } } else if (along > 90 && R.t > 1.5 && flat < 2600) done = true; }
          else { if (_s2.length() < 0.35) C.addScaledVector(_s2, 1.05 * dt); if (C.length() > 0.24) C.setLength(0.24); if (_s2.length() > 0.12) _s2.setLength(0.12); dir.copy(at).add(C).addScaledVector(_s2, 0.55).normalize(); if (d < 1550 && e < lerp(30, 10, s) && clearOf) { c.drop = true; R.shots++; } }
        } else dir.y += 0.02;
        if (p.arm === 'rkt' && (p.store.rkt <= 0 || R.shots > 70)) done = true;
      }
      if (R.shots && !R.said) { R.said = true; const m = w.marked(q, p.team); if (m && m.by.human) w.emit('away', { p, m }); }
      if (done) { R.st = 'out'; R.t = 0; }
    } else {
      // up and away, with flares: whatever was down there is looking up now
      dir.copy(p.vh).setY(0).normalize().addScaledVector(p.id & 1 ? p.r : _s5.copy(p.r).negate(), 0.35 * ss(0, 1, R.t)); dir.y = 0.5; dir.normalize(); goSpeed(p, J.vc * 1.4); c.thr = 1; c.ab = true; c.glim = 8; if (R.t > 0.5 && R.t < 3 && s > 0.3 && p.flr > 1 && w.t - this.flrAt > 2.4) { c.flr = true; this.flrAt = w.t; } if (R.t > lerp(6.5, 4.5, s)) { this.run = null; this.dutyT = 0; }
    }
    return quick;
  },
  friendNear(at, r) { for (const q of this.w.units) if (q.alive && !q.gone && q.team === this.p.team && q.K.ground && q.pos.distanceTo(at) < r) return true; return false; }
});
