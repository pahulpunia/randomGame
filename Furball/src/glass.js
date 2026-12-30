/* Realistic mode: what a jet's pilot can read. Nothing lies over the picture any more. Speed, height and weapons, the horizon, where the jet is really going
   and the enemy you picked are drawn on the sight glass in front of you, and only there: look away and they are gone. (Near-future jets have a helmet that
   shows the main things wherever you look.) The mark in the corner of the screen is your hand on the stick and the throttle, because a mouse can't be felt.
   The screens under the glass are in cockpit.js. Everything on the glass is measured in degrees from the nose, 20 units to the degree, x right, y down. */
'use strict';
const Glass = {
  INK: '#8dffab', px: 15, O: {}, X: {}, Y: {}, o: {}, q: {}, told: 0, was: '',
  draw(H, G, dt, flash) {
    const p = G.me, c = H.x, s = H.s, b = G.world.baseOf(p); H.hurts.length = 0;
    // over a battlefield: which way the line is behind which there are new weapons and repairs, when it has too little of either
    { const S = p.store, K = S ? LOADS.filter(k => k !== 'heat' && p.load[k]) : [], need = b && (K.length && !K.some(k => S[k] > 0) || p.hp < p.hpMax * 0.6 || p.dmg.weak); this.home = !b ? '' : p.homeT > 0 ? 'LOADING' : need ? `HOME ${b.s > 0 ? '180' : '000'} ${this.range(Math.max(0, (b.z - p.pos.z) * b.s))}` : ''; } H.hitT = 0; this.H = H; this.flash = flash; this.px = H.h / (2 * Math.tan(camera.fov * DEG / 2)) * DEG; this.inbound(G, p); if (this.away(flash)) return;
    const tiny = this.px < 9;             // (a small phone: letters on the glass would be too small to read)
    if (this.window(p)) { c.save(); c.clip(); this.far(G, p); if (!tiny && this.into(p)) this.near(G, p); c.restore(); }
    else if (p.spec.gen === 'Near future') { c.save(); this.far(G, p, true); if (!tiny) this.helmet(G, p); c.restore(); }
    this.friends(G, p); if (Input.touch) { if (tiny) H.data(G, p, s); H.radar(G, s, H.low ? [24 * s, 24 * s + H.low] : null); } else { const T = Stick, ab = p.ctl.ab; this.hand(dt, T, T.thr, ab, T.brake ? 'Air brake' : ab ? 'Afterburner' : `${Math.round(T.thr * 100)}%`, ab || T.brake); }
    if (G.outside) { H.big(Stick.auto ? 'Turning back' : 'Turn back', H.w / 2, H.h * 0.24, 30 * s, HC.warn); H.text(Stick.auto ? 'The autopilot has it until you are in the fight again' : 'You are leaving the fight', H.w / 2, H.h * 0.24 + 25 * s, 13 * s, HC.white, 'center'); }
  },
  // the score is only up there when it has just changed, near the end, or while Tab is held
  score(G, dt) { const B = G.battle, L = B && !B.zones && B.scoreline && B.scoreline(), k = B && B.zones ? B.zones.map(z => z.own).join() + (B.orders && B.orders[G.me.team] ? 'o' : '') : L && L.teams ? L.teams.map(t => t.n).join() : ''; if (k !== this.was) { this.was = k; this.told = 4.5; } this.told = Math.max(0, this.told - dt); return this.told > 0 || !!(G.I && G.I.score) || !!(L && L.last) || !!(B && B.zones && B.left < 60); },
  // the nearest missile on its way to me: for the warnings (Game.warn), and the text on the glass
  inbound(G, p) { let d = 1e9; this.msl = null; for (const m of G.world.missiles) if (m.tgt === p && !m.lost) { const e = m.pos.distanceTo(p.pos); if (e < d) { d = e; this.msl = m; } } G.warn = this.msl ? d : 0; },

  // ---- drawing ---- lines and letters glow green, with just enough dark round them to be read against a cloud
  line(w, f, col = this.INK) { const c = this.H.x; c.beginPath(); f(c); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,28,12,.34)'; c.lineWidth = w * 2.6; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); },
  say(t, x, y, z, al = 'left', col = this.INK, bold = true) { const c = this.H.x; c.font = `${bold ? 700 : 400} ${z}px B612, "Segoe UI", sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = z * 0.26; c.strokeStyle = 'rgba(0,28,12,.34)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); },
  // a box round something, only its corners so that it can still be seen (thin: out of sight just now)
  box4(x, y, r, w, thin) { const e = r * (thin ? 0.25 : 0.6); this.line(w, c => { for (const i of [-1, 1]) for (const j of [-1, 1]) { c.moveTo(x + i * r, y + j * (r - e)); c.lineTo(x + i * r, y + j * r); c.lineTo(x + i * (r - e), y + j * r); } }); },
  // the outline of the glass on the screen, as a path. False when it is out of view
  window(p) { const c = this.H.x, o = this.o, q = p.rq || p.q; let ok = true; this.box = [1e9, 1e9, -1e9, -1e9]; c.beginPath(); Cockpit.GLASS.forEach((g, i) => { _gl1.set(...g).applyQuaternion(q).add(Cockpit.at); this.H.at(_gl1, o); if (!o.front) ok = false; i ? c.lineTo(o.x, o.y) : c.moveTo(o.x, o.y); const b = this.box; b[0] = Math.min(b[0], o.x); b[1] = Math.min(b[1], o.y); b[2] = Math.max(b[2], o.x); b[3] = Math.max(b[3], o.y); }); c.closePath(); const b = this.box; return ok && b[2] > 0 && b[0] < this.H.w && b[3] > 0 && b[1] < this.H.h; },
  // a place x to the right of the nose and y above it (degrees), far away
  off(p, x, y, o) { return this.H.at(_gl1.set(Math.tan(x * DEG), Math.tan(y * DEG), -1).applyQuaternion(p.rq || p.q).multiplyScalar(2000).add(camera.position), o); },
  // from here on the canvas is the glass
  into(p) { const O = this.off(p, 0, 0, this.O), X = this.off(p, 1, 0, this.X), Y = this.off(p, 0, -1, this.Y); if (!O.front || !X.front || !Y.front) return false; this.H.x.transform((X.x - O.x) / 20, (X.y - O.y) / 20, (Y.x - O.x) / 20, (Y.y - O.y) / 20, O.x, O.y); return true; },
  way(p, d, o) { return this.H.at(_gl1.copy(d).multiplyScalar(2000).add(camera.position), o); },

  // ---- things out there ----
  far(G, p, eyes) {
    const H = this.H, c = H.x, k = this.px, o = this.o, q = this.q, w = Math.max(1.3, k * 0.095), t = p.tgt && p.tgt.alive ? p.tgt : null;
    if (!eyes) {
      this.ladder(p, k, w); this.way(p, p.vh, o); if (o.front) this.line(w * 1.15, c => { const r = k * 0.42; c.arc(o.x, o.y, r, 0, TAU); c.moveTo(o.x + r, o.y); c.lineTo(o.x + r * 2.5, o.y); c.moveTo(o.x - r, o.y); c.lineTo(o.x - r * 2.5, o.y); c.moveTo(o.x, o.y - r); c.lineTo(o.x, o.y - r * 2.1); });
      if (p.store) this.drops(G, p, k, w);
    }
    if (!t) return; const d = t.pos.distanceTo(p.pos), lost = !Stick.sees(p, t); H.at(t.rpos || t.pos, o); if (!o.front) return; const tx = o.x, ty = o.y, r = Math.max(k * 0.5, t.spec.span * 0.62 / d * k / DEG);
    this.box4(tx, ty, r, w * 1.1, lost);
    // the seeker's eye goes from the nose to the target while it takes hold
    const N = GUNS[p.spec.gun], reach = N.reach * 1.1, near = d < reach && offNose(p, t) < 0.6 && !(t.hidden > 0.6); if (p.lockT > 0.02 && p.msl > 0 && !(p.store && p.arm !== 'heat') && (p.locked || !near || d > 600)) { this.way(p, p.f, q); const f = ss(0, 1, p.lockT), x = lerp(q.x, tx, f), y = lerp(q.y, ty, f), a = p.locked ? r * 1.7 : lerp(k * 1.5, r * 1.8, f); if (!p.locked || H.blink % 0.3 < 0.22) this.line(w * (p.locked ? 1.7 : 1.1), c => { c.moveTo(x, y - a); c.lineTo(x + a, y); c.lineTo(x, y + a); c.lineTo(x - a, y); c.closePath(); }); }
    /* The gun sight: the circle is where your shells would pass him if you fired now. Put it on him. The thick part of its rim says how far away he is:
       all the way round is as far as the gun reaches */
    if (near) {
      leadDir(p, t, N, _gl2); const hot = Math.acos(clamp(_gl2.dot(p.f), -1, 1)) < Math.atan(7 / d) + 0.006; _gl3.copy(t.rpos || t.pos).sub(p.rpos || p.pos).normalize().add(p.f).sub(_gl2).normalize(); this.way(p, _gl3, q);
      if (q.front) { const R = k * 1.25; this.line(w * 0.9, c => c.arc(q.x, q.y, R, 0, TAU)); this.line(w * 2.3, c => c.arc(q.x, q.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(d / reach, 0.02, 1))); this.line(w * 1.6, c => { c.moveTo(q.x - 0.5, q.y); c.lineTo(q.x + 0.5, q.y); }); if (hot && this.flash) this.say('SHOOT', q.x, q.y + R + k * 0.85, k * 0.95, 'center'); }
    }
  },
  // the horizon and the lines above and below it, every 5 degrees
  ladder(p, k, w) {
    const h = Math.atan2(p.f.x, -p.f.z), now = Math.asin(clamp(p.f.y, -1, 1)), o = this.o, P = (e, a) => { _gl1.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(2000).add(camera.position); this.H.at(_gl1, o); return o.front ? [o.x, o.y] : null; }, c = Math.max(0.16, Math.cos(now)), x = this.H.x;
    for (let d = -85; d <= 85; d += 5) { const e = d * DEG; if (e - now > 0.062 || e - now < -0.26) continue; const w0 = 0.020 / c, w1 = (d ? 0.062 : 0.115) / c; for (const s of [-1, 1]) { const a = P(e, h + s * w0), b = P(e, h + s * w1); if (!a || !b) continue; if (d < 0) x.setLineDash([k * 0.4, k * 0.34]); this.line(w * (d ? 0.9 : 1.1), c => { c.moveTo(...a); c.lineTo(...b); }); x.setLineDash([]); if (d) { const t = P(e, h + s * (w1 + 0.012 / c)); if (t) this.say(String(Math.abs(d)), t[0], t[1], k * 0.62, 'center'); } } }
  },

  // ---- what stays put on the glass ----
  near(G, p) {
    const H = this.H, c = H.x, J = p.spec, t = p.tgt && p.tgt.alive ? p.tgt : null, us = settings.units === 'us', L = -170, R = 170, big = 19, z = 14.5, w = 1.9, S = (a, x, y, k = z, al) => this.say(a, x, y, k, al);
    // the gun's cross, where the nose points
    this.line(w, c => { c.moveTo(-17, 0); c.lineTo(-8, 0); c.moveTo(8, 0); c.lineTo(17, 0); c.moveTo(0, -17); c.lineTo(0, -8); });
    // heading along the top: what is in the middle is where the nose points
    const hd = (Math.atan2(p.f.x, -p.f.z) / DEG + 360) % 360, y0 = -88; for (let i = -3; i <= 3; i++) { const a = Math.round(hd / 10) * 10 + i * 10, x = (a - hd) * 4.6; if (Math.abs(x) > 112) continue; this.line(w * 0.8, c => { c.moveTo(x, y0); c.lineTo(x, y0 + 7); }); S(String(((a / 10 % 36) + 36) % 36).padStart(2, '0'), x, y0 - 10, 13, 'center'); } this.line(w * 0.9, c => { c.moveTo(-6, y0 + 18); c.lineTo(0, y0 + 10); c.lineTo(6, y0 + 18); });
    // speed on the left, height on the right
    const slow = p.V < J.vc * 0.5; if (!slow || this.flash) S(String(Units.speed(p.V)), L, 32, big, 'left'); S(p.M.toFixed(2), L, 56, z); S(p.gs.toFixed(1) + ' G', L, 76, z); if (p.brk > 0.3) S('BRAKE', L, 96, z); else S(p.abk > 0.4 ? 'BURNER' : Math.round(p.pow * 100) + '%', L, 96, z);
    S(Units.alt(p.pos.y).toLocaleString('en-US'), R, 32, big, 'right'); if (p.agl < 1500) S('R ' + Units.alt(p.agl).toLocaleString('en-US'), R, 56, z, 'right'); if (this.home) S(this.home, R, 76, z, 'right');
    // weapons
    const A = p.store ? p.arm : 'heat', n = A === 'heat' ? p.msl : p.store[A], hold = A === 'heat' ? p.locked : A === 'agm' && p.gLocked; S({ heat: 'HEAT ', agm: 'GROUND ', rkt: 'ROCKETS ', bomb: 'BOMBS ' }[A] + n, R, 142, z, 'right'); S('GUN ' + Math.round(p.ammo), R, 162, z, 'right'); S('FLARES ' + p.flr, R, 182, z, 'right'); if (hold && H.blink % 0.5 < 0.36) S('LOCK', R, 118, 17, 'right');
    // the one you picked: how far, how fast it comes nearer, and which way to turn when it isn't on the glass
    if (t) {
      const d = t.pos.distanceTo(p.pos), v = Math.round(_gl2.copy(t.pos).sub(p.pos).normalize().dot(_gl3.copy(p.vel).sub(t.vel)) * (us ? 1.944 : 3.6) / 10) * 10; S(t.spec.n, L, 142, z); S(this.range(d), L, 162, z); S((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), L, 182, z);
      _qi.copy(p.rq || p.q).conjugate(); const e = _gl2.copy(t.rpos || t.pos).sub(p.rpos || p.pos).normalize().applyQuaternion(_qi), a = Math.acos(clamp(-e.z, -1, 1)) / DEG, l = Math.hypot(e.x, e.y) || 1; if (a > 8 || -e.y / l * a * 20 > 230) { const x = e.x / l, y = -e.y / l; this.line(w * 1.2, c => { c.moveTo(x * 26, y * 26); c.lineTo(x * 66, y * 66); }); S(String(Math.round(a)), x * 82, y * 80, z, 'center'); }
    }
    // the warnings
    if (p.pulling) { if (this.flash) this.line(4, c => { c.moveTo(-88, -78); c.lineTo(88, 150); c.moveTo(88, -78); c.lineTo(-88, 150); }); S('PULL UP', 0, 60, 24, 'center'); }
    else if (this.msl && this.flash) S('MISSILE', 0, 112, 24, 'center'); else if (slow && this.flash) S('SPEED', 0, 112, 22, 'center'); else if (p.ammo <= 0 && p.msl <= 0 && H.blink % 1 < 0.6) S('EMPTY', 0, 112, 17, 'center');
  },
  // the same in short, in front of the eyes: a helmet that shows it wherever you look
  helmet(G, p) {
    const H = this.H, c = H.x, k = this.px / 20, z = 15, S = (a, x, y, k = z, al) => this.say(a, x, y, k, al), t = p.tgt && p.tgt.alive ? p.tgt : null; c.translate(H.w / 2, H.h / 2); c.scale(k, k); this.line(1.8, c => { c.moveTo(-8, 0); c.lineTo(8, 0); c.moveTo(0, -8); c.lineTo(0, 8); });
    S(String(Units.speed(p.V)), -205, 0, 18, 'left'); S(p.gs.toFixed(1) + ' G', -205, 22); S(Units.alt(p.pos.y).toLocaleString('en-US'), 205, 0, 18, 'right'); if (p.agl < 1500) S('R ' + Units.alt(p.agl).toLocaleString('en-US'), 205, 22, z, 'right'); S('HEAT ' + p.msl, 205, 44, z, 'right'); if (p.locked && H.blink % 0.5 < 0.36) S('LOCK', 205, 64, 17, 'right'); if (t) S(Units.dist(t.pos.distanceTo(p.pos)), -205, 44);
    if (p.pulling && this.flash) S('PULL UP', 0, 70, 24, 'center'); else if (this.msl && this.flash) S('MISSILE', 0, 70, 24, 'center');
    // where the nose is, from here
    _gl2.copy(p.f).applyQuaternion(_qi.copy(camera.quaternion).conjugate()); const l = Math.hypot(_gl2.x, _gl2.y) || 1, x = _gl2.x / l, y = -_gl2.y / l; this.line(2, c => { c.moveTo(x * 112, y * 112); c.lineTo(x * 134, y * 134); c.moveTo(x * 122 - y * 7, y * 122 + x * 7); c.lineTo(x * 134, y * 134); c.lineTo(x * 122 + y * 7, y * 122 - x * 7); });
  },
  // rockets, bombs and ground missiles
  drops(G, p, k, w) {
    const A = p.arm, S = p.store, W = G.world, o = this.o, q = this.q, g = p.gt && p.gt.alive && !p.gt.gone ? p.gt : null; if (A === 'heat') return;
    if (g) { const d = g.pos.distanceTo(p.pos); this.H.at(g.rpos || g.pos, o); if (o.front) { const r = Math.max(k * 0.45, 5 / d * k / DEG), x = o.x, y = o.y; this.box4(x, y, r, w * 1.1); this.say(Units.dist(d), x, y + r + k * 0.6, k * 0.7, 'center'); if (A === 'agm' && p.gLock > 0.02 && S.agm > 0) { this.way(p, p.f, q); const f = ss(0, 1, p.gLock), X = lerp(q.x, x, f), Y = lerp(q.y, y, f), a = p.gLocked ? r * 1.7 : lerp(k * 1.5, r * 1.8, f); this.line(w * (p.gLocked ? 1.7 : 1.1), c => { c.moveTo(X, Y - a); c.lineTo(X + a, Y); c.lineTo(X, Y + a); c.lineTo(X - a, Y); c.closePath(); }); } } }
    if ((A === 'rkt' || A === 'bomb') && S[A] > 0) { const t = fallAt(p, A, W, _gl3); if (t === null) return; this.H.at(_gl3, q); if (!q.front) return; const x = q.x, y = q.y; this.line(w * 1.1, c => { c.arc(x, y, k * 0.8, 0, TAU); }); this.line(w * 1.6, c => { c.moveTo(x - 0.5, y); c.lineTo(x + 0.5, y); }); if (A === 'bomb') { this.way(p, p.vh, o); if (o.front) this.line(w * 0.9, c => { c.moveTo(o.x, o.y); c.lineTo(x, y - k * 0.8); }); } }
  },
  // friends you are looking at, when they are close
  friends(G, p) { const H = this.H, o = this.o; for (const f of G.world.units) { if (f === p || f.team !== p.team || !f.alive || f.gone || f.spec.camp) continue; const d = f.pos.distanceTo(p.pos), far = (f.human ? 2600 : 900) * (f.K.ground ? 0.8 : 1); if (d > far || f.hidden > 0.6) continue; H.at(f.rpos || f.pos, o); if (!o.on || !o.front || Math.hypot(o.x - H.w / 2, o.y - H.h / 2) > this.px * 13) continue; H.x.globalAlpha = 0.85 * ss(far, far * 0.7, d); H.text(f.name, o.x, o.y + (12 + 700 / Math.max(50, d)) * H.s, 12 * H.s, HC.friend, 'center', false); H.x.globalAlpha = 1; } },

  // how far, as finely as a gun needs it
  range: d => settings.units === 'us' && d < 1600 ? (Math.round(d * 3.2808 / 100) * 100).toLocaleString('en-US') + ' ft' : Units.dist(d),

  // eyes on the map (Cockpit.lean): nothing in front of it, except that a missile is on its way
  away(flash) { if (!(Cockpit.k > 0.4)) return false; const H = this.H; if (this.msl && flash) H.big('MISSILE', H.w / 2, H.h * 0.5, 34 * H.s, HC.hot); return true; },
  // ---- your hand ---- the stick as seen from above (back is down), the pedals under it, the lever beside it (k: how far up. A jet's goes past a stop: past)
  hand(dt, T, k, past, words, loud) {
    const H = this.H, c = H.x, s = H.s, z = 84 * s, X = 58 * s, Y = H.h - 40 * s - z, busy = Math.abs(T.x) + Math.abs(T.y) > 0.02 || loud; this.lit = damp(this.lit || 0, busy ? 0.95 : 0.5, 6, dt); c.globalAlpha = this.lit; c.fillStyle = 'rgba(4,18,10,.42)'; c.fillRect(X, Y, z, z); c.fillRect(X - 24 * s, Y, 10 * s, z); c.fillRect(X, Y + z + 7 * s, z, 6 * s);
    const cx = X + z / 2, cy = Y + z / 2, x = cx + T.x * z / 2, y = cy + T.y * z / 2; c.lineWidth = 1; c.strokeStyle = 'rgba(160,255,180,.45)'; c.strokeRect(X, Y, z, z); c.strokeRect(X - 24 * s, Y, 10 * s, z); c.beginPath(); c.moveTo(cx, Y); c.lineTo(cx, Y + z); c.moveTo(X, cy); c.lineTo(X + z, cy); c.stroke();
    H.ink(HC.ink, 1.6 * s, c => { c.moveTo(cx, cy); c.lineTo(x, y); }); c.beginPath(); c.arc(x, y, 5 * s, 0, TAU); c.fillStyle = Math.abs(T.y) > 0.97 ? HC.warn : HC.ink; c.fill(); c.lineWidth = 2; c.strokeStyle = HC.dark; c.stroke();
    // the lever: green up to its stop, amber past it
    const jet = past !== undefined, ab = past, top = Y + (jet ? z * 0.18 : 1.5 * s), h = (Y + z - top) * k; c.fillStyle = HC.ink; c.fillRect(X - 22.5 * s, Y + z - h, 7 * s, h); if (ab) { c.fillStyle = HC.warn; c.fillRect(X - 22.5 * s, Y + 1.5 * s, 7 * s, top - Y - 1.5 * s); } c.fillStyle = HC.white; c.fillRect(X - 27 * s, (ab ? Y + 3 * s : Y + z - h) - 1.5 * s, 16 * s, 3 * s); if (jet) { c.fillStyle = 'rgba(160,255,180,.7)'; c.fillRect(X - 26 * s, top - 0.5, 14 * s, 1); } c.fillStyle = HC.ink; const w = T.ped * z / 2; c.fillRect(Math.min(cx, cx + w), Y + z + 8 * s, Math.abs(w), 4 * s); c.fillRect(cx - 1, Y + z + 5 * s, 2, 10 * s);
    H.text(words, X - 26 * s, Y - 12 * s, 12 * s, loud ? HC.warn : HC.ink, 'left'); c.globalAlpha = 1;
  }
};

/* Realistic mode in a helicopter: a small glass in front of one eye that goes wherever you look. The cross is where the eyes point, and with them the gun (the
   little circle is where it has got to). Heading along the top, the engines' power and the speed on the left, the height above the ground and how fast that changes
   on the right. Slow, the line from the cross says which way it drifts and the ball where that will be in a moment: hold the ball in the middle and it hovers.
   Units: 1 is a pixel on a screen 820 high */
const Monocle = {
  draw(H, G, dt, flash) {
    const p = G.me, c = H.x, s = H.s, cx = H.w / 2, cy = H.h / 2, L = Glass, T = Cyclic, hl = p.hl, front = G.gunner, his = p.mate && !front, M = G.hand, w = 1.7, us = settings.units === 'us', sight = T.sight; L.H = H; L.flash = flash; L.px = H.h / (2 * Math.tan(camera.fov * DEG / 2)) * DEG; H.hurts.length = 0; H.hitT = 0; L.inbound(G, p); if (!sight && L.away(flash)) return; if (sight) HeliHud.sight(H, s);
    const S = (a, x, y, z = 14, al = 'left', col) => L.say(a, x, y, z, al, col), wide = Math.min(1, H.w / (780 * s)), X = (Input.touch ? 240 : 290) * wide;
    c.save(); this.out(G, p, s); c.translate(cx, cy); c.scale(s, s);
    L.line(w, c => { for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x * 8, y * 8); c.lineTo(x * 20, y * 20); } });
    if (!sight) {
      // heading: where the nose points, and a mark for where the eyes do
      const hd = (Math.atan2(p.f.x, -p.f.z) / DEG + 360) % 360, y0 = -Math.min(238, H.h / s / 2 - 100), eyes = wrapPi(Math.atan2(Cam.look.x, -Cam.look.z) - hd * DEG) / DEG; for (let i = -4; i <= 4; i++) { const a = Math.round(hd / 10) * 10 + i * 10, x = (a - hd) * 5; if (Math.abs(x) > 172 * wide) continue; const d = ((a % 360) + 360) % 360, big = d % 30 === 0; L.line(w * 0.8, c => { c.moveTo(x, y0); c.lineTo(x, y0 + (big ? 9 : 5)); }); if (big) S(d % 90 ? String(d / 10).padStart(2, '0') : 'NESW'[d / 90], x, y0 - 11, 13, 'center'); } L.line(w, c => { c.moveTo(-6, y0 + 21); c.lineTo(0, y0 + 13); c.lineTo(6, y0 + 21); }); { const x = clamp(eyes * 5, -172 * wide, 172 * wide); if (Math.abs(eyes) > 2) L.line(w * 1.6, c => { c.moveTo(x, y0 - 22); c.lineTo(x, y0 - 28); }); }
      // power, speed; height and how fast it changes
      { const pw = Math.round(p.pow * 100), low = p.agl < 8 && p.V > 12; if (!front) S(pw + '%', -X, -118, 15, 'left'); if (!front && pw >= 99 && flash) S('MAX', -X, -98, 13, 'left'); S(String(Units.speed(p.V)), -X, 0, 20); S(Units.speedN(), -X, 19, 11); S(Units.altN(), X, 19, 11, 'right'); if (!low || flash) S(String(Math.max(0, Math.round((us ? p.agl * 3.2808 : p.agl) / (p.agl < 30 ? 1 : 10)) * (p.agl < 30 ? 1 : 10))), X, 0, 20, 'right');
      { const x = X - 78, k = 5.6, v = clamp(p.vel.y, -15, 15); L.line(w * 0.8, c => { for (const q of [-15, -10, -5, 0, 5, 10, 15]) { c.moveTo(x, -q * k); c.lineTo(x + (q % 10 ? 6 : q ? 9 : 13), -q * k); } }); L.line(w * 1.3, c => { c.moveTo(x - 3, -v * k); c.lineTo(x - 12, -v * k - 5); c.lineTo(x - 12, -v * k + 5); c.closePath(); }); }
      // which way it drifts, and where that will be in a moment
      if (!front && p.V < 26 && p.agl > 0.3) { const l = Math.hypot(p.f.x, p.f.z) || 1, fx = p.f.x / l, fz = p.f.z / l, at = (x, z) => { const a = (x * fx + z * fz) * 7, b = (-x * fz + z * fx) * 7, m = Math.max(1, Math.hypot(a, b) / 128); return [b / m, -a / m]; }, V = at(p.vel.x, p.vel.z), A = at(p.vel.x + p.acc.x * 1.1, p.vel.z + p.acc.z * 1.1); c.globalAlpha = ss(26, 20, p.V); L.line(w * 1.1, c => { c.moveTo(0, 0); c.lineTo(V[0], V[1]); }); L.line(w, c => c.arc(A[0], A[1], 5, 0, TAU)); c.globalAlpha = 1; }
      if (T.hold && !front) S('HOLD', 0, 232, 14, 'center'); }
    } else if (!front) S('The computer flies', 0, 232, 13, 'center'); else { S(Units.speed(p.V) + ' ' + Units.speedN(), -X, 0, 14); S(Math.max(0, Units.alt(p.agl)) + ' ' + Units.altN(), X, 0, 14, 'right'); }
    // weapons. (Not over the screens when you look down at them)
    { _gl1.copy(Cam.look).applyQuaternion(_dq.copy(p.rq || p.q).conjugate()); c.globalAlpha = 1 - 0.85 * (sight ? 0 : ss(-0.36, -0.50, _gl1.y) * ss(0.75, 0.5, Math.abs(Math.atan2(_gl1.x, -_gl1.z)))); }
    const A = M.arm, n = A === 'heat' ? p.msl : p.store ? p.store[A] : 0; S({ heat: 'HEAT ', agm: 'GROUND ', rkt: 'ROCKETS ', bomb: 'BOMBS ' }[A] + n, X, 118, 14, 'right'); if (!his) S('GUN ' + Math.round(p.ammo), X, 138, 14, 'right'); if (!front) S('FLARES ' + p.flr, X, his ? 138 : 158, 14, 'right'); if ((A === 'heat' ? p.locked : A === 'agm' && M.gLocked) && H.blink % 0.5 < 0.36) S('LOCK', X, 94, 17, 'right'); S(Hover.open ? '' : Glass.range(Hover.range), 0, 205, 14, 'center'); const q = A === 'heat' ? p.tgt : M.gt; if (q && q.alive) { S(q.spec.n, -X, 118); S(Glass.range(q.pos.distanceTo(p.pos)), -X, 138); }
    c.globalAlpha = 1; if (L.msl && flash) S('MISSILE', 0, 78, 24, 'center'); else if (!front && hl.raw && hl.max < G0 * 0.9 && p.vel.y < -4 && p.V < 14 && flash) S('SINKING', 0, 78, 22, 'center'); c.restore();
    if (front && sight) Mate.dial(H, p, Input.touch ? H.w - 60 * s : 252 * s, Input.touch ? H.h * (H.h > H.w ? 0.185 : 0.30) : H.h - 82 * s, s, Cam.look, 'Nose', HC.ink);
    // what a hit has done to it
    let y = cy + H.h * 0.17; const tell = (t, col) => { H.text(t, cx, y, 14 * s, col, 'center'); y += 22 * s; }, D = p.dmg; if (D.cut[5] < 0.62) { if (flash) H.big('The tail is gone', cx, y, 30 * s, HC.hot); y += 28 * s; if (!front) tell('Lever down, and set it on the ground', HC.warn); } if (hl.mast > 0.35) tell(hl.mast > 0.75 ? 'The rotor is coming apart' : 'The rotor is damaged', hl.mast > 0.75 ? HC.hot : HC.warn); if (D.eng > 0.45) tell('The engines are hit: less power', HC.warn);
    L.friends(G, p); if (Input.touch) { H.radar(G, s, H.low ? [24 * s, 24 * s + H.low] : null); } else if (!sight && !front) L.hand(dt, T, T.lift, undefined, T.hold ? 'Hold' : `${Math.round(T.lift * 100)}%`, false);
    if (G.outside) { H.big('Turn back', cx, H.h * 0.24, 30 * s, HC.warn); H.text('You are leaving the battle', cx, H.h * 0.24 + 25 * s, 13 * s, HC.white, 'center'); }
  },
  // what is out there: the horizon, where it is going, the one you picked, where the gun points and where rockets would come down
  out(G, p, s) {
    const H = Glass.H, L = Glass, c = H.x, o = L.o, q = L.q, w = 1.7 * s, cx = H.w / 2, cy = H.h / 2, box = (t, k, lock, on) => { H.at(t.rpos || t.pos, o); if (!o.front) return; const d = t.pos.distanceTo(p.pos), r = Math.max(11 * s, (t.K.air ? 6 : 4.5) / d * L.px / DEG), x = o.x, y = o.y; L.box4(x, y, r, w); if (on && k > 0.02) { const f = ss(0, 1, k), X = lerp(cx, x, f), Y = lerp(cy, y, f), a = lock ? r * 1.7 : lerp(40 * s, r * 1.8, f); if (!lock || H.blink % 0.3 < 0.22) L.line(w * (lock ? 1.6 : 1), c => { c.moveTo(X, Y - a); c.lineTo(X + a, Y); c.lineTo(X, Y + a); c.lineTo(X - a, Y); c.closePath(); }); } };
    const M = G.hand; if (!Cyclic.sight) { // the horizon, in pieces; fast, where it is really going
      const h = Math.atan2(Cam.look.x, -Cam.look.z), P = a => { _gl1.set(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(2000).add(camera.position); H.at(_gl1, o); return o.front ? [o.x, o.y] : null; }; c.globalAlpha = 0.8; for (const i of [-3, -2, -1, 1, 2, 3]) { const a = P(h + (i - Math.sign(i) * 0.36) * 0.16), b = P(h + (i + Math.sign(i) * 0.36) * 0.16); if (a && b) L.line(w * 0.8, c => { c.moveTo(...a); c.lineTo(...b); }); } c.globalAlpha = 1;
      if (p.V > 22) { L.way(p, p.vh, o); if (o.front) L.line(w, c => { const r = 6 * s; c.arc(o.x, o.y, r, 0, TAU); c.moveTo(o.x + r, o.y); c.lineTo(o.x + r * 2.4, o.y); c.moveTo(o.x - r, o.y); c.lineTo(o.x - r * 2.4, o.y); c.moveTo(o.x, o.y - r); c.lineTo(o.x, o.y - r * 2); }); }
    }
    if (p.mate && !G.gunner) Mate.eyes(H, p, s); else if (p.hl.want) { const e = _gl2.copy(p.K.aim(p)).sub(p.hl.want).add(Cam.look).multiplyScalar(1500).add(camera.position); H.at(e, o); if (o.front) L.line(w * 1.1, c => c.arc(o.x, o.y, 7 * s, 0, TAU)); }
    if (M.arm === 'heat') { if (p.tgt && p.tgt.alive) box(p.tgt, p.lockT, p.locked, p.msl > 0); } else if (M.gt && M.gt.alive && !M.gt.gone) box(M.gt, M.gLock, M.gLocked, M.arm === 'agm' && p.store.agm > 0);
    if (M.arm === 'rkt' && p.store.rkt > 0) { const t = fallAt(p, 'rkt', G.world, _gl3); if (t !== null) { H.at(_gl3, q); if (q.front) { L.line(w * 1.1, c => c.arc(q.x, q.y, 14 * s, 0, TAU)); L.line(w * 1.6, c => { c.moveTo(q.x - 0.5, q.y); c.lineTo(q.x + 0.5, q.y); }); } } }
  }
};
const _gl1 = v3(), _gl2 = v3(), _gl3 = v3();
