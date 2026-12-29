/* You in a helicopter. The mouse moves where you look: the nose comes round to it, the gun under the nose and the rockets go to the place under the
   cross by themselves. The keys say how fast to go, as seen along your view (heli.js does the leaning). Two views: from behind, and the sight (right
   button or wheel), which zooms. Works like Gunner (gunner.js) does for tanks. */
'use strict';
const Hover = {
  ZOOMS: [1, 3, 7, 14], step: 0, last: 1, point: v3(), range: 900, onto: null, back: 18, lift: 4, fov: 50, free: { x: 0, y: 0 }, far: false, open: true,
  reset(p) { Cam.reset(p); Cam.aim.copy(p.f).setY(-0.06).normalize(); Cam.f.copy(Cam.aim); Cam.look.copy(Cam.aim); this.step = 0; this.last = 1; this.free.x = this.free.y = 0; this.point.copy(p.pos).addScaledVector(Cam.aim, 900); this.range = 900; this.onto = null; this.fov = 50; this.back = 18; this.lift = 4; },
  get zoomed() { return this.step > 0; },
  zoom(d) { const n = clamp(this.step + d, 0, this.ZOOMS.length - 1); if (n === this.step) return; this.step = n; if (n) this.last = n; Sound.ui('tick'); },
  toggle() { this.step = this.step ? 0 : this.last; Sound.ui('tick'); },
  // what the hands do: every frame
  hands(I, p, dt) { Gunner.swing(I, dt, this, -1.25, 0.75); },
  // what the helicopter should do: every step of the fight
  fly(p, I) { const c = p.ctl; c.fwd = clamp((I.boost ? 1 : 0) - (I.brake ? 1 : 0) + (I.my || 0) * 1.15, -1, 1); c.side = clamp((I.slide || 0) + (I.mx || 0) * 1.15, -1, 1); if (Math.abs(c.fwd) < 0.1) c.fwd = 0; if (Math.abs(c.side) < 0.1) c.side = 0; c.up = clamp((I.yaw || 0) + (I.rise || 0), -1, 1); c.aim.copy(Cam.aim); c.at.copy(this.point); c.gun = !!I.gun; },
  // where the camera is, every frame. pos, q: the helicopter as it is drawn
  place(p, pos, q, dt) {
    const T = p.spec, W = Game.world; Cam.f.lerp(Cam.aim, 1 - Math.exp(-30 * dt)).normalize(); Cam.up.set(0, 1, 0); Cam.look.copy(Cam.f); const r = _u1.copy(Cam.look).cross(YUP).normalize(); if (Math.abs(this.free.x) > 0.001 || Math.abs(this.free.y) > 0.001) { Cam.look.applyQuaternion(_dq.setFromAxisAngle(r, this.free.y)).applyQuaternion(_dq.setFromAxisAngle(YUP, -this.free.x)); r.copy(Cam.look).cross(YUP).normalize(); }
    const z = this.ZOOMS[this.step], up = _u2.copy(r).cross(Cam.look).normalize(), fov = this.step ? 2 * Math.atan(Math.tan(24 * DEG) / z) / DEG : (innerWidth < innerHeight ? 64 : 50) + 5 * ss(20, T.vmax, p.V); this.fov = this.step ? fov : damp(this.fov, fov, 8, dt); Cam.fov = this.fov; Cam.shake = Math.max(0, Cam.shake - dt * 2.2); const on = settings.shakes && !settings.reduceFlash ? 1 : 0.15, amp = (Cam.shake * Cam.shake * 0.5 + (p.gunOn ? 0.05 : 0) + p.hl.mast * 0.12) * on, n = () => (Math.random() + Math.random() - 1) * amp; if (p.view) p.view.hide = !!this.step;
    if (this.step) { const a = T.chin.at; camera.position.set(0, a[1] + 0.35, a[2] - 0.75).applyQuaternion(q).add(pos); Land3D.mid = _mid.copy(camera.position).addScaledVector(Cam.look, clamp(this.range * 0.8, 40, 900)); }
    else { Land3D.mid = null; const far = T.len * (this.far ? 1.9 : 1.15) + 4.5; this.back = damp(this.back, far * (1 + 0.10 * ss(10, T.vmax, p.V)), 4, dt); _u3.set(0, T.tail.y + 0.9, T.tail.z).applyQuaternion(q); this.lift = damp(this.lift, clamp(_u3.dot(up) + 1.1, this.back * 0.2, this.back * 0.42), 3.5, dt); // (high enough to look past the tail when it leans forward)
      camera.position.copy(pos).addScaledVector(Cam.look, -this.back).addScaledVector(up, this.lift + n() * 0.4).addScaledVector(r, n() * 0.4); const g = groundAt(camera.position.x, camera.position.z) + 1.2; if (camera.position.y < g) camera.position.y = g; }
    _m4.lookAt(_a.set(0, 0, 0), Cam.look, YUP); camera.quaternion.setFromRotationMatrix(_m4); if (amp > 0.002) camera.quaternion.multiply(_dq.setFromEuler(_eu.set(n() * 0.04 / z, n() * 0.04 / z, n() * 0.04 / z))); Gfx.lens(this.fov, this.step ? 1.2 : 0.5); Gfx.near = this.step ? 6 : this.back; FU.uClear.value = this.step ? 5 : 0; camera.updateMatrixWorld(); if (W) this.look(p, W);
  },
  // what is under the cross. Something flying near it says how far away the shells should meet
  look(p, W) {
    const near = this.zoomed ? 4 : this.back + 6, S = Gunner.under(camera.position, Cam.look, near, 3200, p, W); let t = S.t, best = 0.10; this.onto = S.on; this.open = t >= 3200;
    for (const q of W.air) { if (!q.alive || q.gone || q.team === p.team || q.seenBy === false) continue; _u1.copy(q.pos).sub(camera.position); const d = _u1.length(), a = Math.acos(clamp(_u1.dot(Cam.look) / d, -1, 1)); if (a < best && d < S.t) { best = a; t = d; this.open = false; if (a < 4 / d) this.onto = q; } }
    this.point.copy(camera.position).addScaledVector(Cam.look, t); this.range = this.point.distanceTo(p.pos);
  },
  leave(p) { Land3D.mid = null; FU.uClear.value = 0; if (p && p.view) p.view.hide = false; }
};
