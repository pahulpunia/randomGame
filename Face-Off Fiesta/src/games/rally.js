'use strict';
/* RALLY: paddle ball. Keep the ball out of your end. It speeds up with every hit, and where it hits your paddle
   decides the angle. First to 3. */
const RL = { pw: 116, ph: 20, br: 12, py: 104 };
defineGame({
  id: 'rally', name: 'Rally', color: '#3ddc97', bg: '#0f2a2f', first: 3,
  how: 'Don\'t let the ball past your paddle. Hit it with the edge to angle it. First to 3!',
  hint: { touch: 'Drag your paddle left and right', keys: (i) => 'Move with ' + KEYS[i].dirs },
  input: { touch: TOUCH.none(), drag: true },
  start(M) { M.s = { pad: [AW / 2, AW / 2], pv: [0, 0], ball: { x: AW / 2, y: MID, vx: 0, vy: 0, sp: 0 }, hits: 0, cpu: [{}, {}], flash: [0, 0] }; this.round(M, 1); },
  round(M, first) {
    const s = M.s, b = s.ball, toward = first ? (M.rand() < 0.5 ? 0 : 1) : 1 - M.lastScorer;
    s.pad = [AW / 2, AW / 2]; s.hits = 0;
    const a = (M.rand() - 0.5) * 0.8;
    Object.assign(b, { x: AW / 2, y: MID, sp: 430 });
    b.vx = Math.sin(a) * b.sp; b.vy = Math.cos(a) * b.sp * (toward === 0 ? 1 : -1);
  },
  padY: (i) => (i === 0 ? AH - RL.py : RL.py),
  update(M, dt) {
    const s = M.s, b = s.ball;
    s.flash = s.flash.map(f => Math.max(0, f - dt * 3));
    for (let i = 0; i < 2; i++) {
      const I = M.in[i], ox = s.pad[i];
      if (!M.live) { s.pv[i] = 0; continue; }
      if (I.drag) s.pad[i] = lerp(s.pad[i], I.drag.x, Math.min(1, dt * 30));
      else s.pad[i] += I.x * 720 * dt;
      s.pad[i] = clamp(s.pad[i], 16 + RL.pw / 2, AW - 16 - RL.pw / 2);
      s.pv[i] = (s.pad[i] - ox) / dt;
    }
    if (!M.live) return;
    const N = 3, h = dt / N;
    for (let k = 0; k < N; k++) {
      b.x += b.vx * h; b.y += b.vy * h;
      if (b.x < 16 + RL.br) { b.x = 16 + RL.br; b.vx = Math.abs(b.vx); sound.play('tick'); }
      if (b.x > AW - 16 - RL.br) { b.x = AW - 16 - RL.br; b.vx = -Math.abs(b.vx); sound.play('tick'); }
      for (let i = 0; i < 2; i++) {
        const y = this.padY(i), toward = i === 0 ? b.vy > 0 : b.vy < 0;
        if (!toward) continue;
        const front = y + (i === 0 ? -RL.ph / 2 : RL.ph / 2);
        const crossing = i === 0 ? b.y + RL.br >= front && b.y < y + RL.ph : b.y - RL.br <= front && b.y > y - RL.ph;
        if (crossing && Math.abs(b.x - s.pad[i]) < RL.pw / 2 + RL.br) {
          const off = clamp((b.x - s.pad[i]) / (RL.pw / 2), -1, 1);
          s.hits++; b.sp = Math.min(b.sp * 1.075, 1250);
          const ang = off * 1.05;
          b.vx = Math.sin(ang) * b.sp + clamp(s.pv[i] * 0.18, -220, 220); b.vy = Math.cos(ang) * b.sp * (i === 0 ? -1 : 1);
          b.y = front + (i === 0 ? -RL.br : RL.br);
          s.flash[i] = 1;
          sound.tone(300 + s.hits * 12, 0.06, { type: 'square', vol: 0.08 });
          g.fx.emit('sparks', b.x, b.y, { count: 8, colors: [P[i].color, '#ffffff'] });
        }
      }
    }
    if (b.sp > 760) g.fx.emit('trail', b.x, b.y, { colors: ['rgba(255,200,120,0.55)'], size: [RL.br, RL.br] });
    if (b.y < -30) this.miss(M, 0); else if (b.y > AH + 30) this.miss(M, 1);
  },
  miss(M, scorer) {
    M.lastScorer = scorer;
    M.s.ball.vx = M.s.ball.vy = 0;
    g.shake(0.35); g.fx.emit('confetti', AW / 2, scorer === 0 ? 20 : AH - 20, { count: 40, colors: [P[scorer].color, '#ffffff'] });
    M.roundOver(scorer, { text: P[scorer].name + ' SCORES!' });
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, b = s.ball, c = s.cpu[i], y = this.padY(i), toward = i === 0 ? b.vy > 0 : b.vy < 0;
    c.t = (c.t || 0) - dt;
    if (c.t <= 0) {
      c.t = lv(lvl, [0.2, 0.11, 0.05]);
      if (toward && Math.abs(b.vy) > 1) {
        // where will the ball cross my paddle line, bouncing off the side walls?
        let x = b.x + b.vx * Math.abs((y - b.y) / b.vy);
        const L = 16 + RL.br, R = AW - 16 - RL.br, span = R - L;
        x = ((x - L) % (2 * span) + 2 * span) % (2 * span); x = x > span ? 2 * span - x : x; x += L;
        // misjudge more as the ball gets faster
        c.err = c.err === undefined || c.newRally ? (M.rand() - 0.5) * lv(lvl, [130, 74, 34]) * (1 + (b.sp - 430) / 380) : c.err;
        c.newRally = false;
        c.tx = x + c.err + (lvl === 2 ? (M.rand() - 0.5) * 30 : 0);
      } else { c.tx = lerp(s.pad[i], AW / 2, 0.5); c.newRally = true; }
    }
    const dx = (c.tx === undefined ? AW / 2 : c.tx) - s.pad[i], max = lv(lvl, [430, 640, 900]) * dt;
    return { drag: { x: s.pad[i] + clamp(dx, -max, max), y } };
  },
  render(M) {
    const s = M.s, b = s.ball;
    d.rect(0, 0, AW, AH, { fill: d.linear(0, 0, 0, AH, '#123a40', '#0c2328', '#123a40'), stroke: null });
    gridLines(16, 0, AW - 16, AH, 60, 'rgba(61,220,151,0.07)', 2);
    d.rect(4, 0, 12, AH, { fill: '#3ddc97', stroke: null, alpha: 0.6 }); d.rect(AW - 16, 0, 12, AH, { fill: '#3ddc97', stroke: null, alpha: 0.6 });
    for (let x = 30; x < AW - 20; x += 40) d.rect(x, MID - 3, 22, 6, { fill: 'rgba(255,255,255,0.35)', stroke: null });
    for (let i = 0; i < 2; i++) {
      const y = this.padY(i), x = s.pad[i];
      d.glow(x, y, 90, Game2D.color.alpha(P[i].color, 0.25 + s.flash[i] * 0.4));
      d.rrect(x - RL.pw / 2, y - RL.ph / 2, RL.pw, RL.ph, RL.ph / 2, { fill: s.flash[i] > 0.5 ? '#ffffff' : P[i].color, lw: 3 });
    }
    const hot = clamp((b.sp - 430) / 700, 0, 1);
    d.glow(b.x, b.y, 40, `rgba(255,${230 - hot * 120},${160 - hot * 120},0.6)`);
    d.circle(b.x, b.y, RL.br, { fill: Game2D.color.mix('#fff7e0', '#ff7a3d', hot), lw: 3 });
  },
  hud(M, i, w, h) {
    pips(M.sc[i], 3, w / 2, h - 26, P[i].color);
    if (M.live && M.s.hits >= 8) d.text('RALLY x' + M.s.hits, w / 2, h * 0.6, { size: 20, color: '#ffd23f', alpha: 0.85 });
  },
  icon(x, y, s) {
    d.rrect(x - s * 0.6, y + s * 0.5, s * 1.2, s * 0.24, s * 0.12, P[0].color); d.rrect(x - s * 0.6, y - s * 0.74, s * 1.2, s * 0.24, s * 0.12, P[1].color);
    d.circle(x + s * 0.2, y, s * 0.2, '#fff7e0');
  },
});
