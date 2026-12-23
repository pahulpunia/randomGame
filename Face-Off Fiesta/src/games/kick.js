'use strict';
/* SPOT KICK: a penalty shoot-out. Take turns: the shooter taps to stop the sweeping aim marker and kick; the
   keeper can only move once the ball is struck. Three kicks each, then sudden death. */
const KC = { gw: 300, line: 70, spot: 430, kr: 34, reach: 14, ball: 15, keepV: 320, fly: 0.42 };
defineGame({
  id: 'kick', name: 'Spot Kick', color: '#7bd34a', bg: '#2f8a3c', first: 99, count: false,
  how: 'Shoot: tap to kick where the marker is. Save: move only after the kick!',
  hint: { touch: 'Shooter: tap · Keeper: tap left / right side', keys: (i) => KEYS[i].a + ' to shoot · ' + (i ? '← → / ↑ ↓' : 'A D / W S') + ' to save' },
  input: { touch: TOUCH.lr(), lr: true },
  start(M) { M.s = { n: 0, shots: [[], []], ball: null }; this.next(M); },
  next(M) {
    const s = M.s;
    s.shooter = s.n % 2 === 0 ? 0 : 1; s.keeper = 1 - s.shooter;
    s.phase = 'aim'; s.at = M.rand() * 2; s.speed = 1 + Math.min(0.9, s.n * 0.06);
    s.kx = AW / 2; s.ball = null; s.result = ''; s.cpuDelay = null;
    s.goalY = s.keeper === 0 ? AH - KC.line : KC.line;
    s.spotY = s.goalY + (s.keeper === 0 ? -KC.spot : KC.spot);
    M.live = true;
  },
  aimX(s) { return AW / 2 + Math.sin(s.at * Math.PI * 1.3 * s.speed) * (KC.gw / 2 + 26); },
  update(M, dt) {
    const s = M.s, k = s.keeper, sh = s.shooter;
    if (M.over) return;
    if (s.phase === 'aim') {
      s.at += dt;
      const I = M.in[sh];
      if (M.live && (I.ap || I.tap)) {
        const tx = this.aimX(s);
        s.ball = { x0: AW / 2, y0: s.spotY, tx, t: 0, curve: (M.rand() - 0.5) * 40 };
        s.phase = 'fly'; sound.play('jump'); g.fx.emit('dust', AW / 2, s.spotY, { count: 6 });
      }
    } else if (s.phase === 'fly') {
      // the keeper may move now
      const I = M.in[k];
      s.kx = clamp(s.kx + I.x * KC.keepV * dt, AW / 2 - KC.gw / 2, AW / 2 + KC.gw / 2);
      const b = s.ball; b.t += dt / KC.fly;
      if (b.t >= 1) {
        b.t = 1;
        const wide = Math.abs(b.tx - AW / 2) > KC.gw / 2 - KC.ball * 0.4;
        const saved = !wide && Math.abs(b.tx - s.kx) < KC.kr + KC.reach + KC.ball * 0.5;
        s.result = wide ? 'WIDE!' : saved ? 'SAVED!' : 'GOAL!';
        s.shots[sh].push(s.result === 'GOAL!');
        s.phase = 'done';
        if (s.result === 'GOAL!') { sound.play('score'); g.fx.emit('confetti', b.tx, s.goalY, { count: 40, colors: [P[sh].color, '#ffffff'] }); g.shake(0.3); }
        else { sound.play(saved ? 'bump' : 'lose'); if (saved) g.fx.emit('stars', s.kx, s.goalY, { count: 10 }); }
        M.say(s.result, s.result === 'GOAL!' ? P[sh].color : s.result === 'SAVED!' ? P[k].color : '#ffffff', 1.0);
        g.fx.after(1.3, () => this.after(M));
      }
    }
  },
  after(M) {
    const s = M.s, g0 = s.shots[0].filter(Boolean).length, g1 = s.shots[1].filter(Boolean).length;
    M.sc = [g0, g1];
    s.n++;
    const n0 = s.shots[0].length, n1 = s.shots[1].length;
    let w = -1;
    if (n0 <= 3 && n1 <= 3) {     // the first three each: stop as soon as one side can't catch up
      if (g0 > g1 + (3 - n1)) w = 0; else if (g1 > g0 + (3 - n0)) w = 1;
    } else if (n0 === n1 && g0 !== g1) w = g0 > g1 ? 0 : 1;   // sudden death: after each pair
    if (w < 0 && n0 === 3 && n1 === 3 && g0 !== g1) w = g0 > g1 ? 0 : 1;
    if (w >= 0) { M.win(w); return; }
    if (n0 >= 3 && n1 >= 3 && n0 === n1) M.say('SUDDEN DEATH', '#ffd23f', 1.0);
    this.next(M);
  },
  cpu(M, i, dt, lvl) {
    const s = M.s;
    if (s.shooter === i && s.phase === 'aim') {
      if (s.cpuTarget === undefined || s.cpuFor !== s.n) {
        s.cpuFor = s.n;
        const side = M.rand() < 0.5 ? -1 : 1, lo = lv(lvl, [0, 55, 95]), hi = lv(lvl, [160, 145, 138]);
        s.cpuTarget = AW / 2 + side * (lo + M.rand() * (hi - lo));
        s.cpuWait = 0.6 + M.rand() * 1.2;
      }
      s.cpuWait -= dt;
      const x = this.aimX(s);
      if (s.cpuWait <= 0 && Math.abs(x - s.cpuTarget) < lv(lvl, [40, 22, 12])) return { ap: true };
      return {};
    }
    if (s.keeper === i && s.phase === 'fly') {
      if (s.cpuDelay === null) { s.cpuDelay = lv(lvl, [0.3, 0.2, 0.12]) + M.rand() * 0.08; s.cpuGuess = s.ball.tx + (M.rand() - 0.5) * lv(lvl, [150, 90, 44]); }
      s.cpuDelay -= dt;
      if (s.cpuDelay > 0) return {};
      const dx = s.cpuGuess - s.kx;
      return { x: Math.abs(dx) < 6 ? 0 : Math.sign(dx) };
    }
    return {};
  },
  render(M) {
    const s = M.s, cx = AW / 2;
    d.rect(0, 0, AW, AH, { fill: '#2f8a3c', stroke: null });
    for (let y = 0; y < AH; y += 96) d.rect(0, y, AW, 48, { fill: 'rgba(255,255,255,0.06)', stroke: null });
    // both ends have a goal; the one in use is the keeper's
    for (let e = 0; e < 2; e++) {
      const gy = e === 0 ? AH - KC.line : KC.line, out = e === 0 ? 1 : -1;
      d.line(20, gy, AW - 20, gy, 'rgba(255,255,255,0.8)', 4);
      d.rect(cx - 120, Math.min(gy, gy - out * 120), 240, 120, { stroke: 'rgba(255,255,255,0.7)', lw: 4 });
      d.circle(cx, gy - out * KC.spot, 6, { fill: '#ffffff', stroke: null });
      const nx = cx - KC.gw / 2, ny = Math.min(gy, gy + out * 46);
      d.rect(nx, ny, KC.gw, 46, { fill: 'rgba(255,255,255,0.12)', stroke: '#ffffff', lw: 5 });
      gridLines(nx, ny, nx + KC.gw, ny + 46, 12, 'rgba(255,255,255,0.3)', 1);
    }
    d.line(20, MID, AW - 20, MID, 'rgba(255,255,255,0.5)', 4);
    // the keeper on the goal line, the shooter at the spot
    const k = s.keeper, f = fwd(k);
    {
      const kx = s.kx, ky = s.goalY;
      d.capsule(kx - KC.kr - KC.reach, ky, kx + KC.kr + KC.reach, ky, 9, { fill: P[k].dark, lw: 3 });
      d.circle(kx - KC.kr - KC.reach, ky, 12, { fill: '#ffd23f', lw: 3 }); d.circle(kx + KC.kr + KC.reach, ky, 12, { fill: '#ffd23f', lw: 3 });
      blob(kx, ky, 30, k, { look: k === 0 ? -Math.PI / 2 : Math.PI / 2, happy: s.result === 'SAVED!', ouch: s.result === 'GOAL!' });
    }
    const sh = s.shooter, sy = s.spotY - fwd(sh) * 46;
    blob(cx, sy, 28, sh, { happy: s.result === 'GOAL!' });
    // the aim marker sweeps across the goal mouth
    if (s.phase === 'aim') {
      const ax = this.aimX(s);
      d.line(cx, s.spotY, ax, s.goalY, 'rgba(255,255,255,0.45)', 3);
      d.circle(ax, s.goalY, 16, { stroke: '#ffd23f', lw: 4 }); d.circle(ax, s.goalY, 4, { fill: '#ffd23f', stroke: null });
    }
    // the ball
    let bx = cx, by = s.spotY, bs = 1;
    if (s.ball) {
      const b = s.ball, t = Math.min(1, b.t), e = 1 - Math.pow(1 - t, 1.5);
      bx = lerp(b.x0, b.tx, e) + Math.sin(t * Math.PI) * b.curve; by = lerp(b.y0, s.goalY, e); bs = 1 + Math.sin(t * Math.PI) * 0.35;
      if (s.result === 'SAVED!') by = s.goalY + fwd(s.keeper) * 34;
    }
    d.ellipse(bx + 5, by + 8, KC.ball * bs, KC.ball * bs * 0.7, { fill: 'rgba(0,0,0,0.25)', stroke: null });
    d.circle(bx, by, KC.ball * bs, { fill: '#ffffff', lw: 3 });
    d.star(bx, by, KC.ball * bs * 0.45, { fill: '#1d1630', stroke: null }, 5, 0.9);
  },
  hud(M, i, w, h) {
    const s = M.s, shots = s.shots[i];
    const n = Math.max(3, shots.length + (s.shooter === i && s.phase !== 'done' ? 1 : 0));
    for (let k = 0; k < n; k++) {
      const x = w / 2 + (k - (n - 1) / 2) * 30, y = h - 26, r = shots[k];
      if (r === true) d.circle(x, y, 10, { fill: '#3ddc6a', lw: 2.5 });
      else if (r === false) { d.circle(x, y, 10, { fill: '#ff4d5e', lw: 2.5 }); d.line(x - 5, y - 5, x + 5, y + 5, '#fff', 3); d.line(x - 5, y + 5, x + 5, y - 5, '#fff', 3); }
      else d.circle(x, y, 10, { fill: 'rgba(255,255,255,0.12)', stroke: 'rgba(255,255,255,0.5)', lw: 2 });
    }
    if (s.phase === 'aim' && !M.over && !M.cpu(i)) d.text(s.shooter === i ? pressWord(i) + ' TO SHOOT!' : 'GET READY TO SAVE', w / 2, h - 62, { size: 20, color: s.shooter === i ? '#ffd23f' : '#ffffff' });
  },
  icon(x, y, s) {
    d.rect(x - s * 0.8, y - s * 0.7, s * 1.6, s * 0.6, { fill: 'rgba(255,255,255,0.2)', stroke: '#fff', lw: 3 });
    d.circle(x + s * 0.1, y + s * 0.45, s * 0.3, { fill: '#fff', lw: 2 }); d.star(x + s * 0.1, y + s * 0.45, s * 0.13, { fill: '#1d1630', stroke: null }, 5, 0.9);
  },
});
