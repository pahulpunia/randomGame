/* Small movements of things that mostly stand still: palms and boulders that are hit, what you pick up, doors, chest lids,
   and pieces as they are put up. Only to look at: nothing in the game depends on it. render() calls Motion.draw. */
'use strict';
const backOut = u => { u -= 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };       // a little too far, and back
const Motion = {
  shaking: new Map(), flying: [], live: new Set(), pops: [],
  clear() { for (const f of this.flying) scene.remove(f.m); this.flying.length = this.pops.length = 0; this.shaking.clear(); this.live.clear(); },
  // a blow on a palm or a boulder, from whoever is at x, z
  shake(n, x, z, k = 1) { this.shaking.set(n, { t: 0, a: Math.atan2(n.x - x, n.z - z), k }); if (n.kind !== 'palm') return; const c = Math.cos(n.ry), s = Math.sin(n.ry); for (let i = 0; i < 3; i++) FX.add(n.x + c * 1.5 * n.s + (Math.random() - 0.5) * 3, n.y + 6.1 * n.s + Math.random() * 0.6, n.z - s * 1.5 * n.s + (Math.random() - 0.5) * 3, { vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, g: 1.5, drag: 0.6, color: i ? '#6f9a4a' : '#a08a4c', size: 0.13, life: 2.4, a: 0.95 }); },
  // what somebody picks up goes to their hand (q: you, or a friend)
  fly(n, q) {
    const pool = inst[n.kind]; if (!pool || Math.hypot(n.x - P.x, n.z - P.z) > 40) return; if (n.kind === 'bush') { this.shaking.set(n, { t: 0, a: 0, k: 1, bare: true }); FX.burst(n.x, n.y + 0.6, n.z, 6, { color: '#568b45', speed: 1.6, up: 2, size: 0.09, g: 5 }); return; }
    if (n.kind === 'crate') FX.burst(n.x, n.y + 0.35, n.z, 14, { color: '#c58c4e', speed: 2.8, up: 2.2, size: 0.15, g: 9, life: 0.8 }); if (n.kind === 'reed') FX.burst(n.x, n.y + 0.5, n.z, 6, { color: '#b9c063', speed: 1.5, up: 2, size: 0.07, g: 6 });
    const m = new THREE.Mesh(pool.mesh.geometry, pool.mesh.material); m.position.set(n.x, n.y, n.z); m.rotation.y = n.ry; m.scale.setScalar(n.s); scene.add(m); this.flying.push({ m, q, t: 0, x: n.x, y: n.y, z: n.z, s: n.s });
  },
  wake(p) { this.live.add(p); }, pop(m) { this.pops.push({ m, t: 0 }); },
  draw(dt) {
    for (const [n, h] of this.shaking) {   // it rocks away from the blow and settles
      h.t += dt; const pool = h.bare ? inst.bare : inst[n.kind], done = h.t > 0.9 || (!n.alive && !h.bare), rock = n.kind === 'boulder', f = done ? 0 : h.k * Math.exp(-h.t * (rock ? 13 : 5.5)) * (rock ? 0.028 * Math.sin(h.t * 70) : h.bare ? 0.13 * Math.sin(h.t * 24) : 0.030 * Math.sin(h.t * 27)), ax = Math.cos(h.a) * f, az = -Math.sin(h.a) * f, c = Math.cos(n.ry), s = Math.sin(n.ry);
      if (n.alive || h.bare) pool.set(n.i, n.x, n.y - (rock && !done ? Math.exp(-h.t * 16) * 0.02 : 0), n.z, n.ry, n.s, ax * c - az * s, ax * s + az * c); if (done) this.shaking.delete(n);
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i], me = f.q === P; f.t += dt / 0.26; const k = Math.min(1, f.t), e = k * k; if (me) _mv.set(-0.10, -0.30, -0.42).applyQuaternion(camera.quaternion).add(camera.position); else _mv.set(f.q.x, f.q.y + 1.1, f.q.z);
      f.m.position.set(lerp(f.x, _mv.x, e), lerp(f.y, _mv.y, e) + Math.sin(k * Math.PI) * 0.22, lerp(f.z, _mv.z, e)); f.m.rotation.y += dt * 5; f.m.scale.setScalar(f.s * lerp(1, me ? 0.12 : 0.25, e)); if (k >= 1) { scene.remove(f.m); this.flying.splice(i, 1); }
    }
    for (const p of this.live) {
      let busy = false; if (!Build.list.includes(p)) { this.live.delete(p); continue; }
      if (p.leaf) { const to = p.open ? 1.7 : 0; p.spin = (p.spin || 0) + ((to - p.leaf.rotation.y) * 95 - (p.spin || 0) * 11) * Math.min(dt, 0.03); let r = p.leaf.rotation.y + p.spin * Math.min(dt, 0.03); if (r < 0) { r = 0; if (p.spin < -1.5) p.spin *= -0.28; else p.spin = 0; } p.leaf.rotation.y = r; busy = Math.abs(p.spin) > 0.02 || Math.abs(to - r) > 0.004; if (!busy) p.leaf.rotation.y = to; }
      if (p.lid) { const to = p.by && p.by.size ? 1 : 0; p.up = to > (p.up || 0) ? Math.min(1, (p.up || 0) + dt / 0.32) : Math.max(0, (p.up || 0) - dt / 0.2); p.lid.rotation.x = -1.32 * (to ? backOut(p.up) : p.up * p.up); if (p.up !== to) busy = true; else if (!to && p.was) { hear('thunk', 0.5, p.x, p.z, 18); } p.was = p.up > 0; }
      if (p.pop < 1) { p.pop = Math.min(1, p.pop + dt / 0.30); const e = backOut(p.pop); p.mesh.scale.set(lerp(0.93, 1, e), lerp(0.72, 1, e), lerp(0.93, 1, e)); busy = busy || p.pop < 1; } if (!busy) this.live.delete(p);
    }
    for (let i = this.pops.length - 1; i >= 0; i--) { const q = this.pops[i]; q.t = Math.min(1, q.t + dt / 0.28); q.m.scale.setScalar(Math.max(0.05, backOut(q.t))); if (q.t >= 1) this.pops.splice(i, 1); }
  }
};
const _mv = V();
