/* The fight itself, with no graphics in it. A Unit is anything that fights: a jet, a helicopter or a tank. What makes them different (how
   they move, what they carry, what a hit does to them, how they go down) is in KINDS: flight.js has jets, heli.js helicopters, tank.js tanks.
   World moves all of them, their shells, missiles and flares, in fixed steps of 1/60 s, and tells the rest of the game what happened
   through world.ev. The tests run it in Node, thousands of steps a second.

   A kind has: air (flies), ctl() (its controls), fresh(p) (as good as new), place(p), move(p, dt, w), arms(p, dt, w) (its weapons),
   muzzle(p, out) and aim(p) (where its gun is and points), struck(q, b, speed, dt, w) (did shell b hit q: if so, do it and say true),
   shock(q, pos, d, E, by, how, w) (an explosion d metres away), loss(p, how, w) (which way it goes down), wreck(p, loss, w), fall(p, dt, w);
   aircraft also have wear, feel and parted (parts that come off), heat (how bright it is), fuse (a heat-seeker went off beside it) and nose (where its
   rockets point); leave (how fast they leave) if that isn't simply forwards. */
'use strict';
const STEP = 1 / 60;
const _a = v3(), _b = v3(), _c = v3(), _d = v3(), _e = v3(), _f = v3(), _h = v3(), _vb = v3(), _om = v3(), _wd = v3(), _qi = new Q4(), _dq = new Q4();
let NEXT_ID = 1;
const KINDS = {}, SPECS = Object.assign({}, JETS, typeof HELIS === 'object' ? HELIS : null, typeof TANKS === 'object' ? TANKS : null);

class Unit {
  constructor(what, team, name) {
    this.id = NEXT_ID++; this.spec = SPECS[what]; this.team = team; this.name = name || this.spec.n;
    this.pos = v3(); this.vel = v3(0, 0, -200); this.q = new Q4(); this.w = v3();          // where, how fast, which way up, turning how fast (own axes)
    this.f = v3(0, 0, -1); this.u = v3(0, 1, 0); this.r = v3(1, 0, 0); this.lift = v3(0, 1, 0); this.acc = v3(); this.vh = v3(0, 0, -1);
    this.ctl = this.K.ctl(); this.pilot = null; this.human = false; this.remote = false; this.mate = this.aboard = null;      // (two in one helicopter: World.board)
    this.kills = 0; this.deaths = 0; this.assists = 0; this.shots = 0; this.hits = 0; this.fired = 0; this.mslHits = 0; this.hurtDone = 0; this.sortie = 0;      // (how many times it has come back, 0 to 63: net.js)
    this.reset();
  }
  get kind() { return this.spec.kind; }
  get K() { return KINDS[this.spec.kind]; }
  reset() {
    this.alive = true; this.gone = false; this.wreck = null; this.hp = this.hpMax = this.spec.hp * (this.tough || 1); this.w.set(0, 0, 0);
    this.gunHot = 0; this.gunOn = false; this.gunAcc = 0; this.mslT = 0; this.mslCd = 0; this.flr = this.spec.flr || 0; this.flrT = 0; this.flrCd = 0; this.flrQ = 0; this.flrN = 0;
    if (this.mate) hands0(this.mate, this); this.tgt = null; this.lockT = 0; this.locked = false; this.seeing = false; this.life = (this.life || 0) + 1; this.spree = 0; this.hitBy = new Map(); this.lastHit = null; this.safeT = 0; this.age = 0; this.agl = 1000; this.K.fresh(this);
  }
  // a different vehicle from now on (call place() next)
  become(what) { this.spec = SPECS[what]; this.ctl = this.K.ctl(); this.pilot = null; this.reset(); }
  // put it at pos, going along dir at speed v
  place(pos, dir, v) {
    this.pos.copy(pos); const m = new THREE.Matrix4().lookAt(v3(), dir, Math.abs(dir.y) > 0.95 ? v3(1, 0, 0) : v3(0, 1, 0)); this.q.setFromRotationMatrix(m);
    this.vel.copy(dir).normalize().multiplyScalar(v); this.reset(); axes(this); this.K.place(this); return this;
  }
}
// a load for a battle on the ground instead of the usual missiles
const HOME_T = 3;      // seconds behind its own line until a jet has new weapons
const setOf = (T, kit) => T.sets ? T.sets[kit] || Object.values(T.sets)[T.sets.agm ? 1 : 0] : null;      // (kit: a key of KITS)
/* n trips home from the front with the jet in one piece: its crew hangs up more than the first time */
function moreOf(p, n) { const L = setOf(p.spec, p.kit); return !L || !n ? L : { heat: L.heat + (p.kit === 'air' ? 2 * n : 0), agm: L.agm && L.agm + 2 * n, rkt: L.rkt && L.rkt + 14 * n, bomb: L.bomb * (1 + n / 2) }; }
function loadUp(p) { const L = p.load = setOf(p.spec, p.kit); if (!L) return; p.store = { ...L }; p.trips = 0; p.front = false; p.msl = L.heat; p.homeT = 0; p.fillT = {}; p.dropCd = 0; p.gt = null; p.gLock = 0; p.gLocked = false; p.gSee = false; p.dropWas = false; if (!p.arm || !L[p.arm] || p.arm === 'heat') p.arm = L.agm > 2 || L.agm && !L.rkt ? 'agm' : L.bomb ? 'bomb' : L.rkt ? 'rkt' : 'heat'; if (p.mate && p.arm === 'agm') p.arm = L.rkt ? 'rkt' : 'heat'; }
// what somebody in the front seat does, at the beginning: nothing
function hands0(M, p) { M.at.copy(p.pos).addScaledVector(p.f, 900); M.gun = M.drop = M.was = M.gLocked = M.gSee = false; M.gt = null; M.gLock = M.cd = 0; M.firedT = -9; return M; }
function axes(p) { p.f.set(0, 0, -1).applyQuaternion(p.q); p.u.set(0, 1, 0).applyQuaternion(p.q); p.r.set(1, 0, 0).applyQuaternion(p.q); }

/* Where to point gun G on p so a shell fired now meets t: solved as seen from the shooter. Fills out, returns the time of flight.
   quick: as if its shells were that many times as fast. */
function leadDir(p, t, G, out, quick = 1) {
  const v0 = G.v * quick, d0 = _h.copy(t.pos).sub(p.pos).length(), kd = G.drag; let k = clamp(d0 / v0, 0.02, 4);
  for (let i = 0; i < 7; i++) {
    out.copy(t.pos).sub(p.pos).addScaledVector(t.vel, k); const q = k * k / 2; if (t.acc) out.addScaledVector(t.acc, q * 0.9); out.y += SHELL_G * q * 0.86;
    // how fast it has to leave to be there after k seconds, slowed down by the air on the way
    const l = out.length(), s0 = (Math.exp(Math.min(4, kd * l)) - 1) / (kd * k); out.multiplyScalar(s0 / l).sub(p.vel); k = clamp(k * Math.pow(out.length() / v0, 0.85), 0.02, 4);
  }
  out.normalize(); return d0 > 0 ? k : 0;
}
// 0 = I am straight behind it, PI = it is coming straight at me
const aspect = (me, t) => { _h.copy(t.pos).sub(me.pos).normalize(); return Math.acos(clamp(_h.dot(t.vh), -1, 1)); };
const offNose = (me, t) => { _h.copy(t.pos).sub(me.pos).normalize(); return Math.acos(clamp(_h.dot(me.f), -1, 1)); };
const offLook = (p, t) => { _h.copy(t.pos).sub(p.pos).normalize(); return Math.acos(clamp(_h.dot(p.ctl.aim), -1, 1)); };      // the same from where a helicopter's crew is looking

const LOCK = { min: 260, max: 3600, time: 0.95 };
// online, what these do is worked out where they were fired (what you see is what you hit); a heat-seeker where its target is, so that flares and hard turns count
const AIMED = { gun: 1, shell: 1, agm: 1, rkt: 1, bomb: 1 };

class World {
  constructor(o = {}) {
    NEXT_ID = 1; this.t = 0; this.n = 0; this.units = this.air = [];      // air: the ones that fly
    this.missiles = []; this.bullets = []; this.flares = []; this.ev = []; this.spare = [];
    this.ground = o.ground || (() => 0); this.cloudy = o.cloudy || null; this.rand = rng(o.seed || 7); this.R = o.radius || 16000; this.ceil = o.ceil || 9500; this.sun = o.sun || v3(0.3, 0.6, 0.3).normalize(); this.cx = o.cx || 0; this.cz = o.cz || 0;
    this.field = o.field || null; this.falling = []; this.smokes = []; this.husks = []; this.marks = []; this.slick = o.slick || 1;   // a ground battle: what stands about (field.js), trees on their way down, smoke screens, how slippery it is
    this.net = false; this.auth = () => true;                             // online (net.js): whether what happens to this unit is ours to work out
  }
  // online: this one sits at another machine, which says what it does to houses, trees and tanks
  theirs(by) { return this.net && !!by && !!by.remote; }
  add(p) { p.world = this; this.units.push(p); return p; }
  remove(p) { const i = this.units.indexOf(p); if (i >= 0) this.units.splice(i, 1); for (const m of this.missiles) if (m.tgt === p) m.tgt = null; for (const q of this.units) if (q.tgt === p) q.tgt = null; }
  emit(t, o) { o.t = t; this.ev.push(o); }
  foes(p) { return this.units.filter(q => q.alive && q.team !== p.team); }
  // can one see the other: hills block everything, clouds block heat-seekers and eyes
  clear(a, b, clouds = true) {
    const d = a.distanceTo(b), n = clamp(Math.ceil(d / 260), 2, 18);
    for (let i = 1; i < n; i++) { const k = i / n, x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), z = lerp(a.z, b.z, k); if (y < 2600 && y < this.ground(x, z)) return false; }
    return !(clouds && this.cloudy && this.cloudy(a, b) > 0.6);
  }
  // the same for eyes close to the ground, where every bank, house, wood and smoke screen counts
  sees(a, b) {
    if (!this.field) return this.clear(a, b); if (this.field.hill(a, b, 9) !== null || this.field.block(a, b, true)) return false; return !this.smoked(a, b);
  }

  step(dt = STEP) {
    this.t += dt; this.n++; this.air = this.field ? this.units.filter(q => q.K.air) : this.units;
    for (const p of this.units) {
      p.age += dt; const K = p.K; if (p.remote && p.safeT > 0) p.safeT -= dt;
      if (!p.alive) { if (p.wreck) K.fall(p, dt, this); continue; }
      if (p.remote) { p.remote.step(dt, this); if (!p.gone) K.arms(p, dt, this); continue; }
      if (p.pilot && dt > 0) p.pilot.step(dt);      // (the step of no time before a fight starts isn't one to fly in)
      K.move(p, dt, this); if (!p.alive) continue; if (p.safeT > 0) p.safeT -= dt; K.arms(p, dt, this);
    }
    if (this.field) this.stir(dt); this.bump(); this.moveBullets(dt); this.moveFlares(dt); for (let i = 0; i < 2; i++) this.moveMissiles(dt / 2);
  }

  /* ---- two people in one helicopter ---- p.mate is whoever sits in front of the pilot, with the gun under the nose and the ground missiles; the pilot keeps the
     rest. unit: whom the shots are counted for. Online that is the gunner's own place in the crew, which has no vehicle meanwhile (unit.aboard: what he sits in);
     alone, with a computer flying, it is the helicopter itself. mine: it's me. at, gun, drop: where he aims and what he presses, gt, gLock, gLocked: what he has
     picked and whether a missile sees it, n: how many of those he has fired. What he hits is worked out on his machine (unit isn't remote there), so that lag
     doesn't spoil his aim. */
  board(p, unit, mine) {
    if (p.mate) this.alight(p); p.mate = hands0({ unit, mine, arm: 'agm', at: v3(), n: 0 }, p); if (p.arm === 'agm') p.arm = p.store && p.store.rkt > 0 ? 'rkt' : 'heat'; if (unit !== p) { if (unit.wreck && unit.K.ground) this.leave(unit); unit.become(p.spec.id); unit.alive = false; unit.gone = true; unit.wreck = null; unit.aboard = p; unit.pos.copy(p.pos); } this.emit('board', { p, unit, mine }); return p.mate;
  }
  alight(p) { const M = p.mate; if (!M) return; p.mate = null; if (M.unit.aboard === p) M.unit.aboard = null; this.emit('alight', { p, unit: M.unit, mine: M.mine }); }

  // ---- what aircraft carry, shared by their kinds ----
  // a gun fires in a stream; it reloads itself slowly when it has been quiet for a while
  stream(p, G, dt, want) {
    const on = want && p.ammo > 0 && p.alive; if (on !== p.gunOn) { p.gunOn = on; this.emit(on ? 'gunOn' : 'gunOff', { p }); }
    if (on) { const by = p.mate ? p.mate.unit : p; p.gunAcc += dt * G.rof; p.gunHot = 2.2; while (p.gunAcc >= 1 && p.ammo > 0) { p.gunAcc--; p.ammo--; by.shots++; this.shoot(p, G, by); } }
    else { p.gunAcc = 0; p.gunHot -= dt; if (p.gunHot <= 0) p.ammo = Math.min(G.ammo, p.ammo + G.ammo * dt / 16); }
  }
  flareStep(p, dt) { if (p.flrQ > 0) { p.flrN -= dt; if (p.flrN <= 0) { p.flrN = 0.11; p.flrQ--; this.dropFlare(p, p.flrQ % 2 ? 1 : -1); } } }
  // the seeker of a heat-seeking missile, and firing one. seek: how far off the nose it can look (degrees)
  seeker(p, dt, seek) {
    const c = p.ctl, t = p.tgt; if (t && (!t.alive || t.team === p.team)) { p.tgt = null; p.lockT = 0; }
    let see = false;
    if (p.tgt && p.msl > 0 && t.K.heat && (!p.store || p.arm === 'heat' || p.pilot)) { const d = p.pos.distanceTo(t.pos); if (d > LOCK.min && d < LOCK.max * clamp(0.45 + t.K.heat(t, p.pos) * 0.75, 0.4, 1.25) && (p.K.sees ? p.K.sees(p, t, p.locked ? 70 : 55) && (p.pilot || offLook(p, t) < seek * DEG * (p.locked ? 1.6 : 1)) : offNose(p, t) < seek * DEG * (p.locked ? 1.35 : 1))) { if ((this.n + p.id) % 10 === 0) p.losOk = this.clear(p.pos, t.pos); see = p.losOk !== false; } }
    p.seeing = see; p.lockT = clamp(p.lockT + (see ? dt / (LOCK.time * (p.lockSlow || 1)) : -dt * 2.4), 0, 1); const was = p.locked; p.locked = p.lockT >= 1; if (p.locked && !was) this.emit('lock', { p, q: t });
    // missiles: they come back on the rails one at a time
    p.mslCd -= dt; if (p.msl < p.rails.length && p.rails.includes(false)) { p.mslT += dt; if (p.mslT > 15) { p.mslT = 0; p.msl++; p.rails[p.rails.indexOf(false)] = true; this.emit('reload', { p }); } }
    if (c.msl && p.msl > 0 && p.mslCd <= 0 && p.locked) { p.mslCd = 0.9; this.launch(p, p.tgt); }
  }
  /* Weapons for the ground (p.store: how many of each are left, p.arm: the one that is picked, p.gt: what a ground missile is looking at). ctl.drop is held:
     rockets and bombs go on leaving, a missile takes a new press. A helicopter gets new ones while it flies, a few at a time. A jet has to go home for them:
     everything behind the line that w.bases gives for its side ({ x, z, s: which way is home }). */
  stores(p, dt) {
    const S = p.store, L = p.load, A = p.arm, K = MISSILES[A], M = p.mate, base = this.baseOf(p); if (base) this.home(p, base, dt);
    else for (const k of LOADS) { if (k === 'heat' || !(S[k] < L[k])) continue; p.fillT[k] = (p.fillT[k] || 0) + dt; if (p.fillT[k] > MISSILES[k].fill) { p.fillT[k] = 0; S[k] = Math.min(L[k], S[k] + MISSILES[k].by); this.emit('reload', { p, k }); } }
    if (M) { if (M.mine) this.second(p, dt); } else this.lockOn(p, p, dt, A === 'agm');
    p.dropCd -= dt; const c = p.ctl, now = !!c.drop, fresh = now && !p.dropWas; p.dropWas = now; if (A === 'heat' || !now || !fresh && !K.row || p.dropCd > 0 || S[A] <= 0 || A === 'agm' && (M || !p.gLocked)) return; p.dropCd = fresh && A === 'bomb' ? 0.22 : K.gap; this.loose(p, A, A === 'agm' ? p.gt : null);
  }
  // does a ground missile on p see what was picked for it? o: who picked it, the pilot (p itself) or whoever sits in front (p.mate)
  lockOn(p, o, dt, on) {
    let t = o.gt; if (t && (!t.alive || t.gone || t.team === p.team)) { t = o.gt = null; o.gLock = 0; } let see = false; const mark = t && this.marked(t, p.team);
    if (on && t && p.store.agm > 0) { const d = p.pos.distanceTo(t.pos); if (d > GLOCK.min && d < (mark ? GLOCK.marked : GLOCK.max) && (p.K.sees ? p.K.sees(p, t, p.spec.sight + (o.gLocked ? 10 : 0)) : offNose(p, t) < GLOCK.cone * (o.gLocked ? 1.4 : 1))) { if ((this.n + p.id) % 12 === 0 || !o.gLock) o.gSee = this.spies(p, t); see = o.gSee; } }
    o.gLock = clamp(o.gLock + (see ? dt / (GLOCK.time * (mark ? 0.55 : 1)) : -dt * 2), 0, 1); const was = o.gLocked; o.gLocked = o.gLock >= 1; if (o.gLocked && !was) this.emit('lock', { p, q: t, land: true, front: o !== p });
  }
  // the hands of the one in front, on his own machine: one missile for every press
  second(p, dt) { const M = p.mate; this.lockOn(p, M, dt, true); M.cd -= dt; const fresh = M.drop && !M.was; M.was = M.drop; if (!fresh || M.cd > 0 || !M.gLocked || !(p.store.agm > 0)) return; M.cd = MISSILES.agm.gap; M.firedT = this.t; this.loose(p, 'agm', M.gt); }
  /* A jet behind its own line: after three seconds everything hangs there again, its gun is full and its holes are patched. Somebody who brings it back from
     the front gets more to take along next time, twice at the most */
  home(p, b, dt) {
    if (Math.hypot(p.pos.x - this.cx, p.pos.z - this.cz) < 1250) p.front = true; if ((p.pos.z - b.z) * b.s < 0) { p.homeT = 0; return; }
    const more = !!p.human && p.front && p.trips < 2, S = p.store, L = p.load; if (!more && !p.dmg.any && p.hp >= p.hpMax && p.msl >= p.rails.length && LOADS.every(k => k === 'heat' || S[k] >= L[k])) { p.homeT = 0; return; }
    if ((p.homeT += dt) < HOME_T) return; p.homeT = 0; p.front = false; if (more) p.trips++; p.load = moreOf(p, p.trips); p.store = { ...p.load }; p.msl = p.load.heat; p.rails = Array(p.msl).fill(true); p.hp = p.hpMax; p.dmg = freshDamage(); p.flr = p.spec.flr; p.ammo = GUNS[p.spec.gun].ammo; this.emit('home', { p, more });
  }
  // where p gets new weapons (null: it gets them where it is)
  baseOf(p) { return this.bases && p.kind === 'jet' ? this.bases[p.team] : null; }
  // from up there down to something on the ground: hills, houses and smoke are in the way, single trees are not
  spies(p, q) { const a = _e.copy(p.pos), b = _d.copy(q.pos).setY(q.pos.y + 1.2); if (!this.field) return this.clear(a, b); if (!this.clear(a, b) || this.field.hill(a, b, 9) !== null) return false; const h = this.field.block(a, b); if (h && h.o.t === 'house') return false; return !this.smoked(a, b); }
  smoked(a, b) { for (const s of this.smokes) { if (s.t < 0.5) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, k = clamp(((s.x - a.x) * dx + (s.y - a.y) * dy + (s.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1); if (Math.hypot(a.x + dx * k - s.x, a.y + dy * k - s.y, a.z + dz * k - s.z) < s.r) return true; } return false; }
  // off it goes: weapon A of p, at t if it needs a target
  loose(p, A, t, told) {
    const K = MISSILES[A], S = p.store, M = A === 'agm' ? p.mate : null, by = M ? M.unit : p, n = S ? S[A]-- : 1, side = n & 1 ? 1 : -1, r = this.rand, dir = told ? v3().fromArray(told.d) : p.K.nose(p, A, M ? M.gt.pos : p.ctl.at).clone(); if (M) M.n++; if (!told && K.spread) { const a = r() * TAU, k = Math.sqrt(r()) * K.spread; dir.addScaledVector(p.r, Math.cos(a) * k).addScaledVector(p.u, Math.sin(a) * k).normalize(); }
    const m = { k: K, arm: A, id: told ? told.id : (by.slot === undefined ? NEXT_ID++ : by.slot * 1000 + by.fired + 1), who: t, own: by, team: p.team, tgt: t, t: 0, lost: 0, a: v3(), pos: told ? v3().fromArray(told.p) : p.pos.clone().addScaledVector(p.u, p.K.leave ? -0.4 : -1.3).addScaledVector(p.r, side * p.spec.span * (A === 'bomb' ? 0.14 : p.K.leave ? 0.37 : 0.24)), vel: told ? v3().fromArray(told.v) : p.vel.clone(), dir: dir.clone(), old: v3(), best: 1e9, warned: false, round: { k: 'jet', cal: 130, hurt: K.hurt, boom: K.boom, he: K.he, n: K.n }, pen: K.pen, v0: 1 };
    if (!told) { if (p.K.leave) p.K.leave(p, A, dir, m.vel); else if (A === 'bomb') m.vel.addScaledVector(p.u, -5); else m.vel.addScaledVector(dir, A === 'rkt' ? 46 : 22).addScaledVector(p.u, A === 'rkt' ? 0 : -4); } p.fired++; if (by !== p) by.fired++; m.d0 = t ? t.pos.distanceTo(m.pos) : 0; this.missiles.push(m); this.emit('launch', { p, q: t, m, arm: A }); return m;
  }
  // flares: a burst is six of them
  flareTaps(p, dt) { p.flrCd -= dt; if (p.flr < p.spec.flr) { p.flrT += dt; if (p.flrT > 17) { p.flrT = 0; p.flr++; } } if (p.ctl.flr && p.flr > 0 && p.flrCd <= 0) { p.flr--; p.flrCd = 1.3; p.flrQ = 6; p.flrN = 0; this.emit('flares', { p }); } }
  shoot(p, G, by = p) {
    const b = this.spare.pop() || { pos: v3(), old: v3(), vel: v3() }, r = this.rand; _a.copy(p.K.aim(p));
    // a little help for people: shells bend towards the lead mark when it is nearly on it
    if (by.assist && p.tgt && p.tgt.alive) { const d = p.pos.distanceTo(p.tgt.pos); leadDir(p, p.tgt, G, _b); const o = Math.acos(clamp(_a.dot(_b), -1, 1)); if (d < G.reach && o < Math.min(by.assist, 11 / d)) _a.lerp(_b, 0.62).normalize(); }
    const s = G.spread * (!p.mate && p.pilot && p.pilot.spray || 1), th = r() * TAU, k = Math.sqrt(r()) * s; _a.addScaledVector(p.r, Math.cos(th) * k).addScaledVector(p.u, Math.sin(th) * k).normalize();
    p.K.muzzle(p, b.pos); b.old.copy(b.pos); b.vel.copy(p.vel).addScaledVector(_a, G.v); b.pos.addScaledVector(b.vel, r() * STEP);
    b.own = by; b.t = 0; b.life = G.life; b.dmg = G.dmg; b.pen = G.pen; b.v0 = b.vel.length(); b.drag = G.drag; b.g = SHELL_G; b.n = p.shots; b.coil = !!G.coil; b.round = null; b.flak = p.K.ground; this.bullets.push(b);
  }
  moveBullets(dt) {
    const B = this.bullets, F = this.field;
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i], n = b.round ? Math.max(1, Math.ceil(b.vel.length() * dt / 7)) : 1, h = dt / n; let dead = false; for (let s = 0; s < n && !dead; s++) {
      b.t += h; b.old.copy(b.pos); b.pos.addScaledVector(b.vel, h); const bv = b.vel.length(); b.vel.multiplyScalar(1 - b.drag * bv * h); b.vel.y -= b.g * h; dead = b.t > b.life;
      if (!dead) for (const q of this.units) {
        if (q === b.own || (q.K.solid ? q.gone || !b.round && (!q.alive || q.team === b.own.team) : !q.alive || q.team === b.own.team) || q.safeT > 0) continue;
        const dx = q.pos.x - b.pos.x, dy = q.pos.y - b.pos.y, dz = q.pos.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > 3600) continue;
        if (q.K.struck(q, b, bv, h, this)) { dead = true; break; }
      }
      if (!dead && F && b.pos.y < F.top) { const hit = F.block(b.old, b.pos); if (hit) { dead = true; b.pos.lerpVectors(b.old, b.pos, hit.t); this.land(b, hit.o); } else { const g = this.ground(b.pos.x, b.pos.z); if (b.pos.y < g) { dead = true; b.pos.y = g; this.land(b, null); } } }
      else if (!dead && !F && b.pos.y < 2600 && (i + this.n) % 3 === 0) { const g = this.ground(b.pos.x, b.pos.z); if (b.pos.y < g) { dead = true; this.emit('splash', { pos: b.pos.clone().setY(g), water: g <= 0.01 }); } } }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); if (this.spare.length < 900) this.spare.push(b); }
    }
  }
  // ---- on the battlefield ----
  // a shell ends in the ground, or in thing o
  land(b, o) {
    const G = b.round; if (!G) { this.emit('splash', { pos: b.pos.clone(), water: false, o, own: b.own }); if (o && b.dmg > 9) this.batter(o, b.dmg * 0.4, b.own); return; }
    if (G.he) this.explode(b.pos.clone(), G.he, b.own, 'shell'); else this.emit('land', { pos: b.pos.clone(), dir: b.vel.clone().normalize(), G, o, own: b.own }); if (o) this.batter(o, G.he ? 330 : 150, b.own);
  }
  // an explosion: E = { r: how far it reaches, dmg: to aircraft, blast: armour it gets through }. skip: a tank that has had its share already
  explode(pos, E, by, how, skip) {
    this.emit('boom', { pos, size: E.size || E.r / 11, land: true, by, how }); for (const q of this.units) { if (q === skip || !q.alive || q.safeT > 0 || q.team === (by && by.team) && q !== by) continue; const d = q.pos.distanceTo(pos); if (d < E.r) q.K.shock(q, pos, d, E, by, how, this); }
    const R = E.wide || E.r; if (this.field && !this.theirs(by)) this.field.near(pos.x, pos.z, R * 0.8, o => { const d = this.field.off(o, pos.x, pos.z); if (pos.y - (o.y || 0) > 12 || d > R * 0.8) return; if (o.t === 'tree') { if (!o.fall && d < R * 0.45) this.fell(o, (o.x - pos.x) / (d || 1), (o.z - pos.z) / (d || 1), 1.1, by); } else if (o.t === 'wall' || o.t === 'bale') this.crush(o, by); else if (o.t === 'house') this.batter(o, (E.wreck || E.r * 26) * (1 - d / R), by); });
  }
  // a house takes a hit; enough of them and it comes down
  batter(o, n, by) { if (this.theirs(by)) return; if (o.t === 'wall' || o.t === 'bale') { if (n > 40) this.crush(o, by); return; } if (o.t !== 'house' || o.ruin) return; o.hp -= n; if (o.hp <= 0) { o.h0 = o.h; o.h = 1.4; o.roof = 0; o.ruin = true; this.emit('ruin', { o, by }); } }
  crush(o, by) { if (o.gone || this.theirs(by)) return; o.gone = true; this.emit('crush', { o, by }); }
  fell(o, dx, dz, v, by) { if (o.fall || o.gone || this.theirs(by)) return; o.fall = 0.02; o.dir = Math.atan2(-dx, dz); o.fv = v; this.falling.push(o); this.emit('fell', { o, by, v }); }
  // the crew has a new tank: the old one stays where it burnt, and is in everybody's way. Says goodbye to the oldest when there are too many
  leave(p) {
    if (!p.wreck || !p.K.ground || !this.field) return; const g = { id: p.id, alive: false, gone: false, spec: p.spec, team: p.team, name: p.name, tk: p.tk, wreck: p.wreck, pos: p.pos.clone(), q: p.q.clone(), f: p.f.clone(), r: p.r.clone(), u: p.u.clone(), vel: v3(), life: p.life, pow: 0, kills: p.kills }, a = Math.atan2(p.f.x, p.f.z), o = { t: 'husk', x: p.pos.x, z: p.pos.z, y: this.ground(p.pos.x, p.pos.z) - 0.2, yaw: a, hx: p.spec.size[1] / 2, hz: p.spec.size[0] / 2 - 0.2, h: g.tk.bare ? 1.7 : p.spec.size[2] + 0.1, g };
    this.field.put(o); this.husks.push(o); this.emit('husk', { p, o }); if (this.husks.length > 14) this.clearHusk(this.husks[0]);
  }
  clearHusk(o) { const i = this.husks.indexOf(o); if (i >= 0) this.husks.splice(i, 1); this.field.take(o); this.emit('cleared', { o }); }
  /* Somebody points at something: an enemy (q), or a place. Everybody on that side sees it, and guided weapons lock on to it from further away. */
  spot(by, q, pos) {
    const M = this.marks; for (let i = M.length - 1; i >= 0; i--) if (M[i].by === by && (!q || M[i].q === q || !M[i].q === !q) || q && M[i].q === q && M[i].team === by.team) M.splice(i, 1); const m = { by, q: q || null, team: by.team, pos: (pos || q.pos).clone(), t: 0, life: q ? 26 : 34 }; M.push(m); this.emit('spot', { m }); return m;
  }
  marked(q, team) { return this.marks.find(m => m.q === q && m.team === team); }
  smoke(p, told) { const L = [], f = p.K.ground ? p.K.aim(p) : p.f, a = Math.atan2(f.x, f.z); for (let i = 0; i < 5; i++) { const b = a + (i - 2) * 0.36, d = 17 + this.rand() * 4, x = told ? told[i * 2] : p.pos.x + Math.sin(b) * d, z = told ? told[i * 2 + 1] : p.pos.z + Math.cos(b) * d, s = { x, y: this.ground(x, z) + 2.4, z, r: 5.4, t: 0, life: 15 }; this.smokes.push(s); L.push(s); } this.emit('smoke', { p, L }); }
  // trees on their way down, smoke that thins out
  stir(dt) {
    for (let i = this.falling.length - 1; i >= 0; i--) { const o = this.falling[i]; o.fv += (o.bush ? 5 : 1.9) * Math.sin(Math.max(0.12, o.fall)) * dt; o.fall += o.fv * dt; const end = o.bush ? 1.25 : 1.5; if (o.fall > end) { o.fall = end; this.falling.splice(i, 1); this.emit('felled', { o }); } }
    for (let i = this.marks.length - 1; i >= 0; i--) { const m = this.marks[i]; m.t += dt; if (m.q) { if (m.q.alive && !m.q.gone) m.pos.copy(m.q.pos); else m.t = Math.max(m.t, m.life - 1.5); } if (m.t > m.life) this.marks.splice(i, 1); }
    for (let i = this.smokes.length - 1; i >= 0; i--) { const s = this.smokes[i]; s.t += dt; if (s.t > s.life) this.smokes.splice(i, 1); }
  }
  // a shell got to a tank: R says what it did (armour.js)
  pierce(p, R, by, how, pos, G, told) {
    if (!p.alive || p.safeT > 0) return; const tell = { p, by, how, R, G: G || null, pos: pos.clone() }; if (!told && this.theirs(by)) { if (p.remote) this.emit('pierced', tell); return; }      // (only what it looks like)
    if (!told && !this.auth(p, by)) { R.news = p.K.guess(p, R); this.emit('claim', tell); return; }
    const crew = p.tk.crew, news = p.K.harm(p, R, by, how, this), n = crew - p.tk.crew, worth = n / p.spec.crew * 70 + news.length * 6; if (by) { by.hurtDone += Math.min(100, worth); p.hitBy.set(by, (p.hitBy.get(by) || 0) + (worth ? n + 0.7 : 0)); p.lastHit = { by, t: this.t, how }; } this.emit('pierced', tell); p.K.check(p, by, how, this);
  }
  dropFlare(p, s) {
    const f = { pos: p.pos.clone().addScaledVector(p.f, -p.spec.len * 0.3).addScaledVector(p.u, -0.8), vel: p.vel.clone().multiplyScalar(0.82).addScaledVector(p.r, s * (26 + this.rand() * 16)).addScaledVector(p.u, -22 - this.rand() * 10), t: 0, own: p, heat: 0 };
    this.flares.push(f); return f;
  }
  moveFlares(dt) {
    for (let i = this.flares.length - 1; i >= 0; i--) { const f = this.flares[i]; f.t += dt; f.vel.multiplyScalar(Math.exp(-1.05 * dt)); f.vel.y -= G0 * 0.8 * dt; f.pos.addScaledVector(f.vel, dt); f.heat = 2.7 * ss(0, 0.16, f.t) * (1 - ss(2.4, 3.6, f.t)); if (f.t > 3.8) this.flares.splice(i, 1); }
  }
  launch(p, t, id) {
    const i = p.rails.indexOf(true), m = { k: MISSILES.heat, id: id || (p.slot === undefined ? NEXT_ID++ : p.slot * 1000 + p.fired + 1), who: t, own: p, team: p.team, tgt: t, t: 0, lost: 0, a: v3(), pos: p.pos.clone().addScaledVector(p.u, -1.4).addScaledVector(p.r, (i % 2 ? 1 : -1) * p.spec.span * 0.3), vel: p.vel.clone().addScaledVector(p.f, 28).addScaledVector(p.u, -5), dir: p.f.clone(), old: v3(), best: 1e9, warned: false };
    p.msl--; p.rails[i] = false; p.fired++; m.d0 = t.pos.distanceTo(m.pos); this.missiles.push(m); this.emit('launch', { p, q: t, m, rail: i }); return m;
  }
  moveMissiles(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i], K = m.k, air = airAt(m.pos.y); m.t += dt; m.old.copy(m.pos); let V = m.vel.length(), end = m.t > K.life || (m.lost && m.t - m.lost > 1.6) || (m.t > 4 && V < K.slow); const t = m.tgt;
      m.dir.copy(m.vel).multiplyScalar(1 / V); _c.set(0, 0, 0);
      if (t && !m.lost && K.guide === 'spot' && !this.theirs(m.own) && (this.n + m.id) % 14 === 0 && this.smoked(m.pos, t.pos)) m.lost = m.t;      // it can't see through a smoke screen
      if (t && !m.lost) {
        _a.copy(t.pos).sub(m.pos); if (K.guide === 'spot') _a.y += 0.7; const d = _a.length(), off = Math.acos(clamp(_a.dot(m.dir) / d, -1, 1)); _b.copy(t.vel).sub(m.vel); m.d = d; m.close = -_a.dot(_b) / d;
        // flares, or a wreck, or the target slipping out of its view
        if (off > K.gimbal && d > 40 || t.alive === false && t.spec) m.lost = m.t;
        else {
          if (t.spec && !t.remote && K.guide === 'heat') this.tempt(m, t, d, dt);
          // proportional navigation: turn with the line of sight, several times as fast
          _f.copy(_a).cross(_b).multiplyScalar(1 / (d * d)); if (_f.length() > 2.4 && d > 90) m.lost = m.t;
          _c.copy(_f).cross(m.dir).multiplyScalar(4.2 * Math.max(m.close, V * 0.55)); _c.y += G0; if (m.t < 0.28) _c.multiplyScalar(0.12);
          const lim = Math.min(K.gMax * G0, K.turn * V * V * air), l = _c.length(); if (l > lim) _c.multiplyScalar(lim / l);
        }
      }
      m.a.lerp(_c, 1 - Math.exp(-dt / K.lag)); const side = m.a.length() / (K.gMax * G0); m.burn = m.t > 0.12 && m.t < K.boost;
      m.vel.addScaledVector(m.a, dt).addScaledVector(m.dir, dt * ((m.burn ? K.push : 0) - K.cd * V * V * air - side * side * 55)); if (!t || m.lost) m.vel.y -= G0 * dt; m.pos.addScaledVector(m.vel, dt);
      // the fuse: how close did it pass within this step, as seen from the target
      if (t && t.spec && t.alive && !t.remote && !end && K.guide === 'heat') { _a.copy(m.old).sub(t.pos).addScaledVector(t.vel, dt); _b.copy(m.pos).sub(t.pos); const near = segPoint(_a, _b); if (near < K.near && m.t > 0.25 && _b.dot(_h.copy(m.vel).sub(t.vel)) > 0) { this.blast(m, t, near); end = true; } }
      if (!end && K.he) end = this.ram(m, dt);
      if (!end && m.pos.y < 2600 && m.pos.y < this.ground(m.pos.x, m.pos.z)) { end = true; if (K.he) { m.pos.y = this.ground(m.pos.x, m.pos.z); this.explode(m.pos.clone(), K.he, m.own, m.arm); } else this.emit('boom', { pos: m.pos.clone(), size: 0.7, m, land: true }); }
      if (end) { this.missiles.splice(i, 1); if (t && t.spec && !m.hit && !K.he) this.emit('missed', { m, q: t }); this.emit('mslEnd', { m }); }
    }
  }
  // did something for the ground run into a tank, an aircraft or a house on its last bit of way?
  ram(m, dt) {
    const K = m.k, F = this.field; for (const q of this.units) {
      if (q === m.own || q.gone || q.safeT > 0 || q.alive && q.team === m.team || !q.alive && q.K.air || q.pos.distanceToSquared(m.pos) > 2500) continue;
      if (q.K.solid) { const dead = !q.alive; if (K.pen) { if (q.K.struck(q, m, 1, dt, this)) { m.hit = true; if (dead) this.explode(m.pos.clone(), K.he, m.own, m.arm); return true; } } else if (q.pos.distanceTo(m.pos) < 3.4) { this.explode(m.pos.clone(), K.he, m.own, m.arm); return true; } }
      else if (q.pos.distanceTo(m.pos) < (q.kind === 'heli' ? 4.5 : 5)) { this.explode(m.pos.clone(), K.he, m.own, m.arm); return true; }
    }
    if (F && m.pos.y < F.top) { const h = F.block(m.old, m.pos); if (h && (h.o.t !== 'tree' || h.o.s > 0.7)) { m.pos.lerpVectors(m.old, m.pos, h.t); this.explode(m.pos.clone(), K.he, m.own, m.arm); if (h.o.t !== 'tree') this.batter(h.o, 420, m.own); return true; } }
    return false;
  }
  // does a flare (or the sun) pull the seeker away? It depends on how bright the target is next to it
  tempt(m, t, d, dt) {
    if (m.t < 0.35 || m.own.pilot && m.own.pilot.sure) return; const ht = t.K.heat(t, m.pos) / (d * d); let hot = 0, which = null;
    for (const f of this.flares) { if (f.own.team === m.team || !f.heat) continue; const e = _d.copy(f.pos).sub(m.pos).length(); if (e > d * 1.35 + 60) continue; const off = Math.acos(clamp(_d.dot(_a) / (e * d), -1, 1)); if (off > 0.085 + 9 / d) continue; const h = f.heat / (e * e); if (h > hot) { hot = h; which = f; } }
    if (!which) return; const r = hot / (ht * (m.own.spec.gen === 'Near future' ? 1.5 : 1)); if (this.rand() < 0.72 * r / (1.8 + r) * dt) { m.tgt = which; m.fooled = true; this.emit('fooled', { m, q: t }); }
  }
  // a heat-seeker goes off beside its target, and splinters reach others near by
  blast(m, t, near) { t.K.fuse(t, m, near, this); for (const q of this.units) if (q !== t && q.alive && q.team !== m.team) { const d = q.pos.distanceTo(m.pos); if (d < SPLINTERS.r) q.K.shock(q, m.pos, d, SPLINTERS, m.own, 'missile', this); } }

  // s: the place it was hit (spotOn). told: another machine worked it out
  hurt(p, dmg, by, how, pos, told, s) {
    if (!p.alive || p.safeT > 0) return; if (this.net && !told && (AIMED[how] ? by && by.remote : p.remote)) return; // online: that is decided elsewhere
    if (by) { if (!told) dmg *= by.hits_ || 1; by.hurtDone += Math.min(dmg, p.hp); }
    const tell = { p, by, how, dmg, pos: pos ? pos.clone() : p.pos.clone(), s: s || null }; if (!this.auth(p, by)) { this.emit('claim', tell); return; }
    p.hp -= dmg; if (by) { p.hitBy.set(by, (p.hitBy.get(by) || 0) + dmg); p.lastHit = { by, t: this.t, how }; } this.emit('hit', tell);
    if (s) p.K.wear(p, s, dmg * (how === 'missile' ? 1.35 : 1), by, how, this); if (p.alive && p.hp <= 0) this.kill(p, how, by);
  }
  // off it comes, from u of the way along to where it ended before. Without most of a wing, or without any tail, nothing flies
  tear(p, z, u, by, how, told) {
    const D = p.dmg, from = D.cut[z]; if (u > from - 0.05) u = from * 0.5; if (from < 0.12 || u < 0) return false; D.cut[z] = u; D.d[z] = Math.min(D.d[z], 0.7); D.at[z] = u * 0.6; p.K.feel(p); this.emit('tear', { p, zone: z, u, from, by });
    const down = p.K.parted(p, z, u); if (!told && p.alive && down) this.kill(p, how || 'gun', by); return true;
  }
  tearQuiet(p, z, u) { const D = p.dmg, from = D.cut[z]; if (u >= from) return; D.cut[z] = u; p.K.feel(p); this.emit('tear', { p, zone: z, u, from, quiet: true }); p.K.parted(p, z, u, true); }
  // told: news from the machine it sits at (blind: nobody said how it happened)
  kill(p, how, by, told) {
    if (!p.alive) return; p.alive = false; p.hp = 0; p.deaths++; p.ctl.gun = false; if (p.gunOn) { p.gunOn = false; this.emit('gunOff', { p }); }
    // flying into the ground with someone on you counts as theirs
    if (!by && p.lastHit && this.t - p.lastHit.t < 14) by = p.lastHit.by;
    if (!by && how === 'ground' && !told && p.K.air) { let best = 1500; for (const q of this.foes(p)) { const d = q.pos.distanceTo(p.pos); if (d < best && offNose(q, p) < 0.6) { best = d; by = q; } } }
    const helped = told ? told.helped : []; if (by) by.spree = (by.spree || 0) + 1; if (by && !told) { by.kills++; const H = by.aboard; if (H) p.hitBy.set(H, 1e4); for (const [q, d] of p.hitBy) if (q !== by && q.team === by.team && d > p.hpMax * 0.22) { q.assists++; helped.push(q); } }      // (somebody flew him there)
    const loss = told ? told.loss : p.K.loss(p, how, this), whole = loss === 'burst'; p.wreck = p.K.wreck(p, loss, this);
    this.emit('kill', { p, by, how, helped, loss, blind: !!(told && told.blind), burst: whole, pos: p.pos.clone(), vel: p.vel.clone(), q: p.q.clone() }); if (!p.K.air) { /* it stays where it is */ } else if (how === 'ground') { p.gone = true; p.wreck = null; this.emit('crash', { p, pos: p.pos.clone() }); } else if (whole) { p.gone = true; p.wreck = null; }
    for (const q of this.units) if (q.tgt === p) { q.tgt = null; q.lockT = 0; q.locked = false; }
  }
  // two enemies in the same place
  bump() {
    const P = this.units; for (let i = 0; i < P.length; i++) { const a = P[i]; if (!a.alive || a.safeT > 0 || !a.K.air) continue; for (let j = i + 1; j < P.length; j++) { const b = P[j]; if (!b.alive || b.team === a.team || b.safeT > 0 || !b.K.air) continue; const x = a.pos.x - b.pos.x, y = a.pos.y - b.pos.y, z = a.pos.z - b.pos.z; if (x * x + y * y + z * z < 64) { if (this.auth(a)) this.kill(a, 'bump', b); if (this.auth(b)) this.kill(b, 'bump', a); } } }
  }
}
// what is left of a warhead for the others near by
const SPLINTERS = { r: 22, dmg: 30 };
// does the line a-b cross the box of half sizes X, Y, Z round the middle
function slab(a, b, X, Y, Z) {
  let t0 = 0, t1 = 1; for (const [p, q, s] of [[a.x, b.x, X], [a.y, b.y, Y], [a.z, b.z, Z]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (Math.abs(p) > s) return false; continue; } let u = (-s - p) / d, w = (s - p) / d; if (u > w) { const k = u; u = w; w = k; } if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return false; } return true;
}
// closest the line a-b comes to the middle
function segPoint(a, b) { _h.copy(b).sub(a); const l = _h.lengthSq(), k = l > 0 ? clamp(-a.dot(_h) / l, 0, 1) : 0; return _h.multiplyScalar(k).add(a).length(); }
