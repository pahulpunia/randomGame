'use strict';
/* ---------------- bodies: always-on ragdolls ---------------- */
// Every character is a little Verlet ragdoll. While they're fine, each point is pulled toward the
// animation pose with a spring (loose arms and head, firmer legs, the pelvis pinned to the controller),
// so limbs lag, swing and wobble. When something hits them the springs let go and they flop.
// Points: 0 head, 1 neck, 2 pelvis, 3 elbowL, 4 handL, 5 elbowR, 6 handR, 7 kneeL, 8 footL, 9 kneeR, 10 footR
const BONES = [[0, 1, 14], [1, 2, 26], [1, 3, 15], [3, 4, 15], [1, 5, 15], [5, 6, 15], [2, 7, 18], [7, 8, 18], [2, 9, 18], [9, 10, 18], [0, 2, 40]];
const STIFF = [.28, .5, 1, .2, .13, .2, .13, .5, .7, .5, .7];
function pose(p) {
  const f = p.face, x = p.x, y = p.y;
  const dip = (p.land || 0) * 9;
  const mid = (a, b, ox, oy) => ({ x: (a.x + b.x) / 2 + ox, y: (a.y + b.y) / 2 + oy });
  if (p.crouch) {
    const w = p.working ? Math.sin(G.time * 20) * 3 : 0;
    const nk = { x: x + f * 7, y: y - 44 };
    const hands = p.working ? [{ x: x + f * 24 + w, y: y - 18 }, { x: x + f * 20 - w, y: y - 12 }]
      : p.carry ? [{ x: x + f * 18, y: y - 36 }, { x: x + f * 16, y: y - 30 }] : [{ x: x + f * 14, y: y - 14 }, { x: x + f * 8, y: y - 10 }];
    return [{ x: nk.x + f * 3, y: nk.y - 14 }, nk, { x, y: y - 22 },
      { x: x + f * 12, y: y - 30 }, hands[0], { x: x + f * 10, y: y - 26 }, hands[1],
      { x: x - 6 + f * 12, y: y - 14 }, { x: x - 9, y }, { x: x + 6 + f * 12, y: y - 14 }, { x: x + 9, y }];
  }
  const run = Math.min(1, Math.abs(p.vx) / 260), ph = p.walk;
  const bob = p.onGround ? Math.abs(Math.sin(ph)) * 3 * run : 0;
  const lean = clamp(p.vx / SPEED, -1, 1) * 8;
  const pel = { x, y: y - 36 - bob + dip }, nk = { x: x + lean, y: y - 62 - bob + dip * 1.5 };
  const head = { x: nk.x + lean * .3, y: nk.y - 14 };
  const sh = { x: nk.x, y: nk.y + 3 };
  let hands, feet;
  if (!p.onGround) feet = [{ x: x - 8 - f * 4, y: y - 10 }, { x: x + 8 - f * 2, y: y - 3 }];
  else feet = [0, Math.PI].map(o => ({ x: x + Math.sin(ph + o) * 16 * run, y: y - Math.max(0, Math.cos(ph + o)) * 10 * run }));
  if (p.working) hands = [{ x: x + f * 22 + Math.sin(G.time * 20) * 3, y: y - 52 }, { x: x + f * 20 - Math.sin(G.time * 20) * 3, y: y - 46 }];
  else if (p.carry) hands = [{ x: x + f * 18, y: y - 54 }, { x: x + f * 16, y: y - 48 }];
  else if (!p.onGround) hands = [{ x: x - 22, y: nk.y - 16 }, { x: x + 22, y: nk.y - 18 }];
  else hands = [0, Math.PI].map(o => ({ x: x - Math.sin(ph + o) * 15 * run + f * 2, y: sh.y + 26 - Math.abs(Math.sin(ph + o)) * 4 * run }));
  return [head, nk, pel, mid(sh, hands[0], -f * 5, 2), hands[0], mid(sh, hands[1], -f * 5, 2), hands[1],
    mid(pel, feet[0], f * 6, -1), feet[0], mid(pel, feet[1], f * 6, -1), feet[1]];
}
function initBody(p) { p.body = pose(p).map(q => ({ x: q.x, y: q.y, ox: q.x, oy: q.y })); }
function shiftBody(p, dx) { if (p.body) for (const q of p.body) { q.x += dx; q.ox += dx; } }
function updateBody(p, dt) {
  if (!p.body) initBody(p);
  const B = p.body, alive = !p.rag;
  const T = alive ? pose(p) : null;
  const damp = alive ? .86 : .992, g = GRAV * dt * dt * (alive ? .45 : 1);
  for (const q of B) { const vx = (q.x - q.ox) * damp, vy = (q.y - q.oy) * damp; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + g; }
  if (alive) for (let i = 0; i < B.length; i++) { const k = STIFF[i]; B[i].x += (T[i].x - B[i].x) * k; B[i].y += (T[i].y - B[i].y) * k; }
  const xMax = areaMax(p.area) + 12;
  for (let it = 0; it < (alive ? 2 : 8); it++) {
    for (const [a, b, len] of BONES) {
      const A = B[a], C = B[b];
      const dx = C.x - A.x, dy = C.y - A.y, d = Math.hypot(dx, dy) || .001, k = (d - len) / d * .5;
      A.x += dx * k; A.y += dy * k; C.x -= dx * k; C.y -= dy * k;
    }
    for (const q of B) {
      if (q.y > GY) { const vx = q.x - q.ox; q.y = GY; q.oy = GY + (q.y - q.oy) * .3; q.ox = q.x - vx * (alive ? 1 : .7); }
      if (q.x < MINX - 12) { q.x = MINX - 12; q.ox = q.x + (q.x - q.ox) * -.4; }
      if (q.x > xMax) { q.x = xMax; q.ox = q.x + (q.x - q.ox) * -.4; }
      if (q.y < 4) q.y = 4;
    }
    if (alive) { B[2].x = T[2].x; B[2].y = T[2].y; }
  }
  if (alive) { B[2].ox = B[2].x - p.vx * dt; B[2].oy = B[2].y - p.vy * dt; }
  else p.ragT += dt;
  const it = p.dropped;
  if (it) { it.vy += GRAV * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= .98; if (it.y > GY - 8) { it.y = GY - 8; it.vy *= -.3; it.vx *= .6; } it.x = clamp(it.x, MINX, areaMax(p.area)); }
}
function knock(p, kx, pow, h) {
  if (p.rag) return;
  if (!p.body) initBody(p);
  const kxs = h && h.kxs !== undefined ? h.kxs : 1, ky = h && h.ky !== undefined ? h.ky : rnd(.45, .7);
  const base = { x: p.vx * .4 + kx * pow * rnd(.75, 1.1) * kxs, y: -pow * ky };
  if (kx === 0) { base.x = rnd(-200, 200); base.y = -pow * .3; }
  const spin = rnd(-1, 1) * 260;
  for (const q of p.body) {
    const hgt = (p.y - q.y) / PH;
    const vx = base.x * (.7 + hgt * .5) + spin * hgt, vy = base.y * (.8 + hgt * .4);
    q.ox = q.x - vx * DT; q.oy = q.y - vy * DT;
  }
  p.rag = true; p.ragT = 0; p.working = false; p.crouch = false;
  if (p.carry) { p.dropped = { kind: CHORES[p.carry].item, x: p.x, y: p.y - 40, vx: kx * 250, vy: -300 }; p.carry = null; SFX.drop(); }
  SFX.hit(); G.shake = Math.max(G.shake, 7);
  for (let k = 0; k < 10; k++) G.parts.push({ area: p.area, x: p.x, y: p.y - 50, vx: rnd(-300, 300), vy: rnd(-300, 100), life: .5, max: .5, c: '#fff', s: rnd(2, 5), g: 600 });
  if (h && h.by) h.by.hits = (h.by.hits || 0) + 1;
  G.lastHit = h ? h.id : 'manual';
  if (p === G.runner && G.mode === 'play') endTurn({ ko: true, by: h && h.by });
}
