/* Wrong Floor: the game. Floors (enterFloor), the fixed 60 Hz step (tick) and drawing (draw), the lamps (flicker,
   and going out near the Tenant), steam vents, using things, calm and fear, hallucinations when calm runs low, being
   caught, going down a floor, the scenes (scenes.js: the opening, between floors, the ending) and the sets they play
   in (sets.js), playing together (net.js: watching the others once you're taken or through), the title screen's slow
   walk, and the test hooks (window.game). */
'use strict';
const Game = (() => {
  const P = Player.P, cam = Gfx.camera;
  const G = { L: null, def: null, fi: 0, tenants: [], state: 'title', floorTime: 0, grace: 0, playerField: null, pfCell: -1, pfBuf: null,
    fear: 0, chase: 0, seen: 0, caughtT: 0, catcher: null, transT: 0, phantom: null, phantomT: 30, whisperT: 20, saveT: 0, surge: 0, calmPing: 14,
    time: 0, title: null, god: false, lastTap: 0, spotted: 0, hurt: 0, notesRun: [] };
  const FACE = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // ---- floors ----
  function enterFloor(i, seed, retry, scene) {
    G.demo = null; G.god = false; G.roll = 0;
    G.fi = i; G.def = floorDef(i, Net.on ? Net.diff() : undefined); G.menu = false;
    const L = G.L = makeFloor(G.def, seed == null ? (Date.now() % 1e6) + 1 : seed);
    if (Net.on) { const sp = Net.spawn(L); L.start = Object.assign({}, L.start, sp); }
    Gfx.buildFloor(L); Sound.setRoom(G.def.kind); Tenants.clearFields();
    for (const lp of L.lamps) lp.on = true;
    G.tenants = L.tenantCells.map((c, k) => { const T = Tenants.make(L, c, k); Gfx.world.add(T.model); return T; });
    if (Net.on) Net.newWorld();
    G.phantom = Body.make(); G.phantom.visible = false; G.phantom.scale.setScalar(Math.min(1, (L.H - 0.14) / 2.6)); Gfx.world.add(G.phantom);
    G.ph = { on: false, t: 0, look: 0, T: { model: G.phantom, phase: 0, v: 0, age: 0, headT: 0, headTilt: 0, tilt: 0, look: 0, state: 'stare' } };
    Player.reset(L, i > 0 || retry);
    if (retry) { P.calm = Math.max(P.calm, 0.85); P.battery = Math.max(P.battery, 0.5); P.flash = G.def.kind !== 'rooms'; }
    G.pfBuf = new Int16Array(L.N * L.N); G.pfCell = -1; G.playerField = null;
    Object.assign(G, { floorTime: 0, grace: G.def.grace, fear: 0, chase: 0, seen: 0, surge: 0, phantomT: 25 + Math.random() * 20, whisperT: 15, calmPing: 14, spotted: 0, hurt: 0, chalk: [], alarms: [], blackT: 110 + Math.random() * 90, blackEnd: 0 });
    if (!Net.on) { SAVE.floor = i; SAVE.started = true; saveGame(); }
    if (Net.on) Net.sync();
    if (scene) { G.state = 'scene'; UI.show(null); UI.clearMessages(); UI.hud(false); UI.touch(false); UI.closeNote(); Sound.setRoom(G.def.kind); return; }
    startPlay();
  }
  // play begins on this floor: HUD, controls, the floor's title
  function startPlay() {
    const L = G.L, i = G.fi;
    G.state = 'play'; G.roll = 0;
    UI.show(null); UI.clearMessages(); UI.hud(true); UI.touch(true); UI.closeNote(); UI.intro(G.def); UI.fade(false);
    Input.active = true; Input.clear(); Input.lock();
    Sound.init(); Sound.setRoom(G.def.kind); Sound.sting();
    setTimeout(() => { if (G.state === 'play' && G.L === L && !G.demo) UI.toast(i === 0 ? 'Find the fuses. Put them in the fuse box by the exit.' : G.def.valves ? `No fuses down here: the lift runs on the water in the pipes. Open all ${G.def.valves} valves. Listen for the hissing.` : `${G.def.fuses} fuses this time. Keep quiet.`, 4.5); }, 4200);
    if (!IS_TOUCH && document.pointerLockElement !== Gfx.canvas) setTimeout(() => { if (G.state === 'play' && G.L === L && document.pointerLockElement !== Gfx.canvas) UI.toast('Click to look around.', 3); }, 900);
  }
  function newRun(i, carry, intro) {
    if (!carry) { SAVE.runTime = 0; SAVE.deaths = 0; SAVE.runNotes = []; }
    SAVE.runNotes = SAVE.runNotes || [];
    if (intro && i === 0) { Sound.init(); Input.lock(); playScene('intro'); return; }
    enterFloor(i, null, carry);
  }

  // ---- scenes (scenes.js) in hand-built sets (sets.js) ----
  function loadSet(name) {
    const L = makeSet(name);
    G.L = L; G.def = L.def; G.tenants = []; G.phantom = null; G.ph = null; G.demo = null; G.title = null;
    Gfx.buildFloor(L); L.dressed = SETS[name].dress(L, Gfx.world);
    for (const lp of L.lamps) lp.on = true;
    Sound.setRoom(L.def.kind);
    return L;
  }
  const sceneApi = {
    G, P, loadSet,
    // a lamp flickers for a while, then goes back to how it was
    flicker(lp, secs) { if (!lp) return; if (!lp.flickUntil) lp.flickWas = lp.state; lp.state = 'flicker'; lp.dead = false; lp.t = 0; lp.flickUntil = G.time + secs; },
    afterIntro(skipped) {
      const f = Net.on ? Net.floorNow() : null;
      if (skipped) { enterFloor(f ? f.floor : 0, f ? f.seed : null); return; }
      enterFloor(f ? f.floor : 0, f ? f.seed : null, false, true); Scenes.start('wake', sceneApi);
    },
    play() { startPlay(); },
    // after the stairs or the lift down: the next floor, with your light as you left it
    nextFloor(i) { G.sceneRoom = null; const f = Net.on ? Net.floorNow() : null; enterFloor(f ? f.floor : i, f ? f.seed : null); P.flash = G.flashWas && P.battery > 0; },
    ending() { G.sceneRoom = null; ending(); },
  };
  function playScene(name, opts) {
    if (G.state === 'play' || G.state === 'transition') G.flashWas = P.flash;
    G.state = 'scene'; G.roll = 0; G.sceneRoom = null;
    Object.assign(P, { flash: false, calm: 1, crouch: false, crouchT: 0, shake: 0, bob: 0, moving: 0 });
    UI.show(null); UI.clearMessages(); UI.hud(false); UI.touch(false); UI.closeNote();
    Input.active = false; Input.clear();
    Scenes.start(name, sceneApi, opts);
  }
  function skipScene() {
    if (G.state !== 'scene') return;
    if (Net.on && Scenes.name !== 'wake') { if (Net.isHost) Net.skip(); else if (!G.skipTold || G.time - G.skipTold > 4) { G.skipTold = G.time; UI.caption('Only the host can skip this.'); } return; }
    Scenes.skip();
  }
  function restartFloor() { enterFloor(G.fi, null, true); }
  function toMenu() { if (Net.room) Net.leave(); if (Scenes.on) Scenes.finish(true); G.state = 'title'; UI.crew(null); UI.watch(null); Input.active = false; Input.unlock(); UI.fade(false); startTitle(); UI.menu(); }
  // playing together the world goes on while your menu is open (you stand still in it)
  function pause() {
    if (Net.on) { if ((G.state !== 'play' && G.state !== 'watch') || G.menu) return; G.menu = true; Input.active = false; Input.unlock(); UI.touch(false); UI.pause(true); return; }
    if (G.state !== 'play') return; G.state = 'paused'; Input.active = false; Input.unlock(); Sound.mute(true); UI.hud(false); UI.touch(false); UI.pause();
  }
  function resume() {
    if (G.menu) { G.menu = false; UI.show(null); if (G.state === 'play') { UI.touch(true); Input.active = true; Input.clear(); Input.lock(); } else Input.active = true; return; }
    if (G.state !== 'paused') return; G.state = 'play'; UI.show(null); UI.hud(true); UI.touch(true); Input.active = true; Input.clear(); Input.lock(); Sound.mute(false);
  }
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.state === 'play' && !IS_TOUCH && performance.now() - G.lastLock > 400) pause(); if (document.pointerLockElement) G.lastLock = performance.now(); });
  G.lastLock = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // a hidden tab gets no frames: playing together the host still has to run the Tenants (browsers allow ~1 timer a second)
  setInterval(() => { if (!document.hidden || !Net.on || manual) return; const now = performance.now(), d = Math.min(1.5, (now - last) / 1000); last = now; for (let k = 0; k < Math.round(d * 60); k++) tick(1 / 60); }, 500);

  // ---- the title: a slow walk through Floor 0, something standing far off ----
  function startTitle() {
    const L = G.L = makeFloor(FLOORS[0], 4242); G.def = FLOORS[0]; G.fi = 0;
    Gfx.buildFloor(L); Tenants.clearFields();
    for (const lp of L.lamps) lp.on = true;
    // a route between two far cells
    const a = L.start.cell, far = L.dist.reduce((b, d, i) => (d > L.dist[b] ? i : b), 0), b = { x: far % L.N, z: (far / L.N) | 0 };
    const f = L.bfs(b.x, b.z), path = [];
    let c = { x: a.x, z: a.z };
    for (let n = 0; n < 400; n++) { path.push({ x: (c.x + 0.5) * L.C, z: (c.z + 0.5) * L.C }); const h = f[L.idx(c.x, c.z)]; if (h <= 0) break; let nx = null; for (let k = 0; k < 4; k++) if (L.passable(c.x, c.z, k)) { const q = { x: c.x + L.DIRS[k][0], z: c.z + L.DIRS[k][1] }; if (f[L.idx(q.x, q.z)] === h - 1) { nx = q; break; } } if (!nx) break; c = nx; }
    G.title = { path: path.slice(0, Math.max(2, path.length - 5)), s: 0 };
    const T = Tenants.make(L, b, 0); T.state = 'stare'; Gfx.world.add(T.model); G.tenants = [T];
    Object.assign(P, { x: path[0].x, z: path[0].z, yaw: 0, pitch: -0.02, eye: 1.62, flash: false, calm: 1, crouch: false, crouchT: 0 });
    G.fear = 0; G.chase = 0;
  }
  function pathAt(path, s) {
    let d = s;
    for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); if (d <= l) return { x: lerp(a.x, b.x, d / l), z: lerp(a.z, b.z, d / l) }; d -= l; }
    return null;
  }
  function titleTick(dt) {
    const t = G.title; if (!t) return;
    t.s += dt * 0.75;
    let p = pathAt(t.path, t.s), ahead = pathAt(t.path, t.s + 2.5);
    if (!p || !ahead) { t.s = 0; p = pathAt(t.path, 0); ahead = pathAt(t.path, 2.5) || p; P.x = p.x; P.z = p.z; P.yaw = Math.atan2(-(ahead.x - p.x), -(ahead.z - p.z)); }
    P.x += (p.x - P.x) * Math.min(1, dt * 1.5); P.z += (p.z - P.z) * Math.min(1, dt * 1.5);
    const want = Math.atan2(-(ahead.x - P.x), -(ahead.z - P.z));
    P.yaw += angDiff(P.yaw, want) * Math.min(1, dt * 0.8);
    P.eye = 1.62 + Math.sin(t.s * 3.2) * 0.012;
    P.light = G.L.lightAt(P.x, P.z);
    for (const T of G.tenants) { T.v = 0; T.age += dt; Body.pose(T, dt); T.model.position.set(T.x, 0, T.z); T.model.rotation.y = Math.atan2(P.x - T.x, P.z - T.z); }
    updateLamps(dt);
  }

  // ---- things the player does ----
  function noise(x, z, r) { if (!G.L) return; if (Net.on && !Net.isHost) { Net.noise(x, z, r); return; } Tenants.noise(G.L, G.tenants, x, z, r, P); }
  function steamNear(x, z) { return !!(G.L && G.L.vents.some(v => v.on > 0 && Math.hypot(v.x - x, v.z - z) < 5.5)); }
  const noPower = L => (L.valvesNeeded ? `No pressure. ${L.valvesOpen} of ${L.valvesNeeded} valves are open.` : `No power. The fuse box has ${L.fusesIn} of ${L.fusesNeeded} fuses.`);
  function useTarget() {
    const L = G.L, it = P.target; if (!it) return;
    // a valve: start turning it (turnValve keeps it going while use is held); the gauge: how many are open
    if (it.type === 'valve') { if (!it.open) { P.turning = it; P.pushT = 0; } return; }
    if (it.type === 'gauge') {
      if (L.powered) { UI.toast('The needle is in the green. The lift has pressure. Go.'); return; }
      const left = L.valvesNeeded - L.valvesOpen; Sound.pickup('deny'); UI.toast(`${left} more valve${left > 1 ? 's' : ''} to open. Listen for the hissing.`); return;
    }
    if (Net.on) {
      if (it.type === 'fuse' || it.type === 'bank') { it.taken = true; it.mesh.visible = false; Sound.pickup(it.type); noise(P.x, P.z, 2); Net.take(it); return; }
      if (it.type === 'fusebox') { if (L.powered) return; if (!P.fuses) { Sound.pickup('deny'); UI.toast(`It needs ${L.fusesNeeded - L.fusesIn} more fuse${L.fusesNeeded - L.fusesIn > 1 ? 's' : ''}.`); return; } Net.fit(); noise(it.x, it.z, 9); return; }
      if (it.type === 'exit') { if (!L.powered) { Sound.pickup('deny'); UI.toast(noPower(L)); return; } Sound.door(G.def.kind !== 'rooms'); toWatch(2); Net.out(); return; }   // (the host's own act can start the next scene at once)
    }
    if (it.type === 'fuse') {
      it.taken = true; it.mesh.visible = false; P.fuses++; Sound.pickup('fuse'); noise(P.x, P.z, 2);
      const got = P.fuses + L.fusesIn;
      UI.toast(got >= L.fusesNeeded ? 'That\'s all the fuses. Now the fuse box by the exit.' : `A fuse (${got} of ${L.fusesNeeded}).`);
    } else if (it.type === 'bank') {
      it.taken = true; it.mesh.visible = false; P.battery = Math.min(1, P.battery + 0.5); Sound.pickup('bank'); UI.toast('A power bank. Your phone charges up a bit.');
    } else if (it.type === 'note') {
      it.taken = true; it.mesh.visible = false; Sound.pickup('note');
      if (!SAVE.notes.includes(it.id)) SAVE.notes.push(it.id);
      SAVE.runNotes = SAVE.runNotes || []; if (!SAVE.runNotes.includes(it.id)) SAVE.runNotes.push(it.id);
      saveGame(); G.state = 'note'; UI.note(it.id); Input.clear();
    } else if (it.type === 'cooler') {
      if (it.cups <= 0) { Sound.pickup('deny'); return; }
      it.cups--; P.calm = Math.min(1, P.calm + 0.5); Sound.pickup('drink'); noise(P.x, P.z, 4);
      UI.toast(P.calm > 0.9 ? 'Cold water. You feel steadier.' : 'Cold water. A little steadier.');
    } else if (it.type === 'fusebox') {
      if (L.powered) return;
      if (!P.fuses) { Sound.pickup('deny'); UI.toast(`It needs ${L.fusesNeeded - L.fusesIn} more fuse${L.fusesNeeded - L.fusesIn > 1 ? 's' : ''}.`); return; }
      for (let k = 0; k < P.fuses; k++) { const slot = Gfx.dyn.fuseSlots[L.fusesIn + k]; if (slot) slot.visible = true; }
      L.fusesIn += P.fuses; P.fuses = 0; it.filled = L.fusesIn;
      Sound.fuseIn(it.x, 1.3, it.z); noise(it.x, it.z, 9);
      if (L.fusesIn >= L.fusesNeeded) powerOn(it);
      else UI.toast(`${L.fusesNeeded - L.fusesIn} more to go.`);
    } else if (it.type === 'exit') {
      if (!L.powered) { Sound.pickup('deny'); UI.toast(noPower(L)); return; }
      leave();
    }
  }
  // ---- valves (Floor −2): hold use on one and it turns; every push groans, and the Tenants hear it (much less while
  // steam is roaring nearby). Open, it clanks, water bangs through the pipes and the gauge by the lift climbs. ----
  const VALVE_TURNS = 1.25;   // the wheel's turns from shut to open
  function turnValve(dt) {
    const v = P.turning; if (!v) return;
    if (v.open || P.target !== v || !Input.using) { P.turning = null; return; }
    v.turn = Math.min(1, v.turn + dt / VALVE_TURN);
    P.pushT -= dt;
    if (P.pushT <= 0) { P.pushT = 0.85; Sound.valvePush(v.ix, VALVE_Y, v.iz); noise(v.x, v.z, steamNear(v.x, v.z) ? 2 : 7); }
    if (v.turn >= 1) openValve(v);
  }
  function openValve(v) {
    P.turning = null; v.open = true; v.turn = 1;
    Sound.valveOpen(v.ix, VALVE_Y, v.iz); noise(v.x, v.z, steamNear(v.x, v.z) ? 4 : 10);
    if (Net.on) { Net.turn(v); return; }   // the host counts it; Net.sync moves the gauge on every screen
    valvesCounted();
  }
  // the gauge: count the open valves; all of them gives the lift its pressure. who: the friend who opened the last one
  function valvesCounted(who, count) {   // (count: how many the host says are open, together)
    const L = G.L, n = count != null ? count : L.items.filter(i => i.type === 'valve' && i.open).length, g = L.items.find(i => i.type === 'gauge');
    if (n <= L.valvesOpen) return;
    L.valvesOpen = n;
    if (g) Sound.gaugeTick(g.x, 1.42, g.z);
    if (n >= L.valvesNeeded) { if (g && !L.powered) powerOn(g); return; }
    if (G.state === 'play') UI.toast(`${who ? who + ' opened a valve' : 'The valve is open'} (${n} of ${L.valvesNeeded}). Water bangs through the pipes.`);
  }
  // a chalk arrow on the floor just ahead, pointing the way you face (the last 16 stay)
  function chalk() {
    const L = G.L, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), x = P.x + fx * 0.6, z = P.z + fz * 0.6;
    if (!L || L.isSet || L.solidAt(x, z, 0.12)) { Sound.pickup('deny'); return; }
    chalkMark(x, z, P.yaw); if (Net.on) Net.chalk(x, z, P.yaw);
    Sound.play('chalk', { gain: 0.55, jitter: 0.08 }); noise(P.x, P.z, 1.5);
    if (!G.chalkTold) { G.chalkTold = true; UI.toast('A chalk arrow. You have plenty of chalk.', 2.5); }
  }
  function chalkMark(x, z, yaw) {
    G.chalk.push(Gfx.chalkMark(x, z, yaw));
    if (G.chalk.length > 24) { const o = G.chalk.shift(); if (o.parent) o.parent.remove(o); }
  }
  // remote: someone else set it off (their screen told everyone; the host has already made the noise)
  function carAlarm(c, remote) {
    c.alarmed = true;
    Sound.carAlarm(c.x, 1.0, c.z, 9);
    if (!remote) { if (Net.on) Net.alarm(c); noise(c.x, c.z, 36); }
    G.alarms.push({ c, g: Gfx.carLights(c), t: 9 });
    if (!G.alarmTold) { G.alarmTold = true; UI.toast('A car alarm. Everything down here heard that.', 4); }
  }
  // together the host picks whose part of the floor goes dark, and tells everyone which lamps
  function blackout() {
    const L = G.L, dur = 4.5 + Math.random() * 2.5;
    G.blackT = 140 + Math.random() * 120;
    const by = Net.on ? [{ x: P.x, z: P.z }, ...Net.living()][Math.floor(Math.random() * (1 + Net.living().length))] : P;
    const idx = []; L.lamps.forEach((lp, i) => { if (!lp.dead && Math.hypot(lp.x - by.x, lp.z - by.z) < 20) idx.push(i); });
    applyBlackout(idx, dur); if (Net.on) Net.blackout(idx, dur);
  }
  function applyBlackout(idx, dur) {
    const L = G.L; G.blackEnd = G.time + dur;
    for (const i of idx) { const lp = L.lamps[i]; if (lp) lp.blackUntil = G.time + dur + Math.random() * 0.4; }
    if (idx.some(i => L.lamps[i] && Math.hypot(L.lamps[i].x - P.x, L.lamps[i].z - P.z) < 24)) Sound.play('power_off', { gain: 0.75, send: 0.5, jitter: 0 }); else G.blackEnd = 0;
  }
  function powerOn(box) {
    const L = G.L; L.powered = true; G.surge = 1;
    if (box.type === 'gauge') Sound.pressureUp(box.x, 1.42, box.z); else Sound.powerUp(box.x, 1.5, box.z);
    if (!Net.on || Net.isHost) noise(box.x, box.z, 999);
    if (Gfx.dyn.fuseLamp) Gfx.dyn.fuseLamp.uniforms.uColor.value.set(0x40ff60);
    if (Gfx.dyn.liftBtn) Gfx.dyn.liftBtn.uniforms.uColor.value.set(0xffd080);
    // dead lamps come back for a moment
    for (const lp of L.lamps) if (lp.dead && Math.random() < 0.5) { lp.dead = false; lp.state = 'flicker'; }
    UI.toast(L.def.kind === 'rooms' ? 'Something heavy clunks on. The exit has power. It heard that too. Go.' : box.type === 'gauge' ? 'The needle swings into the green. The lift has pressure. It heard that too. Go.' : 'The lift has power. It heard that too. Go.', 5);
  }
  function leave() {
    G.state = 'transition'; G.transT = 0; Sound.door(G.def.kind !== 'rooms'); UI.fade(true); UI.hud(false); UI.touch(false);
  }
  function caught(T) {
    if (!T) return;
    G.state = 'caught'; G.caughtT = 0; G.catcher = T; T.state = 'chase'; G.menu = false; UI.show(null);
    Sound.scare(); if (!Net.on) { SAVE.deaths++; saveGame(); } else Net.down(); UI.hud(false); UI.touch(false);
  }

  // ---- lamps: flicker, go out near the Tenant, sometimes for good ----
  function updateLamps(dt) {
    const L = G.L, rf = SETTINGS.reduceFlash; let dirty = false;
    G.surge = Math.max(0, G.surge - dt * 0.35);
    for (let i = 0; i < L.lamps.length; i++) {
      const lp = L.lamps[i];
      if (lp.flickUntil && G.time > lp.flickUntil) { lp.state = lp.flickWas; lp.dead = lp.state === 'dead'; lp.flickUntil = 0; lp.on = true; }
      let near = 99;
      for (const T of G.tenants) { const d = Math.hypot(T.x - lp.x, T.z - lp.z); if (d < near) near = d; }
      lp.t -= dt;
      let v;
      if (lp.dead) v = 0;
      else if (lp.keep) v = lp.base;
      else if (near < 2.6) { v = 0; lp.took = true; }
      else if (near < 6.5) {
        if (lp.t <= 0) { lp.t = rf ? 0.35 + Math.random() * 0.3 : 0.04 + Math.random() * 0.12; lp.on = Math.random() > (6.5 - near) / 4.2 * 0.75; }
        v = lp.base * (lp.on ? 1 : rf ? 0.45 : 0.03);
      } else {
        if (lp.took) { lp.took = false; if ((!Net.on || Net.isHost) && Math.random() < 0.12) { lp.dead = true; if (Net.on) Net.lampDied(i); if (Math.hypot(lp.x - P.x, lp.z - P.z) < 14) Sound.crackle(lp.x, L.H, lp.z, true); } }
        if (lp.dead) v = 0;
        else if (lp.state === 'flicker') {
          if (lp.t <= 0) { lp.on = !lp.on; lp.t = lp.on ? 0.3 + Math.random() * 3.5 : rf ? 0.5 : 0.03 + Math.random() * 0.2; if (!lp.on && Math.hypot(lp.x - P.x, lp.z - P.z) < 9) Sound.crackle(lp.x, L.H - 0.05, lp.z, false); }
          v = lp.base * (lp.on ? 1 : rf ? 0.55 : 0.05);
        } else { v = lp.base; lp.on = true; }
      }
      if (lp.blackUntil) { if (G.time < lp.blackUntil) v = 0; else { lp.blackUntil = 0; if (!lp.dead) { lp.flickWas = lp.flickUntil ? lp.flickWas : lp.state; lp.state = 'flicker'; lp.flickUntil = G.time + 0.9 + Math.random() * 0.8; } } }
      if (G.surge > 0 && v > 0) v *= 1 + G.surge * 0.6;
      v = Math.round(v * 40) / 40;
      if (Math.abs(v - lp.cur) > 0.012) { L.setLamp(lp, v); Gfx.setLampLook(i, v / Math.max(lp.base, 0.01)); dirty = true; }
    }
    if (dirty) Gfx.uploadLight(L);
  }
  function updateVents(dt) {
    for (const v of G.L.vents) {
      if (v.on > 0) { v.on -= dt; if (v.on <= 0) v.t = v.period; }
      else { v.t -= dt; if (v.t <= 0) { v.on = 3.6; if (Math.hypot(v.x - P.x, v.z - P.z) < 26) Sound.steam(v.x, 0.3, v.z, 3.6); } }
    }
  }

  // ---- seeing the Tenant (and things that aren't there) ----
  function inView(x, z, y, margin = 1.1) {
    const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    const half = (cam.fov * Math.PI / 180) / 2 * Math.max(1, cam.aspect) * margin;
    return Math.acos(clamp((dx * fx + dz * fz) / d, -1, 1)) < half;
  }
  function phantoms(dt) {
    const ph = G.phantom, S = G.ph, L = G.L; if (!ph || !S) return;
    if (S.on) {
      S.t += dt;
      const d = Math.hypot(ph.position.x - P.x, ph.position.z - P.z), looked = inView(ph.position.x, ph.position.z, 1.8, 0.35);
      S.look = looked ? S.look + dt : 0;
      S.T.age += dt; S.T.v = 0; Body.pose(S.T, dt);
      if (S.t > 3 || S.look > 0.45 || d < 7) { S.on = false; ph.visible = false; if (Math.random() < 0.5) Sound.whisper(); }
      return;
    }
    if (P.calm >= 0.4) return;
    G.phantomT -= dt;
    if (G.phantomT > 0) return;
    G.phantomT = 22 + Math.random() * 25 * (0.4 + P.calm);
    for (let k = 0; k < 20; k++) {
      const a = P.yaw + (Math.random() - 0.5) * 1.0, d = 9 + Math.random() * 8, x = P.x - Math.sin(a) * d, z = P.z - Math.cos(a) * d;
      if (x < 1 || z < 1 || x > L.W - 1 || z > L.W - 1 || L.solidAt(x, z, 0.4) || !L.los(P.x, P.z, x, z)) continue;
      ph.position.set(x, 0, z); ph.rotation.y = Math.atan2(P.x - x, P.z - z); ph.visible = true;
      Object.assign(S, { on: true, t: 0, look: 0 });
      return;
    }
  }

  // ---- the fixed step ----
  function tick(dt) {
    G.time += dt;
    Gfx.U.uTime.value = G.time;
    if (Net.room) Net.tick(dt);
    // the loose fuses' fizz, while you're on the floor (or watching it)
    // (and the shut valves' hiss)
    Sound.fizz(G.L && !G.L.isSet && (G.state === 'play' || G.state === 'note' || G.state === 'watch') ? G.L.items.filter(it => (it.type === 'fuse' && !it.taken) || (it.type === 'valve' && !it.open)) : []);
    if (G.L && (G.state !== 'ending' || G.L.isSet)) Gfx.updateParticles(dt, G.L);
    if (G.state === 'title') { titleTick(dt); return; }
    if (G.state === 'scene') { for (const t of Input.take()) if (t === 'pause') skipScene(); Scenes.tick(dt); if (G.L && G.state === 'scene') updateLamps(dt); return; }
    if (G.state === 'note') { for (const t of Input.take()) if (t === 'use' || t === 'pause') closeNote(); return; }
    if (G.state === 'transition') {
      G.transT += dt;
      if (G.transT > 1.1) playScene(['stairs', 'liftDown', 'liftUp'][G.fi] || 'liftUp');
      return;
    }
    if (G.state === 'ending' && G.L && G.L.isSet) { P.yaw += dt * 0.012; P.pitch += (0.62 - P.pitch) * Math.min(1, dt * 0.2); }
    if (G.state === 'caught') { caughtTick(dt); return; }
    if (G.state === 'watch') { watchTick(dt); return; }
    if (G.state !== 'play') return;
    const L = G.L, def = G.def;
    G.floorTime += dt; if (!Net.on) SAVE.runTime += dt; if (G.grace > 0) G.grace -= dt;
    G.saveT += dt; if (G.saveT > 5 && !Net.on) { G.saveT = 0; saveGame(); }
    for (const t of Input.take()) {
      if (t === 'use') { if (P.target) Input.keys.KeyE = false; useTarget(); }   // (E used something: no peeking till it's pressed again)
      else if (t === 'light') { if (P.battery > 0) { P.flash = !P.flash; Sound.pickup(P.flash ? 'light_on' : 'light_off'); } else { UI.toast('Your phone is dead.'); Sound.pickup('deny'); } }
      else if (t === 'crouch') P.crouch = !P.crouch;
      else if (t === 'chalk') chalk();
      else if (t === 'pause') { pause(); return; }
      if (G.state !== 'play') return;
    }
    if (G.menu) Input.clear();
    if (G.demo && G.demo.update) G.demo.update(dt);
    Player.update(dt, api);
    turnValve(dt);
    // running into a car sets its alarm off: everything down here hears it
    if (P.sprinting && L.cars.length) for (const c of L.cars) {
      if (c.alarmed || !c.box) continue;
      const b = c.box, qx = clamp(P.x, b.x0, b.x1), qz = clamp(P.z, b.z0, b.z1);
      if (Math.hypot(P.x - qx, P.z - qz) < PLAYER_R + 0.06) carAlarm(c);
    }
    for (const a of G.alarms) { a.t -= dt; a.g.visible = a.t > 0 && (a.t * 2.4) % 1 < 0.55; if (a.t <= 0 && a.g.parent) a.g.parent.remove(a.g); }
    // loose fuses fizz (Sound.fizz in tick: a buzz you can follow from about 16 m) and now and then crackle with a spark
    for (const it of L.items) {
      if (it.type !== 'fuse' || it.taken) continue;
      it.buzzT = (it.buzzT == null ? Math.random() * 2 : it.buzzT) - dt;
      if (it.buzzT <= 0) { it.buzzT = 1.2 + Math.random() * 2.4; it.spark = 0.14; if (Math.hypot(it.x - P.x, it.z - P.z) < 16) Sound.buzz(it.x, it.y + 0.05, it.z); }
      if (it.spark > 0) it.spark -= dt;
    }
    // now and then the power goes round you for a few seconds
    G.blackT -= dt;
    if (G.blackT <= 0 && G.floorTime > 45 && !G.demo && (!Net.on || Net.isHost)) blackout();
    if (G.blackEnd && G.time > G.blackEnd) { G.blackEnd = 0; Sound.play('power_on', { gain: 0.45, send: 0.5, jitter: 0 }); }
    // the Tenants
    const pc = L.cellOf(P.x, P.z), pi = L.idx(pc.x, pc.z);
    if (pi !== G.pfCell) { G.playerField = L.bfs(pc.x, pc.z, G.pfBuf); G.pfCell = pi; }
    const TP = { x: P.x, z: P.z, crouch: P.crouch, light: P.light, flash: P.flash, facingT: P.facingT, vx: P.vx, vz: P.vz, hidden: false, onSpotted };
    const TG = { grace: G.grace > 0, chase: def.chase, stalk: def.stalk, sight: def.sight, playerField: G.playerField, seenByPlayer: G.seen > 0,
      lookingAt: (x, z, y) => Math.hypot(x - P.x, z - P.z) < 20 && inView(x, z, y, 0.45) && L.los(P.x, P.z, x, z) };
    if (Net.on) { const got = Net.runTenants(L, dt, TG, TP, true); if (got) { caught(got); return; } }
    else for (const T of G.tenants) { if (Tenants.step(L, T, TP, dt, TG) === 'caught' && !G.god) { caught(T); return; } }
    updateLamps(dt); updateVents(dt);
    // calm and fear
    let seen = 0, near = 99, chasing = false, staring = false;
    for (const T of G.tenants) {
      const d = Math.hypot(T.x - P.x, T.z - P.z); near = Math.min(near, d);
      if (T.state === 'chase') chasing = true; if (T.state === 'stare') staring = true;
      if (d < 22 && inView(T.x, T.z, 1.6) && L.los(P.x, P.z, T.x, T.z) && (L.lightAt(T.x, T.z) > 0.08 || (P.flash && P.facingT(T) > 0.9 && d < 12))) seen = Math.max(seen, 1 - d / 22);
    }
    G.seen = seen;
    const fearT = Math.max(chasing ? 1 : 0, staring ? 0.7 : 0, seen * 0.9, near < 12 ? (1 - near / 12) * 0.55 : 0);
    G.fear += (fearT - G.fear) * Math.min(1, dt * (fearT > G.fear ? 3 : 0.35));
    G.chase += ((chasing ? 1 : 0) - G.chase) * Math.min(1, dt * (chasing ? 2 : 0.25));
    const drain = def.calmDrain + (P.light < 0.12 && !P.flash ? 1 / 240 : 0) + seen * (1 / 16) + (chasing ? 1 / 70 : 0);
    P.calm = clamp(P.calm - drain * dt, 0, 1);
    if (P.calm <= 0.02) { G.calmPing -= dt; if (G.calmPing <= 0) { G.calmPing = 14; noise(P.x, P.z, 99); } }
    if (P.calm < 0.55) { G.whisperT -= dt; if (G.whisperT <= 0) { Sound.whisper(); G.whisperT = 10 + Math.random() * 20 * (P.calm + 0.4); } }
    phantoms(dt);
    G.hurt = Math.max(0, G.hurt - dt);
  }
  function onSpotted(T) { G.spotted = 1; P.adrenaline = 4; P.stamina = Math.max(P.stamina, 0.85); P.exhausted = false; P.shake = 0.6; }
  function caughtTick(dt) {
    const T = G.catcher, t = (G.caughtT += dt), B = T.model.userData.B;
    // turn to it; it bends down until its face fills your view
    const dx = T.x - P.x, dz = T.z - P.z;
    P.yaw += angDiff(P.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 16);
    P.pitch += (0.02 - P.pitch) * Math.min(1, dt * 10);
    P.crouch = false; P.eye += (1.6 - P.eye) * Math.min(1, dt * 8);
    T.v = 0; T.age += dt; T.state = 'caught'; T.jawOpen = 0.35 + clamp(t / 0.3, 0, 1) * 1.05; Body.pose(T, dt);
    B.spine1.rotation.x = 0.55; B.spine2.rotation.x = 0.45; B.chest.rotation.x = 0.25; B.neck1.rotation.x = -0.45; B.neck2.rotation.x = -0.35;
    B.head.rotation.x = -0.5 + Math.sin(t * 41) * (SETTINGS.reduceFlash ? 0.01 : 0.05); B.head.rotation.z = Math.sin(t * 29) * (SETTINGS.reduceFlash ? 0.05 : 0.22); B.hips.position.y = 1.0;
    for (const s of ['L', 'R']) { const J = B[s]; J.sh.rotation.x = -1.6 + Math.sin(t * 23 + (s === 'L' ? 0 : 2)) * 0.12; J.sh.rotation.z = (s === 'L' ? -1 : 1) * 0.65; J.el.rotation.x = -0.8; J.fingers.forEach(([a, b]) => { a.rotation.x = -0.6; b.rotation.x = -0.9; }); }
    T.yaw = Math.atan2(P.x - T.x, P.z - T.z); T.model.rotation.y = T.yaw; T.model.visible = true;
    // put its head where your eyes look, closer and closer
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), close = t < 0.16 ? lerp(0.95, 0.36, smooth(0, 0.16, t)) : lerp(0.36, 0.3, clamp((t - 0.16) / 1.5, 0, 1));
    T.model.position.set(T.x, 0, T.z); T.model.updateMatrixWorld(true);
    const hp = new THREE.Vector3(); B.head.getWorldPosition(hp);
    const want = new THREE.Vector3(P.x + fx * close, P.eye - 0.06, P.z + fz * close), j = SETTINGS.reduceFlash ? 0 : 0.02;
    T.model.position.add(want.sub(hp)); T.model.position.x += (Math.random() - 0.5) * j; T.model.position.z += (Math.random() - 0.5) * j;
    T.x = T.model.position.x; T.z = T.model.position.z;
    Gfx.eyeMat.uniforms.uBase.value = 0.35; Gfx.mouthMat.uniforms.uBase.value = 0.75;
    if (t > 1.7) {
      T.jawOpen = null; Gfx.eyeMat.uniforms.uBase.value = 0.03; Gfx.mouthMat.uniforms.uBase.value = 0.25;
      if (Net.on) { T.state = 'wander'; T.goal = null; T.pause = 3; T.target = null; if (Net.state && Net.state.wiped) wiped(true); else toWatch(1); return; }
      G.state = 'dead'; Input.active = false; Input.unlock();
      UI.dead({ floor: G.def.label, floorTime: G.floorTime, deaths: SAVE.deaths });
    }
  }
  // ---- playing together: once you're taken (kind 1) or through the exit (2), you watch whoever's still going ----
  function toWatch(kind) {
    G.state = 'watch'; G.watchKind = kind; G.menu = false;
    P.flash = false; P.crouch = false; P.target = null;
    Input.active = true; Input.clear(); UI.hud(false); UI.touch(false); UI.show(null); UI.closeNote();
    Net.watchNext(); watchBanner();
  }
  function watchBanner() {
    const o = Net.watching, s = Net.state;
    const wait = s ? s.players.filter(p => !s.down.includes(p.id) && !s.out.includes(p.id) && Net.room.present(p.id) && p.id !== Net.room.me).map(p => p.name) : [];
    const head = G.watchKind === 2 ? (G.def.kind === 'rooms' ? 'You\'re through the door.' : 'You\'re in the lift.') + (wait.length ? ' Waiting for ' + wait.join(' and ') + '.' : '') : 'It took you.';
    UI.watch(head + (o ? ` Watching ${o.name}` + (Net.living().length > 1 ? (IS_TOUCH ? ' (tap for someone else).' : ' (click or E for someone else).') : '.') : ''));
  }
  function watchTick(dt) {
    for (const t of Input.take()) { if (t === 'use' || t === 'look') { Net.watchNext(); watchBanner(); } else if (t === 'pause') { pause(); return; } }
    const L = G.L, o = Net.watchView();
    if (o) { P.x = o.x; P.z = o.z; P.eye = o.eye; P.yaw = o.yaw; P.pitch = o.pitch; P.flash = o.flash; P.calm = 1; P.light = L.lightAt(o.x, o.z); P.leanK = o.lean || 0; P.leanX = Math.cos(o.yaw) * P.leanK * Player.LEAN; P.leanZ = -Math.sin(o.yaw) * P.leanK * Player.LEAN; P.roll = -P.leanK * 0.17; }
    if ((G.watchT = (G.watchT || 0) - dt) <= 0) { G.watchT = 0.5; watchBanner(); }
    G.floorTime += dt; if (G.grace > 0) G.grace -= dt;
    const TG = { grace: G.grace > 0, chase: G.def.chase, stalk: G.def.stalk, sight: G.def.sight, playerField: null, seenByPlayer: false, lookingAt: () => false };
    Net.runTenants(L, dt, TG, null, false);
    updateLamps(dt); updateVents(dt);
    for (const a of G.alarms) { a.t -= dt; a.g.visible = a.t > 0 && (a.t * 2.4) % 1 < 0.55; if (a.t <= 0 && a.g.parent) a.g.parent.remove(a.g); }
    if (Net.isHost) { G.blackT -= dt; if (G.blackT <= 0 && G.floorTime > 45) blackout(); }
    if (G.blackEnd && G.time > G.blackEnd) { G.blackEnd = 0; Sound.play('power_on', { gain: 0.45, send: 0.5, jitter: 0 }); }
  }
  // the Tenant took every one of you: the host starts the floor again in a moment
  function wiped(now) {
    if (G.state === 'caught' && !now) return;   // (it shows once the Tenant lets go)
    G.state = 'dead'; Input.active = false; Input.unlock(); UI.watch(null);
    UI.dead({ floor: G.def.label, floorTime: G.floorTime, deaths: Net.state ? Net.state.deaths : 0, together: true });
  }
  function closeNote() { if (G.state === 'title') { UI.closeNote(); return; } if (G.state !== 'note') return; UI.closeNote(); G.state = 'play'; Input.clear(); Input.lock(); }
  function ending() {
    G.state = 'ending'; Input.active = false; Input.unlock(); UI.crew(null); UI.watch(null);
    if (Net.room) { const n = Net.stats() || { time: 0, deaths: 0, players: [] }; UI.fade(false); UI.ending({ time: n.time, deaths: n.deaths, notes: (SAVE.runNotes || []).length, best: SAVE.best, record: false, together: n.players }, !!(G.L && G.L.isSet)); return; }
    const time = SAVE.runTime, record = !SAVE.best || time < SAVE.best;
    if (record) SAVE.best = time;
    SAVE.escapes++; const st = { time, deaths: SAVE.deaths, notes: (SAVE.runNotes || []).length, best: SAVE.best, record };
    SAVE.started = false; SAVE.floor = 0; SAVE.runTime = 0; SAVE.deaths = 0; SAVE.runNotes = []; saveGame();
    UI.fade(false); UI.ending(st, !!(G.L && G.L.isSet));
  }

  // ---- drawing ----
  function draw(dt) {
    const L = G.L; if (!L) return;
    const shake = (P.shake = Math.max(0, P.shake - dt)) * 0.04 + G.chase * 0.006;
    const peek = G.state === 'play' || G.state === 'paused' || G.state === 'note' || G.state === 'watch', hx = P.x + (peek ? P.leanX : 0), hz = P.z + (peek ? P.leanZ : 0);   // your head, out to the side if you peek
    cam.position.set(hx + (Math.random() - 0.5) * shake, P.eye, hz + (Math.random() - 0.5) * shake);
    const sway = G.state === 'play' ? Math.sin(P.bob) * 0.006 * clamp(P.moving / 2.4, 0, 1) : 0, wobble = (1 - P.calm) > 0.5 ? Math.sin(G.time * 0.7) * 0.02 * ((1 - P.calm) - 0.5) : 0;
    cam.rotation.set(P.pitch + Math.sin(P.bob * 2) * 0.004, P.yaw, sway + wobble + (G.state === 'scene' ? G.roll || 0 : 0) + (peek ? P.roll : 0));
    const flashOn = P.flash && (G.state === 'play' || G.state === 'paused' || G.state === 'note') || G.state === 'caught';
    Gfx.U.uFlash.value = flashOn ? (G.def.kind === 'rooms' ? 1.25 : 1.75) * (G.state === 'caught' ? (Math.random() < 0.3 ? 0.4 : 1.2) : P.flashFlicker) : 0;
    Gfx.U.uDark.value = 0;
    Gfx.U.uCamAmb.value += ((L.ambAt ? L.ambAt(P.x, P.z) : 1) - Gfx.U.uCamAmb.value) * Math.min(1, dt * 3);
    for (const c of Gfx.dyn.cams || []) {
      const want = Math.atan2(P.x - c.pivot.position.x, P.z - c.pivot.position.z), d = Math.hypot(P.x - c.pivot.position.x, P.z - c.pivot.position.z);
      const rel = clamp(angDiff(c.base, want), -1.1, 1.1), target = d < 16 && L.los(c.pivot.position.x, c.pivot.position.z, P.x, P.z) ? c.base + rel : c.base + Math.sin(G.time * 0.3 + c.base) * 0.6;
      c.pivot.rotation.y += angDiff(c.pivot.rotation.y, target) * Math.min(1, dt * 1.5);
      c.led.visible = Math.sin(G.time * 3 + c.base) > 0;
    }
    for (const it of Gfx.dyn.fuses || []) if (it.glint) it.glint.uniforms.uPower.value = 0.25 + 3.5 * Math.pow(Math.max(0, Math.sin(G.time * 2.1 + it.x)), 24) + (it.spark > 0 && !SETTINGS.reduceFlash ? 5 : 0);
    // the valves' wheels (a little stick-slip while one's being turned) and the gauge's needle (it trembles in the green)
    for (const it of Gfx.dyn.valves || []) if (it.wheel) it.wheel.rotation.z = it.turn * VALVE_TURNS * TAU + (P.turning === it || it.friend > 0 ? Math.sin(G.time * 23) * 0.012 : 0);
    const gg = Gfx.dyn.gauge;
    if (gg && L.valvesNeeded) { const want = 2.3 - 4.6 * (L.valvesOpen / L.valvesNeeded) + (L.powered ? Math.sin(G.time * 37) * 0.02 : Math.sin(G.time * 1.3) * 0.015); gg.a += (want - gg.a) * Math.min(1, dt * 2.2); gg.needle.rotation.z = gg.a; }
    if (Gfx.dyn.sign) Gfx.dyn.sign.uniforms.uPower.value = L.powered ? (G.surge > 0.6 && !SETTINGS.reduceFlash ? (Math.random() < 0.5 ? 0.3 : 2.6) : 2.6) : 0.05;
    Sound.listener(hx, P.eye, hz, -Math.sin(P.yaw), -Math.cos(P.yaw));
    if (G.state === 'scene') P.light = L.lightAt(P.x, P.z);
    Sound.update(dt, { playing: G.state === 'play' || G.state === 'note', scene: G.state === 'scene' || (G.state === 'ending' && L.isSet), room: G.state === 'scene' && G.sceneRoom ? G.sceneRoom : G.def ? G.def.kind : 'rooms', light: P.light, chase: G.chase, fear: G.fear, breath: P.exhausted ? 1 : P.stamina < 0.4 ? (0.4 - P.stamina) * 2.2 : 0, x: P.x, z: P.z });
    const rf = SETTINGS.reduceFlash, caughtK = G.state === 'caught' ? clamp(G.caughtT / 0.3, 0, 1) * (rf ? 0.35 : 1) : 0;
    Gfx.render({ uFear: G.state === 'title' ? 0.15 : G.state === 'scene' ? 0 : G.fear, uCalm: G.state === 'title' || G.state === 'scene' ? 1 : P.calm, uHurt: caughtK * 0.45, uCaught: caughtK, uGrain: G.demo ? 0.012 : G.def && G.def.kind !== 'rooms' ? 0.075 : 0.06, uWarp: rf ? 0.5 : 1, uWhite: 0, uFade: 0 });
    if (G.state === 'play' && !G.demo) {
      const L2 = G.L, need = L2.fusesNeeded, have = P.fuses + L2.fusesIn;
      const objective = L2.powered ? `<span class="go">${L2.def.kind === 'rooms' ? 'THE EXIT HAS POWER' : L2.valvesNeeded ? 'THE LIFT HAS PRESSURE' : 'THE LIFT HAS POWER'}</span>` : L2.valvesNeeded ? `VALVES ${L2.valvesOpen}/${L2.valvesNeeded}` : have >= need ? 'FIT THE FUSES' : `FUSES ${have}/${need}`;
      const prompt = Player.findTarget(L2), tv = P.turning || (P.target && P.target.type === 'valve' && P.target.turn > 0 ? P.target : null);
      UI.hud(true, { floor: G.def.label, objective, battery: P.battery, flash: P.flash, stamina: P.stamina, exhausted: P.exhausted, prompt, crouch: P.crouch, turn: tv ? tv.turn : null });
    }
  }

  // ---- the loop ----
  let last = performance.now(), acc = 0, manual = false, slow = 0, ema = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    if (manual) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
    // too slow for a few seconds while playing: draw smaller (only if the player hasn't chosen a quality themselves)
    if (G.state === 'play' && !document.hidden) { ema += (dt - ema) * 0.05; slow = ema > 1 / 32 ? slow + dt : Math.max(0, slow - dt); }
    if (slow > 4 && SETTINGS.quality > 0 && !SETTINGS.qualityChosen) { SETTINGS.quality--; saveSettings(); Gfx.resize(); slow = 0; ema = 1 / 60; UI.toast('Picture lowered to keep things smooth (Settings).', 3); }
    let n = 0; while (acc >= 1 / 60 && n++ < 6) { tick(1 / 60); acc -= 1 / 60; }
    if (acc > 1 / 60) acc = 0;
    if (G.state !== 'ending' || (G.L && G.L.isSet)) draw(dt);
  }
  const api = { noise, steamNear, toast: (t, s) => UI.toast(t, s), get L() { return G.L; } };
  // the site's shared settings, changed on the home screen or in another game while this one is open
  if (RG) for (const k of ['volume', 'muted', 'sens', 'invertY', 'reduceFlash', 'quality', 'name']) RG.on(k, () => {
    const q = SETTINGS.quality;
    if (!fromShared(k)) return;
    saveSettings();
    if (k === 'volume' || k === 'muted') Sound.setVolume(SETTINGS.volume);
    if (k === 'quality' && SETTINGS.quality !== q) Gfx.resize();
  });
  Net.hooks({
    G, P,
    scene(name, late) { playScene(name); if (late > 0.05) Scenes.seek(late); },
    skipScene() { if (G.state === 'scene' && Scenes.name !== 'wake') Scenes.finish(true); },
    floor(i, seed, retry) { if (Scenes.on) Scenes.finish(true); if (G.state === 'title' || G.state === 'dead') UI.show(null); enterFloor(i, seed, retry || G.state === 'dead'); UI.watch(null); },
    ending() { ending(); },
    toLobby() { if (Scenes.on) Scenes.finish(true); G.state = 'title'; Input.active = false; Input.unlock(); UI.crew(null); UI.watch(null); UI.fade(false); startTitle(); UI.room(Net.lobbyInfo()); },
    powerOn, carAlarm, chalkMark, wiped, valvesCounted,
    caughtByHost(T) { if (G.state === 'play') caught(T); },
    spotted() { onSpotted(); },
    blackout(idx, dur) { applyBlackout(idx, dur); },
  });
  Icons.hydrate();
  addEventListener('keydown', e => { if (G.state === 'scene' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); skipScene(); return; } if (G.state === 'title' && UI.current === 'menu' && e.code === 'Enter' && document.activeElement === document.body) { Sound.init(); newRun(SAVE.started && SAVE.floor > 0 ? SAVE.floor : 0, SAVE.started && SAVE.floor > 0); } if (G.state === 'ending' && (e.code === 'Space' || e.code === 'Enter')) UI.skipEnding(); });
  // the models load first (they're inside the page, so it's quick), then the title
  let booted = false;
  const fontsReady = document.fonts && document.fonts.load ? document.fonts.load('120px Marker').catch(() => {}) : Promise.resolve();
  Promise.all([Gfx.loadModels().catch(e => console.warn(e)), fontsReady]).finally(() => {
    booted = true; startTitle(); UI.menu(); draw(0);
    cloudLoad(); if (typeof RGAccount !== 'undefined' && RGAccount.onChange) RGAccount.onChange(u => { if (u) cloudLoad(); });
    // a Join button (the home screen's "Playing now", a friend's): straight into that room. An older link
    // (?room=CODE) opens the join screen with the code in.
    const jl = typeof NetRoom !== 'undefined' && NetRoom.joinLink ? NetRoom.joinLink() : null;
    if (jl && (!jl.game || jl.game === Net.id) && Net.join(jl.code)) UI.room(Net.lobbyInfo());
    else { const rc = new URLSearchParams(location.search).get('room'); if (rc && typeof NetRoom !== 'undefined') UI.friends(rc.replace(/[^a-z0-9]/gi, '').toUpperCase()); }
    requestAnimationFrame(frame);
    window.game = gameApi;
  });

  // signed in: the save kept online, if it's newer than this browser's (and you're still on the title screen); with
  // nothing online yet, this browser's goes up
  function cloudLoad() {
    if (!signedIn()) return Promise.resolve(null);
    return Promise.resolve(RGAccount.ready()).then(u => (u ? RGAccount.saves.load('Wrong Floor') : undefined)).then(c => {
      if (c === null && SAVE.started) { saveGame(); return 'sent'; }
      if (!c || !c.data || typeof c.data !== 'object' || !(c.t > (SAVE.t || 0)) || G.state !== 'title' || Net.room) return 'kept';
      Object.assign(SAVE, c.data, { t: c.t }); store.set('save', SAVE);
      if (UI.current === 'menu') UI.menu();
      return 'loaded';
    }).catch(() => null);
  }

  // ---- scripted scenes for the home screen's preview clips and cover (game.demo('rooms' | 'chase' | 'pipes')) ----
  // a straight run of open cells: [{x, z}...] from (x, z) along k, as long as it lasts
  function runFrom(L, x, z, k, max = 20) { const out = [{ x, z }]; while (out.length < max && L.passable(x, z, k)) { x += L.DIRS[k][0]; z += L.DIRS[k][1]; out.push({ x, z }); } return out; }
  const centre = (L, c) => ({ x: (c.x + 0.5) * L.C, z: (c.z + 0.5) * L.C });
  const YAW = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
  function demo(name, seed) {
    SETTINGS.quality = 2; Gfx.resize();
    const f = name === 'chase' ? 1 : name === 'pipes' ? 2 : 0;
    let tries = 0, ok = false;
    while (!ok && tries++ < 30) {
      enterFloor(f, (seed || 11) + tries * 101);
      const L = G.L, T = G.tenants[0];
      G.god = true; G.grace = 9999; UI.clearMessages(); UI.hud(false); UI.touch(false);
      for (const o of G.tenants) { o.x = 0.6; o.z = 0.6; o.state = 'wander'; o.goal = null; o.pause = 999; }
      const runs = [];
      for (let z = 0; z < L.N; z++) for (let x = 0; x < L.N; x++) for (let k = 0; k < 4; k++) { const r = runFrom(L, x, z, k); if (r.length >= (name === 'chase' ? 9 : 7)) runs.push({ r, k, lit: r.filter(c => L.cellLamp[L.idx(c.x, c.z)] >= 0 && !L.lamps[L.cellLamp[L.idx(c.x, c.z)]].dead).length }); }
      runs.sort((a, b) => b.lit - a.lit + (Math.random() - 0.5) * 2);
      for (const { r, k } of runs) {
        const perp = k < 2 ? [2, 3] : [0, 1];
        if (name === 'rooms') {
          const c = r[3];
          if (!L.passable(c.x, c.z, perp[0]) || !L.passable(c.x, c.z, perp[1])) continue;
          const a = { x: c.x + L.DIRS[perp[0]][0], z: c.z + L.DIRS[perp[0]][1] }, b = { x: c.x + L.DIRS[perp[1]][0], z: c.z + L.DIRS[perp[1]][1] };
          const p0 = centre(L, r[0]); Object.assign(P, { x: p0.x, z: p0.z, yaw: YAW[k], pitch: 0.02, flash: false });
          P.auto = { f: 1, speed: 0.8 };
          const ta = centre(L, a); Object.assign(T, { x: ta.x, z: ta.z, state: 'wander', goal: centre(L, b), pause: 0, yaw: Math.atan2(centre(L, b).x - ta.x, centre(L, b).z - ta.z) });
          G.demo = { update() { if (T.state !== 'stare' && T.aware < 0.3) { T.state = 'wander'; if (!T.goal) T.goal = centre(L, b); } } };
          ok = true; break;
        }
        if (name === 'lights') {
          // it walks towards you down a long corridor, and the lamps go out as it comes
          if (r.length < 9) continue;
          const p0 = centre(L, r[0]), t0 = centre(L, r[6]), g = centre(L, r[1]);
          Object.assign(P, { x: p0.x, z: p0.z, yaw: YAW[k], pitch: 0.03, flash: false });
          P.auto = { f: -1, speed: 0.25 };
          Object.assign(T, { x: t0.x, z: t0.z, state: 'investigate', goal: g, pause: 0, yaw: Math.atan2(g.x - t0.x, g.z - t0.z) });
          G.demo = { update() { T.aware = 0; T.state = 'investigate'; T.goal = g; } };
          ok = true; break;
        }
        if (name === 'chase') {
          const p0 = centre(L, r[3]), t0 = centre(L, r[7]);
          if (L.cars.length < 6) break;
          Object.assign(P, { x: p0.x, z: p0.z, yaw: YAW[k], pitch: 0.06, flash: true, battery: 1 });
          P.auto = { f: -1, speed: 1.6 };
          Object.assign(T, { x: t0.x, z: t0.z, yaw: Math.atan2(p0.x - t0.x, p0.z - t0.z) });
          game.tenant(0, t0.x, t0.z, 'chase'); T.spotT = 0; T.chaseT = 0;
          G.demo = { update() {} };
          ok = true; break;
        }
        if (name === 'pipes') {
          // something crosses a junction ahead while a vent blows in front of you
          const c = r[4];
          if (!L.passable(c.x, c.z, perp[0]) || !L.passable(c.x, c.z, perp[1]) || L.cellLamp[L.idx(c.x, c.z)] < 0) continue;
          const lp = L.lamps[L.cellLamp[L.idx(c.x, c.z)]]; Object.assign(lp, { dead: false, state: 'ok', keep: true });
          const v = L.vents.find(v => { const q = L.cellOf(v.x, v.z); return r.slice(1, 4).some(w => w.x === q.x && w.z === q.z); });
          if (!v) continue;
          const a = { x: c.x + L.DIRS[perp[0]][0], z: c.z + L.DIRS[perp[0]][1] }, b = { x: c.x + L.DIRS[perp[1]][0], z: c.z + L.DIRS[perp[1]][1] };
          const p0 = centre(L, r[0]); Object.assign(P, { x: p0.x, z: p0.z, yaw: YAW[k], pitch: 0.02, flash: true, battery: 1 });
          P.auto = { f: 1, speed: 0.5 };
          v.on = 0; v.t = 0.2;
          const ta = centre(L, a); Object.assign(T, { x: ta.x, z: ta.z, state: 'wander', goal: centre(L, b), pause: 0, yaw: Math.atan2(centre(L, b).x - ta.x, centre(L, b).z - ta.z) });
          G.demo = { update() { if (T.state !== 'stare' && T.aware < 0.3) { T.state = 'wander'; if (!T.goal) T.goal = centre(L, b); } } };
          ok = true; break;
        }
      }
    }
    tick(1 / 60);
    return ok;
  }

  // ---- for tests and the console ----
  const gameApi = {
    G, P, FLOORS,
    state: () => ({ state: G.state, floor: G.fi, x: P.x, z: P.z, yaw: P.yaw, fuses: P.fuses, fusesIn: G.L ? G.L.fusesIn : 0, valvesOpen: G.L ? G.L.valvesOpen || 0 : 0, powered: G.L ? G.L.powered : false, calm: P.calm, battery: P.battery, stamina: P.stamina,
      tenants: G.tenants.map(T => ({ x: T.x, z: T.z, state: T.state, aware: T.aware })), deaths: SAVE.deaths, best: SAVE.best, escapes: SAVE.escapes, prompt: P.target ? P.target.type : null }),
    level: () => G.L,
    start: (floor = 0, seed = 42) => { Sound.init(); SAVE.runTime = 0; SAVE.deaths = 0; SAVE.runNotes = []; enterFloor(floor, seed); return window.game.state(); },
    step(seconds, opts = {}) { manual = true; const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) tick(1 / 60); if (!opts.noDraw) draw(1 / 60); return this.state(); },
    run(seconds) { return this.step(seconds); },
    draw() { draw(1 / 60); },
    auto(on) { manual = !on; },
    teleport(x, z, yaw) { P.x = x; P.z = z; if (yaw !== undefined) P.yaw = yaw; tick(1 / 60); return this.state(); },
    lookAt(x, z, y = 1.2) { const dx = x - P.x, dz = z - P.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(y - P.eye, Math.hypot(dx, dz)); tick(1 / 60); return this.state(); },
    // walk up to an item and use it, as a player would (stand in front of it, look at it, press use)
    use(type, opts = {}) {
      const L = G.L, it = L.items.find(i => i.type === type && !i.taken && !i.open && (opts.filter ? opts.filter(i) : true)); if (!it) return null;
      const f = it.face !== undefined && (it.type === 'exit' || it.type === 'fusebox' || it.type === 'cooler' || it.type === 'valve' || it.type === 'gauge') ? FACE[it.face] : null;
      let px = it.ix, pz = it.iz;
      if (f) { px = it.x + f[0] * 0.9; pz = it.z + f[1] * 0.9; } else { const a = Math.random() * TAU; for (let k = 0; k < 12; k++) { const aa = a + k * 0.52, qx = it.x + Math.cos(aa) * 0.75, qz = it.z + Math.sin(aa) * 0.75; if (!L.solidAt(qx, qz, PLAYER_R) && L.los(qx, qz, it.x, it.z)) { px = qx; pz = qz; break; } } }
      P.x = px; P.z = pz; P.crouch = false; P.crouchT = 0; P.eye = 1.62;
      const dx = it.ix - P.x, dz = it.iz - P.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(it.iy - P.eye, Math.hypot(dx, dz));
      Player.findTarget(L);
      const was = P.target && P.target.type;
      Input.taps.push('use'); tick(1 / 60);
      return was;
    },
    press(code, down = true) { Input.keys[code] = down; },
    cloudLoad,
    alarm(i) { const c = G.L.cars[i]; if (c) carAlarm(c); return !!c; },   // set a car's alarm off (by its place in L.cars)
    tap(name) { Input.taps.push(name); tick(1 / 60); return this.state(); },
    tenant(i = 0, x, z, state) { const T = G.tenants[i]; if (x !== undefined) { T.x = x; T.z = z; } if (state) { T.state = state; if (state === 'chase') { T.goal = { x: P.x, z: P.z }; T.lastSeen = { x: P.x, z: P.z }; T.seenAgo = 0; T.aware = 1.2; T.chaseT = 0; } } return { x: T.x, z: T.z, state: T.state, aware: T.aware }; },
    god(on = true) { G.god = on; },
    leave() { if (G.state === 'play') leave(); },
    demo(name, seed) { manual = true; return demo(name, seed); },
    newRun, toMenu, restartFloor, pause, resume, Net,
    scene(name) { manual = true; Sound.init(); playScene(name); return G.state; },
    skipScene,
  };
  return { newRun, restartFloor, toMenu, pause, resume, closeNote, skipScene, G };
})();
