#!/usr/bin/env node
// Tests for Wrong Floor:  node "Wrong Floor/test.mjs"   (screenshots in /tmp/wrong-floor-test)
// index.html is up to date with src/. Every floor of a few seeds can be finished (every cell reachable, fuses, box and
// exit placed), and the hand-built sets build. Then on a computer and on a phone: the title, the opening scene (played
// through, and skipped), walking without going through walls, the fuses, the fuse box, the exit and the stairs down to
// the next floor, the Tenant spotting you, chasing and catching you (and its voice: every sound loads; it snorts close
// by, wails or screams like a woman far off, screams when it sees you and when it gets you), trying again,
// the lifts and the ending in the rain, notes, water, and no page errors.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';

const NAME = 'Wrong Floor', SHOTS = '/tmp/wrong-floor-test';
let fails = 0, count = 0;
// steps the game (no drawing) until it stops being in a scene or a fade, for at most `max` seconds; says whether a scene played
const through = (page, max = 40) => page.evaluate(m => { let scene = false, t = 0; while (t < m) { const st = game.state().state; if (st === 'scene') scene = true; else if (st !== 'transition' || t > 3) break; game.step(0.25, { noDraw: true }); t += 0.25; } return Object.assign(game.state(), { scene, waited: t }); }, max);
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
fs.mkdirSync(SHOTS, { recursive: true });

try { execFileSync('node', ['libs/tools/build.mjs', NAME, '--check', '--quiet'], { cwd: REPO_ROOT, stdio: 'pipe' }); ok(true, 'index.html is up to date with src/'); }
catch (e) { ok(false, `index.html is up to date with src/ (run: node libs/tools/build.mjs "${NAME}")`, String(e.stdout || e.message).trim()); }

const browser = await launch();
try {
  for (const view of ['desktop', 'mobile']) {
    console.log('\n' + view);
    const { page, errors } = await newPage(browser, view);
    await page.goto(await pageUrl(NAME + '/index.html'));
    await page.waitForFunction(() => window.game);
    await page.waitForTimeout(500);
    const shot = async n => fs.writeFileSync(`${SHOTS}/${view}-${n}.png`, await page.screenshot());
    await shot('title');
    ok((await page.evaluate(() => game.state().state)) === 'title', 'the title shows');
    // the controls are written out (title and pause menus), peeking included
    const ctl = await page.evaluate(() => { const has = [...document.querySelectorAll('#menuButtons .btn')].some(b => /Controls/.test(b.textContent)); UI.controls('menu'); const t = document.getElementById('ctlList').textContent, on = document.getElementById('controls').classList.contains('show'); UI.menu(); return { has, on, peek: /Peek/.test(t) && (IS_TOUCH ? /hold/.test(t) : /Q \(left\) or E \(right\)/.test(t)) }; });
    ok(ctl.has && ctl.on && ctl.peek, 'a Controls screen lists every control, peeking too', ctl);
    if (view === 'desktop') {
      // the site's shared settings: one set on the home screen is used here, and one changed here goes back
      const sh = await page.evaluate(() => {
        RGSettings.set('sens', 1.7); const a = SETTINGS.sens;
        UI.settings('menu'); const el = document.getElementById('sSens'); el.value = '0.9'; el.dispatchEvent(new Event('input')); const b = RGSettings.get('sens');
        RGSettings.set('quality', 'high'); const q = SETTINGS.quality; RGSettings.set('quality', 'auto'); RGSettings.set('sens', 1); UI.menu(); return { a, b, q };
      });
      ok(sh.a === 1.7 && sh.b === 0.9 && sh.q === 2, 'look speed and picture follow the site-wide settings, both ways', sh);
      // signed in (a stand-in account here): a newer save online is taken on the title screen, and saving sends it
      // back up, at most every 30 s
      const cl = await page.evaluate(async () => {
        const keep = JSON.stringify(SAVE), was = { configured: RGAccount.configured, current: RGAccount.current, ready: RGAccount.ready, saves: RGAccount.saves }, sent = [];
        Object.assign(RGAccount, { configured: () => true, current: () => ({ uid: 'u1', name: 'Tess' }), ready: async () => ({ uid: 'u1', name: 'Tess' }) });
        RGAccount.saves = { save: async (g, d) => { sent.push([g, JSON.parse(JSON.stringify(d))]); }, load: async () => ({ data: { floor: 2, started: true, notes: [0, 6], best: 0, escapes: 0, runTime: 300, deaths: 2 }, t: Date.now() + 60000 }) };
        const r = { how: await game.cloudLoad(), floor: SAVE.floor, menu: document.getElementById('menuButtons').textContent };
        saveGame(); saveGame(); await new Promise(f => setTimeout(f, 50));
        r.sent = sent.length; r.what = sent[0] && sent[0][0]; r.sentFloor = sent[0] && sent[0][1].floor;
        Object.assign(RGAccount, was); for (const k of Object.keys(SAVE)) delete SAVE[k]; Object.assign(SAVE, JSON.parse(keep)); saveGame(); UI.menu();
        return r;
      });
      ok(cl.how === 'loaded' && cl.floor === 2 && /Carry on\s*FLOOR −2/.test(cl.menu) && cl.sent === 1 && cl.what === 'Wrong Floor' && cl.sentFloor === 2, 'signed in, the save is kept online too: the newer copy is used, and saving sends it (not too often)', cl);
    }

    if (view === 'desktop') {
      // generation: many seeds, every floor
      const gen = await page.evaluate(() => {
        const bad = [];
        for (let f = 0; f < 3; f++) for (let seed = 1; seed <= 12; seed++) {
          const L = makeFloor(FLOORS[f], seed * 7919);
          const reach = L.dist.reduce((n, d, i) => n + (d >= 0 && !L.blocked[i] ? 1 : 0), 0), free = L.N * L.N - L.cars.length;
          const fuses = L.items.filter(i => i.type === 'fuse').length, exit = L.items.find(i => i.type === 'exit'), box = L.items.find(i => i.type === (FLOORS[f].valves ? 'gauge' : 'fusebox'));
          // valves (Floor −2): the right number, each on a wall (solid just behind it), with room to stand in front of it
          const valves = L.items.filter(i => i.type === 'valve'), F = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          const onWalls = valves.every(v => { const d = F[v.face]; return L.solidAt(v.x - d[0] * 0.06, v.z - d[1] * 0.06, 0.01) && !L.solidAt(v.x + d[0] * 0.75, v.z + d[1] * 0.75, PLAYER_R); });
          const fuseCells = L.items.filter(i => i.type === 'fuse' || i.type === 'valve').map(i => L.cellOf(i.ix, i.iz));
          const reachable = fuseCells.every(c => L.dist[L.idx(c.x, c.z)] >= 0) && L.dist[L.idx(L.exit.x, L.exit.z)] >= 0;
          const startFree = !L.solidAt(L.start.x, L.start.z, PLAYER_R);
          const tenantsFar = L.tenantCells.every(c => L.dist[L.idx(c.x, c.z)] >= 4);
          if (reach !== free || fuses !== FLOORS[f].fuses || valves.length !== (FLOORS[f].valves || 0) || !onWalls || !exit || !box || !reachable || !startFree || !tenantsFar) bad.push({ f, seed, reach, free, fuses, valves: valves.length, onWalls, exit: !!exit, box: !!box, reachable, startFree, tenantsFar });
        }
        // the car park: no car in another, or in a wall or a pillar; every tyre lies flat
        const ov = (a, b) => a.x0 < b.x1 - 0.02 && b.x0 < a.x1 - 0.02 && a.z0 < b.z1 - 0.02 && b.z0 < a.z1 - 0.02;
        for (let seed = 1; seed <= 40; seed++) {
          const L = makeFloor(FLOORS[1], seed * 104729), cb = L.cars.map(c => c.box);
          cb.forEach((a, i) => { if (cb.some((b, j) => j > i && ov(a, b)) || L.boxes.some(b => (b.kind === 'wall' || b.kind === 'pillar') && ov(a, b))) bad.push({ car: i, seed }); });
          if (L.decor.some(d => d.name === 'old_tyre' && Math.abs((d.tilt || 0) - Math.PI / 2) > 0.01)) bad.push({ tyreUp: seed });
        }
        return bad;
      });
      ok(gen.length === 0, 'every floor of 12 seeds: all reachable, the right fuses (Floor -2: valves on walls), a fuse box (a gauge) and an exit, a clear start, the Tenant far off', gen.slice(0, 3));
      const sets = await page.evaluate(() => Object.keys(SETS).map(n => { const L = makeSet(n); return [n, L.boxes.length >= 4 && L.lamps.length > 0 && L.light.some(v => v > 0)]; }).filter(([, good]) => !good).map(([n]) => n));
      ok(sets.length === 0, 'every hand-built set (office, stairs, lift, outside) builds, with walls and light', sets);
    }

    // ---- the opening: the office, the lift, the wall that isn't there, waking up on Floor 0 ----
    await page.evaluate(() => game.scene('intro'));
    let s = await page.evaluate(() => { game.step(7, { noDraw: true }); game.draw(); return Object.assign(game.state(), { set: game.level().def.kind, caption: document.getElementById('caption').textContent }); });
    ok(s.state === 'scene' && s.set === 'office' && /Fourth floor/.test(s.caption), 'the opening starts at your desk on the fourth floor', s);
    await shot('intro-desk');
    s = await page.evaluate(() => { game.step(25.5, { noDraw: true }); return Object.assign(game.state(), { set: game.level().def.kind }); });
    ok(s.state === 'scene' && s.set === 'rooms', 'you fall through the wall and wake up in the yellow rooms', s);
    s = await through(page);
    ok(s.state === 'play' && s.floor === 0, 'then you get up and Floor 0 begins', s);
    await page.evaluate(() => game.scene('intro'));
    s = await page.evaluate(() => { game.step(2, { noDraw: true }); game.skipScene(); return game.state(); });
    ok(s.state === 'play' && s.floor === 0, 'the opening can be skipped', s);

    // ---- Floor 0 ----
    s = await page.evaluate(() => game.start(0, 42));
    ok(s.state === 'play' && s.floor === 0 && s.fuses === 0, 'Floor 0 starts');
    await page.evaluate(() => game.god(true));
    const moved = await page.evaluate(() => { const a = game.state(); game.press('KeyW'); const b = game.step(1, { noDraw: true }); game.press('KeyW', false); return Math.hypot(b.x - a.x, b.z - a.z); });
    ok(moved > 1.5, 'walking forward for a second moves you about 2.4 m', moved);
    const inWall = await page.evaluate(() => {
      let bad = 0; game.press('KeyW'); game.press('ShiftLeft');
      for (let i = 0; i < 80; i++) { game.P.yaw += 0.37; game.step(0.1, { noDraw: true }); if (game.level().solidAt(game.P.x, game.P.z, 0.05)) bad++; }
      game.press('KeyW', false); game.press('ShiftLeft', false); return bad;
    });
    ok(inWall === 0, 'running about for 8 seconds never ends up inside a wall', inWall);
    const extras = await page.evaluate(() => {
      const L = game.level(), before = game.G.chalk.length; game.P.x = L.start.x; game.P.z = L.start.z; game.P.yaw = L.start.yaw; game.tap('chalk');
      const easy = (SETTINGS.difficulty = 0, floorDef(1)), hard = (SETTINGS.difficulty = 2, floorDef(1)); SETTINGS.difficulty = 1;
      return { chalk: game.G.chalk.length - before, writing: L.writing.length, easier: easy.chase < FLOORS[1].chase && easy.grace > FLOORS[1].grace, harder: hard.stalk > FLOORS[1].stalk && hard.battery > FLOORS[1].battery };
    });
    ok(extras.chalk === 1 && extras.writing >= 3 && extras.easier && extras.harder, 'G chalks an arrow, there is writing on the walls, and Easy and Nightmare change the floor', extras);
    // peeking: hold Q or E and your head goes out to that side (not into a wall), and comes back
    const peek = await page.evaluate(() => {
      const L = game.level(), P = game.P, hold = (k, s) => { game.press(k); game.step(s, { noDraw: true }); const r = { k: P.leanK, x: P.leanX, z: P.leanZ, roll: P.roll }; game.press(k, false); return r; };
      P.x = L.start.x; P.z = L.start.z; P.yaw = 0;
      const left = hold('KeyQ', 0.6); game.step(0.8, { noDraw: true }); const back = Math.hypot(P.leanX, P.leanZ);
      const right = hold('KeyE', 0.6); game.step(0.8, { noDraw: true });
      // right up against a wall on your right (+x when yaw is 0)
      let x = L.start.x; while (!L.solidAt(x + 0.05, L.start.z, PLAYER_R + 0.02) && x < L.W) x += 0.05;
      P.x = x; P.z = L.start.z; const wall = hold('KeyE', 0.6); game.step(0.8, { noDraw: true });
      P.x = L.start.x; P.z = L.start.z; P.yaw = L.start.yaw;
      return { left: left.k, leftX: left.x, roll: left.roll, back, right: right.k, wall: wall.k };
    });
    ok(peek.left < -0.8 && peek.leftX < -0.3 && peek.roll > 0.05 && peek.right > 0.8 && peek.back < 0.01, 'holding Q or E peeks round to the left or right, and back when you let go', peek);
    ok(peek.wall < 0.5, 'and your head stops at a wall', peek);
    // the fuses fizz where they lie, and the fizz stops when one's taken
    if (view === 'desktop') {
      await page.waitForFunction(() => Sound.loaded, null, { timeout: 30000 }).catch(() => {});
      const fz = await page.evaluate(() => { game.step(0.1, { noDraw: true }); return { n: Sound.fizzing, fuses: game.level().items.filter(i => i.type === 'fuse' && !i.taken).length }; });
      ok(fz.n === fz.fuses && fz.n > 0, 'every loose fuse fizzes, so you can follow the sound to it', fz);
    }
    await page.evaluate(() => game.step(0.2));
    await shot('f0-play');
    // the exit is shut without power
    let used = await page.evaluate(() => game.use('exit'));
    s = await page.evaluate(() => game.state());
    ok(used === 'exit' && s.state === 'play' && s.floor === 0, 'the exit stays shut without power', [used, s]);
    // water
    const calm = await page.evaluate(() => { game.P.calm = 0.3; game.use('cooler'); return game.P.calm; });
    ok(calm > 0.75, 'a water cooler brings your calm back', calm);
    // a note
    used = await page.evaluate(() => game.use('note'));
    s = await page.evaluate(() => game.state());
    ok(used === 'note' && s.state === 'note' && await page.evaluate(() => !document.getElementById('note').classList.contains('hide')), 'a note opens', [used, s.state]);
    await shot('f0-note');
    await page.evaluate(() => game.tap('use'));
    ok((await page.evaluate(() => game.state().state)) === 'play', 'and closes again');
    // the fuses
    for (let k = 0; k < 3; k++) await page.evaluate(() => game.use('fuse'));
    s = await page.evaluate(() => game.state());
    ok(s.fuses === 3, 'all three fuses picked up', s);
    if (view === 'desktop') ok((await page.evaluate(() => { game.step(0.1, { noDraw: true }); return Sound.fizzing; })) === 0, 'and none of them fizz any more');
    // (it ignores noise while it's peeking at you, staring or searching: make sure it's only wandering, so it can hear)
    await page.evaluate(() => { for (const T of game.G.tenants) if (T.state !== 'chase') { T.state = 'wander'; T.peek = null; } });
    used = await page.evaluate(() => game.use('fusebox'));
    s = await page.evaluate(() => game.state());
    ok(used === 'fusebox' && s.fusesIn === 3 && s.powered, 'the fuse box takes them and the exit has power', [used, s]);
    await page.evaluate(() => game.step(0.3));
    await shot('f0-powered');
    ok(await page.evaluate(() => game.G.tenants.some(T => T.state === 'investigate' || T.state === 'chase')), 'the Tenant hears the power come on');
    await page.evaluate(() => game.use('exit'));
    s = await page.evaluate(() => { game.step(4, { noDraw: true }); game.draw(); return Object.assign(game.state(), { set: game.level().def.kind }); });
    ok(s.state === 'scene' && s.set === 'stairs', 'the exit opens on a stairwell going down', s);
    await shot('stairs');
    s = await through(page);
    ok(s.state === 'play' && s.floor === 1, 'the stairs lead down to Floor -1', s);
    await page.evaluate(() => game.step(0.2));
    await shot('f1-play');

    // ---- the Tenant: its voice, then it spots you, chases, catches ----
    if (view === 'desktop') {
      await page.waitForFunction(() => Sound.loaded, null, { timeout: 30000 }).catch(() => {});
      const missing = await page.evaluate(() => Sound.missing);
      ok(!missing.length, 'every sound loads and decodes', missing.slice(0, 6));
      // put it somewhere open about `d` metres from you, not knowing where you are, with something to say
      const say = (near) => page.evaluate(async near => {
        await new Promise(r => setTimeout(r, 4200));   // (they take turns: one voice every 4 s of real time)
        const L = game.level(), T = game.G.tenants[0], P = game.P; game.G.grace = 999; game.step(0.05);
        let best = null;
        for (let i = 0; i < 600; i++) {
          const x = 1 + Math.random() * (L.W - 2), z = 1 + Math.random() * (L.W - 2), d = Math.hypot(x - P.x, z - P.z);
          if (L.solidAt(x, z, 0.35) || (near ? d < 3 || d > 7 : d < 25)) continue;
          if (!best || (!near && d > best.d)) best = { x, z, d };
          if (near) break;
        }
        if (!best) return 'no spot';
        Object.assign(T, { x: best.x, z: best.z, state: 'wander', vState: 'wander', goal: null, pause: 99, aware: 0, voiceT: 0 });
        Sound.heard.length = 0;
        game.step(0.05, { noDraw: true });
        return Sound.heard.slice();
      }, near);
      let h = await say(true);
      ok(Array.isArray(h) && h.includes('huff') && !h.includes('scream'), 'close by, not knowing where you are, it snorts (no screaming)', h);
      h = await say(false);
      ok(Array.isArray(h) && (h.includes('mimic') || h.includes('wail')), 'far off it wails, or screams like a woman', h);
    }
    await page.evaluate(() => { game.god(false); Sound.heard.length = 0; });
    const spot = await page.evaluate(() => {
      const L = game.level(), T = game.G.tenants[0]; game.G.grace = 0;
      // stand in a lamp's light, in plain view of it, 6 m away
      for (const lp of L.lamps) {
        if (lp.cur < 0.5) continue;
        for (let a = 0; a < 8; a++) {
          const tx = lp.x + Math.cos(a) * 6, tz = lp.z + Math.sin(a) * 6;
          if (tx < 1 || tz < 1 || tx > L.W - 1 || tz > L.W - 1 || L.solidAt(tx, tz, 0.4) || L.solidAt(lp.x, lp.z, 0.4) || !L.los(lp.x, lp.z, tx, tz, true)) continue;
          game.P.x = lp.x; game.P.z = lp.z; T.x = tx; T.z = tz; T.state = 'wander'; T.goal = null; T.pause = 9; T.yaw = Math.atan2(lp.x - tx, lp.z - tz); T.aware = 0;
          game.P.flash = true;
          return true;
        }
      }
      return false;
    });
    let states = [];
    for (let i = 0; i < 30 && spot; i++) { const t = await page.evaluate(() => { game.step(0.1, { noDraw: true }); return game.state().tenants[0].state; }); states.push(t); if (t === 'chase') break; }
    ok(states.includes('chase'), 'standing in its sight with your light on, it sees you and gives chase', states.join(','));
    if (view === 'desktop') { const h = await page.evaluate(() => Sound.heard.slice()); ok(h.includes('scream') && h.includes('roar'), 'and screams as it comes', h); }
    await page.evaluate(() => game.step(0.05));
    await shot('f1-spotted');
    // it catches you if you stand still
    for (let i = 0; i < 40; i++) { const st = await page.evaluate(() => game.step(0.1, { noDraw: true }).state); if (st !== 'play') break; }
    await page.evaluate(() => game.step(0.4));
    await shot('caught');
    for (let i = 0; i < 20; i++) { const st = await page.evaluate(() => game.step(0.1, { noDraw: true }).state); if (st === 'dead') break; }
    s = await page.evaluate(() => game.state());
    ok(s.state === 'dead' && s.deaths === 1, 'standing still, you are caught', s);
    if (view === 'desktop') { const h = await page.evaluate(() => Sound.heard.slice()); ok(h.includes('scare_scream'), 'with its scream right in your ears', h); }
    ok(await page.evaluate(() => document.getElementById('dead').classList.contains('show')), 'the caught screen shows');
    await shot('dead');
    await page.evaluate(() => document.querySelector('#deadButtons .btn').click());
    s = await page.evaluate(() => game.state());
    ok(s.state === 'play' && s.floor === 1 && s.fuses === 0, 'Try again starts Floor -1 over', s);

    // ---- crouching in the dark behind a car hides you ----
    if (view === 'desktop') {
      const hidden = await page.evaluate(() => {
        const L = game.level(), T = game.G.tenants[0]; game.G.grace = 0; game.god(true);
        const car = L.cars.find(c => { const px = c.alongX ? c.x : c.x + 1.35, pz = c.alongX ? c.z + 1.35 : c.z; return !L.solidAt(px, pz, 0.35) && L.lightAt(px, pz) < 0.15; });
        if (!car) return 'no car';
        const side = car.alongX ? [0, 1] : [1, 0];
        game.P.x = car.x + side[0] * 1.35; game.P.z = car.z + side[1] * 1.35; game.P.crouch = true; game.P.flash = false;
        // the Tenant on the far side of the car, looking this way
        const tx = car.x - side[0] * 4, tz = car.z - side[1] * 4;
        if (L.solidAt(tx, tz, 0.4)) return 'blocked';
        T.x = tx; T.z = tz; T.state = 'wander'; T.goal = null; T.pause = 9; T.aware = 0; T.yaw = Math.atan2(game.P.x - tx, game.P.z - tz);
        for (let i = 0; i < 60; i++) game.step(0.05, { noDraw: true });
        const r = T.state; game.god(false); return r;
      });
      ok(hidden !== 'chase' && hidden !== 'stare', 'crouched in the dark behind a car, it does not see you', hidden);
    }

    // ---- through Floor -1 and Floor -2 to the lift and the ending ----
    for (const f of [1, 2]) {
      await page.evaluate(() => { game.god(true); game.G.grace = 999; });
      if (f === 1) {
        const n = await page.evaluate(() => game.level().fusesNeeded);
        for (let k = 0; k < n; k++) await page.evaluate(() => game.use('fuse'));
        await page.evaluate(() => game.use('fusebox'));
        s = await page.evaluate(() => game.state());
        ok(s.powered, `Floor -${f}: ${n} fuses power the lift`, s);
      } else {
        // Floor −2: no fuses; valves on the walls, a gauge by the lift. Hold use on a valve to turn it open.
        const v = await page.evaluate(() => {
          const L = game.level(), shut = () => L.items.filter(i => i.type === 'valve' && !i.open).length;
          game.step(0.1, { noDraw: true });
          const r = { fuses: L.items.filter(i => i.type === 'fuse' || i.type === 'fusebox').length, valves: shut(), gauge: !!L.items.find(i => i.type === 'gauge'), hiss: Sound.fizzing, wisps: Gfx.dyn.valves.length };
          // a tap doesn't do it: it turns only while held, and keeps how far it got
          game.press('Use', true); r.used = game.use('valve'); game.step(1, { noDraw: true }); r.label = Player.findTarget(L); game.press('Use', false); game.step(0.5, { noDraw: true });
          const it = L.items.find(i => i.type === 'valve' && !i.open && i.turn > 0); r.part = it ? +it.turn.toFixed(2) : 0; r.openEarly = L.valvesOpen;
          r.groans = Sound.heard.filter(h => h.startsWith('valve')).length;
          game.press('Use', true); game.use('valve', { filter: i => i === it }); game.step(2.2, { noDraw: true }); game.press('Use', false);
          r.one = L.valvesOpen; r.first = it.open; game.step(0.1, { noDraw: true }); r.hissAfter = Sound.fizzing;
          // the rest
          for (let k = 0; k < 6 && shut(); k++) { game.press('Use', true); game.use('valve'); game.step(3.1, { noDraw: true }); game.press('Use', false); }
          r.all = L.valvesOpen; r.powered = L.powered; r.objective = document.getElementById('objText').textContent;
          return r;
        });
        ok(v.fuses === 0 && v.valves === 4 && v.gauge, 'Floor -2 has 4 valves and a pressure gauge, no fuses or fuse box', v);
        ok(v.hiss === 4 && v.wisps === 4, 'every shut valve hisses (and steams a little), so you can find it', v);
        ok(v.used === 'valve' && /^Keep turning the valve \(3\d%\)$/.test(v.label) && v.part > 0.3 && v.part < 0.4 && v.openEarly === 0 && v.groans >= 1, 'holding use turns a valve (it groans as it goes); let go and it stays part turned', v);
        ok(v.first && v.one === 1 && v.hissAfter === 3, 'held long enough it opens: the gauge counts it and its hiss stops', v);
        ok(v.all === 4 && v.powered, 'all four open gives the lift pressure', v);
        s = await page.evaluate(() => game.state());
      }
      if (f === 1) {
        const alarm = await page.evaluate(() => {
          const L = game.level(), c = L.cars.find(c => [1, -1].some(k => !L.solidAt(c.x + (c.alongX ? 0 : k * 1.5), c.z + (c.alongX ? k * 1.5 : 0), 0.35)));
          if (!c) return 'no car with room beside it';
          const k = [1, -1].find(k => !L.solidAt(c.x + (c.alongX ? 0 : k * 1.5), c.z + (c.alongX ? k * 1.5 : 0), 0.35));
          game.P.x = c.x + (c.alongX ? 0 : k * 1.5); game.P.z = c.z + (c.alongX ? k * 1.5 : 0); game.lookAt(c.x, c.z);
          game.press('KeyW'); game.press('ShiftLeft'); game.step(0.6, { noDraw: true }); game.press('KeyW', false); game.press('ShiftLeft', false);
          return { alarmed: !!c.alarmed, lights: game.G.alarms.length };
        });
        ok(alarm.alarmed && alarm.lights === 1, 'running into a car sets its alarm off', alarm);
      }
      if (f === 2) { await page.evaluate(() => game.step(0.3)); await shot('f2-powered'); }
      await page.evaluate(() => game.use('exit'));
      s = await page.evaluate(() => { game.step(4, { noDraw: true }); game.draw(); return Object.assign(game.state(), { set: game.level().def.kind }); });
      ok(s.state === 'scene' && s.set === (f === 1 ? 'lift' : 'outside'), f === 1 ? 'the lift on Floor -1 takes you down' : 'the lift on Floor -2 takes you up', s);
      await shot(f === 1 ? 'lift-down' : 'lift-up');
      s = await through(page);
      if (f === 1) ok(s.state === 'play' && s.floor === 2, 'and lets you out on Floor -2', s);
    }
    ok(s.state === 'ending' && s.escapes === 1 && s.best > 0 && (await page.evaluate(() => game.level().def.kind)) === 'outside', 'it goes up past every floor and you get out, onto a roof in the rain', s);
    await page.evaluate(() => UI.skipEnding());
    await page.waitForTimeout(1400);
    await shot('ending');
    ok(await page.evaluate(() => document.querySelectorAll('#endButtons .btn').length === 2), 'the ending offers another go');
    await page.evaluate(() => document.querySelectorAll('#endButtons .btn')[1].click());
    ok((await page.evaluate(() => game.state().state)) === 'title', 'and back to the title');
    ok(!errors.length, 'no page errors', errors.slice(0, 3));
    await page.context().close();
  }
} finally { await browser.close(); await closeServer(); }
console.log(`\n${count - fails}/${count} passed (screenshots in ${SHOTS})`);
process.exit(fails ? 1 : 0);
