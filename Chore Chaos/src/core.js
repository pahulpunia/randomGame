'use strict';
/* CHORE CHAOS: a local party game in the style of a "do your chores while your friends wreck the house" game.
   The map is five areas joined by doors (upstairs, downstairs, garden, garage, front yard). Each area is a single
   floor seen from the front with depth: back wall, a perspective floor, and a layer of things in front.
   The game runs at a fixed 60 steps a second. README.md explains every file. */
const DT = 1 / 60, GRAV = 2300, PW = 14, PH = 84;
const VH = 320;          // world units the camera shows, top to bottom
const GY = 250;          // the line everyone walks on
const BACK = 205;        // where the back wall meets the floor
const HORIZON = 132;     // eye height: boxes below it show their tops, boxes above it show their undersides
const FLOOR_BOT = VH + 40;
const SPEED = 330, JUMP_V = 660;
const PLAYER_DEFS = [
  { name: 'PIP', color: '#3d8bff', dark: '#1f4fa8' },
  { name: 'ROOK', color: '#ff4d5e', dark: '#a8202f' },
  { name: 'MOSS', color: '#3fcf6a', dark: '#1d7a3a' },
  { name: 'SUNNY', color: '#ffc23d', dark: '#b07a0a' },
];
const SKILL = {
  easy: { trig: 0.1, step: 0.4, react: 0.7, dodge: 0.45, speed: 0.85, idle: 0.3, grab: 0.1, gap: 3.0 },
  normal: { trig: 0.16, step: 0.24, react: 0.45, dodge: 0.72, speed: 0.94, idle: 0.1, grab: 0.15, gap: 2.1 },
  hard: { trig: 0.32, step: 0.15, react: 0.28, dodge: 0.88, speed: 1, idle: 0, grab: 0.28, gap: 1.2 },
};
const R = (x, y, w, h) => ({ x, y, w, h });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const prect = p => { const h = p.crouch ? 44 : PH; return R(p.x - PW, p.y - h, PW * 2, h); };

/* ---------------- audio ---------------- */
let AC = null, muted = false;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, d, type = 'square', v = .07, f2) {
  const a = AC; if (!a || muted) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
}
let noiseBuf = null;
function noise(d, v = .15, freq = 800) {
  const a = AC; if (!a || muted) return;
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + d + .02);
}
const SFX = {
  jump: () => tone(420, .1, 'square', .035, 640),
  hit: () => { noise(.3, .3, 350); tone(180, .3, 'sawtooth', .06, 50); },
  done: () => { tone(660, .09, 'triangle', .1); setTimeout(() => tone(990, .16, 'triangle', .1), 80); },
  arm: () => tone(980, .07, 'square', .045),
  fire: () => noise(.35, .2, 1400),
  pick: () => tone(440, .08, 'triangle', .08, 700),
  drop: () => tone(300, .12, 'triangle', .07, 180),
  tick: () => tone(523, .12, 'triangle', .09),
  go: () => { tone(784, .1, 'triangle', .1); setTimeout(() => tone(1046, .25, 'triangle', .1), 90); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .22, 'triangle', .1), i * 110)),
  step: () => tone(120, .03, 'triangle', .02),
  work: () => tone(rnd(500, 700), .04, 'square', .015),
  door: () => { tone(220, .07, 'triangle', .08); setTimeout(() => tone(165, .1, 'triangle', .07), 70); },
  possess: () => { tone(260, .3, 'sawtooth', .05, 820); },
  zap: () => tone(700, .12, 'square', .05, 300),
  boing: () => tone(300, .15, 'sine', .08, 600),
  creak: () => tone(140, .2, 'sawtooth', .025, 110),
};

/* ---------------- input ---------------- */
// Every player has the same three controls: move (ax), jump (up) and one action key (act).
// Runner: act = duck / do the chore / use a door. Trapper: move = pick a trap, act = set it off (or attack with a trap you took over).
const keys = new Set(), taps = new Set();
const inGame = () => G.mode !== 'menu' && G.mode !== 'over';
addEventListener('keydown', e => {
  ac();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat) {
    if ((e.code === 'Escape' || e.code === 'KeyP') && inGame()) togglePause();
    if (e.code === 'Enter' && G.mode === 'menu') startFromMenu();
  }
  keys.add(e.code); if (!e.repeat) taps.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const K = (...c) => c.some(k => keys.has(k) || taps.has(k)) ? 1 : 0;
const SCHEMES = {
  wasd: () => ({ ax: K('KeyD') - K('KeyA'), up: K('KeyW'), act: K('KeyS') }),
  ijkl: () => ({ ax: K('KeyL') - K('KeyJ'), up: K('KeyI'), act: K('KeyK') }),
  arrows: () => ({ ax: K('ArrowRight') - K('ArrowLeft'), up: K('ArrowUp'), act: K('ArrowDown') }),
};
function padInput(i) {
  const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[i];
  if (!gp) return { ax: 0, up: 0, act: 0 };
  const b = n => gp.buttons[n] && gp.buttons[n].pressed ? 1 : 0;
  let ax = gp.axes[0] || 0; if (Math.abs(ax) < .25) ax = 0;
  ax = clamp(ax + b(15) - b(14), -1, 1);
  const ay = gp.axes[1] || 0;
  return { ax, up: (b(0) || b(12) || ay < -.6) ? 1 : 0, act: (b(1) || b(2) || b(13) || ay > .6) ? 1 : 0 };
}
const touchState = { ax: 0, up: 0, act: 0 }, touchTaps = {};
const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
function readInput(p) {
  let i;
  if (SCHEMES[p.ctrl]) i = SCHEMES[p.ctrl]();
  else if (p.ctrl.startsWith('pad')) i = padInput(+p.ctrl.slice(3));
  else if (p.ctrl === 'touch') { i = Object.assign({}, touchState); for (const k in touchTaps) i[k] = 1; }
  p.input = i || { ax: 0, up: 0, act: 0 };
}
const KEYNAME = { wasd: ['A / D', 'W', 'S'], ijkl: ['J / L', 'I', 'K'], arrows: ['← / →', '↑', '↓'], touch: ['◀ / ▶', '▲', '✋'], pad: ['Stick', 'A', 'B'] };
const keyName = (p, k) => (KEYNAME[p.ctrl] || KEYNAME.pad)[k];

/* ---------------- game state ---------------- */
const G = {
  mode: 'menu', players: [], hazards: [], parts: [], props: [], seq: [], cfg: null, runner: null,
  timer: 0, shake: 0, time: 0, paused: false, cam: { x: 600 }, vw: 570, area: 'garden',
  turnIdx: 0, roundNo: 1, result: null, turnT: 0, fade: 0, banner: null, carOut: 0, carV: 0,
};
const TURN_LIMIT = 90;
