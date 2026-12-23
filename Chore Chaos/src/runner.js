'use strict';
/* ---------------- players ---------------- */
function makePlayer(i, ctrl) {
  const d = PLAYER_DEFS[i];
  return {
    id: i, name: d.name, color: d.color, dark: d.dark, ctrl, cpu: ctrl === 'cpu',
    area: SPAWN.area, x: SPAWN.x, y: GY, vx: 0, vy: 0, face: 1, onGround: true, crouch: false, land: 0,
    rag: false, ragT: 0, walk: 0, step: 0, prog: 0, carry: null, working: false, gone: false, doorLock: 0,
    score: 0, runs: [], input: {}, prev: {}, cursor: null, cd: 0, possess: null, body: null,
    bot: ctrl === 'cpu' ? { dodge: {}, stuckT: 0, lastX: 0, idleT: 0, stepT: 0, trigT: 0, seen: 0, react: 0 } : null,
  };
}
const curTask = p => G.seq[p.step];
function taskSpot(id, p) {
  if (id === 'car') return { area: CAR.area, x: CAR.x, w: CAR.w };
  const c = CHORES[id];
  if (c.carry) { const s = p.carry ? c.to : c.from; return { area: s.area, x: s.x, w: p.carry ? 50 : 40 }; }
  return { area: c.area, x: c.x, w: c.w };
}
const taskLabel = (id, p) => id === 'car' ? 'Leave in the car!' : CHORES[id].carry ? (p.carry ? CHORES[id].toLabel : CHORES[id].fromLabel) : CHORES[id].name;
// Where to send the runner: the chore itself, or the door that leads toward it.
function guideSpot(r, s) {
  if (s.area === r.area) return s;
  const d = routeDoor(r.area, s.area);
  return d ? { area: r.area, x: d.x, w: 40, door: d } : s;
}
function nearSpot(p, s) { return p.area === s.area && Math.abs(p.x - s.x) < (s.w || 30) / 2 + 18 && p.onGround; }
function goThrough(p, d) {
  const t = DOOR[d.to];
  const dx = t.x - p.x;
  p.area = t.area; p.x = t.x; p.vx = 0; p.vy = 0; p.crouch = false; p.doorLock = .35;
  shiftBody(p, dx);
  if (p === G.runner) {
    G.cam.x = p.x; clampCam(); G.fade = 1; G.banner = { text: AREAS[t.area].name, t: 1.6 };
    for (const q of G.players) if (q !== p) { q.cursor = null; }
  }
  SFX.door();
}
function updateRunner(p, dt) {
  const i = p.input, pv = p.prev;
  const pressed = k => i[k] && !pv[k];
  p.doorLock = Math.max(0, p.doorLock - dt);
  p.land = Math.max(0, p.land - dt * 5);
  if (p.rag || p.gone) { updateBody(p, dt); return; }
  const frozen = G.mode !== 'play';
  const speedMul = p.cpu ? SKILL[G.cfg.skill].speed : 1;
  const door = p.onGround ? doorAt(p) : null;
  if (!frozen && door && p.doorLock <= 0 && pressed(door.key)) { goThrough(p, door); updateBody(p, dt); return; }
  p.crouch = !frozen && !!i.act && p.onGround;
  const ax = frozen || p.crouch ? 0 : clamp(i.ax || 0, -1, 1);
  const target = ax * SPEED * speedMul;
  const acc = p.onGround ? (p.crouch ? 5000 : 3000) : 1500;
  if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);
  if (ax) p.face = ax > 0 ? 1 : -1;
  if (!frozen && pressed('up') && p.onGround && !(door && door.key === 'up')) { p.vy = -JUMP_V; p.onGround = false; p.crouch = false; SFX.jump(); puff(p, 4); }
  p.vy += GRAV * dt; if (p.vy > 1600) p.vy = 1600;
  p.x = clamp(p.x + p.vx * dt, MINX, areaMax(p.area));
  p.y += p.vy * dt;
  if (p.y >= GY) { if (!p.onGround) { p.land = 1; puff(p, 3); } p.y = GY; p.vy = 0; p.onGround = true; } else p.onGround = false;
  const sp = Math.abs(p.vx);
  if (p.onGround && sp > 30) { const before = Math.floor(p.walk / Math.PI); p.walk += sp * dt * .05; if (Math.floor(p.walk / Math.PI) !== before) SFX.step(); }
  updateBody(p, dt);
  if (frozen) return;
  // kick the balls lying around
  for (const b of G.props) if (b.area === p.area && Math.abs(b.x - p.x) < b.r + 12 && b.y > p.y - 50 && Math.abs(b.vx - p.vx) > 40 && b.kickT <= 0) {
    b.vx = p.vx * 1.3 + Math.sign(b.x - p.x || p.face) * 110; b.vy = -240 - Math.abs(p.vx) * .4; b.kickT = .25; SFX.boing();
  }
  // the current chore (only one at a time, in order)
  p.working = false;
  const id = curTask(p); if (!id) return;
  const s = taskSpot(id, p);
  if (id === 'car') { if (nearSpot(p, s) && pressed('act')) endTurn({ escaped: true }); return; }
  const c = CHORES[id];
  if (c.carry) {
    if (!p.carry) { if (i.act && nearSpot(p, s)) { p.carry = id; SFX.pick(); } }
    else if (nearSpot(p, s)) { p.carry = null; advance(p, s); }
  } else if (p.crouch && nearSpot(p, s)) {
    p.working = true; p.prog += dt;
    if (Math.random() < .12) SFX.work();
    if (p.prog >= c.dur) advance(p, s);
  }
}
function advance(p, s) {
  p.step++; p.prog = 0; p.working = false; SFX.done();
  for (let k = 0; k < 14; k++) G.parts.push({ area: s.area, x: s.x, y: GY - 60, vx: rnd(-220, 220), vy: rnd(-420, -120), life: .8, max: .8, c: p.color, s: rnd(3, 6), star: true });
}
function updateTrapper(p, dt) {
  p.cd = Math.max(0, p.cd - dt);
  if (G.mode !== 'play' || p.possess) return;
  const i = p.input, pv = p.prev, r = G.runner;
  const vis = visibleHazards();
  if (!vis.length) { p.cursor = null; return; }
  const d = h => Math.abs(h.hx - r.x) + Math.abs(h.hy - (r.y - 40)) * 2;
  if (!p.cursor || !vis.includes(p.cursor)) p.cursor = vis.reduce((a, h) => d(h) < d(a) ? h : a);
  const ax = i.ax || 0, pax = pv.ax || 0;
  const dir = ax > .5 && pax <= .5 ? 1 : ax < -.5 && pax >= -.5 ? -1 : 0;
  if (dir) { p.cursor = vis[(vis.indexOf(p.cursor) + dir + vis.length) % vis.length]; tone(700, .03, 'square', .02); }
  if (i.act && !pv.act && p.cd <= 0 && G.turnT > GRACE && p.cursor.state === 'idle') { triggerHazard(p.cursor, p); if (p.cursor.kind !== 'ctrl') p.cd = RELOAD; }
}
function puff(p, n) { for (let k = 0; k < n; k++) G.parts.push({ area: p.area, x: p.x + rnd(-10, 10), y: p.y - 4, vx: rnd(-60, 60), vy: rnd(-60, -10), life: .4, max: .4, c: 'rgba(255,255,255,.75)', s: rnd(3, 6), g: -200 }); }
