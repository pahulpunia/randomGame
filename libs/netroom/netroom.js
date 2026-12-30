/* NetRoom: free, serverless multiplayer for the games in this repo (one <script> tag, no build step).

   A room talks through ONE route at a time. Opening a room tries every route at once, uses the one the room is
   already on (other players answer there), or for a new room the first route in the list that connects, and closes
   the rest. If the route drops, it looks again; while nobody else is in the room it keeps glancing at the other
   routes now and then, in case the others ended up somewhere else. Players can pick a route themselves
   (NetRoom.prefer(name), or the ready-made NetRoom.picker(room) drop-down); switching in a room brings the
   players on Auto along. Routes:
     - public MQTT brokers used as plain message relays: EMQX, HiveMQ, Eclipse (port 443, gets through strict
       networks that block the others' ports) and Mosquitto
     - PeerJS: a direct WebRTC link between browsers, set up through the PeerJS cloud server
     - WebTorrent trackers and Nostr relays (see below, when those link types are present in this file)

   Real-time games can also ask for side links (fast: true): players who have met in a room then link their browsers
   directly as well, and messages go both ways at once (see SideLink below).

   Two levels:
     NetRoom.open({ app, game, code, onMsg, onLinks, fast })   -> raw room: send(kind, data) to everyone
     NetRoom.session(def, code, name, onChange, opts)     -> shared game state with an automatic host:
        the earliest player still here applies moves (def.reduce) and broadcasts the state; if they
        leave, the next player carries on. Same interface for one device: NetRoom.local(def, names, onChange)

   See README.md in this folder for the full API and a worked example (demo.html).
   Settings can be changed per page with NetRoom.configure({...}) or for testing with
   localStorage['netroom:override'] = JSON.stringify({ routes: [{ name, type: 'mqtt', url }] }).
   Licence: same as the rest of this repo. PeerJS (peerjs.min.js, MIT) is loaded on demand.            */
(function (root) {
  'use strict';
  const here = (() => { try { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*([?#].*)?$/, '') : ''; } catch (e) { return ''; } })();

  const CFG = {
    // in order of preference for a new room (Auto picks the first that connects)
    routes: [
      { name: 'EMQX', type: 'mqtt', url: 'wss://broker.emqx.io:8084/mqtt' },
      { name: 'HiveMQ', type: 'mqtt', url: 'wss://broker.hivemq.com:8884/mqtt' },
      { name: 'Eclipse', type: 'mqtt', url: 'wss://mqtt.eclipseprojects.io:443/mqtt' },
      { name: 'Mosquitto', type: 'mqtt', url: 'wss://test.mosquitto.org:8081/mqtt' },
      { name: 'Firebase', type: 'rtdb', url: 'https://random-games-52288-default-rtdb.firebaseio.com', key: 'AIzaSyB9x-0_duqK9fJQWh4XFdQry4Jt2qYfCdI' },
      { name: 'Nostr Damus', type: 'nostr', url: 'wss://relay.damus.io' },
      { name: 'Nostr nos.lol', type: 'nostr', url: 'wss://nos.lol' },
      { name: 'Nostr Primal', type: 'nostr', url: 'wss://relay.primal.net' },
      { name: 'PeerJS', type: 'peer' },
      { name: 'WebTorrent', type: 'torrent', url: 'wss://tracker.openwebtorrent.com' },
      { name: 'WebTorrent 2', type: 'torrent', url: 'wss://tracker.webtorrent.dev' }
    ],
    route: null,                            // a route name: use only that one (a player's own choice, prefer(), wins)
    direct: false,                          // true: try the browser-to-browser routes first (lower latency, for real-time games)
    probe: 1500,                            // after the first route connects, wait this long for the room to answer on another
    probeMax: 4000,                         // ...but no longer than this for a route listed earlier that is still connecting
    search: 12000,                          // while alone in a room, look for it on the other routes this often
    peer: {},                               // options passed to new Peer() (host, port, path, secure... for a custom PeerJS server)
    // the copy next to this file (pasted into a built page, that's the repo's copy as seen from a game folder), then CDNs
    peerLib: [here ? here + 'peerjs.min.js' : '../libs/netroom/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'],
    ice: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }],   // for WebRTC links
    hostTimeout: 11000,                     // a player silent this long no longer counts as present (so can't be host)
    tick: 2500                              // how often everyone says hello and the host re-sends the state
  };
  // Older settings still work: mqtt: [{ name, url }] replaces the MQTT routes, usePeer: false drops PeerJS.
  function applyCfg(o) {
    if (!o || typeof o !== 'object') return;
    const { mqtt, usePeer, ...rest } = o;
    Object.assign(CFG, rest);
    if (mqtt) CFG.routes = [...mqtt.map(b => ({ name: b.name, type: 'mqtt', url: b.url })), ...CFG.routes.filter(r => r.type !== 'mqtt')];
    if (usePeer === false) CFG.routes = CFG.routes.filter(r => r.type !== 'peer');
    if (usePeer === true && !CFG.routes.some(r => r.type === 'peer')) CFG.routes.push({ name: 'PeerJS', type: 'peer' });
  }
  try { applyCfg(JSON.parse(localStorage.getItem('netroom:override') || 'null')); } catch (e) {}
  function configure(o) { applyCfg(o); return CFG; }
  const DIRECT = { peer: 1, torrent: 1 };
  const routeOrder = () => CFG.direct ? [...CFG.routes.filter(r => DIRECT[r.type]), ...CFG.routes.filter(r => !DIRECT[r.type])] : CFG.routes.slice();
  // a player's own choice of route (kept in this browser); null = Auto
  function prefer(name) { try { if (name && name !== 'auto') localStorage.setItem('netroom:route', name); else localStorage.removeItem('netroom:route'); } catch (e) {} }
  function preferred() {
    let p = null; try { p = localStorage.getItem('netroom:route'); } catch (e) {}
    const ok = n => n && CFG.routes.some(r => r.name === n);
    return ok(p) ? p : ok(CFG.route) ? CFG.route : null;
  }

  function randId(n, abc = 'abcdefghijkmnpqrstuvwxyz23456789') {
    let s = ''; const a = new Uint32Array(n);
    try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < n; i++) a[i] = Math.random() * 1e9; }
    for (let i = 0; i < n; i++) s += abc[a[i] % abc.length];
    return s;
  }
  const ROOM_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = (n = 4) => randId(n, ROOM_ABC);

  // Small seeded random generator (mulberry32): returns a function giving floats in [0, 1).
  function rng(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const SLOW = 12000;   // bytes still waiting to leave: with more than this, messages sent with { fast: true } are left out (they would only arrive too late)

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
      Object.assign(this, { name, url, topic, onMsg, onChange, up: false, failed: false, closed: false, tries: 0 });
      this.connect();
    }
    connect() {
      if (this.closed) return;
      let ws;
      try { ws = new WebSocket(this.url, ['mqtt']); } catch (e) { this.retry(); return; }
      ws.binaryType = 'arraybuffer';
      this.ws = ws; this.buf = new Uint8Array(0);
      const giveUp = setTimeout(() => { if (!this.up) try { ws.close(); } catch (e) {} }, 9000);
      ws.onopen = () => ws.send(mqttPacket(0x10, [...mqttStr('MQTT'), 4, 0x02, 0, 40, ...mqttStr('nr' + randId(12))]));
      ws.onmessage = (e) => this.feed(new Uint8Array(e.data));
      const lost = () => {
        if (this.ws !== ws) return;
        clearTimeout(giveUp); clearInterval(this.ping); this.ws = null;
        if (this.up) { this.up = false; this.onChange(); } else if (!this.failed) { this.failed = true; this.onChange(); }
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
        if (!this.up) { this.up = true; this.failed = false; this.onChange(); }
      } else if (type === 3) {                // PUBLISH
        const tl = (body[0] << 8) | body[1];
        let o = 2 + tl; if ((head >> 1) & 3) o += 2;
        try { this.onMsg(dec.decode(body.subarray(o))); } catch (e) {}
      }
    }
    get ready() { return this.up; }
    send(text, quick) {
      if (!this.up || !this.ws || quick && this.ws.bufferedAmount > SLOW) return;
      try { this.ws.send(mqttPacket(0x30, [...mqttStr(this.topic), ...enc.encode(text)])); } catch (e) {}
    }
    close() {
      this.closed = true; clearTimeout(this.rt); clearInterval(this.ping);
      const ws = this.ws; this.ws = null; this.up = false;
      if (ws) try { ws.send(new Uint8Array([0xe0, 0])); ws.close(); } catch (e) {}
    }
  }

  /* --- Nostr relays as message relays (wss on port 443, so they get through strict networks) ---
     Every message is an ephemeral event (kind 20390, not stored) tagged with a hash of the room's topic, signed with
     a throwaway key (BIP-340 Schnorr on secp256k1, below). A link counts as ready once one of its own events comes
     back, which proves this relay accepts and passes on ours. */
  const sha256 = (() => {
    const K = [], H0 = []; let n = 2;
    const frac = x => ((x - Math.floor(x)) * 4294967296) >>> 0;
    for (let found = 0; found < 64; n++) { let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; } if (!prime) continue; if (found < 8) H0.push(frac(Math.pow(n, 1 / 2))); K.push(frac(Math.pow(n, 1 / 3))); found++; }
    const W = new Uint32Array(64);
    return function (data) {
      const len = data.length, total = ((len + 9 + 63) >> 6) << 6, buf = new Uint8Array(total);
      buf.set(data); buf[len] = 0x80; const bits = len * 8;
      const dv = new DataView(buf.buffer); dv.setUint32(total - 4, bits >>> 0); dv.setUint32(total - 8, Math.floor(bits / 4294967296));
      const h = H0.slice();
      for (let o = 0; o < total; o += 64) {
        for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
        for (let i = 16; i < 64; i++) {
          const a = W[i - 15], b = W[i - 2];
          W[i] = (W[i - 16] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + W[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10))) >>> 0;
        }
        let [A, B, C, D, E, F, G, Hh] = h;
        for (let i = 0; i < 64; i++) {
          const t1 = (Hh + (((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7))) + ((E & F) ^ (~E & G)) + K[i] + W[i]) >>> 0;
          const t2 = ((((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10))) + ((A & B) ^ (A & C) ^ (B & C))) >>> 0;
          Hh = G; G = F; F = E; E = (D + t1) >>> 0; D = C; C = B; B = A; A = (t1 + t2) >>> 0;
        }
        h[0] = (h[0] + A) >>> 0; h[1] = (h[1] + B) >>> 0; h[2] = (h[2] + C) >>> 0; h[3] = (h[3] + D) >>> 0;
        h[4] = (h[4] + E) >>> 0; h[5] = (h[5] + F) >>> 0; h[6] = (h[6] + G) >>> 0; h[7] = (h[7] + Hh) >>> 0;
      }
      const out = new Uint8Array(32), ov = new DataView(out.buffer); h.forEach((x, i) => ov.setUint32(i * 4, x)); return out;
    };
  })();
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
  const Schnorr = (() => {
    const P = 2n ** 256n - 0x1000003D1n, N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
    const G = [0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n, 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n, 1n];
    const md = (a, m = P) => { const r = a % m; return r >= 0n ? r : r + m; };
    const inv = (a, m = P) => { let lm = 1n, hm = 0n, lo = md(a, m), hi = m; while (lo > 1n) { const r = hi / lo; [lm, hm] = [hm - lm * r, lm]; [lo, hi] = [hi - lo * r, lo]; } return md(lm, m); };
    const dbl = ([X, Y, Z]) => { if (Z === 0n || Y === 0n) return [0n, 1n, 0n]; const YY = md(Y * Y), S = md(4n * X * YY), M = md(3n * X * X), X3 = md(M * M - 2n * S); return [X3, md(M * (S - X3) - 8n * YY * YY), md(2n * Y * Z)]; };
    const add = (p, q) => {
      if (p[2] === 0n) return q; if (q[2] === 0n) return p;
      const [X1, Y1, Z1] = p, [X2, Y2, Z2] = q, Z1Z1 = md(Z1 * Z1), Z2Z2 = md(Z2 * Z2), U1 = md(X1 * Z2Z2), U2 = md(X2 * Z1Z1), S1 = md(Y1 * Z2 * Z2Z2), S2 = md(Y2 * Z1 * Z1Z1);
      if (U1 === U2) return S1 === S2 ? dbl(p) : [0n, 1n, 0n];
      const H = md(U2 - U1), R = md(S2 - S1), HH = md(H * H), HHH = md(H * HH), V = md(U1 * HH), X3 = md(R * R - HHH - 2n * V);
      return [X3, md(R * (V - X3) - S1 * HHH), md(H * Z1 * Z2)];
    };
    const mulG = (k) => { let r = [0n, 1n, 0n], q = G; while (k > 0n) { if (k & 1n) r = add(r, q); q = dbl(q); k >>= 1n; } const zi = inv(r[2]), z2 = md(zi * zi); return [md(r[0] * z2), md(r[1] * z2 * zi)]; };
    const b32 = n => { const o = new Uint8Array(32); for (let i = 31; i >= 0; i--) { o[i] = Number(n & 255n); n >>= 8n; } return o; };
    const num = b => BigInt('0x' + (hex(b) || '0'));
    const tagged = (tag, ...m) => { const t = sha256(new TextEncoder().encode(tag)); return sha256(cat(t, t, ...m)); };
    const rand32 = () => { const b = new Uint8Array(32); try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < 32; i++) b[i] = Math.random() * 256; } return b; };
    function key() { let d = 0n; while (d <= 0n || d >= N) d = num(rand32()); const [x, y] = mulG(d); return { d: (y & 1n) ? N - d : d, px: b32(x), pub: hex(b32(x)) }; }
    function sign(msg, k) {
      const t = b32(k.d).map((x, i) => x ^ tagged('BIP0340/aux', rand32())[i]);
      const k0 = md(num(tagged('BIP0340/nonce', t, k.px, msg)), N); if (k0 === 0n) throw new Error('bad nonce');
      const [rx, ry] = mulG(k0), kk = (ry & 1n) ? N - k0 : k0, e = md(num(tagged('BIP0340/challenge', b32(rx), k.px, msg)), N);
      return hex(cat(b32(rx), b32(md(kk + e * k.d, N))));
    }
    return { key, sign };
  })();
  const NOSTR_KIND = 20390;
  class NostrLink {
    constructor(name, url, topic, onMsg, onChange) {
      Object.assign(this, { name, url, onMsg, onChange, up: false, failed: false, closed: false, tries: 0 });
      this.tag = 'nr-' + hex(sha256(enc.encode(topic))).slice(0, 24);
      this.connect();
    }
    connect() {
      if (this.closed) return;
      let ws; try { ws = new WebSocket(this.url); } catch (e) { this.retry(); return; }
      this.ws = ws; this.sub = 'nr' + randId(10); this.ping = 'ping:' + randId(12);
      const giveUp = setTimeout(() => { if (!this.up) try { ws.close(); } catch (e) {} }, 9000);
      ws.onopen = () => {
        try { this.key = this.key || Schnorr.key(); } catch (e) { ws.close(); return; }
        ws.send(JSON.stringify(['REQ', this.sub, { kinds: [NOSTR_KIND], '#t': [this.tag], since: Math.floor(Date.now() / 1000) - 10 }]));
        this.publish(this.ping);
      };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!Array.isArray(m)) return;
        if (m[0] === 'EVENT' && m[1] === this.sub && m[2] && typeof m[2].content === 'string') {
          const c = m[2].content;
          if (c === this.ping) { clearTimeout(giveUp); if (!this.up) { this.up = true; this.failed = false; this.tries = 0; this.onChange(); } return; }
          if (c[0] === '{') try { this.onMsg(c); } catch (x) {}
        } else if (m[0] === 'CLOSED' && m[1] === this.sub) try { ws.close(); } catch (x) {}
      };
      const lost = () => {
        if (this.ws !== ws) return;
        clearTimeout(giveUp); this.ws = null;
        if (this.up) { this.up = false; this.onChange(); } else if (!this.failed) { this.failed = true; this.onChange(); }
        this.retry();
      };
      ws.onclose = lost; ws.onerror = lost;
    }
    retry() { if (this.closed) return; this.tries++; clearTimeout(this.rt); this.rt = setTimeout(() => this.connect(), Math.min(20000, 1500 * this.tries) + Math.random() * 800); }
    publish(content) {
      const ws = this.ws; if (!ws || ws.readyState !== 1 || !this.key) return;
      const ev = { pubkey: this.key.pub, created_at: Math.floor(Date.now() / 1000), kind: NOSTR_KIND, tags: [['t', this.tag]], content };
      const id = sha256(enc.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content])));
      ev.id = hex(id); ev.sig = Schnorr.sign(id, this.key);
      try { ws.send(JSON.stringify(['EVENT', ev])); } catch (e) {}
    }
    get ready() { return this.up; }
    send(text, quick) { if (this.up && !(quick && this.ws && this.ws.bufferedAmount > SLOW)) this.publish(text); }
    close() {
      this.closed = true; clearTimeout(this.rt);
      const ws = this.ws; this.ws = null; this.up = false;
      if (ws) try { if (ws.readyState === 1) ws.send(JSON.stringify(['CLOSE', this.sub])); ws.close(); } catch (e) {}
    }
  }

  /* --- WebTorrent trackers: direct WebRTC links between every pair of players, set up through a public tracker ---
     The room is a "swarm" named after a hash of its topic. Each player posts a few WebRTC offers to the tracker,
     which hands them to others in the swarm; their answers come back the same way, and from then on the browsers
     talk directly (data channels), every player to every other. */
  const gather = (pc) => new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 2500);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
  class TorrentLink {
    constructor(name, url, topic, onMsg, onChange) {
      Object.assign(this, { name, url, onMsg, onChange, up: false, ready: false, failed: false, closed: false, tries: 0, peers: new Map(), offers: new Map(), answering: new Set() });
      this.pid = randId(20, 'abcdefghijklmnopqrstuvwxyz0123456789');
      this.hash = ('nr' + hex(sha256(enc.encode(topic)))).slice(0, 20);
      this.connect();
    }
    connect() {
      if (this.closed) return;
      if (typeof RTCPeerConnection === 'undefined') { this.failed = true; this.onChange(); return; }
      let ws; try { ws = new WebSocket(this.url); } catch (e) { this.retry(); return; }
      this.ws = ws; this.first = true;
      const giveUp = setTimeout(() => { if (!this.ready) try { ws.close(); } catch (e) {} }, 9000);
      ws.onopen = () => { this.announce(); clearInterval(this.iv); this.iv = setInterval(() => this.announce(), 6000); };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!m || m.info_hash !== this.hash) return;
        if (m.interval !== undefined || m.complete !== undefined || m.incomplete !== undefined) { clearTimeout(giveUp); if (!this.ready) { this.ready = true; this.failed = false; this.tries = 0; this.onChange(); } }
        if (m.offer && m.peer_id && m.peer_id !== this.pid) this.answer(m);
        if (m.answer && m.offer_id) this.accept(m);
      };
      const lost = () => {
        if (this.ws !== ws) return;
        clearTimeout(giveUp); clearInterval(this.iv); this.ws = null;
        if (this.ready) { this.ready = false; this.onChange(); } else if (!this.failed) { this.failed = true; this.onChange(); }
        this.retry();
      };
      ws.onclose = lost; ws.onerror = lost;
    }
    retry() { if (this.closed) return; this.tries++; clearTimeout(this.rt); this.rt = setTimeout(() => this.connect(), Math.min(20000, 1500 * this.tries) + Math.random() * 800); }
    async announce() {
      const ws = this.ws; if (!ws || ws.readyState !== 1 || this.busy) return;
      this.busy = true;
      try {
        const now = Date.now();
        for (const [id, o] of this.offers) if (now - o.t > 30000) { try { o.pc.close(); } catch (e) {} this.offers.delete(id); }
        const open = [...this.peers.values()].filter(p => p.open).length, want = open < 8 ? 3 : 0, offers = [];
        for (let i = 0; i < want && this.offers.size < 9; i++) {
          const pc = new RTCPeerConnection({ iceServers: CFG.ice }), dc = pc.createDataChannel('nr', { ordered: true });
          await pc.setLocalDescription(await pc.createOffer()); await gather(pc);
          const id = randId(20, 'abcdefghijklmnopqrstuvwxyz0123456789');
          this.offers.set(id, { pc, dc, t: Date.now() }); offers.push({ offer: { type: 'offer', sdp: pc.localDescription.sdp }, offer_id: id });
        }
        if (this.ws !== ws || ws.readyState !== 1) return;
        const m = { action: 'announce', info_hash: this.hash, peer_id: this.pid, numwant: offers.length, uploaded: 0, downloaded: 0, left: 1, offers };
        if (this.first) { m.event = 'started'; this.first = false; }
        ws.send(JSON.stringify(m));
      } catch (e) {} finally { this.busy = false; }
    }
    async answer(m) {
      const from = m.peer_id, have = this.peers.get(from);
      if ((have && have.open) || this.answering.has(from)) return;
      this.answering.add(from);
      try {
        const pc = new RTCPeerConnection({ iceServers: CFG.ice });
        pc.ondatachannel = (e) => this.wire(from, pc, e.channel);
        await pc.setRemoteDescription(m.offer); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc);
        const ws = this.ws; if (ws && ws.readyState === 1) ws.send(JSON.stringify({ action: 'announce', info_hash: this.hash, peer_id: this.pid, to_peer_id: from, answer: { type: 'answer', sdp: pc.localDescription.sdp }, offer_id: m.offer_id }));
        setTimeout(() => { this.answering.delete(from); if (!(this.peers.get(from) || {}).open) try { pc.close(); } catch (e) {} }, 15000);
      } catch (e) { this.answering.delete(from); }
    }
    accept(m) {
      const o = this.offers.get(m.offer_id); if (!o) return;
      this.offers.delete(m.offer_id);
      const have = this.peers.get(m.peer_id);
      if (have && have.open) { try { o.pc.close(); } catch (e) {} return; }
      o.pc.setRemoteDescription(m.answer).then(() => this.wire(m.peer_id, o.pc, o.dc)).catch(() => { try { o.pc.close(); } catch (e) {} });
    }
    wire(pid, pc, dc) {
      const p = { pc, dc, open: false };
      dc.onopen = () => {
        const have = this.peers.get(pid);
        if (have && have.open && have !== p) { try { pc.close(); } catch (e) {} return; }   // already linked the other way
        this.peers.set(pid, p); p.open = true; this.setUp();
      };
      dc.onmessage = (e) => { if (typeof e.data === 'string') try { this.onMsg(e.data); } catch (x) {} };
      const gone = () => { if (this.peers.get(pid) === p) { this.peers.delete(pid); this.setUp(); } };
      dc.onclose = gone;
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') gone(); };
    }
    setUp() { const u = [...this.peers.values()].some(p => p.open); if (u !== this.up) { this.up = u; this.onChange(); } }
    send(text, quick) { for (const p of this.peers.values()) if (p.open && p.dc.readyState === 'open' && !(quick && p.dc.bufferedAmount > SLOW)) try { p.dc.send(text); } catch (e) {} }
    close() {
      this.closed = true; clearTimeout(this.rt); clearInterval(this.iv);
      const ws = this.ws; this.ws = null; this.ready = this.up = false;
      if (ws) try { ws.close(); } catch (e) {}
      for (const p of this.peers.values()) try { p.pc.close(); } catch (e) {}
      for (const o of this.offers.values()) try { o.pc.close(); } catch (e) {}
      this.peers.clear(); this.offers.clear();
    }
  }

  /* --- PeerJS: the first player in a room claims a fixed "hub" id, everyone else connects to it --- */
  let peerLibPromise = null;
  function loadPeerLib() {
    if (root.Peer) return Promise.resolve();
    if (peerLibPromise) return peerLibPromise;
    peerLibPromise = (async () => {
      for (const src of CFG.peerLib) {
        if (!src) continue;
        const ok = await new Promise((res) => {
          const s = document.createElement('script');
          s.src = src; s.async = true;
          const t = setTimeout(() => res(false), 8000);
          s.onload = () => { clearTimeout(t); res(!!root.Peer); };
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
    constructor(hubId, onMsg, onChange, name = 'PeerJS') {
      Object.assign(this, { name, hubId, onMsg, onChange, up: false, ready: false, failed: false, closed: false, conns: [], tries: 0 });
      loadPeerLib().then(() => this.claim()).catch(() => { this.failed = true; this.onChange(); this.later(30000); });
    }
    later(ms) { if (this.closed) return; clearTimeout(this.rt); this.rt = setTimeout(() => loadPeerLib().then(() => this.claim()).catch(() => this.later(30000)), ms); }
    reset() {
      this.conns.forEach(c => { try { c.close(); } catch (e) {} }); this.conns = [];
      if (this.peer) try { this.peer.destroy(); } catch (e) {}
      this.peer = null; if (this.ready) { this.ready = false; this.onChange(); } this.setUp();
    }
    setUp() { const u = this.conns.some(c => c.open); if (u !== this.up) { this.up = u; this.onChange(); } }
    claim() {
      if (this.closed) return;
      this.reset();
      const p = new root.Peer(this.hubId, Object.assign({ debug: 0 }, CFG.peer));
      this.peer = p; this.role = 'hub';
      p.on('open', () => { this.tries = 0; this.ready = true; this.failed = false; this.onChange(); });
      p.on('connection', (c) => this.add(c));
      p.on('disconnected', () => { if (!this.closed && this.peer === p) try { p.reconnect(); } catch (e) {} });
      p.on('error', (err) => {
        if (this.peer !== p) return;
        if (err && err.type === 'unavailable-id') this.join();
        else if (err && err.type === 'peer-unavailable') { /* the hub went away; claim() runs on close */ }
        else { this.tries++; this.failed = true; this.onChange(); this.later(Math.min(30000, 3000 * this.tries)); }
      });
    }
    join() {
      if (this.closed) return;
      this.reset();
      const p = new root.Peer(Object.assign({ debug: 0 }, CFG.peer));
      this.peer = p; this.role = 'guest';
      p.on('open', () => {
        this.ready = true; this.failed = false; this.onChange();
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
    send(text, quick) { this.conns.forEach(c => { if (c.open && !(quick && c.dataChannel && c.dataChannel.bufferedAmount > SLOW)) try { c.send(text); } catch (e) {} }); }
    close() { this.closed = true; clearTimeout(this.rt); this.reset(); }
  }

  /* --- a raw room: one route at a time (see the top of this file) --- */
  function myId(app) {
    const k = 'netroom:id:' + app;
    let id = null;
    try { id = sessionStorage.getItem(k); } catch (e) {}
    if (!id) { id = randId(10); try { sessionStorage.setItem(k, id); } catch (e) {} }
    return id;
  }
  /* --- Firebase Realtime Database as a message relay (the site's own Firebase project, https on port 443) ---
     REST only, no SDK: an EventSource stream of relay/<room>, and one PATCH per batch of messages into this link's
     own node, whose 8 slots are reused in turn (a room never grows; a late joiner sees at most the last few).
     Signs in anonymously with Identity Toolkit's REST API; the refresh token stays in localStorage, so a browser is
     one anonymous user. The rules (libs/account/database.rules.json) let anyone signed in read a room, write only
     their own node, and clear a node nobody has written to for an hour. Ready once our first write is accepted.
     Route: { name, type: 'rtdb', url: database URL, key: web API key, auth: Auth emulator URL (tests only) }.
     link.why says what went wrong last ('sign-in: ADMIN_ONLY_OPERATION' = Anonymous sign-in is off in the console,
     'database: Permission denied' = the rules aren't in), for the connection checks.                               */
  const fbAuth = (() => {
    const mem = {}, STORE = 'netroom:fb-anon';   // api key -> { id, uid, exp } or { wait }
    const load = (k) => { try { return (JSON.parse(localStorage.getItem(STORE)) || {})[k] || null; } catch (e) { return null; } };
    const save = (k, v) => { try { const o = JSON.parse(localStorage.getItem(STORE)) || {}; o[k] = v; localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) {} };
    const host = (r, h) => (r.auth ? String(r.auth).replace(/\/+$/, '') + '/' + h : 'https://' + h);
    async function post(url, body, form) {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + res.status);
      return j;
    }
    const id = (r) => (r.auth ? r.auth + '|' : '') + r.key;   // one anonymous user per project (and per stand-in, in tests)
    async function fresh(r) {
      const refresh = load(id(r));
      if (refresh) {
        try {
          const j = await post(host(r, 'securetoken.googleapis.com') + '/v1/token?key=' + r.key, { grant_type: 'refresh_token', refresh_token: refresh }, true);
          save(id(r), j.refresh_token);
          return { id: j.id_token, uid: j.user_id, exp: Date.now() + (+j.expires_in || 3600) * 1000 };
        } catch (e) { /* that anonymous user is gone: make a new one */ }
      }
      const j = await post(host(r, 'identitytoolkit.googleapis.com') + '/v1/accounts:signUp?key=' + r.key, { returnSecureToken: true });
      save(id(r), j.refreshToken);
      return { id: j.idToken, uid: j.localId, exp: Date.now() + (+j.expiresIn || 3600) * 1000 };
    }
    return function token(r, renew) {
      const k = id(r), m = mem[k];
      if (m && m.wait) return m.wait;
      if (m && m.id && !renew && m.exp > Date.now() + 120000) return Promise.resolve(m);
      const wait = fresh(r).then((t) => (mem[k] = t), (e) => { delete mem[k]; throw e; });
      mem[k] = { wait };
      return wait;
    };
  })();
  class FirebaseLink {
    constructor(r, topic, onMsg, onChange) {
      Object.assign(this, { name: r.name, r, onMsg, onChange, up: false, failed: false, closed: false, tries: 0, seq: 0, out: [], busy: false });
      this.base = String(r.url || '').replace(/\/+$/, '') + '/relay/' + hex(sha256(enc.encode(topic))).slice(0, 32);
      this.connect();
    }
    async connect() {
      if (this.closed) return;
      let t;
      try { t = await fbAuth(this.r); } catch (e) { this.why = 'sign-in: ' + (e.message || e); this.lost(null); return; }
      if (this.closed) return;
      if (!this.me) this.me = t.uid + '_' + randId(8);
      // ask once without streaming first: a refusal then comes with its reason (an EventSource can't say why it failed)
      try {
        const res = await fetch(this.base + '.json?shallow=true&auth=' + encodeURIComponent(t.id));
        if (!res.ok) { const j = await res.json().catch(() => ({})); this.why = 'database: ' + (j.error || 'HTTP ' + res.status); this.lost(null); return; }
      } catch (e) { this.why = 'database: ' + (e.message || 'unreachable'); this.lost(null); return; }
      if (this.closed) return;
      let es;
      try { es = new EventSource(this.base + '.json?auth=' + encodeURIComponent(t.id)); } catch (e) { this.lost(null); return; }
      this.es = es; this.first = true;
      clearTimeout(this.giveUp);
      this.giveUp = setTimeout(() => { if (this.es === es && (this.first || !this.up)) this.lost(es); }, 9000);
      es.addEventListener('put', (e) => this.event(es, e.data));
      es.addEventListener('patch', (e) => this.event(es, e.data));
      es.addEventListener('cancel', () => this.lost(es));                 // not allowed any more
      es.addEventListener('auth_revoked', () => this.lost(es, true));    // the token ran out: straight back with a new one
      es.onerror = () => { if (this.first) this.why = 'database: the stream was refused'; this.lost(es); };
    }
    event(es, raw) {
      if (this.es !== es) return;
      let ev; try { ev = JSON.parse(raw); } catch (e) { return; }
      if (!ev || typeof ev.path !== 'string') return;
      if (this.first) {   // the room as it is now: clear nodes nobody has written to for an hour, then say we're here
        this.first = false;
        const room = (ev.path === '/' && ev.data) || {}, now = Date.now();
        for (const [k, n] of Object.entries(room)) if (k !== this.me && n && typeof n.t === 'number' && now - n.t > 3700000) this.req('DELETE', '/' + k).catch(() => {});
        this.req('PATCH', '/' + this.me, { t: { '.sv': 'timestamp' } }).then(() => {
          if (this.es !== es) return;
          clearTimeout(this.giveUp); this.tries = 0; this.why = null;
          if (!this.up) { this.up = true; this.failed = false; this.onChange(); }
          this.flush();
        }, (e) => { this.why = 'database: ' + e.message; this.lost(es); });
        return;
      }
      const p = ev.path.split('/').filter(Boolean), got = [];
      const take = (who, slot, v) => { if (who !== this.me && /^[0-7]$/.test(slot) && v && typeof v.m === 'string') got.push([+v.s || 0, v.m]); };
      if (p.length === 0) { for (const [w, n] of Object.entries(ev.data || {})) for (const [k, v] of Object.entries(n || {})) take(w, k, v); }
      else if (p.length === 1) { for (const [k, v] of Object.entries(ev.data || {})) take(p[0], k, v); }
      else if (p.length === 2) take(p[0], p[1], ev.data);
      got.sort((a, b) => a[0] - b[0]).forEach(([, m]) => { try { this.onMsg(m); } catch (e) {} });
    }
    async req(method, path, body) {
      for (let i = 0; i < 2; i++) {
        const t = await fbAuth(this.r, i > 0);
        const res = await fetch(this.base + path + '.json?print=silent&auth=' + encodeURIComponent(t.id), { method, body: body === undefined ? undefined : JSON.stringify(body), keepalive: method === 'DELETE' });
        if (res.ok) return;
        if (res.status !== 401 || i) { const j = await res.json().catch(() => ({})); throw new Error(j.error || 'HTTP ' + res.status); }
      }
    }
    send(text, quick) {
      if (!this.up || text.length > 16000) return;
      if (quick && this.out.length > 5) return;
      this.out.push(text); this.flush();
    }
    flush() {
      if (this.busy || !this.up || !this.out.length) return;
      this.busy = true;
      const body = { t: { '.sv': 'timestamp' } };
      for (const m of this.out.splice(0, 8)) { const s = ++this.seq; body[s % 8] = { m, s }; }
      this.req('PATCH', '/' + this.me, body).catch(() => {}).then(() => { this.busy = false; this.flush(); });
    }
    lost(es, renew) {
      if (es && this.es !== es) return;
      clearTimeout(this.giveUp);
      if (this.es) { try { this.es.close(); } catch (e) {} this.es = null; }
      if (renew && !this.closed) { fbAuth(this.r, true).then(() => this.connect(), () => this.lost(null)); return; }   // stays up meanwhile
      if (this.up) { this.up = false; this.onChange(); } else if (!this.failed) { this.failed = true; this.onChange(); }
      if (this.closed) return;
      this.tries++;
      clearTimeout(this.rt);
      this.rt = setTimeout(() => this.connect(), Math.min(20000, 1500 * this.tries) + Math.random() * 800);
    }
    get ready() { return this.up; }
    close() {
      const was = this.up && this.me;
      this.closed = true; this.up = false; clearTimeout(this.rt); clearTimeout(this.giveUp);
      if (this.es) { try { this.es.close(); } catch (e) {} this.es = null; }
      if (was) this.req('DELETE', '/' + this.me).catch(() => {});   // take our node away
    }
  }

  /* --- side links (open({ fast: true }), session(..., { fast: true })) ---
     Two players who have met in a room, on whatever route, also link their browsers directly (WebRTC). They set it up
     through the room itself, so it needs no other server. It's a lot quicker than a relay and has nobody's limits.
     While it is down, or where two networks don't allow it, everything goes through the route as before.
     Two channels: 'r' keeps the order and is sure to arrive, 'u' is for what is old news a moment later (positions).
     first: the one of the two who makes the offers. say(d) tells the other one something through the route.          */
  class SideLink {
    constructor(id, first, say, onMsg, onChange) { Object.assign(this, { id, first, say, onMsg, onChange, open: false, closed: false, tries: 0, heard: 0, laps: [] }); if (first) this.offer(); }
    make() {
      const pc = this.pc = new RTCPeerConnection({ iceServers: CFG.ice });
      pc.onconnectionstatechange = () => { if (this.pc === pc && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) this.down(); };
      return pc;
    }
    async offer() {
      if (this.closed) return;
      this.drop(); this.tries++; this.t0 = Date.now();
      this.later(Math.min(90000, 9000 + 3000 * 2 ** Math.min(this.tries, 5)));      // not open by then? once more
      try {
        const n = this.n = randId(6), pc = this.make();
        this.wire(pc.createDataChannel('r')); this.wire(pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
        await pc.setLocalDescription(await pc.createOffer()); await gather(pc);
        if (this.pc === pc) this.say({ t: 'o', n, s: pc.localDescription.sdp });
      } catch (e) {}
    }
    async hear(d) {
      if (this.closed || !d) return;
      try {
        if (d.t === 'o' && !this.first && typeof d.s === 'string') {
          this.drop(); const pc = this.make(); pc.ondatachannel = (e) => { if (this.pc === pc) this.wire(e.channel); };
          await pc.setRemoteDescription({ type: 'offer', sdp: d.s }); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc);
          if (this.pc === pc) this.say({ t: 'a', n: d.n, s: pc.localDescription.sdp });
        } else if (d.t === 'a' && this.first && d.n === this.n && typeof d.s === 'string' && this.pc && this.pc.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp: d.s });
        else if (d.t === 'q' && this.first && Date.now() - this.t0 > 5000) { if (this.open) this.down(); else this.offer(); }      // the other one has lost it, or has just come back
      } catch (e) {}
    }
    wire(dc) {
      const k = dc.label === 'u' ? 'u' : 'r'; this[k] = dc;
      const up = () => { if (this.open || !this.r || !this.u || this.r.readyState !== 'open' || this.u.readyState !== 'open') return; this.open = true; this.tries = 0; this.heard = Date.now(); this.laps = []; clearTimeout(this.rt); this.beat(); this.onChange(); };
      dc.onopen = up; dc.onclose = () => { if (this[k] === dc) this.down(); };
      dc.onmessage = (e) => { if (this[k] !== dc || typeof e.data !== 'string') return; this.heard = Date.now(); this.onMsg(e.data, this); };
      if (dc.readyState === 'open') up();
    }
    // once a second: how far is it, and is anybody still there
    beat() { if (!this.open) return; if (Date.now() - this.heard > 3500) { this.down(); return; } this.send(JSON.stringify({ k: '_t', d: Date.now() }), true); }
    lap(rtt, off) { if (!(rtt >= 0 && rtt < 20000)) return; this.laps.push([rtt, off]); if (this.laps.length > 8) this.laps.shift(); }
    // quick: on the channel that never sends twice, and not at all while the line is full. False: it couldn't be sent
    send(text, quick) {
      const c = quick ? this.u : this.r; if (!this.open || !c || c.readyState !== 'open') return false;
      if (quick && c.bufferedAmount > SLOW * 2) return true;
      try { c.send(text); return true; } catch (e) { return false; }
    }
    later(ms) { clearTimeout(this.rt); if (!this.closed && this.first) this.rt = setTimeout(() => this.offer(), ms); }
    down() { const was = this.open; this.drop(); if (this.closed) return; if (this.first) this.later(was ? 600 : 4000 * 2 ** Math.min(this.tries, 4)); else if (was) this.say({ t: 'q' }); if (was) this.onChange(); }
    drop() { this.open = false; const pc = this.pc; this.pc = this.r = this.u = null; if (pc) try { pc.close(); } catch (e) {} }
    close() { this.closed = true; clearTimeout(this.rt); this.drop(); }
  }

  // the link types, by route type: each has name, ready (reached its server), up (can deliver now), failed (its
  // last try didn't connect), send(text, quick), close(); ctx = { topic, hub, onMsg(text), onChange() }
  const LINKS = {
    mqtt: (r, c) => new MqttLink(r.name, r.url, c.topic, c.onMsg, c.onChange),
    peer: (r, c) => new PeerLink(c.hub, c.onMsg, c.onChange, r.name),
    nostr: (r, c) => new NostrLink(r.name, r.url, c.topic, c.onMsg, c.onChange),
    torrent: (r, c) => new TorrentLink(r.name, r.url, c.topic, c.onMsg, c.onChange),
    rtdb: (r, c) => new FirebaseLink(r, c.topic, c.onMsg, c.onChange)
  };
  // opts: { app: 'mygame' (namespace, keep it unique per project), game: 'mode', code: 'ABCD', onMsg(m), onLinks() }
  // onMsg gets { f: senderId, k: kind, d: data } for every message from someone else. onLinks() runs when the
  // route changes or connects/drops. fast: true: side links as well.
  function open({ app = 'randomgame', game = 'main', code, onMsg, onLinks, fast = false }) {
    const me = myId(app);
    const topic = `${app}/v1/${game}/${String(code).toLowerCase()}`;
    const hub = `nr1-${app}-${game}-${code}`.toLowerCase().replace(/[^a-z0-9-]/g, '');
    const all = routeOrder().filter(r => LINKS[r.type]);
    const seen = new Map(), live = new Map(), bad = new Set();   // live: route name -> open link; bad: routes that didn't connect here
    let seq = 0, closed = false, active = null, probing = false, probeT0 = 0, grace = null, lostAt = 0, searchAt = 0, searchEnd = 0, moving = null;
    let forced = preferred();
    const known = new Map(), sides = new Map();   // player id -> when last heard from; -> the side link to them
    const changed = () => { if (onLinks) try { onLinks(); } catch (e) { console.error(e); } };
    const idx = (name) => all.findIndex(r => r.name === name);
    let lastId = '';
    const pack = (k, d) => JSON.stringify({ i: lastId = me + '.' + Date.now().toString(36) + '.' + (++seq), f: me, k, d });
    const alone = () => !active || Date.now() - (active.heard || 0) > CFG.hostTimeout;
    const about = () => ({ a: alone(), x: [...bad] });   // sent with probes and answers

    function mk(r) {
      if (live.has(r.name)) return live.get(r.name);
      let link = null;
      try { link = LINKS[r.type](r, { topic, hub, onMsg: (t) => take(t, link), onChange: () => linkChanged(link) }); } catch (e) { console.warn('NetRoom: ' + r.name + ' unavailable', e); return null; }
      link.heard = 0; link.type = r.type;
      live.set(r.name, link);
      return link;
    }
    function drop(link) { if (!link) return; if (live.get(link.name) === link) live.delete(link.name); try { link.close(); } catch (e) {} }
    function linkChanged(link) {
      if (closed || !link || live.get(link.name) !== link) return;
      if (link.ready && !link.wasReady) {
        link.wasReady = true; link.readyAt = Date.now();
        bad.delete(link.name);
        try { link.send(pack('_p', about())); } catch (e) {}     // is the room here?
        if (moving === link.name) choose(link);
      }
      if (link.up && !link.wasUp && DIRECT[link.type]) try { link.send(pack('_p', about())); } catch (e) {}
      link.wasUp = link.up;
      if (!link.ready) link.wasReady = false;
      if (link.failed) bad.add(link.name);
      if (probing) consider();
      changed();
    }
    function choose(link) {
      clearTimeout(grace); grace = null; probing = false; moving = null;
      active = link; link.search = false; lostAt = 0;
      for (const l of [...live.values()]) if (l !== link) drop(l);
      changed();
    }
    // while probing: once the first route connects, wait a moment for the room to answer anywhere, then take the
    // first route in the list that's connected (also waiting a little longer for earlier routes still connecting)
    function consider() {
      if (!probing) return;
      const ls = all.map(r => live.get(r.name)).filter(Boolean);
      const best = ls.find(l => l.ready);
      if (!best) return;
      const earlier = ls.slice(0, ls.indexOf(best)).some(l => !l.failed && !l.ready);
      const wait = Math.max(0, (best.readyAt || Date.now()) + CFG.probe - Date.now(), earlier ? probeT0 + CFG.probeMax - Date.now() : 0);
      clearTimeout(grace);
      grace = setTimeout(() => { grace = null; if (!probing) return; const b = all.map(r => live.get(r.name)).find(l => l && l.ready); if (b) choose(b); }, wait);
    }
    function probeAll() {
      probing = true; probeT0 = Date.now(); clearTimeout(grace); grace = null;
      for (const r of all) mk(r);
      consider(); changed();
    }
    function start() {
      if (forced) { const r = all.find(x => x.name === forced); if (r) { const l = mk(r); if (l) { choose(l); return; } } forced = null; }
      probeAll();
    }
    function take(text, link) {
      if (closed || !link) return;
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (!m || typeof m.i !== 'string' || m.f === me) return;
      link.heard = Date.now();
      if (m.k === '_p') { if (link === active) try { link.send(pack('_h', about())); } catch (e) {} return; }
      if (m.k === '_m') { if (link === active && !forced && m.d && idx(m.d.r) >= 0) moveTo(m.d.r); return; }
      if (link !== active) {
        if (probing) choose(link);                         // the room is on this route
        else if (link.search) {                            // found the room on another route while alone in ours
          const d = m.d || {}, theyAlone = m.k === '_h' && d.a;   // two lone players meet on the route listed
          if (theyAlone && active && idx(link.name) > idx(active.name) && !(d.x || []).includes(active.name)) return;   // first, unless the other can't reach it
          choose(link);
        } else return;
      }
      if (m.k === '_h' || seen.has(m.i)) return;
      got(m);
    }
    function got(m) {
      seen.set(m.i, 1); if (seen.size > 4000) seen.delete(seen.keys().next().value);
      if (typeof m.f !== 'string') return;
      if (m.k === 'bye') { known.delete(m.f); const l = sides.get(m.f); if (l) { sides.delete(m.f); l.close(); } } else known.set(m.f, Date.now());
      if (fast && !sides.has(m.f) && m.k !== 'bye' && typeof RTCPeerConnection !== 'undefined') sides.set(m.f, new SideLink(m.f, me < m.f, (d) => viaRoute(pack('_d', Object.assign({ to: m.f }, d))), takeSide, changed));
      if (m.k === '_d') { const l = sides.get(m.f); if (l && m.d && m.d.to === me) l.hear(m.d); return; }
      if (onMsg) onMsg(m);
    }
    // from a side link: only what its own player says
    function takeSide(text, l) {
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (closed || !m) return;
      if (m.k === '_t') { l.send(JSON.stringify({ k: '_T', d: [m.d, Date.now()] }), true); return; }
      if (m.k === '_T') { if (Array.isArray(m.d)) { const r = Date.now() - m.d[0]; l.lap(r, m.d[1] + r / 2 - Date.now()); } return; }
      if (typeof m.i !== 'string' || m.f !== l.id || m.k === '_d' || seen.has(m.i)) return;
      got(m);
    }
    function viaRoute(s, quick) { if (active && !probing) active.send(s, quick); else for (const l of live.values()) if (l.ready) l.send(s, quick); }
    function search() {
      searchAt = Date.now(); searchEnd = Date.now() + 5000;
      for (const r of all) if (!live.has(r.name)) { const l = mk(r); if (l) l.search = true; }
    }
    function endSearch() { searchEnd = 0; for (const l of [...live.values()]) if (l.search && l !== active) drop(l); }
    function moveTo(name) {
      const r = all.find(x => x.name === name); if (!r || (active && active.name === name)) return;
      moving = name; const l = mk(r); if (!l) { moving = null; return; }
      if (l.ready) choose(l);
      setTimeout(() => { if (moving === name) { moving = null; const x = live.get(name); if (x && x !== active) drop(x); } }, 9000);
    }
    const watch = setInterval(() => {
      if (closed) return;
      for (const l of sides.values()) l.beat();
      for (const [id, t] of known) if (Date.now() - t > CFG.hostTimeout) { known.delete(id); const l = sides.get(id); if (l) { sides.delete(id); l.close(); } }
      if (searchEnd && Date.now() > searchEnd) endSearch();
      if (forced || probing || moving) return;
      if (!active) { probeAll(); return; }
      if (!active.ready) {                                // our route dropped: after a few seconds, look again
        lostAt = lostAt || Date.now();
        if (Date.now() - lostAt > 6000) { const old = active; active = null; drop(old); probeAll(); }
        return;
      }
      lostAt = 0;
      if (alone() && !searchEnd && Date.now() - searchAt > CFG.search) search();
    }, 1000);
    start();

    return {
      id: me, topic,
      get route() { return active ? active.name : null; },        // the route in use (null while looking)
      get links() { return [...live.values()]; },
      routes() { return all.map(r => { const l = live.get(r.name); return { name: r.name, type: r.type, ready: !!(l && l.ready), up: !!(l && l.up), active: !!active && active.name === r.name }; }); },
      forced: () => forced,
      // o.fast: old news a moment later (a position). It may get lost, and it isn't sent at all while the line is full
      send(k, d, o) {
        const s = pack(k, d), quick = !!(o && o.fast); seen.set(lastId, 1);
        let all = known.size > 0; for (const id of known.keys()) { const l = sides.get(id); if (!l || !l.send(s, quick)) all = false; }
        if (!(quick && all)) viaRoute(s, quick);       // (what matters goes both ways: whichever comes first counts)
      },
      upCount() { return active && active.up || [...sides.values()].some(l => l.open) ? 1 : 0; },
      // the side link to somebody: { open, rtt (ms there and back, or null), off (their clock minus mine) }, or null
      heard: (id) => Math.max(known.get(id) || 0, (sides.get(id) || {}).heard || 0),      // when somebody was last heard from
      side(id) { const l = sides.get(id); if (!l) return null; const b = l.laps.length ? l.laps.reduce((a, q) => q[0] < a[0] ? q : a) : null; return { open: l.open, rtt: b ? l.laps.map(q => q[0]).sort((x, y) => x - y)[l.laps.length >> 1] : null, off: b ? b[1] : null }; },
      // switch this room to a route by hand ('auto' to go back to automatic); everyone on Auto follows
      use(name) {
        if (!name || name === 'auto') { if (!forced) return; forced = null; probeAll(); return; }
        const r = all.find(x => x.name === name); if (!r) return;
        if (active && active.ready) try { active.send(pack('_m', { r: name })); } catch (e) {}
        forced = name;
        const l = mk(r); if (l) setTimeout(() => { if (!closed && forced === name) choose(l); }, active ? 150 : 0);
      },
      breakSide() { for (const l of sides.values()) l.down(); },     // (for the test)
      close() { closed = true; clearInterval(watch); clearTimeout(grace); for (const l of [...live.values()]) drop(l); for (const l of sides.values()) l.close(); sides.clear(); }
    };
  }

  // A ready-made <select> for picking the route ("Auto (EMQX)", "HiveMQ", ...). Saves the choice in this browser
  // and switches the room if one is given. Call sel.refresh() when the room's links change (onChange 'links').
  function picker(room, o = {}) {
    const sel = document.createElement('select');
    sel.className = o.className || 'netroom-picker'; sel.title = o.title || 'How to connect (Auto picks one that works)';
    let shown = '';
    const fill = () => {
      const net = room && room.net, cur = net ? net.route : null, auto = !(net ? net.forced() : preferred());
      const key = [auto, cur, net ? net.forced() : preferred(), ...routeOrder().map(r => r.name)].join('|');
      if (key === shown) return;           // unchanged: leave the options alone (an open drop-down stays open)
      shown = key;
      const opt = (v, t) => { const e = document.createElement('option'); e.value = v; e.textContent = t; return e; };
      sel.replaceChildren(opt('auto', 'Auto' + (auto && cur ? ' (' + cur + ')' : '')),
        ...routeOrder().filter(r => LINKS[r.type]).map(r => opt(r.name, r.name + (!auto && cur === r.name ? ' \u2713' : ''))));
      sel.value = auto ? 'auto' : (net ? net.forced() : preferred()) || 'auto';
    };
    sel.onchange = () => { prefer(sel.value); if (room && room.net) room.net.use(sel.value); fill(); };
    sel.refresh = fill; fill();
    return sel;
  }

  /* --- a shared game state with an automatic, self-replacing host ---
     def = {
       id: 'connect4',               // used in the room topic
       app: 'mygame',                // optional namespace (defaults to 'randomgame')
       min: 2, max: 4,               // players needed to start / seats (extra people watch)
       init(players, rand, prev) -> state       // players = [{ id, name }]; rand() = seeded random; prev = last game (for rematches)
       reduce(state, action, playerId) -> new state, or null to ignore the action   (must not mutate state)
       turnPid(state) -> playerId    // only for NetRoom.local: whose move the next action is
       join(state, player) -> state  // optional: someone not seated sent act({ join: true }) during play; seat them (or null)
     }
     onChange(why) is called with 'state' | 'peers' | 'links' | 'tick'.
     state.phase is 'lobby' before the start, 'play' while playing; set phase: 'over' in reduce when the game ends.
     Built-in actions: act({ start: true }) (host, in lobby), act({ rematch: true }) (when over), act({ lobby: true }) (host). */
  /* --- Open rooms: the home screen lists rooms that are open right now (rooms/<node> in the Firebase route's
     database, public to read). The host keeps its entry fresh every 20 s and takes it away when it stops; anything
     older than 2 minutes may be cleared by anyone. session() lists its rooms by itself (opts.listed: false = private);
     a game that uses open() directly can call list({ code, host, players, game, title }) itself.               */
  const listings = new Set();
  function list(info) {
    const r = (CFG.routes || []).find((x) => x.type === 'rtdb' && x.url && x.key);
    const none = { set() {}, remove() {} };
    if (!r || typeof fetch !== 'function' || typeof location === 'undefined') return none;
    const base = String(r.url).replace(/\/+$/, '') + '/rooms/';
    let node = null, gone = false, last = '', data = {};
    const s = (v, n) => String(v == null ? '' : v).slice(0, n);
    async function put(force) {
      if (gone) return;
      const body = { c: s(data.code, 16), p: s(data.page || location.pathname, 120), a: s(data.app, 40), g: s(data.game, 40), x: s(data.title, 40), h: s(data.host, 16), n: Math.max(0, Math.min(64, +data.players || 0)) };
      const json = JSON.stringify(body);
      if (!force && json === last) return;
      last = json;
      try {
        const t = await fbAuth(r);
        if (gone) return;
        node = node || t.uid + '_' + randId(8);
        await fetch(base + node + '.json?print=silent&auth=' + encodeURIComponent(t.id), { method: 'PUT', body: JSON.stringify(Object.assign(body, { t: { '.sv': 'timestamp' } })) });
      } catch (e) { last = ''; }
    }
    const timer = setInterval(() => put(true), 20000);
    const h = {
      set(d) { Object.assign(data, d); put(false); },
      remove() {
        if (gone) return;
        gone = true; clearInterval(timer); listings.delete(h);
        if (node) fbAuth(r).then((t) => fetch(base + node + '.json?print=silent&auth=' + encodeURIComponent(t.id), { method: 'DELETE', keepalive: true })).catch(() => {});
      }
    };
    listings.add(h);
    h.set(info || {});
    return h;
  }
  if (typeof addEventListener === 'function') addEventListener('pagehide', () => { for (const h of [...listings]) h.remove(); });
  // the page was opened from a Join button: { code, game } (?join=CODE&game=ID), else null
  function joinLink() {
    try { const q = new URLSearchParams(location.search), c = q.get('join'); return c ? { code: c.slice(0, 16), game: q.get('game') || null } : null; } catch (e) { return null; }
  }
  // tell the page (libs/account: friends can follow you) which room it's in; null when it leaves
  function inRoom(link) { try { dispatchEvent(new CustomEvent('netroom:room', { detail: link ? { link } : null })); } catch (e) {} }
  const linkTo = (code, game) => (typeof location === 'undefined' ? '' : location.pathname + '?join=' + encodeURIComponent(code) + (game ? '&game=' + encodeURIComponent(game) : ''));

  function session(def, code, myName, onChange, opts = {}) {
    onChange = onChange || (() => {});
    const peers = new Map();                    // id -> { n: name, j: joined, last }
    const joined = Date.now();
    let state = null, v = 0, lastAid = 0, closed = false;
    let pending = [];
    let clockOff = 0, clockFrom = null, clockSamples = [];   // estimated (host clock - my clock), see now()
    const net = open({ app: opts.app || def.app || 'randomgame', game: def.id, code, onMsg, onLinks: () => onChange('links'), fast: !!opts.fast });
    const me = net.id;
    peers.set(me, { n: myName, j: joined, last: Infinity });
    let listing = null;
    const relist = () => {   // the host lists the room (unless opts.listed === false); everyone else unlists
      if (closed || opts.listed === false || !isHost()) { if (listing) { listing.remove(); listing = null; } return; }
      const info = { code, app: opts.app || def.app || 'randomgame', game: def.id, title: opts.title || def.title || def.name || '', host: peers.get(me).n, players: alive().length };
      if (!listing) listing = list(info); else listing.set(info);
    };
    inRoom(linkTo(code, def.id));

    const alive = () => [...peers.entries()].filter(([id, p]) => id === me || Date.now() - p.last < CFG.hostTimeout)
      .sort((a, b) => a[1].j - b[1].j || (a[0] < b[0] ? -1 : 1));
    const hostId = () => alive()[0][0];
    const isHost = () => hostId() === me;
    // every hello says when it left, and how long ago the last one from everybody else came (so they can tell how far it is, and how our clocks compare)
    const hello = () => { const e = {}; for (const [id, p] of peers) if (id !== me && p.ht) e[id] = [p.ht, Date.now() - p.hr]; net.send('hi', { n: peers.get(me).n, j: joined, v, t: Date.now(), e }); };
    const best = (p) => p && p.laps && p.laps.length ? p.laps.reduce((a, q) => q[0] < a[0] ? q : a) : null;
    // milliseconds to somebody and back, their clock minus mine, and for how long there has been nothing from them: over the side link if there is one, else from the hellos
    function way(id) { const s = net.side(id), b = best(peers.get(id)), quiet = Date.now() - net.heard(id); return s && s.open && s.rtt !== null ? { direct: true, rtt: s.rtt, off: s.off, quiet } : { direct: !!(s && s.open), rtt: b ? b[0] : null, off: b ? b[1] : null, quiet }; }
    const pushState = () => { if (state) net.send('st', { v, s: state, t: Date.now() }); };
    const seed = () => (Math.random() * 2 ** 31) | 0;

    function onMsg(m) {
      if (closed) return;
      const p = peers.get(m.f);
      if (m.k === 'bye') { peers.delete(m.f); onChange('peers'); return; }
      if (m.k === 'hi') {
        const fresh = !p || Date.now() - p.last > CFG.hostTimeout, now = Date.now(), laps = (p && p.laps) || [], echo = m.d.e && m.d.e[me];
        if (Array.isArray(echo) && typeof m.d.t === 'number') { const rtt = now - echo[0] - echo[1]; if (rtt >= 0 && rtt < 20000) { laps.push([rtt, m.d.t + rtt / 2 - now]); if (laps.length > 6) laps.shift(); } }
        peers.set(m.f, { n: String(m.d.n || 'Player').slice(0, 16), j: +m.d.j || now, last: now, ht: typeof m.d.t === 'number' ? m.d.t : 0, hr: now, laps });
        if (fresh) { hello(); if (isHost()) pushState(); onChange('peers'); }
        else if (p.n !== m.d.n) onChange('peers');
        return;
      }
      if (p) p.last = Date.now();
      if (m.k === 'st') {
        const d = m.d;
        if (!d || !d.s) return;
        if (typeof d.t === 'number' && m.f === hostId()) {
          if (m.f !== clockFrom) { clockFrom = m.f; clockSamples = []; }
          clockSamples.push(d.t - Date.now()); if (clockSamples.length > 12) clockSamples.shift();
          clockOff = Math.max(...clockSamples);       // the fastest delivery is the best estimate
        }
        if (d.v > v || (d.v === v && m.f === hostId() && !isHost())) {
          state = d.s; v = d.v;
          const done = (state.acks && state.acks[me]) || 0;
          pending = pending.filter(a => a.aid > done);
          onChange('state');
        } else if (d.v < v && (isHost() || m.f === hostId())) pushState();      // (the host was away for a while and the game went on without them: here is how it stands)
      } else if (m.k === 'act' && isHost()) apply(m.f, m.d);
      else if (m.k === 'x' && opts.onEvent) opts.onEvent(m.d, m.f);
    }

    function apply(pid, x) {
      if (!state || !x) return;
      const acks = Object.assign({}, state.acks);
      if (x.aid <= (acks[pid] || 0)) { pushState(); return; }
      acks[pid] = x.aid;
      let next = null;
      try { next = generic(state, x.a, pid); } catch (e) { console.warn(e); }
      state = Object.assign({}, next || state, { acks });
      v++;
      pushState(); onChange('state');
    }
    function generic(s, a, pid) {
      const seated = (s.players || []).some(p => p.id === pid);
      if (a.start && s.phase === 'lobby' && pid === hostId()) {
        const players = alive().slice(0, def.max || 99).map(([id, p]) => ({ id, name: p.n }));
        if (players.length < (def.min || 1)) return null;
        return Object.assign(def.init(players, rng(seed()), null), { phase: 'play', players });
      }
      if (a.rematch && s.phase === 'over' && seated) {
        const players = s.players.map(p => ({ id: p.id, name: (peers.get(p.id) || {}).n || p.name }));
        return Object.assign(def.init(players, rng(seed()), s), { phase: 'play', players });
      }
      if (a.lobby && pid === hostId()) return { phase: 'lobby' };
      if (a.join && s.phase === 'play' && !seated && def.join) {      // optional: let latecomers take a seat
        if ((s.players || []).length >= (def.max || 99)) return null;
        const p = peers.get(pid);
        return def.join(s, { id: pid, name: p ? p.n : 'Player' });
      }
      if (s.phase !== 'play' || !seated) return null;
      return def.reduce(s, a, pid);
    }
    function act(a) {
      const aid = lastAid = Math.max(Date.now(), lastAid + 1);
      if (isHost()) { apply(me, { aid, a }); return; }
      pending.push({ aid, a });
      net.send('act', { aid, a });
    }

    const tick = setInterval(() => {
      if (closed) return;
      hello();
      const before = peers.size;
      for (const [id, p] of peers) if (id !== me && Date.now() - p.last > 30000) peers.delete(id);
      if (isHost()) {
        if (!state) { state = { phase: 'lobby' }; v = Math.max(v, 1); onChange('state'); }
        pushState();
      } else pending.forEach(x => net.send('act', x));
      if (peers.size !== before) onChange('peers');
      relist();
      onChange('tick');
    }, CFG.tick);
    hello();
    setTimeout(() => { if (!closed && !state && isHost()) { state = { phase: 'lobby' }; v = 1; pushState(); onChange('state'); } }, 1600);

    return {
      me, code, net,
      get state() { return state; },
      get version() { return v; },
      get pending() { return pending.length; },
      isHost, hostId, act,
      // the host's clock, estimated (use it for deadlines kept in the state, which the host sets with Date.now())
      now: () => { if (isHost()) return Date.now(); const h = hostId(), w = way(h); return Date.now() + (w.off !== null ? w.off : clockFrom === h ? clockOff : 0); },
      // fire-and-forget messages that aren't part of the state (cursor positions, emotes); arrive in opts.onEvent(data, fromId).
      // o = { fast: true } for what is old news a moment later: it never waits in a queue, and may get lost
      emit(d, o) { net.send('x', d, o); },
      way,                                                       // way(id): { direct (a side link is open), rtt (ms there and back, or null), off, quiet }
      people: () => alive().map(([id, p]) => ({ id, name: p.n, host: id === alive()[0][0], me: id === me })),
      present: (id) => alive().some(([x]) => x === id),
      rename(n) { peers.get(me).n = n; hello(); onChange('peers'); },
      close() { if (closed) return; net.send('bye', {}); closed = true; clearInterval(tick); relist(); inRoom(null); setTimeout(() => net.close(), 150); }
    };
  }

  /* the same interface for passing one device around */
  function local(def, names, onChange) {
    onChange = onChange || (() => {});
    const players = names.map((n, i) => ({ id: 'L' + i, name: n }));
    const fresh = (prev) => Object.assign(def.init(players, rng((Math.random() * 2 ** 31) | 0), prev), { phase: 'play', players });
    let state = fresh(null);
    return {
      local: true, me: null,
      get state() { return state; },
      isHost: () => true, hostId: () => null,
      act(a) {
        let next = null;
        if (a.rematch && state.phase === 'over') next = fresh(state);
        else if (state.phase === 'play') next = def.reduce(state, a, def.turnPid ? def.turnPid(state) : players[0].id);
        if (next) { state = next; onChange('state'); }
      },
      emit() {},
      way: () => ({ direct: true, rtt: 0, off: 0, quiet: 0 }),
      people: () => players.map(p => ({ id: p.id, name: p.name })),
      present: () => true,
      now: () => Date.now(),
      close() {}
    };
  }

  const api = { open, session, local, list, joinLink, inRoom, linkTo, configure, config: CFG, prefer, preferred, picker, routes: () => routeOrder().filter(r => LINKS[r.type]), LINKS, randId, newCode, rng,
    myId: (app = 'randomgame') => myId(app),   // this tab's player id for an app (kept across reloads)
    MqttLink, PeerLink, NostrLink, TorrentLink, sha256, Schnorr, loadPeerLib };
  root.NetRoom = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
