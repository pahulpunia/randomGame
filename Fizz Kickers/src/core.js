/* Fizz Kickers: the game object, teams, saved settings and controls. Everything runs on libs/game2d.
   The screen is 1600 x 900 units; the field is FW wide with its floor at FLOOR, and the camera (match.js) follows play. */
'use strict';
const { math, sound, touch, physics: P2, color: Col } = Game2D;
const { clamp, lerp, damp, approach, angleDiff } = math;
const W = 1600, H = 900;                                  // the screen
const FW = 3200, CX = FW / 2, CEIL = 92, FLOOR = 1480, FH = FLOOR + 100;   // the field: width, middle, ceiling, floor, picture height
const INK = '#25143a';
const TEAMS = [
  { name: 'GRAPE', color: '#a56bff', dark: '#5b2fa8', light: '#d9c2ff' },   // defends the left juicer
  { name: 'LIME', color: '#8ee04e', dark: '#3f8a2c', light: '#dcffb8' },    // defends the right juicer
];

const store = {
  get(k, def) { try { const v = localStorage.getItem('fizz-kickers:' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem('fizz-kickers:' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};

const g = Game2D.create({
  width: W, height: H, background: INK, orientation: 'landscape',
  pause: { items: [
    { label: 'Restart', action: () => { g.resume(); g.scenes.go('match', M.opts, { fade: 0.25 }); } },
    { label: 'Quit to menu', action: () => { g.resume(); g.scenes.go('menu', null, { fade: 0.25 }); } },
  ] },
  inspect: () => ({ state: M.state, score: M.score.slice(), left: M.left, ball: { x: M.ball.x, y: M.ball.y }, cars: M.cars.map(c => ({ x: c.x, y: c.y, vx: c.vx, vy: c.vy, fizz: c.fizz, ground: c.grounded, face: c.face })) }),
});
const d = g.draw;
d.style.ink = INK; d.style.line = 5;

/* ---------- controls: a = jump / flip, b = fizz boost, c = burst ---------- */
Game2D.controls.define('left', { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], a: ['KeyF', 'Space'], b: ['KeyG'], c: ['KeyH'], name: 'WASD + F G H' });
Game2D.controls.define('right', { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], a: ['Comma', 'Numpad1'], b: ['Period', 'Numpad2'], c: ['Slash', 'Numpad3'], name: 'Arrows + , . /' });

function seatSchemes(i, humans) {
  if (humans === 1) return ['keyboard', 'pad0', 'touch:p1'];
  const both = g.input.pads[0] && g.input.pads[0].connected && g.input.pads[1] && g.input.pads[1].connected;
  // two pads: one each. One pad: the second player gets it. Keys always work too.
  return i === 0 ? (both ? ['left', 'pad0'] : ['left']) : (both ? ['right', 'pad1'] : ['right', 'pad0']);
}
// One player's input this step: { x, y, jump, boost, burst }
function readSeat(i, humans) {
  const out = { x: 0, y: 0, jump: false, boost: false, burst: false };
  for (const s of seatSchemes(i, humans)) {
    const c = g.controller(s);
    if (Math.hypot(c.x, c.y) > Math.hypot(out.x, out.y)) { out.x = c.x; out.y = c.y; }
    out.jump = out.jump || c.pressed('a'); out.boost = out.boost || c.down('b'); out.burst = out.burst || c.pressed('c');
  }
  return out;
}
const TOUCH = [
  { type: 'stick', at: [0, 1], dx: 95, dy: -95, r: 58, axis: 'xy', floating: true, region: [0, 0.2, 0.45, 1] },
  { type: 'button', action: 'a', label: 'JUMP', at: [1, 1], dx: -60, dy: -128, r: 40 },
  { type: 'button', action: 'b', label: 'FIZZ', at: [1, 1], dx: -140, dy: -62, r: 44 },
  { type: 'button', action: 'c', label: 'BURST', at: [1, 1], dx: -46, dy: -42, r: 32 },
];

sound.configure({ storageKey: 'fizz-kickers:muted' });
sound.define('thunk', () => { sound.tone(190, 0.12, { type: 'sine', to: 80, vol: 0.25 }); sound.noise(0.05, { freq: 900, vol: 0.12 }); });
sound.define('smack', () => { sound.tone(260, 0.2, { type: 'triangle', to: 70, vol: 0.3 }); sound.noise(0.12, { freq: 1800, to: 300, vol: 0.25 }); });
sound.define('hop', () => sound.tone(260, 0.12, { type: 'triangle', to: 520, vol: 0.12 }));
sound.define('flip', () => { sound.tone(340, 0.18, { type: 'triangle', to: 880, vol: 0.12 }); sound.noise(0.15, { freq: 1200, to: 3000, filter: 'bandpass', vol: 0.1 }); });
sound.define('fizz', () => sound.noise(0.12, { freq: 4200, to: 3000, filter: 'highpass', vol: 0.05 }));
sound.define('burst', () => { sound.noise(0.35, { freq: 2600, to: 250, vol: 0.3 }); sound.tone(120, 0.3, { to: 45, vol: 0.3 }); });
sound.define('bubble', () => sound.tone(620, 0.1, { to: 1240, vol: 0.12 }));
sound.define('goal', () => { sound.noise(0.7, { freq: 1500, to: 150, vol: 0.35 }); sound.notes(['C5', 'E5', 'G5', ['C6', 0.5]], { step: 0.11, type: 'triangle' }); });
