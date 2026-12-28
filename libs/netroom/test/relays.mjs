#!/usr/bin/env node
// Local stand-ins for NetRoom's public relays, because the sandbox can't reach the real ones:
// MQTT-over-WebSocket brokers (like EMQX/HiveMQ/Mosquitto), a PeerJS signalling server and a Nostr relay that
// checks event ids and signatures the way real relays do.
// Needs `npm install` in this folder once.
//
//   node relays.mjs [mqttPorts] [peerPort] [nostrPort]    default 9101,9102, 9000 and 9201
//   then open demo.html?local=9101,9102&nostr=9201&peer=9000  (or call NetRoom.configure with those URLs)
//
// From a script: import { startRelays } from './relays.mjs';
//   const r = await startRelays({ mqtt: [9101, 9102], peer: 9000 });  r.stopMqtt(9101); await r.close();
import { WebSocketServer, createWebSocketStream } from 'ws';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);

export async function startRelays({ mqtt = [9101, 9102], peer = 9000, nostr = [], torrent = [], rtdb = [] } = {}) {
  const { Aedes } = await import('aedes');
  const brokers = new Map();
  for (const port of mqtt) {
    const broker = await Aedes.createBroker();
    const wss = new WebSocketServer({ port, handleProtocols: () => 'mqtt' });
    wss.on('connection', (ws) => broker.handle(createWebSocketStream(ws)));
    await new Promise(r => wss.on('listening', r));
    brokers.set(port, { broker, wss });
  }
  let peerServer = null;
  if (peer) {
    const { PeerServer } = require('peer');
    peerServer = await new Promise(r => PeerServer({ port: peer, host: '127.0.0.1', path: '/' }, (server) => r(server)));
  }
  // Nostr (NIP-01): REQ/CLOSE subscriptions filtered by kinds and #t; EVENT checked (id = sha256 of the
  // serialised event, BIP-340 signature) and passed to every matching subscription, the sender's own included
  const nostrs = new Map();
  if (nostr.length) {
    const { schnorr } = await import('@noble/curves/secp256k1');
    const { createHash } = await import('node:crypto');
    for (const port of nostr) {
      const wss = new WebSocketServer({ port });
      const subs = new Map();   // ws -> Map(subId -> filter)
      const match = (f, ev) => (!f.kinds || f.kinds.includes(ev.kind)) && (!f['#t'] || ev.tags.some(t => t[0] === 't' && f['#t'].includes(t[1])));
      wss.on('connection', (ws) => {
        subs.set(ws, new Map());
        ws.on('close', () => subs.delete(ws));
        ws.on('message', (raw) => {
          let m; try { m = JSON.parse(raw); } catch (e) { return; }
          if (m[0] === 'REQ') { subs.get(ws).set(m[1], m[2] || {}); ws.send(JSON.stringify(['EOSE', m[1]])); }
          else if (m[0] === 'CLOSE') subs.get(ws).delete(m[1]);
          else if (m[0] === 'EVENT') {
            const ev = m[1];
            const id = createHash('sha256').update(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content])).digest('hex');
            let good = id === ev.id; try { good = good && schnorr.verify(ev.sig, ev.id, ev.pubkey); } catch (e) { good = false; }
            ws.send(JSON.stringify(['OK', ev.id, good, good ? '' : 'invalid: bad id or signature']));
            if (!good) return;
            for (const [c, list] of subs) for (const [sid, f] of list) if (match(f, ev)) c.send(JSON.stringify(['EVENT', sid, ev]));
          }
        });
      });
      await new Promise(r => wss.on('listening', r));
      nostrs.set(port, wss);
    }
  }
  // WebTorrent tracker (WebSocket): announces join a swarm per info_hash; each offer goes to a different other
  // peer in the swarm; an answer goes to the peer it's for. Enough to set up WebRTC links between browsers.
  const trackers = new Map();
  for (const port of torrent) {
    const wss = new WebSocketServer({ port });
    const swarms = new Map();   // info_hash -> Map(peer_id -> ws)
    wss.on('connection', (ws) => {
      ws.on('close', () => { for (const sw of swarms.values()) for (const [id, w] of sw) if (w === ws) sw.delete(id); });
      ws.on('message', (raw) => {
        let m; try { m = JSON.parse(raw); } catch (e) { return; }
        if (m.action !== 'announce' || !m.info_hash || !m.peer_id) return;
        const sw = swarms.get(m.info_hash) || new Map(); swarms.set(m.info_hash, sw); sw.set(m.peer_id, ws);
        if (m.answer && m.to_peer_id) { const to = sw.get(m.to_peer_id); if (to) to.send(JSON.stringify({ action: 'announce', info_hash: m.info_hash, peer_id: m.peer_id, answer: m.answer, offer_id: m.offer_id })); return; }
        ws.send(JSON.stringify({ action: 'announce', info_hash: m.info_hash, interval: 120, complete: 0, incomplete: sw.size }));
        const others = [...sw.entries()].filter(([id]) => id !== m.peer_id).sort(() => Math.random() - 0.5);
        (m.offers || []).forEach((o, i) => { const t = others[i]; if (t) t[1].send(JSON.stringify({ action: 'announce', info_hash: m.info_hash, peer_id: m.peer_id, offer: o.offer, offer_id: o.offer_id })); });
      });
    });
    await new Promise(r => wss.on('listening', r));
    trackers.set(port, wss);
  }
  // Firebase Realtime Database stand-ins (rtdb.mjs): for the 'rtdb' route
  const { startRtdb } = await import('./rtdb.mjs');
  const dbs = new Map();
  for (const port of rtdb) dbs.set(port, await startRtdb(port));
  const stopMqtt = (port) => {
    const b = brokers.get(port); if (!b) return;
    for (const c of b.wss.clients) c.terminate();
    b.wss.close(); b.broker.close(); brokers.delete(port);
  };
  return {
    mqttUrls: mqtt.map(p => `ws://127.0.0.1:${p}/mqtt`),
    stopMqtt,
    rtdb: (port) => dbs.get(port || rtdb[0]),
    async close() {
      for (const p of [...brokers.keys()]) stopMqtt(p);
      for (const w of [...nostrs.values(), ...trackers.values()]) { for (const c of w.clients) c.terminate(); w.close(); }
      for (const d of dbs.values()) await d.close();
      if (peerServer) await new Promise(r => { try { peerServer.closeAllConnections?.(); peerServer.close(() => r()); } catch (e) { r(); } setTimeout(r, 500); });
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mqtt = (process.argv[2] || '9101,9102').split(',').map(Number);
  const peer = +(process.argv[3] || 9000), nostr = +(process.argv[4] || 9201);
  await startRelays({ mqtt, peer, nostr: [nostr] });
  console.log(`MQTT relays on ${mqtt.map(p => 'ws://127.0.0.1:' + p + '/mqtt').join(', ')}; PeerJS on 127.0.0.1:${peer}; Nostr on ws://127.0.0.1:${nostr}`);
  console.log(`Open libs/netroom/demo.html?local=${mqtt.join(',')}&nostr=${nostr}&peer=${peer}  (Ctrl+C to stop)`);
}
