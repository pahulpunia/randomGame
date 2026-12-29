/* Tanks: how they drive (a heavy body on springs, one under every road wheel, pushed by its tracks), how turret and gun follow the aim, loading and
   firing, and what happens inside after a hit (armour.js says what was hit): crew that change seats, tracks that get mended, fires, shells that go up.
   KINDS.tank at the bottom is what the fight in sim.js calls. p.tk holds everything only a tank has:
     yaw, pit    where the turret and the gun point (from the hull)     sp   how far each spring is pressed in     run  how far each track has turned
     mods        what every part inside and outside can still take (in the order of Armour.of(id).mods)   off  [left, right] track broken
     round       which of its rounds is in the gun     loadT  seconds until it is     ammo  how many are left     fire  burning     mend  being repaired */
'use strict';
const GRIP = { isles: 1, peaks: 0.72, mesa: 0.9 };
const _t1 = v3(), _t2 = v3(), _t3 = v3(), _t4 = v3(), _t5 = v3(), _t6 = v3(), _tn = v3(), _tq = new Q4();
const _P = [0, 0, 0], _D = [0, 0, 0];

// one short step of the hull. go: -1..1, turn: -1..1 (to the right)
function rollTank(p, dt, w) {
  const T = p.spec, k = p.tk, c = p.ctl, cg = T.cg, N = T.wheels.length, f = p.f, u = p.u, r = p.r, sag = 0.13, spring = G0 / (N * 2 * sag), wet = 0.62 * 2 * Math.sqrt(G0 / sag) / (N * 2);
  // the ground under it, as one slope
  const X = p.pos.x, Z = p.pos.z, e = 1.9, n = _tn.set(w.ground(X - e, Z) - w.ground(X + e, Z), 2 * e, w.ground(X, Z - e) - w.ground(X, Z + e)).normalize(), F = _t1.set(0, -G0, 0), M = _t2.set(0, 0, 0), side = [0, 0], cx = [0, 0], cz = [0, 0]; let hold = 0;
  for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) {
    const x = (s ? 1 : -1) * T.gauge / 2, z = T.wheels[i], rx = r.x * x - u.x * cg - f.x * z, ry = r.y * x - u.y * cg - f.y * z, rz = r.z * x - u.z * cg - f.z * z, gy = w.ground(X + rx, Z + rz), h = (gy - p.pos.y - ry) * n.y, q = h + sag; let push = 0;
    if (q > 0) { const v = p.vel.x + k.W.y * rz - k.W.z * ry, vy = p.vel.y + k.W.z * rx - k.W.x * rz, vz = p.vel.z + k.W.x * ry - k.W.y * rx, vn = v * n.x + vy * n.y + vz * n.z; push = Math.max(0, spring * (q + Math.max(0, q - 0.36) * 7) - wet * vn); if (push > G0) push = G0; F.addScaledVector(n, push); M.x += ry * n.z * push - rz * n.y * push; M.y += rz * n.x * push - rx * n.z * push; M.z += rx * n.y * push - ry * n.x * push; }
    k.sp[s * N + i] = clamp(q - sag, -0.16, 0.30); side[s] += push; cx[s] += rx * push; cz[s] += rz * push; hold += push;
  }
  // along the tracks and across them, on that slope
  const tf = _t3.copy(f).addScaledVector(n, -f.dot(n)).normalize(), tr = _t4.copy(tf).cross(n), v = p.vel.dot(tf), lat = p.vel.dot(tr), grip = (w.slick || 1) * T.grip, near = Math.min(1, hold / G0 * 1.4);
  if (near > 0.02) {
    const L = k.off[0], R = k.off[1], dead = k.stall || L && R, go = dead ? 0 : c.go * (L || R ? 0.35 : 1), vm = (go >= 0 ? T.vmax : T.vrev) * k.power * (w.fast || 1), want = go * vm, P = T.hp * 7.4 * k.power / 10;    // horsepower per tonne to pushing power per kilo, after what the gears eat
    let a = 0; const speeding = want !== 0 && Math.sign(want) === Math.sign(v || want) && Math.abs(want) > Math.abs(v); if (speeding) a = Math.sign(want) * Math.min(P / Math.max(2.4, Math.abs(v)), 5.2, Math.abs(want - v) * 3.5); else a = clamp((want - v) * 4, -1, 1) * (c.brake || want && Math.sign(want) !== Math.sign(v) ? 6 : go ? 2 : 2.6);
    a -= Math.sign(v) * Math.min(Math.abs(v) * 3, 0.42 * (w.soft ? w.soft(X, Z) : 1)); a = clamp(a, -grip * hold, grip * hold);
    // stopped and nobody driving: the brakes hold it on a hill
    const still = !go && Math.abs(v) < 0.5 && !dead; let pull = still ? clamp(-v * 9 - (-G0) * tf.y, -grip * hold, grip * hold) : a; if (dead && Math.abs(v) < 0.6) pull = clamp(-v * 6 + G0 * tf.y, -grip * hold, grip * hold);
    let slide = clamp(-lat * 7 + (still || Math.abs(lat) < 0.4 ? G0 * tr.y : 0), -grip * hold * 1.05, grip * hold * 1.05); _t5.copy(tf).multiplyScalar(pull).addScaledVector(tr, slide); F.add(_t5);
    // these push at the bottom of the tracks: that makes it squat, dive and lean
    const bx = hold ? (cx[0] + cx[1]) / hold : 0, bz = hold ? (cz[0] + cz[1]) / hold : 0, by = -u.y * cg; M.x += (by * _t5.z - bz * _t5.y) * 0.85; M.y += 0; M.z += (bx * _t5.y - by * _t5.x) * 0.85;
    // turning: on the spot it spins, at speed it takes a wide bend
    const dir = c.turn * (go < 0 && v < -0.3 ? -1 : 1), top = Math.min(T.turn * DEG * Math.min(1, 0.55 + 0.45 * k.power) * (L !== R ? 0.45 : 1), T.wheeled ? Math.abs(v) / 6 : 9), yawWant = dead ? 0 : -dir * Math.min(top, 5.2 / Math.max(3, Math.abs(v))) + (L !== R && go ? (R ? -1 : 1) * 0.35 * Math.abs(go) : 0), yaw = k.W.dot(n), al = clamp((yawWant - yaw) * 9, -2.7, 2.7) * near * Math.min(1.2, grip); k.aYaw = al;
    k.run[0] += (v + yaw * T.gauge / 2 * 1 + (speeding ? a * 0.05 : 0)) * dt; k.run[1] += (v - yaw * T.gauge / 2 + (speeding ? a * 0.05 : 0)) * dt; k.v = v; k.pull = a; k.yawV = yaw; M.addScaledVector(n, al * k.I.y);
  } else { k.v = v; k.pull = 0; }
  // sixty tonnes don't fly: off a bank they come down at once, and they don't end up on their roof because of one
  if (hold < 5 && p.vel.y > 1) p.vel.y -= Math.min(p.vel.y - 1, 17 * dt); { const up = u.dot(n); if (up < 0.93) { M.addScaledVector(_t6.copy(u).cross(n), (0.93 - up) * 95 + 6); k.W.multiplyScalar(Math.exp(-2.2 * dt)); } }
  // turn the push into spin round its own three axes
  p.vel.addScaledVector(F, dt); const mx = M.dot(r) / k.I.x, my = M.dot(u) / k.I.y, mz = -M.dot(f) / k.I.z; k.W.addScaledVector(r, mx * dt).addScaledVector(u, my * dt).addScaledVector(f, -mz * dt).multiplyScalar(Math.exp(-0.35 * dt));
  p.pos.addScaledVector(p.vel, dt); const l = k.W.length(); if (l > 1e-6) { _tq.setFromAxisAngle(_t5.copy(k.W).multiplyScalar(1 / l), l * dt); p.q.premultiply(_tq).normalize(); axes(p); }
  const g = w.ground(p.pos.x, p.pos.z), low = p.pos.y - cg * Math.max(0.35, u.y) - g; if (low < -0.55) { p.pos.y -= low + 0.55; if (p.vel.y < 0) p.vel.y *= 0.4; } p.agl = 0; k.hold = hold / G0;
}
// what stands in the way: trees fall, walls and bales break, houses, rocks and other tanks don't give
function bumpTank(p, dt, w) {
  const T = p.spec, k = p.tk, R = T.size[1] / 2 + 0.12, reach = T.size[0] / 2 - R, V = p.vel, speed = Math.hypot(V.x, V.z);
  const spots = [-reach, 0, reach].map(z => [p.pos.x - p.f.x * z, p.pos.z - p.f.z * z, -z]), shove = (nx, nz_, deep, at, give = 1) => { p.pos.x += nx * deep * give; p.pos.z += nz_ * deep * give; const v = V.x * nx + V.z * nz_; if (v < 0) { V.x -= nx * v * 1.05; V.z -= nz_ * v * 1.05; k.W.y += clamp((-p.f.z * at * nx + p.f.x * at * nz_) * v * -0.05, -0.5, 0.5); if (v < -5 && p.age - (k.crash || -9) > 0.6) { k.crash = p.age; w.emit('knock', { p, v: -v }); } } };
  if (w.field) w.field.near(p.pos.x, p.pos.z, T.size[0] / 2 + 1, o => {
    if (o.t === 'tree') { if (o.fall) return; const x = o.x - p.pos.x, z = o.z - p.pos.z, a = x * p.f.x + z * p.f.z, b = x * p.r.x + z * p.r.z; if (Math.abs(a) > T.size[0] / 2 + o.r || Math.abs(b) > T.size[1] / 2 + o.r + (o.bush ? 0 : 0.05)) return; if (speed < 0.7 && !o.bush) { shove(-Math.sign(a) * p.f.x, -Math.sign(a) * p.f.z, 0.02, a); return; } w.fell(o, V.x / (speed || 1), V.z / (speed || 1), clamp(speed * 0.13, 0.35, 1.3), p); if (!o.bush) { V.x *= 1 - 0.13 * o.s; V.z *= 1 - 0.13 * o.s; } return; }
    if (o.t === 'wall' || o.t === 'bale') { const x = o.x - p.pos.x, z = o.z - p.pos.z, a = x * p.f.x + z * p.f.z, b = x * p.r.x + z * p.r.z; if (Math.abs(a) > T.size[0] / 2 + 0.4 || Math.abs(b) > T.size[1] / 2 + 0.6) return; if (speed < 1.2) { shove(-Math.sign(a) * p.f.x, -Math.sign(a) * p.f.z, 0.03, a); return; } w.crush(o, p); const s = o.kind === 'stone' ? 0.86 : 0.93; V.x *= s; V.z *= s; return; }
    for (const [x, z, at] of spots) {
      if (o.t === 'rock') { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-3, q = o.s * 0.92 + R - d; if (o.s * o.tall < 0.9) continue; if (q > 0) shove(dx / d, dz / d, q, at); continue; }
      const c = Math.cos(o.yaw), s = Math.sin(o.yaw), X = x - o.x, Z = z - o.z, lx = X * c - Z * s, lz = X * s + Z * c, qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), deep = R - d; if (deep <= 0) continue; if (d < 1e-3) { const a = o.hx - Math.abs(lx), b = o.hz - Math.abs(lz); if (a < b) { ex = Math.sign(lx) || 1; ez = 0; deep = a + R; } else { ex = 0; ez = Math.sign(lz) || 1; deep = b + R; } d = 1; } ex /= d; ez /= d; shove(ex * c + ez * s, ez * c - ex * s, deep, at);
    }
  });
  for (const q of w.units) { if (q === p || q.kind !== 'tank' || q.gone || q.spec.still) continue; const X = q.pos.x - p.pos.x, Z = q.pos.z - p.pos.z; if (X * X + Z * Z > 90 || Math.abs(q.pos.y - p.pos.y) > 3) continue; const r2 = q.spec.size[1] / 2 + 0.12, h2 = q.spec.size[0] / 2 - r2; for (const [x, z, at] of spots) for (const b of [-h2, 0, h2]) { const dx = x - q.pos.x + q.f.x * b, dz = z - q.pos.z + q.f.z * b, d = Math.hypot(dx, dz) || 1e-3, deep = R + r2 - d; if (deep > 0) { const give = q.alive && !q.remote ? 0.5 * Math.min(1.6, q.spec.mass / p.spec.mass) : 1; shove(dx / d, dz / d, deep, at, give); if (q.alive && !q.remote) { q.vel.x -= dx / d * deep * 2.2; q.vel.z -= dz / d * deep * 2.2; } } } }
}
// where the gun is and where it points, in the world. x: which of two barrels
function gunLine(p, at, dir, x = 0, along = 0) { const A = Armour.of(p.spec.id), tk = p.tk; Armour.outof(A, tk, GUN, [x, 0, -along], false, _P); Armour.outof(A, tk, GUN, [0, 0, -1], true, _D); at.copy(p.pos).addScaledVector(p.r, _P[0]).addScaledVector(p.u, _P[1]).addScaledVector(p.f, -_P[2]); dir.copy(p.r).multiplyScalar(_D[0]).addScaledVector(p.u, _D[1]).addScaledVector(p.f, -_D[2]).normalize(); }
// how far above the target the gun has to point for round G to get to a place d metres away
const holdOver = (G, d) => { const t = d / (G.v * (1 - Math.min(0.4, G.drag * d * 0.5))); return G0 * t / (2 * G.v) * 1.01; };
/* Bring turret and gun round to where ctl.aim says (a direction in the world). */
function layGun(p, dt, w) {
  if (p.spec.tame) return; const T = p.spec, k = p.tk, c = p.ctl, A = Armour.of(T.id), slow = (k.mods[k.ringI] <= 0 ? 0.22 : 1) * (k.seat.gunner > 0 ? 0 : 1); if (!slow) { k.miss = 1; return; }
  _tq.copy(p.q).conjugate(); const d = _t1.copy(c.aim).applyQuaternion(_tq), yaw = Math.atan2(-d.x, -d.z), flat = Math.hypot(d.x, d.z), s = T.slew * DEG * slow, dy = wrapPi(yaw - k.yaw); k.yawR = damp(k.yawR, clamp(dy * 9, -s, s), 14, dt); if (Math.abs(k.yawR * dt) > Math.abs(dy)) k.yaw += dy; else k.yaw += k.yawR * dt; k.yaw = wrapPi(k.yaw);
  // over the engine deck it can't point down as far
  const back = Math.abs(k.yaw) > 2.2 ? 0.35 : 1, pit = clamp(Math.atan2(d.y, flat) + (c.over || 0), -T.gun.down * DEG * back, T.gun.up * DEG), l = T.lift * DEG * slow, dp = pit - k.pit; k.pitR = damp(k.pitR, clamp(dp * 11, -l, l), 18, dt); if (Math.abs(k.pitR * dt) > Math.abs(dp)) k.pit = pit; else k.pit += k.pitR * dt; k.kick = damp(k.kick, 0, 5, dt);
  gunLine(p, _t2, _t3); k.miss = Math.acos(clamp(_t3.dot(_t4.copy(c.aim)), -1, 1)); k.low = Math.atan2(d.y, flat) + (c.over || 0) < -T.gun.down * DEG * back - 0.004;
}
// what the parts that broke do to it
function tankFeel(p) {
  const k = p.tk, A = Armour.of(p.spec.id), M = k.mods; let crew = 0; k.off[0] = k.off[1] = false; k.stall = false; k.power = 1; k.noGun = false; A.mods.forEach((m, i) => { const v = M[i], t = TOUGH[m.k]; if (m.k === 'crew' && v > 0) crew++; else if (m.k === 'track' && v <= 0) k.off[m.side] = true; else if (m.k === 'engine') { if (v <= 0) k.stall = true; else k.power = Math.min(k.power, 0.55 + 0.45 * Math.min(1, v / t * 1.3)); } else if (m.k === 'gears' && v <= 0) k.stall = true; else if ((m.k === 'breech' || m.k === 'barrel') && v <= 0) k.noGun = true; }); k.crew = crew; p.hp = Math.max(p.alive ? 1 : 0, crew); p.dmg.any = M.some((v, i) => v < TOUGH[A.mods[i].k] * 0.99);
}

KINDS.tank = {
  air: false, solid: true, ground: true,
  ctl: () => ({ go: 0, turn: 0, brake: false, aim: v3(0, 0, -1), over: 0, fire: false, gun: false, msl: false, flr: false, round: 0, smoke: false, wx: 0, roll: 0, rud: 0, thr: 0, ab: false, brk: 0, hard: false, glim: 99 }),
  fresh(p) {
    const T = p.spec, A = Armour.of(T.id), n = T.wheels.length, [L, W] = T.size; p.hp = p.hpMax = T.crew; p.V = 0; p.M = 0; p.pow = 0.3; p.abk = 0; p.brk = 0; p.gs = 1; p.g = 1; p.black = p.red = p.buf = 0; p.alpha = p.beta = 0; p.ammo = T.stream ? GUNS[T.stream].ammo : 0; p.msl = T.sam || 0; p.rails = Array(T.sam || 0).fill(true);
    p.dmg = { any: false, lift: 1, weak: false, cut: [], d: [] }; p.tk = { yaw: 0, pit: 0, yawR: 0, pitR: 0, sp: new Float32Array(n * 2), run: [0, 0], v: 0, pull: 0, yawV: 0, W: v3(), I: v3((4 + L * L) / 12, (W * W + L * L) / 12, (W * W + 4) / 12 * 1.6), mods: Float32Array.from(A.mods, m => TOUGH[m.k]), off: [false, false], stall: false, power: 1, noGun: false, crew: T.crew, seat: { gunner: 0, driver: 0 }, ringI: A.mods.findIndex(m => m.k === 'ring'), gunnerI: A.mods.findIndex(m => m.n === 'Gunner'), driverI: A.mods.findIndex(m => m.n === 'Driver'), round: 0, next: 0, loadT: 0, ammo: [...(T.ammo || [])], fire: 0, mend: 0, mendOf: -1, stillT: 0, kick: 0, miss: 1, low: false, hold: 1, puffs: 2, puffT: 0, shots: 0, aYaw: 0, out: 2 };
  },
  place(p) { const w = p.world; p.vel.set(0, 0, 0); p.ctl.aim.copy(p.f).setY(0).normalize(); p.vh.copy(p.f); if (w) this.stand(p, w); },
  // set it down level with the ground where it is
  stand(p, w) { const x = p.pos.x, z = p.pos.z; if (p.spec.still) { p.q.setFromAxisAngle(YUP, Math.atan2(-p.f.x, -p.f.z)); axes(p); p.pos.y = w.ground(x, z) + p.spec.cg; return; } const e = 2, n = _t1.set(w.ground(x - e, z) - w.ground(x + e, z), 2 * e, w.ground(x, z - e) - w.ground(x, z + e)).normalize(), f = _t2.copy(p.f).setY(0).normalize(); f.addScaledVector(n, -f.dot(n)).normalize(); const r = _t3.copy(f).cross(n); p.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, n, _t4.copy(f).negate())); axes(p); p.pos.y = w.ground(x, z) + p.spec.cg * n.y; p.tk.W.set(0, 0, 0); },
  move(p, dt, w) {
    const k = p.tk, c = p.ctl; if (p.spec.still) { p.V = 0; p.vh.copy(p.f); this.inside(p, dt, w); return; } if (k.seat.driver > 0) { c.go = 0; c.turn = 0; } for (let i = 0; i < 3; i++) rollTank(p, dt / 3, w); bumpTank(p, dt, w); p.w.set(k.W.dot(p.r), k.W.dot(p.u), -k.W.dot(p.f)); p.V = p.vel.length(); p.vh.copy(p.V > 0.5 ? p.vel : p.f).normalize(); p.acc.set(0, 0, 0); p.pow = damp(p.pow, k.stall ? 0 : 0.25 + 0.75 * Math.min(1, Math.abs(c.go) * 0.85 + Math.abs(c.turn) * 0.4), 2.5, dt); layGun(p, dt, w); this.inside(p, dt, w);
    // on its roof, or under water: that is the end of it
    if (p.u.y < 0.15) { k.over = (k.over || 0) + dt; if (k.over > 6) w.kill(p, 'ground'); } else k.over = 0; if (w.ground(p.pos.x, p.pos.z) < 0.02 && w.deep && w.deep(p.pos.x, p.pos.z) > 1.7) { k.wet = (k.wet || 0) + dt; if (k.wet > 5) w.kill(p, 'ground'); } else k.wet = 0;
  },
  // the crew at work: changing seats, putting out fires, mending tracks
  inside(p, dt, w) {
    const T = p.spec, k = p.tk, A = Armour.of(T.id), M = k.mods; for (const s of ['gunner', 'driver']) if (k.seat[s] > 0) { k.seat[s] -= dt; if (k.seat[s] <= 0) { k.seat[s] = 0; w.emit('seat', { p, s }); } }
    if (k.fire > 0) { k.fire += dt; if ((w.n + p.id) % 30 === 0) { const i = A.mods.findIndex((m, i) => m.k === 'crew' && M[i] > 0 && w.rand() < 0.2); if (i >= 0) M[i] -= 5; const a = A.mods.findIndex((m, i) => m.k === 'ammo' && M[i] > 0); if (a >= 0) M[a] -= 2.2; tankFeel(p); } if (k.fire > (k.out > 0 ? 4.2 : 99)) { k.fire = 0; k.out--; w.emit('doused', { p }); } this.check(p, k.fireBy, 'fire', w); if (!p.alive) return; }
    // standing still for two seconds: somebody climbs out with a hammer
    if (T.still) return; const still = Math.abs(k.v) < 0.35 && !p.ctl.go && !k.fire; k.stillT = still ? k.stillT + dt : 0; if (k.mendOf < 0) { const L = A.mods.map((m, i) => i).filter(i => A.mods[i].k !== 'crew' && A.mods[i].k !== 'ammo' && A.mods[i].k !== 'fuel' && !ENDS.has(A.mods[i].k) && M[i] < TOUGH[A.mods[i].k] * 0.6); if (L.length && (k.stillT > 1.2 || k.off[0] || k.off[1] || k.stall)) { L.sort((a, b) => ({ track: 0, gears: 1, engine: 2, breech: 3, barrel: 4, ring: 5 })[A.mods[a].k] - ({ track: 0, gears: 1, engine: 2, breech: 3, barrel: 4, ring: 5 })[A.mods[b].k]); k.mendOf = L[0]; k.mend = 0; k.mendT = { track: 9, gears: 14, engine: 13, breech: 9, barrel: 9, ring: 8 }[A.mods[k.mendOf].k] * (T.crew > k.crew ? 1.25 : 1); } }
    if (k.mendOf >= 0) { if (still || k.off[0] && k.off[1] || k.stall) k.mend += dt * (p.swift || 1); else if (!k.off[0] && !k.off[1]) { k.mendOf = -1; k.mend = 0; } if (k.mendOf >= 0 && k.mend >= k.mendT) { const i = k.mendOf; M[i] = TOUGH[A.mods[i].k] * 0.8; k.mendOf = -1; k.mend = 0; tankFeel(p); w.emit('mended', { p, i, n: A.mods[i].n }); } }
  },
  arms(p, dt, w) {
    const T = p.spec, k = p.tk, c = p.ctl; k.puffT -= dt; if (k.puffs < 2 && (k.puffFill = (k.puffFill || 0) + dt) > 35) { k.puffFill = 0; k.puffs++; } if (c.smoke && k.puffs > 0 && k.puffT <= 0) { k.puffs--; k.puffT = 2; w.smoke(p); }
    if (T.stream) { const G = GUNS[T.stream], ok = c.gun && !k.noGun && !(k.seat.gunner > 0); w.stream(p, G, dt, ok); if (!p.remote) { w.seeker(p, dt, 30); } return; }
    if (p.remote) { if (k.loadT > 0) k.loadT -= dt; return; }
    if (k.loadT > 0) { const loader = Armour.of(T.id).mods.findIndex(m => m.n === 'Loader'), slow = loader >= 0 && k.mods[loader] <= 0 ? 0.55 : 1; k.loadT -= dt * slow * (p.swift || 1); if (k.loadT <= 0) { k.loadT = 0; w.emit('loaded', { p }); } } else if (k.next !== k.round) { k.round = k.next; k.loadT = T.load; w.emit('swap', { p }); }
    if (c.round !== k.next && k.ammo[c.round] > 0) k.next = c.round; if (c.fire && k.loadT <= 0 && !k.noGun && !(k.seat.gunner > 0) && k.ammo[k.round] > 0) this.fire(p, w);
  },
  fire(p, w, told) {      // told: { r: which round, p, d: from where and which way }
    const T = p.spec, k = p.tk; if (told) { k.round = told.r; k.ammo[told.r] = 9; } const G = ROUNDS[T.rounds[k.round]], b = w.spare.pop() || { pos: v3(), old: v3(), vel: v3() }, r = w.rand; gunLine(p, b.pos, _t3, 0, T.gun.len); k.ammo[k.round]--; k.shots++; p.shots++; k.loadT = T.load; if (k.ammo[k.next] <= 0) { const o = k.ammo.findIndex(v => v > 0); if (o >= 0) k.next = p.ctl.round = o; }
    const a = r() * TAU, s = 0.00055 * Math.sqrt(r()) * (p.pilot && p.pilot.spray || 1); _t3.addScaledVector(p.r, Math.cos(a) * s).addScaledVector(p.u, Math.sin(a) * s).normalize(); if (told) { b.pos.fromArray(told.p); _t3.fromArray(told.d).normalize(); } b.old.copy(b.pos); b.vel.copy(_t3).multiplyScalar(G.v).add(p.vel); b.own = p; b.t = 0; b.life = 6; b.round = G; b.pen = G.pen; b.dmg = 60; b.v0 = G.v; b.drag = G.drag; b.g = G0; b.n = p.shots; b.coil = false; b.id = p.shots; w.bullets.push(b);
    // the whole tank rocks back
    const kick = 0.030 * G.cal / T.mass * 22 / 60; p.vel.addScaledVector(_t3, -kick * 9); k.W.addScaledVector(_t4.copy(p.u).cross(_t3), Math.sqrt(kick * 0.0236) * 24); k.kick = 1; w.emit('fire', { p, pos: b.pos.clone(), dir: _t3.clone(), G });
  },
  muzzle(p, out) { const T = p.spec, x = T.gun.twin ? (p.shots & 1 ? 1 : -1) * T.gun.twin : 0; gunLine(p, out, _t3, x, T.gun.len); return out; },
  aim(p) { gunLine(p, _t2, _t3); return p.tk.dir = (p.tk.dir || v3()).copy(_t3); },
  heat: null,
  // did shell b hit it on its last bit of way? (also flying bombs and missiles: they carry the same numbers)
  struck(q, b, bv, dt, w) {
    const A = Armour.of(q.spec.id), L = _t1.copy(b.pos).sub(b.old), l = L.length(); if (l < 1e-6) return false; L.multiplyScalar(1 / l); const to = _t2.copy(q.pos).sub(b.old), t = clamp(to.dot(L), 0, l); if (to.addScaledVector(L, -t).lengthSq() > A.R * A.R) return false; _tq.copy(q.q).conjugate(); const a = _t3.copy(b.old).sub(q.pos).applyQuaternion(_tq), d = _t4.copy(L).applyQuaternion(_tq), P = [a.x, a.y, a.z], D = [d.x, d.y, d.z], E = Armour.through(A, q.tk, P, D).find(e => e.in); if (!E || E.t > l || E.t < -A.R) return false;
    if (q.team === b.own.team || !q.alive) { if (!b.round) return false; b.pos.copy(b.old).addScaledVector(L, Math.max(0, E.t)); w.emit('dud', { pos: b.pos.clone(), b }); return true; }
    const G = b.round, k = Math.pow(Math.min(1, bv / b.v0), 1.35), pen = b.pen * k; b.pos.copy(b.old).addScaledVector(L, Math.max(0, E.t)); if (b.k) b.own.mslHits++; else b.own.hits++; const R = Armour.shot(q, P, D, pen, G ? { k: G.k, cal: G.cal, hurt: G.hurt * (b.own.hits_ || 1), r: w.rand, blast: G.he && G.he.blast, boom: G.boom } : { k: 'small', cal: 30, hurt: b.dmg * 1.5 * (b.own.hits_ || 1), r: w.rand }); w.pierce(q, R, b.own, b.arm || (G ? 'shell' : 'gun'), b.pos, G); if (G && G.he) w.explode(b.pos.clone(), G.he, b.own, b.arm || 'shell', q); return true;
  },
  // something went off d metres away
  shock(q, pos, d, E, by, how, w) { if (!E.blast) return; const A = Armour.of(q.spec.id); _tq.copy(q.q).conjugate(); const a = _t3.copy(pos).sub(q.pos).applyQuaternion(_tq), hurt = new Map(), k = clamp(1.25 - d / E.r, 0, 1), R = { k: 'he', out: 'blast', name: '', path: [], bits: [], harm: [], at: [a.x, a.y, a.z], dir: [0, -1, 0], yaw: q.tk.yaw, pit: q.tk.pit }; Armour.blast(A, q, R.at, k, { blast: E.blast * (E.big || 1), fall: E.fall }, (i, v) => hurt.set(i, (hurt.get(i) || 0) + v), R); if (!hurt.size) return; R.harm = [...hurt].map(([i, v]) => [i, Math.round(v * 10) / 10]); w.pierce(q, R, by, how, pos, null); },
  // take what a shell did (R from armour.js). Returns what to tell about it
  harm(p, R, by, how, w) {
    const k = p.tk, A = Armour.of(p.spec.id), M = k.mods, was = Float32Array.from(M), news = []; for (const [i, v] of R.harm) if (M[i] > 0 || A.mods[i].k === 'track') M[i] -= v; const down = (i, f) => { if (was[i] > 0 && M[i] <= 0) f(A.mods[i]); }; let fire = R.fire || 0, boom = R.boom || false; A.mods.forEach((m, i) => down(i, m => { news.push(m.n); if (m.k === 'fuel' && !R.told && w.rand() < 0.62) fire = 1; if (m.k === 'engine' && !R.told && w.rand() < 0.35) fire = 1; if (m.k === 'ammo' && !R.told && w.rand() < 0.88) boom = true; if (m.k === 'track') { k.stillT = 0; if (k.mendOf < 0 || A.mods[k.mendOf].k !== 'track') k.mendOf = -1; } }));
    for (const [s, n] of [['gunner', k.gunnerI], ['driver', k.driverI]]) if (was[n] > 0 && M[n] <= 0) { k.seat[s] = 7.5; M[n] = -1; } tankFeel(p); if (fire && !k.fire) { k.fire = 0.01; k.fireBy = by; news.push('Fire'); } R.fire = fire; R.boom = boom; R.news = news; k.boom = boom; return news;
  },
  // the same, but only what it will probably say: the machine it sits on has the last word
  guess(p, R) { const M = p.tk.mods, A = Armour.of(p.spec.id), news = []; for (const [i, v] of R.harm) { if (!(M[i] > 0)) continue; M[i] -= v; if (M[i] <= 0) { M[i] = -1; news.push(A.mods[i].n); } } tankFeel(p); return news; },
  // is that the end of it?
  check(p, by, how, w) { const k = p.tk; if (!p.alive) return; const M = Armour.of(p.spec.id).mods; if (k.boom || k.mods.some((v, i) => v <= 0 && (M[i].k === 'ammo' && k.fire > 0 || ENDS.has(M[i].k)))) { k.boom = true; w.kill(p, how, by); } else if (k.crew < Math.min(2, p.spec.crew) && !p.spec.still) w.kill(p, how, by); },
  loss(p, how, w) { return p.tk.boom ? (w.rand() < 0.45 && !p.spec.tame ? 'toss' : 'blow') : how === 'ground' ? 'still' : p.tk.fire > 0 ? 'burn' : 'still'; },
  wreck(p, loss, w) { const r = w.rand; if (loss === 'toss') p.tk.bare = true; return { t: 0, loss, life: 1e9, burst: false, toss: loss === 'toss' ? v3((r() - 0.5) * 5, 8 + r() * 7, (r() - 0.5) * 5) : null }; },
  fall(p, dt, w) { const c = p.ctl; p.wreck.t += dt; if (p.spec.still || p.wreck.t > 6 && Math.abs(p.tk.v) < 0.05) return; c.go = c.turn = 0; p.tk.stall = true; for (let i = 0; i < 2; i++) rollTank(p, dt / 2, w); bumpTank(p, dt, w); }
};
