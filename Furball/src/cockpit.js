/* The view from the seat. The jets' own cockpits are made to be looked into from outside; this one is made to be looked out of: hood, sight
   glass, canopy frame, side consoles and three screens that work (who is where, the horizon, weapons and damage). Metres, with the pilot's eye
   at 0,0,0 and the nose towards -z. It is drawn into the nearest sliver of the depth range, so the far camera never has to come closer. */
'use strict';
const Cockpit = {
  on: false, sets: {}, tick: 0,
  // front: where the front hoop of the canopy is, for the jets that have one there
  FRONT: { caracal: 0.74, lynx: 0.80, jackal: 0.56, mastiff: 0.86 },

  /* ---- shapes ---- */
  // what they are made with: triangles, sheets, boxes. m: what it is made of (the shader below knows)
  clay() {
    const P = [], N = [], A = [], a = v3(), b = v3(), n = v3();
    const tri = (p, q, r, m, u, np, nq, nr) => { if (!np) { n.crossVectors(a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]), b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize(); np = nq = nr = [n.x, n.y, n.z]; } [[p, np, 0], [q, nq, 1], [r, nr, 2]].forEach(([k, l, i]) => { P.push(...k); N.push(...l); A.push(u ? u[i][0] : 0, u ? u[i][1] : 0, m); }); };
    const quad = (p, q, r, s, m, u) => { tri(p, q, r, m, u && [u[0], u[1], u[2]]); tri(p, r, s, m, u && [u[0], u[2], u[3]]); };
    const both = f => { f(1); f(-1); }, flip = (s, ...q) => s > 0 ? q : [q[0], q[3], q[2], q[1]];
    // a smooth sheet through rows of points
    const sheet = (R, m, out = 1) => { const nn = R.map((r, i) => r.map((p, j) => { const u = R[Math.min(R.length - 1, i + 1)][j], d = R[Math.max(0, i - 1)][j], e = r[Math.min(r.length - 1, j + 1)], w = r[Math.max(0, j - 1)]; n.crossVectors(a.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]), b.set(e[0] - w[0], e[1] - w[1], e[2] - w[2])).normalize().multiplyScalar(out); return [n.x, n.y, n.z]; })); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < R[0].length - 1; j++) { tri(R[i][j], R[i + 1][j], R[i + 1][j + 1], m, null, nn[i][j], nn[i + 1][j], nn[i + 1][j + 1]); tri(R[i][j], R[i + 1][j + 1], R[i][j + 1], m, null, nn[i][j], nn[i + 1][j + 1], nn[i][j + 1]); } };
    // a box: middle, size, material, tilt (round x), and a frame of its own for things that sit on the panel
    const box = (c, z, m, t = 0) => { const co = Math.cos(t), si = Math.sin(t), v = [-1, 1].flatMap(X => [-1, 1].flatMap(Y => [-1, 1].map(Z => { const y = Y * z[1] / 2, w = Z * z[2] / 2; return [c[0] + X * z[0] / 2, c[1] + y * co - w * si, c[2] + y * si + w * co]; }))); for (const [i, j, k, l] of [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]]) quad(v[i], v[j], v[k], v[l], m); };
    const arc = (k, f) => Array.from({ length: k + 1 }, (_, i) => f(i / k));
    const done = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(A, 3)); return g; };
    // a screen in its frame: which of the three pages, where, how big, how far it leans back
    const screen = (k, x, y, z, w, T, edge = 0.034) => { box([x, y, z + 0.008], [w + edge, w + edge, 0.03], 3, T); const e = 0.0245, co = Math.cos(T), si = Math.sin(T), c = (X, Y) => [x + X * w / 2, y + Y * w / 2 * co - e * si, z + 0.004 + Y * w / 2 * si + e * co], u0 = k / 3, u1 = (k + 1) / 3; quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), 2, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]); };
    return { tri, quad, both, flip, sheet, box, arc, screen, done };
  },
  shape(id) {
    if (SPECS[id].kind === 'heli') return this.back(id); const { tri, quad, both, flip, sheet, box, arc, screen, done } = this.clay(), fut = JETS[id].gen === 'Near future';
    // the hood over the panel: leather, its lip rolled under
    const hood = []; for (const [z, y] of [[-1.46, -0.350], [-1.20, -0.292], [-0.98, -0.266], [-0.83, -0.258], [-0.775, -0.261], [-0.758, -0.270], [-0.762, -0.284], [-0.80, -0.292]]) hood.push(arc(18, t => { const x = (t * 2 - 1) * 0.47, q = Math.abs(x) / 0.47; return [x, y - 0.115 * Math.pow(q, 2.4), z - 0.035 * q * q]; })); sheet(hood, 0, 1);
    // the panel, leaning back
    const T = -0.24, py = y => -0.81 + (y + 0.30) * -0.25; quad([-0.45, -0.95, py(-0.95)], [0.45, -0.95, py(-0.95)], [0.45, -0.28, py(-0.28) - 0.02], [-0.45, -0.28, py(-0.28) - 0.02], 1);
    const screens = fut ? [[-0.227, -0.420, 0.205, 0.205, 0], [0, -0.420, 0.205, 0.205, 1], [0.227, -0.420, 0.205, 0.205, 2]] : [[-0.222, -0.418, 0.186, 0.186, 0], [0, -0.438, 0.186, 0.186, 1], [0.222, -0.418, 0.186, 0.186, 2]];
    for (const [x, y, w, h, k] of screens) {
      const z = py(y), co = Math.cos(T), si = Math.sin(T); screen(k, x, y, z, w, T);
      const nB = fut ? 0 : 5; for (let i = 0; i < nB; i++) { const q = (i / 4 - 0.5) * 0.74; for (const [X, Y] of [[q * w, h / 2 + 0.009], [q * w, -h / 2 - 0.009], [w / 2 + 0.009, q * h], [-w / 2 - 0.009, q * h]]) box([x + X, y + Y * co, z + 0.028 + Y * si], [0.0115, 0.0095, 0.008], 4, T); }
    }
    // small things on the panel and the pedestal between the legs
    if (!fut) { for (let i = 0; i < 4; i++) { box([-0.368, -0.36 - i * 0.045, py(-0.36 - i * 0.045) + 0.012], [0.05, 0.03, 0.022], i % 2 ? 4 : 3, T); box([0.368, -0.36 - i * 0.045, py(-0.36 - i * 0.045) + 0.012], [0.05, 0.03, 0.022], i % 2 ? 3 : 4, T); } box([0, -0.309, py(-0.309) + 0.016], [0.16, 0.026, 0.03], 3, T); for (let i = 0; i < 6; i++) box([-0.062 + i * 0.025, -0.309, py(-0.309) + 0.034], [0.016, 0.014, 0.008], 4, T); }
    box([0, -0.88, -0.58], [0.21, 0.5, 0.26], 1); box([0, -0.625, -0.50], [0.10, 0.014, 0.05], 6);
    // the sill: one strip up one side, round the front of the windscreen and back down the other
    { const path = [], n = 40; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, k = Math.abs(t), sg = Math.sign(t) || 1; if (k > 0.5) path.push([sg * 0.487, 0, lerp(-0.80, 0.80, (k - 0.5) * 2), sg, 0]); else { const g = k * Math.PI; path.push([sg * Math.sin(g) * 0.487, -0.11 * Math.pow(Math.cos(g), 1.5), -0.80 - Math.cos(g) * 0.86, sg * Math.sin(g), -Math.cos(g)]); } } sheet([[-0.034, -0.36], [-0.034, -0.268], [-0.028, -0.253], [-0.012, -0.246], [0.012, -0.247], [0.026, -0.258], [0.030, -0.285], [0.030, -0.36]].map(([o, h]) => path.map(p => [p[0] + p[3] * o, p[1] + h, p[2] + p[4] * o])), 5, -1); }
    // side walls, consoles
    both(s => {
      const wall = []; for (const [x, y] of [[0.456, -0.29], [0.452, -0.42], [0.435, -0.535]]) wall.push(arc(6, t => [s * x, y, -1.1 + t * 1.9])); sheet(wall, 1, s);
      quad(...flip(s, [s * 0.255, -0.535, 0.7], [s * 0.437, -0.535, 0.7], [s * 0.437, -0.535, -0.72], [s * 0.255, -0.535, -0.72]), 1); quad(...flip(-s, [s * 0.255, -0.535, 0.7], [s * 0.255, -0.535, -0.72], [s * 0.255, -1.1, -0.72], [s * 0.255, -1.1, 0.7]).reverse(), 1);
      for (let i = 0; i < 5; i++) { box([s * 0.345, -0.527, -0.56 + i * 0.20], [0.155, 0.022, 0.165], 3); for (let j = 0; j < 6; j++) box([s * (0.295 + (j % 3) * 0.05), -0.510, -0.60 + i * 0.20 + (j > 2 ? 0.075 : 0)], [0.018, 0.018, 0.018], 4); }
      // ribs on the wall, a handle under the sill
      for (let i = 0; i < 4; i++) box([s * 0.449, -0.405, -0.70 + i * 0.36], [0.014, 0.20, 0.020], 5); box([s * 0.447, -0.312, -0.20], [0.024, 0.020, 0.17], s > 0 ? 6 : 5);
      if (fut) box([s * 0.4525, -0.300, -0.30], [0.006, 0.006, 1.3], 7);
    });
    // floor, footwell and the wall behind the seat
    quad([-0.52, -1.08, -1.4], [0.52, -1.08, -1.4], [0.52, -1.08, 0.85], [-0.52, -1.08, 0.85], 0); quad([-0.52, -1.1, -1.12], [0.52, -1.1, -1.12], [0.52, -0.30, -1.12], [-0.52, -0.30, -1.12], 0); quad([-0.50, -1.1, 0.62], [0.50, -1.1, 0.62], [0.50, -0.27, 0.70], [-0.50, -0.27, 0.70], 0); both(s => quad([s * 0.44, -0.95, -0.66], [s * 0.53, -0.95, -0.66], [s * 0.53, -0.27, -0.83], [s * 0.44, -0.27, -0.83], 1));
    // the sight: a box on the hood, the glass held by two thin posts
    box([0, -0.236, -0.92], [0.196, 0.075, 0.24], 0); box([0, -0.194, -0.91], [0.156, 0.012, 0.12], 3); box([0, -0.206, -0.858], [0.300, 0.014, 0.022], 3); both(s => { box([s * 0.1455, -0.047, -0.9077], [0.0065, 0.33, 0.013], 3, -0.30); }); box([0, 0.111, -0.957], [0.292, 0.005, 0.011], 3, -0.30);
    // the hoops of the canopy
    const hoop = (z0, lean, w, t, m) => { const R = []; for (const [r, k] of [[-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) R.push(arc(26, q => { const g = Math.PI * q, rx = 0.487 + r * t, ry = 0.74 + r * t, y = Math.sin(g) * ry; return [Math.cos(g) * rx, -0.255 + y, z0 + lean * y + k * w]; })); for (let i = 0; i < 4; i++) sheet([R[i], R[i + 1]], m, 1); };
    const F = this.FRONT[id]; if (F) hoop(-F, 0.50, 0.042, 0.026, 0); hoop(0.44, -0.12, 0.07, 0.03, 0);
    // the seat behind the pilot's head
    box([0, 0.02, 0.40], [0.22, 0.26, 0.10], 0, 0.1); box([0, -0.48, 0.42], [0.42, 0.72, 0.13], 0, 0.14); both(s => box([s * 0.137, -0.06, 0.43], [0.035, 0.44, 0.10], 5, 0.12));
    // behind the seat: the deck under the back of the canopy, and the front of the jet's back that it ends at
    const B = this.behind(id); if (B) {
      const z = B.z, R = B.rim, in_ = r => r[0] < 0.66 ? 0.5 : lerp(0.5, r[1] * 0.9, ss(0.66, 1.0, r[0])); for (let i = 0; i < B.edge.length - 1; i++) tri([0, -0.32, z], [...B.edge[i + 1], z], [...B.edge[i], z], 5);
      for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], p = in_(a), q = in_(b); both(s => quad(...flip(s, [s * p, -0.272, a[0]], [s * a[1], a[2], a[0]], [s * b[1], b[2], b[0]], [s * q, -0.272, b[0]]), a[0] < 0.6 ? 5 : 0)); if (b[0] > 0.66) quad([p, -0.272, Math.max(0.66, a[0])], [-p, -0.272, Math.max(0.66, a[0])], [-q, -0.272, b[0]], [q, -0.272, b[0]], 0); }
      box([0, -0.258, 0.88], [0.30, 0.03, 0.22], 1); box([0, -0.234, 0.88], [0.10, 0.03, 0.12], 4);
    }
    return done();
  },
  /* The back seat of an attack helicopter: the gunner's helmet in front of you, a panel low enough to look down over it, thin frames where the model's own canopy
     has them, consoles at your sides. The rest is the model itself: the nose, the front seat, the stub wings and what hangs from them */
  back(id) {
    const { tri, quad, both, flip, sheet, box, arc, screen, done } = this.clay(), C = this.canopy(id), T = -0.34, z0 = -0.60, B = this.behind(id);
    // the hood and the panel under it
    const hood = []; for (const [z, y] of [[-0.82, -0.296], [-0.72, -0.256], [-0.64, -0.240], [-0.585, -0.240], [-0.570, -0.247], [-0.576, -0.258], [-0.605, -0.264]]) hood.push(arc(16, t => { const x = (t * 2 - 1) * 0.37, q = Math.abs(x) / 0.37; return [x, y - 0.085 * Math.pow(q, 2.6), z - 0.03 * q * q]; })); sheet(hood, 0, 1);
    const pz = y => z0 + (y + 0.30) * -0.34; quad([-0.36, -1.0, pz(-1.0)], [0.36, -1.0, pz(-1.0)], [0.36, -0.29, pz(-0.29) - 0.015], [-0.36, -0.29, pz(-0.29) - 0.015], 1); both(s => screen(s < 0 ? 0 : 2, s * 0.150, -0.390, pz(-0.390), 0.188, T, 0.030)); screen(1, 0, -0.545, pz(-0.545), 0.112, T, 0.018);
    both(s => { for (let i = 0; i < 6; i++) box([s * (0.066 + i * 0.034), -0.516, pz(-0.516) + 0.014], [0.018, 0.016, 0.018], i % 3 ? 4 : 3, T); box([s * 0.305, -0.40, pz(-0.40) + 0.010], [0.052, 0.12, 0.022], 3, T); for (let i = 0; i < 3; i++) box([s * 0.305, -0.365 - i * 0.034, pz(-0.365 - i * 0.034) + 0.024], [0.026, 0.016, 0.012], i === 1 ? 4 : 6, T); }); for (let i = 0; i < 4; i++) box([-0.030 + i * 0.020, -0.300, pz(-0.300) + 0.012], [0.013, 0.012, 0.010], i ? 3 : 7, T);
    // the rim all round, the walls under it and the consoles
    const rim = []; for (let i = 0; i <= 18; i++) { const z = lerp(-0.80, Math.min(0.62, B.z - 0.06), i / 18), k = C.at(z); if (k) rim.push([z, k.w, k.y]); } both(s => {
      sheet(rim.map(([z, w, y]) => [[w - 0.045, y - 0.10], [w - 0.045, y + 0.020], [w - 0.036, y + 0.038], [w - 0.014, y + 0.045], [w + 0.012, y + 0.040], [w + 0.030, y + 0.020], [w + 0.034, y - 0.06]].map(([x, h]) => [s * x, h, z])), 5, -s); sheet(rim.map(([z, w, y]) => [[w - 0.045, y - 0.05], [w - 0.055, y - 0.18], [0.415, -0.90]].map(([x, h]) => [s * x, h, z])), 1, -s);
      quad(...flip(s, [s * 0.250, -0.80, 0.62], [s * 0.425, -0.80, 0.62], [s * 0.425, -0.80, -0.60], [s * 0.250, -0.80, -0.60]), 1); quad(...flip(-s, [s * 0.250, -0.80, 0.62], [s * 0.250, -0.80, -0.60], [s * 0.250, -1.3, -0.60], [s * 0.250, -1.3, 0.62]).reverse(), 1); for (let i = 0; i < 4; i++) { box([s * 0.338, -0.790, -0.44 + i * 0.21], [0.150, 0.024, 0.175], 3); for (let j = 0; j < 6; j++) box([s * (0.290 + (j % 3) * 0.047), -0.772, -0.48 + i * 0.21 + (j > 2 ? 0.08 : 0)], [0.017, 0.018, 0.017], 4); }
      // a handle on the frame, and the door's lock
      box([s * (rim[8][1] - 0.052), rim[8][2] - 0.075, rim[8][0]], [0.020, 0.018, 0.15], s > 0 ? 6 : 5);
    });
    // the frames: the arch in front, two thin rails up over the head, the arch behind it
    // (not between -0.80 and -0.70: the model has a little sight glass there, which isn't part of the canopy)
    const [hoop, rails] = this.frames(C, sheet, arc, both), Z = id === 'saluki' ? [-0.64, 0.56] : [-0.54, 0.46]; hoop(Z[0], 0.034, 0.030, 0, -0.135); hoop(Z[1], 0.060, 0.032, 0); rails(Z[0], Z[1], -0.14, 1.3);
    // the seat, the deck behind it, and where the engines begin
    box([0, 0.0, 0.36], [0.24, 0.25, 0.10], 0, 0.1); box([0, -0.52, 0.38], [0.42, 0.74, 0.12], 0, 0.14); both(s => box([s * 0.140, -0.08, 0.39], [0.034, 0.44, 0.09], 5, 0.12)); quad([-0.52, -1.28, -0.75], [0.52, -1.28, -0.75], [0.52, -1.28, 0.75], [-0.52, -1.28, 0.75], 0);
    { const z = B.z, k = C.at(z - 0.08) || C.at(z - 0.16), y = k.y - 0.01; quad([0.52, y, 0.46], [-0.52, y, 0.46], [-k.w, y, z], [k.w, y, z], 0); quad([-0.52, -1.3, 0.47], [0.52, -1.3, 0.47], [0.52, y, 0.47], [-0.52, y, 0.47], 0); for (let i = 0; i < B.edge.length - 1; i++) tri([0, B.mid, z], [...B.edge[i + 1], z], [...B.edge[i], z], 5); box([0, y + 0.03, 0.64], [0.34, 0.06, 0.16], 1); }
    return done();
  },
  // what holds the canopy (C) of a helicopter: arches across it at z, no higher than top, and two thin rails (k: how thin) along it, which start at y and climb with it
  frames(C, sheet, arc, both) {
    const hoop = (z, wide, thick, m, top = 9) => { const k = C.at(z), n = 30, R = []; for (const [o, e] of [[0.004, 0.5], [0.004, -0.5], [-thick, -0.5], [-thick, 0.5], [0.004, 0.5]]) R.push(arc(n, t => { const x = lerp(1, -1, t) * k.w, y = Math.abs(t - 0.5) > 0.499 ? k.y : Math.min(k.up(Math.abs(x)), top); const l = Math.hypot(x, y - k.y + 0.25) || 1; return [x + x / l * o, y + (y - k.y + 0.25) / l * o, z + e * wide]; })); for (let i = 0; i < 4; i++) sheet([R[i], R[i + 1]], m, 1); };
    return [hoop, (z0, z1, y, up, k = 1, x0 = 0.20, x1 = 0.30) => both(s => { const L = []; for (let i = 0; i <= 12; i++) { const z = lerp(z0, z1, i / 12), c = C.at(z), x = lerp(x0, x1, i / 12); if (c) L.push([x, Math.min(c.up(x), y + (z - z0) * up), z]); } if (k < 1) L.unshift([x0, L[0][1] - 0.09, L[0][2] - 0.012]); const e = (dx, dy) => L.map(([x, y, z]) => [s * (x + dx), y + dy, z]), E = [[0.007, 0.004], [0.007, -0.014], [-0.009, -0.014], [-0.009, 0.004], [0.007, 0.004]].map(([a, b]) => e(a * k, b * k)); for (let i = 0; i < 4; i++) sheet([E[i], E[i + 1]], 0, s); })];
  },
  /* The front seat (mate.js): lower, right behind the nose, under a flat pane. A wide screen for the sight with a handle on either side, the map and the weapons beside
     it. Looking back you see the pilot over the wall behind you: that is the model itself */
  fore(id) {
    const { tri, quad, both, flip, sheet, box, arc, screen, done } = this.clay(), C0 = this.canopy(id), [dy, dz] = SPECS[id].front, C = { at(z) { const k = C0.at(z + dz); return k && { w: k.w, y: k.y - dy, up: x => k.up(x) - dy }; } }, T = -0.42, z1 = 0.42;
    // the hood, close under the glass, and the panel below it
    const lid = z => { const k = C.at(z); return k ? k.up(0.01) - 0.035 : -0.42; }, hood = []; for (const [z, d] of [[-0.72, 0.03], [-0.64, 0], [-0.56, 0.01], [-0.50, 0.055], [-0.480, 0.070], [-0.488, 0.082], [-0.52, 0.086]]) hood.push(arc(14, t => { const x = (t * 2 - 1) * 0.345, q = Math.abs(x) / 0.345; return [x, lid(z) - d - 0.105 * Math.pow(q, 2.2), z - 0.02 * q * q]; })); sheet(hood, 0, 1);
    const top = lid(-0.50) - 0.08, pz = y => -0.525 + (y - top) * -0.43, lip = x => top - 0.105 * Math.pow(Math.abs(x) / 0.345, 2.2); sheet([-1.0, -0.72, null].map(y => arc(14, t => { const x = (t * 2 - 1) * 0.345, Y = y === null ? lip(x) : y; return [x, Y, pz(Y)]; })), 1, -1); const y0 = top - 0.135; screen(1, 0, y0, pz(y0) + 0.012, 0.212, T, 0.040); both(s => screen(s < 0 ? 0 : 2, s * 0.222, y0 - 0.012, pz(y0 - 0.012), 0.150, T, 0.024));
    both(s => { for (let i = 0; i < 5; i++) box([s * (0.164 + i * 0.029), y0 - 0.108, pz(y0 - 0.108) + 0.012], [0.017, 0.014, 0.014], i % 3 ? 4 : 3, T);
      // the handles: a bar out of the panel, a grip, its buttons
      box([s * 0.138, y0 - 0.125, pz(y0) + 0.075], [0.022, 0.022, 0.14], 3); box([s * 0.138, y0 - 0.085, pz(y0) + 0.140], [0.030, 0.105, 0.036], 0, -0.25); box([s * 0.138, y0 - 0.030, pz(y0) + 0.128], [0.040, 0.020, 0.044], 3, -0.25); box([s * 0.138, y0 - 0.016, pz(y0) + 0.122], [0.012, 0.010, 0.012], s > 0 ? 7 : 4); });
    // the rim all round, the walls, the consoles
    const rim = []; for (let i = 0; i <= 16; i++) { const z = lerp(-0.72, z1, i / 16), k = C.at(z); if (k) rim.push([z, k.w, k.y]); } both(s => {
      sheet(rim.map(([z, w, y]) => [[w - 0.040, y - 0.10], [w - 0.040, y + 0.018], [w - 0.032, y + 0.034], [w - 0.012, y + 0.040], [w + 0.012, y + 0.036], [w + 0.028, y + 0.018], [w + 0.032, y - 0.06]].map(([x, h]) => [s * x, h, z])), 5, -s); sheet(rim.map(([z, w, y]) => [[w - 0.040, y - 0.05], [w - 0.050, y - 0.16], [0.385, -0.95]].map(([x, h]) => [s * x, h, z])), 1, -s);
      quad(...flip(s, [s * 0.235, -0.84, z1], [s * 0.400, -0.84, z1], [s * 0.400, -0.84, -0.50], [s * 0.235, -0.84, -0.50]), 1); quad(...flip(-s, [s * 0.235, -0.84, z1], [s * 0.235, -0.84, -0.50], [s * 0.235, -1.25, -0.50], [s * 0.235, -1.25, z1]).reverse(), 1); for (let i = 0; i < 3; i++) { box([s * 0.318, -0.830, -0.34 + i * 0.22], [0.142, 0.024, 0.185], 3); for (let j = 0; j < 6; j++) box([s * (0.272 + (j % 3) * 0.045), -0.812, -0.38 + i * 0.22 + (j > 2 ? 0.08 : 0)], [0.016, 0.018, 0.016], 4); }
      box([s * (rim[9][1] - 0.047), rim[9][2] - 0.075, rim[9][0]], [0.018, 0.018, 0.14], s > 0 ? 6 : 5);
    });
    const [hoop, rails] = this.frames(C, sheet, arc, both); hoop(z1 - 0.02, 0.052, 0.030, 0); rails(-0.66, z1 - 0.02, 9, 0, 0.55, 0.27, 0.36);
    // the seat, the floor, and the wall behind it
    box([0, -0.02, 0.34], [0.24, 0.24, 0.09], 0, 0.1); box([0, -0.54, 0.355], [0.42, 0.74, 0.11], 0, 0.14); both(s => box([s * 0.140, -0.10, 0.365], [0.034, 0.44, 0.08], 5, 0.12)); quad([-0.5, -1.24, -0.75], [0.5, -1.24, -0.75], [0.5, -1.24, 0.5], [-0.5, -1.24, 0.5], 0);
    { const k = C.at(z1), w = k.w + 0.02, up = x => Math.min(k.up(Math.abs(x)) - 0.03, 0.13 - 0.34 * Math.pow(Math.abs(x) / w, 2.6)), row = (f, z) => arc(16, t => { const x = lerp(w, -w, t); return [x, f(x), z]; }); sheet([row(() => -1.25, z1 + 0.01), row(up, z1 + 0.01), row(x => up(x) + 0.012, z1 + 0.03), row(x => up(x) + 0.004, z1 + 0.10)], 0, 1); }
    return done();
  },
  // where the eye is, seen from the middle of the seat's own measure: jets sit a little further back than their model's pilot
  off: id => SPECS[id].kind === 'heli' ? [0, 0] : [0.02, -0.15],
  /* The canopy of a model, cut across at z (from the eye): w half as wide, y the rim it stands on, up(x) how high the glass is at x */
  canopy(id) {
    const M = Models.got[id], g = M.lods[0].glass.g, P = g.attributes.position.array, Q = g.index.array, e = M.info.points.eye, [dy, dz] = this.off(id); return { at(z) {
      const t = z + dz + e[2], L = []; for (let j = 0; j < Q.length; j += 3) for (let k = 0; k < 3; k++) { const u = Q[j + k] * 3, v = Q[j + (k + 1) % 3] * 3, a = P[u + 2] - t, b = P[v + 2] - t; if (a * b >= 0) continue; const f = a / (a - b), x = P[u] + (P[v] - P[u]) * f; if (x > -0.002) L.push([x, P[u + 1] + (P[v + 1] - P[u + 1]) * f - e[1] - dy]); } if (L.length < 3) return null;
      L.sort((a, b) => a[0] - b[0] || b[1] - a[1]); const [w, y] = L[L.length - 1]; return { w, y, up(x) { for (let i = 1; i < L.length; i++) if (L[i][0] >= x) { const [a, b] = [L[i - 1], L[i]], d = b[0] - a[0]; return d > 1e-6 ? lerp(a[1], b[1], (x - a[0]) / d) : Math.max(a[1], b[1]); } return y; } };
    } };
  },
  /* Where the canopy ends, the skin closes again behind the pilot's head. Cut through the model just behind that place: the outline of its back from the right
     side over the top to the left, as seen from the eye (without it one could look into the empty jet). rim: the lower edge of the canopy, from the front to
     that place: [z, half as wide, y]. mid: the height the outline is measured round */
  behind(id) {
    const M = Models.got[id], L = M.lods[0]; if (!L.glass) return null; const e = M.info.points.eye, [dy, dz] = this.off(id), G = L.glass.g.attributes.position.array, p = L.body.g.attributes.position.array, I = L.body.g.index.array, mid = dz ? -0.32 : -0.46; let end = -1e9; for (let i = 2; i < G.length; i += 3) end = Math.max(end, G[i]);
    const at = end + 0.05, n = 28, R = new Float32Array(n + 1); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const u = I[i + k] * 3, v = I[i + (k + 1) % 3] * 3, a = p[u + 2] - at, b = p[v + 2] - at; if (a * b >= 0) continue; const f = a / (a - b), x = p[u] + (p[v] - p[u]) * f, y = p[u + 1] + (p[v + 1] - p[u + 1]) * f - e[1] - dy - mid, r = Math.hypot(x, y); if (y < 0 || r > (dz ? 0.95 : 0.72)) continue; const j = Math.round(Math.atan2(y, x) / Math.PI * n); R[j] = Math.max(R[j], r); R[n - j] = Math.max(R[n - j], r); }
    for (let i = 0; i <= n; i++) if (!R[i]) { let a = i, b = i; while (a > 0 && !R[a]) a--; while (b < n && !R[b]) b++; R[i] = Math.max(R[a], R[b]) || 0.4; } const edge = Array.from(R, (r, i) => [Math.cos(i / n * Math.PI) * r, Math.sin(i / n * Math.PI) * r + mid]), z = at - e[2] - dz - 0.03, C = this.canopy(id), rim = [];
    for (let i = 0; i <= 16; i++) { const zc = lerp(-0.95, z - 0.08, i / 16), k = C.at(zc); if (k) rim.push([zc, Math.max(0.53, k.w + 0.01), Math.min(-0.28, k.y)]); } if (rim.length) rim.push([z, rim[rim.length - 1][1], rim[rim.length - 1][2]]); return { z, edge, rim, mid };
  },
  // the canopy itself and the sight glass: only what they reflect
  glass() {
    const P = [], K = [], I = [], add = (R, k) => { const o = P.length / 3, w = R[0].length; R.forEach(r => r.forEach(p => { P.push(...p); K.push(k); })); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = o + i * w + j; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } };
    add(Array.from({ length: 13 }, (_, i) => { const t = i / 12, z = lerp(-1.85, 0.75, t), h = 0.86 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(t * 0.62 + 0.03, 0, 1))), 0.62); return Array.from({ length: 21 }, (_, j) => { const g = Math.PI * j / 20; return [Math.cos(g) * 0.52 * Math.min(1, 0.25 + h), -0.27 + Math.sin(g) * h, z]; }); }), 0);
    add([[[-0.142, -0.20, -0.86], [0.142, -0.20, -0.86]], [[-0.142, 0.110, -0.9565], [0.142, 0.110, -0.9565]]], 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  },
  GLASS: [[-0.142, -0.190, -0.863], [0.142, -0.190, -0.863], [0.142, 0.107, -0.955], [-0.142, 0.107, -0.955]],
  NEAR: 'vec4 near(vec4 v) { vec4 c = projectionMatrix * v; float z = -v.z, d = 20. * (z - .05) / 19.95; c.z = d * .02 - c.w; return c; }',

  init() {
    this.cv = document.createElement('canvas'); this.cv.width = 1152; this.cv.height = 384; this.cx = this.cv.getContext('2d'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 4;
    this.u = Object.assign({ uScr: { value: this.tex }, uSun: { value: v3() }, uGlow: { value: 1 }, uSill: { value: 0.25 }, uTone: { value: new THREE.Color() }, uDet: { value: Land3D.det.a }, uLitC: { value: 1 } }, U);
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `precision highp float; in vec3 aM; out vec3 vP, vN, vL, vA; ${this.NEAR} void main() { vP = position; vL = normal; vA = aM; vN = mat3(modelMatrix) * normal; gl_Position = near(modelViewMatrix * vec4(position, 1.)); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vP, vN, vL, vA; out vec4 o; uniform sampler2D uScr, uDet; uniform vec3 uSun, uTone; uniform float uGlow, uLitC, uSill; ${AIR_GLSL}
        // is the sun in here? follow its light back to where it crossed the sill
        float sunIn(vec3 p) { vec3 s = uSun; float tx = (sign(s.x) * .5 - p.x) / (abs(s.x) < 1e-3 ? 1e-3 : s.x), tz = ((s.z < 0. ? -.80 : .5) - p.z) / (abs(s.z) < 1e-3 ? 1e-3 : s.z); if (tx < 0.) tx = 9.; if (tz < 0.) tz = 9.; float t = min(tx, tz), y = p.y + s.y * t; return smoothstep(-.03, .03, y + uSill) * smoothstep(-.05, .1, s.y); }
        void main() { int m = int(vA.z + .5); vec3 V = normalize(-vP), N = normalize(vN), L = normalize(vL); if (dot(L, V) < 0.) { N = -N; L = -L; } vec3 c = vec3(.021, .022, .024); float g = .10, r = 18.; vec4 d = texture(uDet, vP.xz * 5.5 + vP.y * 3.1);
          if (m == 0) { c = vec3(.026, .027, .029) * (.7 + .6 * d.a); g = .05; r = 8.; } else if (m == 1) { c = uTone * (.85 + .3 * d.r); g = .06; r = 14.; } else if (m == 3) { c = vec3(.034); g = .14; r = 26.; } else if (m == 4) { c = vec3(.115, .118, .12); g = .15; r = 20.; } else if (m == 5) { c = uTone * 1.9 + .02; g = .25; r = 30.; } else if (m == 6) c = mod(floor((vP.z + vP.x + vP.y) * 70.), 2.) < .5 ? vec3(.75, .52, .03) : vec3(.02);
          float sh = sunIn(vP + L * .01) * uLitC, nl = max(dot(L, uSun), 0.), ao = mix(.16, 1., smoothstep(-.80, -.20, vP.y)) * (.55 + .45 * L.y); vec3 H = normalize(V + uSun); float sp = pow(max(dot(L, H), 0.), r) * g; vec3 R = reflect(-V, L); float fr = pow(1. - max(dot(L, V), 0.), 4.);
          vec3 e = c * (uSunE * nl * sh + uAmb * ao * 1.15 + uAmbLow * .25) + uSunE * sp * sh + uAmb * fr * .10 * ao;
          if (m == 2) { vec3 t = texture(uScr, vA.xy).rgb; e = t * t * uGlow * .85 + uAmb * (.010 + fr * .20) + uSunE * sh * (.004 + pow(max(dot(L, H), 0.), 240.) * .4); } else if (m == 7) e = vec3(1., .34, .05) * uGlow * .9;
          o = vec4(e, 1.); }` });
    this.gm = fxMat(`in float aK; out vec3 vP, vN, vL; out float vK; ${this.NEAR} void main() { vP = position; vL = normal; vN = mat3(modelMatrix) * normal; vK = aK; gl_Position = near(modelViewMatrix * vec4(position, 1.)); }`,
      `in vec3 vP, vN, vL; in float vK; uniform float uGlow; uniform mat4 uIn; void main() { if (vK < .5 && texture(tDepth, gl_FragCoord.xy / uRes).r < .0102) discard; vec3 V = normalize(-vP), L = normalize(vL), N = normalize(vN), D = normalize(mat3(uIn) * vP); float f = .02 + .98 * pow(1. - abs(dot(L, V)), 5.); vec3 col;
        if (vK > .5) col = vec3(.10, .34, .16) * uGlow * .020 + uAmb * .012; else { vec3 r = reflect(D, N); float s = max(dot(D, uSunDir), 0.); col = skyAt(normalize(vec3(r.x, abs(r.y) * .8 + .05, r.z))) * min(f, .28) * .5 + uSunE * (pow(s, 90.) * .010 + pow(s, 12.) * .0035); } o = vec4(col, 0.); }`, { add: 1, uniforms: { uGlow: this.u.uGlow, uIn: { value: new THREE.Matrix4() } } });
    this.pane = new THREE.Mesh(this.glass(), this.gm); this.pane.frustumCulled = false; this.pane.renderOrder = 30; this.pane.visible = false; fxScene.add(this.pane);
  },
  // (key: the vehicle, with a + behind it for a helicopter's front seat)
  mesh(id, key = id) { if (!this.u) this.init(); if (!Models.got[id]) return null; if (!this.sets[key]) { const m = new THREE.Mesh(key === id ? this.shape(id) : this.fore(id), this.mat); m.frustumCulled = false; m.renderOrder = 15; m.visible = false; scene.add(m); this.sets[key] = m; } return this.sets[key]; }, key: G => G.me.spec.id + (G.gunner ? '+' : ''),

  // every frame: where it is, how the light falls in, what the screens say
  update(G, show, q) {
    const p = G.me, key = p && this.key(G); if (this.was && (!show || this.was !== key)) { this.sets[this.was].visible = false; this.pane.visible = false; this.was = null; } const id = p.spec.id, m = show ? this.mesh(id, key) : null; this.on = !!m; if (!m) return; this.was = key; const heli = p.kind === 'heli'; m.visible = true; this.pane.visible = !heli;
    for (const o of [m, this.pane]) { o.position.copy(this.at); o.quaternion.copy(q); } this.gm.uniforms.uIn.value.makeRotationFromQuaternion(q); this.u.uSun.value.copy(Gfx.sun).applyQuaternion(_dq.copy(q).conjugate()); this.u.uGlow.value = 1 / Gfx.exposure; this.u.uLitC.value = p.view && p.view.lit !== undefined ? p.view.lit : 1; const f = !heli && SPECS[id].gen === 'Near future'; this.u.uSill.value = heli ? 0.6 : 0.25; this.u.uTone.value.setRGB(...(heli ? [0.040, 0.042, 0.040] : f ? [0.045, 0.048, 0.052] : id === 'jackal' || id === 'mastiff' ? [0.05, 0.115, 0.115] : [0.085, 0.092, 0.098]), THREE.LinearSRGBColorSpace);
    if (G.time - (this.drawn || -9) > 0.07 || G.time < this.drawn) { this.drawn = G.time; this.screens(G, p, f); this.tex.needsUpdate = true; }
  },
  screens(G, p, fut) {
    const x = this.cx, S = 384, W = G.world, main = fut ? '#7fe4ff' : '#7dff9a', dim = fut ? '#2c6f86' : '#2f7a45', red = '#ff5b45', amb = '#ffc24a', blue = '#8fc7ff'; x.fillStyle = fut ? '#04121a' : '#03110a'; x.fillRect(0, 0, S * 3, S); const page = (i, f) => { x.save(); x.translate(i * S + S / 2, S / 2); x.beginPath(); x.rect(-S / 2, -S / 2, S, S); x.clip(); x.scale(S / 200, S / 200); f(); x.restore(); }; const T = (s, X, Y, z = 11, c = main, al = 'center') => { x.font = `700 ${z}px B612, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = c; x.fillText(s, X, Y); }, L = (c, w, f) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); f(); x.stroke(); };
    // who is where, nose up
    const real = G.real; if (Field3D.on && W.field) page(0, () => this.chart(G, p, x, T, L, { dim, main, red, blue })); else page(0, () => { const R = 82, k = R / (real ? 10000 : 6000), h = Math.atan2(p.vh.x, -p.vh.z), co = Math.cos(-h), si = Math.sin(-h); for (const r of [R, R * 0.667, R * 0.333]) L(dim, 1, () => x.arc(0, 8, r, 0, TAU)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - h; L(dim, i % 3 ? 1 : 2, () => { x.moveTo(Math.sin(a) * (R - 5), 8 - Math.cos(a) * (R - 5)); x.lineTo(Math.sin(a) * R, 8 - Math.cos(a) * R); }); if (i % 3 === 0) T('NESW'[i / 3], Math.sin(a) * (R - 13), 8 - Math.cos(a) * (R - 13), 9, dim); }
      const at = v => { const dx = v.x - p.pos.x, dz = v.z - p.pos.z; return [(dx * co - dz * si) * k, (dx * si + dz * co) * k + 8]; };
      // (flying by hand: as far as the radar looks, who is looking at me with his, and what is on its way to me)
      if (real) { const a = Stick.RADAR[1]; L(dim, 1.4, () => { for (const s of [-1, 1]) { x.moveTo(0, 8); x.lineTo(Math.sin(a) * R * s, 8 - Math.cos(a) * R); } }); T(settings.units === 'us' ? '5 mi' : '10 km', -88, 88, 8.5, dim, 'left'); for (const q of W.units) if (q.alive && !q.gone && q.team !== p.team && q.locked && q.tgt === p) { const [X, Y] = at(q.pos), l = Math.hypot(X, Y - 8) || 1; L(red, 3, () => { x.moveTo(X / l * R * 0.55, 8 + (Y - 8) / l * R * 0.55); x.lineTo(X / l * R, 8 + (Y - 8) / l * R); }); } for (const m of W.missiles) if (m.tgt === p && !m.lost) { const [X, Y] = at(m.pos), l = Math.hypot(X, Y - 8) || 1, f = Math.min(1, (R - 4) / l); x.fillStyle = Math.floor(G.time * 8) % 2 ? '#fff' : red; x.beginPath(); x.arc(X * f, 8 + (Y - 8) * f, 4.6, 0, TAU); x.fill(); } }
      for (const q of W.units) { if (q === p || !q.alive || q.gone || real && !Stick.known(p, q, W)) continue; const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z; let X = (dx * co - dz * si) * k, Y = (dx * si + dz * co) * k; const l = Math.hypot(X, Y); if (l > R - 4) { X *= (R - 4) / l; Y *= (R - 4) / l; } const b = Math.atan2(q.vh.x, -q.vh.z) - h; x.save(); x.translate(X, Y + 8); if (q === p.tgt) L('#fff', 1.4, () => x.arc(0, 0, 9, 0, TAU)); x.rotate(b); x.fillStyle = q.team !== p.team ? red : blue; x.beginPath(); x.moveTo(0, -7); x.lineTo(4.4, 5); x.lineTo(-4.4, 5); x.fill(); x.restore(); } L(main, 2, () => { x.moveTo(0, 0); x.lineTo(5, 15); x.lineTo(0, 12); x.lineTo(-5, 15); x.closePath(); }); T(String(Math.round(((h / DEG) + 360) % 360)).padStart(3, '0'), 0, -87, 13); });
    // in front of a gunner: what he has picked, how far away it is, and whether a missile sees it. For everybody else the horizon
    const front = G.gunner, hand = G.hand; if (front) page(1, () => {
      const q = hand.gt && hand.gt.alive && !hand.gt.gone ? hand.gt : null, v = q && this.views(q); T(Hover.open ? '' : Units.dist(Hover.range), -92, -86, 13, main, 'left'); T(`${Hover.ZOOMS[Hover.step || Hover.last]}x`, 92, -86, 13, dim, 'right'); L(dim, 1.4, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) { x.moveTo(a * 78, b * 44); x.lineTo(a * 78, b * 58); x.lineTo(a * 64, b * 58); } x.moveTo(-8, 0); x.lineTo(-20, 0); x.moveTo(8, 0); x.lineTo(20, 0); x.moveTo(0, -8); x.lineTo(0, -20); x.moveTo(0, 8); x.lineTo(0, 20); });
      if (!q) { T('NO TARGET', 0, 84, 13, dim); return; } if (v) { x.globalAlpha = 0.85; x.drawImage(v, -52, -52, 104, 104); x.globalAlpha = 1; } const lock = hand.gLocked, k = hand.gLock; T(q.spec.n, -92, 84, 13, main, 'left'); T(Units.dist(q.pos.distanceTo(p.pos)), 92, 84, 13, main, 'right'); if (k > 0.02) { const a = lerp(84, 40, k); L(lock ? red : main, lock ? 3 : 1.8, () => { x.moveTo(0, -a); x.lineTo(a, 0); x.lineTo(0, a); x.lineTo(-a, 0); x.closePath(); }); } if (lock) T('LOCK', 0, -72, 17, red);
    }); else page(1, () => { const r = 74, pitch = Math.asin(clamp(p.f.y, -1, 1)), roll = Math.atan2(p.r.y, p.u.y); x.save(); x.translate(0, 4); x.beginPath(); x.arc(0, 0, r, 0, TAU); x.clip(); x.rotate(roll); const y = pitch / DEG * 2.3; x.fillStyle = fut ? '#174b78' : '#1f5f98'; x.fillRect(-120, -400, 240, 400 + y); x.fillStyle = '#5b4327'; x.fillRect(-120, y, 240, 400); L('#fff', 2, () => { x.moveTo(-120, y); x.lineTo(120, y); }); for (let d = -80; d <= 80; d += 10) if (d) { const Y = y - d * 2.3, w = d % 20 ? 14 : 24; if (Math.abs(Y) < r) { L('#fff', 1.2, () => { x.moveTo(-w, Y); x.lineTo(w, Y); }); if (d % 20 === 0) T(String(Math.abs(d)), w + 10, Y, 8, '#fff'); } } x.restore(); L(amb, 3.4, () => { x.moveTo(-34, 4); x.lineTo(-12, 4); x.lineTo(-6, 11); x.moveTo(34, 4); x.lineTo(12, 4); x.lineTo(6, 11); }); L(dim, 1.5, () => x.arc(0, 4, r, 0, TAU)); T(String(Units.speed(p.V)), -96, -86, 15, main, 'left'); T(Units.alt(p.pos.y).toLocaleString('en-US'), 96, -86, 15, main, 'right'); T(p.gs.toFixed(1) + ' G', 0, 90, 12, p.gs > 8 ? red : main); });
    // weapons and damage
    page(2, () => { const J = p.spec, f = p.hp / p.hpMax, col = f > 0.66 ? main : f > 0.33 ? amb : red; if (p.view) { x.globalAlpha = 0.9; x.drawImage(Hud.state(p, main), -52, -70, 104, 104); x.globalAlpha = 1; } if (p.store) { const K = front ? ['agm'] : G.arms(p); K.forEach((k, i) => { const on = hand.arm === k, n = k === 'heat' ? p.msl : p.store[k], X = -92 + i * 184 / K.length, w = 184 / K.length - 4; x.fillStyle = on ? dim : 'rgba(0,0,0,0)'; x.fillRect(X, -97, w, 17); L(n ? main : red, 1, () => x.rect(X, -97, w, 17)); T({ heat: 'HEAT', agm: 'GND', rkt: 'RKT', bomb: 'BOMB' }[k] + ' ' + n, X + w / 2, -88, 9.5, n ? main : red); }); if (p.locked && hand.arm === 'heat' || hand.gLocked && hand.arm === 'agm') T('LOCK', 70, -58, 13, red); }
      else { for (let i = 0; i < J.msl; i++) { const X = -78 + (i % 2) * 156, Y = -48 + (i >> 1) * 34; L(i < p.msl ? main : dim, i < p.msl ? 4 : 1.4, () => { x.moveTo(X, Y - 11); x.lineTo(X, Y + 11); x.moveTo(X - 5, Y + 11); x.lineTo(X + 5, Y + 11); }); } T(p.locked ? 'LOCK' : p.msl ? 'SEEK' : 'RELOAD', 0, -86, 13, p.locked ? red : p.msl ? main : amb); } if (front || !p.mate) T('GUN ' + Math.round(p.ammo), -88, 62, 13, p.ammo > 60 ? main : red, 'left'); if (!front) T('FLR ' + p.flr, 88, 62, 13, p.flr ? main : red, 'right'); x.fillStyle = dim; x.fillRect(-88, 76, 176, 9); x.fillStyle = col; x.fillRect(-88, 76, 176 * f, 9); });
  },
  // the picked one on the gunner's screen, in the screen's green: a tank from the side, an aircraft from above
  views(q) { const m = (TANKS[q.spec.id] ? TankModels : Models).got[q.spec.id]; return m ? Hud.tinted(m, '#7dff9a') : null; },
  /* The left screen over a battlefield: the map, turned so that the nose points up. Zones, friends, what somebody on your side can see, what is marked, and (in a
     jet by hand) the line behind which there are new weapons */
  chart(G, p, x, T, L, col) {
    const W = G.world, B = G.battle, F = FIELD, heli = p.kind === 'heli', wide = heli ? 1500 : 3200, k = 100 / wide, h = Math.atan2(p.f.x, -p.f.z), y0 = 26, TH = TankHud; if (TH.landOf !== W) { TH.landOf = W; TH.land = TH.paper(W); }
    x.save(); x.translate(0, y0); x.rotate(-h); x.scale(k, k); x.translate(-p.pos.x, -p.pos.z); x.globalAlpha = 0.62; x.drawImage(TH.land, F.X0, F.Z0, F.S, F.S); x.globalAlpha = 1; const u = 1 / k;
    const b = W.baseOf(p); if (b) { x.strokeStyle = '#7dff9a'; x.lineWidth = 2 * u; x.setLineDash([7 * u, 5 * u]); x.beginPath(); x.moveTo(F.X0 - 4000, b.z); x.lineTo(F.X0 + F.S + 4000, b.z); x.stroke(); x.setLineDash([]); }
    for (const z of B.zones || []) { x.beginPath(); x.arc(z.x, z.z, Math.max(z.r, 9 * u), 0, TAU); x.fillStyle = z.own < 0 ? 'rgba(230,240,230,.24)' : z.own === p.team ? 'rgba(90,170,255,.40)' : 'rgba(255,80,60,.40)'; x.fill(); } x.restore();
    const at = v => { const X = (v.x - p.pos.x) * k, Y = (v.z - p.pos.z) * k; return [X * Math.cos(-h) - Y * Math.sin(-h), X * Math.sin(-h) + Y * Math.cos(-h) + y0]; }, inside = ([X, Y], m = 94) => Math.abs(X) < m && Math.abs(Y) < m;
    for (const z of B.zones || []) { let [X, Y] = at(z); const m = Math.max(1, Math.abs(X) / 90, Math.abs(Y - 0) / 88); X /= m; Y /= m; T(z.k, X, Y, 12, z.own < 0 ? '#fff' : z.own === p.team ? col.blue : col.red); }
    for (const q of W.units) { if (q === p || !q.alive || q.gone || q.team !== p.team && q.seenBy === false) continue; const P = at(q.pos); if (!inside(P)) continue; const foe = q.team !== p.team, a = Math.atan2(q.f.x, -q.f.z) - h; x.save(); x.translate(...P); x.rotate(a); x.fillStyle = foe ? col.red : col.blue; x.beginPath(); if (q.K.air) { x.moveTo(0, -6); x.lineTo(4, 4); x.lineTo(-4, 4); } else x.rect(-3, -4.2, 6, 8.4); x.fill(); x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1; x.stroke(); x.restore(); if (q === G.hand.gt || q === p.tgt) L('#fff', 1.5, () => x.arc(P[0], P[1], 8, 0, TAU)); }
    for (const m of W.marks) { if (m.team !== p.team) continue; const [X, Y] = at(m.pos); if (inside([X, Y])) L('#ffd23f', 1.8, () => { x.moveTo(X, Y - 8); x.lineTo(X + 8, Y); x.lineTo(X, Y + 8); x.lineTo(X - 8, Y); x.closePath(); }); }
    for (const m of W.missiles) if (m.tgt === p && !m.lost) { let [X, Y] = at(m.pos); const q = Math.max(1, Math.abs(X) / 92, Math.abs(Y) / 92); X /= q; Y /= q; x.fillStyle = Math.floor(G.time * 8) % 2 ? '#fff' : col.red; x.beginPath(); x.arc(X, Y, 4.6, 0, TAU); x.fill(); }
    L(col.main, 2.2, () => { x.moveTo(0, y0 - 9); x.lineTo(6, y0 + 7); x.lineTo(0, y0 + 3); x.lineTo(-6, y0 + 7); x.closePath(); }); x.fillStyle = 'rgba(2,14,8,.75)'; x.fillRect(-22, -98, 44, 16); T(String(Math.round((h / DEG + 360) % 360)).padStart(3, '0'), 0, -89, 13, col.main);
  },
  // what the sight glass shows, on top of the picture: a pitch ladder and where the jet is really going
  ladder(H, p) {
    const x = H.x, s = H.s, o = {}, q = p.rq || p.q; x.save(); x.beginPath(); let ok = true; this.GLASS.forEach((g, i) => { _p6.set(...g).applyQuaternion(q).add(this.at); H.at(_p6, o); if (!o.front && _p6.sub(camera.position).dot(Cam.look) < 0) ok = false; i ? x.lineTo(o.x, o.y) : x.moveTo(o.x, o.y); }); if (!ok) { x.restore(); return; } x.closePath(); x.clip(); const col = '#9dffb0', line = (w, f) => { x.beginPath(); f(); x.strokeStyle = col; x.lineWidth = w * s; x.stroke(); }; x.globalAlpha = 0.85; const h = Math.atan2(p.f.x, -p.f.z), P = (e, a) => { _p6.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(900).add(camera.position); H.at(_p6, o); return o.front ? [o.x, o.y] : null; }, c = Math.max(0.2, Math.cos(Math.asin(clamp(p.f.y, -1, 1))));
    for (let d = -85; d <= 85; d += 5) { const e = d * DEG; if (Math.abs(e - Math.asin(clamp(p.f.y, -1, 1))) > 0.2) continue; const w0 = 0.012 / c, w1 = (d ? 0.045 : 0.09) / c; for (const k of [-1, 1]) { const a = P(e, h + k * w0), b = P(e, h + k * w1); if (a && b) { if (d < 0) x.setLineDash([5 * s, 4 * s]); line(1.3, () => { x.moveTo(...a); x.lineTo(...b); }); x.setLineDash([]); if (d && k > 0) { x.fillStyle = col; x.font = `700 ${9.5 * s}px B612, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(String(Math.abs(d)), b[0] + 3 * s, b[1]); } } } }
    _p6.copy(p.vh).multiplyScalar(900).add(camera.position); H.at(_p6, o); if (o.front) line(1.5, () => { x.arc(o.x, o.y, 5 * s, 0, TAU); x.moveTo(o.x + 5 * s, o.y); x.lineTo(o.x + 13 * s, o.y); x.moveTo(o.x - 5 * s, o.y); x.lineTo(o.x - 13 * s, o.y); x.moveTo(o.x, o.y - 5 * s); x.lineTo(o.x, o.y - 11 * s); }); x.restore();
  },
  at: v3()
};
