'use strict';
/* POP PUMP: hold to blow up your balloon, let go to stop. Both balloons burst at the same secret size, so the
   biggest balloon that didn't pop wins the round. Best of three. */
defineGame({
  id: 'pump', name: 'Pop Pump', color: '#ff6fb0', bg: '#ffe7a8', first: 2, count: true,
  how: 'Hold to pump, let go to stop. Biggest balloon wins, but they pop at a secret size!',
  hint: { touch: 'Hold your side to pump, let go to stop', keys: (i) => 'Hold ' + KEYS[i].a + ', let go to stop' },
  input: { touch: TOUCH.tap('HOLD') },
  start(M) { M.s = {}; this.round(M); },
  round(M) {
    const s = M.s;
    s.size = [0.1, 0.1]; s.state = ['idle', 'idle']; s.popAt = 0.55 + M.rand() * 0.42; s.t = 0; s.reveal = false;
    s.cpu = [0, 1].map(() => ({ start: 0.2 + M.rand() * 0.6, stop: 0 })); s.puff = [0, 0];
  },
  update(M, dt) {
    const s = M.s;
    s.puff = s.puff.map(p => Math.max(0, p - dt * 3));
    if (!M.live) return;
    s.t += dt;
    for (let i = 0; i < 2; i++) {
      const I = M.in[i], st = s.state[i];
      if (st === 'done' || st === 'pop') continue;
      if (I.a) {
        s.state[i] = 'pump';
        s.size[i] += dt * (0.3 - s.size[i] * 0.06);
        if ((s.t * 10 | 0) !== ((s.t - dt) * 10 | 0)) { s.puff[i] = 1; sound.tone(220 + s.size[i] * 500, 0.05, { type: 'sine', vol: 0.06 }); }
        if (s.size[i] >= s.popAt) {
          s.state[i] = 'pop'; s.size[i] = s.popAt;
          sound.play('explode'); g.shake(0.35);
          const cy = this.cy(i, s.size[i]);
          g.fx.emit('pop', AW / 2, cy, { colors: [P[i].color, '#ffffff'] });
          g.fx.emit('confetti', AW / 2, cy, { count: 30, colors: [P[i].color, P[i].light] });
        }
      } else if (st === 'pump') { s.state[i] = 'done'; sound.play('select'); }
    }
    const fin = (i) => s.state[i] === 'done' || s.state[i] === 'pop';
    if (s.t > 9) for (let i = 0; i < 2; i++) if (!fin(i)) s.state[i] = 'done';
    if (fin(0) && fin(1)) {
      s.reveal = true;
      const ok = [0, 1].map(i => s.state[i] === 'done' ? s.size[i] : -1);
      if (ok[0] < 0 && ok[1] < 0) M.roundOver(-1, { drawText: 'BOTH POPPED!' });
      else if (Math.abs(ok[0] - ok[1]) < 0.004) M.roundOver(-1, { drawText: 'TOO CLOSE TO CALL!' });
      else { const w = ok[0] > ok[1] ? 0 : 1; M.roundOver(w, { text: P[w].name + ' WINS THE ROUND!', sub: s.state[1 - w] === 'pop' ? P[1 - w].name + '\u2019s balloon popped' : 'bigger balloon' }); }
    }
  },
  knot: (i) => (i === 0 ? AH - 46 : 46) + fwd(i) * 60,
  rad: (size) => 24 + size * 170,
  cy(i, size) { return this.knot(i) + fwd(i) * this.rad(size); },
  cpu(M, i, dt, lvl) {
    const s = M.s, c = s.cpu[i], o = 1 - i;
    if (!M.live || s.state[i] === 'done' || s.state[i] === 'pop') return {};
    if (!c.stop) c.stop = lv(lvl, [0.42, 0.52, 0.58]) + M.rand() * lv(lvl, [0.34, 0.26, 0.16]);
    if (lvl > 0) {
      // normal and hard watch the other balloon: if it popped, any balloon wins; if it stopped, just beat it
      if (s.state[o] === 'pop') return { a: s.state[i] === 'idle' };
      if (s.state[o] === 'done') c.stop = Math.min(0.965, s.size[o] + lv(lvl, [0, 0.035, 0.012]));
    }
    // hard waits a moment to see what the other player does first
    if (s.t < c.start + (lvl === 2 && s.state[o] === 'idle' ? 1.2 : 0)) return {};
    return { a: s.size[i] < c.stop };
  },
  render(M) {
    const s = M.s, cx = AW / 2;
    d.rect(0, 0, AW, AH, { fill: d.linear(0, 0, 0, AH, '#ffe7a8', '#ffd0dc', '#ffe7a8'), stroke: null });
    for (let k = 0; k < 20; k++) d.star(30 + (k * 151) % 480, 30 + (k * 307) % 900, 6 + (k % 3) * 3, { fill: 'rgba(255,255,255,0.6)', stroke: null }, 4, 0.4);
    d.line(30, MID, AW - 30, MID, 'rgba(120,60,90,0.25)', 3);
    for (let i = 0; i < 2; i++) {
      const f = fwd(i), base = i === 0 ? AH - 46 : 46, st = s.state[i];
      // the pump at the player's edge
      d.rrect(cx - 46, base - 22, 92, 44, 10, { fill: '#5b5f73', lw: 3 });
      d.rrect(cx - 8, base - f * (40 + s.puff[i] * 14) - 14, 16, 28, 4, { fill: '#8a8fa6', lw: 2.5 });
      const r = this.rad(s.size[i]), cy = this.cy(i, s.size[i]), ky = this.knot(i);
      if (st === 'pop') {
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; d.poly([[cx + Math.cos(a) * 10, cy + Math.sin(a) * 10], [cx + Math.cos(a + 0.3) * 40, cy + Math.sin(a + 0.3) * 40], [cx + Math.cos(a - 0.2) * 34, cy + Math.sin(a - 0.2) * 34]], { fill: P[i].color, lw: 2 }); }
        continue;
      }
      d.line(cx, base + f * 22, cx, ky, '#3a3046', 3);
      const wob = st === 'pump' ? Math.sin(g.time * (8 + s.size[i] * 30)) * s.size[i] * 5 : 0;
      d.ellipse(cx + wob, cy, r * 0.94, r, { fill: P[i].color, lw: 4 });
      d.ellipse(cx - r * 0.35 + wob, cy - r * 0.38, r * 0.2, r * 0.32, { fill: 'rgba(255,255,255,0.45)', stroke: null }, -0.5);
      d.poly([[cx - 10, ky + f * 2], [cx + 10, ky + f * 2], [cx, ky - f * 14]], { fill: P[i].dark, lw: 2.5 });
      if (s.reveal) d.circle(cx, this.cy(i, s.popAt), this.rad(s.popAt), { stroke: 'rgba(29,22,48,0.6)', lw: 3, dash: [10, 8] });
    }
  },
  hud(M, i, w, h) {
    const s = M.s;
    pips(M.sc[i], 2, w * 0.86, h - 30, P[i].color);
    const st = s.state[i];
    const t = !M.live ? '' : st === 'idle' ? 'HOLD TO PUMP' : st === 'pump' ? 'LET GO TO STOP!' : st === 'done' ? 'STOPPED: ' + Math.round(s.size[i] * 100) : 'POP!';
    if (t) d.text(t, w / 2, h * 0.18, { size: 22, color: '#ffffff' });
    if (s.reveal && st === 'done') d.text('size ' + Math.round(s.size[i] * 100), w / 2, h * 0.18, { size: 22, color: '#ffffff' });
  },
  icon(x, y, s) {
    d.line(x, y + s * 0.9, x, y + s * 0.4, '#3a3046', 2);
    d.ellipse(x, y - s * 0.1, s * 0.55, s * 0.6, { fill: '#ff6fb0', lw: 3 });
    d.ellipse(x - s * 0.2, y - s * 0.3, s * 0.1, s * 0.18, { fill: 'rgba(255,255,255,0.5)', stroke: null }, -0.5);
  },
});
