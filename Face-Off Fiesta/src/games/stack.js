'use strict';
/* STACK UP: a block slides back and forth over your tower. Tap to drop it: whatever hangs over the edge is cut off,
   so the blocks get narrower. First to a tower of ten wins the round; miss the tower completely and you lose it.
   Best of three. BLUE builds up from the bottom edge, RED down from the top. */
const ST = { bh: 32, w0: 210, goal: 10, base: 34, edge: 14 };
defineGame({
  id: 'stack', name: 'Stack Up', color: '#46c2ff', bg: '#1c2033', first: 2,
  how: 'Tap to drop the sliding block. Overhangs get cut off! First to a tower of ten wins.',
  hint: { touch: 'Tap your side to drop the block', keys: (i) => 'Press ' + KEYS[i].a + ' to drop' },
  input: { touch: TOUCH.tap('DROP') },
  start(M) { M.s = { t: [], bits: [], cpu: [{}, {}] }; this.round(M); },
  round(M) {
    const s = M.s;
    s.bits = [];
    s.t = [0, 1].map(() => ({ blocks: [{ x0: AW / 2 - ST.w0 / 2, x1: AW / 2 + ST.w0 / 2 }], mov: null, out: false, flash: 0, perfect: 0 }));
    s.t.forEach(T => this.next(M, T));
  },
  // arena y of block k (0 = the base) of player i's tower
  yOf(i, k) { return i === 0 ? AH - ST.base - (k + 1) * ST.bh : ST.base + k * ST.bh; },
  next(M, T) {
    const last = T.blocks[T.blocks.length - 1], w = last.x1 - last.x0, n = T.blocks.length, left = M.rand() < 0.5;
    T.mov = { x: left ? ST.edge : AW - ST.edge - w, w, dir: left ? 1 : -1, v: 230 + n * 26 };
  },
  update(M, dt) {
    const s = M.s;
    s.bits = s.bits.filter(b => { b.vy += 1500 * b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; return (b.life -= dt) > 0; });
    s.t.forEach(T => { T.flash = Math.max(0, T.flash - dt); T.perfect = Math.max(0, T.perfect - dt); });
    if (!M.live) return;
    for (let i = 0; i < 2; i++) {
      const T = s.t[i], m = T.mov;
      if (!m || T.out) continue;
      m.x += m.dir * m.v * dt;
      if (m.x < ST.edge) { m.x = ST.edge; m.dir = 1; } else if (m.x + m.w > AW - ST.edge) { m.x = AW - ST.edge - m.w; m.dir = -1; }
      if (M.in[i].ap) this.drop(M, i);
      if (!M.live) return;
    }
  },
  drop(M, i) {
    const s = M.s, T = s.t[i], m = T.mov, last = T.blocks[T.blocks.length - 1], k = T.blocks.length, y = this.yOf(i, k);
    const fall = i === 0 ? 1 : -1;     // "down" for each tower: toward its own edge
    let x0 = m.x, x1 = m.x + m.w;
    if (Math.abs(x0 - last.x0) < 6) {  // close enough: a perfect drop
      x0 = last.x0; x1 = last.x1; T.perfect = 0.9;
      sound.play('powerup'); g.fx.emit('stars', (x0 + x1) / 2, y + ST.bh / 2, { count: 8 });
    }
    const o0 = Math.max(x0, last.x0), o1 = Math.min(x1, last.x1);
    if (o1 - o0 <= 0) {
      s.bits.push({ x: x0, y, w: x1 - x0, i, k, vx: m.dir * 140, vy: 0, g: fall, rot: 0, vr: m.dir * 3, life: 1.6 });
      T.mov = null; T.out = true;
      sound.play('lose'); g.shake(0.3);
      M.roundOver(1 - i, { text: 'MISSED!', sub: P[1 - i].name + ' takes the round' });
      return;
    }
    if (x0 < o0) s.bits.push({ x: x0, y, w: o0 - x0, i, k, vx: -90, vy: 0, g: fall, rot: 0, vr: -2.5, life: 1.3 });
    if (x1 > o1) s.bits.push({ x: o1, y, w: x1 - o1, i, k, vx: 90, vy: 0, g: fall, rot: 0, vr: 2.5, life: 1.3 });
    T.blocks.push({ x0: o0, x1: o1 }); T.flash = 0.2; T.mov = null;
    sound.tone(280 + k * 45, 0.09, { type: 'triangle', vol: 0.08 });
    g.fx.emit('dust', (o0 + o1) / 2, i === 0 ? y + ST.bh : y, { count: 4 });
    if (T.blocks.length - 1 >= ST.goal) { M.roundOver(i, { text: P[i].name + ' TOPS OUT!' }); return; }
    this.next(M, T);
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, T = s.t[i], m = T && T.mov, k = s.cpu[i];
    if (!M.live || !m) return {};
    const last = T.blocks[T.blocks.length - 1];
    if (k.for !== T.blocks.length) {
      k.for = T.blocks.length;
      k.err = (M.rand() - 0.5) * 2 * lv(lvl, [24, 12, 5]);
      k.wait = lv(lvl, [0.55, 0.32, 0.15]) + M.rand() * 0.35;
    }
    k.wait -= dt;
    if (k.wait > 0) return {};
    const target = clamp(last.x0 + k.err, ST.edge, AW - ST.edge - m.w);
    return Math.abs(m.x - target) <= m.v * dt * 1.2 ? { ap: true, a: true } : {};
  },
  render(M) {
    const s = M.s, ctx = g.ctx;
    d.rect(0, MID, AW, MID, { fill: d.linear(0, AH, 0, MID, '#27427e', '#1c2033'), stroke: null });
    d.rect(0, 0, AW, MID, { fill: d.linear(0, 0, 0, MID, '#6e2537', '#1c2033'), stroke: null });
    for (let k = 0; k < 26; k++) d.circle((k * 157) % AW, MID + (((k * 97) % 300) - 150), 1.6 + (k % 3), { fill: 'rgba(255,255,255,0.35)', stroke: null });
    d.line(0, MID, AW, MID, 'rgba(255,255,255,0.18)', 2);
    for (let i = 0; i < 2; i++) {
      const gy = i === 0 ? this.yOf(0, ST.goal) : this.yOf(1, ST.goal) + ST.bh;
      ctx.setLineDash([14, 12]); d.line(20, gy, AW - 20, gy, Game2D.color.alpha(P[i].light, 0.55), 3); ctx.setLineDash([]);
      d.text('TOP', AW - 34, gy + (i === 0 ? -12 : 12), { size: 14, color: P[i].light, stroke: false, alpha: 0.8 });
      d.rect(0, i === 0 ? AH - ST.base : 0, AW, ST.base, { fill: '#2b2f45', stroke: null });
    }
    s.t.forEach((T, i) => {
      T.blocks.forEach((b, k) => this.block(b.x0, this.yOf(i, k), b.x1 - b.x0, i, k, k === T.blocks.length - 1 && T.flash > 0));
      if (T.mov) this.block(T.mov.x, this.yOf(i, T.blocks.length), T.mov.w, i, T.blocks.length, false, true);
    });
    for (const b of s.bits) {
      ctx.save(); ctx.translate(b.x + b.w / 2, b.y + ST.bh / 2); ctx.rotate(b.rot); ctx.globalAlpha = Math.min(1, b.life);
      this.block(-b.w / 2, -ST.bh / 2, b.w, b.i, b.k, false);
      ctx.restore();
    }
  },
  block(x, y, w, i, k, flash, moving) {
    const col = Game2D.color.mix(P[i].dark, P[i].color, Math.min(1, k / ST.goal));
    if (moving) d.glow(x + w / 2, y + ST.bh / 2, Math.max(40, w * 0.6), P[i].light, 0.25);
    d.rrect(x, y + 2, w, ST.bh - 3, 6, { fill: flash ? '#ffffff' : moving ? P[i].light : col, lw: 3 });
    if (w > 14) d.rect(x + 5, y + 6, w - 10, 5, { fill: 'rgba(255,255,255,0.28)', stroke: null });
  },
  hud(M, i, w, h) {
    const T = M.s.t[i];
    pips(M.sc[i], 2, w / 2, h - 24, P[i].color, 8);
    if (!T) return;
    d.text(Math.min(ST.goal, T.blocks.length - 1) + ' / ' + ST.goal, w - 70, h - 64, { size: 22, color: '#ffffff' });
    if (T.perfect > 0) d.text('PERFECT!', w / 2, h * 0.34, { size: 32, color: '#ffd23f', alpha: Math.min(1, T.perfect * 2) });
  },
  icon(x, y, s) {
    const w = [s * 1.5, s * 1.25, s * 1.0, s * 0.8];
    w.forEach((bw, k) => d.rrect(x - bw / 2 + (k % 2 ? s * 0.08 : -s * 0.05), y + s * 0.55 - k * s * 0.42, bw, s * 0.36, 4, { fill: Game2D.color.mix('#1c4fb0', '#46c2ff', k / 3), lw: 2.5 }));
  },
});
