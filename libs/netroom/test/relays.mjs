#!/usr/bin/env node
// Local stand-ins for NetRoom's public relays, because the sandbox can't reach the real ones:
// MQTT-over-WebSocket brokers (like EMQX/HiveMQ/Mosquitto) and a PeerJS signalling server.
// Needs `npm install` in this folder once.
//
//   node relays.mjs [mqttPorts] [peerPort]      default 9101,9102 and 9000
//   then open demo.html?local=9101,9102&peer=9000  (or call NetRoom.configure with those URLs)
//
// From a script: import { startRelays } from './relays.mjs';
//   const r = await startRelays({ mqtt: [9101, 9102], peer: 9000 });  r.stopMqtt(9101); await r.close();
import { WebSocketServer, createWebSocketStream } from 'ws';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);

export async function startRelays({ mqtt = [9101, 9102], peer = 9000 } = {}) {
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
  const stopMqtt = (port) => {
    const b = brokers.get(port); if (!b) return;
    for (const c of b.wss.clients) c.terminate();
    b.wss.close(); b.broker.close(); brokers.delete(port);
  };
  return {
    mqttUrls: mqtt.map(p => `ws://127.0.0.1:${p}/mqtt`),
    stopMqtt,
    async close() {
      for (const p of [...brokers.keys()]) stopMqtt(p);
      if (peerServer) await new Promise(r => { try { peerServer.closeAllConnections?.(); peerServer.close(() => r()); } catch (e) { r(); } setTimeout(r, 500); });
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mqtt = (process.argv[2] || '9101,9102').split(',').map(Number);
  const peer = +(process.argv[3] || 9000);
  await startRelays({ mqtt, peer });
  console.log(`MQTT relays on ${mqtt.map(p => 'ws://127.0.0.1:' + p + '/mqtt').join(', ')}; PeerJS on 127.0.0.1:${peer}`);
  console.log(`Open libs/netroom/demo.html?local=${mqtt.join(',')}&peer=${peer}  (Ctrl+C to stop)`);
}
