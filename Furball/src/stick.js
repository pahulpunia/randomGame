/* Realistic mode in a jet: you fly it by hand, from the seat. The mouse is the stick. How far you have moved it says how hard the jet pulls, pushes or
   rolls: sideways it springs back by itself (a flick of the mouse banks the jet and leaves it banked), a pull stays until you take it back, as in a long
   turn. W and S move the throttle, which stays where you leave it, and Q and E push the pedals. A controller's stick and the thumb stick on a phone do the
   same job. The jet's own computer still keeps the wings on (flight.js, as in a real one); nothing else helps: no ring to follow, no levelling, no pulling up.
   The view is the pilot's: C or the right button turns your head, R keeps your eyes on the enemy you picked, V leans in. What you read is on the sight glass
   and on the screens (glass.js, cockpit.js). Works like Cam (pilot.js) does for the easy way: hands, fly, place. */
'use strict';
const Stick = {
  x: 0, y: 0,                                   // where the stick is: right, back (-1..1)
  mx: 0, my: 0, kx: 0, ky: 0, stop: 0,          // the mouse's share, the share of keys, thumbs and controllers, how much of the catch in the middle is left (and on which side)
  thr: 0.86, burn: false, gate: 0, brake: false, ped: 0,      // throttle lever, past its stop, how long it still rests there, air brake, pedals
  hy: 0, hp: 0, hq: new Q4(), eyes: 0, zoom: 0, close: false, auto: false, peek: false, mourned: false,
  FULL: 0.24,                                   // the way from the middle to all it has, in heights of the window
  reset(p) { Cam.reset(p); this.calm(p); this.thr = 0.86; this.burn = false; this.brake = false; this.hy = this.hp = this.eyes = this.zoom = 0; this.close = this.auto = false; this.hq.identity(); },
  // let go of everything (after a pause, or when the computer flew for you)
  calm(p) { this.x = this.y = this.mx = this.my = this.kx = this.ky = this.ped = this.stop = this.gate = 0; if (p && p.pow !== undefined) this.thr = clamp(p.pow, 0, 1); },

  // what the hands do: every frame
  hands(I, p, dt, lookable) {
    const S = this.FULL * innerHeight / settings.sens, way = settings.stickUp ? -1 : 1, hx = I.mx || 0, hy = -(I.my || 0) * way; this.peek = !!(I.free || I.peek);
    if (!this.peek) {
      if (Input.loose) { this.mx = clamp(Input.cx * 1.25, -1, 1); this.my = clamp(Input.cy * 1.3 * way, -1, 1); }      // (the mouse isn't captured: where the cursor is, is where the stick is)
      else {
        this.mx = clamp(this.mx + (I.px || 0) / S * 1.7, -1, 1); let d = (I.py || 0) / S * way;
        // on the way back it moves quicker, and it catches in the middle, so that letting go is one quick push
        const s = Math.sign(d); if (d * this.my < 0) { d *= 1.6; if (Math.abs(d) >= Math.abs(this.my)) { this.my = d = 0; this.stop = 0.14 * s; } } else if (!this.my && d * this.stop > 0) { const k = Math.min(Math.abs(this.stop), Math.abs(d)); this.stop -= k * s; d -= k * s; }
        this.my = clamp(this.my + d, -1, 1); this.stop *= Math.exp(-2.5 * dt);
      }
    }
    if (!Input.loose) { this.mx *= Math.exp(-7 * dt); const a = Math.abs(this.my); if (a && a < 0.14) { this.my *= Math.exp(-2.6 * ss(0.14, 0.04, a) * dt); if (Math.abs(this.my) < 0.004) this.my = 0; } if (Math.abs(hy) > 0.15) this.my *= Math.exp(-7 * dt); }
    this.kx = damp(this.kx, clamp(hx + (I.slide || 0), -1, 1), I.slide ? 10 : 16, dt); this.ky = damp(this.ky, clamp(hy, -1, 1), 14, dt); this.x = clamp(this.mx + this.kx, -1, 1); this.y = clamp(this.my + this.ky, -1, 1); this.ped = damp(this.ped, clamp((I.yaw || 0) + (I.rise || 0), -1, 1), 7, dt);
    this.lever(I, dt);
    // ---- the head ----
    if (this.peek) { this.hy = clamp(this.hy + (I.ax || 0) * 1.5, -2.75, 2.75); this.hp = clamp(this.hp + (I.ay || 0) * 1.5, -1.1, 1.45); } else if (I.lx || I.ly) { this.hy = damp(this.hy, I.lx * 2.5, 8, dt); this.hp = damp(this.hp, I.ly * 1.15, 8, dt); } else { this.hy = damp(this.hy, 0, 8, dt); this.hp = damp(this.hp, 0, 8, dt); }
    this.eyes = damp(this.eyes, I.look && lookable && !this.peek ? 1 : 0, 9, dt); this.zoom = damp(this.zoom, this.close ? 1 : 0, 8, dt);
  },
  // the throttle: it stays where it is left. Pushed on past its stop it lights the burner; pulled all the way back and held there, the air brake comes out
  lever(I, dt) {
    const L = I.lever || 0; if (I.wheel) { const n = -Math.sign(I.wheel); if (n > 0 && this.thr >= 1) this.burn = true; else if (n < 0 && this.burn) this.burn = false; else this.thr = clamp(this.thr + n * 0.05, 0, 1); }
    if (L > 0) { if (this.thr < 1) { this.thr = Math.min(1, this.thr + L * 0.72 * dt); this.gate = 0.24; } else if ((this.gate -= dt) <= 0) this.burn = true; }
    else if (L < 0) { if (this.burn) { this.burn = false; this.gate = 0.28; } else if ((this.gate -= dt) <= 0) this.thr = Math.max(0, this.thr + L * 0.72 * dt); }
    else this.gate = 0; this.brake = !!I.airbrake || L < 0 && this.thr <= 0;
  },

  // what the jet does: every step of the fight
  fly(p, I, dt, W) {
    const c = p.ctl, J = p.spec, V = Math.max(60, p.V), a = Math.abs(this.y), e = 0.34 * a + 0.66 * a ** 2.2; c.hard = !!I.hard; p.pushing = false; p.push = this.y < 0; p.off = 0;
    pullUp(p, W, _p4.copy(p.f), 45); c.gun = !!I.gun; c.ab = this.burn || !!I.burn; c.thr = c.ab ? 1 : this.thr; c.brk = this.brake ? 1 : 0; c.glim = 99;      // (the jet only says that it is too low, it does nothing about it)
    // far outside the battle its autopilot turns it round
    const r = Math.hypot(p.pos.x - W.cx, p.pos.z - W.cz); this.auto = r > W.R * (this.auto ? 1.02 : 1.12); if (this.auto) { steerHand(p, _p4.set(W.cx - p.pos.x, clamp((2600 - p.pos.y) * 0.4, -3000, 3000), W.cz - p.pos.z).normalize()); this.calmStick(); return; }
    // back: as much G as the stick says, all it has at the end of its way. In the middle the nose stays where it is
    c.wx = this.y >= 0 ? lerp(e * J.gMax * G0 / V * 1.15, 1.25, ss(0.84, 1, a)) : -lerp(e * 4 * G0 / V * 1.15, 0.8, ss(0.84, 1, a)); c.roll = this.x; c.rud = this.ped;
  },
  calmStick() { this.mx = this.my = this.x = this.y = 0; },

  /* Where the eyes are. pos, q: the jet as it is drawn this frame. */
  place(p, pos, q, dt, t) {
    _p3.set(0, 0, -1).applyQuaternion(q); _p4.set(0, 1, 0).applyQuaternion(q); this.zoom = this.zoom || 0;
    // at rest the eyes take in the screens as well; in a hard turn they go up, to where the jet is going
    this.nod = damp(this.nod || 0, lerp(-0.055, 0.12, ss(2, 7.5, p.gs)) * (1 - this.zoom), 2.6, dt); headTo(_hq, this.hy, this.hp + this.nod * (1 - ss(0.2, 0.9, Math.abs(this.hy))));
    if (this.eyes > 0.01 && t) { _qi.copy(q).conjugate(); _p5.copy(t.rpos || t.pos).sub(pos).normalize().applyQuaternion(_qi); eyesTo(_hq2, _p5); _hq.slerp(_hq2, ss(0, 0.8, this.eyes)); }
    this.hq.slerp(_hq, 1 - Math.exp(-(this.peek ? 45 : 15) * dt)).normalize(); this.shaken(p, dt);
    const e = p.view.model.info.points.eye; Cockpit.at.set(e[0], e[1] + 0.02, e[2] - 0.15).applyQuaternion(q).add(pos); camera.quaternion.copy(q).multiply(this.hq); const look = Cam.look.set(0, 0, -1).applyQuaternion(camera.quaternion);
    // looking back, lean past the seat; leaning in, go closer to the glass; and under G the head sinks
    const r = _a.set(1, 0, 0).applyQuaternion(q), bk = ss(0.1, -0.7, look.dot(_p3)); this.duck = damp(this.duck || 0, Math.sign(r.dot(look)) * bk * 0.17, 6, dt); const n = this.amp; camera.position.copy(Cockpit.at).addScaledVector(r, this.duck).addScaledVector(_p3, Math.abs(this.duck) * 0.5 + 0.11 * this.zoom + wob(n) * 0.01).addScaledVector(_p4, clamp(p.gs * -0.005, -0.045, 0.02) + wob(n) * 0.012);
    if (n > 0.002) camera.quaternion.multiply(_dq.setFromEuler(_eu.set(wob(n) * 0.03, wob(n) * 0.03, wob(n) * 0.05)));
    Cam.f.copy(look); Cam.aim.copy(p.f); Cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); Cam.lookK = this.eyes; Cam.lean = 0; Cam.free.x = this.hy; Cam.free.y = this.hp; Cam.fov = damp(Cam.fov, (innerWidth < innerHeight ? 68 : 57) - 31 * this.zoom, 9, dt); Gfx.lens(Cam.fov); Cockpit.lean(q, dt);
  },
  // how much everything shakes: hits and shots, the wing about to let go, the burner
  shaken(p, dt) { Cam.shake = Math.max(0, Cam.shake - dt * 2.2); this.amp = (Cam.shake * Cam.shake * 0.55 + p.buf * 0.07 + p.abk * 0.014 + p.brk * ss(90, 250, p.V) * 0.03 + ss(0.93, 1, p.M) * ss(1.1, 1.02, p.M) * 0.10 + (p.gunOn ? 0.05 : 0)) * (settings.shakes && !settings.reduceFlash ? 1 : 0.15); },

  /* ---- who you know about ---- your own radar sees what is in front of you, your eyes what is near and not in a cloud. That is all T can pick from */
  RADAR: [14000, 60 * DEG], SIGHT: 2600,
  sees(p, q) { _p1.copy(q.pos).sub(p.pos); const d = _p1.length(), a = Math.acos(clamp(_p1.dot(p.f) / d, -1, 1)); return d < (p.kind === 'heli' ? 4500 : this.RADAR[0]) && a < this.RADAR[1] || d < this.SIGHT && !(q.hidden > 0.6) && _p1.dot(p.u) > -0.62 * d; },
  // the one you picked is gone from eyes and radar for too long: it has to be found again
  track(p, dt) { if (p.K.ground) { if (p.tgt && !p.tgt.alive) { p.tgt = null; p.lockT = 0; } return; } if (p.gt && (!p.gt.alive || p.gt.gone)) { p.gt = null; p.gLock = 0; p.gLocked = false; } const t = p.tgt; if (!t || !t.alive) { p.tgt = null; this.lost = 0; return; } this.lost = this.sees(p, t) ? 0 : (this.lost || 0) + dt; if (this.lost > 5) { p.tgt = null; p.lockT = 0; this.lost = 0; Hud.note('Lost sight of it', HC.dim, 2); } },
  // everybody who shows up on the screens: also those a friend is close to, he tells
  known(p, q, W) { if (q.team === p.team || q === p.tgt || this.sees(p, q)) return true; for (const f of W.air) if (f !== p && f.team === p.team && f.alive && !f.gone && f.pos.distanceToSquared(q.pos) < 9e6 && _p1.copy(q.pos).sub(f.pos).dot(f.f) > 0) return true; return false; }
};
const _hq = new Q4(), _hq2 = new Q4(), _hq3 = new Q4(), _he = new THREE.Euler(0, 0, 0, 'YXZ'), wob = a => (Math.random() + Math.random() - 1) * a;
// a head turned to the right by y and up by p
function headTo(out, y, p) { return out.setFromEuler(_he.set(p, -y, 0)); }
/* Eyes on something in direction d (in the jet's own axes). Round the sides the head turns on the neck; straight overhead it goes back instead, so that nothing
   spins when somebody flies over you. The neck doesn't go all the way round */
function eyesTo(out, d) {
  const y = clamp(Math.atan2(d.x, -d.z), -2.7, 2.7), p = Math.asin(clamp(d.y, -1, 1)); headTo(out, y, Math.max(p, -1.15)); const k = ss(0.8, 1.25, p); if (k <= 0) return out;
  _hq3.setFromUnitVectors(_a.set(0, 0, -1), _b.copy(d)); return out.slerp(_hq3, k);
}
