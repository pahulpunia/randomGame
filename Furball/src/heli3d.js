/* The helicopters on screen: a jet's view (planes.js: paint, holes, pieces that come off) with what turns added: the gun under the nose and the two
   rotors. Slow, a rotor is blades; at full speed it is what a camera makes of them, a see-through disc with soft streaks (drawn with the effects,
   after the clouds). Also its shadow on the battlefield, and the dust it blows up close to the ground. */
'use strict';
/* n blades and what holds them, lying flat round 0. c: how wide a blade is. Points forwards at -z like everything else.
   hub: only the middle (the arms, what turns the blades round their long axis, the cap), which stays in the picture when the blades have become a disc */
function bladesOf(R, small, hub) {
  const P = [], N = [], A = [], quad = (a, b, c, d, m, from) => { const n = v3().subVectors(b, a).cross(v3().subVectors(d, a)).normalize(); if (from && n.dot(v3().addVectors(a, c).multiplyScalar(0.5).sub(from)) < 0) { [b, d] = [d, b]; n.negate(); } /* (away from there) */ for (const q of [a, b, c, a, c, d]) { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); A.push(m, 225, 0, 90); } };
  const box = (T, x0, x1, y0, y1, z0, z1, m) => { const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map(v => T(v3(...v))); for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]) quad(V[a], V[b], V[c], V[d], m); };
  for (let i = 0; i < R.n; i++) {
    const a = i / R.n * TAU, ca = Math.cos(a), sa = Math.sin(a), T = v => v3(v.x * ca + v.z * sa, v.y, -v.x * sa + v.z * ca), r0 = small ? 0.12 : 0.95, seg = small ? 2 : 7;
    // an arm, a hinge, then the blade: thin at the back, twisted a little, drooping towards the tip, its end swept back and marked
    if (hub) {
      if (small) { box(T, 0.06, 0.20, -0.022, 0.022, -0.03, 0.03, 2); continue; }
      const bar = (p, q, r, m) => { const d = v3().subVectors(q, p).normalize(), u = v3(0, 1, 0).cross(d); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const w = v3().crossVectors(d, u), at = (c, t) => T(c.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r)); for (let k = 0; k < 6; k++) { const t = k / 6 * TAU, e = (k + 1) / 6 * TAU; quad(at(p, t), at(p, e), at(q, e), at(q, t), m, T(v3().addVectors(p, q).multiplyScalar(0.5))); } };
      // a forked arm, the pin the blade flaps on, the grip with its two plates and four bolts, a rubber block, a damper beside it, and the rod from below that sets the angle
      box(T, 0.14, 0.50, 0.030, 0.062, -0.085, 0.085, 2); box(T, 0.14, 0.50, -0.062, -0.030, -0.085, 0.085, 2); bar(v3(0.42, -0.085, 0), v3(0.42, 0.085, 0), 0.040, 17); box(T, 0.34, 0.70, -0.030, 0.030, -0.052, 0.052, 2); box(T, 0.62, 1.12, 0.026, 0.046, -0.075, 0.095, 2); box(T, 0.62, 1.12, -0.046, -0.026, -0.075, 0.095, 2); box(T, 0.66, 1.10, -0.026, 0.026, -0.060, 0.085, 3);
      for (const x of [0.80, 0.98]) for (const z of [-0.035, 0.055]) bar(v3(x, -0.060, z), v3(x, 0.060, z), 0.016, 17); bar(v3(0.26, 0.012, 0.15), v3(0.60, 0.012, 0.15), 0.034, 2); bar(v3(0.60, 0.012, 0.15), v3(0.80, 0.012, 0.13), 0.013, 17); box(T, 0.44, 0.54, -0.022, 0.022, -0.20, -0.05, 2); bar(v3(0.27, -0.30, -0.17), v3(0.49, -0.01, -0.18), 0.014, 17); continue;
    }
    const ring = k => { const x = lerp(r0, R.r, k), w = R.c * (k > 0.93 ? lerp(1, 0.62, (k - 0.93) / 0.07) : 1), tw = lerp(0.14, 0.02, k), y = small ? 0 : -0.10 * k * k + 0.05 * k, back = k > 0.93 ? (k - 0.93) * R.r * 0.45 : 0; return [[-0.28, 0], [0.02, 0.055], [0.72, 0], [0.02, -0.04]].map(([z, h]) => v3(x, y + h * w - (z * w) * tw, z * w + back)); };
    for (let s = 0; s < seg; s++) { const k0 = s / seg, k1 = (s + 1) / seg, A0 = ring(k0), A1 = ring(k1), m = !small && s === seg - 1 ? 17 : 3; for (let j = 0; j < 4; j++) { const q = (j + 1) % 4; quad(T(A0[j]), T(A1[j]), T(A1[q]), T(A0[q]), m); } }
    { const E = ring(1); quad(T(E[0]), T(E[1]), T(E[2]), T(E[3]), 3); }
  }
  if (!hub) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new THREE.BufferAttribute(Uint8Array.from(A), 4)); g.computeBoundingSphere(); return g; }
  const wheel = (y0, y1, r0, r1, m) => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU, p = (t, y, r) => v3(Math.cos(t) * r, y, Math.sin(t) * r), mid = v3(0, (y0 + y1) / 2, 0); quad(p(a, y0, r0), p(a, y1, r1), p(b, y1, r1), p(b, y0, r0), m, mid); quad(p(a, y1, r1), p(a, y1, 0.001), p(b, y1, 0.001), p(b, y1, r1), m, mid); quad(p(a, y0, 0.001), p(a, y0, r0), p(b, y0, r0), p(b, y0, 0.001), m, mid); } };
  if (!small) { wheel(-0.33, -0.285, 0.29, 0.29, 17); wheel(0.088, 0.12, 0.19, 0.17, 2); wheel(0.12, 0.19, 0.11, 0.07, 17); }      // (the turning half of the swashplate, a lid, a cap)
  const h = small ? 0.05 : 0.09, r = small ? 0.11 : 0.24; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, p = (t, y, k = 1) => v3(Math.cos(t) * r * k, y, Math.sin(t) * r * k); quad(p(a, -h), p(a, h), p(b, h), p(b, -h), 5); quad(p(a, h), p(a, h * 1.8, 0.3), p(b, h * 1.8, 0.3), p(b, h), 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new THREE.BufferAttribute(Uint8Array.from(A), 4)); g.computeBoundingSphere(); return g;
}
/* The disc. uTurn: where the first blade is, uSmear: how far one goes while the shutter is open, uN blades, uC their width as a share of the radius */
const DISC_VERT = `out vec2 vP; out vec3 vW; out float vZ; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 q = viewMatrix * w; vZ = -q.z; gl_Position = projectionMatrix * q; }`;
const DISC_FRAG = `in vec2 vP; in vec3 vW; in float vZ; uniform float uTurn, uSmear, uN, uC, uLitK, uFade, uTip; void main() { float r = length(vP); if (r > 1. || r < .05) discard; float seg = 6.28318 / uN, a = atan(-vP.y, vP.x), q = mod(uTurn - a, seg), w = uC / max(r, .12), sm = max(uSmear, .001), in_ = smoothstep(0., .25 * w + .02, q) * smoothstep(sm + w, sm + w * .55, q), cov = min(1., w / (sm + w)); float al = in_ * cov * smoothstep(1., .985, r) * smoothstep(.05, .16, r);
  vec3 rel = vW - uCam, V = -normalize(rel); vec3 col = vec3(.028) * (uSunE * uLitK * .55 + uAmb); float tip = smoothstep(.945, .952, r) * smoothstep(.985, .978, r) * uTip; col = mix(col, vec3(.62, .46, .05) * (uSunE * uLitK * .6 + uAmb), tip * .8);
  // seen nearly edge-on, one looks along the blades through much more of them
  al = min(.93, al * uFade / max(.30, abs(V.y) * .8 + .22)); al *= veil(vZ, .5); if (al < .004) discard; o = vec4(withAir(col, rel) * al, al); }`;
const discGeo = () => { if (discGeo.g) return discGeo.g; const g = new THREE.CircleGeometry(1, 48); g.rotateX(-Math.PI / 2); return discGeo.g = g; };

class HeliView extends PlaneView {
  constructor(model, paint, no = 0) {
    super(model, paint, no); this.u.uFuture.value = -99; const T = this.T = SPECS[model.id], I = model.info, B = this.blades = {}; this.turn = 0; this.rate = T.rotor.rpm / 60 * TAU; this.wash = 0; if (!model.rotor) { model.rotor = bladesOf(T.rotor); model.tail = bladesOf(T.tail, true); model.hub = bladesOf(T.rotor, false, true); model.tailHub = bladesOf(T.tail, true, true); }
    for (const [k, R, g, hub] of [['main', T.rotor, model.rotor, model.hub], ['tail', T.tail, model.tail, model.tailHub]]) {
      const m = new THREE.Mesh(g, this.mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 20; m.layers.enable(3); this.group.add(m); const h = new THREE.Mesh(hub, this.mat); h.matrixAutoUpdate = false; h.frustumCulled = false; h.renderOrder = 20; h.layers.enable(3); this.group.add(h);
      const d = new THREE.Mesh(discGeo(), fxMat(DISC_VERT, DISC_FRAG, { uniforms: { uTurn: { value: 0 }, uSmear: { value: 0.5 }, uN: { value: R.n }, uC: { value: R.c / R.r }, uLitK: { value: 1 }, uFade: { value: 1 }, uTip: { value: k === 'main' ? 1 : 0.5 } } })); d.matrixAutoUpdate = false; d.frustumCulled = false; d.renderOrder = 3; fxScene.add(d); B[k] = { m, d, h, R };
    }
    // its shadow: the simplest body there is, and the blades
    this.cast = new THREE.Group(); const c = new THREE.Mesh(model.lods[2].body.g, tankShade()), r = this.castR = new THREE.Mesh(model.rotor, tankShade()); for (const m of [c, r]) { m.frustumCulled = false; this.cast.add(m); } r.matrixAutoUpdate = false; Field3D.scene.add(this.cast);
  }
  clean() { super.clean(); this.tailOff = false; }
  // everything behind u is gone: the fin, and with it the small rotor
  cutAt(z, u, hot = 1) { super.cutAt(z, u, hot); if (z === 5) this.tailOff = u < 0.78; }
  update(p, dt, dist, scale = 1) {
    this.hl = p.hl; super.update(p, dt, dist, scale); const G = this.group, C = this.cast; C.visible = !p.gone; if (this.hide) G.visible = false; for (const k in this.blades) { const B = this.blades[k]; B.m.visible = B.d.visible = B.h.visible = false; } if (p.gone) return; C.position.copy(p.pos); C.quaternion.copy(p.q); C.scale.setScalar(scale);
    // how fast it really turns, from how far it has turned
    const turn = p.hl.turn; if (dt > 0) { this.rate = damp(this.rate, clamp((turn - this.turn) / dt, 0, 60), 6, dt); this.turn = turn; } const T = this.T, w = this.rate, fast = ss(7, 16, w), lit = this.u.uLit.value, near = dist / scale < 900; G.updateMatrixWorld();
    for (const k in this.blades) {
      const B = this.blades[k], R = B.R, tail = k === 'tail'; if (tail && (this.tailOff || !near)) continue; const a = tail ? turn * R.rpm / T.rotor.rpm : turn, sm = Math.min(TAU / R.n * 0.96, w * (tail ? R.rpm / T.rotor.rpm : 1) * clamp(dt || 1 / 60, 1 / 90, 1 / 24));
      // the disc leans a little ahead of the body when it is told to lean
      if (tail) _hm.makeRotationZ(-Math.PI / 2).setPosition(R.x, R.y, R.z); else _hm.makeRotationFromEuler(_eu.set(clamp(p.w.x * 0.05, -0.07, 0.07) - 0.02, 0, clamp(p.w.z * 0.05, -0.07, 0.07))).setPosition(0, R.y, R.z);
      B.h.visible = dist / scale < 260; if (B.h.visible) { B.h.matrix.copy(_hm).multiply(_hn.makeRotationY(a)); B.h.matrixWorldNeedsUpdate = true; } B.m.visible = fast < 0.98 && near; if (B.m.visible) { B.m.matrix.copy(_hm).multiply(_hn.makeRotationY(a)); B.m.matrixWorldNeedsUpdate = true; } if (!tail) { this.castR.matrix.copy(_hm).multiply(_hn.makeRotationY(a)); this.castR.matrixWorldNeedsUpdate = true; }
      if (fast > 0.02 && !this.hide) { B.d.visible = true; B.d.matrix.copy(G.matrixWorld).multiply(_hm).multiply(_hn.makeScale(R.r, R.r, R.r)); B.d.matrixWorldNeedsUpdate = true; const U_ = B.d.material.uniforms; U_.uTurn.value = a % TAU; U_.uSmear.value = sm; U_.uLitK.value = lit; U_.uFade.value = fast * (dist > 700 ? 1.5 : 1); }
    }
    if (dt > 0 && p.alive && Field3D.on) this.blow(p, dt, dist);
  }
  // the gun goes where it is pointed
  pose(s) {
    super.pose(s); const P = this.lods[0].parts, h = this.hl; if (!h || !P.chin || !P.barrel) return; const c = P.chin.pivot, b = P.barrel.pivot; _hm.makeRotationY(h.gy); _g1.copy(c).applyMatrix4(_hm); _hm.setPosition(c.x - _g1.x, c.y - _g1.y, c.z - _g1.z); P.chin.m.matrix.copy(_hm); _hn.makeRotationX(h.gp); _g1.copy(b).applyMatrix4(_hn); _hn.setPosition(b.x - _g1.x, b.y - _g1.y, b.z - _g1.z); P.barrel.m.matrix.multiplyMatrices(_hm, _hn); P.chin.m.matrixWorldNeedsUpdate = P.barrel.m.matrixWorldNeedsUpdate = true;
  }
  // the wind from the rotor on the ground: dust that runs outwards in a ring
  blow(p, dt, dist) {
    const R = this.T.rotor.r, low = 1 - ss(R * 1.1, R * 3.4, p.agl); if (low <= 0.02 || dist > 900 || this.rate < 14) return; const L = FX.level * (dist > 300 ? 0.5 : 1); this.wash += dt * (8 + 26 * low) * L * (0.6 + 0.5 * p.hl.load); while (this.wash > 1) { this.wash--; const a = Math.random() * TAU, d = R * (0.55 + Math.random() * 0.75) + p.agl * 0.25, x = p.pos.x + Math.sin(a) * d - p.vel.x * p.agl * 0.02, z = p.pos.z + Math.cos(a) * d - p.vel.z * p.agl * 0.02, S = Dirt.at(x, z), v = 9 + 7 * low; if (S.k < 0.05) continue; Dirt.puff(x, groundAt(x, z) + 0.35, z, { vx: Math.sin(a) * v, vy: 0.5 + Math.random() * 1.6, vz: Math.cos(a) * v, drag: 1.7, r: 0.7 + Math.random() * 0.6, grow: 2.6, life: 1.1 + Math.random() * 1.2, c: S.c, a: (0.10 + 0.26 * low) * Math.min(1.2, 0.35 + S.k) }); }
  }
  dispose() { super.dispose(); Field3D.scene.remove(this.cast); for (const k in this.blades) { fxScene.remove(this.blades[k].d); this.blades[k].d.material.dispose(); } }
}
const _hm = new THREE.Matrix4(), _hn = new THREE.Matrix4();
