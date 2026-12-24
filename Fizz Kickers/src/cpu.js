/* The computer players. The ball's path is predicted with the real ball physics (M.path, refreshed a few times a
   second); each CPU picks the first point on it that it can reach, lines up behind the ball, then jumps, flies and flips. */
'use strict';
const LEVELS = [
  { name: 'Easy', doze: 0.4, guard: 0, react: 0.42, err: 80, boost: 0.2, air: 190, flip: 0.15, speed: 0.62, burst: 0 },
  { name: 'Normal', doze: 0.1, guard: 0.6, react: 0.2, err: 36, boost: 0.6, air: 380, flip: 0.55, speed: 0.8, burst: 0.4 },
  { name: 'Hard', doze: 0, guard: 1, react: 0.05, err: 10, boost: 1, air: 720, flip: 1, speed: 1, burst: 1 },
];
function predictBall(ball, arena) {
  const b = Object.assign({}, ball), out = [];
  for (let i = 0; i < 100; i++) { stepBall(b, 1 / 120, arena); stepBall(b, 1 / 120, arena); if (i % 4 === 0) out.push({ x: b.x, y: b.y, t: i / 60 }); }
  return out;
}
const ISLE_RECTS = a => a.rects || (a.rects = a.isles.map(p => { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys); return { x: x - 20, y: y - 14, w: Math.max(...xs) - x + 40, h: Math.max(...ys) - y + 28 }; }));
function cpuInput(c, dt) {
  const L = LEVELS[c.level], ai = c.ai || (c.ai = { t: 0, ex: 0, ey: 0, plan: null, jumpWait: 0, held: 0 }), side = c.team ? -1 : 1;   // side: the way we attack
  const out = { x: 0, y: 0, jump: false, boost: false, burst: false }, ball = M.ball, goalY = (M.arena.goal[0] + M.arena.goal[1]) / 2, floorGoal = M.arena.goal[1] > 800;
  ai.jumpWait -= dt;
  if ((ai.t -= dt) <= 0) {
    ai.t = L.react * (0.7 + g.rand() * 0.6); ai.ex = (g.rand() - 0.5) * 2 * L.err; ai.ey = (g.rand() - 0.5) * L.err;
    let pick = M.path[M.path.length - 1];
    for (const p of M.path) if (Math.hypot(p.x - c.x, (p.y - c.y) * 0.8) < 80 + 620 * L.speed * p.t) { pick = p; break; }
    const mate = M.cars.find(o => o !== c && o.team === c.team);
    const cost = o => Math.hypot(o.x - ball.x, o.y - ball.y) + ((ball.x - o.x) * side < 0 ? 350 : 0);
    ai.plan = { p: pick, doze: g.rand() < L.doze, support: !!mate && cost(mate) < cost(c) - (ai.plan && ai.plan.support ? 0 : 60) };
  }
  // beaten to it with nobody behind us: sit between the ball and our juicer instead of diving in
  const foe = M.cars.filter(o => o.team !== c.team).reduce((m, o) => Math.min(m, Math.hypot(o.x - ball.x, o.y - ball.y)), 1e9), mine = Math.hypot(c.x - ball.x, c.y - ball.y);
  const guard = L.guard && !ai.plan.support && mine > foe * 1.25 + 60 && mine > 230 && c.grounded && (ball.x - c.x) * side > 0 && ball.vx * side < 260 * L.guard;
  const p = ai.plan.p, gx = side > 0 ? W - 100 : 100;
  let dx = gx - p.x, dy = goalY - p.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  let tx = p.x - dx * 52 + ai.ex, ty = p.y - dy * 30 + ai.ey, attack = true;
  const wrongSide = (ball.x - c.x) * side < -15;
  // it's rolling into our own juicer: race back to the mouth
  const danger = M.path.some(q => side > 0 ? q.x < GOAL_X + 20 : q.x > W - GOAL_X - 20) && (ball.x - 800) * side < 350;
  if (ai.plan.support) { tx = lerp(side > 0 ? 260 : W - 260, ball.x, 0.35); ty = 830; attack = false; }
  else if (guard) { tx = lerp(side > 0 ? 190 : W - 190, ball.x, 0.3); ty = 830; attack = false; }
  else if (wrongSide) { tx = clamp(ball.x - side * 230, floorGoal ? 95 : 200, W - (floorGoal ? 95 : 200)); ty = 830; attack = false; }
  // something solid (the soap) between us and the ball: go round its nearer end first
  const isle = attack && M.arena.isles.length && Game2D.physics.raycast(c.x, c.y, (ball.x - c.x), (ball.y - c.y), Math.hypot(ball.x - c.x, ball.y - c.y), ISLE_RECTS(M.arena));
  if (isle) { const r = isle.shape, e = c.x < r.x + r.w / 2 ? -1 : 1; tx = (e < 0 ? r.x : r.x + r.w) + e * 95; ty = c.y > r.y ? r.y - 70 : r.y + 110; }
  if (!attack && c.fizz < 45 && c.grounded) { const b = M.bubbles.find(b => b.t <= 0 && b.y > 780 && Math.abs(b.x - c.x) < 320); if (b) tx = b.x; }

  const rx = tx - c.x, ry = ty - c.y, dist = Math.hypot(ball.x - c.x, ball.y - c.y);
  if (ai.plan.doze && c.grounded && c.ny < -0.6) return out;       // a moment's hesitation
  if (c.grounded) {
    if (c.ny > -0.6) {                                  // on a wall or ceiling: hop off toward the play
      if (ai.jumpWait <= 0) { out.jump = true; ai.jumpWait = 0.4; }
      return out;
    }
    if (Math.abs(rx) > 24) out.x = Math.sign(rx) * L.speed;
    // the breadboard, the soap or a mate between us and the ball never stops us for long: hop when stuck
    ai.held = Math.abs(c.vx) < 40 && out.x ? ai.held + dt : 0;
    if (ai.held > 0.5) { out.jump = true; ai.held = 0; ai.jumpWait = 0.4; }
    out.boost = attack && Math.abs(rx) > 230 && c.face === Math.sign(rx) && c.fizz > 35 && g.rand() < L.boost;
    if (danger && wrongSide && c.face === Math.sign(rx) && Math.abs(rx) > 120 && g.rand() < L.boost) out.boost = true;
    if (isle && ai.jumpWait <= 0 && Math.abs(rx) < 60 && c.fizz > 50) { out.jump = true; ai.jumpWait = 0.45; }
    // getting back to our side with the ball in the way: hop over it instead of pushing it home
    const ahead = (ball.x - c.x) * Math.sign(rx || 1);
    if (!attack && wrongSide && ai.jumpWait <= 0 && ahead > 0 && ahead < 75 + Math.abs(c.vx - ball.vx) * 0.42 && g.rand() < 0.25 + L.boost && c.y - ball.y < 66 && c.y - ball.y > -40) { out.jump = true; ai.jumpWait = 0.5; }
    const up = c.y - p.y;
    // would a jump now actually meet the ball? work out both heights at the moment we get there
    const eta = clamp(Math.abs(ball.x - c.x) / Math.max(220, Math.abs(c.vx - ball.vx) + 60), 0.05, 1.2), qb = M.path[Math.min(M.path.length - 1, Math.round(eta * 15))];
    const low = c.y - 560 * eta + 525 * eta * eta, high = low - (c.fizz > 20 ? 420 * eta * eta : 0) - 60, meets = !L.guard || (qb.y < low + 45 && qb.y > high - 30);
    if (L.guard && attack && !meets && qb.y < high - 30 && Math.abs(ball.x - c.x) < 330) { out.x *= 0.45; out.boost = false; }      // too early: ease off and let it drop
    if (attack && !isle && meets && ai.jumpWait <= 0 && up > 62 && up < L.air && Math.abs(p.x - c.x) < 70 + up * 0.75 && (c.fizz > 25 || up < 230)) { out.jump = true; ai.jumpWait = 0.45; }
  } else if (isle) {
    const l = Math.hypot(rx - c.vx * 0.35, ry - c.vy * 0.3) || 1; out.x = (rx - c.vx * 0.35) / l; out.y = Math.min(0.2, (ry - c.vy * 0.3) / l) - 0.25;
    out.boost = c.y > ty && nose(c).y < 0.1;
  } else if (attack && dist < 700 && c.y - ball.y > -80) {
    // in the air after the ball: aim ahead of it, allowing for our own fall
    const tt = clamp(dist / 850, 0, 0.6), q = M.path[Math.min(M.path.length - 1, Math.round(tt * 15))];
    let ax = q.x - dx * 34 + ai.ex * 0.6 - c.x - c.vx * tt * 0.55, ay = q.y - dy * 20 + ai.ey * 0.6 - c.y - c.vy * tt * 0.75 - 190 * tt;
    const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al; out.x = ax; out.y = ay;
    const n = nose(c);
    out.boost = n.x * ax + n.y * ay > 0.8 && dist > 85 && g.rand() < L.boost * 1.3 && ay < 0.5;
    if (c.airLeft && dist < 118 && ai.jumpWait <= 0.2 && (ball.x - c.x) * side > 5 && g.rand() < L.flip * 0.5) { out.jump = true; const fl = Math.hypot(ball.x - c.x, ball.y - c.y) || 1; out.x = (ball.x - c.x) / fl; out.y = (ball.y - c.y) / fl; }
  } else {
    out.x = Math.sign(rx) * 0.9; out.y = 0.05;            // level out and drift where we want to go
    out.boost = !attack && Math.abs(rx) > 500 && c.fizz > 70 && L.boost > 0.5;
    if (wrongSide && L.guard && Math.abs(rx) > 160 && nose(c).x * Math.sign(rx) > 0.8) { out.boost = true; out.y = -0.1; }      // overshot: straight back
    if (wrongSide && c.airLeft && ai.jumpWait <= 0.36 && dist < 165 && c.y > ball.y - 75 && c.y - ball.y < 90) { out.jump = true; out.x = out.y = 0; }   // not clear of the ball yet: hop again
  }
  // burst: clear it off our own line, or shove it at theirs from close behind
  if (L.burst && c.fizz >= BURST_COST && dist < 150 && (ball.x - c.x) * side > 40) {
    const chance = (ball.x - 800) * side > 330 && Math.abs(ball.y - goalY) < 170 && (floorGoal || Math.abs(c.y - ball.y) < 90);
    if ((danger || chance) && g.rand() < L.burst * 0.12) out.burst = true;
  }
  return out;
}
