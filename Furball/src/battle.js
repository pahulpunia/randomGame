/* The rules of a fight: who is in it, where they start, coming back after being shot down, the score, and when it is over.
   Team battle: the Alley Cats against the Hounds, first to a number of kills. Duel: you against one of the Hounds' aces, one life each.
   Free (isFree): no computers and no end. Alone you just fly; with friends everybody is against everybody. Each machine then counts its own player as side 0
   and all the others as side 1, whatever the room says, so nothing that asks "is he on my side?" has to know about it. On a battlefield empty tanks stand about to shoot at. */
'use strict';
const CATS = ['Jinx', 'Tux', 'Calico', 'Manx', 'Socks', 'Pickles', 'Ziggy', 'Mochi', 'Smudge', 'Boots', 'Biscuit', 'Marble'], DOGS = ['Rex', 'Fang', 'Diesel', 'Brutus', 'Gnash', 'Bones', 'Ripper', 'Buster', 'Tank', 'Rufus', 'Mange', 'Bruno'];
const FLEET = { modern: { cats: ['ocelot', 'caracal', 'lynx'], dogs: ['jackal', 'mastiff', 'jackal'] }, mixed: { cats: ['ocelot', 'margay', 'caracal', 'lynx', 'smilodon'], dogs: ['jackal', 'cerberus', 'mastiff', 'whippet', 'jackal'] }, future: { cats: ['margay', 'smilodon'], dogs: ['cerberus', 'whippet', 'whippet'] } };
const isFree = o => !!o && (onLand(o) || o.what === 'ground' ? o.task === 'free' : !!o.free);
// what everybody has done so far, in one line
const tallyOf = (T, n = 'Free flight') => T.length < 2 ? T.length && T[0].kills ? `${n}, ${T[0].kills} down` : n : T.slice(0, 5).map(q => `${q.me ? 'You' : q.name} ${q.kills}`).join('   ');
const LENGTHS = { short: { n: 'Quick', goal: 10, min: 6 }, normal: { n: 'Normal', goal: 20, min: 10 }, long: { n: 'Long', goal: 40, min: 18 } };

/* The Hounds' aces, in the order you meet them. say: what they tell you on the radio. */
const ACES = [
  { id: 'beagle', n: 'Beagle', who: 'First week out of the kennel. Eager, loud, and flies in straight lines.', jet: 'jackal', skill: 0.24, style: 'angles', nerve: 0.4, map: 'isles', time: 'morning', sky: 'few', paint: { n: 'Beagle', pat: 1, c: ['#c9b89a', '#7a5236', '#ddd6c8', '#ffffff'], mark: 'dog' } },
  { id: 'basset', n: 'Basset', who: 'Slow to anger, slow to turn, very hard to knock down.', jet: 'mastiff', skill: 0.4, style: 'angles', nerve: 0.5, tough: 1.35, map: 'mesa', time: 'dusk', sky: 'puffs', paint: { n: 'Basset', pat: 1, c: ['#8f5a36', '#e8dfd0', '#c9bda8', '#3a2418'], mark: 'dog' } },
  { id: 'greyhound', n: 'Greyhound', who: 'Never turns when he can run. Watch him come back at you from above.', jet: 'jackal', skill: 0.55, style: 'energy', nerve: 0.7, map: 'isles', time: 'noon', sky: 'puffs', paint: { n: 'Greyhound', pat: 5, c: ['#aeb7bd', '#e7ebed', '#8a959c', '#2b6fd6'], mark: 'dog' } },
  { id: 'husky', n: 'Husky', who: 'Grew up in these mountains. Uses every one of them.', jet: 'mastiff', skill: 0.64, style: 'energy', nerve: 0.6, map: 'peaks', time: 'morning', sky: 'few', paint: { n: 'Husky', pat: 2, c: ['#e6ecef', '#5f7380', '#cfd8dd', '#4fc3ff'], mark: 'dog' } },
  { id: 'basenji', n: 'Basenji', who: 'The dog that never barks. You will not hear him coming.', jet: 'margay', skill: 0.72, style: 'ambush', nerve: 0.8, quiet: true, map: 'peaks', time: 'dawn', sky: 'deck', paint: { n: 'Basenji', pat: 0, c: ['#24221f', '#1a1917', '#2e2b27', '#b9843a'], mark: 'dog' } },
  { id: 'rottweiler', n: 'Rottweiler', who: 'Comes at you head on and does not move first.', jet: 'mastiff', skill: 0.8, style: 'joust', nerve: 1, tough: 1.2, map: 'mesa', time: 'noon', sky: 'puffs', paint: { n: 'Rottweiler', pat: 3, c: ['#1f1d1c', '#7a4a22', '#2b2826', '#ffb21f'], mark: 'dog' } },
  { id: 'borzoi', n: 'Borzoi', who: 'The best the Hounds ever trained. Polite. Patient. Always behind you.', jet: 'smilodon', skill: 0.88, style: 'energy', nerve: 0.8, map: 'isles', time: 'dusk', sky: 'towers', paint: { n: 'Borzoi', pat: 5, c: ['#e9e5dc', '#b08a4f', '#d8d2c5', '#7d1420'], mark: 'dog' } },
  { id: 'cerberus', n: 'Cerberus', who: 'The leader of the pack. Two drones fly wherever it looks: three heads, one mind.', jet: 'cerberus', skill: 0.95, style: 'angles', nerve: 0.9, drones: 2, map: 'peaks', time: 'dusk', sky: 'sea', paint: { n: 'Cerberus', pat: 2, c: ['#17181c', '#0e0f12', '#1d1f24', '#ff1f2e'], mark: 'dog' } }
];

class Battle {
  constructor(o) { this.o = o; this.mode = o.mode; this.L = LEVELS[o.level] || LEVELS.normal; this.T = LENGTHS[o.length] || LENGTHS.normal; this.score = [0, 0]; this.goal = this.T.goal; this.left = this.T.min * 60; this.queue = []; this.over = null; this.t = 0; this.r = rng(o.seed || Date.now()); this.started = false; this.hum = {}; this.free = isFree(o); if (this.free) this.goal = this.left = 1e9; }
  build() {
    const o = this.o, L = this.L, D = MAPS[o.map], w = this.w = new World({ ground: groundAt, cloudy: (a, b) => Clouds.between(a, b), seed: Math.floor(this.r() * 1e6), sun: sunFor(o.time), cx: D.home[0], cz: D.home[1], radius: this.mode === 'duel' ? 11000 : 13500, ceil: 9500 });
    this.ax = this.r() * TAU; const me = this.me = w.add(new Unit(o.jet, 0, pilotName())); me.human = true; me.paint = o.paint; me.no = 7; me.assist = settings.assist && !o.real ? 1.9 * DEG : 0; w.real = !!o.real; const r = this.r, vary = s => clamp(s + (r() - 0.5) * 0.2, 0.05, 1);
    if (this.mode === 'duel') {
      const A = this.ace = ACES[o.ace], a = w.add(new Unit(A.jet, 1, A.n)); a.paint = A.paint; a.no = o.ace + 1; a.tough = A.tough || 1; a.ace = A; new Pilot(a, w, A.skill, { style: A.style, nerve: A.nerve, seed: 5 }); a.pilot.prey = me; for (let i = 0; i < (A.drones || 0); i++) { const d = w.add(new Unit('whippet', 1, 'Drone ' + (i + 1))); d.paint = A.paint; d.no = 80 + i; d.minion = true; const P = new Pilot(d, w, 0.55, { style: 'angles', nerve: 0.7, seed: 9 + i }); P.lead = a; P.slot = i; P.order = 'cover'; P.prey = me; }
      w.maxOnHuman = 9; w.missGap = lerp(9, 2, A.skill); w.maxMslHuman = 1 + (A.skill > 0.7 ? 1 : 0); this.places = 1;
    } else {
      w.maxOnHuman = L.onYou; w.maxMslHuman = L.msl; w.missGap = L.missGap; w.humanPull = 0.4; me.tough = L.tough; me.reset(); const N = this.free ? 0 : o.n, F = FLEET[o.fleet] || FLEET.modern, cn = [...CATS].sort(() => r() - 0.5), dn = [...DOGS].sort(() => r() - 0.5); let lead = me;
      for (let i = 1; i < N; i++) { const p = w.add(new Unit(F.cats[(i + 1) % F.cats.length], 0, cn[i - 1])); p.paint = 'alley'; p.no = 10 + i * 3; const P = new Pilot(p, w, vary(L.mate), { seed: i }); if (i % 4 === 0) { lead = p; } else { P.lead = lead; P.slot = (i % 4) - 1; } p.mine = lead === me; }
      lead = null; for (let i = 0; i < N; i++) { const p = w.add(new Unit(F.dogs[i % F.dogs.length], 1, dn[i % dn.length])); p.paint = 'hounds'; p.no = 40 + i * 3; const P = new Pilot(p, w, vary(L.foe), { seed: i + 40 }); if (i % 4 === 0) lead = p; else { P.lead = lead; P.slot = (i % 4) - 1; } }
      for (const p of w.units) if (p.team === 1) { p.hits_ = L.dmg; p.tough = L.soft || 1; p.reset(); } // how much their hits hurt, how much they can take
    }
    const n = [0, 0]; for (const p of w.units) this.place(p, n[p.team]++, true); return w;
  }
  // start in formation on your own side; come back high and behind your own lines, away from anyone who could pounce
  place(p, i, first) {
    const w = this.w, s = p.team ? 1 : -1, ax = this.ax, duel = this.mode === 'duel', D = duel ? 3300 : first ? 5000 : p === this.me ? 6000 : 7600; let x = 0, z = 0, best = -1;
    if (first && !this.free) { const k = Math.ceil(i / 2), q = i % 2 ? 1 : -1; const f = s * (D + k * 60), g = q * k * 90; x = w.cx + Math.cos(ax) * f - Math.sin(ax) * g; z = w.cz + Math.sin(ax) * f + Math.cos(ax) * g; }
    else for (let k = 0; k < 9; k++) { const a = this.free ? ax + (p.slot || 0) * 2.4 + (this.r() - 0.5) * (first ? 0.6 : 5) : ax + (s < 0 ? Math.PI : 0) + (this.r() - 0.5) * 2.2, d = (this.free ? 4200 : D) * (0.75 + this.r() * 0.35), X = w.cx + Math.cos(a) * d, Z = w.cz + Math.sin(a) * d; let near = 1e9; for (const q of w.units) if (q.alive && q.team !== p.team) near = Math.min(near, Math.hypot(q.pos.x - X, q.pos.z - Z)); if (near > best) { best = near; x = X; z = Z; } }
    const y = Math.max((duel ? 2900 : 2700) + (first ? Math.ceil(i / 2) * 12 : this.r() * 1100), groundAt(x, z) + 1100), dir = v3(w.cx - x, 0, w.cz - z).normalize(); p.place(v3(x, y, z), dir, duel ? 235 : 245); p.reset(); p.V = 240; p.safeT = first ? 0 : 3.5; if (p.pilot) { p.pilot.fresh(); if (first) p.pilot.tick = 0.3 + this.r(); } p.gone = false; if (p === this.me && this.onMe) this.onMe(p, first);
  }
  step(dt) {
    this.t += dt; if (this.over) { this.overT += dt; return; } if (this.mode === 'team') { this.left -= dt; for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if (this.stay && q.p === this.me) { q.t = Math.max(q.t, 2.5); continue; } q.t -= dt; if (q.t <= 0) { const p = q.p; if (p.wreck) { this.w.emit('burst', { p, pos: p.pos.clone(), vel: p.vel.clone() }); p.wreck = null; } this.queue.splice(i, 1); this.place(q.p, 0, false); this.w.emit('back', { p: q.p }); } } if (this.left <= 0) this.end(this.score[0] === this.score[1] ? 2 : this.score[0] > this.score[1] ? 0 : 1); }
    else { const a = this.w.units.some(p => p.team === 1 && p.alive && !p.minion); if (!this.me.alive) { if (!this.stay) this.end(1); } else if (!a) this.end(0); }
  }
  end(winner) { if (this.over) return; this.over = { winner }; this.overT = 0; this.w.emit('over', { winner }); }
  event(e) {
    if (e.t !== 'kill' || this.over) return; const p = e.p; if (this.mode === 'duel') return; this.score[p.team ? 0 : 1]++; this.queue.push({ p, t: p === this.me ? 5.2 : 6 + this.r() * 3 }); const top = this.goal; if (this.score[0] >= top) this.end(0); else if (this.score[1] >= top) this.end(1);
  }
  wait() { const q = this.queue.find(q => q.p === this.me); return q ? q.t : 0; }
  scoreline() { if (this.free) return { text: tallyOf(this.table()) }; if (this.mode === 'duel') return { text: 'You against ' + this.ace.n }; const s = Math.max(0, Math.ceil(this.left)); return { teams: [{ name: 'Alley Cats', n: this.score[0] }, { name: 'Hounds', n: this.score[1] }], goal: this.goal, time: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, last: s < 60 }; }
  // orders to the pilots who fly with you
  order(k) { const names = { 1: 'attack', 2: 'cover', 3: 'form', 4: 'free' }, o = names[k]; let one = null; for (const p of this.w.units) if (p.mine && p.pilot && p.alive) { p.pilot.order = o; p.pilot.stale = 9; one = one || p; } return one ? { o, by: one } : null; }
  table() { return [...this.w.units].filter(p => !p.minion).map(p => ({ p, name: p.name, team: p.team, spec: p.spec.n, kills: p.kills, assists: p.assists, deaths: p.deaths, dmg: Math.round(p.hurtDone), me: p === this.me, pts: p.kills * 100 + p.assists * 40 + Math.round(p.hurtDone * 0.3) })).sort((a, b) => b.pts - a.pts); }
}
