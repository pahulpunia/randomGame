'use strict';
/* FACE-OFF FIESTA: quick two-player mini-games on one screen. Two people facing each other over a phone lying
   flat (the top half is turned around for the second player), side by side at a keyboard, or one player against
   the computer. Built on libs/game2d. README.md explains every file.

   Every mini-game is played in the same "arena": 540 x 960 units, BLUE (player 0) at the bottom edge and RED
   (player 1) at the top. On a portrait screen it is drawn as it is; on a landscape screen it is turned a quarter
   turn so BLUE is on the left and RED on the right. Mini-games never need to know which: they get their input
   already turned into arena directions and positions. */
const g = Game2D.create({
  width: 540, height: 960, fit: 'contain', background: '#1a1430',
  pause: { title: 'Paused', items: [{ label: 'Quit to menu', action: () => toMenu() }], button: 'touch' },
  inspect: () => FF.inspect(),
});
const d = g.draw, sound = Game2D.sound;
const { clamp, lerp, angleDiff } = Game2D.math;
Object.assign(d.style, { ink: '#1d1630', textStroke: '#1d1630', weight: 900, font: 'ui-rounded, "SF Pro Rounded", "Nunito", "Trebuchet MS", system-ui, sans-serif' });
sound.configure({ storageKey: 'faceoff:muted' });

const AW = 540, AH = 960, MID = AH / 2;
const P = [
  { name: 'BLUE', color: '#3d8bff', dark: '#1c4fb0', light: '#a9ccff' },
  { name: 'RED', color: '#ff4d5e', dark: '#a11d2d', light: '#ffb3ba' },
];
const LEVELS = ['EASY', 'NORMAL', 'HARD'];
const lv = (lvl, list) => list[clamp(lvl, 0, 2)];           // pick by CPU level: lv(lvl, [easy, normal, hard])
const fwd = (i) => (i === 0 ? -1 : 1);                       // arena y direction toward the other player
const TAU = Math.PI * 2;

/* ---------------- screen layout: portrait (face to face) or landscape (side by side) ---------------- */
const LAYOUT = { land: false }, ZONES = { spec: null };
function wantLand() { return innerWidth > innerHeight * 1.02; }
function applyLayout(force) {
  const land = wantLand();
  if (!force && land === LAYOUT.land) return;
  LAYOUT.land = land;
  g.setSize(land ? AH : AW, land ? AW : AH, 'contain');
  if (ZONES.spec) setZones(ZONES.spec);
}
g.on('resize', () => applyLayout());
applyLayout(true);

// arena units -> screen (design) units, and back
function arena(ctx, fn) { ctx.save(); if (LAYOUT.land) ctx.transform(0, 1, -1, 0, AH, 0); try { fn(); } finally { ctx.restore(); } }
function toArena(x, y) { return LAYOUT.land ? { x: y, y: AH - x } : { x, y }; }
function dirToArena(x, y) { return LAYOUT.land ? { x: y, y: -x } : { x, y }; }
// true when the two touch halves face each other (a phone lying flat between two people)
const faceToFace = () => !LAYOUT.land && g.input.zonesVisible();
const touchy = () => g.input.zonesVisible() || g.input.lastType === 'touch' || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

/* ---------------- touch zones: each player owns half the screen ---------------- */
// spec: (i, land) => list of touch controls for player i (see libs/game2d README), or null for no zones (ZONES is above)
function setZones(spec) {
  ZONES.spec = spec;
  if (!spec) { g.input.setZones([]); return; }
  const split = LAYOUT.land ? Game2D.touch.sideBySide : Game2D.touch.faceToFace;
  g.input.setZones(split({ controls: (i) => (SEATS[i] === null ? spec(i, LAYOUT.land) : []), colors: [P[0].color, P[1].color], tint: true }), { show: 'touch' });
}
// ready-made control layouts for the mini-games
const TOUCH = {
  tap: (label = 'TAP!') => () => [{ type: 'area', action: 'a', label, region: [0, 0, 1, 1] }],
  none: () => () => [],
  stickA: (label) => () => [{ type: 'stick', at: [0, 1], dx: 100, dy: -100, r: 62, region: [0, 0, 0.6, 1] }, { type: 'button', action: 'a', at: [1, 1], dx: -84, dy: -90, r: 50, label }],
  // two halves of the player's own side: left / right in portrait, up / down when it is turned on its side
  lr: (labels) => (i, land) => land
    ? [{ type: 'area', action: 'up', label: labels ? labels[0] : '▲', region: [0, 0, 1, 0.5] }, { type: 'area', action: 'down', label: labels ? labels[1] : '▼', region: [0, 0.5, 1, 0.5] }]
    : [{ type: 'area', action: 'left', label: labels ? labels[0] : '◀', region: [0, 0, 0.5, 1] }, { type: 'area', action: 'right', label: labels ? labels[1] : '▶', region: [0.5, 0, 0.5, 1] }],
  // two halves that are always the player's own left and right (answers, turning)
  two: (labels = ['', '']) => () => [{ type: 'area', action: 'left', label: labels[0], region: [0, 0, 0.5, 1] }, { type: 'area', action: 'right', label: labels[1], region: [0.5, 0, 0.5, 1] }],
  // four pads on the player's own side: left and right thirds, and the middle split into far (up) and near (down)
  pads: () => () => [
    { type: 'area', action: 'left', label: '', region: [0, 0, 0.33, 1] }, { type: 'area', action: 'right', label: '', region: [0.67, 0, 0.33, 1] },
    { type: 'area', action: 'up', label: '', region: [0.33, 0, 0.34, 0.5] }, { type: 'area', action: 'down', label: '', region: [0.33, 0.5, 0.34, 0.5] },
  ],
};

/* ---------------- input: the same for keys, gamepads, touch and the computer ---------------- */
Game2D.controls.define('ff1', { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], a: ['Space', 'KeyE', 'KeyF'], b: ['KeyQ', 'KeyG'], name: 'W A S D' });
Game2D.controls.define('ff2', { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], a: ['Enter', 'NumpadEnter', 'ShiftRight', 'Slash', 'Numpad0'], b: ['ControlRight', 'Period', 'Numpad1'], name: 'Arrow keys' });
const KEYS = [{ dirs: 'W A S D', a: 'SPACE', lr: 'A / D' }, { dirs: 'ARROW KEYS', a: 'ENTER', lr: '← / →' }];
const pressWord = (i) => (touchy() ? 'TAP' : 'PRESS ' + KEYS[i].a);   // 'TAP' on a phone, 'PRESS SPACE' / 'PRESS ENTER' on keys
const SEATS = [null, null];      // null = a person, 0 / 1 / 2 = the computer at easy / normal / hard
// Every step each player's input is one of these. x, y: a direction in arena units (-1..1). a / b: held,
// ap / bp: pressed this step, ar: released this step. lp / rp: the player's own left / right pressed (answers),
// tl / tr: the touch left / right halves pressed (turning), drag: where the player's finger is, in arena units.
// l / r: the player's own left / right held (steering); upp / dnp: up / down pressed (pads).
const blankInput = () => ({ x: 0, y: 0, a: false, ap: false, ar: false, b: false, bp: false, lp: false, rp: false, l: false, r: false, upp: false, dnp: false, tl: false, tr: false, any: false, drag: null, keys: false });
function readHuman(i, cfg = {}) {
  const t = g.controller('touch:p' + (i + 1)), k = g.controller(i ? 'ff2' : 'ff1'), p = g.controller('pad' + i);
  const I = blankInput();
  let sx = 0, sy = 0;
  for (const c of [k, p, t]) if (c.sx || c.sy) { sx = c.sx; sy = c.sy; break; }
  const z = t.zone();
  if (cfg.lr && z) {   // the touch halves move the player toward their own left / right (or up / down)
    const lx = (t.down('right') ? 1 : 0) - (t.down('left') ? 1 : 0), ly = (t.down('down') ? 1 : 0) - (t.down('up') ? 1 : 0);
    if (lx || ly) { const v = z.toScreenDir(lx, ly), m = Math.hypot(v.x, v.y) || 1; sx = v.x / m; sy = v.y / m; }
  }
  const a = dirToArena(sx, sy);
  I.x = a.x; I.y = a.y;
  const all = [k, p, t];
  I.a = all.some(c => c.down('a')); I.ap = all.some(c => c.pressed('a')); I.ar = all.some(c => c.released('a')) && !I.a;
  I.b = all.some(c => c.down('b')); I.bp = all.some(c => c.pressed('b'));
  I.lp = all.some(c => c.pressed('left')); I.rp = all.some(c => c.pressed('right'));
  I.l = all.some(c => c.down('left')); I.r = all.some(c => c.down('right'));
  I.upp = all.some(c => c.pressed('up')); I.dnp = all.some(c => c.pressed('down'));
  I.tl = t.pressed('left'); I.tr = t.pressed('right');
  I.any = all.some(c => c.any()); I.tap = t.any();
  I.keys = k.active || p.active;
  if (cfg.drag) for (const q of g.input.pointers.values()) if (q.owner && q.owner !== 'ui' && q.owner.id === 'p' + (i + 1)) { I.drag = toArena(q.x, q.y); break; }
  return I;
}

/* ---------------- each player's own corner of the screen ---------------- */
// fn(w, h) draws in player i's half, turned to face them: their edge of the screen is the bottom (y = h).
// On a computer (or a landscape screen) both halves are upright.
function pframe(i, fn) {
  const ctx = g.ctx, v = g.view;
  if (g.input.zones.length === 2 && (LAYOUT.land || g.input.zonesVisible())) { g.input.zone('p' + (i + 1)).draw(ctx, fn); return; }
  ctx.save();
  if (LAYOUT.land) { const w = v.w / 2; ctx.translate(v.x + (i ? w : 0), v.y); fn(w, v.h); }
  else { const h = v.h / 2; ctx.translate(v.x, v.y + (i ? 0 : h)); fn(v.w, h); }
  ctx.restore();
}

/* ---------------- drawing helpers shared by the mini-games ---------------- */
function fillView(col) { const v = g.view; d.rect(v.x - 2, v.y - 2, v.w + 4, v.h + 4, { fill: col, stroke: null }); }
// a round player blob with eyes looking toward `look` (radians; default: at the other player)
function blob(x, y, r, i, o = {}) {
  const c = P[i], look = o.look === undefined ? (i === 0 ? -Math.PI / 2 : Math.PI / 2) : o.look;
  const lw = Math.max(2, r * 0.09), s = o.squash || 0;
  if (o.shadow !== false) d.ellipse(x + r * 0.12, y + r * 0.2, r * 1.02, r * 0.96, { fill: 'rgba(10,5,25,0.28)', stroke: null });
  d.ellipse(x, y, r * (1 + s), r * (1 - s), { fill: o.color || c.color, lw }, look);
  d.circle(x - r * 0.32, y - r * 0.36, r * 0.26, { fill: 'rgba(255,255,255,0.32)', stroke: null });
  const fx = Math.cos(look), fy = Math.sin(look), px = -fy, py = fx;
  for (const sd of [-1, 1]) {
    const ex = x + fx * r * 0.3 + px * sd * r * 0.36, ey = y + fy * r * 0.3 + py * sd * r * 0.36;
    if (o.ouch) { d.line(ex - r * 0.13, ey - r * 0.13, ex + r * 0.13, ey + r * 0.13, '#1d1630', lw); d.line(ex - r * 0.13, ey + r * 0.13, ex + r * 0.13, ey - r * 0.13, '#1d1630', lw); continue; }
    d.circle(ex, ey, r * 0.25, { fill: '#fff', lw: Math.max(1.5, lw * 0.7) });
    d.circle(ex + fx * r * 0.1, ey + fy * r * 0.1, r * 0.12, { fill: '#1d1630', stroke: null });
  }
  if (o.happy) d.arc(x + fx * r * 0.36, y + fy * r * 0.36, r * 0.3, look - 0.75, look + 0.75, { stroke: '#1d1630', lw });
}
// a grid of thin lines (floors, boards)
function gridLines(x0, y0, x1, y1, step, col, lw = 1) {
  const c = g.ctx; c.beginPath();
  for (let x = x0; x <= x1 + 0.1; x += step) { c.moveTo(x, y0); c.lineTo(x, y1); }
  for (let y = y0; y <= y1 + 0.1; y += step) { c.moveTo(x0, y); c.lineTo(x1, y); }
  c.strokeStyle = col; c.lineWidth = lw; c.stroke();
}
// tiny round-pip score: filled for each round won
function pips(n, of, x, y, col, size = 9) {
  for (let k = 0; k < of; k++) d.circle(x + (k - (of - 1) / 2) * size * 2.6, y, size, k < n ? { fill: col, lw: 2.5 } : { fill: 'rgba(255,255,255,0.12)', stroke: 'rgba(255,255,255,0.45)', lw: 2 });
}

/* ---------------- the mini-games register themselves here ---------------- */
// def: { id, name, color, bg, how, hint: { touch, keys: (i) => text }, first (rounds to win), input: { touch, lr, drag },
//        start(M), round(M), update(M, dt), cpu(M, i, dt, level) -> input, render(M), hud(M, i, w, h), icon(x, y, s), count }
const GAMES = [], GAME = {};
function defineGame(def) { def.first = def.first || 1; GAMES.push(def); GAME[def.id] = def; return def; }

/* ---------------- a match of one mini-game ---------------- */
// M is what every mini-game function gets: its own state M.s, the players' input M.in, round wins M.sc, and helpers.
function newMatch(def, seed) {
  const M = {
    def, s: {}, t: 0, live: false, locked: false, over: false, winner: -1,
    in: [blankInput(), blankInput()], sc: [0, 0], msg: null,
    rand: Game2D.rng(seed),
    cpu: (i) => SEATS[i] !== null,
    // a short message shown to both players, each facing them
    say(text, col = '#fff', dur = 1.3, sub = '') { M.msg = { text, col, dur, t: 0, sub }; },
    // start (or restart) play with a quick 3-2-1
    countIn(o = {}) { M.live = false; g.countdown({ from: o.from || 3, step: o.step || 0.55, onGo: () => { M.live = true; } }); },
    // one round of a best-of-N game is over (winner -1 = a draw: play it again)
    roundOver(i, o = {}) {
      if (M.locked || M.over) return;
      M.locked = true; M.live = false;
      if (i >= 0) M.sc[i]++;
      const done = i >= 0 && M.sc[i] >= def.first;
      if (!o.quiet) M.say(i < 0 ? (o.drawText || 'DRAW!') : (o.text || P[i].name + ' SCORES!'), i < 0 ? '#ffffff' : P[i].color, 1.3, o.sub || '');
      sound.play(i < 0 ? 'bump' : 'score');
      g.fx.after(o.delay === undefined ? (done ? 1.1 : 1.4) : o.delay, () => {
        M.locked = false;
        if (done) M.win(i);
        else { if (def.round) def.round(M); if (def.count !== false) M.countIn(); else M.live = true; }
      });
    },
    // a point in a game without rounds (no reset, no countdown)
    point(i, text, col) {
      if (M.over) return;
      M.sc[i]++;
      sound.play('score');
      M.say(text || P[i].name + ' +1', col || P[i].color, 0.9);
      if (M.sc[i] >= def.first) { M.live = false; g.fx.after(0.7, () => M.win(i)); }
    },
    win(i) { if (M.over) return; M.over = true; M.live = false; M.winner = i; MATCH.finish(i); },
  };
  return M;
}
// the player's input this step: a person's controls or the mini-game's computer player
function gatherInput(M, dt) {
  for (let i = 0; i < 2; i++) {
    if (SEATS[i] === null) M.in[i] = readHuman(i, M.def.input || {});
    else {
      const I = M.in[i] = Object.assign(blankInput(), M.def.cpu ? M.def.cpu(M, i, dt, SEATS[i]) || {} : {});
      I.x = clamp(+I.x || 0, -1, 1); I.y = clamp(+I.y || 0, -1, 1);
    }
  }
}
