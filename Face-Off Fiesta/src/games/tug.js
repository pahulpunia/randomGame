'use strict';
/* TUG OF WAR: tap as fast as you can. Every tap pulls the rope your way; drag the flag over your line to win. */
defineGame({
  id: 'tug', name: 'Tug of War', color: '#ffb02e', bg: '#4f9a43', count: true,
  how: 'Tap as fast as you can to pull the flag over your line.',
  hint: { touch: 'Tap anywhere on your side', keys: (i) => 'Tap ' + KEYS[i].a },
  input: { touch: TOUCH.tap('PULL!') },
  start(M) { M.s = { pos: 0, vel: 0, pull: [0, 0], cpuT: [0.3, 0.3], wob: 0 }; },
  update(M, dt) {
    const s = M.s;
    s.pull = s.pull.map(p => Math.max(0, p - dt * 5));
    s.wob += dt;
    if (!M.live) return;
    for (let i = 0; i < 2; i++) if (M.in[i].ap) {
      s.vel += (i === 0 ? 1 : -1) * 0.5; s.pull[i] = 1;
      sound.tone(i ? 330 : 392, 0.05, { type: 'square', vol: 0.05 });
      g.fx.emit('dust', AW / 2 + (M.rand() - 0.5) * 60, i === 0 ? AH - 96 : 96, { count: 2 });
    }
    s.vel *= Math.exp(-5 * dt);
    s.pos += s.vel * dt;
    if (Math.abs(s.pos) >= 1) { s.pos = Math.sign(s.pos); M.win(s.pos > 0 ? 0 : 1); }
    else if (M.t > 25) M.win(s.pos >= 0 ? 0 : 1);       // time's up: whoever is ahead
  },
  cpu(M, i, dt, lvl) {
    const s = M.s;
    if (!M.live) return {};
    s.cpuT[i] -= dt;
    if (s.cpuT[i] > 0) return {};
    s.cpuT[i] = 1 / (lv(lvl, [5.4, 7, 8.6]) * (0.75 + M.rand() * 0.5));
    return { ap: true, a: true };
  },
  render(M) {
    const s = M.s, off = s.pos * 300, cx = AW / 2;
    // grass with mown stripes, the mud pit in the middle and each team's line
    d.rect(0, 0, AW, AH, { fill: '#5aa84c', stroke: null });
    for (let y = 0; y < AH; y += 80) d.rect(0, y, AW, 40, { fill: 'rgba(255,255,255,0.06)', stroke: null });
    d.blob(cx, MID, 120, { fill: '#7a5230', stroke: '#5b3a1f', lw: 5 }, { seed: 7 });
    d.ellipse(cx - 30, MID - 30, 40, 18, { fill: 'rgba(255,255,255,0.12)', stroke: null });
    for (let i = 0; i < 2; i++) {
      const y = MID + (i === 0 ? 300 : -300);
      d.rect(30, y - 5, AW - 60, 10, { fill: '#ffffff', stroke: null, alpha: 0.85 });
      d.text(i === 0 ? 'BLUE LINE' : 'RED LINE', cx, y + (i === 0 ? 26 : -26), { size: 18, color: P[i].light, stroke: false, alpha: 0.8 });
    }
    // the rope: it slides through the teams' hands, the flag rides on it
    const wob = (y) => Math.sin(y * 0.02 + s.wob * 9) * Math.min(6, Math.abs(s.vel) * 14);
    const pts = []; for (let y = 20; y <= AH - 20; y += 20) pts.push([cx + wob(y), y]);
    d.lines(pts, '#5b3a1f', 15, true); d.lines(pts, '#d8a45c', 9, true);
    for (let y = 30 + (off % 40 + 40) % 40; y < AH - 20; y += 40) d.line(cx - 4 + wob(y), y - 6, cx + 4 + wob(y), y + 6, '#9b6b32', 3);
    const fy = MID + off;
    d.line(cx, fy, cx + 46, fy - 6, '#1d1630', 5);
    d.poly([[cx + 6, fy - 4], [cx + 58, fy - 26], [cx + 52, fy + 14]], { fill: '#ffd23f', lw: 3 });
    d.circle(cx, fy, 12, { fill: '#fff', lw: 3 });
    // two pullers per team, leaning back on every tap
    for (let i = 0; i < 2; i++) {
      const dir = i === 0 ? 1 : -1, lean = s.pull[i] * 14;
      for (let k = 0; k < 2; k++) {
        const y = (i === 0 ? AH - 150 : 150) + dir * (k * 78 + lean), x = cx + (k ? 34 : -34);
        d.capsule(x, y, cx, y - dir * 10, 9, { fill: P[i].dark, lw: 3 });
        blob(x, y, 30, i, { look: i === 0 ? -Math.PI / 2 : Math.PI / 2, squash: s.pull[i] * 0.12, ouch: M.over && M.winner !== i });
      }
    }
  },
  hud(M, i, w, h) {
    const ahead = M.s.pos * (i === 0 ? 1 : -1);
    if (M.live) d.text(ahead > 0.05 ? 'PULL! YOU\'RE WINNING' : ahead < -0.05 ? 'PULL HARDER!' : 'PULL!', w / 2, h * 0.9, { size: 22, color: '#fff', alpha: 0.9 });
  },
  icon(x, y, s) {
    d.line(x - s, y, x + s, y, '#d8a45c', s * 0.18); d.poly([[x - 2, y], [x + s * 0.5, y - s * 0.5], [x + s * 0.4, y + s * 0.1]], { fill: '#ffd23f', lw: 2 });
    d.circle(x - s * 0.8, y, s * 0.32, P[0].color); d.circle(x + s * 0.8, y, s * 0.32, P[1].color);
  },
});
