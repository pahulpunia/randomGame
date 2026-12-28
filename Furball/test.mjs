#!/usr/bin/env node
// Tests for Furball:  node "Furball/test.mjs"
// 1. the fight without graphics, in Node: planes fly like planes, two sides of computer pilots shoot each other down, nobody turns into NaN
// 2. the page on a computer: every menu page, a team battle, being shot down and coming back, results, a duel, the cockpit, pause
// 3. the page on a phone: the thumb stick steers. Screenshots in /tmp/furball-test. It runs without a graphics card, so it draws only a few frames.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';
import { load } from './tools/headless.mjs';

const NAME = 'Furball', SHOTS = '/tmp/furball-test', only = process.argv.slice(2);
let fails = 0, count = 0;
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
const run = n => !only.length || only.includes(n);
fs.mkdirSync(SHOTS, { recursive: true });

try { execFileSync('node', ['libs/tools/build.mjs', NAME, '--check', '--quiet'], { cwd: REPO_ROOT, stdio: 'pipe' }); ok(true, 'index.html is up to date with src/'); }
catch (e) { ok(false, `index.html is up to date with src/ (run: node libs/tools/build.mjs "${NAME}")`, String(e.stdout || e.message).trim()); }

if (run('fight')) {
  console.log('\nthe fight, without graphics');
  const F = load(), V = (x, y, z) => F.v3(x, y, z), dt = 1 / 60;
  // every jet: top speed near its own number, a hard turn costs speed, the autopilot gets the nose where it is told
  for (const id of ['ocelot', 'caracal', 'lynx', 'jackal', 'mastiff', 'margay', 'smilodon', 'cerberus']) {
    const w = new F.World({ ground: () => -1e4 }), p = w.add(new F.Plane(id, 0, 'x')); p.place(V(0, 3000, 0), V(0, 0, -1), 230); const go = (s, dir) => { for (let t = 0; t < s; t += dt) { p.ctl.thr = 1; p.ctl.ab = true; F.steer(p, dir); w.step(dt); } };
    go(40, V(0, 0, -1)); const fast = p.V; go(2.6, V(1, 0.05, 0).normalize()); const off = Math.acos(Math.min(1, p.f.dot(V(1, 0.05, 0).normalize()))); ok(fast > 330 && fast < 620 && p.V < fast && off < 1.2 && Number.isFinite(p.pos.x + p.q.w), `${id} flies: ${Math.round(fast)} m/s flat out, ${Math.round(p.V)} after a hard turn`, { fast, v: p.V, off });
  }
  let kills = 0, crashes = 0, bad = 0; for (let g = 0; g < 3; g++) {
    const w = new F.World({ ground: () => 0, seed: 11 + g }); for (let i = 0; i < 8; i++) { const t = i & 1, p = w.add(new F.Plane(t ? 'jackal' : 'ocelot', t, 'p' + i)); p.place(V((i >> 1) * 120, 2800, t ? -2500 : 2500), V(0, 0, t ? 1 : -1), 240); new F.Pilot(p, w, 0.6, { seed: i + g * 10 }); }
    for (let t = 0; t < 150; t += dt) { w.step(dt); for (const e of w.ev) if (e.t === 'kill') { kills++; if (e.how === 'ground' && !e.by) crashes++; } w.ev.length = 0; for (const p of w.planes) if (!Number.isFinite(p.pos.x + p.vel.y + p.q.w)) bad++; }
  }
  ok(kills >= 8, `computer pilots shoot each other down (${kills} in three 4 v 4 fights)`); ok(crashes <= 2, `and rarely fly into the ground (${crashes})`); ok(!bad, 'and stay finite', bad);
}

if (run('sound')) {
  console.log('\nsound'); const J = JSON.parse(fs.readFileSync(REPO_ROOT + '/Furball/tools/lines.json', 'utf8')), miss = []; let n = 0; for (const [who, L] of Object.entries(J.lines)) for (const [key, T] of Object.entries(L)) T.forEach((t, i) => { n++; if (!fs.existsSync(`${REPO_ROOT}/Furball/src/voice/${who}-${key}-${i}.mp3`)) miss.push(`${who}-${key}-${i}`); });
  ok(!miss.length, `all ${n} radio lines have a recording`, miss); ok(fs.readFileSync(REPO_ROOT + '/Furball/src/lines.js', 'utf8').includes(JSON.stringify(J.lines)), 'and the captions match them (tools/make-voices.py --text)');
}

const browser = await launch();
// sim: run the game this many seconds without drawing, then draw one frame
const HELP = `window.sim = (s, f) => { game.silent = true; for (let i = 0; i < Math.round(s * 30); i++) { if (f) f(); game.tick(1 / 30); } game.silent = false; game.tick(1 / 60); };`;
const open = async (view) => { const o = await newPage(browser, view); await o.page.goto(await pageUrl(NAME + '/index.html') + '?manual&q=low'); await o.page.waitForFunction(() => window.game && game.state === 'menu', null, { timeout: 300000 }); await o.page.evaluate(HELP); return o; };
try {
  if (run('computer')) {
    console.log('\ncomputer'); const { page, errors } = await open('960x540'), ev = f => page.evaluate(f), shot = async n => fs.writeFileSync(`${SHOTS}/computer-${n}.png`, await page.screenshot());
    await ev(() => sim(0.2)); ok(await ev(() => document.querySelector('#page h1').textContent === 'Furball' && game.scene3d.kind === 'title'), 'the title shows, with a jet flying'); await shot('title');
    for (const p of ['team', 'duel', 'hangar', 'help', 'settings']) { await ev(`UI.show('${p}')`); const w = await ev(() => [...document.querySelectorAll('#page *')].filter(e => { const r = e.getBoundingClientRect(), u = document.getElementById('ui').offsetWidth; return r.width && r.right > u + 2; }).length); ok(!w, `the ${p} page fits its panel`, w); }
    await ev(() => { UI.pick('jet', 'smilodon'); UI.pick('jet', 'ocelot'); UI.show('title'); }); await page.waitForTimeout(300); await ev(() => sim(0.2));
    // sound starts with the first click; everything decodes
    await page.mouse.click(700, 60); await page.waitForFunction(() => Sound.playing, null, { timeout: 60000 }).catch(() => {}); const snd = await ev(() => ({ on: Sound.on, music: !!Sound.playing, n: Object.keys(Sound.buf).length, all: Object.keys(SOUNDS).length })); ok(snd.on && snd.music && snd.n === snd.all - 2, 'the first click turns the sound on', snd);
    // a team battle, flown by a computer pilot in your seat
    await ev(async () => { await game.begin({ mode: 'team', jet: 'ocelot', paint: 'alley', map: 'isles', time: 'morning', sky: 'puffs', n: 4, level: 'normal', fleet: 'modern', length: 'short', seed: 5, cloudSeed: 3 }); game.autofly(0.85); });
    ok(await ev(() => game.state === 'fight' && game.world.planes.length === 8 && !document.getElementById('ui').classList.contains('show')), 'a team battle starts, four a side'); await ev(() => sim(14)); await shot('battle');
    const drawn = await ev(() => { const c = document.getElementById('hud'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }); ok(drawn > 3000, 'the display is drawn over it', drawn);
    await ev(() => { let t = 0; while (t < 150 && !(game.battle.score[0] + game.battle.score[1] > 1)) { sim(5); t += 5; } }); const sc = await ev(() => ({ score: game.battle.score, t: game.world.t })); ok(sc.score[0] + sc.score[1] > 1, `jets go down (${sc.score.join(' to ')} after ${Math.round(sc.t)} s)`, sc);
    // shot down, and back
    await ev(() => { if (!game.me.alive) sim(8); game.me.safeT = 0; game.world.hurt(game.me, 9999, game.world.planes.find(p => p.team === 1), 'gun', game.me.pos.clone()); sim(1); }); ok(await ev(() => !game.me.alive && game.spectating && document.getElementById('dead').className === 'show'), 'being shot down shows by whom'); await shot('down');
    await ev(() => sim(7)); ok(await ev(() => game.me.alive && !game.spectating && game.me.hp > 0), 'and you come back');
    await ev(() => game.pause(true)); ok(await ev(() => game.state === 'paused' && UI.page === 'pause'), 'pause'); const t0 = await ev(() => { const t = game.world.t; sim(0.5); return [t, game.world.t]; }); ok(t0[0] === t0[1], 'the fight waits while paused', t0); await ev(() => game.pause(false));
    await ev(() => { game.battle.score[0] = game.battle.goal - 1; const f = game.world.planes.find(p => p.team === 1 && p.alive); f.safeT = 0; game.world.hurt(f, 9999, game.me, 'missile', f.pos.clone()); for (let i = 0; i < 60 && game.state === 'fight'; i++) sim(0.3); }); ok(await ev(() => game.state === 'over' && UI.page === 'over' && /Cats win/.test(document.getElementById('page').textContent)), 'the last kill wins the battle, with the scores'); await shot('over');
    // a duel: the first ace, the view from the seat, and winning opens the next one
    await ev(async () => { localStorage.removeItem('furball:aces'); UI.set.ace = 0; await game.begin({ mode: 'duel', ace: 0, jet: 'ocelot', paint: 'alley', map: ACES[0].map, time: ACES[0].time, sky: ACES[0].sky }); game.autofly(0.9); Cam.view = 2; sim(3); }); ok(await ev(() => game.battle.mode === 'duel' && game.world.planes.length === 2 && Cockpit.on), 'a duel starts, seen from the cockpit'); await shot('cockpit');
    await ev(() => { Cam.view = 0; const f = game.world.planes[1]; f.safeT = 0; game.world.hurt(f, 9999, game.me, 'gun', f.pos.clone()); for (let i = 0; i < 60 && game.state === 'fight'; i++) sim(0.3); }); ok(await ev(() => UI.page === 'over' && /Beagle is down/.test(document.getElementById('page').textContent) && JSON.parse(localStorage.getItem('furball:aces')).beagle === 1), 'beating Beagle opens the next ace');
    await ev(async () => { await game.leave(); }); ok(await ev(() => game.state === 'menu' && UI.page === 'title'), 'back to the menu'); ok(!errors.length, 'no page errors', errors.slice(0, 4)); await page.context().close();
  }
  if (run('phone')) {
    console.log('\nphone'); const { page, errors } = await open('landscape'), ev = f => page.evaluate(f);
    ok(await ev(() => Input.touch && document.body.classList.contains('touch')), 'a phone gets the touch controls'); await ev(async () => { await game.begin({ mode: 'team', jet: 'caracal', paint: 'sea', map: 'mesa', time: 'dusk', sky: 'few', n: 2, level: 'easy', fleet: 'modern', length: 'short', seed: 2, cloudSeed: 2 }); sim(0.5); });
    const box = await page.locator('#steer').boundingBox(); ok(box && box.width > 200, 'the steering area is there', box); const a0 = await ev(() => Cam.aim.toArray()); await page.evaluate(() => { const z = document.getElementById('steer'), f = (t, x, y) => z.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); z.setPointerCapture = () => {}; f('pointerdown', 150, 200); f('pointermove', 210, 180); }); await ev(() => sim(1)); const a1 = await ev(() => Cam.aim.toArray()), turn = Math.acos(Math.min(1, a0[0] * a1[0] + a0[1] * a1[1] + a0[2] * a1[2])); ok(turn > 0.25, 'the thumb stick turns the jet', turn);
    fs.writeFileSync(`${SHOTS}/phone-battle.png`, await page.screenshot()); ok(!errors.length, 'no page errors', errors.slice(0, 4)); await page.context().close();
  }
} finally { await browser.close(); await closeServer(); }
console.log(`\n${count - fails}/${count} passed (screenshots in ${SHOTS})`);
process.exit(fails ? 1 : 0);
