'use strict';
/* MATH CLASH: the same sum appears facing both players with two answers. First to pick the right one scores; pick
   the wrong one and you're frozen until the next sum. First to 5. */
defineGame({
  id: 'math', name: 'Math Clash', color: '#ffd23f', bg: '#24343a', first: 5, count: true,
  how: 'Pick the right answer before the other player. A wrong pick freezes you!',
  hint: { touch: 'Tap the left or right answer', keys: (i) => 'Pick with ' + KEYS[i].lr },
  input: { touch: TOUCH.two() },
  start(M) { M.s = { q: null, n: 0, wait: 0 }; this.ask(M); },
  ask(M) {
    const s = M.s, r = M.rand, n = s.n++;
    const kind = n < 2 ? 0 : (r() * (n < 5 ? 2 : 3)) | 0;
    let a, b, c, text;
    if (kind === 0) { a = 3 + (r() * 17 | 0); b = 2 + (r() * 14 | 0); c = a + b; text = a + ' + ' + b; }
    else if (kind === 1) { a = 12 + (r() * 30 | 0); b = 3 + (r() * (a - 4) | 0); c = a - b; text = a + ' − ' + b; }
    else { a = 3 + (r() * 7 | 0); b = 3 + (r() * 7 | 0); c = a * b; text = a + ' × ' + b; }
    const offs = kind === 2 ? [a, -a, b, -b, 1, -1, 2] : [1, -1, 2, -2, 10, -10];
    let w = c + offs[(r() * offs.length) | 0];
    if (w < 0 || w === c) w = c + 1 + (r() * 3 | 0);
    const ok = r() < 0.5 ? 0 : 1;
    s.q = { text, opts: ok === 0 ? [c, w] : [w, c], ok, frozen: [false, false], picked: [-1, -1], t: 0, solved: -1 };
    s.cpuAt = [null, null];
  },
  update(M, dt) {
    const s = M.s, q = s.q;
    if (!M.live || !q) return;
    q.t += dt;
    if (q.solved >= 0 || (q.frozen[0] && q.frozen[1])) {
      s.wait -= dt;
      if (s.wait <= 0 && !M.over) this.ask(M);
      return;
    }
    for (let i = 0; i < 2; i++) {
      if (q.frozen[i]) continue;
      const I = M.in[i], pick = I.lp ? 0 : I.rp ? 1 : -1;
      if (pick < 0) continue;
      q.picked[i] = pick;
      if (pick === q.ok) {
        q.solved = i; s.wait = 0.9;
        g.fx.emit('confetti', AW / 2, i === 0 ? AH - 200 : 200, { count: 24, colors: [P[i].color, '#ffd23f'] });
        M.point(i, P[i].name + ' +1');
        break;
      } else {
        q.frozen[i] = true; sound.play('error');
        if (q.frozen[0] && q.frozen[1]) s.wait = 1.0;
      }
    }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, q = s.q;
    if (!M.live || !q || q.frozen[i] || q.solved >= 0) return {};
    if (s.cpuAt[i] === null) {
      const hard = q.text.includes('×') ? 1.25 : 1;
      s.cpuAt[i] = q.t + (lv(lvl, [3.0, 2.1, 1.35]) + (M.rand() - 0.3) * lv(lvl, [1.4, 0.8, 0.4])) * hard;
      s.cpuRight = M.rand() < lv(lvl, [0.8, 0.9, 0.97]);
    }
    if (q.t < s.cpuAt[i]) return {};
    s.cpuAt[i] = Infinity;
    const pick = s.cpuRight ? q.ok : 1 - q.ok;
    return pick === 0 ? { lp: true } : { rp: true };
  },
  render(M) {
    d.rect(0, 0, AW, AH, { fill: '#24343a', stroke: null });
    d.rrect(18, 18, AW - 36, AH - 36, 20, { fill: '#2d4a45', stroke: '#8b6a43', lw: 10 });
    for (let k = 0; k < 18; k++) d.text(['+', '−', '×', '÷', '=', '7', '3', '9'][k % 8], 50 + (k * 97) % 440, 60 + (k * 211) % 840, { size: 30, color: 'rgba(255,255,255,0.06)', stroke: false });
    d.line(40, MID, AW - 40, MID, 'rgba(255,255,255,0.25)', 3);
  },
  hud(M, i, w, h) {
    const s = M.s, q = s.q;
    pips(M.sc[i], 5, w / 2, h - 24, P[i].color, 8);
    if (!q) return;
    d.text(q.text + ' = ?', w / 2, h * 0.36, { size: Math.min(64, w * 0.12), color: '#ffffff' });
    for (let k = 0; k < 2; k++) {
      const x = w * (k === 0 ? 0.27 : 0.73), y = h * 0.66, rw = w * 0.36, rh = h * 0.22;
      const right = q.solved >= 0 && k === q.ok, wrong = q.picked[i] === k && k !== q.ok;
      const fill = right ? '#3ddc6a' : wrong ? '#ff4d5e' : q.frozen[i] ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.92)';
      d.rrect(x - rw / 2, y - rh / 2, rw, rh, 18, { fill, lw: 4 });
      d.text(String(q.opts[k]), x, y, { size: Math.min(50, rh * 0.55), color: right || wrong ? '#ffffff' : '#1d1630', stroke: right || wrong ? undefined : false });
      if (!touchy()) d.text(k === 0 ? (i ? '←' : 'A') : (i ? '→' : 'D'), x, y + rh / 2 + 18, { size: 16, color: 'rgba(255,255,255,0.6)', stroke: false });
    }
    if (q.frozen[i] && q.solved < 0) d.text('FROZEN!', w / 2, h * 0.5, { size: 34, color: '#9fe3ff' });
    if (q.solved === i) d.text('+1', w / 2, h * 0.5, { size: 40, color: '#ffd23f' });
  },
  icon(x, y, s) {
    d.rrect(x - s * 0.85, y - s * 0.6, s * 1.7, s * 1.2, 8, { fill: '#2d4a45', stroke: '#8b6a43', lw: 4 });
    d.text('7×8', x, y, { size: s * 0.6, color: '#fff', stroke: false });
  },
});
