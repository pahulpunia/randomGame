'use strict';
/* PAINT GRAB: roll your color over as much of the floor as you can in 30 seconds. Rolling over the other color
   paints over it, and a paint bucket makes a big splash. Most floor wins. */
const PT = { cell: 30, cols: 18, rows: 32, r: 30, speed: 360, time: 30, splash: 105 };
defineGame({
  id: 'paint', name: 'Paint Grab', color: '#ff7ad9', bg: '#efe7d8', first: 1,
  how: 'Roll your color over the floor and paint over theirs. Grab buckets! Most floor after 30 seconds wins.',
  hint: { touch: 'Drag your roller with a finger', keys: (i) => 'Move with ' + KEYS[i].dirs },
  input: { touch: TOUCH.none(), drag: true },
  start(M) { M.s = { cpu: [{}, {}] }; this.round(M); },
  round(M) {
    const s = M.s;
    Object.assign(s, { own: new Int8Array(PT.cols * PT.rows).fill(-1), cnt: [0, 0], bucket: null, nextB: 3.5, splash: [], t: 0, ended: false });
    s.p = [0, 1].map(i => ({ x: AW / 2, y: i === 0 ? AH - 150 : 150, vx: 0, vy: 0, a: i === 0 ? -Math.PI / 2 : Math.PI / 2 }));
  },
  paint(M, x, y, rad, i) {
    const s = M.s, c0 = Math.max(0, Math.floor((x - rad) / PT.cell)), c1 = Math.min(PT.cols - 1, Math.floor((x + rad) / PT.cell));
    const r0 = Math.max(0, Math.floor((y - rad) / PT.cell)), r1 = Math.min(PT.rows - 1, Math.floor((y + rad) / PT.cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const dx = (c + 0.5) * PT.cell - x, dy = (r + 0.5) * PT.cell - y, k = r * PT.cols + c, o = s.own[k];
      if (dx * dx + dy * dy > rad * rad || o === i) continue;
      if (o >= 0) s.cnt[o]--;
      s.own[k] = i; s.cnt[i]++;
    }
  },
  update(M, dt) {
    const s = M.s;
    s.splash = s.splash.filter(k => (k.t += dt) < 0.6);
    if (!M.live || s.ended) return;
    s.t += dt;
    for (let i = 0; i < 2; i++) {
      const p = s.p[i], I = M.in[i];
      let tx = I.x, ty = I.y;
      if (I.drag) {
        const dx = I.drag.x - p.x, dy = I.drag.y - p.y, dist = Math.hypot(dx, dy), k = Math.min(1, dist / 40) / (dist || 1);
        tx = dist > 3 ? dx * k : 0; ty = dist > 3 ? dy * k : 0;
      }
      const f = Math.min(1, dt * 10);
      p.vx += (tx * PT.speed - p.vx) * f; p.vy += (ty * PT.speed - p.vy) * f;
      if (Math.hypot(p.vx, p.vy) > 30) p.a = Math.atan2(p.vy, p.vx);
      p.x = clamp(p.x + p.vx * dt, PT.r, AW - PT.r); p.y = clamp(p.y + p.vy * dt, PT.r, AH - PT.r);
      this.paint(M, p.x, p.y, PT.r, i);
      const b = s.bucket;
      if (b && Math.hypot(b.x - p.x, b.y - p.y) < PT.r + 24) {
        this.paint(M, b.x, b.y, PT.splash, i);
        s.splash.push({ x: b.x, y: b.y, i, t: 0 }); s.bucket = null; s.nextB = s.t + 4 + M.rand() * 3;
        sound.play('powerup'); g.shake(0.15);
        g.fx.emit('confetti', b.x, b.y, { count: 26, colors: [P[i].color, P[i].light] });
      }
    }
    // rollers bounce off each other
    const [a, b] = s.p, dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < PT.r * 2) {
      const push = (PT.r * 2 - dist) / 2, nx = dx / dist, ny = dy / dist;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      a.vx -= nx * 120; a.vy -= ny * 120; b.vx += nx * 120; b.vy += ny * 120;
    }
    if (!s.bucket && s.t >= s.nextB && s.t < PT.time - 3) s.bucket = { x: 70 + M.rand() * (AW - 140), y: 170 + M.rand() * (AH - 340) };
    if (s.t >= PT.time) {
      s.ended = true;
      const [n0, n1] = s.cnt, w = n0 === n1 ? -1 : n0 > n1 ? 0 : 1;
      if (w < 0) M.roundOver(-1, { drawText: 'A TIE!', sub: 'Paint it again' });
      else M.roundOver(w, { text: P[w].name + ' PAINTED MORE!', sub: Math.round(s.cnt[w] / s.own.length * 100) + '% of the floor' });
    }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, p = s.p && s.p[i], k = s.cpu[i];
    if (!M.live || !p) return {};
    k.t = (k.t || 0) - dt;
    if (k.t <= 0 || !k.tgt) {
      k.t = lv(lvl, [0.9, 0.6, 0.4]) + M.rand() * 0.3;
      if (s.bucket && M.rand() < lv(lvl, [0.3, 0.6, 0.9])) k.tgt = { x: s.bucket.x, y: s.bucket.y };
      else {
        let best = null, bs = -1;
        for (let n = 0; n < lv(lvl, [6, 12, 24]); n++) {
          const c = M.rand() * PT.cols | 0, r = M.rand() * PT.rows | 0, o = s.own[r * PT.cols + c];
          if (o === i) continue;
          const x = (c + 0.5) * PT.cell, y = (r + 0.5) * PT.cell, sc = (o === 1 - i ? 1.6 : 1) / (1 + Math.hypot(x - p.x, y - p.y) / 160);
          if (sc > bs) { bs = sc; best = { x, y }; }
        }
        k.tgt = best || { x: AW / 2, y: MID };
      }
    }
    const dx = k.tgt.x - p.x, dy = k.tgt.y - p.y, dist = Math.hypot(dx, dy) || 1, sp = lv(lvl, [0.72, 0.86, 1]);
    if (dist < 14) k.t = 0;
    return { x: dx / dist * sp, y: dy / dist * sp };
  },
  render(M) {
    const s = M.s;
    d.rect(0, 0, AW, AH, { fill: '#efe7d8', stroke: null });
    gridLines(0, 0, AW, AH, PT.cell * 3, 'rgba(120,100,80,0.12)', 2);
    if (!s.own) return;
    const cols = [Game2D.color.alpha(P[0].color, 0.8), Game2D.color.alpha(P[1].color, 0.8)];
    for (let k = 0; k < s.own.length; k++) {
      const o = s.own[k];
      if (o < 0) continue;
      d.rect((k % PT.cols) * PT.cell, Math.floor(k / PT.cols) * PT.cell, PT.cell + 0.5, PT.cell + 0.5, { fill: cols[o], stroke: null });
    }
    for (const k of s.splash) d.ring(k.x, k.y, PT.splash * (0.5 + k.t), 10 * (1 - k.t / 0.6), P[k.i].light);
    if (s.bucket) {
      const b = s.bucket, bob = Math.sin(s.t * 6) * 4;
      d.ellipse(b.x + 4, b.y + 20, 24, 9, { fill: 'rgba(40,25,10,0.25)', stroke: null });
      d.poly([[b.x - 20, b.y - 16 + bob], [b.x + 20, b.y - 16 + bob], [b.x + 15, b.y + 16 + bob], [b.x - 15, b.y + 16 + bob]], { fill: '#d9dde6', lw: 3 });
      d.ellipse(b.x, b.y - 16 + bob, 20, 7, { fill: '#ffd23f', lw: 3 });
      d.arc(b.x, b.y - 16 + bob, 22, Math.PI * 1.1, Math.PI * 1.9, { stroke: '#1d1630', lw: 3 });
    }
    s.p.forEach((p, i) => {
      const fx = Math.cos(p.a), fy = Math.sin(p.a), rx = p.x + fx * PT.r * 0.95, ry = p.y + fy * PT.r * 0.95;
      d.capsule(rx - fy * PT.r * 0.95, ry + fx * PT.r * 0.95, rx + fy * PT.r * 0.95, ry - fx * PT.r * 0.95, 9, { fill: P[i].light, lw: 3 });
      blob(p.x, p.y, PT.r * 0.8, i, { look: p.a });
    });
  },
  hud(M, i, w, h) {
    const s = M.s;
    if (!s.own) return;
    const left = Math.max(0, Math.ceil(PT.time - s.t)), n = s.own.length;
    d.text(String(left), w / 2, h * 0.12, { size: 40, color: left <= 5 ? '#ff4d5e' : '#ffffff', strokeWidth: 7 });
    const bw = Math.min(w * 0.7, 300), x = w / 2 - bw / 2, y = h - 58, a = s.cnt[i] / n, b = s.cnt[1 - i] / n;
    d.rrect(x, y, bw, 16, 8, { fill: 'rgba(29,22,48,0.35)', stroke: null });
    if (a > 0) d.rrect(x, y, Math.max(8, bw * a), 16, 8, { fill: P[i].color, stroke: null });
    if (b > 0) d.rrect(x + bw - Math.max(8, bw * b), y, Math.max(8, bw * b), 16, 8, { fill: P[1 - i].color, stroke: null });
    d.text(Math.round(a * 100) + '%', x - 10, y + 8, { size: 18, color: P[i].color, align: 'right', strokeWidth: 4 });
    d.text(Math.round(b * 100) + '%', x + bw + 10, y + 8, { size: 18, color: P[1 - i].color, align: 'left', strokeWidth: 4 });
  },
  icon(x, y, s) {
    d.rect(x - s, y - s * 0.7, s * 2, s * 1.4, { fill: '#efe7d8', lw: 2.5 });
    d.rect(x - s, y - s * 0.7, s * 1.1, s * 1.4, { fill: '#ff7ad9', stroke: null });
    d.capsule(x + s * 0.05, y - s * 0.5, x + s * 0.05, y + s * 0.5, s * 0.18, { fill: '#ffffff', lw: 2.5 });
  },
});
