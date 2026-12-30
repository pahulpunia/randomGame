/* The player: turns what the hands do (input.js) into where the jet should point, and looks after the camera. The aim is a direction in the
   world, not on the screen: you put it somewhere and the same autopilot the AI uses brings the nose round to it. */
'use strict';
const Cam = {
  aim: v3(0, 0, -1), f: v3(0, 0, -1), up: v3(0, 1, 0), old: v3(0, 0, -1), rate: v3(), view: 0, fov: 48, zoom: 0, shake: 0, back: 31, off: v3(), free: { x: 0, y: 0 }, lookK: 0, look: v3(0, 0, -1), dead: 0, orbit: 0, kick: 0,
  VIEWS: ['behind', 'far', 'cockpit'],
  reset(p) { this.aim.copy(p.f); this.f.copy(p.f); this.look.copy(p.f); this.old.copy(p.f); this.up.set(0, 1, 0); if (Math.abs(p.f.y) > 0.9) this.up.copy(p.u); this.rate.set(0, 0, 0); this.free.x = this.free.y = 0; this.lookK = 0; this.shake = 0; this.dead = 0; this.zoom = 0; this.snap = true; },
  right(o) { return o.copy(this.f).cross(this.up).normalize(); },
  // swing the aim: x to the right, y up, as seen on the screen
  swing(x, y) { if (!x && !y) return; const r = this.right(_a), u = _b.copy(r).cross(this.f).normalize(); this.aim.applyQuaternion(_dq.setFromAxisAngle(u, -x)).applyQuaternion(_dq.setFromAxisAngle(r, y)).normalize(); },

  // the mouse isn't captured (yet): the ring sits where the cursor is and the view turns after it
  point(x, y) { const T = Math.tan(camera.fov * DEG / 2), r = this.right(_a), u = _b.copy(r).cross(this.f).normalize(); this.aim.copy(this.f).addScaledVector(r, x * T * camera.aspect).addScaledVector(u, -y * T).normalize(); },

  /* What the jet should do this step. */
  fly(p, I, dt, W) {
    const c = p.ctl, t = p.tgt && p.tgt.alive ? p.tgt : null; c.gun = !!I.gun; c.hard = !!I.hard; c.glim = 99; c.brk = 0;
    if (I.brake) { c.thr = 0.08; c.ab = false; c.brk = 1; } else if (I.boost) { c.thr = 1; c.ab = true; } else { c.thr = 0.86; c.ab = false; }
    // looking at the target: the jet keeps turning after it by itself
    if (this.lookK > 0.5 && t && !I.free) { leadDir(p, t, GUNS[p.spec.gun], _p5, 1.6); this.aim.lerp(_p5, 1 - Math.exp(-6 * dt)).normalize(); }
    _p2.copy(this.old).cross(this.aim).multiplyScalar(dt > 0 ? 1 / dt : 0); const l = _p2.length(); if (l > 0.42) _p2.multiplyScalar(0.42 / l); this.rate.lerp(_p2, 1 - Math.exp(-1.5 * dt)); this.old.copy(this.aim); // how the aim keeps moving, without its twitches
    p.pulling = false; const dir = _p4.copy(this.aim); if (settings.autoPull) { if (p.pos.y > W.ceil - 300 && dir.y > 0) dir.y *= 0.2; if (pullUp(p, W, dir, 34)) { steer(p, dir.normalize()); return; } }
    steerHand(p, dir, this.rate); if (I.roll) { c.roll = I.roll; if (p.off < 0.35) c.wx = Math.max(c.wx, 0.02); } if (I.yaw) c.rud = I.yaw;
  },
  // sticks swing the aim at a steady rate, but never so far ahead that the jet can't keep up
  hands(I, p, dt, lookable) {
    const z = 1 - 0.55 * Math.max(this.zoom, this.lean || 0); if (I.free) { this.free.x = clamp(this.free.x + I.ax * 1.4, -2.6, 2.6); this.free.y = clamp(this.free.y + I.ay * 1.4, -1.1, 1.1); } else if (Input.loose) this.point(Input.cx, Input.cy); else this.swing(I.ax, I.ay);
    if (I.sx || I.sy) { const l = Math.hypot(I.sx, I.sy), k = 1.45 * z * dt; this.swing(I.sx * k, I.sy * k); const a = Math.acos(clamp(this.aim.dot(p.f), -1, 1)), lim = 0.95 * Math.min(1, 0.35 + l * 0.65); if (a > lim) this.aim.lerp(p.f, 1 - lim / a).normalize(); }
    if (I.lx || I.ly) { this.free.x = lerp(this.free.x, I.lx * 2.4, 1 - Math.exp(-8 * dt)); this.free.y = lerp(this.free.y, I.ly * 1.0, 1 - Math.exp(-8 * dt)); } else if (!I.free) { this.free.x = damp(this.free.x, 0, 7, dt); this.free.y = damp(this.free.y, 0, 7, dt); }
    if (I.wheel) this.zoom = clamp(this.zoom - I.wheel * 0.25, 0, 1); this.lookK = damp(this.lookK, I.look && lookable ? 1 : 0, 9, dt);
  },

  /* Where the camera is. pos, q: the jet's place and attitude as drawn this frame. */
  place(p, pos, q, dt, t) {
    const J = p.spec, k = 1 - Math.exp(-(Input.loose ? 1.7 : Input.kind === 'mouse' ? 9 : 8) * dt), cock = this.view === 2 && !J.drone; if (this.snap) { this.f.copy(this.aim); this.snap = false; } this.f.lerp(this.aim, k).normalize();
    // the horizon comes back level by itself, slowly near straight up and down so that nothing ever spins round
    const r = this.right(_p1); this.up.copy(r).cross(this.f).normalize(); const w = ss(0.985, 0.7, Math.abs(this.f.y)); if (w > 0) { _p2.set(0, 1, 0).addScaledVector(this.f, -this.f.y).normalize(); const a = Math.atan2(_p2.dot(r), _p2.dot(this.up)); this.up.applyQuaternion(_dq.setFromAxisAngle(this.f, a * (1 - Math.exp(-3.2 * w * dt)))); }
    _p3.set(0, 0, -1).applyQuaternion(q); _p4.set(0, 1, 0).applyQuaternion(q);
    // the view: along the aim, or at the target, plus wherever the head is turned
    this.look.copy(this.f); if (t && this.lookK > 0.01) { _p5.copy(t.rpos || t.pos).sub(pos).normalize(); this.look.lerp(_p5, this.lookK * 0.92).normalize(); }
    if (cock) { const o = Math.acos(clamp(this.look.dot(_p3), -1, 1)); if (o > 2.1) this.look.lerp(_p3, 1 - 2.1 / o).normalize(); }
    if (Math.abs(this.free.x) > 0.001 || Math.abs(this.free.y) > 0.001) { const rr = _p5.copy(this.look).cross(this.up).normalize(); this.look.applyQuaternion(_dq.setFromAxisAngle(rr, this.free.y)).applyQuaternion(_dq.setFromAxisAngle(this.up, -this.free.x)); }
    const up = _p5.copy(this.up); // lean with the jet a little, all the way in the cockpit
    { const lean = cock ? 1 : 0.10; _p6.copy(_p4).addScaledVector(this.look, -_p4.dot(this.look)); if (_p6.lengthSq() > 0.02) up.lerp(_p6.normalize(), lean).normalize(); }
    // lean in a little when the target is in front and near enough to fight
    { let n = 0; if (t && !cock) { const d = _p6.copy(t.rpos || t.pos).sub(pos).length(); n = ss(0.30, 0.13, Math.acos(clamp(_p6.dot(this.look) / d, -1, 1))) * ss(1900, 900, d) * ss(60, 160, d) * 0.30; } this.lean = damp(this.lean || 0, n, 2.2, dt); }
    const zoom = this.zoom + this.lean * (1 - this.zoom), fast = ss(120, 420, p.V), far = J.len * (this.view === 1 ? 2.6 : 1.7) + (this.view === 1 ? 9 : 6); this.back = damp(this.back, far * (1 + 0.07 * p.abk + 0.05 * fast - p.brk * 0.06), 4, dt); this.fov = damp(this.fov, (innerWidth < innerHeight ? 66 : cock ? 62 : 46) + 5 * fast + 2 * p.abk - zoom * (cock ? 34 : 25), 5, dt);
    this.shake = Math.max(0, this.shake - dt * 2.2); const on = settings.shakes && !settings.reduceFlash ? 1 : 0.15, amp = (this.shake * this.shake * 0.55 + p.buf * 0.05 + p.abk * 0.014 + ss(0.93, 1, p.M) * ss(1.1, 1.02, p.M) * 0.10 + (p.gunOn ? 0.05 : 0)) * on; const n = () => (Math.random() + Math.random() - 1) * amp;
    if (cock) { const e = p.view.model.info.points.eye; Cockpit.at.set(e[0], e[1] + 0.02, e[2] - 0.15).applyQuaternion(q).add(pos); // looking back, lean past the seat
      const sd = _a.set(1, 0, 0).applyQuaternion(q).dot(this.look), bk = ss(0.1, -0.7, this.look.dot(_p3)); this.duck = damp(this.duck || 0, Math.sign(sd) * bk * 0.17, 6, dt); camera.position.copy(Cockpit.at).addScaledVector(_a, this.duck).addScaledVector(_p3, Math.abs(this.duck) * 0.5).addScaledVector(_p4, clamp(p.gs * -0.005, -0.045, 0.02) + n() * 0.012).addScaledVector(_p3, n() * 0.01); }
    else { // in a hard turn the jet slides down the screen and shows its back
      this.off.x = damp(this.off.x, clamp(p.w.y * -0.6, -1, 1), 5, dt); const lift = this.back * 0.155 + clamp(p.gs, 0, 9) * 0.08; camera.position.copy(pos).addScaledVector(this.look, -this.back).addScaledVector(up, lift + n() * 0.6); camera.position.addScaledVector(_a.copy(this.look).cross(up).normalize(), n() * 0.6); const g = groundAt(camera.position.x, camera.position.z) + 2.5; if (camera.position.y < g) camera.position.y = g; }
    _m4.lookAt(_a.set(0, 0, 0), this.look, up); camera.quaternion.setFromRotationMatrix(_m4); if (amp > 0.002) camera.quaternion.multiply(_dq.setFromEuler(_eu.set(n() * 0.03, n() * 0.03, n() * 0.05))); Gfx.lens(this.fov);
  },
  // after being shot down: circle what's left, looking for whoever did it
  mourn(at, killer, dt) { this.dead += dt; const land = Game.me && Game.me.K.ground, a = land && killer ? Math.atan2(at.x - killer.x, at.z - killer.z) + 0.5 - this.dead * 0.09 : this.orbit + this.dead * (land ? 0.22 : 0.35), d = land ? 15 + this.dead * 2.2 : 46 + this.dead * 9; _p1.set(Math.sin(a) * d, land ? 6 + this.dead : 13 + this.dead * 3, Math.cos(a) * d).add(at); const g = groundAt(_p1.x, _p1.z) + 6; if (_p1.y < g) _p1.y = g; camera.position.lerp(_p1, 1 - Math.exp(-3 * dt)); _p2.copy(at); if (killer && !land && this.dead > 1.3) _p2.lerp(killer, ss(1.3, 2.2, this.dead) * 0.9); this.look.lerp(_p2.sub(camera.position).normalize(), 1 - Math.exp(-4 * dt)).normalize(); _m4.lookAt(_a.set(0, 0, 0), this.look, YUP); camera.quaternion.setFromRotationMatrix(_m4); this.fov = damp(this.fov, 50, 2, dt); Gfx.lens(this.fov); }
};
// what to aim at next: the foe nearest the middle of the view that isn't the current one (ok: only those it says yes to)
function nextTarget(p, W, dir, skip, ok) { let best = null, top = 1e9; for (const q of W.air) { if (!q.alive || q.gone || q.team === p.team || q === skip || q.seenBy === false || ok && !ok(q)) continue; _p1.copy(q.pos).sub(p.pos); const d = _p1.length(), a = Math.acos(clamp(_p1.dot(dir) / d, -1, 1)), s = a * 2.2 + d / 3500 + (q.tgt === p ? -0.25 : 0); if (s < top) { top = s; best = q; } } return best || (skip && skip.alive ? skip : null); }
