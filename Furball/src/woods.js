/* What grows on the whole map. How thick the woods are at any place, and how many bushes, is worked out once from the lie of the land (bake), the same on every
   machine. Which trees that makes is fixed too: in every square of 8 m stands one tree at the most, always the same one. The graphics card plants
   them from these two tables (woods3d.js); what is close to somebody is also here as things to bump into (FIELD.near asks). A battlefield has its own trees
   (field.js), so nothing grows on it here, and round it the woods open up in bays, so that nobody sees a square in the forest. No graphics here. */
'use strict';
const WOODS = {
  C: 8, N: 2048, key: '', grow: null, kept: new Map(),
  /* Three layers for each kind of map: what the woods are made of, what grows along their edges and in the open, and the other sort of tree that stands here and there
     (firs up on the hills of the isles, birches down by the fjords). k: two kinds (a battlefield has the same ones), first: how often it is the first of them,
     s: their sizes from .. to */
  PLANTS: [
    [{ k: ['oak', 'ash'], first: 0.62, s: [[0.74, 1.30], [0.72, 1.24]] }, { k: ['bush', 'bush'], first: 0.5, s: [[0.6, 1.3], [0.9, 1.9]] }, { k: ['pine', 'pine2'], first: 0.75, s: [[0.62, 1.12], [0.6, 1.1]] }],
    [{ k: ['pine', 'pine2'], first: 0.60, s: [[0.62, 1.34], [0.66, 1.55]] }, { k: ['pine2', 'pine2'], first: 0.5, s: [[0.20, 0.42], [0.3, 0.62]] }, { k: ['ash', 'bush'], first: 0.7, s: [[0.5, 0.92], [1.0, 2.0]] }],
    [{ k: ['dry', 'bush'], first: 0.55, s: [[1.0, 1.85], [1.0, 2.1]] }, { k: ['scrub', 'dry'], first: 0.93, s: [[0.55, 1.35], [0.5, 0.95]] }]
  ],
  // the same dice for every square: where in it the tree stands, how big it is, and how thick the woods have to be for it to stand there at all. The table repeats every 2 km
  seeds: (() => { const r = rng(5077), a = new Uint8Array(256 * 256 * 4); for (let i = 0; i < a.length; i++) a[i] = r() * 256; return a; })(),
  get plants() { return this.PLANTS[MAPS[LAND.map].kind]; },

  /* N x N squares of 20 m, four numbers for each: how thick each layer is (the fourth is free). Clumps come from three sizes of soft noise that fit the map
     exactly, because it repeats. */
  bake(kind, field) {
    const L = LAND, N = this.N, n = L.N, m = n - 1, H = L.C, V = L.riv, S = L.S, G = this.grow_ || (this.grow_ = new Uint8Array(N * N * 4)), K = [256, 128, 64], T = this.noise || (this.noise = [tileNoise(256, 3, 4, 6), tileNoise(128, 13, 4, 4), tileNoise(64, 23, 4, 3)].map(t => t.map(v => clamp((v - 0.5) * 1.65 + 0.5, 0, 1))));
    const at = (t, u, v) => { const q = K[t], w = q - 1, a = T[t], i = Math.floor(u), j = Math.floor(v), x = u - i, y = v - j, o = (j & w) * q, p = (j + 1 & w) * q, e = i & w, f = i + 1 & w; return (a[o + e] * (1 - x) + a[o + f] * x) * (1 - y) + (a[p + e] * (1 - x) + a[p + f] * x) * y; };
    const step = S / n, k8 = 8 * 256 / N, k30 = 128 / N, k1 = 64 / N, k110 = 110 * k1; this.kept.clear(); this.peak = null;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4, fx = i / 2 - 0.25, fz = j / 2 - 0.25, a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, i0 = a & m, i1 = a + 1 & m, r0 = (b & m) * n, r1 = (b + 1 & m) * n, A = H[r0 + i0], B = H[r0 + i1], C = H[r1 + i0], D = H[r1 + i1], h = (A * (1 - u) + B * u) * (1 - v) + (C * (1 - u) + D * u) * v; let trees = 0, small = 0, other = 0;
      if (h > 0.6) {
        const gx = ((B - A) * (1 - v) + (D - C) * v) / step, gz = ((C - A) * (1 - u) + (D - B) * u) / step, slope = 1 - 1 / Math.sqrt(1 + gx * gx + gz * gz), rv = ((V[r0 + i0] * (1 - u) + V[r0 + i1] * u) * (1 - v) + (V[r1 + i0] * (1 - u) + V[r1 + i1] * u) * v) / 1.02 - 50;
        const n0 = at(0, i * k8, j * k8), n1 = at(1, (24 * i - 18 * j) * k30, (18 * i + 24 * j) * k30), n2 = (at(2, i * k110, j * k110) + at(2, (83 * i - 61 * j) * k1, (61 * i + 83 * j) * k1) - 1) * 0.78 + 0.5, mac = n0 * 0.55 + n1 * 0.45;
        if (kind === 0) {
          const rock = ss(0.26, 0.42, slope + (n1 - 0.5) * 0.12 + ss(620, 1100, h) * 0.10), sand = 1 - ss(3, 8, h + (n2 - 0.5) * 5), e = mac + (n2 - 0.5) * 0.24 + 0.055 - ss(420, 780, h) * 0.5 - sand;
          trees = Math.max(ss(0.455, 0.505, e), 0.8 * (1 - ss(18, 46, Math.abs(rv - 24) + n2 * 24)) * (1 - ss(250, 500, h)), 0.022 + 0.13 * ss(0.62, 0.8, n2)) * (1 - rock * 0.92) * (1 - sand); const fir = clamp(ss(170, 430, h + (n2 - 0.5) * 260) * 0.75 + ss(0.62, 0.66, n1 * 0.62 + n0 * 0.18 + n2 * 0.20) - ss(620, 860, h), 0, 1); other = Math.max(trees * fir, 0.45 * fir * ss(0.40, 0.46, e) * (1 - rock)); trees *= 1 - fir * 0.9; small = (0.05 + 0.55 * Math.exp(-(((e - 0.45) / 0.035) ** 2)) + 0.18 * ss(0.6, 0.75, n1)) * (1 - rock * 0.6) * (1 - sand * 0.8);
        } else if (kind === 1) {
          const rock = ss(0.26, 0.44, slope + (n1 - 0.5) * 0.12), line = 1010 + (n1 - 0.5) * 420 + (n2 - 0.5) * 160 - gz * 200, e = mac + (n2 - 0.5) * 0.26 + 0.085, high = ss(line + 30, line - 170, h);
          trees = Math.max(ss(0.42, 0.48, e), 0.05 + 0.3 * ss(0.6, 0.8, n2)) * (1 - rock * 0.86) * high; const low = clamp((1 - ss(30, 260, h)) * ss(0.50, 0.60, n2 * 0.6 + n1 * 0.4), 0, 1) * (1 - rock); other = low * 0.8; trees *= 1 - low * 0.85; small = (0.10 + 0.4 * Math.exp(-(((e - 0.41) / 0.05) ** 2)) + 0.35 * ss(line - 260, line - 60, h) * ss(0.4, 0.7, n2)) * (1 - rock * 0.75) * ss(line + 130, line - 40, h);
        } else {
          const face = ss(0.10, 0.22, slope), green = (1 - ss(6, 62, h + (n2 - 0.5) * 40)) * ss(0.35, 0.55, n1 + 0.1), bank = 1 - ss(14, 60, rv + n2 * 20); trees = Math.max(green * 0.62, bank * 0.55) * (1 - face); small = clamp(ss(0.30, 0.66, mac + (n2 - 0.5) * 0.4 + 0.06) * 0.42 + green * 0.35, 0, 0.75) * (1 - face * 0.92);
        }
        if (rv < 17) trees = small = other = 0; else if (rv < 26) { trees *= (rv - 17) / 9; other *= (rv - 17) / 9; }
      }
      if (kind === 1 && field) { trees = Math.max(trees, other); other = 0; }      // (it is winter there: firs only)
      G[o] = clamp(trees, 0, 1) * 255; G[o + 1] = clamp(small, 0, 1) * 255; G[o + 2] = clamp(other, 0, 1) * 255;
    }
    this.grow = G; if (field) this.open();
  },
  // round the battlefield: nothing on it, then meadows that run into the woods, further in some places than in others
  open() {
    const F = FIELD, N = this.N, c = LAND.S / N, G = this.grow, R = F.S / 2 + 900, E = this.EDGE; for (let j = Math.floor((F.cz - R) / c + N / 2); j < (F.cz + R) / c + N / 2; j++) for (let i = Math.floor((F.cx - R) / c + N / 2); i < (F.cx + R) / c + N / 2; i++) {
      const x = (i + 0.5 - N / 2) * c - F.cx, z = (j + 0.5 - N / 2) * c - F.cz, a = Math.abs(x) - E, b = Math.abs(z) - E, o = ((j & N - 1) * N + (i & N - 1)) * 4; if (Math.max(a, b) < 0) { G[o] = G[o + 1] = G[o + 2] = 0; continue; }
      const d = Math.hypot(Math.max(0, a), Math.max(0, b)), far = 20 + 640 * clamp(0.42 + nz(x / 430 + 9, z / 430) * 1.25, 0, 1) ** 1.4, k = ss(far, far + 150, d); if (k >= 1) continue; const lone = MAPS[F.id].kind === 2 ? 0 : 7 + 34 * ss(0.1, 0.6, nz(x / 130, z / 130 + 5)); G[o] = lerp(Math.min(G[o], lone), G[o], k); G[o + 2] = lerp(Math.min(G[o + 2], lone * 0.3), G[o + 2], k); G[o + 1] = lerp(Math.min(G[o + 1] + 14, 70), G[o + 1], k); }
  },
  EDGE: 1072,                                                              // (from the middle of a battlefield: its own trees go as far as this)

  // how far it is to the nearest river's edge (less than 0: in it)
  river(x, z) { const L = LAND, m = L.N - 1; return L.riv[(Math.floor((z / L.S + 0.5) * L.N) & m) * L.N + (Math.floor((x / L.S + 0.5) * L.N) & m)] / 1.02 - 50; },
  // how thick layer l is at a place: 0 .. 1
  thick(l, x, z) { const N = this.N, m = N - 1, G = this.grow, fx = (x / LAND.S + 0.5) * N - 0.5, fz = (z / LAND.S + 0.5) * N - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = (j & m) * N, b = (j + 1 & m) * N, p = i & m, q = i + 1 & m; return ((G[(a + p) * 4 + l] * (1 - u) + G[(a + q) * 4 + l] * u) * (1 - v) + (G[(b + p) * 4 + l] * (1 - u) + G[(b + q) * 4 + l] * u) * v) / 255; },
  // the tree of layer l in square i, j, or null. The shader in woods3d.js does exactly the same sums
  tree(l, i, j) {
    const R = this.seeds, o = ((j + l * 64 & 255) << 8 | i + l * 100 & 255) * 4, x = (i + 0.1 + R[o] / 255 * 0.8) * 8, z = (j + 0.1 + R[o + 1] / 255 * 0.8) * 8, d = this.thick(l, x, z), p = R[o + 3] / 255 + 0.004; if (p >= d) return null; const y = groundAt(x, z); if (y < 0.6) return null;
    const P = this.plants[l], k = (R[o] * 7 + R[o + 1] * 13 & 255) / 256 < P.first ? 0 : 1, s = lerp(P.s[k][0], P.s[k][1], R[o + 2] / 255) * (0.72 + 0.28 * ss(0, 0.5, d)) * (0.55 + 0.45 * Math.min(1, (d - p) / 0.08));
    return { t: 'tree', wild: true, k: P.k[k], bush: l === 1, x, y: y - 0.2, z, s, yaw: (R[o] / 255 * 3 + R[o + 2] / 255) * TAU, tone: R[o + 1] / 255, deep: d, r: l ? 0 : 0.34 * s, R: l ? 0.2 : 0.34 * s + 0.2, fall: 0, hp: 1 };
  },
  // the trees of one patch of 8 x 8 squares. Kept for a while: somebody who flies there asks again and again, and a tree that was knocked over stays down
  patch(l, a, b) {
    const k = (a & 4095) * 16384 + (b & 4095) * 4 + l; let L = this.kept.get(k); if (L) return L; L = []; if (this.full(l, a, b)) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const t = this.tree(l, a * 8 + i, b * 8 + j); if (t) L.push(t); }
    if (this.kept.size > 1400) { let n = 500; for (const [q, M] of this.kept) { if (!M.some(t => t.fall)) this.kept.delete(q); if (!--n) break; } } this.kept.set(k, L); return L;
  },
  // does anything grow in this patch? The thickest place in it, 0 .. 255 (looked up once)
  full(l, a, b) {
    const P = this.peak || (this.peak = [0, 1, 2].map(() => new Int16Array(640 * 640).fill(-1))), i = ((a + 320) % 640 + 640) % 640, j = ((b + 320) % 640 + 640) % 640, o = j * 640 + i; if (P[l][o] >= 0) return P[l][o]; const N = this.N, m = N - 1, G = this.grow, i0 = Math.floor(i * 3.2 - 0.5), j0 = Math.floor(j * 3.2 - 0.5); let k = 0; for (let y = j0; y <= j0 + 5; y++) for (let x = i0; x <= i0 + 5; x++) { const v = G[((y & m) * N + (x & m)) * 4 + l]; if (v > k) k = v; } return P[l][o] = k;
  },
  // f(tree) for every tree of the woods whose patch is within r of a place (bushes don't stop anybody)
  near(x, z, r, f) { if (!this.grow) return; if (FIELD.on && Math.max(Math.abs(x - FIELD.cx), Math.abs(z - FIELD.cz)) < this.EDGE - r - 24) return; for (let b = Math.floor((z - r) / 64); b <= Math.floor((z + r) / 64); b++) for (let a = Math.floor((x - r) / 64); a <= Math.floor((x + r) / 64); a++) for (const l of this.plants.length > 2 ? [0, 2] : [0]) for (const t of this.patch(l, a, b)) if (Math.abs(t.x - x) < r + 1 && Math.abs(t.z - z) < r + 1) f(t); }
};
