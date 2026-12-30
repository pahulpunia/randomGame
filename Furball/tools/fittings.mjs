// The small things screwed onto every aircraft, for make-jets.mjs and make-helis.mjs: antennas, probes, lamps, scoops, grilles, the fairings over the hinges under a wing, thin wires that let
// lightning out at its trailing edge. Only the finest of the three models gets them. They don't count when the game works out where a shell hit (`extra`).
import { M, clamp, lerp, norm, cross, sub } from './jetkit.mjs';

export class Fit {
  // f: the curve of the body's cross sections (what Jet.body gives back)
  constructor(J, f) { this.J = J; this.f = f; this.on_ = J.k >= 0.9; }
  // everything made in here is an extra
  put(f) { if (!this.on_) return; this.J.extra = true; try { f(this.J); } finally { this.J.extra = false; } }
  // a place on the skin: s back from the nose, a degrees round from the top. p: the point, n: out of the skin, t: up along it (towards the top)
  at(s, a) {
    const pt = (s, a) => { const [w, t, b, c, nt, nb] = this.f(s), A = clamp(a, 0, 180) * Math.PI / 180, up = A <= Math.PI / 2, e = 2 / (up ? nt : nb); return [w * Math.pow(Math.abs(Math.sin(A)), e), c + (up ? t : -b) * Math.pow(Math.abs(Math.cos(A)), e), s]; };
    const p = pt(s, a), t = norm(sub(pt(s, Math.max(0, a - 2)), pt(s, Math.min(180, a + 2)))), l = norm(sub(pt(s + 0.08, a), pt(s - 0.08, a))); let n = norm(cross(t, l)); if (n[0] * p[0] + n[1] * (p[1] - this.f(s)[3]) < 0) n = n.map(v => -v); return { p, n, t, l };
  }
  // from a place on the skin: out, up along the skin, back
  off(q, out, up = 0, back = 0) { return [0, 1, 2].map(k => q.p[k] + q.n[k] * out + q.t[k] * up + q.l[k] * back); }
  // a flat piece that faces away from a point behind it
  face(A, m, from, part = 'body') { const J = this.J, n = cross(sub(A[1], A[0]), sub(A[2], A[0])), c = [0, 1, 2].map(k => A.reduce((v, p) => v + p[k], 0) / A.length - from[k]); if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) A = [...A].reverse(); if (A.length === 3) J.tri(part, ...A, m, 40); else J.quad(part, ...A, m, 40); }
  // rows of points, skinned that way
  sheet(G, m, from) { for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < G[i].length - 1; j++) this.face([G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]], m, from); }
  // a flat antenna like a shark's fin. a: 0 on top, 180 below
  blade(s, a = 0, h = 0.22, l = 0.40, m = M.paint) {
    this.put(() => { const q = this.at(s, a), F = (out, back, w) => [q.p[0] + q.n[0] * out + w, q.p[1] + q.n[1] * out, s + back], mid = F(h * 0.4, l * 0.5, 0), R = w => [[F(-0.02, 0, 0), F(-0.02, l * 0.45, 0.026 * w), F(-0.02, l, 0)], [F(h, l * 0.52, 0), F(h, l * 0.76, 0.012 * w), F(h, l * 1.02, 0)]]; for (const w of [1, -1]) this.sheet(R(w), m, mid); this.face([F(h, l * 0.52, 0), F(h, l * 0.76, 0.012), F(h, l * 1.02, 0), F(h, l * 0.76, -0.012)], m, mid); });
  }
  // a probe that measures the air: a stalk, bent forwards. And the little vane that turns with the wind
  probe(s, a = 96, l = 0.20) { this.put(J => { const q = this.at(s, a), b = this.off(q, 0.085), c = [b[0], b[1], b[2] - l]; J.tube('body', this.off(q, -0.01), this.off(q, 0.012), 0.045, 0.040, M.metal, 10); J.tube('body', this.off(q, 0), b, 0.013, 0.012, M.bare, 7); J.tube('body', b, c, 0.012, 0.005, M.bare, 7); }); }
  vane(s, a = 84) { this.put(J => { const q = this.at(s, a); J.tube('body', this.off(q, -0.01), this.off(q, 0.02), 0.055, 0.045, M.metal, 12); const u = this.off(q, 0.02, 0.006), v = this.off(q, 0.10, 0.006, 0.03), w = this.off(q, 0.09, 0.006, 0.11), x = this.off(q, 0.02, 0.006, 0.09); J.quad('body', u, v, w, x, M.black, 10); J.quad('body', u, x, w, v, M.black, 10); }); }
  // a red flashing light
  beacon(s, a = 0) { this.put(J => { const q = this.at(s, a); J.tube('body', this.off(q, -0.02), this.off(q, 0.012), 0.085, 0.075, M.metal, 14); J.ball('body', this.off(q, 0.012), 0.058, M.lightL, { n: 9, sy: 0.9 }); }); }
  // a scoop that takes in air: open in front, running out into the skin behind
  scoop(s, a, w = 0.13, h = 0.10, l = 0.55) {
    this.put(() => {
      const P = (up, out, back) => this.off(this.at(s + back, a), out, up), X = [-1, -0.62, 0, 0.62, 1], H = [0.05, 0.86, 1, 0.86, 0.05], G = [], mid = P(0, h * 0.3, l * 0.3); for (let i = 0; i <= 6; i++) { const t = i / 6, k = Math.cos(t * Math.PI / 2) ** 0.8; G.push(X.map((x, j) => P(x * w / 2 * (1 - 0.35 * t), Math.max(-0.02, h * H[j] * k - 0.01), t * l))); }
      const I = X.map((x, j) => P(x * w / 2 * 0.80, Math.max(0.006, h * H[j] - 0.024), 0)); this.sheet(G, M.paint, mid); this.sheet([I, G[0]], M.metal, mid); this.face([I[0], I[1], I[3], I[4]], M.black, mid); this.face([I[1], I[2], I[3]], M.black, mid);
    });
  }
  // a plate on the skin with things on it. P(up, out, back): places on it, in: a point behind it
  plate(s, a, f) { this.put(() => { const P = (up, out, back) => this.off(this.at(s + back, a), out, up), q = this.at(s, a); f(P, this.off(q, -0.3)); }); }
  // slits that let hot air out
  grille(s, a, w = 0.20, l = 0.34, n = 5) { this.plate(s, a, (P, in_) => { this.face([P(-w / 2, 0.006, 0), P(w / 2, 0.006, 0), P(w / 2, 0.006, l), P(-w / 2, 0.006, l)], M.black, in_); for (let i = 0; i < n; i++) { const z = l * (i + 0.18) / n, e = l / n * 0.62, k = w / 2 * 0.94; this.face([P(-k, 0.010, z), P(k, 0.010, z), P(k, 0.030, z + e), P(-k, 0.030, z + e)], M.paint, in_); this.face([P(-k, 0.030, z + e), P(k, 0.030, z + e), P(k, 0.008, z + e + 0.004), P(-k, 0.008, z + e + 0.004)], M.black, P(0, 0.012, z)); } }); }
  // where the flares come out: a frame with holes in it
  flares(s, a, w = 0.20, l = 0.34) { this.plate(s, a, (P, in_) => { this.face([P(-w / 2, 0.008, 0), P(w / 2, 0.008, 0), P(w / 2, 0.008, l), P(-w / 2, 0.008, l)], M.metal, in_); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const u = w * ((j + 0.5) / 3 - 0.5), z = l * (i + 0.5) / 4, r = 0.024; this.face([P(u - r, 0.013, z - r), P(u + r, 0.013, z - r), P(u + r, 0.013, z + r), P(u - r, 0.013, z + r)], M.black, in_); } }); }
  // the muzzle of a gun in the skin, and the slits behind it that let the smoke out
  muzzle(s, a, r = 0.05) { this.put(J => { const q = this.at(s, a), p = this.off(q, 0.012); J.tube('body', [p[0], p[1], p[2] + 0.30], [p[0], p[1], p[2] - 0.02], r * 1.5, r * 1.25, M.metal, 14); J.tube('body', [p[0], p[1], p[2] + 0.1], [p[0], p[1], p[2] - 0.022], r * 0.95, r * 0.95, M.black, 12); for (let i = 0; i < 4; i++) { const e = this.at(s + 0.52 + i * 0.09, a), P = (u, z) => this.off(e, 0.007, u, z); this.face([P(-0.05, 0), P(0.05, 0.02), P(0.05, 0.052), P(-0.05, 0.032)], M.black, this.off(e, -0.3)); } }); }
  // a hook to stop with, folded up under the tail
  hook(s0, s1, drop = 0.05) { this.put(J => { const p = this.at(s0, 180).p, q = this.at(s1, 180).p, a = [0, p[1] - 0.02, s0], b = [0, q[1] - drop, s1]; for (let i = 0; i < 6; i++) { const t = i / 6, u = (i + 1) / 6, L = k => [0, lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; J.tube('body', L(t), L(u), 0.030, 0.030, i & 1 ? M.white : M.black, 8, false); } J.ball('body', b, 0.055, M.metal, { n: 8, sz: 1.5 }); }); }
  // handles and steps up to the seat: bars along the skin
  bar(s, a, l = 0.26, m = M.metal) { this.put(J => { const q = this.at(s, a), A = this.off(q, 0), B = this.off(q, 0.045), C = this.off(q, 0.045, 0, l), D = this.off(q, 0, 0, l); J.tube('body', A, B, 0.010, 0.010, m, 6, false); J.tube('body', B, C, 0.010, 0.010, m, 6, false); J.tube('body', C, D, 0.010, 0.010, m, 6, false); }); }

  /* Every wing and fin that the kit has made (Jet.made): fairings over the hinges of the flaps below the big wing, wires at the trailing edges, and at the top of
     each fin the bulge with the ears that hear a radar. */
  wings({ wires = true, hinges = true, ears = true } = {}) {
    this.put(J => {
      for (const W of J.made) {
        const id = W.zone; if (![1, 3, 5, 9].includes(id) || W.T < 1.2) continue; const inside = f => J.zone(id, 0, 0, f), fin = id === 5 || id === 9;
        if (hinges && id === 1) for (const F of W.flaps) for (const t of F.to - F.from > 0.3 ? [0.18, 0.80] : [0.5]) { const u = lerp(F.from, F.to, t), q = W.at(u), c = q.te - q.le, z = q.le + c * (F.h - 0.02), y = q.y - q.t * c * 0.30; inside(() => J.ball('body', [q.x, y - 0.035, z], 1, M.paint, { sx: 0.042, sy: 0.062, sz: clamp(c * 0.17, 0.20, 0.55), n: 11 })); }
        if (wires) for (const u of id === 1 ? [0.60, 0.72, 0.83, 0.94] : fin ? [0.62, 0.80, 0.95] : [0.70, 0.95]) { const F = W.flaps.find(f => u > f.from && u < f.to), q = W.P(u, 1); inside(() => J.tube(F ? F.part : W.p, [q[0], q[1], q[2] - 0.03], [q[0], q[1], q[2] + (id === 1 ? 0.26 : 0.20)], 0.0065, 0.0035, M.black, 5, false)); }
        if (ears && fin) { const q = W.P(0.965, 0.96); inside(() => { J.ball('body', [q[0], q[1], q[2] - 0.05], 0.062, M.radome, { n: 9, sz: 3.2 }); }); }
      }
    });
  }
}
