#!/usr/bin/env node
// Tests for libs/game2d:  node libs/game2d/test.mjs   (about a minute; exits 1 if anything fails)
//  1. the maths, tweens, timers, particles and physics in Node
//  2. demo.html in headless Chrome: every scene steps and draws without a page error, keyboard + pause menu,
//     a fake gamepad joining, and the face-to-face scene on a phone: real taps on both touch zones, both
//     players' sliders held at once (the top one is turned around), the pause button, the "turn your phone" screen
//  3. inlining: the file pasted into a build after other code, and loaded twice
//  4. the real games: injected into Puzzle Hub (confetti overlay, an embedded game that cleans up after itself)
//     and into Chore Chaos, without breaking them
//  5. record.mjs makes a 640x360 clip
// Pass --quick to skip 4 and 5.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../tools/pw.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const quick = process.argv.includes('--quick');
let fails = 0, count = 0;
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
const section = s => console.log('\n' + s);

/* ---------------------------------------------------------------- 1. Node ---- */
section('1. maths, fx and physics (Node)');
const G = createRequire(import.meta.url)('./game2d.js');
{
  for (const [k, f] of Object.entries(G.ease)) if (Math.abs(f(0)) > 1e-9 || Math.abs(f(1) - 1) > 1e-9) ok(false, 'ease ' + k + ' starts at 0 and ends at 1');
  ok(true, Object.keys(G.ease).length + ' easing functions start at 0 and end at 1');
  const r1 = G.rng(1);
  ok(r1() === 0.6270739405881613, 'rng(1) gives the same first number as always (seeded games and recordings depend on it)', r1());
  const a = G.rng('daily-2026-12-23'), b = G.rng('daily-2026-12-23');
  ok([0, 1, 2, 3, 4].every(() => a() === b()), 'string seeds are deterministic');
  const r = G.rng(7), ints = Array.from({ length: 2000 }, () => r.int(1, 6));
  ok(Math.min(...ints) === 1 && Math.max(...ints) === 6, 'rng.int is inclusive');
  ok(G.math.wrap(-30, 0, 360) === 330 && Math.abs(G.math.angleDiff(0.1, Math.PI * 2 - 0.1) + 0.2) < 1e-9, 'wrap and angleDiff');
  ok(G.color.mix('#ff0000', '#0000ff', 0.5) === 'rgb(128,0,128)' && G.color.alpha('#ffffff', 0.5) === 'rgba(255,255,255,0.5)', 'colour helpers');

  const fx = new G.Fx(1), o = { x: 0 }, log = [];
  fx.tween(o, { x: 10 }, 1, { ease: 'linear', onDone: () => log.push('tween@' + fx.time.toFixed(4)) });
  fx.after(0.5, () => log.push('after@' + fx.time.toFixed(4)));
  fx.sequence().wait(0.25).call(() => log.push('seq@' + fx.time.toFixed(4))).tween(o, { y: 5 }, 0.5).call(() => log.push('seqEnd@' + fx.time.toFixed(4)));
  for (let i = 0; i < 61; i++) fx.update(1 / 60);
  ok(JSON.stringify(log) === JSON.stringify(['seq@0.2500', 'after@0.5000', 'seqEnd@0.7500', 'tween@1.0000']), 'tweens, timers and sequences land on exact steps', log);
  let n = 0;
  fx.every(0.1, () => n++, 3);
  for (let i = 0; i < 60; i++) fx.update(1 / 60);
  ok(n === 3, 'every(…, 3) fires 3 times', n);
  const q = { v: 0 };
  fx.tween(q, { v: 1 }, 0.5, { ease: 'linear', yoyo: true, repeat: 1 });
  for (let i = 0; i < 30; i++) fx.update(1 / 60);
  const top = q.v;
  for (let i = 0; i < 30; i++) fx.update(1 / 60);
  ok(Math.abs(top - 1) < 1e-9 && Math.abs(q.v) < 1e-9, 'yoyo goes there and back', [top, q.v]);
  const z = { a: 0 };
  fx.tween(z, { a: 10 }, 1); const t2 = fx.tween(z, { a: -10 }, 1);
  for (let i = 0; i < 60; i++) fx.update(1 / 60);
  ok(Math.abs(z.a + 10) < 1e-9 && t2.done, 'a newer tween of the same property wins');
  for (const p of Object.keys(G.particles)) fx.emit(p, 0, 0);
  ok(fx.particles > 50, 'every particle preset emits', fx.particles);
  for (let i = 0; i < 300; i++) fx.update(1 / 60);
  ok(fx.particles === 0 && !fx.busy, 'particles die and the fx goes idle');

  const P = G.physics;
  ok(JSON.stringify(P.rectPush({ x: 0, y: 0, w: 10, h: 10 }, { x: 8, y: 2, w: 10, h: 10 })) === '{"x":-2,"y":0}', 'rectPush');
  const cr = P.circleRect({ x: 5, y: -3, r: 5 }, { x: 0, y: 0, w: 10, h: 10 });
  ok(cr && Math.abs(cr.y + 2) < 1e-9 && cr.ny === -1, 'circleRect', cr);
  const hit = P.raycast(0, 0, 3, 0, 100, [{ x: 20, y: -5, w: 5, h: 10 }, { x: 12, y: 0, r: 2 }, { x1: 30, y1: -1, x2: 30, y2: 1 }]);
  ok(hit && Math.abs(hit.t - 10) < 1e-9 && hit.nx === -1, 'raycast finds the nearest of rect, circle and segment', hit);
  ok(P.segSeg(0, 0, 10, 10, 0, 10, 10, 0).x === 5 && P.segSeg(0, 0, 1, 1, 5, 0, 6, 0) === null, 'segment crossing');

  const w = new G.World({ gravity: 1800 });
  w.solid(0, 100, 300, 20);
  const box = w.add({ x: 50, y: 0, w: 20, h: 40 }), ball = w.add({ x: 150, y: 0, r: 10, bounce: 0.5 });
  for (let i = 0; i < 300; i++) w.step(1 / 60);
  ok(box.onGround && Math.abs(box.bottom - 100) < 1e-6 && ball.onGround && Math.abs(ball.y - 90) < 0.5 && ball.vy === 0, 'a box lands and a ball bounces to rest', [box.bottom, ball.y, ball.vy]);
  const w2 = new G.World({ gravity: 1800 });
  w2.solid(0, 100, 300, 20); const lo = w2.add({ x: 50, y: 70, w: 20, h: 20 }), hi = w2.add({ x: 50, y: 20, w: 20, h: 20 });
  for (let i = 0; i < 120; i++) w2.step(1 / 60);
  ok(Math.abs(lo.bottom - 100) < 0.5 && Math.abs(hi.bottom - lo.top) < 1, 'bodies stack', [lo.bottom, hi.bottom, lo.top]);
  const w3 = new G.World({ gravity: 1800 });
  w3.solid(0, 50, 100, 10, { oneWay: true });
  const jumper = w3.add({ x: 50, y: 120, w: 10, h: 10, vy: -900 });
  let wentThrough = false;
  for (let i = 0; i < 90; i++) { w3.step(1 / 60); if (jumper.y < 40) wentThrough = true; }
  ok(wentThrough && jumper.onGround && Math.abs(jumper.bottom - 50) < 1e-6, 'one-way ledge: jump up through it, land on it', jumper.bottom);
  jumper.dropThrough = 0.25;
  for (let i = 0; i < 30; i++) w3.step(1 / 60);
  ok(jumper.y > 60, 'dropThrough falls through a one-way ledge', jumper.y);
  const w4 = new G.World({ gravity: 0 });
  w4.solid(100, 0, 4, 100); const bullet = w4.add({ x: 0, y: 50, w: 8, h: 8, vx: 9000, maxSpeed: 1e5 });
  w4.step(1 / 60);
  ok(bullet.x < 100, 'fast bodies do not tunnel through thin walls', bullet.x);

  const v = new G.Verlet({ gravity: 1800 });
  const rope = v.rope(0, 0, 100, 0, 10);
  for (let i = 0; i < 900; i++) v.step(1 / 60);
  const end = rope.points[10];
  ok(Math.abs(end.x) < 5 && end.y > 95 && end.y < 106, 'a rope swings down and hangs', [end.x, end.y]);
  const v2 = new G.Verlet({ gravity: 1800, floor: 300 }), guy = v2.ragdoll(100, 300);
  for (let i = 0; i < 60; i++) { guy.pose(G.humanPose(100, 300)); v2.step(1 / 60); }
  ok(Math.abs(guy.p.head.y - 224) < 4 && Math.abs(guy.p.pelvis.x - 100) < 1e-6, 'a posed ragdoll stands', guy.p.head.y);
  guy.knock(600, -500, 200);
  for (let i = 0; i < 300; i++) v2.step(1 / 60);
  const ys = guy.points.map(p => p.y), sp = Math.max(...guy.points.map(p => Math.hypot(p.x - p.ox, p.y - p.oy)));
  ok(Math.max(...ys) <= 300 + 1e-6 && Math.min(...ys) > 260 && sp < 0.2 && guy.center.x > 200, 'a knocked ragdoll flies, lands flat and comes to rest', [Math.min(...ys), sp, guy.center.x]);
  guy.getUp();
  for (let i = 0; i < 90; i++) { guy.pose(G.humanPose(guy.p.pelvis.x, 300)); v2.step(1 / 60); }
  ok(guy.p.head.y < 240, 'getUp blends back into the pose', guy.p.head.y);
}

/* ----------------------------------------------------------- 2. the demo ---- */
const browser = await launch();
const NOISY = /AudioContext|play\(\) failed|autoplay/i;
const real = errs => errs.filter(e => !NOISY.test(e));
async function openDemo(view, query = '', init) {
  const p = await newPage(browser, view, { init: init ? [init] : [] });
  await p.page.goto(await pageUrl('libs/game2d/demo.html?g2d-manual' + query));
  await p.page.waitForFunction(() => window.demo && window.Game2D);
  p.ev = (fn, arg) => p.page.evaluate(fn, arg);
  p.step = n => p.page.evaluate(n => Game2D.debug.step(n), n);
  p.state = () => p.page.evaluate(() => Game2D.debug.state());
  // how many different colours a 24x24 grid of samples has: a blank or broken canvas has 1-2
  p.colours = () => p.page.evaluate(() => { const c = Game2D.debug.game.canvas, x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) { const k = ((Math.floor((j + 0.5) / 24 * c.height) * c.width) + Math.floor((i + 0.5) / 24 * c.width)) * 4; s.add(d[k] >> 3 | (d[k + 1] >> 3) << 5 | (d[k + 2] >> 3) << 10); } return s.size; });
  return p;
}
const shots = '/tmp/game2d-test';
fs.mkdirSync(shots, { recursive: true });
try {
  section('2a. demo on a desktop (1280x800): every scene, keyboard, pause menu, a gamepad');
  // a fake gamepad the page can read through navigator.getGamepads()
  const fakePad = () => {
    const mk = () => ({ id: 'Test pad (standard)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
    window.__pad = null; window.__mkPad = mk;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad, null, null, null], configurable: true });
  };
  const D = await openDemo('desktop', '', fakePad);
  ok((await D.ev(() => Game2D.version)) === '1.0.0', 'Game2D ' + (await D.ev(() => Game2D.version)) + ' loaded, manual mode', await D.ev(() => Game2D.debug.game.manual));
  for (const s of ['menu', 'duel', 'party', 'art', 'lab', 'inputs']) {
    await D.ev(n => demo.go(n), s);
    const f0 = (await D.state()).frame;
    await D.step(150);
    const st = await D.state(), cols = await D.colours();
    ok(st.scene === s && st.frame === f0 + 150 && cols > 12, `scene ${s}: 150 steps, drawn (${cols} colours in a 24x24 sample)`, { scene: st.scene, frame: st.frame, f0, cols });
    fs.writeFileSync(`${shots}/desktop-${s}.png`, Buffer.from((await D.ev(() => Game2D.debug.shot())).split(',')[1], 'base64'));
  }
  // keyboard: the menu moves with arrows and opens with Enter (real key events, read on the next step)
  await D.ev(() => demo.go('menu'));
  await D.page.keyboard.press('ArrowDown'); await D.step(1);
  await D.page.keyboard.press('ArrowDown'); await D.step(1);
  ok((await D.ev(() => demo.inspect().sel)) === 2, 'arrow keys move the menu selection');
  await D.page.keyboard.press('Enter'); await D.step(40);
  ok((await D.state()).scene === 'art', 'Enter opens the selected scene (with a fade)', (await D.state()).scene);
  // pause menu: Esc pauses (steps stop advancing the game), Enter on "Resume" resumes
  await D.ev(() => { demo.go('party'); demo.scenes.party.calm = true; });
  await D.page.keyboard.press('Escape');
  let st = await D.state();
  ok(st.paused && st.pauseMenu && st.pauseMenu.length === 3, 'Esc opens the pause menu (Resume, Back to the menu, Sound)', st.pauseMenu);
  const fr = st.frame; await D.step(30);
  ok((await D.state()).frame === fr, 'nothing moves while paused');
  await D.page.keyboard.press('ArrowDown'); await D.step(1);
  st = await D.state();
  ok(st.pauseMenu[1].selected, 'arrow keys move through the pause menu');
  await D.page.keyboard.press('ArrowUp'); await D.step(1); await D.page.keyboard.press('Enter'); await D.step(1);
  ok(!(await D.state()).paused, 'Enter on Resume resumes');
  // controllers: holding D moves seat 1 (W A S D) right; a held key stays "down" across steps but "pressed" only once
  const x0 = (await D.ev(() => demo.inspect().players[0].x));
  await D.page.keyboard.down('KeyD'); await D.step(30);
  const held = await D.ev(() => ({ x: demo.inspect().players[0].x, down: demo.g.controller('wasd').down('right'), pressed: demo.g.controller('wasd').pressed('right') }));
  await D.page.keyboard.up('KeyD'); await D.step(2);
  ok(held.x > x0 + 40 && held.down && !held.pressed && !(await D.ev(() => demo.g.controller('wasd').down('right'))), 'holding D walks seat 1 right (down while held, pressed once)', { x0, held });
  // a gamepad pressing A takes over a CPU seat
  await D.ev(() => { window.__pad = window.__mkPad(); }); await D.step(2);
  await D.ev(() => { window.__pad.buttons[0] = { pressed: true, value: 1 }; }); await D.step(2);
  await D.ev(() => { window.__pad.buttons[0] = { pressed: false, value: 0 }; }); await D.step(2);
  const seats = await D.ev(() => demo.inspect().players.map(p => p.scheme));
  ok(seats.includes('pad0'), 'pressing A on a gamepad joins the party in a CPU seat', seats);
  await D.ev(() => { window.__pad.axes[0] = 1; }); await D.step(30);
  const padSeat = seats.indexOf('pad0'), px = await D.ev(i => demo.g.controller('pad0').x, padSeat);
  ok(px > 0.9, "the gamepad's stick drives its controller", px);
  await D.ev(() => { window.__pad.buttons[9] = { pressed: true, value: 1 }; }); await D.step(1);
  ok((await D.state()).paused, "the gamepad's Start button pauses");
  await D.ev(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; window.__pad.axes[0] = 0; }); await D.step(1);
  await D.ev(() => { window.__pad.buttons[0] = { pressed: true, value: 1 }; }); await D.step(1);
  ok(!(await D.state()).paused, "and its A button picks Resume");
  // sound: the key presses above count as a user gesture, so the AudioContext is running; every preset plays
  const snd = await D.ev(() => { const s = Game2D.sound, names = Object.keys(s.presets); const played = names.filter(n => s.play(n, { force: true })); s.tone(440, 0.1, { to: 880, pan: -0.5, vibrato: { rate: 5 } }); s.noise(0.1, { filter: 'lowpass', to: 200 }); s.notes(['C5', null, ['E5', 0.2]]); return { ready: s.ready, state: s.ctx && s.ctx.state, played: played.length, of: names.length }; });
  ok(snd.ready && snd.played === snd.of, `sound unlocks on the first key press and all ${snd.of} presets play`, snd);
  const muted = await D.ev(() => { const s = Game2D.sound; s.muted = true; const r = { blocked: !s.play('hit', { force: true }), saved: localStorage.getItem('game2d:muted') }; s.muted = false; return r; });
  ok(muted.blocked && muted.saved === '1', 'muting stops sounds and is remembered in localStorage', muted);
  ok(real(D.errors).length === 0, 'no page errors on the desktop', real(D.errors));

  section('2b. face to face on a phone (390x844 portrait, touch): both halves, the top one turned around');
  const M = await openDemo('mobile', '&scene=duel');
  st = await M.state();
  const p1 = st.zones.find(z => z.id === 'p1'), p2 = st.zones.find(z => z.id === 'p2');
  ok(st.zones.length === 2 && p1.rotate === 0 && p2.rotate === 180, 'two touch zones: p1 at the bottom (0°), p2 at the top (180°)', st.zones.map(z => [z.id, z.rotate]));
  const a1 = p1.controls.find(c => c.id === 'a'), a2 = p2.controls.find(c => c.id === 'a'), s1 = p1.controls.find(c => c.type === 'stick'), s2 = p2.controls.find(c => c.type === 'stick');
  ok(a1.clientX > 195 && a1.clientY > 422 && a2.clientX < 195 && a2.clientY < 422, "each player's ⚡ button is at their own bottom-right: p2's is at the screen's top-left", { a1: [a1.clientX, a1.clientY], a2: [a2.clientX, a2.clientY] });
  ok(s1.clientX < 195 && s2.clientX > 195, 'and their sliders at their bottom-left');
  await M.step(200);
  ok((await M.ev(() => demo.inspect().ball.live)) && !(await M.state()).counting, 'the countdown finishes and the ball is served');
  // real finger taps (Playwright touch events) on each player's button
  await M.page.touchscreen.tap(a1.clientX, a1.clientY); await M.step(2);
  await M.page.touchscreen.tap(a2.clientX, a2.clientY); await M.step(2);
  const sm = await M.ev(() => demo.inspect().smashes);
  st = await M.state();
  ok(sm[0] === 1 && sm[1] === 1, 'a tap on each half fires that player\'s smash, once each', sm);
  ok(st.zones[0].controls.find(c => c.id === 'a').presses === 1 && st.zones[1].controls.find(c => c.id === 'a').presses === 1, 'each button counted exactly one press');
  // both sliders held at the same time (two fingers), each pushed to ITS player's right
  const before = await M.ev(() => demo.inspect().paddles);
  await M.ev(() => { Game2D.debug.press('p1', 'stick', 40, 0); Game2D.debug.press('p2', 'stick', 40, 0); });
  await M.step(20);
  const during = await M.ev(() => ({ paddles: demo.inspect().paddles, c1: demo.g.controller('touch:p1'), c2: demo.g.controller('touch:p2'), pointers: Game2D.debug.state().pointers.length }));
  await M.ev(() => { Game2D.debug.release('p1', 'stick'); Game2D.debug.release('p2', 'stick'); }); await M.step(2);
  ok(during.pointers === 2, 'two fingers down at once');
  ok(during.c1.x > 0.5 && during.c2.x > 0.5, "both players push their stick to their own right (controller x > 0 for both)", [during.c1.x, during.c2.x]);
  ok(during.c1.sx > 0.5 && during.c2.sx < -0.5, 'in screen terms p1 pushes right and p2 (turned around) pushes left', [during.c1.sx, during.c2.sx]);
  ok(during.paddles[0] > before[0] + 30 && during.paddles[1] < before[1] - 30, "so p1's paddle moves screen-right and p2's screen-left", { before, after: during.paddles });
  ok((await M.ev(() => Game2D.debug.state().pointers.length)) === 0 && !(await M.ev(() => demo.g.controller('touch:p2').down('a'))), 'fingers lifted: nothing stays held');
  // the pause button (touch screens) and tapping Resume
  st = await M.state();
  ok(st.pauseButton.visible, 'touch screens get an on-screen pause button');
  await M.page.touchscreen.tap(st.pauseButton.clientX, st.pauseButton.clientY); await M.step(1);
  st = await M.state();
  ok(st.paused && st.pauseMenu, 'tapping it pauses');
  fs.writeFileSync(`${shots}/phone-duel-paused.png`, await M.page.screenshot());
  await M.page.touchscreen.tap(st.pauseMenu[0].clientX, st.pauseMenu[0].clientY); await M.step(1);
  ok(!(await M.state()).paused, 'tapping Resume resumes');
  await M.step(30);
  fs.writeFileSync(`${shots}/phone-duel.png`, await M.page.screenshot());
  // countdown drawn for each player: draw a frame mid-count and check both halves have the yellow numbers
  await M.ev(() => { demo.g.countdown(); }); await M.step(10);      // (don't return it: a countdown is "thenable" and would be awaited)
  const yellow = await M.ev(() => { const c = Game2D.debug.game.canvas, x = c.getContext('2d'); const count = (y0, y1) => { const d = x.getImageData(0, Math.floor(c.height * y0), c.width, Math.floor(c.height * (y1 - y0))).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 190 && d[i + 2] < 120) n++; return n; }; return [count(0.15, 0.4), count(0.6, 0.85)]; });
  ok(yellow[0] > 500 && yellow[1] > 500, 'the 3-2-1 countdown shows in both halves', yellow);
  fs.writeFileSync(`${shots}/phone-duel-countdown.png`, await M.page.screenshot());
  // "turn your phone": the party scene wants landscape
  await M.ev(() => { demo.go('party'); demo.scenes.party.calm = true; }); await M.step(2);
  st = await M.state();
  const rot = await M.ev(() => { const el = document.querySelector('.game2d-rotate'); return el && getComputedStyle(el).display; });
  ok(st.rotateNeeded && rot === 'flex', 'a landscape scene on a phone held upright shows "turn your phone"', { need: st.rotateNeeded, rot });
  const fA = st.frame; await M.step(10);
  ok((await M.state()).frame === fA, 'and waits until the phone is turned');
  await M.page.setViewportSize({ width: 844, height: 390 }); await M.page.waitForTimeout(150); await M.step(2);
  st = await M.state(); for (let i = 0; i < 40 && st.rotateNeeded; i++) { await M.page.waitForTimeout(250); await M.step(2); st = await M.state(); }   // (a slow machine tells the page late)
  ok(!st.rotateNeeded && (await M.ev(() => getComputedStyle(document.querySelector('.game2d-rotate')).display)) === 'none', 'turning it hides the message');
  // party controls on touch: ▲ jumps, holding ▶ walks right
  await M.step(60);
  const pz = st.zones[0], up = pz.controls.find(c => c.action === 'up'), right = pz.controls.find(c => c.action === 'right');
  const y0 = await M.ev(() => demo.inspect().players[0].y);
  await M.page.touchscreen.tap(up.clientX, up.clientY); await M.step(12);
  const y1 = await M.ev(() => demo.inspect().players[0].y);
  ok(y1 < y0 - 40, 'tapping ▲ makes player 1 jump', [y0, y1]);
  await M.step(60);
  const xb = await M.ev(() => demo.inspect().players[0].x);
  await M.ev(() => Game2D.debug.press('p1', 'right')); await M.step(40); await M.ev(() => Game2D.debug.release('p1', 'right')); await M.step(2);
  const xa = await M.ev(() => demo.inspect().players[0].x);
  ok(xa > xb + 80, 'holding ▶ walks right', [xb, xa]);
  fs.writeFileSync(`${shots}/phone-party.png`, await M.page.screenshot());
  ok(real(M.errors).length === 0, 'no page errors on the phone', real(M.errors));

  // the debug overlay (fps, zones, pointers, safe area) draws without errors
  const DB = await openDemo('mobile', '&scene=duel&g2d-debug');
  await DB.ev(() => Game2D.debug.press('p2', 'a')); await DB.step(5); await DB.ev(() => Game2D.debug.release('p2', 'a'));
  ok((await DB.ev(() => demo.g.debug)) && real(DB.errors).length === 0, '?g2d-debug draws the debug overlay without errors', real(DB.errors));
  fs.writeFileSync(`${shots}/phone-duel-debug.png`, await DB.page.screenshot());

  section('2c. input tester: every touch layout');
  const I = await openDemo('tablet', '&scene=inputs');
  for (let k = 0; k < 5; k++) {
    st = await I.state();
    const lay = await I.ev(() => demo.inspect().layout);
    // press button A of every zone at once: each zone's controller, and only that one, sees it
    await I.ev(() => { for (const z of Game2D.debug.state().zones) Game2D.debug.press(z.id, 'a'); });
    await I.step(1);
    const res = await I.ev(() => Game2D.debug.state().zones.map(z => demo.g.controller('touch:' + z.id).down('a')));
    await I.ev(() => { for (const z of Game2D.debug.state().zones) Game2D.debug.release(z.id, 'a'); });
    await I.step(1);
    ok(res.length === st.zones.length && res.every(Boolean), `layout ${lay}: ${res.length} zones (${st.zones.map(z => z.rotate + '°').join(' ')}), each one's A reaches its own controller`, res);
    fs.writeFileSync(`${shots}/tablet-inputs-${lay}.png`, await I.page.screenshot());
    await I.page.keyboard.press('KeyZ'); await I.step(1);
  }
  ok(real(I.errors).length === 0, 'no page errors in the input tester', real(I.errors));

  section('3. pasted into a build after other code, and loaded twice');
  const src = fs.readFileSync(path.join(HERE, 'game2d.js'), 'utf8');
  const B = await newPage(browser, 'desktop');
  await B.page.goto(await pageUrl('libs/game2d/demo.html'));        // any page of the repo, for the origin
  await B.page.setContent(`<!DOCTYPE html><html><body><script>"use strict";\nconst clamp = 1, lerp = 2, G = {}\nlet x = (function(){ return 5 })()\n${src}\nwindow.first = Game2D;\n</script><script src="${await pageUrl('libs/game2d/game2d.js')}"></script>
    <script>window.result = { same: window.first === Game2D, clamp, lerp, v: Game2D.version }; const gm = Game2D.create({ width: 320, height: 180, manual: true }); gm.step(3); window.result.frame = gm.frame;</script></body></html>`);
  await B.page.waitForFunction(() => window.result);
  const res = await B.page.evaluate(() => window.result);
  ok(res.same && res.clamp === 1 && res.lerp === 2 && res.frame === 3, 'works inlined after code without a trailing semicolon, clashes with no names, a second copy is ignored', res);
  ok(real(B.errors).length === 0, 'no page errors', real(B.errors));

  if (!quick) {
    section('4. inside the real games');
    const PH = await newPage(browser, 'desktop');
    await PH.page.goto(await pageUrl('Puzzle Hub/index.html'));
    await PH.page.waitForTimeout(800);
    await PH.page.addScriptTag({ url: await pageUrl('libs/game2d/game2d.js') });
    const ph = await PH.page.evaluate(async () => {
      const out = {};
      const overflow = getComputedStyle(document.body).overflowY;
      const ov = Game2D.overlay();
      ov.confetti({ from: document.querySelector('#app') || document.body });
      await new Promise(r => setTimeout(r, 300));
      out.particles = ov.fx.particles; out.overlayRunning = ov.game.running && !ov.game._sleeping;
      out.clickThrough = getComputedStyle(ov.canvas).pointerEvents === 'none';
      out.pageScrolls = getComputedStyle(document.body).overflowY === overflow;
      // an embedded game inside a box of the page, like a canvas game inside one of Puzzle Hub's game screens
      const box = document.createElement('div'); box.style.cssText = 'width:300px;height:200px'; document.body.prepend(box);
      const gm = Game2D.create({ parent: box, width: 300, height: 200, background: '#123', render: (c, a, g) => g.draw.circle(150, 100, 40, '#fc0') });
      await new Promise(r => setTimeout(r, 200));
      out.embedded = { w: gm.canvas.getBoundingClientRect().width, h: gm.canvas.getBoundingClientRect().height, frame: gm.frame > 0 };
      const before = Game2D.instances.length;
      box.remove();
      await new Promise(r => setTimeout(r, 200));
      out.cleanedUp = gm.destroyed && Game2D.instances.length === before - 1;
      await new Promise(r => setTimeout(r, 3500));
      out.overlaySleeps = ov.fx.particles === 0 && ov.game._sleeping;
      return out;
    });
    ok(ph.particles > 40 && ph.overlayRunning && ph.clickThrough && ph.pageScrolls, 'Puzzle Hub: confetti overlay from an element, click-through, page still scrolls', ph);
    ok(ph.embedded.w === 300 && ph.embedded.h === 200 && ph.embedded.frame, 'Puzzle Hub: a game embedded in a 300x200 box fills it and runs', ph.embedded);
    ok(ph.cleanedUp, 'removing the box destroys the embedded game (no leaked loop or listeners)');
    ok(ph.overlaySleeps, 'the overlay stops its loop once the confetti has landed');
    ok(real(PH.errors).length === 0, 'no page errors in Puzzle Hub', real(PH.errors));

    const CC = await newPage(browser, 'desktop');
    await CC.page.goto(await pageUrl('Chore Chaos/index.html'));
    await CC.page.waitForTimeout(500);
    await CC.page.addScriptTag({ url: await pageUrl('libs/game2d/game2d.js') });
    const cc = await CC.page.evaluate(() => {
      const ov = Game2D.overlay(); ov.burst('stars', [0.5, 0.5]);
      window.Game.start({ slots: ['cpu', 'cpu', 'cpu', 'off'] });
      const mode = window.Game.run(3);
      const v = new Game2D.Verlet({ floor: 300 }), r = v.ragdoll(100, 300);
      for (let i = 0; i < 30; i++) { r.pose(Game2D.humanPose(100, 300)); v.step(1 / 60); }
      return { mode, game2d: Game2D.version, ragdoll: Math.round(r.p.head.y) };
    });
    ok(cc.game2d === '1.0.0' && typeof cc.mode === 'string' && cc.ragdoll < 240, 'Chore Chaos: still runs with Game2D on the page (CPU match ran 3 s), and Game2D ragdolls work beside it', cc);
    ok(real(CC.errors).length === 0, 'no page errors in Chore Chaos', real(CC.errors));

    section('5. record.mjs');
    const out = '/tmp/game2d-test/party.mp4';
    execFileSync('node', [path.join(HERE, 'record.mjs'), 'libs/game2d/demo.html?scene=party', '--seconds', '2', '--warmup', '30', '--out', out], { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=codec_name,width,height,pix_fmt,nb_read_frames,r_frame_rate', '-of', 'json', out]).toString();
    const sv = JSON.parse(probe).streams[0];
    ok(sv.codec_name === 'h264' && sv.width === 640 && sv.height === 360 && sv.pix_fmt === 'yuv420p' && +sv.nb_read_frames === 60 && sv.r_frame_rate === '30/1', 'a 2 s clip: 640x360 H.264, 60 frames at 30 fps', sv);
  }
} finally {
  await browser.close();
  await closeServer();
}
console.log(`\n${count - fails}/${count} passed. Screenshots in ${shots}/`);
process.exit(fails ? 1 : 0);
