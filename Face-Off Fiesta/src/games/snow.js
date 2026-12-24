'use strict';
/* SNOWBALL FIGHT: slide along your end, hide behind your snow walls and throw snowballs straight ahead. Walls
   crumble as they get hit. First to three hits wins. */
const SN = { y: [AH - 92, 92], r: 28, speed: 320, ball: 11, bv: 650, cool: 0.5, max: 2, wallY: [AH - 236, 236] };
defineGame({
  id: 'snow', name: 'Snowball Fight', color: '#9fe3ff', bg: '#e6f3ff', first: 3,
  how: 'Slide along your end and throw snowballs straight ahead. Hide behind the walls! Three hits wins.',
  hint: { touch: 'Stick to slide · button to throw', keys: (i) => KEYS[i].lr + ' to slide · ' + KEYS[i].a + ' to throw' },
  input: { touch: TOUCH.stickA('THROW') },
  start(M) {
    M.s = { p: [0, 1].map(() => ({ x: AW / 2, cool: 0, hit: 0, toss: 0 })), balls: [], walls: [], puffs: [], cpu: [{}, {}], quiet: 0, fast: false };
    for (const i of [0, 1]) for (const x of [108, 270, 432]) M.s.walls.push({ x, y: SN.wallY[i], hp: 3, i, shake: 0 });
  },
  ww(w) { return 34 + w.hp * 18; },
  // the longer nobody gets hit, the faster snowballs fly (up to +60%), so a match can't stall
  boost(s) { return 1 + clamp((s.quiet - 12) / 18, 0, 0.6); },
  update(M, dt) {
    const s = M.s;
    s.p.forEach(p => { p.cool = Math.max(0, p.cool - dt); p.hit = Math.max(0, p.hit - dt); p.toss = Math.max(0, p.toss - dt * 4); });
    s.walls.forEach(w => { w.shake = Math.max(0, w.shake - dt * 3); });
    s.puffs = s.puffs.filter(k => (k.t += dt) < 0.4);
    if (!M.live) return;
    s.quiet += dt;
    if (!s.fast && s.quiet > 12) { s.fast = true; M.say('SNOWBALLS SPEED UP!', '#ffd23f', 1.2); sound.play('whoosh'); }
    for (let i = 0; i < 2; i++) {
      const p = s.p[i], I = M.in[i];
      p.x = clamp(p.x + I.x * SN.speed * dt, SN.r + 6, AW - SN.r - 6);
      if (I.ap && p.cool <= 0 && s.balls.filter(b => b.i === i).length < SN.max) {
        s.balls.push({ i, x: p.x, y: SN.y[i] + fwd(i) * (SN.r + 8), vy: fwd(i) * SN.bv * this.boost(s) });
        p.cool = SN.cool; p.toss = 1; sound.play('shoot');
      }
    }
    const puff = (x, y) => s.puffs.push({ x, y, t: 0 });
    for (const b of s.balls) {
      b.y += b.vy * dt;
      for (const w of s.walls) if (w.hp > 0 && Math.abs(b.y - w.y) < 15 + SN.ball && Math.abs(b.x - w.x) < this.ww(w) / 2 + SN.ball * 0.6) {
        b.dead = true; w.hp--; w.shake = 1; puff(b.x, b.y); sound.play('bump'); break;
      }
      if (b.dead) continue;
      const o = 1 - b.i, t = s.p[o];
      if (t.hit <= 0 && Math.abs(b.y - SN.y[o]) < SN.r + SN.ball && Math.abs(b.x - t.x) < SN.r + SN.ball - 4) {
        b.dead = true; t.hit = 0.9; puff(b.x, b.y); s.quiet = 0; s.fast = false;
        sound.play('hit'); g.shake(0.25); g.hitStop(0.06);
        M.point(b.i, P[b.i].name + ' HITS!');
        if (!M.live) break;
      }
      if (b.y < -30 || b.y > AH + 30) b.dead = true;
    }
    // snowballs flying at each other knock each other out
    for (const a of s.balls) for (const c of s.balls) if (!a.dead && !c.dead && a.i === 0 && c.i === 1 && Math.abs(a.x - c.x) < SN.ball * 2 && Math.abs(a.y - c.y) < SN.ball * 2.5) { a.dead = c.dead = true; puff((a.x + c.x) / 2, (a.y + c.y) / 2); sound.play('pop'); }
    s.balls = s.balls.filter(b => !b.dead);
  },
  // is a snow wall of my own between me and the other end?
  covered(s, x, i) { return s.walls.some(w => w.hp > 0 && w.i === i && Math.abs(w.x - x) < this.ww(w) / 2 + SN.ball * 0.6); },
  cpu(M, i, dt, lvl) {
    const s = M.s, me = s.p[i], op = s.p[1 - i], k = s.cpu[i];
    if (!M.live) return {};
    k.t = (k.t || 0) - dt;
    if (k.t <= 0) {
      k.t = lv(lvl, [0.34, 0.2, 0.1]);
      const inc = s.balls.find(b => b.i !== i && Math.abs(b.x - me.x) < SN.r + SN.ball + 8 && (SN.y[i] - b.y) * fwd(i) < 0 && Math.abs(SN.y[i] - b.y) < lv(lvl, [200, 300, 380]));
      if (inc && M.rand() < lv(lvl, [0.45, 0.72, 0.92])) {
        const away = Math.sign(me.x - inc.x) || (me.x < AW / 2 ? 1 : -1);
        k.tx = clamp(me.x + away * 90, SN.r + 6, AW - SN.r - 6);
        if (Math.abs(k.tx - me.x) < 30) k.tx = clamp(me.x - away * 90, SN.r + 6, AW - SN.r - 6);
      } else k.tx = op.x + (M.rand() - 0.5) * lv(lvl, [150, 70, 24]);
      k.fire = Math.abs(op.x - me.x) < lv(lvl, [56, 36, 22]) && !this.covered(s, me.x, i) && M.rand() < lv(lvl, [0.5, 0.75, 0.92]);
    }
    const dx = k.tx - me.x;
    return { x: Math.abs(dx) > 8 ? Math.sign(dx) : 0, ap: k.fire && me.cool <= 0, a: k.fire };
  },
  render(M) {
    const s = M.s;
    d.rect(0, 0, AW, AH, { fill: '#e6f3ff', stroke: null });
    // soft dips in the snow, spread evenly (an R2 sequence, so they never line up into streaks)
    for (let k = 0; k < 42; k++) d.circle(AW * ((0.5 + k * 0.7548776662) % 1), AH * ((0.5 + k * 0.5698402910) % 1), 12 + (k * 7) % 20, { fill: 'rgba(160,200,235,0.15)', stroke: null });
    d.line(0, MID, AW, MID, 'rgba(110,150,200,0.35)', 3);
    for (let i = 0; i < 2; i++) d.rect(0, i === 0 ? AH - 30 : 0, AW, 30, { fill: Game2D.color.alpha(P[i].color, 0.14), stroke: null });
    for (const w of s.walls) {
      if (w.hp <= 0) continue;
      const ww = this.ww(w), jx = Math.sin(w.shake * 40) * w.shake * 4;
      d.ellipse(w.x + jx + 5, w.y + 9, ww / 2, 16, { fill: 'rgba(60,90,130,0.18)', stroke: null });
      d.rrect(w.x + jx - ww / 2, w.y - 15, ww, 30, 14, { fill: '#ffffff', stroke: '#9cc4e8', lw: 3 });
      d.ellipse(w.x + jx - ww * 0.18, w.y - 6, ww * 0.2, 5, { fill: 'rgba(190,220,245,0.9)', stroke: null });
    }
    for (const b of s.balls) {
      if (Math.abs(b.vy) > SN.bv * 1.05) d.capsule(b.x, b.y - b.vy * 0.05, b.x, b.y, SN.ball * 0.75, { fill: 'rgba(255,255,255,0.55)', stroke: null });
      d.circle(b.x + 4, b.y + 6, SN.ball, { fill: 'rgba(60,90,130,0.22)', stroke: null });
      d.circle(b.x, b.y, SN.ball, { fill: '#ffffff', stroke: '#9cc4e8', lw: 2.5 });
    }
    for (const k of s.puffs) {
      const a = 1 - k.t / 0.4;
      d.circle(k.x, k.y, 10 + k.t * 70, { fill: 'rgba(255,255,255,' + (0.85 * a) + ')', stroke: 'rgba(156,196,232,' + a + ')', lw: 2 });
      for (let n = 0; n < 6; n++) { const ang = n * 1.05 + k.x * 0.01; d.circle(k.x + Math.cos(ang) * k.t * 120, k.y + Math.sin(ang) * k.t * 120, 4 * a + 1, { fill: '#ffffff', stroke: 'rgba(156,196,232,' + a + ')', lw: 1.5 }); }
    }
    s.p.forEach((p, i) => {
      const y = SN.y[i];
      blob(p.x, y, SN.r, i, { ouch: p.hit > 0.4, squash: p.toss * 0.12 });
      // a woolly hat seen from above: a cap over the back of the head, a folded brim and a pom-pom
      const r = SN.r, look = i === 0 ? -Math.PI / 2 : Math.PI / 2, b = -fwd(i);
      d.arc(p.x, y, r - 1, look + Math.PI / 2, look + Math.PI * 1.5, { fill: P[i].dark, lw: 2.5 }, true);
      d.capsule(p.x - r * 0.78, y + b * r * 0.17, p.x + r * 0.78, y + b * r * 0.17, r * 0.14, { fill: Game2D.color.mix(P[i].color, '#ffffff', 0.5), lw: 2 });
      d.circle(p.x, y + b * r * 0.6, r * 0.24, { fill: '#ffffff', lw: 2 });
      if (p.cool <= 0) d.circle(p.x + SN.r * 0.9, y + fwd(i) * SN.r * 0.5, 7, { fill: '#ffffff', stroke: '#9cc4e8', lw: 2 });
    });
  },
  hud(M, i, w, h) {
    pips(M.sc[i], 3, w / 2, h - 24, P[i].color, 8);
    if (M.s.p && M.s.p[i].hit > 0.3) d.text('SPLAT!', w / 2, h * 0.62, { size: 32, color: '#9fe3ff' });
  },
  icon(x, y, s) {
    d.rrect(x - s * 0.9, y + s * 0.1, s * 1.8, s * 0.6, s * 0.3, { fill: '#ffffff', stroke: '#9cc4e8', lw: 3 });
    d.circle(x + s * 0.2, y - s * 0.45, s * 0.38, { fill: '#ffffff', stroke: '#9cc4e8', lw: 3 });
  },
});
