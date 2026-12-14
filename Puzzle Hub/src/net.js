/* ===== Multiplayer networking =====
   Every room connects through several independent services at the same time and sends each message
   through all of them. Copies are thrown away on arrival, so the game keeps going as long as ANY one
   of them is up:
     • three public MQTT brokers (EMQX, HiveMQ, Eclipse Mosquitto), used as plain message relays
     • PeerJS (a direct WebRTC link between browsers, set up through the PeerJS cloud server)          */
const NET_CFG = (() => {
  const cfg = {
    mqtt: [
      { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
      { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
      { name: 'Mosquitto', url: 'wss://test.mosquitto.org:8081/mqtt' }
    ],
    peer: {},
    peerLib: ['peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'],
    usePeer: true
  };
  try { const o = JSON.parse(localStorage.getItem('ph:netOverride') || 'null'); if (o) Object.assign(cfg, o); } catch (e) {}
  return cfg;
})();

function randId(n, abc = 'abcdefghijkmnpqrstuvwxyz23456789') {
  let s = ''; const a = new Uint32Array(n);
  try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < n; i++) a[i] = Math.random() * 1e9; }
  for (let i = 0; i < n; i++) s += abc[a[i] % abc.length];
  return s;
}

/* --- a tiny MQTT 3.1.1 client over WebSocket (QoS 0 is all a relay needs) --- */
const enc = new TextEncoder(), dec = new TextDecoder();
function mqttStr(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
function mqttPacket(type, body) {
  const len = []; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
  return out;
}
class MqttLink {
  constructor(name, url, topic, onMsg, onChange) {
    Object.assign(this, { name, url, topic, onMsg, onChange, up: false, closed: false, tries: 0 });
    this.connect();
  }
  connect() {
    if (this.closed) return;
    let ws;
    try { ws = new WebSocket(this.url, ['mqtt']); } catch (e) { this.retry(); return; }
    ws.binaryType = 'arraybuffer';
    this.ws = ws; this.buf = new Uint8Array(0);
    const giveUp = setTimeout(() => { if (!this.up) try { ws.close(); } catch (e) {} }, 9000);
    ws.onopen = () => {
      const id = 'ph' + randId(12);
      ws.send(mqttPacket(0x10, [...mqttStr('MQTT'), 4, 0x02, 0, 40, ...mqttStr(id)]));
    };
    ws.onmessage = (e) => this.feed(new Uint8Array(e.data));
    const lost = () => {
      if (this.ws !== ws) return;
      clearTimeout(giveUp); clearInterval(this.ping); this.ws = null;
      if (this.up) { this.up = false; this.onChange(); }
      this.retry();
    };
    ws.onclose = lost; ws.onerror = lost;
  }
  retry() {
    if (this.closed) return;
    this.tries++;
    clearTimeout(this.rt);
    this.rt = setTimeout(() => this.connect(), Math.min(20000, 1500 * this.tries) + Math.random() * 800);
  }
  feed(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length);
    let p = 0;
    while (p + 2 <= b.length) {
      let len = 0, mul = 1, q = p + 1, ok = false;
      while (q < b.length) { const d = b[q++]; len += (d & 127) * mul; mul *= 128; if (!(d & 128)) { ok = true; break; } }
      if (!ok || q + len > b.length) break;
      this.packet(b[p], b.subarray(q, q + len));
      p = q + len;
    }
    this.buf = b.slice(p);
  }
  packet(head, body) {
    const type = head >> 4;
    if (type === 2) {                       // CONNACK
      if (body[1] !== 0) { try { this.ws.close(); } catch (e) {} return; }
      this.ws.send(mqttPacket(0x82, [0, 1, ...mqttStr(this.topic), 0]));
      clearInterval(this.ping);
      this.ping = setInterval(() => { try { this.ws && this.ws.send(new Uint8Array([0xc0, 0])); } catch (e) {} }, 25000);
    } else if (type === 9) {                // SUBACK
      this.tries = 0;
      if (!this.up) { this.up = true; this.onChange(); }
    } else if (type === 3) {                // PUBLISH
      const tl = (body[0] << 8) | body[1];
      let o = 2 + tl; if ((head >> 1) & 3) o += 2;
      try { this.onMsg(dec.decode(body.subarray(o))); } catch (e) {}
    }
  }
  send(text) {
    if (!this.up || !this.ws) return;
    try { this.ws.send(mqttPacket(0x30, [...mqttStr(this.topic), ...enc.encode(text)])); } catch (e) {}
  }
  close() {
    this.closed = true; clearTimeout(this.rt); clearInterval(this.ping);
    const ws = this.ws; this.ws = null; this.up = false;
    if (ws) try { ws.send(new Uint8Array([0xe0, 0])); ws.close(); } catch (e) {}
  }
}

/* --- PeerJS: the first player in a room claims a fixed "hub" id, everyone else connects to it --- */
let peerLibPromise = null;
function loadPeerLib() {
  if (window.Peer) return Promise.resolve();
  if (peerLibPromise) return peerLibPromise;
  peerLibPromise = (async () => {
    for (const src of NET_CFG.peerLib) {
      const ok = await new Promise((res) => {
        const s = document.createElement('script');
        s.src = src; s.async = true;
        const t = setTimeout(() => res(false), 8000);
        s.onload = () => { clearTimeout(t); res(!!window.Peer); };
        s.onerror = () => { clearTimeout(t); s.remove(); res(false); };
        document.head.appendChild(s);
      });
      if (ok) return;
    }
    throw new Error('PeerJS unavailable');
  })();
  peerLibPromise.catch(() => { peerLibPromise = null; });
  return peerLibPromise;
}
class PeerLink {
  constructor(hubId, onMsg, onChange) {
    Object.assign(this, { name: 'Direct', hubId, onMsg, onChange, up: false, closed: false, conns: [], tries: 0 });
    loadPeerLib().then(() => this.claim()).catch(() => this.later(30000));
  }
  later(ms) { if (this.closed) return; clearTimeout(this.rt); this.rt = setTimeout(() => loadPeerLib().then(() => this.claim()).catch(() => this.later(30000)), ms); }
  reset() {
    this.conns.forEach(c => { try { c.close(); } catch (e) {} }); this.conns = [];
    if (this.peer) try { this.peer.destroy(); } catch (e) {}
    this.peer = null; this.setUp();
  }
  setUp() { const u = this.conns.some(c => c.open); if (u !== this.up) { this.up = u; this.onChange(); } }
  claim() {
    if (this.closed) return;
    this.reset();
    const p = new Peer(this.hubId, Object.assign({ debug: 0 }, NET_CFG.peer));
    this.peer = p; this.role = 'hub';
    p.on('open', () => { this.tries = 0; });
    p.on('connection', (c) => this.add(c));
    p.on('disconnected', () => { if (!this.closed && this.peer === p) try { p.reconnect(); } catch (e) {} });
    p.on('error', (err) => {
      if (this.peer !== p) return;
      if (err && err.type === 'unavailable-id') this.join();
      else if (err && err.type === 'peer-unavailable') { /* the hub went away; claim() runs on close */ }
      else { this.tries++; this.later(Math.min(30000, 3000 * this.tries)); }
    });
  }
  join() {
    if (this.closed) return;
    this.reset();
    const p = new Peer(Object.assign({ debug: 0 }, NET_CFG.peer));
    this.peer = p; this.role = 'guest';
    p.on('open', () => {
      const c = p.connect(this.hubId, { reliable: true, serialization: 'json' });
      this.add(c);
      const t = setTimeout(() => { if (!c.open && this.peer === p) { this.tries++; this.later(Math.min(30000, 4000 * this.tries)); } }, 12000);
      c.on('open', () => { clearTimeout(t); this.tries = 0; });
      c.on('close', () => { if (this.peer === p) this.later(800 + Math.random() * 1500); });
    });
    p.on('error', (err) => {
      if (this.peer !== p) return;
      this.tries++; this.later(err && err.type === 'peer-unavailable' ? 600 + Math.random() * 1200 : Math.min(30000, 3000 * this.tries));
    });
  }
  add(c) {
    this.conns.push(c);
    c.on('open', () => this.setUp());
    c.on('data', (d) => {
      if (typeof d !== 'string') return;
      if (this.role === 'hub') this.conns.forEach(o => { if (o !== c && o.open) try { o.send(d); } catch (e) {} });
      this.onMsg(d);
    });
    const gone = () => { this.conns = this.conns.filter(x => x !== c); this.setUp(); };
    c.on('close', gone); c.on('error', gone);
  }
  send(text) { this.conns.forEach(c => { if (c.open) try { c.send(text); } catch (e) {} }); }
  close() { this.closed = true; clearTimeout(this.rt); this.reset(); }
}

/* --- a room: every link at once, duplicates dropped --- */
const Net = {
  myId() {
    let id = null;
    try { id = sessionStorage.getItem('ph:mp:id'); } catch (e) {}
    if (!id) { id = randId(10); try { sessionStorage.setItem('ph:mp:id', id); } catch (e) {} }
    return id;
  },
  open(game, code, onMsg, onLinks) {
    const me = Net.myId();
    const topic = `puzzlehub/v1/${game}/${code.toLowerCase()}`;
    const seen = new Map(); let seq = 0;
    const take = (raw) => {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m.i !== 'string' || seen.has(m.i)) return;
      seen.set(m.i, 1); if (seen.size > 4000) seen.delete(seen.keys().next().value);
      if (m.f !== me) onMsg(m);
    };
    const changed = () => onLinks && onLinks();
    const links = NET_CFG.mqtt.map(b => new MqttLink(b.name, b.url, topic, take, changed));
    if (NET_CFG.usePeer) links.push(new PeerLink(`ph1-${game}-${code}`.toLowerCase(), take, changed));
    return {
      id: me, links,
      send(k, d) {
        const m = { i: me + '.' + Date.now().toString(36) + '.' + (++seq), f: me, k, d };
        const s = JSON.stringify(m); seen.set(m.i, 1);
        links.forEach(l => l.send(s));
      },
      upCount() { return links.filter(l => l.up).length; },
      close() { links.forEach(l => l.close()); }
    };
  }
};
