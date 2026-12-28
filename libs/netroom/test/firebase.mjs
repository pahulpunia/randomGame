#!/usr/bin/env node
// NetRoom's Firebase route ('rtdb': the site's own Realtime Database), against local stand-ins: rtdb.mjs for the
// database and Firebase's Auth emulator for the anonymous sign-in. About 30 s.
// Once per session: (cd libs/netroom/test && npm install) && (cd libs/account/test && npm install)
//   node libs/netroom/test/firebase.mjs
import { launch, newPage, pageUrl, closeServer } from '../../tools/pw.mjs';
import { startRelays } from './relays.mjs';
import { startEmulator } from '../../account/test/emulator.mjs';

let fails = 0;
const check = (cond, what, extra) => { console.log((cond ? '  ok    ' : '  FAIL  ') + what + (extra !== undefined && !cond ? ' ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
const PORT = 9331;
const relays = await startRelays({ mqtt: [], peer: 0, rtdb: [PORT] });
const db = relays.rtdb(PORT);
const emu = await startEmulator();
await emu.clear();
const ROUTE = { name: 'Firebase', type: 'rtdb', url: db.url, key: 'demo-key', auth: emu.url };
const browser = await launch({ gl: false });
const demo = await pageUrl('libs/netroom/demo.html');
const override = `localStorage.setItem('netroom:override', ${JSON.stringify(JSON.stringify({ routes: [ROUTE] }))})`;
const until = (page, fn, arg, ms = 15000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function player(ctx) {
  let p;
  if (ctx) { const page = await ctx.newPage(); p = { ctx, page, errors: [] }; page.on('pageerror', (e) => p.errors.push(e.message)); }
  else p = await newPage(browser, 'desktop', { init: [override] });
  await p.page.goto(demo);
  await p.page.evaluate(() => {
    window.got = [];
    window.L = NetRoom.open({ app: 'fbtest', game: 't', code: 'ABCD', onMsg: (m) => window.got.push(m) });
  });
  return p;
}
const room = () => Object.keys(db.get('relay') || {})[0];

console.log('Firebase route');
const a = await player(), b = await player();
check(await until(a.page, () => L.upCount() === 1) && await until(b.page, () => L.upCount() === 1), 'two browsers connect through the database');
check(Object.keys(db.get('relay/' + room()) || {}).length === 2, 'each has its own node in the room', db.get('relay'));
await a.page.evaluate(() => L.send('hi', { n: 1 }));
check(await until(b.page, () => got.some((m) => m.k === 'hi' && m.d.n === 1)), 'a message gets across');
await b.page.evaluate(() => { for (let i = 0; i < 20; i++) L.send('burst', { i }); });
check(await until(a.page, () => got.filter((m) => m.k === 'burst').length === 20), 'a burst of 20 messages all arrive');
const order = await a.page.evaluate(() => got.filter((m) => m.k === 'burst').map((m) => m.d.i));
check(order.every((v, i) => v === i), 'in order', order);
const nodeSize = Object.keys(db.get('relay/' + room()) || {}).map((k) => Object.keys(db.get(`relay/${room()}/${k}`) || {}).length);
check(nodeSize.every((n) => n <= 9), 'nodes stay small (8 slots + time)', nodeSize);
check(a.errors.length === 0 && b.errors.length === 0, 'no page errors', [...a.errors, ...b.errors]);

// two tabs of one browser: one anonymous user, two players
const a2 = await player(a.ctx);
check(await until(a2.page, () => L.upCount() === 1), 'a second tab in the same browser connects too');
const uids = new Set(Object.keys(db.get('relay/' + room()) || {}).map((k) => k.split('_')[0]));
check(Object.keys(db.get('relay/' + room())).length === 3 && uids.size === 2, 'same anonymous user, separate nodes', db.get('relay/' + room()));
await a2.page.evaluate(() => L.send('tab', {}));
check(await until(a.page, () => got.some((m) => m.k === 'tab')) && await until(b.page, () => got.some((m) => m.k === 'tab')), 'the other tab and the other browser both hear it');

// the rules: someone else's node is off limits
const remembered = await b.page.evaluate(() => !!JSON.parse(localStorage.getItem('netroom:fb-anon') || 'null'));
check(remembered, 'the anonymous sign-in is remembered (one user per browser)');
const other = Object.keys(db.get('relay/' + room()))[0];   // a fresh anonymous user owns none of them
const denied = await b.page.evaluate(async ({ base, node, emu }) => {
  const r = await fetch(emu + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}' }).then((x) => x.json());
  const res = await fetch(`${base}/${node}.json?auth=${r.idToken}`, { method: 'PUT', body: JSON.stringify({ t: { '.sv': 'timestamp' }, 0: { m: 'x', s: 1 } }) });
  return res.status;
}, { base: db.url + '/relay/' + room(), node: other, emu: emu.url });
check(denied === 401, 'writing into another player\'s node is refused', denied);

// leaving takes your node away; an hour-old node is cleared by the next one to arrive
const before = Object.keys(db.get('relay/' + room())).length;
await a2.page.evaluate(() => L.close());
await new Promise((r) => setTimeout(r, 800));
check(Object.keys(db.get('relay/' + room())).length === before - 1, 'leaving removes your node');
db.set(`relay/${room()}/old_1`, { t: Date.now() - 2 * 3600 * 1000, 0: { m: '{}', s: 1 } });
const c = await player();
check(await until(c.page, () => L.upCount() === 1), 'a third player joins');
await new Promise((r) => setTimeout(r, 800));
check(!db.get(`relay/${room()}/old_1`), 'and clears a node nobody wrote to for over an hour');

// a whole game: the tic-tac-toe demo over Firebase only
const g1 = await newPage(browser, 'desktop', { init: [override] }), g2 = await newPage(browser, 'desktop', { init: [override] });
await g1.page.goto(demo + '?room=FBGM&name=Ann');
await g2.page.goto(demo + '?room=FBGM&name=Bob');
check(await until(g1.page, () => room && room.people().length === 2, null, 20000), 'the demo game: both players meet');
await g1.page.evaluate(() => { if (room.isHost()) room.act({ start: true }); });
await g2.page.evaluate(() => { if (room.isHost()) room.act({ start: true }); });
check(await until(g2.page, () => room.state && room.state.phase === 'play', null, 20000), 'the host starts and both see the game', await g2.page.evaluate(() => room.state && room.state.phase));
check(g1.errors.length === 0 && g2.errors.length === 0, 'no page errors', [...g1.errors, ...g2.errors]);

await browser.close();
await closeServer();
await emu.stop();
await relays.close();
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
