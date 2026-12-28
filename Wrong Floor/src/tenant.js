/* Wrong Floor: the Tenant, the tall thing that lives here (its body: body.js). What it does:
     wander      stalks between places, hunched, drifting towards you over time (and relocates nearer, out of your sight,
                 if it has been far too long)
     stare       it saw something: stands up to its full height, tilts its head right over and looks (awareness fills
                 while it sees you: faster close up, in light, or when you hold your light)
     chase       it saw you: a scream with its jaw dropped, then down on all fours and after you, in lurches, tiring
                 after a few seconds; it follows by sight, then by sound
     search      lost you: goes where it last saw or heard you, then looks round nearby
     investigate heard something (footsteps, splashes, the fuse box): goes to look
     peek        now and then, around a pillar ahead of you: just its head and a hand. Look at it and it's gone.
   It sees less far when you crouch in the dark, and crouching behind low things (cars, boxes) hides you. It hears by
   walking distance, so sound goes round corners. Lamps near it flicker and go out (main.js), which is the warning. */
'use strict';
const Tenants = (() => {
  // ---- making one for a floor ----
  function make(L, cell, k) {
    const model = Body.make(), scale = Math.min(1, (L.H - 0.12) / 2.65);
    model.scale.setScalar(scale);
    const T = { k, model, scale, x: (cell.x + 0.5) * L.C, z: (cell.z + 0.5) * L.C, yaw: Math.random() * TAU, v: 0, phase: Math.random() * 6, age: 0,
      state: 'wander', goal: null, pause: 2 + Math.random() * 3, aware: 0, seen: false, seenAgo: 99, lastSeen: null, searchT: 0,
      chaseT: 0, far: 0, huntT: 50 + Math.random() * 40, thinkT: 0, stepT: 0, clickT: 3, voiceT: 6, glitch: 0, lurch: 0, spotT: 0,
      peekT: 25 + Math.random() * 30, peek: null, look: 0 };
    model.position.set(T.x, 0, T.z);
    return T;
  }

  // ---- getting about: walking distances to the goal, then steer at the furthest point we can see on the way ----
  const fields = new Map();
  function fieldTo(L, cx, cz) {
    const i = L.idx(cx, cz);
    let f = fields.get(i);
    if (!f) { f = L.bfs(cx, cz); fields.set(i, f); if (fields.size > 40) fields.delete(fields.keys().next().value); }
    return f;
  }
  const clearLine = (L, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || 1, ox = -dz / d * 0.27, oz = dx / d * 0.27;
    return L.los(ax, az, bx, bz, true) && L.los(ax + ox, az + oz, bx + ox, bz + oz, true) && L.los(ax - ox, az - oz, bx - ox, bz - oz, true);
  };
  function steerPoint(L, T) {
    const g = T.goal; if (!g) return null;
    if (Math.hypot(g.x - T.x, g.z - T.z) < 9 && clearLine(L, T.x, T.z, g.x, g.z)) return g;
    const gc = L.cellOf(g.x, g.z), f = fieldTo(L, gc.x, gc.z);
    let c = L.openCellOf(T.x, T.z), best = null;
    if (f[L.idx(c.x, c.z)] < 0) return g;
    for (let step = 0; step < 6; step++) {
      const here = f[L.idx(c.x, c.z)]; if (here <= 0) break;
      let next = null;
      for (let k = 0; k < 4; k++) if (L.passable(c.x, c.z, k)) { const nx = c.x + L.DIRS[k][0], nz = c.z + L.DIRS[k][1]; if (f[L.idx(nx, nz)] === here - 1) { next = { x: nx, z: nz }; if ((T.k + step) % 2) break; } }
      if (!next) break;
      c = next;
      const p = { x: (c.x + 0.5) * L.C, z: (c.z + 0.5) * L.C };
      if (step === 0 || clearLine(L, T.x, T.z, p.x, p.z)) best = p; else break;
    }
    return best || g;
  }
  function randomCell(L, near, minD, maxD) {
    for (let tries = 0; tries < 60; tries++) {
      const x = near ? clamp(near.x + Math.round((Math.random() * 2 - 1) * maxD), 0, L.N - 1) : Math.floor(Math.random() * L.N), z = near ? clamp(near.z + Math.round((Math.random() * 2 - 1) * maxD), 0, L.N - 1) : Math.floor(Math.random() * L.N);
      if (L.blocked[L.idx(x, z)] || L.dist[L.idx(x, z)] < 0) continue;
      if (near && Math.abs(x - near.x) + Math.abs(z - near.z) < minD) continue;
      return { x: (x + 0.5) * L.C + (Math.random() - 0.5) * L.C * 0.4, z: (z + 0.5) * L.C + (Math.random() - 0.5) * L.C * 0.4 };
    }
    return { x: (L.N / 2) * L.C, z: (L.N / 2) * L.C };
  }

  // ---- peeking round a pillar ahead of you ----
  function findPeek(L, P) {
    if (!L.pillars.length) return null;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), half = L.K.pillar / 2;
    const cand = L.pillars.filter(p => { const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz); return d > 7 && d < 15 && (dx * fx + dz * fz) / d > 0.75; });
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    for (const p of cand) {
      const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz), ax = dx / d, az = dz / d;   // away from you
      const hx = p.x + ax * (half + 0.34), hz = p.z + az * (half + 0.34);                     // hidden behind it
      if (L.solidAt(hx, hz, 0.3) || L.los(P.x, P.z, hx, hz)) continue;
      const side = Math.random() < 0.5 ? -1 : 1, sx = -az * side, sz = ax * side;                // which side it leans out of
      const ex = p.x + sx * (half + 0.22) + ax * 0.2, ez = p.z + sz * (half + 0.22) + az * 0.2;    // where its head shows
      if (!L.los(P.x, P.z, ex, ez)) continue;
      return { x: hx, z: hz, sx, sz, lean: 0, t: 0, looked: 0, out: false, pillar: p, side };
    }
    return null;
  }

  // ---- one step of thinking and moving. P: the player {x, z, crouch, light, flash...}. Returns 'caught' if it got you ----
  function step(L, T, P, dt, G) {
    T.age += dt;
    const dx = P.x - T.x, dz = P.z - T.z, d = Math.hypot(dx, dz), fwdX = Math.sin(T.yaw), fwdZ = Math.cos(T.yaw);
    const pc = L.cellOf(P.x, P.z), tc = L.openCellOf(T.x, T.z);
    if (T.state === 'peek') return peekStep(L, T, P, dt, G);
    // sight, ten times a second
    T.thinkT -= dt;
    if (T.thinkT <= 0) {
      T.thinkT = 0.1;
      const ang = Math.acos(clamp((dx * fwdX + dz * fwdZ) / (d || 1), -1, 1));
      const fov = T.state === 'chase' ? Math.PI : T.state === 'stare' ? 1.5 : 1.1;
      const shine = clamp(P.light * 0.85 + (P.flash ? 0.45 : 0), 0, 1.3);
      let range = (P.crouch ? 0.5 : 1) * (3.5 + 14 * shine);
      if (P.flash && P.facingT(T) > 0.75) range += 6;   // looking straight down its light
      range = Math.min(range, G.sight || 24);
      if (T.state === 'chase') range = Math.max(range, 16);
      // peeking round a corner, only your head shows: it can see that, but it takes it longer to be sure
      const body = L.los(T.x, T.z, P.x, P.z, P.crouch), head = !body && !!(P.leanX || P.leanZ) && L.los(T.x, T.z, P.x + P.leanX, P.z + P.leanZ, P.crouch);
      T.seen = !P.hidden && (ang < fov || d < 2.0) && d < range && (body || head);
      T.headOnly = T.seen && !body;
    }
    if (T.seen) { T.lastSeen = { x: P.x, z: P.z }; T.seenAgo = 0; } else T.seenAgo += dt;
    if (T.seen && T.state !== 'chase') T.aware = Math.min(G.grace ? 0.7 : 1.2, T.aware + dt * (0.3 + 2.4 * clamp(1 - d / 14, 0, 1)) * G.stalk * (T.headOnly ? 0.4 : 1));
    else if (!T.seen) T.aware = Math.max(0, T.aware - dt * 0.22);
    // state changes
    if (T.state !== 'chase') {
      if (T.aware >= 1 && !G.grace) startChase(T, P);
      else if (T.aware > 0.3 && T.seen && T.state !== 'stare') { T.state = 'stare'; T.pause = 0; T.goal = null; if (d < 16) Sound.tenantClick(T.x, 2.2 * T.scale, T.z); }
      else if (T.state === 'stare' && T.aware < 0.12) { T.state = 'investigate'; T.goal = T.lastSeen || { x: P.x, z: P.z }; T.pause = 0; }
    } else {
      if (T.seen) T.goal = { x: P.x, z: P.z };
      else if (T.seenAgo > (T.chaseT > 20 ? 1.2 : 2.6)) { T.state = 'search'; T.searchT = 11; T.goal = T.lastSeen; }
      else if (T.lastSeen) T.goal = { x: T.lastSeen.x + P.vx * 0.5, z: T.lastSeen.z + P.vz * 0.5 };
    }
    // pressure: relocate nearer if far for too long; "hear something" near you every minute or two; peek now and then
    const pathD = G.playerField ? G.playerField[L.idx(tc.x, tc.z)] : -1;
    if (T.state === 'wander' || T.state === 'investigate') {
      T.far = pathD > L.N * 0.6 ? T.far + dt : Math.max(0, T.far - dt);
      if (T.far > (G.grace ? 999 : 32)) relocate(L, T, P, pc);
      T.huntT -= dt;
      if (T.huntT <= 0 && !G.grace) { T.huntT = 60 + Math.random() * 45; T.state = 'investigate'; T.goal = randomCell(L, pc, 0, 2); T.pause = 0; }
      T.peekT -= dt;
      if (T.peekT <= 0 && T.state === 'wander' && !G.noPeek && d > 16 && !G.seenByPlayer) {
        T.peekT = 45 + Math.random() * 50;
        const pk = P.light > 0.3 ? findPeek(L, P) : null;
        if (pk) { Object.assign(T, { state: 'peek', peek: pk, x: pk.x, z: pk.z, goal: null, v: 0, aware: 0 }); return null; }
      }
    }
    // where to go
    let speed = 0;
    if (T.state === 'wander') {
      if (!T.goal) { T.pause -= dt; if (T.pause <= 0) T.goal = G.grace ? randomCell(L, null) : Math.random() < 0.55 ? randomCell(L, pc, 3, 7) : randomCell(L, null); }
      else speed = 1.25;
    } else if (T.state === 'investigate') { speed = T.goal ? 2.2 : 0; if (!T.goal) { T.pause -= dt; T.look = Math.sin(T.age * 1.3) * 0.9; if (T.pause <= 0) { T.state = 'wander'; T.look = 0; } } }
    else if (T.state === 'search') {
      speed = T.goal ? 2.5 : 0; T.searchT -= dt;
      if (!T.goal) { T.pause -= dt; T.look = Math.sin(T.age * 2.1) * 1.0; if (T.pause <= 0) T.goal = T.lastSeen ? randomCell(L, L.cellOf(T.lastSeen.x, T.lastSeen.z), 0, 3) : randomCell(L, tc, 1, 3); }
      if (T.searchT <= 0) { T.state = 'wander'; T.goal = null; T.pause = 1.5; T.aware = 0; T.look = 0; }
    } else if (T.state === 'stare') {
      const want = Math.atan2(dx, dz);
      T.yaw += clamp(angDiff(T.yaw, want), -dt * 1.4, dt * 1.4);
      T.look = clamp(angDiff(T.yaw, want), -1, 1);
    } else if (T.state === 'chase') {
      T.lurch += dt * (2.2 + Math.random() * 0.5);
      const surge = 0.82 + 0.32 * Math.pow(Math.abs(Math.sin(T.lurch)), 0.6);
      T.chaseT += dt;
      const tire = 1 - 0.2 * smooth(6, 18, T.chaseT);
      if (T.spotT > 0) { T.spotT -= dt; const want = Math.atan2(dx, dz); T.yaw += clamp(angDiff(T.yaw, want), -dt * 6, dt * 6); }
      speed = T.spotT > 0 ? 0 : G.chase * surge * tire;
      T.look = 0;
    }
    // walk
    let tx = 0, tz = 0;
    if (T.goal && speed > 0) {
      const sp = steerPoint(L, T) || T.goal, sx = sp.x - T.x, sz = sp.z - T.z, sd = Math.hypot(sx, sz);
      const arrived = Math.hypot(T.goal.x - T.x, T.goal.z - T.z) < (T.state === 'chase' ? 0.3 : 0.6);
      if (arrived && T.state !== 'chase') { T.goal = null; T.pause = T.state === 'search' ? 1.5 + Math.random() * 1.5 : T.state === 'investigate' ? 3 + Math.random() * 2 : 1 + Math.random() * 3; speed = 0; }
      else if (sd > 0.01) {
        const want = Math.atan2(sx, sz), turn = angDiff(T.yaw, want), rate = T.state === 'chase' ? 5.5 : 3.2;
        T.yaw += clamp(turn, -dt * rate, dt * rate);
        const slow = Math.abs(turn) > 1.2 ? 0.35 : 1;
        tx = Math.sin(T.yaw) * speed * slow; tz = Math.cos(T.yaw) * speed * slow;
      }
    }
    const ox = T.x, oz = T.z, n = Math.max(1, Math.ceil(Math.hypot(tx, tz) * dt / 0.08)), p = { x: T.x, z: T.z };
    for (let i = 0; i < n; i++) { p.x += tx * dt / n; p.z += tz * dt / n; L.resolve(p, 0.3); }
    T.x = p.x; T.z = p.z;
    T.v = Math.hypot(T.x - ox, T.z - oz) / Math.max(dt, 1e-4);
    if (T.goal && T.v < 0.2 && speed > 0.5) { T.stuck = (T.stuck || 0) + dt; if (T.stuck > 1.5 && T.state !== 'chase') { T.goal = null; T.pause = 0.2; T.stuck = 0; } } else T.stuck = 0;
    // its sounds: heavy steps (cracking), clicks, and its voice now and then
    const stride = T.state === 'chase' ? 0.85 : 0.8;
    T.stepT += T.v * dt;
    if (T.stepT > stride) { T.stepT -= stride; Sound.tenantStep(T.x, 0.1, T.z, T.state === 'chase' ? 1 : 0.6); }
    T.clickT -= dt;
    if (T.clickT <= 0) { T.clickT = 2 + Math.random() * 6; if (d < 18) Sound.tenantClick(T.x, 2.2 * T.scale, T.z); }
    voice(T, dt);
    // glitching: a few frames of jitter now and then (more when it runs)
    if (T.glitch > 0) T.glitch -= dt; else if (Math.random() < dt * (T.state === 'chase' ? 0.6 : 0.07)) T.glitch = 0.06 + Math.random() * 0.1;
    Body.pose(T, dt);
    const j = T.glitch > 0 ? 0.07 : 0;
    T.model.position.set(T.x + (Math.random() - 0.5) * j, 0, T.z + (Math.random() - 0.5) * j);
    T.model.rotation.set(0, T.yaw + (j ? (Math.random() - 0.5) * 0.4 : 0), 0);
    T.model.visible = !(T.glitch > 0 && Math.random() < 0.3);
    if (d < 0.85 && L.los(T.x, T.z, P.x, P.z, true)) { if (!G.grace) return 'caught'; startChase(T, P); }
    return null;
  }
  // peeking: lean out, hold; snap back when you look (or after a while), then go somewhere else
  function peekStep(L, T, P, dt, G) {
    const pk = T.peek;
    pk.t += dt;
    const lookedNow = G.lookingAt && G.lookingAt(T.x + pk.sx * pk.lean * 0.55, T.z + pk.sz * pk.lean * 0.55, 2.0);
    pk.looked = lookedNow ? pk.looked + dt : Math.max(0, pk.looked - dt * 0.5);
    if (!pk.out && (pk.looked > 0.22 || pk.t > 6.5)) { pk.out = true; pk.outT = 0; if (pk.looked > 0.22) { Sound.tenantClick(T.x, 2, T.z); Sound.play('crack', { pos: [T.x, 1.8, T.z], gain: 0.8 }); } }
    if (pk.out) { pk.outT += dt; pk.lean = Math.max(0, pk.lean - dt * 5); }
    else pk.lean = Math.min(1, pk.lean + dt * (pk.t < 1.6 ? 0.5 : 0));
    T.yaw = Math.atan2(P.x - T.x, P.z - T.z);
    T.v = 0; T.look = 0;
    Body.pose(T, dt);
    const B = T.model.userData.B;
    // lean sideways out of cover: the whole body slides out and tips over, the head furthest
    const lean = smooth(0, 1, pk.lean);
    B.spine1.rotation.z = -pk.side * 0.25 * lean; B.spine2.rotation.z = -pk.side * 0.3 * lean; B.neck1.rotation.z = -pk.side * 0.35 * lean;
    B.head.rotation.z = -pk.side * 0.9 * lean + (T.tilt || 0) * 0.3;
    T.model.position.set(T.x + pk.sx * lean * 0.18, 0, T.z + pk.sz * lean * 0.18);
    T.model.rotation.set(0, T.yaw, 0);
    T.model.visible = true;
    if (pk.out && pk.outT > 0.6) {
      for (const k of ['spine1', 'spine2', 'neck1']) B[k].rotation.z = 0;
      T.peek = null; T.state = 'wander'; T.goal = null; T.pause = 2;
      relocate(L, T, P, L.cellOf(P.x, P.z), 10, 14);
    }
    return null;
  }
  // its voice, the same on every screen (playing together, the host only says where it is and what it's doing, and each
  // screen picks the sounds for its own ears): it screams once when it sees you (startChase), growls as it runs, roars
  // when it loses you; while it doesn't know where you are, a low snort now and then close by, moans further off, and
  // once in a long while from far away a scream it copies. Away from a chase, one of them at a time.
  function voice(T, dt) {
    if (T.vState !== T.state) {
      if (T.vState === 'chase' && T.state === 'search') { Sound.roar(T.x, 2 * T.scale, T.z); T.voiceT = Math.max(T.voiceT, 6); }
      if (T.state === 'stare') T.voiceT = Math.min(T.voiceT, 1.2);
      T.vState = T.state;
    }
    T.voiceT -= dt;
    if (T.voiceT > 0) return;
    const d = Sound.dist(T.x, T.z), r = Math.random(), y = 2.1 * T.scale;
    if (T.state === 'chase') { T.voiceT = 1.8 + Math.random() * 2.4; if (T.spotT <= 0) Sound.growl(T.x, 1.4, T.z, r > 0.8); return; }
    if (T.state === 'stare') { T.voiceT = 3 + Math.random() * 3; if (d < 10 && r < 0.6) Sound.huff(T.x, y, T.z); return; }
    if (!Sound.quiet(4)) { T.voiceT = 1; return; }
    if (d < 9) { T.voiceT = 7 + Math.random() * 7; Sound.huff(T.x, y, T.z); }
    else if (d < 24) { T.voiceT = 12 + Math.random() * 12; if (r < 0.55) Sound.moan(T.x, y, T.z); else Sound.wail(T.x, y, T.z); }
    else { T.voiceT = 45 + Math.random() * 45; if (r < 0.3) Sound.mimic(T.x, y, T.z); else Sound.wail(T.x, y, T.z, true); }
  }
  function startChase(T, P) {
    if (T.state === 'chase') return;
    T.state = 'chase'; T.vState = 'chase'; T.aware = 1.2; T.spotT = 0.9; T.chaseT = 0; T.goal = { x: P.x, z: P.z }; T.lastSeen = { x: P.x, z: P.z }; T.seenAgo = 0; T.glitch = 0.15; T.voiceT = 1.2;
    Sound.scream(T.x, 2.3 * T.scale, T.z);
    if (P.onSpotted) P.onSpotted(T);
  }
  function relocate(L, T, P, pc, minD = 6, maxD = 9) {
    for (let tries = 0; tries < 40; tries++) {
      const c = randomCell(L, pc, minD, maxD), cc = L.cellOf(c.x, c.z);
      if (L.los(c.x, c.z, P.x, P.z) || Math.hypot(c.x - P.x, c.z - P.z) < 10 || L.blocked[L.idx(cc.x, cc.z)]) continue;
      T.x = c.x; T.z = c.z; T.far = 0; T.goal = null; T.pause = 1; if (T.state !== 'peek') T.state = 'wander';
      return true;
    }
    return false;
  }
  // a noise at (x, z) heard over `radius` metres of walking
  function noise(L, list, x, z, radius) {
    const c = L.cellOf(x, z), f = L.bfs(c.x, c.z);
    for (const T of list) {
      if (T.state === 'peek') continue;
      const tc = L.openCellOf(T.x, T.z), dCells = f[L.idx(tc.x, tc.z)];
      if (dCells < 0) continue;
      const dm = Math.max(Math.hypot(T.x - x, T.z - z), (dCells - 0.5) * L.C);
      if (dm > radius) continue;
      if (T.state === 'chase') { if (dm < radius * 0.6) { T.lastSeen = { x, z }; T.seenAgo = Math.max(0, T.seenAgo - 0.45); } }
      else if (T.state !== 'stare') { T.state = T.state === 'search' ? 'search' : 'investigate'; T.goal = { x: x + (Math.random() - 0.5) * 1.2, z: z + (Math.random() - 0.5) * 1.2 }; T.pause = 0; if (T.state === 'search') T.searchT = Math.max(T.searchT, 6); }
    }
  }
  // playing together, on every screen but the host's: the host says where it is and what it's doing (s); here it only
  // moves its body, makes its sounds and twitches. s null: nothing heard yet, it just stands.
  function puppet(L, T, dt, s, P) {
    T.age += dt;
    const was = T.state, d = Math.hypot(P.x - T.x, P.z - T.z);
    if (s) { T.state = s.state; T.v = s.v; T.spotT = s.spotT; T.look = s.look; T.aware = s.aware; if (s.glitch && !(T.glitch > 0)) T.glitch = 0.08; }
    else T.v = 0;
    if (T.state === 'chase' && was !== 'chase') { T.glitch = 0.15; T.voiceT = 1.2; T.vState = 'chase'; Sound.scream(T.x, 2.3 * T.scale, T.z); }
    if (T.state === 'stare' && was !== 'stare' && d < 16) Sound.tenantClick(T.x, 2.2 * T.scale, T.z);
    if (T.state === 'peek' && s) {
      if (s.out && !T.peekOut) { T.peekOut = true; Sound.tenantClick(T.x, 2, T.z); }
      if (!s.out) T.peekOut = false;
      T.v = 0; T.look = 0; Body.pose(T, dt);
      const B = T.model.userData.B, lean = smooth(0, 1, s.lean);
      B.spine1.rotation.z = -s.side * 0.25 * lean; B.spine2.rotation.z = -s.side * 0.3 * lean; B.neck1.rotation.z = -s.side * 0.35 * lean; B.head.rotation.z = -s.side * 0.9 * lean;
      T.model.position.set(T.x + s.sx * lean * 0.18, 0, T.z + s.sz * lean * 0.18); T.model.rotation.set(0, T.yaw, 0); T.model.visible = true;
      return;
    }
    if (was === 'peek') { const B = T.model.userData.B; for (const k of ['spine1', 'spine2', 'neck1']) B[k].rotation.z = 0; }
    const stride = T.state === 'chase' ? 0.85 : 0.8;
    T.stepT += T.v * dt;
    if (T.stepT > stride) { T.stepT -= stride; Sound.tenantStep(T.x, 0.1, T.z, T.state === 'chase' ? 1 : 0.6); }
    T.clickT -= dt;
    if (T.clickT <= 0) { T.clickT = 2 + Math.random() * 6; if (d < 18) Sound.tenantClick(T.x, 2.2 * T.scale, T.z); }
    voice(T, dt);
    if (T.glitch > 0) T.glitch -= dt;
    Body.pose(T, dt);
    const j = T.glitch > 0 ? 0.07 : 0;
    T.model.position.set(T.x + (Math.random() - 0.5) * j, 0, T.z + (Math.random() - 0.5) * j);
    T.model.rotation.set(0, T.yaw + (j ? (Math.random() - 0.5) * 0.4 : 0), 0);
    T.model.visible = !(T.glitch > 0 && Math.random() < 0.3);
  }
  function clearFields() { fields.clear(); }
  return { make, step, puppet, noise, startChase, relocate, clearFields, randomCell, findPeek };
})();
