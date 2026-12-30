#!/usr/bin/env node
// End-to-end test of NetRoom: two (or three) headless browsers play tic-tac-toe on demo.html through local
// relays, in several setups. Needs `npm install` in this folder once.   node libs/netroom/test/run.mjs
import { startRelays } from './relays.mjs';
import { launch, newPage, pageUrl, closeServer } from '../../tools/pw.mjs';

const MQ = [9101, 9102], PEER = 9000, NOSTR = 9201, TRACKER = 9301;
const relays = await startRelays({ mqtt: MQ, peer: PEER, nostr: [NOSTR], torrent: [TRACKER] });
const browser = await launch({ gl: false });
let fails = 0;
const ok = (cond, what) => { console.log((cond ? '  ok   ' : '  FAIL ') + what); if (!cond) fails++; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(150); } return false; }

async function player(name, code, query) {
  const p = await newPage(browser, 'desktop');
  await p.page.goto(await pageUrl(`libs/netroom/demo.html?${query}&room=${code}&name=${name}`));
  p.ev = (js) => p.page.evaluate(js);
  return p;
}
const st = (p) => p.ev('__room && __room.state && { phase: __room.state.phase, cells: __room.state.cells, winner: __room.state.winner }');

async function game(label, query, { killBroker = false, queryB = query, oneRoute = true, setup = null } = {}) {
  console.log(`\n${label}`);
  const code = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const a = await player('Ann', code, query);
  await sleep(300);
  const b = await player('Bob', code, queryB);
  ok(await until(async () => (await a.ev('__room.people().length')) === 2 && (await b.ev('__room.people().length')) === 2, 25000), 'both players see each other');
  if (oneRoute) {
    await until(async () => (await a.ev('__room.net.links.length')) === 1 && (await b.ev('__room.net.links.length')) === 1, 8000);
    const ra = await a.ev('__room.net.route'), rb = await b.ev('__room.net.route');
    ok(ra && ra === rb && (await a.ev('__room.net.links.length')) === 1 && (await b.ev('__room.net.links.length')) === 1, `both use one route, the same one (${ra} / ${rb})`);
  }
  if (setup) await setup(a, b);
  ok(await a.ev('__room.isHost()') && !(await b.ev('__room.isHost()')), 'first player is host');
  await a.ev('__room.act({ start: true })');
  ok(await until(async () => (await st(b))?.phase === 'play'), 'game starts for the guest');
  const t0 = Date.now();
  // Ann (X, seat 0) goes first: X takes 0, 1, 2; O takes 3, 4
  const moves = [[a, 0], [b, 3], [a, 1], [b, 4], [a, 2]];
  for (let i = 0; i < moves.length; i++) {
    const [p, cell] = moves[i];
    if (killBroker && i === 2) {
      const r = await a.ev('__room.net.route');
      relays.stopMqtt(r === 'Local 2' ? MQ[1] : MQ[0]); console.log(`  (stopped the relay in use, ${r}, mid-game)`);
    }
    await p.ev(`__room.act({ cell: ${cell} })`);
    const seen = await until(async () => { const s = await st(a), t = await st(b); return s.cells[cell] !== -1 && t.cells[cell] !== -1; }, killBroker ? 30000 : 15000);
    if (!seen) { ok(false, `move ${i + 1} reached both players`); break; }
  }
  const sa = await st(a), sb = await st(b);
  ok(sa.phase === 'over' && sb.phase === 'over' && sa.winner === 0 && sb.winner === 0, `X wins on both screens (${Date.now() - t0} ms for 5 moves)`);
  if (killBroker) ok((await a.ev('__room.net.route')) === (await b.ev('__room.net.route')) && (await a.ev('__room.net.route')) !== null, `both moved to the same working route (${await a.ev('__room.net.route')})`);
  const errs = [...a.errors, ...b.errors].filter(e => !/WebSocket|ERR_CONNECTION|peerjs|net::/i.test(e));
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  return { a, b, code };
}
const done = async (r) => { await r.a.ctx.close(); await r.b.ctx.close(); };

const peerQ = `peer=${PEER}`, both = `local=${MQ.join(',')}`;
try {
  await done(await game('All routes (2 MQTT + PeerJS): one is picked', `${both}&${peerQ}`));
  await done(await game('MQTT only', both));
  await done(await game('PeerJS only (no MQTT relay reachable)', `local=9999&${peerQ}`));
  await done(await game('Nostr relay only (signed events, checked by the relay)', `local=9999&nostr=${NOSTR}`));
  await done(await game('WebTorrent tracker only (direct links between the browsers)', `local=9999&torrent=${TRACKER}`));
  await done(await game('The joiner finds the room on the route the host picked by hand', `${both}&route=Local%202`, { queryB: both }));
  await done(await game("The joiner can't reach the first route: they meet on the one both can", both, { queryB: `local=9999,${MQ[1]}` }));
  await done(await game('Switching by hand brings the other player along', both, {
    setup: async (a, b) => {
      const from = await a.ev('__room.net.route'), to = from === 'Local 1' ? 'Local 2' : 'Local 1';
      await a.ev(`__room.net.use('${to}')`);
      ok(await until(async () => (await a.ev('__room.net.route')) === to && (await b.ev('__room.net.route')) === to, 15000), `both moved from ${from} to ${to}`);
      ok(await until(async () => (await a.ev('__room.people().length')) === 2 && (await b.ev('__room.people().length')) === 2), 'still together');
    }
  }));
  // side links: { fast: true } links the browsers directly as well, whatever route the room is on
  const pair = async (label, noRtc) => {
    console.log(`\n${label}`); const code = 'S' + Math.random().toString(36).slice(2, 6).toUpperCase(), P = [];
    for (const name of ['Ann', 'Bob']) {
      const p = await newPage(browser, 'desktop', { init: noRtc && name === 'Bob' ? ['delete window.RTCPeerConnection'] : [] }); await p.page.goto(await pageUrl(`libs/netroom/demo.html?${both}`)); p.ev = (js) => p.page.evaluate(js); P.push(p);
      await p.ev(`window.got = []; window.sent = {}; { const S = NetRoom.MqttLink.prototype.send; NetRoom.MqttLink.prototype.send = function (t, q) { const k = JSON.parse(t).k; sent[k] = (sent[k] || 0) + 1; return S.call(this, t, q); }; }
        window.rm = NetRoom.session({ id: 'side', min: 2, init: () => ({ n: 0 }), reduce: (s, a) => a.add ? { ...s, n: s.n + a.add } : null }, '${code}', '${name}', () => {}, { fast: true, listed: false, onEvent: (d) => got.push([d, performance.now()]) });
        window.him = () => (rm.people().find(p => !p.me) || {}).id; void 0`);
      await sleep(200);
    }
    const [a, b] = P; ok(await until(async () => (await a.ev('rm.people().length')) === 2 && (await b.ev('rm.people().length')) === 2, 25000), 'both players see each other'); return { a, b };
  };
  const burst = async (a, b, n = 60) => { await b.ev('got.length = 0'); await a.ev(`new Promise(r => { let i = 0; const t = setInterval(() => { rm.emit(['pos', i], { fast: true }); if (++i >= ${n}) { clearInterval(t); r(); } }, 16); })`); await sleep(500); return b.ev('got.length'); };
  { const { a, b } = await pair('Side links: the browsers link directly too');
    ok(await until(async () => (await a.ev('rm.way(him()).direct')) && (await b.ev('rm.way(him()).direct')), 20000), 'a side link opens');
    ok(await until(async () => { const w = await a.ev('rm.way(him())'), v = await b.ev('rm.way(him())'); return w.rtt !== null && v.rtt !== null && w.rtt < 200 && Math.abs(w.off) < 60 && Math.abs(v.off) < 60; }, 8000), 'both know how far it is, and that their clocks agree'); console.log('  ', JSON.stringify(await a.ev('rm.way(him())')));
    await a.ev('sent.x = 0'); const n = await burst(a, b); ok(n >= 57 && (await a.ev('sent.x')) === 0, `positions go straight across (${n} of 60, ${await a.ev('sent.x')} through the relay)`);
    await a.ev('rm.act({ start: true })'); await until(async () => (await b.ev('rm.state && rm.state.phase')) === 'play'); await b.ev('got.length = 0'); await a.ev("for (let i = 0; i < 20; i++) rm.emit(['sure', i])"); await sleep(700); const g = await b.ev('got.map(q => q[0][1])'); ok(g.length === 20 && g.every((v, i) => v === i), `what matters goes both ways and arrives once, in order (${g.length})`);
    for (const p of [a, b]) await p.ev('rm.net.links.forEach(l => { l.send = () => {}; })'); await b.ev('rm.act({ add: 5 })'); ok(await until(async () => (await a.ev('rm.state.n')) === 5 && (await b.ev('rm.state.n')) === 5, 2000), 'the relay goes silent: the game goes on over the side link'); for (const p of [a, b]) await p.ev('rm.net.links.forEach(l => { delete l.send; })');
    await a.ev('rm.net.breakSide()'); await sleep(100); const m = await burst(a, b, 40); ok(m >= 36, `the side link breaks: through the relay at once (${m} of 40)`); ok(await until(async () => (await a.ev('rm.way(him()).direct')) && (await b.ev('rm.way(him()).direct')), 25000), 'and a new one opens');
    const errs = [...a.errors, ...b.errors].filter(e => !/WebSocket|ERR_CONNECTION|net::/i.test(e)); ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); await a.ctx.close(); await b.ctx.close(); }
  { const { a, b } = await pair('Side links: one browser has no WebRTC', true); await sleep(3000); const n = await burst(a, b), m = await burst(b, a); ok(n === 60 && m === 60 && !(await a.ev('rm.way(him()).direct')), `everything goes through the relay (${n}, ${m} of 60)`); ok(await until(async () => { const w = await b.ev('rm.way(him())'); return w.rtt !== null && w.rtt < 300 && Math.abs(w.off) < 80; }, 9000), 'and they still know how far it is'); await a.ctx.close(); await b.ctx.close(); }

  const r = await game('The relay in use dies mid-game', both, { killBroker: true });

  console.log('\nHost leaves: the guest takes over');
  await r.b.ev('__room.act({ rematch: true })');
  ok(await until(async () => (await st(r.a))?.phase === 'play'), 'rematch started');
  await r.a.ev('__room.close()'); await r.a.ctx.close();
  ok(await until(async () => r.b.ev('__room.isHost()'), 20000), 'guest became host after the host left');
  await r.b.ctx.close();
} finally {
  await browser.close(); await closeServer(); await relays.close();
}
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
