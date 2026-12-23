'use strict';
/* ---------------- CPU players ---------------- */
// CPU runners walk to the next chore (through doors when it's in another area) and jump, duck or run
// from traps they notice. CPU trappers pick a trap the runner is about to walk into, or take over a
// walking trap and chase the runner with it.
function botRunner(p, dt) {
  const b = p.bot, sk = SKILL[G.cfg.skill];
  const inp = { ax: 0, up: 0, act: 0 };
  p.input = inp;
  if (p.rag || p.gone || G.mode !== 'play') return;
  if (b.idleT > 0) { b.idleT -= dt; return; }
  if (Math.random() < sk.idle * dt * .25) { b.idleT = rnd(.2, .7); return; }
  const me = R(p.x - PW, p.y - PH, PW * 2, PH);   // standing body, so ducking doesn't flicker
  for (const h of G.hazards) {
    if (h.area !== p.area || !b.dodge[h.id]) continue;
    if (h.kind === 'ctrl') {
      if (h.state !== 'ctrl') continue;
      const o = h.obj;
      if (h.id === 'robot') {
        for (const d of o.darts) { const dd = p.x - d.x; if (Math.sign(dd) === Math.sign(d.vx) && Math.abs(dd) < 170) { inp.act = 1; return; } }
        continue;
      }
      const dd = p.x - o.x;
      if ((o.wind > 0 || o.atkT > 0) && Math.sign(dd) === o.face) {
        const ta = Math.max(0, o.wind) + Math.max(0, Math.abs(dd) - 34) / h.atkSpeed;
        if (ta < .2 && p.onGround) { inp.up = 1; return; }
      }
      continue;
    }
    if (!(h.state === 'arm' || h.state === 'fire')) continue;
    const z = zoneAt(h, me); if (!z) continue;
    if (h.dodge === 'duck') { inp.act = 1; return; }
    if (h.dodge === 'hop') { if (h.state === 'arm' && ARM - h.t < .08 && p.onGround) inp.up = 1; return; }
    if (h.dodge === 'jump') {
      const tf = h.state === 'fire' ? h.t : 0, wait = h.state === 'fire' ? 0 : ARM - h.t;
      const ox = h.objX(tf), v = (h.objX(tf + .02) - ox) / .02, d = p.x - ox;
      const ta = wait + Math.max(0, Math.abs(d) - 40) / Math.max(1, Math.abs(v));
      if (Math.sign(d) === Math.sign(v) && ta < .2 && p.onGround) inp.up = 1;
      return;
    }
    const lo = z.x - PW - 6, hi = z.x + z.w + PW + 6;
    const tgt = Math.abs(p.x - lo) < Math.abs(p.x - hi) && lo > MINX ? lo : hi;
    inp.ax = Math.sign(tgt - p.x);
    return;
  }
  const id = curTask(p); if (!id) return;
  const s = taskSpot(id, p);
  const arrived = navTo(p, inp, s.area, s.x);
  if (arrived) {
    if (id === 'car') inp.act = p.prev.act ? 0 : 1;
    else if (!(CHORES[id].carry && p.carry)) inp.act = 1;
  }
  if (Math.abs(inp.ax) > .3) {
    if (Math.abs(p.x - b.lastX) < .5) { b.stuckT += dt; if (b.stuckT > .5) { inp.up = 1; b.stuckT = 0; } }
    else b.stuckT = 0;
  }
  b.lastX = p.x;
}
function navTo(p, inp, area, x) {
  if (!p.onGround) { inp.ax = Math.sign(x - p.x) * .6; return false; }
  if (p.area === area) {
    const dx = x - p.x;
    if (Math.abs(dx) > 12) { inp.ax = clamp(dx / 45, -1, 1); return false; }
    return true;
  }
  const d = routeDoor(p.area, area);
  if (!d) return false;
  const dx = d.x - p.x;
  if (Math.abs(dx) > 10) { inp.ax = clamp(dx / 40, -1, 1); return false; }
  if (p.doorLock <= 0) inp[d.key] = p.prev[d.key] ? 0 : 1;   // tap the door key
  return false;
}
function botTrapper(p, dt) {
  const b = p.bot, sk = SKILL[G.cfg.skill];
  const inp = { ax: 0, up: 0, act: 0 };
  p.input = inp;
  const r = G.runner;
  if (G.mode !== 'play' || !r || r.rag || r.gone) return;
  if (p.possess) {
    const h = p.possess, o = h.obj;
    const dx = (r.x + r.vx * .25) - o.x;
    const range = h.id === 'robot' ? 300 : h.id === 'gnome' ? 150 : 200;
    if (Math.abs(dx) > range * .6) inp.ax = Math.sign(dx);
    else if (Math.sign(dx) !== o.face) inp.ax = Math.sign(dx) * .3;
    b.react = Math.abs(dx) < range && Math.sign(dx) === o.face ? b.react + dt : 0;
    if (b.react > sk.react && o.atkCd <= 0 && o.wind <= 0 && o.atkT <= 0) { b.react = 0; if (Math.random() < .5) inp.act = p.prev.act ? 0 : 1; }
    return;
  }
  if (!p.cursor) return;
  const vis = visibleHazards();
  const hgt = r.crouch ? 44 : PH;
  const fut = R(r.x + r.vx * (ARM + .05) - PW, r.y - hgt, PW * 2, hgt);
  const live = vis.filter(h => h.state === 'idle');
  const tgt = live.find(h => h.kind !== 'ctrl' && zoneHit(h, fut) && zoneHit(h, prect(r)));
  if (!tgt && !b.ctrlWant) {
    const c = live.find(h => h.kind === 'ctrl' && Math.abs(h.hx - r.x) < 420);
    if (c && Math.random() < sk.grab * dt * 2) b.ctrlWant = c;
  }
  if (b.ctrlWant && (b.ctrlWant.state !== 'idle' || !vis.includes(b.ctrlWant))) b.ctrlWant = null;
  const d = h => Math.abs(h.hx - (r.x + r.vx * .5)) + Math.abs(h.hy - (r.y - 40)) * 2;
  const want = tgt || b.ctrlWant || live.sort((a, c) => d(a) - d(c))[0];
  b.stepT -= dt;
  if (want && want !== p.cursor && b.stepT <= 0) { inp.ax = vis.indexOf(want) > vis.indexOf(p.cursor) ? 1 : -1; b.stepT = sk.step * rnd(.8, 1.3); return; }
  if (G.turnT <= GRACE || p.cd > 0) return;
  if (want && want === p.cursor && want.kind === 'ctrl' && want === b.ctrlWant && G.time - (G.lastCpuFire || -99) > sk.gap) { inp.act = p.prev.act ? 0 : 1; if (inp.act) b.ctrlWant = null; return; }
  b.seen = tgt && tgt === p.cursor ? b.seen + dt : 0;
  b.trigT -= dt;
  const busy = G.hazards.some(h => h.kind !== 'ctrl' && (h.state === 'arm' || h.state === 'fire' || (h.state === 'cool' && h.t < .8)));
  const gap = G.time - (G.lastCpuFire || -99) < sk.gap;
  if (b.seen > sk.react && !busy && !gap && b.trigT <= 0) { b.trigT = .1; if (Math.random() < sk.trig) inp.act = 1; }
}
