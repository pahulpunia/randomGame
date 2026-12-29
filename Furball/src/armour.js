/* What a shell does to a tank. The hull, the turret and the gun shield are solids with flat sides (made from the numbers in tanks.js), every side with
   its own thickness. A shell comes in along a line: does it bounce, does it get through, and if it does, what is behind there? Splinters fly on
   inside in a cone and hurt whatever they meet: crew, ammunition, engine, fuel. The same solids are drawn in the hit picture (hitview.js).
   Three frames: the hull's (0 = the middle of the tank, as deep as p.pos is), the turret's (turned by tk.yaw round its pivot), the gun's (lifted by tk.pit). */
'use strict';
const HULL = 0, TOWER = 1, GUN = 2;
// how much each kind of thing inside can take, and what is outside: tracks and the barrel
const TOUGH = { crew: 26, ammo: 42, engine: 105, gears: 95, fuel: 55, breech: 75, ring: 85, track: 62, barrel: 58, load: 100, radar: 1500, tanks: 2600, store: 5200, post: 8200 }, ENDS = new Set(['load', 'radar', 'tanks', 'store', 'post']);      // (the last five: camp.js)
const Armour = {
  made: {},
  of(id) { return this.made[id] || (this.made[id] = this.make(TANKS[id])); },
  make(T) {
    if (T.box) return this.plain(T); const g = T.cg, S = [], poly = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.sign(a); };
    // cut the outline seen from the side in two at the height where the hull gets wider
    const cut = up => { const out = [], n = T.side.length, y0 = T.split, in_ = p => up ? p[1] >= y0 : p[1] <= y0; for (let i = 0; i < n; i++) { const a = T.side[i], b = T.side[(i + 1) % n], A = in_(a), B = in_(b); if (A) out.push([a[0], a[1], b[2], b[3]]); if (A !== B) { const t = (y0 - a[1]) / (b[1] - a[1]), z = lerp(a[0], b[0], t); out.push([z, y0, A ? 0 : b[2], A ? '' : b[3]]); } } return out; };
    // sides of a solid from an outline in (z, y): [z, y, armour of the edge that starts here, its name]. The edge that joins the two halves has none
    const slab_ = (P, half, mm, name, bits) => { const s = poly(P), L = P.map((p, i) => { const q = P[(i + 1) % P.length], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1, ny = -dz / l * s, nz_ = dy / l * s; return [0, ny, nz_, ny * (p[1] - g) + nz_ * p[0], p[2], p[3]]; }).filter((q, i) => { const p = P[i], r = P[(i + 1) % P.length]; return Math.hypot(r[0] - p[0], r[1] - p[1]) > 1e-3; }); L.push([1, 0, 0, half, mm, name], [-1, 0, 0, half, mm, name]); S.push({ part: HULL, k: 'armour', planes: L, ...bits }); };
    slab_(cut(false), T.tub, T.flank, 'Hull side'); slab_(cut(true), T.deck, T.sponson, 'Upper hull side');
    const box = (part, k, x0, y0, z0, x1, y1, z1, mm, name, bits) => S.push({ part, k, planes: [[1, 0, 0, x1, mm, name], [-1, 0, 0, -x0, mm, name], [0, 1, 0, y1, mm, name], [0, -1, 0, -y0, mm, name], [0, 0, 1, z1, mm, name], [0, 0, -1, -z0, mm, name]], ...bits });
    const t0 = T.gauge / 2 - T.belt / 2, t1 = T.gauge / 2 + T.belt / 2, L = T.size[0]; for (const s of [1, -1]) box(HULL, 'track', s > 0 ? t0 : -t1, -g, T.front[0] - T.front[2], s > 0 ? t1 : -t0, T.front[1] + T.front[2] - g, T.back[0] + T.back[2], 20, s > 0 ? 'Right track' : 'Left track', { side: s > 0 ? 1 : 0 });
    // the turret from above, each side leaning back by its slope
    const U = T.turret, R = U.ring, half = R.map(q => [q[0], q[1]]), P = [...half, ...half.slice().reverse().filter(q => q[0] > 1e-3).map(q => [-q[0], q[1]])], n = P.length, arm = i => i < R.length - 1 ? R[i + 1] : i === n - 1 ? R[0] : i >= R.length - 1 && i < n - 1 ? R[clamp(n - 1 - i, 0, R.length - 1)] : R[0]; const s = poly(P), planes = P.map((p, i) => { const q = P[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, m = arm(i), a = m[3] * DEG, nx = dz / l * s, nzz = -dx / l * s, N = [nx * Math.cos(a), Math.sin(a), nzz * Math.cos(a)]; return [...N, N[0] * p[0] + N[1] * (U.at[1] - g) + N[2] * p[1], m[2], m[4]]; }); planes.push([0, 1, 0, U.at[2] - g, U.roof, 'Turret roof'], [0, -1, 0, -(U.at[1] - g), U.floor, 'Turret ring']); S.push({ part: TOWER, k: 'armour', planes });
    if (T.cupola) { const [x, z, r, h, mm] = T.cupola; box(TOWER, 'armour', x - r, U.at[2] - g - 0.02, z - r, x + r, U.at[2] - g + h, z + r, mm, 'Commander\'s hatch'); }
    const G = T.gun, gy = G.at[1] - g; if (G.mantlet) { const [w, y0, y1, mm] = G.mantlet, y = G.at[1]; box(GUN, 'armour', -w, y0 - y, -0.42, w, y1 - y, 0.16, mm, 'Gun shield'); } const bx = G.twin ? [G.twin, -G.twin] : [0], b = Math.max(0.07, G.bore * 1.5); for (const x of bx) box(GUN, 'barrel', x - b, -b, -G.len, x + b, b, -0.42, 60, 'Barrel');
    // the corners of every side, for the picture
    for (const q of S) q.faces = q.planes.map((p, i) => this.corners(q.planes, i));
    const M = T.inside.map(([name, k, up, x0, y0, z0, x1, y1, z1]) => ({ n: name, k, part: up ? TOWER : HULL, lo: [x0, y0 - g, up ? z0 : z0], hi: [x1, y1 - g, z1] })); M.push({ n: 'Right track', k: 'track', side: 1, out: true }, { n: 'Left track', k: 'track', side: 0, out: true }, { n: 'Barrel', k: 'barrel', out: true }); return { T, solids: S, mods: M, pivot: [0, 0, U.at[0]], gun: [0, gy, G.at[0]], R: Math.hypot(L / 2 + 0.6, T.size[2] * 0.7, T.size[1] / 2) };
  },
  // a truck or a building: boxes, and wheels
  plain(T) {
    const g = T.cg, S = T.box.map(([x0, y0, z0, x1, y1, z1, mm, name, o = {}]) => ({ part: HULL, k: 'armour', planes: [[1, 0, 0, x1, mm, name], [-1, 0, 0, -x0, mm, name], [0, 1, 0, y1 - g, o.top || mm, name + (o.top ? ' roof' : '')], [0, -1, 0, g - y0, mm, name], [0, 0, 1, z1, mm, name], [0, 0, -1, -z0, ...(o.front || [mm, name])]] })), M = T.inside.map(([n, k, , x0, y0, z0, x1, y1, z1]) => ({ n, k, part: HULL, lo: [x0, y0 - g, z0], hi: [x1, y1 - g, z1] }));
    if (T.wheeled) { const a = T.gauge / 2 - T.belt / 2, b = T.gauge / 2 + T.belt / 2; for (const s of [1, -1]) S.push({ part: HULL, k: 'track', side: s > 0 ? 1 : 0, planes: [[1, 0, 0, s > 0 ? b : -a, 6, 'Wheels'], [-1, 0, 0, s > 0 ? -a : b, 6, 'Wheels'], [0, 1, 0, T.rw * 2 - g, 6, 'Wheels'], [0, -1, 0, g, 6, 'Wheels'], [0, 0, 1, T.back[0] + T.rw, 6, 'Wheels'], [0, 0, -1, T.rw - T.front[0], 6, 'Wheels']] }); }
    for (const q of S) q.faces = q.planes.map((p, i) => this.corners(q.planes, i)); if (T.wheeled) M.push({ n: 'Right wheels', k: 'track', side: 1, out: true }, { n: 'Left wheels', k: 'track', side: 0, out: true }, { n: 'Barrel', k: 'barrel', out: true }); return { T, solids: S, mods: M, pivot: [0, 0, 0], gun: [0, 0, 0], R: Math.hypot(T.size[0] / 2 + 0.6, T.size[2] * 0.9, T.size[1] / 2) };
  },
  // side i of a solid as a polygon: a big square cut down by all the other sides
  corners(L, i) { const [a, b, c, d] = L[i], n = v3(a, b, c), u = (Math.abs(b) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)).cross(n).normalize(), v = n.clone().cross(u), o = n.clone().multiplyScalar(d); let P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => o.clone().addScaledVector(u, x * 9).addScaledVector(v, y * 9)); L.forEach((q, j) => { if (j === i || !P.length) return; const e = p => q[0] * p.x + q[1] * p.y + q[2] * p.z - q[3], out = []; for (let k = 0; k < P.length; k++) { const A = P[k], B = P[(k + 1) % P.length], ea = e(A), eb = e(B); if (ea <= 1e-6) out.push(A); if (ea < -1e-6 && eb > 1e-6 || ea > 1e-6 && eb < -1e-6) out.push(A.clone().lerp(B, ea / (ea - eb))); } P = out; }); return P.map(p => [p.x, p.y, p.z]); },

  // ---- from the hull's frame to the turret's and the gun's, for a tank as it stands now ----
  into(A, tk, part, p, dir, o) { let x = p[0], y = p[1], z = p[2]; if (part >= TOWER) { if (!dir) { x -= A.pivot[0]; z -= A.pivot[2]; } const c = Math.cos(tk.yaw), s = Math.sin(tk.yaw), X = x * c - z * s; z = x * s + z * c; x = X; } if (part === GUN) { if (!dir) { y -= A.gun[1]; z -= A.gun[2]; } const c = Math.cos(tk.pit), s = Math.sin(tk.pit), Y = y * c + z * s; z = z * c - y * s; y = Y; } o[0] = x; o[1] = y; o[2] = z; return o; },
  outof(A, tk, part, p, dir, o) { let x = p[0], y = p[1], z = p[2]; if (part === GUN) { const c = Math.cos(tk.pit), s = Math.sin(tk.pit), Y = y * c - z * s; z = y * s + z * c; y = Y; if (!dir) { y += A.gun[1]; z += A.gun[2]; } } if (part >= TOWER) { const c = Math.cos(tk.yaw), s = Math.sin(tk.yaw), X = x * c + z * s; z = z * c - x * s; x = X; if (!dir) { x += A.pivot[0]; z += A.pivot[2]; } } o[0] = x; o[1] = y; o[2] = z; return o; },
  // where the line p + t d goes into a solid and out again
  cast(S, p, d) { let t0 = -1e9, t1 = 1e9, i0 = -1, i1 = -1; const L = S.planes; for (let i = 0; i < L.length; i++) { const q = L[i], e = q[0] * p[0] + q[1] * p[1] + q[2] * p[2] - q[3], v = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (Math.abs(v) < 1e-9) { if (e > 0) return null; continue; } const t = -e / v; if (v < 0) { if (t > t0) { t0 = t; i0 = i; } } else if (t < t1) { t1 = t; i1 = i; } if (t0 >= t1) return null; } return t1 < 0 ? null : { t0, t1, i0, i1 }; },
  /* Everything the line p + t d (hull frame, d one metre long) goes through, in order: [t, solid, side, going in] */
  through(A, tk, p, d) { const out = [], q = [0, 0, 0], v = [0, 0, 0]; for (const S of A.solids) { if (S.side !== undefined && tk.off && tk.off[S.side]) continue; if (tk.bare && S.part !== HULL) continue; this.into(A, tk, S.part, p, false, q); this.into(A, tk, S.part, d, true, v); const h = this.cast(S, q, v); if (h) out.push({ t: h.t0, S, i: h.i0, in: true, v: [...v] }, { t: h.t1, S, i: h.i1, in: false, v: [...v] }); } return out.sort((a, b) => a.t - b.t); },

  /* A shell meets tank q. p: a point on its way (hull frame), d: which way (one metre long), pen: armour it can still get through.
     o: { k: 'ap' | 'he' | 'jet' (shaped charge) | 'small', cal, hurt, r: random numbers, blast, boom: how hard it hits everything inside once it is through }. Works out what happens and changes nothing. */
  shot(q, p, d, pen, o) {
    const A = this.of(q.spec.id), tk = q.tk, r = o.r, E = this.through(A, tk, p, d), R = { k: o.k, out: 'past', name: '', mm: 0, eff: 0, path: [], bits: [], harm: [], at: null, dir: [...d], n: null, yaw: tk.yaw, pit: tk.pit }, at = t => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t], hurt = new Map(), hit = (i, v) => { if (v > 0) hurt.set(i, (hurt.get(i) || 0) + v); };
    let inside = 0, t0 = null, end = null; const first = E.find(e => e.in); if (!first) return R; R.path.push(at(first.t - 2.2));
    for (const e of E) {
      if (e.t < first.t - 1e-6) continue; const pl = e.S.planes[e.i], mm = pl[4], name = pl[5]; if (!e.in && e.S.k !== 'armour') continue; if (e.in && !inside && R.at === null) { R.at = at(e.t); const n = [pl[0], pl[1], pl[2]]; R.n = this.outof(A, tk, e.S.part, n, true, [0, 0, 0]); }
      if (e.S.k === 'track') { const cos = Math.max(0.3, Math.abs(pl[0] * e.v[0] + pl[1] * e.v[1] + pl[2] * e.v[2])); hit(this.track(A, e.S.side), o.k === 'small' ? o.hurt * 0.35 : o.k === 'he' ? 90 : o.k === 'jet' ? 60 : 34 + o.cal * 0.45); if (!R.name) { R.name = name; R.out = 'outside'; } if (o.k === 'he' && !inside) { R.at = R.at || at(e.t); end = e.t; break; } pen -= mm / cos * (o.k === 'jet' ? 1.6 : 1); if (pen <= 0) { end = e.t + 0.3; break; } continue; }
      if (e.S.k === 'barrel') { hit(A.mods.length - 1, o.k === 'small' ? o.hurt * 0.4 : 70); if (!R.name) { R.name = name; R.out = 'outside'; } pen -= 40; if (pen <= 0 || o.k === 'he') { end = e.t; break; } continue; }
      if (!mm) { if (e.in && !inside++) t0 = t0 === null ? e.t : t0; else if (!e.in) inside--; continue; }      // where two halves of the hull join there is nothing
      const cos = Math.abs(pl[0] * e.v[0] + pl[1] * e.v[1] + pl[2] * e.v[2]), ang = Math.acos(clamp(cos, 0, 1)) / DEG, eff = mm / Math.max(0.14, cos);
      if (e.in) {
        if (inside) { inside++; continue; } R.name = name; R.mm = mm; R.eff = eff; R.ang = ang; R.side = [e.S, e.i];
        // a flat blow glances off, unless the shell is far bigger than the plate is thick
        if (o.k !== 'jet' && o.k !== 'he' && mm > o.cal * 0.28 && r() < ss(64, 79, ang)) { R.out = 'bounce'; end = e.t; break; }
        if (pen * (0.95 + r() * 0.1) < eff) { R.out = 'stopped'; end = e.t; break; }
        R.left = pen - eff; pen -= eff * 0.9; R.out = 'through'; inside = 1; t0 = e.t; R.entry = at(e.t);
      } else { inside--; if (inside > 0) continue; if (pen > eff * 0.8 && o.k !== 'he' && o.k !== 'small') { pen -= eff * 0.8; end = e.t + 1.6; R.exit = at(e.t); if (pen < 8) break; continue; } end = e.t; break; }
    }
    if (end === null) end = (t0 === null ? first.t : t0) + 3; if (R.exit && R.out === 'through') end = Math.max(end, 0); R.path.push(at(end));
    if (R.out === 'bounce') { const n = R.n, k = 2 * (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]); R.off = nrm3([d[0] - n[0] * k * 0.9, d[1] - n[1] * k * 0.9, d[2] - n[2] * k * 0.9]); }
    if (R.out === 'through') {
      const stop = R.exit ? Math.min(end, t0 + 9) : end; this.along(A, tk, R.entry, d, stop - t0, (m, i) => hit(i, (o.k === 'small' ? o.hurt : 130 * (o.hurt || 1)) * (0.8 + r() * 0.4)));
      // splinters
      const n = o.k === 'small' ? 2 : o.k === 'he' ? 34 : Math.round((o.k === 'jet' ? 13 : 22) * (o.hurt || 1) + Math.min(10, (R.left || 0) / 35)), wide = o.k === 'he' ? 1.7 : o.k === 'jet' ? 0.32 : 0.55, from = [R.entry[0] + d[0] * 0.12, R.entry[1] + d[1] * 0.12, R.entry[2] + d[2] * 0.12]; for (let i = 0; i < n; i++) { const v = nrm3([d[0] + (r() + r() - 1) * wide, d[1] + (r() + r() - 1) * wide, d[2] + (r() + r() - 1) * wide]); let left = (o.k === 'small' ? 9 : 34) * (0.55 + r() * 0.9), go = 1.4 + r() * 2.4, stopAt = go; this.along(A, tk, from, v, go, (m, j, t) => { if (left <= 0) return; hit(j, left); left -= 24; if (left <= 0) stopAt = Math.min(stopAt, t + 0.2); }); R.bits.push([from, [from[0] + v[0] * stopAt, from[1] + v[1] * stopAt, from[2] + v[2] * stopAt]]); }
    }
    // a big warhead fills the whole hull
    if (o.boom && R.out === 'through') A.mods.forEach((m, i) => { if (m.out || m.part && tk.bare) return; const c = this.outof(A, tk, m.part, [(m.lo[0] + m.hi[0]) / 2, (m.lo[1] + m.hi[1]) / 2, (m.lo[2] + m.hi[2]) / 2], false, [0, 0, 0]), f = Math.hypot(c[0] - R.entry[0], c[1] - R.entry[1], c[2] - R.entry[2]); hit(i, o.boom * (0.55 + r() * 0.8) * clamp(1.15 - f / 6, 0.1, 1)); });
    // a high-explosive shell on the outside: the blast breaks tracks near by, and gets through a thin roof
    if (o.k === 'he' && R.at) this.blast(A, q, R.at, 1, o, hit, R);
    R.harm = [...hurt].map(([i, v]) => [i, Math.round(v * 10) / 10]); return R;
  },
  // an explosion outside, near point p (hull frame). k: 1 right on it .. 0 too far
  blast(A, q, p, k, o, hit, R) { const T = A.T, y = p[1], reach = 1.1 + o.blast / 40 + (o.fall || 0) * 1.2; if (!T.still) for (const s of [1, 0]) { const x = (s ? 1 : -1) * T.gauge / 2, d = Math.hypot(p[0] - x, (y + T.cg * 0.6) * 0.7, Math.max(0, Math.abs(p[2]) - T.size[0] / 2)); if (d < reach) hit(this.track(A, s), 95 * k * (1 - d / reach * 0.6)); } const thin = T.thin || Math.min(T.turret.roof, T.side[3][2], T.sponson);
    // a bomb right beside it: no plate helps against that, and it gets weaker quickly with every metre
    { const gap = Math.hypot(Math.max(0, Math.abs(p[0]) - T.size[1] / 2), Math.max(0, Math.abs(p[2]) - T.size[0] / 2), Math.max(0, y - T.size[2])), big = o.blast * k / Math.min(thin, 45) * Math.exp(-gap / (o.fall || 3.4)); if (big > 3) { A.mods.forEach((m, i) => { if (!m.out) hit(i, (T.still ? 480 : 34) * (big - 2.2)); }); if (R) R.big = true; return; } }
    if (o.blast * k > thin * (R && R.at && R.at[1] > 0.3 ? 0.8 : 1.15)) for (let i = 0; i < A.mods.length; i++) { const m = A.mods[i]; if (m.out) continue; const d = Math.hypot(p[0] - (m.lo[0] + m.hi[0]) / 2, p[1] - (m.lo[1] + m.hi[1]) / 2, p[2] - (m.lo[2] + m.hi[2]) / 2 - (m.part ? A.pivot[2] : 0)); if (d < 2.4) hit(i, 40 * k * (1 - d / 2.8)); } },
  track(A, side) { return A.mods.length - 3 + (side ? 0 : 1); },
  // f(module, its number, how far) for everything inside that a line from p along d meets within l metres, nearest first
  along(A, tk, p, d, l, f) { const L = [], q = [0, 0, 0], v = [0, 0, 0]; A.mods.forEach((m, i) => { if (m.out || m.part && tk.bare) return; this.into(A, tk, m.part, p, false, q); this.into(A, tk, m.part, d, true, v); let t0 = 0, t1 = l; for (let k = 0; k < 3; k++) { if (Math.abs(v[k]) < 1e-9) { if (q[k] < m.lo[k] || q[k] > m.hi[k]) return; continue; } let a = (m.lo[k] - q[k]) / v[k], b = (m.hi[k] - q[k]) / v[k]; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return; } L.push([t0, m, i]); }); L.sort((a, b) => a[0] - b[0]); for (const [t, m, i] of L) f(m, i, t); }
};
const nrm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
