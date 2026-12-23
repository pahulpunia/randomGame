'use strict';
/* PUCK RUSH: air hockey. Drag your mallet around your half and knock the puck into the other goal. First to 3. */
const HK = { wall: 22, goalW: 240, pr: 25, mr: 40, max: 2200 };
defineGame({
  id: 'hockey', name: 'Puck Rush', color: '#4cc9f0', bg: '#123a52', first: 3,
  how: 'Drag your mallet and smash the puck into the other goal. First to 3!',
  hint: { touch: 'Drag your mallet with a finger', keys: (i) => 'Move with ' + KEYS[i].dirs },
  input: { touch: TOUCH.none(), drag: true },
  start(M) {
    M.s = { m: [0, 1].map(i => ({ x: AW / 2, y: i === 0 ? AH - 120 : 120, vx: 0, vy: 0 })), p: { x: AW / 2, y: MID, vx: 0, vy: 0 }, cpu: [{}, {}], glow: 0 };
    this.round(M, 1);
  },
  round(M, first) {
    const s = M.s, last = M.lastScorer;
    s.m.forEach((m, i) => { m.x = AW / 2; m.y = i === 0 ? AH - 120 : 120; m.vx = m.vy = 0; });
    // the player who was scored on gets the puck on their side
    const toward = first ? (M.rand() < 0.5 ? 0 : 1) : 1 - last;
    Object.assign(s.p, { x: AW / 2, y: MID + (toward === 0 ? 150 : -150), vx: 0, vy: 0 });
  },
  update(M, dt) {
    const s = M.s, W = HK.wall, r = HK.mr, pr = HK.pr;
    s.glow = Math.max(0, s.glow - dt * 2);
    // mallets: follow the finger, or slide with keys / stick
    for (let i = 0; i < 2; i++) {
      const m = s.m[i], I = M.in[i], ox = m.x, oy = m.y;
      if (!M.live) { m.vx = m.vy = 0; continue; }
      if (I.drag) {
        const dx = I.drag.x - m.x, dy = I.drag.y - m.y, dist = Math.hypot(dx, dy), max = 2600 * dt;
        if (dist > max) { m.x += dx / dist * max; m.y += dy / dist * max; } else { m.x = I.drag.x; m.y = I.drag.y; }
      } else {
        const sp = 820;
        m.mvx = lerp(m.mvx || 0, I.x * sp, Math.min(1, dt * 14)); m.mvy = lerp(m.mvy || 0, I.y * sp, Math.min(1, dt * 14));
        m.x += m.mvx * dt; m.y += m.mvy * dt;
      }
      m.x = clamp(m.x, W + r, AW - W - r);
      m.y = i === 0 ? clamp(m.y, MID + r, AH - W - r) : clamp(m.y, W + r, MID - r);
      m.vx = (m.x - ox) / dt; m.vy = (m.y - oy) / dt;
    }
    if (!M.live) return;
    // the puck, in small steps so fast hits don't pass through
    const p = s.p, N = 4, h = dt / N, g0 = (AW - HK.goalW) / 2, g1 = (AW + HK.goalW) / 2;
    for (let k = 0; k < N; k++) {
      p.x += p.vx * h; p.y += p.vy * h;
      if (p.x < W + pr) { p.x = W + pr; p.vx = Math.abs(p.vx) * 0.92; this.bonk(s, p.vx); }
      if (p.x > AW - W - pr) { p.x = AW - W - pr; p.vx = -Math.abs(p.vx) * 0.92; this.bonk(s, p.vx); }
      const inMouth = p.x > g0 + 6 && p.x < g1 - 6;
      if (!inMouth) {
        if (p.y < W + pr) { p.y = W + pr; p.vy = Math.abs(p.vy) * 0.92; this.bonk(s, p.vy); }
        if (p.y > AH - W - pr) { p.y = AH - W - pr; p.vy = -Math.abs(p.vy) * 0.92; this.bonk(s, p.vy); }
      } else if (p.y < -pr) { this.goal(M, 0); return; }
      else if (p.y > AH + pr) { this.goal(M, 1); return; }
      for (const m of s.m) {
        const dx = p.x - m.x, dy = p.y - m.y, dist = Math.hypot(dx, dy);
        if (dist < r + pr && dist > 0) {
          const nx = dx / dist, ny = dy / dist;
          p.x = m.x + nx * (r + pr); p.y = m.y + ny * (r + pr);
          // pinned against a wall? keep the puck on the table and push the mallet back instead
          const mouthNow = p.x > g0 + 6 && p.x < g1 - 6;
          const kx = clamp(p.x, W + pr, AW - W - pr), ky = mouthNow ? p.y : clamp(p.y, W + pr, AH - W - pr);
          if (kx !== p.x || ky !== p.y) { p.x = kx; p.y = ky; m.x = p.x - nx * (r + pr); m.y = p.y - ny * (r + pr); }
          const rvx = p.vx - m.vx, rvy = p.vy - m.vy, vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            p.vx -= 1.9 * vn * nx; p.vy -= 1.9 * vn * ny;
            const hit = -vn;
            if (hit > 120) { sound.tone(180 + Math.min(500, hit * 0.3), 0.06, { type: 'triangle', vol: 0.12 }); g.fx.emit('sparks', p.x - nx * pr, p.y - ny * pr, { count: Math.min(14, 3 + hit / 120 | 0), colors: ['#ffffff', '#4cc9f0'] }); }
            if (hit > 900) { g.shake(0.25); s.glow = 1; }
          }
        }
      }
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > HK.max) { p.vx *= HK.max / sp; p.vy *= HK.max / sp; }
    }
    const f = Math.exp(-0.32 * dt); p.vx *= f; p.vy *= f;
    // a puck that hasn't really moved for a while (left still, or pinned in a corner) is nudged back into play
    const tr = s.track || (s.track = { x: p.x, y: p.y, t: 0 });
    if (Math.hypot(p.x - tr.x, p.y - tr.y) > 30) { tr.x = p.x; tr.y = p.y; tr.t = 0; } else tr.t += dt;
    if (tr.t > 2.2) {
      const dx = AW / 2 - p.x, dy = (p.y > MID ? MID + 140 : MID - 140) - p.y, l = Math.hypot(dx, dy) || 1;
      p.vx = dx / l * 420; p.vy = dy / l * 420; tr.t = 0;
      for (const m of s.m) { const ex = m.x - p.x, ey = m.y - p.y, el = Math.hypot(ex, ey) || 1; if (el < 110) { m.x += ex / el * 70; m.y += ey / el * 70; } }
    }
    if (Math.hypot(p.vx, p.vy) > 700) g.fx.emit('trail', p.x, p.y, { colors: ['rgba(140,230,255,0.5)'], size: [pr * 0.8, pr * 0.8] });
  },
  bonk(s, v) { if (Math.abs(v) > 160) sound.tone(120, 0.04, { type: 'square', vol: 0.06 }); },
  goal(M, scorer) {
    M.lastScorer = scorer;
    const s = M.s;
    g.fx.emit('confetti', AW / 2, scorer === 0 ? 30 : AH - 30, { count: 50, colors: [P[scorer].color, '#ffffff', '#ffd23f'] });
    g.shake(0.4); g.flash(P[scorer].color, 0.25, 0.3);
    s.p.vx = s.p.vy = 0; s.p.y = scorer === 0 ? -60 : AH + 60;
    M.roundOver(scorer, { text: 'GOAL!', sub: P[scorer].name + ' scores' });
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, me = s.m[i], p = s.p, c = s.cpu[i], home = i === 0 ? AH - 110 : 110, f = fwd(i);
    c.t = (c.t || 0) - dt; c.back = Math.max(0, (c.back || 0) - dt);
    const incoming = (p.vy * -f) > 120;
    c.react = Math.max(0, (c.react || 0) - dt);
    if (incoming && !c.was) { c.err = (M.rand() - 0.5) * 2 * lv(lvl, [115, 90, 70]); c.react = lv(lvl, [0.34, 0.27, 0.22]); }   // a moment to react to each shot
    c.was = incoming; c.err = c.err || 0;
    // pressing on a puck that won't budge (against a wall)? back off for a moment
    if (Math.hypot(me.x - p.x, me.y - p.y) < HK.mr + HK.pr + 14 && Math.hypot(p.vx, p.vy) < 2000) {
      c.press = (c.press || 0) + dt;
      if (c.press > 0.7 && (p.x < HK.wall + 60 || p.x > AW - HK.wall - 60 || Math.abs(p.y - (i === 0 ? AH : 0)) < HK.wall + 60)) { c.back = 0.5; c.press = 0; }
    } else c.press = 0;
    if (c.back > 0) { c.tx = AW / 2; c.ty = home; c.t = 0; c.mode = 'back'; }
    else if (c.t <= 0 || !c.tx) {
      c.t = lv(lvl, [0.22, 0.12, 0.05]);
      const mine = i === 0 ? p.y > MID - 20 : p.y < MID + 20, coming = (p.vy * -f) > 120;
      const behindMe = (p.y - me.y) * -f > 10;          // the puck is between me and my own goal
      if (mine && (behindMe || !(coming && Math.abs(p.y - me.y) > 160))) {
        // where to send it: the other goal; straight up the wall when it's against a side; out to the side when it's deep in my end
        // easy aims anywhere at the goal; normal and hard aim for the side the other mallet isn't covering
        const open = s.m[1 - i].x < AW / 2 ? 1 : -1, err = (M.rand() - 0.5) * lv(lvl, [180, 80, 30]);
        let bx = AW / 2 + lv(lvl, [0, 55, 82]) * open + err - p.x, by = (i === 0 ? 0 : AH) - p.y;
        if (Math.abs(p.y - (i === 0 ? AH : 0)) < HK.wall + 90) { bx = Math.sign(p.x - AW / 2) || 1; by = f * 0.6; }
        else if (p.x < HK.wall + 70 || p.x > AW - HK.wall - 70) { bx = Math.sign(AW / 2 - p.x) * 0.45; by = f; }
        const bl = Math.hypot(bx, by) || 1, reach = HK.mr + HK.pr - 2;
        bx /= bl; by /= bl;
        const ex = me.x - p.x, ey = me.y - p.y;
        if (ex * bx + ey * by > -reach * 0.5) {
          // on the wrong side of the puck: go round it (never through it, which knocks it toward my own goal)
          const nx = -by, ny = bx, side = ex * nx + ey * ny >= 0 ? 1 : -1;
          c.tx = p.x + nx * side * (reach + 26) - bx * 52; c.ty = p.y + ny * side * (reach + 26) - by * 52; c.mode = 'round';
        } else {
          // behind it: line up, then drive through
          const behindX = p.x - bx * reach, behindY = p.y - by * reach;
          const lined = Math.hypot(me.x - behindX, me.y - behindY) < 26;
          c.tx = lined ? p.x + bx * 70 : behindX; c.ty = lined ? p.y + by * 70 : behindY; c.mode = lined ? 'drive' : 'line';
        }
      } else {
        // guard the goal: stand where the puck will cross the goal line. Normal and hard see bounces off the side
        // walls coming; everyone misjudges each shot a little (easy a lot)
        let px = AW / 2 + (p.x - AW / 2) * 0.3;
        if (coming) {
          let x = p.x + p.vx * Math.abs((home - p.y) / p.vy);
          if (lvl > 0) { const lo = HK.wall + HK.pr, span = AW - 2 * lo; let u = (x - lo) % (2 * span); if (u < 0) u += 2 * span; x = lo + (u > span ? 2 * span - u : u); }
          px = x + c.err * (0.45 + 0.55 * clamp(Math.abs(home - p.y) / 500, 0, 1));   // the misread shrinks as the puck gets close
        }
        if (c.react <= 0 || c.mode !== 'guard') c.tx = clamp(px, AW / 2 - HK.goalW / 2 - 10, AW / 2 + HK.goalW / 2 + 10);
        c.ty = home; c.mode = 'guard';
      }
    }
    c.tx = clamp(c.tx, HK.wall + HK.mr, AW - HK.wall - HK.mr);
    c.ty = i === 0 ? clamp(c.ty, MID + HK.mr, AH - HK.wall - HK.mr) : clamp(c.ty, HK.wall + HK.mr, MID - HK.mr);
    const dx = c.tx - me.x, dy = c.ty - me.y, dist = Math.hypot(dx, dy) || 1;
    const sp = c.mode === 'guard' ? lv(lvl, [340, 450, 580]) : lv(lvl, [480, 760, 1080]);   // slower sideways in goal than on the attack
    const step = Math.min(dist, sp * dt);
    return { drag: { x: me.x + dx / dist * step, y: me.y + dy / dist * step } };
  },
  render(M) {
    const s = M.s, W = HK.wall, g0 = (AW - HK.goalW) / 2;
    d.rrect(0, 0, AW, AH, 30, { fill: '#0f2f45', stroke: null });
    d.rrect(W, W, AW - 2 * W, AH - 2 * W, 26, { fill: d.linear(0, 0, AW, AH, '#e9f6ff', '#d4ecfb'), stroke: '#8fd8ff', lw: 4 });
    for (let x = W + 20; x < AW - W; x += 36) for (let y = W + 20; y < AH - W; y += 36) d.circle(x, y, 1.6, { fill: 'rgba(60,120,160,0.18)', stroke: null });
    d.line(W, MID, AW - W, MID, '#ff6b7d', 5);
    d.circle(AW / 2, MID, 70, { stroke: '#ff6b7d', lw: 5 });
    d.circle(AW / 2, MID, 8, { fill: '#ff6b7d', stroke: null });
    for (let i = 0; i < 2; i++) {
      const y = i === 0 ? AH - W : W, dir = i === 0 ? -1 : 1;
      d.arc(AW / 2, y, 140, i === 0 ? Math.PI : 0, i === 0 ? TAU : Math.PI, { stroke: P[i].color, lw: 4 });
      d.rect(g0, i === 0 ? AH - W - 2 : -2, HK.goalW, W + 4, { fill: '#08131c', stroke: null });
      d.rect(g0 - 8, y - 6, 10, 12, { fill: '#c9d6df', lw: 2 }); d.rect(g0 + HK.goalW - 2, y - 6, 10, 12, { fill: '#c9d6df', lw: 2 });
      d.line(W + 30, MID + dir * -170, AW - W - 30, MID + dir * -170, Game2D.color.alpha(P[i].color, 0.35), 4);
    }
    const p = s.p;
    if (s.glow > 0) d.glow(p.x, p.y, 70, `rgba(255,240,160,${0.6 * s.glow})`);
    d.circle(p.x + 4, p.y + 6, HK.pr, { fill: 'rgba(0,30,60,0.25)', stroke: null });
    d.circle(p.x, p.y, HK.pr, { fill: '#1d1630', stroke: '#000', lw: 3 });
    d.circle(p.x, p.y, HK.pr * 0.62, { stroke: '#4cc9f0', lw: 3 });
    for (let i = 0; i < 2; i++) {
      const m = s.m[i];
      d.circle(m.x + 5, m.y + 8, HK.mr, { fill: 'rgba(0,30,60,0.25)', stroke: null });
      d.circle(m.x, m.y, HK.mr, { fill: P[i].color, lw: 4 });
      d.circle(m.x, m.y, HK.mr * 0.72, { fill: P[i].dark, lw: 3 });
      d.circle(m.x, m.y, HK.mr * 0.42, { fill: P[i].color, lw: 3 });
      d.circle(m.x - 8, m.y - 9, HK.mr * 0.15, { fill: 'rgba(255,255,255,0.6)', stroke: null });
    }
  },
  hud(M, i, w, h) { pips(M.sc[i], 3, w / 2, h - 26, P[i].color); },
  icon(x, y, s) {
    d.circle(x - s * 0.35, y + s * 0.2, s * 0.45, { fill: P[0].color, lw: 3 }); d.circle(x - s * 0.35, y + s * 0.2, s * 0.22, { fill: P[0].dark, lw: 2 });
    d.circle(x + s * 0.45, y - s * 0.35, s * 0.28, { fill: '#1d1630', lw: 2 }); d.circle(x + s * 0.45, y - s * 0.35, s * 0.16, { stroke: '#4cc9f0', lw: 2 });
  },
});
