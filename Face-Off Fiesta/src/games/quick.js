'use strict';
/* QUICK DRAW: wait for the lantern to turn green, then tap before the other player. Tap too early and you lose
   the round. Best of three. */
defineGame({
  id: 'quick', name: 'Quick Draw', color: '#ff8a3d', bg: '#d99a5b', first: 2, count: false,
  how: 'Wait for GREEN, then tap first. Too early and you lose the round!',
  hint: { touch: 'Tap your side when it turns green', keys: (i) => 'Press ' + KEYS[i].a + ' on green' },
  input: { touch: TOUCH.tap('') },
  start(M) { M.s = {}; this.round(M); },
  round(M) {
    const s = M.s, r = M.rand;
    s.phase = 'wait'; s.t = 0; s.goAt = 1.8 + r() * 3.2; s.flick = r() < 0.5 ? 0.7 + r() * Math.max(0.2, s.goAt - 1.2) : -1;
    s.flickT = 0; s.react = [null, null]; s.foul = -1; s.shot = -1; s.cpuAt = [null, null]; s.cpuChecked = [false, false];
    M.say('STEADY…', '#fff', 1.0);
  },
  update(M, dt) {
    const s = M.s;
    s.flickT = Math.max(0, s.flickT - dt);
    if (!M.live || M.locked) return;
    s.t += dt;
    if (s.phase === 'wait') {
      if (s.flick > 0 && s.t >= s.flick) { s.flick = -1; s.flickT = 0.28; sound.play('tick'); }
      for (let i = 0; i < 2; i++) if (M.in[i].ap) {
        s.phase = 'done'; s.foul = i; s.shot = 1 - i;
        sound.play('error'); g.shake(0.3);
        M.roundOver(1 - i, { text: 'TOO EARLY!', sub: P[1 - i].name + ' takes the round' });
        return;
      }
      if (s.t >= s.goAt) { s.phase = 'go'; s.goT = s.t; sound.play('go'); g.flash('#b6ffb0', 0.12, 0.35); }
    } else if (s.phase === 'go') {
      const hit = [0, 1].filter(i => M.in[i].ap);
      if (!hit.length) return;
      const ms = Math.round((s.t - s.goT) * 1000);
      if (hit.length === 2) { s.react = [ms, ms]; s.phase = 'done'; M.roundOver(-1, { drawText: 'A TIE!' }); return; }
      const w = hit[0];
      s.react[w] = ms; s.shot = w; s.phase = 'done';
      sound.play('shoot'); g.shake(0.45); g.hitStop(0.08);
      g.fx.emit('sparks', AW / 2, w === 0 ? MID + 230 : MID - 230, { count: 18, colors: ['#fff7c2', '#ffb02e'] });
      M.roundOver(w, { text: P[w].name + ' IS FASTER!', sub: ms + ' ms' });
    }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s;
    if (!M.live || M.locked) return {};
    if (s.phase === 'wait' && s.flick < 0 && s.flickT > 0 && !s.cpuChecked[i]) {      // the lantern flickered: fall for it?
      s.cpuChecked[i] = true;
      if (M.rand() < lv(lvl, [0.2, 0.08, 0.02])) s.cpuAt[i] = s.t + 0.22;
    }
    if (s.phase === 'go' && s.cpuAt[i] === null) s.cpuAt[i] = s.t + lv(lvl, [0.42, 0.31, 0.235]) + (M.rand() - 0.5) * lv(lvl, [0.16, 0.1, 0.06]);
    if (s.cpuAt[i] !== null && s.t >= s.cpuAt[i]) { s.cpuAt[i] = Infinity; return { ap: true, a: true }; }
    return {};
  },
  render(M) {
    const s = M.s, cx = AW / 2;
    // a dusty street at noon
    d.rect(0, 0, AW, AH, { fill: d.linear(0, 0, 0, AH, '#e0a463', '#cf8b4c', '#e0a463'), stroke: null });
    for (let k = 0; k < 26; k++) { const x = (k * 97) % AW, y = (k * 173) % AH; d.ellipse(x, y, 16 + (k % 3) * 8, 6, { fill: 'rgba(120,70,30,0.18)', stroke: null }); }
    const cactus = (x, y, sc) => {
      d.circle(x, y, 22 * sc, { fill: '#3f9a52', lw: 3 }); d.circle(x - 20 * sc, y - 8 * sc, 11 * sc, { fill: '#3f9a52', lw: 3 }); d.circle(x + 19 * sc, y + 6 * sc, 10 * sc, { fill: '#3f9a52', lw: 3 });
    };
    cactus(70, 200, 1.2); cactus(470, 760, 1.2); cactus(460, 150, 0.8); cactus(80, 820, 0.8);
    // the lantern in the middle
    const col = s.phase === 'go' || (s.phase === 'done' && s.foul < 0) ? '#3ddc6a' : s.flickT > 0 ? '#ffd23f' : '#ff4d5e';
    d.glow(cx, MID, 150, Game2D.color.alpha(col, 0.45));
    d.circle(cx, MID, 70, { fill: '#3a2a1f', lw: 5 });
    d.circle(cx, MID, 52, { fill: col, lw: 4 });
    d.circle(cx - 16, MID - 18, 14, { fill: 'rgba(255,255,255,0.45)', stroke: null });
    // the two duellists in wide hats
    for (let i = 0; i < 2; i++) {
      const y = i === 0 ? MID + 250 : MID - 250, f = fwd(i), lost = s.phase === 'done' && s.shot >= 0 && s.shot !== i;
      const kick = lost ? 24 : 0;
      const yy = y - f * kick;
      d.ellipse(cx, yy, 58, 52, { fill: '#7a4a24', lw: 4 });
      blob(cx, yy, 34, i, { ouch: lost, shadow: false });
      d.ellipse(cx, yy, 30, 26, { fill: '#a86a33', lw: 3 });
      if (s.shot === i && s.phase === 'done') d.star(cx + 34, yy + f * 40, 20, { fill: '#fff7c2', lw: 2 }, 8, 0.4);
    }
  },
  hud(M, i, w, h) {
    const s = M.s;
    let t = '', col = '#fff';
    if (s.phase === 'wait' && M.live) t = 'WAIT FOR GREEN…';
    else if (s.phase === 'go') { t = 'NOW!'; col = '#b6ffb0'; }
    if (t) d.text(t, w / 2, h * 0.84, { size: s.phase === 'go' ? 54 : 26, color: col });
    if (s.react[i] !== null && s.phase === 'done') d.text(s.react[i] + ' ms', w / 2, h * 0.84, { size: 28, color: '#fff' });
    if (s.foul === i && s.phase === 'done') d.text('TOO EARLY!', w / 2, h * 0.84, { size: 30, color: '#ffb3ba' });
  },
  icon(x, y, s) {
    d.circle(x, y, s * 0.75, { fill: '#3a2a1f', lw: 3 }); d.circle(x, y, s * 0.55, { fill: '#3ddc6a', lw: 2 });
    d.star(x, y, s * 0.3, { fill: '#fff', stroke: null }, 6, 0.45);
  },
});
