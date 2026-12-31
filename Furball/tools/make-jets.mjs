// Makes the jets: node make-jets.mjs [name ...]   ->  src/models/<name>.jet (three levels of detail), src/jet-lines.js (their panel lines)
// and src/jet-parts.js (points spread over each part, for working out what a shell hit).
// All of them are original designs. The kit is in jetkit.mjs; every number below is metres (s = back from the nose, x = right, y = up).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Jet, M, finish, pack, ss } from './jetkit.mjs';
import { Fit } from './fittings.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '..', 'src', 'models'); fs.mkdirSync(OUT, { recursive: true });
const D = {};

// things most of them have
const rail = (J, x, y, s0, s1) => J.zone(1, 0, 0, () => { J.tube('body', [x, y, s0], [x, y, s1], 0.055, 0.055, M.paint, 8); });
const pylon = (J, x, y, s0, s1, h = 0.34) => J.zone(1, 0, 0, () => J.wing('body', [{ x, y, le: s0, te: s1, t: 0.05 }, { x, y: y - h, le: s0 + 0.25, te: s1 - 0.1, t: 0.05 }], { nc: 6, tip: true, round: false, line: 'none', m: M.paint }));
const probe = (J, y, s0, l = 0.9) => { J.tube('body', [0, y, s0 - l], [0, y, s0 + 0.05], 0.012, 0.028, M.bare, 8); };
const strip = (J, x, y, s, l, h, tilt = 0) => J.k >= 0.6 && J.quad('body', [x, y, s], [x + tilt * h, y - h, s], [x + tilt * h, y - h, s + l], [x, y, s + l], M.strip, 10);
const lamp = (J, x, y, s) => J.zone(1, 0, 0, () => J.ball('body', [x, y, s], 0.05, M.lightR, { n: 6, sz: 2 }));
// the foot of a fin: from its lower edge (q, as in J.wing) down to (x, y) inside the body, because the body gets thinner towards the back. It goes with the fin when that is shot off
const foot = (J, zone, q, x, y) => { J.extra = true; J.zone(zone, 0, 0, () => J.wing('body', [{ ...q, x, y, le: q.le + 0.15, te: q.te }, { ...q, y: q.y + 0.01 }], { half: q.x === 0, nc: 12, line: 'none', tip: false })); J.extra = false; };
const blade = (J, y, s, h = 0.22, up = 1) => J.k >= 0.6 && J.wing('body', [{ x: 0, y, le: s, te: s + 0.42, t: 0.09 }, { x: 0, y: y + h * up, le: s + 0.2, te: s + 0.44, t: 0.08 }], { nc: 5, half: true, line: 'none', round: false });

/* Ocelot: small, one engine, a chin intake, canards ahead of a cropped delta, one tall fin. */
D.ocelot = k => {
  const J = new Jet('ocelot', 14.8, 8.5, k);
  const B = J.body('body', [
    [0, 0.012, 0.012, 0.012, -0.20, 2, 2], [0.5, 0.135, 0.13, 0.13, -0.18, 2, 2], [1.4, 0.31, 0.295, 0.30, -0.14, 2, 2], [2.3, 0.445, 0.42, 0.42, -0.10, 2, 2.05], [3.3, 0.55, 0.54, 0.50, -0.06, 2, 2.2], [4.3, 0.63, 0.66, 0.56, -0.02, 2.05, 2.4],
    [5.1, 0.70, 0.83, 0.62, 0, 2.05, 2.5], [5.75, 0.76, 0.955, 0.67, 0, 2, 2.6], [6.8, 0.84, 0.965, 0.72, 0, 2, 2.7], [8.2, 0.90, 0.90, 0.74, 0.01, 2.1, 2.7], [10, 0.88, 0.80, 0.72, 0.02, 2.15, 2.5], [11.8, 0.77, 0.69, 0.67, 0.01, 2.1, 2.2], [13.2, 0.63, 0.60, 0.60, 0, 2, 2], [13.7, 0.585, 0.565, 0.565, 0, 2, 2]],
    { m: (i, j, a) => a[2] < 2.05 ? M.radome : M.paint, at: [2.06], cut: { s0: 3.3, s1: 5.7, a: 54 }, around: 44, step: 0.3 });
  J.cockpit({ f: B.f, s0: 3.3, s1: 5.7, a: 54, eye: [0.86, 4.55], bow: [5.16], top: [[3.3, 0.40], [3.55, 0.63], [3.95, 0.90], [4.4, 1.085], [4.85, 1.135], [5.3, 1.07], [5.7, 0.97]] });
  J.intake('body', [[5.3, 0.60, 0.20, 0.31, -0.87, 3.4, 2.5], [5.9, 0.655, 0.30, 0.33, -0.80, 3.2, 2.5], [6.8, 0.72, 0.42, 0.36, -0.72, 3, 2.5], [8.4, 0.77, 0.42, 0.34, -0.64, 2.8, 2.5], [10.6, 0.70, 0.36, 0.28, -0.55, 2.5, 2.4], [13.0, 0.42, 0.2, 0.16, -0.42, 2.2, 2.2]], { lean: -0.55, depth: 2.6 });
  J.wing('body', [{ x: 0.45, y: 0.02, le: 4.85, te: 8.2, t: 0.022 }, { x: 0.98, y: -0.05, le: 6.75, te: 8.2, t: 0.03 }], { nc: 8, tip: false });
  J.wing('body', [{ x: 0.72, y: -0.05, le: 6.35, te: 12.15, t: 0.044 }, { x: 4.98, y: -0.20, le: 10.55, te: 12.3, t: 0.036 }], { nc: 15, per: 6, flaps: [{ from: 0.07, to: 0.5, h: 0.82, part: 'flapR' }, { from: 0.515, to: 0.94, h: 0.76, part: 'ailR' }], zone: 1, tip: true });
  J.part('canR', [0.6, 0.27, 5.98], [1, 0.03, 0]); J.wing('canR', [{ x: 0.62, y: 0.27, le: 5.25, te: 6.62, t: 0.045 }, { x: 2.12, y: 0.32, le: 6.42, te: 6.98, t: 0.036 }], { zone: 7, nc: 9, per: 5 });
  J.wing('body', [{ x: 0, y: 0.80, le: 8.0, te: 13.3, t: 0.028 }, { x: 0, y: 1.16, le: 9.7, te: 13.45, t: 0.04 }, { x: 0, y: 3.22, le: 12.2, te: 13.95, t: 0.036 }], { half: true, nc: 12, line: 'side', flaps: [{ from: 0.2, to: 0.86, h: 0.72, part: 'rudC' }], zone: 9 });
  foot(J, 9, { x: 0, y: 0.80, le: 8.0, te: 13.3, t: 0.028 }, 0, 0.45);
  J.wing('body', [{ x: 0.46, y: -0.42, le: 10.8, te: 12.7, t: 0.04 }, { x: 0.86, y: -1.02, le: 11.7, te: 12.85, t: 0.03 }], { nc: 6, line: 'none' });
  J.nozzle('body', { s: 13.66, r0: 0.575, r1: 0.44, len: 1.05 }); rail(J, 5.03, -0.2, 10.15, 12.5); lamp(J, 5.05, -0.13, 10.9); pylon(J, 2.5, -0.17, 9.0, 10.9); probe(J, -0.2, 0.05, 0.85); blade(J, 0.93, 6.6); blade(J, -1.12, 7.4, 0.16, -1);
  strip(J, 0.512, 0.08, 2.75, 0.75, 0.07, 0.12); strip(J, 0.052, 2.5, 12.1, 0.9, 0.09); if (k >= 0.6) J.ball('body', [0.02, 3.18, 13.85], 0.045, M.white, { n: 5 });
  J.info.msl = [[5.03, -0.36, 11.0], [2.5, -0.66, 9.95]]; J.info.tips = [[5.03, -0.2, 12.2]]; J.info.vap = [[0.9, 0.0, 7.2], [4.4, -0.1, 11.2]]; J.info.gun = [0.62, 0.05, 5.2]; J.info.marks = { wing: [3.0, 10.2], fin: [12.55, 1.98, 0.92], num: [4.35, -0.12, 0.40] }; J.info.finTip = 2.72; 
  const F = new Fit(J, B.f); F.wings(); F.probe(2.35, 100); F.vane(2.75, 78); F.beacon(7.9, 0); F.beacon(9.2, 180); F.scoop(8.9, 24, 0.12, 0.09, 0.6); F.scoop(11.4, 40, 0.11, 0.08, 0.5); F.grille(10.3, 52, 0.22, 0.40); F.flares(11.9, 128); F.muzzle(5.05, 62); F.blade(9.9, 180, 0.17, 0.34); F.blade(3.0, 180, 0.13, 0.26); F.hook(11.9, 13.7, 0.16); return J;
};

const T0 = [0.012, 0.012, 0.012];
/* Caracal: large, two engines, square side intakes, shoulder wing, two upright fins. */
D.caracal = k => {
  const J = new Jet('caracal', 19.2, 11, k), B = J.body('body', [
    [0, ...T0, -0.24, 2, 2], [0.6, 0.17, 0.165, 0.165, -0.21, 2, 2], [1.8, 0.40, 0.38, 0.39, -0.14, 2, 2], [3, 0.56, 0.545, 0.55, -0.08, 2, 2.05], [4.2, 0.67, 0.69, 0.67, -0.03, 2, 2.2], [5.3, 0.74, 0.84, 0.75, 0, 2, 2.4], [6.4, 0.81, 1.04, 0.81, 0.02, 2, 2.6], [7.1, 0.86, 1.13, 0.84, 0.02, 2, 2.7], [8.6, 0.97, 1.06, 0.80, 0.03, 2, 2.7], [11, 1.02, 0.88, 0.70, 0.05, 2.1, 2.6], [14, 0.85, 0.63, 0.60, 0.08, 2.1, 2.4], [16.6, 0.5, 0.42, 0.45, 0.08, 2, 2], [18.2, 0.13, 0.14, 0.14, 0.08, 2, 2]],
    { m: (i, j, a) => a[2] < 2.45 ? M.radome : M.paint, at: [2.46], cut: { s0: 4.05, s1: 7.1, a: 54 }, around: 44, step: 0.34, close: true });
  J.cockpit({ f: B.f, s0: 4.05, s1: 7.1, a: 54, eye: [1.10, 5.62], bow: [4.92, 6.62], top: [[4.05, 0.50], [4.35, 0.78], [4.85, 1.12], [5.4, 1.345], [5.95, 1.395], [6.5, 1.31], [7.1, 1.15]] });
  J.intake('body', [[6.3, 0.46, 0.60, 0.62, -0.10, 7, 7], [7.4, 0.50, 0.66, 0.64, -0.08, 6, 6], [9.4, 0.58, 0.68, 0.64, -0.04, 4.4, 4.4], [12, 0.655, 0.66, 0.63, 0, 2.8, 2.8], [14.6, 0.665, 0.655, 0.655, 0.02, 2.1, 2.1], [16.7, 0.61, 0.61, 0.61, 0.02, 2, 2]], { x: 1.26, lean: -0.8, slant: 0.1, depth: 3, around: 30 }); J.nozzle('body', { s: 16.65, x: 1.26, y: 0.02, r0: 0.605, r1: 0.47, len: 1.25 });
  J.body('body', [[12.2, 0.02, 0.03, 0.03, 0.02, 2.4, 2.4], [13.6, 0.24, 0.24, 0.2, 0.02, 2.6, 2.6], [16.8, 0.26, 0.22, 0.2, 0.0, 2.6, 2.6], [18.3, 0.06, 0.06, 0.06, 0, 2, 2]], { x: 2.02, around: 16, step: 0.7, full: true, close: true });
  J.wing('body', [{ x: 0.8, y: 0.47, le: 6.9, te: 11, t: 0.028 }, { x: 1.75, y: 0.45, le: 8.25, te: 11, t: 0.036 }], { nc: 8, tip: false }); J.wing('body', [{ x: 1.6, y: 0.45, le: 7.95, te: 13.7, t: 0.046 }, { x: 6.52, y: 0.27, le: 12.15, te: 14.25, t: 0.036 }], { nc: 15, per: 6, flaps: [{ from: 0.05, to: 0.42, h: 0.80, part: 'flapR' }, { from: 0.45, to: 0.92, h: 0.78, part: 'ailR' }], zone: 1 });
  J.part('elvR', [2.1, 0, 16.9], [1, 0, 0]); J.wing('elvR', [{ x: 2.2, y: 0, le: 15.3, te: 18.2, t: 0.042 }, { x: 4.55, y: -0.05, le: 17.4, te: 19.1, t: 0.034 }], { zone: 3, nc: 9, per: 4 });
  J.wing('body', [{ x: 1.98, y: 0.12, le: 12.9, te: 17.5, t: 0.044 }, { x: 2.1, y: 3.2, le: 16.05, te: 18.1, t: 0.036 }], { nc: 12, line: 'side', flaps: [{ from: 0.2, to: 0.78, h: 0.72, part: 'rudR' }], zone: 5 });
  foot(J, 5, { x: 1.98, y: 0.12, le: 12.9, te: 17.5, t: 0.044 }, 1.98, 0.0);
  pylon(J, 3.0, 0.38, 10.0, 12.6, 0.5); lamp(J, 6.53, 0.3, 12.6); probe(J, -0.24, 0.05, 1.0); blade(J, 1.1, 8.3, 0.26); blade(J, -0.75, 9.4, 0.2, -1); strip(J, 0.655, 0.12, 3.3, 0.9, 0.08, 0.1); strip(J, 2.165, 2.35, 16.0, 0.9, 0.09); if (k >= 0.6) for (const y of [-0.5, -0.62]) J.box('body', [1.26, y, 12.8], 0.5, 0.05, 1.3, M.seal);
  Object.assign(J.info, { msl: [[3.0, -0.28, 11.2], [1.95, -0.62, 9.4], [1.95, -0.62, 13.2]], tips: [[6.52, 0.27, 14.0]], vap: [[1.3, 0.5, 8.6], [5.6, 0.32, 12.6]], gun: [1.7, 0.5, 8.4], marks: { wing: [4.1, 12.2], fin: [15.5, 1.75, 1.15], num: [3.9, -0.12, 0.48] }, finTip: 2.72 }); 
  const F = new Fit(J, B.f); F.wings(); F.probe(2.75, 100); F.vane(3.2, 80); F.probe(3.55, 104, 0.16); F.beacon(10.4, 0); F.beacon(12.0, 180); F.scoop(11.6, 16, 0.14, 0.10, 0.7); F.grille(12.8, 40, 0.26, 0.5, 6); F.blade(12.6, 0, 0.20, 0.42); F.blade(6.0, 180, 0.15, 0.3); F.muzzle(6.6, 66, 0.055); return J;
};
/* Lynx: two engines close together, long curved strakes, leaning fins set well forward. */
D.lynx = k => {
  const J = new Jet('lynx', 17.2, 9.8, k), B = J.body('body', [
    [0, ...T0, -0.22, 2, 2], [0.5, 0.15, 0.145, 0.145, -0.20, 2, 2], [1.6, 0.36, 0.34, 0.35, -0.14, 2, 2], [2.8, 0.52, 0.50, 0.49, -0.08, 2, 2.05], [3.8, 0.61, 0.64, 0.57, -0.04, 2, 2.2], [4.9, 0.68, 0.85, 0.63, 0, 2, 2.4], [5.9, 0.75, 1.03, 0.68, 0, 2, 2.5], [6.5, 0.79, 1.09, 0.70, 0, 2, 2.6], [8, 0.86, 0.98, 0.70, 0, 2, 2.6], [10.5, 0.88, 0.76, 0.62, 0.02, 2.1, 2.5], [13, 0.72, 0.54, 0.52, 0.03, 2.1, 2.3], [15.2, 0.32, 0.26, 0.3, 0.02, 2, 2], [15.9, 0.1, 0.09, 0.1, 0.02, 2, 2]],
    { m: (i, j, a) => a[2] < 2.2 ? M.radome : M.paint, at: [2.21], cut: { s0: 3.65, s1: 6.5, a: 54 }, around: 44, step: 0.32, close: true });
  J.cockpit({ f: B.f, s0: 3.65, s1: 6.5, a: 54, eye: [1.03, 5.12], bow: [4.34], top: [[3.65, 0.47], [3.95, 0.76], [4.4, 1.06], [4.95, 1.285], [5.45, 1.325], [5.95, 1.25], [6.5, 1.09]] });
  J.intake('body', [[7.5, 0.35, 0.40, 0.46, -0.30, 2.6, 3], [8.5, 0.42, 0.46, 0.49, -0.25, 2.5, 2.8], [10.5, 0.53, 0.54, 0.54, -0.13, 2.3, 2.4], [13, 0.56, 0.56, 0.56, -0.02, 2.1, 2.1], [14.9, 0.52, 0.52, 0.52, 0, 2, 2]], { x: 1.0, slant: 0.55, lean: -0.25, depth: 2.4 }); J.nozzle('body', { s: 14.85, x: 1.0, r0: 0.515, r1: 0.41, len: 1.05, n: 32 });
  J.wing('body', [{ x: 0.5, y: 0.24, le: 4.75, te: 10.5, t: 0.012 }, { x: 0.86, y: 0.23, le: 5.55, te: 10.5, t: 0.013 }, { x: 1.18, y: 0.21, le: 6.75, te: 10.5, t: 0.015 }, { x: 1.46, y: 0.18, le: 8.35, te: 10.5, t: 0.022 }], { nc: 8, tip: false, per: 9 });
  J.wing('body', [{ x: 1.3, y: 0.15, le: 8.35, te: 12.7, t: 0.052 }, { x: 6.05, y: 0.05, le: 10.8, te: 12.85, t: 0.042 }], { nc: 15, per: 6, flaps: [{ from: 0.05, to: 0.49, h: 0.76, part: 'flapR' }, { from: 0.51, to: 0.95, h: 0.76, part: 'ailR' }], zone: 1 }); rail(J, 6.12, 0.05, 10.4, 13.0);
  J.part('elvR', [1.5, -0.05, 15.3], [1, 0, 0]); J.wing('elvR', [{ x: 1.56, y: -0.05, le: 14.0, te: 16.5, t: 0.042 }, { x: 3.72, y: -0.13, le: 15.9, te: 17.2, t: 0.034 }], { zone: 3, nc: 9, per: 4 });
  J.wing('body', [{ x: 1.12, y: 0.36, le: 10.9, te: 14.4, t: 0.045 }, { x: 2.1, y: 2.68, le: 13.15, te: 14.95, t: 0.036 }], { nc: 12, line: 'side', flaps: [{ from: 0.18, to: 0.80, h: 0.72, part: 'rudR' }], zone: 5 });
  pylon(J, 2.55, 0.06, 9.9, 11.8, 0.42); pylon(J, 4.0, 0.03, 10.6, 12.2, 0.38); lamp(J, 6.13, 0.13, 11.2); probe(J, -0.22, 0.05, 0.6); blade(J, 1.06, 7.6, 0.24); strip(J, 0.6, 0.1, 3.0, 0.8, 0.075, 0.1); strip(J, 1.98, 2.25, 13.1, 0.8, 0.09, -0.42);
  Object.assign(J.info, { msl: [[6.12, -0.11, 11.6], [4.0, -0.5, 11.4], [2.55, -0.52, 10.8]], tips: [[6.12, 0.05, 12.8]], vap: [[0.95, 0.3, 6.6], [1.4, 0.25, 8.6], [5.4, 0.1, 11.0]], gun: [0.1, 0.42, 2.3], marks: { wing: [3.7, 10.9], fin: [13.2, 1.55, 1.0], num: [4.1, -0.14, 0.44] }, finTip: 2.28 }); 
  const F = new Fit(J, B.f); F.wings(); F.probe(2.45, 102); F.vane(2.9, 82); F.beacon(9.0, 0); F.beacon(10.2, 180); F.scoop(10.0, 20, 0.12, 0.09, 0.6); F.grille(11.2, 38, 0.22, 0.42); F.blade(10.6, 0, 0.18, 0.36); F.blade(5.2, 180, 0.15, 0.3); F.hook(12.6, 15.9, 0.30); return J;
};
/* Jackal: a needle nose, half-cone intakes and one big delta. No tailplane. */
D.jackal = k => {
  const J = new Jet('jackal', 15, 9.2, k), B = J.body('body', [
    [0, 0.01, 0.01, 0.01, -0.14, 2, 2], [0.5, 0.105, 0.10, 0.10, -0.125, 2, 2], [1.6, 0.27, 0.255, 0.26, -0.09, 2, 2], [2.8, 0.41, 0.40, 0.39, -0.05, 2, 2], [3.7, 0.49, 0.53, 0.46, -0.02, 2, 2.1], [4.7, 0.56, 0.71, 0.52, 0, 2, 2.2], [5.6, 0.62, 0.89, 0.57, 0, 1.95, 2.3], [6.8, 0.69, 0.90, 0.62, 0, 1.95, 2.3], [8.5, 0.75, 0.82, 0.66, 0, 2, 2.3], [10.5, 0.77, 0.75, 0.68, 0, 2, 2.2], [12.5, 0.69, 0.66, 0.64, 0, 2, 2], [14.05, 0.575, 0.56, 0.56, 0, 2, 2]],
    { m: (i, j, a) => a[2] < 2.3 ? M.radome : M.paint, at: [2.31], cut: { s0: 3.4, s1: 5.6, a: 51 }, around: 42, step: 0.32 });
  J.cockpit({ f: B.f, s0: 3.4, s1: 5.6, a: 51, eye: [0.82, 4.5], bow: [3.98], top: [[3.4, 0.42], [3.68, 0.64], [4.05, 0.87], [4.5, 1.045], [4.9, 1.075], [5.25, 1.0], [5.6, 0.89]] });
  J.intake('body', [[5.7, 0.26, 0.42, 0.44, -0.05, 2.2, 2.2], [6.7, 0.32, 0.47, 0.49, -0.04, 2.3, 2.3], [8.5, 0.35, 0.5, 0.52, -0.02, 2.3, 2.3], [10.8, 0.28, 0.48, 0.5, 0, 2.2, 2.2], [12.4, 0.08, 0.36, 0.38, 0, 2, 2], [13.5, 0.01, 0.10, 0.10, 0, 2, 2]], { x: 0.76, slant: 0.35, depth: 1.8, around: 24 }); J.tube('body', [0.66, -0.05, 5.0], [0.70, -0.05, 5.95], 0.015, 0.19, M.metal, 16);
  J.wing('body', [{ x: 0.6, y: -0.30, le: 6.05, te: 13.2, t: 0.036 }, { x: 4.42, y: -0.40, le: 12.35, te: 13.35, t: 0.036 }], { nc: 16, per: 7, flaps: [{ from: 0.07, to: 0.5, h: 0.875, part: 'flapR' }, { from: 0.52, to: 0.95, h: 0.80, part: 'ailR' }], zone: 1 });
  J.wing('body', [{ x: 0, y: 0.74, le: 7.9, te: 13.6, t: 0.026 }, { x: 0, y: 1.1, le: 9.5, te: 13.7, t: 0.034 }, { x: 0, y: 3.1, le: 12.7, te: 14.45, t: 0.032 }], { half: true, nc: 12, line: 'side', flaps: [{ from: 0.18, to: 0.86, h: 0.74, part: 'rudC' }], zone: 9 });
  foot(J, 9, { x: 0, y: 0.74, le: 7.9, te: 13.6, t: 0.026 }, 0, 0.45);
  J.nozzle('body', { s: 14.02, r0: 0.565, r1: 0.44, len: 0.9 }); pylon(J, 1.75, -0.34, 9.3, 11.4, 0.34); pylon(J, 3.0, -0.37, 11.1, 12.7, 0.3); lamp(J, 4.43, -0.38, 12.7); probe(J, -0.14, 0.04, 1.25); blade(J, 0.86, 6.7, 0.2); strip(J, 0.47, 0.08, 2.75, 0.6, 0.065, 0.12); strip(J, 0.05, 2.4, 12.55, 0.85, 0.085);
  Object.assign(J.info, { msl: [[3.0, -0.85, 11.9], [1.75, -0.86, 10.3]], tips: [[4.42, -0.4, 13.2]], vap: [[0.9, -0.28, 6.9], [3.9, -0.38, 11.7]], gun: [0.45, -0.45, 6], marks: { wing: [2.5, 11.4], fin: [12.6, 1.85, 0.95], num: [4.3, -0.12, 0.36] }, finTip: 2.62 }); 
  const F = new Fit(J, B.f); F.wings(); F.probe(2.55, 98, 0.16); F.vane(2.95, 80); F.beacon(7.1, 0); F.beacon(8.6, 180); F.scoop(8.6, 34, 0.11, 0.08, 0.55); F.scoop(11.2, 30, 0.11, 0.08, 0.5); F.grille(9.8, 44, 0.20, 0.40); F.flares(11.6, 140); F.blade(9.5, 180, 0.18, 0.34); F.blade(4.4, 180, 0.12, 0.24); return J;
};
/* Mastiff: huge, drooping nose, canards, engines slung wide in their own pods, a long tail sting. */
D.mastiff = k => {
  const J = new Jet('mastiff', 21, 12.3, k), B = J.body('body', [
    [0, 0.015, 0.015, 0.015, -0.66, 2, 2], [0.7, 0.215, 0.205, 0.205, -0.60, 2, 2], [2, 0.49, 0.465, 0.465, -0.45, 2, 2], [3.4, 0.68, 0.67, 0.64, -0.25, 2, 2.1], [4.6, 0.76, 0.86, 0.72, -0.08, 2, 2.2], [5.9, 0.82, 1.10, 0.72, 0.05, 1.95, 2.3], [7.3, 0.92, 1.30, 0.66, 0.12, 1.9, 2.4], [8.8, 1.08, 1.22, 0.56, 0.15, 1.85, 2.5], [11, 1.35, 0.96, 0.44, 0.18, 1.9, 2.6], [13.8, 1.3, 0.68, 0.38, 0.2, 1.9, 2.6], [16.5, 0.8, 0.44, 0.34, 0.16, 2, 2.4], [18.8, 0.36, 0.27, 0.26, 0.1, 2, 2], [20.7, 0.17, 0.17, 0.17, 0.08, 2, 2], [21, 0.09, 0.09, 0.09, 0.08, 2, 2]],
    { m: (i, j, a) => a[2] < 2.75 ? M.radome : M.paint, at: [2.76], cut: { s0: 4.45, s1: 7.3, a: 52 }, around: 46, step: 0.36, close: true });
  J.cockpit({ f: B.f, s0: 4.45, s1: 7.3, a: 52, eye: [1.27, 5.95], bow: [5.12], top: [[4.45, 0.60], [4.8, 0.94], [5.3, 1.30], [5.85, 1.53], [6.35, 1.56], [6.8, 1.49], [7.3, 1.42]] });
  J.intake('body', [[9.1, 0.54, 0.40, 0.55, -0.64, 6, 6], [10.4, 0.60, 0.50, 0.56, -0.54, 5, 5], [13, 0.665, 0.62, 0.60, -0.30, 2.8, 2.8], [16, 0.68, 0.655, 0.655, -0.10, 2.1, 2.1], [17.7, 0.63, 0.62, 0.62, -0.05, 2, 2]], { x: 1.42, lean: -0.75, slant: 0.05, depth: 3, around: 30 }); J.part('nozR', [1.42, -0.05, 17.8], [1, 0, 0]); J.nozzle('nozR', { s: 17.65, x: 1.42, y: -0.05, r0: 0.62, r1: 0.48, len: 1.35 });
  J.body('body', [[13.4, 0.02, 0.03, 0.03, 0.08, 2.4, 2.4], [15, 0.24, 0.24, 0.2, 0.04, 2.6, 2.6], [18, 0.24, 0.2, 0.18, 0.0, 2.6, 2.6], [19.2, 0.05, 0.05, 0.05, 0, 2, 2]], { x: 2.24, around: 16, step: 0.8, full: true, close: true });
  J.wing('body', [{ x: 0.72, y: 0.34, le: 6.0, te: 12.4, t: 0.018 }, { x: 1.2, y: 0.28, le: 7.2, te: 12.4, t: 0.02 }, { x: 1.75, y: 0.18, le: 9.3, te: 12.4, t: 0.03 }], { nc: 8, tip: false, per: 8 }); J.wing('body', [{ x: 1.5, y: 0.16, le: 8.7, te: 15.0, t: 0.046 }, { x: 7.0, y: 0.0, le: 13.4, te: 15.55, t: 0.036 }], { nc: 15, per: 5.5, flaps: [{ from: 0.06, to: 0.45, h: 0.80, part: 'flapR' }, { from: 0.48, to: 0.93, h: 0.77, part: 'ailR' }], zone: 1 }); rail(J, 7.08, 0, 13.0, 15.8);
  J.part('canR', [1.0, 0.36, 7.75], [1, 0.03, 0]); J.wing('canR', [{ x: 1.02, y: 0.36, le: 7.0, te: 8.6, t: 0.045 }, { x: 3.0, y: 0.44, le: 8.35, te: 9.15, t: 0.036 }], { zone: 7, nc: 9, per: 4 }); J.part('elvR', [2.3, 0, 17.6], [1, 0, 0]); J.wing('elvR', [{ x: 2.42, y: 0, le: 16.0, te: 19.0, t: 0.042 }, { x: 4.95, y: -0.04, le: 18.1, te: 19.8, t: 0.034 }], { zone: 3, nc: 9, per: 4 });
  J.wing('body', [{ x: 2.2, y: 0.16, le: 13.6, te: 18.3, t: 0.044 }, { x: 2.34, y: 3.42, le: 16.8, te: 18.95, t: 0.036 }], { nc: 12, line: 'side', flaps: [{ from: 0.2, to: 0.78, h: 0.72, part: 'rudR' }], zone: 5 }); J.wing('body', [{ x: 2.2, y: -0.1, le: 15.6, te: 17.8, t: 0.04 }, { x: 2.42, y: -1.0, le: 16.7, te: 17.9, t: 0.034 }], { nc: 6, line: 'none' });
  foot(J, 5, { x: 2.2, y: 0.16, le: 13.6, te: 18.3, t: 0.044 }, 2.2, 0.0);
  pylon(J, 3.2, 0.1, 11.2, 13.9, 0.46); pylon(J, 4.9, 0.05, 12.4, 14.6, 0.4); lamp(J, 7.1, 0.08, 13.8); probe(J, -0.66, 0.06, 1.1); blade(J, 1.34, 8.9, 0.26); strip(J, 0.7, 0.05, 3.7, 0.9, 0.085, 0.1); strip(J, 2.36, 2.6, 16.85, 0.9, 0.09); J.ball('body', [0, 0.72, 4.36], 0.12, M.visor, { n: 12 });
  Object.assign(J.info, { msl: [[7.08, -0.17, 14.3], [4.9, -0.5, 13.4], [3.2, -0.52, 12.4], [0.55, -0.55, 12.2]], tips: [[7.05, 0, 15.5]], vap: [[1.1, 0.4, 7.6], [1.7, 0.3, 9.8], [6.2, 0.05, 13.4]], gun: [1.3, 0.4, 8], marks: { wing: [4.4, 13.4], fin: [16.3, 1.9, 1.2], num: [4.3, -0.14, 0.5] }, finTip: 2.92, tall: 5.6 }); 
  const F = new Fit(J, B.f); F.wings(); F.probe(3.05, 100); F.probe(3.35, 112, 0.16); F.vane(3.6, 82); F.beacon(10.6, 0); F.beacon(12.4, 180); F.scoop(11.6, 14, 0.16, 0.11, 0.8); F.scoop(12.9, 24, 0.13, 0.09, 0.6); F.grille(14.2, 30, 0.28, 0.5, 6); F.blade(13.6, 0, 0.22, 0.44); F.blade(6.4, 180, 0.16, 0.32); F.muzzle(7.1, 64, 0.06); return J;
};
/* Margay: sharp-edged stealth shape, diamond wing, two leaning tails, flat jet pipes. */
D.margay = k => {
  const J = new Jet('margay', 17.6, 9.9, k), B = J.body('body', [
    [0, 0.012, 0.01, 0.01, -0.10, 1.3, 1.4], [0.8, 0.27, 0.165, 0.15, -0.09, 1.3, 1.4], [2.2, 0.58, 0.36, 0.30, -0.05, 1.35, 1.5], [3.5, 0.79, 0.54, 0.41, 0, 1.42, 1.6], [4.8, 0.95, 0.74, 0.49, 0.02, 1.5, 1.8], [6.2, 1.16, 0.88, 0.54, 0.02, 1.5, 2], [8, 1.72, 0.85, 0.55, 0, 1.5, 2.4], [10, 2.15, 0.76, 0.52, 0, 1.6, 2.6], [12.5, 2.2, 0.63, 0.46, 0, 1.7, 2.6], [14.8, 1.92, 0.44, 0.37, 0, 1.9, 2.6], [16, 1.62, 0.30, 0.27, 0, 2.3, 2.8]],
    { m: (i, j, a) => a[2] < 2.0 ? M.radome : M.paint, at: [2.01], cut: { s0: 3.3, s1: 6.2, a: 41 }, around: 48, step: 0.34, crease: 32, close: true });
  J.cockpit({ f: B.f, s0: 3.3, s1: 6.2, a: 41, eye: [0.85, 4.66], bow: [5.62], sq: 2.05, top: [[3.3, 0.40], [3.6, 0.64], [4.05, 0.90], [4.6, 1.11], [5.05, 1.14], [5.6, 1.05], [6.2, 0.90]] });
  J.intake('body', [[6.7, 0.42, 0.27, 0.33, -0.36, 5, 5], [8, 0.50, 0.32, 0.32, -0.30, 5, 5], [10.4, 0.62, 0.36, 0.30, -0.22, 4, 4], [13, 0.56, 0.24, 0.2, -0.14, 3, 3]], { x: 1.42, slant: 1.05, lean: 0.5, depth: 2.2 }); J.slot('body', { s: 15.7, x: 0.78, y: 0.0, w: 0.62, h: 0.30, len: 1.25 });
  J.wing('body', [{ x: 1.15, y: -0.02, le: 6.75, te: 14.2, t: 0.034 }, { x: 6.12, y: -0.08, le: 11.75, te: 12.55, t: 0.036 }], { nc: 16, per: 6, flaps: [{ from: 0.2, to: 0.55, h: 0.84, part: 'flapR' }, { from: 0.57, to: 0.93, h: 0.80, part: 'ailR' }], zone: 1 });
  J.part('elvR', [1.5, 0.28, 15.2], [0.76, 0.65, 0]); J.wing('elvR', [{ x: 1.42, y: 0.22, le: 12.9, te: 16.5, t: 0.04 }, { x: 3.4, y: 1.92, le: 15.75, te: 17.2, t: 0.034 }], { zone: 3, nc: 11, per: 5, line: 'side' });
  lamp(J, 6.13, -0.06, 12.1); strip(J, 0.70, 0.13, 2.9, 0.8, 0.06, 0.35);
  Object.assign(J.info, { msl: [[0.42, -0.42, 9.2], [0.95, -0.40, 9.8], [0.42, -0.42, 11.6]], bay: 1, tips: [[6.12, -0.08, 12.4]], vap: [[1.0, 0.0, 6.9], [2.4, 0, 8.4], [5.3, -0.05, 11.3]], gun: [0.9, 0.35, 7.4], marks: { wing: [3.6, 10.7], fin: [15.4, 1.1, 0.8], num: [4.2, 0.02, 0.32] }, finTip: 1.66, tall: 4.4 }); 
  const F = new Fit(J, B.f); F.wings({ hinges: false, ears: false }); F.beacon(8.6, 0); F.beacon(9.4, 180); F.grille(9.4, 38, 0.30, 0.55, 7); F.grille(10.6, 30, 0.24, 0.45, 6); F.vane(2.4, 84); F.flares(12.6, 46, 0.18, 0.32); return J;
};
/* Smilodon: wings swept forwards, canards, two leaning fins and a coilgun slung under the nose like a sabre tooth. */
D.smilodon = k => {
  const J = new Jet('smilodon', 17, 9.6, k), B = J.body('body', [
    [0, ...T0, -0.14, 1.6, 1.6], [0.6, 0.165, 0.14, 0.13, -0.12, 1.6, 1.7], [1.8, 0.39, 0.34, 0.31, -0.08, 1.7, 1.8], [3.2, 0.58, 0.53, 0.44, -0.02, 1.8, 2], [4.5, 0.69, 0.76, 0.53, 0, 1.9, 2.2], [5.95, 0.79, 0.99, 0.6, 0, 1.9, 2.4], [7.5, 0.93, 0.96, 0.62, 0, 1.9, 2.6], [10, 1.0, 0.84, 0.6, 0, 2, 2.6], [12.5, 0.93, 0.72, 0.6, 0, 2, 2.4], [14.6, 0.76, 0.65, 0.62, 0, 2, 2.1], [15.45, 0.67, 0.64, 0.63, 0, 2, 2]],
    { m: (i, j, a) => a[2] < 1.95 ? M.radome : M.paint, at: [1.96], cut: { s0: 3.25, s1: 5.95, a: 51 }, around: 44, step: 0.32, crease: 34 });
  J.cockpit({ f: B.f, s0: 3.25, s1: 5.95, a: 51, eye: [0.90, 4.62], bow: [5.36], top: [[3.25, 0.42], [3.55, 0.67], [4.0, 0.95], [4.55, 1.155], [5.0, 1.185], [5.5, 1.10], [5.95, 0.99]] });
  J.intake('body', [[6.0, 0.33, 0.40, 0.42, -0.10, 3.4, 3.4], [7.2, 0.40, 0.47, 0.46, -0.07, 3, 3], [9.5, 0.42, 0.52, 0.5, -0.02, 2.6, 2.6], [12, 0.28, 0.46, 0.45, 0, 2.3, 2.3], [13.6, 0.08, 0.3, 0.3, 0, 2, 2], [14.7, 0.01, 0.08, 0.08, 0, 2, 2]], { x: 1.02, slant: 0.75, lean: -0.3, depth: 2.2 }); J.part('nozC', [0, 0, 15.5], [1, 0, 0]); J.nozzle('nozC', { s: 15.4, r0: 0.655, r1: 0.5, len: 1.25 });
  J.wing('body', [{ x: 0.85, y: 0.05, le: 7.1, te: 13.8, t: 0.028 }, { x: 1.95, y: 0.05, le: 9.7, te: 13.25, t: 0.045 }, { x: 5.9, y: 0.16, le: 8.35, te: 9.9, t: 0.042 }], { nc: 15, per: 6, flaps: [{ from: 0.26, to: 0.6, h: 0.78, part: 'flapR' }, { from: 0.62, to: 0.94, h: 0.76, part: 'ailR' }], zone: 1 }); rail(J, 5.97, 0.16, 7.9, 10.2);
  J.part('canR', [0.9, 0.26, 6.5], [1, 0.03, 0]); J.wing('canR', [{ x: 0.86, y: 0.26, le: 5.7, te: 7.25, t: 0.045 }, { x: 2.65, y: 0.33, le: 6.95, te: 7.65, t: 0.036 }], { zone: 7, nc: 9, per: 5 }); J.wing('body', [{ x: 0.86, y: 0.5, le: 11.3, te: 15.0, t: 0.045 }, { x: 1.5, y: 2.75, le: 13.95, te: 15.7, t: 0.036 }], { nc: 12, line: 'side', flaps: [{ from: 0.18, to: 0.82, h: 0.72, part: 'rudR' }], zone: 5 }); J.wing('body', [{ x: 0.66, y: -0.02, le: 13.3, te: 16.3, t: 0.04 }, { x: 1.4, y: -0.02, le: 14.6, te: 16.3, t: 0.04 }], { nc: 7 });
  foot(J, 5, { x: 0.86, y: 0.5, le: 11.3, te: 15.0, t: 0.045 }, 0.52, 0.2);
  J.tube('body', [0, -0.70, 1.7], [0, -0.70, 8.2], 0.062, 0.062, M.metal, 12); for (let s = 2.1; s < 6.6; s += 0.42) J.tube('body', [0, -0.70, s], [0, -0.70, s + 0.16], 0.105, 0.105, M.bare, 12); J.body('body', [[4.2, 0.02, 0.02, 0.05, -0.6, 2.4, 2.4], [5.4, 0.2, 0.16, 0.22, -0.62, 2.8, 2.8], [8.4, 0.24, 0.2, 0.24, -0.6, 2.8, 2.8], [10.4, 0.05, 0.05, 0.1, -0.52, 2.4, 2.4]], { around: 18, step: 0.6 });
  lamp(J, 5.98, 0.24, 8.8); blade(J, 0.97, 7.0, 0.22); strip(J, 0.55, 0.1, 2.7, 0.75, 0.07, 0.2); strip(J, 1.42, 2.35, 13.95, 0.8, 0.09, -0.28);
  Object.assign(J.info, { msl: [[5.97, 0.0, 9.0], [2.9, -0.2, 10.9]], tips: [[5.95, 0.16, 9.8]], vap: [[0.95, 0.1, 7.4], [1.9, 0.1, 9.9], [5.2, 0.15, 8.8]], gun: [0, -0.70, 1.6], marks: { wing: [3.8, 9.9], fin: [14.0, 1.75, 0.98], num: [4.2, -0.12, 0.4] }, finTip: 2.36 }); 
  const F = new Fit(J, B.f); F.wings(); F.probe(2.25, 98); F.vane(2.65, 80); F.beacon(8.4, 0); F.beacon(11.4, 180); F.scoop(9.4, 20, 0.12, 0.09, 0.6); F.grille(10.8, 40, 0.24, 0.44); F.flares(12.8, 124); F.blade(10.2, 0, 0.18, 0.36); return J;
};
/* Cerberus: no tail at all, a cranked arrowhead with three red eyes in its nose. */
D.cerberus = k => {
  const J = new Jet('cerberus', 19.4, 11.2, k), B = J.body('body', [
    [0, 0.02, 0.012, 0.012, 0, 1.25, 1.3], [1, 0.38, 0.16, 0.14, 0.01, 1.25, 1.35], [2.6, 0.80, 0.37, 0.29, 0.02, 1.3, 1.45], [4.2, 1.10, 0.58, 0.40, 0.02, 1.35, 1.6], [5.6, 1.38, 0.80, 0.47, 0.02, 1.38, 1.8], [7, 1.7, 0.92, 0.52, 0.02, 1.4, 2], [9.5, 2.2, 0.90, 0.55, 0, 1.45, 2.4], [12.5, 2.45, 0.74, 0.52, 0, 1.6, 2.6], [15.2, 2.12, 0.50, 0.43, 0, 1.8, 2.6], [17, 1.75, 0.30, 0.28, 0, 2.3, 2.8]],
    { m: (i, j, a) => a[2] < 1.5 ? M.radome : M.paint, at: [1.51], cut: { s0: 4.0, s1: 7, a: 36 }, around: 50, step: 0.36, crease: 30, close: true });
  J.cockpit({ f: B.f, s0: 4.0, s1: 7, a: 36, eye: [0.86, 5.4], bow: [6.42], sq: 2.05, top: [[4.0, 0.42], [4.35, 0.67], [4.85, 0.94], [5.4, 1.125], [5.85, 1.145], [6.4, 1.05], [7, 0.94]] });
  J.intake('body', [[7.7, 0.44, 0.22, 0.24, 0.66, 4, 4], [9, 0.52, 0.25, 0.3, 0.58, 4, 4], [11.8, 0.5, 0.2, 0.3, 0.42, 3, 3], [14, 0.26, 0.1, 0.2, 0.3, 2.4, 2.4]], { x: 0.92, slant: 0.8, lean: -0.5, depth: 1.9 }); J.slot('body', { s: 16.7, x: 0.86, y: 0.0, w: 0.68, h: 0.31, len: 1.3, sweep: 0.7 });
  J.wing('body', [{ x: 1.1, y: 0, le: 5.7, te: 16.4, t: 0.026 }, { x: 3.0, y: 0, le: 10.6, te: 15.0, t: 0.036 }, { x: 6.75, y: -0.06, le: 14.0, te: 15.9, t: 0.036 }], { nc: 17, per: 6, flaps: [{ from: 0.36, to: 0.63, h: 0.76, part: 'flapR' }, { from: 0.65, to: 0.95, h: 0.72, part: 'ailR' }], zone: 1 }); J.zone(1, 0, 0, () => J.wing('body', [{ x: 6.72, y: -0.06, le: 14.1, te: 15.9, t: 0.05 }, { x: 7.05, y: 0.62, le: 15.1, te: 16.2, t: 0.045 }], { nc: 8, line: 'none' }));
  for (const [x, y, s] of [[0, 0.115, 0.55], [0.30, 0.105, 1.35]]) J.ball('body', [x, y + 0.02, s], 0.06, M.eye, { n: 8, sz: 2.4, sy: 0.6 }); lamp(J, 6.76, 0.05, 14.7); strip(J, 0.9, 0.12, 3.2, 1.0, 0.06, 0.6);
  Object.assign(J.info, { msl: [[0.5, -0.44, 10.2], [1.1, -0.42, 10.8], [0.5, -0.44, 12.9], [1.1, -0.42, 13.4]], bay: 1, tips: [[6.8, 0, 15.8]], vap: [[1.1, 0.05, 6.2], [2.6, 0.05, 9.6], [6.0, -0.03, 13.4]], gun: [0, -0.3, 1.6], marks: { wing: [3.6, 13.2], fin: [12.6, 0.2, 0], num: [4.9, 0.0, 0.3] }, finTip: 9, tall: 4 }); 
  const F = new Fit(J, B.f); F.wings({ hinges: false, ears: false }); F.beacon(9.4, 0); F.beacon(10.4, 180); F.grille(10.6, 34, 0.32, 0.6, 7); F.grille(12.0, 26, 0.26, 0.5, 6); F.vane(3.0, 82); F.flares(14.0, 44, 0.20, 0.34); return J;
};
/* Whippet: a drone. No cockpit, one eye, an intake on its back. */
D.whippet = k => {
  const J = new Jet('whippet', 8.6, 5, k); J.body('body', [[0, 0.02, 0.02, 0.02, 0, 1.4, 1.4], [0.7, 0.29, 0.19, 0.15, 0, 1.4, 1.5], [1.9, 0.52, 0.38, 0.25, 0, 1.55, 1.7], [3.8, 0.68, 0.48, 0.32, 0, 1.7, 2.1], [5.8, 0.60, 0.40, 0.3, 0, 1.9, 2.2], [7.55, 0.36, 0.31, 0.3, 0.02, 2, 2]], { m: (i, j, a) => a[2] < 0.95 ? M.radome : M.paint, at: [0.96], around: 36, step: 0.26, crease: 32 });
  J.intake('body', [[2.3, 0.30, 0.13, 0.12, 0.50, 3, 2.4], [3.4, 0.34, 0.16, 0.2, 0.46, 2.8, 2.4], [5.2, 0.2, 0.08, 0.16, 0.34, 2.4, 2.2]], { lean: 0.6, slant: 0.1, depth: 1.2, around: 20 }); J.nozzle('body', { s: 7.5, y: 0.02, r0: 0.31, r1: 0.24, len: 0.62, n: 26, deep: 0.6 });
  J.wing('body', [{ x: 0.42, y: 0, le: 2.5, te: 6.6, t: 0.036 }, { x: 1.2, y: 0, le: 4.0, te: 6.5, t: 0.04 }, { x: 3.52, y: -0.04, le: 6.25, te: 7.35, t: 0.038 }], { nc: 12, per: 7, flaps: [{ from: 0.3, to: 0.62, h: 0.76, part: 'flapR' }, { from: 0.64, to: 0.94, h: 0.74, part: 'ailR' }], zone: 1 }); J.part('elvR', [0.5, 0.2, 7.1], [0.67, 0.74, 0]); J.wing('elvR', [{ x: 0.42, y: 0.2, le: 5.9, te: 7.5, t: 0.045 }, { x: 1.35, y: 1.22, le: 7.1, te: 8.1, t: 0.036 }], { zone: 3, nc: 9, per: 5, line: 'side' });
  J.ball('body', [0, 0.14, 0.72], 0.085, M.eye, { n: 10, sz: 1.8 }); lamp(J, 3.53, -0.02, 6.9);
  Object.assign(J.info, { msl: [[1.5, -0.22, 5.4]], tips: [[3.52, -0.04, 7.2]], vap: [[0.8, 0.05, 3.4], [3.0, -0.02, 6.0]], gun: [0.3, -0.12, 1.4], marks: { wing: [2.0, 5.6], fin: [7.0, 0.85, 0.5], num: [3.2, 0.0, 0.24] }, finTip: 1.08, tall: 3.2, eye: 1 }); return J;
};

const want = process.argv.slice(2), names = Object.keys(D).filter(n => !want.length || want.includes(n)), LF = path.join(HERE, '..', 'src', 'jet-lines.js');
const PF = path.join(HERE, '..', 'src', 'jet-parts.js'); let spots = {}; try { spots = JSON.parse(fs.readFileSync(PF, 'utf8').replace(/^[\s\S]*?JET_PARTS = /, '').replace(/;\s*$/, '')); } catch (e) {}
let lines = {}; try { lines = JSON.parse(fs.readFileSync(LF, 'utf8').replace(/^[\s\S]*?JET_LINES = /, '').replace(/;\s*$/, '')); } catch (e) {}
for (const n of names) {
  const t = Date.now(), L = [1, 0.42, 0.2].map((k, i) => { const J = D[n](k); return { J, parts: finish(J, i === 0 ? {} : { rays: i === 1 ? 32 : 16 }) }; }), J = L[0].J, cg = J.cg, mv = p => [p[0], p[1], +(p[2] - cg).toFixed(3)], I = J.info;
  for (const k of ['msl', 'tips', 'vap']) if (I[k]) I[k] = I[k].map(mv); if (I.gun) I.gun = mv(I.gun); if (I.mouth) I.mouth = mv(I.mouth); if (I.marks) for (const k of ['wing', 'fin', 'num']) { const m = I.marks[k], i = k === 'wing' ? 1 : 0; m[i] = +(m[i] - cg).toFixed(2); } I.spans = J.spans; const b = pack(L.map(l => l.parts), I); fs.writeFileSync(path.join(OUT, n + '.jet'), b);
  // points spread evenly over the skin of the right half, part by part: [across, up, along, part, how far along the part (0..100)]
  { const V = Object.values(L[0].parts).flatMap(q => q.V).filter(v => v.p[0] > -0.01 && !v.e && [0, 1, 2, 17].includes(v.m)), S = spots[n] = []; for (const [z, many] of [[0, 34], [1, 30], [3, 10], [5, 10], [9, 12], [7, 8]]) { const A = V.filter(v => v.z === z); if (!A.length) continue; const D = A.map(() => 1e9); let i = A.reduce((b, v, k) => v.p[0] > A[b].p[0] ? k : b, 0); for (let k = 0; k < many; k++) { const v = A[i]; S.push([...v.p.map(c => +c.toFixed(2)), v.z, Math.round(v.u * 100)]); let far = 0; A.forEach((q, j) => { const d = (q.p[0] - v.p[0]) ** 2 + (q.p[1] - v.p[1]) ** 2 + (q.p[2] - v.p[2]) ** 2; if (d < D[j]) D[j] = d; if (D[j] > D[far]) far = j; }); if (D[far] < 0.01) break; i = far; } } }
  lines[n] = Object.fromEntries(Object.entries(J.lines).map(([k, v]) => [k, v.map(l => l.map(q => +q.toFixed(2)))])); const tris = L.map(l => Object.values(l.parts).reduce((a, p) => a + p.I.length / 3, 0) * 2);
  console.log(`${n}: ${tris.join(' / ')} triangles, ${(b.length / 1024).toFixed(0)} KB, ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
fs.writeFileSync(LF, "/* Made by tools/make-jets.mjs: each jet's panel lines [z, x or y, z, x or y, weight], seen from above, below and the side. */\n'use strict';\nconst JET_LINES = " + JSON.stringify(lines) + ';\n');
fs.writeFileSync(PF, "/* Made by tools/make-jets.mjs: points spread over the right half of each jet: [across, up, along, part, how far along it (0..100)].\n   Parts: 0 body, 1 wing, 3 tail, 5 fin (9 one in the middle), 7 canard; the left half's numbers are one more. */\n'use strict';\nconst JET_PARTS = " + JSON.stringify(spots) + ';\n');
