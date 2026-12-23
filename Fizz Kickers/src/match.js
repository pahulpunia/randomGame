/* The match: kick-off, clock, goals, overtime, drawing the field and the scoreboard.
   M.opts = { mode: 'solo' | 'duel' | 'coop' | 'practice' | 'demo', size: 1 | 2, level, arena, cars: [kind, kind], minutes } */
'use strict';
const M = { state: 'idle', score: [0, 0], left: 0, cars: [], ball: newBall(), bubbles: [], rings: [], path: [], arena: ARENAS[0], opts: null };
const KICK = [[330, 0], [215, -170]];                     // where each team's cars start: x, and how far above the floor

function setupMatch(o) {
  M.opts = o; M.arena = ARENAS[o.arena]; M.score = [0, 0]; M.left = o.minutes * 60; M.overtime = false; M.state = 'count'; M.stateT = 0; M.rings = [];
  M.humans = o.mode === 'demo' ? 0 : o.mode === 'duel' || o.mode === 'coop' ? 2 : 1;
  M.endlessFizz = o.mode === 'practice'; M.replaySeen = false;
  const size = o.mode === 'practice' ? [1, 0] : [o.size, o.size], seats = o.mode === 'duel' ? [[0, 0], [1, 0]] : o.mode === 'coop' ? [[0, 0], [0, 1]] : M.humans ? [[0, 0]] : [];
  if (o.mode === 'coop') size[0] = size[1] = 2;
  M.cars = [];
  const used = new Set(o.cars.slice(0, M.humans));
  for (const team of [0, 1]) for (let i = 0; i < size[team]; i++) {
    const seat = seats.findIndex(s => s[0] === team && s[1] === i);
    let k = seat >= 0 ? o.cars[seat] : KINDS.findIndex((_, n) => !used.has(n)); if (k < 0) k = 0; used.add(k);
    M.cars.push(newCar({ team, slot: i, kind: KINDS[k], mass: KINDS[k].mass, seat, level: o.level, tag: seat < 0 ? '' : M.humans > 1 ? 'P' + (seat + 1) : 'YOU' }));
  }
  M.bubbles = M.arena.spots.map(([x, y]) => ({ x, y, t: 0 }));
  kickoff(true);
}
function kickoff(first) {
  M.ball = newBall(); M.state = 'count'; M.stateT = 0; M.rings = [];
  for (const c of M.cars) {
    const [x, up] = KICK[c.slot], left = c.team === 0;
    let y = 0; for (y = 400; y < 850; y += 2) { let hit = false; touchSegs(M.arena.segs, left ? x : W - x, y, 23, (nx, ny) => { if (ny < 0) hit = true; }); if (hit) break; }
    Object.assign(c, newCar({ team: c.team, slot: c.slot, kind: c.kind, mass: c.mass, seat: c.seat, level: c.level, tag: c.tag }), { x: left ? x : W - x, y: M.arena.id === 'counter' || !up ? y : y - 40, face: left ? 1 : -1, turn: left ? 1 : -1, ai: null });
  }
  M.path = predictBall(M.ball, M.arena);
  if (M.opts.mode === 'practice' || M.opts.mode === 'demo') M.state = 'play';
  else g.countdown({ from: first ? 3 : 2, step: first ? 0.7 : 0.5, go: M.overtime ? 'NEXT GOAL WINS' : 'FIZZ!' }).then(ok => { if (ok && M.state === 'count') M.state = 'play'; });
}
function scoreGoal(team) {
  const b = M.ball, by = b.last;
  M.score[team]++; if (by && by.team !== team) M.own = (M.own || 0) + 1; M.state = 'goal'; M.stateT = 0; M.scorer = team;
  M.goalText = by && by.team !== team ? 'OWN SQUEEZE!' : by && by.tag ? (by.tag === 'YOU' ? 'YOU SCORED!' : by.tag + ' SCORES!') : TEAMS[team].name + ' SCORES!';
  b.hidden = true; sound.play('goal'); g.shake(0.8); g.slowMo(0.3, 0.6); g.flash('#ffb347', 0.3, 0.5); Game2D.vibrate(80);
  const s = team ? 1 : -1;
  g.fx.emit({ count: 90, shape: 'circle', colors: ['#ff9a2e', '#ffc14d', '#ffe08a', '#ff7a1a'], speed: [200, 1100], angle: s > 0 ? 0 : Math.PI, spread: 2.2, gravity: 900, life: [0.6, 1.5], size: [5, 15], sizeEnd: 2, fade: true }, b.x, b.y);
  g.fx.emit('confetti', 800, 260, { count: 50, colors: [TEAMS[team].color, TEAMS[team].light, '#ffffff'] });
  for (const c of M.cars) { const dx = c.x - b.x, dy = c.y - b.y, l = Math.hypot(dx, dy) || 1; if (l < 420) { const k = 800 * (1 - l / 520); c.vx += dx / l * k; c.vy += dy / l * k - 150; c.grounded = false; c.noStick = 0.2; } }
}
function finishMatch() {
  M.state = 'over'; M.stateT = 0;
  const w = M.score[0] > M.score[1] ? 0 : 1, happy = M.opts.mode === 'duel' || w === 0;
  sound.play(happy ? 'win' : 'lose'); if (happy) g.fx.emit('confetti', 800, 350, { count: 120 });
  if (M.opts.mode === 'solo') { const r = store.get('record', { w: 0, l: 0 }); r[w === 0 ? 'w' : 'l']++; store.set('record', r); }
  M.winner = w; M.menuSel = 0;
  for (const z of g.input.zones) for (const c of z.controls) c.hidden = true;
}

function updateMatch(dt) {
  M.stateT += dt;
  const live = M.state === 'play';
  if (g.frame % 4 === 0 && !M.ball.hidden) M.path = predictBall(M.ball, M.arena);
  for (const c of M.cars) {
    const inp = c.seat >= 0 ? readSeat(c.seat, M.humans) : live ? cpuInput(c, dt) : { x: 0, y: 0 };
    if (M.state !== 'count') controlCar(c, M.state === 'over' ? { x: 0, y: 0 } : inp, dt, M.arena);
  }
  if (M.state !== 'count') stepWorld(M.cars, M.ball, dt, M.arena);
  for (const r of M.rings) r.t += dt * 3; M.rings = M.rings.filter(r => r.t < 1);
  for (const b of M.bubbles) {
    if (b.t > 0) { b.t -= dt; continue; }
    for (const c of M.cars) if (c.fizz < 99.5 && Math.hypot(c.x - b.x, c.y - b.y) < 58) { c.fizz = Math.min(100, c.fizz + 35); b.t = 7; sound.play('bubble'); g.fx.emit('pop', b.x, b.y, { count: 10, colors: ['#ffffff', '#bff3ff'] }); break; }
  }
  if (live) {
    const b = M.ball, demo = M.opts.mode === 'demo', free = M.opts.mode === 'practice';
    if (b.x < GOAL_X - b.r) scoreGoal(1); else if (b.x > W - GOAL_X + b.r) scoreGoal(0);
    else if (!free && !demo && !M.overtime) {
      M.left -= dt;
      if (M.left <= 10 && Math.ceil(M.left) !== Math.ceil(M.left + dt) && M.left > 0) sound.play('tick');
      if (M.left <= 0) { M.left = 0; if (M.score[0] !== M.score[1]) finishMatch(); else { M.overtime = true; kickoff(false); } }
    }
    if (free && (g.input.pressed('KeyR') || g.controller('pad0').pressed('d'))) kickoff(false);
  } else if (M.state === 'goal' && M.stateT > 1.9) {
    if (M.overtime) finishMatch(); else if (M.left <= 0 && M.opts.mode !== 'practice' && M.opts.mode !== 'demo') finishMatch(); else kickoff(false);
  }
}

/* ---------- drawing ---------- */
function drawBubble(b) {
  if (b.t > 0) { d.circle(b.x, b.y, 7, flat('#ffffff', 0.3)); return; }
  const y = b.y + Math.sin(g.time * 2 + b.x) * 6;
  d.circle(b.x, y, 25, { fill: 'rgba(150,235,255,0.5)', stroke: '#ffffff', lw: 4 }); d.arc(b.x, y, 17, 3.5, 4.5, { stroke: '#ffffff', lw: 5 });
  d.circle(b.x + 5, y + 6, 5, flat('#ffffff', 0.8)); d.circle(b.x - 6, y + 9, 3, flat('#ffffff', 0.8));
}
function drawField(ctx) {
  g.camera.draw(ctx, () => {
    drawArena(M.arena, g.time);
    for (const b of M.bubbles) drawBubble(b);
    for (const r of M.rings) d.circle(r.x, r.y, 30 + BURST_R * Game2D.ease.outCubic(r.t), { fill: Col.alpha(TEAMS[r.team].light, 0.35 * (1 - r.t)), stroke: '#ffffff', lw: 14 * (1 - r.t), alpha: 1 - r.t * 0.5 });
    for (const c of M.cars) {
      if (c.boosting || c.flipT > 0) { const n = nose(c); d.glow(c.x - n.x * 40, c.y - n.y * 40, 46, Col.alpha(TEAMS[c.team].light, 0.7)); }
      drawVehicle(c.kind, c.team, c.x, c.y, c);
    }
    if (!M.ball.hidden) drawBall(M.ball);
    g.fx.draw(ctx);
    for (const c of M.cars) if (c.seat >= 0) {             // name and fizz over each person's own vehicle
      const y = Math.max(c.y - 78, 120);
      d.text(c.tag, c.x, y, { size: 21, color: '#ffffff', strokeWidth: 6 });
      d.rrect(c.x - 34, y + 13, 68, 11, 5, { fill: INK, stroke: INK, lw: 4 }); if (c.fizz > 3) d.rrect(c.x - 34, y + 13, 68 * c.fizz / 100, 11, 5, flat(c.fizz >= BURST_COST ? '#8ff0ff' : '#ff9db0'));
    }
  });
}
function drawHud() {
  const top = Math.max(g.view.y + g.safe.top, -60) + 8, free = M.opts.mode === 'practice';
  for (const t of [0, 1]) {
    const x = t ? 910 : 580;
    d.rrect(x, top, 110, 68, t ? [8, 24, 24, 8] : [24, 8, 8, 24], TEAMS[t].color); d.text(String(M.score[t]), x + 55, top + 36, { size: 50, color: '#fff', strokeWidth: 8 });
    d.text(TEAMS[t].name, t ? 1034 : 566, top + 36, { size: 26, color: TEAMS[t].light, align: t ? 'left' : 'right', strokeWidth: 6 });
  }
  const s = Math.ceil(M.left), clock = free ? 'FREE' : M.overtime ? 'EXTRA' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  d.rrect(696, top - 2, 208, 72, 14, '#fff3d6'); d.text(clock, 800, top + 36, { size: free || M.overtime ? 40 : 50, color: M.left <= 10 && !free ? '#e0364f' : INK, stroke: false });
}
const helpKeys = () => M.humans > 1 ? 'P1: WASD, F jump, G fizz, H burst      P2: arrows, comma jump, period fizz, / burst'
  : g.input.touchSeen ? 'Stick: drive and aim    JUMP twice + aim: flip    FIZZ: fly    BURST: shockwave'
    : 'WASD / arrows: drive, aim    Space (or J, Z): jump, again + direction: flip    K or X: fizz    L or C: burst' + (M.opts.mode === 'practice' ? '    R: reset' : '');

const match = {
  enter(o) {
    g.input.setZones(o.mode === 'solo' || o.mode === 'practice' ? touch.single({ colors: ['#ffffff'], controls: TOUCH.map(c => Object.assign({}, c)) }) : []);
    setupMatch(o); this.help = 9;
  },
  update(dt) {
    updateMatch(dt); if (M.state === 'play') this.help -= dt;
    if (M.state === 'over' && M.stateT > 0.9) {
      const n = g.input.nav; if (n.left || n.right || n.up || n.down) { M.menuSel = 1 - M.menuSel; sound.play('tick'); }
      let go = n.confirm ? M.menuSel : -1;
      for (const t of g.input.taps) for (const i of [0, 1]) if (P2.contains(overButton(i), t.x, t.y)) go = i;
      if (n.back) go = 1;
      if (go >= 0) { sound.play('select'); g.scenes.go(go ? 'menu' : 'match', go ? null : M.opts, { fade: 0.3 }); }
    }
  },
  render(ctx) {
    drawField(ctx); drawHud();
    if (this.help > 0 || M.opts.mode === 'practice') d.text(helpKeys(), 800, 882, { size: 21, color: '#fff3d6', stroke: false, weight: 700, maxWidth: 1540, alpha: M.opts.mode === 'practice' ? 1 : clamp(this.help) });
    if (M.state === 'goal') { const k = Game2D.ease.outBack(clamp(M.stateT * 4)); d.with({ x: 800, y: 330, scale: k, rot: -0.04 }, () => d.text(M.goalText, 0, 0, { size: 120, color: TEAMS[M.scorer].light, strokeWidth: 22, shadow: TEAMS[M.scorer].dark, maxWidth: 1300 })); }
    if (M.state === 'over') {
      d.rect(g.view.x, g.view.y, g.view.w, g.view.h, flat(INK, 0.6 * clamp(M.stateT * 2)));
      d.text(TEAMS[M.winner].name + ' WINS', 800, 310, { size: 130, color: TEAMS[M.winner].light, strokeWidth: 22, shadow: TEAMS[M.winner].dark });
      d.text(M.score[0] + '  :  ' + M.score[1], 800, 440, { size: 80, color: '#ffffff', strokeWidth: 14 });
      const r = store.get('record', { w: 0, l: 0 }); if (M.opts.mode === 'solo') d.text(`Your record: ${r.w} won, ${r.l} lost`, 800, 520, { size: 28, color: '#fff3d6', stroke: false });
      for (const i of [0, 1]) { const b = overButton(i), on = M.menuSel === i; d.rrect(b.x, b.y, b.w, b.h, 22, on ? '#ffb347' : '#fff3d6'); d.text(i ? 'Menu' : 'Rematch', b.x + b.w / 2, b.y + b.h / 2 + 2, { size: 38, color: INK, stroke: false }); }
    }
  },
};
const overButton = i => ({ x: i ? 820 : 520, y: 590, w: 260, h: 84 });
