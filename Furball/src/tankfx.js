/* What tanks do to the air and the ground round them: dust and mud off the tracks, exhaust, the blast at the muzzle, shells hitting earth, armour and
   houses, fires, smoke screens, the marks tracks leave, and the burnt-out hulls that stay behind. Uses the puffs, sparks and flashes of fx.js. */
'use strict';
// what flies up: by kind of map, off the road and on bare earth: colour, how much
const SOIL = [[[0.23, 0.19, 0.12], 0.30, [0.36, 0.28, 0.19], 0.85], [[0.86, 0.89, 0.94], 0.85, [0.60, 0.60, 0.60], 0.7], [[0.58, 0.43, 0.28], 1, [0.52, 0.39, 0.26], 1]];
const Dirt = {
  kind: 0, j(k) { return (Math.random() - 0.5) * 2 * k; },
  // colour of the ground here and how dusty it is
  at(x, z) { const S = SOIL[this.kind], F = FIELD, i = Math.floor((x - F.X0) / F.C), j = Math.floor((z - F.Z0) / F.C); let bare = 0; if (Field3D.on && i >= 0 && j >= 0 && i < F.N && j < F.N) { const o = (j * F.N + i) * 4; bare = Math.max(F.M[o] / 255, F.M[o + 3] / 255 * 0.6); } return bare > 0.35 ? { c: S[2], k: S[3] } : { c: S[0], k: S[1] }; },
  puff(x, y, z, o) { FX.puff(Object.assign({ x, y, z, kind: PF.dust, drag: 1.3 }, o)); },
  // a tank gun goes off: fire and smoke ahead and to the sides, and whatever lies loose under the barrel jumps up. near: you are looking past it through the sight, so it clears sooner
  muzzle(pos, dir, cal, near, brake) {
    const k = cal / 120, quick = near ? 0.42 : 1, thin = near ? 0.6 : 1, s = _a.set(-dir.z, 0, dir.x).normalize().clone(), v = dir.clone().multiplyScalar(20); FX.flash(pos, 11 * k, [26, 13, 4.6], 0.10); FX.flash(pos, 3.4 * k, [190, 126, 66], 0.07);
    for (let i = 0; i < 3; i++) { const q = 0.6 + i * 1.5; FX.puff({ x: pos.x + dir.x * q, y: pos.y + dir.y * q, z: pos.z + dir.z * q, vx: v.x * (1.6 - i * 0.3), vy: v.y, vz: v.z * (1.6 - i * 0.3), drag: 7, r: (0.9 + i * 0.35) * k, grow: 7, life: 0.24 + i * 0.05, kind: i & 1, from: 0.02, to: 0.30, c: 0.12, heat: 1.2, spin: this.j(2) }); }
    for (let i = 0; i < 6 * FX.level; i++) { const q = 1 + Math.random() * 5; this.puff(pos.x + dir.x * q, pos.y + dir.y * q, pos.z + dir.z * q, { vx: dir.x * 13 + this.j(1.4), vy: dir.y * 10 + 0.8, vz: dir.z * 13 + this.j(1.4), drag: 3.2, r: 0.9 * k + Math.random(), grow: 2.6, life: (1.2 + Math.random() * 1.2) * quick, c: 0.62, a: 0.34 * thin }); }
    if (brake) for (const e of [1, -1]) for (let i = 0; i < 3; i++) this.puff(pos.x, pos.y, pos.z, { vx: s.x * e * (16 + i * 7), vy: 0.6, vz: s.z * e * (16 + i * 7), drag: 5, r: 0.7, grow: 3.4, life: 0.8 + i * 0.2, c: 0.7, a: 0.4 });
    FX.burst(pos, dir.clone().multiplyScalar(90), 9, 26, 0.3, [30, 15, 5], 0.05); const g = groundAt(pos.x, pos.z); if (pos.y - g < 4.2) { const S = this.at(pos.x, pos.z), n = Math.round(15 * S.k * FX.level * thin) + 2; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = 1.4 + Math.random() * 2.6; this.puff(pos.x + Math.cos(a) * q, g + 0.35, pos.z + Math.sin(a) * q, { vx: Math.cos(a) * (6 + Math.random() * 6) + dir.x * 3, vy: 0.7 + Math.random() * 1.2, vz: Math.sin(a) * (6 + Math.random() * 6) + dir.z * 3, drag: 2.3, r: 0.9 + Math.random() * 0.8, grow: 1.7, life: (1.6 + Math.random() * 1.6) * quick, c: S.c, a: 0.42 * thin }); } }
  },
  // earth thrown up: n puffs in a column that leans the way the shell was going, clods, and a low cloud
  earth(pos, size, dir) {
    const S = this.at(pos.x, pos.z), c = S.c, dark = c.map(v => v * 0.55), dx = dir ? dir.x : 0, dz = dir ? dir.z : 0, L = FX.level; for (let i = 0; i < 7 * size * L + 2; i++) { const u = Math.random(); this.puff(pos.x + this.j(0.5 * size), pos.y + 0.3 + u * size, pos.z + this.j(0.5 * size), { vx: dx * 5 * size + this.j(3.2 * size), vy: (7 + 12 * u) * Math.sqrt(size), vz: dz * 5 * size + this.j(3.2 * size), drag: 1.9, r: (0.5 + 0.8 * Math.random()) * size, grow: 2.2 * size, life: 0.9 + Math.random() * 1.1, c: i % 3 ? dark : c, a: 0.85, spin: this.j(1) }); }
    for (let i = 0; i < 5 * size * L; i++) { const a = Math.random() * TAU; this.puff(pos.x, pos.y + 0.4, pos.z, { vx: Math.cos(a) * 7 * size, vy: 0.8, vz: Math.sin(a) * 7 * size, drag: 2.4, r: 0.9 * size, grow: 2 * size, life: 1.6 + Math.random() * 1.4, c, a: 0.34 }); }
    for (let i = 0; i < 10 * size * L; i++) FX.spark(_b.copy(pos).setY(pos.y + 0.2), _a.set(this.j(9 * size) + dx * 6, (8 + Math.random() * 14) * Math.sqrt(size), this.j(9 * size) + dz * 6), 0.7 + Math.random() * 0.8, c.map(v => v * 0.9), 0.05 + Math.random() * 0.06, 0.012);
  },
  // high explosive
  blast(pos, size) { FX.flash(pos, 20 * size, [22, 11, 4], 0.12); FX.flash(pos, 6 * size, [190, 130, 70], 0.06); for (let i = 0; i < 4; i++) FX.puff({ x: pos.x + this.j(1.4 * size), y: pos.y + 1 + this.j(0.8), z: pos.z + this.j(1.4 * size), vx: this.j(5), vy: 5 + Math.random() * 6, vz: this.j(5), drag: 2.4, r: (2.2 + Math.random() * 1.6) * size, grow: 3.4 * size, life: 1.1 + Math.random() * 0.8, kind: i & 1, c: 0.10, heat: 1.1, spin: this.j(0.6) }); FX.burst(pos, null, 26 * size, 62, 0.7, [30, 15, 5], 0.07); if (size > 0.7) Haze.ring(pos, size * 0.7); this.earth(pos, 1.5 * size); for (let i = 0; i < 4 * FX.level; i++) this.puff(pos.x + this.j(2), pos.y + 2, pos.z + this.j(2), { vx: this.j(2), vy: 3.4 + Math.random() * 2, vz: this.j(2), drag: 0.9, r: 2.4 * size, grow: 2.2, life: 4 + Math.random() * 3, c: 0.10, a: 0.5, kind: PF.puff }); },
  /* A bomb (k: 1 is a big one): a flash that everybody sees, a ball of fire, a wall of dust that runs away over the ground, and earth and smoke that stand there
     like a tree for a while. What it leaves is a burnt hole (Burns) */
  bomb(pos, k) {
    const S = this.at(pos.x, pos.z), c = S.c, dark = c.map(v => v * 0.38), L = FX.level, R = Math.random, near = clamp(1.25 - pos.distanceTo(camera.position) / 5200, 0.35, 1), q = Math.sqrt(k); Burns.add(pos.x, pos.z, 11 * k);
    FX.flash(pos, 150 * k, [22, 12, 5], 0.20); FX.flash(_a.copy(pos).setY(pos.y + 3 * k), 34 * k, [300, 215, 124], 0.12); Haze.ring(pos, 1.5 * k);
    for (let i = 0; i < 8; i++) FX.puff({ x: pos.x + this.j(5 * k), y: pos.y + (1 + R() * 6) * k, z: pos.z + this.j(5 * k), vx: this.j(15), vy: 9 + R() * 17, vz: this.j(15), drag: 2.5, r: (5.5 + R() * 4.5) * k, grow: 9 * k, life: 1.2 + R() * 1.1, kind: i & 1, c: 0.09, heat: 1.45, spin: this.j(0.5) });
    // earth in thick jets, the steep ones highest
    for (let i = 0; i < 24 * L * near; i++) { const a = R() * TAU, out = i % 4 ? R() * 0.26 : 0.4 + R() * 0.5, v = (22 + 38 * R()) * q * (1 - out * 0.45); this.puff(pos.x + Math.cos(a) * 2 * k, pos.y + 1, pos.z + Math.sin(a) * 2 * k, { vx: Math.cos(a) * out * v, vy: v, vz: Math.sin(a) * out * v, drag: 1.15, r: (2.2 + 2.4 * R()) * k, grow: 5.4 * k, life: 2.8 + R() * 3.4, c: i % 3 ? dark : c, a: 0.92, spin: this.j(0.5) }); }
    // the wall of dust
    for (let i = 0, n = Math.round(22 * L * near); i < n; i++) { const a = (i + R()) / n * TAU, v = 40 + R() * 26; this.puff(pos.x + Math.cos(a) * 5 * k, pos.y + 1.2, pos.z + Math.sin(a) * 5 * k, { vx: Math.cos(a) * v * q, vy: 1.5 + R() * 2.5, vz: Math.sin(a) * v * q, drag: 1.55, r: 3 * k, grow: 4.4 * k, life: 2.4 + R() * 2.4, c, a: 0.5, spin: this.j(0.6) }); }
    // the smoke that stays
    for (let i = 0; i < 9 * L * near; i++) this.puff(pos.x + this.j(5 * k), pos.y + (5 + R() * 26) * k, pos.z + this.j(5 * k), { vx: 1.6 + this.j(1.4), vy: 2.2 + R() * 3, vz: this.j(1.4), drag: 0.35, r: (6 + R() * 4) * k, grow: 2.3, life: 6.5 + R() * 5.5, c: 0.13, a: 0.46, kind: PF.puff, spin: this.j(0.14) });
    // lumps with smoke behind them, clods, sparks
    for (let i = 0; i < 7 * L; i++) FX.bits.push({ p: pos.clone().setY(pos.y + 1.5), v: v3(this.j(1), 0.9 + R() * 1.3, this.j(1)).multiplyScalar(17 + R() * 17), q: new Q4().random(), w: v3(this.j(1), this.j(1), this.j(1)).normalize(), s: 4 + R() * 9, k: 0.16 + R() * 0.32, t: 0, life: 3.4 + R() * 2, tr: i < 5 ? FX.trail('bit') : null });
    for (let i = 0; i < 42 * L; i++) FX.spark(_b.copy(pos).setY(pos.y + 0.6), _a.set(this.j(30), 14 + R() * 34, this.j(30)), 1.1 + R() * 1.6, dark, 0.09 + R() * 0.12, 0.012); FX.burst(pos, null, 70 * k, 105, 1, [32, 16, 5], 0.1);
  },
  // steel on steel
  spang(pos, out, big, through) {
    FX.flash(pos, big ? 3.4 : 1.1, through ? [70, 40, 16] : [46, 36, 22], 0.07); const v = out.clone().multiplyScalar(through ? 14 : 42); FX.burst(pos, v, big ? 16 : 3, big ? 30 : 14, big ? 0.55 : 0.25, [44, 26, 10], big ? 0.055 : 0.035); for (let i = 0; i < (big ? 14 : 2); i++) FX.spark(pos, _a.copy(out).multiplyScalar(20 + Math.random() * 46).add(_b.set(this.j(11), this.j(11), this.j(11))), 0.3 + Math.random() * 0.4, [60, 34, 12], 0.035, 0.03);
    if (big) for (let i = 0; i < (through ? 7 : 4); i++) this.puff(pos.x, pos.y, pos.z, { vx: out.x * 4 + this.j(2), vy: out.y * 4 + 1 + Math.random(), vz: out.z * 4 + this.j(2), drag: 2.2, r: 0.5, grow: 1.9, life: 0.8 + Math.random(), c: through ? 0.14 : 0.5, a: through ? 0.7 : 0.4 });
  },
  // bricks, plaster, and the dust of a house coming down
  rubble(o) { const c = this.kind === 2 ? [0.60, 0.46, 0.32] : [0.55, 0.50, 0.45], n = Math.round(o.hx * o.hz * 0.45 * FX.level) + 8; for (let i = 0; i < n; i++) { const x = o.x + this.j(o.hx), z = o.z + this.j(o.hz); this.puff(x, o.y + Math.random() * (o.h0 || 5), z, { vx: this.j(5), vy: Math.random() * 3, vz: this.j(5), drag: 1.1, r: 2 + Math.random() * 2, grow: 2.1, life: 3.5 + Math.random() * 4, c, a: 0.8 }); } for (let i = 0; i < 30 * FX.level; i++) FX.spark(_b.set(o.x + this.j(o.hx), o.y + Math.random() * 5, o.z + this.j(o.hz)), _a.set(this.j(9), 3 + Math.random() * 9, this.j(9)), 1 + Math.random(), [0.5, 0.34, 0.25], 0.09, 0.01); },
  chips(x, y, z, c, n = 6) { for (let i = 0; i < n; i++) { this.puff(x + this.j(0.8), y, z + this.j(0.8), { vx: this.j(3), vy: 1.5 + Math.random() * 2, vz: this.j(3), drag: 2, r: 0.6, grow: 1.4, life: 0.8 + Math.random() * 0.8, c, a: 0.6 }); FX.spark(_b.set(x, y, z), _a.set(this.j(6), 3 + Math.random() * 5, this.j(6)), 0.8, c, 0.06, 0.012); } },
  // a smoke screen: hangs where the launchers threw it
  screen(L) { for (const s of L) { FX.flash(_b.set(s.x, s.y + 2, s.z).clone(), 3, [30, 22, 14], 0.1); for (let i = 0; i < 9 * FX.level + 3; i++) this.puff(s.x + this.j(2.4), s.y - 1 + Math.random() * 3.4, s.z + this.j(2.4), { vx: this.j(2.2), vy: 0.5 + Math.random() * 0.5, vz: this.j(2.2), drag: 1.1, r: 1.6, grow: 1.25, spin: this.j(0.25), life: 13 + Math.random() * 4, c: 0.82, a: 0.95 }); } }
};
// one lick of a fire that stands on the ground, and its smoke. k: how big
function hearth(x, y, z, k, smoke = 1) { FX.puff({ x: x + Dirt.j(0.5 * k), y, z: z + Dirt.j(0.5 * k), vx: Dirt.j(0.5), vy: 2.6 + Math.random() * 1.6, vz: Dirt.j(0.5), drag: 0.5, r: (0.6 + Math.random() * 0.45) * k, grow: 0.7 * k, life: 0.55 + Math.random() * 0.35, kind: Math.random() < 0.5 ? 0 : 1, from: 0.04, to: 0.34, c: 0.05, heat: 0.75, a: 0.8, spin: Dirt.j(1.4) }); if (Math.random() < 0.5 * smoke) Dirt.puff(x + Dirt.j(0.4 * k), y + 1.6 * k, z + Dirt.j(0.4 * k), { vx: 0.9 + Dirt.j(0.5), vy: 3.4 + Math.random() * 1.3, vz: 0.4 + Dirt.j(0.5), drag: 0.12, r: 0.9 * k, grow: 1.25, life: 7 + Math.random() * 4, c: 0.045, a: 0.66, spin: Dirt.j(0.5), kind: Math.random() < 0.78 ? PF.puff : PF.dust }); }

/* The marks tracks leave: flat dark strips that follow the ground, the oldest used again. */
const Ruts = {
  N: 2600, n: 0, m: null,
  make() { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, 1, 1, 0, 1, 1, 0, -1], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); for (const a of [this.A, this.B]) a.setUsage(THREE.DynamicDrawUsage); q.setAttribute('iA', this.A); q.setAttribute('iB', this.B); q.instanceCount = 0; this.g = q; this.u = Object.assign({ uCol: { value: v3(0.05, 0.035, 0.02) }, uOld: { value: 0 } }, U);
    this.m = new THREE.Mesh(q, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `precision highp float; in vec4 iA, iB; uniform vec3 uCam; out vec2 vP; out float vA; void main() { vec2 a = iA.xz, b = iB.xz, d = b - a; float l = max(length(d), .01); d /= l; vec2 s = vec2(-d.y, d.x); float w = .31, e = position.x; vec3 p = vec3(mix(a, b, e) + s * position.z * w, 0.).xzy; p.y = mix(iA.y, iB.y, e) + .035; vP = vec2(position.z, iB.w + e * l); vec3 r = p - uCam; float dd = length(r); vA = iA.w * (1. - smoothstep(60., 110., dd)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_Position.z -= .0007 * gl_Position.w * min(1., dd * .05); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec2 vP; in float vA; out vec4 o; uniform vec3 uCol, uSunE, uAmb; void main() { float s = fract(vP.y / .16), k = .55 + .45 * smoothstep(.15, .3, s) * smoothstep(.85, .7, s), e = smoothstep(1., .72, abs(vP.x)) * (.8 + .2 * step(.12, abs(vP.x))); o = vec4(uCol * (uSunE * .35 + uAmb), vA * k * e); }` })); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m); },
  begin(kind) { if (!this.m) this.make(); this.n = 0; this.g.instanceCount = 0; this.m.visible = true; this.u.uCol.value.set(...[[0.075, 0.055, 0.032], [0.34, 0.35, 0.37], [0.20, 0.115, 0.06]][kind]); this.dirty = true; },
  off() { if (this.m) this.m.visible = false; },
  add(a, b, k, along) { const i = this.n % this.N, o = i * 4, A = this.A.array, B = this.B.array; A[o] = a.x; A[o + 1] = a.y; A[o + 2] = a.z; A[o + 3] = k; B[o] = b.x; B[o + 1] = b.y; B[o + 2] = b.z; B[o + 3] = along; this.n++; this.g.instanceCount = Math.min(this.n, this.N); this.dirty = true; },
  update() { if (this.dirty && this.m) { this.A.needsUpdate = this.B.needsUpdate = true; this.dirty = false; } }
};

/* Burnt holes where bombs came down: round dark patches that follow the ground, the oldest used again. */
const Burns = {
  N: 40, Q: 14, n: 0, m: null,
  make() {
    const N = this.N, Q = this.Q, g = this.g = new THREE.BufferGeometry(), I = []; for (let k = 0; k < N; k++) for (let i = 0; i < Q; i++) for (let j = 0; j < Q; j++) { const a = k * (Q + 1) * (Q + 1) + i * (Q + 1) + j; I.push(a, a + Q + 1, a + 1, a + 1, a + Q + 1, a + Q + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * (Q + 1) * (Q + 1) * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(N * (Q + 1) * (Q + 1) * 3), 3)); g.setIndex(I); this.u = Object.assign({ uCol: { value: v3(0.05, 0.035, 0.02) } }, U);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `precision highp float; in vec3 aS; uniform vec3 uCam; out vec3 vS; out float vA; void main() { vS = aS; float d = distance(position, uCam); vA = 1. - smoothstep(1500., 2600., d); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_Position.z -= .00016 * gl_Position.w; }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vS; in float vA; out vec4 o; uniform vec3 uCol, uSunE, uAmb; float h1(float n) { return fract(sin(n * 127.1) * 43758.5); } float nz(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); } void main() { float r = length(vS.xy), a = atan(vS.y, vS.x) * 5.0929582, w = mix(nz(a + 32. + vS.z * 71.), nz(mod(a + 16., 32.) + vS.z * 71. + 16.), smoothstep(12., 16., abs(a))), e = .62 + .38 * w, ray = pow(nz((a + 32.) * 2.7 + vS.z * 31.), 2.) * smoothstep(1., .5, r); float k = max(smoothstep(e, e * .45, r), ray * .75) * smoothstep(1., .9, r); o = vec4(mix(uCol, uCol * .22, smoothstep(.55, .1, r)) * (uSunE * .32 + uAmb), k * .9 * vA); }` })); this.m.frustumCulled = false; this.m.renderOrder = 8; scene.add(this.m);
  },
  begin(kind) { if (!this.m) this.make(); this.n = 0; this.g.setDrawRange(0, 0); this.m.visible = true; this.u.uCol.value.set(...[[0.085, 0.065, 0.042], [0.20, 0.19, 0.18], [0.17, 0.105, 0.06]][kind]); },
  off() { if (this.m) this.m.visible = false; },
  add(x, z, r) {
    if (!this.m || Math.abs(x - FIELD.cx) > 1200 || Math.abs(z - FIELD.cz) > 1200) return; const Q = this.Q, M = (Q + 1) * (Q + 1), k = this.n % this.N, P = this.g.attributes.position, S = this.g.attributes.aS, seed = Math.random(); for (let i = 0; i <= Q; i++) for (let j = 0; j <= Q; j++) { const u = i / Q * 2 - 1, v = j / Q * 2 - 1, X = x + u * r, Z = z + v * r, o = k * M + i * (Q + 1) + j; P.setXYZ(o, X, groundAt(X, Z) + 0.05, Z); S.setXYZ(o, u, v, seed); }
    this.n++; this.g.setDrawRange(0, Math.min(this.n, this.N) * Q * Q * 6); P.needsUpdate = S.needsUpdate = true;
  }
};

class TankFx {
  constructor(view) { this.v = view; this.flames = []; this.last = [null, null]; this.t = 0; this.burnT = 0; this.gunAt = [0, 0, 0]; }
  has() { return true; } heal() { this.last = [null, null]; } off() {} dispose() {}
  at(o, x, y, z) { return o.set(x, y, z).applyQuaternion(this.v.group.quaternion).add(this.v.group.position); }
  update(p, dt, dist) {
    if (p.gone || !dt) { this.last = [null, null]; return; } const T = p.spec, k = p.tk, L = FX.level, v = Math.abs(k.v), cg = T.cg; this.t += dt; const often = r => Math.random() < r * dt; if (T.box) this.camp(p, dt, dist, often);
    if (dist < 420 && !T.still) {
      const S = Dirt.at(p.pos.x, p.pos.z), spin = Math.abs(k.yawV) * T.gauge / 2, m = Math.min(1, v / 11) + Math.min(0.5, spin * 0.2) + (Math.abs(k.pull) > 2 ? 0.25 : 0); for (const s of [1, -1]) if (m > 0.06 && !k.off[s > 0 ? 1 : 0] && often((3 + 15 * m) * S.k * L)) { const back = k.v >= 0 ? T.back[0] : T.front[0]; this.at(_c, s * T.gauge / 2 + Dirt.j(0.3), 0.25 - cg, back + Dirt.j(0.5)); Dirt.puff(_c.x, _c.y, _c.z, { vx: p.vel.x * 0.35 + Dirt.j(1), vy: 0.7 + Math.random() * (1 + m), vz: p.vel.z * 0.35 + Dirt.j(1), drag: 1.5, r: 0.5 + 0.5 * m, grow: 1 + 1.4 * m, life: 1.3 + Math.random() * 1.7 * (0.5 + m), c: S.c, a: 0.30 + 0.34 * m }); }
      // the exhaust: a little haze standing still, black smoke when the driver puts his foot down
      if (p.alive && !k.stall && often((1.5 + 8 * p.pow) * L)) { const s = Math.random() < 0.5 ? 1 : -1; if (T.box) this.at(_c, -1.06, 3.1 - cg, -1.86); else this.at(_c, s * T.deck * 0.62, T.side[3][1] - cg - 0.15, T.side[3][0] + 0.3); const hard = Math.max(0, p.pow - 0.55); Dirt.puff(_c.x, _c.y, _c.z, { vx: p.vel.x * 0.5 + p.f.x * -1.6 + Dirt.j(0.3), vy: 0.9, vz: p.vel.z * 0.5 + p.f.z * -1.6 + Dirt.j(0.3), drag: 1.4, r: 0.22, grow: 1.1, life: 0.9 + Math.random() * 0.7, c: 0.10, a: 0.10 + hard * 0.7 }); }
      // marks on the ground: a new strip whenever a track has moved a metre
      if (dist < 200) for (const s of [0, 1]) { if (k.off[s]) { this.last[s] = null; continue; } this.at(_c, (s ? 1 : -1) * T.gauge / 2, -cg, 0.4); _c.y = groundAt(_c.x, _c.z); const q = this.last[s]; if (!q) this.last[s] = { p: _c.clone(), d: 0 }; else { const d = Math.hypot(_c.x - q.p.x, _c.z - q.p.z); if (d > 0.9) { if (d < 4) Ruts.add(q.p, _c, 0.45 + 0.3 * S.k, q.d); q.d += d; q.p.copy(_c); } } } else this.last = [null, null];
    }
    // on fire, or burnt out
    if (T.box) return; const e = T.inside.find(m => m[1] === 'engine'), ez = (e[5] + e[8]) / 2, top = T.side[3][1] - cg; if (p.alive) { if (k.fire > 0 && often(26 * L)) { this.at(_c, Dirt.j(0.6), top, ez); hearth(_c.x, _c.y, _c.z, 0.9); } }
    else if (p.wreck) { const w = p.wreck, hot = w.loss === 'still' ? ss(20, 6, w.t) * 0.5 : ss(70, 26, w.t); if (hot > 0 && dist < 2600 && often((8 + 22 * hot) * L * (dist > 600 ? 0.5 : 1))) { const open = w.loss === 'toss'; this.at(_c, Dirt.j(0.5), open ? T.split - cg + 0.4 : top, open ? T.turret.at[0] + Dirt.j(0.6) : ez + Dirt.j(0.8)); hearth(_c.x, _c.y, _c.z, (open ? 1.5 : 1.1) * (0.5 + 0.5 * hot), 1.2); } }
  }
  // a truck or a building of the camp: smoke and flames where it was hit, and for the ammunition a while of bangs
  camp(p, dt, dist, often) {
    const T = p.spec, k = p.tk, L = FX.level, cg = T.cg, [l, w_, h] = T.size, far = dist > 700 ? 0.4 : dist > 350 ? 0.7 : 1; if (p.alive) { if (k.fire > 0 && often(26 * L)) { this.at(_c, Dirt.j(0.6), h * 0.5 - cg, T.still ? Dirt.j(l * 0.2) : -2.6); hearth(_c.x, _c.y, _c.z, 1); } return; } if (!p.wreck || dist > 3600) return;
    const w = p.wreck, size = T.still ? 2.1 : 1.15, hot = T.still ? ss(520, 160, w.t) : ss(80, 26, w.t); if (hot > 0 && often((T.still ? 9 + 15 * hot : 8 + 20 * hot) * L * far)) { this.at(_c, Dirt.j(w_ * 0.24), (T.still ? h * 0.22 : 1.3) - cg, Dirt.j(l * 0.26)); hearth(_c.x, _c.y, _c.z, size * (0.55 + 0.45 * hot) * (w.t < 14 && T.still ? 1.35 : 1), 1.2); }
    if (T.bang > 2 && w.t > 0.6 && w.t < 15 && often(1.5 * (1.1 - w.t / 15)) && Game.world) { this.at(_c, Dirt.j(w_ * 0.4), 1 - cg, Dirt.j(l * 0.4)); Game.world.emit('boom', { pos: _c.clone(), size: 0.5 + Math.random() * 0.8, land: true, how: 'cook' }); for (let i = 0; i < 12 * L; i++) FX.spark(_c, _a.set(Dirt.j(26), 14 + Math.random() * 34, Dirt.j(26)), 0.8 + Math.random(), [40, 22, 8], 0.05, 0.03); }
  }
}

/* What happened, as pictures: called for every event of a ground battle. */
// a truck or a building goes up. Where its size is bigger than a tank's, so is the bang
Dirt.camp = function (p) {
  const T = p.spec, k = T.bang || 1, at = p.pos.clone().setY(p.pos.y - T.cg + T.size[2] * 0.4), n = Math.ceil(k); this.blast(at, 1 + 0.45 * k); for (let i = 0; i < n; i++) FX.boom(_p1.set(at.x + this.j(T.size[1] * 0.3) * (n > 1), at.y + 2 + i * 1.6, at.z + this.j(T.size[0] * 0.3) * (n > 1)), v3(this.j(4), 7 + 3 * i, this.j(4)), 0.6 + 0.35 * k); Haze.ring(at, 1.3 + 0.5 * k);
  if (T.wheeled) for (let i = 0; i < 90 * FX.level + 20; i++) { const a = Math.random() * TAU, v = 3 + Math.random() * 13; FX.spark(_b.set(at.x + this.j(1.5), at.y + 0.8, at.z + this.j(1.5)), _a.set(Math.cos(a) * v, 7 + Math.random() * 15, Math.sin(a) * v), 1.6 + Math.random() * 1.6, Math.random() < 0.5 ? [0.34, 0.19, 0.08] : [0.44, 0.27, 0.13], 0.05 + Math.random() * 0.05, 0.004); }
};
const GROUND_EV = {
  fire(e) { Dirt.muzzle(e.pos, e.dir, e.G.cal, e.p === Game.me && Gunner.zoomed, e.p.spec.mass < 30); }, land(e) { const water = e.pos.y < 0.05; if (water) FX.ground(e.pos, true, 0.8); else if (e.o && e.o.t !== 'tree') Dirt.chips(e.pos.x, e.pos.y, e.pos.z, e.o.t === 'house' || e.o.t === 'wall' ? [0.55, 0.48, 0.42] : [0.4, 0.38, 0.35], 9); else if (e.o) Dirt.chips(e.pos.x, e.pos.y, e.pos.z, [0.28, 0.18, 0.09], 6); else Dirt.earth(e.pos, 0.8, e.dir); FX.flash(e.pos, 2, [30, 20, 9], 0.05); },
  crush(e) { const o = e.o; Dirt.chips(o.x, o.y + 0.6, o.z, o.t === 'bale' ? [0.55, 0.43, 0.2] : o.kind === 'hedge' ? [0.12, 0.2, 0.06] : [0.5, 0.46, 0.42], 7); Field3D.drop(o); }, ruin(e) { Dirt.rubble(e.o); Field3D.drop(e.o); }, fell(e) { Woods3D.touch(e.o); }, felled(e) { const o = e.o; Woods3D.touch(o); if (!o.bush) for (let i = 1; i < 5; i++) { const d = i * 1.7 * o.s, x = o.x - Math.sin(o.dir) * d, z = o.z + Math.cos(o.dir) * d; Dirt.puff(x, groundAt(x, z) + 0.4, z, { vx: Dirt.j(2), vy: 1, vz: Dirt.j(2), drag: 1.6, r: 0.9, grow: 1.4, life: 1.2, c: [0.24, 0.25, 0.15], a: 0.4 }); } },
  smoke(e) { Dirt.screen(e.L); }, dud(e) { Dirt.spang(e.pos, YUP, !!e.b.round, false); },
  pierced(e) {
    const p = e.p, R = e.R, G = e.G, big = !!G, thr = R.out === 'through'; if (R.out === 'blast' || !R.at) return; const out = _e.set(...(R.off || R.n || [0, 1, 0])).applyQuaternion(p.q).normalize(); Dirt.spang(e.pos, out, big, thr);
    if (p.view && p.view.dent && big && R.out !== 'outside') p.view.struck(p, R, G);
  }
};
