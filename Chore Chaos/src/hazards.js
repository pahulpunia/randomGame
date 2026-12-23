'use strict';
/* ---------------- traps ---------------- */
// Two kinds:
//  - one-shot traps: idle -> arm (wind-up you can see and hear) -> fire (hit boxes live) -> cool -> idle
//  - taken-over traps (kind 'ctrl'): a trapper drives them for CTRL_T seconds (left/right moves,
//    action attacks), then they wander home and cool down.
// `zone` is where a one-shot trap hurts; it is never drawn, only the CPUs look at it.
const ARM = 0.45, RELOAD = 3.8, GRACE = 3, CTRL_T = 5, WIND = 0.3;
function hz(o) { return Object.assign({ state: 'idle', t: 0, by: null, kx: 1, pow: 800, hit: () => [] }, o); }
function makeHazards() {
  const L = [];
  const add = o => {
    const h = hz(o);
    if (h.kind === 'ctrl') { h.obj = { x: h.home, vx: 0, face: -1, atkT: 0, atkCd: 0, wind: 0, darts: [], walk: 0 }; h.hx = h.home; h.hy = GY - (h.anchor || 30); }
    L.push(h);
  };
  const fallY = (y0, y1, t, T) => y0 + (y1 - y0) * Math.min(1, (t / T) ** 2);
  const tip = (st, t, T, back) => st === 'fire' ? Math.min(1, (t / T) ** 2) * Math.PI / 2 : st === 'cool' ? Math.max(0, 1 - t / back) * Math.PI / 2 : 0;
  const flap = (st, t) => st === 'fire' ? Math.min(1, t / .08) : st === 'cool' ? Math.max(0, 1 - t / .4) : 0;
  const jetFn = t => Math.min(1, t / .1) * 200 * (t > .62 ? Math.max(0, 1 - (t - .62) / .16) : 1);

  // ---------- upstairs: bathroom + bedroom ----------
  add({
    id: 'puddle', area: 'up', hx: 212, hy: 58, dur: .45, cd: 6, zone: R(40, 166, 330, 84), kx: 0, kxs: .5, ky: .35, pow: 520, dodge: 'hop',
    len: t => Math.min(1, t / .14) * 330,
    hit(t) { return t > .04 && t < .36 ? [R(40, GY - 8, this.len(t), 10)] : []; },
  });
  add({
    id: 'mirror', area: 'up', hx: 420, hy: 84, dur: .6, cd: 4.5, zone: R(380, 160, 80, 42), kx: 0, pow: 700, dodge: 'duck',
    open: flap, hit: t => t > .03 && t < .45 ? [R(380, 160, 80, 42)] : [],
  });
  add({
    id: 'bookshelf', area: 'up', hx: 589, hy: 110, dur: 1.0, cd: 6, zone: R(618, 160, 172, 90), kx: 1, pow: 850,
    ang: (st, t) => tip(st, t, .36, .6), hit: t => t > .16 && t < .5 ? [R(618, 150, 172, 100)] : [],
  });
  add({
    id: 'fan', area: 'up', hx: 772, hy: 26, dur: 1.2, cd: 6, zone: R(728, 160, 88, 90), kx: 0, kxs: .5, ky: .3, pow: 650,
    fy(st, t) { if (st === 'fire') return fallY(24, GY - 22, t, .3); if (st === 'cool') return lerp(GY - 22, 24, Math.min(1, t / .9)); return 24; },
    hit(t) { if (t > .34) return []; const y = this.fy('fire', t); return [R(732, y - 10, 80, 30)]; },
  });
  add({ id: 'robot', area: 'up', kind: 'ctrl', home: 1110, lo: 560, hi: 1140, speed: 130, atkDur: .35, atkCd: 1.6, dodge: 'duck', pow: 700, kxs: .7, ky: .4, cd: 3.5, anchor: 40 });

  // ---------- downstairs: kitchen, living room, hall ----------
  add({
    id: 'fridge', area: 'down', hx: 171, hy: 118, dur: .55, cd: 5, zone: R(212, 160, 118, 90), kx: 1, pow: 900,
    open: flap, hit: t => t > .04 && t < .4 ? [R(212, 150, 118, 100)] : [],
  });
  add({
    id: 'toaster', area: 'down', hx: 284, hy: 146, dur: .75, cd: 5, zone: R(296, 164, 560, 38), kx: 1, kxs: .8, ky: .4, pow: 750, dodge: 'duck',
    toast: t => ({ x: 300 + 720 * t, y: 176 + 40 * t * t }),
    hit(t) { const p = this.toast(t); return [R(p.x - 14, p.y - 10, 28, 22)]; },
  });
  add({
    id: 'cabinet', area: 'down', hx: 425, hy: 70, dur: .6, cd: 4.5, zone: R(330, 160, 190, 42), kx: 0, pow: 700, dodge: 'duck',
    open: flap, hit: t => t > .03 && t < .45 ? [R(330, 160, 190, 42)] : [],
  });
  add({
    id: 'lamp', area: 'down', hx: 820, hy: 52, dur: 1.2, cd: 6, zone: R(778, 160, 84, 90), kx: 0, kxs: .5, ky: .3, pow: 650,
    ly(st, t) { if (st === 'fire') return fallY(46, GY - 34, t, .28); if (st === 'cool') return lerp(GY - 34, 46, Math.min(1, t / .9)); return 46; },
    hit(t) { if (t > .32) return []; const y = this.ly('fire', t); return [R(782, y - 6, 76, 40)]; },
  });
  add({
    id: 'tv', area: 'down', hx: 1050, hy: 148, dur: .9, cd: 5.5, zone: R(928, 160, 124, 90), kx: -1, pow: 800,
    ang: (st, t) => tip(st, t, .32, .5), hit: t => t > .12 && t < .45 ? [R(928, 150, 124, 100)] : [],
  });
  add({ id: 'vacuum', area: 'down', kind: 'ctrl', home: 690, lo: 662, hi: 1160, speed: 260, atkSpeed: 620, atkDur: .45, atkCd: 1.6, hw: 28, hh: 18, dodge: 'jump', pow: 720, cd: 3.5, anchor: 14 });
  add({
    id: 'coatrack', area: 'down', hx: 1386, hy: 100, dur: .9, cd: 5.5, zone: R(1390, 160, 112, 90), kx: 1, pow: 800,
    ang: (st, t) => tip(st, t, .32, .5), hit: t => t > .12 && t < .45 ? [R(1390, 156, 112, 94)] : [],
  });
  add({
    id: 'suitcase', area: 'down', hx: 1232, hy: 40, dur: 1.1, cd: 6, zone: R(1300, 166, 290, 84), kx: 1, pow: 800, dodge: 'jump', mover: true,
    pos(t) {
      if (t < .45) { const u = (t / .45) ** 1.3; return { x: lerp(1232, 1350, u), y: lerp(44, GY, u), a: t * 16 }; }
      const u = Math.min(1, (t - .45) / .6); return { x: 1350 + 236 * (1 - (1 - u) ** 2), y: GY, a: 0 };
    },
    objX(t) { return t < .45 ? 1350 - (.45 - t) * 520 : this.pos(t).x; },
    hit(t) { if (t > 1.05) return []; const q = this.pos(t); return [R(q.x - 22, q.y - 40, 44, 40)]; },
  });

  // ---------- back garden ----------
  for (const [id, x] of [['sprinklerA', 270], ['sprinklerB', 862]]) add({
    id, area: 'garden', hx: x, hy: GY - 6, dur: .8, cd: 5, zone: R(x - 20, 60, 40, 190), kx: 0, kxs: .25, ky: 1.15, pow: 950, sx: x,
    jet: jetFn, hit(t) { const h = this.jet(t); return h > 24 ? [R(x - 14, GY - h, 28, h)] : []; },
  });
  add({
    id: 'apple', area: 'garden', hx: 372, hy: 96, dur: 1.2, cd: 6, zone: R(350, 160, 46, 90), kx: 0, kxs: .5, ky: .3, pow: 650,
    ay(st, t) { return st === 'fire' ? fallY(96, GY - 16, t, .3) : 96; },
    hit(t) { if (t > .34) return []; const y = this.ay('fire', t); return [R(352, y - 18, 40, 36)]; },
  });
  add({
    id: 'swing', area: 'garden', hx: 550, hy: 196, dur: .9, cd: 5, zone: R(408, 120, 284, 130), kx: 0, ky: .5, pow: 820,
    ang(st, t) { return st === 'fire' ? Math.sin(t / .9 * Math.PI * 2) * 1.2 * (1 - t / 1.6) : st === 'arm' ? Math.sin(t * 30) * .12 : Math.sin(G.time * 1.3) * .05; },
    seat(st, t) { const a = this.ang(st, t); return { x: 550 + Math.sin(a) * 168, y: 34 + Math.cos(a) * 168, a }; },
    hit(t) { if (t < .04) return []; const s = this.seat('fire', t); return [R(s.x - 28, s.y - 14, 56, 30)]; },
  });
  add({ id: 'gnome', area: 'garden', kind: 'ctrl', home: 948, lo: 40, hi: 1050, speed: 140, atkSpeed: 520, atkDur: .32, atkCd: 1.6, dodge: 'jump', pow: 780, ky: .55, cd: 3.5, anchor: 36 });

  // ---------- garage ----------
  add({
    id: 'washer', area: 'garage', hx: 170, hy: 196, dur: .7, cd: 5.5, zone: R(130, 160, 196, 90), kx: 1, pow: 850,
    wx(st, t) { if (st === 'fire') return 170 + 120 * (t < .2 ? 0 : Math.min(1, (t - .2) / .35)) ** .7; if (st === 'cool') return lerp(290, 170, Math.min(1, t / 1.4)); return 170; },
    hit(t) { if (t < .2) return []; const x = this.wx('fire', t); return [R(x - 32, 172, 64, 78)]; },
  });
  add({
    id: 'paint', area: 'garage', hx: 466, hy: 28, dur: 1.1, cd: 6, zone: R(406, 160, 120, 90), kx: 0, kxs: .5, ky: .3, pow: 650,
    py(st, t) { return st === 'fire' ? fallY(40, GY, t, .3) : 40; },
    hit(t) { if (t > .34) return []; const y = this.py('fire', t); return [R(408, y - 34, 116, 34)]; },
  });
  add({
    id: 'ball', area: 'garage', hx: 505, hy: 106, dur: 1.4, cd: 5.5, zone: R(480, 160, 560, 90), kx: 1, pow: 700, dodge: 'jump', mover: true,
    pos(t) {
      const x = 505 + 400 * t;
      if (t < .2) return { x, y: fallY(106, GY - 18, t, .2) };
      return { x, y: GY - 17 - Math.abs(Math.sin(Math.PI * (t - .2) / .3)) * 26 * Math.max(0, 1 - (t - .2) / .9) };
    },
    objX(t) { return this.pos(t).x; },
    hit(t) { const q = this.pos(t); return [R(q.x - 17, q.y - 17, 34, 34)]; },
  });
  add({
    id: 'skate', area: 'garage', hx: 652, hy: GY - 8, dur: .62, cd: 5, zone: R(120, 222, 560, 28), kx: -1, pow: 760, dodge: 'jump', mover: true,
    sx(st, t) { if (st === 'fire') return 652 - 860 * Math.min(1, t / .6); if (st === 'cool') return lerp(136, 652, Math.min(1, t / 2.2)); return 652; },
    objX(t) { return this.sx('fire', t); },
    hit(t) { const x = this.sx('fire', t); return [R(x - 28, GY - 14, 56, 14)]; },
  });
  add({
    id: 'cardoor', area: 'garage', hx: 812, hy: 176, dur: .55, cd: 5, zone: R(700, 160, 150, 90), kx: -1, pow: 900,
    open: flap, hit: t => t > .04 && t < .4 ? [R(700, 150, 150, 100)] : [],
  });

  // ---------- front yard ----------
  add({
    id: 'sprinklerC', area: 'front', hx: 560, hy: GY - 6, dur: .8, cd: 5, zone: R(540, 60, 40, 190), kx: 0, kxs: .25, ky: 1.15, pow: 950, sx: 560,
    jet: jetFn, hit(t) { const h = this.jet(t); return h > 24 ? [R(546, GY - h, 28, h)] : []; },
  });
  add({ id: 'rccar', area: 'front', kind: 'ctrl', home: 760, lo: 220, hi: 1120, speed: 340, atkSpeed: 760, atkDur: .4, atkCd: 1.6, hw: 24, hh: 20, dodge: 'jump', pow: 720, cd: 3.5, anchor: 16 });
  add({
    id: 'mower', area: 'front', hx: 968, hy: GY - 26, dur: .85, cd: 5.5, zone: R(360, 196, 640, 54), kx: -1, pow: 820, dodge: 'jump', mover: true,
    mx(st, t) { if (st === 'fire') return 968 - 600 * Math.min(1, t / .8); if (st === 'cool') return lerp(368, 968, Math.min(1, t / 2.5)); return 968; },
    objX(t) { return this.mx('fire', t); },
    hit(t) { const x = this.mx('fire', t); return [R(x - 34, GY - 34, 68, 34)]; },
  });
  add({
    id: 'paper', area: 'front', hx: 1128, hy: 176, dur: .75, cd: 5, zone: R(500, 164, 660, 38), kx: -1, kxs: .8, ky: .4, pow: 650, dodge: 'duck',
    px: t => 1180 - 900 * t,
    hit(t) { const x = this.px(t); return [R(x - 16, 168, 32, 20)]; },
  });
  return L;
}
const zonesOf = h => h.zone ? (Array.isArray(h.zone) ? h.zone : [h.zone]) : [];
const zoneAt = (h, r) => zonesOf(h).find(z => overlap(z, r)) || null;
const zoneHit = (h, r) => !!zoneAt(h, r);

function triggerHazard(h, by) {
  if (h.state !== 'idle') return false;
  const r = G.runner, sk = G.cfg ? SKILL[G.cfg.skill] : SKILL.normal;
  h.t = 0; h.by = by || null;
  if (h.kind === 'ctrl') {
    h.state = 'ctrl'; h.obj.atkCd = .3; h.obj.atkT = 0;
    if (by) by.possess = h;
    SFX.possess();
  } else { h.state = 'arm'; SFX.arm(); }
  if (by && by.cpu) G.lastCpuFire = G.time;
  if (r && r.bot) r.bot.dodge[h.id] = Math.random() < sk.dodge;
  return true;
}
function startAttack(h) {
  const o = h.obj, r = G.runner;
  o.wind = WIND; o.atkCd = h.atkCd; SFX.creak();
  if (r && r.bot) r.bot.dodge[h.id] = Math.random() < Math.min(.95, SKILL[G.cfg.skill].dodge + .15);   // wound-up attacks are easier to read
}
function launchAttack(h) {
  const o = h.obj;
  o.atkT = h.atkDur; SFX.zap();
  if (h.id === 'robot') o.darts.push({ x: o.x + o.face * 18, vx: o.face * 380, t: 0 });
}
function releaseCtrl(h) {
  if (h.by) { h.by.possess = null; h.by.cd = 1; }
  h.state = 'back'; h.t = 0; h.obj.atkT = 0; h.obj.wind = 0;
}
function updateCtrl(h, dt) {
  const o = h.obj, r = G.runner;
  o.atkCd = Math.max(0, o.atkCd - dt);
  if (h.state === 'ctrl') {
    h.t += dt;
    const p = h.by, i = (p && p.input) || {}, pv = (p && p.prev) || {};
    if (o.wind > 0) { o.wind -= dt; o.vx *= .7; if (o.wind <= 0) launchAttack(h); }
    else if (o.atkT > 0) { o.atkT -= dt; if (h.atkSpeed) o.vx = o.face * h.atkSpeed; else o.vx *= .8; }
    else {
      const ax = clamp(i.ax || 0, -1, 1);
      o.vx = lerp(o.vx, ax * h.speed, Math.min(1, dt * 12));
      if (Math.abs(ax) > .2) o.face = ax > 0 ? 1 : -1;
      if (i.act && !pv.act && o.atkCd <= 0) startAttack(h);
    }
    if (h.t >= CTRL_T || !r || r.area !== h.area || G.mode !== 'play') releaseCtrl(h);
  } else if (h.state === 'back') {
    const dx = h.home - o.x;
    if (Math.abs(dx) < 4) { o.x = h.home; o.vx = 0; o.face = -1; h.state = 'cool'; h.t = 0; }
    else { o.vx = Math.sign(dx) * h.speed * .7; o.face = Math.sign(dx); }
  } else if (h.state === 'cool') { h.t += dt; o.vx = 0; if (h.t >= h.cd) { h.state = 'idle'; h.t = 0; } }
  else o.vx = 0;
  o.x = clamp(o.x + o.vx * dt, h.lo, h.hi);
  o.walk += Math.abs(o.vx) * dt;
  for (const d of o.darts) { d.x += d.vx * dt; d.t += dt; }
  o.darts = o.darts.filter(d => d.t < 1.2);
  h.hx = o.x; h.hy = GY - (h.anchor || 30);
}
function ctrlHits(h) {
  const o = h.obj;
  if (h.id === 'robot') return o.darts.map(d => R(d.x - 14, 168, 28, 12));
  if (o.atkT <= 0) return [];
  if (h.id === 'gnome') return [R(o.x - 18, GY - 40, 36, 40)];
  return [R(o.x - h.hw, GY - h.hh, h.hw * 2, h.hh)];
}
function updateHazards(dt) {
  const r = G.runner;
  for (const h of G.hazards) {
    if (h.kind === 'ctrl') updateCtrl(h, dt);
    else {
      h.t += dt;
      if (h.state === 'arm' && h.t >= ARM) { h.state = 'fire'; h.t = 0; SFX.fire(); if (r && r.area === h.area) G.shake = Math.max(G.shake, 3); }
      else if (h.state === 'fire' && h.t >= h.dur) { h.state = 'cool'; h.t = 0; }
      else if (h.state === 'cool' && h.t >= h.cd) { h.state = 'idle'; h.t = 0; }
    }
    if (!r || r.rag || r.gone || G.mode !== 'play' || r.area !== h.area) continue;
    const boxes = h.kind === 'ctrl' ? ctrlHits(h) : h.state === 'fire' ? h.hit(h.t) : [];
    for (const box of boxes) if (overlap(box, prect(r))) {
      let kx;
      if (h.kind === 'ctrl') kx = h.id === 'robot' ? Math.sign(r.x - h.obj.x) || 1 : Math.sign(h.obj.vx) || h.obj.face;
      else kx = h.kx || Math.sign(r.x - (box.x + box.w / 2)) || 1;
      knock(r, kx, h.pow, h);
      break;
    }
  }
}
// Traps the trappers can pick: the ones on screen in the runner's area, left to right.
function viewSpan() { return [G.cam.x - G.vw / 2, G.cam.x + G.vw / 2]; }
function visibleHazards() {
  const r = G.runner; if (!r) return [];
  const [a, b] = viewSpan();
  return G.hazards.filter(h => h.area === r.area && h.hx > a + 14 && h.hx < b - 14).sort((p, q) => p.hx - q.hx || p.hy - q.hy);
}
