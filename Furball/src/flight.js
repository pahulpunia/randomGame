/* Jets: how they fly (fly), the autopilots that point them (steer for the computer pilots, steerHand for a person), what a hit does to them and
   how they come apart. KINDS.jet at the bottom is what the fight in sim.js calls. Helicopters are in heli.js and tanks in tank.js. */
'use strict';
// share of its best lift a wing gives at angle of attack a
function liftAt(J, a) {
  const s = a < 0 ? -1 : 1; a = Math.abs(a); const m = J.aMaxR;
  if (a <= m) return s * Math.sin(Math.PI / 2 * a / m);
  return s * lerp(1, 0.62, ss(m, 1.35, a)) * (a > 1.45 ? Math.max(0, 1 - (a - 1.45) * 1.6) : 1);
}

/* One step of flying. The pilot asks for a pitch rate (ctl.wx), a roll rate (ctl.roll, -1..1) and rudder; the flight computer gives as
   much as speed, G limit and the wing allow. That is all a dogfight's energy comes from: pull hard and you slow down, below the corner
   speed you can't pull as hard, and height is speed you have saved up. */
function fly(p, dt) {
  const J = p.spec, c = p.ctl, v = p.vel, V = Math.max(1, v.length()), h = p.pos.y, air = airAt(h), Qr = air * (V / J.vc) ** 2, M = V / SOUND;
  _qi.copy(p.q).conjugate(); _vb.copy(v).applyQuaternion(_qi);
  const al = Math.atan2(-_vb.y, -_vb.z), be = Math.asin(clamp(_vb.x / V, -1, 1)), sick = p.hp < p.hpMax * 0.35 ? 0.84 : 1, D = p.dmg;
  p.alpha = al; p.beta = be; p.V = V; p.M = M; p.Qr = Qr; p.vh.copy(v).multiplyScalar(1 / V);
  // ---- forces, per kg ----
  p.pow = damp(p.pow, c.thr, 2.6, dt); p.abk = damp(p.abk, c.ab ? 1 : 0, c.ab ? 3.4 : 5, dt); p.brk = damp(p.brk, c.brk, 7, dt);
  const push = thrustAt(h, V) * sick * D.push * lerp(J.mil * Math.max(0.05, p.pow), J.ab, p.abk);
  const slim = 1 - 0.22 * ss(0.95, 1.35, M), cl = liftAt(J, al), nz = J.gMax * Qr * slim * cl * D.lift, sa = Math.sin(al) / Math.sin(J.aMaxR), sb = Math.sin(be);
  // pulling costs speed: with the square of the lift, and past the best angle with how much of the wing is held against the air
  const drag = J.cd0 * D.drag * V * V * air * waveDrag(M) + J.bleed * Qr * Math.max(cl * cl, sa * sa) + p.brk * 0.00034 * V * V * air + 40 * Qr * sb * sb;
  p.lift.copy(p.r).cross(p.vh).normalize();
  const a = p.acc.copy(p.lift).multiplyScalar(nz * G0).addScaledVector(p.f, push).addScaledVector(p.vh, -drag).addScaledVector(p.r, -5.6 * J.gMax * Qr * sb);
  a.y -= G0;
  // ---- how fast the flight path itself is turning, in the plane's own axes ----
  _om.copy(v).cross(a).multiplyScalar(1 / (V * V)).applyQuaternion(_qi);
  // ---- the flight computer ----
  const hard = c.hard && p.black < 0.8, tired = p.black > 0.9 ? 5 : 99, gl = Math.min(hard ? J.gHard : Math.min(J.gMax, D.gMax), c.glim, tired) , top = J.gMax * Qr * slim * D.lift;
  const need = gl / top, aHi = need >= 1 ? (hard ? J.aHardR : J.aMaxR) : J.aMaxR * 2 / Math.PI * Math.asin(need);
  const nl = (p.human ? 3.9 : 2.8) / top, aLo = -(nl >= 1 ? J.aMaxR * 0.5 : J.aMaxR * 2 / Math.PI * Math.asin(nl));
  const au = Math.max(J.tvc ? 0.6 : 0, ss(38, 105, V * Math.sqrt(air))), cap = (hard ? 2 : 1.2) * au * D.pitch, ka = 5.6;
  let wx = clamp(c.wx, _om.x + ka * (aLo - al), _om.x + ka * (aHi * (0.3 + 0.7 * D.pitch) - al)); wx = clamp(wx, -cap, cap);
  wx = lerp(_om.x - 1.5 * al, wx, au);                                    // too slow for the controls to bite: the nose falls through to where it is going
  const wy = _om.y + 3.4 * (-c.rud * 7.5 * DEG - be) * Math.max(0.35, au) * D.yaw + (D.yaw < 0.8 ? (1 - D.yaw) * 0.5 * Math.sin(p.age * 1.9 + p.id) : 0);
  const rs = c.roll * J.rollR * clamp(Math.sqrt(Qr) * 1.15, J.tvc ? 0.45 : 0.22, 1) * (1 - 0.5 * clamp(al / J.aHardR, 0, 1)) * (sick < 1 ? 0.8 : 1) * D.rollK
    + (D.roll ? D.roll * Math.min(1, Qr) * (0.28 + 0.62 * clamp(nz / J.gMax, 0, 1.1)) : 0);   // the wing with holes in it drops, more so the harder it is pulled
  // roll about the way it is going, not about the nose, so a roll never turns into a slide
  _wd.copy(_vb).multiplyScalar(rs / V); _wd.x += wx; _wd.y += wy;
  p.w.x = damp(p.w.x, _wd.x, D.pitch / (J.snap * 1.05), dt); p.w.y = damp(p.w.y, _wd.y, 1 / (J.snap * 1.5), dt); p.w.z = damp(p.w.z, _wd.z, 1 / J.snap, dt);
  // ---- move ----
  p.pos.addScaledVector(v, dt).addScaledVector(a, dt * dt / 2); v.addScaledVector(a, dt);
  const wl = p.w.length(); if (wl > 1e-6) { _dq.setFromAxisAngle(_a.copy(p.w).multiplyScalar(1 / wl), wl * dt); p.q.multiply(_dq).normalize(); }
  axes(p);
  p.g = nz; p.gs = damp(p.gs, nz, 7, dt); p.buf = (ss(0.72, 1.05, al / J.aMaxR) + (p.dmg.any ? (1 - p.dmg.lift) * 1.5 : 0)) * Math.min(1, Qr);
  // ---- the pilot ----
  if (!J.drone) {
    if (p.human) p.black += (p.gs > 8 ? (p.gs - 8) * 0.045 : p.gs < 5 ? -0.55 : -0.25) * dt; else if (p.gs > 6.6) p.black += (p.gs - 6.6) ** 2 * 0.0175 * dt; else p.black -= (p.gs < 4 ? 0.42 : 0.16) * dt;
    p.red += (p.gs < -2.6 ? (-2.6 - p.gs) * 0.22 : -0.6) * dt; p.black = clamp(p.black, 0, 1); p.red = clamp(p.red, 0, 1);
  }
}

/* The autopilot under the mouse and under every AI pilot: works stick, roll and rudder so that the nose comes onto dir (a direction in
   the world) and stays there. rate: how dir itself is turning (rad/s, a world vector), so that a moving aim is followed without lagging. */
function steer(p, dir, rate, gain = 1) {
  const c = p.ctl, V = p.V, vh = p.vh, L = p.lift;
  _qi.copy(p.q).conjugate(); _d.copy(dir).applyQuaternion(_qi);
  const ang = Math.acos(clamp(-_d.z, -1, 1)), hyp = Math.hypot(_d.x, _d.y) || 1e-6;
  // the pull the flight path needs: towards dir, holding itself up against gravity, and following dir as it moves
  const cv = clamp(vh.dot(dir), -1, 1), av = Math.acos(cv); _e.copy(dir).addScaledVector(vh, -cv); const el = _e.length();
  if (el > 1e-4) _e.multiplyScalar(Math.min(av * 1.9 * V, p.spec.gMax * G0) / el); else _e.set(0, 0, 0).addScaledVector(L, cv < 0 ? p.spec.gMax * G0 : 0);
  if (rate) _e.addScaledVector(_f.copy(rate).cross(dir), V);
  _e.y += G0; _e.addScaledVector(vh, -_e.dot(vh));
  _f.copy(vh).cross(L);                                                   // to the right of the lift
  let up = _e.dot(L), side = _e.dot(_f); const m = Math.hypot(up, side) / G0;
  // a little below the nose: push. A lot: roll over and pull.
  p.push = up < 0 && m < (p.push ? 2.7 : 1.9) && ang < 0.5; if (p.push) { up = -up; side = -side; }
  const re = Math.atan2(side, up);
  c.roll = clamp(re * 4.4 / p.spec.rollR, -1, 1) * ss(0.04, 0.45, m);
  const en = ang * _d.y / hyp; let wx = en * 3.6 * gain; if (rate) wx += rate.dot(p.r);
  if (wx < 0 && !p.push && ang > 0.2) wx = 0;
  c.wx = wx; c.rud = clamp(ang * _d.x / hyp * 7.5, -1, 1) * (1 - ss(0.14, 0.4, ang));
  p.off = ang; return ang;
}
/* The same job for a person's hand, done the way a hand expects it: a small move is made with rudder and a little bank, the wings come back
   level by themselves, and a point below the nose is reached by pushing. Only a big move down rolls the jet over. */
const _su = v3(), _sr = v3(), _sv = v3();
function steerHand(p, dir, rate) {
  const c = p.ctl, V = p.V, vh = p.vh, L = p.lift, wrap = a => a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a;
  _qi.copy(p.q).conjugate(); _d.copy(dir).applyQuaternion(_qi); const ang = Math.acos(clamp(-_d.z, -1, 1)), hyp = Math.hypot(_d.x, _d.y) || 1e-6;
  // up and right as seen along the way it is going; flying straight up or down there is no such thing, so there it is what the wings say
  _su.set(0, 1, 0).addScaledVector(vh, -vh.y); if (_su.lengthSq() < 1e-4) _su.copy(L); _su.normalize(); _su.lerp(L, ss(0.86, 0.97, Math.abs(vh.y))); if (_su.lengthSq() < 1e-3) _su.copy(L); _su.normalize(); _sr.copy(vh).cross(_su);
  // where dir is from there, as angles, and the pull it takes to bring the flight path round to it
  const cv = clamp(vh.dot(dir), -1, 1), av = Math.acos(cv); _sv.copy(dir).addScaledVector(vh, -cv); const el = _sv.length() || 1e-6, ex = av * _sv.dot(_sr) / el, ey = av * _sv.dot(_su) / el;
  const k = V / G0 * (0.32 + 1.58 * ss(0.026, 0.28, av)), g = Math.min(1, p.spec.gMax / Math.max(0.1, k * av)); let nx = k * g * ex, ny = k * g * ey + Math.sqrt(Math.max(0, 1 - vh.y * vh.y));
  if (rate) { _sv.copy(rate).cross(dir).multiplyScalar(V / G0); nx += _sv.dot(_sr); ny += _sv.dot(_su); }
  const need = Math.atan2(nx, ny), now = Math.atan2(L.dot(_sr), L.dot(_su)), m = Math.hypot(nx, ny); let to = need;
  // it would have to roll over for this: only when the move is a big one, or it is on its back already (the top of a loop)
  p.push = false; if (Math.abs(need) > 1.72 && !(Math.abs(now) > 2 && Math.abs(wrap(need - now)) < 0.95) && av < (p.pushing ? 0.95 : 0.78)) { p.push = Math.abs(ex) < Math.abs(ey) * lerp(3, 0.85, ss(0.1, 0.32, av)) * (p.pushing ? 1.35 : 1); if (p.push) to = clamp(ex * 1.8, -0.45, 0.45); } p.pushing = p.push;
  let re = to - now; if (Math.abs(re) > Math.PI && (Math.abs(now) > 2.1 || Math.abs(to) > 2.1)) re = wrap(re);
  c.roll = clamp(re * 3.7 / p.spec.rollR, -1, 1) * (p.push ? 1 : ss(0.04, 0.4, m));
  let wx = ang * _d.y / hyp * 3.7; if (rate) wx += rate.dot(p.r); if (wx < 0 && !p.push && ang > 0.12) wx = 0;
  // a small correction is a gentle pull, a long way round is all it has
  c.glim = c.hard ? 99 : lerp(6.6, p.spec.gMax, ss(0.08, 0.5, ang)); c.wx = wx; c.rud = clamp(ang * _d.x / hyp * 7.5, -1, 1) * (1 - ss(0.14, 0.4, ang)); p.off = ang; return ang;
}
// throttle, burner and brakes to get to a speed
function goSpeed(p, want, burn = true) { const c = p.ctl, d = want - p.V; c.thr = clamp(0.62 + d * 0.03, 0, 1); c.ab = burn && d > 14; c.brk = d < -26 ? clamp((-d - 26) / 40, 0, 1) : 0; }

// how brightly a heat-seeker at `from` sees it: engines, burner, and how much of the hot end it is looking at
function heatOf(t, from) { _h.copy(t.pos).sub(from).normalize(); const tail = 0.5 + 0.5 * _h.dot(t.f); return t.spec.heat * (0.34 + 0.5 * t.pow + 1.15 * t.abk) * (0.2 + 0.95 * tail * tail); }

KINDS.jet = {
  air: true, solid: false,
  ctl: () => ({ wx: 0, roll: 0, rud: 0, thr: 0.8, ab: false, brk: 0, hard: false, gun: false, msl: false, flr: false, glim: 99 }),
  fresh(p) {
    const J = p.spec; p.pow = 0.8; p.abk = 0; p.brk = 0; p.V = p.vel.length(); p.M = p.V / SOUND; p.Qr = 1; p.alpha = 0; p.beta = 0; p.g = 1; p.gs = 1; p.black = 0; p.red = 0; p.buf = 0; p.push = false; p.ammo = GUNS[J.gun].ammo; p.msl = J.msl; if (p.world && p.world.field) loadUp(p); p.rails = Array(p.msl).fill(true); p.dmg = freshDamage(); p.track = null;
  },
  place(p) { p.vh.copy(p.f); p.lift.copy(p.u); },
  move(p, dt, w) {
    fly(p, dt / 2); fly(p, dt / 2); const gy = w.ground(p.pos.x, p.pos.z); p.agl = p.pos.y - gy; if (p.agl < 2.5) { p.pos.y = gy + 1; w.kill(p, 'ground'); return; }
    // a wing that is nearly through snaps when it is pulled too hard
    if (p.dmg.weak) { const D = p.dmg; D.over = p.gs > D.gMax + 1.5 ? D.over + dt : 0; if (D.over > 0.3) { const z = D.d[1] > D.d[2] ? 1 : 2; D.over = 0; w.tear(p, z, clamp(D.at[z], 0.2, 0.7), p.lastHit && p.lastHit.by, 'gun'); } }
  },
  arms(p, dt, w) { w.stream(p, GUNS[p.spec.gun], dt, p.ctl.gun); w.flareStep(p, dt); if (p.remote) return; w.seeker(p, dt, p.spec.seek); w.flareTaps(p, dt); if (p.store) w.stores(p, dt); },
  nose: p => p.f,
  muzzle(p, out) { return out.copy(p.pos).addScaledVector(p.f, p.spec.len * 0.45).addScaledVector(p.r, p.spec.gunX || 0.8); },
  aim: p => p.f,
  heat: (p, from) => heatOf(p, from),
  // a shell on its way from a to b (in the jet's own axes): a slab round its body and wings, then the nearest place on the model
  struck(q, b, bv, dt, w) {
    _qi.copy(q.q).conjugate(); _a.copy(b.old).sub(q.pos).addScaledVector(q.vel, dt).applyQuaternion(_qi); _b.copy(b.pos).sub(q.pos).applyQuaternion(_qi);
    const pad = b.own.human && !w.real ? 1.6 - 0.9 * ss(0.5, 1.3, b.t) : 0.7, J = q.spec; if (!slab(_a, _b, J.span * 0.46 + pad, 1.5 + pad, J.len * 0.5 + pad)) return false;
    b.own.hits++; w.hurt(q, b.dmg * Math.pow(Math.min(1, bv / b.v0), 1.6), b.own, 'gun', b.pos, false, spotOn(q, _a, _b)); return true;
  },
  // a warhead goes off beside it: most of it goes into one part, splinters into everything on that side
  fuse(t, m, near, w) {
    m.hit = true; m.own.mslHits++; const at = _b.clone().add(t.pos); w.emit('boom', { pos: at, size: 1, m, vel: t.vel.clone() });
    _qi.copy(t.q).conjugate(); const L = _b.clone().applyQuaternion(_qi), r = w.rand, H = HAS[t.spec.id], s = L.x + (r() - 0.5) * 2.5 > 0 ? 0 : 1, k = r(), tail = H[3] && t.dmg.cut[3 + s] > 0.3 ? 3 + s : H[7] ? 7 + s : 5, zone = k < 0.64 ? 1 + s : k < 0.78 ? tail : k < 0.86 ? (H[6] ? 5 + s : 5) : 0, p = spotIn(t, zone, zone ? 0.12 + r() * 0.62 : 0.5 + r() * 0.35);
    p.big = true; p.bits = []; for (let i = 0; i < 9; i++) { const q = spotOn(t, _a.copy(L).normalize().multiplyScalar(9), _b.set((r() - 0.5) * t.spec.span * 0.8, (r() - 0.5) * 1.5, (r() - 0.5) * t.spec.len * 0.9), {}); p.bits.push([q.x, q.y, q.z]); }
    w.hurt(t, 84 * (1 - 0.6 * ss(2.5, m.k.near, near)), m.own, 'missile', at, false, p);
  },
  // something went off d metres away (dmg: what it does at the middle, r: how far it reaches)
  shock(q, pos, d, E, by, how, w) { _qi.copy(q.q).conjugate(); w.hurt(q, E.dmg * (1 - d / E.r), by, how, pos, false, spotOn(q, _a.copy(pos).sub(q.pos).applyQuaternion(_qi), _b.set(0, 0, 0))); },
  // the part that was hit gets weaker, until it comes off
  wear(p, s, dmg, by, how, w) {
    const D = p.dmg, z = s.zone, k = dmg / (HOLD[z] * p.hpMax); D.at[z] = (D.at[z] * D.d[z] + s.u * k) / (D.d[z] + k || 1); D.d[z] += k; if (!z && s.z > p.spec.len * 0.08) D.eng = Math.min(1, D.eng + dmg / (0.6 * p.hpMax)); feel(p);
    if (z && D.d[z] >= 1) w.tear(p, z, clamp(D.at[z] + (w.rand() - 0.5) * 0.12, 0.1, 0.85), by, how);
  },
  feel(p) { feel(p); },
  // a part has come off: whatever hung from it is gone too. True if it can't fly without it
  parted(p, z, u, quiet) { const D = p.dmg; if (z < 3) { for (let i = z - 1; i < p.rails.length; i += 2) p.rails[i] = null; if (!quiet) p.msl = p.rails.filter(r => r === true).length; } return z < 3 && u < 0.5 || z > 2 && z < 5 && D.cut[3] < 0.4 && D.cut[4] < 0.4; },
  /* How it goes down: 'wing' (it lost one, and rolls into the ground), 'tail' (the back comes off, end over end), 'burst' (in pieces at once),
     'burn' (whole, on fire). */
  loss(p, how, w) {
    const D = p.dmg, r = w.rand(); if (how === 'ground' || how === 'bump') return 'burst'; if (D.cut[1] < 0.5 || D.cut[2] < 0.5) return 'wing'; const z = D.d[1] > D.d[2] ? 1 : 2, d = D.d[z];
    if (how === 'missile' ? r < 0.42 : d > 0.4 ? r < 0.6 : r < 0.14) { w.tear(p, d > 0.05 ? z : r < 0.1 ? 1 : 2, d > 0.05 ? clamp(D.at[z], 0.1, 0.42) : 0.16 + r * 0.4, null, how, true); return 'wing'; } const k = w.rand(); return k < (how === 'missile' ? 0.55 : 0.36) * (ridden(p, w) ? 0.3 : 1) ? 'burst' : k < 0.68 ? 'tail' : 'burn';
  },
  // without a wing it rolls towards the side that is missing; without a tail it goes over its nose
  wreck(p, loss, w) {
    const own = ridden(p, w), r = own ? own : w.rand, D = p.dmg, side = D.cut[1] < D.cut[2] ? -1 : D.cut[2] < D.cut[1] ? 1 : r() < 0.5 ? -1 : 1;
    if (own) return { t: 0, loss, own: true, drag: loss === 'tail' ? 0.15 : 0.07, spin: loss === 'wing' ? v3(-0.08, (r() - 0.5) * 0.3, side * (1.5 + r() * 1.2)) : loss === 'tail' ? v3((r() < 0.75 ? -1 : 1) * (0.9 + r() * 0.7), (r() - 0.5) * 0.5, (r() - 0.5) * 0.7) : v3(0, (r() - 0.5) * 0.25, (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.6)), burst: false, life: 26 };
    return { t: 0, loss, drag: loss === 'tail' ? 0.42 : 0.16, spin: loss === 'wing' ? v3((r() - 0.5) * 1.2, (r() - 0.5) * 1.4, side * (4.2 + r() * 3.4)) : loss === 'tail' ? v3((r() < 0.75 ? -1 : 1) * (2.6 + r() * 2.4), (r() - 0.5) * 2, (r() - 0.5) * 2.5) : v3((r() - 0.5) * 2.4, (r() - 0.5) * 2, (r() < 0.5 ? -1 : 1) * (2 + r() * 5)), burst: loss === 'burst', life: 7 + r() * 5 };
  },
  // a dead plane tumbles down burning until it hits something
  fall(p, dt, w) {
    const k = p.wreck, V = p.vel.length(); k.t += dt; p.vel.multiplyScalar(Math.exp(-k.drag * dt)); p.vel.y -= G0 * dt * 1.4; p.pos.addScaledVector(p.vel, dt); if (k.own && k.loss !== 'tail' && V > 20) p.w.lerp(_b.crossVectors(p.f, _b.copy(p.vel).multiplyScalar(1 / V)).applyQuaternion(_qi.copy(p.q).conjugate()).multiplyScalar(1.1).add(k.spin), 1 - Math.exp(-1.2 * dt)); /* (its nose follows the way it falls) */ else p.w.lerp(k.spin, 1 - Math.exp(-1.2 * dt));
    _dq.setFromAxisAngle(_a.copy(p.w).normalize(), p.w.length() * dt); p.q.multiply(_dq).normalize(); axes(p); p.V = V; p.abk = 0; p.pow = 0;
    const g = w.ground(p.pos.x, p.pos.z); if (p.pos.y < g + 1) { p.pos.y = g + 1; p.gone = true; p.wreck = null; w.emit('crash', { p, pos: p.pos.clone() }); } else if (k.t > k.life) { p.gone = true; p.wreck = null; w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone(), q: p.q.clone() }); }
  }
};
