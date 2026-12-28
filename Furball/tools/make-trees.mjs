#!/usr/bin/env node
/* Grows the trees and bushes of the ground battles and writes src/ground/trees.bin (models: near and further off) plus src/ground/far-<name>.webp
   (each one seen from 64 sides, for everything further away), src/ground/leaves.webp and src/ground/bark.webp.
     node Furball/tools/make-trees.mjs /folder/with/leaf/pictures [--look /tmp/trees.png]
   The leaves are photographs (names in LEAVES below, where from: CREDITS.md); the trees are grown here: a trunk that wanders, branches off it, twigs off
   those, and pictures of leafy twigs on the twigs. */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../src/ground'), SRC = process.argv[2] || '/tmp/leaves', LOOK = process.argv.includes('--look') ? process.argv[process.argv.indexOf('--look') + 1] : null, TMP = fs.mkdtempSync('/tmp/trees-'), TAU = Math.PI * 2;
const LEAVES = ['ash', 'oak', 'pine', 'aspen'];                         // in this order on the sheet: two across, two down
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const turn = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; }, side = d => nrm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));

/* h: height (m), r: trunk radius at the ground. For each step out from the trunk: n branches, from (how far up they start), a angle (degrees), l length as a share
   of its parent, up (how much they bend towards the sky; less than 0 droops), bend (wandering), sec (pieces), leaf (twigs of leaves on each). shape(t): how long
   branches are at height t (0 lowest .. 1 top). leaf: which picture, size in metres. cones: needles lie flat along the branch. */
const TREES = {
  oak: { h: 11.5, r: 0.44, seed: 7, leaf: 1, size: 2.45, tint: [0.46, 0.52, 0.30], bark: [0.20, 0.165, 0.125], trunk: { l: 0.62, bend: 0.08, sec: 6, taper: 0.45 }, steps: [{ n: 11, from: 0.4, a: 60, l: 0.70, up: 0.38, bend: 0.17, sec: 5 }, { n: 5, from: 0.28, a: 50, l: 0.52, up: 0.2, bend: 0.22, sec: 3, leaf: 5 }], shape: t => 0.72 + 0.5 * Math.sin(Math.PI * (0.25 + t * 0.6)), top: 5 },
  ash: { h: 13.5, r: 0.36, seed: 14, leaf: 0, size: 2.5, tint: [0.52, 0.60, 0.40], bark: [0.24, 0.215, 0.18], trunk: { l: 0.78, bend: 0.07, sec: 7, taper: 0.35 }, steps: [{ n: 13, from: 0.36, a: 48, l: 0.42, up: 0.5, bend: 0.14, sec: 4 }, { n: 5, from: 0.25, a: 44, l: 0.52, up: 0.25, bend: 0.2, sec: 3, leaf: 5 }], shape: t => 1.0 - 0.45 * t, top: 5 },
  pine: { h: 15, r: 0.33, seed: 3, leaf: 2, size: 2.25, cones: true, tint: [0.34, 0.42, 0.34], bark: [0.19, 0.135, 0.10], trunk: { l: 1, bend: 0.015, sec: 8, taper: 0.06 }, steps: [{ n: 62, from: 0.12, a: 86, l: 0.27, up: -0.10, bend: 0.05, sec: 3, leaf: 6 }], shape: t => 0.06 + 1.02 * Math.pow(1 - t, 0.85), top: 3 },
  pine2: { h: 9.5, r: 0.22, seed: 8, leaf: 2, size: 1.9, cones: true, tint: [0.38, 0.46, 0.36], bark: [0.19, 0.135, 0.10], trunk: { l: 1, bend: 0.02, sec: 6, taper: 0.06 }, steps: [{ n: 44, from: 0.05, a: 82, l: 0.31, up: -0.06, bend: 0.06, sec: 3, leaf: 5 }], shape: t => 0.08 + 1.0 * Math.pow(1 - t, 0.8), top: 3 },
  bush: { h: 2.1, r: 0.05, seed: 21, leaf: 1, size: 1.1, tint: [0.42, 0.50, 0.27], bark: [0.20, 0.165, 0.125], stems: 7, trunk: { l: 0.62, bend: 0.3, sec: 3, taper: 0.4 }, steps: [{ n: 4, from: 0.15, a: 52, l: 0.62, up: 0.2, bend: 0.3, sec: 2, leaf: 5 }], shape: () => 1, top: 2 },
  dry: { h: 5.2, r: 0.19, seed: 33, leaf: 3, size: 0.95, tint: [0.22, 0.44, 0.52], bark: [0.30, 0.25, 0.20], trunk: { l: 0.5, bend: 0.32, sec: 5, taper: 0.55 }, steps: [{ n: 6, from: 0.4, a: 58, l: 0.95, up: 0.3, bend: 0.4, sec: 5 }, { n: 4, from: 0.35, a: 46, l: 0.45, up: 0.1, bend: 0.45, sec: 3, leaf: 4 }], shape: () => 1, top: 3 },
  scrub: { h: 1.3, r: 0.035, seed: 41, leaf: 3, size: 0.62, tint: [0.27, 0.48, 0.62], bark: [0.34, 0.29, 0.22], stems: 9, trunk: { l: 0.65, bend: 0.4, sec: 3, taper: 0.4 }, steps: [{ n: 3, from: 0.2, a: 50, l: 0.6, up: 0.15, bend: 0.4, sec: 2, leaf: 4 }], shape: () => 1, top: 2 }
};
function grow(T) {
  const S0 = T.steps[0], r = rng(T.seed), B = [], L = [], wob = k => [(r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k];
  const twig = (p, d, k) => L.push({ p, d: nrm(d), s: T.size * (0.75 + r() * 0.5) * k, roll: r() * TAU });
  const branch = (o, d, l, rad, taper, sec, bend, up, lvl) => {
    const P = [o], R = [rad], D = [d]; for (let i = 1; i <= sec; i++) { d = nrm(add(add(d, wob(bend * 2)), [0, 1, 0], up / sec)); o = add(o, d, l / sec); P.push(o); R.push(rad * lerp(1, taper, i / sec)); D.push(d); } B.push({ P, R, D, lvl }); const S = T.steps[lvl], at = t => { const f = clamp(t * sec, 0, sec - 1e-4), i = Math.floor(f), k = f - i; return { p: add(P[i], add(P[i + 1], P[i], -1), k), d: nrm(add(D[i], add(D[i + 1], D[i], -1), k)), r: lerp(R[i], R[i + 1], k) }; };
    if (S) { let az = r() * TAU; for (let c = 0; c < S.n; c++) { const t = lerp(S.from, 0.99, (c + 0.2 + r() * 0.6) / S.n), q = at(t), s = side(q.d), a = (S.a + (r() - 0.5) * 22) * Math.PI / 180 * (T.cones ? lerp(1.12, 0.5, t ** 3) : lerp(1.1, 0.72, t)); az += 2.4 + (r() - 0.5) * 0.35; const dir = turn(turn(q.d, s, a), q.d, az), k = lvl ? 1.1 - t * 0.5 : T.shape((t - S.from) / (1 - S.from)); branch(q.p, dir, l * S.l * k * (0.82 + r() * 0.36), q.r * (T.cones ? 0.22 : 0.58), 0.25, S.sec, S.bend, S.up, lvl + 1); } }
    const leaf = lvl && T.steps[lvl - 1].leaf && Math.max(2, Math.round(T.steps[lvl - 1].leaf * (T.cones ? clamp(l / (T.h * S0.l * 0.55), 0.35, 1) : 1))); if (leaf) for (let c = 0; c < leaf; c++) { const t = lerp(T.cones ? 0.18 : 0.25, 1, (c + 0.5) / leaf), q = at(t), s = turn(side(q.d), q.d, T.cones ? (c & 1 ? Math.PI : 0) + (r() - 0.5) * 0.7 : r() * TAU); twig(q.p, T.cones ? add(q.d, s, 0.55) : add(q.d, s, 0.4 + r() * 0.7), T.cones ? lerp(1.15, 0.8, t) : 1); if (T.cones && c === leaf - 1) twig(q.p, q.d, 0.8); }
    if (!lvl) for (let c = 0; c < T.top; c++) twig(add(P[sec], wob(0.3)), add(d, wob(T.cones ? 0.3 : 1.6)), 1); return B[B.length - 1];
  };
  for (let i = 0; i < (T.stems || 1); i++) { const a = i / (T.stems || 1) * TAU + r(), lean = T.stems ? 0.35 + r() * 0.5 : 0; branch(T.stems ? [Math.cos(a) * 0.12, -0.05, Math.sin(a) * 0.12] : [0, -0.25, 0], nrm([Math.cos(a) * lean, 1, Math.sin(a) * lean]), T.h * T.trunk.l * (T.stems ? 0.7 + r() * 0.5 : 1), T.r, T.trunk.taper, T.trunk.sec, T.trunk.bend, 0, 0); }
  return { B, L };
}
// branches as tubes and leafy twigs as cards. detail 0 is the near one, 1 is for further off
function mesh(T, g, detail) {
  const P = [], N = [], U = [], K = [], I = [], push = (p, n, u, v, k) => { P.push(...p); N.push(...n); U.push(u, v); K.push(k); return K.length - 1; };
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const l of g.L) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], l.p[c]); hi[c] = Math.max(hi[c], l.p[c]); } const mid = [0, 1, 2].map(c => (lo[c] + hi[c]) / 2), half = [0, 1, 2].map(c => Math.max(0.3, (hi[c] - lo[c]) / 2 + T.size * 0.35)), inner = p => clamp(Math.hypot(...[0, 1, 2].map(c => (p[c] - mid[c]) / half[c])), 0, 1.2);
  for (const b of g.B) {
    if (detail && b.lvl > (T.cones ? 0 : 1)) continue; if (detail && T.cones && b.lvl) continue; const seg = detail ? (b.lvl ? 3 : 5) : [8, 5, 3][Math.min(2, b.lvl)], step = detail ? 2 : T.cones && b.lvl ? 3 : 1, rings = []; let s = side(b.D[0]), v = 0;
    for (let i = 0; i < b.P.length; i += 1) { if (i % step && i !== b.P.length - 1) continue; const d = b.D[i]; s = nrm(add(s, d, -dot(s, d))); const t = cross(d, s), ring = []; if (i) v += len(add(b.P[i], b.P[Math.max(0, i - step)], -1)); for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, n = nrm(add(s.map(x => x * Math.cos(a)), t, Math.sin(a))), flare = b.lvl === 0 && !T.stems ? 1 + 0.55 * Math.exp(-Math.max(0, b.P[i][1]) / 0.5) : 1; ring.push(push(add(b.P[i], n, b.R[i] * flare), n, k / seg * (b.lvl ? 1 : 2), v / 2.2, 55 + 58 * inner(b.P[i]))); } rings.push(ring); }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) I.push(rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]);
  }
  const barkI = I.length, r = rng(T.seed + 99), skip = detail ? 3 : 1, grow_ = detail ? (T.cones ? 1.55 : 1.65) : 1; g.L.forEach((l, i) => {
    if (i % skip) return; const d = T.cones ? nrm(add(l.d, [0, -0.12, 0])) : l.d, s0 = side(d), across = T.cones ? nrm(add(cross(d, [0, 1, 0]), [0, (r() - 0.5) * 0.7, 0])) : turn(s0, d, l.roll), s = l.s * grow_, w = s * 0.46, base = add(l.p, d, -s * 0.12), Q = [[-1, 0], [1, 0], [1, 1], [-1, 1]], id = Q.map(([a, b]) => { const p = add(add(base, across, a * w), d, b * s), n = nrm(add([0, 1, 2].map(c => (p[c] - mid[c]) / half[c]), [0, 0.35, 0])); return push(p, n, a > 0 ? 1 : 0, b, 128 + 127 * clamp(inner(p) * 0.95 + 0.05, 0, 1)); }); I.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }); return { P, N, U, K, I, barkI, mid, half };
}
// ---- the pictures ----
const pic = (name, py) => { const f = path.join(TMP, name); execFileSync('python3', ['-I', '-c', py, SRC, f, OUT], { stdio: ['ignore', 'inherit', 'inherit'] }); return f; };
const S2 = 1024, sheet = pic('leaves.rgba', `
import sys,os,numpy as np,cv2
src,f,out=sys.argv[1:]; S=${S2}; h=S//2; A=np.zeros((S,S,4),np.float32)
for i,n in enumerate(${JSON.stringify(LEAVES)}):
    x=cv2.imread(os.path.join(src,n+'.png'),cv2.IMREAD_UNCHANGED).astype(np.float32); a=x[...,3]>8; ys,xs=np.where(a); x=x[ys.min():ys.max()+1,xs.min():xs.max()+1]; H,W=x.shape[:2]
    # the twig stands in the middle of its square with its stem at the bottom
    foot=int(np.where(x[int(H*.97):,:,3].max(0)>100)[0].mean()) if (x[int(H*.97):,:,3]>100).any() else W//2; half=max(foot,W-foot); P=np.zeros((H,2*half,4),np.float32); P[:,half-foot:half-foot+W]=x
    k=min((h-8)/H,(h-8)/P.shape[1]); q=cv2.resize(P,(int(P.shape[1]*k),int(H*k)),interpolation=cv2.INTER_AREA); y0,x0=(i//2)*h,(i%2)*h; A[y0+h-4-q.shape[0]:y0+h-4,x0+(h-q.shape[1])//2:x0+(h-q.shape[1])//2+q.shape[1]]=q
# colour under the clear parts, so that no dark edge creeps in when it is drawn small
rgb,al=A[...,:3].copy(),A[...,3:]/255.; w=(al>.5).astype(np.float32); acc=rgb*w; ww=w.copy()
for s in (2,5,12,40,120): b=cv2.GaussianBlur(rgb*w,(0,0),s); c=cv2.GaussianBlur(w[...,0],(0,0),s)[...,None]; m=(ww<.5)&(c>1e-3); acc=np.where(m,b/np.maximum(c,1e-4),acc); ww=np.where(m,1,ww)
B=np.dstack([np.where(al>.35,rgb/1,acc),A[...,3]]); B=np.clip(B,0,255).astype(np.uint8); cv2.imwrite(os.path.join(out,'leaves.webp'),B,[cv2.IMWRITE_WEBP_QUALITY,82]); cv2.cvtColor(B,cv2.COLOR_BGRA2RGBA).tofile(f); print('leaves.webp',os.path.getsize(os.path.join(out,'leaves.webp'))//1024,'KB')
`), leaves = fs.readFileSync(sheet), barkF = pic('bark.rgb', `
import sys,os,numpy as np,cv2
src,f,out=sys.argv[1:]; x=cv2.imread(os.path.join(src,'bark.jpg')).astype(np.float32)/255; x=cv2.resize(x,(512,512),interpolation=cv2.INTER_AREA)**2.2; g=x@np.array([.1,.65,.25],np.float32); x=x*.5+g[...,None]*.5; x/=x.mean((0,1)); t=np.tile(x,(3,3,1)); low=cv2.GaussianBlur(t,(0,0),60)[512:1024,512:1024]; x/=low; B=(np.clip(x*.5,0,1)**(1/2.2)*255).astype(np.uint8); cv2.imwrite(os.path.join(out,'bark.webp'),B,[cv2.IMWRITE_WEBP_QUALITY,74]); B[...,::-1].tofile(f); print('bark.webp',os.path.getsize(os.path.join(out,'bark.webp'))//1024,'KB')
`), bark = fs.readFileSync(barkF);
// ---- draw one from a direction, flat on: colour (light squared off later by the game) and how much of each pixel it covers ----
const lin = Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), toS = v => Math.round(255 * Math.pow(clamp(v, 0, 1), 1 / 2.2));
function shot(T, m, dir, W, R, cen, light = false) {
  const f = nrm(dir), rt = nrm(cross([0, 1, 0], f)[0] || cross([0, 1, 0], f)[2] ? cross([0, 1, 0], f) : [1, 0, 0]), up = cross(f, rt), Z = new Float32Array(W * W).fill(-1e9), C = new Float32Array(W * W * 4), n = m.K.length, X = new Float32Array(n), Y = new Float32Array(n), D = new Float32Array(n), sun = nrm([0.5, 0.7, 0.45]);
  for (let i = 0; i < n; i++) { const p = [m.P[i * 3] - cen[0], m.P[i * 3 + 1] - cen[1], m.P[i * 3 + 2] - cen[2]]; X[i] = (dot(p, rt) / R * 0.5 + 0.5) * W; Y[i] = (0.5 - dot(p, up) / R * 0.5) * W; D[i] = dot(p, f); }
  for (let t = 0; t < m.I.length; t += 3) {
    const a = m.I[t], b = m.I[t + 1], c = m.I[t + 2], isLeaf = t >= m.barkI, ar = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]); if (Math.abs(ar) < 1e-6) continue; const x0 = Math.max(0, Math.floor(Math.min(X[a], X[b], X[c]))), x1 = Math.min(W - 1, Math.ceil(Math.max(X[a], X[b], X[c]))), y0 = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[c]))), y1 = Math.min(W - 1, Math.ceil(Math.max(Y[a], Y[b], Y[c])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, wb = ((px - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (py - Y[a])) / ar, wc = ((X[b] - X[a]) * (py - Y[a]) - (px - X[a]) * (Y[b] - Y[a])) / ar, wa = 1 - wb - wc; if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue; const z = wa * D[a] + wb * D[b] + wc * D[c], o = y * W + x; if (z <= Z[o]) continue;
      const u = wa * m.U[a * 2] + wb * m.U[b * 2] + wc * m.U[c * 2], v = wa * m.U[a * 2 + 1] + wb * m.U[b * 2 + 1] + wc * m.U[c * 2 + 1], k = wa * m.K[a] + wb * m.K[b] + wc * m.K[c]; let R0, G0, B0, ao;
      if (isLeaf) { const tx = Math.min(S2 - 1, Math.floor(((T.leaf & 1) + clamp(u, 0.002, 0.998)) * S2 / 2)), ty = Math.min(S2 - 1, Math.floor(((T.leaf >> 1) + 1 - clamp(v, 0.002, 0.998)) * S2 / 2)), q = (ty * S2 + tx) * 4; if (leaves[q + 3] < 110) continue; R0 = lin[leaves[q]] * T.tint[0]; G0 = lin[leaves[q + 1]] * T.tint[1]; B0 = lin[leaves[q + 2]] * T.tint[2]; ao = 0.25 + 0.75 * ss(0.1, 1, (k - 128) / 127); }
      else { const q = ((Math.floor(((v % 1) + 1) % 1 * 512) & 511) * 512 + (Math.floor(((u % 1) + 1) % 1 * 512) & 511)) * 3; R0 = lin[bark[q]] * 2 * T.bark[0]; G0 = lin[bark[q + 1]] * 2 * T.bark[1]; B0 = lin[bark[q + 2]] * 2 * T.bark[2]; ao = 0.3 + 0.7 * k / 127; }
      if (light) { const nx = wa * m.N[a * 3] + wb * m.N[b * 3] + wc * m.N[c * 3], ny = wa * m.N[a * 3 + 1] + wb * m.N[b * 3 + 1] + wc * m.N[c * 3 + 1], nzz = wa * m.N[a * 3 + 2] + wb * m.N[b * 3 + 2] + wc * m.N[c * 3 + 2]; ao *= 0.55 + 2.1 * Math.max(0, (nx * sun[0] + ny * sun[1] + nzz * sun[2]) * 0.75 + 0.25); }
      Z[o] = z; C[o * 4] = R0 * ao; C[o * 4 + 1] = G0 * ao; C[o * 4 + 2] = B0 * ao; C[o * 4 + 3] = 1; } } return C;
}
const half = (C, W) => { const w = W / 2, O = new Float32Array(w * w * 4); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y * 2 + b) * W + x * 2 + a) * 4; for (let c = 0; c < 4; c++) O[o + c] += C[i + c] / 4; } } return O; };
// a direction for each of 8 x 8 pictures: the upper half of a sphere folded flat (the game folds it the same way)
const unfold = (i, j, n) => { const x = i / (n - 1) * 2 - 1, y = j / (n - 1) * 2 - 1, a = (x + y) / 2, b = (y - x) / 2; return nrm([a, 1 - Math.abs(a) - Math.abs(b), b]); };

const head = {}, parts = []; let at = 0; const put = b => { const o = at; parts.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; } return o; }, looks = [];
for (const [name, T] of Object.entries(TREES)) {
  const g = grow(T), lod = [0, 1].map(d => mesh(T, g, d)), hiY = Math.max(...lod[0].P.filter((_, i) => i % 3 === 1)), R0 = Math.max(...Array.from({ length: lod[0].K.length }, (_, i) => Math.hypot(lod[0].P[i * 3], lod[0].P[i * 3 + 2]))), cen = [0, hiY / 2, 0], R = Math.max(hiY / 2, R0) * 1.02 + 0.05, far = Math.hypot(R0, hiY / 2) * 0.94;
  head[name] = { h: hiY, wide: R0, cen: hiY / 2, R: far, leaf: T.leaf, tint: T.tint, bark: T.bark, mid: lod[0].mid, half: lod[0].half, lod: lod.map(m => { const k = m.P.reduce((a, v) => Math.max(a, Math.abs(v)), 0) / 32000, p = Int16Array.from(m.P, v => Math.round(v / k)), n = Int8Array.from(m.N, v => Math.round(clamp(v, -1, 1) * 127)), u = Int16Array.from(m.U, v => Math.round(v * 1024)), a = Uint8Array.from(m.K, v => Math.round(clamp(v, 0, 255))), i = Uint16Array.from(m.I); return { nv: a.length, ni: i.length, bark: m.barkI, k, p: put(Buffer.from(p.buffer)), n: put(Buffer.from(n.buffer)), u: put(Buffer.from(u.buffer)), a: put(Buffer.from(a.buffer)), i: put(Buffer.from(i.buffer)) }; }) };
  // 64 sides
  const F = 8, W = name === 'bush' || name === 'scrub' ? 64 : 128, A = Buffer.alloc(F * W * F * W * 4); for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { let C = shot(T, lod[0], unfold(i, j, F), W * 4, far, cen); C = half(half(C, W * 4), W * 2); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, q = ((j * W + y) * F * W + i * W + x) * 4, a = C[o + 3]; for (let c = 0; c < 3; c++) A[q + c] = a ? toS(C[o + c] / a) : 0; A[q + 3] = Math.round(a * 255); } }
  const raw = path.join(TMP, name + '.rgba'); fs.writeFileSync(raw, A); pic('x', `
import sys,os,numpy as np,cv2
src,f,out=sys.argv[1:]; n=${F * W}; x=np.fromfile('${raw}',np.uint8).reshape(n,n,4).astype(np.float32); rgb,al=x[...,2::-1].copy(),x[...,3:]/255; w=(al>.3).astype(np.float32); acc=rgb.copy(); ww=w.copy()
for s in (1.2,3,8,20): b=cv2.GaussianBlur(rgb*w,(0,0),s); c=cv2.GaussianBlur(w[...,0],(0,0),s)[...,None]; m=(ww<.5)&(c>1e-3); acc=np.where(m,b/np.maximum(c,1e-4),acc); ww=np.where(m,1,ww)
B=np.clip(np.dstack([acc,x[...,3]]),0,255).astype(np.uint8); p=os.path.join(out,'far-${name}.webp'); cv2.imwrite(p,B,[cv2.IMWRITE_WEBP_QUALITY,80]); print('far-${name}.webp',os.path.getsize(p)//1024,'KB')
`);
  console.log(name.padEnd(6), 'height', hiY.toFixed(1), 'reach', R0.toFixed(1), 'triangles', lod.map(m => m.I.length / 3).join(' / '), 'leafy twigs', g.L.length); if (LOOK) for (const m of lod) { const W2 = 420; let C = shot(T, m, [0.4, 0.14, 1], W2 * 2, R, cen, true); C = half(C, W2 * 2); looks.push(C); }
}
const J = Buffer.from(JSON.stringify(head)), pre = Buffer.alloc(8); pre.write('TREE', 0); const pad = (4 - J.length % 4) % 4; pre.writeUInt32LE(J.length + pad, 4); fs.writeFileSync(path.join(OUT, 'trees.bin'), Buffer.concat([pre, J, Buffer.alloc(pad, 32), ...parts])); console.log('trees.bin', Math.round(fs.statSync(path.join(OUT, 'trees.bin')).size / 1024), 'KB');
if (LOOK) { const W = 420, n = looks.length / 2, A = Buffer.alloc(W * n * W * 2 * 3); looks.forEach((C, i) => { const X = (i >> 1) * W, Y = (i & 1) * W; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, q = ((Y + y) * W * n + X + x) * 3, a = C[o + 3]; for (let c = 0; c < 3; c++) A[q + c] = toS(C[o + c] + (1 - a) * [0.42, 0.55, 0.72][c]); } }); const f = path.join(TMP, 'look.rgb'); fs.writeFileSync(f, A); execFileSync('python3', ['-I', '-c', `import numpy as np,cv2; x=np.fromfile('${f}',np.uint8).reshape(${W * 2},${W * n},3); cv2.imwrite('${LOOK}',x[...,::-1])`]); }
fs.rmSync(TMP, { recursive: true });
