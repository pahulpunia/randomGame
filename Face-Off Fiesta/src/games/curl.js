'use strict';
/* ICE SLIDE: curling for two. Take turns sliding three stones each toward the target in the middle: tap once to
   stop the swinging arrow, tap again to stop the power bar. Knock the other player's stones away. Closest stone
   to the centre wins. */
const CU = { r: 21, decel: 250, vmin: 230, vmax: 650, house: [112, 72, 34], per: 3 };
defineGame({
  id: 'curl', name: 'Ice Slide', color: '#7fd1ff', bg: '#cfe8f6', first: 1, count: false,
  how: 'Tap to aim, tap again for power. Get a stone closest to the middle!',
  hint: { touch: 'Tap your side: once to aim, again for power', keys: (i) => KEYS[i].a + ': once to aim, again for power' },
  input: { touch: TOUCH.tap('') },
  start(M) { M.s = { stones: [], turn: 0, phase: 'aim', t: 0, end: false }; this.next(M); },
  launchY: (i) => (i === 0 ? AH - 70 : 70),
  next(M) {
    const s = M.s;
    s.who = s.turn % 2; s.phase = 'aim'; s.t = M.rand() * 2; s.ang = 0; s.pow = 0; s.cpuPlan = null; s.cpuWait = 0.5 + M.rand() * 0.6;
    M.live = true;
  },
  aimNow: (s) => Math.sin(s.t * 2.4) * 0.42,
  powNow: (s) => 0.5 - 0.5 * Math.cos(s.t * 3.4),
  update(M, dt) {
    const s = M.s;
    if (M.over || s.end) return;
    const I = M.in[s.who];
    if (s.phase === 'aim') {
      s.t += dt;
      if (M.live && I.ap) { s.ang = this.aimNow(s); s.phase = 'power'; s.t = 0; sound.play('select'); }
    } else if (s.phase === 'power') {
      s.t += dt;
      if (I.ap) {
        s.pow = this.powNow(s);
        const v = CU.vmin + s.pow * (CU.vmax - CU.vmin);
        const ang = (s.who === 0 ? -Math.PI / 2 : Math.PI / 2) + s.ang;
        s.stones.push({ x: AW / 2, y: this.launchY(s.who), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, o: s.who, out: false });
        s.phase = 'slide'; s.turn++; sound.play('whoosh');
      }
    } else if (s.phase === 'slide') {
      let moving = false;
      const N = 3, h = dt / N;
      for (let k = 0; k < N; k++) {
        for (const st of s.stones) {
          if (st.out) continue;
          const sp = Math.hypot(st.vx, st.vy);
          if (sp > 0) {
            const ns = Math.max(0, sp - CU.decel * h);
            st.vx *= ns / sp; st.vy *= ns / sp;
            st.x += st.vx * h; st.y += st.vy * h;
            if (ns > 4) moving = true; else { st.vx = st.vy = 0; }
          }
          if (st.x < 18 + CU.r || st.x > AW - 18 - CU.r || st.y < 18 + CU.r || st.y > AH - 18 - CU.r) { st.out = true; st.vx = st.vy = 0; g.fx.emit('smoke', st.x, st.y, { count: 6 }); sound.play('lose'); }
        }
        // stone against stone: equal masses swap their speed along the line between them
        for (let a = 0; a < s.stones.length; a++) for (let b = a + 1; b < s.stones.length; b++) {
          const A = s.stones[a], B = s.stones[b];
          if (A.out || B.out) continue;
          const dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy);
          if (dist < CU.r * 2 && dist > 0) {
            const nx = dx / dist, ny = dy / dist, push = (CU.r * 2 - dist) / 2;
            A.x -= nx * push; A.y -= ny * push; B.x += nx * push; B.y += ny * push;
            const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
            if (vn < 0) {
              const j = -0.95 * vn;
              A.vx -= j * nx; A.vy -= j * ny; B.vx += j * nx; B.vy += j * ny;
              sound.play('hit'); g.fx.emit('sparks', A.x + nx * CU.r, A.y + ny * CU.r, { count: 8, colors: ['#ffffff', '#bfe6ff'] });
              moving = true;
            }
          }
        }
      }
      if (!moving) {
        if (s.turn >= CU.per * 2) this.score(M);
        else this.next(M);
      }
    }
  },
  score(M) {
    const s = M.s, cx = AW / 2;
    s.end = true;
    const live = s.stones.filter(st => !st.out).map(st => Object.assign(st, { dist: Math.hypot(st.x - cx, st.y - MID) })).sort((a, b) => a.dist - b.dist);
    if (!live.length || live[0].dist > CU.house[0] + CU.r) {
      M.say('NO STONE IN THE TARGET', '#ffffff', 1.4, 'one more go');
      g.fx.after(1.6, () => { s.stones = []; s.turn = 0; s.end = false; this.next(M); });
      return;
    }
    const w = live[0].o, other = live.find(st => st.o !== w), n = live.filter(st => st.o === w && (!other || st.dist < other.dist)).length;
    s.best = live[0]; s.count = n;
    M.sc[w] = n;
    g.fx.emit('confetti', live[0].x, live[0].y, { count: 50, colors: [P[w].color, '#ffffff'] });
    M.say(P[w].name + ' IS CLOSEST!', P[w].color, 1.5, n > 1 ? n + ' stones count' : '');
    g.fx.after(1.6, () => M.win(w));
  },
  cpu(M, i, dt, lvl) {
    const s = M.s;
    if (s.who !== i || (s.phase !== 'aim' && s.phase !== 'power')) return {};
    if (!s.cpuPlan) {
      // aim at the middle, or (when harder) at the other player's best stone to knock it out
      const cx = AW / 2, ly = this.launchY(i);
      let tx = cx, ty = MID, extra = 0;
      const theirs = s.stones.filter(st => !st.out && st.o !== i).sort((a, b) => Math.hypot(a.x - cx, a.y - MID) - Math.hypot(b.x - cx, b.y - MID))[0];
      const mine = s.stones.filter(st => !st.out && st.o === i).map(st => Math.hypot(st.x - cx, st.y - MID)).sort((a, b) => a - b)[0];
      if (theirs && lvl >= 1 && (!mine || Math.hypot(theirs.x - cx, theirs.y - MID) < mine) && M.rand() < lv(lvl, [0, 0.55, 0.85])) { tx = theirs.x; ty = theirs.y; extra = 150; }
      const dist = Math.hypot(tx - cx, ty - ly), v = Math.sqrt(2 * CU.decel * dist) + extra;
      const base = i === 0 ? -Math.PI / 2 : Math.PI / 2;
      s.cpuPlan = { ang: angleDiff(base, Math.atan2(ty - ly, tx - cx)), pow: clamp((v - CU.vmin) / (CU.vmax - CU.vmin), 0, 1) };
    }
    s.cpuWait -= dt;
    if (s.cpuWait > 0) return {};
    const tolA = lv(lvl, [0.07, 0.03, 0.012]), tolP = lv(lvl, [0.08, 0.035, 0.015]);
    if (s.phase === 'aim' && Math.abs(this.aimNow(s) - s.cpuPlan.ang) < tolA) { s.cpuWait = 0.3; return { ap: true }; }
    if (s.phase === 'power' && Math.abs(this.powNow(s) - s.cpuPlan.pow) < tolP) return { ap: true };
    return {};
  },
  render(M) {
    const s = M.s, cx = AW / 2;
    d.rect(0, 0, AW, AH, { fill: '#9fc4dd', stroke: null });
    d.rrect(16, 16, AW - 32, AH - 32, 18, { fill: d.linear(0, 0, AW, AH, '#f4fbff', '#dcefff', '#f4fbff'), stroke: '#7fb6e0', lw: 4 });
    for (let k = 0; k < 40; k++) d.line((k * 73) % AW, (k * 151) % AH, (k * 73) % AW + 30, (k * 151) % AH + 8, 'rgba(120,170,210,0.18)', 2);
    const cols = ['#3d8bff', '#ffffff', '#ff4d5e'];
    CU.house.forEach((r, k) => d.circle(cx, MID, r, { fill: Game2D.color.alpha(cols[k], k === 1 ? 0.9 : 0.55), stroke: 'rgba(30,40,80,0.25)', lw: 2 }));
    d.circle(cx, MID, 8, { fill: '#1d1630', stroke: null });
    d.line(16, MID, AW - 16, MID, 'rgba(30,40,80,0.25)', 2); d.line(cx, 16, cx, AH - 16, 'rgba(30,40,80,0.15)', 2);
    for (let i = 0; i < 2; i++) { const y = this.launchY(i); d.line(60, y, AW - 60, y, Game2D.color.alpha(P[i].color, 0.5), 3); }
    // aim arrow and power bar for the player whose turn it is
    if (!s.end && (s.phase === 'aim' || s.phase === 'power')) {
      const i = s.who, y = this.launchY(i), a = (i === 0 ? -Math.PI / 2 : Math.PI / 2) + (s.phase === 'aim' ? this.aimNow(s) : s.ang);
      d.arrow(cx, y, cx + Math.cos(a) * 150, y + Math.sin(a) * 150, '#1d1630', 5, 16);
      if (s.phase === 'power') {
        const p = this.powNow(s), bx = AW - 60, by0 = y + fwd(i) * 20, len = 220;
        d.rrect(bx - 12, Math.min(by0, by0 + fwd(i) * len), 24, len, 10, { fill: 'rgba(29,22,48,0.25)', lw: 3 });
        const fillLen = len * p;
        d.rrect(bx - 8, Math.min(by0, by0 + fwd(i) * fillLen), 16, Math.max(1, fillLen), 7, { fill: Game2D.color.mix('#3ddc6a', '#ff4d5e', p), stroke: null });
      }
      // the stone waiting to go
      this.stone(cx, y, i);
    }
    for (const st of s.stones) if (!st.out) this.stone(st.x, st.y, st.o);
    if (s.end && s.best) d.ring(s.best.x, s.best.y, CU.r + 9, 4, '#ffd23f');
  },
  stone(x, y, o) {
    d.circle(x + 3, y + 5, CU.r, { fill: 'rgba(30,40,80,0.25)', stroke: null });
    d.circle(x, y, CU.r, { fill: '#9aa3ad', lw: 3 });
    d.circle(x, y, CU.r * 0.66, { fill: P[o].color, lw: 2.5 });
    d.rrect(x - 4, y - CU.r * 0.5, 8, CU.r, 3, { fill: P[o].dark, stroke: null });
  },
  hud(M, i, w, h) {
    const s = M.s, left = CU.per - s.stones.filter(st => st.o === i).length;   // stones still to throw
    for (let k = 0; k < CU.per; k++) d.circle(w / 2 + (k - 1) * 30, h - 26, 10, k < left ? { fill: P[i].color, lw: 2.5 } : { fill: 'rgba(30,40,80,0.15)', stroke: 'rgba(30,40,80,0.4)', lw: 2 });
    if (s.end || M.over) return;
    if (s.who === i && s.phase === 'aim' && !M.cpu(i)) d.text('YOUR TURN: ' + pressWord(i) + ' TO AIM', w / 2, h - 62, { size: 20, color: '#1d1630', stroke: '#ffffff' });
    else if (s.who === i && s.phase === 'power' && !M.cpu(i)) d.text(pressWord(i) + ' FOR POWER!', w / 2, h - 62, { size: 22, color: '#1d1630', stroke: '#ffffff' });
  },
  icon(x, y, s) {
    d.circle(x, y, s * 0.8, { fill: '#ffffff', stroke: '#3d8bff', lw: 4 }); d.circle(x, y, s * 0.4, { fill: '#ff4d5e', stroke: null });
    d.circle(x + s * 0.45, y + s * 0.35, s * 0.3, { fill: '#9aa3ad', lw: 2 }); d.circle(x + s * 0.45, y + s * 0.35, s * 0.18, P[0].color);
  },
});
