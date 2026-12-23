'use strict';
/* ---------------- turn flow ---------------- */
// A match is cfg.rounds rounds; in each round everyone takes one run while the others trap.
// 1 point per chore done, +2 for getting out. Most points wins.
function startMatch(cfg) {
  G.cfg = cfg;
  G.players = cfg.slots.map((c, i) => c === 'off' ? null : makePlayer(i, c)).filter(Boolean);
  G.roundNo = 1; G.turnIdx = 0;
  G.seq = newSeq();
  startTurn();
}
function pickChores(n) {
  const ids = Object.keys(CHORES);
  const out = [];
  let carries = 0;
  while (out.length < n) {
    const id = ids[Math.floor(Math.random() * ids.length)];
    if (out.includes(id)) continue;
    if (CHORES[id].carry) { if (carries >= (n >= 4 ? 2 : 1)) continue; carries++; }
    out.push(id);
  }
  return out;
}
function newSeq() { return pickChores(G.cfg.chores).concat(['car']); }
function makeProps() {
  return [
    { area: 'garden', x: 612, y: GY - 15, r: 15, vx: 0, vy: 0, a: 0, kickT: 0, kind: 'beach' },
    { area: 'front', x: 690, y: GY - 11, r: 11, vx: 0, vy: 0, a: 0, kickT: 0, kind: 'soccer' },
    { area: 'up', x: 990, y: GY - 9, r: 9, vx: 0, vy: 0, a: 0, kickT: 0, kind: 'toy' },
  ];
}
function startTurn() {
  const r = G.runner = G.players[G.turnIdx];
  G.hazards = makeHazards(); G.parts = []; G.props = makeProps(); G.carOut = 0; G.carV = 0; G.result = null; G.turnT = 0;
  Object.assign(r, { area: SPAWN.area, x: SPAWN.x, y: GY, vx: 0, vy: 0, face: -1, onGround: true, crouch: false, rag: false, carry: null, working: false, gone: false, step: 0, prog: 0, dropped: null, land: 0, doorLock: 0 });
  initBody(r);
  if (r.bot) r.bot.dodge = {};
  for (const p of G.players) { p.cursor = null; p.cd = 0; p.possess = null; p.input = {}; p.prev = {}; if (p.bot) p.bot.ctrlWant = null; }
  G.cam.x = r.x; clampCam(); G.fade = 1; G.banner = { text: AREAS[r.area].name, t: 1.6 };
  G.mode = 'count'; G.timer = 4.4; G.lastTick = 4;
  showUI();
}
function endTurn(res) {
  if (G.mode !== 'play') return;
  G.mode = 'turnEnd'; G.result = res;
  G.timer = res.escaped ? 3.6 : 2.2;
  for (const h of G.hazards) if (h.kind === 'ctrl' && h.state === 'ctrl') releaseCtrl(h);
  if (res.escaped) SFX.win();
}
function finishTurn() {
  const r = G.runner, res = G.result;
  const done = Math.min(r.step, G.seq.length - 1);
  const pts = done + (res.escaped ? 2 : 0);
  r.score += pts;
  r.runs.push({ done, escaped: !!res.escaped, time: G.turnT });
  Object.assign(res, { done, pts, time: G.turnT });
  G.mode = 'result'; G.timer = 4;
}
function nextTurn() {
  G.turnIdx++;
  if (G.turnIdx >= G.players.length) {
    G.turnIdx = 0; G.roundNo++;
    if (G.roundNo > G.cfg.rounds) { endMatch(); return; }
    G.seq = newSeq();
  }
  startTurn();
}
function standings() {
  const esc = p => p.runs.filter(r => r.escaped).reduce((a, r) => a + r.time, 0);
  return [...G.players].sort((a, b) => b.score - a.score || esc(a) - esc(b));
}
function endMatch() {
  G.mode = 'over';
  const s = standings(), w = s[0];
  const tie = s[1] && s[1].score === w.score;
  $('#overTitle').textContent = w.name + ' WINS!';
  $('#overTitle').style.color = w.color;
  $('#overSub').textContent = s.map(q => `${q.name} ${q.score}`).join('  ·  ') + (tie ? '  (tie broken by escape time)' : '');
  showUI();
}
function curArea() { return G.runner ? G.runner.area : G.area; }
function clampCam() {
  const w = AREAS[curArea()].w;
  G.cam.x = w <= G.vw ? w / 2 : clamp(G.cam.x, G.vw / 2, w - G.vw / 2);
}
function updateCam(dt) {
  const r = G.runner; if (!r) return;
  let tx = r.x + r.vx * .15;
  if (r.rag) tx = r.body[2].x;
  if (G.mode === 'turnEnd' && G.result && G.result.escaped) tx = CAR.x + G.carOut;
  G.cam.x = lerp(G.cam.x, tx, Math.min(1, dt * 5));
  clampCam();
}
function updateProps(dt) {
  for (const b of G.props) {
    b.kickT -= dt;
    b.vy += GRAV * .8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / b.r;
    if (b.y > GY - b.r) { b.y = GY - b.r; b.vy = Math.abs(b.vy) > 80 ? -b.vy * .55 : 0; b.vx *= .985; }
    const lo = MINX + b.r, hi = areaMax(b.area) - b.r;
    if (b.x < lo) { b.x = lo; b.vx = Math.abs(b.vx) * .6; } if (b.x > hi) { b.x = hi; b.vx = -Math.abs(b.vx) * .6; }
    // a ragdoll landing on it shoves it
    const r = G.runner;
    if (r && r.rag && r.area === b.area) { const q = r.body[2]; const dx = b.x - q.x; if (Math.abs(dx) < b.r + 16 && Math.abs(b.y - q.y) < 40 && b.kickT <= 0) { b.vx += Math.sign(dx) * 260; b.vy = -200; b.kickT = .3; } }
  }
}
function step(dt) {
  G.time += dt;
  const r = G.runner;
  for (const p of G.players) {
    p.prev = p.input || {};
    if (p.cpu) (p === r ? botRunner : botTrapper)(p, dt); else readInput(p);
  }
  taps.clear(); for (const k in touchTaps) delete touchTaps[k];
  if (G.mode === 'count') {
    G.timer -= dt;
    const n = Math.ceil(G.timer);
    if (n !== G.lastTick && n > 0 && n <= 3) { G.lastTick = n; SFX.tick(); }
    if (G.timer <= 0) { G.mode = 'play'; SFX.go(); G.goFlash = .8; }
  }
  G.goFlash = Math.max(0, (G.goFlash || 0) - dt);
  G.fade = Math.max(0, G.fade - dt * 3.2);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.mode === 'count' || G.mode === 'play' || G.mode === 'turnEnd') {
    updateRunner(r, dt);
    for (const p of G.players) if (p !== r) updateTrapper(p, dt);
    updateHazards(dt);
    updateProps(dt);
    if (G.mode === 'play') { G.turnT += dt; if (G.turnT >= TURN_LIMIT) endTurn({ timeUp: true }); }
  }
  if (G.mode === 'turnEnd') {
    G.timer -= dt;
    if (G.result.escaped) {
      const el = 3.6 - G.timer;
      if (el > .3 && !r.gone) { r.gone = true; tone(220, .15, 'square', .05); }
      if (el > .8) { if (!G.carV) tone(110, .5, 'sawtooth', .05, 260); G.carV += 900 * dt; G.carOut += G.carV * dt; }
    }
    if (G.timer <= 0) finishTurn();
  } else if (G.mode === 'result') {
    G.timer -= dt;
    const skip = G.timer < 3 && G.players.some(p => !p.cpu && p.input.act && !p.prev.act);
    if (G.timer <= 0 || skip) nextTurn();
  }
  updateCam(dt);
  for (const q of G.parts) { q.life -= dt; q.vy += (q.g === undefined ? 900 : q.g) * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  G.parts = G.parts.filter(q => q.life > 0);
  G.shake = Math.max(0, G.shake - dt * 30);
}
