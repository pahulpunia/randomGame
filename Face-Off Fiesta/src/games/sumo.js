'use strict';
/* BUMPER SUMO: slide around a shrinking icy ring and bump the other player off the edge. Dash for a big hit.
   Best of three. */
const SU = { r: 38, R0: 232, Rmin: 128, accel: 1500, dashV: 720, cool: 1.1 };
defineGame({
  id: 'sumo', name: 'Bumper Sumo', color: '#a66bff', bg: '#1b2440', first: 2,
  how: 'Push the other blob off the ice. The ring shrinks! Dash to hit hard.',
  hint: { touch: 'Stick to slide · button to dash', keys: (i) => KEYS[i].dirs + ' to slide · ' + KEYS[i].a + ' to dash' },
  input: { touch: TOUCH.stickA('DASH') },
  start(M) { M.s = { b: [{}, {}], cpu: [{}, {}] }; this.round(M); },
  round(M) {
    const s = M.s;
    s.R = SU.R0; s.t = 0; s.fall = [0, 0]; s.out = [false, false];
    s.b = [0, 1].map(i => ({ x: AW / 2, y: MID + (i === 0 ? 120 : -120), vx: 0, vy: 0, cool: 0, dash: 0, look: i === 0 ? -Math.PI / 2 : Math.PI / 2, hit: 0 }));
  },
  update(M, dt) {
    const s = M.s, B = s.b, cx = AW / 2, cy = MID;
    for (let i = 0; i < 2; i++) if (s.out[i]) s.fall[i] = Math.min(1, s.fall[i] + dt * 1.6);
    if (!M.live) return;
    s.t += dt;
    if (s.t > 4) s.R = Math.max(SU.Rmin, s.R - dt * 7);
    for (let i = 0; i < 2; i++) {
      const b = B[i], I = M.in[i];
      if (s.out[i]) continue;
      b.cool = Math.max(0, b.cool - dt); b.dash = Math.max(0, b.dash - dt); b.hit = Math.max(0, b.hit - dt * 3);
      b.vx += I.x * SU.accel * dt; b.vy += I.y * SU.accel * dt;
      if (I.x || I.y) b.look = Math.atan2(I.y, I.x);
      if (I.ap && b.cool <= 0) {
        const dx = I.x || Math.cos(b.look), dy = I.y || Math.sin(b.look), l = Math.hypot(dx, dy) || 1;
        b.vx += dx / l * SU.dashV; b.vy += dy / l * SU.dashV; b.cool = SU.cool; b.dash = 0.35;
        sound.play('whoosh'); g.fx.emit('dust', b.x, b.y, { count: 8 });
      }
      const f = Math.exp(-1.6 * dt); b.vx *= f; b.vy *= f;
      const sp = Math.hypot(b.vx, b.vy), max = b.dash > 0 ? 1100 : 560;
      if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.dash > 0) g.fx.emit('trail', b.x, b.y, { colors: [Game2D.color.alpha(P[i].color, 0.45)], size: [SU.r * 0.9, SU.r * 0.9] });
    }
    // bump: an elastic, extra-bouncy collision, and a dash adds a shove
    const a = B[0], b = B[1];
    if (!s.out[0] && !s.out[1]) {
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
      if (dist < SU.r * 2 && dist > 0) {
        const nx = dx / dist, ny = dy / dist, push = (SU.r * 2 - dist) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const j = -0.95 * vn;            // equal masses, a lively bounce (restitution 0.9)
          a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
          if (a.dash > 0) { b.vx += nx * 260; b.vy += ny * 260; }
          if (b.dash > 0) { a.vx -= nx * 260; a.vy -= ny * 260; }
          a.hit = b.hit = 1;
          const k = Math.min(1, -vn / 900);
          sound.play('bump'); g.shake(0.15 + k * 0.35); if (k > 0.6) g.hitStop(0.05);
          g.fx.emit('stars', (a.x + b.x) / 2, (a.y + b.y) / 2, { count: 4 + (k * 8 | 0) });
        }
      }
    }
    // off the edge?
    const fell = [0, 1].filter(i => !s.out[i] && Math.hypot(B[i].x - cx, B[i].y - cy) > s.R + SU.r * 0.15);
    if (fell.length) {
      for (const i of fell) { s.out[i] = true; sound.play('lose'); g.fx.emit('pop', B[i].x, B[i].y, { colors: [P[i].color, '#ffffff'] }); }
      if (fell.length === 2) M.roundOver(-1, { drawText: 'BOTH FELL!' });
      else M.roundOver(1 - fell[0], { text: P[1 - fell[0]].name + ' WINS THE ROUND!' });
    }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, me = s.b[i], op = s.b[1 - i], c = s.cpu[i], cx = AW / 2, cy = MID;
    c.t = (c.t || 0) - dt;
    if (c.t > 0) return { x: c.x, y: c.y, ap: false };
    c.t = lv(lvl, [0.22, 0.12, 0.05]);
    const mr = Math.hypot(me.x - cx, me.y - cy), orr = Math.hypot(op.x - cx, op.y - cy) || 1;
    let tx, ty;
    if (mr > s.R - lv(lvl, [50, 70, 85])) { tx = cx; ty = cy; }                    // too close to the edge: back to the middle
    else {                                                                         // aim just behind them, pushing outward
      const ox = (op.x - cx) / orr, oy = (op.y - cy) / orr;
      tx = op.x - ox * 18 + op.vx * 0.12; ty = op.y - oy * 18 + op.vy * 0.12;
    }
    // steer: want velocity toward the target, so push against our current drift
    let dx = (tx - me.x) * 3 - me.vx * 0.9, dy = (ty - me.y) * 3 - me.vy * 0.9;
    const l = Math.hypot(dx, dy) || 1, noise = lv(lvl, [0.5, 0.25, 0.08]);
    c.x = dx / l + (M.rand() - 0.5) * noise; c.y = dy / l + (M.rand() - 0.5) * noise;
    const ex = op.x - me.x, ey = op.y - me.y, el = Math.hypot(ex, ey) || 1;
    const aligned = (ex * c.x + ey * c.y) / el > 0.9;
    const ap = me.cool <= 0 && el < lv(lvl, [140, 170, 190]) && aligned && mr < s.R - 60 && M.rand() < lv(lvl, [0.2, 0.4, 0.6]);
    if (ap) { c.x = ex / el; c.y = ey / el; }
    return { x: c.x, y: c.y, ap };
  },
  render(M) {
    const s = M.s, cx = AW / 2, cy = MID, t = g.time;
    d.rect(0, 0, AW, AH, { fill: d.radial(cx, cy, 560, '#2a3f73', '#101833'), stroke: null });
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + t * 0.08, rr = 300 + (k % 3) * 60; d.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 26, 8, { fill: 'rgba(140,190,255,0.08)', stroke: null }, a); }
    d.circle(cx, cy + 10, s.R + 14, { fill: '#0b1226', stroke: null });
    d.circle(cx, cy, s.R + 10, { fill: '#e4cf9a', stroke: '#1d1630', lw: 4 });
    d.circle(cx, cy, s.R, { fill: d.radial(cx - 60, cy - 80, s.R * 1.4, '#ffffff', '#cfe9ff', '#a9d4f5'), stroke: '#7fb6e0', lw: 3 });
    d.line(cx - 46, cy, cx - 22, cy, '#7fb6e0', 5); d.line(cx + 22, cy, cx + 46, cy, '#7fb6e0', 5);
    d.circle(cx, cy, s.R - 26, { stroke: 'rgba(127,182,224,0.5)', lw: 2, dash: [8, 10] });
    for (let i = 0; i < 2; i++) {
      const b = s.b[i], k = 1 - s.fall[i];
      if (k <= 0.02) continue;
      const r = SU.r * (0.4 + 0.6 * k);
      if (b.cool > 0 && !s.out[i]) d.arc(b.x, b.y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - b.cool / SU.cool), { stroke: Game2D.color.alpha(P[i].color, 0.7), lw: 4 });
      else if (!s.out[i]) d.circle(b.x, b.y, r + 8, { stroke: Game2D.color.alpha('#ffffff', 0.55), lw: 3 });
      blob(b.x, b.y, r, i, { look: Math.atan2(s.b[1 - i].y - b.y, s.b[1 - i].x - b.x), squash: b.hit * 0.15, ouch: s.out[i], shadow: !s.out[i] });
    }
  },
  hud(M, i, w, h) { pips(M.sc[i], 2, w / 2, h - 26, P[i].color); },
  icon(x, y, s) {
    d.circle(x, y, s * 0.85, { fill: '#cfe9ff', stroke: '#e4cf9a', lw: 4 });
    d.circle(x - s * 0.3, y + s * 0.1, s * 0.34, P[0].color); d.circle(x + s * 0.32, y - s * 0.12, s * 0.34, P[1].color);
  },
});
