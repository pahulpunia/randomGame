#!/usr/bin/env node
// Tests playing together:  node "Wrong Floor/test-coop.mjs"   (once per session first: cd libs/netroom/test && npm install)
// Two browsers (then a third) through a local relay: making a room and joining it by link, the shared opening (only the
// host can skip it), the same floor on both screens, seeing each other move, the Tenant on both screens, fuses one finds
// counting for all, the fuse box, valves (a friend's turning shows, an open one counts for all), chalk, someone's light, being taken and watching the others, the exit when everyone
// left is through, the stairs together, everyone taken and the floor starting again, a friend joining halfway, the host
// leaving (the next one carries on, Tenant and all, and their seat is freed), the lift up and the ending together, and no page errors.
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer } from '../libs/tools/pw.mjs';
const { startRelays } = await import('../libs/netroom/test/relays.mjs').catch(() => { console.log('Run this once first: cd libs/netroom/test && npm install'); process.exit(1); });
const PORT = 9188, SHOTS = '/tmp/wrong-floor-coop', T0 = Date.now();
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, count = 0;
const ok = (c, what, x) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + what + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fails++; };
const sleep = ms => new Promise(f => setTimeout(f, ms));
const relays = await startRelays({ mqtt: [PORT], peer: 0 }), browser = await launch(), all = [];

// a page that only moves when told to (game.step), on Low quality
async function open(name, view = 'desktop', q = '') {
  const p = await newPage(browser, view);
  await p.page.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 400); localStorage.setItem('wrong-floor:settings', JSON.stringify({ quality: 0, qualityChosen: true, volume: 0 })); });
  await p.page.goto(await pageUrl('Wrong Floor/index.html') + `?local=${PORT}` + q);
  await p.page.waitForFunction(() => window.game, null, { timeout: 60000 });
  await p.page.evaluate(() => { game.step(0, { noDraw: true }); });
  p.name = name; p.ev = (f, a) => p.page.evaluate(f, a);
  p.shot = async n => { await p.ev(() => { document.getElementById('intro').classList.remove('show'); game.draw(); });   // (the floor's name card goes on real time)
  fs.writeFileSync(`${SHOTS}/${n}.jpg`, await p.page.screenshot({ type: 'jpeg', quality: 75 })); };
  all.push(p); return p;
}
// everyone's clock runs together, a tenth of a second at a time, with time for the messages in between
async function tick(sec, keep = '') {
  for (let t = 0; t < sec - 1e-6; t += 0.1) {
    await Promise.all(all.filter(p => !p.gone).map(p => p.ev(k => { if (k) new Function(k)(); game.step(0.1, { noDraw: true }); }, keep)));
    await sleep(12);
  }
}
async function until(p, f, sec = 15, arg, keep = '') { for (const t = Date.now(); Date.now() - t < sec * 1000;) { if (await p.ev(f, arg)) return true; await tick(0.2, keep); } return false; }
const st = p => p.ev(() => ({ state: game.G.state, floor: game.G.fi, kind: game.G.L && game.G.L.def.kind, run: game.Net.state && game.Net.state.run, phase: game.Net.state && game.Net.state.phase }));
const SAFE = 'game.G.grace = 999;';

try {
  console.log('getting together');
  const A = await open('Ann'), B = await open('Bo');
  await A.page.click('#menuButtons .btn:has-text("Play together")');
  await A.page.fill('#myName', 'Ann'); await A.shot('friends');
  await A.page.click('#friendsButtons .btn:has-text("Make a room")');
  ok(await until(A, () => game.Net.state && game.Net.state.phase === 'lobby' && /Send your friends/.test(document.getElementById('roomStatus').textContent), 20), 'making a room opens its lobby');
  const code = await A.ev(() => game.Net.code);
  ok(/^[A-Z0-9]{4}$/.test(code), 'with a four-letter code', code);
  await A.shot('lobby');
  // Bo opens the link
  B.gone = true; await B.ctx.close(); all.splice(all.indexOf(B), 1);
  const B2 = await open('Bo', 'desktop', '&room=' + code);
  ok(await B2.ev(() => document.getElementById('roomCode').value), 'the link fills the code in');
  await B2.page.fill('#myName', '<b>Bo</b>');
  await B2.page.click('#friendsButtons .btn:has-text("Join")');
  ok(await until(B2, () => game.Net.room && game.Net.room.people().length === 2 && /Waiting for the host/.test(document.getElementById('roomStatus').textContent), 25), 'a friend joins with it, and waits for the host');
  ok(await until(A, () => game.Net.room.people().length === 2, 10), 'the host sees them arrive', await A.ev(() => game.Net.room.people()));
  ok(await A.ev(() => !document.querySelector('#roomPeople b') && /<b>Bo<\/b>/.test(document.getElementById('roomPeople').textContent)), 'names are shown as text, whatever is in them');
  ok(await B2.ev(() => ![...document.querySelectorAll('#roomButtons .btn')].some(b => /Start/.test(b.textContent))), 'only the host can start');

  console.log('\nthe opening');
  await A.page.click('#roomButtons .btn:has-text("Start")');
  ok(await until(B2, () => game.G.state === 'scene' && game.G.L.def.kind === 'office', 10) && (await st(A)).kind === 'office', 'Start begins the opening on both screens');
  await tick(1.5);
  await B2.page.keyboard.press('Space'); await tick(0.3); await sleep(500);
  ok(await B2.ev(() => game.G.state === 'scene' && /Only the host/.test(document.getElementById('caption').textContent)), 'a friend can\'t skip it');
  await A.page.keyboard.press('Space');
  ok(await until(B2, () => game.G.state === 'play', 10) && await until(A, () => game.G.state === 'play', 5), 'the host skips it for everyone, and you\'re both on Floor 0');
  const same = await Promise.all([A, B2].map(p => p.ev(() => { const L = game.level(); return [game.Net.state.seed, L.items.length, L.lamps.length, Math.round(L.exit.x * 10), L.tenantCells.map(c => c.x + ',' + c.z).join(' ')]; })));
  ok(JSON.stringify(same[0]) === JSON.stringify(same[1]), 'the same floor on both screens', same);
  const pos = await Promise.all([A, B2].map(p => p.ev(() => [game.P.x, game.P.z])));
  ok(Math.hypot(pos[0][0] - pos[1][0], pos[0][1] - pos[1][1]) > 0.5, 'side by side at the start, not in each other', pos);

  console.log('\non the floor');
  await A.ev(() => { game.G.grace = 999; game.press('KeyW'); }); await tick(1.2, SAFE); await A.ev(() => game.press('KeyW', false)); await tick(0.6, SAFE);
  let r = [await A.ev(() => [game.P.x, game.P.z]), await B2.ev(() => { const o = [...game.Net.others.values()][0]; return o ? [o.x, o.z, o.av.root.visible, o.name] : null; })];
  ok(r[1] && Math.hypot(r[0][0] - r[1][0], r[0][1] - r[1][1]) < 0.4 && r[1][2] && r[1][3] === 'Ann', 'you see each other move', r);
  await B2.ev(() => { const o = [...game.Net.others.values()][0]; game.lookAt(o.x, o.z, 1.3); }); await B2.shot('friend');
  r = await Promise.all([A, B2].map(p => p.ev(() => game.G.tenants.map(T => [T.x, T.z]))));
  ok(r[0].every((t, i) => Math.hypot(t[0] - r[1][i][0], t[1] - r[1][i][1]) < 1.6), 'the Tenant is in the same place on both screens', r);
  // a fuse Bo finds counts for both
  const f1 = await B2.ev(() => game.use('fuse')); await tick(0.5, SAFE);
  r = await Promise.all([A, B2].map(p => p.ev(() => [game.P.fuses, game.level().items.filter(i => i.type === 'fuse' && i.taken).length, document.getElementById('objText').textContent])));
  ok(f1 === 'fuse' && r.every(x => x[0] === 1 && x[1] === 1), 'a fuse one of you finds counts for both of you', r);
  // the rest by Ann; Bo fits them all
  const need = await A.ev(() => game.level().fusesNeeded);
  for (let k = 1; k < need; k++) { await A.ev(() => game.use('fuse')); await tick(0.4, SAFE); }
  await until(B2, n => game.P.fuses === n, 5, need, SAFE);
  await B2.ev(() => game.use('fusebox')); await tick(0.6, SAFE);
  r = await Promise.all([A, B2].map(p => p.ev(() => [game.level().fusesIn, game.level().powered, game.P.fuses])));
  ok(r.every(x => x[0] === need && x[1] && x[2] === 0), 'anyone can fit them: the exit has power on both screens', r);
  // chalk and lights
  await A.ev(() => { const L = game.level(); game.P.x = L.start.x; game.P.z = L.start.z; game.P.yaw = L.start.yaw; game.tap('chalk'); }); await tick(0.4, SAFE);
  ok(await B2.ev(() => game.G.chalk.length === 1), 'a chalk arrow shows for both');
  await A.ev(() => { game.P.flash = true; }); await tick(0.5, SAFE);
  ok(await B2.ev(() => Gfx.U.uOOn.value[0] > 0), 'a friend\'s phone light lights your screen too');
  await A.ev(() => { game.P.flash = false; });

  console.log('\ntaken, and through');
  // the Tenant gets Bo (it's run on Ann's screen, the host's)
  const bp = await B2.ev(() => [game.P.x, game.P.z]);
  await A.ev(([x, z]) => { game.G.grace = 0; const T = game.G.tenants[0]; T.x = x + 0.5; T.z = z; T.state = 'chase'; T.spotT = 0; T.target = [...game.Net.others.keys()][0]; T.aware = 1.2; T.seenAgo = 0; T.lastSeen = { x, z }; T.goal = { x, z }; }, bp);
  ok(await until(B2, () => game.G.state === 'caught' || game.G.state === 'watch', 6, null, 'game.G.grace = 0;'), 'the host\'s Tenant takes Bo on Bo\'s own screen');
  await B2.shot('taken');
  ok(await until(B2, () => game.G.state === 'watch' && /It took you/.test(document.getElementById('watch').textContent), 6), 'then Bo watches Ann');
  r = await A.ev(() => [game.Net.state.down.length, /It took/.test(document.getElementById('toast').textContent)]);
  ok(r[0] === 1, 'Ann hears about it', r);
  await A.ev(() => { for (const T of game.G.tenants) { T.x = 1; T.z = 1; T.state = 'wander'; T.goal = null; T.pause = 99; } game.G.grace = 999; });
  const view = await B2.ev(() => [game.P.x, game.P.z, game.Net.watching && game.Net.watching.name]);
  const ap = await A.ev(() => [game.P.x, game.P.z]);
  ok(view[2] === 'Ann' && Math.hypot(view[0] - ap[0], view[1] - ap[1]) < 0.5, 'through Ann\'s eyes', [view, ap]);
  await B2.shot('watching');
  // Ann takes the exit: everyone left is through, so down the stairs together
  await A.ev(() => game.use('exit'));
  ok(await until(B2, () => game.G.state === 'scene' && game.G.L.def.kind === 'stairs', 8) && (await st(A)).kind === 'stairs', 'the last one through takes everyone down the stairs');
  ok(await until(B2, () => game.G.state === 'play' && game.G.fi === 1, 25, null, SAFE) && await until(A, () => game.G.state === 'play' && game.G.fi === 1, 8, null, SAFE), 'and you\'re both on Floor -1, Bo back on their feet', [await st(A), await st(B2), await A.ev(() => [Scenes.name, Scenes.t, game.Net.state.scene, game.Net.state.floor])]);

  console.log('\neveryone taken');
  await A.ev(() => { game.G.grace = 0; }); await B2.ev(() => { game.G.grace = 0; });
  for (const p of [A, B2]) { const at = await p.ev(() => [game.P.x, game.P.z, game.Net.room.me]); await A.ev(([x, z, id]) => { const T = game.G.tenants[0]; T.x = x + 0.4; T.z = z; T.state = 'chase'; T.spotT = 0; T.target = id; T.aware = 1.2; T.seenAgo = 0; T.lastSeen = { x, z }; T.goal = { x, z }; }, at); await until(p, () => game.G.state !== 'play', 6); if (p === A) await tick(2.2); }
  ok(await until(A, () => game.G.state === 'dead' && /ALL OF YOU/.test(document.querySelector('#dead .led').textContent), 5) && await until(B2, () => game.G.state === 'dead', 4), 'if it takes all of you, the floor is lost', [await st(A), await st(B2)]);
  await A.shot('alltaken');
  const run0 = (await st(A)).run;
  ok(await until(A, r0 => game.G.state === 'play' && game.Net.state.run !== r0, 12, run0, SAFE) && await until(B2, () => game.G.state === 'play', 6, null, SAFE), 'and a moment later it starts again for both of you', [await st(A), await st(B2)]);
  ok((await st(A)).floor === 1 && (await st(B2)).floor === 1, 'the same floor');

  console.log('\ncoming and going');
  const C = await open('Cy', 'mobile', '&room=' + code);
  await C.page.fill('#myName', 'Cy'); await C.shot('friends-phone'); await C.page.tap('#friendsButtons .btn:has-text("Join")');
  ok(await until(C, () => game.G.state === 'play' && game.G.fi === 1, 30, null, SAFE), 'a third can join halfway, on a phone, onto the floor you\'re on');
  ok(await until(A, () => game.Net.others.size === 2 && [...game.Net.others.values()].every(o => o.snaps.length), 10, null, SAFE), 'and everyone sees them', await A.ev(() => game.Net.others.size));
  await C.shot('phone');
  // the host goes: the next one carries on, the Tenant too
  A.gone = true; await A.ctx.close();
  ok(await until(B2, () => game.Net.isHost, 30, null, SAFE), 'if the host leaves, the next one carries on');
  const t1 = await B2.ev(() => { game.G.grace = 0; const T = game.G.tenants[0]; T.state = 'wander'; T.pause = 0; for (let i = 0; i < 50; i++) { T.goal = Tenants.randomCell(game.G.L, null); if (Math.hypot(T.goal.x - T.x, T.goal.z - T.z) > 6) break; } return [T.x, T.z]; });   // (somewhere to go: a wander can stop for a while)
  await tick(4); const t2 = await B2.ev(() => [game.G.tenants[0].x, game.G.tenants[0].z, game.G.tenants[0].state]);
  ok(Math.hypot(t1[0] - t2[0], t1[1] - t2[1]) > 0.3, 'and the Tenant keeps moving, now run by them', [t1, t2]);
  ok(await until(B2, () => game.Net.state.players.length === 2 && !game.Net.state.players.some(p => p.name === 'Ann'), 10, null, SAFE), 'and the seat Ann left is free for someone else', await B2.ev(() => game.Net.state.players.map(p => p.name)));
  r = await C.ev(() => game.G.tenants.map(T => [T.x, T.z])); const rb = await B2.ev(() => game.G.tenants.map(T => [T.x, T.z]));
  ok(r.every((t, i) => Math.hypot(t[0] - rb[i][0], t[1] - rb[i][1]) < 1.6), 'in the same place for the one who joined', [r, rb]);

  console.log('\nout');
  // the rest of Floor -1 and all of -2, quickly: fuses, the box, both through
  for (const f of [1, 2]) {
    await B2.ev(() => { game.G.grace = 999; for (const T of game.G.tenants) { T.x = 1; T.z = 1; T.state = 'wander'; T.pause = 99; T.goal = null; } });
    if (f === 1) {
      const n = await B2.ev(() => game.level().fusesNeeded - game.level().fusesIn - game.P.fuses);
      for (let k = 0; k < n; k++) { await B2.ev(() => game.use('fuse')); await tick(0.4, SAFE); }
      await until(B2, () => game.P.fuses + game.level().fusesIn >= game.level().fusesNeeded, 5, null, SAFE);
      await B2.ev(() => game.use('fusebox')); await until(C, () => game.level().powered, 6, null, SAFE);
    } else {
      // valves, not fuses: Cy turns one (Bo sees the wheel go round), then Bo the rest; the lift has pressure for both
      const vi = await C.ev(() => { game.press('Use', true); game.use('valve'); return game.level().items.indexOf(game.P.turning); });
      await tick(1.2, SAFE);
      r = await B2.ev(i => { const v = game.level().items[i]; return v ? [+v.turn.toFixed(2), v.open] : null; }, vi);
      ok(vi >= 0 && r && r[0] > 0.2 && !r[1], 'Floor -2: a friend turning a valve turns it on your screen too', [vi, r]);
      await tick(2.2, SAFE); await C.ev(() => game.press('Use', false)); await tick(0.6, SAFE);
      r = await Promise.all([B2, C].map(p => p.ev(i => [game.level().items[i].open, game.level().valvesOpen], vi)));
      ok(r.every(x => x[0] && x[1] === 1), 'and once it\'s open it counts for both of you', r);
      for (let k = 0; k < 6; k++) {
        if (!(await B2.ev(() => game.level().items.some(i => i.type === 'valve' && !i.open)))) break;
        await B2.ev(() => { game.press('Use', true); game.use('valve'); }); await tick(3.1, SAFE); await B2.ev(() => game.press('Use', false)); await tick(0.3, SAFE);
      }
      ok(await until(C, () => game.level().powered && game.level().valvesOpen === 4, 6, null, SAFE) && await B2.ev(() => game.level().powered), 'all four open: the lift has pressure on both screens', await C.ev(() => [game.level().valvesOpen, game.level().powered]));
    }
    await C.ev(() => game.use('exit')); await tick(0.5, SAFE);
    ok(await C.ev(() => game.G.state === 'watch' && /in the lift|through the door/i.test(document.getElementById('watch').textContent)), `Floor -${f}: the first one through waits for the others`);
    await B2.ev(() => game.use('exit'));
    if (f === 1) ok(await until(C, () => game.G.state === 'scene' && game.G.L.def.kind === 'lift', 8), 'then the lift takes you both down');
    else ok(await until(C, () => game.G.state === 'scene' && game.G.L.def.kind === 'outside', 8), 'the lift on Floor -2 takes you both up');
    if (f === 1) ok(await until(C, () => game.G.state === 'play' && game.G.fi === 2, 25, null, SAFE) && await until(B2, () => game.G.state === 'play' && game.G.fi === 2, 8, null, SAFE), 'onto Floor -2, together');
  }
  ok(await until(C, () => game.G.state === 'ending', 30) && await until(B2, () => game.G.state === 'ending', 8), 'and you both get out, onto the roof in the rain');
  r = await C.ev(() => [document.getElementById('endStats').textContent, [...document.querySelectorAll('#endButtons .btn')].map(b => b.textContent)]);
  ok(/Bo/.test(r[0]) && /Cy/.test(r[0]) && !/Ann/.test(r[0]) && r[1].some(t => /Go again/.test(t)), 'with who you got out with (not Ann, who left), and Go again', r);
  await tick(1.5); await C.shot('ending');
  // a Join button's link (the home screen's open rooms, a friend's): straight into that room, no menu
  const E = await open('Eve', 'desktop', '&join=zztop&game=coop');
  ok(await until(E, () => game.Net.room && game.Net.code === 'ZZTOP' && game.Net.state && game.Net.state.phase === 'lobby' && /ROOM ZZTOP/.test(document.getElementById('roomLed').textContent) && document.getElementById('room').classList.contains('show'), 15), 'a Join link goes straight into its room', await E.ev(() => [game.Net.code, document.getElementById('roomLed').textContent]));
  r = await E.ev(() => { let u = ''; const w = navigator.clipboard; try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { u = t; return Promise.resolve(); } }, configurable: true }); } catch (e) {} [...document.querySelectorAll('#roomButtons .btn')].find(b => /Copy the link/.test(b.textContent)).click(); return u; });
  ok(/\?join=ZZTOP&game=coop$/.test(r), 'and the room\'s own link is one of those', r);
  await C.page.tap('#endButtons .btn:has-text("Go again")');
  ok(await until(B2, () => game.G.state === 'play' && game.G.fi === 0, 15, null, SAFE) && await until(C, () => game.G.state === 'play' && game.G.fi === 0, 8, null, SAFE), 'Go again starts you both on Floor 0');

  for (const p of all) ok(!p.errors.length, `no page errors (${p.name})`, p.errors.slice(0, 4));
} catch (e) { console.log('  FAIL ' + (e.stack || e)); fails++; }
finally { await browser.close(); await relays.close(); await closeServer(); }
console.log(`\n${count - fails}/${count} passed in ${Math.round((Date.now() - T0) / 1000)} s (screenshots in ${SHOTS})`);
process.exit(fails ? 1 : 0);
