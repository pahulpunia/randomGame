/* The missions: everybody plays for the Cats, against Hounds that the computer runs.
     Kibble run (convoy)   convoys of trucks cross the field on the long road, with tanks round them. Stop enough of them.
     The Kennel (base)     their camp behind the village: radar, fuel, ammunition, command bunker. Destroy all four before the time is up. What is gone
                           is missed: no radar, no more jets; no fuel, they come back slowly; no ammunition, no more battle tanks; no bunker, bad aim.
   front.js has one of these when such a battle is on and asks it who sits on the other side, where they start, where everybody drives to, and whether
   it is over. F.tickets: how many vehicles the people can still lose, and how many trucks or buildings are left to do. Online the host's machine decides and tells
   the others (tell, hear). The trucks and buildings themselves are in camp.js. No graphics in here. */
'use strict';
const TASKS = {
  war: { n: 'Capture zones', d: 'Two sides, three zones. Hold more of them than the Hounds.' },
  convoy: { n: 'Kibble run', d: 'Trucks full of kibble cross the field, with tanks round them. Stop enough of them. Everybody plays for the Cats.' },
  base: { n: 'The Kennel', d: 'The Hounds have a camp behind the village. Destroy the radar, the fuel, the ammunition and the command bunker. Everybody plays for the Cats.' },
  free: { n: 'Practice', d: 'No computers and no end. Empty tanks stand about to shoot at, and you can sit in anything. With friends, everybody is against everybody.' }
};
// how many trucks each convoy has
const TRUCKS = { short: [5, 6], normal: [5, 6, 7], long: [5, 6, 7, 7] };
// who sits on the other side: the same seats in every battle, on every machine. Not all of them are used at once
const FOES = {
  convoy: [...Array(7).fill('kibble'), 'dachshund', 'pointer', 'rottweiler', 'dachshund', 'rottweiler', 'saluki', 'rottweiler', 'pointer', 'jackal'],
  base: ['radar', 'fuel', 'depot', 'hq', 'rottweiler', 'pointer', 'dachshund', 'rottweiler', 'saluki', 'jackal', 'rottweiler', 'pointer', 'dachshund', 'mastiff']
};
const FATE = { wait: 0, on: 1, done: 2, through: 3 }, SIGNS = { radar: 'R', fuel: 'F', depot: 'A', hq: 'C' };
const isMission = o => !!o && (o.task === 'convoy' || o.task === 'base');

class Mission {
  constructor(F) {
    const o = F.o, hard = Math.max(0, ['easy', 'normal', 'hard', 'ace'].indexOf(o.level)); this.F = F; this.k = o.task; this.base = this.k === 'base'; this.hard = hard; this.runs = TRUCKS[o.length] || TRUCKS.normal; this.all = this.runs.reduce((a, b) => a + b, 0);
    this.need = this.base ? 4 : Math.ceil(this.all * [0.4, 0.5, 0.58, 0.65][hard]); this.wave = 0; this.on = false; this.wt = 30; this.sent = 0; this.sentT = 0; this.stopped = 0; this.through = 0; this.side = (o.seed || 0) & 1; this.quota = 99; this.why = ''; this.alarm = 0;
  }
  // +1: this convoy comes from the west, -1: from the east
  get dir() { return (this.side + this.wave) & 1 ? -1 : 1; }
  // how many vehicles so many people may lose before it is over. (What the computers lose does not count: they come back again and again)
  spare(n) { const L = { short: 0.75, normal: 1, long: 1.35 }[this.F.o.length] || 1, [a, b] = (this.base ? [[7, 4], [5, 3], [4, 3], [3, 3]] : [[5, 3], [3, 3], [3, 2], [2, 2]])[this.hard]; return Math.round((a + b * n) * L); }
  // how long it can last
  get time() { return this.base ? (this.F.T.min + [8, 4, 4, 4][this.hard]) * 60 : 1e9; }
  // more people than there were: more to spare
  more(n) { if (n <= this.people) return; const F = this.F, k = this.spare(n) - this.spare(this.people); this.people = n; F.tickets[0] += k; F.full[0] = Math.max(F.full[0], F.tickets[0]); }
  // everybody has a seat: sort them out. cats: how many play on this side, people: how many of them are people
  ready(cats, people = 1) {
    const F = this.F, U = F.w.units; this.cats = cats; this.trucks = U.filter(p => p.spec.wheeled); this.forts = U.filter(p => p.spec.still); this.guards = U.filter(p => p.team === 1 && !p.spec.camp); for (const p of [...this.trucks, ...this.forts]) { p.fate = FATE.wait; p.job = 'camp'; } this.trucks.forEach((p, i) => { p.name = 'Truck ' + (i + 1); p.no = 21 + i * 7; }); for (const p of this.forts) p.name = p.spec.n;
    const R = this.spare(people); this.people = people; F.full = [R, this.need]; F.tickets = [R, this.need]; F.left = this.time;
    this.road = this.level(FIELD.roads[1].P.map(q => [q[0] + FIELD.cx, q[2] + FIELD.cz])); for (const f of FIELD.forts) f.unit = this.forts.find(p => p.spec.id === f.id) || null; this.sign();
  }
  // how many of the guards are about: more against more of you, more in later convoys
  get strong() { const f = clamp(this.cats / 6, 0.4, 1.5) * (this.base ? [0.85, 1.15, 1.2, 1.35] : [0.8, 1, 1.1, 1.2])[this.hard]; return clamp(Math.round((this.base ? 6 : 4.4 + 2.4 * this.wave) * f), 2, this.guards.length); }

  // only as much of the road as a truck gets up: towards the ends it runs into the hills
  level(R) { const steep = i => Math.abs(groundAt(...R[i + 3]) - groundAt(...R[i])) > 0.23 * Math.hypot(R[i + 3][0] - R[i][0], R[i + 3][1] - R[i][1]), m = R.length >> 1; let a = m, b = m; while (a > 0 && !steep(a - 1)) a--; while (b < R.length - 1 && !steep(b - 3)) b++; return R.slice(a, b); }
  // ---- the road: j counts its points from where this convoy comes in ----
  at(j) { const R = this.road, n = R.length - 1; j = clamp(j, 0, n); return R[this.dir > 0 ? j : n - j]; }
  // how far along the road (0 at the west end .. 1) the first of the trucks is, or where they will come from
  head() { let best = -1; for (const p of this.trucks) if (p.alive && !p.gone) best = Math.max(best, this.along(p)); const u = best < 0 ? 0 : best / (this.road.length - 1); return this.dir > 0 ? u : 1 - u; }
  along(p) { let best = 0, d = 1e12; const n = this.road.length; for (let j = 0; j < n; j += 2) { const q = this.at(j), e = (q[0] - p.pos.x) ** 2 + (q[1] - p.pos.z) ** 2; if (e < d) { d = e; best = j; } } return best; }

  // ---- where they start. True: done, false: like in any other battle ----
  place(p, i, first) {
    if (!p.team) return false; const F = this.F, w = F.w; if (p.spec.still) { const f = FIELD.forts.find(f => f.unit === p); p.place(v3(f.x, 0, f.z), v3(-Math.sin(f.yaw), 0, -Math.cos(f.yaw)), 0); p.fate = FATE.on; return true; }
    const g = this.guards.indexOf(p); if (p.spec.wheeled) { if (first) this.park(p); else { const [x, z] = this.at(3), [X, Z] = this.at(6); p.place(v3(x, 0, z), v3(X - x, 0, Z - z).normalize(), 4); p.safeT = 3; p.fate = FATE.on; if (p.pilot) p.pilot.fresh(); } return true; }
    if (first && (!this.base || g >= this.strong)) { this.park(p); return true; } if (!p.K.ground) return false;
    // the camp's guards at their posts; a convoy's round the place where the trucks come in
    let x, z, fx = 0, fz = 1; if (this.base) { if (!first) return false; const c = FIELD.site.kennel, L = [[-14, 100], [-6, 6], [-90, 340], [70, 96], 0, 0, [150, 330], [12, -58], [90, 420]][g] || [0, 0]; x = FIELD.cx + c[0] + L[0]; z = FIELD.cz + c[1] + L[1]; } else { const tank = p.job === 'tank', j = p.job === 'aa' ? 2 : tank ? 5 + g : 10 + g, q = this.at(j), s = this.at(j + 3), side = tank ? -17 : 0; fx = s[0] - q[0]; fz = s[1] - q[1]; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; x = q[0]; z = q[1] + side; }
    [x, z] = this.room(p, x, z); p.reset(); p.place(v3(x, groundAt(x, z) + 1.2, z), v3(fx, 0, fz), 0); p.gone = false; p.safeT = first ? 0 : 3; if (p.pilot) p.pilot.fresh(); return true;
  }
  // the nearest place to x, z where a tank can stand
  room(p, x, z) {
    for (let n = 0; n < 60; n++) { const a = n * 2.4, d = 4.2 * Math.sqrt(n), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; let ok = groundAt(X, Z) > 0.05; for (const u of this.F.w.units) if (u !== p && u.K.ground && !u.gone && Math.hypot(u.pos.x - X, u.pos.z - Z) < 8.5) ok = false; if (ok) FIELD.near(X, Z, 7, o => { if (o.t !== 'tree' && o.t !== 'bale' && FIELD.off(o, X, Z) < 4 || o.t === 'tree' && Math.hypot(o.x - X, o.z - Z) < 4) ok = false; }); if (ok) return [X, Z]; } return [x, z];
  }
  park(p) { p.alive = false; p.gone = true; p.wreck = null; }
  // somebody on the other side who has not been needed so far
  idle(p, st) { return !!p.team && !p.alive && p.gone && !(st ? st[0] + st[1] + st[2] : p.kills + p.deaths); }
  // your side starts closer than in a battle for the zones, and moves up once something in the camp is gone
  starts() { const N = FIELD.near_; return !this.base || this.stopped < 1 ? N : this.up || (this.up = N.map(q => ({ x: q.x, z: q.z - 270, y: groundAt(q.x, q.z - 270) }))); }
  // this machine runs them from now on (the host left): carry on where they are
  adopt(p) { if (p.alive && p.gone && this.F.found(p)) return; if (p.alive && p.gone) { if (p.fate === FATE.wait && p.spec.camp || !p.spec.camp && !p.spec.still && this.guards.indexOf(p) >= this.strong) this.park(p); else this.F.place(p, 0, false); } else if (!p.alive && this.base && !p.spec.camp && this.guards.indexOf(p) < this.strong && !this.F.queue.some(q => q.p === p)) this.F.queue.push({ p, t: 9 }); }

  // ---- who drives where ----
  // one new way a time: finding one takes a moment
  goal(D, name, x, z, r, o) { if (!FIELD.flows[name] && D.goal && this.quota-- <= 0) return; D.goal = { name, x, z, r, ...o }; }
  // place j of 0..10 along the road, `off` metres beside it (+ is the Cats' side)
  station(j, off) { const R = this.road, n = R.length - 1, i = clamp(Math.round(j / 10 * n), 4, n - 4), a = R[i - 3], b = R[i + 3], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return [R[i][0] + nx * off, R[i][1] + nz * off, nx, nz]; }
  plan() {
    const O = this.F.orders[0], lead = O && O.k === 'follow' && O.by.alive && O.by.K.ground ? O.by : null; let nth = 0; for (const p of this.F.w.units) if (!p.team && p.pilot && p.pilot.drive) p.pilot.hunts = !!(p.pilot.always || O && O.z >= 0);      // (told to: then they go for the trucks and buildings too)
    const F = this.F, w = F.w, L = w.units.filter(p => p.alive && !p.gone && p.K.ground && p.pilot && p.pilot.drive); if (this.base) this.siege(L, O, lead); else {
      const h = this.head(), d = this.dir; for (const p of L) { const D = p.pilot, own = !p.team, spread = p.id % 3 - 1; if (own && lead) { F.behind(p, O, nth++); continue; } if (own) { const j = clamp(Math.round((this.on ? h + d * 0.17 : 0.5 - d * 0.14) * 10 + spread * 1.2), 1, 9), off = D.aa ? 270 : 215, [x, z, nx, nz] = this.station(j, off); this.goal(D, (D.aa ? 'sa' : 's') + j, x, z, 32, { fx: -nx, fz: -nz }); }
        else { const lead = p.job === 'light', j = clamp(Math.round(h * 10 + d * (this.on ? D.aa ? 0.8 : lead ? 1.4 : 0.9 : 0.4)), 0, 10), off = D.aa || lead ? 0 : -46, [x, z, nx, nz] = this.station(j, off); this.goal(D, (off ? 'n' : 'r') + j, x, z, off ? 30 : 24, { fx: nx, fz: nz, pass: this.on && !off }); } }
    } this.quota = 1;
  }
  siege(L, O, lead) {
    let nth = 0;
    const w = this.F.w, c = FIELD.site.kennel, X = FIELD.cx + c[0], Z = FIELD.cz + c[1], left = this.forts.filter(f => f.alive), at = new Map(); let near = null, nd = 420; for (const p of w.units) if (!p.team && p.alive && !p.gone && p.K.ground) { const d = Math.hypot(p.pos.x - X, p.pos.z - Z); if (d < nd) { nd = d; near = p; } }
    for (const p of L) { const D = p.pilot; if (!p.team) { if (lead) { this.F.behind(p, O, nth++); continue; } if (D.aa) { const s = this.stopped ? 330 : 520; this.goal(D, 'ka' + s, X + 24, Z + s, 40, { fx: 0, fz: -1 }); continue; }
        // the computers hold the ground in front of the camp and keep its guards busy: the buildings are for the people
        if (!D.hunts) { const s = p.id % 3 - 1; this.goal(D, 'b' + s, X + s * 120, Z + 236 - Math.abs(s) * 26, 34, { fx: 0, fz: -1 }); continue; } let best = null, top = -1e9; for (const f of left) { const s = (O && O.z >= 0 && this.forts[O.z] === f ? 9 : 0) - f.pos.distanceTo(p.pos) / 260 - (at.get(f) || 0) * 0.8 + (D.fort === f ? 0.8 : 0) + (p.id * 7 + f.id * 3) % 5 * 0.1; if (s > top) { top = s; best = f; } } if (!best) continue; at.set(best, (at.get(best) || 0) + 1); D.fort = best; this.goal(D, 'f' + best.spec.id, best.pos.x, best.pos.z + 46, 62, { fx: 0, fz: -1 }); continue; }
      const g = this.guards.indexOf(p); if (D.aa) { const s = g & 1 ? 1 : -1; this.goal(D, 'g' + s, X + s * 9, Z + (s > 0 ? 8 : -40), 24, { fx: 0, fz: 1 }); continue; } // somebody is in the camp, or close to it: everybody back. Otherwise they hold the ground before it
      if (near && this.stopped + (nd < 300) > 0) { const s = near.pos.x < X ? -1 : 1; this.goal(D, 'd' + s, X + s * 34, Z + 34, 46, { fx: 0, fz: 1 }); } else { const P = [[-20, 455], [130, 390], [-150, 380]][g % 3]; this.goal(D, 'h' + g % 3, X + P[0], Z + P[1], 40, { fx: 0, fz: 1 }); } }
  }

  // ---- how it goes (the host's machine, or yours when you play alone) ----
  step(dt) {
    const F = this.F, w = F.w; if ((this.base ? this.forts : this.trucks)[0].remote) return;      // (the host left a moment ago, and they aren't handed over yet)
    this.alarm = Math.max(0, this.alarm - dt); if (!this.base) {
      const n = this.runs[this.wave] || 0; if (!this.on) { if (this.wave < this.runs.length && (this.wt -= dt) <= 0) this.launch(); }
      else {
        this.sentT -= dt; if (this.sent < n && this.sentT <= 0) { const [x, z] = this.at(3); if (!this.trucks.some(p => p.alive && !p.gone && Math.hypot(p.pos.x - x, p.pos.z - z) < 15)) { const p = this.trucks[this.sent++]; this.sentT = 2.7; F.back(p, p.spec.id); } }
        for (const p of this.trucks) if (p.fate === FATE.on && p.alive && !p.remote && p.pilot && p.pilot.i >= this.road.length - 7) this.pass(p);
        if (this.sent >= n && this.trucks.every(p => p.fate !== FATE.on)) this.rest();
      }
    } this.sign();
  }
  // off they go
  launch() { const F = this.F; this.on = true; this.sent = 0; this.sentT = 5; for (const p of this.trucks) p.fate = FATE.wait; this.guards.slice(0, this.strong).forEach(p => { if (!p.alive) F.back(p, p.spec.id); }); F.w.emit('convoy', { n: this.wave, dir: this.dir, on: true }); }
  rest() { this.on = false; this.wave++; this.wt = 26; for (const p of this.trucks) p.fate = FATE.wait; if (this.wave < this.runs.length) this.F.w.emit('convoy', { n: this.wave, dir: this.dir, on: false }); }
  pass(p) { this.park(p); p.fate = FATE.through; this.through++; this.F.w.emit('passed', { p }); }
  // is it over? 0: done, 1: lost
  verdict() { const F = this.F; if (this.stopped >= this.need) return 0; if (F.tickets[0] <= 0) { this.why = 'empty'; return 1; } if (this.base ? F.left <= 0 : this.through > this.all - this.need) { this.why = this.base ? 'time' : 'through'; return 1; } return null; }
  // somebody or something is gone. boss: this machine keeps the count. Returns after how long it comes back, or null
  lost(p, by, boss) {
    const F = this.F; if (!p.team) { const real = p.human || p === F.me; if (boss && real) F.tickets[0]--; return p === F.me ? 5 : real ? 5 : 11 + F.r() * 6; }
    if (p.spec.camp) { if (p.fate === FATE.done) return null; p.fate = FATE.done; this.alarm = 25; if (boss) { this.stopped++; F.tickets[1] = Math.max(0, this.need - this.stopped); } if (by && !by.team) by.caps = (by.caps || 0) + 1; if (p.spec.id === 'hq' || p.spec.id === 'radar') for (const q of this.guards) if (q.pilot && q.pilot.setSkill && (p.spec.id === 'hq' || q.spec.stream)) q.pilot.setSkill(q.skill = q.skill * 0.6); this.sign(); return null; }
    if (!this.base || this.guards.indexOf(p) >= this.strong) return null; const down = k => !this.forts.some(f => f.spec.id === k && f.alive); if (p.job === 'jet' && down('radar') || p.job === 'tank' && down('depot')) return null; return (22 + F.r() * 8) * (p.kind === 'heli' ? 2 : 1) * (down('fuel') ? 2 : 1);
  }
  // the signs over the field: the convoy, or what is still standing
  sign() {
    const F = this.F; if (this.base) { if (!F.zones.length || !F.zones[0].fort) F.zones = this.forts.map(f => ({ k: SIGNS[f.spec.id], n: f.spec.n, up: f.spec.size[2] + 7, fort: f, x: f.pos.x, z: f.pos.z, y: f.pos.y, r: 15, own: 1, v: 0, in: [0, 0] })); for (const z of F.zones) { z.own = z.fort.alive ? 1 : 0; z.x = z.fort.pos.x; z.y = z.fort.pos.y; z.z = z.fort.pos.z; } return; }
    if (!F.zones.length || F.zones[0].k !== 'K') F.zones = [{ k: 'K', n: 'Convoy', up: 20, x: 0, y: 0, z: 0, r: 15, own: 1, v: 0, in: [0, 0] }]; const z = F.zones[0]; let best = -1, q = this.at(4); for (const p of this.trucks) if (p.alive && !p.gone) { const j = p.pilot && p.pilot.i !== undefined ? p.pilot.i : this.along(p); if (j > best) { best = j; q = [p.pos.x, p.pos.z]; } } z.x = q[0]; z.z = q[1]; z.y = groundAt(q[0], q[1]); z.own = this.on ? 1 : -1;
  }

  // ---- online: what the host tells, in whole numbers ----
  tell() { const U = this.base ? this.forts : this.trucks; return [this.wave, this.on ? 1 : 0, Math.round(this.wt * 10), this.sent, this.stopped, this.through, U.reduce((a, p, i) => a + p.fate * 4 ** i, 0)]; }
  hear(d, i, first) {
    const w = this.F.w, n = v => Math.max(0, Math.round(d[i + v]) || 0), wave = Math.min(n(0), this.runs.length), on = !!d[i + 1], U = this.base ? this.forts : this.trucks; if (!first && !this.base && (wave !== this.wave || on !== this.on) && wave < this.runs.length) { this.wave = wave; this.on = on; w.emit('convoy', { n: wave, dir: this.dir, on }); } this.wave = wave; this.on = on; this.wt = d[i + 2] / 10 || 0; this.sent = n(3); this.stopped = n(4); this.through = n(5);
    U.forEach((p, j) => { const f = Math.floor(n(6) / 4 ** j) % 4, was = p.fate; p.fate = f; if (f === FATE.through && was !== f) { if (p.alive) this.park(p); if (!first) w.emit('passed', { p }); } if (f === FATE.done && p.spec.still && p.alive && (p.lateT = (p.lateT || 0) + 1) > 2) { p.tk.boom = true; w.kill(p, 'shell', null, { helped: [], loss: 'blow' }); } if (f === FATE.wait && p.spec.wheeled && p.alive && !p.gone) { if ((p.lateT = (p.lateT || 0) + 1) > 3) this.park(p); } else if (f === FATE.on) p.lateT = 0; }); this.sign();
  }

  // ---- in words ----
  // under the two numbers at the top, and between them
  labels() { return [this.F.full[0] < 1e8 ? 'Reserves' : '', this.base ? 'Targets left' : 'Trucks to stop']; }
  clock() { const S = Math.max(0, Math.ceil(this.base ? this.F.left : this.wt)), t = `${Math.floor(S / 60)}:${String(S % 60).padStart(2, '0')}`; if (this.base) return t; if (this.wave >= this.runs.length) return ''; if (!this.on) return `Convoy ${this.wave + 1} of ${this.runs.length}, from the ${this.dir > 0 ? 'west' : 'east'} in ${t}`; const n = this.runs[this.wave] - this.trucks.filter(p => p.fate === FATE.done || p.fate === FATE.through).length; return `Convoy ${this.wave + 1} of ${this.runs.length}: ${n} truck${n === 1 ? '' : 's'} left`; }
  // how it ended. won: did the Cats win
  words(won) { return this.base ? { t: won ? 'The Kennel is gone' : 'The Kennel still stands', d: won ? 'Radar, fuel, ammunition and bunker, all four.' : `${this.stopped} of 4 destroyed. ${this.F.tickets[0] <= 0 ? 'There was nothing left to drive.' : 'Time ran out.'}` } : { t: won ? 'The bowl stays empty' : 'The kibble got through', d: `${this.stopped} truck${this.stopped === 1 ? '' : 's'} stopped, ${this.through} got through. ${won ? '' : this.F.tickets[0] <= 0 ? 'There was nothing left to drive.' : `You needed ${this.need}.`}` }; }
}

/* The computer's truck drivers: along the road, not too close to the one in front, round what lies in the way, and faster when somebody shoots. */
class Trucker {
  constructor(p, w, M) { this.p = p; this.w = w; this.M = M; this.r = rng(p.id * 733 + 5); this.skill = 0.5; p.pilot = this; this.fresh(); }
  fresh() { this.i = -1; this.off = 0; this.tick = this.r() * 0.2; this.slow = 1; this.stuck = 0; this.back = 0; this.tries = 0; this.far = 0; this.idle = 0; }
  // beside point j of the road, off metres to its right
  side(j, off, o) { const M = this.M, a = M.at(j - 1), b = M.at(j + 1), q = M.at(j), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; o[0] = q[0] - (b[1] - a[1]) / l * off; o[1] = q[1] + (b[0] - a[0]) / l * off; return o; }
  // what is in the way there? 0 nothing .. more is worse
  shut(off) {
    const p = this.p, w = this.w, o = _k1; let bad = 0; for (let s = 2; s <= 6; s++) { this.side(this.i + s, off, o); const [x, z] = o; FIELD.near(x, z, 3, q => { if (q.t === 'tree' ? !q.bush && !q.fall && Math.hypot(q.x - x, q.z - z) < 1.9 : q.t !== 'wall' && q.t !== 'bale' && FIELD.off(q, x, z) < 1.75) bad += 7 - s; }); for (const q of w.units) { if (q === p || q.kind !== 'tank' || q.gone || q.spec.still || q.alive && q.spec.wheeled) continue; const X = x - q.pos.x, Z = z - q.pos.z, a = Math.abs(X * q.f.x + Z * q.f.z) - q.spec.size[0] / 2, b = Math.abs(X * q.f.z - Z * q.f.x) - q.spec.size[1] / 2; if (Math.max(a, b) < 1.7 && !(q.alive && q.team === p.team && q.V > 4)) bad += 7 - s; } } return bad;
  }
  look() {
    const p = this.p, w = this.w, M = this.M; let best = this.off, top = 1e9; for (const c of [0, 3.1, -3.1, 4.5, -4.5, 6.2, -6.2, 8.4, -8.4]) { const s = this.shut(c) * 9 + Math.abs(c - this.off) * 0.7 + Math.abs(c) * 0.5; if (s < top) { top = s; best = c; } } this.off = best; this.blocked = top > 20;
    this.slow = 1; for (const q of M.trucks) { if (q === p || !q.alive || q.gone || !q.pilot || !(q.pilot.i > this.i || q.pilot.i === this.i && q.id < p.id)) continue; const d = q.pos.distanceTo(p.pos); if (d < 24) this.slow = Math.min(this.slow, clamp((d - 11.5) / 9, 0, 1)); }
  }
  step(dt) {
    const p = this.p, c = p.ctl, k = p.tk, M = this.M, n = M.road.length; if (this.i < 0) this.i = M.along(p); const dist = j => { const q = M.at(j); return (q[0] - p.pos.x) ** 2 + (q[1] - p.pos.z) ** 2; }; while (this.i < n - 1 && dist(this.i + 1) <= dist(this.i)) this.i++;
    // it will not get any further: that counts as stopped
    if (this.i > this.far) { this.far = this.i; this.idle = 0; } else if ((this.idle += dt) > 75) { this.w.kill(p, 'ground'); return; }
    this.tick -= dt; if (this.tick <= 0) { this.tick += 0.25; this.look(); } c.turn = 0; c.brake = false; if (k.off[0] || k.off[1]) { c.go = 0; return; }
    if (this.back > 0) { this.back -= dt; c.go = -0.8; c.turn = this.off > 0 ? 0.7 : -0.7; return; }
    const q = this.side(this.i + 3 + Math.round(Math.abs(k.v) * 0.14), this.off, _k1), a = wrapPi(Math.atan2(q[0] - p.pos.x, -(q[1] - p.pos.z)) - Math.atan2(p.f.x, -p.f.z)); c.turn = clamp(a * 2.4, -1, 1); c.go = (M.alarm > 0 ? 1 : 0.78) * this.slow * clamp(1.3 - Math.abs(a) * 0.9, 0.35, 1); c.brake = c.go < 0.05;
    // wheels turning but not moving: back a little, and round the other side. What still blocks the road after a while is pushed off it
    if (c.go > 0.2 && Math.abs(k.v) < 0.5 && !k.stall) { this.stuck += dt; if (this.stuck > 2) { this.stuck = 0; this.back = 1.4; this.off = -this.off; if (++this.tries > 3) { this.tries = 0; const [x, z] = this.side(this.i + 2, 0, _k1); const L = []; FIELD.near(x, z, 9, o => { if (o.t === 'husk') L.push(o); }); for (const o of L) this.w.clearHusk(o); } } } else this.stuck = Math.max(0, this.stuck - dt * 0.4);
  }
}
const _k1 = [0, 0];
