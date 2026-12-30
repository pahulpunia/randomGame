/* You in a tank. The mouse moves where you look, the turret follows as fast as it can, and the gun is laid for the distance by itself (a laser
   measures it), so a shell lands where the little circle is; how far to aim ahead of something that moves is up to you. Two views: from behind the
   tank, and through the sight (right button or wheel), which zooms. The rest of the game sees the same things here as in Cam (pilot.js).
   Realistic mode: you never leave the tank. You stand in the commander's hatch, or look through the sight, and nothing measures the distance for you: R does,
   once, for what is under the cross, and the gun stays laid for that (laid) until you measure again. */
'use strict';
const _u1 = v3(), _u2 = v3(), _u3 = v3(), _u4 = v3(), _u5 = v3(), _u6 = v3();
const Gunner = {
  ZOOMS: [1, 3.5, 7, 12], step: 0, last: 1, point: v3(), range: 800, onto: null, shown: v3(), landing: v3(), land: 0, will: null, back: 9, fov: 50, kick: 0, spread: 0, free: { x: 0, y: 0 }, sway: 0, laid: 600, laseT: 9,
  reset(p) { Cam.reset(p); Cam.aim.copy(p.f).setY(p.f.y * 0.5).normalize(); Cam.f.copy(Cam.aim); this.step = 0; this.last = 1; this.free.x = this.free.y = 0; this.point.copy(p.pos).addScaledVector(p.f, 600); this.range = 600; this.will = null; this.kick = 0; this.onto = null; this.fov = 50; this.back = 9; this.age = 0; this.laid = 600; this.laseT = 9; },
  // how far is what I look at? The gun is laid for that from now on
  lase(p) { if (this.open) { Hud.note('Nothing there to measure', HC.ink, 1.4); return; } this.laid = this.range; this.laseT = 0; Sound.ui('tick'); },
  get zoomed() { return this.step > 0; },
  zoom(d) { const n = clamp(this.step + d, 0, this.ZOOMS.length - 1); if (n === this.step) return; this.step = n; if (n) this.last = n; Sound.ui('tick'); },
  toggle() { this.step = this.step ? 0 : this.last; Sound.ui('tick'); },
  /* What the hands do: every frame. */
  hands(I, p, dt) { this.swing(I, dt, this, -0.62, p.spec.stream ? 1.46 : 0.62); },
  // (o: whose view it is, this one or a helicopter's; lo, hi: how far down and up)
  swing(I, dt, o, lo, hi) {
    const A = Cam.aim, F = o.free, turn = (x, y) => { const yaw = Math.atan2(A.x, -A.z) + x, pit = clamp(Math.asin(clamp(A.y, -1, 1)) + y, lo, hi); A.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)); };
    if (I.free) { F.x = clamp(F.x + I.ax * 1.4, -3.1, 3.1); F.y = clamp(F.y + I.ay * 1.4, -0.6, 0.6); } else { F.x = damp(F.x, 0, 9, dt); F.y = damp(F.y, 0, 9, dt); if (Input.loose && !o.zoomed) { const e = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.25) / 0.75; turn(e(Input.cx) * 1.7 * dt, -e(Input.cy) * 0.9 * dt); } else turn(I.ax, I.ay); }
    const slow = o.zoomed ? 0.9 / o.ZOOMS[o.step] : 1; if (I.lx || I.ly) turn(I.lx * 1.9 * slow * dt, I.ly * 1.1 * slow * dt); if (I.wheel) o.zoom(-I.wheel); if (I.drag) turn(I.drag[0], I.drag[1]);
  },
  /* What the tank should do: every step of the fight. */
  fly(p, I, dt) {
    const c = p.ctl, T = p.spec, k = p.tk; c.go = clamp((I.boost ? 1 : 0) - (I.brake ? 1 : 0) + (I.my || 0) * 1.2, -1, 1); c.turn = clamp((I.roll || 0) + (I.mx || 0) * 1.1, -1, 1); c.brake = !c.go; if (Math.abs(c.go) < 0.12) c.go = 0;
    const real = Game.real && !T.stream; gunLine(p, _u1, _u2); if (real) c.aim.copy(camera.position).addScaledVector(Cam.look, this.laid).sub(_u1); else c.aim.copy(this.point).sub(_u1); const d = c.aim.length(); c.aim.multiplyScalar(1 / Math.max(1, d)); c.fire = c.gun = false; if (T.stream) { c.gun = !!I.gun; c.over = 0; } else { c.fire = !!I.gun; c.over = holdOver(ROUNDS[T.rounds[k.round]], Math.min(d, 2600)); } c.round = Math.min(c.round, k.ammo.length - 1);
  },
  // what is under the cross: the ground, a house, a tank
  look(p, W) { const far = p.spec.stream ? 3000 : 2400, S = this.under(camera.position, Cam.look, this.zoomed ? 2 : this.back + 2.5, far, p, W); this.point.copy(camera.position).addScaledVector(Cam.look, S.t); this.onto = S.on; gunLine(p, _u5, _u6); this.range = this.point.distanceTo(_u5); this.open = S.t >= far; },
  under(at, dir, near, far, p, W) {
    const from = _u1.copy(at), d = _u2.copy(dir); let t = far, on = null; const F = W.field, y0 = from.y;
    for (let s = near, st = 3; s < far; s += st, st = Math.min(16, st * 1.045)) { const g = W.ground(from.x + d.x * s, from.z + d.z * s); if (y0 + d.y * s < g) { let a = s - st, b = s; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (y0 + d.y * m < W.ground(from.x + d.x * m, from.z + d.z * m)) b = m; else a = m; } t = b; break; } if (d.y > 0 && y0 + d.y * s > (F ? F.top : 400) + 30) break; }
    if (F) { _u3.copy(from).addScaledVector(d, near); _u4.copy(from).addScaledVector(d, t); const h = F.block(_u3, _u4); if (h) t = near + (t - near) * h.t; }
    for (const q of W.units) { if (q === p || q.gone || q.kind !== 'tank') continue; _u3.copy(q.pos).sub(from); const a = _u3.dot(d); if (a < near || a > t + 5) continue; const R = Armour.of(q.spec.id).R; if (_u3.addScaledVector(d, -a).lengthSq() > R * R) continue; _tq.copy(q.q).conjugate(); _u3.copy(from).sub(q.pos).applyQuaternion(_tq); _u4.copy(d).applyQuaternion(_tq); const e = Armour.through(Armour.of(q.spec.id), q.tk, [_u3.x, _u3.y, _u3.z], [_u4.x, _u4.y, _u4.z]).find(e => e.in); if (e && e.t < t) { t = e.t; on = q; } } return { t, on };
  },
  /* Where a shell fired right now would come down, and whether it would get through what it hits. */
  mark(p, W) {
    const T = p.spec; if (T.stream) { gunLine(p, _u1, _u2); this.landing.copy(_u1).addScaledVector(_u2, 1500); this.will = null; return; } const G = ROUNDS[T.rounds[p.tk.round]]; gunLine(p, _u1, _u2, 0, T.gun.len); const at = _u3.copy(_u1), v = _u4.copy(_u2).multiplyScalar(G.v).add(p.vel); let d = 0, hit = null; const F = W.field, q = _u5; this.will = null;
    for (let i = 0; i < 200 && d < 2600; i++) { const h = 16 / v.length(); q.copy(at); at.addScaledVector(v, h); v.multiplyScalar(1 - G.drag * v.length() * h); v.y -= G0 * h; d += 16; const g = W.ground(at.x, at.z), o = F && F.block(q, at); let e = 1; if (at.y < g) { const a = q.y - W.ground(q.x, q.z), b = g - at.y; e = clamp(a / (a + b || 1), 0, 1); hit = 'ground'; } if (o && o.t < e) { e = o.t; hit = o.o; } let on = null; for (const u of W.units) { if (u === p || u.gone || u.kind !== 'tank') continue; const R = Armour.of(u.spec.id).R + 9; if (u.pos.distanceToSquared(q) > R * R) continue; _tq.copy(u.q).conjugate(); const l = _u6.copy(at).sub(q).length(); _u6.multiplyScalar(1 / l).applyQuaternion(_tq); const D = [_u6.x, _u6.y, _u6.z]; _u6.copy(q).sub(u.pos).applyQuaternion(_tq); const L = Armour.through(Armour.of(u.spec.id), u.tk, [_u6.x, _u6.y, _u6.z], D), f = L.find(x => x.in); if (f && f.t < l * e && f.t > -1) { e = f.t / l; on = [u, L]; hit = u; } } if (hit) { at.lerpVectors(q, at, e); if (on) this.will = this.judge(on[0], on[1], G, d, p); break; } }
    this.landing.copy(at); this.hitOn = hit;
  },
  // 2: goes through, 1: maybe, 0: won't, -1: a friend
  judge(q, L, G, d, p) { if (q.team === p.team || !q.alive) return -1; if (G.k === 'he') return 1; let pen = G.pen * Math.pow(Math.exp(-G.drag * d), 1.35); for (const e of L) { const pl = e.S.planes[e.i], mm = pl[4]; if (!e.in || !mm) continue; const c = Math.abs(pl[0] * e.v[0] + pl[1] * e.v[1] + pl[2] * e.v[2]); if (e.S.k === 'track') { pen -= mm / Math.max(0.3, c); continue; } if (e.S.k === 'barrel') { pen -= 40; continue; } if (c < 0.42 && mm > G.cal * 0.28) return c < 0.28 ? 0 : 1; const eff = mm / Math.max(0.14, c); return pen > eff * 1.06 ? 2 : pen > eff * 0.94 ? 1 : 0; } return 0; },
  /* Where the camera is, every frame. pos, q: the tank as it is drawn. */
  place(p, pos, q, dt) {
    const T = p.spec, A = Armour.of(T.id), W = Game.world, hatch = Game.real && !this.step; this.laseT += dt; this.age = (this.age || 0) + dt; Cam.f.lerp(Cam.aim, 1 - Math.exp(-34 * dt)).normalize(); Cam.up.set(0, 1, 0); Cam.look.copy(Cam.f); if (Math.abs(this.free.x) > 0.001 || Math.abs(this.free.y) > 0.001) { const r = _u1.copy(Cam.look).cross(YUP).normalize(); Cam.look.applyQuaternion(_dq.setFromAxisAngle(r, this.free.y)).applyQuaternion(_dq.setFromAxisAngle(YUP, -this.free.x)); }
    const z = this.ZOOMS[this.step], fov = this.step ? 2 * Math.atan(Math.tan(24 * DEG) / z) / DEG : innerWidth < innerHeight ? 62 : 50; this.fov = this.step ? fov : damp(this.fov, fov, 14, dt); if (this.step) this.fov = fov; Cam.fov = this.fov; Cam.shake = Math.max(0, Cam.shake - dt * 2.2); const on = settings.shakes && !settings.reduceFlash ? 1 : 0.15, amp = Cam.shake * Cam.shake * 0.5 * on, n = () => (Math.random() + Math.random() - 1) * amp;
    if (p.view) p.view.hide = !!this.step; const top = (T.turret.at[2] - T.cg);
    if (this.step) { // the sight: up in the turret, beside the gun
      const h = [0, 0, 0]; Armour.outof(A, p.tk, TOWER, [T.gun.twin ? 0 : 0.35, top + 0.16, -0.45], false, h); camera.position.set(h[0], h[1], h[2]).applyQuaternion(q).add(pos); Land3D.mid = _mid.copy(camera.position).addScaledVector(Cam.look, clamp(this.range * 0.8, 40, 900));
    } else if (hatch) { // head and shoulders out of the hatch: the turret takes you along
      const h = [0, 0, 0], sway = Math.sin(this.age * 1.7) * 0.004 + n() * 0.05; Land3D.mid = null; Armour.outof(A, p.tk, TOWER, [T.stream ? 0 : 0.52, top + (T.stream ? 0.60 : 0.72), T.stream ? 0.62 : 0.22], false, h); camera.position.set(h[0], h[1] + sway, h[2]).applyQuaternion(q).add(pos); this.back = 1;
    } else {
      Land3D.mid = null; const flat = Math.hypot(Cam.look.x, Cam.look.z), far = T.size[0] * 1.02 + 2.4, lift = 1.7 + top * 0.25, f = _u2.copy(pos).addScaledVector(YUP, top + lift); let d = far; if (W && W.field) { _u3.copy(f).addScaledVector(Cam.look, -far - 0.8); const h = W.field.block(f, _u3); if (h && h.o.t !== 'tree') d = Math.max(1.5, h.t * (far + 0.8) - 0.8); } this.back = d < this.back ? damp(this.back, d, 22, dt) : damp(this.back, d, 4, dt); camera.position.copy(f).addScaledVector(Cam.look, -this.back); const g = groundAt(camera.position.x, camera.position.z) + 0.7; if (camera.position.y < g) camera.position.y = g; camera.position.x += n() * 0.35; camera.position.y += n() * 0.35;
    }
    _m4.lookAt(_a.set(0, 0, 0), Cam.look, YUP); camera.quaternion.setFromRotationMatrix(_m4); const k = p.tk.kick || 0; if (amp > 0.002 || k > 0.01) camera.quaternion.multiply(_dq.setFromEuler(_eu.set((n() * 0.05 + k * k * 0.013 * on) / Math.sqrt(z), n() * 0.05 / Math.sqrt(z), n() * 0.05 / z))); Gfx.lens(this.fov, this.step ? 1.2 : hatch ? 0.32 : 0.5); Gfx.near = this.step ? 6 : this.back; FU.uClear.value = this.step ? 5 : this.back + 3.5; camera.updateMatrixWorld();
    if (W) { this.look(p, W); this.mark(p, W); }
  },
  // point something out to everybody on your side: the enemy nearest the cross, or the place under it
  spot(p, W, V = this, by = p) {      // (V: whose view, by: who says so)
    let best = null, top = V.zoomed ? 0.03 : 0.06; for (const q of W.units) { if (!q.alive || q.gone || q.team === p.team || q.seenBy === false) continue; _u1.copy(q.pos).sub(camera.position); const d = _u1.length(), a = Math.acos(clamp(_u1.dot(Cam.look) / d, -1, 1)); if (a - 3 / d < top && W.sees(_u2.copy(p.pos).addScaledVector(YUP, 1.6), _u3.copy(q.pos).addScaledVector(YUP, 0.6))) { top = a - 3 / d; best = q; } } if (!best && V.open) return null; return W.spot(by, best, best ? null : V.point);
  },
  leave(p) { Land3D.mid = null; FU.uClear.value = 0; if (p && p.view) p.view.hide = false; }
};
const _mid = v3();
