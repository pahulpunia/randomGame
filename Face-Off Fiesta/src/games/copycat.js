'use strict';
/* COPYCAT: watch the four pads light up, then play the same pattern back on your own pads. The pattern grows by
   one every round. Slip up while the other player gets it right and you lose; if you both slip, try it again. */
const CC = { cols: ['#3ddc97', '#ffd23f', '#a66bff', '#ff8a3d'], notes: [523, 392, 659, 330], on: 0.42, gap: 0.2, slow: 4.5 };
defineGame({
  id: 'copycat', name: 'Copycat', color: '#3ddc97', bg: '#1b1f3a',
  how: 'Watch the pads light up, then play the same pattern on yours. It grows every round. Don\'t slip!',
  hint: { touch: 'Tap the four pads on your side', keys: (i) => 'Pads: ' + (i ? 'the arrow keys' : 'W A S D') },
  input: { touch: TOUCH.pads() },
  start(M) { M.s = { seq: [M.rand() * 4 | 0, M.rand() * 4 | 0], cpu: [{}, {}], msg: ['', ''] }; this.begin(M, true); },
  begin(M, grow) {
    const s = M.s;
    if (grow) s.seq.push(M.rand() * 4 | 0);
    Object.assign(s, { phase: 'show', st: -0.6, at: [0, 0], out: [false, false], done: [false, false], idle: [0, 0], lit: [-1, -1], litT: [0, 0], show: -1, wait: 0 });
  },
  update(M, dt) {
    const s = M.s;
    s.litT = s.litT.map(t => Math.max(0, t - dt));
    if (!M.live) return;
    if (s.phase === 'show') {
      s.st += dt;
      const step = CC.on + CC.gap, k = Math.floor(s.st / step), on = s.st >= 0 && s.st - k * step < CC.on;
      const now = on && k < s.seq.length ? s.seq[k] : -1;
      if (now >= 0 && (s.show !== now || s.showK !== k)) sound.tone(CC.notes[now], 0.3, { type: 'triangle', vol: 0.1 });
      s.show = now; s.showK = on ? k : -1;
      if (s.st > s.seq.length * step) { s.phase = 'play'; s.show = -1; sound.play('go'); }
      return;
    }
    if (s.phase === 'play') {
      for (let i = 0; i < 2; i++) {
        if (s.out[i] || s.done[i]) continue;
        const I = M.in[i], p = I.upp ? 0 : I.lp ? 1 : I.rp ? 2 : I.dnp ? 3 : -1;
        s.idle[i] += dt;
        if (p < 0) { if (s.idle[i] > CC.slow) { s.out[i] = true; s.msg[i] = 'TOO SLOW!'; sound.play('error'); } continue; }
        s.idle[i] = 0; s.lit[i] = p; s.litT[i] = 0.25;
        if (p === s.seq[s.at[i]]) {
          sound.tone(CC.notes[p], 0.18, { type: 'triangle', vol: 0.08 });
          if (++s.at[i] >= s.seq.length) { s.done[i] = true; s.msg[i] = 'GOT IT!'; sound.play('coin'); }
        } else { s.out[i] = true; s.msg[i] = 'OOPS!'; sound.play('error'); g.shake(0.12); }
      }
      if ((s.out[0] || s.done[0]) && (s.out[1] || s.done[1])) { s.phase = 'after'; s.wait = 0.9; }
      return;
    }
    // after a round: both got it (longer next time), one slipped (the other wins), or both slipped (again)
    s.wait -= dt;
    if (s.wait > 0) return;
    if (s.out[0] !== s.out[1]) { const w = s.out[0] ? 1 : 0; M.roundOver(w, { text: P[w].name + ' WINS!', sub: 'Pattern of ' + s.seq.length }); s.phase = 'end'; return; }
    const both = s.out[0] && s.out[1];
    if (both) M.say('BOTH SLIPPED!', '#ffffff', 1.1, 'Same pattern again');
    else M.say('BOTH GOT IT!', '#3ddc97', 1.0, 'One more pad');
    s.msg = ['', ''];
    this.begin(M, !both);
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, k = s.cpu[i];
    if (!M.live || s.phase !== 'play' || s.out[i] || s.done[i]) { k.wait = null; return {}; }
    if (k.wait == null) k.wait = lv(lvl, [0.75, 0.52, 0.36]) + M.rand() * 0.25;
    k.wait -= dt;
    if (k.wait > 0) return {};
    k.wait = null;
    const want = s.seq[s.at[i]], slip = M.rand() < lv(lvl, [0.03, 0.015, 0.006]) * s.seq.length;   // longer patterns are harder to remember
    const p = slip ? (want + 1 + (M.rand() * 3 | 0)) % 4 : want;
    return [{ upp: true }, { lp: true }, { rp: true }, { dnp: true }][p];
  },
  render() {
    d.rect(0, 0, AW, AH, { fill: '#1b1f3a', stroke: null });
    for (let k = 0; k < 14; k++) {
      const x = 40 + (k * 131) % 460, y = 40 + (k * 263) % 880, c = CC.cols[k % 4];
      d.circle(x, y, 10, { fill: Game2D.color.alpha(c, 0.12), stroke: null });
      for (let t = 0; t < 3; t++) d.circle(x - 12 + t * 12, y - 14, 5, { fill: Game2D.color.alpha(c, 0.12), stroke: null });
    }
    d.line(30, MID, AW - 30, MID, 'rgba(255,255,255,0.18)', 3);
  },
  pads(w, h) {
    const z = Math.min(w * 0.27, h * 0.3);
    return [[w / 2, h * 0.3], [w * 0.165, h * 0.56], [w * 0.835, h * 0.56], [w / 2, h * 0.8]].map(([x, y]) => ({ x: x - z / 2, y: y - z / 2, w: z, h: z }));
  },
  hud(M, i, w, h) {
    const s = M.s, R = this.pads(w, h), keys = i ? ['↑', '←', '→', '↓'] : ['W', 'A', 'D', 'S'];   // up, left, right, down
    if (!s.seq) return;
    for (let p = 0; p < 4; p++) {
      const r = R[p], lit = s.show === p || (s.lit[i] === p && s.litT[i] > 0), c = CC.cols[p];
      if (lit) d.glow(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.9, c, 0.55);
      d.rrect(r.x, r.y, r.w, r.h, 20, { fill: lit ? c : Game2D.color.alpha(c, s.out[i] ? 0.12 : 0.3), stroke: lit ? '#ffffff' : c, lw: lit ? 5 : 3 });
      if (!touchy()) d.text(keys[p], r.x + r.w / 2, r.y + r.h / 2, { size: 26, color: lit ? '#1d1630' : c, stroke: false });
    }
    const top = h * 0.08;
    if (s.phase === 'show') d.text('WATCH...', w / 2, top, { size: 24, color: '#ffffff' });
    else if (s.phase === 'play' && !s.out[i] && !s.done[i]) d.text('YOUR TURN  ' + s.at[i] + ' / ' + s.seq.length, w / 2, top, { size: 22, color: '#ffd23f' });
    else if (s.msg[i]) d.text(s.msg[i], w / 2, top, { size: 26, color: s.out[i] ? '#ff4d5e' : '#3ddc97' });
    d.text('PATTERN OF ' + s.seq.length, 18, h * 0.08, { size: 13, color: '#c9c2e6', align: 'left', stroke: false });
  },
  icon(x, y, s) {
    const z = s * 0.62;
    [[0, -0.7], [-0.7, 0], [0.7, 0], [0, 0.7]].forEach(([dx, dy], k) => d.rrect(x + dx * s - z / 2, y + dy * s - z / 2, z, z, 4, { fill: CC.cols[k], lw: 2 }));
  },
});
