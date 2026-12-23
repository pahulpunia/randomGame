/* {{TITLE_TEXT}}: started from libs/tools/newgame.mjs. This file is the whole game, so change anything.
   It runs on libs/game2d (libs/game2d/README.md lists everything it has): the screen, a fixed 60 Hz loop, controls
   for keys, gamepads and touch, drawing, effects, sound, the 3-2-1 countdown and the pause menu.
   Build:  node libs/tools/build.mjs "{{NAME}}"        Test:  node "{{NAME}}/test.mjs"                          */
'use strict';
const { math, touch, sound } = Game2D;
const asset = p => (window.ASSETS && window.ASSETS[p]) || p;   // files: Game2D.loadImage(asset('art/hero.png')); the build embeds them
const TITLE = {{TITLE_JS}};
const PLAYERS = {{PLAYERS}};          // 1, or 2 sharing one screen (on a phone, the two halves face each other)
const ROUND = 30;                     // seconds in a round
const COLORS = ['#4cc9f0', '#ff5d73'];
const BEST = {{ID_JS}} + ':best';     // localStorage key for the best score

const g = Game2D.create({
  width: 360, height: 360, background: '#1b1530',      // a square design: phones (either way up) and computers all fit
  pause: { items: [{ label: 'Quit to the title', action: () => { g.resume(); g.scenes.go('title', null, { fade: 0.3 }); } }] },
  inspect: () => ({ scores: play.scores.slice(), left: Math.round(play.left * 10) / 10, stars: play.stars.length }),   // for tests
});
const d = g.draw;
const store = { get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

// A player's controls: their half of a touch screen, a set of keys or a gamepad, whichever they use.
// sx is the direction on screen: for player 2 on a phone, pushing to THEIR right moves things to the screen's left.
function stickX(i) {
  const keys = PLAYERS === 1 ? 'keyboard' : i === 0 ? 'arrows' : 'wasd';
  return g.controller('touch:p' + (i + 1)).sx || g.controller(keys).sx || g.controller('pad' + i).sx;
}
const startPressed = () => g.input.nav.confirm || g.input.taps.length > 0 || g.controller('pad0').pressed('a') || g.controller('pad1').pressed('a');

function background(t) {
  const v = g.view;
  d.rect(v.x, v.y, v.w, v.h, { fill: d.linear(0, v.y, 0, v.y + v.h, '#2a1f55', '#14102a'), stroke: null });
  const r = Game2D.rng(5);
  for (let i = 0; i < 70; i++) {
    const x = v.x + r() * v.w, y = v.y + r() * v.h, s = r() * 1.4 + 0.4;
    d.circle(x, y, s, { fill: `rgba(255,255,255,${0.25 + 0.35 * Math.abs(Math.sin(t * (0.5 + r()) + i))})`, stroke: null });
  }
}

/* ---------------- title ---------------- */
const title = {
  pausable: false,
  enter() { g.setOrientation(null); this.t = 0; this.best = store.get(BEST, 0); },
  update(dt) {
    this.t += dt;
    if (startPressed()) { sound.play('select'); g.scenes.go('play', null, { fade: 0.3 }); }
    if (g.input.pressed('KeyM')) sound.toggle();
  },
  render() {
    const v = g.view, cx = v.x + v.w / 2;
    background(this.t);
    d.star(cx, v.y + v.h * 0.22, 34, '#ffd84d', 5, 0.45, this.t * 0.8);
    d.text(TITLE, cx, v.y + v.h * 0.36 + Math.sin(this.t * 2) * 5, { size: 44, color: '#ffd84d', shadow: '#c2410c', shadowY: 5, strokeWidth: 8, maxWidth: Math.min(v.w, 560) - 40 });
    d.text('Catch the falling stars. Gold ones are worth 3.', cx, v.y + v.h * 0.45, { size: 15, color: '#d9d0ff', stroke: false, weight: 700, maxWidth: v.w - 40 });
    const touchy = g.input.touchSeen;
    d.text(touchy ? 'Tap to start' : 'Press Enter or Space', cx, v.y + v.h * 0.6, { size: 22, alpha: 0.65 + 0.35 * Math.sin(this.t * 4) });
    const how = touchy ? (PLAYERS === 2 ? 'Lay the phone flat between you: each slides a finger on their own half' : 'Slide your finger to move')
      : (PLAYERS === 2 ? 'Player 1: ← →     Player 2: A D     (or two gamepads)' : 'Move with ← → or A D (or a gamepad)');
    d.text(how, cx, v.y + v.h * 0.68, { size: 13, stroke: false, color: '#b8acf0', weight: 700, maxWidth: v.w - 30 });
    if (this.best) d.text('Best: ' + this.best, cx, v.y + v.h * 0.76, { size: 16, color: '#ffd84d', strokeWidth: 3 });
  },
};

/* ---------------- play ---------------- */
const play = {
  scores: [0, 0], left: ROUND, stars: [],
  enter() {
    if (PLAYERS === 2) g.setOrientation('portrait');
    const controls = touch.layouts.slider();
    g.input.setZones(PLAYERS === 2 ? touch.faceToFace({ colors: COLORS, controls, tint: true }) : touch.single({ colors: COLORS, controls }));
    this.scores = [0, 0]; this.left = ROUND; this.stars = []; this.spawnT = 0.3; this.running = false;
    this.baskets = [];
    for (let i = 0; i < PLAYERS; i++) this.baskets.push({ x: 0.5, w: 82, squash: { v: 1, vel: 0 } });
    g.countdown().then(ok => { if (ok) this.running = true; });
  },
  exit() { g.setOrientation(null); },
  // each player's basket slides along a line near their own edge: player 1 at the bottom, player 2 at the top
  lane(i) { const v = g.view, k = Math.min(150, v.h * 0.24); return i === 0 ? v.y + v.h - g.safe.bottom - k : v.y + g.safe.top + k; },
  bx(i) { const v = g.view; return v.x + 50 + this.baskets[i].x * (v.w - 100); },
  update(dt) {
    for (let i = 0; i < PLAYERS; i++) {
      const b = this.baskets[i];
      b.x = math.clamp(b.x + stickX(i) * 1.5 * dt, 0, 1);
      math.spring(b.squash, 1, 320, 12, dt);
    }
    if (!this.running) return;
    this.left -= dt;
    if (this.left <= 0) { this.finish(); return; }
    if ((this.spawnT -= dt) <= 0) { this.spawnT = math.lerp(0.8, 0.4, 1 - this.left / ROUND) / (PLAYERS === 2 ? 1.6 : 1); this.spawn(); }
    const v = g.view;
    for (const s of this.stars) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.spin * dt;
      if (s.x < v.x + 14 || s.x > v.x + v.w - 14) { s.vx = -s.vx; s.x = math.clamp(s.x, v.x + 14, v.x + v.w - 14); }
      const b = this.baskets[s.to], dy = s.y - this.lane(s.to);
      if (Math.abs(dy) < 14 && Math.abs(s.x - this.bx(s.to)) < b.w / 2 + 8) this.catch(s);
    }
    this.stars = this.stars.filter(s => !s.done && s.y > v.y - 40 && s.y < v.y + v.h + 40);
  },
  spawn() {
    const v = g.view, k = 1 - this.left / ROUND, to = PLAYERS === 2 ? (g.rand() < 0.5 ? 0 : 1) : 0, gold = g.rand() < 0.12;
    const speed = math.lerp(150, 290, k) * (gold ? 1.25 : 1);
    this.stars.push({ x: v.x + v.w * (0.15 + g.rand() * 0.7), y: PLAYERS === 2 ? v.y + v.h / 2 : v.y - 20, vx: (g.rand() - 0.5) * 150,
      vy: to === 0 ? speed : -speed, rot: g.rand() * 6, spin: (g.rand() - 0.5) * 5, gold, to });
  },
  catch(s) {
    const i = s.to, pts = s.gold ? 3 : 1;
    s.done = true; this.scores[i] += pts; this.baskets[i].squash.v = 0.7;
    sound.play(s.gold ? 'coin' : 'pop');
    g.fx.emit(s.gold ? 'stars' : 'sparks', s.x, s.y, { count: s.gold ? 14 : 8 });
    g.fx.emit({ count: 1, shape: 'text', text: '+' + pts, textSize: 22, colors: [s.gold ? '#ffd84d' : COLORS[i]], outline: true, speed: [50, 50], angle: i === 0 ? -Math.PI / 2 : Math.PI / 2, spread: 0, life: [0.7, 0.7], fade: true }, s.x, s.y);
    if (s.gold) { g.flash('#ffd84d', 0.15, 0.25); g.shake(0.2); }
    g.controller('pad' + i).rumble(40);
  },
  finish() {
    this.running = false;
    sound.play('win');
    g.scenes.go('results', { scores: this.scores.slice() }, { fade: 0.4, keepZones: true });   // keep the halves: results face each player
  },
  render(ctx) {
    const v = g.view;
    background(g.time);
    g.camera.draw(ctx, () => {
      for (let i = 0; i < PLAYERS; i++) {
        const y = this.lane(i), x = this.bx(i), b = this.baskets[i], flip = i === 1 ? -1 : 1;
        d.line(v.x + 30, y + 10 * flip, v.x + v.w - 30, y + 10 * flip, 'rgba(255,255,255,0.1)', 2);
        d.with({ x, y, sx: (2 - b.squash.v), sy: b.squash.v * flip }, () => {
          d.rrect(-b.w / 2, -4, b.w, 22, [3, 3, 14, 14], COLORS[i]);
          d.rrect(-b.w / 2 - 4, -8, b.w + 8, 8, 4, Game2D.color.shade(COLORS[i], 0.35));
        });
      }
      for (const s of this.stars) {
        if (s.gold) d.glow(s.x, s.y, 26, 'rgba(255,216,77,0.45)');
        d.star(s.x, s.y, s.gold ? 13 : 10, s.gold ? '#ffd84d' : '#ffffff', 5, 0.45, s.rot);
      }
      g.fx.draw(ctx);
    });
    // time left: a bar across the middle (2 players) or the top
    const k = Math.max(0, this.left / ROUND), barY = PLAYERS === 2 ? v.y + v.h / 2 : v.y + g.safe.top + 16, bw = Math.min(v.w - 60, 300);
    d.rrect(v.x + (v.w - bw) / 2, barY - 4, bw, 8, 4, { fill: 'rgba(255,255,255,0.15)', stroke: null });
    d.rrect(v.x + (v.w - bw) / 2, barY - 4, bw * k, 8, 4, { fill: k < 0.2 ? '#ff5d73' : '#ffd84d', stroke: null });
    // each player's score, facing them when the phone is shared face to face
    for (let i = 0; i < PLAYERS; i++) {
      const text = (w, h) => d.text(String(this.scores[i]), w / 2, PLAYERS === 2 ? h * 0.3 : h * 0.1, { size: 40, color: COLORS[i], strokeWidth: 6 });
      const z = g.input.zone('p' + (i + 1));
      if (z && g.input.zonesVisible()) z.draw(ctx, text);
      else { ctx.save(); ctx.translate(v.x, i === 0 ? (PLAYERS === 2 ? v.y + v.h / 2 : v.y + 20) : v.y + 10); text(v.w, PLAYERS === 2 ? v.h / 2 : v.h); ctx.restore(); }
    }
  },
};

/* ---------------- results ---------------- */
const results = {
  pausable: false,
  enter(data) {
    this.scores = data.scores; this.t = 0;
    const top = Math.max(...this.scores.slice(0, PLAYERS));
    this.best = store.get(BEST, 0);
    this.newBest = top > this.best;
    if (this.newBest) { this.best = top; store.set(BEST, top); }
    const v = g.view;
    g.fx.emit('confetti', v.x + v.w / 2, v.y + v.h * 0.45, { count: 70 });
    for (const z of g.input.zones) for (const c of z.controls) c.hidden = true;   // no sliders here; taps still count
  },
  update(dt) {
    this.t += dt;
    if (this.t > 0.8 && startPressed()) { sound.play('select'); g.scenes.go('play', null, { fade: 0.3 }); }
    if (g.input.pressed('Escape') || g.input.pressed('Backspace')) g.scenes.go('title', null, { fade: 0.3 });
  },
  render(ctx) {
    const v = g.view, cx = v.x + v.w / 2, [a, b] = this.scores;
    background(this.t);
    if (PLAYERS === 2 && g.input.zonesVisible()) {          // a phone between two players: each half faces its player
      for (let i = 0; i < 2; i++) g.input.zone('p' + (i + 1)).draw(ctx, (w, h) => {
        const mine = this.scores[i], theirs = this.scores[1 - i];
        d.text(mine === theirs ? "It's a draw!" : mine > theirs ? 'You win!' : 'So close!', w / 2, h * 0.3, { size: 34, color: mine > theirs ? '#ffd84d' : '#ffffff', shadow: true });
        d.text(mine + '  –  ' + theirs, w / 2, h * 0.5, { size: 26, color: COLORS[i] });
        if (this.t > 0.8) d.text('Tap to play again', w / 2, h * 0.72, { size: 16, alpha: 0.65 + 0.35 * Math.sin(this.t * 4) });
      });
      g.fx.draw(ctx);
      return;
    }
    d.text("Time's up!", cx, v.y + v.h * 0.22, { size: 40, color: '#ffd84d', shadow: '#c2410c', shadowY: 4, strokeWidth: 7 });
    if (PLAYERS === 1) d.text('You caught ' + a, cx, v.y + v.h * 0.36, { size: 28 });
    else {
      d.text(a === b ? "It's a draw!" : 'Player ' + (a > b ? 1 : 2) + ' wins!', cx, v.y + v.h * 0.34, { size: 30, color: a === b ? '#ffffff' : COLORS[a > b ? 0 : 1] });
      d.text(a + '  –  ' + b, cx, v.y + v.h * 0.42, { size: 26 });
    }
    d.text(this.newBest ? 'New best: ' + this.best + '!' : 'Best: ' + this.best, cx, v.y + v.h * 0.52, { size: 18, color: this.newBest ? '#ffd84d' : '#d9d0ff', strokeWidth: 3 });
    if (this.t > 0.8) d.text(g.input.touchSeen ? 'Tap to play again' : 'Enter to play again, Esc for the title', cx, v.y + v.h * 0.66, { size: 17, alpha: 0.65 + 0.35 * Math.sin(this.t * 4), maxWidth: v.w - 30 });
    g.fx.draw(ctx);
  },
};

g.scenes.add({ title, play, results });
window.game = { g, title, play, results };   // for tests and the console
g.scenes.go(new URLSearchParams(location.search).get('scene') || 'title');
