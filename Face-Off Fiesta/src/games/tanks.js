'use strict';
/* TANK TANGO: drive around the blocks and fire shells that bounce off the walls. One hit wins the round (careful:
   your own shells can hit you too). Best of three. */
const TK = {
  r: 21, speed: 205, turn: 4.2, shell: 440, sr: 6, bounces: 2, life: 3.4, max: 3, cool: 0.32, wall: 16,
  blocks: [[70, 286, 130, 26], [340, 648, 130, 26], [340, 286, 130, 26], [70, 648, 130, 26], [240, 430, 60, 100], [118, 464, 34, 32], [388, 464, 34, 32]],
};
TK.rects = [[0, 0, AW, TK.wall], [0, AH - TK.wall, AW, TK.wall], [0, 0, TK.wall, AH], [AW - TK.wall, 0, TK.wall, AH]].concat(TK.blocks);
defineGame({
  id: 'tanks', name: 'Tank Tango', color: '#ffd23f', bg: '#2e3326', first: 2,
  how: 'Drive and fire bouncing shells. One hit wins the round. Watch out for your own shells!',
  hint: { touch: 'Stick to drive · button to fire', keys: (i) => KEYS[i].dirs + ' to drive · ' + KEYS[i].a + ' to fire' },
  input: { touch: TOUCH.stickA('FIRE') },
  start(M) { M.s = {}; this.round(M); },
  round(M) {
    const s = M.s;
    s.t = [{ x: AW / 2, y: AH - 90, a: -Math.PI / 2 }, { x: AW / 2, y: 90, a: Math.PI / 2 }].map(t => Object.assign(t, { cool: 0, dead: false, tread: 0, recoil: 0 }));
    s.shells = []; s.cpu = [{}, {}]; s.time = 0;
  },
  hitsWall(x, y, r) { for (const [rx, ry, rw, rh] of TK.rects) if (x + r > rx && x - r < rx + rw && y + r > ry && y - r < ry + rh) return true; return false; },
  push(t) {   // move a tank out of any block it overlaps
    for (const [rx, ry, rw, rh] of TK.rects) {
      const cx = clamp(t.x, rx, rx + rw), cy = clamp(t.y, ry, ry + rh), dx = t.x - cx, dy = t.y - cy, d2 = dx * dx + dy * dy;
      if (d2 < TK.r * TK.r) {
        if (d2 > 1e-6) { const dd = Math.sqrt(d2), k = (TK.r - dd) / dd; t.x += dx * k; t.y += dy * k; }
        else { const L = t.x - rx, R = rx + rw - t.x, T = t.y - ry, B = ry + rh - t.y, m = Math.min(L, R, T, B); if (m === L) t.x = rx - TK.r; else if (m === R) t.x = rx + rw + TK.r; else if (m === T) t.y = ry - TK.r; else t.y = ry + rh + TK.r; }
      }
    }
  },
  update(M, dt) {
    const s = M.s;
    if (!M.live) return;
    s.time += dt;
    for (let i = 0; i < 2; i++) {
      const t = s.t[i], I = M.in[i];
      if (t.dead) continue;
      t.cool = Math.max(0, t.cool - dt); t.recoil = Math.max(0, t.recoil - dt * 5);
      const m = Math.hypot(I.x, I.y);
      if (m > 0.3) {
        const want = Math.atan2(I.y, I.x), diff = angleDiff(t.a, want);
        t.a += clamp(diff, -TK.turn * dt, TK.turn * dt);
        const go = Math.max(0, Math.cos(diff)) * Math.min(1, m) * TK.speed * dt;
        t.x += Math.cos(t.a) * go; t.y += Math.sin(t.a) * go; t.tread += go;
        this.push(t);
      }
      if (I.ap && t.cool <= 0 && s.shells.filter(sh => sh.o === i).length < TK.max) {
        const mx = t.x + Math.cos(t.a) * (TK.r + 12), my = t.y + Math.sin(t.a) * (TK.r + 12);
        t.cool = TK.cool; t.recoil = 1;
        if (this.hitsWall(mx, my, TK.sr)) { g.fx.emit('smoke', mx, my, { count: 4 }); sound.play('bump'); }
        else {
          s.shells.push({ x: mx, y: my, vx: Math.cos(t.a) * TK.shell, vy: Math.sin(t.a) * TK.shell, o: i, b: 0, age: 0 });
          sound.play('shoot'); g.fx.emit('smoke', mx, my, { count: 3 });
        }
      }
    }
    // shells: bounce off walls a couple of times, then fizzle
    const N = 3, h = dt / N, hit = [false, false];
    for (const sh of s.shells) {
      sh.age += dt;
      for (let k = 0; k < N && !sh.gone; k++) {
        const ox = sh.x, oy = sh.y;
        sh.x += sh.vx * h;
        if (this.hitsWall(sh.x, sh.y, TK.sr)) { sh.x = ox; sh.vx = -sh.vx; sh.b++; sound.play('tick'); }
        sh.y += sh.vy * h;
        if (this.hitsWall(sh.x, sh.y, TK.sr)) { sh.y = oy; sh.vy = -sh.vy; sh.b++; sound.play('tick'); }
        if (sh.b > TK.bounces || sh.age > TK.life) { sh.gone = true; g.fx.emit('smoke', sh.x, sh.y, { count: 3 }); }
        for (let i = 0; i < 2 && !sh.gone; i++) {
          const t = s.t[i];
          if (!t.dead && (sh.o !== i || sh.age > 0.15) && Math.hypot(sh.x - t.x, sh.y - t.y) < TK.r + TK.sr) { hit[i] = true; sh.gone = true; }
        }
      }
    }
    s.shells = s.shells.filter(sh => !sh.gone);
    if (hit[0] || hit[1]) {
      for (let i = 0; i < 2; i++) if (hit[i]) {
        const t = s.t[i]; t.dead = true;
        g.fx.emit('debris', t.x, t.y, { count: 18, colors: [P[i].color, P[i].dark, '#3a3a3a'] }); g.fx.emit('sparks', t.x, t.y, { count: 26, colors: ['#ffd23f', '#ff7a3d', '#ffffff'] });
      }
      sound.play('explode'); g.shake(0.6); g.hitStop(0.1);
      if (hit[0] && hit[1]) M.roundOver(-1, { drawText: 'BOTH HIT!' });
      else M.roundOver(hit[0] ? 1 : 0, { text: 'DIRECT HIT!', sub: P[hit[0] ? 1 : 0].name + ' takes the round' });
    }
  },
  // is the straight line between two points clear of blocks?
  clear(ax, ay, bx, by) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 10);
    for (let k = 1; k < n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; if (this.hitsWall(x, y, TK.sr)) return false; }
    return true;
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, me = s.t[i], op = s.t[1 - i], c = s.cpu[i];
    if (!M.live || me.dead) return {};
    c.t = (c.t || 0) - dt;
    if (c.t <= 0) {
      c.t = lv(lvl, [0.3, 0.16, 0.07]);
      c.see = !op.dead && this.clear(me.x, me.y, op.x, op.y);
      // dodge a shell that is about to pass close by
      c.dodge = null;
      for (const sh of s.shells) {
        const rx = me.x - sh.x, ry = me.y - sh.y, v2 = sh.vx * sh.vx + sh.vy * sh.vy, tt = clamp((rx * sh.vx + ry * sh.vy) / v2, 0, 0.7);
        const cx = sh.x + sh.vx * tt - me.x, cy = sh.y + sh.vy * tt - me.y;
        if (Math.hypot(cx, cy) < TK.r + 26 && (sh.o !== i || sh.age > 0.2) && M.rand() < lv(lvl, [0.35, 0.7, 0.95])) { const l = Math.hypot(sh.vx, sh.vy); c.dodge = { x: -sh.vy / l, y: sh.vx / l }; if (cx * c.dodge.x + cy * c.dodge.y > 0) { c.dodge.x *= -1; c.dodge.y *= -1; } }
      }
      if (!c.see) {   // head for a spot that can see them: try a few points around the arena
        let best = null, bd = 1e9;
        for (let k = 0; k < 14; k++) {
          const px = 40 + M.rand() * (AW - 80), py = (i === 0 ? MID - 40 : 40) + M.rand() * (MID);
          if (this.hitsWall(px, py, TK.r + 4) || !this.clear(px, py, op.x, op.y) || !this.clear(me.x, me.y, px, py)) continue;
          const dd = Math.hypot(px - me.x, py - me.y); if (dd < bd) { bd = dd; best = { x: px, y: py }; }
        }
        if (best) c.goal = best; else if (!c.goal || Math.hypot(c.goal.x - me.x, c.goal.y - me.y) < 30) c.goal = { x: 40 + M.rand() * (AW - 80), y: 40 + M.rand() * (AH - 80) };
      }
    }
    if (c.dodge) return { x: c.dodge.x, y: c.dodge.y };
    if (c.see) {
      const want = Math.atan2(op.y - me.y, op.x - me.x) + (c.aimErr || 0), diff = angleDiff(me.a, want);
      if (M.rand() < 0.02) c.aimErr = (M.rand() - 0.5) * lv(lvl, [0.5, 0.25, 0.08]);
      const fire = Math.abs(diff) < lv(lvl, [0.2, 0.1, 0.05]) && M.rand() < lv(lvl, [0.04, 0.1, 0.25]);
      const far = Math.hypot(op.x - me.x, op.y - me.y) > 330;
      // turn in place (a small push in the wanted direction) or close in
      return { x: Math.cos(want) * (far ? 1 : 0.32), y: Math.sin(want) * (far ? 1 : 0.32), ap: fire };
    }
    const g2 = c.goal || { x: AW / 2, y: MID };
    const dx = g2.x - me.x, dy = g2.y - me.y, l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l };
  },
  render(M) {
    const s = M.s;
    d.rect(0, 0, AW, AH, { fill: '#3b4231', stroke: null });
    gridLines(TK.wall, TK.wall, AW - TK.wall, AH - TK.wall, 48, 'rgba(255,255,255,0.05)', 2);
    for (let k = 0; k < 30; k++) d.circle((k * 131) % AW, (k * 257) % AH, 6 + (k % 4) * 3, { fill: 'rgba(0,0,0,0.08)', stroke: null });
    for (const [x, y, w, h] of TK.rects) {
      d.rect(x + 4, y + 6, w, h, { fill: 'rgba(0,0,0,0.3)', stroke: null });
      d.rrect(x, y, w, h, 4, { fill: '#8b7a5a', lw: 3 });
      d.rect(x + 3, y + 3, w - 6, Math.min(8, h / 3), { fill: 'rgba(255,255,255,0.18)', stroke: null });
    }
    for (let i = 0; i < 2; i++) {
      const t = s.t[i];
      if (t.dead) { d.circle(t.x, t.y, 26, { fill: 'rgba(20,20,20,0.6)', stroke: null }); continue; }
      d.push({ x: t.x, y: t.y, rot: t.a });
      d.rrect(-24, -20, 48, 40, 8, { fill: 'rgba(0,0,0,0.25)', stroke: null });
      for (const side of [-1, 1]) {
        d.rrect(-24, side * 15 - 7, 48, 14, 5, { fill: '#2a2a2a', lw: 2.5 });
        for (let k = -2; k <= 2; k++) { const x = k * 10 + ((t.tread * (side > 0 ? 1 : 1)) % 10); d.line(x, side * 15 - 6, x, side * 15 + 6, '#555', 2); }
      }
      d.rrect(-18, -12, 36, 24, 6, { fill: P[i].color, lw: 3 });
      d.rrect(4 - t.recoil * 6, -4, 26, 8, 3, { fill: P[i].dark, lw: 2.5 });
      d.circle(-1, 0, 11, { fill: P[i].dark, lw: 3 });
      d.circle(-4, -3, 3.5, { fill: 'rgba(255,255,255,0.5)', stroke: null });
      d.pop();
    }
    for (const sh of s.shells) { d.glow(sh.x, sh.y, 18, Game2D.color.alpha(P[sh.o].light, 0.7)); d.circle(sh.x, sh.y, TK.sr, { fill: '#fff7d6', lw: 2 }); }
  },
  hud(M, i, w, h) { pips(M.sc[i], 2, w / 2, h - 26, P[i].color); },
  icon(x, y, s) {
    d.push({ x, y, rot: -0.5 }); d.rrect(-s * 0.6, -s * 0.45, s * 1.2, s * 0.9, 6, { fill: P[0].color, lw: 3 }); d.rrect(0, -s * 0.12, s * 0.8, s * 0.24, 3, { fill: P[0].dark, lw: 2 }); d.circle(0, 0, s * 0.28, { fill: P[0].dark, lw: 2 }); d.pop();
  },
});
