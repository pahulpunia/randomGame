/* Your hands: one skinned mesh per arm (17 bones: hand, forearm, three for each finger and thumb), built in code.
   makeArm(side) gives an arm that can take any pose in POSES and hold a tool; the opening uses the same arms.
   Hand space is a right hand, palm down: fingers point to -z, the thumb is on -x, the back of the hand is +y. */
'use strict';
const SKINS = ['#f2c9a8', '#d99e75', '#b57850', '#86543a', '#573728'];
const RAD = Math.PI / 180;
// knuckle position, yaw towards the thumb, bone lengths, radius at the knuckle and at the tip
const FINGERS = [
  { b: [-0.0302, 0.0004, -0.0885], yaw: 5, l: [0.045, 0.027, 0.022], r: [0.0117, 0.0091] },
  { b: [-0.0101, 0.0030, -0.0945], yaw: 1.5, l: [0.049, 0.030, 0.023], r: [0.0120, 0.0093] },
  { b: [0.0104, 0.0020, -0.0912], yaw: -3, l: [0.046, 0.028, 0.023], r: [0.0114, 0.0088] },
  { b: [0.0294, -0.0020, -0.0815], yaw: -9, l: [0.036, 0.021, 0.020], r: [0.0100, 0.0078] }
];
const THUMB = { b: [-0.0215, -0.0085, -0.0200], dir: [-0.66, -0.26, -0.70], up: [-0.58, 0.78, 0.20], l: [0.046, 0.034, 0.028], r: [0.0170, 0.0108] };

// joint angles in degrees. Fingers: [knuckle, middle, end, spread] from index to little finger.
// Thumb: [across the palm, away from the palm, roll, middle, end]
const POSES = {
  relaxed: { f: [[14, 24, 12, 0], [20, 30, 15, 0], [26, 35, 18, 0], [30, 38, 20, 0]], t: [6, 0, 0, 14, 16] },
  open: { f: [[2, 6, 4, 5], [0, 5, 3, 1], [3, 7, 4, -4], [7, 9, 6, -9]], t: [-14, 8, 0, 4, 2] },
  reach: { f: [[-6, 26, 14, 6], [-4, 28, 16, 2], [0, 30, 17, -4], [4, 32, 18, -9]], t: [-6, 4, 0, 12, 14] },
  fist: { f: [[80, 98, 58, 0], [84, 100, 60, 0], [86, 100, 60, 0], [88, 98, 58, 0]], t: [44, -24, 18, 30, 46] },
  grip: { f: [[58, 78, 44, 0], [64, 80, 46, 0], [68, 82, 46, 0], [70, 82, 44, 2]], t: [34, -20, 10, 26, 32] },
  hook: { f: [[36, 82, 40, 0], [40, 84, 42, 0], [44, 84, 42, 0], [70, 88, 50, 0]], t: [26, -10, 6, 20, 26] },
  pinch: { f: [[46, 46, 24, 0], [50, 50, 28, 0], [58, 62, 34, 0], [62, 66, 36, 0]], t: [32, -16, 6, 16, 22] },
  hold: { f: [[34, 42, 24, 4], [36, 44, 24, 1], [40, 46, 26, -2], [44, 48, 28, -5]], t: [18, -14, 4, 14, 18] },
  press: { f: [[-30, 14, 6, 9], [-32, 12, 6, 3], [-31, 13, 6, -5], [-26, 16, 8, -13]], t: [-22, 14, 0, 2, 2] }
};

// ---- a mesh with bone weights, built ring by ring ----
class SkinGeo {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.i = []; this.n = 0; }
  vert(v, c, w) { this.p.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); const a = w.slice(0, 4), t = a.reduce((s, q) => s + q[1], 0); for (let k = 0; k < 4; k++) { this.si.push(a[k] ? a[k][0] : 0); this.sw.push(a[k] ? a[k][1] / t : 0); } return this.n++; }
  // n points round `at`, in the plane of x and y; rad(angle) gives [rx, ry]; col(angle) a colour. Angle 0 is +x, 90 degrees +y.
  ring(at, x, y, n, rad, col, w, power = 2) { const out = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a), [rx, ry] = rad(a), q = Math.pow(Math.pow(Math.abs(c), power) + Math.pow(Math.abs(s), power), -1 / power); out.push(this.vert(at.clone().addScaledVector(x, c * q * rx).addScaledVector(y, s * q * ry), col(a), w)); } return out; }
  join(a, b) { const n = a.length; for (let k = 0; k < n; k++) { const l = (k + 1) % n; this.i.push(a[k], b[k], b[l], a[k], b[l], a[l]); } }
  cap(ring, at, c, w) { const v = this.vert(at, c, w), n = ring.length; for (let k = 0; k < n; k++) this.i.push(ring[(k + 1) % n], ring[k], v); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
// bone numbers: 0 hand, 1 forearm, 2-4 index, 5-7 middle, 8-10 ring, 11-13 little finger, 14-16 thumb
function handGeo(skin, coat, short) {
  const g = new SkinGeo(), C = h => new THREE.Color(h), base = C(skin), mix = (a, b, t) => a.clone().lerp(b, t), red = mix(base, C('#a8432f'), 0.24), dark = base.clone().multiplyScalar(0.62), pale = mix(base, C('#ffe6d4'), 0.22), nail = mix(red, C('#ffe9e0'), 0.42);
  const under = a => clamp(-Math.sin(a), 0, 1), over = a => clamp(Math.sin(a), 0, 1);
  const tone = (a, k = 0) => mix(mix(base, pale, under(a) * 0.55), k > 0 ? red : dark, Math.abs(k));   // k > 0 redder (knuckles), k < 0 darker (creases)
  const X = V(1, 0, 0), Y = V(0, 1, 0);
  // palm: rounded boxes from the wrist to the knuckles
  const N = 30, BUMP = FINGERS.map(f => f.b[0]), palm = [   // z, y, x, half width, half height, squareness, height of the knuckles or tendons
    [0.010, 0, 0, 0.0268, 0.0194, 2.3, 0], [-0.012, -0.0005, 0, 0.0305, 0.0196, 2.4, 0.0002], [-0.032, -0.001, 0.0005, 0.0368, 0.0192, 2.6, 0.0007], [-0.052, -0.0008, 0.0008, 0.0408, 0.0178, 2.8, 0.0012], [-0.068, -0.0003, 0.0008, 0.0424, 0.0160, 2.9, 0.0016], [-0.080, 0, 0.0007, 0.0426, 0.0142, 2.9, 0.0030], [-0.0880, -0.0002, 0.0005, 0.0418, 0.0126, 2.8, 0.0048], [-0.0945, -0.0004, 0.0003, 0.0385, 0.0104, 2.6, 0.0040], [-0.0995, -0.0004, 0.0001, 0.0325, 0.0070, 2.4, 0.0010]];
  const ridge = x => BUMP.reduce((m, b) => Math.max(m, Math.exp(-(((x - b) / 0.0062) ** 2))), 0);
  let prev = null, wrist = null; palm.forEach(([z, y, x, rx, ry, pw, kn], k) => { const w = k === 0 ? [[0, 0.5], [1, 0.5]] : k === 1 ? [[0, 0.88], [1, 0.12]] : [[0, 1]], up = a => ridge(x + Math.cos(a) * rx) * Math.pow(over(a), 0.7);
    // the heel of the hand is fuller at the sides, the middle of the palm is hollow
    const r = g.ring(V(x, y, z), X, Y, N, a => { const hollow = under(a) * (1 - Math.abs(Math.cos(a))) * (k > 1 && k < 7 ? 0.22 : 0); return [rx, ry * (1 - hollow) + (up(a) - 0.35 * over(a)) * kn]; }, a => tone(a, k > 4 ? (up(a) - 0.3) * 0.75 * (kn / 0.0048) : k > 1 ? -under(a) * 0.12 - over(a) * (1 - up(a)) * 0.06 : 0), w, pw); if (prev) g.join(prev, r); else wrist = r; prev = r; }); g.cap(prev, V(0, -0.0006, -0.1020), tone(0), [[0, 1]]);
  // one finger or thumb: a tube with rings packed round each joint so it bends without collapsing
  const tube = (o, dir, up, l, r, bones, root, thumb) => {
    const f = dir.clone().normalize(), u = up.clone().addScaledVector(f, -up.dot(f)).normalize(), s = f.clone().cross(u).normalize(), L = l[0] + l[1] + l[2], [a, b, c] = bones, j = 0.0062, l1 = l[0], l2 = l[0] + l[1], rr = t => lerp(r[0], r[1], clamp(t / L, 0, 1));
    const joint = (at, p, q, d, big) => [[at - d, 0.965, [[p, 0.9], [q, 0.1]], 0], [at - d * 0.38, big, [[p, 0.68], [q, 0.32]], 0.5], [at, big - 0.025, [[p, 0.5], [q, 0.5]], -0.42], [at + d * 0.38, big, [[p, 0.32], [q, 0.68]], 0.5], [at + d, 0.96, [[p, 0.1], [q, 0.9]], 0]];
    const rows = [[-0.018, thumb ? 0.72 : 0.7, [[root, 1]], 0], [-0.006, thumb ? 0.94 : 0.95, [[root, 0.62], [a, 0.38]], 0], [0.007, 1.02, [[a, 1]], 0.06], [l1 * 0.5, 0.94, [[a, 1]], 0, 0.09], ...joint(l1, a, b, 0.0078, 1.02), [l1 + l[1] * 0.5, 0.94, [[b, 1]], 0, 0.09], ...joint(l2, b, c, 0.0064, 1.0), [l2 + l[2] * 0.52, 0.99, [[c, 1]], 0.12, 0.1], [l2 + l[2] * 0.76, 0.88, [[c, 1]], 0.2, 0.06], [l2 + l[2] * 0.91, 0.66, [[c, 1]], 0.24], [l2 + l[2] * 0.98, 0.36, [[c, 1]], 0.26]];
    let q = null; for (const [t, k, w, tint, pad = 0] of rows) { const rad = rr(t) * k, ring = g.ring(o.clone().addScaledVector(f, t).addScaledVector(u, -pad * rad * 0.35), s, u, 12, x => [rad, rad * (0.93 + under(x) * pad)], x => tone(x, tint * (tint > 0 ? 0.35 + 0.65 * over(x) : 1)), w, 2.25); if (q) g.join(q, ring); q = ring; } g.cap(q, o.clone().addScaledVector(f, L), tone(1, 0.16), [[c, 1]]);
    // the nail: a small curved plate set into the back of the last bone
    const n0 = l2 + l[2] * 0.42, n1 = l2 + l[2] * 0.97, grid = []; for (let i = 0; i < 4; i++) { const t = lerp(n0, n1, i / 3), R = rr(t) * [0.985, 1.0, 0.92, 0.66][i]; for (let k = 0; k < 5; k++) { const x = (k / 4 - 0.5) * 2, w2 = x * R * (i === 0 ? 0.6 : 0.74), h = Math.sqrt(Math.max(0, R * R - w2 * w2)) * 0.93 + 0.0008 - (i === 3 ? 0.0004 : 0); grid.push(g.vert(o.clone().addScaledVector(f, t).addScaledVector(s, w2).addScaledVector(u, h), i === 3 ? mix(nail, C('#ffffff'), 0.35) : nail, [[c, 1]])); } }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const v = i * 5 + k; g.i.push(grid[v], grid[v + 1], grid[v + 6], grid[v], grid[v + 6], grid[v + 5]); }
  };
  FINGERS.forEach((f, k) => tube(V(...f.b), V(-Math.sin(f.yaw * RAD), 0, -Math.cos(f.yaw * RAD)), Y, f.l, f.r, [2 + k * 3, 3 + k * 3, 4 + k * 3], 0));
  tube(V(...THUMB.b), V(...THUMB.dir), V(...THUMB.up), THUMB.l, THUMB.r, [14, 15, 16], 0, true);
  // forearm, then the rolled cuff and the sleeve
  prev = wrist; [[0.024, 0.0262, 0.0196, 0.88], [0.050, 0.0288, 0.0226, 1], [0.085, 0.0338, 0.0276, 1], [0.130, 0.0390, 0.0325, 1], [0.170, 0.0410, 0.0350, 1]].forEach(([z, rx, ry, k]) => { const r = g.ring(V(0, 0, z), X, Y, N, () => [rx, ry], a => tone(a), k < 1 ? [[1, k], [0, 1 - k]] : [[1, 1]], 2.2); if (prev) g.join(r, prev); prev = r; });
  const cloth = C(coat.main), trim = C(coat.trim), shade = (c, a, k = 1) => c.clone().multiplyScalar((0.82 + 0.22 * over(a)) * k); prev = null;
  [[0.128, 0.0395, trim, 0.6], [0.1215, 0.0440, trim, 0.9], [0.1190, 0.0480, trim, 1.05], [0.1225, 0.0512, trim, 1.1], [0.1330, 0.0522, trim, 1], [0.1440, 0.0512, trim, 0.9], [0.1475, 0.0484, trim, 0.62], [0.1500, 0.0492, cloth, 0.78], [0.1620, 0.0520, cloth, 1], [0.2000, 0.0528, cloth, 0.93], [0.2150, 0.0556, cloth, 1.04], [0.2500, 0.0560, cloth, 0.95], [0.2700, 0.0594, cloth, 1.03], ...(short ? [[0.2900, 0.0580, cloth, 1], [0.3100, 0.0460, cloth, 0.97], [0.3190, 0.0200, cloth, 0.95]] : [[0.3300, 0.0620, cloth, 1], [0.4600, 0.0680, cloth, 1], [0.9000, 0.0800, cloth, 1]])].forEach(([z, r, c, k], i) => { const ring = g.ring(V(0, 0, z), X, Y, N, a => { const f = i > 7 ? 1 + 0.028 * Math.sin(a * 3 + z * 60) : 1 + 0.012 * Math.sin(a * 5); return [r * f, r * 0.9 * f]; }, a => shade(c, a, k), [[1, 1]], 2.1); if (prev) g.join(ring, prev); prev = ring; });
  return g.build();
}
const COATS = { oilskin: { main: '#e0a02c', trim: '#c4801d' }, lined: { main: '#2f4a5c', trim: '#e9dcc0' } };

function makeArm(side, skin = SKINS[settings.skin === undefined ? 1 : settings.skin], coat = 'oilskin', short = false) {
  const bones = [], B = (parent, x, y, z, q) => { const b = new THREE.Bone(); b.position.set(x, y, z); if (q) b.quaternion.copy(q); if (parent) parent.add(b); bones.push(b); return b; };
  const hand = B(null, 0, 0, 0), fore = B(hand, 0, 0, 0), rest = [];
  const chain = (o, q, l) => { const a = B(hand, ...o, q), b = B(a, 0, 0, -l[0]), c = B(b, 0, 0, -l[1]); rest.push(q.clone()); return [a, b, c]; };
  for (const f of FINGERS) chain(f.b, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, f.yaw * RAD, 0)), f.l);
  { const z = V(...THUMB.dir).normalize().negate(), y = V(...THUMB.up).addScaledVector(z, -V(...THUMB.up).dot(z)).normalize(), x = y.clone().cross(z); chain(THUMB.b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), THUMB.l); }
  const mesh = new THREE.SkinnedMesh(handGeo(skin, COATS[coat], short), MAT.held); mesh.add(hand); mesh.frustumCulled = false; mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  const group = new THREE.Group(); group.scale.x = side; group.add(mesh); const copy = p => ({ f: p.f.map(q => q.slice()), t: p.t.slice() }), e = new THREE.Euler(), q2 = new THREE.Quaternion(), v = V(), inv = new THREE.Matrix4();
  const arm = { side, group, mesh, bones, hand, fore, cur: copy(POSES.relaxed), extras: [],
    // moves every joint towards a pose; k = 1 jumps there
    pose(p, k = 1) { const t = typeof p === 'string' ? POSES[p] : p, c = this.cur; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.f[i][j] = lerp(c.f[i][j], t.f[i][j], k); for (let j = 0; j < 5; j++) c.t[j] = lerp(c.t[j], t.t[j], k); return this; },
    apply() { const c = this.cur; for (let i = 0; i < 4; i++) { const [m, p, d, s] = c.f[i], b = 2 + i * 3; bones[b].quaternion.copy(rest[i]).multiply(q2.setFromEuler(e.set(-m * RAD, s * RAD, 0, 'YXZ'))); bones[b + 1].rotation.x = -p * RAD; bones[b + 2].rotation.x = -d * RAD; }
      const [ac, aw, ro, m, d] = c.t; bones[14].quaternion.copy(q2.setFromEuler(e.set(aw * RAD, -ac * RAD, 0, 'YXZ'))).multiply(rest[4]).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), ro * RAD)); bones[15].rotation.x = -m * RAD; bones[16].rotation.x = -d * RAD; return this; },
    // points the forearm at an elbow given in the space the arm's group sits in
    aim(x, y, z) { group.updateMatrix(); v.set(x, y, z).applyMatrix4(inv.copy(group.matrix).invert()).normalize(); if (v.z < 0.05) { v.z = 0.05; v.normalize(); } fore.quaternion.setFromUnitVectors(q0.set(0, 0, 1), v); return this; },
    dispose() { mesh.geometry.dispose(); }
  }; arm.apply(); return arm;
}
const q0 = V();

// ---- the things you hold: real size, gripped at 0,0,0, handle along y (top up), business end towards -z ----
const WOODS = ['#9c6f43', '#8a5f38', '#a87a4c'], CORD = '#b9b07a';
const handle = (g, y0, y1, r, bend = 0.012, c = WOODS) => { const n = 5, P = t => [0, lerp(y0, y1, t), Math.sin(t * Math.PI) * bend - bend * 0.5]; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, w = t => r * (1.14 - 0.3 * Math.sin(t * Math.PI * 0.9)); g.cyl(P(a), P(b), w(a), w(b), 8, c[i % c.length]); } return P(1); };
const HELD = {
  hatchet(g) { handle(g, -0.095, 0.275, 0.0145); g.jit = 0.14; g.plate([[0.034, 0.262, 0.009], [0.036, 0.224, 0.009], [-0.004, 0.206, 0.010], [-0.050, 0.196, 0.006], [-0.082, 0.190, 0.0012], [-0.093, 0.228, 0.0012], [-0.086, 0.268, 0.0012], [-0.050, 0.272, 0.006], [-0.002, 0.276, 0.010]], [-0.018, 0.236, 0.0175], '#848b8e', '#b9c0c0'); g.jit = 0.07; g.wrap(0.205, 0.272, 0.0205, 0.012, 4, CORD); g.cyl([-0.018, 0.206, -0.012], [0.018, 0.272, 0.014], 0.005, 0.005, 5, '#cfc48d').cyl([0.018, 0.206, -0.012], [-0.018, 0.272, 0.014], 0.005, 0.005, 5, '#cfc48d'); g.wrap(-0.075, 0.03, 0.0175, 0.013, 6, '#6d6a4c'); },
  steelaxe(g) { handle(g, -0.105, 0.325, 0.0150, 0.016, ['#b98a52', '#a97a44', '#c2935a']); g.cyl([0, -0.115, 0.002], [0, -0.095, 0], 0.019, 0.018, 8, '#8a5f38'); g.plate([[0.034, 0.318, 0.015], [0.034, 0.256, 0.015], [-0.010, 0.262, 0.012], [-0.055, 0.232, 0.006], [-0.098, 0.196, 0.001], [-0.112, 0.250, 0.001], [-0.112, 0.300, 0.001], [-0.100, 0.348, 0.001], [-0.050, 0.322, 0.006], [-0.010, 0.314, 0.012]], [-0.020, 0.287, 0.0165], '#6f7c83', '#dfe7e8'); g.box(0.034, 0.018, 0.05, 0, 0.287, 0.010, '#c4533b'); g.wrap(-0.07, 0.035, 0.0178, 0.017, 6, '#3b3430'); },
  pick(g) { handle(g, -0.19, 0.31, 0.0150, 0.008); g.jit = 0.13; for (const s of [-1, 1]) g.path([[0, 0.285, 0, 0.021], [0, 0.288, s * 0.055, 0.020], [0, 0.272, s * 0.115, 0.013], [0, 0.244, s * 0.165, 0.001]], 6, '#7f878b', '#91999b'); g.jit = 0.07; g.wrap(0.262, 0.312, 0.0215, 0.013, 3, CORD); g.cyl([-0.016, 0.262, -0.022], [0.016, 0.31, 0.022], 0.005, 0.005, 5, '#cfc48d').cyl([0.016, 0.262, -0.022], [-0.016, 0.31, 0.022], 0.005, 0.005, 5, '#cfc48d'); },
  steelpick(g) { handle(g, -0.20, 0.33, 0.0155, 0.008, ['#b98a52', '#a97a44', '#c2935a']); for (const s of [-1, 1]) g.path([[0, 0.305, 0, 0.019], [0, 0.308, s * 0.07, 0.016], [0, 0.290, s * 0.14, 0.011], [0, 0.254, s * 0.20, 0.001]], 6, '#76848b', '#8d9ba1'); g.box(0.04, 0.06, 0.045, 0, 0.305, 0, '#5b676d'); g.wrap(-0.17, -0.04, 0.0182, 0.018, 6, '#3b3430'); },
  spear(g) { handle(g, -0.62, 0.80, 0.0140, 0.01); g.jit = 0.13; g.plate([[0.018, 0.79, 0.006], [0.030, 0.86, 0.0012], [0.024, 0.93, 0.0012], [0, 1.03, 0.0012], [-0.024, 0.93, 0.0012], [-0.030, 0.86, 0.0012], [-0.018, 0.79, 0.006]], [0, 0.885, 0.0125], '#858c8f', '#bcc3c3'); g.jit = 0.07; g.wrap(0.755, 0.815, 0.0195, 0.013, 4, CORD); g.leaf(V(0.012, 0.76, 0.012), V(0.034, 0.64, 0.03), V(0.012, 0.66, 0.03), '#c4533b').leaf(V(0, 0.76, 0.016), V(0.004, 0.60, 0.04), V(-0.014, 0.64, 0.03), '#a8432f'); g.wrap(-0.06, 0.05, 0.0165, 0.016, 5, '#6d6a4c'); },
  harpoon(g) { g.path([[0, -0.64, 0, 0.0125], [0, 0.30, 0, 0.0120], [0, 0.34, 0, 0.0165], [0, 0.40, 0, 0.0100], [0, 0.90, 0, 0.0080]], 8, '#7c5a3a', '#6f7c83'); g.plate([[0.010, 0.88, 0.004], [0.036, 0.875, 0.001], [0.022, 0.94, 0.001], [0, 1.05, 0.001], [-0.022, 0.94, 0.001], [-0.036, 0.875, 0.001], [-0.010, 0.88, 0.004]], [0, 0.93, 0.010], '#87959b', '#e6edee'); for (const s of [-1, 1]) g.cyl([0, 0.84, s * 0.004], [0, 0.775, s * 0.036], 0.006, 0.001, 5, '#87959b'); g.wrap(0.10, 0.24, 0.0200, 0.017, 7, '#d8cfae'); g.wrap(-0.07, 0.05, 0.0160, 0.020, 5, '#c4533b'); },
  bow(g) { const pt = t => { const a = Math.abs(t); return [0, t * 0.60, 0.012 + a * a * 0.115 - Math.pow(a, 6) * 0.05, 0.0145 - a * 0.0078]; }; const p = []; for (let i = -8; i <= 8; i++) p.push(pt(i / 8)); g.path(p, 7, '#9c6f43', '#8a5f38'); g.wrap(-0.055, 0.055, 0.0185, 0.015, 7, '#5d3a2a', 0, 0.012); g.wrap(0.13, 0.15, 0.0165, 0.012, 2, CORD, 0, 0.02).wrap(-0.15, -0.13, 0.0165, 0.012, 2, CORD, 0, 0.02); },
  torch(g) { handle(g, -0.11, 0.24, 0.0145, 0.006); g.jit = 0.16; g.path([[0, 0.20, 0, 0.018], [0, 0.225, 0, 0.030], [0, 0.275, 0, 0.034], [0, 0.315, 0, 0.026], [0, 0.33, 0, 0.012]], 8, '#3a2c22', '#4c3a2b'); g.wrap(0.205, 0.225, 0.026, 0.010, 2, CORD); },
  hammer(g) { handle(g, -0.095, 0.25, 0.0145, 0.004); g.at(0, 0.262, 0).box(0.062, 0.066, 0.135, 0, 0, 0, '#a87a4c', '#b98a5a').box(0.068, 0.072, 0.018, 0, 0, -0.052, '#6f7c83').box(0.068, 0.072, 0.018, 0, 0, 0.052, '#6f7c83').at(); g.wrap(-0.07, 0.02, 0.0172, 0.014, 5, '#6d6a4c'); },
  flare(g) { g.cyl([0, -0.09, 0], [0, 0.115, 0], 0.0165, 0.0165, 9, '#d8432f').cyl([0, 0.115, 0], [0, 0.145, 0], 0.0185, 0.0185, 9, '#e9dcc0', '#c4801d').cyl([0, -0.10, 0], [0, -0.075, 0], 0.0180, 0.0180, 9, '#3b3430').cyl([0, -0.01, 0], [0, 0.03, 0], 0.0170, 0.0170, 9, '#f3e3c0'); },
  firebottle(g) { g.path([[0, -0.10, 0, 0.032], [0, 0.035, 0, 0.033], [0, 0.07, 0, 0.018], [0, 0.125, 0, 0.0135], [0, 0.135, 0, 0.016]], 10, '#4f8f6b', '#5b9c77'); g.cyl([0, -0.07, 0], [0, 0.01, 0], 0.0335, 0.0340, 10, '#e9dcc0'); g.path([[0, 0.125, 0, 0.011], [0.006, 0.165, 0.004, 0.012], [0.02, 0.195, 0, 0.006]], 6, '#e6d7b2', '#c9b68c'); }
};
// what goes to your mouth when you eat, drink or patch yourself up
const SNACKS = {
  berries(g) { for (let i = 0; i < 7; i++) g.blob(Math.cos(i * 2.4) * 0.014 * (i > 0), 0.012 + (i % 3) * 0.008, Math.sin(i * 2.4) * 0.014 * (i > 0), 0.011, 0.011, 0.011, i % 2 ? '#e23a50' : '#ff5a6c', 0.04, 0); },
  coconut(g) { g.blob(0, 0.02, 0, 0.05, 0.05, 0.05, '#7a5232', 0.05, 1).cyl([0, 0.055, 0], [0, 0.066, 0], 0.036, 0.034, 9, '#f6efe0', '#dfe9e6'); }, can(g) { g.cyl([0, -0.045, 0], [0, 0.05, 0], 0.034, 0.034, 12, '#b9c2c4', '#c98f55').cyl([0, -0.03, 0], [0, 0.034, 0], 0.0348, 0.0348, 12, '#c4533b'); },
  meat(g, c = '#a65a34') { g.blob(0, 0.03, 0, 0.042, 0.034, 0.03, c, 0.14, 1).cyl([0, -0.05, 0], [0, 0.02, 0], 0.008, 0.009, 6, '#f1e7d2').blob(0, -0.055, 0, 0.013, 0.011, 0.012, '#f1e7d2', 0.05, 0); }, raw(g) { SNACKS.meat(g, '#d9696c'); }, cooked(g) { SNACKS.meat(g); },
  bottle(g) { g.path([[0, -0.075, 0, 0.028], [0, 0.045, 0, 0.029], [0, 0.075, 0, 0.013], [0, 0.10, 0, 0.012]], 10, '#9fd6e6', '#b6e2ee'); g.cyl([0, 0.10, 0], [0, 0.112, 0], 0.014, 0.014, 8, '#e9e3d3'); }, stew(g) { g.cyl([0, -0.02, 0], [0, 0.035, 0], 0.036, 0.052, 12, '#8a5f38', '#c9793a').blob(0.01, 0.034, 0.006, 0.018, 0.008, 0.014, '#e8a262', 0.2, 0).blob(-0.018, 0.034, -0.008, 0.014, 0.007, 0.012, '#7fa04a', 0.2, 0); },
  bandage(g) { g.cyl([-0.022, 0.02, 0], [0.022, 0.02, 0], 0.03, 0.03, 12, '#f3ece0', '#e0d6c4').cyl([-0.0225, 0.02, 0], [0.0225, 0.02, 0], 0.011, 0.011, 8, '#c9b9a0'); }
};
const heldMesh = (fn, seed = 4) => { const g = new Geo(seed); fn(g); const m = new THREE.Mesh(g.build(), MAT.held); m.frustumCulled = false; return m; };

// ---- the view rig: both arms and whatever they hold, drawn after the world so nothing pokes through a wall ----
// A frame is [x, y, z, pitch, yaw, roll] in front of the camera: where the tool (or an empty hand) sits.
const FRAMES = {
  hatchet: [0.185, -0.190, -0.43, -0.30, 0.42, 0.16], steelaxe: [0.185, -0.200, -0.44, -0.30, 0.42, 0.16], hammer: [0.185, -0.190, -0.43, -0.30, 0.42, 0.16],
  pick: [0.10, -0.215, -0.44, -0.42, 0.55, 0.42], steelpick: [0.10, -0.215, -0.44, -0.42, 0.55, 0.42], spear: [0.165, -0.155, -0.36, -1.42, 0.12, 0.0], harpoon: [0.165, -0.155, -0.36, -1.42, 0.12, 0.0],
  bow: [-0.050, -0.150, -0.58, 0.02, 0.10, -0.50], flare: [0.185, -0.185, -0.42, -0.25, 0.3, 0.2], firebottle: [0.185, -0.190, -0.42, -0.2, 0.3, 0.15], torch: [-0.215, -0.175, -0.46, -0.22, -0.2, -0.10]
};
const TWO = { pick: 0.155, steelpick: 0.165, spear: 0.40, harpoon: 0.42 };           // where the other hand holds it, along the handle
const EMPTY = { r: [0.200, -0.205, -0.41, 0.36, 0.20, -0.38], l: [-0.200, -0.205, -0.41, 0.36, -0.20, 0.38] };
const MOVES = {   // offsets from the frame through a swing: [time 0-1, ...frame]
  chop: [[0, 0, 0, 0, 0, 0, 0], [0.27, 0.06, 0.10, 0.09, 0.95, -0.35, -0.30], [0.45, -0.12, -0.015, -0.13, -0.95, 0.30, 0.30], [0.58, -0.115, -0.045, -0.12, -1.08, 0.30, 0.30], [1, 0, 0, 0, 0, 0, 0]],
  mine: [[0, 0, 0, 0, 0, 0, 0], [0.30, -0.02, 0.17, 0.10, 1.10, -0.40, -0.35], [0.47, -0.07, -0.02, -0.12, -0.85, 0.05, -0.30], [0.58, -0.07, -0.04, -0.11, -0.92, 0.05, -0.30], [1, 0, 0, 0, 0, 0, 0]],
  thrust: [[0, 0, 0, 0, 0, 0, 0], [0.26, 0.03, -0.01, 0.17, 0.02, -0.06, 0], [0.45, -0.09, 0.055, -0.30, 0.02, 0.02, 0], [0.58, -0.085, 0.05, -0.27, 0, 0.02, 0], [1, 0, 0, 0, 0, 0, 0]],
  punch: [[0, 0, 0, 0, 0, 0, 0], [0.20, 0.03, 0.05, 0.10, 0.1, 0, 0.1], [0.42, -0.135, 0.135, -0.20, -0.36, 0.05, 0.35], [0.56, -0.13, 0.125, -0.17, -0.36, 0.05, 0.35], [1, 0, 0, 0, 0, 0, 0]],
  throw: [[0, 0, 0, 0, 0, 0, 0], [0.34, 0.05, 0.19, 0.17, 1.0, -0.2, -0.2], [0.52, -0.08, 0.10, -0.24, -0.8, 0.1, 0.1], [1, 0, -0.30, 0, -0.4, 0, 0]]
};
const MOVE_OF = { hatchet: 'chop', steelaxe: 'chop', hammer: 'chop', pick: 'mine', steelpick: 'mine', spear: 'thrust', harpoon: 'thrust', hands: 'punch', flare: 'throw', firebottle: 'throw' };
const kf = (t, keys) => { let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; const a = keys[i - 1], b = keys[i], k = smooth((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], k)); };
const GRIP = { p: V(0.001, -0.0325, -0.060), r: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), l: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)) };   // the middle of a closed fist
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _va = V(), _vb = V(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
// closes a hand round a handle: at = distance along it, turn = angle round it
function gripAt(arm, tool, at, turn = 0, tilt = 0) { const s = arm.side; _qa.setFromEuler(_eu.set(0, turn * s, tilt * s, 'YXZ')); _qb.copy(tool.quaternion).multiply(_qa).multiply(s > 0 ? GRIP.r : GRIP.l); arm.group.quaternion.copy(_qb); _va.set(0, at, 0).applyQuaternion(tool.quaternion).add(tool.position); _vb.set(GRIP.p.x * s, GRIP.p.y, GRIP.p.z).applyQuaternion(_qb); arm.group.position.copy(_va).sub(_vb); }
const setFrame = (o, f) => { o.position.set(f[0], f[1], f[2]); o.quaternion.setFromEuler(_eu.set(f[3], f[4], f[5], 'YXZ')); };

const Rig = {
  root: new THREE.Group(), cam: new THREE.PerspectiveCamera(56, 1, 0.01, 6), right: null, left: null, tool: new THREE.Group(), off: new THREE.Group(), item: new THREE.Group(), kind: null, up: 0, sx: 0, sy: 0, grab: 0, eat: null, alt: 1, still: 0, show: true, warmK: 0, runK: 0, swimK: 0, drawK: 0,
  init() { camera.add(this.root); this.cam.layers.set(1); this.root.add(this.tool, this.off, this.item); this.rebuild(); const fl = this.flame = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.036 - i * 0.008, 0.15 - i * 0.03, 7), new THREE.MeshBasicMaterial({ color: ['#ff7a26', '#ffb13d', '#fff0b0'][i], transparent: true, opacity: 0.86, toneMapped: false, depthWrite: false })); m.position.y = 0.375 - i * 0.012; m.renderOrder = i; fl.add(m); } const s = glowSprite(0xff9a3c, 0.62); s.position.y = 0.37; fl.add(s); const t = heldMesh(HELD.torch); this.off.add(t, fl); this.string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: '#efe6cf' })); this.string.frustumCulled = false; this.arrow = heldMesh(g => { g.cyl([0, 0, 0.36], [0, 0, -0.36], 0.0058, 0.0058, 6, '#d9ab74').cyl([0, 0, -0.355], [0, 0, -0.42], 0.016, 0, 4, '#b9c4c8'); for (let i = 0; i < 3; i++) { const a = i * TAU / 3, c = Math.cos(a) * 0.02, d = Math.sin(a) * 0.02; g.leaf(V(0, 0, 0.35), V(c, d, 0.35), V(0, 0, 0.27), i ? '#e9dcc0' : '#c4533b'); } }); this.light = new THREE.PointLight(0xffb061, 0, 2.5, 1.3); this.root.add(this.light); this.fill = new THREE.HemisphereLight(0xa9cbe0, 0x35525c, 0); this.fill.layers.set(1); scene.add(this.fill); this.layer(); },
  // builds both arms again (skin, or a new coat)
  rebuild() { for (const a of [this.right, this.left]) if (a) { this.root.remove(a.group); a.dispose(); } const coat = Inv.gear && Inv.gear.coat ? 'lined' : 'oilskin'; this.right = makeArm(1, undefined, coat); this.left = makeArm(-1, undefined, coat); const w = watchMesh(); this.left.fore.add(w); if (Inv.gear && Inv.gear.vest) for (const a of [this.right, this.left]) a.fore.add(bracer()); this.root.add(this.right.group, this.left.group); this.layer(); },
  layer() { this.root.traverse(o => { o.layers.set(1); o.castShadow = o.receiveShadow = false; }); },
  hold(kind) { this.kind = kind; this.up = 0; while (this.tool.children.length) { const c = this.tool.children[0]; this.tool.remove(c); if (c !== this.string && c !== this.arrow && c.geometry) c.geometry.dispose(); } if (HELD[kind]) this.tool.add(heldMesh(HELD[kind])); if (kind === 'bow') this.tool.add(this.string, this.arrow); this.layer(); },
  bite(id) { if (!SNACKS[id]) return; while (this.item.children.length) { this.item.children[0].geometry.dispose(); this.item.remove(this.item.children[0]); } this.item.add(heldMesh(SNACKS[id])); this.eat = { t: 0, id }; this.layer(); },
  take() { this.grab = 0.42; },
  update(dt) {
    const kind = Build.kind ? 'hammer' : P.tool, on = this.root.visible = this.show && !P.dead && G.state === 'play' && !P.sleeping; if (!on) return; if (kind !== this.kind) this.hold(kind);
    const R = this.right, L = this.left, ease = k => Math.min(1, dt * k), wide = clamp(camera.aspect / 1.55, 0.54, 1.12), moving = Math.hypot(P.vx || 0, P.vz || 0), t = G.clock; this.up = Math.min(1, this.up + dt * 3.6); this.root.position.y = camera.aspect < 0.8 ? -0.075 : 0; this.still = moving < 0.4 && P.swing <= 0 ? this.still + dt : 0;
    // the hands lag a little behind the head, bob with each step, drop and pump when running
    let dy = P.yaw - (this.ly === undefined ? P.yaw : this.ly), dp = P.pitch - (this.lp === undefined ? P.pitch : this.lp); this.ly = P.yaw; this.lp = P.pitch; this.sx = lerp(this.sx, clamp(dy / Math.max(dt, 0.004) * 0.010, -0.05, 0.05), ease(9)); this.sy = lerp(this.sy, clamp(-dp / Math.max(dt, 0.004) * 0.009, -0.04, 0.04), ease(9));
    this.runK = lerp(this.runK, P.sprint && moving > 4 && P.ground ? 1 : 0, ease(8)); this.swimK = lerp(this.swimK, P.swim && P.swing <= 0 && !P.draw ? 1 : 0, ease(6)); this.warmK = lerp(this.warmK, kind === 'hands' && P.byFire && this.still > 1.2 && !P.torch ? 1 : 0, ease(3));
    const b = P.bob * Math.PI, walk = P.ground ? clamp(moving / 4.4, 0, 1) : 0, bx = Math.cos(b) * 0.0085 * walk, by = -Math.abs(Math.sin(b)) * 0.011 * walk + Math.sin(t * 1.5) * 0.0022, drop = (1 - smooth(this.up)) * -0.36, run = this.runK, sw = P.swingT ? clamp(1 - P.swing / P.swingT, 0, 1) : 1, act = P.swing > 0 && MOVE_OF[kind] ? kf(sw, MOVES[MOVE_OF[kind]]) : [0, 0, 0, 0, 0, 0];
    const at = (f, a = act, side = 1) => { const q = f.map((v, i) => v + a[i]); q[0] = q[0] * wide + this.sx + bx; q[1] += this.sy + by + drop - run * 0.035 + Math.sin(b * 1) * run * 0.03 * side; q[2] += run * 0.03 + Math.cos(b) * run * 0.05 * side; q[3] += -this.sy * 2 - run * 0.28; q[4] += this.sx * 2.5; q[5] += this.sx * 3; return q; };
    const elbow = (arm, x = 0.30, y = -0.46, z = -0.06) => arm.aim(x * arm.side * wide + this.sx, y + drop * 0.5, z), two = TWO[kind], bow = kind === 'bow'; let rp = 'grip', lp = 'relaxed', free = false;
    const stroke = this.swimK > 0.35; this.tool.visible = !stroke && !!HELD[kind] && !(kind === 'flare' || kind === 'firebottle' ? sw > 0.52 && P.swing > 0 : false);
    if (stroke) {   // breaststroke: reach out together, sweep wide, tuck in
      const s = (t * (moving > 1 ? 0.8 : 0.45)) % 1, k = this.swimK, f = kf(s, [[0, 0.07, -0.20, -0.30, 0.1, 0.1, -0.5], [0.34, 0.09, -0.12, -0.56, -0.05, 0.05, 0.35], [0.70, 0.36, -0.19, -0.42, -0.25, -0.75, 0.5], [1, 0.07, -0.20, -0.30, 0.1, 0.1, -0.5]]); f[0] *= wide; f[1] -= (1 - k) * 0.3; setFrame(R.group, f); setFrame(L.group, [-f[0], f[1], f[2], f[3], -f[4], -f[5]]); rp = lp = 'open'; elbow(R, 0.34, -0.40, -0.02); elbow(L, 0.34, -0.40, -0.02);
    } else if (kind === 'hands') {
      const w = this.warmK, wr = [0.085, -0.150, -0.40, 0.55, 0.10, 0.12], sR = this.alt > 0 ? act : [0, 0, 0, 0, 0, 0], sL = this.alt < 0 ? [-act[0], act[1], act[2], act[3], -act[4], -act[5]] : [0, 0, 0, 0, 0, 0], mix = (a, c) => a.map((v, i) => lerp(v, c[i], smooth(w)));
      setFrame(R.group, at(mix(EMPTY.r, wr), sR)); setFrame(L.group, at(mix(EMPTY.l, [-wr[0], wr[1], wr[2], wr[3], -wr[4], -wr[5]]), sL, -1)); if (camera.aspect < 0.8) { R.group.position.x += 0.018; L.group.position.x -= 0.018; } if (w > 0.2) { R.group.position.y += Math.sin(t * 2.1) * 0.004 * w; L.group.position.y += Math.sin(t * 2.1 + 1.4) * 0.004 * w; } rp = lp = w > 0.3 ? 'open' : P.swing > 0 || run > 0.4 ? 'fist' : 'relaxed'; free = true; elbow(R); elbow(L);
    } else if (bow) {
      const d = this.drawK = lerp(this.drawK, P.draw || 0, ease(18)), f = at(FRAMES.bow, [0.02 * d, 0.055 * d, -0.05 * d, 0.04 * d, 0.08 * d, 0.12 * d]); setFrame(this.tool, f); gripAt(L, this.tool, 0, 0.15, 0.1); elbow(L, 0.34, -0.40, -0.10); lp = 'grip';
      const nock = V(0, 0, 0.088 + d * 0.21), a = this.string.geometry.attributes.position; a.setXYZ(0, 0, 0.592, 0.077); a.setXYZ(1, nock.x, nock.y, nock.z); a.setXYZ(2, 0, -0.592, 0.077); a.needsUpdate = true; this.arrow.visible = Inv.n('arrow') > 0 && !(P.swing > 0.12); this.arrow.position.set(0, 0.004, nock.z - 0.36);
      nock.applyQuaternion(this.tool.quaternion).add(this.tool.position); const rest = d < 0.03 ? 1 - this.up : 0; R.group.quaternion.copy(this.tool.quaternion).multiply(_qa.setFromEuler(_eu.set(0.05, 0.05, -1.25, 'YXZ'))); _va.set(-0.012, -0.052, -0.108).applyQuaternion(R.group.quaternion); R.group.position.copy(nock).sub(_va); R.group.position.y -= rest * 0.2; rp = 'hook'; elbow(R, 0.40, -0.30, 0.05);
    } else {
      setFrame(this.tool, at(FRAMES[kind])); const pole = kind === 'spear' || kind === 'harpoon'; gripAt(R, this.tool, 0, pole ? 2.05 : 0.12, 0.06); if (pole) elbow(R, 0.40, -0.36, 0.02); else elbow(R); if (two) { gripAt(L, this.tool, two, pole ? 2.3 : 0.3, -0.05); elbow(L, 0.30, -0.44, -0.10); lp = 'grip'; }
    }
    // the other hand: a torch, or nothing in view
    const torch = P.torch && !two && !bow && !stroke; this.off.visible = torch; if (torch) { setFrame(this.off, at(FRAMES.torch, [0, 0, 0, 0, 0, 0], -1)); gripAt(L, this.off, 0, 0.1, 0.05); elbow(L); lp = 'grip'; this.flame.children.forEach((m, i) => { if (m.isMesh) { const k = 0.85 + Math.random() * 0.3; m.scale.set(k, k * (1 + Math.random() * 0.25), k); m.rotation.y = Math.random() * 3; m.position.x = -this.sx * 0.35 * i; } else m.material.opacity = 0.5 + Math.random() * 0.12; }); }
    else if (!two && !bow && !free && !stroke) { setFrame(L.group, [-0.30 * wide, -0.42, -0.34, 0.3, -0.2, 0.3]); elbow(L); }
    // reaching for something, or bringing food to your mouth, takes the left hand for a moment
    this.item.visible = false; if (this.grab > 0 && !stroke) { this.grab -= dt; const k = 1 - this.grab / 0.42, a = Math.sin(clamp(k * 1.05, 0, 1) * Math.PI), from = [-0.24 * wide, -0.36, -0.30, 0.2, -0.2, 0.5], to = [-0.035, -0.115, -0.53, -0.1, -0.12, 0.35]; if (!two && !bow || a > 0.1) { setFrame(L.group, from.map((v, i) => lerp(v, to[i], smooth(a)))); elbow(L); lp = k < 0.45 ? 'reach' : 'fist'; } }
    if (this.eat) { const e = this.eat; e.t += dt; const len = 1.15, k = e.t / len, drink = ITEMS[e.id].water > (ITEMS[e.id].food || 0), mend = !!ITEMS[e.id].heal; if (k >= 1) this.eat = null; else { const f = kf(k, [[0, -0.20 * wide, -0.42, -0.34, 0.1, 0.3, 0], [0.24, -0.055, mend ? -0.14 : -0.135, mend ? -0.36 : -0.25, 0.1, 0.35, 0], [0.42, -0.035, mend ? -0.13 : -0.105, mend ? -0.35 : -0.205, drink ? 0.95 : 0.25, 0.35, 0], [0.72, -0.035, mend ? -0.135 : -0.110, mend ? -0.35 : -0.205, drink ? 1.15 : 0.2, 0.35, 0], [1, -0.20 * wide, -0.44, -0.34, 0.1, 0.3, 0]]); f[1] += Math.sin(e.t * 17) * 0.004 * (k > 0.3 && k < 0.75 ? 1 : 0); setFrame(this.item, f); gripAt(L, this.item, -0.005, 0.5, 0); elbow(L); lp = 'hold'; this.item.visible = true; } }
    R.pose(rp, ease(16)).apply(); L.pose(lp, ease(16)).apply(); MAT.held.color.set(P.eyeUnder ? '#7fb8bc' : '#d2d2d2'); this.fill.intensity = 0.75 * Math.max(skyNow.night, Weather.storm * 0.35);   // so you can still make out your hands in the dark
     this.light.intensity = torch ? 0.55 * (0.85 + Math.random() * 0.25) : 0; if (torch) this.light.position.set(this.off.position.x + 0.04, this.off.position.y + 0.40, this.off.position.z + 0.02);
  },
  draw() { if (!this.root.visible) return; const c = this.cam; c.aspect = camera.aspect; c.fov = camera.aspect < 0.8 ? 84 : 56; c.updateProjectionMatrix(); camera.updateMatrixWorld(); camera.matrixWorld.decompose(c.position, c.quaternion, c.scale); const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, c); renderer.autoClear = true; renderer.shadowMap.autoUpdate = sh; }
};
// a diver's watch on the left wrist, and shell plates over the sleeves once you have the vest
function watchMesh() { const g = new Geo(6); g.jit = 0.03; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = (i + 1) / 14 * TAU, r = 0.0292, q = 0.0222, P2 = (t, z, k) => V(Math.cos(t) * r * k, Math.sin(t) * q * k, z); g.quad(P2(a, 0.041, 1.04), P2(b, 0.041, 1.04), P2(b, 0.025, 1.04), P2(a, 0.025, 1.04), '#26343a'); } g.cyl([0, 0.0205, 0.033], [0, 0.0290, 0.033], 0.0172, 0.0160, 14, '#c9a24a', '#132026'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, w = i ? 0.0016 : 0.0030; g.box(w, 0.0010, w, Math.cos(a) * 0.0128, 0.0296, 0.033 + Math.sin(a) * 0.0128, i ? '#bff5de' : '#ff9a5c'); } const m = new THREE.Mesh(g.build(), MAT.held); m.frustumCulled = false; const hands = [0.0072, 0.0110].map((l, i) => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.0013, 0.0008, l).translate(0, 0, -l / 2), new THREE.MeshBasicMaterial({ color: i ? '#eafff6' : '#ffb27a' })); h.position.set(0, 0.0300 + i * 0.0006, 0.033); h.frustumCulled = false; h.onBeforeRender = () => { const h0 = hourOf(G.time); h.rotation.y = (i ? h0 % 1 : (h0 % 12) / 12) * TAU - Math.PI / 2; }; m.add(h); return h; }); m.userData.hands = hands; return m; }
function bracer() { const g = new Geo(9); g.jit = 0.1; for (let i = 0; i < 4; i++) { const z = 0.165 + i * 0.043; for (let k = 0; k < 5; k++) { const a0 = (0.12 + k * 0.152) * Math.PI, a1 = a0 + 0.152 * Math.PI, r = 0.063 + (i % 2) * 0.002 + i * 0.0022, q = (a, zz, rr) => V(Math.cos(a) * rr, Math.sin(a) * rr * 0.95, zz); g.quad(q(a0, z + 0.05, r), q(a1, z + 0.05, r), q(a1, z, r + 0.007), q(a0, z, r + 0.007), k % 2 ? '#7a6a8c' : '#8f7fa3'); g.quad(q(a0, z, r + 0.007), q(a1, z, r + 0.007), q(a1, z + 0.004, r - 0.004), q(a0, z + 0.004, r - 0.004), '#c9b8d6'); } } const m = new THREE.Mesh(g.build(), MAT.held); m.frustumCulled = false; return m; }
