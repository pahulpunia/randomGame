/* What is drawn over the view in a helicopter: the cross and the little circle where the gun under the nose points, how far to aim ahead of something
   that moves, what is broken, and the edges of the sight. Boxes, locks and rings come from hud.js and tankhud.js. */
'use strict';
const HeliHud = {
  draw(H, G, dt, flash) {
    const c = H.x, p = G.me, W = G.world, w = H.w, h = H.h, s = H.s, cx = w / 2, cy = h / 2, hl = p.hl, D = p.dmg, o = _o1, q = _o2, front = G.gunner, his = p.mate && !front, ring = Math.min(w, h) * 0.27, mid = (x, y) => Math.hypot(x - cx, y - cy);
    if (Hover.zoomed) this.sight(H, s); TankHud.world(H, G, s); const t = G.hand.arm === 'heat' && p.tgt && p.tgt.alive ? p.tgt : null; if (t) H.boxed(p, t, s, ring, flash, o, q); else TankHud.strike(H, G, s, flash);
    // (somebody in front has the gun: where he looks instead)
    if (his) Mate.eyes(H, p, s); else this.lead(H, p, W, s, o, q);
    // the gun: a circle that closes in on the cross
    if (hl.want && !his) { const e = _hv2.copy(p.K.aim(p)).sub(hl.want).add(Cam.look).multiplyScalar(1500).add(camera.position); H.at(e, o); if (o.front && o.on) { const off = mid(o.x, o.y) > 9 * s; c.globalAlpha = off ? 0.75 : 1; H.ink(off ? HC.dim : HC.ink, (off ? 1.6 : 2.2) * s, c => c.arc(o.x, o.y, 8 * s, 0, TAU)); c.globalAlpha = 1; } }
    H.ink(HC.ink, 1.8 * s, c => { const a = 12 * s, b = 22 * s; c.moveTo(cx - b, cy); c.lineTo(cx - a, cy); c.moveTo(cx + a, cy); c.lineTo(cx + b, cy); c.moveTo(cx, cy + a); c.lineTo(cx, cy + b); c.moveTo(cx, cy - b); c.lineTo(cx, cy - a); });
    if (H.hitT > 0) { H.hitT -= dt; const e = H.hitT / 0.22; c.globalAlpha = clamp(e * 1.6, 0, 1); H.ink(H.hitKill ? HC.hot : HC.white, 2.6 * s, c => { const i = 13 * s, e = 21 * s; for (const x of [-1, 1]) for (const y of [-1, 1]) { c.moveTo(cx + x * i, cy + y * i); c.lineTo(cx + x * e, cy + y * e); } }); c.globalAlpha = 1; }
    // where shots come from, as seen from the seat: up is ahead
    for (let i = H.hurts.length - 1; i >= 0; i--) { const u = H.hurts[i]; u.t += dt; if (u.t > 1.6) { H.hurts.splice(i, 1); continue; } const a = Math.atan2(u.p.x - p.pos.x, -(u.p.z - p.pos.z)) - Math.atan2(Cam.look.x, -Cam.look.z) - Math.PI / 2; c.globalAlpha = clamp(1.6 - u.t, 0, 1); c.beginPath(); c.arc(cx, cy, ring * 0.88, a - 0.22, a + 0.22); c.strokeStyle = HC.hot; c.lineWidth = 9 * s; c.lineCap = 'butt'; c.stroke(); c.globalAlpha = 1; }
    let y = H.incoming(G, p, s, flash, ring, 'then get behind a hill'); if (G.outside) { H.big('Turn back', cx, y, 34 * s, HC.warn); H.text('You are leaving the battle', cx, y + 26 * s, 13 * s, HC.ink, 'center'); }
    // what a hit has done to it
    y = cy + h * 0.17; const say = (t, col) => { H.text(t, cx, y, 14 * s, col, 'center'); y += 22 * s; }; if (D.cut[5] < 0.62) { if (flash) H.big('The tail is gone', cx, y, 30 * s, HC.hot); y += 28 * s; if (!front) say(Input.touch ? 'Hold Down and set it on the ground' : 'Hold Q and set it on the ground', HC.warn); } if (hl.mast > 0.35) say(hl.mast > 0.75 ? 'The rotor is coming apart' : 'The rotor is damaged', hl.mast > 0.75 ? HC.hot : HC.warn); if (D.eng > 0.45) say('The engines are hit: less power', HC.warn);
    if (p.mate && (front || p.mate.unit !== p)) { const M = p.mate, X = Input.touch ? w - 60 * s : 352 * s, Y = Input.touch ? h * (h > w ? 0.185 : 0.30) : h - 82 * s; if (front) Mate.dial(H, p, X, Y, s, Cam.look, p.pilot || !p.human ? 'Pilot: computer' : 'Pilot: ' + p.name, HC.ink); else Mate.dial(H, p, X, Y, s, _hv2.copy(M.at).sub(p.pos), M.unit.name, HC.friend); }
    H.data(G, p, s); H.radar(G, s, H.low ? [24 * s, 24 * s + H.low] : null); H.damage(G, p, s); TankHud.map(H, G, s); HitView.draw(H, dt, s);
  },
  // the enemy nearest to the cross, if it moves: put the cross on this circle and the shells meet it there
  lead(H, p, W, s, o, q) {
    const G = GUNS[p.spec.gun]; let t = null, best = Math.min(H.w, H.h) * 0.24; for (const k of W.units) { if (!k.alive || k.gone || k.team === p.team || k.seenBy === false || k.hidden > 0.6 || k.pos.distanceToSquared(p.pos) > G.reach * G.reach) continue; H.at(k.rpos || k.pos, o); const e = Math.hypot(o.x - H.w / 2, o.y - H.h / 2); if (o.front && o.on && e < best) { best = e; t = k; } } if (!t) return;
    const d = t.pos.distanceTo(p.pos), T = flightOf(G, d); H.at(t.rpos || t.pos, o); H.at(_hv2.copy(t.rpos || t.pos).addScaledVector(t.vel, T), q); if (!q.front || !q.on) return; const r = 11 * s, off = Math.hypot(q.x - o.x, q.y - o.y); if (off < r * 0.8) return; const a = Math.atan2(q.y - o.y, q.x - o.x), on = Math.hypot(q.x - H.w / 2, q.y - H.h / 2) < r * 0.8, c = H.x; c.globalAlpha = 0.5; H.ink(HC.ink, 1.2 * s, c => { c.moveTo(o.x + Math.cos(a) * 5 * s, o.y + Math.sin(a) * 5 * s); c.lineTo(q.x - Math.cos(a) * r, q.y - Math.sin(a) * r); }); c.globalAlpha = 1; H.ink(on ? HC.warn : HC.ink, (on ? 2.8 : 1.8) * s, c => c.arc(q.x, q.y, r, 0, TAU));
  },
  // the camera under the nose: dark corners, a frame, how much it zooms
  sight(H, s) {
    const c = H.x, w = H.w, h = H.h, cx = w / 2, cy = h / 2, X = Math.min(w * 0.33, h * 0.56), Y = Math.min(h * 0.33, w * 0.42), e = 34 * s, R = Math.hypot(w, h) / 2, g = c.createRadialGradient(cx, cy, R * 0.52, cx, cy, R); g.addColorStop(0, 'rgba(0,6,3,0)'); g.addColorStop(1, 'rgba(0,5,2,.74)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.85; H.ink(HC.ink, 1.6 * s, c => { for (const x of [-1, 1]) for (const y of [-1, 1]) { c.moveTo(cx + x * X, cy + y * (Y - e)); c.lineTo(cx + x * X, cy + y * Y); c.lineTo(cx + x * (X - e), cy + y * Y); } }); c.globalAlpha = 1; H.text(`${Hover.ZOOMS[Hover.step]}x`, cx - X + 12 * s, cy + Y - 14 * s, 15 * s, HC.ink); H.text(Hover.open ? 'Sky' : Units.dist(Hover.range), cx - X + 56 * s, cy + Y - 14 * s, 15 * s, HC.ink);
  }
};
