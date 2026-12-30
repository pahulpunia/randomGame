/* Realistic mode in a helicopter: you fly it by hand, from the back seat. The mouse is the stick: how far it is from the middle says how far the helicopter leans
   (byHand in heli.js), and it stays there. W and S move the lever beside the seat that lifts it, A and D (or Q and E) push the pedals. C or the right button turns
   your head, and the gun under the nose looks where you look. H: the helicopter's own computer holds it, coming to a hover first (orders in heli.js, what
   flies it all the time in arcade mode), until you push the stick or press H again. V is the sight under the nose: while you look through it, the computer flies.
   What you read is in glass.js (Monocle), the seat and its screens in cockpit.js. Works like Hover (hover.js), whose sight and "what is under the cross" it uses. */
'use strict';
const Cyclic = {
  x: 0, y: 0, mx: 0, my: 0, kx: 0, ky: 0, cx: 0, cy: 0, lift: HOVER, ped: 0, hold: false, hy: 0, hp: 0, hq: new Q4(), peek: false, was: false, amp: 0,
  REST: -0.10,                                  // where the eyes rest: a little below straight ahead, that is where everything happens
  reset(p) { Hover.reset(p); this.calm(p); this.hold = this.was = false; this.hy = this.hp = 0; this.hq.identity(); },
  // let go: the stick in the middle, the lever where it carries the helicopter as it does now
  calm(p) { this.x = this.y = this.mx = this.my = this.kx = this.ky = this.cx = this.cy = this.ped = 0; if (p && p.hl) this.lift = p.agl < 0.3 ? 0.5 : leverFor(p, clamp(p.hl.thr, G0 * 0.9, G0 * 1.15)); },
  get sight() { return Hover.step > 0; },

  // what the hands do: every frame
  hands(I, p, dt) {
    const S = Stick.FULL * innerHeight / settings.sens, way = settings.stickUp ? -1 : 1, s = this.sight; this.peek = !s && !!(I.free || I.peek);
    if (s) { Gunner.swing(I, dt, Hover, -1.25, 0.75); this.lever(I, dt, true); return; }
    if (!this.peek && !(Input.touch && I.drag)) { if (Input.loose) { this.mx = clamp(Input.cx * 1.25, -1, 1); this.my = clamp(Input.cy * 1.3 * way, -1, 1); } else { nudge(this, 'mx', 'cx', (I.px || 0) / S); nudge(this, 'my', 'cy', (I.py || 0) / S * way); } }
    this.cx *= Math.exp(-2.5 * dt); this.cy *= Math.exp(-2.5 * dt); this.kx = damp(this.kx, clamp(I.mx || 0, -1, 1), 9, dt); this.ky = damp(this.ky, clamp(-(I.my || 0) * way, -1, 1), 9, dt); if (Math.abs(I.mx || 0) + Math.abs(I.my || 0) > 0.2) { this.mx *= Math.exp(-6 * dt); this.my *= Math.exp(-6 * dt); }
    this.x = clamp(this.mx + this.kx, -1, 1); this.y = clamp(this.my + this.ky, -1, 1); this.lever(I, dt);
    // the head. On a phone the right thumb turns it, and the pedals bring the nose after it
    if (this.peek) { this.hy = clamp(this.hy + (I.ax || 0) * 1.5, -2.6, 2.6); this.hp = clamp(this.hp + (I.ay || 0) * 1.5, -1.0, 1.2); } else if (I.lx || I.ly) { this.hy = damp(this.hy, I.lx * 2.3, 8, dt); this.hp = damp(this.hp, I.ly * 0.95, 8, dt); } else if (Input.touch) { if (I.drag) { this.hy = clamp(this.hy + I.drag[0] * 1.2, -2.2, 2.2); this.hp = clamp(this.hp + I.drag[1] * 1.2, -1.0, 1.0); } } else { this.hy = damp(this.hy, 0, 8, dt); this.hp = damp(this.hp, 0, 8, dt); }
    const turn = Input.touch ? clamp(this.hy * 1.6, -1, 1) : clamp((I.yaw || 0) + (I.slide || 0) + (Input.kind === 'pad' ? I.rise || 0 : 0), -1, 1); this.ped = damp(this.ped, turn, 7, dt); if (Input.touch) this.hy += p.w.y * dt * ss(0.02, 0.2, Math.abs(this.hy));
    // a clear push on the stick takes it back from the computer. (The mouse creeps a little by itself: that is not one)
    if (this.hold) { this.mx *= Math.exp(-3 * dt); this.my *= Math.exp(-3 * dt); if (Math.hypot(this.x, this.y) > 0.2) { this.hold = false; this.lift = leverFor(p, clamp(p.hl.thr, G0 * 0.9, G0 * 1.15)); Sound.ui('tick'); } }
  },
  // H: the computer holds it, or gives it back
  take(p) { this.hold = !this.hold; this.calm(p); Sound.ui('tick'); },
  // the lever beside the seat: it stays where it is left (in the sight the wheel zooms)
  lever(I, dt, s) { const L = clamp((I.lever || 0) + (Input.touch ? I.rise || 0 : 0), -1, 1); if (!s && I.wheel) this.lift -= Math.sign(I.wheel) * 0.03; this.lift = clamp(this.lift + L * 0.42 * dt, 0, 1); },

  // what the helicopter should do: every step of the fight
  fly(p, I, dt) {
    const c = p.ctl, H = c.hand || (c.hand = { x: 0, y: 0, lift: HOVER, ped: 0, hold: false }), s = this.sight, v = p.vel, l = Math.hypot(p.f.x, p.f.z) || 1, on = (v.x * p.f.x + v.z * p.f.z) / l;
    c.at.copy(Hover.point); c.gun = !!I.gun; H.x = Math.abs(this.x) < 0.015 ? 0 : this.x; H.y = Math.abs(this.y) < 0.015 ? 0 : this.y; H.ped = this.ped; H.lift = this.lift; const hold = this.hold || s;
    if (hold) { // the computer flies: to a hover, or on through the sight as fast as it was
      if (!H.hold) { this.go = s && !this.hold && on > 14 ? clamp(on / p.spec.vmax, 0, 1) : 0; c.aim.set(p.f.x / l, 0, p.f.z / l); p.hl.hold = null; p.hl.spot = null; } const t = s ? (I.slide || 0) + (I.yaw || 0) : I.yaw || I.slide || 0; if (t) c.aim.applyQuaternion(_dq.setFromAxisAngle(YUP, -t * 0.8 * dt)); c.fwd = this.go > 0 ? this.go : on > 5 ? -1 : 0; c.side = 0; c.up = clamp((I.lever || 0) + (Input.touch ? I.rise || 0 : 0), -1, 1);
    } else if (H.hold) this.calm(p); H.hold = hold; if (hold) this.lift = damp(this.lift, leverFor(p, clamp(p.hl.thr, G0 * 0.8, G0 * 1.2)), 3, dt);
  },

  /* Where the eyes are, every frame. pos, q: the helicopter as it is drawn */
  place(p, pos, q, dt, t) {
    if (this.sight) { if (!this.was) { Cam.aim.copy(Cam.look); Cam.f.copy(Cam.look); } this.was = true; Hover.place(p, pos, q, dt); return; } if (this.was) { this.was = false; if (p.view) p.view.hide = false; FU.uClear.value = 0; } Land3D.mid = null;
    Cam.shake = Math.max(0, Cam.shake - dt * 2.2); const n = this.amp = (Cam.shake * Cam.shake * 0.5 + (p.gunOn ? 0.05 : 0) + p.hl.mast * 0.12 + ss(0.86, 1.05, p.V / p.spec.vmax) * 0.05 + 0.006) * (settings.shakes && !settings.reduceFlash ? 1 : 0.15), e = p.view.model.info.points.eye;
    // (the neck takes half of the nodding out, as everybody's does without thinking about it)
    const nose = Math.asin(clamp(_a.set(0, 0, -1).applyQuaternion(q).y, -1, 1)); headTo(_hq, this.hy, this.hp + this.REST - nose * 0.5 * Math.cos(this.hy)); this.hq.slerp(_hq, 1 - Math.exp(-(this.peek ? 45 : 16) * dt)).normalize();
    Cockpit.at.set(e[0], e[1], e[2]).applyQuaternion(q).add(pos); camera.quaternion.copy(q).multiply(this.hq); const look = Cam.look.set(0, 0, -1).applyQuaternion(camera.quaternion), r = _a.set(1, 0, 0).applyQuaternion(q), up = _b.set(0, 1, 0).applyQuaternion(q), bk = ss(0.1, -0.7, -look.dot(_u1.set(0, 0, 1).applyQuaternion(q)));
    this.duck = damp(this.duck || 0, Math.sign(r.dot(look)) * bk * 0.16, 6, dt); camera.position.copy(Cockpit.at).addScaledVector(r, this.duck + wob(n) * 0.008).addScaledVector(up, clamp((p.gs - 1) * -0.02, -0.03, 0.02) + wob(n) * 0.012); if (n > 0.004) camera.quaternion.multiply(_dq.setFromEuler(_he.set(wob(n) * 0.022, wob(n) * 0.022, wob(n) * 0.03)));
    Cam.f.copy(look); Cam.aim.copy(look); Cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); Cam.lookK = 0; Cam.free.x = this.hy; Cam.free.y = this.hp; Hover.fov = Cam.fov = damp(Cam.fov, innerWidth < innerHeight ? 72 : 62, 9, dt); Gfx.lens(Cam.fov, 0.5); Gfx.near = 1; Cockpit.lean(q, dt, 0.5); camera.updateMatrixWorld(); const W = Game.world; if (W) Hover.look(p, W);
  },
  leave(p) { this.was = false; Hover.leave(p); }
};
/* A stick moved by a mouse, one way of the two. It moves quicker on the way back and catches in the middle, so that letting go is one quick push. o[a]: where it
   is, o[c]: how much of the catch is left, and on which side */
function nudge(o, a, c, d) { const s = Math.sign(d); if (!d) return; if (d * o[a] < 0) { d *= 1.5; if (Math.abs(d) >= Math.abs(o[a])) { o[a] = d = 0; o[c] = 0.12 * s; } } else if (!o[a] && d * o[c] > 0) { const k = Math.min(Math.abs(o[c]), Math.abs(d)); o[c] -= k * s; d -= k * s; } o[a] = clamp(o[a] + d, -1, 1); }
