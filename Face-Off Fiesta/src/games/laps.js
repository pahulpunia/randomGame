'use strict';
/* TURBO LAPS: two little cars on an oval track. The gas is always on: just steer. First to drive two laps wins the
   race; best of three, and the cars swap lanes every race. */
const LP = { cx: AW / 2, top: 290, bot: 670, rIn: 112, rOut: 236, car: 16, max: 560, accel: 620, turn: 3.9, laps: 2 };
LP.rc = (LP.rIn + LP.rOut) / 2; LP.hs = (LP.bot - LP.top) / 2; LP.mid = (LP.top + LP.bot) / 2;
LP.len = 4 * LP.hs + TAU * LP.rc;
// The track is every point between rIn and rOut away from its "spine", the line x = cx from y = top to y = bot.
// lapS: how far along the centre line a point is (0 = the start line on the left straight, growing clockwise)
function lapS(x, y) {
  const { cx, top, bot, rc, hs, mid, len } = LP;
  if (y < top) return hs + rc * (Math.atan2(y - top, x - cx) + Math.PI);
  if (y > bot) return 3 * hs + rc * Math.PI + rc * Math.atan2(y - bot, x - cx);
  return x < cx ? (mid - y + len) % len : hs + rc * Math.PI + (y - top);
}
// the point a distance s along the track, r away from the spine (r = rc is the centre line)
function lapPoint(s, r = LP.rc) {
  const { cx, top, bot, rc, hs, mid, len } = LP;
  s = ((s % len) + len) % len;
  if (s < hs) return { x: cx - r, y: mid - s };
  s -= hs;
  if (s < rc * Math.PI) { const f = -Math.PI + s / rc; return { x: cx + r * Math.cos(f), y: top + r * Math.sin(f) }; }
  s -= rc * Math.PI;
  if (s < 2 * hs) return { x: cx + r, y: top + s };
  s -= 2 * hs;
  if (s < rc * Math.PI) { const f = s / rc; return { x: cx + r * Math.cos(f), y: bot + r * Math.sin(f) }; }
  return { x: cx - r, y: bot - (s - rc * Math.PI) };
}
defineGame({
  id: 'laps', name: 'Turbo Laps', color: '#ff5d8f', bg: '#4f9a43', first: 2,
  how: 'The gas is always on: just steer! First to drive two laps wins the race. Best of three.',
  hint: { touch: 'Hold the left or right side to steer', keys: (i) => 'Steer with ' + KEYS[i].lr },
  input: { touch: TOUCH.two(['◀', '▶']) },
  start(M) { M.s = { cars: [], cpu: [{}, {}] }; this.round(M); },
  round(M) {
    const s = M.s, swap = (M.sc[0] + M.sc[1]) % 2 === 1;
    s.cars = [0, 1].map(i => {
      const outer = (i === 0) !== swap, x = outer ? LP.cx - LP.rOut + 34 : LP.cx - LP.rIn - 34;
      const y = LP.mid + (outer ? -18 : 40);   // a small head start on the longer outside lane
      const c = { x, y, a: -Math.PI / 2, v: 0, s: lapS(x, y), prog: 0, bump: 0, flash: 0, note: '' };
      c.prog = c.s > LP.len / 2 ? c.s - LP.len : c.s;
      return c;
    });
  },
  update(M, dt) {
    const s = M.s;
    s.cars.forEach(c => { c.bump = Math.max(0, c.bump - dt); c.flash = Math.max(0, c.flash - dt); });
    if (!M.live) return;
    s.cars.forEach((c, i) => {
      const I = M.in[i], steer = (I.r ? 1 : 0) - (I.l ? 1 : 0);
      c.a += steer * LP.turn * dt * clamp(c.v / 260, 0.4, 1);
      const top = LP.max * (steer ? 0.94 : 1);
      c.v = c.v < top ? Math.min(top, c.v + LP.accel * dt) : Math.max(top, c.v - LP.accel * dt);
      c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
      // the kerbs: slide along them and lose speed, more for a head-on hit
      const qy = clamp(c.y, LP.top, LP.bot), dx = c.x - LP.cx, dy = c.y - qy, dist = Math.hypot(dx, dy) || 1;
      const outside = dist > LP.rOut - LP.car, inside = dist < LP.rIn + LP.car;
      if (outside || inside) {
        const lim = outside ? LP.rOut - LP.car : LP.rIn + LP.car, nx = dx / dist, ny = dy / dist;
        c.x = LP.cx + nx * lim; c.y = qy + ny * lim;
        const into = Math.max(0, (Math.cos(c.a) * nx + Math.sin(c.a) * ny) * (outside ? 1 : -1));
        let tx = -ny, ty = nx;
        if (Math.cos(c.a) * tx + Math.sin(c.a) * ty < 0) { tx = -tx; ty = -ty; }
        c.a += angleDiff(c.a, Math.atan2(ty, tx)) * 0.6;
        c.v *= (1 - 0.55 * into) * Math.exp(-0.8 * dt);
        if (c.bump <= 0 && into > 0.15) { sound.play('bump'); c.bump = 0.3; g.fx.emit('dust', c.x, c.y, { count: 6 }); }
      }
      // how far round the track: a lap is counted when the car really went all the way round
      const ns = lapS(c.x, c.y);
      let ds = ns - c.s;
      if (ds > LP.len / 2) ds -= LP.len; else if (ds < -LP.len / 2) ds += LP.len;
      const before = Math.floor(c.prog / LP.len);
      c.prog += ds; c.s = ns;
      const lap = Math.floor(c.prog / LP.len);
      if (lap > before && lap >= 1 && lap < LP.laps) { c.note = LP.laps - lap === 1 ? 'FINAL LAP!' : 'LAP ' + (lap + 1); c.flash = 1.2; sound.play('coin'); }
    });
    // cars bump each other
    const [a, b] = s.cars, dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < LP.car * 2.1) {
      const p = (LP.car * 2.1 - dist) / 2, nx = dx / dist, ny = dy / dist;
      a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; a.v *= 0.98; b.v *= 0.98;
      if (a.bump <= 0) { sound.play('tap'); a.bump = b.bump = 0.25; }
    }
    const done = s.cars.map(c => c.prog >= LP.laps * LP.len);
    if (done[0] || done[1]) {
      const w = done[0] && done[1] ? (a.prog >= b.prog ? 0 : 1) : done[0] ? 0 : 1;
      g.fx.emit('confetti', s.cars[w].x, s.cars[w].y, { count: 30, colors: [P[w].color, '#ffd23f', '#ffffff'] });
      M.roundOver(w, { text: P[w].name + ' WINS THE RACE!' });
    }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, c = s.cars[i], k = s.cpu[i];
    if (!M.live || !c) return {};
    k.t = (k.t || 0) - dt;
    if (k.t <= 0) {
      k.t = lv(lvl, [0.14, 0.07, 0.03]);
      // aim a little way down the track, on a racing line that hugs the inside more the better the driver
      const r = lv(lvl, [LP.rc + 20, LP.rc - 10, LP.rIn + 34]) + Math.sin(M.t * 1.3 + i * 2) * lv(lvl, [26, 10, 3]);
      const t = lapPoint(c.s + lv(lvl, [115, 140, 155]), r);
      const diff = angleDiff(c.a, Math.atan2(t.y - c.y, t.x - c.x)), dead = lv(lvl, [0.15, 0.07, 0.035]);
      k.steer = diff > dead ? 1 : diff < -dead ? -1 : 0;
    }
    return { l: k.steer < 0, r: k.steer > 0 };
  },
  render(M) {
    const s = M.s, ctx = g.ctx;
    d.rect(0, 0, AW, AH, { fill: '#4f9a43', stroke: null });
    for (let y = 0; y < AH; y += 64) d.rect(0, y, AW, 32, { fill: 'rgba(255,255,255,0.05)', stroke: null });
    const stadium = (r) => { ctx.beginPath(); ctx.arc(LP.cx, LP.top, r, Math.PI, 0); ctx.arc(LP.cx, LP.bot, r, 0, Math.PI); ctx.closePath(); };
    const kerb = (r, w) => { stadium(r); ctx.lineWidth = w; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.setLineDash([20, 20]); ctx.strokeStyle = '#ff4d5e'; ctx.stroke(); ctx.setLineDash([]); };
    stadium(LP.rOut + 14); ctx.fillStyle = 'rgba(10,5,25,0.18)'; ctx.fill();
    stadium(LP.rOut); ctx.fillStyle = '#464b57'; ctx.fill();
    stadium(LP.rIn); ctx.fillStyle = '#5aa84c'; ctx.fill();
    kerb(LP.rOut, 12); kerb(LP.rIn, 12);
    stadium(LP.rc); ctx.setLineDash([26, 30]); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.stroke(); ctx.setLineDash([]);
    // the infield: a few trees and a flag
    for (const [x, y] of [[LP.cx - 30, LP.top + 40], [LP.cx + 34, LP.mid - 60], [LP.cx - 20, LP.mid + 90], [LP.cx + 26, LP.bot - 30]]) { d.circle(x + 4, y + 5, 22, { fill: 'rgba(10,5,25,0.2)', stroke: null }); d.circle(x, y, 22, { fill: '#2f7d3a', lw: 3 }); d.circle(x - 6, y - 6, 8, { fill: 'rgba(255,255,255,0.18)', stroke: null }); }
    // start / finish line across the left straight
    const x0 = LP.cx - LP.rOut + 6, x1 = LP.cx - LP.rIn - 6, n = 8, sq = (x1 - x0) / n;
    for (let k = 0; k < n; k++) for (let r = 0; r < 2; r++) d.rect(x0 + k * sq, LP.mid - sq + r * sq, sq, sq, { fill: (k + r) % 2 ? '#1d1630' : '#ffffff', stroke: null });
    s.cars.forEach((c, i) => this.car(c, i));
  },
  car(c, i) {
    const ctx = g.ctx;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    d.rrect(-17, -9, 38, 22, 7, { fill: 'rgba(10,5,25,0.3)', stroke: null });
    for (const [x, y] of [[-15, -14], [6, -14], [-15, 9], [6, 9]]) d.rrect(x, y, 10, 5, 2, { fill: '#1d1630', stroke: null });
    d.rrect(-20, -11, 40, 22, 8, { fill: P[i].color, lw: 3 });
    d.rect(-20, -3, 40, 6, { fill: 'rgba(255,255,255,0.35)', stroke: null });
    d.rrect(4, -8, 9, 16, 3, { fill: '#cfe8ff', stroke: '#1d1630', lw: 2 });
    d.circle(-6, 0, 6, { fill: '#ffffff', lw: 2.5 });
    ctx.restore();
  },
  hud(M, i, w, h) {
    const s = M.s, c = s.cars[i];
    pips(M.sc[i], 2, w / 2, h - 24, P[i].color, 8);
    if (!c) return;
    const lap = clamp(Math.floor(c.prog / LP.len) + 1, 1, LP.laps), ahead = c.prog >= s.cars[1 - i].prog;
    d.text('LAP ' + lap + '/' + LP.laps + (M.live ? (ahead ? ' · 1ST' : ' · 2ND') : ''), w / 2, h - 58, { size: 20, color: '#ffffff' });
    if (c.flash > 0) d.text(c.note, w / 2, h * 0.6, { size: 34, color: '#ffd23f', alpha: Math.min(1, c.flash * 2) });
  },
  icon(x, y, s) {
    d.rrect(x - s * 0.95, y - s * 0.62, s * 1.9, s * 1.24, s * 0.6, { fill: '#464b57', stroke: '#ffffff', lw: 3 });
    d.rrect(x - s * 0.5, y - s * 0.22, s * 1.0, s * 0.44, s * 0.18, { fill: '#ff5d8f', lw: 2.5 });
    d.rrect(x + s * 0.08, y - s * 0.14, s * 0.22, s * 0.28, 2, { fill: '#cfe8ff', stroke: null });
  },
});
