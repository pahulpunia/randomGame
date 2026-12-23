'use strict';
/* COLOR SNAP: color words flash up in different inks. Tap only when the word matches its own ink ("RED" written in
   red). First to tap a match scores; tap on a mismatch and the other player scores. First to 5. */
const SNAP_COLORS = [['RED', '#ff4d5e'], ['BLUE', '#3d8bff'], ['GREEN', '#2fcf6a'], ['YELLOW', '#ffd23f'], ['PURPLE', '#a66bff']];
defineGame({
  id: 'snap', name: 'Color Snap', color: '#ff7ad9', bg: '#2a1b3d', first: 5, count: true,
  how: 'Tap only when the word matches its color, like RED in red. Wrong taps help the other player!',
  hint: { touch: 'Tap your side on a match', keys: (i) => 'Press ' + KEYS[i].a + ' on a match' },
  input: { touch: TOUCH.tap('') },
  start(M) { M.s = { card: null, n: 0, since: 0, gap: 0.4, oops: [0, 0], cpuAt: [null, null] }; },
  deal(M) {
    const s = M.s, r = M.rand;
    const match = s.since >= 3 || r() < 0.3;
    const w = (r() * SNAP_COLORS.length) | 0;
    let k = w;
    if (!match) { k = (w + 1 + ((r() * (SNAP_COLORS.length - 1)) | 0)) % SNAP_COLORS.length; }
    s.since = match ? 0 : s.since + 1;
    s.card = { w, k, match, t: 0, dur: Math.max(0.85, 1.5 - s.n * 0.035), claimed: -1 };
    s.n++; s.cpuAt = [null, null];
    sound.play('tick');
  },
  update(M, dt) {
    const s = M.s;
    s.oops = s.oops.map(o => Math.max(0, o - dt));
    if (!M.live) return;
    if (!s.card) { s.gap -= dt; if (s.gap <= 0) this.deal(M); return; }
    const c = s.card;
    c.t += dt;
    if (c.claimed < 0) for (let i = 0; i < 2; i++) {
      if (!M.in[i].ap || s.oops[i] > 0) continue;
      if (c.match) { c.claimed = i; g.fx.emit('confetti', AW / 2, i === 0 ? AH - 240 : 240, { count: 30, colors: [SNAP_COLORS[c.k][1], '#ffffff'] }); M.point(i, 'SNAP! ' + P[i].name + ' +1'); c.t = Math.max(c.t, c.dur - 0.6); break; }
      else { s.oops[i] = 0.8; g.shake(0.2); M.point(1 - i, 'OOPS! ' + P[1 - i].name + ' +1', P[1 - i].color); }
    }
    if (c.t >= c.dur) { s.card = null; s.gap = 0.18; }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, c = s.card;
    if (!M.live || !c || c.claimed >= 0 || s.oops[i] > 0) return {};
    if (s.cpuAt[i] === null) {
      if (c.match) s.cpuAt[i] = M.rand() < lv(lvl, [0.72, 0.88, 0.97]) ? lv(lvl, [0.72, 0.5, 0.36]) + (M.rand() - 0.5) * lv(lvl, [0.3, 0.2, 0.1]) : Infinity;
      else s.cpuAt[i] = M.rand() < lv(lvl, [0.08, 0.04, 0.01]) ? 0.35 + M.rand() * 0.3 : Infinity;
    }
    if (c.t >= s.cpuAt[i]) { s.cpuAt[i] = Infinity; return { ap: true }; }
    return {};
  },
  render(M) {
    d.rect(0, 0, AW, AH, { fill: '#2a1b3d', stroke: null });
    for (let k = 0; k < 14; k++) d.circle(40 + (k * 137) % 470, 40 + (k * 263) % 880, 26 + (k % 4) * 12, { fill: Game2D.color.alpha(SNAP_COLORS[k % 5][1], 0.1), stroke: null });
    const c = M.s.card;
    if (c) { const k = 1 - c.t / c.dur; d.rrect(40, MID - 5, (AW - 80) * Math.max(0, k), 10, 5, { fill: 'rgba(255,255,255,0.4)', stroke: null }); }
  },
  hud(M, i, w, h) {
    const s = M.s, c = s.card;
    pips(M.sc[i], 5, w / 2, h - 24, P[i].color, 8);
    const cw = Math.min(w * 0.78, 380), ch = Math.min(h * 0.42, 170), y = h * 0.46;
    d.rrect(w / 2 - cw / 2 + 6, y - ch / 2 + 8, cw, ch, 26, { fill: 'rgba(0,0,0,0.3)', stroke: null });
    d.rrect(w / 2 - cw / 2, y - ch / 2, cw, ch, 26, { fill: '#ffffff', lw: 5 });
    if (c) {
      const pop = Math.min(1, c.t * 8), [word] = SNAP_COLORS[c.w], ink = SNAP_COLORS[c.k][1];
      d.text(word, w / 2, y, { size: Math.min(72, cw * 0.2) * (0.8 + 0.2 * pop), color: ink, stroke: '#1d1630', strokeWidth: 3 });
      if (c.claimed >= 0) d.text(c.claimed === i ? 'SNAP!' : 'TOO SLOW', w / 2, y + ch / 2 + 30, { size: 24, color: c.claimed === i ? '#ffd23f' : '#ffffff' });
    } else d.text('…', w / 2, y, { size: 48, color: '#c9c2d9', stroke: false });
    if (s.oops[i] > 0) d.text('NOT A MATCH!', w / 2, y - ch / 2 - 26, { size: 24, color: '#ffb3ba' });
  },
  icon(x, y, s) {
    d.rrect(x - s * 0.85, y - s * 0.5, s * 1.7, s, 8, { fill: '#ffffff', lw: 3 });
    d.text('RED', x, y, { size: s * 0.55, color: '#3d8bff', stroke: false });
  },
});
