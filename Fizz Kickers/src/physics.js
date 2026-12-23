/* Physics: the tangerine is a circle, a vehicle is a rigid body made of two wheels and two roof circles. Both hit the
   arena's line segments. On any surface (floor, wall, ceiling) the wheels stick, so vehicles drive up the curves.
   Runs 4 small steps per frame so nothing passes through a wall. */
'use strict';
const SUB = 4, GRAV = 1050, BALL_R = 37, BALL_GRAV = 640, BALL_MAX = 1500;
const HALF_L = 41, HALF_H = 21, INERTIA = 1500;
const HULL = [{ x: -25, y: 10, r: 13, wheel: true }, { x: 25, y: 10, r: 13, wheel: true }, { x: -26, y: -9, r: 13 }, { x: 26, y: -9, r: 13 }];
const BURST_COST = 45, BURST_R = 190;

function newBall() { return { x: 800, y: 380, vx: 0, vy: 0, r: BALL_R, rot: 0, w: 0, squash: 0, hidden: false, last: null }; }

// All the segments a circle touches: calls fn(nx, ny, depth)
function touchSegs(segs, x, y, r, fn) {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (x + r < s.l || x - r > s.r || y + r < s.t || y - r > s.b) continue;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, k = clamp(((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1));
    const nx = x - s.x1 - dx * k, ny = y - s.y1 - dy * k, q = nx * nx + ny * ny;
    if (q >= r * r || q === 0) continue;
    const l = Math.sqrt(q);
    fn(nx / l, ny / l, r - l);
  }
}
function keepInside(b, arena) {        // last resort if something is squeezed through a wall
  if (insidePoly(arena.poly, b.x, b.y)) return;
  let best = 1e9, bx = 800, by = 400;
  for (const s of arena.segs) { const dx = s.x2 - s.x1, dy = s.y2 - s.y1, k = clamp(((b.x - s.x1) * dx + (b.y - s.y1) * dy) / (dx * dx + dy * dy || 1)), x = s.x1 + dx * k, y = s.y1 + dy * k, q = Math.hypot(b.x - x, b.y - y); if (q < best) { best = q; bx = x; by = y; } }
  const l = Math.hypot(800 - bx, 450 - by) || 1;
  b.x = bx + (800 - bx) / l * 40; b.y = by + (450 - by) / l * 40; b.vx *= 0.3; b.vy *= 0.3;
}

function stepBall(b, dt, arena, onHit) {
  b.vy += BALL_GRAV * dt;
  const drag = Math.exp(-0.2 * dt); b.vx *= drag; b.vy *= drag;
  const sp = Math.hypot(b.vx, b.vy); if (sp > BALL_MAX) { b.vx *= BALL_MAX / sp; b.vy *= BALL_MAX / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.w * dt;
  touchSegs(arena.segs, b.x, b.y, b.r, (nx, ny, depth) => {
    b.x += nx * depth; b.y += ny * depth;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const e = vn < -60 ? (Math.abs(nx) > 0.7 ? 0.5 : 0.68) : 0; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      const vt = -b.vx * ny + b.vy * nx; b.w = damp(b.w, vt / b.r, 30, dt); 
      b.vx += ny * vt * 0.25 * dt; b.vy -= nx * vt * 0.25 * dt;
      if (onHit && vn < -120) onHit(-vn);
    }
  });
  for (const p of arena.pads) if (b.y + b.r > 838 && Math.abs(b.x - p.x) < p.w + 8 && b.vy > -200) { b.vy = -880; if (onHit) springPop(p); }
}
function springPop(p) { p.t = 1; sound.play('spring'); }

/* ---------- vehicles ---------- */
function newCar(o) {
  return Object.assign({ x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0, face: 1, turn: 1, roll: 1, fizz: 40, grounded: false, nx: 0, ny: -1, groundT: 9, airLeft: true, noStick: 0,
    drive: 0, latch: null, flipT: 0, flipDir: 1, boosting: false, burstCd: 0, wheel: 0, upsideT: 0, in: { x: 0, y: 0 }, hitCd: 0, dizzy: 0 }, o);
}
const nose = c => ({ x: Math.cos(c.a) * c.face, y: Math.sin(c.a) * c.face });

function impulse(c, rx, ry, jx, jy, spin = 1) { c.vx += jx / c.mass; c.vy += jy / c.mass; c.w += (rx * jy - ry * jx) / (INERTIA * c.mass) * spin; }

// Once per frame: turn the player's input into driving, jumping, flipping, boosting
function controlCar(c, inp, dt, arena) {
  const st = c.kind, mag = Math.hypot(inp.x, inp.y), n = nose(c);
  c.in = inp; c.noStick -= dt; c.burstCd -= dt; c.hitCd -= dt; c.dizzy -= dt;
  c.groundT = c.grounded ? 0 : c.groundT + dt;
  const held = !c.grounded && c.groundT < 0.09 && c.noStick <= 0;      // a wheel lifting for an instant on a curve still counts as driving
  if (c.grounded || held) {
    c.airLeft = true; c.flipT = 0; c.roll = approach(c.roll, 1, dt * 8);
    const tx = -c.ny, ty = c.nx, s = c.vx * tx + c.vy * ty;
    if (mag < 0.3) { c.drive = 0; c.latch = null; }
    else if (!c.latch || (inp.x * c.latch.x + inp.y * c.latch.y) / mag < 0.72) {       // hold one direction all the way round a curve
      const k = (inp.x * tx + inp.y * ty) / mag;
      if (Math.abs(k) > 0.3) { c.drive = Math.sign(k); c.latch = { x: inp.x / mag, y: inp.y / mag }; } else c.drive = 0;
    }
    let ns = s;
    if (c.drive) { c.face = c.drive; const top = st.speed * clamp(mag * 1.15, 0.4, 1), want = c.drive * top; if (s * c.drive < top) ns = approach(s, want, (s * c.drive < 0 ? 3200 : 1900) * dt); else ns = approach(s, want, 260 * dt); }
    else ns = approach(s, 0, 800 * Math.max(0, -c.ny) * dt);
    c.vx += tx * (ns - s); c.vy += ty * (ns - s);
    c.wheel += ns * dt / 13;
    if (c.ny < -0.7 || Math.abs(ns) > 170) { c.vx -= c.nx * 1700 * dt; c.vy -= c.ny * 1700 * dt; }   // wheels stick to walls while moving
    c.w = clamp(angleDiff(c.a, Math.atan2(ty, tx)) * 20, -16, 16);
    c.fizz = Math.min(100, c.fizz + st.refill * dt);
  } else {
    c.latch = null;
    if (c.flipT > 0) { c.flipT -= dt; c.w = c.flipDir * Math.PI * 2 / 0.42; if (c.flipT <= 0) c.w *= 0.15; }
    else if (mag > 0.3 && c.dizzy <= 0) {
      c.w = damp(c.w, clamp(angleDiff(Math.atan2(n.y, n.x), Math.atan2(inp.y, inp.x)) * 13, -9.5, 9.5), 22, dt);
      // flying upside down: roll over so the wheels point down again (not when reaching for the ceiling)
      const upY = -Math.cos(c.a);
      c.upsideT = upY > 0.35 && Math.abs(n.x) > 0.35 && !(c.y < 230 && c.vy < 0) ? c.upsideT + dt : 0;
      if (c.upsideT > 0.16) { c.a += Math.PI; c.face = -c.face; c.turn = c.face; c.roll = -1; c.upsideT = 0; }
    } else {
      c.w = damp(c.w, 0, 3, dt);
      let near = null;                                                             // about to land: line up with the surface
      touchSegs(arena.segs, c.x, c.y, 75, (nx, ny, depth) => { if (!near || depth > near.depth) near = { nx, ny, depth }; });
      if (near && c.vx * near.nx + c.vy * near.ny < 40) c.w = damp(c.w, clamp(angleDiff(c.a, Math.atan2(near.nx, -near.ny)) * 12, -10, 10), 16, dt);
    }
    c.roll = approach(c.roll, 1, dt * 8);
  }
  c.turn = approach(c.turn, c.face, dt * 11);

  if (inp.jump) {
    if (c.groundT < 0.09 && c.noStick <= 0) {
      c.vx += c.nx * 560; c.vy += c.ny * 560; c.grounded = false; c.groundT = 9; c.noStick = 0.13; sound.play('hop');
      g.fx.emit('dust', c.x - c.nx * 22, c.y - c.ny * 22, { count: 6 });
    } else if (c.airLeft) {
      c.airLeft = false; sound.play('flip');
      if (mag > 0.35) {
        const x = inp.x / mag, y = inp.y / mag, along = c.vx * x + c.vy * y;
        if (along < 0) { c.vx -= x * along; c.vy -= y * along; }
        if (c.vy > 0 && y <= 0.2) c.vy *= 0.35;
        c.vx += x * 500; c.vy += y * 500; c.flipT = 0.42; c.flipDir = Math.abs(x) > 0.25 ? Math.sign(x) : -c.face;
      } else { c.vy = Math.min(c.vy, 0) - 500; }
      g.fx.emit('pop', c.x, c.y + 10, { count: 6, colors: ['#ffffff', TEAMS[c.team].light] });
    }
  }

  c.boosting = inp.boost && c.fizz > 0 && c.dizzy <= 0;
  if (c.boosting) {
    const b = nose(c);
    c.vx += b.x * 1580 * dt; c.vy += b.y * 1580 * dt;
    if (!M.endlessFizz) c.fizz = Math.max(0, c.fizz - st.burn * dt);
    g.fx.emit({ count: 2, shape: 'circle', colors: ['#ffffff', TEAMS[c.team].light, TEAMS[c.team].color], speed: [120, 300], angle: Math.atan2(-b.y, -b.x), spread: 0.6, life: [0.2, 0.5], size: [4, 9], sizeEnd: 0, gravity: -60, fade: true }, c.x - b.x * 44, c.y - b.y * 44);
    if (g.frame % 6 === 0) sound.play('fizz');
  }
  if (inp.burst && c.burstCd <= 0 && c.fizz >= BURST_COST) burst(c);

  const sp = Math.hypot(c.vx, c.vy), max = c.flipT > 0 ? 1120 : 960;
  if (sp > max) { const k = damp(sp, max, 9, dt) / sp; c.vx *= k; c.vy *= k; }
}

// Pop the bottle: a shockwave that shoves the ball and everyone else away
function burst(c) {
  if (!M.endlessFizz) c.fizz -= BURST_COST;
  c.burstCd = 0.8; sound.play('burst'); g.shake(0.25);
  M.rings.push({ x: c.x, y: c.y, t: 0, team: c.team });
  g.fx.emit('pop', c.x, c.y, { count: 22, speed: [200, 520], colors: ['#ffffff', TEAMS[c.team].light, TEAMS[c.team].color] });
  for (const o of [M.ball, ...M.cars]) {
    if (o === c || o.hidden) continue;
    const dx = o.x - c.x, dy = o.y - c.y, l = Math.hypot(dx, dy) || 1; if (l > BURST_R + (o.r || 20)) continue;
    const k = (o === M.ball ? 860 : 520) * (1 - 0.45 * l / (BURST_R + 40));
    o.vx = o.vx * 0.4 + dx / l * k; o.vy = o.vy * 0.4 + dy / l * k;
    if (o === M.ball) { o.last = c; o.squash = 1; } else { o.dizzy = 0.35; o.grounded = false; o.noStick = 0.15; }
  }
}

function stepCar(c, dt, arena) {
  c.vy += GRAV * dt;
  c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;
  const cs = Math.cos(c.a), sn = Math.sin(c.a);
  for (const h of HULL) {
    const rx = h.x * cs - h.y * sn, ry = h.x * sn + h.y * cs;
    touchSegs(arena.segs, c.x + rx, c.y + ry, h.r, (nx, ny, depth) => {
      c.x += nx * depth; c.y += ny * depth;
      const px = rx - nx * h.r, py = ry - ny * h.r, vn = (c.vx - c.w * py) * nx + (c.vy + c.w * px) * ny;
      if (vn < 0) {
        const rn = px * ny - py * nx, j = -(1.05) * vn / (1 / c.mass + rn * rn / (INERTIA * c.mass));
        impulse(c, px, py, nx * j, ny * j, h.wheel ? 0.5 : 0.8);
        if (vn < -330 && c.hitCd <= 0) { c.hitCd = 0.15; sound.play('thunk'); g.fx.emit('dust', c.x + px, c.y + py, { count: 5 }); }
      }
      if (h.wheel && c.noStick <= 0 && nx * sn - ny * cs > 0.5) { c.cnx += nx; c.cny += ny; c.touch++; }
      else if (!h.wheel) c.w += angleDiff(c.a, Math.atan2(nx, -ny)) * 40 * dt;       // on its roof: tip back over
    });
  }
  for (const p of arena.pads) if (c.y > 850 - 42 && Math.abs(c.x - p.x) < p.w && c.vy > -250) { c.vy = -900; c.grounded = false; c.noStick = 0.2; c.touch = 0; c.airLeft = true; springPop(p); }
}

function hitBall(c, b) {
  if (b.hidden) return;
  const cs = Math.cos(c.a), sn = Math.sin(c.a), dx = b.x - c.x, dy = b.y - c.y;
  const lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs, R = 9;                      // ball in the car's frame, rounded box
  const qx = clamp(lx, -HALF_L + R, HALF_L - R), qy = clamp(ly, -HALF_H + R, HALF_H - R);
  let ox = lx - qx, oy = ly - qy, l = Math.hypot(ox, oy);
  if (l >= b.r + R) return;
  if (l < 0.01) { ox = 0; oy = -1; l = 1; } 
  const nx = (ox * cs - oy * sn) / l, ny = (ox * sn + oy * cs) / l, depth = b.r + R - l;
  b.x += nx * depth * 0.8; b.y += ny * depth * 0.8; c.x -= nx * depth * 0.2; c.y -= ny * depth * 0.2;
  const px = qx * cs - qy * sn + nx * R, py = qx * sn + qy * cs + ny * R;
  const rel = (b.vx - c.vx + c.w * py * 0.35) * nx + (b.vy - c.vy - c.w * px * 0.35) * ny;
  if (rel >= 0) return;
  const mb = 0.3, j = -1.5 * rel / (1 / c.mass + 1 / mb);
  b.vx += nx * j / mb; b.vy += ny * j / mb; impulse(c, px, py, -nx * j, -ny * j, c.grounded ? 0 : 0.4);
  const extra = Math.min(420, -rel * (c.flipT > 0 ? 0.42 : 0.2));                    // a flip hits harder
  b.vx += nx * extra; b.vy += ny * extra; b.w += (nx * c.vy - ny * c.vx) * 0.01; b.last = c;
  if (rel < -90) {
    const k = clamp(-rel / 1100); b.squash = Math.max(b.squash, k);
    sound.play(rel < -620 ? 'smack' : 'thunk');
    g.fx.emit('sparks', c.x + px, c.y + py, { count: 3 + Math.round(k * 14), colors: ['#ffd98a', '#ff9a2e', '#ffffff'] });
    if (rel < -800) { g.shake(0.22); g.hitStop(0.04); }
  }
}
function hitCars(a, b) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > 100) return;
  let best = null;
  for (const h of HULL) for (const k of HULL) {
    const ax = a.x + h.x * Math.cos(a.a) - h.y * Math.sin(a.a), ay = a.y + h.x * Math.sin(a.a) + h.y * Math.cos(a.a);
    const bx = b.x + k.x * Math.cos(b.a) - k.y * Math.sin(b.a), by = b.y + k.x * Math.sin(b.a) + k.y * Math.cos(b.a);
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, depth = h.r + k.r + 4 - l;
    if (depth > 0 && (!best || depth > best.depth)) best = { nx: dx / l, ny: dy / l, depth, x: (ax + bx) / 2, y: (ay + by) / 2 };
  }
  if (!best) return;
  const { nx, ny, depth } = best, sum = a.mass + b.mass;
  a.x -= nx * depth * b.mass / sum; a.y -= ny * depth * b.mass / sum; b.x += nx * depth * a.mass / sum; b.y += ny * depth * a.mass / sum;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rel >= 0) return;
  const j = -1.45 * rel / (1 / a.mass + 1 / b.mass);
  a.vx -= nx * j / a.mass; a.vy -= ny * j / a.mass; b.vx += nx * j / b.mass; b.vy += ny * j / b.mass;
  if (rel < -250) { sound.play('hit'); g.fx.emit('stars', best.x, best.y, { count: 5 }); }
  if (rel < -720 && a.team !== b.team) {         // a proper bonk spills some of the slower one's fizz
    const v = Math.hypot(a.vx - nx * j, a.vy) > Math.hypot(b.vx, b.vy) ? b : a;
    v.fizz = Math.max(0, v.fizz - 20); v.dizzy = 0.5; v.grounded = false; v.noStick = 0.12; v.vy -= 200;
  }
}

function stepWorld(cars, ball, dt, arena) {
  const h = dt / SUB;
  for (const c of cars) { c.cnx = 0; c.cny = 0; c.touch = 0; }
  for (let i = 0; i < SUB; i++) {
    for (const c of cars) stepCar(c, h, arena);
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) hitCars(cars[a], cars[b]);
    for (const c of cars) hitBall(c, ball);
    if (!ball.hidden) stepBall(ball, h, arena, v => { ball.squash = Math.max(ball.squash, clamp(v / 1400)); if (v > 200) sound.play('land'); });
  }
  for (const c of cars) {
    const l = Math.hypot(c.cnx, c.cny); c.grounded = c.touch > 0 && l > 0.1;
    if (c.grounded) { c.nx = c.cnx / l; c.ny = c.cny / l; }
    keepInside(c, arena);
  }
  if (!ball.hidden) keepInside(ball, arena);
  ball.squash = damp(ball.squash, 0, 10, dt);
  for (const p of arena.pads) p.t = damp(p.t, 0, 7, dt);
}
