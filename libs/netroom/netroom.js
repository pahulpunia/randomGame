/* NetRoom: free, serverless multiplayer for the games in this repo.
   Taken out of Puzzle Hub's multiplayer so any game can use it with one <script> tag (no build step).

   Every room connects through several independent free services at the same time and sends each message
   through all of them; copies are dropped on arrival, so the game keeps working while ANY one is up:
     - three public MQTT brokers (EMQX, HiveMQ, Eclipse Mosquitto) used as plain message relays
     - PeerJS (a direct WebRTC link between browsers, set up through the PeerJS cloud server)

   Two levels:
     NetRoom.open({ app, game, code, onMsg, onLinks })   -> raw room: send(kind, data) to everyone
     NetRoom.session(def, code, name, onChange, opts)     -> shared game state with an automatic host:
        the earliest player still here applies moves (def.reduce) and broadcasts the state; if they
        leave, the next player carries on. Same interface for one device: NetRoom.local(def, names, onChange)

   See README.md in this folder for the full API and a worked example (demo.html).
   Settings can be changed per page with NetRoom.configure({...}) or for testing with
   localStorage['netroom:override'] = JSON.stringify({ mqtt: [{ name, url }], usePeer: false }).
   Licence: same as the rest of this repo. PeerJS (peerjs.min.js, MIT) is loaded on demand.            */
(function (root) {
  'use strict';
  const here = (() => { try { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*([?#].*)?$/, '') : ''; } catch (e) { return ''; } })();

  const CFG = {
    mqtt: [
      { name: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
      { name: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
      { name: 'Mosquitto', url: 'wss://test.mosquitto.org:8081/mqtt' }
    ],
    peer: {},                               // options passed to new Peer() (host, port, path, secure... for a custom PeerJS server)
    peerLib: [here + 'peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'],
    usePeer: true,
    hostTimeout: 11000,                     // a player silent this long no longer counts as present (so can't be host)
    tick: 2500                              // how often everyone says hello and the host re-sends the state
  };
  try { const o = JSON.parse(localStorage.getItem('netroom:override') || 'null'); if (o) Object.assign(CFG, o); } catch (e) {}

  function configure(o) { Object.assign(CFG, o || {}); return CFG; }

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
      ws.onopen = () => ws.send(mqttPacket(0x10, [...mqttStr('MQTT'), 4, 0x02, 0, 40, ...mqttStr('nr' + randId(12))]));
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
      const p = new root.Peer(this.hubId, Object.assign({ debug: 0 }, CFG.peer));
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
      const p = new root.Peer(Object.assign({ debug: 0 }, CFG.peer));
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

  /* --- a raw room: every link at once, duplicates dropped --- */
  function myId(app) {
    const k = 'netroom:id:' + app;
    let id = null;
    try { id = sessionStorage.getItem(k); } catch (e) {}
    if (!id) { id = randId(10); try { sessionStorage.setItem(k, id); } catch (e) {} }
    return id;
  }
  // opts: { app: 'mygame' (namespace, keep it unique per project), game: 'mode', code: 'ABCD', onMsg(m), onLinks() }
  // onMsg gets { f: senderId, k: kind, d: data } for every message from someone else.
  function open({ app = 'randomgame', game = 'main', code, onMsg, onLinks }) {
    const me = myId(app);
    const topic = `${app}/v1/${game}/${String(code).toLowerCase()}`;
    const seen = new Map(); let seq = 0;
    const take = (raw) => {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m.i !== 'string' || seen.has(m.i)) return;
      seen.set(m.i, 1); if (seen.size > 4000) seen.delete(seen.keys().next().value);
      if (m.f !== me && onMsg) onMsg(m);
    };
    const changed = () => onLinks && onLinks();
    const links = CFG.mqtt.map(b => new MqttLink(b.name, b.url, topic, take, changed));
    if (CFG.usePeer) links.push(new PeerLink(`nr1-${app}-${game}-${code}`.toLowerCase().replace(/[^a-z0-9-]/g, ''), take, changed));
    return {
      id: me, links, topic,
      send(k, d) {
        const m = { i: me + '.' + Date.now().toString(36) + '.' + (++seq), f: me, k, d };
        const s = JSON.stringify(m); seen.set(m.i, 1);
        links.forEach(l => l.send(s));
      },
      upCount() { return links.filter(l => l.up).length; },
      close() { links.forEach(l => l.close()); }
    };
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
  function session(def, code, myName, onChange, opts = {}) {
    onChange = onChange || (() => {});
    const peers = new Map();                    // id -> { n: name, j: joined, last }
    const joined = Date.now();
    let state = null, v = 0, lastAid = 0, closed = false;
    let pending = [];
    let clockOff = 0, clockFrom = null, clockSamples = [];   // estimated (host clock - my clock), see now()
    const net = open({ app: opts.app || def.app || 'randomgame', game: def.id, code, onMsg, onLinks: () => onChange('links') });
    const me = net.id;
    peers.set(me, { n: myName, j: joined, last: Infinity });

    const alive = () => [...peers.entries()].filter(([id, p]) => id === me || Date.now() - p.last < CFG.hostTimeout)
      .sort((a, b) => a[1].j - b[1].j || (a[0] < b[0] ? -1 : 1));
    const hostId = () => alive()[0][0];
    const isHost = () => hostId() === me;
    const hello = () => net.send('hi', { n: peers.get(me).n, j: joined, v });
    const pushState = () => { if (state) net.send('st', { v, s: state, t: Date.now() }); };
    const seed = () => (Math.random() * 2 ** 31) | 0;

    function onMsg(m) {
      if (closed) return;
      const p = peers.get(m.f);
      if (m.k === 'bye') { peers.delete(m.f); onChange('peers'); return; }
      if (m.k === 'hi') {
        const fresh = !p || Date.now() - p.last > CFG.hostTimeout;
        peers.set(m.f, { n: String(m.d.n || 'Player').slice(0, 16), j: +m.d.j || Date.now(), last: Date.now() });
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
        } else if (d.v < v && isHost()) pushState();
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
      now: () => (isHost() || clockFrom !== hostId()) ? Date.now() : Date.now() + clockOff,
      // fire-and-forget messages that aren't part of the state (cursor positions, emotes); arrive in opts.onEvent(data, fromId)
      emit(d) { net.send('x', d); },
      people: () => alive().map(([id, p]) => ({ id, name: p.n, host: id === alive()[0][0], me: id === me })),
      present: (id) => alive().some(([x]) => x === id),
      rename(n) { peers.get(me).n = n; hello(); onChange('peers'); },
      close() { if (closed) return; net.send('bye', {}); closed = true; clearInterval(tick); setTimeout(() => net.close(), 150); }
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
      people: () => players.map(p => ({ id: p.id, name: p.name })),
      present: () => true,
      now: () => Date.now(),
      close() {}
    };
  }

  const api = { open, session, local, configure, config: CFG, randId, newCode, rng, MqttLink, PeerLink, loadPeerLib };
  root.NetRoom = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
