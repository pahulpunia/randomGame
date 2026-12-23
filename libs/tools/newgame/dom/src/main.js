/* {{TITLE_TEXT}}: started from libs/tools/newgame.mjs as a page game (HTML buttons, no canvas). Change anything.
   From libs/game2d it uses only the parts a page needs: Game2D.sound (effects, no audio files), Game2D.overlay()
   (confetti and bursts over the page) and Game2D.rng (seeded random numbers).
   Build:  node libs/tools/build.mjs "{{NAME}}"        Test:  node "{{NAME}}/test.mjs"                          */
'use strict';
const { sound } = Game2D;
const asset = p => (window.ASSETS && window.ASSETS[p]) || p;   // files: <img src> works as is; in code use asset('art/x.png')
const ROUND = 20;
const BEST = {{ID_JS}} + ':best';
const $ = s => document.querySelector(s);
const board = $('#board'), scoreEl = $('#score'), timeEl = $('#time'), bestEl = $('#best'), msg = $('#msg'), startBtn = $('#start');
const fx = Game2D.overlay();
const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
const store = { get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

let state = 'ready', score = 0, left = ROUND, lit = -1, best = store.get(BEST, 0), rand = Game2D.rng();
const tiles = KEYS.map((k, i) => {
  const b = document.createElement('button');
  b.className = 'tile'; b.setAttribute('aria-label', 'Tile ' + (i + 1));
  b.addEventListener('pointerdown', e => { e.preventDefault(); tap(i); });
  board.appendChild(b);
  return b;
});

function light() {
  let n;
  do n = Math.floor(rand() * tiles.length); while (n === lit);
  lit = n;
  tiles.forEach((t, i) => t.classList.toggle('lit', i === lit));
}
function start() {
  state = 'play'; score = 0; left = ROUND; rand = Game2D.rng();
  startBtn.hidden = true; msg.textContent = 'Go!';
  sound.play('go'); light(); show();
}
function tap(i) {
  if (state !== 'play') return;
  if (i === lit) {
    score++;
    sound.play('pop');
    fx.burst('stars', tiles[i], { count: 6, speed: [80, 220] });
    light();
  } else {
    sound.play('error');
    left = Math.max(0, left - 1);
    tiles[i].classList.add('miss');
    setTimeout(() => tiles[i].classList.remove('miss'), 180);
  }
  show();
}
function end() {
  state = 'over'; lit = -1;
  tiles.forEach(t => t.classList.remove('lit'));
  const record = score > best;
  if (record) { best = score; store.set(BEST, best); }
  msg.textContent = score + (score === 1 ? ' tile' : ' tiles') + (record ? '. A new best!' : '. Best is ' + best + '.');
  startBtn.textContent = 'Play again'; startBtn.hidden = false;
  sound.play(record ? 'win' : 'lose');
  if (record) fx.confetti({ from: board });
  show();
}
function show() { scoreEl.textContent = score; timeEl.textContent = Math.ceil(left); bestEl.textContent = best; }
function advance(dt) { if (state !== 'play') return; left -= dt; if (left <= 0) { left = 0; end(); } timeEl.textContent = Math.ceil(left); }

startBtn.addEventListener('click', start);
addEventListener('keydown', e => {
  if (e.repeat) return;
  const i = KEYS.indexOf(e.code);
  if (i >= 0) tap(i);
  else if ((e.code === 'Enter' || e.code === 'Space') && state !== 'play') { e.preventDefault(); start(); }
  else if (e.code === 'KeyM') sound.toggle();
});
let prev = performance.now();
requestAnimationFrame(function frame(t) { advance(Math.min(0.25, (t - prev) / 1000)); prev = t; requestAnimationFrame(frame); });
show();
window.game = { start, tap, advance, state: () => ({ state, score, left, lit, best }) };   // for tests and the console
