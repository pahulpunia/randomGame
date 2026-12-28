/* What a hit does to a jet: which part of it was hit (JET_PARTS has points spread over every jet), when that part comes off, and what flying is
   like without it. No graphics in here; planes.js draws the holes and debris.js the pieces.
   Parts: 0 body, 1 2 right and left wing, 3 4 tail, 5 6 fins (a single one is 5), 7 8 canards. How far along a part: 0 at its root, 1 at its tip. */
'use strict';
const PARTS = 9, SIDE = z => z & 1 ? 1 : -1;
// how much a part takes before it comes off, as a share of what the whole jet takes
const HOLD = [9, 0.58, 0.58, 0.27, 0.27, 0.32, 0.32, 0.2, 0.2];
const PART_NAMES = ['Body', 'Right wing', 'Left wing', 'Right tail', 'Left tail', 'Fin', 'Left fin', 'Right canard', 'Left canard'];
// every point on both halves, once per jet
const SPOTS = {}; for (const id in JET_PARTS) SPOTS[id] = JET_PARTS[id].flatMap(([x, y, z, k, u]) => { const q = { x, y, z, zone: k === 9 ? 5 : k, u: u / 100 }; return x < 0.05 ? [q] : [q, { ...q, x: -x, zone: k === 9 ? 5 : k ? k + 1 : 0 }]; });
const HAS = {}; for (const id in SPOTS) { HAS[id] = Array(PARTS).fill(false); for (const q of SPOTS[id]) HAS[id][q.zone] = true; }

const freshDamage = () => ({ d: new Float32Array(PARTS), at: new Float32Array(PARTS), cut: new Float32Array(PARTS).fill(1), eng: 0, over: 0, any: false, lift: 1, roll: 0, rollK: 1, pitch: 1, yaw: 1, drag: 1, push: 1, gMax: 99, weak: false });

/* The place on jet p that something flying from a to b (as seen from the jet, in its own axes) hits first. Parts that are gone can't be hit. */
function spotOn(p, a, b, out = {}) {
  const S = SPOTS[p.spec.id], C = p.dmg.cut, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz || 1; let best = 1e9, q = null, bt = 0;
  for (const s of S) { if (s.u > C[s.zone] + 0.02) continue; const t = clamp(((s.x - a.x) * dx + (s.y - a.y) * dy + (s.z - a.z) * dz) / l, 0, 1.4), ex = a.x + dx * t - s.x, ey = a.y + dy * t - s.y, ez = a.z + dz * t - s.z, e = ex * ex + ey * ey + ez * ez + t * 0.5; if (e < best) { best = e; q = s; bt = t; } }
  // not right on the point: the way it came pulls it over a little
  const px = clamp(a.x + dx * bt - q.x, -0.5, 0.5), pz = clamp(a.z + dz * bt - q.z, -0.5, 0.5); out.x = q.x + px * 0.6; out.y = q.y; out.z = q.z + pz * 0.6; out.zone = q.zone; out.u = q.u; return out;
}
// a place on one part, about u of the way along it
function spotIn(p, zone, u, out = {}) { let best = 9, q = SPOTS[p.spec.id][0]; for (const s of SPOTS[p.spec.id]) if (s.zone === zone) { const e = Math.abs(s.u - u) + (s.x * 7.3 + s.z * 3.1 + 99) % 1 * 0.12; if (e < best) { best = e; q = s; } } out.x = q.x; out.y = q.y; out.z = q.z; out.zone = q.zone; out.u = q.u; return out; }

// what all of it together does to the flying
function feel(p) {
  const D = p.dmg, H = HAS[p.spec.id], lost = z => { const c = Math.pow(1 - D.cut[z], 1.25); return c + (1 - c) * 0.34 * Math.min(1, D.d[z]); }, pair = z => H[z + 1] ? (lost(z) + lost(z + 1)) / 2 : lost(z), R = lost(1), L = lost(2); D.any = true;
  D.lift = 1 - 0.42 * (R + L); D.roll = (R - L) * 4.4; D.rollK = 1 - 0.55 * Math.max(R, L); D.drag = 1 + 0.55 * (R + L) + 0.3 * Math.min(1, D.eng);
  D.pitch = (H[3] ? 1 - 0.6 * pair(3) : 1) * (H[7] ? 1 - 0.22 * pair(7) : 1); D.yaw = H[5] ? 1 - 0.85 * pair(5) : 1; D.push = 1 - 0.5 * Math.min(1, D.eng);
  // a wing that is full of holes, or shorter than it was, won't take a hard pull
  const w = Math.max(D.d[1], D.d[2]), c = Math.min(D.cut[1], D.cut[2]); D.gMax = Math.min(w > 0.45 ? lerp(8, 4.6, ss(0.45, 1, w)) : 99, c < 1 ? lerp(4.4, 7.2, ss(0.4, 1, c)) : 99); D.weak = w > 0.45;
}
