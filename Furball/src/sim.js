/* The fight itself, with no graphics in it: how planes fly (fly), the autopilot that points them (steer), guns, heat-seekers,
   flares and damage (World). It runs in fixed steps of 1/60 s and tells the rest of the game what happened through world.ev.
   test/ runs it in Node, thousands of steps a second. */
'use strict';
const STEP = 1 / 60;
const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _e = v3(), _f = v3(), _h = v3(), _vb = v3(), _om = v3(), _wd = v3(), _qi = new Q4(), _dq = new Q4();
let NEXT_ID = 1;

class Plane {
  constructor(jet, team, name) {
    this.id = NEXT_ID++; this.jet = JETS[jet]; this.team = team; this.name = name || this.jet.n;
    this.pos = v3(); this.vel = v3(0, 0, -200); this.q = new Q4(); this.w = v3();          // where, how fast, which way up, turning how fast (own axes)
    this.f = v3(0, 0, -1); this.u = v3(0, 1, 0); this.r = v3(1, 0, 0); this.lift = v3(0, 1, 0); this.acc = v3(); this.vh = v3(0, 0, -1);
    this.ctl = { wx: 0, roll: 0, rud: 0, thr: 0.8, ab: false, brk: 0, hard: false, gun: false, msl: false, flr: false, glim: 99 };
    this.pilot = null; this.human = false; this.remote = false;
    this.kills = 0; this.deaths = 0; this.assists = 0; this.shots = 0; this.hits = 0; this.fired = 0; this.mslHits = 0; this.hurtDone = 0;
    this.reset();
  }
  reset() {
    const J = this.jet;
    this.alive = true; this.gone = false; this.wreck = null; this.hp = this.hpMax = J.hp * (this.tough || 1); this.pow = 0.8; this.abk = 0; this.w.set(0, 0, 0);
    this.V = this.vel.length(); this.M = this.V / SOUND; this.Qr = 1; this.alpha = 0; this.beta = 0; this.g = 1; this.gs = 1; this.black = 0; this.red = 0; this.buf = 0; this.push = false; this.brk = 0;
    this.ammo = GUNS[J.gun].ammo; this.gunHot = 0; this.gunOn = false; this.gunAcc = 0;
    this.msl = J.msl; this.mslT = 0; this.mslCd = 0; this.rails = Array(J.msl).fill(true);
    this.flr = J.flr; this.flrT = 0; this.flrCd = 0; this.flrQ = 0; this.flrN = 0;
    this.tgt = null; this.lockT = 0; this.locked = false; this.seeing = false;
    this.dmg = freshDamage(); this.life = (this.life || 0) + 1; this.hitBy = new Map(); this.lastHit = null; this.safeT = 0; this.age = 0; this.agl = 1000; this.track = null;
  }
  // put it in the air at pos, flying along dir at speed v
  place(pos, dir, v) {
    this.pos.copy(pos); const m = new THREE.Matrix4().lookAt(v3(), dir, Math.abs(dir.y) > 0.95 ? v3(1, 0, 0) : v3(0, 1, 0)); this.q.setFromRotationMatrix(m);
    this.vel.copy(dir).normalize().multiplyScalar(v); this.reset(); axes(this); this.vh.copy(this.f); this.lift.copy(this.u); return this;
  }
}
function axes(p) { p.f.set(0, 0, -1).applyQuaternion(p.q); p.u.set(0, 1, 0).applyQuaternion(p.q); p.r.set(1, 0, 0).applyQuaternion(p.q); }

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
  const J = p.jet, c = p.ctl, v = p.vel, V = Math.max(1, v.length()), h = p.pos.y, air = airAt(h), Qr = air * (V / J.vc) ** 2, M = V / SOUND;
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
  if (el > 1e-4) _e.multiplyScalar(Math.min(av * 1.9 * V, p.jet.gMax * G0) / el); else _e.set(0, 0, 0).addScaledVector(L, cv < 0 ? p.jet.gMax * G0 : 0);
  if (rate) _e.addScaledVector(_f.copy(rate).cross(dir), V);
  _e.y += G0; _e.addScaledVector(vh, -_e.dot(vh));
  _f.copy(vh).cross(L);                                                   // to the right of the lift
  let up = _e.dot(L), side = _e.dot(_f); const m = Math.hypot(up, side) / G0;
  // a little below the nose: push. A lot: roll over and pull.
  p.push = up < 0 && m < (p.push ? 2.7 : 1.9) && ang < 0.5; if (p.push) { up = -up; side = -side; }
  const re = Math.atan2(side, up);
  c.roll = clamp(re * 4.4 / p.jet.rollR, -1, 1) * ss(0.04, 0.45, m);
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
  const k = V / G0 * (0.32 + 1.58 * ss(0.026, 0.28, av)), g = Math.min(1, p.jet.gMax / Math.max(0.1, k * av)); let nx = k * g * ex, ny = k * g * ey + Math.sqrt(Math.max(0, 1 - vh.y * vh.y));
  if (rate) { _sv.copy(rate).cross(dir).multiplyScalar(V / G0); nx += _sv.dot(_sr); ny += _sv.dot(_su); }
  const need = Math.atan2(nx, ny), now = Math.atan2(L.dot(_sr), L.dot(_su)), m = Math.hypot(nx, ny); let to = need;
  // it would have to roll over for this: only when the move is a big one, or it is on its back already (the top of a loop)
  p.push = false; if (Math.abs(need) > 1.72 && !(Math.abs(now) > 2 && Math.abs(wrap(need - now)) < 0.95) && av < (p.pushing ? 0.95 : 0.78)) { p.push = Math.abs(ex) < Math.abs(ey) * lerp(3, 0.85, ss(0.1, 0.32, av)) * (p.pushing ? 1.35 : 1); if (p.push) to = clamp(ex * 1.8, -0.45, 0.45); } p.pushing = p.push;
  let re = to - now; if (Math.abs(re) > Math.PI && (Math.abs(now) > 2.1 || Math.abs(to) > 2.1)) re = wrap(re);
  c.roll = clamp(re * 3.7 / p.jet.rollR, -1, 1) * (p.push ? 1 : ss(0.04, 0.4, m));
  let wx = ang * _d.y / hyp * 3.7; if (rate) wx += rate.dot(p.r); if (wx < 0 && !p.push && ang > 0.12) wx = 0;
  // a small correction is a gentle pull, a long way round is all it has
  c.glim = c.hard ? 99 : lerp(6.6, p.jet.gMax, ss(0.08, 0.5, ang)); c.wx = wx; c.rud = clamp(ang * _d.x / hyp * 7.5, -1, 1) * (1 - ss(0.14, 0.4, ang)); p.off = ang; return ang;
}
// throttle, burner and brakes to get to a speed
function goSpeed(p, want, burn = true) { const c = p.ctl, d = want - p.V; c.thr = clamp(0.62 + d * 0.03, 0, 1); c.ab = burn && d > 14; c.brk = d < -26 ? clamp((-d - 26) / 40, 0, 1) : 0; }

// shells drop faster than they really would: guns are for close up
const SHELL_G = G0 * 2.2;
/* Where to point the gun so a shell fired now meets the target: solved as seen from the shooter. Fills out, returns the time of flight. */
function leadDir(p, t, v0, out) {
  const d0 = _h.copy(t.pos).sub(p.pos).length(), kd = GUNS[p.jet.gun].drag; let k = clamp(d0 / v0, 0.02, 4);
  for (let i = 0; i < 7; i++) {
    out.copy(t.pos).sub(p.pos).addScaledVector(t.vel, k); const q = k * k / 2; if (t.acc) out.addScaledVector(t.acc, q * 0.9); out.y += SHELL_G * q * 0.86;
    // how fast it has to leave to be there after k seconds, slowed down by the air on the way
    const l = out.length(), s0 = (Math.exp(Math.min(4, kd * l)) - 1) / (kd * k); out.multiplyScalar(s0 / l).sub(p.vel); k = clamp(k * Math.pow(out.length() / v0, 0.85), 0.02, 4);
  }
  out.normalize(); return d0 > 0 ? k : 0;
}
// 0 = I am straight behind it, PI = it is coming straight at me
const aspect = (me, t) => { _h.copy(t.pos).sub(me.pos).normalize(); return Math.acos(clamp(_h.dot(t.vh), -1, 1)); };
const offNose = (me, t) => { _h.copy(t.pos).sub(me.pos).normalize(); return Math.acos(clamp(_h.dot(me.f), -1, 1)); };
// how brightly a heat-seeker at `from` sees it: engines, burner, and how much of the hot end it is looking at
function heatOf(t, from) { _h.copy(t.pos).sub(from).normalize(); const tail = 0.5 + 0.5 * _h.dot(t.f); return t.jet.heat * (0.34 + 0.5 * t.pow + 1.15 * t.abk) * (0.2 + 0.95 * tail * tail); }

const LOCK = { min: 260, max: 3600, time: 0.95 }, MSL = { boost: 2.5, push: 285, lag: 0.17, gMax: 31, cd: 0.000072, life: 12, near: 9.5, gimbal: 68 * DEG };

class World {
  constructor(o = {}) {
    NEXT_ID = 1; this.t = 0; this.n = 0; this.planes = []; this.missiles = []; this.bullets = []; this.flares = []; this.ev = []; this.spare = [];
    this.ground = o.ground || (() => 0); this.cloudy = o.cloudy || null; this.rand = rng(o.seed || 7); this.R = o.radius || 16000; this.ceil = o.ceil || 9500; this.sun = o.sun || v3(0.3, 0.6, 0.3).normalize(); this.cx = o.cx || 0; this.cz = o.cz || 0;
    this.net = false; this.auth = () => true;                             // online (net.js): whether what happens to this plane is ours to work out
  }
  add(p) { this.planes.push(p); return p; }
  remove(p) { const i = this.planes.indexOf(p); if (i >= 0) this.planes.splice(i, 1); for (const m of this.missiles) if (m.tgt === p) m.tgt = null; for (const q of this.planes) if (q.tgt === p) q.tgt = null; }
  emit(t, o) { o.t = t; this.ev.push(o); }
  foes(p) { return this.planes.filter(q => q.alive && q.team !== p.team); }
  // can one see the other: hills block everything, clouds block heat-seekers and eyes
  clear(a, b, clouds = true) {
    const d = a.distanceTo(b), n = clamp(Math.ceil(d / 260), 2, 18);
    for (let i = 1; i < n; i++) { const k = i / n, x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), z = lerp(a.z, b.z, k); if (y < 2600 && y < this.ground(x, z)) return false; }
    return !(clouds && this.cloudy && this.cloudy(a, b) > 0.6);
  }

  step(dt = STEP) {
    this.t += dt; this.n++;
    for (const p of this.planes) {
      p.age += dt;
      if (p.remote) { if (p.safeT > 0) p.safeT -= dt; if (!p.alive) { if (p.wreck) this.fall(p, dt); continue; } p.remote.step(dt, this); if (!p.gone) this.weapons(p, dt); continue; }
      if (!p.alive) { if (p.wreck) this.fall(p, dt); continue; }
      if (p.pilot) p.pilot.step(dt);
      fly(p, dt / 2); fly(p, dt / 2);
      const gy = this.ground(p.pos.x, p.pos.z); p.agl = p.pos.y - gy;
      if (p.agl < 2.5) { p.pos.y = gy + 1; this.kill(p, 'ground'); continue; }
      if (p.safeT > 0) p.safeT -= dt;
      if (p.dmg.weak) { const D = p.dmg; D.over = p.gs > D.gMax + 1.5 ? D.over + dt : 0; if (D.over > 0.3) { const z = D.d[1] > D.d[2] ? 1 : 2; D.over = 0; this.tear(p, z, clamp(D.at[z], 0.2, 0.7), p.lastHit && p.lastHit.by, 'gun'); if (!p.alive) continue; } }
      this.weapons(p, dt);
    }
    this.bump(); this.moveBullets(dt); this.moveFlares(dt); for (let i = 0; i < 2; i++) this.moveMissiles(dt / 2);
  }

  // ---- guns, the seeker, missiles and flares of one plane ----
  weapons(p, dt) {
    const c = p.ctl, G = GUNS[p.jet.gun];
    // the gun fires in a stream; it reloads itself slowly when it has been quiet for a while
    const on = c.gun && p.ammo > 0 && p.alive; if (on !== p.gunOn) { p.gunOn = on; this.emit(on ? 'gunOn' : 'gunOff', { p }); }
    if (on) { p.gunAcc += dt * G.rof; p.gunHot = 2.2; while (p.gunAcc >= 1 && p.ammo > 0) { p.gunAcc--; p.ammo--; p.shots++; this.shoot(p, G); } }
    else { p.gunAcc = 0; p.gunHot -= dt; if (p.gunHot <= 0) p.ammo = Math.min(G.ammo, p.ammo + G.ammo * dt / 16); }
    if (p.flrQ > 0) { p.flrN -= dt; if (p.flrN <= 0) { p.flrN = 0.11; p.flrQ--; this.dropFlare(p, p.flrQ % 2 ? 1 : -1); } }
    if (p.remote) return;
    // the seeker
    const t = p.tgt; if (t && (!t.alive || t.team === p.team)) { p.tgt = null; p.lockT = 0; }
    let see = false;
    if (p.tgt && p.msl > 0) { const d = p.pos.distanceTo(t.pos); if (d > LOCK.min && d < LOCK.max * clamp(0.45 + heatOf(t, p.pos) * 0.75, 0.4, 1.25) && offNose(p, t) < p.jet.seek * DEG * (p.locked ? 1.35 : 1)) { if ((this.n + p.id) % 10 === 0) p.losOk = this.clear(p.pos, t.pos); see = p.losOk !== false; } }
    p.seeing = see; p.lockT = clamp(p.lockT + (see ? dt / (LOCK.time * (p.lockSlow || 1)) : -dt * 2.4), 0, 1); const was = p.locked; p.locked = p.lockT >= 1; if (p.locked && !was) this.emit('lock', { p, q: t });
    // missiles: they come back on the rails one at a time
    p.mslCd -= dt; if (p.msl < p.jet.msl && p.rails.includes(false)) { p.mslT += dt; if (p.mslT > 15) { p.mslT = 0; p.msl++; p.rails[p.rails.indexOf(false)] = true; this.emit('reload', { p }); } }
    if (c.msl && p.msl > 0 && p.mslCd <= 0 && p.locked) { p.mslCd = 0.9; this.launch(p, p.tgt); }
    // flares: a burst is six of them
    p.flrCd -= dt; if (p.flr < p.jet.flr) { p.flrT += dt; if (p.flrT > 17) { p.flrT = 0; p.flr++; } }
    if (c.flr && p.flr > 0 && p.flrCd <= 0) { p.flr--; p.flrCd = 1.3; p.flrQ = 6; p.flrN = 0; this.emit('flares', { p }); }
  }
  shoot(p, G) {
    const b = this.spare.pop() || { pos: v3(), old: v3(), vel: v3() }, r = this.rand; _a.copy(p.f);
    // a little help for people: shells bend towards the lead mark when it is nearly on it
    if (p.assist && p.tgt && p.tgt.alive) { const d = p.pos.distanceTo(p.tgt.pos); leadDir(p, p.tgt, G.v, _b); const o = Math.acos(clamp(_a.dot(_b), -1, 1)); if (d < G.reach && o < Math.min(p.assist, 11 / d)) _a.lerp(_b, 0.62).normalize(); }
    const s = G.spread * (p.pilot && p.pilot.spray || 1), th = r() * TAU, k = Math.sqrt(r()) * s; _a.addScaledVector(p.r, Math.cos(th) * k).addScaledVector(p.u, Math.sin(th) * k).normalize();
    b.pos.copy(p.pos).addScaledVector(p.f, p.jet.len * 0.45).addScaledVector(p.r, p.jet.gunX || 0.8); b.old.copy(b.pos); b.vel.copy(p.vel).addScaledVector(_a, G.v); b.pos.addScaledVector(b.vel, r() * STEP);
    b.own = p; b.t = 0; b.life = G.life; b.dmg = G.dmg; b.v0 = b.vel.length(); b.drag = G.drag; b.n = p.shots; b.coil = !!G.coil; this.bullets.push(b);
  }
  moveBullets(dt) {
    const B = this.bullets;
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; b.t += dt; b.old.copy(b.pos); b.pos.addScaledVector(b.vel, dt); const bv = b.vel.length(); b.vel.multiplyScalar(1 - b.drag * bv * dt); b.vel.y -= SHELL_G * dt; let dead = b.t > b.life;
      if (!dead) for (const q of this.planes) {
        if (!q.alive || q === b.own || q.team === b.own.team || q.safeT > 0) continue;
        const dx = q.pos.x - b.pos.x, dy = q.pos.y - b.pos.y, dz = q.pos.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > 3600) continue;
        // the shell's path as seen from the target, against a slab round its body and wings
        _qi.copy(q.q).conjugate(); _a.copy(b.old).sub(q.pos).addScaledVector(q.vel, dt).applyQuaternion(_qi); _b.copy(b.pos).sub(q.pos).applyQuaternion(_qi);
        const pad = b.own.human ? 1.6 - 0.9 * ss(0.5, 1.3, b.t) : 0.7, J = q.jet; if (!slab(_a, _b, J.span * 0.46 + pad, 1.5 + pad, J.len * 0.5 + pad)) continue;
        dead = true; b.own.hits++; this.hurt(q, b.dmg * Math.pow(Math.min(1, bv / b.v0), 1.6), b.own, 'gun', b.pos, false, spotOn(q, _a, _b)); break;
      }
      if (!dead && b.pos.y < 2600 && (i + this.n) % 3 === 0) { const g = this.ground(b.pos.x, b.pos.z); if (b.pos.y < g) { dead = true; this.emit('splash', { pos: b.pos.clone().setY(g), water: g <= 0.01 }); } }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); if (this.spare.length < 900) this.spare.push(b); }
    }
  }
  dropFlare(p, s) {
    const f = { pos: p.pos.clone().addScaledVector(p.f, -p.jet.len * 0.3).addScaledVector(p.u, -0.8), vel: p.vel.clone().multiplyScalar(0.82).addScaledVector(p.r, s * (26 + this.rand() * 16)).addScaledVector(p.u, -22 - this.rand() * 10), t: 0, own: p, heat: 0 };
    this.flares.push(f); return f;
  }
  moveFlares(dt) {
    for (let i = this.flares.length - 1; i >= 0; i--) { const f = this.flares[i]; f.t += dt; f.vel.multiplyScalar(Math.exp(-1.05 * dt)); f.vel.y -= G0 * 0.8 * dt; f.pos.addScaledVector(f.vel, dt); f.heat = 2.7 * ss(0, 0.16, f.t) * (1 - ss(2.4, 3.6, f.t)); if (f.t > 3.8) this.flares.splice(i, 1); }
  }
  launch(p, t, id) {
    const i = p.rails.indexOf(true), m = { id: id || (p.slot === undefined ? NEXT_ID++ : p.slot * 1000 + p.fired + 1), who: t, own: p, team: p.team, tgt: t, t: 0, lost: 0, a: v3(), pos: p.pos.clone().addScaledVector(p.u, -1.4).addScaledVector(p.r, (i % 2 ? 1 : -1) * p.jet.span * 0.3), vel: p.vel.clone().addScaledVector(p.f, 28).addScaledVector(p.u, -5), dir: p.f.clone(), old: v3(), best: 1e9, warned: false };
    p.msl--; p.rails[i] = false; p.fired++; m.d0 = t.pos.distanceTo(m.pos); this.missiles.push(m); this.emit('launch', { p, q: t, m, rail: i }); return m;
  }
  moveMissiles(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i], air = airAt(m.pos.y); m.t += dt; m.old.copy(m.pos); let V = m.vel.length(), end = m.t > MSL.life || (m.lost && m.t - m.lost > 1.6) || (m.t > 4 && V < 190); const t = m.tgt;
      m.dir.copy(m.vel).multiplyScalar(1 / V); _c.set(0, 0, 0);
      if (t && !m.lost) {
        _a.copy(t.pos).sub(m.pos); const d = _a.length(), off = Math.acos(clamp(_a.dot(m.dir) / d, -1, 1)); _b.copy(t.vel).sub(m.vel); m.d = d; m.close = -_a.dot(_b) / d;
        // flares, or a wreck, or the target slipping out of its view
        if (off > MSL.gimbal && d > 40 || t.alive === false && t.jet) m.lost = m.t;
        else {
          if (t.jet && !t.remote) this.tempt(m, t, d, dt);
          // proportional navigation: turn with the line of sight, several times as fast
          _f.copy(_a).cross(_b).multiplyScalar(1 / (d * d)); if (_f.length() > 2.4 && d > 90) m.lost = m.t;
          _c.copy(_f).cross(m.dir).multiplyScalar(4.2 * Math.max(m.close, V * 0.55)); _c.y += G0; if (m.t < 0.28) _c.multiplyScalar(0.12);
          const lim = Math.min(MSL.gMax * G0, 0.00066 * V * V * air), l = _c.length(); if (l > lim) _c.multiplyScalar(lim / l);
        }
      }
      m.a.lerp(_c, 1 - Math.exp(-dt / MSL.lag)); const side = m.a.length() / (MSL.gMax * G0); m.burn = m.t > 0.12 && m.t < MSL.boost;
      m.vel.addScaledVector(m.a, dt).addScaledVector(m.dir, dt * ((m.burn ? MSL.push : 0) - MSL.cd * V * V * air - side * side * 55)); if (!t || m.lost) m.vel.y -= G0 * dt; m.pos.addScaledVector(m.vel, dt);
      // the fuse: how close did it pass within this step, as seen from the target
      if (t && t.jet && t.alive && !t.remote && !end) { _a.copy(m.old).sub(t.pos).addScaledVector(t.vel, dt); _b.copy(m.pos).sub(t.pos); const near = segPoint(_a, _b); if (near < MSL.near && m.t > 0.25 && _b.dot(_h.copy(m.vel).sub(t.vel)) > 0) { this.blast(m, t, near); end = true; } }
      if (!end && m.pos.y < 2600 && m.pos.y < this.ground(m.pos.x, m.pos.z)) { end = true; this.emit('boom', { pos: m.pos.clone(), size: 0.7, m, land: true }); }
      if (end) { this.missiles.splice(i, 1); if (t && t.jet && !m.hit) this.emit('missed', { m, q: t }); this.emit('mslEnd', { m }); }
    }
  }
  // does a flare (or the sun) pull the seeker away? It depends on how bright the target is next to it
  tempt(m, t, d, dt) {
    if (m.t < 0.35 || m.own.pilot && m.own.pilot.sure) return; const ht = heatOf(t, m.pos) / (d * d); let hot = 0, which = null;
    for (const f of this.flares) { if (f.own.team === m.team || !f.heat) continue; const e = _d.copy(f.pos).sub(m.pos).length(); if (e > d * 1.35 + 60) continue; const off = Math.acos(clamp(_d.dot(_a) / (e * d), -1, 1)); if (off > 0.085 + 9 / d) continue; const h = f.heat / (e * e); if (h > hot) { hot = h; which = f; } }
    if (!which) return; const r = hot / (ht * (m.own.jet.gen === 'Near future' ? 1.5 : 1)); if (this.rand() < 0.72 * r / (1.8 + r) * dt) { m.tgt = which; m.fooled = true; this.emit('fooled', { m, q: t }); }
  }
  // a warhead goes off beside a jet: most of it goes into one part, splinters into everything on that side
  blast(m, t, near) {
    m.hit = true; m.own.mslHits++; const at = _b.clone().add(t.pos); this.emit('boom', { pos: at, size: 1, m, vel: t.vel.clone() });
    _qi.copy(t.q).conjugate(); const L = _b.clone().applyQuaternion(_qi), r = this.rand, H = HAS[t.jet.id], s = L.x + (r() - 0.5) * 2.5 > 0 ? 0 : 1, k = r(), tail = H[3] && t.dmg.cut[3 + s] > 0.3 ? 3 + s : H[7] ? 7 + s : 5, zone = k < 0.64 ? 1 + s : k < 0.78 ? tail : k < 0.86 ? (H[6] ? 5 + s : 5) : 0, p = spotIn(t, zone, zone ? 0.12 + r() * 0.62 : 0.5 + r() * 0.35);
    p.big = true; p.bits = []; for (let i = 0; i < 9; i++) { const q = spotOn(t, _a.copy(L).normalize().multiplyScalar(9), _b.set((r() - 0.5) * t.jet.span * 0.8, (r() - 0.5) * 1.5, (r() - 0.5) * t.jet.len * 0.9), {}); p.bits.push([q.x, q.y, q.z]); }
    this.hurt(t, 84 * (1 - 0.6 * ss(2.5, MSL.near, near)), m.own, 'missile', at, false, p);
    for (const q of this.planes) if (q !== t && q.alive && q.team !== m.team) { const d = q.pos.distanceTo(m.pos); if (d < 22) { _qi.copy(q.q).conjugate(); this.hurt(q, 30 * (1 - d / 22), m.own, 'missile', m.pos, false, spotOn(q, _a.copy(m.pos).sub(q.pos).applyQuaternion(_qi), _b.set(0, 0, 0))); } }
  }

  // s: the place it was hit (spotOn). told: another machine worked it out
  hurt(p, dmg, by, how, pos, told, s) {
    if (!p.alive || p.safeT > 0) return; if (this.net && !told && (how === 'gun' ? by && by.remote : p.remote)) return; // online: that is decided elsewhere
    if (by) { if (!told) dmg *= by.hits_ || 1; by.hurtDone += Math.min(dmg, p.hp); }
    const tell = { p, by, how, dmg, pos: pos ? pos.clone() : p.pos.clone(), s: s || null }; if (!this.auth(p, by)) { this.emit('claim', tell); return; }
    p.hp -= dmg; if (by) { p.hitBy.set(by, (p.hitBy.get(by) || 0) + dmg); p.lastHit = { by, t: this.t, how }; } this.emit('hit', tell);
    if (s) this.wear(p, s, dmg * (how === 'missile' ? 1.35 : 1), by, how); if (p.alive && p.hp <= 0) this.kill(p, how, by);
  }
  // the part that was hit gets weaker, until it comes off
  wear(p, s, dmg, by, how) {
    const D = p.dmg, z = s.zone, k = dmg / (HOLD[z] * p.hpMax); D.at[z] = (D.at[z] * D.d[z] + s.u * k) / (D.d[z] + k || 1); D.d[z] += k; if (!z && s.z > p.jet.len * 0.08) D.eng = Math.min(1, D.eng + dmg / (0.6 * p.hpMax)); feel(p);
    if (z && D.d[z] >= 1) this.tear(p, z, clamp(D.at[z] + (this.rand() - 0.5) * 0.12, 0.1, 0.85), by, how);
  }
  // off it comes, from u of the way along to where it ended before. Without most of a wing, or without any tail, nothing flies
  tear(p, z, u, by, how, told) {
    const D = p.dmg, from = D.cut[z]; if (u > from - 0.05) u = from * 0.5; if (from < 0.12 || u < 0) return false; D.cut[z] = u; D.d[z] = Math.min(D.d[z], 0.7); D.at[z] = u * 0.6; feel(p); this.emit('tear', { p, zone: z, u, from, by });
    // whatever hung from it is gone too
    if (z < 3) { for (let i = z - 1; i < p.rails.length; i += 2) p.rails[i] = null; p.msl = p.rails.filter(r => r === true).length; }
    if (!told && p.alive && (z < 3 && u < 0.5 || z > 2 && z < 5 && D.cut[3] < 0.4 && D.cut[4] < 0.4)) this.kill(p, how || 'gun', by); return true;
  }
  tearQuiet(p, z, u) { const D = p.dmg, from = D.cut[z]; if (u >= from) return; D.cut[z] = u; feel(p); this.emit('tear', { p, zone: z, u, from, quiet: true }); if (z < 3) for (let i = z - 1; i < p.rails.length; i += 2) p.rails[i] = null; }
  /* How it goes down: 'wing' (it lost one, and rolls into the ground), 'tail' (the back comes off, end over end), 'burst' (in pieces at once),
     'burn' (whole, on fire). */
  loss(p, how) {
    const D = p.dmg, r = this.rand(); if (how === 'ground' || how === 'bump') return 'burst'; if (D.cut[1] < 0.5 || D.cut[2] < 0.5) return 'wing'; const w = D.d[1] > D.d[2] ? 1 : 2, d = D.d[w];
    if (how === 'missile' ? r < 0.42 : d > 0.4 ? r < 0.6 : r < 0.14) { this.tear(p, d > 0.05 ? w : r < 0.1 ? 1 : 2, d > 0.05 ? clamp(D.at[w], 0.1, 0.42) : 0.16 + r * 0.4, null, how, true); return 'wing'; } const k = this.rand(); return k < (how === 'missile' ? 0.55 : 0.36) ? 'burst' : k < 0.68 ? 'tail' : 'burn';
  }
  kill(p, how, by, told) {
    if (!p.alive) return; p.alive = false; p.hp = 0; p.deaths++; p.ctl.gun = false; if (p.gunOn) { p.gunOn = false; this.emit('gunOff', { p }); }
    // flying into the ground with someone on you counts as theirs
    if (!by && p.lastHit && this.t - p.lastHit.t < 14) by = p.lastHit.by;
    if (!by && how === 'ground' && !told) { let best = 1500; for (const q of this.foes(p)) { const d = q.pos.distanceTo(p.pos); if (d < best && offNose(q, p) < 0.6) { best = d; by = q; } } }
    const helped = told ? told.helped : []; if (by && !told) { by.kills++; for (const [q, d] of p.hitBy) if (q !== by && q.team === by.team && d > p.hpMax * 0.22) { q.assists++; helped.push(q); } }
    const r = this.rand, loss = told ? told.loss : this.loss(p, how), whole = loss === 'burst', D = p.dmg, side = D.cut[1] < D.cut[2] ? -1 : D.cut[2] < D.cut[1] ? 1 : r() < 0.5 ? -1 : 1;
    // without a wing it rolls towards the side that is missing; without a tail it goes over its nose
    p.wreck = { t: 0, loss, drag: loss === 'tail' ? 0.42 : 0.16, spin: loss === 'wing' ? v3((r() - 0.5) * 1.2, (r() - 0.5) * 1.4, side * (4.2 + r() * 3.4)) : loss === 'tail' ? v3((r() < 0.75 ? -1 : 1) * (2.6 + r() * 2.4), (r() - 0.5) * 2, (r() - 0.5) * 2.5) : v3((r() - 0.5) * 2.4, (r() - 0.5) * 2, (r() < 0.5 ? -1 : 1) * (2 + r() * 5)), burst: whole, life: 7 + r() * 5 };
    this.emit('kill', { p, by, how, helped, loss, burst: whole, pos: p.pos.clone(), vel: p.vel.clone(), q: p.q.clone() }); if (how === 'ground') { p.gone = true; p.wreck = null; this.emit('crash', { p, pos: p.pos.clone() }); } else if (whole) { p.gone = true; p.wreck = null; }
    for (const q of this.planes) if (q.tgt === p) { q.tgt = null; q.lockT = 0; q.locked = false; }
  }
  // a dead plane tumbles down burning until it hits something
  fall(p, dt) {
    const w = p.wreck, V = p.vel.length(); w.t += dt; p.vel.multiplyScalar(Math.exp(-w.drag * dt)); p.vel.y -= G0 * dt * 1.4; p.pos.addScaledVector(p.vel, dt); p.w.lerp(w.spin, 1 - Math.exp(-1.2 * dt));
    _dq.setFromAxisAngle(_a.copy(p.w).normalize(), p.w.length() * dt); p.q.multiply(_dq).normalize(); axes(p); p.V = V; p.abk = 0; p.pow = 0;
    const g = this.ground(p.pos.x, p.pos.z); if (p.pos.y < g + 1) { p.pos.y = g + 1; p.gone = true; p.wreck = null; this.emit('crash', { p, pos: p.pos.clone() }); } else if (w.t > w.life) { p.gone = true; p.wreck = null; this.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone(), q: p.q.clone() }); }
  }
  // two enemies in the same place
  bump() {
    const P = this.planes; for (let i = 0; i < P.length; i++) { const a = P[i]; if (!a.alive || a.safeT > 0) continue; for (let j = i + 1; j < P.length; j++) { const b = P[j]; if (!b.alive || b.team === a.team || b.safeT > 0) continue; const x = a.pos.x - b.pos.x, y = a.pos.y - b.pos.y, z = a.pos.z - b.pos.z; if (x * x + y * y + z * z < 64) { if (this.auth(a)) this.kill(a, 'bump', b); if (this.auth(b)) this.kill(b, 'bump', a); } } }
  }
}
// does the line a-b cross the box of half sizes X, Y, Z round the middle
function slab(a, b, X, Y, Z) {
  let t0 = 0, t1 = 1; for (const [p, q, s] of [[a.x, b.x, X], [a.y, b.y, Y], [a.z, b.z, Z]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (Math.abs(p) > s) return false; continue; } let u = (-s - p) / d, w = (s - p) / d; if (u > w) { const k = u; u = w; w = k; } if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return false; } return true;
}
// closest the line a-b comes to the middle
function segPoint(a, b) { _h.copy(b).sub(a); const l = _h.lengthSq(), k = l > 0 ? clamp(-a.dot(_h) / l, 0, 1) : 0; return _h.multiplyScalar(k).add(a).length(); }
