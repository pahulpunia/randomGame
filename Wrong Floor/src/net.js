/* Wrong Floor: playing together, up to four, through libs/netroom (public relays: no server of our own).
   One NetRoom session per room. Its state is kept by the host (whoever joined first and is still here; if they go, the
   next one carries on from their copy). It is the run: the floor and its seed (every screen makes the same floor from
   it), who is playing, the fuses taken and fitted, who the Tenant has taken, who is in the lift, which scene is playing.
   Things that move go as quick events instead: where everyone is and where their light points (12 a second); from the
   host, the Tenants (it runs them, against all of you) and the lamps they kill; from anyone, noises, chalk, car alarms.
   main.js asks Net at the few places where playing together is different: using things, being caught, the exit, scenes. */
'use strict';
const Net = (() => {
  const Q = new URLSearchParams(location.search);
  // tests: ?local=9101 uses local relays (node libs/netroom/test/relays.mjs) instead of the public ones
  try { const l = Q.get('local'); if (l && typeof NetRoom !== 'undefined') NetRoom.configure({ routes: l.split(',').map((port, i) => ({ name: 'Local ' + (i + 1), type: 'mqtt', url: `ws://127.0.0.1:${port}/mqtt` })) }); } catch (e) {}
  const MAX = 4, ST = ['wander', 'stare', 'chase', 'search', 'investigate', 'peek'], SEND = 1 / 12, TSEND = 1 / 10, LAG = 0.13;
  const SCENE_LEN = { intro: 32, stairs: 11.6, liftDown: 9.4, liftUp: 21.5 };
  let room = null, H = null, lastRun = -1, lastScene = null, seenTaken = new Set(), seenDown = new Set(), seenOut = new Set(), joinAt = 0;
  let sendT = 0, tsendT = 0, checkT = 0, wipeT = 0, myStatus = 0, wasHost = false, watching = null, mine = null, lastTaken = 0;
  const others = new Map();      // id -> { id, name, seat, av, snaps, x, z, eye, yaw, pitch, flash, crouch, st, speed, ... }
  const fields = new Map();      // walking-distance fields from each person's cell (the host's Tenants use them)
  const tsnap = [];               // the Tenants as the host last told us: [{ at, list }]

  // ---- the run, as the host keeps it ----
  const runState = (floor, run) => ({ floor, seed: 1 + ((Math.random() * 1e6) | 0), run, taken: [], by: {}, held: 0, fusesIn: 0, turned: [], turnedBy: {}, powered: false, down: [], out: [], wiped: 0 });
  const Def = {
    id: 'coop', app: 'wrong-floor', min: 1, max: MAX,
    init(players, rand, prev) { return Object.assign(runState(0, ((prev && prev.run) || 0) + 1), { scene: prev ? null : 'intro', sceneAt: Date.now(), diff: SETTINGS.difficulty, t0: Date.now(), deaths: 0 }); },
    join(s, p) { return Object.assign({}, s, { players: [...s.players, p] }); },
    reduce(s, a, pid) {
      const host = room && pid === room.hostId(), needed = FLOORS[s.floor].fuses;
      if (a.take != null) {
        if (s.taken.includes(a.take)) return null;
        return Object.assign({}, s, { taken: [...s.taken, a.take], by: Object.assign({}, s.by, { [a.take]: pid }), held: s.held + (a.fuse ? 1 : 0) });
      }
      // a valve opened (Floor −2): all of them open gives the lift its pressure
      if (a.turn != null) {
        if ((s.turned || []).includes(a.turn) || s.powered) return null;
        const turned = [...(s.turned || []), a.turn];
        return Object.assign({}, s, { turned, turnedBy: Object.assign({}, s.turnedBy, { [a.turn]: pid }), powered: turned.length >= (FLOORS[s.floor].valves || Infinity), fitBy: pid });
      }
      if (a.fit) { if (!s.held || s.powered) return null; const fusesIn = Math.min(needed, s.fusesIn + s.held); return Object.assign({}, s, { fusesIn, held: 0, powered: fusesIn >= needed, fitBy: pid }); }
      if (a.out) { if (!s.powered || s.out.includes(pid) || s.down.includes(pid)) return null; return advance(Object.assign({}, s, { out: [...s.out, pid] })); }
      if (a.down && host) { if (s.down.includes(a.down)) return null; return advance(Object.assign({}, s, { down: [...s.down, a.down], deaths: s.deaths + 1 })); }
      if (a.check && host) { const n = advance(s); return n === s ? null : n; }
      if (a.skip && host) return s.scene ? Object.assign({}, s, { scene: null }) : null;
      if (a.retry && host) return s.wiped ? Object.assign({}, s, runState(s.floor, s.run + 1), { scene: null }) : null;
      // someone who's gone (left, or no word from them for 11 s) gives up their seat, so a friend can take it
      if (a.prune && host) {
        const players = s.players.filter(p => room.present(p.id)), keep = id => players.some(p => p.id === id);
        return players.length === s.players.length || !players.length ? null : advance(Object.assign({}, s, { players, down: s.down.filter(keep), out: s.out.filter(keep) }));
      }
      return null;
    },
  };
  // everyone still here who isn't taken is in the lift: down a floor (or out). Nobody left: the floor is lost.
  function advance(s) {
    const here = s.players.filter(p => !room || room.present(p.id)), up = here.filter(p => !s.down.includes(p.id));
    if (up.length && up.every(p => s.out.includes(p.id))) {
      if (s.floor >= FLOORS.length - 1) return Object.assign({}, s, { phase: 'over', scene: 'liftUp', sceneAt: Date.now(), ended: Date.now(), run: s.run + 1, down: [], out: [] });
      return Object.assign({}, s, runState(s.floor + 1, s.run + 1), { scene: ['stairs', 'liftDown'][s.floor], sceneAt: Date.now() });
    }
    if (!up.length && here.length && !s.wiped) return Object.assign({}, s, { wiped: Date.now() });
    return s;
  }

  // ---- rooms ----
  const myName = () => (SETTINGS.name || '').trim().slice(0, 14) || 'Night shift';
  function open(code) {
    if (typeof NetRoom === 'undefined') return false;
    close();
    lastRun = -1; lastScene = null; joinAt = 0; others.clear(); fields.clear(); tsnap.length = 0;
    // (title: its name on the home screen's list of open rooms)
    room = NetRoom.session(Def, code.toUpperCase(), myName(), why => changed(why), { onEvent: (d, from) => onEvent(d, from), title: 'Wrong Floor' });
    wasHost = false;
    return true;
  }
  function close() {
    if (room) { try { room.close(); } catch (e) {} }
    room = null; for (const o of others.values()) if (o.av.root.parent) o.av.root.parent.remove(o.av.root);
    others.clear(); watching = null; myStatus = 0;
  }
  const S = () => (room && room.state) || null;
  const playing = () => { const s = S(); return !!(s && (s.phase === 'play' || s.phase === 'over') && s.players && s.players.some(p => p.id === room.me)); };
  const seatOf = id => { const s = S(); const i = s && s.players ? s.players.findIndex(p => p.id === id) : -1; return Math.max(0, i); };

  // ---- the state changed (on every screen) ----
  function changed(why) {
    // not in the game yet (it had started when you came): ask for a seat now and then, until one is free
    const s0 = S();
    if (s0 && s0.phase === 'play' && s0.players && !s0.players.some(p => p.id === room.me) && Date.now() - joinAt > 3000) { joinAt = Date.now(); room.act({ join: true }); }
    if (why === 'links' || why === 'peers' || why === 'tick') { if (UI.current === 'room') UI.room(lobbyInfo()); if (why === 'links') UI.roomLinks(); if (why !== 'tick' || !playing()) return; }
    const s = S(); if (!s) return;
    if (s.phase === 'lobby') {
      if (lastRun >= 0) { lastRun = -1; H.toLobby(); }
      if (UI.current === 'room' || G0().state === 'title') UI.room(lobbyInfo());
      return;
    }
    if (!s.players.some(p => p.id === room.me)) { if (UI.current === 'room') UI.room(lobbyInfo()); return; }
    if (s.run !== lastRun) {
      lastRun = s.run; seenTaken = new Set(); seenDown = new Set(); seenOut = new Set(); myStatus = 0; watching = null; wipeT = 0; tsnap.length = 0; fields.clear();
      for (const o of others.values()) o.snaps.length = 0;
      const late = (room.now() - (s.sceneAt || 0)) / 1000;
      if (s.scene && late < Math.min(2.5, (SCENE_LEN[s.scene] || 10) - 1)) { lastScene = s.scene; H.scene(s.scene, Math.max(0, late)); }
      else { lastScene = null; if (s.phase === 'over') H.ending(); else H.floor(s.floor, s.seed, s.retryOf); }
      return;
    }
    if (lastScene && !s.scene) { lastScene = null; H.skipScene(); }
    lastScene = s.scene;
    sync();
  }
  // make this screen's floor agree with the state: taken things gone, fuses, power, who's down or out
  function sync() {
    const s = S(), G = G0(), L = G.L; if (!s || !L || L.isSet || G.fi !== s.floor || !L.items) return;
    const P = H.P;
    for (const i of s.taken) {
      if (seenTaken.has(i)) continue; seenTaken.add(i);
      const it = L.items[i]; if (!it) continue;
      it.taken = true; if (it.mesh) it.mesh.visible = false;
      const who = s.by[i], name = nameOf(who);
      if (it.type === 'bank' && who === room.me) { P.battery = Math.min(1, P.battery + 0.5); UI.toast('A power bank. Your phone charges up a bit.'); }
      else if (it.type === 'fuse' && who !== room.me && G.state === 'play') UI.toast(`${name} found a fuse (${s.held + s.fusesIn} of ${L.fusesNeeded}).`);
      else if (it.type === 'fuse' && who === room.me) UI.toast(s.held + s.fusesIn >= L.fusesNeeded ? 'That\'s all the fuses. Now the fuse box by the exit.' : `A fuse (${s.held + s.fusesIn} of ${L.fusesNeeded}).`);
    }
    P.fuses = s.held;
    // valves: the ones friends opened open here too (the gauge climbs; the last one gives the lift its pressure)
    if (L.valvesNeeded && s.turned) {
      let who = '';
      for (const i of s.turned) {
        const it = L.items[i]; if (!it || it.type !== 'valve' || it.open) continue;
        it.open = true; it.turn = 1; if (H.P.turning === it) H.P.turning = null;
        Sound.valveOpen(it.ix, VALVE_Y, it.iz); who = s.turnedBy[i] === room.me ? '' : nameOf(s.turnedBy[i]);
      }
      H.valvesCounted(who, s.turned.length);
      const g = L.items.find(i => i.type === 'gauge');
      if (s.powered && !L.powered && g) H.powerOn(g);
    }
    if (s.fusesIn > L.fusesIn) {
      for (let k = L.fusesIn; k < s.fusesIn; k++) { const slot = Gfx.dyn.fuseSlots[k]; if (slot) slot.visible = true; }
      const box = L.items.find(i => i.type === 'fusebox'); L.fusesIn = s.fusesIn; if (box) { box.filled = s.fusesIn; Sound.fuseIn(box.x, 1.3, box.z); }
      if (s.powered && !L.powered && box) H.powerOn(box);
      else if (!s.powered && G.state === 'play') UI.toast(`${L.fusesNeeded - s.fusesIn} more to go.`);
    }
    for (const id of s.out) {
      if (seenOut.has(id)) continue; seenOut.add(id);
      if (id === room.me) continue;
      const o = others.get(id); if (o) o.av.root.visible = false;
      if (G.state === 'play') UI.toast(`${nameOf(id)} is in the ${L.def.kind === 'rooms' ? 'stairwell' : 'lift'}.`);
    }
    for (const id of s.down) {
      if (seenDown.has(id)) continue; seenDown.add(id);
      if (id === room.me) { if (G.state === 'play') H.caughtByHost(nearestTenant()); continue; }
      const o = others.get(id); if (o && !o.downAt) o.downAt = G.time;
      if (G.state === 'play' || G.state === 'watch') UI.toast(`It took ${nameOf(id)}.`, 3);
    }
    if (s.wiped && !wipeT) { wipeT = G.time; H.wiped(); }
    UI.crew(crewInfo());
  }
  function nearestTenant() { const G = G0(), P = H.P; let b = null, bd = 1e9; for (const T of G.tenants || []) { const d = Math.hypot(T.x - P.x, T.z - P.z); if (d < bd) { bd = d; b = T; } } return b; }
  // a name as text (it goes into toasts, which are HTML)
  const nameOf = id => { const s = S(); const p = s && s.players.find(q => q.id === id); return String(p ? p.name : 'Someone').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); };
  const G0 = () => H.G;

  // ---- quick events ----
  function onEvent(d, from) {
    if (!d || !room) return;
    const s = S(), G = G0();
    if (d.t === 'p') { person(from, d); return; }
    if (!s || d.r !== s.run) return;
    const L = G.L; if (!L || L.isSet) return;
    if (d.t === 'T') { if (!isHost()) { tsnap.push({ at: G.time, list: d.a }); if (tsnap.length > 6) tsnap.shift(); } }
    else if (d.t === 'n') { if (isHost()) Tenants.noise(L, G.tenants, d.x, d.z, d.q); }
    else if (d.t === 'k') H.chalkMark(d.x, d.z, d.y);
    else if (d.t === 'a') { const c = L.cars[d.c]; if (c && !c.alarmed) H.carAlarm(c, true); if (isHost() && c) Tenants.noise(L, G.tenants, c.x, c.z, 36); }
    else if (d.t === 'L') { const lp = L.lamps[d.i]; if (lp && !lp.dead) { lp.dead = true; if (Math.hypot(lp.x - H.P.x, lp.z - H.P.z) < 14) Sound.crackle(lp.x, L.H, lp.z, true); } }
    else if (d.t === 'B') H.blackout(d.i, d.d);
    else if (d.t === 'c') { if (d.id === room.me) { if (G.state === 'play') H.caughtByHost(G.tenants[d.k] || nearestTenant()); } else { const o = others.get(d.id); if (o && !o.downAt) o.downAt = G.time; } }
    else if (d.t === 's') { if (d.id === room.me) H.spotted(); }
  }
  const emit = d => { if (room) { const s = S(); d.r = s ? s.run : 0; room.emit(d); } };
  const isHost = () => !!room && room.isHost();
  // someone's position: kept with the time it came, drawn a little behind (smooth even when messages bunch up)
  function person(id, d) {
    const s = S(); if (!s || !s.players || !s.players.some(p => p.id === id)) return;
    let o = others.get(id);
    if (!o) {
      const seat = seatOf(id), name = nameOf(id), av = People.make(name, seat);
      o = { id, name, seat, av, snaps: [], x: d.x, z: d.z, eye: d.e, yaw: d.y, pitch: d.p, flash: !!d.f, crouch: d.c || 0, st: d.s || 0, speed: 0, vx: 0, vz: 0, stepAcc: 0, downAt: 0, heard: 0 };
      others.set(id, o);
      if (Gfx.world) Gfx.world.add(av.root);
    }
    if (d.r !== s.run) return;
    o.heard = performance.now();
    if (o.av.root.parent !== Gfx.world && Gfx.world) Gfx.world.add(o.av.root);
    o.snaps.push({ at: G0().time, x: d.x, z: d.z, e: d.e, y: d.y, p: d.p, f: !!d.f, c: d.c || 0, s: d.s || 0, sp: !!d.sp, l: d.l || 0 });
    o.valve = d.v != null ? d.v : -1; o.valveAt = G0().time;
    if (o.snaps.length > 8) o.snaps.shift();
  }
  // a new floor: everyone's body goes into the new world
  function newWorld() { for (const o of others.values()) { o.snaps.length = 0; o.downAt = 0; o.av.root.visible = false; o.av.root.rotation.x = 0; if (Gfx.world) Gfx.world.add(o.av.root); } }

  // ---- every step ----
  function tick(dt) {
    if (!room) return;
    const G = G0(), P = H.P, s = S();
    if (!isHost() && wasHost) wasHost = false;
    if (isHost() && !wasHost) { wasHost = true; takeOver(); }
    if (!playing() || !G.L || G.L.isSet) return;
    // where I am (or where I was, while I watch someone else)
    sendT -= dt;
    if (sendT <= 0) {
      sendT = SEND;
      const me = myStatus ? (mine || { x: P.x, z: P.z, e: P.eye, y: P.yaw, p: P.pitch }) : { x: P.x, z: P.z, e: P.eye, y: P.yaw, p: P.pitch };
      const v = !myStatus && P.turning ? G.L.items.indexOf(P.turning) : -1;   // the valve I'm turning (so friends see and hear it)
      emit(Object.assign({ t: 'p', x: r2(me.x), z: r2(me.z), e: r2(me.e), y: r2(me.y), p: r2(me.p), f: myStatus ? 0 : P.flash ? 1 : 0, c: myStatus ? 0 : r2(P.crouchT), s: myStatus, sp: P.sprinting ? 1 : 0, l: myStatus ? 0 : r2(P.leanK) }, v >= 0 ? { v } : {}));
    }
    people(dt);
    // the host: tell everyone where the Tenants are; now and then check whether the floor is done
    if (isHost()) {
      tsendT -= dt;
      if (tsendT <= 0) { tsendT = TSEND; emit({ t: 'T', a: G.tenants.map(T => [r2(T.x), r2(T.z), r2(T.yaw), ST.indexOf(T.state), r2(T.v), r2(T.spotT), r2(T.look || 0), r2(T.aware), T.glitch > 0 ? 1 : 0, T.peek ? r2(T.peek.lean) : 0, T.peek ? T.peek.side : 0, T.peek ? r2(T.peek.sx) : 0, T.peek ? r2(T.peek.sz) : 0, T.peek && T.peek.out ? 1 : 0]) }); }
      checkT -= dt;
      if (checkT <= 0) {
        checkT = 2;
        if (s.phase === 'play' && s.players.some(p => !room.present(p.id))) room.act({ prune: true });
        else if (s.phase === 'play' && (s.out.length || s.down.length)) room.act({ check: true });
      }
      if (s.wiped && G.time - wipeT > 6 && wipeT) { wipeT = G.time + 999; room.act({ retry: true }); }
    }
    UI.crew(crewInfo());
  }
  const r2 = v => Math.round(v * 100) / 100;
  // the others: smooth them along their messages, pose their bodies, their footsteps, their lights
  function people(dt) {
    const G = G0(), L = G.L, now = G.time - LAG, s = S(), lights = [];
    for (const it of L.items) if (it.friend > 0) it.friend -= dt;   // (a friend's hands on a valve: see below)
    for (const o of others.values()) {
      if (!room.present(o.id)) { o.av.root.visible = false; continue; }
      const sn = o.snaps; if (!sn.length) continue;
      let a = sn[0], b = sn[sn.length - 1];
      for (let i = 0; i < sn.length - 1; i++) if (sn[i].at <= now && sn[i + 1].at >= now) { a = sn[i]; b = sn[i + 1]; break; }
      const k = b.at > a.at ? clamp((now - a.at) / (b.at - a.at), 0, 1) : 1;
      const ox = o.x, oz = o.z;
      o.x = lerp(a.x, b.x, k); o.z = lerp(a.z, b.z, k); o.eye = lerp(a.e, b.e, k); o.yaw = a.y + angDiff(a.y, b.y) * k; o.pitch = lerp(a.p, b.p, k); o.lean = lerp(a.l, b.l, k);
      o.flash = b.f; o.crouch = b.c; o.st = b.s; o.sprint = b.sp;
      const moved = Math.hypot(o.x - ox, o.z - oz);
      o.speed += (moved / Math.max(dt, 1e-3) - o.speed) * Math.min(1, dt * 8); o.vx = (o.x - ox) / Math.max(dt, 1e-3); o.vz = (o.z - oz) / Math.max(dt, 1e-3);
      const out = s.out.includes(o.id), down = s.down.includes(o.id) || o.st === 1;
      if (down && !o.downAt) o.downAt = G.time;
      const av = o.av;
      av.root.position.set(o.x, 0, o.z); av.root.rotation.y = o.yaw + Math.PI;
      People.pose(av, dt, { speed: o.speed, crouch: o.crouch, flash: o.flash, pitch: o.pitch, sprint: o.sprint, lean: o.lean || 0, down: o.downAt ? G.time - o.downAt : 0 });
      if (out || o.st === 2 || (watching === o && G.state === 'watch')) av.root.visible = false;   // (and not the one whose eyes you're looking through)
      // a valve they're turning: it turns here too, and groans with every push (their screen says when it's open)
      const tv = o.valve >= 0 && G.time - o.valveAt < SEND * 3 + 0.2 ? L.items[o.valve] : null;
      if (tv && tv.type === 'valve' && !tv.open && !down && !out) {
        tv.turn = Math.min(0.97, tv.turn + dt / VALVE_TURN); tv.friend = 0.3;
        o.pushT = (o.pushT || 0) - dt; if (o.pushT <= 0) { o.pushT = 0.85; Sound.valvePush(tv.ix, VALVE_Y, tv.iz); }
      } else o.pushT = 0;
      // their steps, where they are
      if (!down && !out) {
        o.stepAcc += moved;
        const stride = o.crouch > 0.5 ? 0.55 : o.sprint ? 0.95 : 0.72;
        if (o.stepAcc > stride) { o.stepAcc -= stride; Sound.stepAt(L.def.surface, o.x, o.z, o.crouch > 0.5 ? 0.15 : o.sprint ? 1 : 0.55, L.puddleAt(o.x, o.z) > 0.5); }
        if (o.flash && watching !== o) { const r = People.phoneRay(av, o.yaw, o.pitch); lights.push({ d: Math.hypot(o.x - H.P.x, o.z - H.P.z), r }); }
      }
    }
    // the three nearest lights (but not the one you're watching through: that one is the camera's)
    lights.sort((a, b) => a.d - b.d);
    for (let i = 0; i < 3; i++) {
      const l = lights[i];
      Gfx.U.uOOn.value[i] = l ? 1.15 : 0;
      if (l) { Gfx.U.uOPos.value[i].copy(l.r.pos); Gfx.U.uODir.value[i].copy(l.r.dir); }
    }
  }

  // ---- the Tenants: the host runs them against everyone; everyone else shows them where the host says ----
  function proxyOf(o, L) {
    return {
      id: o.id, x: o.x, z: o.z, yaw: o.yaw, crouch: o.crouch > 0.5, light: L.lightAt(o.x, o.z), flash: o.flash, vx: o.vx, vz: o.vz, hidden: false,
      leanX: Math.cos(o.yaw) * (o.lean || 0) * Player.LEAN, leanZ: -Math.sin(o.yaw) * (o.lean || 0) * Player.LEAN,   // (their head, if they peek)
      facingT: T => { const dx = T.x - o.x, dz = T.z - o.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(o.yaw) * dx - Math.cos(o.yaw) * dz) / d; },
      onSpotted: () => emit({ t: 's', id: o.id }),
    };
  }
  function fieldOf(id, x, z, L) {
    const c = L.cellOf(x, z), i = L.idx(c.x, c.z); let f = fields.get(id);
    if (!f || f.cell !== i) { f = { cell: i, f: L.bfs(c.x, c.z) }; fields.set(id, f); }
    return f.f;
  }
  const looks = (o, x, z, y, L) => {
    const dx = x - o.x, dz = z - o.z, dy = y - o.eye, d = Math.hypot(dx, dz, dy) || 1;
    return d < 20 && (dx * -Math.sin(o.yaw) * Math.cos(o.pitch) + dy * Math.sin(o.pitch) + dz * -Math.cos(o.yaw) * Math.cos(o.pitch)) / d > 0.88 && L.los(o.x, o.z, x, z);
  };
  // returns the Tenant that caught the player on this screen, if one did
  function runTenants(L, dt, TG, me, myTurn) {
    const G = G0(), s = S();
    if (!isHost()) { puppets(L, dt); return null; }
    const remote = [...others.values()].filter(o => room.present(o.id) && o.snaps.length && !s.down.includes(o.id) && !s.out.includes(o.id) && o.st === 0);
    const list = remote.map(o => Object.assign(proxyOf(o, L), { field: fieldOf(o.id, o.x, o.z, L) }));
    if (myTurn) list.unshift(Object.assign(me, { id: room.me, field: TG.playerField }));
    if (!list.length) { for (const T of G.tenants) { T.v = 0; Body.pose(T, dt); } return null; }
    const tg = Object.assign({}, TG, {
      seenByPlayer: TG.seenByPlayer || remote.some(o => G.tenants.some(T => looks(o, T.x, T.z, 1.6, L))),
      lookingAt: (x, z, y) => TG.lookingAt(x, z, y) || remote.some(o => looks(o, x, z, y, L)),
    });
    let mine = null;
    for (const T of G.tenants) {
      // who it's after: whoever it's chasing, else whoever it can see best
      let p = T.state === 'chase' && list.find(q => q.id === T.target);
      if (!p) {
        let best = -1e9;
        for (const q of list) { const d = Math.hypot(q.x - T.x, q.z - T.z), sc = (d < 24 && L.los(T.x, T.z, q.x, q.z) ? 20 : 0) + (q.flash ? 4 : 0) + q.light * 4 - d; if (sc > best) { best = sc; p = q; } }
      }
      const was = T.state;
      tg.playerField = p.field;
      const r = Tenants.step(L, T, p, dt, tg);
      if (T.state === 'chase' && was !== 'chase') T.target = p.id;
      let got = r === 'caught' && !TG.grace ? p : null;
      if (!got && T.state === 'chase' && !TG.grace) for (const q of list) if (q !== p && Math.hypot(q.x - T.x, q.z - T.z) < 0.7 && L.los(T.x, T.z, q.x, q.z, true)) { got = q; break; }
      if (got) {
        if (got.id === room.me) { if (!G.god) mine = T; }
        else { room.act({ down: got.id }); emit({ t: 'c', id: got.id, k: T.k }); const o = others.get(got.id); if (o) o.downAt = G.time; }
        if (!(got.id === room.me && G.god)) { T.state = 'wander'; T.goal = null; T.pause = 3.5; T.aware = 0; T.target = null; }
      }
    }
    return mine;
  }
  // everyone but the host: put each Tenant where the host said, a little behind, and let it walk, sound and twitch here
  function puppets(L, dt) {
    const G = G0(), now = G.time - LAG; if (!tsnap.length) { for (const T of G.tenants) Tenants.puppet(L, T, dt, null, H.P); return; }
    let a = tsnap[0], b = tsnap[tsnap.length - 1];
    for (let i = 0; i < tsnap.length - 1; i++) if (tsnap[i].at <= now && tsnap[i + 1].at >= now) { a = tsnap[i]; b = tsnap[i + 1]; break; }
    const k = b.at > a.at ? clamp((now - a.at) / (b.at - a.at), 0, 1) : 1;
    G.tenants.forEach((T, i) => {
      const p = a.list[i], q = b.list[i]; if (!p || !q) return;
      const jump = Math.hypot(q[0] - p[0], q[1] - p[1]) > 3;   // it moved itself (relocating, peeking): no sliding across
      T.x = jump ? q[0] : lerp(p[0], q[0], k); T.z = jump ? q[1] : lerp(p[1], q[1], k); T.yaw = jump ? q[2] : p[2] + angDiff(p[2], q[2]) * k;
      Tenants.puppet(L, T, dt, { state: ST[q[3]] || 'wander', v: q[4], spotT: q[5], look: q[6], aware: q[7], glitch: q[8], lean: q[9], side: q[10], sx: q[11], sz: q[12], out: q[13] }, H.P);
    });
  }
  // the host left and it's us now: the Tenants carry on from where they were last seen, thinking for themselves
  function takeOver() {
    const G = G0(); if (!G.tenants) return;
    for (const T of G.tenants) { T.goal = null; T.pause = 1; T.thinkT = 0; if (T.state === 'chase' || T.state === 'peek') { T.state = 'search'; T.searchT = 6; T.peek = null; } }
  }

  // ---- what this screen does ----
  function take(it) { const L = G0().L, i = L.items.indexOf(it); if (i < 0) return; room.act({ take: i, fuse: it.type === 'fuse' }); }
  function turn(it) { const L = G0().L, i = L.items.indexOf(it); if (i >= 0) room.act({ turn: i }); }
  const api = {
    get on() { return playing(); }, get room() { return room; }, get isHost() { return isHost(); }, get code() { return room ? room.code : ''; },
    get state() { return S(); }, get others() { return others; }, id: Def.id, get status() { return myStatus; }, get watching() { return watching; },
    hooks(h) { H = h; },
    create() { return open(NetRoom.newCode(4)); },
    join(code) { return open(String(code || '').replace(/[^a-z0-9]/gi, '').slice(0, 8)); },
    leave() { close(); },
    start() { if (room && isHost() && S() && S().phase === 'lobby') room.act({ start: true }); },
    again() { if (room) room.act({ rematch: true }); },
    toLobby() { if (room && isHost()) room.act({ lobby: true }); },
    skip() { if (room && isHost()) room.act({ skip: true }); },
    tick, runTenants, sync, newWorld, take, turn,
    fit() { room.act({ fit: true }); },
    out() { const P = H.P; mine = { x: P.x, z: P.z, e: P.eye, y: P.yaw, p: P.pitch }; myStatus = 2; room.act({ out: true }); },
    down() { const P = H.P; mine = { x: P.x, z: P.z, e: P.eye, y: P.yaw, p: P.pitch }; myStatus = 1; if (isHost()) room.act({ down: room.me }); },
    noise(x, z, q) { if (!isHost()) { const t = performance.now(); if (q < 6 && t - lastTaken < 250) return; lastTaken = t; emit({ t: 'n', x: r2(x), z: r2(z), q: r2(q) }); } },
    chalk(x, z, y) { emit({ t: 'k', x: r2(x), z: r2(z), y: r2(y) }); },
    alarm(c) { const L = G0().L; emit({ t: 'a', c: L.cars.indexOf(c) }); },
    lampDied(i) { emit({ t: 'L', i }); },
    blackout(idx, dur) { emit({ t: 'B', i: idx, d: r2(dur) }); },
    // where on the floor I start: side by side across the start
    spawn(L) {
      const s = S(), n = s ? s.players.length : 1, k = seatOf(room.me), off = (k - (n - 1) / 2) * 0.8;
      const rx = Math.cos(L.start.yaw), rz = -Math.sin(L.start.yaw), x = L.start.x + rx * off, z = L.start.z + rz * off;
      return L.solidAt(x, z, 0.35) ? { x: L.start.x, z: L.start.z } : { x, z };
    },
    diff() { const s = S(); return s && s.diff != null ? s.diff : SETTINGS.difficulty; },
    // watching the others while you wait (taken, or in the lift)
    living() { const s = S(); return [...others.values()].filter(o => room.present(o.id) && !s.down.includes(o.id) && !s.out.includes(o.id) && o.st === 0 && o.snaps.length); },
    watchNext() { const l = api.living(); if (!l.length) { watching = null; return null; } const i = l.indexOf(watching); watching = l[(i + 1) % l.length]; return watching; },
    watchView() { if (!watching || !api.living().includes(watching)) api.watchNext(); return watching; },
    floorNow() { const s = S(); return s ? { floor: s.floor, seed: s.seed, phase: s.phase } : null; },
    stats() { const s = S(); return s ? { time: ((s.ended || room.now()) - s.t0) / 1000, deaths: s.deaths, players: s.players.map(p => p.name) } : null; },
  };
  // for the lobby and the HUD
  function lobbyInfo() {
    const s = S(), people = room ? room.people() : [], seated = !!(s && s.players && s.players.some(p => p.id === room.me));
    // four play at once: in the room, the first four in; once it's going, a fifth waits for a seat
    const full = !!s && (s.phase === 'lobby' ? people.findIndex(p => p.me) >= MAX : !seated && (s.players || []).length >= MAX);
    return { code: room ? room.code : '', host: isHost(), phase: s ? s.phase : 'connecting', people, full, connected: !!(room && room.net && room.net.upCount()), diff: s && s.diff != null ? s.diff : SETTINGS.difficulty };
  }
  function crewInfo() {
    const s = S(); if (!s || !s.players) return null;
    return s.players.filter(p => p.id === room.me || room.present(p.id)).map(p => ({ name: p.name, me: p.id === room.me, down: s.down.includes(p.id), out: s.out.includes(p.id) }));
  }
  api.lobbyInfo = lobbyInfo;
  return api;
})();
