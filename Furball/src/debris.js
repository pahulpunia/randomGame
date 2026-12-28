/* Pieces of jets: a wing that came off, a tail, a nose. Each is the same model showing only that stretch of it (PlaneView's uPart), with its own
   tumbling, its own fire and smoke, until it hits the ground. Also what a wound does afterwards: leaking fuel, flames, smoke (Wounds). */
'use strict';
const HIDE = [2, -1], ALL = [-1, 2];
const Debris = {
  list: [], MAX: 34, cache: new WeakMap(),
  // the triangles of a mesh that belong to these parts
  only(g, zones) {
    const key = zones.join(); let m = this.cache.get(g); if (!m) this.cache.set(g, m = {}); if (m[key]) return m[key]; const A = g.attributes.aM.array, I = g.index.array, out = []; for (let i = 0; i < I.length; i += 3) if (zones.includes(A[I[i] * 4 + 2])) out.push(I[i], I[i + 1], I[i + 2]);
    const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); q.boundingSphere = new THREE.Sphere(v3(), 40); return m[key] = q;
  },
  /* view: the jet it comes from. parts: { part: [from, to] }. o: pos, q, vel of the jet, w (its spin), kick (m/s away from the middle), burn (seconds on fire), hot */
  add(view, parts, o) {
    if (this.list.length >= this.MAX) this.end(this.list[0]); const zones = Object.keys(parts).map(Number), S = SPOTS[view.id], c = v3(); let n = 0; for (const s of S) { const r = parts[s.zone]; if (r && s.u >= r[0] - 0.02 && s.u <= r[1] + 0.02) { c.x += s.x; c.y += s.y; c.z += s.z; n++; } } if (!n) return null; c.multiplyScalar(1 / n);
    const u = Object.assign({}, view.u), R = wholeParts(); R.forEach((v, z) => { const r = parts[z] || HIDE, jag = view.jag(z); v.set(r[0], r[1], r[0] > -0.5 || r[1] < 1.5 ? (o.hot === undefined ? 1 : o.hot) : 0, jag); });
    for (const [k, v] of Object.entries({ uPart: R, uBurn: 0, uPow: 0, uShOn: 0, uCabin: 0, uHurt: o.char ? 1 : 0, uWarn: 0, uRot: new THREE.Matrix3(), uLit: view.u.uLit.value, uDetail: 1, uSeed: view.u.uSeed.value, uDmg: view.u.uDmg.value, uWorn: view.u.uWorn.value })) u[k] = { value: v };
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: PLANE_VERT, fragmentShader: PLANE_FRAG, side: THREE.DoubleSide }), G = new THREE.Group(), K = new THREE.Group(), L = view.model.lods[o.pos.distanceTo(camera.position) < 900 ? 0 : 1]; G.add(K); K.position.copy(c).negate();
    for (const [name, q] of Object.entries(L)) { if (name === 'glass') { if (parts[0] && parts[0][0] < 0) { const m = new THREE.Mesh(q.g, view.glass); m.renderOrder = 60; K.add(m); } continue; } const g = this.only(q.g, zones); if (!g.index.count) continue; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 20; const src = view.lods[0].parts[name]; if (src && view.lod === 0) { m.matrixAutoUpdate = false; m.matrix.copy(src.m.matrix); } K.add(m); }
    const r = Math.random, off = c.clone().applyQuaternion(o.q), dir = off.clone().normalize(), t = view.u.uDmg.value; if (t.users) t.users++;
    const p = { G, mat, u, view, tex: t, pos: o.pos.clone().add(off), q: o.q.clone(), vel: o.vel.clone().addScaledVector(dir, (o.kick || 0) * (0.6 + r() * 0.8)), ax: v3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), spin: o.spin || 3 + r() * 5, t: 0, life: 16, burn: o.burn || 0, big: zones.includes(0) || zones.length > 1, lift: v3(r() - 0.5, r() - 0.5, r() - 0.5), size: Math.max(1, n / 14), drag: o.drag || 0.32, ease: o.ease === undefined ? 1 : o.ease, tr: null, fire: 0, tip: c };
    if (o.w) { p.vel.add(_a.copy(o.w).applyQuaternion(o.q).cross(off)); const l = o.w.length(); if (l > 1.5) { p.ax.copy(o.w).normalize(); p.spin = l; } } p.tr = FX.trail(p.burn ? 'burn' : 'bit'); scene.add(G); this.list.push(p); return p;
  },
  end(p) { const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); scene.remove(p.G); p.mat.dispose(); if (p.tr) p.tr.on = false; if (p.tex.users) p.view.letGo(p.tex); },
  clear() { while (this.list.length) this.end(this.list[0]); },
  update(dt, W, cam) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.t += dt; const V = p.vel.length(); p.vel.multiplyScalar(Math.exp(-p.drag * (1 + V * 0.004) * lerp(p.ease, 1, ss(0.1, 1.1, p.t)) * dt)); p.vel.y -= G0 * dt;
      // a flat piece falls like a leaf: it slides off to one side, then the other
      p.vel.addScaledVector(_a.copy(p.lift).applyQuaternion(p.q), V * 0.32 * dt); p.pos.addScaledVector(p.vel, dt); _dq.setFromAxisAngle(p.ax, p.spin * dt); p.q.multiply(_dq).normalize(); p.spin *= Math.exp(-0.05 * dt);
      const gy = W ? W.ground(p.pos.x, p.pos.z) : -1e9; if (p.pos.y < gy + 0.5) { p.pos.y = gy; if (p.pos.distanceToSquared(cam) < 3e7) { FX.ground(p.pos, gy < 0.01, p.big ? 2.2 : 1.1); if (p.burn && gy > 0.01) FX.boom(p.pos, null, p.big ? 0.8 : 0.4); } this.end(p); continue; } if (p.t > p.life) { this.end(p); continue; }
      const d = p.pos.distanceTo(cam), k = bigger(d); p.G.position.copy(p.pos); p.G.quaternion.copy(p.q); p.G.scale.setScalar(k); for (const q of p.u.uPart.value) if (q.z > 0) q.z = Math.max(0, q.z - dt * 0.2); p.u.uRot.value.setFromMatrix4(_m4.makeRotationFromQuaternion(p.q)); p.u.uLit.value = damp(p.u.uLit.value, p.view.u.uLit.value, 1, dt);
      if (p.tr) p.tr.add(p.pos, p.burn > p.t ? 1 : 0.55 * Math.max(0, 1 - (p.t - p.burn) / 5)); if (p.burn > p.t && d < 2600) { p.fire += dt * 46; while (p.fire > 1) { p.fire--; FX.flame(p.pos, p.vel, p.big ? 1.5 : 1, k); } }
    }
  },

  // ---- the ways a jet comes apart ----
  // a part came off a jet that is still there: it goes its own way
  tore(view, z, u, from, p) { const s = z & 1 ? 1 : -1, wing = z < 3; this.add(view, { [z]: [u, from >= 0.99 ? 2 : from] }, { pos: p.pos, q: p.q, vel: p.vel.clone().multiplyScalar(0.96).addScaledVector(p.r, z > 4 ? 0 : s * (6 + Math.random() * 9)).addScaledVector(p.u, (p.gs < 0 ? -1 : 1) * (3 + Math.random() * 11)), w: v3(p.w.x, p.w.y, p.w.z + s * (wing ? 3 + Math.random() * 5 : 6)), kick: 5, ease: 0.25, burn: wing ? 3 + Math.random() * 4 : 0 }); },
  // the back half breaks off with whatever is on it
  halved(view, u, e) { const C = e.p.dmg.cut, R = { 0: [u, 2] }; for (const z of [3, 4, 5, 6]) if (HAS[view.id][z]) R[z] = [-1, C[z] > 0.99 ? 2 : C[z]]; this.add(view, R, { pos: e.pos, q: e.q || e.p.q, vel: e.vel.clone().multiplyScalar(0.8), w: v3(4 + Math.random() * 3, Math.random() * 2, Math.random() * 3), kick: 9, burn: 7, char: false }); },
  // everything at once: nose, middle, tail, and the wings on their own
  shattered(view, e) {
    const C = e.p.dmg.cut, H = HAS[view.id], end = z => C[z] > 0.99 ? 2 : C[z], o = (k, burn, q = {}) => ({ pos: e.pos, q: e.q || e.p.q, vel: e.vel.clone().multiplyScalar(0.72 + Math.random() * 0.2), kick: k, burn, ...q }), body = view.u.uPart.value[0].y, a = 0.34 + Math.random() * 0.08, b = 0.60 + Math.random() * 0.08, nose = { 0: [-1, a] }, mid = { 0: [a, Math.min(b, body)] }, tail = { 0: [b, 2] };
    for (const z of [7, 8]) if (H[z]) nose[z] = [-1, end(z)]; for (const z of [3, 4, 5, 6]) if (H[z]) tail[z] = [-1, end(z)]; const whole = Math.random() < 0.5 ? 1 : 2; mid[whole] = [-1, end(whole)]; this.add(view, nose, o(22, 2)); this.add(view, mid, o(8, 9)); if (body > 1) this.add(view, tail, o(24, 6)); const w = 3 - whole; if (C[w] > 0.3) { const k = 0.12 + Math.random() * 0.15; this.add(view, { [w]: [k, end(w)] }, o(34, 6)); }
  }
};

/* What happens at a place that was hit, on the jet itself: fuel streams out of a wing, a bad hit burns, an engine smokes. */
class Wounds {
  constructor(view) { this.v = view; this.L = []; }
  clear() { for (const w of this.L) if (w.tr) w.tr.on = false; this.L.length = 0; }
  // kind: fuel, smoke or fire
  open(kind, x, y, z, zone, u, life = 1e9) { let w = this.L.find(q => q.zone === zone && (q.kind === kind || kind === 'fuel')); if (w) { w.life = Math.max(w.life, w.t + Math.min(life, 30)); return w; } if (this.L.length > 4) { const o = this.L.shift(); if (o.tr) o.tr.on = false; } this.L.push(w = { kind, at: [x, y, z], zone, u, t: 0, life, tr: null, n: 0 }); return w; }
  // the piece with this wound on it has gone
  cut(zone, u) { for (const w of this.L) if (w.zone === zone && w.u > u) w.life = 0; }
  update(p, dt, dist, scale) {
    for (let i = this.L.length - 1; i >= 0; i--) {
      const w = this.L[i]; w.t += dt; if (w.t > w.life || p.gone) { if (w.tr) w.tr.on = false; this.L.splice(i, 1); continue; } const at = this.v.fx.at(v3(), w.at), fade = Math.min(1, (w.life - w.t) / 2), kind = w.kind === 'fire' ? 'burn' : w.kind; if (!w.tr) w.tr = FX.trail(kind);
      w.tr.add(at, fade * (w.kind === 'fuel' ? 0.8 : 1)); if (w.kind === 'fire' && dist < 3000) { w.n += dt * 52 * fade; while (w.n > 1) { w.n--; FX.flame(at, p.vel, 1, scale); } }
    }
  }
}
