/* The AI pilots. They fly with the same physics and the same autopilot as the player (sim.js: fly, steer); all they decide is where to
   point, how hard to pull, how fast to go and when to shoot. think() runs about eight times a second and picks a plan; step() carries it out.

   skill 0..1 sets how fast they react, how well they shoot, how hard they pull and how much they notice behind them.
   style: 'angles' turns with you, 'energy' keeps its speed and uses height, 'joust' likes head-on passes, 'ambush' uses clouds. */
'use strict';
const _p1 = v3(), _p2 = v3(), _p3 = v3(), _p4 = v3(), _p5 = v3(), _p6 = v3(), YUP = v3(0, 1, 0);
const LEVELS = {
  easy: { n: 'Rookie', d: 'They miss a lot and forget to look behind them.', g: 'They miss a lot, and shoot at the thickest plate they can find.', foe: 0.2, mate: 0.3, onYou: 1, msl: 1, dmg: 0.5, tough: 1.5, missGap: 11, soft: 0.8 },
  normal: { n: 'Regular', d: 'A fair fight. They dodge, use flares and cover each other.', g: 'A fair fight. They use cover and aim for weak spots now and then.', foe: 0.38, mate: 0.45, onYou: 2, msl: 1, dmg: 0.7, tough: 1.25, missGap: 7 },
  hard: { n: 'Veteran', d: 'They get behind you and stay there.', g: 'They know where your armour is thin, and they rarely miss.', foe: 0.68, mate: 0.55, onYou: 3, msl: 2, dmg: 1, tough: 1, missGap: 3 },
  ace: { n: 'Ace', d: 'No mistakes, no mercy.', foe: 0.93, mate: 0.65, onYou: 4, msl: 3, dmg: 1.1, tough: 1, missGap: 0 }
};

class Pilot {
  constructor(p, world, skill = 0.5, o = {}) {
    this.p = p; this.w = world; this.r = rng(p.id * 7919 + (o.seed || 1)); this.setSkill(skill); this.style = o.style || pick(['angles', 'angles', 'energy', 'joust'], this.r);
    this.nerve = o.nerve === undefined ? lerp(0.3, 1, this.r()) : o.nerve; this.lead = null; this.slot = 0; this.order = 'free'; this.sure = false; this.hab = { hardGun: 1, hardTurn: 1, bait: 1, far: 1, wary: 1, slip: 0, ...o.hab };
    this.aim = v3(0, 0, -1); this.old = v3(0, 0, -1); this.rate = v3(); this.err = v3(); this.errTo = v3(); p.pilot = this; this.fresh();
  }
  setSkill(s) {
    this.skill = s; this.react = lerp(0.95, 0.2, s); this.miss = lerp(1.9, 0.2, Math.sqrt(s)) * DEG; this.gUse = lerp(0.7, 1, ss(0, 0.8, s)); this.eyes = lerp(0.16, 1.3, s); this.spray = lerp(1.7, 1, s); this.slack = lerp(0.34, 0.08, s); this.cone = lerp(1.1, 0.35, s) * DEG; this.jinkEvery = lerp(1.3, 0.45, s); this.jinkBy = lerp(0.35, 1.05, s); this.gunR = lerp(560, 860, s); this.early = s > 0.55 ? 0.7 : 0;
  }
  fresh() {
    this.plan = 'join'; this.tick = this.r() * 0.12; this.threat = null; this.know = new Map(); this.seen = new Map(); this.mslAt = -9; this.mslTo = null; this.jinkT = 0; this.jink = v3(); this.shootT = 0; this.restT = 0; this.stale = 0; this.stuck = 0; this.errT = 0; this.flrAt = -9; this.lost = 0; this.vert = 0; this.busy = 0; this.passSide = 1; this.aimed = null; this.aimedT = 0; this.way = this.r() * TAU; this.aim.copy(this.p.f); this.old.copy(this.p.f);
  }

  // ---- deciding ----
  think() {
    const p = this.p, w = this.w, s = this.skill, now = w.t;
    // what is behind me? Every foe pointing at me that I have noticed (looking back is harder than looking ahead)
    let worst = 0; this.threat = null;
    for (const q of w.air) {
      if (!q.alive || q.team === p.team) continue; const d = q.pos.distanceTo(p.pos); if (d > 2600) { this.know.delete(q); continue; }
      const on = offNose(q, p), back = offNose(p, q); if (on > 0.75) { const k = this.know.get(q); if (k) this.know.set(q, k - 0.05); continue; }
      let k = (this.know.get(q) || 0) + 0.12 * this.eyes * (back < 1.2 ? 1.6 : back < 2.2 ? 0.8 : 0.4) * (d < 900 ? 1.7 : 1) * (q.spec.heat < 0.7 ? 0.7 : 1); if (p.lastHit && now - p.lastHit.t < 1.2) k += 0.5; k = clamp(k, 0, 1.4); this.know.set(q, k);
      if (k < 1) continue; const bad = (1 - d / 2600) * (1 - on / 0.8) * (back > 1.2 ? 1.5 : 0.55) * (q.spec.drone ? 0.8 : 1); if (bad > worst) { worst = bad; this.threat = q; this.threatD = d; this.threatOn = on; this.threatBack = back; }
    }
    // a gun pointing my way, near enough to reach me. A person's is noticed from further off, as they are the better shots
    let by = null, bd = 1e9; for (const q of w.air) { if (!q.alive || q.gone || q.team === p.team) continue; const d = q.pos.distanceTo(p.pos); if (d < (q.human ? 2700 : 1500) && d < bd && offNose(q, p) < (q.gunOn ? 0.16 : 0.09) + 14 / d) { by = q; bd = d; } }
    if (by) this.aimedT = Math.min(1.5, this.aimedT + 0.12 * (by.gunOn ? 2.4 : 1)); else this.aimedT = Math.max(0, this.aimedT - 0.07); if (by) { this.aimed = by; this.aimedD = bd; } else if (!this.aimedT) this.aimed = null;
    // a missile on its way: noticed after a moment
    this.inbound = null; let soon = 99;
    for (const m of w.missiles) { if (m.tgt !== p || m.lost) continue; if (!this.seen.has(m)) this.seen.set(m, now + this.react * lerp(0.6, 1.6, this.r())); if (now < this.seen.get(m)) continue; const tg = (m.d || 2000) / Math.max(80, m.close || 300); if (tg < soon) { soon = tg; this.inbound = m; } }
    this.soon = soon; if (this.seen.size > 12) this.seen.clear();
    // who to go for
    if (!p.tgt || !p.tgt.alive || (this.stale += 0.12) > 1.3) { this.stale = 0; this.choose(); }
    // the plan
    const t = p.tgt && p.tgt.kind === 'heli' ? null : p.tgt; this.busy -= 0.12;      // (a helicopter is a thing to dive at, not to dogfight: strike.js)
    if (this.inbound && soon < lerp(3.2, 2.7, s)) this.plan = 'evade';
    else if (this.threat && this.threatD < 1150 && this.threatOn < 0.32 && this.threatBack > 1) this.plan = 'break';
    else if (this.threat && worst > (this.hab.wary ? lerp(0.62, 0.5, s) : 0.6) && this.threatBack > 1.25 && !(t && offNose(p, t) < 0.25 && p.pos.distanceTo(t.pos) < 1100 && this.nerve > 0.55)) this.plan = 'turn';
    else if (this.lead && this.lead.alive && this.order === 'form') this.plan = 'form';
    else if (p.store && this.rearming()) this.plan = 'home';
    else if (p.store && !(t && this.fighter && p.pos.distanceTo(t.pos) < 2600) && this.duty()) this.plan = 'strike';
    else if (!t) this.plan = this.lead && this.lead.alive ? 'form' : 'patrol';
    else if (this.plan !== 'extend' || this.busy <= 0) {
      this.plan = 'attack';
      // slow and with nothing to shoot at: dive away and get the speed back first
      const d = p.pos.distanceTo(t.pos); if (p.V < p.spec.vc * lerp(0.6, 0.68, s) && offNose(p, t) > 1 && d > 900) { this.plan = 'extend'; this.busy = lerp(2.5, 5, this.r()); }
    }
  }
  choose() {
    if (this.plan === 'strike' && this.p.arm === 'heat' && this.p.gt && this.p.gt.alive && this.p.gt.kind === 'heli' && this.p.gt.pos.distanceTo(this.p.pos) < 3200) { if (this.p.tgt !== this.p.gt) { this.p.tgt = this.p.gt; this.p.lockT = 0; } return; }      // (it keeps its eye on the helicopter it dives at)
    const p = this.p, w = this.w; let best = null, top = -1e9;
    for (const q of w.air) {
      if (!q.alive || q.team === p.team || q.safeT > 1 || q.kind === 'heli') continue; const d = q.pos.distanceTo(p.pos); let sc = -d / 900 - offNose(p, q) * 0.8, on = 0, onHuman = 0;
      for (const m of w.air) { if (m === p || !m.alive || m.team !== p.team) continue; if (m.tgt === q) { on++; if (m.pilot) onHuman++; } }
      sc -= on * 1.5; if (q === p.tgt) sc += 1.4; if (q.hp < q.hpMax * 0.5) sc += 0.7; if (q.spec.drone) sc -= 0.6;
      // leave a person with no more attackers than the difficulty says
      if (q.human && q !== p.tgt && w.maxOnHuman !== undefined && onHuman >= w.maxOnHuman) sc -= 14;
      if (q.human && w.humanPull) sc += w.humanPull;
      // someone on a friend's tail; most of all on my leader's
      if (q.tgt && q.tgt.team === p.team && q.tgt !== p) { const dq = q.pos.distanceTo(q.tgt.pos); if (dq < 1900 && offNose(q, q.tgt) < 0.5) sc += (q.tgt === this.lead ? 2.2 : 0.8) * (this.order === 'cover' && q.tgt === this.lead ? 3 : 1); }
      if (this.order === 'cover' && this.lead) sc -= q.pos.distanceTo(this.lead.pos) / 600;
      if (this.order === 'attack' && this.lead && this.lead.tgt === q) sc += 9;
      if (this.lost && q === this.lostWho) sc -= 3;
      if (this.prey === q) sc += 6;
      if (sc > top) { top = sc; best = q; }
    }
    if (best !== p.tgt) { p.tgt = best; p.lockT = 0; p.locked = false; this.stuck = 0; if (best) this.w.emit('engage', { p, q: best }); }
  }

  // ---- doing ----
  step(dt) {
    const p = this.p, c = p.ctl, w = this.w, J = p.spec; this.tick -= dt; if (this.tick <= 0) { this.tick = 0.12; this.think(); }
    c.gun = false; c.msl = false; c.flr = false; c.hard = false; c.drop = false; c.brk = 0; c.glim = p.black > 0.62 ? 6 : J.gMax * this.gUse; let dir = _p1.copy(p.f), quick = false;
    // hands are never perfectly steady
    this.errT -= dt; if (this.errT <= 0) { this.errT = lerp(0.35, 0.8, this.r()); this.errTo.set(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5).multiplyScalar(2 * this.miss * 1.5); } this.err.lerp(this.errTo, 1 - Math.exp(-3 * dt));
    if (this.inbound && this.inbound.tgt === p && this.skill > 0.35 && this.soon < 4.2 && w.t - this.flrAt > lerp(3.4, 1.5, this.skill) && p.flr > 0) { c.flr = true; this.flrAt = w.t; }
    if (this.plan === 'evade' && this.inbound && this.inbound.tgt === p) { this.evade(dir, dt); quick = true; }
    else if ((this.plan === 'break' || this.plan === 'turn') && this.threat && this.threat.alive) { this.defend(dir, dt); quick = true; }
    else if (this.plan === 'extend' && p.tgt) { _p2.copy(p.pos).sub(p.tgt.pos).setY(0).normalize(); dir.copy(p.vh).setY(0).normalize().lerp(_p2, 0.4).normalize(); dir.y = p.agl > 900 ? -0.32 : 0.02; dir.normalize(); c.glim = 4; c.thr = 1; c.ab = true; }
    else if (this.plan === 'strike' && p.gt) quick = this.strike(dir, dt);
    else if (this.plan === 'home') this.homeward(dir);
    else if (this.plan === 'attack' && p.tgt && p.tgt.alive) quick = this.attack(dir, dt);
    else if (this.lead && this.lead.alive) this.form(dir);
    else { _p2.set(w.cx - p.pos.x, 0, w.cz - p.pos.z); dir.copy(p.vh).setY(0); if (_p2.length() > w.R * 0.35) dir.lerp(_p2.normalize(), 0.5); dir.normalize(); dir.y = clamp((2200 - p.pos.y) / 4000, -0.3, 0.3); goSpeed(p, J.vc * 1.25, false); }
    // never a straight line for somebody's gun: weave across its sight, wider the better the pilot
    if (this.aimed && this.aimed.alive && this.aimedT > this.react * 0.7 && this.plan !== 'evade' && this.aimedD > 260 && !(c.gun && this.aimedD < 700)) {
      const q = this.aimed; this.way += dt * lerp(1.5, 2.5, this.skill) * (1 + 0.35 * Math.sin(w.t * 0.9 + p.id * 2.1)); dir.normalize(); _p3.copy(p.pos).sub(q.pos).normalize(); _p4.copy(_p3).cross(YUP).normalize(); _p5.copy(_p4).cross(_p3); const k = lerp(0.2, 0.55, ss(0.1, 0.8, this.skill)) * ss(260, 520, this.aimedD) * (q.gunOn ? 1.25 : 1);
      dir.addScaledVector(_p4, Math.cos(this.way) * k).addScaledVector(_p5, Math.sin(this.way) * k * 0.75); c.glim = Math.max(c.glim, 7.5); quick = true;
    }
    dir.normalize(); this.guard(dir);
    // the aim glides; its own turning is passed on so that steer() doesn't lag behind a moving target
    this.aim.lerp(dir, 1 - Math.exp(-dt / (quick ? this.slack * 0.6 : this.slack))).normalize();
    _p2.copy(this.old).cross(this.aim).multiplyScalar(dt > 0 ? 1 / dt : 0); if (_p2.length() > 0.9) _p2.setLength(0.9); this.rate.lerp(_p2, 1 - Math.exp(-6 * dt)); this.old.copy(this.aim);
    steer(p, this.aim, this.rate);
  }

  attack(dir, dt) {
    const p = this.p, t = p.tgt, w = this.w, c = p.ctl, J = p.spec, s = this.skill, G = GUNS[J.gun]; const rel = _p3.copy(t.pos).sub(p.pos), d = rel.length(); rel.multiplyScalar(1 / d);
    const off = Math.acos(clamp(rel.dot(p.f), -1, 1)), asp = Math.acos(clamp(rel.dot(t.vh), -1, 1)), close = _p4.copy(p.vel).sub(t.vel).dot(rel);
    // lost it in a cloud?
    if ((w.n + p.id) % 20 === 0) { this.sees = d < 700 || w.clear(p.pos, t.pos); } if (this.sees === false) { this.lost += dt; if (this.lost > lerp(1.6, 4, s)) { this.lostWho = t; p.tgt = null; this.lost = 0; this.stale = 9; return false; } } else this.lost = 0;
    // round and round without getting anywhere: go up or down to change the picture
    if (off > 0.9 && d < 2600) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    let want = Math.max(J.vc * 1.02, t.V + clamp((d - 420) * 0.11, -45, 150)), quick = false; const gunR = this.gunR;
    if (asp > 2.4 && off < 0.5 && d < 3600 && t.off !== undefined && offNose(t, p) < 0.6) {
      // head on. Take the shot if that's how you like it, then get out of the way
      const like = this.style === 'joust'; leadDir(p, t, G, dir); dir.addScaledVector(this.err, 2).normalize(); quick = true; want = J.vc * 1.3; if (d < 1150 && d > 560 && like) this.shoot(dir, d, dt, 1);
      // everyone passes on the right, so nobody meets in the middle
      if (d < (like ? 800 : 1700)) { _p4.copy(rel).cross(YUP).normalize(); dir.copy(rel).addScaledVector(_p4, like ? 0.16 : 0.13).normalize(); if (d < 420) dir.copy(p.vh).addScaledVector(_p4, 0.25).normalize(); }
      // someone who might shoot is pointing at me: don't fly a straight line at them
      if (!like && d < 1500 && d > 260 && (t.human || t.pilot && t.pilot.style === 'joust') && offNose(t, p) < 0.13) { const k = lerp(0.06, 0.62, ss(0.15, 0.7, s)), ph = w.t * 2.3 + p.id * 1.7; dir.addScaledVector(YUP, Math.sin(ph) * k).addScaledVector(_p4, 0.12 + k * 0.45 * Math.max(0, Math.cos(ph))).normalize(); c.glim = 99; }
      // the lead turn: start turning for where it will be before it has gone past. This is what makes the good ones good
      if (d > 900 && this.early) this.early = 0.5 + 0.5 * ((this.err.x * 9999 % 1 + 1) % 1); const early = this.hab.leadTurn === undefined ? this.early : this.hab.leadTurn; if (early && d < 640 && d > 120) { dir.copy(t.pos).addScaledVector(t.vel, early).sub(p.pos).normalize(); c.glim = 99; }
    } else if (d < gunR && off < 0.75) {
      // guns: put the lead mark on it
      leadDir(p, t, G, dir); dir.add(this.err).normalize(); quick = true; this.shoot(dir, d, dt, 1);
      if (d < 340 && close > 25 || d < 620 && close > 85) { c.brk = 1; want = Math.max(t.V - 12, J.vc * 0.62); }
      // about to shoot past: pull up and over to stay behind
      if (d < 420 && close > 70 && asp > 0.5) dir.addScaledVector(YUP, 0.5).normalize();
      if (this.hab.hardGun && s > 0.55 && off > 0.2 && off < 0.5 && d < 420 && p.V > J.vc * 0.95 && !this.threat) c.hard = true;
    } else if (d < 2300 && off < 1.5) {
      // behind but too far, or cutting across its circle: aim for where it was a moment ago when crossing, at it when chasing
      const lag = asp > 0.7 && close > 60 ? clamp(d * 0.32, 120, 520) : asp < 0.5 ? -t.V * clamp(d / 2200, 0, 0.7) : 0; dir.copy(t.pos).addScaledVector(t.vh, -lag).sub(p.pos).normalize();
      if (close > 120 && asp > 0.8 && d < 1300) { dir.addScaledVector(YUP, 0.42).normalize(); want = J.vc; }
    } else if (off >= 1.5 || d < 2300) {
      // it is behind my wing: turn hard towards it. After a few seconds of that, use the vertical
      dir.copy(rel);
      if (this.style === 'energy' && p.V > J.vc * 1.18 && d < 2600) dir.addScaledVector(YUP, 1.1).normalize();
      else if (this.stuck > 5) dir.addScaledVector(YUP, p.V > J.vc * 1.05 ? 0.55 : -0.35 * ss(500, 1100, p.agl)).normalize();
      if (p.V < J.vc * 0.72) { dir.y -= 0.25 * ss(500, 1200, p.agl); dir.normalize(); }
      if (this.hab.hardTurn && s > 0.6 && d < 700 && off < 1.7 && p.V > J.vc * 1.15 && t.V < J.vc * 0.8 && !this.threat) c.hard = true;
      want = J.vc * (this.style === 'energy' ? 1.25 : 1.06);
    } else {
      // far off: cut the corner, and keep some height in hand
      const k = clamp(d / (p.V + 180), 0, 9) * 0.6; dir.copy(t.pos).addScaledVector(t.vel, k).sub(p.pos); if (this.style === 'energy' || this.hab.far && s > 0.6) dir.y += 260; dir.normalize(); want = J.vc * lerp(1.4, 1.9, clamp((d - 2500) / 5000, 0, 1)); c.glim = Math.min(c.glim, 6.5);
    }
    // its nose is on me and mine isn't on it: don't sit still for the shot
    if (this.hab.slip && d < 1050 && off > 0.3 && offNose(t, p) < 0.24) { this.jinkT -= dt; if (this.jinkT <= 0) { this.jinkT = 0.7; this.jink.copy(p.lift).multiplyScalar(this.r() < 0.5 ? -1 : 1); } dir.addScaledVector(this.jink, this.hab.slip).normalize(); }
    goSpeed(p, want);
    this.missile(t, d, off, asp);
    return quick;
  }
  shoot(at, d, dt, k) {
    const p = this.p, c = p.ctl; const o = Math.acos(clamp(p.f.dot(at), -1, 1)), cone = (Math.atan(5 / d) + this.cone) * k;
    if (this.restT > 0) { this.restT -= dt; return; }
    if (o < cone && !this.friendAhead(d)) { c.gun = true; this.shootT += dt; if (this.shootT > lerp(0.7, 1.5, this.nerve)) { this.shootT = 0; this.restT = lerp(0.7, 0.15, this.skill); } }
  }
  friendAhead(d) { const p = this.p; for (const q of this.w.air) { if (q === p || !q.alive || q.team !== p.team) continue; const e = q.pos.distanceTo(p.pos); if (e < d && e > 5 && offNose(p, q) < 0.03 + 14 / e) return true; } return false; }
  missile(t, d, off, asp) {
    const p = this.p, w = this.w, s = this.skill; if (!p.locked || p.msl <= 0 || w.t - this.mslAt < lerp(5, 2.6, s)) return;
    if (t.human && w.missGap !== undefined) { let n = 0; for (const m of w.missiles) if (m.tgt === t && !m.lost) n++; if (n >= (w.maxMslHuman || 9) || w.t - (t.lastMslAt || -99) < w.missGap) return; }
    for (const m of w.missiles) if (m.own.team === p.team && m.tgt === t && !m.lost && s > 0.3) return;                        // one is on its way already
    // a good pilot waits for a hot engine and room to work; a rookie shoots as soon as it beeps
    const good = heatOf(t, p.pos) * (d > 700 && d < 2300 ? 1 : 0.55) * (asp < 1.1 ? 1.2 : 0.7) * (t.age < 3 ? 0 : 1); if (good < lerp(0.18, 0.62, s) || d < lerp(420, 600, s)) return;
    if (this.friendAhead(d)) return; p.ctl.msl = true; this.mslAt = w.t; if (t.human) t.lastMslAt = w.t;
  }

  // a missile is coming: cut the burner, turn across its path, drop flares, and break as hard as you can at the last moment
  evade(dir, dt) {
    const p = this.p, c = p.ctl, m = this.inbound, s = this.skill, soon = (m.d || 1500) / Math.max(80, m.close || 300); _p3.copy(p.pos).sub(m.pos).normalize();
    dir.copy(p.vh).addScaledVector(_p3, -p.vh.dot(_p3)); if (dir.lengthSq() < 0.05) dir.copy(p.r).multiplyScalar(this.passSide); dir.normalize(); if (p.agl > 700) dir.y -= 0.18;
    c.thr = 0.55; c.ab = false; c.glim = p.spec.gMax * Math.max(0.85, this.gUse);
    if (soon < lerp(1.6, 2.9, s) && this.w.t - this.flrAt > lerp(2.2, 1.15, s) && p.flr > 0 && this.r() < lerp(0.05, 0.6, s)) { c.flr = true; this.flrAt = this.w.t; }
    if (soon < 1.05) { _p4.copy(_p3).cross(p.vh).normalize(); if (_p4.dot(p.u) < 0) _p4.negate(); dir.copy(p.vh).multiplyScalar(0.25).add(_p4).normalize(); c.hard = s > 0.4; c.glim = 99; c.ab = soon < 0.5; }
  }
  // someone behind me
  defend(dir, dt) {
    const p = this.p, q = this.threat, c = p.ctl, s = this.skill, J = p.spec, d = this.threatD = q.pos.distanceTo(p.pos), rel = _p3.copy(q.pos).sub(p.pos).normalize(), close = _p4.copy(q.vel).sub(p.vel).dot(rel) * -1, on = offNose(q, p);
    dir.copy(rel); c.glim = J.gMax * Math.max(this.gUse, 0.8); goSpeed(p, J.vc * 1.05);
    if (d < 1000 && on < 0.2) {
      // in its sights: never the same way for more than a moment
      this.jinkT -= dt; if (this.jinkT <= 0) { this.jinkT = this.jinkEvery * lerp(0.7, 1.3, this.r()); this.jink.set(this.r() - 0.5, (this.r() - 0.42) * 1.3, this.r() - 0.5).normalize(); }
      dir.addScaledVector(this.jink, this.jinkBy).normalize();
      if (this.hab.bait && s > 0.5 && close > 55 && d < 650 && p.V > J.vc * 0.7) { c.brk = 1; c.ab = false; c.thr = 0.1; c.hard = this.nerve > 0.5; }      // it is coming in too fast: make it fly past
    }
    if (p.V < J.vc * 0.68) { dir.y -= 0.55 * ss(300, 1100, p.agl); dir.normalize(); }
    // a snapshot if it slides across the nose
    const o = offNose(p, q); if (o < 0.5 && d < 1000) { leadDir(p, q, GUNS[J.gun], _p5); _p5.add(this.err).normalize(); if (Math.acos(clamp(_p5.dot(p.f), -1, 1)) < 0.14) dir.copy(_p5); this.shoot(_p5, d, dt, 1.2); }
  }
  // fly in the leader's formation
  form(dir) {
    const p = this.p, l = this.lead, c = p.ctl, k = Math.ceil((this.slot + 1) / 2), side = this.slot % 2 ? -1 : 1; _p2.copy(l.vh).setY(0).normalize(); _p3.copy(_p2).cross(YUP);
    const at = _p4.copy(l.pos).addScaledVector(_p3, side * k * 58).addScaledVector(_p2, -k * 46); at.y += k * 5; const rel = _p5.copy(at).sub(p.pos), ahead = rel.dot(l.vh), d = rel.length();
    dir.copy(l.vh).multiplyScalar(Math.max(240, d * 0.55)).add(rel).normalize(); goSpeed(p, l.V + clamp(ahead * 0.16, -60, 160)); if (d < 400) { c.ab = ahead > 60; } c.glim = d < 500 ? 5 : 7.5;
  }

  // last word: don't hit the ground, a friend, or the edge of the map
  guard(dir) {
    const p = this.p, w = this.w, c = p.ctl, V = p.V, R = Math.hypot(p.pos.x - w.cx, p.pos.z - w.cz);
    if (R > w.R * 0.93) { _p2.set(w.cx - p.pos.x, 0, w.cz - p.pos.z).normalize(); dir.lerp(_p2, ss(w.R * 0.93, w.R * 1.08, R) * 0.9 + 0.1).normalize(); }
    if (p.pos.y > w.ceil - 700) dir.y = Math.min(dir.y, (w.ceil - p.pos.y) / 2200); if (p.agl < 260 && dir.y < 0) dir.y *= ss(120, 260, p.agl);
    for (const q of w.air) { if (q === p || !q.alive) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, dz = q.pos.z - p.pos.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 120000) continue; _p2.set(dx, dy, dz); _p3.copy(q.vel).sub(p.vel); const k = clamp(-_p2.dot(_p3) / Math.max(1, _p3.lengthSq()), 0, 1.7); _p2.addScaledVector(_p3, k); const e = _p2.length(); if (e < 42 && k > 0) { if (e < 5) _p2.copy(p.r).multiplyScalar(-5); dir.addScaledVector(_p2, -(1.15 - 0.5 * k) * (1 - e / 46) / Math.max(5, e)); if (k < 0.5) c.hard = true; c.gun = c.gun && e > 14; } }
    pullUp(p, w, dir, 110);
  }
}

/* Looks along the flight path: if it meets the ground sooner than it takes to roll level and pull out, turns dir into a pull-up and
   returns true. The AI pilots always have it on; for the player it is the "auto pull-up" in the settings. */
function pullUp(p, w, dir, room) {
  const V = p.V; if (p.agl > 3200 && p.vel.y > -160) return p.pulling = false;
  let hit = 0, slope = 0; for (const t of [0.5, 1, 1.7, 2.6, 3.7, 5, 6.6]) { const x = p.pos.x + p.vel.x * t, z = p.pos.z + p.vel.z * t, g = w.ground(x, z), y = p.pos.y + p.vel.y * t; if (y - g < room * (0.55 + 0.45 * Math.min(1, t))) { hit = t; slope = Math.atan2(g + room - p.pos.y + 0, V * t); break; } }
  if (!hit) return p.pulling = false;
  const n = clamp(p.spec.gMax * p.Qr * 0.92, 1.4, p.spec.gMax), down = Math.asin(clamp(-p.vel.y / V, -1, 1)), turn = Math.max(0, down + Math.max(0.12, slope + 0.1)), bank = Math.acos(clamp(p.lift.y / Math.max(0.05, Math.hypot(p.lift.y, p.r.y)), -1, 1));
  const need = turn * V / (G0 * Math.max(0.5, n - 0.8)) + bank / p.spec.rollR + 0.55; if (hit > need * 1.25 + 0.15 && !(p.pulling && hit < need * 1.8)) return p.pulling = false;
  const c = p.ctl; dir.copy(p.vh).setY(0).normalize(); const up = clamp(slope + 0.35, 0.35, 1.1); dir.multiplyScalar(Math.cos(up)); dir.y = Math.sin(up); c.glim = 99; c.gun = false; if (p.V > p.spec.vc * 1.25) { c.brk = Math.max(c.brk, 0.4); c.ab = false; } else { c.ab = true; c.thr = 1; c.brk = 0; }
  return p.pulling = true;
}
