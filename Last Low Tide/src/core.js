/* Last Low Tide, core: random numbers and noise, difficulty levels, the clock and the tide, saved settings, sound and
   music, and the low-poly geometry builder (Geo) every model is made with. Loaded first; the files share one scope. */
'use strict';
const ID = 'last-low-tide';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ss = (a, b, v) => smooth((v - a) / (b - a));
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const COARSE = matchMedia('(pointer: coarse)').matches;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let noiseSeed = 1;
function hash2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(noiseSeed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); }
function fbm(x, y, n = 4) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { s += noise(x, y) * a; t += a; a /= 2; x = x * 2.03 + 17; y = y * 2.03 + 31; } return s / t; }

// ---- settings and saved game ----
const store = { get(k, d) { try { const v = localStorage.getItem(ID + ':' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(ID + ':' + k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(ID + ':' + k); } catch (e) {} } };
const SAVE_V = 4, readable = sv => sv && sv.v >= 2 && sv.v <= SAVE_V ? sv : null;   // saved games this version can still open
const settings = Object.assign({ sens: 1, volume: 0.8, music: 0.7, quality: COARSE ? 'low' : 'high', skin: 1, muted: false, invertY: false, reduceFlash: false }, store.get('settings', {}));
// what the player has set on the home screen for every game (libs/settings) wins over this game's own; a change made here
// goes back there. Music, skin and the Ultra step of the graphics are only ours
const RG = window.RGSettings || null, SHARED = ['volume', 'muted', 'sens', 'quality', 'invertY', 'reduceFlash'], calm = () => settings.reduceFlash ? 0.3 : 1;
function fromHome(k) { if (!RG || !RG.isSet(k)) return; const v = RG.get(k); if (k === 'quality') { const q = v === 'auto' ? (COARSE ? 'low' : 'high') : v; if (!(q === 'high' && settings.quality === 'ultra')) settings.quality = q; } else settings[k] = k === 'sens' ? clamp(v, 0.3, 2.5) : v; }
const toHome = (k, v) => { if (RG && SHARED.includes(k)) RG.set(k, k === 'quality' && v === 'ultra' ? 'high' : v); }; SHARED.forEach(fromHome);

// ---- how hard it is. Multipliers: damage to you, creature health, how many come, hunger and thirst, how far fire keeps
// them off, what crates hold. keep: the share of materials you still have after dying. once: dying ends the game.
const DIFFS = {
  steady: { n: 'Steady', d: 'Fewer creatures, softer hits, slower hunger. For exploring.', dmg: 0.6, hp: 0.8, count: 0.65, need: 0.75, fear: 1.35, loot: 1.3, keep: 0.5 },
  rough: { n: 'Rough', d: 'How it is meant to be played. The first night will hurt.', dmg: 1, hp: 1, count: 1, need: 1, fear: 1, loot: 1, keep: 0 },
  grim: { n: 'Merciless', d: 'One life. They hit harder, come in numbers, and fire barely slows them.', dmg: 1.18, hp: 1.1, count: 1.15, need: 1.15, fear: 0.8, loot: 0.8, keep: 0, once: true }
};
const DIFF = () => DIFFS[G.diff] || DIFFS.rough;

// ---- the clock and the tide ----
// time is in hours since midnight before day 1. A day runs 5:00 to 5:00, so the night belongs to the day before it.
const HOUR = 25;                                        // real seconds in one game hour (a day is 10 minutes)
const LOW = [0, -5.9, -6.7, -7.7, -8.8, -10, -11.3, -12.6, -13.7, -14.7, -15.3];   // sea level at low tide, by day: further out every day
const lowOf = d => LOW[clamp(d, 1, 10)], kingTide = d => d > 0 && d % 4 === 0;       // every fourth night is a king tide
const peakOf = d => d < 1 ? 0.6 : 1.5 + (Math.min(d, 12) - 1) * 0.55 + Math.max(0, d - 12) * 0.4 + (kingTide(d) ? 1.4 : 0);   // and higher every night, for ever
const dayOf = t => Math.floor((t - 5) / 24) + 1, hourOf = t => ((t - 5) % 24 + 24) % 24 + 5;   // hourOf: 5..29
function tideAt(t) {
  const d = Math.max(1, dayOf(t)), h = hourOf(t);
  if (h < 8) return lerp(peakOf(d - 1), lowOf(d), smooth((h - 5) / 3));
  if (h < 17) return lowOf(d);
  if (h < 20.5) return lerp(lowOf(d), peakOf(d), smooth((h - 17) / 3.5));
  return peakOf(d);
}
const isNight = t => hourOf(t) > 19.6;
const clockText = t => { const h = hourOf(t) % 24, m = Math.floor((h % 1) * 6) * 10; return `${Math.floor(h)}:${String(m).padStart(2, '0')}`; };

// ---- the game object: everything that changes ----
const G = { state: 'title', seed: 7, diff: 'rough', time: 5.6, sea: 0.6, day: 1, clock: 0, sites: [], parts: {}, fitted: {}, plans: {}, beacon: { lit: false, hp: 0, oil: 0, nights: 0, dark: 0 }, deaths: 0, stats: { kills: 0, gathered: 0 }, taken: {}, endless: false, crew: 1, guests: {}, slot: 'save' };


// ---- Geo: collects coloured triangles and turns them into one flat-shaded geometry ----
const _col = new THREE.Color(), _v = [V(), V(), V(), V()], MADE = {};
class Geo {
  constructor(seed = 1) { this.p = []; this.c = []; this.k = []; this.t = null; this.m = new THREE.Matrix4(); this.r = rng(seed); this.jit = 0.07; }
  // what the next pieces are made of (a layer of `detail` in world.js: 1 plain, 3 rock, 4 wood, 5 paint, 0 nothing); left alone, it goes by colour
  tex(k) { this.t = k; return this; }
  static made(col) { let k = MADE[col]; if (k === undefined) { const h = _col.set(col).getHSL({}, THREE.SRGBColorSpace), d = h.h * 360; k = MADE[col] = h.s < 0.17 ? (h.l > 0.74 ? 1 : 5) : d > 12 && d < 52 && h.l < 0.8 && h.s < 0.62 ? 4 : d > 62 && d < 160 ? 0 : h.l > 0.8 ? 1 : 5; } return k; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.m.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s)); return this; }
  tri(a, b, c, col) { const k = 1 + (this.r() - 0.5) * 2 * this.jit; const t = this.t === null ? Geo.made(col) : this.t; _col.set(col); for (const v of [a, b, c]) { this.k.push(t); _v[0].copy(v).applyMatrix4(this.m); this.p.push(_v[0].x, _v[0].y, _v[0].z); this.c.push(_col.r * k, _col.g * k, _col.b * k); } return this; }
  quad(a, b, c, d, col) { const j = this.jit; this.tri(a, b, c, col); this.tri(a, c, d, col); this.jit = j; return this; }
  box(w, h, d, x, y, z, col, top) { const X = w / 2, Y = h / 2, Z = d / 2, q = (a, b, c, e, k) => this.quad(V(x + a[0] * X, y + a[1] * Y, z + a[2] * Z), V(x + b[0] * X, y + b[1] * Y, z + b[2] * Z), V(x + c[0] * X, y + c[1] * Y, z + c[2] * Z), V(x + e[0] * X, y + e[1] * Y, z + e[2] * Z), k || col);
    q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]); q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], top); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); return this; }
  // a tapered tube from a to b (arrays), radii r0 and r1, n sides, closed ends
  cyl(a, b, r0, r1, n, col, cap) { const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u); const P = (c, r, i) => { const t = i / n * TAU; return c.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); };
    for (let i = 0; i < n; i++) { const a0 = P(A, r0, i), a1 = P(A, r0, i + 1), b0 = P(B, r1, i), b1 = P(B, r1, i + 1); if (r1 > 0.001) this.quad(a0, a1, b1, b0, col); else this.tri(a0, a1, B, col); if (r1 > 0.001) this.tri(b0, b1, B, cap || col); if (r0 > 0.001) this.tri(a1, a0, A, cap || col); } return this; }
  // a lumpy ball, detail 0 or 1
  blob(x, y, z, rx, ry, rz, col, jit = 0.15, detail = 1) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map(), P = i => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)).join(); if (!seen.has(k)) seen.set(k, 1 + (this.r() - 0.5) * 2 * jit); const s = seen.get(k); return V(x + p.getX(i) * rx * s, y + p.getY(i) * ry * s, z + p.getZ(i) * rz * s); }; for (let i = 0; i < p.count; i += 3) this.tri(P(i), P(i + 1), P(i + 2), col); g.dispose(); return this; }
  // a flat blade or plate in the y-z plane: points [z, y, half thickness] round its outline, thickest `mid` in the middle at [z, y]
  plate(pts, mid, col, edge) { const n = pts.length, P = (q, s) => V(s * q[2], q[1], q[0]); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], thin = a[2] < 0.003 && b[2] < 0.003; for (const s of [1, -1]) { const t = [P(mid, s), P(a, s), P(b, s)]; if (s < 0) t.reverse(); this.tri(...t, thin && edge ? edge : col); } this.quad(P(a, 1), P(a, -1), P(b, -1), P(b, 1), thin && edge ? edge : col); } return this; }
  // a cord wound round an upright stick: n turns from y0 to y1
  wrap(y0, y1, r, w, n, col, x = 0, z = 0) { for (let i = 0; i < n; i++) { const y = lerp(y0, y1, n > 1 ? i / (n - 1) : 0.5), s = (i % 2 ? 1 : -1) * w * 0.35; this.cyl([x, y - w / 2 + s * 0.2, z], [x, y + w / 2 + s * 0.2, z], r * (0.96 + this.r() * 0.08), r * (0.96 + this.r() * 0.08), 8, col); } return this; }
  // a tube through a list of points [x, y, z, radius]
  path(pts, n, col, col2) { for (let i = 0; i < pts.length - 1; i++) this.cyl(pts[i].slice(0, 3), pts[i + 1].slice(0, 3), pts[i][3], pts[i + 1][3], n, col2 && i % 2 ? col2 : col); return this; }
  // a flat leaf that can be seen from both sides
  leaf(a, b, c, col) { this.tri(a, b, c, col); return this.tri(a, c, b, col); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.k, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
