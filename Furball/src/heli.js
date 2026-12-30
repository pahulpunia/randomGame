/* Helicopters: how they fly and what a hit does to them.

   The rotor is the only thing that carries one, and it pulls along its own axis: to go somewhere the whole machine has to lean that way. What it can pull
   depends on how the air goes through it (rotorOf, power): a hover costs a lot of power, thirty or forty metres a second cost the least, close to the
   ground it gets easier, and at full speed there is none left for climbing. Speed can be traded for height, though: lean back, and the wind drives the rotor.
   The mast stands a little forward of the body, so it hangs nose up in a hover and flies almost level when it is fast.

   You (or the computer pilot) say how fast to go: ctl.fwd, ctl.side (-1..1, as seen along ctl.aim), ctl.up, and where to look: ctl.aim, a direction, and
   ctl.at, the place that is. The flight computer (orders) turns that into a lean and a pull, no further than a careful pilot would. Let go of everything and
   it slows down by itself, stops, stays where it is and keeps its height above the ground.
   The gun under the nose follows ctl.at by itself; missiles are locked through the sight, which looks where you look (KINDS.heli.sees), whatever the nose
   does. Rockets have to be pointed, but the pods help.
   KINDS.heli at the bottom is what the fight in sim.js calls. p.hl holds everything only a helicopter has:
     gy, gp  where the gun points (from the nose)   turn  how far the rotor has turned   hold  the height it keeps   ref  the ground it keeps it above
     thr     how hard the rotor is pulling (m/s2)   vi    how fast the air goes down through it   max, stall   the most it could pull just now, and before the blades stall
     spare   the power left when the blades are turned   near  how much the ground helps   spot  the place it stays at
     mast    how badly the rotor is hurt (1: it breaks)   yaw  how fast it is turning   load  the pull in g
     want    where the gun should point, miss  by how much it doesn't yet */
'use strict';
const _w1 = v3(), _w2 = v3(), _w3 = v3(), _w4 = v3(), _w5 = v3(), _w6 = v3(), _w7 = v3(), _wq = new Q4();
/* How much a rocket that leaves a hovering helicopter falls on its way, every 100 m: how far above the target it has to be pointed. */
const RKT_DROP = (() => { const K = MISSILES.rkt, L = [0]; let x = 0, y = 0, vx = 62, vy = 0; for (let t = 0, h = 1 / 240; t < 9 && L.length < 30; t += h) { const V = Math.hypot(vx, vy), a = (t > 0.12 && t < K.boost ? K.push : 0) - K.cd * V * V; vx += vx / V * a * h; vy += vy / V * a * h - G0 * h; x += vx * h; y += vy * h; if (x >= L.length * 100) L.push(-y); } return L; })();
const rktUp = d => { const i = clamp(d / 100, 0.5, RKT_DROP.length - 1.001), n = Math.floor(i); return lerp(RKT_DROP[n], RKT_DROP[n + 1], i - n) / Math.max(50, d); };
const AHEAD = [12, 25, 45, 75, 115, 165, 230, 310, 400, 500], BRAKE = 4.4, MAST = 5 * DEG, COSM = Math.cos(MAST), SINM = Math.sin(MAST), LOSS = 1.12;
/* What the air does to a helicopter, worked out from its numbers once:
     vi2  how fast it goes down through the rotor in a hover: the square of that, for every m/s2 of pull    tip  how fast the ends of the blades go
     idle what just turning the blades costs (W for every kg)   k  drag: all its power is just enough for vmax    up  how fast it can climb at 0, 10, 20... m/s */
function rotorOf(T) {
  if (T.air) return T.air; const L = { vi2: T.mass * 1000 / (2 * 1.225 * Math.PI * T.rotor.r * T.rotor.r), tip: T.rotor.rpm / 60 * TAU * T.rotor.r, k: 0, up: [] }, idle = L.idle = V => 42 * (1 + 4.6 * (V / L.tip) * (V / L.tip)), V = T.vmax;
  for (let i = 0; i < 12; i++) L.k = Math.max(5e-5, ((T.power - idle(V)) / LOSS - Math.hypot(G0, L.k * V * V) * Math.hypot(G0, L.k * V * V) * L.vi2 / V) / (V * V * V));
  for (let V = 0; V <= T.vmax + 10; V += 10) { let lo = -6, hi = 40; for (let i = 0; i < 22; i++) { const c = (lo + hi) / 2; let vi = 8; for (let n = 0; n < 12; n++) vi = lerp(vi, G0 * L.vi2 / Math.hypot(V, c + vi), 0.6); if (LOSS * (G0 * (c + vi) + L.k * V * V * V) + idle(V) > T.power) hi = c; else lo = c; } L.up.push(Math.min(T.climb, lo)); }
  return T.air = L;
}
const climbAt = (T, V) => { const L = rotorOf(T).up, i = clamp(V / 10, 0, L.length - 1.001), n = Math.floor(i); return lerp(L[n], L[n + 1], i - n); };
// the ground it will be over in a moment, so that it climbs before the hill does
function groundAhead(p, w) { const v = p.vel; let g = w.ground(p.pos.x, p.pos.z); for (const t of [0.6, 1.3, 2.2, 3.2]) g = Math.max(g, w.ground(p.pos.x + v.x * t, p.pos.z + v.z * t) - t * 1.5); return g; }

// how high things stand there: houses and the tops of trees that its rotor would meet
function topsAt(w, x, z, R, g) { if (w.field) w.field.near(x, z, R + 2, o => { if (o.fall || o.bush) return; const top = topOf(o); if (top > g && w.field.off(o, x, z) < R) g = top; }); return g; }
const topOf = o => o.t === 'house' || o.t === 'fort' ? o.y + o.h + (o.roof || 0) : o.t === 'tree' ? o.y + 10.5 * o.s : o.t === 'rock' ? o.y + o.s * o.tall : -1e9;

/* The flight computer: how hard to pull and which way (out, m/s2, in the world) so that it goes where the keys say. Returns how fast to turn the nose. */
function orders(p, dt, w, ground, out) {
  const T = p.spec, L = rotorOf(T), c = p.ctl, h = p.hl, v = p.vel, f = p.f, weak = h.weak, V = Math.hypot(v.x, v.z), best = climbAt(T, V) * weak;
  // ---- how fast it should be going ----
  const look = Math.atan2(c.aim.x, -c.aim.z), S = Math.sin(look), C = Math.cos(look), a = c.fwd * (c.fwd > 0 ? T.vmax : T.vback), b = c.side * T.vside; let wx = S * a + C * b, wz = -C * a + S * b, W = Math.hypot(wx, wz);
  // a hill or a cliff in its way: it trades speed for height, and slows down to as much as it can climb over in time
  let up = 0, peak = -1e9, over = -1e9, hard = 0; if (V > 5 || W > 5) {
    const on = V > 5 ? 1 / V : 1 / W, dx = (V > 5 ? v.x : wx) * on, dz = (V > 5 ? v.z : wz) * on, y = p.pos.y - T.legs - 3.5 * ss(3, 12, Math.max(V, W * 0.5)), most = Math.max(3, best * 0.85 + V * 0.12), R = T.rotor.r * 0.85; let lim = 1e3;
    for (const d of AHEAD) { if (d > V * 6.5 + 14) break; const X = p.pos.x + dx * d, Z = p.pos.z + dz * d, e = w.ground(X, Z), g = d < 200 ? topsAt(w, X, Z, R, e) : e, H = g - y; if (d < V * 2.8 + 14) { peak = Math.max(peak, e); over = Math.max(over, g + 1.5); } if (H <= 0) continue; const t = H / most, l = Math.max(1, d - V * 0.9); lim = Math.min(lim, t > Math.sqrt(2 * l / BRAKE) ? Math.sqrt(2 * l * BRAKE) : l / t + BRAKE * t / 2); up = Math.max(up, H / d * Math.max(V, 7)); }
    hard = clamp((V - lim) / 8, 0, 1); const go = wx * dx + wz * dz; if (go > lim) { wx -= (go - lim) * dx; wz -= (go - lim) * dz; W = Math.hypot(wx, wz); }
  }
  // ---- how high ---- near the ground it keeps its height above that, high up it just keeps its height
  h.ref = damp(h.ref, Math.max(groundAhead(p, w), peak), h.ref < ground ? 6 : 2.2, dt); const free = p.pos.y - T.legs - h.ref, sink = lerp(Math.min(T.sink, 6), T.sink, ss(6, 18, V)); let vy;      // (straight down it may not go fast: it would fall into its own wind)
  if (c.up) { vy = c.up * (c.up > 0 ? (Math.max(3, best) + 1) * (c.fwd > 0.3 ? lerp(0.35, 0.8, ss(4, 26, V)) : 1) : sink); h.hold = clamp(free + clamp(vy, -4, 4) * 0.5, 0, 900); if (c.up < 0) vy = Math.max(vy, -(free - 4.5 * ss(8, 22, V)) * 0.6 - 1.6 * (1 - ss(5, 12, V))); } else { if (h.hold === null) h.hold = free; if (h.hold > 140) { h.hold = null; vy = 0; } else vy = clamp((h.hold - free) * 0.9, -sink * 0.8, T.climb); }
  const belly = p.pos.y - T.legs; if (over > belly && V > 4) vy = Math.max(vy, Math.min((over - belly) * 1.4 + 0.5, T.climb)); if (up > Math.max(0, vy)) vy = Math.min(up * 1.15 + 1, T.climb + V * 0.2); const ay = clamp((vy - v.y) * 1.5, -5, 6.5);
  // ---- which way to lean ---- slow, it slides wherever it should go; fast, it turns like an aircraft: it banks and keeps its speed
  let ax = (wx - v.x) * 0.6, az = (wz - v.z) * 0.6; const idle = !c.fwd && !c.side && !hard; if (idle && V < 2.2 && !p.pilot) { if (!h.spot) h.spot = { x: p.pos.x + v.x * 0.8, z: p.pos.z + v.z * 0.8 }; ax = clamp(h.spot.x - p.pos.x, -4, 4) * 0.35 - v.x * 1.0; az = clamp(h.spot.z - p.pos.z, -4, 4) * 0.35 - v.z * 1.0; } else h.spot = null;
  const fast = ss(9, 24, V) * (c.fwd > 0.2 ? 1 : 0); if (fast > 0 && W > 3) { const vx = v.x / V, vz = v.z / V, t = Math.atan2(vx * wz - vz * wx, vx * wx + vz * wz), al = (W * (1 - 0.5 * ss(0.6, 2.4, Math.abs(t))) - V) * 0.6, q = V * clamp(t * 2.4, -1.4, 1.4); ax = lerp(ax, vx * al - vz * q, fast); az = lerp(az, vz * al + vx * q, fast); }
  // no further than this: ahead, back (gently when you just let go, harder with the brake), to the side (more the faster it is)
  const l = Math.hypot(f.x, f.z) || 1, hx = f.x / l, hz = f.z / l; let on = ax * hx + az * hz + L.k * V * (v.x * hx + v.z * hz), side = ax * -hz + az * hx + L.k * 3 * V * (v.x * -hz + v.z * hx); const back = lerp(p.pilot ? 20 : lerp(8, 22, clamp(-c.fwd * 1.6, 0, 1)), 28, hard), way = V > 1 ? 1 / V : 0, tip = Math.tan((on > 0 ? T.lean : back) * DEG), roll = Math.tan(lerp(18, 52, ss(8, 30, V)) * DEG);
  // what the engines can give: keeping its height comes first (leaning back at speed, the wind helps), then going somewhere. Never more than the blades can hold
  const along = (on, side) => (on * (v.x * hx + v.z * hz) + side * (v.x * -hz + v.z * hx)) * way, wind = h.vi * h.near + v.y, full = h.stall * 0.985; let y = G0 + ay; y = Math.min(y, full, (h.spare + Math.max(0, -along(clamp(on, -y * tip, y * tip), 0)) * V) / Math.max(2.5, wind));
  const q = Math.hypot(on / (y * tip), side / (y * roll)); if (q > 1) { on /= q; side /= q; }
  const pull = along(on, side), can = Math.max(0, h.spare - y * Math.max(0, wind)) / Math.max(3, V); if (pull > can) { const cut = pull - can; on -= cut * (v.x * hx + v.z * hz) * way; side -= cut * (v.x * -hz + v.z * hx) * way; } const m = Math.hypot(on, side), room = Math.sqrt(Math.max(0, h.stall * h.stall - y * y)); if (m > room) { on *= room / m; side *= room / m; } out.set(on * hx - side * hz, y, on * hz + side * hx);
  // ---- the nose ---- comes round to where you look; at speed the tail fin keeps it in the wind, more or less
  let to = look; if (V > 3) { const way = Math.atan2(v.x, -v.z), slip = lerp(Math.PI, 14 * DEG, ss(15, 45, V)); to = way + clamp(wrapPi(look - way), -slip, slip); } return clamp(wrapPi(to - Math.atan2(f.x, -f.z)) * 2.6, -1, 1) * T.turn * (1 - 0.4 * ss(20, 60, V));
}

/* By hand (realistic mode, cyclic.js). ctl.hand: x, y the stick (right, back: -1..1), lift the lever beside the seat (0..1), ped the pedals. The stick says how far
   the rotor leans and it stays leaned that far, as every modern helicopter does it. The lever sets the blades: the faster it climbs, or the more wind goes down
   through the rotor, the less they pull, so with the same lever it climbs only so fast, and moving off it rises by itself. Nothing keeps the height, nothing looks
   out for hills. Fast, the tail fin turns the nose into the wind and the pedals only push it aside; slow, they turn it. Fills out like orders() does */
const HOVER = 0.70, LEANS = [34 * DEG, 27 * DEG, 54 * DEG];      // (where the lever is in a hover; how far it leans at the most: forwards, back, to the side)
function byHand(p, out) {
  const T = p.spec, h = p.hl, H = p.ctl.hand, v = p.vel, f = p.f, l = Math.hypot(f.x, f.z) || 1, x = f.x / l, z = f.z / l, a = Math.tan(-H.y * (H.y < 0 ? LEANS[0] : LEANS[1])), b = Math.tan(H.x * LEANS[2]);
  out.set(x * a - z * b, 1, z * a + x * b).normalize(); out.multiplyScalar(Math.max(0.12 * G0, leverPull(p, H.lift))); const on = v.x * x + v.z * z, slip = wrapPi(Math.atan2(v.x, -v.z) + H.ped * 16 * DEG - Math.atan2(f.x, -f.z));
  return lerp(H.ped * T.turn, clamp(slip * 2.4, -1, 1) * T.turn, ss(8, 28, on));
}
// how hard the rotor would pull with the lever there (m/s2), and where the lever has to be for a pull
const windThru = p => { const h = p.hl; return 0.35 * (p.vel.dot(p.u) * COSM + p.vel.dot(p.f) * SINM + h.vi * h.near - Math.sqrt(G0 * rotorOf(p.spec).vi2)); };
const leverPull = (p, k) => G0 * k / HOVER - windThru(p), leverFor = (p, a) => clamp((a + windThru(p)) * HOVER / G0, 0, 1);

function flyHeli(p, dt, w) {
  const T = p.spec, L = rotorOf(T), c = p.ctl, h = p.hl, D = p.dmg, v = p.vel, noTail = D.cut[5] < 0.62, hand = h.raw = !!c.hand && !c.hand.hold && !p.pilot; h.weak = (1 - 0.34 * Math.min(1, D.eng)) * (1 - 0.4 * Math.min(1, h.mast));
  const ground = w.ground(p.pos.x, p.pos.z), V = Math.hypot(v.x, v.z); p.agl = p.pos.y - ground - T.legs; let turn = hand ? byHand(p, _w1) : orders(p, dt, w, ground, _w1); const down = p.agl < 0.15 && (hand ? _w1.y < G0 * 1.01 : !(c.up > 0) && Math.abs(c.fwd) + Math.abs(c.side) < 0.1); if (hand && down) { _w1.set(0, Math.min(_w1.y, G0 * 0.96), 0); turn = 0; } else if (down) { _w1.set(0, G0 * (c.up < 0 ? 0.6 : 0.96), 0); turn = 0; }
  // a little wind while it hangs there
  if (!down && dt > 0) { const k = 0.16 * (1 - ss(6, 20, V)) * ss(1, 6, p.agl); _w1.x += k * (Math.sin(p.age * 0.83 + p.id) + 0.6 * Math.sin(p.age * 1.9 + p.id * 3)); _w1.z += k * (Math.sin(p.age * 0.71 + p.id * 2) + 0.6 * Math.sin(p.age * 2.3 + p.id)); }
  // ---- lean and turn ---- _w5: the way the rotor pulls
  const axis = _w5.copy(p.u).multiplyScalar(COSM).addScaledVector(p.f, SINM), want = _w2.copy(_w1).normalize(), e = _w3.copy(axis).cross(want), s = e.length(), off = Math.atan2(s, axis.dot(want)); if (s > 1e-6) e.multiplyScalar(Math.min(off * 2.3, 1.3) / s); else e.set(0, 0, 0);
  if (noTail) h.yaw = damp(h.yaw, -5.2 * (1 - 0.65 * ss(18, 55, V)), 0.8, dt); else h.yaw = damp(h.yaw, turn, 3.6, dt); e.y -= h.yaw;
  if (h.mast > 0.05) { const k = h.mast * 0.5; e.x += Math.sin(p.age * 31) * k; e.z += Math.cos(p.age * 27) * k; }      // a rotor with holes in it shakes
  _wq.copy(p.q).conjugate(); e.applyQuaternion(_wq); const snap = noTail ? 2.6 : 5.4; p.w.x = damp(p.w.x, clamp(e.x, -0.85, 0.85), snap, dt); p.w.y = damp(p.w.y, e.y, 7, dt); p.w.z = damp(p.w.z, clamp(e.z, -1.25, 1.25), snap, dt);
  const l = p.w.length(); if (l > 1e-6) { _dq.setFromAxisAngle(_w4.copy(p.w).multiplyScalar(1 / l), l * dt); p.q.multiply(_dq).normalize(); axes(p); }
  liftHeli(p, dt, w, _w1.dot(axis));
}
/* The rotor pulls (ask: how hard it should), the air holds against it, and the ground is hard. */
function liftHeli(p, dt, w, ask) {
  const T = p.spec, L = rotorOf(T), h = p.hl, v = p.vel, axis = _w5.copy(p.u).multiplyScalar(COSM).addScaledVector(p.f, SINM), air = Math.min(1, airAt(p.pos.y) * 1.05), V = v.length(), thru = v.dot(axis), flat = Math.sqrt(Math.max(0, V * V - thru * thru));
  // what it takes: the air has to be pushed down (less of it close to the ground), and the rotor climbs through the air, or the wind helps to turn it
  const near = h.near = 1 - 0.30 * Math.exp(-Math.max(0, p.agl) / (T.rotor.r * 0.7)); h.vi = damp(h.vi, h.thr * L.vi2 / Math.max(2, Math.hypot(flat, thru + h.vi)), 4, dt);
  const spare = h.spare = (T.power * h.weak - L.idle(flat)) / LOSS, stall = h.stall = T.lift * G0 * h.weak * air * (1 - 0.3 * Math.min(1, flat * flat / (T.vmax * T.vmax))); let most = Math.min(stall, spare / Math.max(2.5, thru + h.vi * near)); if (h.raw && thru < -0.6 * h.vi && thru > -1.5 * h.vi && flat < 7) most = Math.min(most, G0 * 0.84);      // falling into its own wind (the flight computer never lets it)
  h.max = damp(h.max, Math.max(G0 * 0.3, most), 5, dt); h.thr = damp(h.thr, clamp(ask, 0.12 * G0, h.max), 7, dt); h.load = h.thr / G0; const used = (h.thr * Math.max(0, thru + h.vi * near) * LOSS + L.idle(flat)) / T.power;
  p.acc.copy(axis).multiplyScalar(h.thr); p.acc.y -= G0; const k = L.k * V, x = v.dot(p.r), y = v.dot(p.u), z = v.dot(p.f); p.acc.addScaledVector(p.r, -x * k * 4).addScaledVector(p.u, -y * k * 4).addScaledVector(p.f, -z * k); v.addScaledVector(p.acc, dt); p.pos.addScaledVector(v, dt);
  p.V = v.length(); p.M = p.V / SOUND; if (p.V > 2) p.vh.copy(v).multiplyScalar(1 / p.V); else p.vh.copy(p.f); p.lift.copy(p.u); p.gs = h.load; p.pow = damp(p.pow, clamp(used, 0.3, 1), 3, dt); p.alpha = 0;
  // ---- the ground ----
  const g = w.ground(p.pos.x, p.pos.z); p.agl = p.pos.y - g - T.legs; if (p.agl < 0) { const hard = -v.y, flat = Math.hypot(v.x, v.z); if (hard > 7.5 || p.u.y < 0.78 || flat > 17) { w.kill(p, 'ground'); return; } p.pos.y = g + T.legs; if (v.y < 0) v.y = 0; const off = h.raw ? ask > G0 : p.ctl.up > 0, k = Math.exp(-(off ? 1 : 5) * dt); v.x *= k; v.z *= k; if (h.hold !== null && h.hold < 0.2 && !off) h.hold = 0; }
}
// what stands in its way: it brushes the tops of trees, and houses don't give
function bumpHeli(p, w) {
  const F = w.field; if (!F || p.agl > 26) return; const T = p.spec, R = T.rotor.r * 0.8, y0 = p.pos.y - T.legs; F.near(p.pos.x, p.pos.z, R + 2, o => {
    const top = o.t === 'tree' && (o.fall || o.bush) ? -1e9 : topOf(o) - (o.roof || 0) * 0.4; if (y0 > top || !p.alive) return; const d = F.off(o, p.pos.x, p.pos.z); if (d > (o.t === 'tree' ? R * 0.75 : R)) return;
    if (o.t === 'tree') { w.fell(o, p.vel.x || 0.1, p.vel.z || 0.1, 0.8, p); w.hurt(p, 7, null, 'ground', null, false, spotIn(p, 0, 0.3)); p.hl.mast = Math.min(0.9, p.hl.mast + 0.08); p.vel.multiplyScalar(0.75); w.emit('knock', { p, v: 6 }); return; }
    const dx = p.pos.x - o.x, dz = p.pos.z - o.z, q = Math.hypot(dx, dz) || 1, v = -(p.vel.x * dx + p.vel.z * dz) / q; if (y0 > top - 1.6) { p.pos.y = top + T.legs; if (p.vel.y < 0) p.vel.y = 1; return; } if (v > 15) { w.kill(p, 'ground'); return; } p.pos.x += dx / q * 0.25; p.pos.z += dz / q * 0.25; if (v > 0) { p.vel.x += dx / q * v * 1.4; p.vel.z += dz / q * v * 1.4; if (v > 4) { w.hurt(p, v * 1.6, null, 'ground', null, false, spotIn(p, 0, 0.3)); w.emit('knock', { p, v }); } }
  });
}
// bring the gun round to ctl.at
const flightOf = (G, d) => (Math.exp(Math.min(3, G.drag * d)) - 1) / (G.drag * G.v);      // how long a shell of gun G takes for d metres
function layChin(p, dt) {
  const T = p.spec, G = GUNS[T.gun], h = p.hl, M = KINDS.heli.muzzle(p, _w1), to = _w2.copy(p.mate ? p.mate.at : p.ctl.at).sub(M), d = Math.max(20, to.length()), t = flightOf(G, d); to.multiplyScalar(1 / d); to.y += SHELL_G * t * t * 0.42 / d; to.normalize().multiplyScalar(G.v).sub(p.vel).normalize(); h.want.copy(to); _wq.copy(p.q).conjugate(); to.applyQuaternion(_wq);
  const K = T.chin, y = clamp(Math.atan2(-to.x, -to.z), -K.side * DEG, K.side * DEG), q = clamp(Math.asin(clamp(to.y, -1, 1)), -K.down * DEG, K.up * DEG), s = 2.6 * dt; h.gy += clamp(y - h.gy, -s, s); h.gp += clamp(q - h.gp, -s, s); h.miss = Math.hypot(wrapPi(Math.atan2(-to.x, -to.z) - h.gy), Math.asin(clamp(to.y, -1, 1)) - h.gp);
}

KINDS.heli = {
  air: true, solid: false,
  ctl: () => ({ fwd: 0, side: 0, up: 0, aim: v3(0, 0, -1), at: v3(0, 0, -1e3), gun: false, msl: false, flr: false, drop: false, wx: 0, roll: 0, rud: 0, thr: 0.5, ab: false, brk: 0, hard: false, glim: 99 }),
  fresh(p) {
    const T = p.spec; p.pow = 0.5; p.abk = 0; p.brk = 0; p.V = p.vel.length(); p.M = 0; p.Qr = 0; p.alpha = p.beta = 0; p.g = p.gs = 1; p.black = p.red = p.buf = 0; p.push = false; p.ammo = GUNS[T.gun].ammo; p.msl = T.msl; if (p.world && p.world.field) loadUp(p); p.rails = Array(p.msl).fill(true); p.dmg = freshDamage(); p.track = null;
    p.hl = { gy: 0, gp: -0.1, turn: p.hl ? p.hl.turn : 0, hold: null, ref: 0, mast: 0, yaw: 0, load: 1, miss: 1, want: p.f.clone(), thr: G0, vi: Math.sqrt(G0 * rotorOf(T).vi2), max: 1.3 * G0, stall: T.lift * G0, spare: T.power * 0.75, near: 1, weak: 1, spot: null };
  },
  place(p) { p.vh.copy(p.f); p.lift.copy(p.u); p.ctl.aim.copy(p.f); p.ctl.at.copy(p.pos).addScaledVector(p.f, 900); if (p.world) p.hl.ref = p.world.ground(p.pos.x, p.pos.z); },
  move(p, dt, w) { p.hl.turn += p.spec.rotor.rpm / 60 * TAU * dt; flyHeli(p, dt, w); if (!p.alive) return; bumpHeli(p, w); if (p.alive) layChin(p, dt); },
  arms(p, dt, w) {
    const M = p.mate, far = p.remote; if (far) { p.hl.turn += p.spec.rotor.rpm / 60 * TAU * dt; if (M && M.mine) layChin(p, dt); } w.stream(p, GUNS[p.spec.gun], dt, (M && (M.mine || !far) ? M.gun : p.ctl.gun) && p.dmg.d[0] < 9); w.flareStep(p, dt); if (far) { if (M && M.mine && p.store) w.second(p, dt); return; } w.seeker(p, dt, p.spec.seek); w.flareTaps(p, dt); if (p.store) w.stores(p, dt); },
  // where a rocket or missile is pointed: at the place it is meant for, as far as that is near enough to the nose
  nose(p, arm = p.arm, at = p.ctl.at) {
    const d = _w5.copy(at).sub(p.pos), l = Math.max(60, d.length()); d.multiplyScalar(1 / l); if (arm === 'rkt') d.y += rktUp(l); d.normalize();
    // a missile turns by itself: it leaves as far towards its target as the rail lets it, and a little upwards if that isn't far enough, so that it doesn't meet the ground on the way round
    if (arm === 'agm') { const h = Math.atan2(p.f.x, -p.f.z), o = wrapPi(Math.atan2(d.x, -d.z) - h), a = h + clamp(o, -28 * DEG, 28 * DEG), up = Math.asin(clamp(d.y, -1, 1)), n = Math.asin(clamp(p.f.y, -1, 1)), e = clamp(up + 7 * DEG * ss(15 * DEG, 50 * DEG, Math.abs(o)), Math.min(n, 0) - 14 * DEG, Math.max(n, 0) + 22 * DEG), q = Math.cos(e); return d.set(Math.sin(a) * q, Math.sin(e), -Math.cos(a) * q); }
    const c = clamp(d.dot(p.f), -1, 1), o = Math.acos(c), lim = 28 * DEG; if (o > lim) { d.addScaledVector(p.f, -c); d.normalize().multiplyScalar(Math.sin(lim)).addScaledVector(p.f, Math.cos(lim)); } return d;
  },
  /* Can the sight under the nose look at t? It turns by itself, so how far the machine leans doesn't matter, only which way it faces. wide: how far to the
     side it looks (degrees) */
  sees(p, t, wide = p.spec.sight) { const x = t.pos.x - p.pos.x, y = t.pos.y - p.pos.y, z = t.pos.z - p.pos.z, up = Math.atan2(y, Math.hypot(x, z)); return Math.abs(wrapPi(Math.atan2(x, -z) - Math.atan2(p.f.x, -p.f.z))) < wide * DEG && up < 50 * DEG && up > -75 * DEG; },
  // how fast it leaves: along its own way, whichever way the helicopter is sliding
  leave(p, A, dir, out) { return out.copy(dir).multiplyScalar(Math.max(0, p.vel.dot(dir)) + (A === 'rkt' ? 62 : 26)); },
  muzzle(p, out) { const K = p.spec.chin, h = p.hl, a = K.at, s = Math.sin(h.gy), c = Math.cos(h.gy), q = Math.cos(h.gp) * K.len; return out.copy(p.pos).addScaledVector(p.r, a[0] - s * q).addScaledVector(p.u, a[1] + Math.sin(h.gp) * K.len).addScaledVector(p.f, -a[2] + c * q); },
  aim(p) { const h = p.hl, q = Math.cos(h.gp); return _w6.copy(p.f).multiplyScalar(Math.cos(h.gy) * q).addScaledVector(p.r, -Math.sin(h.gy) * q).addScaledVector(p.u, Math.sin(h.gp)); },
  heat(p, from) { _h.copy(p.pos).sub(from).normalize(); const tail = 0.5 + 0.5 * _h.dot(p.f); return p.spec.heat * (0.45 + 0.4 * p.pow) * (0.55 + 0.45 * tail) * (0.7 + 0.3 * Math.max(0, _h.y)); },
  struck(q, b, bv, dt, w) {
    _qi.copy(q.q).conjugate(); _a.copy(b.old).sub(q.pos).addScaledVector(q.vel, dt).applyQuaternion(_qi); _b.copy(b.pos).sub(q.pos).applyQuaternion(_qi); const G = b.round, pad = G ? 0.15 : b.own.human && !w.real ? 0.9 : 0.4, T = q.spec;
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
  loss(p, how, w) { if (how === 'ground' || how === 'bump') return 'burst'; if (p.dmg.cut[5] < 0.62) return 'spin'; const r = w.rand(); const own = ridden(p, w); if (how === 'missile' || how === 'shell') return r < (own ? 0.18 : 0.6) ? 'burst' : 'spin'; if (r < 0.45) { w.tear(p, 5, 0.25 + r, null, how, true); return 'spin'; } return r < 0.75 || own ? 'burn' : 'burst'; },
  wreck(p, loss, w) { const own = ridden(p, w), r = own || w.rand; if (own) return { t: 0, loss, own: true, drag: 0.35, spin: v3(-0.10 - r() * 0.12, loss === 'spin' ? -(2.0 + r() * 1.1) : (r() - 0.5) * 1.1, (r() - 0.5) * 0.5), burst: false, life: 30 }; return { t: 0, loss, drag: 0.35, spin: v3((r() - 0.5) * 1.5, (loss === 'spin' ? -1 : r() - 0.5) * (3.6 + r() * 2.5), (r() - 0.5) * 1.5), burst: loss === 'burst', life: 14 }; },
  // the rotor still turns a little, so it comes down slower than a stone, round and round
  fall(p, dt, w) {
    const k = p.wreck; k.t += dt; p.hl.turn += p.spec.rotor.rpm / 60 * TAU * dt * Math.exp(-k.t * 0.25); p.vel.multiplyScalar(Math.exp(-k.drag * dt)); p.vel.y -= G0 * dt * (k.loss === 'spin' ? 0.62 : 0.95); p.pos.addScaledVector(p.vel, dt); p.w.lerp(k.spin, 1 - Math.exp(-1.6 * dt)); const l = p.w.length(); if (l > 1e-6) { _dq.setFromAxisAngle(_a.copy(p.w).multiplyScalar(1 / l), l * dt); p.q.multiply(_dq).normalize(); axes(p); } p.V = p.vel.length(); p.pow = 0;
    const g = w.ground(p.pos.x, p.pos.z); if (p.pos.y < g + 1) { p.pos.y = g + 1; p.gone = true; p.wreck = null; w.emit('crash', { p, pos: p.pos.clone() }); } else if (k.t > k.life) { p.gone = true; p.wreck = null; w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone(), q: p.q.clone() }); }
  }
};
