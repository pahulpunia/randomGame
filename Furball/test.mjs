#!/usr/bin/env node
// Tests for Furball:  node "Furball/test.mjs"
// 1. the fight without graphics, in Node: planes fly like planes, the jet follows a hand on the mouse without rolling over, guns are for close
//    up, two sides of computer pilots shoot each other down, nobody turns into NaN
// 2. the page on a computer: every menu page, a team battle, being shot down and coming back, results, a duel, the cockpit, pause
// 3. the page on a phone: the thumb stick steers. Screenshots in /tmp/furball-test. It runs without a graphics card, so it draws only a few frames.
// 4. online: two people in one room through a relay on this machine (needs `npm install` in libs/netroom/test once)
// 5. the same fight drawn by WebGL and by WebGPU gives the same picture
// One part only: node Furball/test.mjs fight|sound|computer|phone|online|webgpu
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
  // the mouse: a little down is a push, not a roll onto its back; a little to the side is a little bank; a lot is a hard turn, and it gets there
  { const F = load(), V = F.v3, D = Math.PI / 180, hand = (x, y, T = 4) => { const w = new F.World({ ground: () => 0 }), p = w.add(new F.Plane('ocelot', 0, 'x')), a = V(Math.sin(x * D) * Math.cos(y * D), Math.sin(y * D), -Math.cos(x * D) * Math.cos(y * D)); p.human = true; p.place(V(0, 3500, 0), V(0, 0, -1), 230); let over = 0, bank = 0, on = null; for (let t = 0; t < T; t += 1 / 60) { F.steerHand(p, a, null); p.ctl.thr = 0.86; w.step(1 / 60); const b = Math.acos(Math.max(-1, Math.min(1, p.u.y))) / D; bank = Math.max(bank, b); if (b > 100) over += 1 / 60; if (on === null && p.f.dot(a) > Math.cos(1.5 * D)) on = t; } return { over, bank, on }; };
    for (const [x, y] of [[0, -5], [0, -12], [0, -25], [4, -4], [8, -9]]) { const r = hand(x, y); ok(r.over < 0.1 && r.on !== null && r.on < 2.6, `aiming ${-y} degrees down${x ? ` and ${x} across` : ''} pushes the nose there (${r.on === null ? 'never' : r.on.toFixed(1) + ' s'}), the right way up`, r); }
    const s = hand(3, 0), b = hand(60, 0); ok(s.bank < 45 && s.on < 1, `a small move sideways is a small bank (${Math.round(s.bank)} degrees)`, s); ok(b.on < 4, `60 degrees round takes ${b.on.toFixed(1)} s`, b);
    // guns: the lead mark is right up close, and nothing gets as far as two miles
    const shoot = d => { const w = new F.World({ ground: () => 0 }), p = w.add(new F.Plane('ocelot', 0, 'a')), q = w.add(new F.Plane('jackal', 1, 'b')), u = V(); p.place(V(0, 3000, 0), V(0, 0, -1), 230); q.place(V(30, 3020, -d), V(0.3, 0, -1).normalize(), 210); w.step(1 / 60); const G = F.GUNS.vulcan; F.leadDir(p, q, G.v, u); const at = p.pos.clone(), v = p.vel.clone().addScaledVector(u, G.v), t = q.pos.clone(); let best = 1e9; for (let k = 0; k < G.life * 240; k++) { at.addScaledVector(v, 1 / 240); v.multiplyScalar(1 - G.drag * v.length() / 240); v.y -= 9.81 * 2.2 / 240; t.addScaledVector(q.vel, 1 / 240); best = Math.min(best, at.distanceTo(t)); } return best; };
    const c = shoot(500), f = shoot(3200); ok(c < 4 && f > 600, `a shell on the lead mark hits at 500 m and falls ${Math.round(f)} m short of two miles`, { c, f }); }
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
const open = async (view, init) => { const o = await newPage(browser, view, init ? { init } : {}); await o.page.goto(await pageUrl(NAME + '/index.html') + '?manual&q=low'); await o.page.waitForFunction(() => window.game && game.state === 'menu', null, { timeout: 300000 }); await o.page.evaluate(HELP); return o; };
try {
  if (run('computer')) {
    console.log('\ncomputer'); const { page, errors } = await open('960x540'), ev = f => page.evaluate(f), shot = async n => fs.writeFileSync(`${SHOTS}/computer-${n}.png`, await page.screenshot());
    await ev(() => sim(0.2)); ok(await ev(() => document.querySelector('#page h1').textContent === 'Furball' && game.scene3d.kind === 'title' && document.querySelectorAll('.lineup button').length === 8), 'the base shows, with a jet flying and eight to choose from'); await shot('title');
    for (const v of [[960, 540], [1600, 900], [390, 844], [844, 390]]) { await page.setViewportSize({ width: v[0], height: v[1] }); for (const p of ['team', 'duel', 'friends', 'help', 'settings']) { await ev(`UI.show('${p}')`); const w = await ev(() => { const out = [...document.querySelectorAll('#page *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 2 || r.left < -2); }).map(e => e.className || e.tagName), g = document.querySelector('.cta .go'), r = g && g.getBoundingClientRect(); if (g && (r.bottom > innerHeight + 1 || r.top < 0)) out.push('the start button is off the screen'); return out.slice(0, 5); }); if (w.length) ok(false, `the ${p} page fits ${v.join(' x ')}`, w); } } ok(true, 'every menu page on four sizes of screen'); await page.setViewportSize({ width: 960, height: 540 });
    await ev(() => { UI.pick('jet', 'smilodon'); UI.pick('jet', 'ocelot'); UI.show('team'); UI.pick('n', 4); }); ok(await ev(() => /4 against 4/.test(document.querySelector('.cta').textContent) && UI.set.jet === 'ocelot'), 'choosing changes what the button says'); await page.waitForTimeout(300); await ev(() => sim(0.2));
    // sound starts with the first click; everything decodes
    await page.mouse.click(700, 60); await page.waitForFunction(() => Sound.on, null, { timeout: 60000 }).catch(() => {}); const snd = await ev(() => ({ on: Sound.on, n: Object.keys(Sound.buf).length, all: Object.keys(SOUNDS).filter(n => n !== 'base').length })); ok(snd.on && snd.n >= snd.all, 'the first click turns the sound on', snd);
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
    await ev(async () => { await game.leave(); }); ok(await ev(() => game.state === 'menu' && !!UI.BASE[UI.page]), 'back to the base'); ok(!errors.length, 'no page errors', errors.slice(0, 4)); await page.context().close();
  }
  if (run('phone')) {
    console.log('\nphone'); const { page, errors } = await open('landscape'), ev = f => page.evaluate(f);
    ok(await ev(() => Input.touch && document.body.classList.contains('touch')), 'a phone gets the touch controls'); await ev(async () => { await game.begin({ mode: 'team', jet: 'caracal', paint: 'sea', map: 'mesa', time: 'dusk', sky: 'few', n: 2, level: 'easy', fleet: 'modern', length: 'short', seed: 2, cloudSeed: 2 }); sim(0.5); });
    const box = await page.locator('#steer').boundingBox(); ok(box && box.width > 200, 'the steering area is there', box); const a0 = await ev(() => Cam.aim.toArray()); await page.evaluate(() => { const z = document.getElementById('steer'), f = (t, x, y) => z.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); z.setPointerCapture = () => {}; f('pointerdown', 150, 200); f('pointermove', 210, 180); }); await ev(() => sim(1)); const a1 = await ev(() => Cam.aim.toArray()), turn = Math.acos(Math.min(1, a0[0] * a1[0] + a0[1] * a1[1] + a0[2] * a1[2])); ok(turn > 0.25, 'the thumb stick turns the jet', turn);
    fs.writeFileSync(`${SHOTS}/phone-battle.png`, await page.screenshot()); ok(!errors.length, 'no page errors', errors.slice(0, 4)); await page.context().close();
  }
  if (run('online')) {
    console.log('\nonline'); let relays = null; try { const { startRelays } = await import('../libs/netroom/test/relays.mjs'); relays = await startRelays({ mqtt: [9187], peer: 0 }); } catch (e) { console.log('  skipped: ' + e.message.split('\n')[0]); }
    if (relays) {
      const init = [`localStorage.setItem('netroom:override', JSON.stringify({ routes: [{ name: 'Local', type: 'mqtt', url: 'ws://127.0.0.1:9187/mqtt' }] }))`], two = [];
      for (const n of ['Ann', 'Bob']) { const o = await open('640x360', init); await o.page.evaluate(n => { setSetting('name', n); let was = performance.now(); setInterval(() => { const now = performance.now(), dt = Math.min(0.1, (now - was) / 1000); was = now; game.silent = true; game.tick(dt); game.silent = false; }, 16); }, n); two.push(o); }
      const [A, B] = two, until = (o, f, ms = 60000) => o.page.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false); await A.page.evaluate(() => UI.show('friends')); await A.page.click('text=Make a room'); await until(A, () => Net.S && Net.room.net.upCount() > 0); const code = await A.page.evaluate(() => Net.code); await B.page.evaluate(c => Net.enter(c), code);
      ok(await until(A, () => Net.people().map(p => p.name + p.t).sort().join() === 'Ann0,Bob1'), 'a friend joins with the code and gets the other side'); await A.page.evaluate(() => { Net.option('n', 2); Net.option('length', 'short'); }); await A.page.waitForTimeout(300); await A.page.click('.cta .go'); ok(await until(A, () => game.state === 'fight') && await until(B, () => game.state === 'fight'), 'both take off'); for (const o of two) await o.page.evaluate(() => { game.autofly(0.7); }); await A.page.waitForTimeout(6000);
      const see = o => o.page.evaluate(() => ({ ms: Net.ms(), p: game.world.planes.map(p => [...p.pos.toArray(), ...p.vel.toArray()]) })), [a, b] = await Promise.all([see(A), see(B)]), off = a.p.map((p, i) => Math.hypot(...[0, 1, 2].map(k => p[k] + p[k + 3] * (b.ms - a.ms) / 1000 - b.p[i][k]))); ok(a.p.length === 4 && b.p.length === 4 && Math.max(...off) < 60, `both see all four jets in the same places (at most ${Math.round(Math.max(...off))} m apart)`, off);
      await B.page.evaluate(() => { game.me.safeT = 0; game.world.kill(game.me, 'gun', game.world.planes.find(p => p.name === 'Ann'), { helped: [], whole: false }); }); ok(await until(A, () => Net.S.sc[0] >= 1, 10000) && await until(B, () => Net.S.sc[0] >= 1, 10000), 'a kill counts on both'); ok(await until(B, () => game.me.alive, 15000), 'and you come back');
      await A.page.context().close(); ok(await until(B, () => Net.host && game.state === 'fight' && Net.S.crew.every(c => c.id !== null ? c.n === 'Bob' : true), 40000), 'when the host leaves, the fight goes on without them'); ok(!A.errors.length && !B.errors.length, 'no page errors', [...A.errors, ...B.errors].slice(0, 4)); await B.page.context().close(); await relays.close();
    }
  }
  if (run('webgpu')) {
    console.log('\nWebGPU'); const b2 = await launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,WebGPU'] }), pics = {}, dice = `{ let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`;
    try {
      for (const eng of ['webgl', 'webgpu']) {
        const { page, errors } = await newPage(b2, '480x270', { init: [dice] }); await page.goto(await pageUrl(NAME + '/index.html') + `?manual&q=low&${eng}`); await page.waitForFunction(() => window.game && game.state === 'menu', null, { timeout: 300000 }); if (eng === 'webgpu' && !await page.evaluate(() => Gfx.gpu)) { console.log('  skipped: this browser has no WebGPU'); break; }
        pics[eng] = await page.evaluate(async () => { await game.begin({ mode: 'team', jet: 'ocelot', paint: 'alley', map: 'isles', time: 'morning', sky: 'puffs', n: 2, level: 'normal', fleet: 'modern', length: 'short', seed: 5, cloudSeed: 3 }); game.autofly(0.8); game.silent = true; for (let i = 0; i < 240; i++) game.tick(1 / 30); FX.boom(game.me.pos.clone().addScaledVector(game.me.f, 120), game.me.vel, 1); for (let i = 0; i < 6; i++) game.tick(1 / 30); game.silent = false; game.tick(1 / 60);
          const w = Gfx.w, h = Gfx.h; let px; if (Gfx.gpu) px = await renderer.read(Gfx.hdr); else { const u = new Uint16Array(w * h * 4); renderer.readRenderTargetPixels(Gfx.hdr, 0, 0, w, h, u); px = Array.from(u, THREE.DataUtils.fromHalfFloat); } const X = 24, Y = 13, t = new Array(X * Y).fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[(y * Y / h | 0) * X + (x * X / w | 0)] += Math.min(4, px[(y * w + x) * 4 + 1]) * X * Y / (w * h); return t; }); ok(!errors.length, `no page errors with ${eng}`, errors.slice(0, 4)); await page.context().close();
      }
      if (pics.webgpu) { const m = pics.webgl.reduce((a, b) => a + b) / pics.webgl.length, d = pics.webgl.map((v, i) => Math.abs(v - pics.webgpu[i])); ok(m > 0.05 && d.reduce((a, b) => a + b) / d.length < m * 0.02 && Math.max(...d) < m * 0.3, 'WebGL and WebGPU draw the same fight', { mean: m, off: d.reduce((a, b) => a + b) / d.length, worst: Math.max(...d) }); }
    } finally { await b2.close(); }
  }
} finally { await browser.close(); await closeServer(); }
console.log(`\n${count - fails}/${count} passed (screenshots in ${SHOTS})`);
process.exit(fails ? 1 : 0);
