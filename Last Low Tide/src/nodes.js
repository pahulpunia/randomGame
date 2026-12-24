/* What stands on the terrain: colliders, plants, rocks, things to pick up, the wrecks and the lighthouse. */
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
  ceiling(x, z, head, up) { for (const c of this.near(x, z)) if (c.flat && !c.off && c.y0 >= head - 0.05 && c.y0 < head + up) { const [u, v] = this.local(c, x, z); if (Math.abs(u) < c.hx && Math.abs(v) < c.hz) return true; } return false; }
};

// ---- models ----
const palmGeo = () => { const g = new Geo(3); let x = 0, y = 0; for (let i = 0; i < 6; i++) { const nx = x + 0.12 + i * 0.05, ny = y + 1.05; g.cyl([x, y, 0], [nx, ny, 0], 0.26 - i * 0.022, 0.22 - i * 0.022, 6, i % 2 ? '#9a7650' : '#876545'); x = nx; y = ny; }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + g.r() * 0.3, l = 2.5 + g.r() * 0.7, c = i % 2 ? '#4f9a4a' : '#6bb14f', d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), P = (t, w, h) => V(x, y, 0).addScaledVector(d, l * t).addScaledVector(s, w).add(V(0, h, 0)), up = 0.5 + g.r() * 0.3;
    g.leaf(P(0, 0, 0.1), P(0.38, 0.36, up - 0.12), P(0.38, 0, up), c); g.leaf(P(0, 0, 0.1), P(0.38, 0, up), P(0.38, -0.36, up - 0.12), c); g.leaf(P(0.38, 0, up), P(0.38, 0.36, up - 0.12), P(1, 0, -0.75), c); g.leaf(P(0.38, 0, up), P(1, 0, -0.75), P(0.38, -0.36, up - 0.12), c); }
  for (let i = 0; i < 3; i++) g.blob(x + Math.cos(i * 2.1) * 0.24, y - 0.15, Math.sin(i * 2.1) * 0.24, 0.15, 0.17, 0.15, '#7a5232', 0.05, 0); return g.build(); };
const rockGeo = (seed, c, d = 1) => new Geo(seed).blob(0, 0.35, 0, 1, 0.8, 1, c, 0.22, d).build();
const grassGeo = () => { const g = new Geo(5); for (let i = 0; i < 7; i++) { const a = g.r() * TAU, d = g.r() * 0.22, h = 0.3 + g.r() * 0.35, x = Math.cos(a) * d, z = Math.sin(a) * d, b = g.r() * TAU, w = 0.035; g.tri(V(x - Math.cos(b) * w, 0, z - Math.sin(b) * w), V(x + Math.cos(b) * w, 0, z + Math.sin(b) * w), V(x + Math.cos(a) * 0.16, h, z + Math.sin(a) * 0.16), i % 2 ? '#8cab4d' : '#a9bf60'); } return g.build(); };
const reedGeo = () => { const g = new Geo(6); for (let i = 0; i < 14; i++) { const a = g.r() * TAU, d = g.r() * 0.25, h = 0.8 + g.r() * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d; g.tri(V(x - 0.045, 0, z), V(x + 0.045, 0, z), V(x + Math.cos(a) * 0.4, h, z + Math.sin(a) * 0.4), i % 3 ? '#b9cf62' : '#d6d27a'); } return g.build(); };
const bushGeo = full => { const g = new Geo(8); g.blob(0, 0.45, 0, 0.75, 0.6, 0.75, '#3f7d47', 0.2).blob(0.4, 0.35, 0.3, 0.45, 0.4, 0.45, '#4c8d4d', 0.2); if (full) for (let i = 0; i < 12; i++) { const a = g.r() * TAU, b = g.r() * 1.1; g.blob(Math.cos(a) * Math.cos(b) * 0.78, 0.45 + Math.sin(b) * 0.6, Math.sin(a) * Math.cos(b) * 0.78, 0.09, 0.09, 0.09, '#ff4b5f', 0, 0); } return g.build(); };
const kelpGeo = () => { const g = new Geo(9); for (let k = 0; k < 4; k++) { const ox = (g.r() - 0.5) * 0.7, oz = (g.r() - 0.5) * 0.7, h = 2.6 + g.r() * 1.6, a = g.r() * TAU, dx = Math.cos(a) * 0.13, dz = Math.sin(a) * 0.13; for (let i = 0; i < 6; i++) { const y0 = h * i / 6, y1 = h * (i + 1) / 6, w0 = i === 0 ? 0.4 : 1, w1 = i === 5 ? 0 : 1, c = i % 2 ? '#7a8a35' : '#5f7a3a'; g.quad(V(ox - dx * w0, y0, oz - dz * w0), V(ox + dx * w0, y0, oz + dz * w0), V(ox + dx * w1, y1, oz + dz * w1), V(ox - dx * w1, y1, oz - dz * w1), c); } } return g.build(); };
const coralGeo = (seed, c1, c2) => { const g = new Geo(seed); const br = (x, y, z, dx, dy, dz, r, n) => { const e = [x + dx, y + dy, z + dz]; g.cyl([x, y, z], e, r, r * 0.7, 5, n > 1 ? c1 : c2, c2); if (n > 0) for (let i = 0; i < 3; i++) br(...e, dx * 0.6 + (g.r() - 0.5) * 0.5, dy * 0.75, dz * 0.6 + (g.r() - 0.5) * 0.5, r * 0.68, n - 1); }; br(0, -0.1, 0, 0, 0.45, 0, 0.13, 2); return g.build(); };
const fanGeo = () => { const g = new Geo(12); for (let i = -4; i < 5; i++) { const a = i * 0.2, b = a + 0.17; g.leaf(V(0, 0, 0), V(Math.sin(a) * 1.05, Math.cos(a) * (1.15 - Math.abs(i) * 0.05), i % 2 * 0.09), V(Math.sin(b) * 1.05, Math.cos(b) * (1.15 - Math.abs(i) * 0.05), 0), i % 2 ? '#d2567f' : '#e87a92'); } return g.build(); };
const tubeGeo = () => { const g = new Geo(14); for (let i = 0; i < 5; i++) { const x = (g.r() - 0.5) * 0.7, z = (g.r() - 0.5) * 0.7, h = 0.4 + g.r() * 0.7; g.cyl([x, 0, z], [x * 1.3, h, z * 1.3], 0.12, 0.19, 7, '#e7a13f', '#7d3f2a'); } return g.build(); };
const starGeo = () => { const g = new Geo(15); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, P = (t, r, y) => V(Math.cos(t) * r, y, Math.sin(t) * r); g.tri(V(0, 0.09, 0), P(a, 0.32, 0.02), P(a - 0.62, 0.12, 0.02), '#f0653f'); g.tri(V(0, 0.09, 0), P(a + 0.62, 0.12, 0.02), P(a, 0.32, 0.02), '#ff8250'); } return g.build(); };
const PICK = {   // things picked up with E: model, what they give, and the word in the prompt
  drift: { geo: () => new Geo(21).cyl([-0.55, 0.1, 0], [0.5, 0.16, 0.12], 0.1, 0.07, 6, '#cdb592').cyl([0.1, 0.13, 0.05], [0.35, 0.42, -0.12], 0.05, 0.03, 5, '#bda27e').build(), give: { wood: 2 }, n: 'Driftwood' },
  pebble: { geo: () => new Geo(22).blob(0, 0.1, 0, 0.2, 0.15, 0.17, '#a5a9ac', 0.15, 0).blob(0.24, 0.07, 0.1, 0.12, 0.1, 0.12, '#8f9599', 0.15, 0).build(), give: { stone: 2 }, n: 'Stones' },
  scrap: { geo: () => new Geo(23).at(0, 0.08, 0, 0.2, 0.4, 0.1).box(0.7, 0.05, 0.45, 0, 0, 0, '#b0603a').at(0.1, 0.14, 0.1, -0.3, 1.4, 0.2).box(0.5, 0.05, 0.3, 0, 0, 0, '#7f8d90').at().cyl([-0.3, 0.1, 0.2], [0.35, 0.22, -0.1], 0.05, 0.05, 6, '#c77a48').build(), give: { scrap: 2 }, n: 'Scrap metal' },
  clam: { geo: () => new Geo(24).blob(0, 0.08, 0, 0.24, 0.1, 0.2, '#e8d3d0', 0.08, 1).blob(0, 0.16, 0.03, 0.22, 0.07, 0.17, '#cfa6b4', 0.08, 1).build(), give: { raw: 1 }, n: 'Giant clam' },
  nut: { geo: () => new Geo(25).blob(0, 0.14, 0, 0.16, 0.17, 0.16, '#7a5232', 0.06, 1).build(), give: { coconut: 1 }, n: 'Coconut' },
  crate: { geo: () => { const g = new Geo(26); g.box(0.8, 0.6, 0.6, 0, 0.3, 0, '#c58c4e'); for (const x of [-0.32, 0.32]) g.box(0.1, 0.64, 0.64, x, 0.3, 0, '#8e5f33'); g.box(0.84, 0.07, 0.64, 0, 0.56, 0, '#a87440'); return g.build(); }, n: 'Washed-up crate', loot: true }
};
const LOOT = [['can', 1], ['bottle', 1], ['cloth', 2], ['scrap', 3], ['bottle', 1], ['cloth', 2], ['can', 1], ['bandage', 1], ['fiber', 4], ['arrow', 5]];

const Nodes = [];                       // every tree, rock, bush and pickup: { kind, x, y, z, hp, alive, mesh, i }
const inst = {}; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function pool(name, geo, mat, cap, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; inst[name] = m; worldGroup.add(m); return m; }
function put(name, x, y, z, ry = 0, s = 1, tilt = 0, tz = 0) { const m = inst[name], i = m.count++; setInst(m, i, x, y, z, ry, s, tilt, tz); return i; }
function setInst(m, i, x, y, z, ry, s, tilt = 0, tz = 0) { _m.compose(V(x, y, z), _q.setFromEuler(_e.set(tilt, ry, tz, 'YXZ')), V(s, s, s)); m.setMatrixAt(i, _m); m.instanceMatrix.needsUpdate = true; }
function hideInst(name, i) { _m.makeScale(0, 0, 0); _m.setPosition(0, -500, 0); inst[name].setMatrixAt(i, _m); inst[name].instanceMatrix.needsUpdate = true; }
let worldGroup = null;

// ---- wrecks: a hull lofted along its length from ribs, plus boxes, with colliders to match ----
const WRECKS = [
  { id: 'trawler', name: 'Trawler', r: 86, y: -5.1, flat: 13, part: 'lens' }, { id: 'plane', name: 'Seaplane', r: 98, y: -5.6, flat: 12, part: 'battery' },
  { id: 'freighter', name: 'Freighter', r: 134, y: -7.7, flat: 21, part: 'motor', locked: true }, { id: 'sub', name: 'Submarine', r: 160, y: -10.2, flat: 16, part: 'core', locked: true }
];
class Wreck {
  constructor(w, ry) { this.w = w; this.x = w.x; this.y = w.y; this.z = w.z; this.ry = ry; this.g = new Geo(w.r); this.g.jit = 0.1; }
  out(x, z) { return [this.x + x * Math.cos(this.ry) + z * Math.sin(this.ry), this.z - x * Math.sin(this.ry) + z * Math.cos(this.ry)]; }
  box(w, h, d, x, y, z, col, o = {}) { this.g.box(w, h, d, x, y, z, col, o.top); if (o.solid !== false) { const [X, Z] = this.out(x, z); Col.box(X, Z, w, d, this.ry, this.y + y - h / 2, this.y + y + h / 2, { flat: h < 0.35 }); } return this; }
  // ribs(t) gives points [side, up] from the keel to the rim for t in 0..1 along the length (z); gap(i, side) leaves out a stretch
  hull(len, n, ribs, cols, gap, close) {
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (gap && gap(i, s)) continue; const z0 = (i / n - 0.5) * len, z1 = ((i + 1) / n - 0.5) * len, a = ribs(i / n), b = ribs((i + 1) / n);
      for (let k = 0; k < a.length - 1; k++) { const A = V(a[k][0] * s, a[k][1], z0), B = V(b[k][0] * s, b[k][1], z1), C = V(b[k + 1][0] * s, b[k + 1][1], z1), D = V(a[k + 1][0] * s, a[k + 1][1], z0), c = this.g.r() < 0.16 ? '#8c4a2c' : cols[Math.min(k, cols.length - 1)]; this.g.quad(A, B, C, D, c); this.g.quad(D, C, B, A, k === a.length - 2 ? '#6b4a3a' : '#54423c'); }
      const wa = Math.max(...a.map(p => p[0])), wb = Math.max(...b.map(p => p[0])), top = Math.max(a[a.length - 1][1], b[b.length - 1][1]); if (wa + wb < 0.3) continue;
      const [x0, zz0] = this.out(wa * s, z0), [x1, zz1] = this.out(wb * s, z1), L = Math.hypot(x1 - x0, zz1 - zz0); Col.box((x0 + x1) / 2, (zz0 + zz1) / 2, 0.24, L + 0.1, Math.atan2(x1 - x0, zz1 - zz0), this.y - 1, this.y + (close ? top - 0.4 : top)); }
    return this;
  }
  done() { const m = new THREE.Mesh(this.g.build(), MAT.flat); m.position.set(this.x, this.y, this.z); m.rotation.set(0, this.ry, 0); m.castShadow = m.receiveShadow = true; worldGroup.add(m); this.w.mesh = m; }
  crate(x, z, ry = 0) { const [X, Z] = this.out(x, z); addNode('crate', X, Math.max(this.y, heightAt(X, Z)), Z, this.ry + ry, 1, { fixed: true }); }
  part(x, z) { const w = this.w, [X, Z] = this.out(x, z), y = Math.max(this.y, heightAt(X, Z)); w.px = X; w.pz = Z; w.py = y; const g = new Geo(3); g.box(1.1, 0.75, 0.75, 0, 0.375, 0, w.locked ? '#4d5b63' : '#3f6f78', w.locked ? '#5d6d76' : '#4c8893'); g.box(1.14, 0.1, 0.79, 0, 0.66, 0, '#e9b44c'); g.box(0.2, 0.22, 0.06, 0, 0.5, 0.4, '#e9b44c'); const m = w.chest = new THREE.Mesh(g.build(), MAT.flat); m.position.set(X, y, Z); m.rotation.y = this.ry; m.castShadow = true; worldGroup.add(m); Col.circle(X, Z, 0.55, y, y + 0.7);
    const gl = w.glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xffd36b, toneMapped: false })); gl.position.set(X, y + 1.25, Z); worldGroup.add(gl); }
}
const shipRib = (B, H, bow = 0.6) => t => { const w = B * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(0.14 + t * 0.86, 0, 1))), bow), up = H * (1 + 0.45 * Math.pow(t, 4) + 0.12 * Math.pow(1 - t, 3)); return [[w * 0.12, -0.7], [w * 0.7, 0.05], [w * 0.98, H * 0.45], [w, up]]; };
const tubeRib = (R, tail) => t => { const w = R * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(tail + t * (1 - tail), 0, 1))), 0.38), pts = []; for (let k = 0; k <= 7; k++) { const a = k / 7 * Math.PI; pts.push([Math.sin(a) * w, R * 0.82 - Math.cos(a) * w]); } return pts; };
const BUILD_WRECK = {
  trawler(k) { k.hull(17, 12, shipRib(2.9, 2.5), ['#7d3a2c', '#8d4433', '#2f6f78', '#e3dcc8'], (i, s) => s === 1 && (i === 5 || i === 6)); k.g.at(0, 0, 0, 0, 0, 0.0);
    k.box(3.6, 0.2, 3.4, 0, 2.5, -4.6, '#a9834f'); k.box(3, 2, 0.16, 0, 3.6, -6, '#e3dcc8'); k.box(3, 0.7, 0.16, 0, 2.95, -3.2, '#e3dcc8'); k.box(0.16, 2, 2.8, -1.45, 3.6, -4.6, '#e3dcc8'); k.box(0.16, 0.8, 2.8, 1.45, 3, -4.6, '#e3dcc8'); k.box(3.5, 0.18, 3.4, 0, 4.7, -4.6, '#c4533b');
    k.g.cyl([0, 0, 1.5], [0.5, 8.4, 1.1], 0.14, 0.08, 6, '#c9a46b').cyl([0.2, 5.5, 1.3], [-2.4, 3.6, 4.6], 0.08, 0.05, 5, '#c9a46b').cyl([0.2, 5.8, 1.3], [2.8, 5.0, 3.6], 0.08, 0.05, 5, '#c9a46b'); k.crate(-0.9, 1.2, 0.4); k.crate(0.4, 4.4, 1); k.part(0, -2); },
  plane(k) { k.hull(15, 12, tubeRib(1.7, 0.08), ['#d8d4c4', '#d8d4c4', '#e0ddd0', '#e7a33e', '#e0ddd0'], (i, s) => (s === -1 && (i === 6 || i === 7)) || (s === 1 && i === 3), true);
    k.g.at(0, 0, 0, 0, 0, 0.1); k.g.box(8.5, 0.28, 2.4, 5.4, 2.9, 1.6, '#d8d4c4', '#e0ddd0'); k.g.at(0, 0, 0, 0, 0.5, -0.28); k.g.box(5, 0.28, 2.3, -5.6, 1.6, 2.6, '#d8d4c4', '#e0ddd0'); k.g.at(); k.g.box(0.24, 2.8, 1.7, 0, 3.6, -6.4, '#e7a33e').box(4.6, 0.18, 1.2, 0, 2.6, -6.4, '#d8d4c4');
    k.g.cyl([4.6, 3.3, 2.4], [4.6, 3.3, 4], 0.6, 0.45, 8, '#8d9698').box(0.16, 2.6, 0.1, 4.6, 3.3, 4.1, '#40484c').box(1.8, 0.16, 0.1, 4.6, 3.3, 4.1, '#40484c'); k.crate(0.4, 3.6, 0.6); k.crate(0.1, -0.6, 1.3); k.part(0, 1.2); },
  freighter(k) { k.hull(38, 18, shipRib(5.2, 5.4, 0.5), ['#6e2f28', '#843a2e', '#33424e', '#33424e'], (i, s) => (s === -1 && (i === 8 || i === 9)) || (s === 1 && (i === 5 || i === 12)));
    k.box(9.2, 0.24, 8.5, 0, 5.4, -12.5, '#7b6b5b'); k.box(7.5, 5, 0.2, 0, 7.9, -15.6, '#d9d2bf'); k.box(0.2, 5, 5.2, -3.7, 7.9, -13, '#d9d2bf'); k.box(0.2, 5, 5.2, 3.7, 7.9, -13, '#d9d2bf'); k.box(7.5, 3.4, 0.2, 0, 7.1, -10.4, '#d9d2bf'); k.box(8.4, 0.25, 6.2, 0, 10.5, -13, '#c4c0b0'); k.g.cyl([0, 10.5, -13.4], [0.2, 13.6, -13.6], 1.1, 0.95, 9, '#d1603d', '#2c2c30');
    k.box(5.2, 2.3, 2.3, -0.9, 1.1, 6.2, '#c9573c', { top: '#b34a33' }); k.box(5.2, 2.3, 2.3, 0.6, 3.4, 6.5, '#3f8f8b', { top: '#367c79' }); k.box(2.3, 2.3, 5.2, 2.6, 1.1, -2, '#dfa23f', { top: '#c98f35' }); k.box(2.3, 2.3, 4.6, -3, 1.1, -5.4, '#4a6f9a', { top: '#406087' });
    k.g.cyl([-2.5, 5, 3], [-3.4, 14, 1], 0.3, 0.16, 6, '#dfa23f').cyl([-3.2, 12, 1.4], [3.8, 9.4, 6.5], 0.16, 0.1, 5, '#dfa23f'); k.crate(1.4, 2.2, 0.3); k.crate(-2, 1.6, 1.1); k.crate(0.2, 11.5, 0.2); k.crate(0.8, -7.6, 0.8); k.part(0, -10.8); },
  sub(k) { k.hull(30, 18, tubeRib(2.6, 0.03), ['#33434a', '#3a4c54', '#3f525b', '#46606a'], (i, s) => (s === 1 && (i === 7 || i === 8)) || (s === -1 && i === 13), true);
    k.g.box(1.8, 3, 4.6, 0, 6, 1.5, '#3f525b', '#4c6670').box(4.8, 0.2, 1.3, 0, 6.6, 2, '#3f525b').cyl([0, 7.4, 1.5], [0, 9.6, 1.5], 0.13, 0.13, 6, '#6d7f86').cyl([0.4, 7.4, 0.8], [0.4, 8.7, 0.8], 0.09, 0.09, 6, '#6d7f86').box(6, 0.2, 1.6, 0, 2.2, -12.6, '#33434a').box(0.2, 5.4, 1.6, 0, 2.2, -12.6, '#33434a'); k.crate(0.6, 3, 0.4); k.crate(-0.6, -4.5, 1); k.crate(0.5, 9, 0.3); k.part(0, -8.5); }
};

// ---- the lighthouse: broken, on top of the hill ----
const Beacon = { x: HILL.x, z: HILL.z, y: 0, group: null, beams: null, lamp: null };
function buildLighthouse() {
  const y = Beacon.y = heightAt(HILL.x, HILL.z) - 0.2, g = new Geo(31); g.cyl([0, 0, 0], [0, 0.7, 0], 3.2, 3.1, 12, '#8b8a86', '#a19f98'); for (let i = 0; i < 5; i++) g.cyl([0, 0.7 + i * 1.5, 0], [0, 2.2 + i * 1.5, 0], 2.2 - i * 0.13, 2.07 - i * 0.13, 12, i % 2 ? '#d8523c' : '#ece4d3');
  g.cyl([0, 8.2, 0], [0, 8.45, 0], 2.3, 2.3, 12, '#4b5458'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.cyl([Math.cos(a) * 1.35, 8.4, Math.sin(a) * 1.35], [Math.cos(a) * 1.35, 10.2, Math.sin(a) * 1.35], 0.06, 0.06, 4, '#4b5458'); if (i !== 2) g.cyl([Math.cos(a) * 2.15, 8.4, Math.sin(a) * 2.15], [Math.cos(a) * 2.15, 9.2, Math.sin(a) * 2.15], 0.04, 0.04, 4, '#4b5458'); }
  g.cyl([0, 10.2, 0], [0, 11.5, 0], 1.7, 0.05, 10, '#d8523c'); g.box(1.1, 2, 0.2, 0, 1.6, 2.12, '#5c4433'); g.at(2.5, 0, 1.6, 0, 0.9, 0).box(1.2, 1.2, 0.5, 0, 1.2, 0, '#3f6f78', '#4c8893').box(0.9, 0.5, 0.06, 0, 1.4, 0.28, '#223238'); for (let i = 0; i < 4; i++) g.cyl([-0.36 + i * 0.24, 1, 0.25], [-0.36 + i * 0.24, 1, 0.31], 0.08, 0.08, 6, '#e9b44c');
  const grp = Beacon.group = new THREE.Group(), m = new THREE.Mesh(g.build(), MAT.flat); m.castShadow = m.receiveShadow = true; grp.add(m); grp.position.set(HILL.x, y, HILL.z);
  Beacon.lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({ color: 0x39424a, toneMapped: false })); Beacon.lamp.position.y = 9.3; grp.add(Beacon.lamp);
  Beacon.beams = new THREE.Group(); Beacon.beams.position.y = 9.3; const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vT; void main(){ vT=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vT; void main(){ gl_FragColor=vec4(1.,.86,.55,1.)*pow(vT,2.)*.3; }' });
  for (const s of [1, -1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 11, 130, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 65), bm); c.rotation.y = s > 0 ? 0 : Math.PI; c.frustumCulled = false; Beacon.beams.add(c); } Beacon.beams.visible = false; grp.add(Beacon.beams); worldGroup.add(grp);
  Col.circle(HILL.x, HILL.z, 2.25, y, y + 8.3); Col.circle(HILL.x, HILL.z, 3.1, y, y + 0.7); const bx = HILL.x + 2.5, bz = HILL.z + 1.6; Col.circle(bx, bz, 0.6, y, y + 1.8); Beacon.px = bx; Beacon.pz = bz;
}

// ---- making the whole world from a seed ----
const REPLANT = { bush: 1, reed: 1 };                  // these grow back the next day
function addNode(kind, x, y, z, ry = 0, s = 1, o = {}) { const n = Object.assign({ id: Nodes.length, kind, x, y, z, ry, s, alive: true, mesh: kind, i: put(kind, x, y, z, ry, s, o.tilt || 0) }, o); Nodes.push(n); return n; }
let daily = [];
function buildWorld(seed) {
  G.seed = seed; noiseSeed = seed; const r = rng(seed); Col.map.clear(); Nodes.length = 0; daily = []; if (worldGroup) { scene.remove(worldGroup); worldGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); } worldGroup = new THREE.Group(); scene.add(worldGroup);
  const a0 = r() * TAU; G.wrecks = WRECKS.map((w, i) => { const a = a0 + [0, 2.2, 4.1, 1.15][i] + (r() - 0.5) * 0.4; return Object.assign({ a, x: Math.cos(a) * w.r, z: Math.sin(a) * w.r, taken: false }, w); });
  ISLETS = [3.1, 5.2].map(d => { const a = a0 + d + (r() - 0.5) * 0.3, q = 108 + r() * 14; return { x: Math.cos(a) * q, z: Math.sin(a) * q, r: 15, h: 10 }; }); FLAT = G.wrecks.map(w => ({ x: w.x, z: w.z, r: w.flat, y: w.y })); buildTerrain();
  G.fixedCounts = null; const lo = COARSE || settings.quality === 'low';
  pool('palm', palmGeo(), MAT.palm, 110); pool('boulder', rockGeo(41, '#8d8f8e'), MAT.flat, 90); pool('bush', bushGeo(true), MAT.flat, 40); pool('bare', bushGeo(false), MAT.flat, 40); pool('reed', reedGeo(), MAT.grass, 90); pool('stump', new Geo(7).cyl([0, -0.2, 0], [0.03, 0.4, 0], 0.27, 0.25, 6, '#8a6a48', '#d9b98a').build(), MAT.flat, 110);
  for (const k in PICK) pool(k, PICK[k].geo(), MAT.flat, k === 'crate' ? 40 : 70); for (const k of ['bare', 'stump']) { inst[k].count = inst[k].instanceMatrix.count; for (let i = 0; i < inst[k].count; i++) hideInst(k, i); }
  const clear = (x, z, d) => G.wrecks.every(w => Math.hypot(w.x - x, w.z - z) > w.flat * 0.75 + d) && Math.hypot(x - HILL.x, z - HILL.z) > 6 + d;
  const spot = (n, R, ok, fn) => { for (let t = 0, c = 0; t < n * 40 && c < n; t++) { const a = r() * TAU, d = Math.sqrt(r()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (ok(x, y, z) && clear(x, z, 0)) { fn(x, y, z); c++; } } };
  const taken = [], apart = (x, z, d) => { if (taken.some(t => Math.hypot(t[0] - x, t[1] - z) < d)) return false; taken.push([x, z]); return true; };
  spot(62, 66, (x, y, z) => y > 1.7 && y < 9 && slopeAt(x, z) < 0.6 && apart(x, z, 3.6), (x, y, z) => { const s = 0.85 + r() * 0.35; const n = addNode('palm', x, y - 0.1, z, r() * TAU, s, { hp: 9 }); n.col = Col.circle(x, z, 0.3, y - 1, y + 5); });
  for (const s of ISLETS) for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 7, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = heightAt(x, z); if (y > 1 && apart(x, z, 2.2)) { const n = addNode(i < 6 ? 'palm' : 'bush', x, y - 0.1, z, r() * TAU, 0.9, i < 6 ? { hp: 9 } : {}); if (i < 6) n.col = Col.circle(x, z, 0.3, y - 1, y + 5); } }
  spot(30, 62, (x, y, z) => y > 0.6 && apart(x, z, 3), (x, y, z) => { const s = 0.9 + r() * 0.7; const n = addNode('boulder', x, y - 0.15, z, r() * TAU, s, { hp: 12 }); n.col = Col.circle(x, z, s * 0.88, y - 1, y + s * 0.95); });
  spot(38, 175, (x, y, z) => y < -3 && apart(x, z, 4), (x, y, z) => { const s = 1.1 + r() * 1.5; const n = addNode('boulder', x, y - 0.2, z, r() * TAU, s, { hp: 14 }); n.col = Col.circle(x, z, s * 0.88, y - 1, y + s * 0.95); });
  spot(17, 56, (x, y, z) => y > 2.6 && y < 9 && apart(x, z, 3), (x, y, z) => addNode('bush', x, y - 0.05, z, r() * TAU, 0.9 + r() * 0.3)); spot(64, 60, (x, y, z) => y > 2.2 && slopeAt(x, z) < 0.7 && apart(x, z, 1.4), (x, y, z) => addNode('reed', x, y - 0.03, z, r() * TAU, 0.9 + r() * 0.4));
  // decoration nobody can touch
  const deco = (name, geo, mat, n, R, ok, smin, smax, sh) => { pool(name, geo, mat, n, sh); spot(n, R, ok, (x, y, z) => put(name, x, y - 0.04, z, r() * TAU, smin + r() * (smax - smin))); };
  deco('grass', grassGeo(), MAT.grass, lo ? 1300 : 3600, 60, (x, y, z) => y > 2.7 && slopeAt(x, z) < 0.8, 0.8, 1.7, false); const bed = (lo2, hi2) => (x, y, z) => y < hi2 && y > lo2;
  deco('kelp', kelpGeo(), MAT.kelp, lo ? 220 : 520, 178, (x, y, z) => y < -3.4 && y > -14 && noise(x * 0.05 + 70, z * 0.05) > 0.52, 0.7, 1.3, false); deco('coral1', coralGeo(51, '#e8785a', '#ffb08a'), MAT.flat, 130, 165, (x, y, z) => y < -2.4 && noise(x * 0.06, z * 0.06 + 33) > 0.5, 0.7, 1.9); deco('coral2', coralGeo(52, '#a06bb0', '#e3a6d8'), MAT.flat, 110, 175, (x, y, z) => y < -4 && noise(x * 0.06, z * 0.06 + 33) > 0.45, 0.8, 2.2);
  deco('fan', fanGeo(), MAT.flat, 90, 175, bed(-14, -3.5), 0.7, 1.7); deco('tube', tubeGeo(), MAT.flat, 80, 175, bed(-14, -3.5), 0.6, 1.5); deco('star', starGeo(), MAT.flat, 90, 130, bed(-9, -0.5), 0.6, 1.2, false); deco('rock2', rockGeo(44, '#6f6a70', 0), MAT.flat, lo ? 150 : 320, 185, (x, y, z) => y < -2, 0.2, 0.8);
  for (const w of G.wrecks) { const k = new Wreck(w, r() * TAU); BUILD_WRECK[w.id](k); k.done(); } buildLighthouse(); G.fixedNodes = Nodes.length;
}
// the tide leaves new things on the beach and the seabed every morning
function washUp(day, takenIds = []) {
  for (const n of daily) { hideInst(n.mesh, n.i); n.alive = false; } Nodes.length = G.fixedNodes; daily = []; const base = {}; for (const k in PICK) { base[k] = G.fixedCounts ? G.fixedCounts[k] : inst[k].count; inst[k].count = base[k]; } if (!G.fixedCounts) G.fixedCounts = Object.assign({}, base);
  const r = rng(G.seed * 31 + day * 977), low = lowOf(day), add = (kind, n, R0, R1, ok) => { for (let t = 0, c = 0; t < n * 30 && c < n; t++) { const a = r() * TAU, d = R0 + r() * (R1 - R0), x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); if (!ok(y) || slopeAt(x, z) > 0.9 || (y < 6 && Col.near(x, z).some(c2 => c2.r && Math.hypot(c2.x - x, c2.z - z) < c2.r + 0.3))) continue; daily.push(addNode(kind, x, y, z, r() * TAU, 0.95 + r() * 0.3, { daily: true })); c++; } };
  add('drift', 16, 30, 72, y => y > -0.5 && y < 3); add('drift', 16, 68, 160, y => y > low - 0.4 && y < -1); add('pebble', 12, 20, 70, y => y > 0.2); add('pebble', 14, 66, 150, y => y > low - 0.4 && y < -1); add('clam', 13, 66, 165, y => y > low - 0.8 && y < -2.5); add('nut', 7, 20, 62, y => y > 1); add('crate', 5, 62, 150, y => y > low - 0.3 && y < -1); add('scrap', 6, 66, 160, y => y > low - 0.3 && y < -2);
  for (const w of G.wrecks) for (let i = 0; i < 4; i++) { const a = r() * TAU, d = w.flat * (0.45 + r() * 0.6), x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d; daily.push(addNode('scrap', x, heightAt(x, z), z, r() * TAU, 1, { daily: true })); }
  for (const n of Nodes) if (REPLANT[n.kind] && !n.alive) { n.alive = true; if (n.kind === 'bush') hideInst('bare', n.i); setInst(inst[n.kind], n.i, n.x, n.y, n.z, n.ry, n.s); }
  for (const id of takenIds) if (Nodes[id]) killNode(Nodes[id], true);
}
function killNode(n, quiet) { n.alive = false; hideInst(n.mesh, n.i); if (n.col) { Col.remove(n.col); n.col = null; } if (n.kind === 'palm') { setInst(inst.stump, n.i, n.x, n.y, n.z, n.ry, n.s); if (!quiet) fallTree(n); } if (n.kind === 'bush') setInst(inst.bare, n.i, n.x, n.y, n.z, n.ry, n.s); }
const falling = [];
function fallTree(n) { const m = new THREE.Mesh(inst.palm.geometry, MAT.palm); m.position.set(n.x, n.y, n.z); m.rotation.order = 'YXZ'; m.scale.setScalar(n.s); m.castShadow = true; scene.add(m); falling.push({ m, t: 0, ry: n.ry, a: Math.atan2(n.x - P.x, n.z - P.z) }); }
function stepFalling(dt) { for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.t += dt; const k = Math.min(1, f.t * f.t * 0.75); f.m.quaternion.setFromAxisAngle(V(Math.cos(f.a), 0, -Math.sin(f.a)), k * 1.5).multiply(_q.setFromEuler(_e.set(0, f.ry, 0))); if (k === 1 && !f.hit) { f.hit = true; Snd.play('chop'); FX.burst(f.m.position.x + Math.sin(f.a) * 3, f.m.position.y + 0.4, f.m.position.z + Math.cos(f.a) * 3, 16, { color: '#d9c79a', speed: 3, size: 0.35, life: 0.9, a: 0.6 }); } if (f.t > 2.2) { scene.remove(f.m); falling.splice(i, 1); } } }
