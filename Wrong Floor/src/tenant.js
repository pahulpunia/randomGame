/* Wrong Floor: the Tenant, the tall thing that lives here.
   Its body is a few capsules on a skeleton of groups, posed in code every frame (a stiff, too-long stride; arms that
   hang past its knees; a head that snaps to new angles). What it does:
     wander      walks between places, drifting towards you over time (and comes closer if it has been far too long)
     stare       it saw something: stops, turns its head to you, and makes up its mind (awareness fills while it sees you)
     chase       it saw you: runs at you (in lurches), following by sight and then by sound
     search      lost you: goes where it last saw or heard you, then looks round nearby
     investigate heard a noise (footsteps, splashes, the fuse box): goes to look
   It sees further when you stand in light or carry yours, less when you crouch in the dark, and crouching behind
   low things (cars, boxes) hides you. It hears by walking distance, so walls don't stop sound but corners do slow it.
   Lamps near it flicker and go out (main.js reads `near`), which is how you know it's coming. */
'use strict';
const Tenants = (() => {
  const M = () => Gfx.tenantMat;
  function capsule(r, len, parent, y = -len / 2, sx = 1, sz = 1) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 4, 8), M());
    m.position.y = y; m.scale.set(sx, 1, sz); parent.add(m); return m;
  }
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  function makeModel() {
    const root = new THREE.Group(), B = {};
    B.hips = joint(root, 0, 1.25, 0);
    capsule(0.12, 0.2, B.hips, 0, 1.3, 0.7);
    B.spine = joint(B.hips, 0, 0.05, 0);
    capsule(0.1, 0.66, B.spine, 0.33, 1.25, 0.62);
    B.chest = joint(B.spine, 0, 0.6, 0);
    capsule(0.125, 0.22, B.chest, 0.02, 1.35, 0.6);
    B.neck = joint(B.chest, 0, 0.1, 0.02);
    capsule(0.035, 0.26, B.neck, 0.13);
    B.head = joint(B.neck, 0, 0.27, 0.03);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), M()); head.scale.set(0.82, 1.32, 0.95); head.position.y = 0.12; B.head.add(head);
    // a face you only see up close, or in your light: two pinpoint eyes set too high, a mouth that opens far too wide
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 6, 4), Gfx.eyeMat); e.position.set(sx * 0.027, 0.2, 0.114); B.head.add(e); }
    B.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), Gfx.mouthMat); B.mouth.position.set(0, 0.06, 0.1); B.mouth.scale.set(0.32, 0.05, 0.3); B.head.add(B.mouth);
    for (const s of [-1, 1]) {
      const sh = joint(B.chest, 0.2 * s, 0.02, 0); sh.rotation.z = 0.05 * s;
      capsule(0.04, 0.66, sh, -0.3);
      const el = joint(sh, 0, -0.6, 0); capsule(0.034, 0.64, el, -0.3);
      const hand = joint(el, 0, -0.6, 0);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.025), M()); palm.position.y = -0.045; hand.add(palm);
      const fingers = [];
      for (let f = 0; f < 3; f++) { const fg = joint(hand, (f - 1) * 0.018, -0.085, 0); fg.rotation.z = (f - 1) * 0.12; capsule(0.009, 0.22 + (f === 1 ? 0.04 : 0), fg); fingers.push(fg); }
      const hip = joint(B.hips, 0.085 * s, -0.04, 0);
      capsule(0.055, 0.7, hip, -0.31);
      const knee = joint(hip, 0, -0.62, 0); capsule(0.044, 0.66, knee, -0.3);
      const ankle = joint(knee, 0, -0.6, 0);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.22), M()); foot.position.set(0, -0.01, 0.06); ankle.add(foot);
      B[s < 0 ? 'L' : 'R'] = { sh, el, hand, fingers, hip, knee, ankle };
    }
    root.userData.B = B;
    return root;
  }

  // ---- posing: called every frame with how fast it moves and what it is doing ----
  function pose(T, dt) {
    const B = T.model.userData.B, run = T.state === 'chase', sp = T.v;
    T.phase += dt * (sp > 0.05 ? sp * (run ? 2.6 : 2.3) : 0);
    const ph = T.phase, A = run ? 0.75 : clamp(sp / 1.4, 0, 1) * 0.42;
    T.headT -= dt;
    if (T.headT <= 0) { T.headTilt = (Math.random() - 0.5) * (run ? 0.5 : 1.1); T.headT = 0.4 + Math.random() * (run ? 0.8 : 2.6); }
    T.tilt += (T.headTilt - T.tilt) * Math.min(1, dt * 28);   // snaps, not eases
    const lean = run ? 0.42 : T.state === 'stare' ? 0.05 : 0.14;
    B.spine.rotation.x = lean + Math.sin(ph * 2) * 0.03;
    B.hips.position.y = 1.25 + Math.abs(Math.sin(ph)) * (run ? 0.06 : 0.03) - (run ? 0.08 : 0);
    B.hips.rotation.y = Math.sin(ph) * 0.12;
    B.chest.rotation.y = -Math.sin(ph) * 0.18;
    B.neck.rotation.x = -lean * 0.7 + (T.state === 'stare' ? -0.15 : 0.25);
    B.head.rotation.z = T.tilt; B.head.rotation.y = T.look;
    const open = T.mouthOpen || (T.spotT > 0 ? 1 : 0);
    B.mouth.scale.y += ((0.05 + open * 2.1) - B.mouth.scale.y) * Math.min(1, dt * 12);
    B.mouth.position.y = 0.06 - B.mouth.scale.y * 0.018;
    for (const s of [-1, 1]) {
      const J = B[s < 0 ? 'L' : 'R'], p = ph + (s < 0 ? 0 : Math.PI);
      J.hip.rotation.x = -Math.sin(p) * A;
      J.knee.rotation.x = Math.max(0, Math.sin(p - 1.3)) * A * 1.6 + 0.05;
      J.ankle.rotation.x = -Math.max(0, Math.sin(p - 1.3)) * A * 0.5;
      if (run) { J.sh.rotation.x = -1.15 + Math.sin(p * 1.0 + Math.PI) * 0.45 + Math.sin(T.age * 17 + s) * 0.08; J.el.rotation.x = -0.35 + Math.sin(T.age * 13 + s) * 0.15; }
      else { J.sh.rotation.x = Math.sin(p + Math.PI) * A * 0.35 + Math.sin(T.age * 0.7 + s) * 0.05; J.el.rotation.x = -0.12 - Math.max(0, Math.sin(p)) * A * 0.4; }
      J.sh.rotation.z = (0.07 + (run ? 0.25 : 0)) * s;
      J.fingers.forEach((f, i) => { f.rotation.x = -0.2 - Math.max(0, Math.sin(T.age * (3 + i) + s * 2)) * 0.6; });
    }
  }

  // ---- making one for a floor ----
  function make(L, cell, k) {
    const model = makeModel(), scale = Math.min(1, (L.H - 0.14) / 2.6);
    model.scale.setScalar(scale);
    const T = { k, model, scale, x: (cell.x + 0.5) * L.C, z: (cell.z + 0.5) * L.C, yaw: Math.random() * TAU, v: 0, phase: Math.random() * 6, age: 0,
      state: 'wander', goal: null, field: null, fieldCell: -1, pause: 2 + Math.random() * 3, aware: 0, seen: false, seenAgo: 99, lastSeen: null, searchT: 0,
      chaseT: 0, far: 0, huntT: 50 + Math.random() * 40, thinkT: 0, stepT: 0, clickT: 3, headT: 0, headTilt: 0, tilt: 0, look: 0, glitch: 0, near: 0, lurch: 0, spotT: 0 };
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
    if (f[L.idx(c.x, c.z)] < 0) return g;   // pushed somewhere odd: head straight for it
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

  // ---- one step of thinking and moving. P: the player {x, z, crouch, light, flash, noise...}. Returns 'caught' if it got you ----
  function step(L, T, P, dt, G) {
    T.age += dt;
    const dx = P.x - T.x, dz = P.z - T.z, d = Math.hypot(dx, dz), fwdX = Math.sin(T.yaw), fwdZ = Math.cos(T.yaw);
    const pc = L.cellOf(P.x, P.z), tc = L.openCellOf(T.x, T.z);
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
      const inView = ang < fov || d < 2.0;
      T.seen = !P.hidden && inView && d < range && L.los(T.x, T.z, P.x, P.z, P.crouch);
    }
    if (T.seen) { T.lastSeen = { x: P.x, z: P.z }; T.seenAgo = 0; } else T.seenAgo += dt;
    // awareness
    if (T.seen && T.state !== 'chase') T.aware = Math.min(G.grace ? 0.7 : 1.2, T.aware + dt * (0.3 + 2.4 * clamp(1 - d / 14, 0, 1)) * G.stalk);
    else if (!T.seen) T.aware = Math.max(0, T.aware - dt * 0.22);
    // state changes
    if (T.state !== 'chase') {
      if (T.aware >= 1 && !G.grace) startChase(T, P);
      else if (T.aware > 0.3 && T.seen && T.state !== 'stare') { T.state = 'stare'; T.pause = 0; T.goal = null; }
      else if (T.state === 'stare' && T.aware < 0.12) { T.state = 'investigate'; T.goal = T.lastSeen || { x: P.x, z: P.z }; T.pause = 0; }
    } else {
      // keep after you while it sees or hears you; lose you after a while out of both
      if (T.seen) T.goal = { x: P.x, z: P.z };
      else if (T.seenAgo > (T.chaseT > 20 ? 1.2 : 2.6)) { T.state = 'search'; T.searchT = 11; T.goal = T.lastSeen; G.onLost && G.onLost(T); }
      else if (T.lastSeen) { T.goal = { x: T.lastSeen.x + P.vx * 0.5, z: T.lastSeen.z + P.vz * 0.5 }; }
    }
    // pressure: far away for too long, it relocates nearer (out of your sight); every minute or two it "hears something" near you
    const pathD = G.playerField ? G.playerField[L.idx(tc.x, tc.z)] : -1;
    if (T.state === 'wander' || T.state === 'investigate') {
      T.far = pathD > L.N * 0.6 ? T.far + dt : Math.max(0, T.far - dt);
      if (T.far > (G.grace ? 999 : 32)) relocate(L, T, P, pc);
      T.huntT -= dt;
      if (T.huntT <= 0 && !G.grace) { T.huntT = 60 + Math.random() * 45; T.state = 'investigate'; T.goal = randomCell(L, pc, 0, 2); T.pause = 0; }
    }
    // where to go
    let speed = 0;
    if (T.state === 'wander') {
      if (!T.goal) {
        T.pause -= dt;
        if (T.pause <= 0) T.goal = G.grace ? randomCell(L, null) : Math.random() < 0.55 ? randomCell(L, pc, 3, 7) : randomCell(L, null);
      } else speed = 1.3;
    } else if (T.state === 'investigate') { speed = T.goal ? 2.3 : 0; if (!T.goal) { T.pause -= dt; T.look = Math.sin(T.age * 1.3) * 0.9; if (T.pause <= 0) { T.state = 'wander'; T.look = 0; } } }
    else if (T.state === 'search') {
      speed = T.goal ? 2.6 : 0; T.searchT -= dt;
      if (!T.goal) { T.pause -= dt; T.look = Math.sin(T.age * 2.1) * 1.0; if (T.pause <= 0) { T.goal = T.lastSeen ? randomCell(L, L.cellOf(T.lastSeen.x, T.lastSeen.z), 0, 3) : randomCell(L, tc, 1, 3); } }
      if (T.searchT <= 0) { T.state = 'wander'; T.goal = null; T.pause = 1.5; T.aware = 0; T.look = 0; }
    } else if (T.state === 'stare') {
      speed = 0;
      const want = Math.atan2(dx, dz);
      T.yaw += clamp(angDiff(T.yaw, want), -dt * 1.6, dt * 1.6);
      T.look = clamp(angDiff(T.yaw, want), -1, 1);
    } else if (T.state === 'chase') {
      T.lurch += dt * (2.2 + Math.random() * 0.5);
      const surge = 0.82 + 0.32 * Math.pow(Math.abs(Math.sin(T.lurch)), 0.6);
      T.chaseT += dt;
      const tire = 1 - 0.2 * smooth(6, 18, T.chaseT);   // it tires the longer it runs
      speed = G.chase * surge * tire * (T.spotT > 0 ? 0.35 : 1);
      T.spotT -= dt;
      T.look = 0;
    }
    // walk
    let tx = 0, tz = 0;
    if (T.goal && speed > 0) {
      const sp = steerPoint(L, T) || T.goal, sx = sp.x - T.x, sz = sp.z - T.z, sd = Math.hypot(sx, sz);
      const arrived = Math.hypot(T.goal.x - T.x, T.goal.z - T.z) < (T.state === 'chase' ? 0.3 : 0.6);
      if (arrived && T.state !== 'chase') { T.goal = null; T.pause = T.state === 'search' ? 1.5 + Math.random() * 1.5 : T.state === 'investigate' ? 3 + Math.random() * 2 : 1 + Math.random() * 3; speed = 0; }
      else if (sd > 0.01) {
        const want = Math.atan2(sx, sz), turn = angDiff(T.yaw, want);
        T.yaw += clamp(turn, -dt * (T.state === 'chase' ? 5.5 : 3.2), dt * (T.state === 'chase' ? 5.5 : 3.2));
        const slow = Math.abs(turn) > 1.2 ? 0.35 : 1;   // turn on the spot before walking off
        tx = Math.sin(T.yaw) * speed * slow; tz = Math.cos(T.yaw) * speed * slow;
      }
    }
    const ox = T.x, oz = T.z, n = Math.max(1, Math.ceil(Math.hypot(tx, tz) * dt / 0.08));
    const p = { x: T.x, z: T.z };
    for (let i = 0; i < n; i++) { p.x += tx * dt / n; p.z += tz * dt / n; L.resolve(p, 0.3); }
    T.x = p.x; T.z = p.z;
    T.v = Math.hypot(T.x - ox, T.z - oz) / Math.max(dt, 1e-4);
    if (T.goal && T.v < 0.2 && speed > 0.5) { T.stuck = (T.stuck || 0) + dt; if (T.stuck > 1.5 && T.state !== 'chase') { T.goal = null; T.pause = 0.2; T.stuck = 0; } } else T.stuck = 0;
    // footsteps and clicks
    const stride = T.state === 'chase' ? 0.95 : 0.8;
    T.stepT += T.v * dt;
    if (T.stepT > stride) { T.stepT -= stride; Sound.tenantStep(T.x, 0.1, T.z, T.state === 'chase' ? 1 : 0.65); G.onStep && G.onStep(T); }
    T.clickT -= dt;
    if (T.clickT <= 0) { T.clickT = 2 + Math.random() * 6; if (d < 18) Sound.tenantClick(T.x, 2.2 * T.scale, T.z); }
    // glitching: a few frames of jitter now and then (more when it runs)
    if (T.glitch > 0) T.glitch -= dt; else if (Math.random() < dt * (T.state === 'chase' ? 0.7 : 0.08)) T.glitch = 0.08 + Math.random() * 0.1;
    // pose and place
    pose(T, dt);
    const j = T.glitch > 0 ? 0.07 : 0;
    T.model.position.set(T.x + (Math.random() - 0.5) * j, 0, T.z + (Math.random() - 0.5) * j);
    T.model.rotation.y = T.yaw + (j ? (Math.random() - 0.5) * 0.4 : 0);
    T.model.visible = !(T.glitch > 0 && Math.random() < 0.3);
    // caught you?
    if (d < 0.8 && L.los(T.x, T.z, P.x, P.z, true)) { if (!G.grace) return 'caught'; startChase(T, P); }
    return null;
  }
  function startChase(T, P) {
    if (T.state === 'chase') return;
    T.state = 'chase'; T.aware = 1.2; T.spotT = 1.0; T.chaseT = 0; T.goal = { x: P.x, z: P.z }; T.lastSeen = { x: P.x, z: P.z }; T.seenAgo = 0; T.glitch = 0.15;
    Sound.screech(T.x, 2.3 * T.scale, T.z);
    if (P.onSpotted) P.onSpotted(T);
  }
  function relocate(L, T, P, pc) {
    for (let tries = 0; tries < 40; tries++) {
      const c = randomCell(L, pc, 6, 9), cc = L.cellOf(c.x, c.z);
      if (L.los(c.x, c.z, P.x, P.z) || Math.hypot(c.x - P.x, c.z - P.z) < 10 || L.blocked[L.idx(cc.x, cc.z)]) continue;
      T.x = c.x; T.z = c.z; T.far = 0; T.goal = null; T.pause = 1; T.state = 'wander';
      return true;
    }
    return false;
  }
  // a noise at (x, z) heard over `radius` metres of walking
  function noise(L, list, x, z, radius, P) {
    const c = L.cellOf(x, z), f = L.bfs(c.x, c.z);
    for (const T of list) {
      const tc = L.openCellOf(T.x, T.z), dCells = f[L.idx(tc.x, tc.z)];
      if (dCells < 0) continue;
      const dm = Math.max(Math.hypot(T.x - x, T.z - z), (dCells - 0.5) * L.C);
      if (dm > radius) continue;
      if (T.state === 'chase') { if (dm < radius * 0.6) { T.lastSeen = { x, z }; T.seenAgo = Math.max(0, T.seenAgo - 0.45); } }
      else if (T.state !== 'stare') { T.state = T.state === 'search' ? 'search' : 'investigate'; T.goal = { x: x + (Math.random() - 0.5) * 1.2, z: z + (Math.random() - 0.5) * 1.2 }; T.pause = 0; if (T.state === 'search') T.searchT = Math.max(T.searchT, 6); }
    }
  }
  function clearFields() { fields.clear(); }
  return { make, makeModel, step, noise, startChase, relocate, pose, clearFields, randomCell };
})();
