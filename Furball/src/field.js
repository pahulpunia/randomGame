/* The battlefields: one spot on each map, 2.3 km square, made fine enough to drive on. Works out the ground (every 2.25 m), roads, villages,
   woods, rocks and walls from a short plan (SITES), always the same way, so everybody online stands on the same hill. No graphics here
   (field3d.js draws it): tanks drive on groundAt(), bump into FIELD.near(), hide behind FIELD.block(), and computer drivers follow FIELD.flow().

   In a plan x runs along the line of the zones and z from one side to the other: the Cats start at +z, the Hounds at -z. Hills and woods are the
   same turned half round, so that neither side has the better ground. */
'use strict';
const FIELD = {
  N: 1024, C: 2.25, S: 1024 * 2.25, on: false, site: null, id: null, H: null, M: null, X0: 0, Z0: 0, h0: 0, things: [], houses: [], trees: [], rocks: [], walls: [], roads: [], zones: [], spawns: [[], []], grid: null, flows: {},
  EDGE: 150                                                                // over this many metres it runs into the land round it
};
/* flat: how much of the land's own shape is left in the middle (0 none .. 1 all). hills: height of the big, middle and small ones.
   roads: points they go through (r: wide). village: [x, z, how far it reaches, houses]. farm: the same, looser. woods: [x, z, radius]. lines: hedges or
   rows of trees between two points. ridge: [x, z, x, z, height, width]. rocks: [x, z, reach, how many]. dips: [x, z, radius, depth].
   near: where the Cats start in a mission (mission.js). kennel: the middle of the Hounds' camp, which only stands there in the mission of that name. */
const SITES = {
  isles: {
    n: 'Catnip Fields', d: 'Green hills, hedges and a village in the middle of it all.', at: [-9234, -16686], flat: 0.42, hills: [9, 4.4, 1.5], style: 'cottage', trees: ['oak', 'ash'], bush: 'bush',
    zones: [['A', 'Farm', -430, 46], ['B', 'Village', 0, 0], ['C', 'Windmill hill', 430, -46]], spawn: [[-330, 690], [40, 720], [380, 660]], near: [[-290, 430], [20, 452], [335, 440]], kennel: [0, -610],
    roads: [[[-40, 1010], [-10, 700], [22, 420], [6, 180], [0, 0], [-6, -180], [-22, -420], [10, -700], [40, -1010]], [[-1010, 90], [-700, 60], [-430, 46], [-210, 16], [0, 0], [210, -16], [430, -46], [700, -60], [1010, -90]], [[-430, 46], [-400, 300], [-330, 560], [-10, 700]], [[430, -46], [400, -300], [330, -560], [10, -700]]],
    village: [0, 0, 150, 26], farms: [[-430, 46, 70, 6], [430, -46, 60, 4], [250, 330, 45, 3], [-250, -330, 45, 3]], mill: [452, -78], woods: [[-640, 330, 170], [640, -330, 170], [180, 300, 80], [-180, -300, 80], [-250, 640, 110], [250, -640, 110], [720, 380, 210], [-720, -380, 210], [-120, 470, 60], [120, -470, 60]],
    ridge: [[-250, 190, -90, 260, 8, 46], [90, -260, 250, -190, 8, 46], [120, 120, 290, 200, 6, 40], [-290, -200, -120, -120, 6, 40], [-560, -80, -470, -210, 9, 50], [470, 210, 560, 80, 9, 50]], dips: [[-120, 150, 30, 3.2], [120, -150, 30, 3.2], [300, 90, 44, 5], [-300, -90, 44, 5]],
    lines: 22, rocks: [[430, -90, 60, 10], [-560, -120, 60, 8], [560, 120, 60, 8], [200, 520, 70, 6], [-200, -520, 70, 6]], bales: 34, craters: 22
  },
  peaks: {
    n: 'Cold Nose Pass', d: 'A snowed-in village under the peaks. Pines to hide in, ice underfoot.', at: [-7794, -2520], flat: 0.13, hills: [11, 5, 1.4], style: 'chalet', trees: ['pine', 'pine2'], bush: 'pine2',
    zones: [['A', 'Sawmill', -420, -60], ['B', 'Village', 0, 0], ['C', 'Radio mast', 420, 60]], spawn: [[-360, 670], [0, 710], [350, 690]], near: [[-330, 480], [-22, 440], [430, 335]], kennel: [-10, -610],
    roads: [[[60, 1010], [30, 700], [-30, 430], [-8, 190], [0, 0], [8, -190], [30, -430], [-30, -700], [-60, -1010]], [[-1010, -200], [-720, -110], [-420, -60], [-200, -10], [0, 0], [200, 10], [420, 60], [720, 110], [1010, 200]], [[-420, -60], [-440, 220], [-360, 520], [30, 700]], [[420, 60], [440, -220], [360, -520], [-30, -700]]],
    village: [0, 0, 130, 20], farms: [[-420, -60, 60, 5], [420, 60, 50, 3], [210, -350, 40, 2], [-210, 350, 40, 2]], mast: [446, 92], woods: [[-660, 280, 200], [660, -280, 200], [-190, 250, 100], [190, -250, 100], [230, 520, 120], [-230, -520, 120], [700, 420, 230], [-700, -420, 230], [-560, -230, 90], [560, 230, 90], [260, 180, 60], [-260, -180, 60]],
    ridge: [[-300, 130, -140, 200, 9, 44], [140, -200, 300, -130, 9, 44], [90, 200, 260, 280, 8, 46], [-260, -280, -90, -200, 8, 46], [480, -120, 600, -40, 11, 50], [-600, 40, -480, 120, 11, 50]], dips: [[130, 130, 36, 4], [-130, -130, 36, 4], [330, -60, 46, 5], [-330, 60, 46, 5]],
    lines: 6, rocks: [[420, 110, 60, 12], [-420, -120, 60, 10], [120, 420, 90, 12], [-120, -420, 90, 12], [600, 60, 80, 12], [-600, -60, 80, 12]], bales: 0, craters: 16
  },
  mesa: {
    n: 'The Litter Box', d: 'Red sand, dry gullies and rocks as big as houses. Dust gives everyone away.', at: [-8046, -2520], flat: 0.8, hills: [8, 5.5, 1.7], style: 'adobe', trees: ['dry'], bush: 'scrub',
    zones: [['A', 'Quarry', -430, 0], ['B', 'Trading post', 0, 0], ['C', 'Old wells', 430, 0]], spawn: [[-350, 690], [0, 700], [350, 690]], near: [[-300, 430], [16, 436], [305, 450]], kennel: [34, -610],
    roads: [[[-90, 1010], [-60, 700], [20, 420], [10, 170], [0, 0], [-10, -170], [-20, -420], [60, -700], [90, -1010]], [[-1010, -60], [-700, -30], [-430, 0], [-200, 14], [0, 0], [200, -14], [430, 0], [700, 30], [1010, 60]]],
    village: [0, 0, 115, 18], farms: [[-430, 0, 60, 3], [430, 0, 60, 4], [-200, 340, 45, 3], [200, -340, 45, 3]], woods: [],
    ridge: [[-270, 150, -120, 210, 9, 40], [120, -210, 270, -150, 9, 40], [150, 170, 300, 230, 10, 44], [-300, -230, -150, -170, 10, 44], [-560, 90, -440, 190, 12, 46], [440, -190, 560, -90, 12, 46], [-60, 360, 80, 330, 7, 40], [-80, -330, 60, -360, 7, 40]], dips: [[-430, 0, 58, 7], [150, 60, 34, 4], [-150, -60, 34, 4], [320, 120, 50, 6], [-320, -120, 50, 6]],
    gully: [[[-900, 260], [-600, 330], [-330, 270], [-60, 300], [180, 250], [420, 330], [900, 240]], [[900, -260], [600, -330], [330, -270], [60, -300], [-180, -250], [-420, -330], [-900, -240]]],
    lines: 0, rocks: [[-300, 60, 120, 16], [300, -60, 120, 16], [-120, 230, 90, 10], [120, -230, 90, 10], [260, 300, 110, 14], [-260, -300, 110, 14], [620, 60, 130, 14], [-620, -60, 130, 14], [0, 520, 120, 12], [0, -520, 120, 12], [560, 480, 160, 14], [-560, -480, 160, 14]], bales: 0, craters: 16, bushes: 900
  }
};
// the camp: half its width and depth, and what stands where, counted from its middle: [what, x, z, which way its front looks (x, z)]
const KENNEL = { hx: 94, hz: 76, forts: [['radar', -56, -40, 0.3, 1], ['fuel', 57, 28, -1, 0.2], ['depot', -57, 28, 1, 0.1], ['hq', 50, -42, -0.5, 1]], huts: [[-27, -14, 0], [-27, -33, 0], [28, -8, 0], [27, 14, 0], [-28, 44, 0]], towers: [[-86, 68], [86, 68], [-86, -68], [17, 71], [86, -66]], bags: [[-70, 72, 9, 0], [-46, 73, 9, 0], [38, 73, 9, 0], [64, 72, 9, 0], [-17, 66, 6, 1], [14, 60, 6, 1], [-36, 6, 7, 1], [36, -26, 7, 1], [-80, -6, 8, 1], [82, -10, 8, 1], [-20, -72, 7, 0], [30, -72, 7, 0]] };
// smooth noise about -1 .. 1 (a grid of random slopes)
const nzP = (() => { const r = rng(4711), p = new Uint8Array(512), g = new Float32Array(512); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), k = p[i]; p[i] = p[j]; p[j] = k; } for (let i = 0; i < 256; i++) { p[i + 256] = p[i]; const a = i / 256 * TAU; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); } return { p, g }; })();
function nz(x, y) {
  const P = nzP.p, G = nzP.g, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = i & 255, b = j & 255, A = P[a] + b & 255, B = P[a + 1 & 255] + b & 255, su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const k = (h, x, y) => G[h * 2] * x + G[h * 2 + 1] * y, a0 = k(P[A], u, v), a1 = k(P[B], u - 1, v), b0 = k(P[A + 1 & 255], u, v - 1), b1 = k(P[B + 1 & 255], u - 1, v - 1), p = a0 + (a1 - a0) * su, q = b0 + (b1 - b0) * su; return (p + (q - p) * sv) * 1.5;
}
// the same number for a place every time
const hash2 = (x, z) => { let h = Math.imul(Math.round(x * 8), 374761393) + Math.imul(Math.round(z * 8), 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

Object.assign(FIELD, {
  // how much of the battlefield's own ground counts at a point: 1 inside, 0 where the rest of the map takes over
  share(x, z) { const e = Math.min(x - this.X0, z - this.Z0, this.X0 + this.S - this.C - x, this.Z0 + this.S - this.C - z); return e <= 0 ? 0 : e >= this.EDGE ? 1 : ss(0, this.EDGE, e); },
  // height, straight from the grid (world place)
  at(x, z) { const N = this.N, H = this.H, fx = clamp((x - this.X0) / this.C, 0, N - 1.001), fz = clamp((z - this.Z0) / this.C, 0, N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * N + i, b = a + N; return (H[a] * (1 - u) + H[a + 1] * u) * (1 - v) + (H[b] * (1 - u) + H[b + 1] * u) * v; },
  // which way is up at a point
  up(x, z, out) { const e = 1.6, a = groundAt(x - e, z) - groundAt(x + e, z), b = groundAt(x, z - e) - groundAt(x, z + e); return out.set(a, 2 * e, b).normalize(); },
  mat(x, z, k) { const N = this.N, i = clamp(Math.round((x - this.X0) / this.C), 0, N - 1), j = clamp(Math.round((z - this.Z0) / this.C), 0, N - 1); return this.M[(j * N + i) * 4 + k] / 255; },
  here(x, z) { return this.on && x > this.X0 + 20 && z > this.Z0 + 20 && x < this.X0 + this.S - 20 && z < this.Z0 + this.S - 20; },
  // plan coordinates <-> the world
  wx(x) { return x + this.cx; }, wz(z) { return z + this.cz; },

  /* Make it. base(x, z): the map's own height there. tell: how far along (0..1). camp: with the Hounds' camp on it */
  async make(id, base, tell = () => {}, camp = false) {
    const S = { ...SITES[id], camp: camp ? { x: SITES[id].kennel[0], z: SITES[id].kennel[1], ...KENNEL } : null }, N = this.N, C = this.C, half = N * C / 2; this.site = S; this.id = id; this.key = id + (camp ? '+camp' : ''); this.cx = S.at[0]; this.cz = S.at[1]; this.X0 = this.cx - half; this.Z0 = this.cz - half; const H = this.H = new Float32Array(N * N), M = this.M = new Uint8Array(N * N * 4), r = this.r = rng(id.length * 977 + 5);
    // the land's own shape, flattened towards the middle
    let s = 0, n = 0; for (let z = -700; z <= 700; z += 50) for (let x = -700; x <= 700; x += 50) { s += base(this.cx + x, this.cz + z); n++; } const h0 = this.h0 = s / n;
    const P = N / 4 + 1, B = new Float32Array(P * P); for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) B[j * P + i] = base(this.X0 + i * 4 * C, this.Z0 + j * 4 * C); await tell(0.1);
    const [A1, A2, A3] = S.hills, wide = this.coarse((x, z) => { const a = Math.max(0.12, 0.5 + nz(x / 610 + 3.3, z / 610 - 7.7)); return nz(x / 390, z / 390 + 9.1) * A1 * (0.6 + a) + nz(x / 172 + 41, z / 172) * A2 * a * 1.5 + nz(x / 64 + 7, z / 64 + 3) * A3 * (0.4 + a); }), own = (x, z) => wide(x, z) + nz(x / 23, z / 23 + 77) * 0.42 + nz(x / 8.5 + 5, z / 8.5) * 0.11;
    const O = this.spare(); for (let j = 0; j < N; j++) { const z = (j - N / 2) * C; for (let i = 0; i < N; i++) { const x = (i - N / 2) * C, a = Math.abs(x), b = Math.abs(z); if ((a > b ? a : b) * 0.6 + Math.hypot(x, z) * 0.4 < 1150) O[j * N + i] = own(x, z); } if ((j & 255) === 255) await tell(0.1 + 0.25 * j / N); }
    for (let j = 0; j < N; j++) {
      const z = (j - N / 2) * C; for (let i = 0; i < N; i++) {
        const x = (i - N / 2) * C, d = Math.hypot(x, z), fx = i / 4, fz = j / 4, a = i >> 2, b = j >> 2, u = fx - a, v = fz - b, o = b * P + a, land = (B[o] * (1 - u) + B[o + 1] * u) * (1 - v) + (B[o + P] * (1 - u) + B[o + P + 1] * u) * v;
        const k = lerp(S.flat, 1, ss(620, 1080, d)), out = 1 - ss(900, 1150, Math.max(Math.abs(x), Math.abs(z)) * 0.6 + d * 0.4), I = j * N + i; let h = h0 + (land - h0) * k; if (out > 0) h += out * (O[I] + (i && j ? O[N * N - I] : 0)) * 0.78; H[I] = h;
      }
    }
    this.shapes(S); this.lay(S); await tell(0.55); this.build(S, r); await tell(0.7); this.plant(S, r); this.paint(S); this.sort(); await tell(0.9); this.on = true; this.ways(); this.scout(); return this;
  },
  spare() { const n = this.N * this.N; return this.tmpO && this.tmpO.length === n ? this.tmpO.fill(0) : this.tmpO = new Float32Array(n); },
  // something smooth, worked out every 9 m and read in between: f(x, z) in plan coordinates
  coarse(f) { const N = this.N, C = this.C, n = N / 4 + 2, g = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = f((i * 4 - N / 2) * C, (j * 4 - N / 2) * C); const k = 1 / (4 * C), h = N / 8; return (x, z) => { const fx = clamp(x * k + h, 0, n - 1.01), fz = clamp(z * k + h, 0, n - 1.01), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * n + i; return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + n] * (1 - u) + g[o + n + 1] * u) * v; }; },
  // change the ground round a point: f(distance, height) gives the new one
  dent(x, z, R, f) { const N = this.N, C = this.C, H = this.H, i0 = Math.max(0, Math.ceil((x - R) / C + N / 2)), i1 = Math.min(N - 1, Math.floor((x + R) / C + N / 2)), j0 = Math.max(0, Math.ceil((z - R) / C + N / 2)), j1 = Math.min(N - 1, Math.floor((z + R) / C + N / 2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = (i - N / 2) * C, Z = (j - N / 2) * C, d = Math.hypot(X - x, Z - z); if (d < R) { const o = j * N + i; H[o] = f(d, H[o], X, Z); } } },
  // height in plan coordinates
  h(x, z) { return this.at(x + this.cx, z + this.cz); },
  mean(x, z, R) { let s = 0, n = 0; for (let a = 0; a < 12; a++) for (const k of [0.35, 0.75, 1]) { s += this.h(x + Math.cos(a / 12 * TAU) * R * k, z + Math.sin(a / 12 * TAU) * R * k); n++; } return s / n; },
  shapes(S) {
    // banks to hide a hull behind, hollows, dry stream beds
    for (const [x0, z0, x1, z1, h, w] of S.ridge || []) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 9), dx = (x1 - x0) / l, dz = (z1 - z0) / l; this.dent((x0 + x1) / 2, (z0 + z1) / 2, l / 2 + w * 1.6, (d, y, X, Z) => { const t = clamp((X - x0) * dx + (Z - z0) * dz, 0, l), wob = nz(X / 37, Z / 37) * 12, e = Math.max(0, Math.hypot(X - x0 - dx * t, Z - z0 - dz * t) + wob); return y + h * Math.exp(-((e / (w * 0.55)) ** 2)) * (0.75 + 0.35 * nz(X / 31 + 9, Z / 31)); }); }
    for (const [x, z, R, k] of S.dips || []) this.dent(x, z, R * 1.7, (d, y, X, Z) => { const e = d * (1 + 0.25 * nz(X / 29, Z / 29)); return y - k * Math.exp(-((e / (R * 0.8)) ** 4)); });
    for (const L of S.gully || []) { const P = this.curve(L, 6); this.trench(P, 34, (d, y, X, Z) => { const w = 1 + 0.45 * nz(X / 80 + 5, Z / 80), e = d / w + nz(X / 19, Z / 19) * 4.5 + nz(X / 7, Z / 7) * 1.1; return y - (4.6 + 1.6 * nz(X / 60, Z / 60 + 8)) * (1 - ss(4, 19, e)); }); }
    // where the zones are it is nearly level
    for (const [, , x, z] of S.zones) { const m = this.mean(x, z, 30); this.dent(x, z, 74, (d, y) => lerp(lerp(m, y, 0.18), y, ss(26, 74, d))); }
    // the camp is level, with a low bank of earth round it that has gaps to drive through
    if (S.camp) { const { x, z, hx, hz } = S.camp, m = this.mean(x, z, 74); this.dent(x, z, Math.hypot(hx, hz) + 64, (d, y, X, Z) => { const a = Math.abs(X - x) - hx, b = Math.abs(Z - z) - hz, e = Math.max(a, b), gap = a > b ? Math.exp(-(((Z - z) / 11) ** 2)) : Math.max(...[-60, 0, 60].map(g => Math.exp(-(((X - x - g) / 10) ** 2)))); return lerp(m + (y - m) * 0.07, y, ss(-4, 54, e)) + 1.75 * (1 - gap) * Math.exp(-(((e - 3 + nz(X / 19, Z / 19) * 1.6) / 3.3) ** 2)); }); }
    // shell holes
    const r = rng(31); for (let i = 0; i < (S.craters || 0); i++) { const a = r() * TAU, d = 60 + r() * 560, x = Math.cos(a) * d, z = Math.sin(a) * d, R = 2.6 + r() * 3.4; for (const s of [1, -1]) this.dent(x * s, z * s, R * 1.7, (e, y) => y + (e < R ? -R * 0.34 * (1 - (e / R) ** 2) : 0) + R * 0.12 * Math.exp(-(((e - R) / (R * 0.28)) ** 2))); (this.holes = i ? this.holes : []).push([x, z, R], [-x, -z, R]); }
  },
  // a smooth line through points, a point every `step` metres
  curve(L, step) { const out = []; for (let i = 0; i < L.length - 1; i++) { const a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(L.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); out.push([q(0), q(1)]); } } out.push(L[L.length - 1]); return out; },
  // for every cell within R of a line: f(distance, height, x, z, how far along)
  trench(P, R, f) {
    const N = this.N, C = this.C, H = this.H, D = this.tmp && this.tmp.length === N * N ? this.tmp.fill(1e9) : this.tmp = new Float32Array(N * N).fill(1e9), T = this.tmpT || (this.tmpT = new Float32Array(N * N)), seen = [];
    for (let k = 0; k < P.length - 1; k++) { const [ax, az] = P[k], [bx, bz] = P[k + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - R) / C + N / 2)), i1 = Math.min(N - 1, Math.floor((Math.max(ax, bx) + R) / C + N / 2)), j0 = Math.max(0, Math.ceil((Math.min(az, bz) - R) / C + N / 2)), j1 = Math.min(N - 1, Math.floor((Math.max(az, bz) + R) / C + N / 2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = (i - N / 2) * C, Z = (j - N / 2) * C, t = clamp(((X - ax) * dx + (Z - az) * dz) / l2, 0, 1), d = Math.hypot(X - ax - dx * t, Z - az - dz * t), o = j * N + i; if (d < R && d < D[o]) { if (D[o] === 1e9) seen.push(o); D[o] = d; T[o] = k + t; } } }
    for (const o of seen) { const i = o % N, j = (o - i) / N; H[o] = f(D[o], H[o], (i - N / 2) * C, (j - N / 2) * C, T[o]); }
  },
  lay(S) {
    const N = this.N; this.roadD = new Float32Array(N * N).fill(1e9); this.roads = [];
    for (const L of S.roads) {
      let P = this.curve(L, 5), raw = P.map(p => this.h(p[0], p[1])); { // it ends where the hills get too steep for a road
        const up = i => Math.abs(raw[i + 1] - raw[i]) > 0.45 * Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), m = P.length >> 1; let a = m, b = m; while (a > 0 && !up(a - 1)) a--; while (b < P.length - 1 && !up(b)) b++; P = P.slice(a, b + 1); raw = raw.slice(a, b + 1); }
      const hs = raw.map((_, i) => { let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const q = raw[clamp(i + k, 0, raw.length - 1)], e = 7 - Math.abs(k); s += q * e; w += e; } return s / w; }), D = this.roadD, W = 3.1;
      this.trench(P, 15, (d, y, X, Z, t) => { const i = Math.floor(t), h = lerp(hs[i], hs[Math.min(hs.length - 1, i + 1)], t - i), o = Math.round(Z / this.C + N / 2) * N + Math.round(X / this.C + N / 2); D[o] = Math.min(D[o], d); return lerp(h - 0.04 * Math.exp(-((Math.abs(d - 1.2) / 0.5) ** 2)), y, ss(W, 13, d)) - 0.42 * Math.exp(-(((d - W - 2) / 1.1) ** 2)); });
      this.roads.push({ P: P.map((p, i) => [p[0], hs[i], p[1]]) });
    }
  },
  roadAt(x, z) { const N = this.N, i = Math.round(x / this.C + N / 2), j = Math.round(z / this.C + N / 2); return i < 0 || j < 0 || i >= N || j >= N ? 1e9 : this.roadD[j * N + i]; },
  // ---- what stands on it (in plan coordinates while it is being made) ----
  build(S, r) {
    const all = this.houses = []; this.walls = []; const free = (x, z, R) => all.every(h => Math.hypot(h.x - x, h.z - z) > R + Math.max(h.hx, h.hz) + 2.5) && S.zones.every(q => Math.hypot(q[2] - x, q[3] - z) > (q[0] === 'B' ? 17 : 26) + R * 0.4);
    const put = (x, z, yaw, hx, hz, h, kind) => { const c = Math.cos(yaw), s = Math.sin(yaw), y = Math.max(...[[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => this.h(x + a * hx * c + b * hz * s, z - a * hx * s + b * hz * c))), lo = Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => this.h(x + a * hx * c + b * hz * s, z - a * hx * s + b * hz * c))); if (y - lo > 3.4) return null; const g = lerp(lo, y, 0.6), R = Math.hypot(hx, hz) + 7; this.dent(x, z, R, (d, q, X, Z) => { const a = Math.abs((X - x) * c - (Z - z) * s) - hx, b = Math.abs((X - x) * s + (Z - z) * c) - hz, e = Math.max(a, b); return this.roadAt(X, Z) < 3.4 ? q : lerp(g, q, ss(0.4, 5.6, e)); }); const o = { t: 'house', kind, x, z, y: g, yaw, hx, hz, h, roof: S.style === 'adobe' ? 0.3 : hz * 0.5, hp: 900, v: r() }; all.push(o); return o; };
    // along the roads, facing them
    const along = (X, Z, reach, want, loose) => {
      const spots = []; for (const R of this.roads) for (let i = 2; i < R.P.length - 2; i++) { const [x, , z] = R.P[i], d = Math.hypot(x - X, z - Z); if (d < reach) { const a = R.P[i - 1], b = R.P[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l; for (const s of [1, -1]) spots.push([d + r() * reach * (loose ? 1.4 : 0.8), x, z, dx, dz, s]); } } spots.sort((a, b) => a[0] - b[0]); let n = 0;
      for (const [, x, z, dx, dz, s] of spots) {
        if (n >= want) break; const barn = loose && r() < 0.5, hx = barn ? 7 + r() * 3 : 4.4 + r() * 2.4, hz = barn ? 4.6 + r() * 1.2 : 3.6 + r() * 1.1, two = !barn && r() < (loose ? 0.25 : 0.55), h = barn ? 4.4 + r() * 1.2 : two ? 5.6 + r() * 0.7 : 3 + r() * 0.5, off = 4.4 + hz + 1.2 + r() * (loose ? 9 : 3.4), nx = -dz * s, nzz = dx * s, side = r() < 0.22, px = x + nx * (side ? off + hx - hz : off), pz = z + nzz * (side ? off + hx - hz : off), yaw = Math.atan2(-dz, dx) + (side ? Math.PI / 2 : 0) + (r() - 0.5) * 0.1 + (s < 0 ? Math.PI : 0);
        if (!free(px, pz, Math.hypot(hx, hz) * 0.86) || this.roadAt(px, pz) < (side ? hx : hz) + 3.4 || !put(px, pz, yaw, hx, hz, h, barn ? 'barn' : two ? 'tall' : 'low')) continue; n++;
        // a garden wall beside some of them
        if (!barn && r() < 0.5 && S.style !== 'chalet') { const L = 5 + r() * 6, ox = x + nx * 4.6 + dx * (hx + 1.5) * s, oz = z + nzz * 4.6 + dz * (hx + 1.5) * s; this.wall(ox, oz, ox + dx * L * s, oz + dz * L * s); }
      }
    };
    const V = S.village; along(V[0], V[1], V[2], V[3], false); for (const F of S.farms || []) along(F[0], F[1], F[2], F[3], true);
    // one big thing per map to find your way by
    const big = (at, kind, hx, hz, h) => { if (!at) return; const m = this.mean(at[0], at[1], 6); this.dent(at[0], at[1], 22, (d, y) => lerp(m, y, ss(7, 22, d))); all.push({ t: 'house', kind, x: at[0], z: at[1], y: m, yaw: 0.6, hx, hz, h, hp: 4000, v: 0.5 }); }; big(S.mill, 'mill', 3.4, 3.4, 12); big(S.mast, 'mast', 1.6, 1.6, 34); this.forts = []; if (S.camp) this.kennel(S.camp, all, r);
    // walls and tank traps round the zones: something to creep up to
    for (const [k, , x, z] of S.zones) if (k !== 'B') for (let i = 0; i < 7; i++) { const a = r() * TAU, d = 30 + r() * 26, ax = x + Math.cos(a) * d, az = z + Math.sin(a) * d, b = a + Math.PI / 2 + (r() - 0.5) * 0.5, L = 5 + r() * 7; if (this.roadAt(ax, az) > 9 && free(ax, az, 5)) this.wall(ax - Math.cos(b) * L / 2, az - Math.sin(b) * L / 2, ax + Math.cos(b) * L / 2, az + Math.sin(b) * L / 2, 'bags'); }
  },
  // what stands in the camp: huts, watch towers, sandbags, and the places of the four things the mission is about (camp.js)
  kennel(c, all, r) {
    const put = (kind, dx, dz, yaw, hx, hz, h, hp) => { const x = c.x + dx, z = c.z + dz; if (this.roadAt(x, z) < Math.hypot(hx, hz) * 0.7 + 3) return; all.push({ t: 'house', kind, x, z, y: this.mean(x, z, 2) - 0.1, yaw, hx, hz, h, roof: 0, hp, hp0: hp, v: r() }); };
    for (const [x, z] of c.huts) put('hut', x, z, (r() - 0.5) * 0.08, 7.4, 3.1, 3.2, 500); for (const [x, z] of c.towers) put('tower', x, z, (r() - 0.5) * 0.2, 1.5, 1.5, 8.6, 160); for (const [x, z, l, up] of c.bags) { const X = c.x + x, Z = c.z + z; this.wall(X - (up ? 0 : l / 2), Z - (up ? l / 2 : 0), X + (up ? 0 : l / 2), Z + (up ? l / 2 : 0), 'bags'); }
    for (const [id, dx, dz, fx, fz] of c.forts) { const T = TANKS[id].size, x = c.x + dx, z = c.z + dz, m = this.mean(x, z, 6) + (id === 'radar' ? 1.6 : 0); this.dent(x, z, 22, (d, y) => lerp(m, y, ss(8.5, 20, d))); this.forts.push({ t: 'fort', id, x, z, yaw: Math.atan2(-fx, -fz), hx: T[1] / 2 - 0.35, hz: T[0] / 2 - 0.35, h: Math.min(T[2], 5) }); }
  },
  // a low wall, in pieces of three metres that a tank can push over
  wall(x0, z0, x1, z1, kind = 'stone') { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 3)), dx = (x1 - x0) / l, dz = (z1 - z0) / l; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * l, x = x0 + dx * t, z = z0 + dz * t; if (this.roadAt(x, z) < 4) continue; this.walls.push({ t: 'wall', kind, x, z, y: 0, yaw: Math.atan2(-dz, dx), hx: l / n / 2 + 0.05, hz: kind === 'bags' ? 0.55 : 0.28, h: kind === 'bags' ? 1.15 : 1.25, hp: 60, v: hash2(x, z) }); } },
  plant(S, r) {
    // (nothing grows where tanks start, nor right in front of them)
    const starts = [...S.spawn.flatMap(([x, z]) => [[x, z, -1], [-x, -z, 1]]), ...S.near.map(([x, z]) => [x, z, -1])], camp = S.camp, away = (x, z, R) => !camp || Math.max(Math.abs(x - camp.x) - camp.hx, Math.abs(z - camp.z) - camp.hz) > 9 + R, free = (x, z) => starts.every(([X, Z, s]) => { const a = x - X, b = (z - Z) * s; return Math.hypot(a, b) > 30 && !(b > 0 && b < 85 && Math.abs(a) < 13); });
    const T = this.trees = [], K = this.rocks = [], open = (x, z, R) => free(x, z) && away(x, z, R) && this.roadAt(x, z) > 5.5 + R && this.houses.every(h => Math.hypot(h.x - x, h.z - z) > Math.max(h.hx, h.hz) + 2.2 + R) && S.zones.every(q => Math.hypot(q[2] - x, q[3] - z) > 21 + R), steep = (x, z) => Math.hypot(this.h(x + 3, z) - this.h(x - 3, z), this.h(x, z + 3) - this.h(x, z - 3)) / 6;
    // big rocks first: they are the only cover in some places
    for (const [X, Z, R, n] of S.rocks || []) for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d, s = S.style === 'adobe' ? 1 + r() ** 2.4 * 7.6 : 0.8 + r() * r() * 2.6; if (!open(x, z, s)) continue; if (K.some(k => Math.hypot(k.x - x, k.z - z) < (k.s + s) * 1.15)) continue; K.push({ t: 'rock', x, z, s, yaw: r() * TAU, tall: 0.7 + r() * 0.7, v: Math.floor(r() * 3) }); }
    // woods: thick in the middle, thinner towards the edge, with clearings
    this.wood = S.woods.length ? this.coarse((x, z) => { let k = 0; const e = nz(x / 47, z / 47) * 42; for (const [X, Z, R] of S.woods) if (Math.abs(x - X) < R + 60 && Math.abs(z - Z) < R + 60) k = Math.max(k, 1 - ss(R * 0.62, R, Math.hypot(x - X, z - Z) + e)); return k * ss(-0.52, -0.2, nz(x / 63 + 3, z / 63)); }) : () => 0;
    const G = 5.6, n = Math.floor(1100 / G), names = S.trees; if (S.woods.length) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const u = hash2(i * 1.7, j * 2.3), v = hash2(j * 3.1 + 5, i * 1.3), x = (i + (u - 0.5) * 0.9) * G, z = (j + (v - 0.5) * 0.9) * G; const far = Math.max(Math.abs(x), Math.abs(z)), k = this.wood(x, z) * (far > 1060 ? 0 : 1); const w = hash2(x, z); if (w > k * 0.62 + (S.style === 'chalet' ? 0.010 : 0.006)) continue; if (!open(x, z, 1.2) || steep(x, z) > 0.62) continue;
      const s = 0.72 + hash2(z, x) * 0.55; T.push({ t: 'tree', k: names[w * 977 % 1 < 0.7 ? 0 : names.length - 1], x, z, deep: k, s, yaw: v * TAU, r: 0.34 * s, fall: 0, hp: 1 }); }
    // rows between the fields
    for (let i = 0; i < (S.lines || 0); i++) { const a = Math.floor(r() * 4) * Math.PI / 2 + 0.12 + (r() - 0.5) * 0.2, d = 150 + r() * 640, b = r() * TAU, L = 60 + r() * 120; for (const s of [1, -1]) for (let t = 0; t < L; t += 3.2 + hash2(t, i) * 1.8) { const x = s * (Math.cos(b) * d + Math.cos(a) * t) + (hash2(t, i + 9) - 0.5) * 1.6, z = s * (Math.sin(b) * d + Math.sin(a) * t) + (hash2(i, t) - 0.5) * 1.6; if (Math.max(Math.abs(x), Math.abs(z)) > 1040 || !open(x, z, 0.4) || steep(x, z) > 0.5) continue; const big = hash2(t + 3, i * 7) < 0.13; T.push({ t: 'tree', k: big ? names[0] : S.bush, bush: !big, x, z, s: big ? 0.7 + r() * 0.4 : 0.8 + r() * 0.5, yaw: r() * TAU, r: big ? 0.3 : 0, fall: 0, hp: 1 }); } }
    for (let i = 0; i < (S.bushes || 420); i++) { const x = (r() - 0.5) * 2050, z = (r() - 0.5) * 2050; if (nz(x / 90, z / 90 + 40) < -0.1 || !open(x, z, 0.6) || steep(x, z) > 0.6) continue; T.push({ t: 'tree', k: S.trees[0] === 'dry' && r() < 0.14 ? 'dry' : S.bush, bush: true, x, z, s: 0.55 + r() * 0.75, yaw: r() * TAU, r: 0, fall: 0, hp: 1 }); }
    // straw bales lying in the meadows
    this.bales = []; for (let i = 0; i < (S.bales || 0); i++) { const a = r() * TAU, d = 110 + r() * 480, X = Math.cos(a) * d, Z = Math.sin(a) * d; for (let k = 0; k < 3; k++) { const x = X + (r() - 0.5) * 34, z = Z + (r() - 0.5) * 34; if (open(x, z, 2) && steep(x, z) < 0.16 && this.wood(x, z) < 0.05) this.bales.push({ t: 'bale', x, z, yaw: r() * TAU, hx: 0.72, hz: 0.62, h: 1.25, hp: 30, v: r() }); } }
  },
  // what the ground is made of. M: R road and bare earth, G woodland floor, B which crop (0.25 wheat, 0.5 green, 0.75 ploughed), A how much of it. L: how tall the grass is
  paint(S) {
    const N = this.N, C = this.C, M = this.M, D = this.roadD, tallA = this.L = new Uint8Array(N * N), bare = new Float32Array(N * N), dab = (x, z, R, k) => { const i0 = Math.max(0, Math.ceil((x - R) / C + N / 2)), i1 = Math.min(N - 1, Math.floor((x + R) / C + N / 2)), j0 = Math.max(0, Math.ceil((z - R) / C + N / 2)), j1 = Math.min(N - 1, Math.floor((z + R) / C + N / 2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i - N / 2) * C - x, (j - N / 2) * C - z); if (d < R) { const o = j * N + i; bare[o] = Math.max(bare[o], k * (1 - ss(R * 0.45, R, d))); } } };
    for (const [, , x, z] of S.zones) dab(x, z, 44, 0.62); for (const h of this.houses) dab(h.x, h.z, Math.hypot(h.hx, h.hz) + 5, 0.75); for (const [x, z, R] of this.holes || []) dab(x, z, R * 1.7, 0.95); for (const [x, z] of S.spawn) for (const s of [1, -1]) dab(x * s, z * s, 34, 0.6); for (const [x, z] of S.near) dab(x, z, 30, 0.5); if (S.camp) { const c = S.camp; for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) dab(c.x + i * 21, c.z + j * 21, 30, 0.62 + 0.25 * hash2(i, j)); for (const f of this.forts) dab(f.x, f.z, 17, 0.95); }
    // fields: a patchwork of strips, each with its own crop
    let kind = 0; const warp = this.coarse((x, z) => nz(x / 330, z / 330 + 5)), crop = (x, z) => { kind = 0; if (S.style !== 'cottage') return 0; const w = warp(x, z), u = (x * 0.98 + z * 0.19 + w * 46) / 168, i = Math.floor(u), v = (z * 0.98 - x * 0.19 + w * 30) / 118 + (i & 1) * 0.4, j = Math.floor(v), e = Math.min(u - i, i + 1 - u) * 168, f = Math.min(v - j, j + 1 - v) * 118, k = hash2(i * 3.7 + 1, j * 5.3); if (k < 0.52) return 0; kind = 0.25 + Math.floor((k - 0.52) / 0.48 * 3) * 0.25; return x * x + z * z < 36100 ? 0 : ss(2, 4.5, Math.min(e, f)); }, tall = this.coarse((x, z) => 0.55 + nz(x / 38, z / 38 + 11) * 0.5), worn = this.coarse((x, z) => 0.72 + nz(x / 22, z / 22) * 0.9);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = j * N + i, x = (i - N / 2) * C, z = (j - N / 2) * C, d = D[o], w = S.woods.length ? this.wood(x, z) : 0, road = d < 8 ? 1 - ss(2.6, 4.6, d + nz(x / 5, z / 5) * 0.8) : 0, b = Math.max(road, bare[o] ? bare[o] * clamp(worn(x, z), 0, 1) : 0), q = crop(x, z) * (1 - ss(0.08, 0.2, w)) * (1 - ss(0.3, 0.6, b)), sl = i && j ? Math.hypot(this.H[o] - this.H[o - 1], this.H[o] - this.H[o - N]) / C : 0;
      M[o * 4] = b * 255; M[o * 4 + 1] = clamp(w * 1.15, 0, 1) * 255; M[o * 4 + 2] = kind * 255; M[o * 4 + 3] = q * 255; tallA[o] = clamp(tall(x, z) * (1 - b * 1.6) * (1 - w * 0.5) * (kind > 0.3 && kind < 0.6 ? 1 + q * 0.5 : kind > 0.6 ? 1 - q * 0.8 : 1 + q * 0.4) * (1 - ss(0.5, 0.85, sl)), 0, 1) * 255;
    }
  },
  // everything that stands goes onto the ground, into the world and into the grid that things are looked up in
  sort() {
    const S = this.site, put = a => { for (const o of a) { o.x += this.cx; o.z += this.cz; if (o.t !== 'house') o.y = this.at(o.x, o.z); } }; for (const L of [this.houses, this.walls, this.trees, this.rocks, this.bales, this.forts]) put(L);
    for (const w of this.walls) { const c = Math.cos(w.yaw) * w.hx, s = -Math.sin(w.yaw) * w.hx; w.y = Math.min(this.at(w.x + c, w.z + s), this.at(w.x - c, w.z - s)) - 0.06; } for (const k of this.rocks) k.y -= k.s * 0.16;
    this.things = [...this.houses, ...this.walls, ...this.rocks, ...this.bales, ...this.trees, ...this.forts]; this.things.forEach((o, i) => o.i = i);
    this.G = 16; this.gn = Math.ceil(this.S / this.G); this.grid = new Map(); for (const o of this.things) { const R = o.t === 'house' || o.t === 'wall' || o.t === 'bale' || o.t === 'fort' ? Math.hypot(o.hx, o.hz) : o.t === 'rock' ? o.s * 1.25 : o.r + 0.2; o.R = R; for (let j = Math.floor((o.z - R - this.Z0) / 16); j <= Math.floor((o.z + R - this.Z0) / 16); j++) for (let i = Math.floor((o.x - R - this.X0) / 16); i <= Math.floor((o.x + R - this.X0) / 16); i++) { const k = j * this.gn + i; let L = this.grid.get(k); if (!L) this.grid.set(k, L = []); L.push(o); } }
    const zy = (x, z) => this.at(x, z); this.zones = S.zones.map(([k, n, x, z]) => ({ k, n, x: x + this.cx, z: z + this.cz, y: zy(x + this.cx, z + this.cz), r: 24 })); this.spawns = [1, -1].map(s => S.spawn.map(([x, z]) => { const X = x * s + this.cx, Z = z * s + this.cz; return { x: X, z: Z, y: zy(X, Z) }; })); this.near_ = S.near.map(([x, z]) => ({ x: x + this.cx, z: z + this.cz, y: zy(x + this.cx, z + this.cz) })); let top = -1e9; for (const h of this.H) if (h > top) top = h; this.top = top + 45; this.flows = {}; this.tmp = this.tmpT = this.tmpO = null; this.waysDone = false;
  },
  // how far a place is from the side of a thing (0 inside)
  off(o, x, z) { const X = x - o.x, Z = z - o.z; if (o.t === 'rock' || o.t === 'tree') return Math.max(0, Math.hypot(X, Z) - o.R); const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - o.hx), Math.max(0, Math.abs(X * s + Z * c) - o.hz)); },
  // a new battle: everything stands again
  renew() { WOODS.kept.clear(); for (const o of this.things) { o.gone = false; o.fall = 0; if (o.ruin) { o.ruin = false; o.h = o.h0; o.roof = this.site.style === 'adobe' ? 0.3 : o.hz * 0.5; } o.hp = o.t === 'house' ? o.hp0 ? o.hp0 : o.hx > 3 && o.kind !== 'mill' && o.kind !== 'mast' ? 900 : 4000 : o.t === 'tree' ? 1 : o.t === 'rock' || o.t === 'fort' ? 1e9 : o.t === 'bale' ? 30 : 60; } },
  // something new that stands in the way (a burnt-out tank), and taking it away again
  put(o) { o.R = Math.hypot(o.hx, o.hz); o.on = []; for (let j = Math.floor((o.z - o.R - this.Z0) / 16); j <= Math.floor((o.z + o.R - this.Z0) / 16); j++) for (let i = Math.floor((o.x - o.R - this.X0) / 16); i <= Math.floor((o.x + o.R - this.X0) / 16); i++) { const k = j * this.gn + i; let L = this.grid.get(k); if (!L) this.grid.set(k, L = []); L.push(o); o.on.push(L); } return o; },
  take(o) { for (const L of o.on) { const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); } },
  // f(thing) for everything whose square is within r of a place (round the battlefield: the trees of the map's own woods)
  near(x, z, r, f) { if (!this.on) return; if (WOODS.grow) WOODS.near(x, z, r, f); const a = this.X0, b = this.Z0, i0 = Math.floor((x - r - a) / 16), i1 = Math.floor((x + r - a) / 16), j0 = Math.floor((z - r - b) / 16), j1 = Math.floor((z + r - b) / 16); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = this.grid.get(j * this.gn + i); if (L) for (const o of L) if (!o.gone) f(o); } },
  /* The first solid thing between a and b: { t: how far along (0..1), o }. see: for eyes, so the crowns of trees count too and low walls don't matter
     unless they really are in the way. */
  block(a, b, see = false) {
    if (!this.on) return null; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1e-6, n = Math.ceil(l / 12), done = this.seenN = (this.seenN || 0) + 1; let best = null, bt = 1, leaves = 0;
    for (let k = 0; k <= n; k++) {
      if (k / n > bt + 16 / l) break; const x = a.x + dx * k / n, z = a.z + dz * k / n; const i = Math.floor((x - this.X0) / 16), j = Math.floor((z - this.Z0) / 16); for (let q = see ? -1 : 0; q <= (see ? 1 : 0); q++) for (let p = see ? -1 : 0; p <= (see ? 1 : 0); p++) { const L = this.grid.get((j + q) * this.gn + i + p); if (!L) continue; for (const o of L) {
        if (o.gone || o.mark === done) continue; o.mark = done; let t = 2; if (see && o.t === 'fort' && this.off(o, b.x, b.z) < 1) continue;      // (looking at a building: it is not in its own way)
        if (o.t === 'tree') { if (o.fall) continue; if (see) { const R = (o.bush ? 1.2 : 2.6) * o.s, u = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / (l * l), 0, 1), e = Math.hypot(a.x + dx * u - o.x, a.z + dz * u - o.z), y = a.y + dy * u - o.y; if (e < R && u > 6 / l && u < 1 - 3 / l && y < (o.bush ? 1.9 : 9) * o.s && y > (o.bush ? 0 : 1.6)) leaves += (o.bush ? 0.7 : 0.6) * (1 - e / R * 0.5); if (leaves > 1) return { t: u, o }; continue; } if (!o.r) continue; const u = ((o.x - a.x) * dx + (o.z - a.z) * dz) / (l * l); if (u <= 0 || u >= 1) continue; const e = Math.hypot(a.x + dx * u - o.x, a.z + dz * u - o.z), y = a.y + dy * u - o.y; if (e < o.r + 0.05 && y < 6 * o.s && y > -1) t = u; }
        else if (o.t === 'rock') { // an egg
          const R = o.s, T = R * o.tall * 0.95, ax = (a.x - o.x) / R, ay = (a.y - o.y - T * 0.5) / T, az = (a.z - o.z) / R, vx = dx / R, vy = dy / T, vz = dz / R, A = vx * vx + vy * vy + vz * vz, B = ax * vx + ay * vy + az * vz, Q = ax * ax + ay * ay + az * az - 1, D = B * B - A * Q; if (D > 0) { const u = (-B - Math.sqrt(D)) / A; if (u >= 0 && u <= 1) t = u; else if (Q < 0) t = 0; } }
        else { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), X = a.x - o.x, Z = a.z - o.z, top = o.t === 'house' ? o.h + (o.roof || 0) : o.h, p = boxHit(X * c - Z * s, a.y - o.y - top / 2, X * s + Z * c, dx * c - dz * s, dy, dx * s + dz * c, o.hx, top / 2, o.hz); if (p !== null) t = p; }
        if (t < bt) { bt = t; best = o; }
      } }
    }
    return best ? { t: bt, o: best } : null;
  },
  // hills between two places? Returns how far along the line first goes under the ground, or null
  hill(a, b, step = 7) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / step); for (let i = 1; i < n; i++) { const k = i / n; if (a.y + (b.y - a.y) * k < groundAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return k; } return null; },
  sees(a, b) { return this.hill(a, b, 9) === null && !this.block(a, b, true); },

  // ---- finding the way ----
  ways() {
    if (this.waysDone) return; this.waysDone = true; const K = this.wK = 6.75, n = this.wn = Math.floor(this.S / K), W = this.cost = new Float32Array(n * n), V = this.rough = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = this.X0 + (i + 0.5) * K, z = this.Z0 + (j + 0.5) * K, sx = (this.at(x + 4, z) - this.at(x - 4, z)) / 8, sz = (this.at(x, z + 4) - this.at(x, z - 4)) / 8, s = Math.hypot(sx, sz), e = Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)); let c = s > 0.62 || e > 1060 ? 1e6 : 1 + s * 5, off = c; if (c < 1e6) { let trees = 0, shut = false; this.near(x, z, 7, o => { if (o.t === 'tree') { if (o.r && Math.hypot(o.x - x, o.z - z) < 6) trees++; return; } if (o.t === 'bale') return; const d = this.off(o, x, z); if (o.t === 'wall') { if (d < 3) c += 1.5; } else if (d < 2.5) shut = true; else if (d < 4.5) c += 2; }); c += trees * 1.1; const r = this.roadD[clamp(Math.round((z - this.Z0) / this.C), 0, this.N - 1) * this.N + clamp(Math.round((x - this.X0) / this.C), 0, this.N - 1)]; off = r < 26 ? c * 1.6 : c; if (r < 6) c *= 0.62; if (shut) c = off = 1e6; } W[j * n + i] = c; V[j * n + i] = off; }
  },
  /* Places to shoot from, for every zone and side: they look into the zone from a good way off, best with only the turret showing over a rise, or beside
     something to hide behind. posts[zone][side] = [{ x, z, fx, fz: which way to face, low: only the turret shows }] */
  scout() {
    const eye = v3(), at = v3(), cost = (x, z) => this.cost[clamp(Math.floor((z - this.Z0) / this.wK), 0, this.wn - 1) * this.wn + clamp(Math.floor((x - this.X0) / this.wK), 0, this.wn - 1)], open = (x, z, up, q, h) => { eye.set(x, this.at(x, z) + up, z); at.set(q.x, this.at(q.x, q.z) + h, q.z); return this.hill(eye, at, 8) === null && !this.block(eye, at, true); };
    this.posts = this.zones.map(q => [1, -1].map(side => {
      const L = []; for (let i = -6; i <= 6; i++) for (const d of [150, 190, 235, 285, 340]) { const a = i * 0.21, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d * side; if (cost(x, z) > 3.2 || this.at(x, z) < 0.6 || !open(x, z, 2.1, q, 1.4) && !open(x, z, 2.1, { x: q.x, z: q.z + side * 20 }, 1.4) && !open(x, z, 2.1, { x: q.x + (i < 0 ? -20 : 20), z: q.z }, 1.4)) continue; let near = 0; this.near(x, z, 13, o => { if (o.t === 'house' || o.t === 'tree' && !o.bush || o.t === 'rock') near++; }); const low = !open(x, z, 0.8, q, 0.8); L.push({ x, z, fx: (q.x - x) / d, fz: (q.z - z) / d, low, s: (low ? 1.6 : 0) + Math.min(3, near) * 0.3 - Math.abs(d - 240) / 260 + (this.at(x, z) - this.at(q.x, q.z)) * 0.05 }); }
      L.sort((a, b) => b.s - a.s); const out = []; for (const p of L) if (out.length < 7 && !out.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 48)) out.push(p); return out;
    }));
  },
  // the way to a place from everywhere: for each square, the next one to drive to. A name that ends in ! keeps off the roads: across the fields, along the woods
  flow(name, x, z) {
    if (this.flows[name]) { this.flows[name].used = this.useN = (this.useN || 0) + 1; return this.flows[name]; } this.ways(); const n = this.wn, N = n * n, K = this.wK, W = name.endsWith('!') ? this.rough : this.cost, D = new Float32Array(N).fill(1e9), next = new Int32Array(N).fill(-1), round = Math.fround, [H, at] = this.heap && this.heap[1].length === N ? this.heap : this.heap = [new Int32Array(N + 1), new Int32Array(N)]; let m = 0; at.fill(0);
    // H: the squares still to look at, the nearest one on top; `at`: where in it a square is (0: it isn't). Distances are rounded to what fits into D before
    // they are compared: otherwise a square can look nearer than itself, over and over, and one way takes half a minute and all the memory there is
    const put = s => { const d = D[s]; let i = at[s] || ++m; while (i > 1) { const p = i >> 1, q = H[p]; if (D[q] <= d) break; H[i] = q; at[q] = i; i = p; } H[i] = s; at[s] = i; };
    const take = () => { const top = H[1], s = H[m--]; at[top] = 0; if (m) { const d = D[s]; let i = 1; for (;;) { let c = i * 2; if (c > m) break; if (c < m && D[H[c + 1]] < D[H[c]]) c++; const q = H[c]; if (d <= D[q]) break; H[i] = q; at[q] = i; i = c; } H[i] = s; at[s] = i; } return top; };
    const si = Math.floor((x - this.X0) / K), sj = Math.floor((z - this.Z0) / K); for (const R of [1, 2, 4, 8]) { for (let q = -R; q <= R; q++) for (let p = -R; p <= R; p++) { const X = si + p, Z = sj + q, s = Z * n + X; if (X >= 0 && Z >= 0 && X < n && Z < n && W[s] < 1e6 && D[s] > 1e8) { D[s] = Math.hypot(p, q); put(s); } } if (m > R * 2) break; }
    while (m) { const i = take(), d = D[i], cx = i % n, cz = (i - cx) / n; for (let q = -1; q < 2; q++) { const Z = cz + q; if (Z < 0 || Z >= n) continue; for (let p = -1; p < 2; p++) { const X = cx + p; if (!p && !q || X < 0 || X >= n) continue; const j = Z * n + X, w = W[j]; if (w >= 1e6 || p && q && (W[cz * n + X] >= 1e6 || W[Z * n + cx] >= 1e6)) continue; const e = round(d + (p && q ? w * 1.414 : w)); if (e < D[j]) { D[j] = e; next[j] = i; put(j); } } } }
    // (a megabyte each: the ones nobody has asked for in a long time go)
    const all = Object.keys(this.flows); if (all.length > 34) { let old = null; for (const k of all) if (old === null || this.flows[k].used < this.flows[old].used) old = k; delete this.flows[old]; } return this.flows[name] = { D, next, n, K, used: this.useN = (this.useN || 0) + 1 };
  },
  // where to drive next to follow a flow, a few squares ahead
  ahead(F, x, z, k, out) { const n = F.n; let i = clamp(Math.floor((z - this.Z0) / F.K), 0, n - 1) * n + clamp(Math.floor((x - this.X0) / F.K), 0, n - 1); if (F.next[i] < 0 && F.D[i] > 1e8) { let best = 1e9, b = i; const cx = i % n, cz = (i - cx) / n; for (let q = -3; q < 4; q++) for (let p = -3; p < 4; p++) { const X = cx + p, Z = cz + q; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const e = F.D[Z * n + X] + Math.hypot(p, q) * 4; if (e < best) { best = e; b = Z * n + X; } } i = b; } for (let s = 0; s < k && F.next[i] >= 0; s++) i = F.next[i]; out.x = this.X0 + (i % n + 0.5) * F.K; out.z = this.Z0 + (Math.floor(i / n) + 0.5) * F.K; return F.D[i]; }
});
// where the line p + t d (t 0..1) enters a box of half sizes X, Y, Z round 0; null if it misses
function boxHit(px, py, pz, dx, dy, dz, X, Y, Z) {
  let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const p = k === 0 ? px : k === 1 ? py : pz, d = k === 0 ? dx : k === 1 ? dy : dz, s = k === 0 ? X : k === 1 ? Y : Z; if (Math.abs(d) < 1e-9) { if (Math.abs(p) > s) return null; continue; } let u = (-s - p) / d, w = (s - p) / d; if (u > w) { const q = u; u = w; w = q; } if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return null; } return t0;
}
