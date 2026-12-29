/* Helicopters: how they fly and what a hit does to them. The rotor pulls along the machine's own up, so to go somewhere it has to lean that way; the
   flight computer does the leaning. You (or the computer pilot) only say how fast to go: ctl.fwd, ctl.side (-1..1, as seen along ctl.aim), ctl.up, and
   where to look: ctl.aim, a direction, and ctl.at, the place that is. Let go of everything and it stops and keeps its height above the ground.
   The gun under the nose follows ctl.at by itself, and so do the rockets as far as the nose points roughly there.
   KINDS.heli at the bottom is what the fight in sim.js calls. p.hl holds everything only a helicopter has:
     gy, gp  where the gun points (from the nose)   turn  how far the rotor has turned   hold  the height it keeps   ref  the ground it keeps it above
     mast    how badly the rotor is hurt (1: it breaks)   yaw  how fast it is turning   load  how hard the rotor is pulling, in g
     want    where the gun should point, miss  by how much it doesn't yet */
'use strict';
const _w1 = v3(), _w2 = v3(), _w3 = v3(), _w4 = v3(), _w5 = v3(), _w6 = v3(), _w7 = v3(), _wq = new Q4();
/* How much a rocket that leaves a hovering helicopter falls on its way, every 100 m: how far above the target it has to be pointed. */
const RKT_DROP = (() => { const K = MISSILES.rkt, L = [0]; let x = 0, y = 0, vx = 62, vy = 0; for (let t = 0, h = 1 / 240; t < 9 && L.length < 30; t += h) { const V = Math.hypot(vx, vy), a = (t > 0.12 && t < K.boost ? K.push : 0) - K.cd * V * V; vx += vx / V * a * h; vy += vy / V * a * h - G0 * h; x += vx * h; y += vy * h; if (x >= L.length * 100) L.push(-y); } return L; })();
const rktUp = d => { const i = clamp(d / 100, 0.5, RKT_DROP.length - 1.001), n = Math.floor(i); return lerp(RKT_DROP[n], RKT_DROP[n + 1], i - n) / Math.max(50, d); };
const AHEAD = [12, 25, 45, 75, 115, 165, 230, 310, 400, 500], BRAKE = 5;
// the ground it will be over in a moment, so that it climbs before the hill does
function groundAhead(p, w) { const v = p.vel; let g = w.ground(p.pos.x, p.pos.z); for (const t of [0.6, 1.3, 2.2, 3.2]) g = Math.max(g, w.ground(p.pos.x + v.x * t, p.pos.z + v.z * t) - t * 1.5); return g; }

function flyHeli(p, dt, w) {
  const T = p.spec, c = p.ctl, h = p.hl, D = p.dmg, v = p.vel, air = airAt(p.pos.y), noTail = D.cut[5] < 0.62, weak = (1 - 0.42 * Math.min(1, D.eng)) * (1 - 0.55 * Math.min(1, h.mast)), f = p.f, u = p.u;
  const ground = w.ground(p.pos.x, p.pos.z); p.agl = p.pos.y - ground - T.legs; const down = p.agl < 0.15 && !c.up && Math.abs(c.fwd) + Math.abs(c.side) < 0.1;
  // ---- how fast it should be going ----
  const look = Math.atan2(c.aim.x, -c.aim.z), S = Math.sin(look), C = Math.cos(look), a = c.fwd * (c.fwd > 0 ? T.vmax : T.vback), b = c.side * T.vside, V = Math.hypot(v.x, v.z); let wx = S * a + C * b, wz = -C * a + S * b;
  // a hill or a cliff in its way: it trades speed for height, and slows down to as much as it can climb over in time
  const want = Math.hypot(wx, wz); let up = 0, peak = -1e9, hard = V > 12 && wx * v.x + wz * v.z < V * V * 0.7 ? 0.45 : 0; if (V > 5 || want > 5) {
    const on = V > 5 ? 1 / V : 1 / want, dx = (V > 5 ? v.x : wx) * on, dz = (V > 5 ? v.z : wz) * on, y = p.pos.y - T.legs - 3.5 * ss(3, 12, Math.max(V, want * 0.5)), most = T.climb + V * 0.1; let lim = 1e3;
    for (const d of AHEAD) { if (d > V * 6 + 14) break; const g = w.ground(p.pos.x + dx * d, p.pos.z + dz * d), H = g - y; if (d < V * 2.5 + 14) peak = Math.max(peak, g); if (H <= 0) continue; const t = H / most, l = Math.max(1, d - V * 0.7); lim = Math.min(lim, t > Math.sqrt(2 * l / BRAKE) ? Math.sqrt(2 * l * BRAKE) : l / t + BRAKE * t / 2); up = Math.max(up, H / d * Math.max(V, 7)); }
    hard = Math.max(hard, clamp((V - lim) / 8, 0, 1)); const go = wx * dx + wz * dz; if (go > lim) { wx -= (go - lim) * dx; wz -= (go - lim) * dz; }
  }
  // near the ground it keeps its height above that, high up it just keeps its height
  h.ref = damp(h.ref, Math.max(groundAhead(p, w), peak), h.ref < ground ? 6 : 2.2, dt); const free = p.pos.y - T.legs - h.ref; let vy; if (c.up) { vy = c.up * (c.up > 0 ? T.climb : T.sink); h.hold = clamp(free + vy * 0.35, 0, 900); if (c.up < 0) vy = Math.max(vy, -1.6 - Math.max(0, free - 1) * 0.75); } else { if (h.hold === null) h.hold = free; if (h.hold > 140) { h.hold = null; vy = 0; } else vy = clamp((h.hold - free) * 1.1, -T.sink * 0.8, T.climb * 1.15); }
  if (up > Math.max(0, vy)) vy = Math.min(up * 1.15 + 1, T.climb + V * 0.2);
  // ---- the pull that takes ----
  const drag = G0 * Math.tan(T.tilt * 0.72 * DEG) / (T.vmax * T.vmax), top = G0 * Math.tan(lerp(T.tilt, 46, hard) * DEG) * (0.35 + 0.65 * weak); let ax = (wx - v.x) * 0.72 + v.x * V * drag, az = (wz - v.z) * 0.72 + v.z * V * drag; const al = Math.hypot(ax, az); if (al > top) { ax *= top / al; az *= top / al; } const ay = clamp((vy - v.y) * 1.9, -7.5, 9);
  if (down) ax = az = 0; _w1.set(ax, G0 + ay, az); const need = _w1.length(); _w2.copy(_w1).multiplyScalar(1 / need);
  // ---- lean and turn ----
  const e = _w3.copy(u).cross(_w2), s = e.length(), lean = Math.atan2(s, u.dot(_w2)); if (s > 1e-6) e.multiplyScalar(Math.min(lean * 4.6, 1.75) / s); else e.set(0, 0, 0);
  const head = Math.atan2(f.x, -f.z), off = wrapPi(look - head), turn = noTail ? 0 : clamp(off * 3.4, -1, 1) * T.turn * (1 - 0.45 * ss(25, T.vmax, V)); if (noTail) h.yaw = damp(h.yaw, -5.2 * (1 - 0.65 * ss(18, 55, V)), 0.8, dt); else h.yaw = damp(h.yaw, down ? 0 : turn, 5.5, dt); e.y -= h.yaw;
  // shaking: a rotor with holes in it, or full tilt
  if (h.mast > 0.05 || p.buf) { const k = h.mast * 0.5; e.x += Math.sin(p.age * 31) * k; e.z += Math.cos(p.age * 27) * k; }
  _wq.copy(p.q).conjugate(); e.applyQuaternion(_wq); const snap = noTail ? 3 : 6.5; p.w.x = damp(p.w.x, e.x, snap, dt); p.w.y = damp(p.w.y, e.y, 9, dt); p.w.z = damp(p.w.z, e.z, snap, dt);
  const l = p.w.length(); if (l > 1e-6) { _dq.setFromAxisAngle(_w4.copy(p.w).multiplyScalar(1 / l), l * dt); p.q.multiply(_dq).normalize(); axes(p); }
  // ---- forces ----
  const max = T.lift * G0 * weak * Math.min(1, air * 1.05), pull = clamp(_w1.dot(p.u), 0.15 * G0, max); h.load = damp(h.load, pull / G0, 8, dt); p.acc.copy(p.u).multiplyScalar(pull); p.acc.y -= G0; p.acc.x -= v.x * V * drag; p.acc.z -= v.z * V * drag; p.acc.y -= v.y * Math.abs(v.y) * 0.006; v.addScaledVector(p.acc, dt); p.pos.addScaledVector(v, dt);
  p.V = v.length(); p.M = p.V / SOUND; if (p.V > 2) p.vh.copy(v).multiplyScalar(1 / p.V); else p.vh.copy(p.f); p.lift.copy(p.u); p.gs = h.load; p.pow = damp(p.pow, clamp(0.45 + (h.load - 0.8) * 0.45 + V / T.vmax * 0.15, 0.3, 1), 3, dt); p.alpha = 0;
  // ---- the ground ----
  const g = w.ground(p.pos.x, p.pos.z); p.agl = p.pos.y - g - T.legs; if (p.agl < 0) { const hard = -v.y, flat = Math.hypot(v.x, v.z); if (hard > 7.5 || p.u.y < 0.78 || flat > 17) { w.kill(p, 'ground'); return; } p.pos.y = g + T.legs; if (v.y < 0) v.y = 0; const k = Math.exp(-(c.up > 0 ? 1 : 5) * dt); v.x *= k; v.z *= k; if (h.hold !== null && h.hold < 0.2 && !c.up) h.hold = 0; }
}
// what stands in its way: it brushes the tops of trees, and houses don't give
function bumpHeli(p, w) {
  const F = w.field; if (!F || p.agl > 26) return; const T = p.spec, R = T.rotor.r * 0.8, y0 = p.pos.y - T.legs; F.near(p.pos.x, p.pos.z, R + 2, o => {
    const top = o.t === 'house' || o.t === 'fort' ? o.y + o.h + (o.roof || 0) * 0.6 : o.t === 'tree' ? (o.fall || o.bush ? -1e9 : o.y + 10.5 * o.s) : o.t === 'rock' ? o.y + o.s * o.tall : -1e9; if (y0 > top || !p.alive) return; const d = F.off(o, p.pos.x, p.pos.z); if (d > (o.t === 'tree' ? R * 0.75 : R)) return;
    if (o.t === 'tree') { w.fell(o, p.vel.x || 0.1, p.vel.z || 0.1, 0.8, p); w.hurt(p, 7, null, 'ground', null, false, spotIn(p, 0, 0.3)); p.hl.mast = Math.min(0.9, p.hl.mast + 0.08); p.vel.multiplyScalar(0.75); w.emit('knock', { p, v: 6 }); return; }
    const dx = p.pos.x - o.x, dz = p.pos.z - o.z, q = Math.hypot(dx, dz) || 1, v = -(p.vel.x * dx + p.vel.z * dz) / q; if (y0 > top - 1.6) { p.pos.y = top + T.legs; if (p.vel.y < 0) p.vel.y = 1; return; } if (v > 15) { w.kill(p, 'ground'); return; } p.pos.x += dx / q * 0.25; p.pos.z += dz / q * 0.25; if (v > 0) { p.vel.x += dx / q * v * 1.4; p.vel.z += dz / q * v * 1.4; if (v > 4) { w.hurt(p, v * 1.6, null, 'ground', null, false, spotIn(p, 0, 0.3)); w.emit('knock', { p, v }); } }
  });
}
// bring the gun round to ctl.at
const flightOf = (G, d) => (Math.exp(Math.min(3, G.drag * d)) - 1) / (G.drag * G.v);      // how long a shell of gun G takes for d metres
function layChin(p, dt) {
  const T = p.spec, G = GUNS[T.gun], h = p.hl, M = KINDS.heli.muzzle(p, _w1), to = _w2.copy(p.ctl.at).sub(M), d = Math.max(20, to.length()), t = flightOf(G, d); to.multiplyScalar(1 / d); to.y += SHELL_G * t * t * 0.42 / d; to.normalize().multiplyScalar(G.v).sub(p.vel).normalize(); h.want.copy(to); _wq.copy(p.q).conjugate(); to.applyQuaternion(_wq);
  const K = T.chin, y = clamp(Math.atan2(-to.x, -to.z), -K.side * DEG, K.side * DEG), q = clamp(Math.asin(clamp(to.y, -1, 1)), -K.down * DEG, K.up * DEG), s = 2.6 * dt; h.gy += clamp(y - h.gy, -s, s); h.gp += clamp(q - h.gp, -s, s); h.miss = Math.hypot(wrapPi(Math.atan2(-to.x, -to.z) - h.gy), Math.asin(clamp(to.y, -1, 1)) - h.gp);
}

KINDS.heli = {
  air: true, solid: false,
  ctl: () => ({ fwd: 0, side: 0, up: 0, aim: v3(0, 0, -1), at: v3(0, 0, -1e3), gun: false, msl: false, flr: false, drop: false, wx: 0, roll: 0, rud: 0, thr: 0.5, ab: false, brk: 0, hard: false, glim: 99 }),
  fresh(p) {
    const T = p.spec; p.pow = 0.5; p.abk = 0; p.brk = 0; p.V = p.vel.length(); p.M = 0; p.Qr = 0; p.alpha = p.beta = 0; p.g = p.gs = 1; p.black = p.red = p.buf = 0; p.push = false; p.ammo = GUNS[T.gun].ammo; p.msl = T.msl; if (p.world && p.world.field) loadUp(p); p.rails = Array(p.msl).fill(true); p.dmg = freshDamage(); p.track = null;
    p.hl = { gy: 0, gp: -0.1, turn: p.hl ? p.hl.turn : 0, hold: null, ref: 0, mast: 0, yaw: 0, load: 1, miss: 1, want: p.f.clone() };
  },
  place(p) { p.vh.copy(p.f); p.lift.copy(p.u); p.ctl.aim.copy(p.f); p.ctl.at.copy(p.pos).addScaledVector(p.f, 900); if (p.world) p.hl.ref = p.world.ground(p.pos.x, p.pos.z); },
  move(p, dt, w) { p.hl.turn += p.spec.rotor.rpm / 60 * TAU * dt; flyHeli(p, dt, w); if (!p.alive) return; bumpHeli(p, w); if (p.alive) layChin(p, dt); },
  arms(p, dt, w) { if (p.remote) p.hl.turn += p.spec.rotor.rpm / 60 * TAU * dt; w.stream(p, GUNS[p.spec.gun], dt, p.ctl.gun && p.dmg.d[0] < 9); w.flareStep(p, dt); if (p.remote) return; w.seeker(p, dt, p.spec.seek); w.flareTaps(p, dt); if (p.store) w.stores(p, dt); },
  // where a rocket or missile is pointed: at the place it is meant for, as far as that is near enough to the nose
  nose(p) {
    const d = _w5.copy(p.ctl.at).sub(p.pos), l = Math.max(60, d.length()); d.multiplyScalar(1 / l); if (p.arm === 'rkt') d.y += rktUp(l); d.normalize(); const c = clamp(d.dot(p.f), -1, 1), o = Math.acos(c), lim = 28 * DEG; if (o > lim) { d.addScaledVector(p.f, -c); d.normalize().multiplyScalar(Math.sin(lim)).addScaledVector(p.f, Math.cos(lim)); } return d;
  },
  // how fast it leaves: along its own way, whichever way the helicopter is sliding
  leave(p, A, dir, out) { return out.copy(dir).multiplyScalar(Math.max(0, p.vel.dot(dir)) + (A === 'rkt' ? 62 : 26)); },
  muzzle(p, out) { const K = p.spec.chin, h = p.hl, a = K.at, s = Math.sin(h.gy), c = Math.cos(h.gy), q = Math.cos(h.gp) * K.len; return out.copy(p.pos).addScaledVector(p.r, a[0] - s * q).addScaledVector(p.u, a[1] + Math.sin(h.gp) * K.len).addScaledVector(p.f, -a[2] + c * q); },
  aim(p) { const h = p.hl, q = Math.cos(h.gp); return _w6.copy(p.f).multiplyScalar(Math.cos(h.gy) * q).addScaledVector(p.r, -Math.sin(h.gy) * q).addScaledVector(p.u, Math.sin(h.gp)); },
  heat(p, from) { _h.copy(p.pos).sub(from).normalize(); const tail = 0.5 + 0.5 * _h.dot(p.f); return p.spec.heat * (0.45 + 0.4 * p.pow) * (0.55 + 0.45 * tail) * (0.7 + 0.3 * Math.max(0, _h.y)); },
  struck(q, b, bv, dt, w) {
    _qi.copy(q.q).conjugate(); _a.copy(b.old).sub(q.pos).addScaledVector(q.vel, dt).applyQuaternion(_qi); _b.copy(b.pos).sub(q.pos).applyQuaternion(_qi); const G = b.round, pad = G ? 0.15 : b.own.human ? 0.9 : 0.4, T = q.spec;
    if (!slab(_a, _b, 0.85 + pad, 1.45 + pad, T.len * 0.52 + pad)) { // the rotor: a thin disc that most shells pass
      if (w.rand() > 0.16) return false; const R = T.rotor, t = (R.y - _a.y) / (_b.y - _a.y || 1e-9); if (t < 0 || t > 1) return false; const x = _a.x + (_b.x - _a.x) * t, z = _a.z + (_b.z - _a.z) * t - R.z; if (x * x + z * z > R.r * R.r) return false; b.own.hits++; w.hurt(q, b.dmg * 0.5, b.own, G ? 'shell' : 'gun', b.pos, false, { x: 0, y: R.y - 0.3, z: R.z, zone: 0, u: 0.35, mast: 1 }); return true; }
    b.own.hits++; const s = spotOn(q, _a, _b); if (G) { w.hurt(q, G.he ? 90 : 78, b.own, 'shell', b.pos, false, s); if (G.he) w.explode(b.pos.clone(), G.he, b.own, 'shell', q); } else w.hurt(q, b.dmg * Math.pow(Math.min(1, bv / b.v0), 1.6), b.own, 'gun', b.pos, false, s); return true;
  },
  fuse(t, m, near, w) {
    m.hit = true; m.own.mslHits++; const at = _b.clone().add(t.pos); w.emit('boom', { pos: at, size: 1, m, vel: t.vel.clone() }); _qi.copy(t.q).conjugate(); const L = _b.clone().applyQuaternion(_qi), r = w.rand, k = r(), zone = k < 0.42 ? 5 : k < 0.62 ? (L.x > 0 ? 1 : 2) : 0, p = spotIn(t, zone, zone === 5 ? 0.2 + r() * 0.5 : zone ? 0.5 : 0.35 + r() * 0.35);
    p.big = true; p.bits = []; for (let i = 0; i < 7; i++) { const q = spotOn(t, _a.copy(L).normalize().multiplyScalar(7), _b.set((r() - 0.5) * 2, (r() - 0.5) * 1.6, (r() - 0.5) * t.spec.len * 0.8), {}); p.bits.push([q.x, q.y, q.z]); } w.hurt(t, 80 * (1 - 0.6 * ss(2.5, m.k.near, near)), m.own, 'missile', at, false, p);
  },
  shock(q, pos, d, E, by, how, w) { _qi.copy(q.q).conjugate(); w.hurt(q, E.dmg * (1 - d / E.r), by, how, pos, false, spotOn(q, _a.copy(pos).sub(q.pos).applyQuaternion(_qi), _b.set(0, 0, 0))); },
  wear(p, s, dmg, by, how, w) {
    const D = p.dmg, z = s.zone, k = dmg / ((z === 5 ? 0.46 : z ? 0.36 : 9) * p.hpMax); D.any = true; D.at[z] = (D.at[z] * D.d[z] + s.u * k) / (D.d[z] + k || 1); D.d[z] += k; if (s.mast || !z && s.y > 0.9) p.hl.mast = Math.min(1, p.hl.mast + dmg / (0.7 * p.hpMax)); if (!z && s.z > -0.8) D.eng = Math.min(1, D.eng + dmg / (0.75 * p.hpMax));
    if (z && D.d[z] >= 1) w.tear(p, z, clamp(D.at[z] + (w.rand() - 0.5) * 0.12, 0.12, 0.8), by, how); if (p.alive && p.hl.mast >= 1 && w.auth(p, by)) w.kill(p, how, by);
  },
  feel(p) { p.dmg.any = true; },
  // with half a wing gone, what hung there is gone too. Without a tail it still flies, round and round
  parted(p, z, u, quiet) { const S = p.store; if (z < 3 && !quiet) { if (S) for (const k of ['agm', 'rkt']) S[k] = Math.floor(S[k] / 2); } return false; },
  loss(p, how, w) { if (how === 'ground' || how === 'bump') return 'burst'; if (p.dmg.cut[5] < 0.62) return 'spin'; const r = w.rand(); if (how === 'missile' || how === 'shell') return r < 0.6 ? 'burst' : 'spin'; if (r < 0.45) { w.tear(p, 5, 0.25 + r, null, how, true); return 'spin'; } return r < 0.75 ? 'burn' : 'burst'; },
  wreck(p, loss, w) { const r = w.rand; return { t: 0, loss, drag: 0.35, spin: v3((r() - 0.5) * 1.5, (loss === 'spin' ? -1 : r() - 0.5) * (3.6 + r() * 2.5), (r() - 0.5) * 1.5), burst: loss === 'burst', life: 14 }; },
  // the rotor still turns a little, so it comes down slower than a stone, round and round
  fall(p, dt, w) {
    const k = p.wreck; k.t += dt; p.hl.turn += p.spec.rotor.rpm / 60 * TAU * dt * Math.exp(-k.t * 0.25); p.vel.multiplyScalar(Math.exp(-k.drag * dt)); p.vel.y -= G0 * dt * (k.loss === 'spin' ? 0.62 : 0.95); p.pos.addScaledVector(p.vel, dt); p.w.lerp(k.spin, 1 - Math.exp(-1.6 * dt)); const l = p.w.length(); if (l > 1e-6) { _dq.setFromAxisAngle(_a.copy(p.w).multiplyScalar(1 / l), l * dt); p.q.multiply(_dq).normalize(); axes(p); } p.V = p.vel.length(); p.pow = 0;
    const g = w.ground(p.pos.x, p.pos.z); if (p.pos.y < g + 1) { p.pos.y = g + 1; p.gone = true; p.wreck = null; w.emit('crash', { p, pos: p.pos.clone() }); } else if (k.t > k.life) { p.gone = true; p.wreck = null; w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone(), q: p.q.clone() }); }
  }
};
