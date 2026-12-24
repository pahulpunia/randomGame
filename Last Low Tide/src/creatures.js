/* What lives in the sea. Crabs are food. Lanternjaws come ashore at night, can only climb so far above the water, and
   keep back from fire. Waders are tall, slow, ignore fire and break buildings. */
'use strict';
const KINDS = {
  crab: { hp: 8, speed: 2.4, r: 0.35, h: 0.4, dmg: 4, reach: 0.9, cd: 1.5 },
  jaw: { hp: 46, speed: 3.7, r: 0.7, h: 1.5, dmg: 13, reach: 1.9, cd: 1.5, smash: 14 },
  wader: { hp: 150, speed: 2.1, r: 0.9, h: 4.6, dmg: 20, reach: 3, cd: 2.6, smash: 46 }
};
const part = (fn, seed = 3) => { const g = new Geo(seed); fn(g); return g.build(); };
const CGEO = {
  crabBody: () => part(g => { g.blob(0, 0.24, 0, 0.36, 0.17, 0.28, '#e2653f', 0.08); g.blob(0, 0.32, -0.02, 0.26, 0.12, 0.2, '#f08552', 0.1); for (const s of [-1, 1]) { g.cyl([s * 0.1, 0.34, 0.22], [s * 0.12, 0.48, 0.27], 0.02, 0.02, 4, '#e2653f').blob(s * 0.12, 0.5, 0.27, 0.045, 0.045, 0.045, '#1c1a1c', 0, 0); g.cyl([s * 0.28, 0.22, 0.18], [s * 0.46, 0.28, 0.36], 0.06, 0.05, 5, '#d1552f').blob(s * 0.44, 0.31, 0.46, 0.13, 0.09, 0.16, '#f08552', 0.1, 0); } }),
  crabLeg: () => part(g => g.cyl([0, 0, 0], [0.3, 0.1, 0], 0.035, 0.03, 4, '#d1552f').cyl([0.3, 0.1, 0], [0.45, -0.2, 0], 0.03, 0.01, 4, '#b8431f')),
  jawBody: () => part(g => { g.blob(0, 1.0, -0.15, 0.78, 0.66, 0.95, '#1f5560', 0.12); g.blob(0, 1.25, -0.5, 0.5, 0.45, 0.6, '#2a6b72', 0.14); for (let i = 0; i < 6; i++) g.leaf(V(0, 1.5 - i * 0.06, -0.1 - i * 0.2), V(0, 1.5 - i * 0.07, -0.32 - i * 0.2), V(0, 2.02 - i * 0.1, -0.42 - i * 0.2), '#e0644c'); for (const s of [-1, 1]) { g.blob(s * 0.52, 1.3, 0.35, 0.17, 0.17, 0.15, '#16383f', 0.05, 0); for (let i = 0; i < 4; i++) g.blob(s * (0.62 + 0.05 * (i % 2)), 1 - i * 0.12, -0.15 - i * 0.22, 0.09, 0.08, 0.09, '#6fd6bd', 0, 0); }
    g.blob(0, 1.12, 0.62, 0.62, 0.3, 0.42, '#1f5560', 0.08); for (let i = 0; i < 8; i++) { const a = (i / 7 - 0.5) * 2.4; g.cyl([Math.sin(a) * 0.52, 0.95, 0.6 + Math.cos(a) * 0.38], [Math.sin(a) * 0.5, 0.62 - (i % 2) * 0.1, 0.64 + Math.cos(a) * 0.38], 0.05, 0, 4, '#f4ead2'); } g.cyl([0, 1.6, 0.2], [0, 2.15, 0.7], 0.045, 0.03, 4, '#2a6b72').cyl([0, 2.15, 0.7], [0, 2.0, 1.25], 0.03, 0.02, 4, '#2a6b72'); }),
  jawJaw: () => part(g => { g.blob(0, -0.06, 0.4, 0.6, 0.2, 0.5, '#7d3a48', 0.08); for (let i = 0; i < 8; i++) { const a = (i / 7 - 0.5) * 2.5; g.cyl([Math.sin(a) * 0.54, 0, 0.42 + Math.cos(a) * 0.44], [Math.sin(a) * 0.52, 0.32 + (i % 2) * 0.1, 0.44 + Math.cos(a) * 0.44], 0.05, 0, 4, '#f4ead2'); } }),
  jawLeg: () => part(g => g.cyl([0, 0, 0], [0.22, -0.35, 0.1], 0.2, 0.15, 6, '#2a6b72').cyl([0.22, -0.35, 0.1], [0.16, -0.72, 0.05], 0.14, 0.1, 6, '#1f5560').box(0.36, 0.09, 0.5, 0.16, -0.74, 0.17, '#6fd6bd')),
  waderBody: () => part(g => { g.blob(0, 0, 0, 0.72, 0.95, 0.72, '#3b3350', 0.1); g.blob(0, 0.6, 0.05, 0.55, 0.45, 0.55, '#54486e', 0.12); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.leaf(V(Math.cos(a) * 0.55, -0.4, Math.sin(a) * 0.55), V(Math.cos(a + 0.5) * 0.55, -0.4, Math.sin(a + 0.5) * 0.55), V(Math.cos(a + 0.25) * 0.5, -1.5 - (i % 3) * 0.35, Math.sin(a + 0.25) * 0.5), i % 2 ? '#7a6a9c' : '#5f5480'); } }),
  waderLeg: () => part(g => g.cyl([0, 0, 0], [1.25, 1.1, 0], 0.13, 0.09, 5, '#54486e').cyl([1.25, 1.1, 0], [1.6, -3.55, 0], 0.1, 0.035, 5, '#3b3350').blob(1.25, 1.1, 0, 0.15, 0.15, 0.15, '#7a6a9c', 0.05, 0))
};
const cgeo = {}; const cg = k => cgeo[k] || (cgeo[k] = CGEO[k]());
const glowMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
function glowSprite(color, size) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 })); m.scale.setScalar(size); return m; }
let _gt = null; function glowTex() { if (_gt) return _gt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return _gt = new THREE.CanvasTexture(c); }

const Mobs = {
  list: [], spawnT: 6, night: false, calm: 0,
  make(kind, x, z, o = {}) {
    const K = KINDS[kind], mat = MAT.flat.clone(); mat.onBeforeCompile = MAT.flat.onBeforeCompile; mat.customProgramCacheKey = MAT.flat.customProgramCacheKey; const grp = new THREE.Group(), add = (g, x2, y, z2, ry = 0) => { const m = new THREE.Mesh(cg(g), mat); m.position.set(x2, y, z2); m.rotation.y = ry; m.castShadow = true; grp.add(m); return m; }, c = { kind, K, x, z, y: heightAt(x, z), yaw: Math.random() * TAU, hp: K.hp + (kind === 'jaw' ? G.day * 4 : 0), t: Math.random() * 9, cd: 1, legs: [], mat, grp, flash: 0, flee: 0, atk: 0, vx: 0, vz: 0, side: Math.random() < 0.5 ? -1 : 1, bob: 0 };
    if (kind === 'crab') { add('crabBody', 0, 0, 0); for (let i = 0; i < 6; i++) { const s = i < 3 ? 1 : -1; c.legs.push(add('crabLeg', s * 0.24, 0.2, (i % 3 - 1) * 0.16, s > 0 ? 0 : Math.PI)); } }
    if (kind === 'jaw') { add('jawBody', 0, 0, 0); c.jaw = add('jawJaw', 0, 0.62, 0.25); for (const [x2, z2] of [[0.5, 0.35], [-0.5, 0.35], [0.5, -0.55], [-0.5, -0.55]]) { const l = add('jawLeg', x2, 0.78, z2, 0); if (x2 < 0) l.scale.x = -1; c.legs.push(l); } const lure = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), glowMat(0x9affe0)); lure.position.set(0, 1.95, 1.3); grp.add(lure); const s = glowSprite(0x59ffd0, 2.6); s.position.copy(lure.position); grp.add(s); for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), glowMat(0xfff3c4)); e.position.set(q * 0.56, 1.33, 0.46); grp.add(e); } }
    if (kind === 'wader') { c.body = new THREE.Group(); c.body.position.y = 3.7; grp.add(c.body); const b = new THREE.Mesh(cg('waderBody'), mat); b.castShadow = true; c.body.add(b); for (let i = 0; i < 4; i++) { const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), glowMat(0xffa04d)); e.position.set((i - 1.5) * 0.22, 0.42 - Math.abs(i - 1.5) * 0.08, 0.66); c.body.add(e); } const s = glowSprite(0xff8a3c, 2.4); s.position.set(0, 0.4, 0.8); c.body.add(s); for (let i = 0; i < 4; i++) c.legs.push(add('waderLeg', 0, 3.55, 0, Math.PI / 4 + i * Math.PI / 2)); }
    Object.assign(c, o); scene.add(grp); this.list.push(c); return c;
  },
  remove(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); scene.remove(c.grp); c.mat.dispose(); },
  clear() { while (this.list.length) this.remove(this.list[0]); this.spawnT = 6; },
  climb() { return G.beacon.lit ? 99 : G.sea + 2.6 + G.day * 1.1; },   // how high the hunters dare to go tonight
  hurt(c, d, from) { if (c.dead) return; c.hp -= d; c.flash = 0.12; const a = Math.atan2(c.x - from.x, c.z - from.z), k = c.kind === 'wader' ? 1.2 : 4.5; c.vx += Math.sin(a) * k; c.vz += Math.cos(a) * k; c.awake = true; if (c.kind === 'crab') c.flee = 5; Snd.play('flesh'); FX.burst(c.x, c.y + c.K.h * 0.6, c.z, 9, { color: c.kind === 'crab' ? '#f0b08a' : '#58d3c0', speed: 3, size: 0.14, g: 8, life: 0.6 });
    if (c.hp <= 0) { c.dead = 1.1; Snd.play('die', c.kind === 'crab' ? 0.3 : 1); if (c.kind === 'crab') Inv.add('raw', 1); if (c.kind === 'jaw') { Inv.add('raw', 2); if (Math.random() < 0.75) Inv.add('gland', 1); } if (c.kind === 'wader') { Inv.add('raw', 4); Inv.add('gland', 2); } if (c.kind !== 'crab') G.stats.kills++; } },
  // a point where the water is about waist deep, out of sight if possible
  shore(r0, r1) { for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, d = r0 + Math.random() * (r1 - r0), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, w = G.sea - heightAt(x, z); if (w > 0.8 && w < 4.5 && Math.hypot(x, z) < 200) return [x, z]; } return null; },
  spawn(dt) {
    const h = hourOf(G.time), hunting = h > 19.7 && h < 28.7, hunters = this.list.filter(c => c.kind !== 'crab' && !c.guard).length, crabs = this.list.filter(c => c.kind === 'crab').length;
    if (!hunting && crabs < 9 && Math.random() < dt * 0.6) { const a = Math.random() * TAU, d = 24 + Math.random() * 26, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, y = heightAt(x, z); if (y > G.sea - 0.6 && y < 1.6 && Math.hypot(x, z) < 180) this.make('crab', x, z); }
    if (!hunting) { this.spawnT = 5; if (h > 5 && h < 19) for (const c of this.list) if (c.kind !== 'crab' && !c.guard) c.leave = true;
      if (G.day >= 2 && h > 8 && h < 17 && !this.guards) { this.guards = true; for (const w of G.wrecks) if (!w.taken && (w.locked || G.day > 2)) { const a = Math.random() * TAU; this.make('jaw', w.x + Math.cos(a) * w.flat * 0.8, w.z + Math.sin(a) * w.flat * 0.8, { guard: w, sleepy: true }); } } if (h > 18.5) this.guards = false; return; }
    this.spawnT -= dt; const lit = G.beacon.lit, cap = Math.min(1 + G.day, 6) + (lit ? 3 : 0); if (this.spawnT > 0 || hunters >= cap) return; this.spawnT = (lit ? 9 : Math.max(14, 28 - G.day * 3)) * (0.7 + Math.random() * 0.6);
    const s = this.shore(16, 48) || this.shore(40, 110); if (!s) return; const waders = this.list.filter(c => c.kind === 'wader').length, wmax = lit ? 2 : G.day >= 5 ? 2 : G.day >= 3 ? 1 : 0; const c = this.make(waders < wmax && Math.random() < 0.45 ? 'wader' : 'jaw', ...s); if (Math.hypot(c.x - P.x, c.z - P.z) < 60) Snd.play(c.kind === 'wader' ? 'wader' : 'growl', 0.5);
  },
  step(dt) {
    this.spawn(dt);
    for (const c of [...this.list]) {
      const K = c.K, gy = heightAt(c.x, c.z); c.t += dt; c.cd -= dt; c.flee -= dt; if (c.flash > 0) c.flash -= dt; c.mat.emissive.setHex(c.flash > 0 ? 0xffffff : 0); c.mat.emissiveIntensity = 0.6;
      if (c.dead) { c.dead -= dt; c.grp.rotation.z = (1.1 - c.dead) * 1.4; c.grp.position.y -= dt * 0.5; if (c.dead <= 0) { FX.burst(c.x, c.y + 0.6, c.z, 14, { color: '#9fd8cc', speed: 2, size: 0.3, a: 0.5 }); this.remove(c); } continue; }
      const pd = Math.hypot(P.x - c.x, P.z - c.z), depth = G.sea - gy; let tx = P.x, tz = P.z, sp = K.speed, go = true, target = 'player';
      if (c.kind === 'crab') { if (pd > 75 || depth > 3) { this.remove(c); continue; } if (!c.aim || c.t > c.aimT) { c.aim = [c.x + (Math.random() - 0.5) * 9, c.z + (Math.random() - 0.5) * 9]; c.aimT = c.t + 2 + Math.random() * 4; } [tx, tz] = c.aim; go = Math.hypot(tx - c.x, tz - c.z) > 0.4; sp *= 0.5; if (pd < 3.4 && c.flee < 0 && !P.crouch) c.flee = 1.6; if (c.flee > 0) { tx = c.x * 2 - P.x; tz = c.z * 2 - P.z; sp = K.speed * 1.25; go = true; } }
      else {
        if (c.leave) { const r = Math.hypot(c.x, c.z) || 1; tx = c.x / r * 230; tz = c.z / r * 230; target = null; if ((depth > 1.6 && pd > 14) || pd > 80 || r > 190) { this.remove(c); continue; } sp *= 1.2; }
        else if (c.sleepy && !c.awake) { go = false; if (pd < 8 + (P.sprint ? 5 : 0)) { c.awake = true; Snd.play('growl'); } target = null; }
        else if (c.guard) { if (Math.hypot(c.x - c.guard.x, c.z - c.guard.z) > 32 && pd > 6) { tx = c.guard.x; tz = c.guard.z; target = null; } if (depth > 5) { this.remove(c); continue; } }
        else if (G.beacon.lit && Math.hypot(Beacon.px - c.x, Beacon.pz - c.z) < pd * 0.8) { tx = Beacon.px; tz = Beacon.pz; target = 'beacon'; }
        if (P.dead && target === 'player') { go = false; target = null; }
        if (target === 'player' && c.kind === 'jaw') { const [f, fd] = Build.nearFire(c.x, c.z, c.y), bold = c.guard ? 0 : Math.max(2.6, 6.2 - G.day * 0.6) * (G.beacon.lit ? 0.6 : 1); if (f && fd < bold + 0.4) { const a = Math.atan2(c.x - f.x, c.z - f.z) + c.side * 0.5; tx = f.x + Math.sin(a) * (bold + 1.6); tz = f.z + Math.cos(a) * (bold + 1.6); target = 'hold'; }
          else if (P.tool === 'torch' && pd < 4.6 && c.t % 7 > 2.2) { const a = Math.atan2(c.x - P.x, c.z - P.z) + c.side * 0.6; tx = P.x + Math.sin(a) * 4.8; tz = P.z + Math.cos(a) * 4.8; target = 'hold'; } if (c.flee > 0) { tx = c.x * 2 - P.x; tz = c.z * 2 - P.z; target = null; } }
        if (!c.guard && !c.leave) { const lim = this.climb(); if (gy > lim - 0.4) { const a = Math.atan2(tz - c.z, tx - c.x), ny = heightAt(c.x + Math.cos(a) * 1.2, c.z + Math.sin(a) * 1.2); if (ny > gy + 0.02 && ny > lim) { go = false; c.pace = true; const b = a + Math.PI / 2 * c.side; tx = c.x + Math.cos(b) * 4; tz = c.z + Math.sin(b) * 4; if (heightAt(c.x + Math.cos(b), c.z + Math.sin(b)) < lim) { go = true; sp *= 0.4; } if (Math.random() < dt * 0.3) c.side *= -1; if (gy > lim + 0.5) { tx = c.x * 2; tz = c.z * 2; go = true; } } } }
        if (depth > 1 && c.kind === 'jaw') sp *= 1.35; if (c.kind === 'wader') sp *= 1 + 0.25 * Math.sin(c.t * 2.2);
        if (Math.random() < dt * 0.07 && pd < 30 && c.awake !== false) Snd.play(c.kind === 'wader' ? 'wader' : 'growl', clamp(1 - pd / 34, 0.1, 0.8));
      }
      // walk
      const d = Math.hypot(tx - c.x, tz - c.z), want = Math.atan2(tx - c.x, tz - c.z); let dy = ((want - c.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; if (go || target) c.yaw += clamp(dy, -4 * dt, 4 * dt);
      const stop = target === 'player' || target === 'beacon' ? K.reach * 0.75 : 0.3, face = Math.max(0, Math.cos(dy)); c.walk = go && d > stop && c.atk <= 0 ? sp * face : 0; const p = { x: c.x + (Math.sin(c.yaw) * c.walk + c.vx) * dt, z: c.z + (Math.cos(c.yaw) * c.walk + c.vz) * dt }; c.vx *= 1 - 6 * dt; c.vz *= 1 - 6 * dt;
      for (const o of this.list) if (o !== c && !o.dead && o.kind !== 'crab' && c.kind !== 'crab') { const q = Math.hypot(o.x - p.x, o.z - p.z), m = o.K.r + K.r; if (q < m && q > 0.01) { p.x += (p.x - o.x) / q * (m - q) * 0.4; p.z += (p.z - o.z) / q * (m - q) * 0.4; } }
      const hit = Col.push(p, K.r * (c.kind === 'wader' ? 0.7 : 0.9), c.y, 1.3, 0.6); c.x = p.x; c.z = p.z; const g2 = Col.ground(c.x, c.z, c.y, 0.7); c.y = c.kind === 'jaw' && G.sea - g2 > 1.5 ? lerp(c.y, G.sea - 1.35, Math.min(1, dt * 4)) : lerp(c.y, g2, Math.min(1, dt * 12));
      // bite, or break whatever is in the way
      if (c.kind !== 'crab' && c.cd <= 0 && c.atk <= 0) {
        const vy = Math.abs(P.y - c.y); let what = null; if (target === 'player' && pd < K.reach + 0.3 && vy < (c.kind === 'wader' ? 5 : 1.9)) what = 'player'; else if (target === 'beacon' && d < K.reach + 0.6) what = 'beacon'; else if (hit && hit.owner && hit.owner.kind !== 'campfire' && (target === 'player' || target === 'beacon')) what = hit.owner;
        else if (target === 'player' && Col.on && Col.on.owner && pd < 3 && vy < 6 && vy > 1.9) what = Col.on.owner; else if (target === 'player' && pd < 3.4 && P.y - c.y > 1.9) { const u = Build.list.find(q => q.kind !== 'campfire' && Math.hypot(q.x - c.x, q.z - c.z) < 2.6); if (u) what = u; } if (what) { c.atk = 0.55; c.what = what; }
      }
      if (c.atk > 0) { c.atk -= dt; if (c.atk <= 0.2 && c.what) { const w = c.what; c.what = null; c.cd = K.cd; if (w === 'player') { if (Math.hypot(P.x - c.x, P.z - c.z) < K.reach + 0.7) hurtPlayer(K.dmg * (0.92 + G.day * 0.03), c.kind === 'wader' ? 'A Wader caught you' : 'A Lanternjaw caught you', c); } else if (w === 'beacon') hurtBeacon(K.smash * 0.5); else if (Build.list.includes(w)) { Build.hurt(w, K.smash); Snd.play(w.kind === 'metalwall' ? 'metal' : 'chop'); } } }
      if (hit && hit.owner && hit.owner.kind === 'spikes' && c.t > (c.spiked || 0)) { c.spiked = c.t + 0.6; this.hurt(c, 9, hit.owner); Build.hurt(hit.owner, 5); }
      // draw
      const s = c.walk; c.grp.position.set(c.x, c.y, c.z); c.grp.rotation.y = c.yaw; const w = c.t * (c.kind === 'wader' ? 3 : c.kind === 'crab' ? 18 : 8);
      if (c.kind === 'crab') c.legs.forEach((l, i) => { l.rotation.z = s ? Math.sin(w + i * 2) * 0.3 : 0; }); if (c.kind === 'jaw') { c.legs.forEach((l, i) => { l.rotation.x = s ? Math.sin(w + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 : 0; }); c.jaw.rotation.x = c.atk > 0 ? (c.atk > 0.2 ? 0.75 : -0.1) : 0.18 + Math.sin(c.t * 2) * 0.08; c.grp.position.y += Math.abs(Math.sin(w)) * 0.07 * (s ? 1 : 0); c.grp.rotation.x = c.sleepy && !c.awake ? 0.12 : 0; }
      if (c.kind === 'wader') { c.legs.forEach((l, i) => { l.rotation.z = Math.sin(w + (i % 2) * Math.PI) * 0.16 * (s ? 1 : 0.2); l.position.y = 3.55 + Math.sin(w + (i % 2) * Math.PI) * 0.15 * (s ? 1 : 0); }); c.body.position.y = 3.7 + Math.sin(c.t * 1.6) * 0.16 - (c.atk > 0.2 ? 1.4 * smooth((0.55 - c.atk) / 0.35) : c.atk > 0 ? 1.4 * c.atk / 0.2 : 0); c.body.rotation.x = c.atk > 0 ? 0.5 : 0; }
      if (depth > 0.15 && depth < 1.5 && s && Math.random() < dt * 7) FX.add(c.x, G.sea + 0.05, c.z, { color: '#e8f4f2', size: 0.5, grow: 0.9, life: 0.8, a: 0.3 });
    }
  }
};
// arrows in flight
const shots = [];
function shoot() { const d = camera.getWorldDirection(V()), m = new THREE.Mesh(part(g => g.cyl([0, 0, -0.4], [0, 0, 0.4], 0.018, 0.018, 4, '#c49763').cyl([0, 0, 0.4], [0, 0, 0.52], 0.04, 0, 4, '#aab2b8').box(0.1, 0.01, 0.14, 0, 0, -0.36, '#e8d9b8')), MAT.flat), p = camera.position.clone().addScaledVector(d, 0.6); p.y -= 0.08; scene.add(m); shots.push({ m, p, v: d.multiplyScalar(38), t: 0 }); }
function stepShots(dt) { for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt; if (!s.stuck) for (let k = 0; k < 3 && !s.stuck; k++) { s.v.y -= 9 * dt / 3; s.p.addScaledVector(s.v, dt / 3); if (s.p.y < heightAt(s.p.x, s.p.z)) { s.stuck = true; break; } for (const c of Mobs.list) if (!c.dead && Math.hypot(c.x - s.p.x, c.z - s.p.z) < c.K.r + 0.25 && s.p.y > c.y - 0.1 && s.p.y < c.y + c.K.h + 0.5) { Mobs.hurt(c, TOOLS.bow.dmg, P); s.t = 99; s.stuck = true; break; } if (!s.stuck) for (const c of Col.near(s.p.x, s.p.z)) if (!c.off && !c.ramp && s.p.y > c.y0 && s.p.y < c.y1) { const [u, v] = c.r ? [0, 0] : Col.local(c, s.p.x, s.p.z); if (c.r ? Math.hypot(c.x - s.p.x, c.z - s.p.z) < c.r : Math.abs(u) < c.hx + 0.05 && Math.abs(v) < c.hz + 0.05) { s.stuck = true; break; } } }
  s.m.position.copy(s.p); if (!s.stuck) s.m.lookAt(s.p.clone().add(s.v)); if (s.stuck && s.t < 90 && s.t > 0.3 && Math.hypot(s.p.x - P.x, s.p.z - P.z) < 1.4 && Math.abs(s.p.y - P.y) < 2.2) { Inv.add('arrow', 1); Snd.play('pickup'); s.t = 99; } if (s.t > 40) { scene.remove(s.m); s.m.geometry.dispose(); shots.splice(i, 1); } } }
