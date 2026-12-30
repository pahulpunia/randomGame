/* The ground: unpacks a map (made by tools/make-land.c, packed by tools/pack-land.mjs), answers "how high is it here", and works out the
   normals, hollows and mountain shadows the picture needs. The map is a square of 40.96 km that repeats, with x = z = 0 in its middle.
   Water is everything below 0. In a ground battle one spot of it is the battlefield (field.js), which has its own, much finer ground. */
'use strict';
const LAND = { S: 40960, N: 1024, M: 0, H: null, C: null, riv: null, shade: null, map: null, busy: Promise.resolve() };
const MAPS = {
  isles: { n: 'Splinter Isles', d: 'Sharp green islands in warm shallow water. Hide behind a ridge, or skim the bays.', kind: 0, home: [-9200, -2600], day: 'noon' },
  peaks: { n: 'The Icebox', d: 'Snowbound peaks over long fjords. High ground, thin air, and valleys to drag them through.', kind: 1, home: [0, 0], day: 'dawn' },
  mesa: { n: 'The Griddle', d: 'Red canyons with a river at the bottom. Fly low enough and nobody can lock you.', kind: 2, home: [0, 0], day: 'dusk' }
};
async function pixelsOf(url) {
  const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data;
}
/* The numbers of a map, unpacked with nothing in between that could change them. (They used to come out of a picture. Browsers that hide who you are scramble a few bits
   of what a page reads back from pictures, and one wrong bit lifts all the land behind it: two players then flew over different ground.) */
async function mapFile(id) { const r = await fetch(asset(`land/${id}.bin`)); if (!r.ok) throw new Error(`land/${id}.bin ${r.status}`); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// heights are stored as the difference from what the neighbours to the left and above predict (high bytes, then low bytes), the rivers as the difference from the left
function unpackRivers(b, N) { const n = N * N, r = new Uint8Array(n); for (let i = 0, v = 0; i < n; i++) r[i] = v = v + b[2 * n + i] & 255; return r; }
function unpackHeights(px, N) {
  const n = N * N, q = new Int32Array(n), h = new Float32Array(n);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const a = x ? q[i - 1] : y ? q[i - N] : 0, b = y ? q[i - N] : a, c = x && y ? q[i - N - 1] : b, p = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c;
    const z = px[i] << 8 | px[n + i]; q[i] = p + (z & 1 ? -(z + 1 >> 1) : z >> 1); h[i] = q[i] / 2 - 64;
  } return h;
}
// twice the detail: a smooth curve through the heights, plus broken ground on the steep parts
function finerHeights(h, N, kind) {
  const M = N * 2, m = N - 1, t = new Float32Array(M * N), H = new Float32Array(M * M), W = [[-0.0703125, 0.8671875, 0.2265625, -0.0234375], [-0.0234375, 0.2265625, 0.8671875, -0.0703125]];
  // a new point sits a quarter of a step either side of an old one
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N, a = h[o + (x - 2 & m)], b = h[o + (x - 1 & m)], c = h[o + x], d = h[o + (x + 1 & m)], e = h[o + (x + 2 & m)]; t[y * M + x * 2] = W[1][0] * a + W[1][1] * b + W[1][2] * c + W[1][3] * d; t[y * M + x * 2 + 1] = W[0][0] * b + W[0][1] * c + W[0][2] * d + W[0][3] * e; }
  for (let y = 0; y < N; y++) { const A = (y - 2 & m) * M, B = (y - 1 & m) * M, C = y * M, D = (y + 1 & m) * M, E = (y + 2 & m) * M, o0 = y * 2 * M, o1 = o0 + M; for (let x = 0; x < M; x++) { const a = t[A + x], b = t[B + x], c = t[C + x], d = t[D + x], e = t[E + x]; H[o0 + x] = W[1][0] * a + W[1][1] * b + W[1][2] * c + W[1][3] * d; H[o1 + x] = W[0][0] * b + W[0][1] * c + W[0][2] * d + W[0][3] * e; } }
  const K = 512, n = tileNoise(K, 11, 24, 4), amp = [10, 13, 7][kind];
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const i = y * M + x, z = H[i]; if (z < 0.4) continue; const s = Math.abs(H[y * M + (x + 1 & M - 1)] - z) + Math.abs(H[(y + 1 & M - 1) * M + x] - z); H[i] = Math.max(0.2, z + (n[(y & K - 1) * K + (x & K - 1)] - 0.5) * Math.min(1, s / 14) * amp * Math.min(1, z / 30)); }
  return H;
}
// smooth noise 0..1 that repeats, as a plain array (bases of `per` cells, `oct` octaves)
function tileNoise(K, seed, per, oct) {
  const out = new Float32Array(K * K); let a = 1, tot = 0;
  for (let o = 0; o < oct; o++) { const p = per << o, r = rng(seed * 101 + o), g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r(); const s = p / K;
    for (let y = 0; y < K; y++) { const fy = y * s, j = Math.floor(fy), v = fy - j, wv = v * v * (3 - 2 * v), j0 = j % p * p, j1 = (j + 1) % p * p; for (let x = 0; x < K; x++) { const fx = x * s, i = Math.floor(fx), u = fx - i, wu = u * u * (3 - 2 * u), i1 = (i + 1) % p, A = g[j0 + i], B = g[j1 + i]; out[y * K + x] += a * ((A + (g[j0 + i1] - A) * wu) * (1 - wv) + (B + (g[j1 + i1] - B) * wu) * wv); } } tot += a; a *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}

// the map itself, smoothly: the same on every machine whatever its settings (the battlefield is built on this)
function broadAt(x, z) { const L = LAND, N = L.N, h = L.C, fx = (x / L.S + 0.5) * N - 0.5, fz = (z / L.S + 0.5) * N - 0.5, i = Math.floor(fx), j = Math.floor(fz), W = t => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6]; }, a = W(fx - i), b = W(fz - j), m = N - 1; let s = 0; for (let q = 0; q < 4; q++) { const o = (j + q - 1 & m) * N; for (let p = 0; p < 4; p++) s += a[p] * b[q] * h[o + (i + p - 1 & m)]; } return Math.max(0, s); }
function groundAt(x, z) {
  if (FIELD.on) { const k = FIELD.share(x, z); if (k >= 1) return FIELD.at(x, z); if (k > 0) return lerp(mapAt(x, z), FIELD.at(x, z), k); } return mapAt(x, z);
}
function mapAt(x, z) {
  const L = LAND, M = L.M, H = L.H, m = M - 1, k = M / L.S, fx = (x + L.S / 2) * k - 0.5, fz = (z + L.S / 2) * k - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = (j & m) * M, b = (j + 1 & m) * M, i0 = i & m, i1 = i + 1 & m;
  const h = (H[a + i0] * (1 - u) + H[a + i1] * u) * (1 - v) + (H[b + i0] * (1 - u) + H[b + i1] * u) * v; return h > 0 ? h : 0;
}
// 1 in the sun, 0 in the shadow of a mountain, for something at height y
function sunAt(x, y, z) { const L = LAND; if (!L.shade) return 1; const N = L.N, m = N - 1, i = Math.floor((x / L.S + 0.5) * N) & m, j = Math.floor((z / L.S + 0.5) * N) & m; return ss(-18, 22, y - L.shade[j * N + i]); }

/* The height below which the sun is hidden, for every point: walk away from the sun row by row, carrying the shadow line along and
   letting it sink at the sun's angle. */
function sunShade(h, N, sun, dx) {
  const S = new Float32Array(h), m = N - 1, flat = Math.hypot(sun.x, sun.z); if (flat < 0.05) return S.fill(-1e4); const alongX = Math.abs(sun.x) > Math.abs(sun.z), major = alongX ? sun.x : sun.z, minor = alongX ? sun.z : sun.x, dir = major > 0 ? -1 : 1, shift = minor / major * dir, drop = sun.y / Math.abs(major) * dx, si = Math.floor(-shift), sf = -shift - si;
  for (let pass = 0, r = 0; pass < N * 1.6; pass++, r = r + dir & m) { const q = r - dir & m; for (let c = 0; c < N; c++) { const a = c - si & m, b = a - 1 & m, prev = alongX ? S[a * N + q] * (1 - sf) + S[b * N + q] * sf : S[q * N + a] * (1 - sf) + S[q * N + b] * sf, i = alongX ? c * N + r : r * N + c, v = prev - drop; S[i] = v > h[i] ? v : h[i]; } }
  // what counts is the shadow arriving from the row before, not the point's own height
  const T = new Float32Array(N * N); for (let r = 0; r < N; r++) { const q = r - dir & m; for (let c = 0; c < N; c++) { const a = c - si & m, b = a - 1 & m; T[alongX ? c * N + r : r * N + c] = (alongX ? S[a * N + q] * (1 - sf) + S[b * N + q] * sf : S[q * N + a] * (1 - sf) + S[q * N + b] * sf) - drop; } } return T;
}
function blurTile(h, N, r) {   // box blur twice, wrapping round
  const m = N - 1, w = 1 / (2 * r + 1); let a = h, b = new Float32Array(N * N), c = new Float32Array(N * N);
  for (let p = 0; p < 2; p++) { for (let y = 0; y < N; y++) { const o = y * N; let s = 0; for (let k = -r; k <= r; k++) s += a[o + (k & m)]; for (let x = 0; x < N; x++) { b[o + x] = s * w; s += a[o + (x + r + 1 & m)] - a[o + (x - r & m)]; } } for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += b[(k & m) * N + x]; for (let y = 0; y < N; y++) { c[y * N + x] = s * w; s += b[(y + r + 1 & m) * N + x] - b[(y - r & m) * N + x]; } } a = c.slice(); } return a;
}

// field: get this map's battlefield ready too ('camp': with the Hounds' camp on it). bare: without its woods (nobody sees them in the menu)
// (one after the other: two at the same time would mix their maps)
function loadLand(...a) { const p = LAND.busy.then(() => layLand(...a)); LAND.busy = p.catch(() => {}); return p; }
async function layLand(id, sun, fine = true, tell = () => {}, field = false, bare = false) {
  const L = LAND, N = L.N, D = MAPS[id];
  if (L.map !== id || L.fine !== fine || L.field !== field) {
    const b = await mapFile(id); await tell(0.25); L.fine = null; L.C = unpackHeights(b, N); L.riv = unpackRivers(b, N); FIELD.on = false; WOODS.grow = null; await tell(0.3);
    // the map takes the battlefield's shape where that is, so that both agree from far away
    if (field) { if (FIELD.key !== id + (field === 'camp' ? '+camp' : '')) await FIELD.make(id, broadAt, k => tell(0.3 + k * 0.2), field === 'camp'); FIELD.on = false; const c = L.S / N, F = FIELD; for (let j = Math.floor((F.Z0 / L.S + 0.5) * N); j <= (F.Z0 + F.S) / c + N / 2; j++) for (let i = Math.floor((F.X0 / L.S + 0.5) * N); i <= (F.X0 + F.S) / c + N / 2; i++) { const x = (i + 0.5 - N / 2) * c, z = (j + 0.5 - N / 2) * c, k = F.share(x, z); if (!k) continue; let s = 0; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) s += F.at(x + a * c / 5, z + b * c / 5); const o = (j & N - 1) * N + (i & N - 1); L.C[o] = lerp(L.C[o], s / 25, k); }
      // a river that runs at the battlefield begins in the hills round it
      for (let j = -52; j <= 52; j++) for (let i = -52; i <= 52; i++) { const a = Math.floor((F.cx / L.S + 0.5) * N) + i, b = Math.floor((F.cz / L.S + 0.5) * N) + j, e = F.S / 2, o = (b & N - 1) * N + (a & N - 1), d = Math.hypot(Math.max(0, Math.abs((a + 0.5 - N / 2) * c - F.cx) - e), Math.max(0, Math.abs((b + 0.5 - N / 2) * c - F.cz) - e)); L.riv[o] = Math.min(255, L.riv[o] + 78 * (1 - ss(430, 800, d))); } }
    await tell(0.5);
    L.H = fine ? finerHeights(L.C, N, D.kind) : L.C; L.M = fine ? N * 2 : N; L.map = id; L.fine = fine; L.field = field; FIELD.on = !!field; await tell(0.6);
    const b1 = blurTile(L.C, N, 2), b2 = blurTile(L.C, N, 7), b3 = blurTile(L.C, N, 22); L.ao = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { const z = Math.max(0, L.C[i]); L.ao[i] = clamp(1 - 0.0055 * Math.max(-20, b1[i] - z) - 0.0024 * Math.max(-30, b2[i] - z) - 0.0011 * Math.max(-60, b3[i] - z), 0.25, 1.15); }
    L.sunKey = null; await tell(0.75);
  }
  const wk = id + (field ? '+field' : ''); if (!bare && (WOODS.key !== wk || !WOODS.grow)) { WOODS.bake(D.kind, !!field); WOODS.key = wk; WOODS.fresh = true; } WOODS.bare = bare; await tell(0.82);
  const key = [sun.x, sun.y, sun.z].map(v => v.toFixed(3)).join(); if (L.sunKey !== key) { L.sunKey = key; L.shade = sunShade(L.C, N, sun, L.S / N); L.fresh = true; } await tell(0.85); return L;
}
