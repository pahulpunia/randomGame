/* You in the front seat of a helicopter that somebody else flies: a friend, or a computer when you play alone. The gun under the nose looks where you look, and the
   guided missiles are yours (World.board, second in sim.js). The view is the pilot's own (hover.js): from behind, or through the sight. In realistic mode you
   sit in the front seat (Cockpit.fore) and your neck only goes so far round. */
'use strict';
const Mate = {
  hq: new Q4(), LIM: [150 * DEG, -62 * DEG, 74 * DEG],
  get sight() { return Hover.step > 0; },
  reset(p) { Hover.reset(p); Hover.far = false; this.was = false; },
  hands(I, p, dt) { if (this.sight && I.free) I.free = false; Gunner.swing(I, dt, Hover, -1.25, 0.85); if (Game.real && !this.sight) this.neck(p); },
  // no further round than a neck goes: the machine takes the view along then
  neck(p) {
    const q = p.rq || p.q, a = _u1.copy(Cam.aim).applyQuaternion(_dq.copy(q).conjugate()), yaw = Math.atan2(a.x, -a.z), pit = Math.asin(clamp(a.y, -1, 1)), y = clamp(yaw, -this.LIM[0], this.LIM[0]), x = clamp(pit, this.LIM[1], this.LIM[2]); if (y === yaw && x === pit) return;
    Cam.aim.set(Math.sin(y) * Math.cos(x), Math.sin(x), -Math.cos(y) * Math.cos(x)).applyQuaternion(q);
  },
  // what the hands do: every step of the fight
  fly(p, I) { const M = p.mate; M.at.copy(Hover.point); M.gun = !!I.gun; M.drop = !!I.loose; },
  place(p, pos, q, dt) {
    if (!Game.real || this.sight) { this.was = false; Hover.place(p, pos, q, dt); return; } if (!this.was) { this.was = true; if (p.view) p.view.hide = false; FU.uClear.value = 0; Land3D.mid = null; }
    if (Game.down) { const D = Game.down; if (D.q) { _dq.copy(q).multiply(_qi.copy(D.q).conjugate()); Cam.aim.applyQuaternion(_dq).normalize(); Cam.f.applyQuaternion(_dq); } D.q = (D.q || new Q4()).copy(q); } /* (tumbling: the head goes round with the seat) */ Cam.f.lerp(Cam.aim, 1 - Math.exp(-34 * dt)).normalize(); const look = Cam.look.copy(Cam.f), e = p.view.model.info.points.eye, S = p.spec.front; Cam.shake = Math.max(0, Cam.shake - dt * 2.2); const n = (Cam.shake * Cam.shake * 0.5 + (p.gunOn ? 0.06 : 0) + p.hl.mast * 0.12 + 0.006) * (settings.shakes && !settings.reduceFlash ? 1 : 0.15), F = Hover.free;
    if (Math.abs(F.x) > 0.001 || Math.abs(F.y) > 0.001) { const r = _u1.copy(look).cross(YUP).normalize(); look.applyQuaternion(_dq.setFromAxisAngle(r, F.y)).applyQuaternion(_dq.setFromAxisAngle(YUP, -F.x)); }
    // the head stays half upright when the machine leans
    const up = _u2.set(0, 1, 0).applyQuaternion(q); if (!Game.down) up.add(YUP).normalize(); Cockpit.at.set(e[0], e[1] + S[0], e[2] + S[1]).applyQuaternion(q).add(pos); Cockpit.at.y = Math.max(Cockpit.at.y, groundAt(Cockpit.at.x, Cockpit.at.z) + 0.7); camera.position.copy(Cockpit.at).addScaledVector(up, clamp((p.gs - 1) * -0.02, -0.03, 0.02) + wob(n) * 0.012);
    _m4.lookAt(_a.set(0, 0, 0), look, up); camera.quaternion.setFromRotationMatrix(_m4); if (n > 0.004) camera.quaternion.multiply(_dq.setFromEuler(_he.set(wob(n) * 0.022, wob(n) * 0.022, wob(n) * 0.03))); Cam.up.copy(up);
    Hover.fov = Cam.fov = damp(Cam.fov, innerWidth < innerHeight ? 72 : 62, 9, dt); Gfx.lens(Cam.fov, 0.5); Gfx.near = 1; Cockpit.lean(q, dt, 0.5); camera.updateMatrixWorld(); if (Game.world) Hover.look(p, Game.world);
  },
  leave(p) { this.was = false; Hover.leave(p); },

  // T: the next one that somebody can see, the nearest to the cross first. Space: a missile, once it says LOCK
  next(p, w) { const M = p.mate; M.gt = nextGround(p, w, Cam.look, M.gt); M.gLock = 0; M.gLocked = false; Game.gtKeep = w.t + 6; Sound.ui('tick'); },
  tap(t, p, w) {
    const M = p.mate; switch (t) {
      case 'alt': case 'view': Hover.toggle(); return; case 'zoom': Hover.zoom(1); return; case 'mark': Game.tellMark(); return; case 'next': case 'look': this.next(p, w); return; case 'pause': Game.pause(true); return;
      case 'missile': if (!(p.store.agm > 0)) Hud.note(p.load.agm ? 'No ground missiles left: new ones are on their way' : 'No ground missiles on board', HC.warn, 2.6); else if (!M.gLocked) Hud.note(M.gt ? `No lock: ${TankHud.why(p, M.gt, M) || 'keep looking at it'}` : 'Nothing to lock on to: look for a mark', HC.ink, 1.8); return;
      case 'flare': Hud.note(p.pilot && !p.remote ? 'The pilot does that' : 'That is up to the pilot', HC.dim, 1.8); return;
    }
  },

  /* A little dial with the helicopter on it, nose up: which way somebody looks from there, and how far round the missiles' sight goes. (The gunner sees which
     way the nose points, the pilot where the gunner looks) */
  dial(H, p, x, y, s, dir, word, col) {
    const c = H.x, r = 25 * s, a = wrapPi(Math.atan2(dir.x, -dir.z) - Math.atan2(p.f.x, -p.f.z)), lim = p.spec.sight * DEG, out = Math.abs(a) > lim; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(4,16,10,.5)'; c.fill();
    c.beginPath(); c.arc(x, y, r, -Math.PI / 2 - lim, -Math.PI / 2 + lim); c.strokeStyle = out ? HC.warn : HC.dim; c.lineWidth = 2 * s; c.stroke(); H.ink(out ? HC.warn : col, 2.2 * s, c => { c.moveTo(x + Math.sin(a) * 9 * s, y - Math.cos(a) * 9 * s); c.lineTo(x + Math.sin(a) * (r + 4 * s), y - Math.cos(a) * (r + 4 * s)); });
    c.beginPath(); c.moveTo(x, y - 8 * s); c.lineTo(x + 5 * s, y + 6 * s); c.lineTo(x, y + 3 * s); c.lineTo(x - 5 * s, y + 6 * s); c.closePath(); c.fillStyle = HC.white; c.fill(); if (word) H.text(word, x, y + r + 13 * s, 12 * s, out ? HC.warn : HC.ink, 'center', false);
  },
  // for the pilot: where the one in front looks, and what he has picked
  eyes(H, p, s) {
    const M = p.mate, o = _o1, c = H.x; if (!M || M.mine) return; const q = M.gt && M.gt.alive && !M.gt.gone ? M.gt : null; H.at(q ? q.rpos || q.pos : M.at, o); if (o.on && o.front) { const r = q ? 15 * s : 8 * s, col = M.gLocked ? HC.hot : HC.friend; c.globalAlpha = 0.9; H.ink(col, 1.8 * s, c => { for (const k of [-1, 1]) { c.moveTo(o.x + k * r, o.y - r * 0.6); c.lineTo(o.x + k * r * 1.5, o.y); c.lineTo(o.x + k * r, o.y + r * 0.6); } if (!q) { c.moveTo(o.x + 1.5 * s, o.y); c.arc(o.x, o.y, 1.5 * s, 0, TAU); } }); H.text(M.unit.name + (M.gLocked ? ': LOCK' : ''), o.x, o.y + r + 12 * s, 11.5 * s, col, 'center', false); c.globalAlpha = 1; }
  }
};
