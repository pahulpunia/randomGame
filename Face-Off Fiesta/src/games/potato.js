'use strict';
/* HOT POTATO: the potato's fuse burns while someone holds it, and nobody knows how long it is. When it lands on
   your side an arrow shows which way to throw it back: press that side, fast. Press the wrong side and you fumble it
   for a moment. Whoever has it when it goes POP loses the round. Best of three. */
const HP = { fly: 0.42, fumble: 0.7, hot: 1.8, y: [AH - 205, 205] };
defineGame({
  id: 'potato', name: 'Hot Potato', color: '#ff9f1c', bg: '#6b4a2f', first: 2,
  how: 'Throw the potato back before it pops! Press the side the arrow shows. Wrong side and you fumble.',
  hint: { touch: 'Tap the side the arrow points to', keys: (i) => 'Throw with ' + KEYS[i].lr },
  input: { touch: TOUCH.two(['◀', '▶']) },
  start(M) { M.s = { cpu: [{}, {}] }; this.round(M); },
  round(M) {
    const s = M.s;
    Object.assign(s, { h: M.rand() < 0.5 ? 0 : 1, flying: false, fly: 0, from: 0, to: 1, side: 0, fuse: 3.5 + M.rand() * 4.5, burnt: 0,
      cue: M.rand() < 0.5 ? 0 : 1, fumble: [0, 0], held: 0, popped: false, loser: -1, catchT: 0 });
  },
  pos(M) {
    const s = M.s;
    if (!s.flying) return { x: AW / 2, y: HP.y[s.h], z: 0 };
    const k = s.fly, arc = Math.sin(k * Math.PI), dir = (s.side === 0 ? -1 : 1) * (s.from === 0 ? 1 : -1);
    return { x: AW / 2 + arc * 100 * dir, y: lerp(HP.y[s.from], HP.y[s.to], k), z: arc };
  },
  update(M, dt) {
    const s = M.s;
    s.fumble = s.fumble.map(f => Math.max(0, f - dt)); s.catchT = Math.max(0, s.catchT - dt);
    if (!M.live || s.popped) return;
    s.burnt += dt;
    if (!s.flying) s.fuse -= dt;          // the fuse only burns in someone's hands
    if (s.flying) {
      s.fly += dt / HP.fly;
      if (s.fly >= 1) {
        s.flying = false; s.h = s.to; s.held = 0; s.catchT = 0.25; s.cue = M.rand() < 0.5 ? 0 : 1;
        sound.play('land'); g.fx.emit('dust', AW / 2, HP.y[s.h], { count: 5 });
      }
    } else {
      s.held += dt;
      const I = M.in[s.h];
      if (s.fumble[s.h] <= 0 && (I.lp || I.rp)) {
        const side = I.lp ? 0 : 1;
        if (side === s.cue) { Object.assign(s, { flying: true, fly: 0, from: s.h, to: 1 - s.h, side }); sound.play('whoosh'); }
        else { s.fumble[s.h] = HP.fumble; sound.play('error'); g.shake(0.1); }
      }
    }
    if (s.fuse <= 0) {
      const p = this.pos(M);
      s.loser = s.h; s.popped = true;
      sound.play('explode'); g.shake(0.45); g.hitStop(0.08);
      g.fx.emit('smoke', p.x, p.y, { count: 22 }); g.fx.emit('confetti', p.x, p.y, { count: 26, colors: ['#e3b873', '#fff1c9', '#ff9f1c'] });
      M.roundOver(1 - s.loser, { text: 'POP!', sub: P[s.loser].name + ' was holding the potato' });
    }
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, k = s.cpu[i];
    if (!M.live || s.flying || s.popped || s.h !== i || s.fumble[i] > 0) { k.at = null; return {}; }
    if (k.at == null) { k.at = s.held + lv(lvl, [0.5, 0.34, 0.24]) + M.rand() * lv(lvl, [0.3, 0.18, 0.1]); k.right = M.rand() < lv(lvl, [0.85, 0.93, 0.98]); }
    if (s.held < k.at) return {};
    k.at = null;
    return (k.right ? s.cue : 1 - s.cue) === 0 ? { lp: true } : { rp: true };
  },
  render(M) {
    const s = M.s;
    // a picnic: wooden boards and a checked cloth in the middle
    d.rect(0, 0, AW, AH, { fill: '#8a5f3c', stroke: null });
    for (let y = 0; y < AH; y += 48) { d.rect(0, y, AW, 46, { fill: (y / 48) % 2 ? '#93663f' : '#7f5636', stroke: null }); d.line(0, y + 47, AW, y + 47, '#5e3f27', 2); }
    d.rect(60, 150, AW - 120, AH - 300, { fill: '#fff3e3', stroke: '#5e3f27', lw: 4 });
    const sq = 42;
    for (let x = 60; x < AW - 60; x += sq) for (let y = 150; y < AH - 150; y += sq) if (((x - 60) / sq + (y - 150) / sq) % 2 < 1) d.rect(x, y, Math.min(sq, AW - 60 - x), Math.min(sq, AH - 150 - y), { fill: 'rgba(255,77,94,0.55)', stroke: null });
    for (let i = 0; i < 2; i++) {
      const y = i === 0 ? AH - 95 : 95, hold = !s.flying && s.h === i && !s.popped;
      blob(AW / 2, y, 52, i, { ouch: s.popped && s.loser === i, happy: s.popped && s.loser === 1 - i, squash: hold ? 0.05 : 0 });
      // two hands reaching out
      for (const sd of [-1, 1]) d.circle(AW / 2 + sd * (hold ? 42 : 62), y + fwd(i) * (hold ? 70 : 46), 16, { fill: P[i].light, lw: 3 });
    }
    if (!s.popped) this.potato(M);
  },
  potato(M) {
    const s = M.s, p = this.pos(M), hot = clamp((HP.hot - s.fuse) / HP.hot, 0, 1), sc = 1 + p.z * 0.45;
    const shake = hot * Math.sin(s.burnt * 50) * 4;
    d.ellipse(p.x + 10 + p.z * 30, p.y + 12 + p.z * 40, 40 * (1 - p.z * 0.3), 26 * (1 - p.z * 0.3), { fill: 'rgba(30,15,5,0.3)', stroke: null });
    const x = p.x + shake, y = p.y, col = Game2D.color.mix('#c8915a', '#ff5d3a', hot);
    if (hot > 0) d.glow(x, y, 70 * sc, '#ff7a2a', 0.35 + hot * 0.4);
    d.ellipse(x, y, 42 * sc, 30 * sc, { fill: col, lw: 3.5 }, 0.35 + s.burnt * 0.4);
    for (const [ox, oy] of [[-14, -6], [10, 8], [16, -10], [-4, 12]]) d.circle(x + ox * sc, y + oy * sc, 3.5 * sc, { fill: 'rgba(80,45,20,0.55)', stroke: null });
    // the fuse and its spark
    const fx = x + 18 * sc, fy = y - 26 * sc;
    d.lines([[x + 8 * sc, y - 22 * sc], [fx, fy - 8], [fx + 10, fy - 14]], '#3b2a1a', 4);
    d.star(fx + 10, fy - 14, 9 + Math.sin(s.burnt * 30) * 3, { fill: '#ffd23f', stroke: '#ff7a2a', lw: 2 }, 7, 0.45);
    if (M.live && Math.random() < 0.3 + hot * 0.6) g.fx.emit('sparks', fx + 10, fy - 14, { count: 1 });
  },
  hud(M, i, w, h) {
    const s = M.s;
    pips(M.sc[i], 2, w / 2, h - 24, P[i].color, 8);
    if (!M.live || s.popped) return;
    if (!s.flying && s.h === i) {
      if (s.fumble[i] > 0) { d.text('FUMBLE!', w / 2, h * 0.5, { size: 40, color: '#ff4d5e' }); return; }
      const x = s.cue === 0 ? w * 0.2 : w * 0.8, k = 1 + Math.sin(M.t * 14) * 0.06;
      d.text(s.cue === 0 ? '◀' : '▶', x, h * 0.5, { size: 96 * k, color: '#ffd23f', strokeWidth: 8 });
      d.text('THROW!', x, h * 0.5 + 66, { size: 24, color: '#ffffff' });
      if (!touchy()) d.text(s.cue === 0 ? (i ? '←' : 'A') : (i ? '→' : 'D'), x, h * 0.5 - 70, { size: 22, color: '#fff1c9', stroke: false });
    } else if (s.flying && s.to === i) d.text('INCOMING!', w / 2, h * 0.5, { size: 30, color: '#ffd23f' });
  },
  icon(x, y, s) {
    d.ellipse(x, y + s * 0.1, s * 0.85, s * 0.6, { fill: '#c8915a', lw: 3 }, 0.35);
    d.line(x + s * 0.35, y - s * 0.4, x + s * 0.6, y - s * 0.75, '#3b2a1a', 3);
    d.star(x + s * 0.65, y - s * 0.8, s * 0.28, { fill: '#ffd23f', stroke: '#ff7a2a', lw: 2 }, 7, 0.45);
  },
});
