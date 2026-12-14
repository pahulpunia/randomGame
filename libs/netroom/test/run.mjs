#!/usr/bin/env node
// End-to-end test of NetRoom: two (or three) headless browsers play tic-tac-toe on demo.html through local
// relays, in several setups. Needs `npm install` in this folder once.   node libs/netroom/test/run.mjs
import { startRelays } from './relays.mjs';
import { launch, newPage, pageUrl, closeServer } from '../../tools/pw.mjs';

const MQ = [9101, 9102], PEER = 9000;
const relays = await startRelays({ mqtt: MQ, peer: PEER });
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

async function game(label, query, { killBroker = false } = {}) {
  console.log(`\n${label}`);
  const code = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const a = await player('Ann', code, query);
  await sleep(300);
  const b = await player('Bob', code, query);
  ok(await until(async () => (await a.ev('__room.people().length')) === 2 && (await b.ev('__room.people().length')) === 2), 'both players see each other');
  ok(await a.ev('__room.isHost()') && !(await b.ev('__room.isHost()')), 'first player is host');
  await a.ev('__room.act({ start: true })');
  ok(await until(async () => (await st(b))?.phase === 'play'), 'game starts for the guest');
  const t0 = Date.now();
  // Ann (X, seat 0) goes first: X takes 0, 1, 2; O takes 3, 4
  const moves = [[a, 0], [b, 3], [a, 1], [b, 4], [a, 2]];
  for (let i = 0; i < moves.length; i++) {
    const [p, cell] = moves[i];
    if (killBroker && i === 2) { relays.stopMqtt(MQ[0]); console.log('  (stopped one MQTT relay mid-game)'); }
    await p.ev(`__room.act({ cell: ${cell} })`);
    const seen = await until(async () => { const s = await st(a), t = await st(b); return s.cells[cell] !== -1 && t.cells[cell] !== -1; });
    if (!seen) { ok(false, `move ${i + 1} reached both players`); break; }
  }
  const sa = await st(a), sb = await st(b);
  ok(sa.phase === 'over' && sb.phase === 'over' && sa.winner === 0 && sb.winner === 0, `X wins on both screens (${Date.now() - t0} ms for 5 moves)`);
  const errs = [...a.errors, ...b.errors].filter(e => !/WebSocket|ERR_CONNECTION|peerjs|net::/i.test(e));
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  return { a, b, code };
}

const peerQ = `peer=${PEER}`;
try {
  let r = await game('All relays (2 MQTT + PeerJS)', `local=${MQ.join(',')}&${peerQ}`);
  await r.a.ctx.close(); await r.b.ctx.close();
  r = await game('MQTT only', `local=${MQ.join(',')}`);
  await r.a.ctx.close(); await r.b.ctx.close();
  r = await game('PeerJS only (no MQTT relay reachable)', `local=9999&${peerQ}`);
  await r.a.ctx.close(); await r.b.ctx.close();
  r = await game('One MQTT relay dies mid-game', `local=${MQ.join(',')}`, { killBroker: true });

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
