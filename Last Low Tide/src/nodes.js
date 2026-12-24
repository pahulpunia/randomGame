/* What stands on the terrain: colliders, plants, rocks, things to pick up, and what the tide leaves each morning.
   The wrecks, the chapel, the rig and the lighthouse are in sites.js. */
'use strict';
// ---- colliders: upright boxes (turned any way), circles and ramps in an 8 m hash grid ----
const Col = {
  map: new Map(), key: (i, j) => i * 4096 + j,
  add(c) { const r = c.r || Math.hypot(c.hx, c.hz); c.cells = []; for (let i = Math.floor((c.x - r) / 8); i <= Math.floor((c.x + r) / 8); i++) for (let j = Math.floor((c.z - r) / 8); j <= Math.floor((c.z + r) / 8); j++) { const k = this.key(i, j); if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(c); c.cells.push(k); } return c; },
  remove(c) { if (!c || !c.cells) return; for (const k of c.cells) { const a = this.map.get(k), i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } c.cells = null; },
  box(x, z, w, d, ry, y0, y1, o = {}) { return this.add(Object.assign({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1 }, o)); }, circle(x, z, r, y0, y1, o = {}) { return this.add(Object.assign({ x, z, r, y0, y1 }, o)); },
  near(x, z) { return this.map.get(this.key(Math.floor(x / 8), Math.floor(z / 8))) || []; },
  local(c, x, z) { const dx = x - c.x, dz = z - c.z; return [dx * c.c - dz * c.s, dx * c.s + dz * c.c]; },
  // the highest thing to stand on at or just above the feet
  ground(x, z, feet, step = 0.55) {
    let g = heightAt(x, z), on = null; for (const c of this.near(x, z)) { if (c.off) continue;
      if (c.ramp) { const [u, v] = this.local(c, x, z); if (Math.abs(u) <= c.hx && Math.abs(v) <= c.hz) { const y = c.y0 + (c.y1 - c.y0) * clamp((v + c.hz) / (2 * c.hz), 0, 1); if (y <= feet + step + 0.25 && y > g) { g = y; on = c; } } continue; }
      if (c.y1 > feet + step || c.y1 <= g) continue; if (c.r ? Math.hypot(x - c.x, z - c.z) < c.r : (([u, v]) => Math.abs(u) < c.hx + 0.05 && Math.abs(v) < c.hz + 0.05)(this.local(c, x, z))) { g = c.y1; on = c; } }
    this.on = on; return g;
  },
  // pushes a circle out of whatever it overlaps; `hit` is the last thing touched
  push(p, r, feet, tall, step = 0.55) {
    this.hit = null; for (let k = 0; k < 2; k++) for (const c of this.near(p.x, p.z)) { if (c.off || c.ramp || c.flat || c.y1 <= feet + step || c.y0 >= feet + tall) continue;
      if (c.r) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 0.001; if (d < c.r + r) { p.x = c.x + dx / d * (c.r + r); p.z = c.z + dz / d * (c.r + r); this.hit = c; } continue; }
      const [u, v] = this.local(c, p.x, p.z), cu = clamp(u, -c.hx, c.hx), cv = clamp(v, -c.hz, c.hz); let du = u - cu, dv = v - cv, d = Math.hypot(du, dv), nu, nv; if (d >= r) continue;
      if (d > 1e-5) { nu = cu + du / d * r; nv = cv + dv / d * r; } else if (c.hx - Math.abs(u) < c.hz - Math.abs(v)) { nu = Math.sign(u || 1) * (c.hx + r); nv = v; } else { nu = u; nv = Math.sign(v || 1) * (c.hz + r); }
      p.x = c.x + nu * c.c + nv * c.s; p.z = c.z - nu * c.s + nv * c.c; this.hit = c; }
    return this.hit;
  },
  // the underside of a floor between `head` and `head + up`, if there is one
  ceiling(x, z, head, up) { for (const c of this.near(x, z)) if (c.flat && !c.off && c.y0 >= head - 0.05 && c.y0 < head + up) { const [u, v] = this.local(c, x, z); if (Math.abs(u) < c.hx && Math.abs(v) < c.hz) return true; } return false; },
  // is a point inside anything solid?
  inside(x, y, z, m = 0.05) { for (const c of this.near(x, z)) { if (c.off || c.ramp || y < c.y0 || y > c.y1) continue; if (c.r) { if (Math.hypot(c.x - x, c.z - z) < c.r + m) return c; } else { const [u, v] = this.local(c, x, z); if (Math.abs(u) < c.hx + m && Math.abs(v) < c.hz + m) return c; } } return null; }
};

// ---- models ----
const palmGeo = () => { const g = new Geo(3); let x = 0, y = 0; for (let i = 0; i < 6; i++) { const nx = x + 0.12 + i * 0.05, ny = y + 1.05; g.cyl([x, y, 0], [nx, ny, 0], 0.26 - i * 0.022, 0.22 - i * 0.022, 6, i % 2 ? '#9a7650' : '#876545'); x = nx; y = ny; }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + g.r() * 0.3, l = 2.5 + g.r() * 0.7, c = i % 2 ? '#4f9a4a' : '#6bb14f', d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), P2 = (t, w, h) => V(x, y, 0).addScaledVector(d, l * t).addScaledVector(s, w).add(V(0, h, 0)), up = 0.5 + g.r() * 0.3;
    g.leaf(P2(0, 0, 0.1), P2(0.38, 0.36, up - 0.12), P2(0.38, 0, up), c); g.leaf(P2(0, 0, 0.1), P2(0.38, 0, up), P2(0.38, -0.36, up - 0.12), c); g.leaf(P2(0.38, 0, up), P2(0.38, 0.36, up - 0.12), P2(1, 0, -0.75), c); g.leaf(P2(0.38, 0, up), P2(1, 0, -0.75), P2(0.38, -0.36, up - 0.12), c); }
  for (let i = 0; i < 3; i++) g.blob(x + Math.cos(i * 2.1) * 0.24, y - 0.15, Math.sin(i * 2.1) * 0.24, 0.15, 0.17, 0.15, '#7a5232', 0.05, 0); return g.build(); };
const rockGeo = (seed, c, d = 1) => new Geo(seed).blob(0, 0.35, 0, 1, 0.8, 1, c, 0.22, d).build();
const grassGeo = () => { const g = new Geo(5); for (let i = 0; i < 7; i++) { const a = g.r() * TAU, d = g.r() * 0.22, h = 0.3 + g.r() * 0.35, x = Math.cos(a) * d, z = Math.sin(a) * d, b = g.r() * TAU, w = 0.035; g.tri(V(x - Math.cos(b) * w, 0, z - Math.sin(b) * w), V(x + Math.cos(b) * w, 0, z + Math.sin(b) * w), V(x + Math.cos(a) * 0.16, h, z + Math.sin(a) * 0.16), i % 2 ? '#8cab4d' : '#a9bf60'); } return g.build(); };
const reedGeo = () => { const g = new Geo(6); for (let i = 0; i < 14; i++) { const a = g.r() * TAU, d = g.r() * 0.25, h = 0.8 + g.r() * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d; g.tri(V(x - 0.045, 0, z), V(x + 0.045, 0, z), V(x + Math.cos(a) * 0.4, h, z + Math.sin(a) * 0.4), i % 3 ? '#b9cf62' : '#d6d27a'); } return g.build(); };
const bushGeo = full => { const g = new Geo(8); g.blob(0, 0.45, 0, 0.75, 0.6, 0.75, '#3f7d47', 0.2).blob(0.4, 0.35, 0.3, 0.45, 0.4, 0.45, '#4c8d4d', 0.2); if (full) for (let i = 0; i < 12; i++) { const a = g.r() * TAU, b = g.r() * 1.1; g.blob(Math.cos(a) * Math.cos(b) * 0.78, 0.45 + Math.sin(b) * 0.6, Math.sin(a) * Math.cos(b) * 0.78, 0.09, 0.09, 0.09, '#ff4b5f', 0, 0); } return g.build(); };
const kelpGeo = () => { const g = new Geo(9); for (let k = 0; k < 4; k++) { const ox = (g.r() - 0.5) * 0.7, oz = (g.r() - 0.5) * 0.7, h = 2.6 + g.r() * 1.6, a = g.r() * TAU, dx = Math.cos(a) * 0.13, dz = Math.sin(a) * 0.13; for (let i = 0; i < 6; i++) { const y0 = h * i / 6, y1 = h * (i + 1) / 6, w0 = i === 0 ? 0.4 : 1, w1 = i === 5 ? 0 : 1, c = i % 2 ? '#7a8a35' : '#5f7a3a'; g.quad(V(ox - dx * w0, y0, oz - dz * w0), V(ox + dx * w0, y0, oz + dz * w0), V(ox + dx * w1, y1, oz + dz * w1), V(ox - dx * w1, y1, oz - dz * w1), c); } } return g.build(); };
const coralGeo = (seed, c1, c2) => { const g = new Geo(seed); const br = (x, y, z, dx, dy, dz, r, n) => { const e = [x + dx, y + dy, z + dz]; g.cyl([x, y, z], e, r, r * 0.7, 5, n > 1 ? c1 : c2, c2); if (n > 0) for (let i = 0; i < 3; i++) br(...e, dx * 0.6 + (g.r() - 0.5) * 0.5, dy * 0.75, dz * 0.6 + (g.r() - 0.5) * 0.5, r * 0.68, n - 1); }; br(0, -0.1, 0, 0, 0.45, 0, 0.13, 2); return g.build(); };
const fanGeo = () => { const g = new Geo(12); for (let i = -4; i < 5; i++) { const a = i * 0.2, b = a + 0.17; g.leaf(V(0, 0, 0), V(Math.sin(a) * 1.05, Math.cos(a) * (1.15 - Math.abs(i) * 0.05), i % 2 * 0.09), V(Math.sin(b) * 1.05, Math.cos(b) * (1.15 - Math.abs(i) * 0.05), 0), i % 2 ? '#d2567f' : '#e87a92'); } return g.build(); };
const tubeGeo = () => { const g = new Geo(14); for (let i = 0; i < 5; i++) { const x = (g.r() - 0.5) * 0.7, z = (g.r() - 0.5) * 0.7, h = 0.4 + g.r() * 0.7; g.cyl([x, 0, z], [x * 1.3, h, z * 1.3], 0.12, 0.19, 7, '#e7a13f', '#7d3f2a'); } return g.build(); };
const starGeo = () => { const g = new Geo(15); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, P2 = (t, r, y) => V(Math.cos(t) * r, y, Math.sin(t) * r); g.tri(V(0, 0.09, 0), P2(a, 0.32, 0.02), P2(a - 0.62, 0.12, 0.02), '#f0653f'); g.tri(V(0, 0.09, 0), P2(a + 0.62, 0.12, 0.02), P2(a, 0.32, 0.02), '#ff8250'); } return g.build(); };
// tall sea stacks: something to steer by when the water is gone
const stackGeo = seed => { const g = new Geo(seed), n = 8, rows = 8, R = []; g.jit = 0.1; for (let i = 0; i <= rows; i++) { const t = i / rows, w = (1.25 - 0.72 * Math.pow(t, 0.7) + 0.16 * Math.sin(t * 13 + seed)) * (i === rows ? 0.55 : 1), row = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, j = 0.8 + g.r() * 0.4; row.push(V(Math.cos(a) * w * j + t * t * 0.5, t * 5, Math.sin(a) * w * j)); } R.push(row); } const cols = ['#4d4a55', '#575460', '#66616b', '#77707a', '#857d80', '#8f8784', '#a0978c', '#a8a08f']; for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) { const l = (k + 1) % n; g.quad(R[i][l], R[i][k], R[i + 1][k], R[i + 1][l], cols[i]); } for (let k = 0; k < n; k++) g.tri(R[rows][(k + 1) % n], R[rows][k], V(0.5, 5.15, 0), '#7f9b4a'); return g.build(); };
// soft lights of the deep shelf
const polypGeo = () => { const g = new Geo(16); g.jit = 0.02; for (let i = 0; i < 6; i++) { const x = (g.r() - 0.5) * 0.8, z = (g.r() - 0.5) * 0.8, h = 0.2 + g.r() * 0.5; g.blob(x, h + 0.05, z, 0.09, 0.07, 0.09, i % 2 ? '#7dffe0' : '#8fc4ff', 0.05, 0); } return g.build(); };
const polypStemGeo = () => { const g = new Geo(16); for (let i = 0; i < 6; i++) { const x = (g.r() - 0.5) * 0.8, z = (g.r() - 0.5) * 0.8, h = 0.2 + g.r() * 0.5; g.r(); g.cyl([x, -0.1, z], [x, h, z], 0.025, 0.018, 4, '#5a4f78'); g.r(); } return g.build(); };
const PICK = {   // things picked up with E: model, what they give, and the word in the prompt
  drift: { geo: () => new Geo(21).cyl([-0.55, 0.1, 0], [0.5, 0.16, 0.12], 0.1, 0.07, 6, '#cdb592').cyl([0.1, 0.13, 0.05], [0.35, 0.42, -0.12], 0.05, 0.03, 5, '#bda27e').build(), give: { wood: 2 }, n: 'Driftwood' },
  pebble: { geo: () => new Geo(22).blob(0, 0.1, 0, 0.2, 0.15, 0.17, '#a5a9ac', 0.15, 0).blob(0.24, 0.07, 0.1, 0.12, 0.1, 0.12, '#8f9599', 0.15, 0).build(), give: { stone: 2 }, n: 'Stones' },
  scrap: { geo: () => new Geo(23).at(0, 0.08, 0, 0.2, 0.4, 0.1).box(0.7, 0.05, 0.45, 0, 0, 0, '#b0603a').at(0.1, 0.14, 0.1, -0.3, 1.4, 0.2).box(0.5, 0.05, 0.3, 0, 0, 0, '#7f8d90').at().cyl([-0.3, 0.1, 0.2], [0.35, 0.22, -0.1], 0.05, 0.05, 6, '#c77a48').build(), give: { scrap: 2 }, n: 'Scrap metal' },
  heap: { geo: () => { const g = new Geo(27); g.at(0, 0.14, 0, 0.25, 0.3, 0.12).box(1.1, 0.07, 0.8, 0, 0, 0, '#a8583a').at(0.15, 0.3, 0.05, -0.35, 1.3, 0.25).box(0.8, 0.07, 0.6, 0, 0, 0, '#7f8d90').at(-0.2, 0.36, -0.1, 0.5, 2.2, 0.3).box(0.6, 0.06, 0.5, 0, 0, 0, '#c4683f').at().cyl([-0.55, 0.12, 0.3], [0.5, 0.5, -0.15], 0.07, 0.07, 7, '#6d7d82').cyl([0.3, 0.05, 0.45], [-0.1, 0.62, 0.05], 0.05, 0.05, 6, '#c77a48'); return g.build(); }, give: { scrap: 5 }, n: 'Heap of scrap' },
  clam: { geo: () => new Geo(24).blob(0, 0.08, 0, 0.24, 0.1, 0.2, '#e8d3d0', 0.08, 1).blob(0, 0.16, 0.03, 0.22, 0.07, 0.17, '#cfa6b4', 0.08, 1).build(), give: { raw: 1 }, n: 'Giant clam' },
  nut: { geo: () => new Geo(25).blob(0, 0.14, 0, 0.16, 0.17, 0.16, '#7a5232', 0.06, 1).build(), give: { coconut: 1 }, n: 'Coconut' },
  barrel: { geo: () => new Geo(28).path([[0, 0, 0, 0.3], [0, 0.3, 0, 0.33], [0, 0.36, 0, 0.35], [0, 0.62, 0, 0.35], [0, 0.68, 0, 0.33], [0, 0.98, 0, 0.3]], 12, '#c4533b', '#a8432f').cyl([0.1, 0.98, 0], [0.1, 1.03, 0], 0.05, 0.05, 6, '#26343a').build(), give: { oil: 3 }, n: 'Oil drum' },
  page: { geo: () => new Geo(29).at(0, 0.075, 0, 0, 0.5, Math.PI / 2 - 0.12).path([[0, -0.2, 0, 0.058], [0, 0.06, 0, 0.062], [0, 0.13, 0, 0.034], [0, 0.24, 0, 0.026]], 10, '#8fd0c4', '#a6ddd2').cyl([0, 0.23, 0], [0, 0.275, 0], 0.024, 0.021, 7, '#c9a46b').cyl([0, -0.15, 0], [0, 0.04, 0], 0.0635, 0.0655, 10, '#f6efdc').build(), n: 'Message in a bottle' },
  crate: { geo: () => { const g = new Geo(26); g.box(0.8, 0.6, 0.6, 0, 0.3, 0, '#c58c4e'); for (const x of [-0.32, 0.32]) g.box(0.1, 0.64, 0.64, x, 0.3, 0, '#8e5f33'); g.box(0.84, 0.07, 0.64, 0, 0.56, 0, '#a87440'); return g.build(); }, n: 'Washed-up crate', loot: true }
};
const LOOT = [['can', 1], ['bottle', 1], ['cloth', 2], ['scrap', 3], ['bottle', 1], ['cloth', 3], ['can', 1], ['bandage', 1], ['fiber', 5], ['arrow', 6], ['scrap', 4], ['wood', 5]], RICH = [['oil', 1], ['flare', 1], ['steel', 1], ['bandage', 2], ['gland', 1]];

// ---- instanced models: every copy is kept in `m`, only those near the camera are drawn ----
const Nodes = [], inst = {}; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
class Pool {
  constructor(geo, mat, cap, range, shadow = true) { this.m = new Float32Array(cap * 16); this.cap = cap; this.n = 0; this.range = range * (LOWQ() ? 0.68 : 1); this.dirty = true; const q = this.mesh = new THREE.InstancedMesh(geo, mat, cap); q.count = 0; q.castShadow = shadow; q.receiveShadow = true; q.frustumCulled = false; worldGroup.add(q); }
  set(i, x, y, z, ry = 0, s = 1, tilt = 0, tz = 0) { _m.compose(V(x, y, z), _q.setFromEuler(_e.set(tilt, ry, tz, 'YXZ')), V(s, s, s)).toArray(this.m, i * 16); this.dirty = true; }
  put(...a) { if (this.n >= this.cap) return 0; this.set(this.n, ...a); return this.n++; }
  hide(i) { this.m[i * 16 + 15] = 0; this.dirty = true; }
  refresh(x, z) { const a = this.mesh.instanceMatrix.array, m = this.m, r2 = this.range * this.range; let c = 0; for (let i = 0; i < this.n; i++) { const o = i * 16; if (!m[o + 15]) continue; const dx = m[o + 12] - x, dz = m[o + 14] - z; if (dx * dx + dz * dz > r2) continue; for (let k = 0; k < 16; k++) a[c * 16 + k] = m[o + k]; c++; } this.mesh.count = c; this.mesh.visible = c > 0 && !this.off; const im = this.mesh.instanceMatrix; im.clearUpdateRanges(); im.addUpdateRange(0, c * 16); im.needsUpdate = true; this.dirty = false; }
}
let worldGroup = null, poolAt = null;
const pool = (name, geo, mat, cap, range, shadow) => inst[name] = new Pool(geo, mat, cap, range, shadow);
function refreshPools(x, z) { const far = !poolAt || Math.hypot(poolAt[0] - x, poolAt[1] - z) > 5; if (far) poolAt = [x, z]; for (const k in inst) if (far || inst[k].dirty) inst[k].refresh(poolAt[0], poolAt[1]); }

// ---- making the whole island from a seed ----
const BACK = { bush: 3, reed: 2, palm: 6 };            // days until these grow back
function addNode(kind, x, y, z, ry = 0, s = 1, o = {}) { const n = Object.assign({ id: Nodes.length, kind, x, y, z, ry, s, alive: true, i: inst[kind].put(x, y, z, ry, s, o.tilt || 0) }, o); Nodes.push(n); return n; }
let daily = [];
const treeCol = n => { n.col = n.kind === 'palm' ? Col.circle(n.x, n.z, 0.3, n.y - 1, n.y + 5) : Col.circle(n.x, n.z, n.s * 0.88, n.y - 1, n.y + n.s * 0.95); };
function buildWorld(seed) {
  G.seed = seed; noiseSeed = seed; const r = rng(seed); Col.map.clear(); Nodes.length = 0; daily = []; if (worldGroup) { scene.remove(worldGroup); worldGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); } worldGroup = new THREE.Group(); scene.add(worldGroup); for (const k in inst) delete inst[k]; poolAt = null;
  const a0 = r() * TAU; G.a0 = a0; G.sites = SITES.map((w, i) => { const a = a0 + [0, 2.09, 4.19, 0.52, 2.62, 4.71][i] + (r() - 0.5) * 0.24; return Object.assign({ a, x: Math.cos(a) * w.r, z: Math.sin(a) * w.r, taken: false }, w); });
  ISLETS = [[1.31, 114], [3.40, 142], [5.50, 184]].map(([d, q]) => { const a = a0 + d + (r() - 0.5) * 0.12; return { x: Math.cos(a) * q, z: Math.sin(a) * q, r: 15, h: 10 }; }); G.whale = { a: a0 + 5.34, r: 124 }; G.whale.x = Math.cos(G.whale.a) * G.whale.r; G.whale.z = Math.sin(G.whale.a) * G.whale.r;
  FLAT = G.sites.map(w => ({ x: w.x, z: w.z, r: w.flat, y: w.y })).concat({ x: G.whale.x, z: G.whale.z, r: 10, y: -6.7 }); buildTerrain(); G.fixedCounts = null; const lo = COARSE || LOWQ();
  pool('palm', palmGeo(), MAT.palm, 110, 260); pool('boulder', rockGeo(41, '#8d8f8e'), MAT.flat, 110, 170); pool('bush', bushGeo(true), MAT.flat, 40, 120); pool('bare', bushGeo(false), MAT.flat, 40, 120); pool('reed', reedGeo(), MAT.grass, 90, 80); pool('stump', new Geo(7).cyl([0, -0.2, 0], [0.03, 0.4, 0], 0.27, 0.25, 6, '#8a6a48', '#d9b98a').build(), MAT.flat, 110, 90);
  for (const k in PICK) pool(k, PICK[k].geo(), MAT.flat, k === 'scrap' ? 120 : k === 'page' ? 16 : 95, 115); for (const k of ['bare', 'stump']) inst[k].n = inst[k].cap;
  const clear = (x, z, d) => G.sites.every(w => Math.hypot(w.x - x, w.z - z) > w.flat * 0.8 + d) && Math.hypot(x - HILL.x, z - HILL.z) > 6 + d && Math.hypot(x - G.whale.x, z - G.whale.z) > 9 + d;
  const spot = (n, R, ok, fn, R0 = 0) => { for (let t = 0, c = 0; t < n * 40 && c < n; t++) { const a = r() * TAU, d = Math.sqrt(lerp(R0 * R0, R * R, r())), x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (ok(x, y, z) && clear(x, z, 0)) { fn(x, y, z); c++; } } };
  const taken = [], apart = (x, z, d) => { if (taken.some(t => Math.hypot(t[0] - x, t[1] - z) < d)) return false; taken.push([x, z]); return true; };
  spot(54, 66, (x, y, z) => y > 1.7 && y < 9 && slopeAt(x, z) < 0.6 && apart(x, z, 3.6), (x, y, z) => treeCol(addNode('palm', x, y - 0.1, z, r() * TAU, 0.85 + r() * 0.35, { hp: 9 })));
  for (const s of ISLETS) for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 7, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = heightAt(x, z); if (y > 1 && apart(x, z, 2.2)) { const n = addNode(i < 6 ? 'palm' : 'bush', x, y - 0.1, z, r() * TAU, 0.9, i < 6 ? { hp: 9 } : {}); if (i < 6) treeCol(n); } }
  spot(28, 62, (x, y, z) => y > 0.6 && apart(x, z, 3), (x, y, z) => treeCol(addNode('boulder', x, y - 0.15, z, r() * TAU, 0.9 + r() * 0.7, { hp: 15 })));
  spot(56, 248, (x, y, z) => y < -3 && apart(x, z, 4), (x, y, z) => treeCol(addNode('boulder', x, y - 0.2, z, r() * TAU, 1.1 + r() * 1.5, { hp: 18 })), 66);
  spot(10, 56, (x, y, z) => y > 2.6 && y < 9 && apart(x, z, 3), (x, y, z) => addNode('bush', x, y - 0.05, z, r() * TAU, 0.9 + r() * 0.3)); spot(60, 60, (x, y, z) => y > 2.2 && slopeAt(x, z) < 0.7 && apart(x, z, 1.4), (x, y, z) => addNode('reed', x, y - 0.03, z, r() * TAU, 0.9 + r() * 0.4));
  // decoration nobody can touch (the stacks are solid)
  const deco = (name, geo, mat, n, R, ok, smin, smax, range, sh, R0) => { const p = pool(name, geo, mat, n, range, sh); spot(n, R, ok, (x, y, z) => p.put(x, y - 0.04, z, r() * TAU, smin + r() * (smax - smin)), R0); }, bed = (a, b) => (x, y) => y < b && y > a;
  for (let q = 0; q < 2; q++) { const p = pool('stack' + q, stackGeo(61 + q), MAT.flat, 9, 330); spot(9, 246, (x, y, z) => y < -3.5 && apart(x, z, 24) && clear(x, z, 9) && ISLETS.every(s => Math.hypot(s.x - x, s.z - z) > 26), (x, y, z) => { const s = 1.3 + r() * 1.5; p.put(x, y - 0.8, z, r() * TAU, s); Col.circle(x, z, s * 1.12, y - 2, y + 4.8 * s); }, 86); }
  deco('grass', grassGeo(), MAT.grass, lo ? 1300 : 3800, 60, (x, y, z) => y > 2.7 && slopeAt(x, z) < 0.8, 0.8, 1.7, 48, false);
  deco('kelp', kelpGeo(), MAT.kelp, lo ? 380 : 980, 250, (x, y, z) => y < -3.4 && y > -17 && noise(x * 0.05 + 70, z * 0.05) > 0.52, 0.7, 1.4, 105, false, 64); deco('coral1', coralGeo(51, '#e8785a', '#ffb08a'), MAT.flat, 220, 215, (x, y, z) => y < -2.4 && noise(x * 0.06, z * 0.06 + 33) > 0.5, 0.7, 1.9, 110, true, 60); deco('coral2', coralGeo(52, '#a06bb0', '#e3a6d8'), MAT.flat, 220, 250, (x, y, z) => y < -4 && noise(x * 0.06, z * 0.06 + 33) > 0.45, 0.8, 2.4, 110, true, 70);
  deco('fan', fanGeo(), MAT.flat, 180, 250, bed(-17, -3.5), 0.7, 2, 90, true, 66); deco('tube', tubeGeo(), MAT.flat, 150, 235, bed(-15, -3.5), 0.6, 1.6, 80, true, 66); deco('star', starGeo(), MAT.flat, 110, 150, bed(-9, -0.5), 0.6, 1.2, 42, false, 50); deco('rock2', rockGeo(44, '#6f6a70', 0), MAT.flat, lo ? 260 : 620, 256, (x, y) => y < -2, 0.2, 0.9, 85, true, 60);
  { const a = pool('polyp', polypGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 170, 130, false), b = pool('stem', polypStemGeo(), MAT.flat, 170, 60, false); spot(170, 254, (x, y, z) => y < -8.5 && noise(x * 0.045 + 11, z * 0.045 + 5) > 0.48, (x, y, z) => { const t = r() * TAU, s = 0.8 + r() * 1.2; a.put(x, y, z, t, s); b.put(x, y, z, t, s); }, 150); }
  for (const w of G.sites) { const k = new Wreck(w, w.id === 'chapel' ? Math.atan2(-w.x, -w.z) + Math.PI : r() * TAU); SITE_BUILD[w.id](k); k.done(); } buildWhale(r); buildLighthouse();
  { const s = ISLETS[2], x = s.x + 1.5, z = s.z + 1; addNode('page', x, heightAt(x, z), z, 0, 1, { page: 'ships', fixed: true }); } G.fixedNodes = Nodes.length;
}
// the tide leaves new things on the beach and the seabed every morning; the best of it lies furthest out
function washUp(day, dead = {}) {
  for (const n of daily) { inst[n.kind].hide(n.i); n.alive = false; } Nodes.length = G.fixedNodes; daily = []; if (!G.fixedCounts) { G.fixedCounts = {}; for (const k in PICK) G.fixedCounts[k] = inst[k].n; } for (const k in PICK) { inst[k].n = G.fixedCounts[k]; inst[k].dirty = true; }
  const r = rng(G.seed * 31 + day * 977), low = lowOf(day), far = clamp(86 + day * 17, 100, 244), L = DIFF().loot * (1 + 0.35 * ((G.crew || 1) - 1)), add = (kind, k, R0, R1, ok) => { const n = Math.max(1, Math.round(k * L)); for (let t = 0, c = 0; t < n * 30 && c < n; t++) { const a = r() * TAU, d = R0 + r() * (R1 - R0), x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (!ok(y) || slopeAt(x, z) > 0.9 || (y < 6 && Col.near(x, z).some(q => Math.hypot(q.x - x, q.z - z) < (q.r || Math.hypot(q.hx, q.hz)) + 0.3))) continue; daily.push(addNode(kind, x, y, z, r() * TAU, 0.95 + r() * 0.3, { daily: true })); c++; } };
  add('drift', 14, 30, 72, y => y > -0.5 && y < 3); add('drift', 12, 68, far, y => y > low - 0.4 && y < -1); add('pebble', 10, 20, 70, y => y > 0.2); add('pebble', 10, 66, far, y => y > low - 0.4 && y < -1); add('clam', 8, 66, far, y => y > low - 0.8 && y < -2.5); add('nut', 4, 20, 62, y => y > 1); add('crate', 2, 62, far * 0.8, y => y > low - 0.3 && y < -1); add('crate', 3, far * 0.72, far, y => y > low - 0.3 && y < -2); add('scrap', 7, 66, far, y => y > low - 0.3 && y < -2);
  for (const w of G.sites) if (w.y > low - 0.5) for (let i = 0; i < 3; i++) { const a = r() * TAU, d = w.flat * (0.6 + r() * 0.5), x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d; daily.push(addNode('scrap', x, heightAt(x, z), z, r() * TAU, 1, { daily: true })); }
  for (const n of Nodes) if (!n.alive && BACK[n.kind] && (dead[n.id] === undefined || day - dead[n.id] >= BACK[n.kind])) reviveNode(n);
  for (const id in dead) { const n = Nodes[id]; if (n && n.alive && !(BACK[n.kind] && day - dead[id] >= BACK[n.kind])) killNode(n, true); }
}
function reviveNode(n) { n.alive = true; if (n.kind === 'bush') inst.bare.hide(n.i); if (n.kind === 'palm') { inst.stump.hide(n.i); n.hp = 9; n.acc = 0; treeCol(n); } inst[n.kind].set(n.i, n.x, n.y, n.z, n.ry, n.s); }
function killNode(n, quiet) { n.alive = false; inst[n.kind].hide(n.i); if (n.col) { Col.remove(n.col); n.col = null; } if (n.kind === 'palm') { inst.stump.set(n.i, n.x, n.y, n.z, n.ry, n.s); if (!quiet) fallTree(n); } if (n.kind === 'bush') inst.bare.set(n.i, n.x, n.y, n.z, n.ry, n.s); }
const falling = [];
function fallTree(n) { const m = new THREE.Mesh(inst.palm.mesh.geometry, MAT.palm); m.position.set(n.x, n.y, n.z); m.rotation.order = 'YXZ'; m.scale.setScalar(n.s); m.castShadow = true; scene.add(m); falling.push({ m, t: 0, ry: n.ry, a: Math.atan2(n.x - P.x, n.z - P.z) }); }
function stepFalling(dt) { for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.t += dt; const k = Math.min(1, f.t * f.t * 0.75); f.m.quaternion.setFromAxisAngle(V(Math.cos(f.a), 0, -Math.sin(f.a)), k * 1.5).multiply(_q.setFromEuler(_e.set(0, f.ry, 0))); if (k === 1 && !f.hit) { f.hit = true; Snd.play('chop'); FX.burst(f.m.position.x + Math.sin(f.a) * 3, f.m.position.y + 0.4, f.m.position.z + Math.cos(f.a) * 3, 16, { color: '#d9c79a', speed: 3, size: 0.35, life: 0.9, a: 0.6 }); } if (f.t > 2.2) { scene.remove(f.m); falling.splice(i, 1); } } }
