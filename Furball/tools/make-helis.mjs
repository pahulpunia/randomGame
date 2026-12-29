// Makes the helicopters: node make-helis.mjs [name ...]   ->  src/models/<name>.heli (the same kind of file as the jets, three levels of detail),
// src/heli-parts.js (points spread over each one, for working out what a shell hit) and src/heli-lines.js (panel lines).
// Original designs. The kit is jetkit.mjs, the numbers they fly by are in src/helis.js; every number below is metres (s = back from the nose, x = right,
// y = up from the middle). The rotors are not in here: heli3d.js makes them, because they turn. chin and barrel are the gun under the nose.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Jet, M, finish, pack, clamp, lerp } from './jetkit.mjs';
import { load } from './headless.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, '..', 'src'), OUT = path.join(SRC, 'models'), H = load(['core.js', 'helis.js']).HELIS, D = {};

class Heli extends Jet {
  // boom: where the tail begins. Everything behind that is one part (9, the game calls it 5), measured from there to the end
  constructor(id, cg, boom, k) { super(id, H[id].len, cg, k); this.boom = boom; this.T = H[id]; this.fine = k >= 0.9; this.spans[9] = { a: [0, 0], b: [0, this.L - boom] }; }
  along(p) { if (this.zn) return super.along(p); return p[2] > this.boom - 1e-4 ? [9, clamp((p[2] - this.boom) / (this.L - this.boom), 0, 1)] : [0, clamp(p[2] / this.L, 0, 1)]; }
  // somebody in a seat (what cockpit() makes, once more for the other one)
  crew(ey, es, W = 0.40) {
    if (this.k < 0.6) { this.ball('body', [0, ey - 0.02, es], 0.2, M.helmet, { n: 8 }); return; } const b = 'body'; this.box(b, [0, ey - 0.42, es + 0.36], 0.46, 1.0, 0.14, M.seat); this.box(b, [0, ey + 0.12, es + 0.33], 0.3, 0.24, 0.16, M.black); this.box(b, [0, ey - 0.72, es + 0.08], 0.46, 0.2, 0.55, M.seat);
    this.ball(b, [0, ey - 0.44, es + 0.16], 0.23, M.suit, { sx: 0.95, sy: 1.25, sz: 0.72 }); this.ball(b, [0.19, ey - 0.3, es + 0.16], 0.105, M.suit); this.tube(b, [0.23, ey - 0.33, es + 0.1], [0.26, ey - 0.6, es - 0.12], 0.066, 0.052, M.suit, 8); this.tube(b, [0.26, ey - 0.6, es - 0.12], [0.14, ey - 0.54, es - 0.38], 0.052, 0.043, M.suit, 8);
    this.ball(b, [0, ey, es + 0.05], 0.145, q => q[1] < ey + 0.075 && q[1] > ey - 0.035 && q[2] < es - 0.03 ? M.visor : M.helmet, { n: 16, sy: 1.06, sz: 1.12 }); this.tube(b, [0.09, ey + 0.02, es - 0.09], [0.09, ey + 0.02, es - 0.17], 0.03, 0.026, M.black, 7); this.box(b, [0, ey - 0.30, es - 0.72], 0.62, 0.34, 0.12, M.dash); this.box(b, [0, ey - 0.12, es - 0.66], 0.56, 0.04, 0.24, M.black);
  }
  // the gun under the nose: a turret that turns and a barrel that lifts
  gun(r) {
    const [, y, z] = this.T.chin.at, s = z + this.cg, l = this.T.chin.len; this.part('chin', [0, y, s], [0, 1, 0]); this.part('barrel', [0, y, s], [1, 0, 0]); this.tube('chin', [0, y + 0.42, s], [0, y + 0.20, s], r * 1.15, r * 1.05, M.paint, 18); this.tube('chin', [0, y + 0.20, s], [0, y + 0.12, s], r * 1.05, r * 0.7, M.metal, 18); for (const q of [1]) this.box('chin', [r * 0.62 * q, y + 0.05, s + 0.02], 0.05, 0.30, 0.26, M.paint); this.box('chin', [r * 0.98, y + 0.12, s + 0.14], 0.16, 0.22, 0.34, M.metal);
    this.box('barrel', [0, y, s + 0.10], 0.17, 0.17, 0.62, M.metal); this.tube('barrel', [0, y, s - 0.2], [0, y, s - 0.52], 0.056, 0.05, M.metal, 12); this.tube('barrel', [0, y, s - 0.5], [0, y, s - l], 0.030, 0.027, M.metal, 10); this.tube('barrel', [0, y, s - l + 0.14], [0, y, s - l], 0.045, 0.045, M.black, 10); if (this.fine) for (let i = 0; i < 4; i++) this.tube('barrel', [0, y, s - 0.24 - i * 0.07], [0, y, s - 0.265 - i * 0.07], 0.064, 0.064, M.metal, 12);
  }
  // an engine beside the mast: a box with a mouth in front and a pipe that blows up and out
  engine(x, y, s0, s1, w, h, out = 0.34) {
    this.intake('body', [[s0, w * 0.86, h * 0.86, h * 0.86, y, 3, 3], [lerp(s0, s1, 0.2), w, h, h, y, 3, 3], [lerp(s0, s1, 0.65), w * 0.96, h * 0.95, h, y, 2.8, 2.8], [s1, w * 0.6, h * 0.62, h * 0.66, y + 0.03, 2.3, 2.3]], { x, slant: 0.12, lean: -0.15, depth: 0.7, around: 20 });
    const a = [x + w * 0.1, y + 0.05, s1 - 0.42], b = [x + out, y + h * 0.75, s1 + 0.12], r = w * 0.62; this.tube('body', a, b, r, r * 0.94, M.metal, 18, false); this.tube('body', [b[0] - 0.002, b[1], b[2]], [lerp(b[0], a[0], 0.55), lerp(b[1], a[1], 0.55), lerp(b[2], a[2], 0.55)], r * 0.88, r * 0.8, M.burner, 16, true);
    if (this.fine) for (let i = 0; i < 5; i++) this.box('body', [x + w * 0.98, y + 0.02, lerp(s0, s1, 0.34 + i * 0.05)], 0.02, h * 0.9, 0.03, M.seal);
  }
  // a fairing round the mast, and the mast
  mast(s, y0, w, l) { const y = this.T.rotor.y; this.body('body', [[s - l * 0.42, 0.03, 0.04, 0.3, y0, 2.4, 3], [s - l * 0.2, w * 0.8, 0.20, 0.3, y0 + 0.02, 2.4, 3], [s, w, 0.27, 0.3, y0 + 0.03, 2.6, 3], [s + l * 0.3, w * 0.8, 0.2, 0.3, y0, 2.4, 3], [s + l * 0.58, 0.04, 0.03, 0.25, y0 - 0.06, 2, 2.4]], { around: 22, step: 0.22, x: 0 }); this.tube('body', [0, y0 + 0.2, s], [0, y - 0.05, s], 0.10, 0.085, M.metal, 14); if (this.fine) { this.tube('body', [0, y - 0.32, s], [0, y - 0.25, s], 0.24, 0.24, M.metal, 18); for (const a of [0.5, 1.6, 2.7]) this.tube('body', [Math.sin(a) * 0.2, y0 + 0.22, s - Math.cos(a) * 0.2], [Math.sin(a) * 0.21, y - 0.28, s - Math.cos(a) * 0.21], 0.018, 0.018, M.bare, 6); } }
  pylon(x, y, s0, s1, h) { this.zone(1, 0, 0, () => { this.wing('body', [{ x, y, le: s0, te: s1, t: 0.09 }, { x, y: y - h, le: s0 + 0.08, te: s1 - 0.05, t: 0.10 }], { nc: 6, tip: true, round: false, line: 'none' }); this.box('body', [x, y - h - 0.02, (s0 + s1) / 2], 0.09, 0.05, (s1 - s0) * 0.9, M.metal); }); }
  lamp(x, y, s, m = M.lightR) { this.zone(1, 0, 0, () => this.ball('body', [x, y, s], 0.05, m, { n: 6, sz: 1.8 })); }
  // a wheel on a leg
  wheel(x, y, s, r, w, a) { this.tube('body', a, [x - w * 0.6, y + 0.02, s], 0.07, 0.055, M.paint, 10); this.tube('body', [x - w * 0.7, y, s], [x + w * 0.1, y, s], 0.045, 0.045, M.bare, 8); this.tube('body', [x - w / 2, y, s], [x + w / 2, y, s], r, r, M.black, 22); this.tube('body', [x + w / 2 - 0.01, y, s], [x + w / 2 + 0.012, y, s], r * 0.58, r * 0.5, M.metal, 16); }
}

/* Oncilla: small, two seats one behind the other, skids, and two ears that stand up on its engines. */
D.oncilla = k => {
  const J = new Heli('oncilla', 4.6, 6.9, k), B = J.body('body', [
    [0, 0.02, 0.02, 0.02, -0.36, 2, 2], [0.22, 0.17, 0.14, 0.16, -0.36, 2, 2], [0.8, 0.34, 0.27, 0.33, -0.31, 2.2, 2.6], [1.5, 0.45, 0.40, 0.46, -0.24, 2.3, 3], [2.4, 0.53, 0.58, 0.56, -0.15, 2.3, 3.2], [3.3, 0.59, 0.76, 0.66, -0.06, 2.4, 3.2], [4.2, 0.65, 0.82, 0.76, 0, 2.7, 3.2], [5.2, 0.66, 0.82, 0.72, 0.05, 2.8, 3],
    [6.1, 0.54, 0.70, 0.50, 0.16, 2.6, 2.6], [6.9, 0.36, 0.46, 0.31, 0.34, 2.2, 2.3], [7.9, 0.235, 0.29, 0.23, 0.45, 2, 2], [9.6, 0.175, 0.22, 0.18, 0.55, 2, 2], [10.9, 0.10, 0.14, 0.12, 0.66, 2, 2], [11.45, 0.03, 0.04, 0.04, 0.70, 2, 2]],
    { at: [6.9], cut: { s0: 1.22, s1: 3.85, a: 62 }, around: 40, step: 0.24, m: (i, j, a) => a[2] < 0.2 ? M.black : M.paint });
  J.cockpit({ f: B.f, s0: 1.22, s1: 3.85, a: 62, eye: [0.84, 3.02], bow: [2.42, 3.42], sq: 2.7, top: [[1.22, 0.06], [1.5, 0.30], [1.9, 0.56], [2.25, 0.67], [2.5, 0.78], [2.85, 1.05], [3.15, 1.12], [3.5, 1.06], [3.85, 0.88]] }); J.crew(0.40, 1.98);
  J.mast(4.45, 0.92, 0.30, 2.9); J.engine(0.80, 0.66, 3.95, 6.1, 0.27, 0.29);
  // the ears
  J.wing('body', [{ x: 0.66, y: 0.90, le: 3.98, te: 4.66, t: 0.16 }, { x: 0.78, y: 1.20, le: 4.18, te: 4.62, t: 0.13 }, { x: 0.86, y: 1.48, le: 4.42, te: 4.52, t: 0.10 }], { nc: 7, line: 'none', edge: M.paint });
  J.wing('body', [{ x: 0.55, y: 0.02, le: 3.75, te: 5.05, t: 0.13 }, { x: 2.40, y: -0.12, le: 4.10, te: 4.98, t: 0.12 }], { nc: 10, per: 6, zone: 1, flaps: [], tip: true }); J.pylon(1.32, -0.06, 4.05, 4.95, 0.20); J.pylon(2.02, -0.10, 4.12, 4.92, 0.18); J.lamp(2.43, -0.11, 4.5);
  // tail: a fin that leans back, a small one below, and the stabilizer
  J.wing('body', [{ x: 0, y: 0.60, le: 9.7, te: 11.25, t: 0.13 }, { x: 0, y: 1.95, le: 10.75, te: 11.6, t: 0.10 }], { half: true, nc: 9, line: 'side' }); J.wing('body', [{ x: 0, y: 0.62, le: 10.1, te: 11.2, t: 0.10 }, { x: 0, y: -0.10, le: 10.75, te: 11.3, t: 0.08 }], { half: true, nc: 7, line: 'side' }); J.wing('body', [{ x: 0.12, y: 0.62, le: 9.05, te: 9.75, t: 0.11 }, { x: 1.30, y: 0.62, le: 9.2, te: 9.7, t: 0.10 }], { nc: 8, line: 'none' }); J.wing('body', [{ x: 1.28, y: 0.40, le: 9.2, te: 9.8, t: 0.07 }, { x: 1.30, y: 0.98, le: 9.35, te: 9.8, t: 0.07 }], { nc: 6, line: 'none' }); J.tube('body', [0.06, 1.12, 10.65], [0.32, 1.12, 10.65], 0.09, 0.07, M.metal, 12);
  // skids
  const y = -1.66, S = [[0.98, y + 0.36, 1.95], [1.02, y + 0.10, 2.2], [1.05, y, 2.55], [1.05, y, 6.25]]; for (let i = 0; i < 3; i++) J.tube('body', S[i], S[i + 1], 0.052, 0.052, M.metal, 9); for (const s of [3.0, 5.1]) { J.tube('body', [0.42, -0.70, s], [0.86, -1.12, s], 0.055, 0.05, M.paint, 9); J.tube('body', [0.86, -1.12, s], [1.05, y, s], 0.05, 0.045, M.paint, 9); }
  // the nose: a turning ball with two eyes, and whiskers
  J.ball('body', [0, -0.40, 0.16], 0.20, M.black, { n: 14 }); J.ball('body', [0.09, -0.37, -0.005], 0.062, M.visor, { n: 10 }); if (J.fine) { for (const a of [0.10, -0.02]) J.tube('body', [0.30, -0.34 + a, 0.72], [0.62, -0.30 + a * 2.4, 0.42], 0.009, 0.004, M.bare, 5); J.box('body', [0.5, 0.95, 5.35], 0.18, 0.10, 0.42, M.paint); J.tube('body', [0, 0.72, 7.4], [0, 1.08, 7.52], 0.012, 0.008, M.black, 6); J.tube('body', [0, -0.72, 4.9], [0, -0.95, 5.0], 0.014, 0.01, M.black, 6); }
  J.gun(0.17); Object.assign(J.info, { msl: [[2.50, -0.12, 4.5]], pods: [1.32, 2.02], hang: -0.30, tips: [], vap: [], gun: [0, -1.02, 1.05], marks: { wing: [30, 4.6], fin: [10.95, 1.32, 0.52], num: [7.35, 0.42, 0.26] }, finTip: 1.62, tall: 4.4 }); return J;
};
/* Saluki: long and slim, wheels, a needle of a nose, and ears that hang down over its engines. */
D.saluki = k => {
  const J = new Heli('saluki', 6.0, 8.9, k), B = J.body('body', [
    [0, 0.02, 0.02, 0.02, -0.54, 1.8, 2], [0.35, 0.15, 0.12, 0.15, -0.54, 1.8, 2.2], [1.2, 0.33, 0.25, 0.33, -0.46, 1.8, 2.6], [2.2, 0.47, 0.42, 0.52, -0.34, 1.9, 3], [3.3, 0.58, 0.68, 0.66, -0.22, 1.9, 3.2], [4.5, 0.66, 0.94, 0.80, -0.09, 2, 3.2], [5.8, 0.74, 1.02, 0.92, 0, 2.4, 3.2], [7.0, 0.73, 0.98, 0.86, 0.06, 2.5, 3],
    [8.1, 0.58, 0.80, 0.56, 0.22, 2.3, 2.6], [8.9, 0.40, 0.55, 0.38, 0.42, 2.1, 2.3], [10.3, 0.26, 0.34, 0.27, 0.58, 1.9, 2], [12.4, 0.19, 0.25, 0.20, 0.72, 1.9, 2], [13.9, 0.11, 0.15, 0.13, 0.86, 2, 2], [14.5, 0.03, 0.04, 0.04, 0.92, 2, 2]],
    { at: [8.9], cut: { s0: 1.95, s1: 5.2, a: 58 }, around: 42, step: 0.28, crease: 30, m: (i, j, a) => a[2] < 0.3 ? M.radome : M.paint });
  J.cockpit({ f: B.f, s0: 1.95, s1: 5.2, a: 58, eye: [0.96, 4.12], bow: [3.35, 4.62], sq: 2.3, top: [[1.95, 0.06], [2.3, 0.34], [2.75, 0.62], [3.15, 0.76], [3.45, 0.90], [3.9, 1.19], [4.25, 1.27], [4.7, 1.2], [5.2, 1.0]] }); J.crew(0.46, 2.86);
  J.mast(5.8, 1.12, 0.36, 3.6); J.engine(0.98, 0.82, 5.1, 7.9, 0.32, 0.35, 0.40);
  // ears that hang: long flaps down the side of each engine
  J.wing('body', [{ x: 1.26, y: 1.16, le: 5.45, te: 6.35, t: 0.10 }, { x: 1.40, y: 0.72, le: 5.38, te: 6.55, t: 0.09 }, { x: 1.42, y: 0.26, le: 5.62, te: 6.35, t: 0.08 }], { nc: 7, line: 'none' });
  J.wing('body', [{ x: 0.62, y: 0.02, le: 5.05, te: 6.75, t: 0.13 }, { x: 3.02, y: -0.26, le: 5.65, te: 6.65, t: 0.12 }], { nc: 11, per: 6, zone: 1, tip: true }); J.wing('body', [{ x: 3.0, y: -0.05, le: 5.7, te: 6.6, t: 0.10 }, { x: 3.1, y: -0.62, le: 5.85, te: 6.6, t: 0.08 }], { nc: 7, zone: 1, line: 'none' }); J.pylon(1.50, -0.08, 5.35, 6.45, 0.22); J.pylon(2.36, -0.18, 5.55, 6.5, 0.20); J.lamp(3.08, -0.1, 6.1);
  J.wing('body', [{ x: 0, y: 0.78, le: 11.9, te: 14.1, t: 0.13 }, { x: 0, y: 2.42, le: 13.4, te: 14.55, t: 0.10 }], { half: true, nc: 10, line: 'side' }); J.wing('body', [{ x: 0, y: 0.80, le: 12.7, te: 14.0, t: 0.10 }, { x: 0, y: 0.0, le: 13.5, te: 14.2, t: 0.08 }], { half: true, nc: 7, line: 'side' }); J.wing('body', [{ x: 0.10, y: 0.72, le: 11.3, te: 12.2, t: 0.11 }, { x: 1.72, y: 0.72, le: 11.65, te: 12.2, t: 0.10 }], { nc: 8, line: 'none' }); J.tube('body', [0.08, 1.42, 13.6], [0.38, 1.42, 13.6], 0.11, 0.085, M.metal, 12);
  J.wheel(1.36, -1.70, 4.55, 0.35, 0.22, [0.55, -0.72, 4.75]); J.tube('body', [0.60, -0.2, 5.3], [1.18, -1.52, 4.6], 0.045, 0.04, M.metal, 8); J.wheel(0.10, -1.83, 9.2, 0.22, 0.18, [0.02, 0.1, 8.7]);
  J.tube('body', [0, -0.54, 0.05], [0, -0.52, -0.95], 0.022, 0.010, M.bare, 8); J.ball('body', [0, -0.80, 0.62], 0.21, M.black, { n: 14 }); J.ball('body', [0, -0.80, 0.44], 0.085, M.visor, { n: 10 }); J.ball('body', [0, 0.52 - 0.9, 0.62], 0.10, M.black, { n: 10 });
  if (J.fine) { J.box('body', [0.42, 1.10, 7.2], 0.24, 0.12, 0.6, M.paint); J.tube('body', [0, 0.95, 9.4], [0, 1.4, 9.55], 0.012, 0.008, M.black, 6); for (let i = 0; i < 6; i++) J.box('body', [0.30, 0.86 + i * 0.012, 10.2 + i * 0.24], 0.05, 0.05, 0.10, M.metal); }
  J.gun(0.20); Object.assign(J.info, { msl: [[3.22, -0.36, 6.1]], pods: [1.50, 2.36], hang: -0.44, tips: [], vap: [], gun: [0, -1.28, 1.3], marks: { wing: [30, 6], fin: [13.45, 1.62, 0.66], num: [9.6, 0.52, 0.30] }, finTip: 2.0, tall: 5.2 }); return J;
};

const want = process.argv.slice(2), PF = path.join(SRC, 'heli-parts.js'), LF = path.join(SRC, 'heli-lines.js'), old = (f, n) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(new RegExp(`^[\\s\\S]*?Object\\.assign\\(${n}, `), '').replace(/\);\s*$/, '')); } catch (e) { return {}; } }, spots = old(PF, 'JET_PARTS'), lines = old(LF, 'JET_LINES');
for (const n of Object.keys(D).filter(n => !want.length || want.includes(n))) {
  const t = Date.now(), L = [1, 0.42, 0.2].map((k, i) => { const J = D[n](k); return { J, parts: finish(J, { rays: [72, 32, 16][i], reach: 2.4 }) }; }), J = L[0].J, cg = J.cg, mv = p => [p[0], p[1], +(p[2] - cg).toFixed(3)], I = J.info; for (const k of ['msl', 'tips', 'vap']) I[k] = I[k].map(mv); I.gun = mv(I.gun); for (const k of ['wing', 'fin', 'num']) { const m = I.marks[k], i = k === 'wing' ? 1 : 0; m[i] = +(m[i] - cg).toFixed(2); } I.spans = J.spans; I.boom = +(J.boom - cg).toFixed(2);
  const b = pack(L.map(l => l.parts), I); fs.writeFileSync(path.join(OUT, n + '.heli'), b);
  { const V = Object.values(L[0].parts).flatMap(q => q.V).filter(v => v.p[0] > -0.01 && [0, 1, 2, 17].includes(v.m)), S = spots[n] = []; for (const [z, many] of [[0, 44], [1, 16], [9, 26]]) { const A = V.filter(v => v.z === z); if (!A.length) continue; const D = A.map(() => 1e9); let i = A.reduce((b, v, k) => v.p[0] > A[b].p[0] ? k : b, 0); for (let k = 0; k < many; k++) { const v = A[i]; S.push([...v.p.map(c => +c.toFixed(2)), v.z, Math.round(v.u * 100)]); let far = 0; A.forEach((q, j) => { const d = (q.p[0] - v.p[0]) ** 2 + (q.p[1] - v.p[1]) ** 2 + (q.p[2] - v.p[2]) ** 2; if (d < D[j]) D[j] = d; if (D[j] > D[far]) far = j; }); if (D[far] < 0.01) break; i = far; } } }
  lines[n] = Object.fromEntries(Object.entries(J.lines).map(([k, v]) => [k, v.map(l => l.map(q => +q.toFixed(2)))])); console.log(`${n}: ${L.map(l => Object.values(l.parts).reduce((a, p) => a + p.I.length / 3, 0) * 2).join(' / ')} triangles, ${(b.length / 1024).toFixed(0)} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
fs.writeFileSync(PF, "/* Made by tools/make-helis.mjs: like jet-parts.js, for the helicopters. 0 body, 1 stub wing, 9 everything from the tail boom back. */\n'use strict';\nObject.assign(JET_PARTS, " + JSON.stringify(spots) + ');\n');
fs.writeFileSync(LF, "/* Made by tools/make-helis.mjs: like jet-lines.js, for the helicopters. */\n'use strict';\nObject.assign(JET_LINES, " + JSON.stringify(lines) + ');\n');
