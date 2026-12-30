// A small modelling kit for aircraft, used by make-jets.mjs. Shapes are given as numbers (cross sections of a body, planforms of a wing) and
// come out as smooth meshes with creases where surfaces really meet. Only the right half is made; the game mirrors it.
// Coordinates while modelling: s = metres back from the nose tip, x = right, y = up.
import zlib from 'node:zlib';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export { clamp, lerp, ss };
// materials (the shader has a colour for each)
export const M = { paint: 0, metal: 1, radome: 2, black: 3, seat: 4, seal: 5, duct: 6, strip: 7, helmet: 8, white: 9, burner: 10, visor: 11, suit: 12, dash: 13, lightL: 14, lightR: 15, glow: 16, bare: 17, eye: 18 };

// a curve through [s, value...] rows that never overshoots (monotone cubic), one per column
export function curve(rows) {
  const n = rows.length, C = rows[0].length - 1, m = [];
  for (let c = 1; c <= C; c++) { const d = [], k = Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0])); k[0] = d[0]; k[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) k[i] = 0; else { const a = rows[i][0] - rows[i - 1][0], b = rows[i + 1][0] - rows[i][0]; k[i] = 3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); } } m.push(k); }
  return s => { let i = 0; s = clamp(s, rows[0][0], rows[n - 1][0]); while (i < n - 2 && s > rows[i + 1][0]) i++; const h = rows[i + 1][0] - rows[i][0], t = (s - rows[i][0]) / h, t2 = t * t, t3 = t2 * t; return m.map((k, c) => (2 * t3 - 3 * t2 + 1) * rows[i][c + 1] + (t3 - 2 * t2 + t) * h * k[i] + (-2 * t3 + 3 * t2) * rows[i + 1][c + 1] + (t3 - t2) * h * k[i + 1]); };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export { sub, cross, norm, dot };

export class Jet {
  constructor(name, L, cg, detail = 1) { this.name = name; this.L = L; this.cg = cg; this.k = detail; this.parts = {}; this.lines = { top: [], bot: [], side: [] }; this.info = { L, cg, points: {} }; this.zn = null; this.spans = {}; this.made = []; this.extra = false; }
  /* Which part of the aircraft the shapes made in f belong to, so that it can be shot off: 1 wing, 3 tail, 5 fin (9: a fin in the middle), 7 canard;
     everything else is the body, 0. The left half gets the next number. a, b: where the part starts and where its tip is [x, y]. */
  zone(id, a, b, f) { const was = this.zn; if (a) this.spans[id] = { a, b }; const q = this.spans[id]; this.zn = q ? { id, ...q } : null; f(); this.zn = was; }
  along(p) { const z = this.zn; if (!z) return [0, clamp(p[2] / this.L, 0, 1)]; const dx = z.b[0] - z.a[0], dy = z.b[1] - z.a[1]; return [z.id, clamp(((p[0] - z.a[0]) * dx + (p[1] - z.a[1]) * dy) / (dx * dx + dy * dy), 0, 1)]; }
  part(n, pivot, axis) { const p = this.parts[n] || (this.parts[n] = { T: [], pivot: [0, 0, 0], axis: [1, 0, 0] }); if (pivot) p.pivot = [pivot[0], pivot[1], pivot[2] - this.cg]; if (axis) p.axis = norm(axis); return p; }
  n(v, min = 3) { return Math.max(min, Math.round(v * this.k)); }                                  // how many steps, at this level of detail
  // triangles, given as [x, y, s] points; crease: sharper angles than this (degrees) stay sharp
  tri(p, a, b, c, m, crease = 38) { if (len(cross(sub(b, a), sub(c, a))) < 1e-9) return; const u = [a, b, c].map(q => this.along(q)); this.part(p).T.push({ p: [a, b, c].map(q => [q[0], q[1], q[2] - this.cg]), m, cr: Math.cos(crease * Math.PI / 180), z: u[0][0], u: u.map(q => q[1]), e: this.extra }); }
  quad(p, a, b, c, d, m, cr) { this.tri(p, a, b, c, m, cr); this.tri(p, a, c, d, m, cr); }
  // a grid of points [row][column] skinned with quads; flip turns it inside out; skip(row, column) leaves a hole; m may be a function
  skin(p, G, m, { flip = false, skip = null, crease = 38 } = {}) { for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < G[i].length - 1; j++) { if (skip && skip(i, j)) continue; const a = G[i][j], b = G[i][j + 1], c = G[i + 1][j + 1], d = G[i + 1][j], k = typeof m === 'function' ? m(i, j, a) : m; if (flip) this.quad(p, a, b, c, d, k, crease); else this.quad(p, a, d, c, b, k, crease); } }
  cap(p, ring, m, flip = false, at) { const n = ring.length, c = at || ring.reduce((q, v) => [q[0] + v[0] / n, q[1] + v[1] / n, q[2] + v[2] / n], [0, 0, 0]); for (let i = 0; i < n - 1; i++) flip ? this.tri(p, c, ring[i], ring[i + 1], m, 20) : this.tri(p, c, ring[i + 1], ring[i], m, 20); }

  /* A body: rows of [s, half width, height above, depth below, centre height, squareness above, squareness below]. Squareness 2 is an ellipse,
     4 a rounded box, 1.3 has a sharp edge along its side. cut: { s0, s1, a } leaves the cockpit open (a = angle from the top, degrees). */
  body(p, rows, { m = M.paint, around = 40, step = 0.34, x = 0, cut = null, at = [], full = false, crease = 38, close = false } = {}) {
    const f = curve(rows), s0 = rows[0][0], s1 = rows[rows.length - 1][0], S = new Set([s0, s1, ...at, ...(cut ? [cut.s0, cut.s1] : [])]), n = this.n((s1 - s0) / step, 5); for (let i = 1; i < n; i++) S.add(s0 + (s1 - s0) * i / n); if (rows[0][1] < 0.02) for (const e of [0.015, 0.05, 0.11, 0.2]) S.add(s0 + e * (s1 - s0) * 0.35);
    const list = [...S].sort((a, b) => a - b).filter((v, i, A) => !i || v - A[i - 1] > 1e-4), N = this.n(around, 8), A = []; for (let j = 0; j <= N; j++) A.push(Math.PI * j / N); if (cut) { const c = cut.a * Math.PI / 180; let b = 0; for (let j = 0; j <= N; j++) if (Math.abs(A[j] - c) < Math.abs(A[b] - c)) b = j; A[b] = c; cut.j = b; }
    const ring = s => { const [w, t, b, c, nt, nb] = f(s), R = []; for (const a of A) { const up = a <= Math.PI / 2, e = 2 / (up ? nt : nb), S = Math.pow(Math.abs(Math.sin(a)), e), C = Math.pow(Math.abs(Math.cos(a)), e); R.push([x + w * S, c + (up ? t : -b) * C, s]); } if (!full) return R; for (let j = N - 1; j > 0; j--) R.push([2 * x - R[j][0], R[j][1], s]); R.push(R[0]); return R; };
    const G = list.map(ring); this.skin(p, G, m, { crease, skip: cut ? (i, j) => list[i] >= cut.s0 - 1e-4 && list[i + 1] <= cut.s1 + 1e-4 && j < cut.j : null }); if (p === 'body' && !x && !this.info.prof) { const P = this.info.prof = []; for (let i = 0; i <= 44; i++) { const s = lerp(s0, s1, i / 44), [w, t, b, c] = f(s); P.push([+(s - this.cg).toFixed(2), +w.toFixed(3), +(c + t).toFixed(3), +(c - b).toFixed(3)]); } } if (close) this.cap(p, G[G.length - 1], typeof m === 'function' ? m(0, 0, G[G.length - 1][0]) : m, false, [x, f(s1)[3], s1]); /* (round the axis: half a ring has its middle beside it) */ return { f, list, G, ring };
  }

  /* A wing, fin or tail: stations from root to tip, each { x, y, le, te, t } (t = thickness as a share of the chord). flaps: [{ from, to, h, part }]
     (from, to = share of the span, h = share of the chord where the hinge is) become their own moving parts. */
  wing(p, st, { m = M.paint, nc = 12, per = 5, flaps = [], slats = null, round = true, tip = true, half = false, droop = 0, line = 'top', edge = M.paint, zone = 0 } = {}) {
    if (zone) { const a = st[0], b = st[st.length - 1], o = arguments[2]; let r; this.zone(zone, [a.x, a.y], [b.x, b.y], () => { r = this.wing(p, st, { ...o, zone: 0 }); }); return r; }
    const SD = half ? [-1] : [1, -1];
    const U = [0]; for (let i = 1; i < st.length; i++) U.push(U[i - 1] + Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y)); const T = U[U.length - 1], us = U.map(u => u / T);
    const at = u => { let i = 0; while (i < st.length - 2 && u > us[i + 1]) i++; const k = (u - us[i]) / (us[i + 1] - us[i] || 1), a = st[i], b = st[i + 1], q = {}; for (const e of ['x', 'y', 'le', 'te', 't']) q[e] = lerp(a[e], b[e], k); const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; q.nx = -dy / l; q.ny = dx / l; return q; };
    const foil = c => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c), C0 = this.n(nc, 5);
    const pt = (q, c, side) => { const ch = q.te - q.le, h = foil(c) * q.t * ch * side - droop * ch * Math.pow(1 - clamp(c / 0.3, 0, 1), 2); return [q.x + q.nx * h, q.y + q.ny * h, q.le + ch * c]; };
    const cuts = [0, 1, ...us, ...flaps.flatMap(f => [f.from, f.to])].sort((a, b) => a - b).filter((v, i, A) => !i || v - A[i - 1] > 1e-4), spans = [];
    for (let i = 0; i < cuts.length - 1; i++) { const n = Math.max(1, Math.round((cuts[i + 1] - cuts[i]) * T * per / 5 * this.k)); for (let k = 0; k < n; k++) spans.push([lerp(cuts[i], cuts[i + 1], k / n), lerp(cuts[i], cuts[i + 1], (k + 1) / n)]); }
    const cs = (a, b) => { const r = []; for (let i = 0; i <= C0; i++) { const k = i / C0; r.push(a === 0 ? b * (1 - Math.cos(k * Math.PI / 2 * 1.0)) * (1) : lerp(a, b, k)); } return r; };
    for (const [u0, u1] of spans) {
      const um = (u0 + u1) / 2, fl = flaps.find(f => um > f.from && um < f.to), end = fl ? fl.h : 1, a = at(u0), b = at(u1), C = cs(0, end);
      for (const side of SD) for (let i = 0; i < C.length - 1; i++) { const q = [pt(a, C[i], side), pt(a, C[i + 1], side), pt(b, C[i + 1], side), pt(b, C[i], side)]; side > 0 ? this.quad(p, q[0], q[1], q[2], q[3], m, 50) : this.quad(p, q[0], q[3], q[2], q[1], m, 50); }
      if (fl) { this.quad(p, pt(a, end, 1), pt(a, end, -1), pt(b, end, -1), pt(b, end, 1), M.seal, 10); }
    }
    for (const f of flaps) {
      const a = at(f.from + 0.004), b = at(f.to - 0.004), g = 0.012, mid = q => { const ch = q.te - q.le; return [q.x, q.y, q.le + ch * (f.h + g)]; }, A = mid(a), B = mid(b); this.part(f.part, A, sub(B, A)); const n = this.n((f.to - f.from) * T * per / 5, 1), C = []; for (let i = 0; i <= Math.max(3, C0 >> 1); i++) C.push(lerp(f.h + g, 1, i / Math.max(3, C0 >> 1)));
      const nose = q => { const t = pt(q, f.h + g, 1), l = pt(q, f.h + g, -1); return [(t[0] + l[0]) / 2, (t[1] + l[1]) / 2, t[2] - Math.hypot(t[0] - l[0], t[1] - l[1]) * 0.35]; };
      for (let k = 0; k < n; k++) { const c = at(lerp(f.from + 0.004, f.to - 0.004, k / n)), d = at(lerp(f.from + 0.004, f.to - 0.004, (k + 1) / n)); for (const side of SD) { for (let i = 0; i < C.length - 1; i++) { const q = [pt(c, C[i], side), pt(c, C[i + 1], side), pt(d, C[i + 1], side), pt(d, C[i], side)]; side > 0 ? this.quad(f.part, q[0], q[1], q[2], q[3], m, 50) : this.quad(f.part, q[0], q[3], q[2], q[1], m, 50); } const e = [nose(c), pt(c, C[0], side), pt(d, C[0], side), nose(d)]; side > 0 ? this.quad(f.part, e[0], e[1], e[2], e[3], m, 60) : this.quad(f.part, e[0], e[3], e[2], e[1], m, 60); } }
      for (const [q, w] of [[a, 1], [b, -1]]) for (let i = 0; i < C.length - 1; i++) { const e = [pt(q, C[i], 1), pt(q, C[i], -1), pt(q, C[i + 1], -1), pt(q, C[i + 1], 1)]; w > 0 ? this.quad(f.part, e[0], e[1], e[2], e[3], m, 10) : this.quad(f.part, e[0], e[3], e[2], e[1], m, 10); }
    }
    if (tip) { const q = at(1), C = cs(0, 1), h = q.t * (q.te - q.le) * (round ? 0.55 : 0), o = C.map((c, i) => { const y = pt(q, c, 1), z = pt(q, c, -1), k = Math.sqrt(Math.max(0, foil(c) * 2)); return [(y[0] + z[0]) / 2 + q.ny * h * k, (y[1] + z[1]) / 2 - q.nx * h * k, y[2]]; }); for (let i = 0; i < C.length - 1; i++) { if (!half) this.quad(p, pt(q, C[i], 1), pt(q, C[i + 1], 1), o[i + 1], o[i], edge, 60); this.quad(p, o[i], o[i + 1], pt(q, C[i + 1], -1), pt(q, C[i], -1), edge, 60); } }
    // panel lines: spars, ribs and the outlines of the moving parts, in the view this surface is seen from
    const V = q => line === 'side' ? [q[2] - this.cg, q[1]] : [q[2] - this.cg, q[0]], put = (a, b, w = 1) => { if (line === 'none') return; for (const l of line === 'side' ? ['side'] : ['top', 'bot']) this.lines[l].push([...V(a), ...V(b), w]); }, P = (u, c) => { const q = at(u); return [q.x, q.y, lerp(q.le, q.te, c)]; };
    for (const c of [0.13, 0.36, 0.58]) for (let i = 0; i < us.length - 1; i++) put(P(us[i] + 0.0001, c), P(us[i + 1] - 0.0001, c), 0.8); const ribs = Math.max(2, Math.round(T / 0.95)); for (let i = 1; i < ribs; i++) { const u = i / ribs; put(P(u, 0.13), P(u, flaps.find(f => u > f.from && u < f.to)?.h || 0.98), i % 2 ? 0.6 : 1); }
    for (const f of flaps) { put(P(f.from, f.h), P(f.to, f.h), 1.6); put(P(f.from, f.h), P(f.from, 1), 1.6); put(P(f.to, f.h), P(f.to, 1), 1.6); }
    if (!this.extra) this.made.push({ p, zone: this.zn ? this.zn.id : 0, flaps, at, P, T }); return { at, P, T };
  }

  /* A round jet pipe: petals outside, dark cone inside, the hot end of the engine deep in it. One that swings (part p is not the body) turns in a ball
     joint round its pivot, and what lies in front of that stays with the body: swinging along with the pipe it would come out through the skin. */
  nozzle(p, { s, x = 0, y = 0, r0, r1, len: l, n = 64, deep = 0.9, flat = 1 }) {
    // (sixteen petals, and between them strips that lie a little deeper and end a little sooner: the shader in planes.js draws the gaps in the same places)
    const N = this.n(n, 10), ring = (r, z, pet = 0) => { const R = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = N < 48 ? 0 : ss(0.35, 0.95, Math.cos(a * 16)), k = r * (1 - pet * c); R.push([x + Math.sin(a) * k, y + Math.cos(a) * k * flat, z - pet * c * r1 * 1.6]); } return R; };
    const swings = p !== 'body', at = s + 0.15, ball = swings ? [-0.29, -0.21, -0.13, -0.06].map(d => ring(Math.sqrt(r0 * r0 * 1.03 - d * d), at + d)) : [ring(r0 * 1.0, s - 0.02)], joint = swings ? at : s, H = 'body';
    this.skin(p, [...ball, ring(r0 * (swings ? 1.015 : 1.005), s + Math.max(l * 0.12, swings ? 0.15 : 0)), ring(lerp(r0, r1, 0.42), s + l * 0.5, 0.022), ring(r1, s + l, 0.04)], M.metal, { crease: 25 }); this.skin(p, [ring(r1, s + l, 0.04), ring(r1 * 0.96, s + l * 0.995, 0.04)], M.metal, { crease: 10 });
    this.skin(p, [ring(r1 * 0.96, s + l * 0.995, 0.04), ring(r0 * 0.80, s + l * 0.42), ring(r0 * 0.84, joint), swings ? ring(r0 * 0.82, joint - 0.10) : ring(r0 * 0.84, s - deep)], M.burner, { crease: 25 }); if (swings) this.skin(H, [ring(r0 * 0.88, joint + 0.10), ring(r0 * 0.865, joint - 0.20), ring(r0 * 0.84, s - deep)], M.burner, { crease: 25 });
    this.cap(H, ring(r0 * 0.84, s - deep), M.glow, false); const hub = [ring(r0 * 0.3, s - deep), ring(r0 * 0.22, s - deep + 0.25), ring(0.01, s - deep + 0.5)]; this.skin(H, hub, M.burner);
    (this.info.nozzles = this.info.nozzles || []).push([x, y, s + l - this.cg, r1]);
  }
  slot(p, { s, x, y = 0, w, h, len: l, deep = 1.2, sweep = 0.5 }) {
    const N = this.n(28, 12), ring = (W, H, z, k = 0) => { const R = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, e = 2 / 7, S = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e), C = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e); R.push([x + S * W, y + C * H, z + k * (1 - Math.abs(S)) * sweep]); } return R; };
    this.skin(p, [ring(w, h, s), ring(w, h * 0.86, s + l * 0.5, 0.5), ring(w * 0.97, h * 0.56, s + l, 1)], M.metal, { crease: 25 }); this.skin(p, [ring(w * 0.97, h * 0.56, s + l, 1), ring(w * 0.94, h * 0.48, s + l - 0.02, 1)], M.metal, { crease: 10 }); this.skin(p, [ring(w * 0.94, h * 0.48, s + l - 0.02, 1), ring(w * 0.9, h * 0.7, s), ring(w * 0.86, h * 0.75, s - deep)], M.burner, { crease: 25 }); this.cap(p, ring(w * 0.86, h * 0.75, s - deep), M.glow, false);
    (this.info.nozzles = this.info.nozzles || []).push([x, y, s + l - this.cg, h * 0.62, w / h / 0.62]);
  }
  // an air intake: an outer skin, a thin lip and a dark duct. rows as for body; mouth slant dx leans the opening back towards the outside
  intake(p, rows, { x = 0, around = 26, slant = 0, depth = 2.2, lip = 0.03, m = M.paint, lean = 0 } = {}) {
    if (!this.info.mouth) this.info.mouth = [+(x + rows[0][1]).toFixed(2), rows[0][4], rows[0][0]];      // (where the first one opens: a warning is painted beside it)
    const f = curve(rows), s0 = rows[0][0], s1 = rows[rows.length - 1][0], N = this.n(around, 8), n = this.n((s1 - s0) / 0.45, 3), ring = (s, k = 0, ds = 0) => { const [w, t, b, c, nt, nb] = f(s), R = []; for (let j = 0; j <= N * 2; j++) { const a = Math.PI * j / N, up = Math.cos(a) >= 0, e = 2 / (up ? nt : nb), S = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e), C = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e), px = x + (w - k) * S, py = c + (up ? t - k : b - k) * C, back = ss(s0 + 1.6, s0, s); R.push([px, py, s + ds + back * (slant * (px - x) + lean * (py - c))]); } return R; };
    const G = []; for (let i = 0; i <= n; i++) G.push(ring(lerp(s0, s1, i / n))); this.skin(p, G, m); this.skin(p, [ring(s0, lip), ring(s0, lip * 0.35, -lip * 0.45), ring(s0)], M.metal, { crease: 80 }); const D = []; for (let i = 0; i <= 5; i++) D.push(ring(lerp(s0, Math.min(s1, s0 + depth), i / 5), lip + 0.03 * i / 5)); this.skin(p, D, M.duct, { flip: true }); this.cap(p, D[5], M.black, true); return { f, ring };
  }
  tube(p, a, b, r0, r1, m, n = 10, caps = true) { const N = this.n(n, 5), d = norm(sub(b, a)), u = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(d, u), ring = (c, r) => { const R = []; for (let i = 0; i <= N; i++) { const t = -i / N * Math.PI * 2; R.push([c[0] + (u[0] * Math.cos(t) + w[0] * Math.sin(t)) * r, c[1] + (u[1] * Math.cos(t) + w[1] * Math.sin(t)) * r, c[2] + (u[2] * Math.cos(t) + w[2] * Math.sin(t)) * r]); } return R; }; const A = ring(a, r0), B = ring(b, r1); this.skin(p, [A, B], m); if (caps) { this.cap(p, A, m, true, a); this.cap(p, B, m, false, b); } }
  ball(p, c, r, m, { sx = 1, sy = 1, sz = 1, n = 12, from = 0, to = 1 } = {}) { const N = this.n(n, 5), G = []; for (let i = 0; i <= N; i++) { const a = Math.PI * lerp(from, to, i / N), R = []; for (let j = 0; j <= N; j++) { const b = Math.PI * 2 * j / N; R.push([c[0] + Math.sin(a) * Math.sin(b) * r * sx, c[1] + Math.cos(a) * r * sy, c[2] + Math.sin(a) * Math.cos(b) * r * sz]); } G.push(R); } this.skin(p, G, typeof m === 'function' ? (i, j, a) => m(a) : m, { flip: false, crease: 60 }); }
  box(p, c, w, h, d, m, r = 0) { const [x, y, z] = c, X = w / 2, Y = h / 2, Z = d / 2, v = (a, b, e) => [x + a * X, y + b * Y, z + e * Z], q = (a, b, e, f) => this.quad(p, v(...a), v(...b), v(...e), v(...f), m, 20); q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]); q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); }

  /* The canopy: glass over the hole that body() left, its frame, and in it a seat, a pilot, a dashboard and a gun sight.
     o: { f: the body's curve, s0, s1, a (as cut), top: rows of [s, height of the glass above the body's centre line], bow: where the frame is } */
  cockpit(o) {
    const { f, s0, s1 } = o, T = curve(o.top), a = o.a * Math.PI / 180, N = this.n(16, 6), sill = s => { const [w, t, , c, nt] = f(s), e = 2 / nt; return [w * Math.pow(Math.sin(a), e), c + t * Math.pow(Math.cos(a), e)]; };
    const arc = (s, k = 0) => { const [w, y] = sill(s), h = Math.max(0.002, T(s)[0] - y - k), R = []; for (let j = 0; j <= N; j++) { const b = Math.PI / 2 * j / N, e = 2 / (o.sq || 2.25); R.push([(w - k) * Math.pow(Math.sin(b), e), y + h * Math.pow(Math.cos(b), e), s]); } return R; };
    const S = [], n = this.n((s1 - s0) / 0.13, 8); for (let i = 0; i <= n; i++) S.push(lerp(s0, s1, i / n)); if (this.k >= 1) S.push(s0 + 0.02, s0 + 0.05); S.sort((p, q) => p - q); this.skin('glass', S.map(s => arc(s)), 0, { crease: 70 });
    const strip = (s, w) => { const A = arc(s - w, -0.012), B = arc(s + w, -0.012), C = arc(s - w, 0.03), D = arc(s + w, 0.03); this.skin('body', [A, B], M.seal); this.skin('body', [C, A], M.seal, { crease: 10 }); this.skin('body', [B, D], M.seal, { crease: 10 }); this.skin('body', [C, D], M.seal, { flip: true }); }; for (const b of [].concat(o.bow)) strip(b, 0.035);
    // the sill all round
    const L = [], K = []; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), [w, y] = sill(s); L.push([w + 0.012, y + 0.03, s]); K.push([Math.max(0, w - 0.05), y + 0.035, s]); } const L0 = L.map(q => [q[0] + 0.02, q[1] - 0.05, q[2]]), K0 = K.map(q => [q[0], q[1] - 0.5, q[2]]); this.skin('body', [L0, L], M.seal, { flip: false, crease: 60 }); this.skin('body', [L, K], M.seal, { flip: false, crease: 60 }); this.skin('body', [K, K0], M.seat, { flip: false, crease: 20 });
    if (this.k < 0.6) { this.ball('body', [0, o.eye[0] - 0.02, o.eye[1]], 0.2, M.helmet, { n: 8 }); return; }
    // the tub, the seat, the pilot
    const [ey, es] = o.eye, fl = ey - 1.02, W = 0.44; this.quad('body', [0, fl, s0 + 0.2], [0, fl, s1], [W, fl, s1], [W, fl, s0 + 0.2], M.seat, 10); this.box('body', [0, ey - 0.42, es + 0.42], 0.5, 1.05, 0.16, M.seat); this.box('body', [0, ey + 0.14, es + 0.38], 0.32, 0.26, 0.2, M.black); this.box('body', [0, ey - 0.72, es + 0.1], 0.5, 0.2, 0.6, M.seat); this.box('body', [W - 0.09, ey - 0.52, es - 0.25], 0.18, 0.12, 1.3, M.dash);
    this.ball('body', [0, ey - 0.44, es + 0.18], 0.24, M.suit, { sx: 0.95, sy: 1.25, sz: 0.72 }); this.ball('body', [0.2, ey - 0.3, es + 0.18], 0.11, M.suit); this.tube('body', [0.24, ey - 0.33, es + 0.12], [0.27, ey - 0.6, es - 0.12], 0.07, 0.055, M.suit, 8); this.tube('body', [0.27, ey - 0.6, es - 0.12], [0.2, ey - 0.56, es - 0.42], 0.055, 0.045, M.suit, 8); this.tube('body', [0.11, ey - 0.68, es], [0.16, ey - 0.66, es - 0.5], 0.085, 0.07, M.suit, 8);
    this.ball('body', [0, ey, es + 0.05], 0.148, q => q[1] < ey + 0.075 && q[1] > ey - 0.035 && q[2] < es - 0.03 ? M.visor : M.helmet, { n: 18, sy: 1.06, sz: 1.12 }); this.tube('body', [0, ey - 0.075, es - 0.06], [0, ey - 0.11, es - 0.17], 0.062, 0.045, M.black, 8); this.tube('body', [0, ey - 0.12, es - 0.15], [0.1, ey - 0.42, es - 0.12], 0.018, 0.018, M.black, 6);
    // dashboard, its hood and the sight glass
    const ds = es - 0.86, dh = ey - 0.2; this.skin('body', [[[0, dh, ds], [0.2, dh - 0.01, ds], [0.4, dh - 0.09, ds]], [[0, dh - 0.02, ds + 0.2], [0.2, dh - 0.03, ds + 0.2], [0.4, dh - 0.11, ds + 0.18]]], M.black, { flip: false }); this.quad('body', [0, dh - 0.03, ds + 0.16], [0, dh - 0.42, ds + 0.24], [0.38, dh - 0.42, ds + 0.24], [0.38, dh - 0.11, ds + 0.16], M.dash, 10);
    this.quad('glass', [0, ey + 0.09, ds + 0.10], [0, dh - 0.01, ds + 0.02], [0.105, dh - 0.01, ds + 0.02], [0.105, ey + 0.08, ds + 0.10], 1, 10); this.box('body', [0.112, dh + 0.09, ds + 0.05], 0.012, 0.22, 0.03, M.black); this.box('body', [0, dh + 0.005, ds + 0.06], 0.18, 0.03, 0.16, M.black); this.info.points.eye = [0, ey + 0.02, es - 0.06 - this.cg];
  }
}

// ---- finishing: normals with creases, hidden hollows, and packing ----
export function finish(jet, { rays = 72, reach = 3.2 } = {}) {
  const key = p => p.map(v => Math.round(v * 2000)).join(), all = [], parts = {};
  // things on the centre line come out whole: the mirror will bring back their left half
  for (const [name, part] of Object.entries(jet.parts)) if (!/R$/.test(name)) part.T = part.T.filter(t => t.p[0][0] + t.p[1][0] + t.p[2][0] > -1e-3);
  for (const [name, part] of Object.entries(jet.parts)) for (const t of part.T) { const a = t.p; t.n = norm(cross(sub(a[1], a[0]), sub(a[2], a[0]))); t.a = len(cross(sub(a[1], a[0]), sub(a[2], a[0]))); all.push(t); }
  for (const [name, part] of Object.entries(jet.parts)) {
    const at = new Map(); for (const t of part.T) for (let i = 0; i < 3; i++) { const k = key(t.p[i]); (at.get(k) || at.set(k, []).get(k)).push(t); }
    const V = [], I = [], seen = new Map(); for (const t of part.T) for (let i = 0; i < 3; i++) { const p = t.p[i], k = key(p); let n = [0, 0, 0]; for (const o of at.get(k)) { if (dot(o.n, t.n) < Math.max(t.cr, o.cr) - 1e-6) continue; const j = o.p.findIndex(q => key(q) === k), e = norm(sub(o.p[(j + 1) % 3], o.p[j])), f = norm(sub(o.p[(j + 2) % 3], o.p[j])), w = Math.acos(clamp(dot(e, f), -1, 1)) * Math.sqrt(o.a); n = [n[0] + o.n[0] * w, n[1] + o.n[1] * w, n[2] + o.n[2] * w]; }
      if (Math.abs(p[0]) < 1e-4 && Math.abs(t.n[0]) < 0.9) n[0] = 0; n = norm(n); const q = k + '|' + n.map(v => Math.round(v * 60)).join() + '|' + t.m + '|' + t.z + (t.e ? 'e' : ''); let id = seen.get(q); if (id === undefined) { id = V.length; seen.set(q, id); V.push({ p, n, m: t.m, ao: 1, z: t.z, u: t.u[i], e: t.e }); } I.push(id); }
    parts[name] = { V, I, pivot: part.pivot, axis: part.axis };
  }
  if (rays) bake(all, parts, rays, reach); return parts;
}
// how open each point is: rays into the half sphere above it, against both halves of the aircraft
function bake(tris, parts, rays, reach) {
  const T = []; for (const t of tris) { T.push(t.p); T.push(t.p.map(q => [-q[0], q[1], q[2]])); } const n = T.length, idx = Array.from({ length: n }, (_, i) => i), mid = T.map(t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3)), nodes = [];
  const build = (a, b) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (const q of T[idx[i]]) for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } const id = nodes.length, nd = { lo, hi, a, b, l: -1, r: -1 }; nodes.push(nd); if (b - a > 5) { const e = hi.map((v, k) => v - lo[k]), ax = e.indexOf(Math.max(...e)), part = idx.slice(a, b).sort((p, q) => mid[p][ax] - mid[q][ax]); for (let i = a; i < b; i++) idx[i] = part[i - a]; const m = (a + b) >> 1; nd.l = build(a, m); nd.r = build(m, b); } return id; }; build(0, n);
  const hit = (o, d, far) => { const inv = d.map(v => 1 / (v || 1e-9)), st = [0]; while (st.length) { const N = nodes[st.pop()]; let t0 = 1e-3, t1 = far; for (let k = 0; k < 3; k++) { let u = (N.lo[k] - o[k]) * inv[k], w = (N.hi[k] - o[k]) * inv[k]; if (u > w) { const q = u; u = w; w = q; } if (u > t0) t0 = u; if (w < t1) t1 = w; } if (t0 > t1) continue; if (N.l >= 0) { st.push(N.l, N.r); continue; } for (let i = N.a; i < N.b; i++) { const [a, b, c] = T[idx[i]], e1 = sub(b, a), e2 = sub(c, a), p = cross(d, e2), de = dot(e1, p); if (Math.abs(de) < 1e-10) continue; const s = sub(o, a), u = dot(s, p) / de; if (u < 0 || u > 1) continue; const q = cross(s, e1), v = dot(d, q) / de; if (v < 0 || u + v > 1) continue; const t = dot(e2, q) / de; if (t > 1e-3 && t < far) return t; } } return 0; };
  const dirs = []; for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, a = i * 2.399963, r = Math.sqrt(u); dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  for (const p of Object.values(parts)) for (const v of p.V) { const w = v.n, u = norm(cross(w, Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), q = cross(w, u), o = [0, 1, 2].map(k => v.p[k] + w[k] * 0.012); let open = 0; for (const d of dirs) { const t = hit(o, [0, 1, 2].map(k => u[k] * d[0] + q[k] * d[1] + w[k] * d[2]), reach); open += t ? clamp(t / reach, 0, 1) * 0.6 : 1; } v.ao = open / rays; }
}
// one file: a JSON head, then for every part: positions (int16), normals (int8), material, openness, zone and how far along it (uint8), triangles (uint16)
export function pack(levels, info) {
  const head = { info, lod: [] }, bufs = []; let at = 0; const put = b => { const o = at; bufs.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); at += pad; } return o; };
  for (const parts of levels) { const L = {}; for (const [n, p] of Object.entries(parts)) { const nv = p.V.length; if (nv > 65535) throw new Error('too many points in ' + n); let big = 0; for (const v of p.V) for (const c of v.p) big = Math.max(big, Math.abs(c)); const k = big / 32767, P = new Int16Array(nv * 3), N = new Int8Array(nv * 3), A = new Uint8Array(nv * 4); p.V.forEach((v, i) => { for (let c = 0; c < 3; c++) { P[i * 3 + c] = Math.round(v.p[c] / k); N[i * 3 + c] = Math.round(v.n[c] * 127); } A[i * 4] = v.m; A[i * 4 + 1] = Math.round(clamp(v.ao, 0, 1) * 255); A[i * 4 + 2] = v.z; A[i * 4 + 3] = Math.round(v.u * 255); }); const B = t => Buffer.from(t.buffer); L[n] = { nv, ni: p.I.length, k, pivot: p.pivot.map(v => +v.toFixed(4)), axis: p.axis.map(v => +v.toFixed(4)), p: put(B(P)), n: put(B(N)), a: put(B(A)), i: put(B(new Uint16Array(p.I))) }; } head.lod.push(L); }
  let js = Buffer.from(JSON.stringify(head)); while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]); const h = Buffer.alloc(8); h.write('JET1', 0); h.writeUInt32LE(js.length, 4); return zlib.gzipSync(Buffer.concat([h, js, ...bufs]), { level: 9 });
}
