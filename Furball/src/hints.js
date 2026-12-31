/* The first flights: one short line at a time, shown when it is useful and gone for good once you have done it. */
'use strict';
const Hints = {
  done: new Set(store.get('taught', [])), now: null, t: 0, rest: 2.5, s: {},
  // say: mouse, touch, controller. when: it makes sense to say this now. ok: they've got it
  list: [
    { id: 'steer', say: ['Move the mouse: the jet turns to follow the ring', 'Drag here on the left to steer: the jet follows the ring', 'The left stick moves the ring, and the jet follows it'], when: () => true, ok: s => s.swung > 1.6 },
    { id: 'burner', say: ['Hold W for the afterburner', 'Hold Burner for the afterburner', 'Hold the right trigger for the afterburner'], when: (G, s) => s.t > 3, ok: s => s.boost > 1 },
    { id: 'gun', say: ['Put the cross on the circle, not on the jet, and hold the left button', 'Put the cross on the circle, not on the jet, and hold Gun', 'Put the cross on the circle, not on the jet, and hold A'], when: G => { const p = G.me, t = p.tgt; return t && t.alive && !(t.hidden > 0.6) && t.pos.distanceTo(p.pos) < 750 && offNose(p, t) < 0.35; }, ok: (s, G) => G.me.hits > 4 },
    { id: 'missile', say: ['LOCK: your missile can see them. Space fires', 'LOCK: your missile can see them. Tap Missile', 'LOCK: your missile can see them. B fires'], when: G => G.me.locked && G.me.msl > 0, ok: (s, G) => G.me.fired > 0 },
    { id: 'find', say: ['Lost them? The red arrow points the way. Hold R to turn after them', 'Lost them? The red arrow points the way. Hold Follow to turn after them', 'Lost them? The red arrow points the way. Hold Y to turn after them'], when: (G, s) => s.lost > 2.5, ok: s => s.look > 0.8 },
    { id: 'hard', say: ['Hold G to pull more G than the jet likes. It costs a lot of speed', 'Pull the stick all the way over to turn hardest', 'Press the left stick in to pull harder. It costs a lot of speed'], when: (G, s) => G.me.gs > 6.5 && G.me.V > 200 && s.t > 25, ok: s => s.hard > 0.5 },
    { id: 'orders', team: 1, say: ['Your wingmen take orders: 1 attack my target, 2 cover me', '', 'Your wingmen take orders: D-pad up attack my target, right cover me'], when: (G, s) => s.t > 50 && !(G.warn > 0), ok: s => s.order > 0 }
  ],
  // a jet by hand (realistic mode)
  hand: [
    { id: 'r-stick', say: ['The mouse is the stick: pull it back to climb, move it sideways to roll', 'Your left thumb is the stick: down climbs, sideways rolls', 'The left stick flies the jet: pull it back to climb, sideways to roll'], when: () => true, ok: s => s.pull > 1 && s.bank > 1 },
    { id: 'r-pick', say: ['T picks the enemy nearest to where you look', 'Target picks the enemy nearest to where you look', 'Y picks the enemy nearest to where you look'], when: (G, s) => !G.me.tgt, ok: (s, G) => !!G.me.tgt },
    { id: 'r-turn', say: ['To turn, roll until he is above your head, then pull', 'To turn, roll until he is above your head, then pull', 'To turn, roll until he is above your head, then pull'], when: (G, s) => s.t > 8, ok: s => s.turn > 3 },
    { id: 'r-lever', say: ['W and S move the throttle. Hold W past the stop for the afterburner', 'Burner pushes the throttle forwards, Brake pulls it back', 'The triggers move the throttle. Keep the right one down for the afterburner'], when: (G, s) => s.t > 14, ok: s => s.boost > 1.2 },
    { id: 'r-eyes', say: ['Lost him? Hold R to look at him. Hold the right button to look around', 'Lost him? Hold Follow to look at him', 'Lost him? Hold Y to look at him. The right stick looks around'], when: (G, s) => s.lost > 2, ok: s => s.look > 0.8 },
    { id: 'r-gun', say: ['The circle on the glass is where your shells go. Put it on him, then the left button', 'The circle on the glass is where your shells go. Put it on him, then hold Gun', 'The circle on the glass is where your shells go. Put it on him, then hold A'], when: G => { const p = G.me, t = p.tgt; return t && t.alive && !(t.hidden > 0.6) && t.pos.distanceTo(p.pos) < 900 && offNose(p, t) < 0.35; }, ok: (s, G) => G.me.hits > 4 },
    { id: 'r-map', say: ['Hold M to look at the map up close. It stands still, the white arrow is you', 'Hold Map to look at it up close. It stands still, the white arrow is you', ''], when: (G, s) => s.t > 18 && G.real && !!G.world.field, ok: s => s.map > 0.7 },
    { id: 'missile' },
    { id: 'r-low', say: ['Too low: level the wings, then pull', 'Too low: level the wings, then pull', 'Too low: level the wings, then pull'], when: G => G.me.pulling, ok: () => false },
    { id: 'orders' }
  ],
  // a helicopter by hand
  lift: [
    { id: 'c-stick', say: ['The mouse is the stick: push it forwards and the helicopter leans and goes, pull it back to stop', 'Your left thumb is the stick: the helicopter leans the way you push', 'The left stick leans it: forwards to go, back to stop'], when: () => true, ok: (s, G) => s.fast > 3 },
    { id: 'c-lever', say: ['Hold W to lift it, S to let it down. The lever stays where you leave it', 'Up and Down move the lever that lifts it. It stays where you leave it', 'The triggers move the lever that lifts it. It stays where you leave it'], when: (G, s) => s.t > 5, ok: s => s.boost > 1.5 },
    { id: 'c-ped', say: ['A and D turn the nose. At speed it follows by itself when you lean', '', 'The bumpers turn the nose. At speed it follows by itself when you lean'], when: (G, s) => s.t > 12, ok: s => s.ped > 1.2 },
    { id: 'c-hold', say: ['H lets the computer hold it in a hover, until you touch the stick again', '', 'Press the left stick in and the computer holds it in a hover'], when: (G, s) => s.t > 20 && G.me.agl > 4, ok: () => Cyclic.hold || Cyclic.sight },
    { id: 'c-look', say: ['Hold the right button to look around. The gun shoots where you look', 'Drag on the right to look around. The gun shoots where you look', 'The right stick looks around. The gun shoots where you look'], when: (G, s) => s.t > 26, ok: s => s.turned > 0.8 },
    { id: 'c-pick', say: ['T picks the enemy nearest to the cross', 'Target picks the enemy nearest to the cross', 'Y picks the enemy nearest to the cross'], when: G => !G.me.gt && !G.me.tgt, ok: (s, G) => !!G.me.gt || !!G.me.tgt },
    { id: 'c-sight', say: ['V looks through the sight, the wheel zooms. The computer flies meanwhile', 'Sight looks closer. The computer flies meanwhile', 'Press the right stick in for the sight. The computer flies meanwhile'], when: (G, s) => s.t > 34, ok: () => Hover.step > 0 },
    { id: 'r-map' }, { id: 'h-arm' }, { id: 'h-agm' },
    { id: 'c-ball', say: ['To hover: keep the little ball on the glass in the middle', 'To hover: keep the little ball on the glass in the middle', 'To hover: keep the little ball on the glass in the middle'], when: (G, s) => s.t > 40 && G.me.V < 14 && !Cyclic.hold, ok: () => false }
  ],
  // in the front seat of a helicopter (mate.js), and flying somebody who sits there
  front: [
    { id: 'f-gun', say: ['Somebody else flies. The gun looks where you look: hold the left button', 'Somebody else flies. Drag to look, hold Gun to shoot', 'Somebody else flies. The gun looks where you look: hold A'], when: () => true, ok: (s, G) => G.self.shots > 12 },
    { id: 'f-sight', say: ['The right button looks through the sight, the wheel zooms', 'Sight looks closer', 'Press the right stick in for the sight'], when: (G, s) => s.t > 6, ok: () => Hover.step > 0 },
    { id: 'f-agm', say: ['Look at an enemy until it says LOCK, then press Space', 'Look at an enemy until it says LOCK, then tap Fire', 'Look at an enemy until it says LOCK, then press B'], when: G => !!G.hand.gt, ok: (s, G) => G.me.mate && G.me.mate.n > 0 },
    { id: 'f-dial', say: ['The small dial shows where the nose points. Missiles only see what is inside its arc', 'The small dial shows where the nose points. Missiles only see what is inside its arc', 'The small dial shows where the nose points. Missiles only see what is inside its arc'], when: (G, s) => s.t > 16 && !G.real && !!G.hand.gt && !G.me.K.sees(G.me, G.hand.gt), ok: () => false },
    { id: 'r-map' },
    { id: 'f-own', say: ['Keep looking at something and the pilot takes you to it', 'Keep looking at something and the pilot takes you to it', 'Keep looking at something and the pilot takes you to it'], when: (G, s) => s.t > 28 && !!G.me.pilot, ok: s => s.t > 90 },
    { id: 'g-order' }
  ],
  flier: [
    { id: 'p-face', say: ['The arrows with the name show where your gunner looks. Turn the nose that way', 'The arrows with the name show where your gunner looks. Turn the nose that way', 'The arrows with the name show where your gunner looks. Turn the nose that way'], when: () => true, ok: (s, G) => !G.me.mate || G.me.mate.n > 0 },
    { id: 'p-rkt', say: ['The rockets are yours: the left button or Space', 'The rockets are yours: Fire', 'The rockets are yours: A or B'], when: G => G.me.arm === 'rkt' && G.me.store.rkt > 0, ok: (s, G) => G.me.store.rkt < G.me.load.rkt }
  ],
  // a jet over a battlefield
  strike: [
    { id: 's-arm', say: ['Keys 1 to 4 pick what to use, Space fires it', 'Weapon changes what you use, Fire fires it', 'The D-pad picks what to use, B fires it'], when: (G, s) => s.t > 4, ok: (s, G) => s.order > 1 || G.me.fired > 2 },
    { id: 's-mark', say: ['Red diamonds are targets your side has marked. T goes to the next one', 'Red diamonds are targets your side has marked. Target goes to the next one', 'Red diamonds are targets your side has marked. Y goes to the next one'], when: G => G.world.marks.some(m => m.team === G.me.team && m.by !== G.self), ok: (s, G) => G.me.kills > 1 },
    { id: 's-agm', say: ['Hold the nose on it until it says LOCK, then press Space', 'Hold the nose on it until it says LOCK, then tap Fire', 'Hold the nose on it until it says LOCK, then press B'], when: G => G.me.arm === 'agm' && G.me.gt && G.me.gLock > 0.05, ok: (s, G) => G.me.fired > 0 },
    { id: 's-ring', say: ['The ring is where it would land. Put it on the target, then Space', 'The ring is where it would land. Put it on the target, then Fire', 'The ring is where it would land. Put it on the target, then B'], when: G => (G.me.arm === 'bomb' || G.me.arm === 'rkt') && !!G.me.gt, ok: (s, G) => G.me.fired > 3 },
    { id: 's-row', say: ['Hold Space and the bombs go one after the other, in a long row', 'Hold Fire and the bombs go one after the other, in a long row', 'Hold B and the bombs go one after the other, in a long row'], when: G => G.me.arm === 'bomb' && G.me.store.bomb > 1 && G.me.fired > 0, ok: (s, G) => G.me.load.bomb - G.me.store.bomb > 3 },
    { id: 's-home', say: ['Fly home, the sign shows the way: new weapons, repairs, and more of them every time', 'Fly home, the sign shows the way: new weapons, repairs, and more of them every time', 'Fly home, the sign shows the way: new weapons, repairs, and more of them every time'], when: G => G.world.baseOf(G.me) && G.me.kit !== 'air' && !LOADS.some(k => k !== 'heat' && G.me.store[k] > 0), ok: (s, G) => G.me.trips > 0 }
  ],
  // the same in a tank
  land: [
    { id: 't-drive', say: ['W and S drive, A and D turn. The turret follows the mouse', 'Drag on the left to drive, on the right to aim', 'The left stick drives, the right stick aims'], when: () => true, ok: s => s.boost > 2.5 || s.stick > 2 },
    { id: 'm-convoy', task: 'convoy', say: ['The sign K is where the trucks are. Get to a place that overlooks the road', 'The sign K is where the trucks are. Get to a place that overlooks the road', 'The sign K is where the trucks are. Get to a place that overlooks the road'], when: (G, s) => s.t > 8, ok: (s, G) => (G.me.caps || 0) > 0 || s.t > 60 },
    { id: 'm-base', task: 'base', say: ['Radar, fuel, ammunition, command bunker: R, F, A and C on the map. All four have to go', 'Radar, fuel, ammunition, command bunker: the signs R, F, A and C. All four have to go', 'Radar, fuel, ammunition, command bunker: R, F, A and C on the map. All four have to go'], when: (G, s) => s.t > 8, ok: (s, G) => (G.me.caps || 0) > 0 || s.t > 60 },
    { id: 'm-mark', task: 'any', say: ['Space marks the truck or building you look at, and your pilots and tanks go for it', 'Mark the truck or building you look at, and your pilots and tanks go for it', 'Y marks the truck or building you look at, and your pilots and tanks go for it'], when: G => { const q = Gunner.onto; return q && q.alive && q.spec.camp; }, ok: (s, G) => G.world.marks.some(m => m.by === G.self && m.q && m.q.spec.camp) },
    { id: 't-zone', task: 'war', say: ['Drive into a zone and stay there: A, B or C, they are on the map', 'Drive into a zone and stay there: A, B or C', 'Drive into a zone and stay there: A, B or C, they are on the map'], when: (G, s) => s.t > 12, ok: (s, G) => (G.me.caps || 0) > 0 || s.t > 90 },
    { id: 't-fire', say: ['Wait for the circle to reach the cross. Green goes through, red bounces off', 'Wait for the circle to reach the cross. Green goes through, red bounces off', 'Wait for the circle to reach the cross. Green goes through, red bounces off'], when: G => { const q = Gunner.onto; return q && q.alive && q.team !== G.me.team; }, ok: (s, G) => G.me.tk && G.me.tk.shots > 1 && G.me.hits > 0 },
    { id: 't-sight', say: ['The right button looks through the sight, the wheel zooms', 'Sight looks through the sight', 'Press the right stick in to look through the sight'], when: (G, s) => s.t > 25 && G.me.spec.rounds, ok: () => Gunner.step > 0 },
    { id: 't-mark', say: ['Space marks the enemy you look at, for everybody on your side', 'Mark shows everybody the enemy you look at', 'Y marks the enemy you look at, for everybody on your side'], when: (G, s) => s.t > 40 && Gunner.onto && Gunner.onto.team !== G.me.team && Gunner.onto.alive, ok: (s, G) => G.world.marks.some(m => m.by === G.self) },
    { id: 'g-order', say: ['Hold Z and push the mouse to tell your side where to go', 'Orders tells your side where to go', 'Hold the D-pad left to tell your side where to go'], when: (G, s) => s.t > 30 && !!G.battle.orders && !G.battle.orders[G.me.team], ok: (s, G) => !!(G.battle.orders && G.battle.orders[G.me.team]) },
    { id: 't-track', say: ['A track is off. Stand still and the crew puts it back. F hides you in smoke', 'A track is off. Stand still and the crew puts it back. Smoke hides you', 'A track is off. Stand still and the crew puts it back. X hides you in smoke'], when: G => G.me.tk && (G.me.tk.off[0] || G.me.tk.off[1]), ok: () => false }
  ],
  // a tank from the inside (realistic mode)
  hatch: [
    { id: 't-drive' }, { id: 'm-convoy' }, { id: 'm-base' }, { id: 't-zone' },
    { id: 'k-sight', say: ['The right button looks through the gun sight', 'Sight looks through the gun sight', 'Press the right stick in to look through the gun sight'], when: (G, s) => s.t > 14 && G.me.spec.rounds, ok: () => Gunner.step > 0 },
    { id: 'k-range', say: ['R measures how far it is, and the gun is laid for that. Then fire', 'Range measures how far it is, and the gun is laid for that. Then fire', 'Y measures how far it is, and the gun is laid for that. Then fire'], when: G => Gunner.step > 0 && G.me.spec.rounds, ok: () => Gunner.laseT < 3 },
    { id: 'k-lead', say: ['A shell takes its time. Aim ahead of anything that moves', 'A shell takes its time. Aim ahead of anything that moves', 'A shell takes its time. Aim ahead of anything that moves'], when: G => { const q = Gunner.onto; return q && q.alive && q.team !== G.me.team && q.V > 3; }, ok: () => false },
    { id: 't-mark' }, { id: 'm-mark' }, { id: 'g-order' }, { id: 't-track' }
  ],
  // in a helicopter
  heli: [
    { id: 'h-move', say: ['W speeds up, S brakes, A and D slide sideways. The mouse turns it, E goes up, Q goes down', 'Drag on the left to move, on the right to look', 'The left stick moves you, the right stick looks. The bumpers go down and up'], when: () => true, ok: s => s.boost > 2 || s.stick > 2 },
    { id: 'h-gun', say: ['The gun follows the cross. Hold the left button', 'The gun follows the cross. Hold Gun, and drag to aim', 'The gun follows the cross. Hold A'], when: G => { const q = G.me.gt || G.me.tgt; return Hover.onto && Hover.onto.team !== G.me.team || q && q.alive && q.pos.distanceTo(G.me.pos) < 1100; }, ok: (s, G) => G.me.hits > 4 },
    { id: 'h-arm', say: ['Keys 1 to 3 pick a weapon, Space fires it', 'Weapon picks one, Fire fires it', 'The D-pad picks a weapon, B fires it'], when: (G, s) => s.t > 6, ok: (s, G) => s.order > 1 || G.me.fired > 1 },
    { id: 's-mark' },
    { id: 'h-agm', say: ['Look at a target until it says LOCK, then press Space. The nose only has to face it roughly', 'Look at a target until it says LOCK, then tap Fire', 'Look at a target until it says LOCK, then press B'], when: G => G.me.arm === 'agm' && !!G.me.gt, ok: (s, G) => G.me.fired > 0 },
    { id: 'h-turn', say: ['At speed it turns like a plane: look where you want to go and hold W. S brakes', 'At speed it turns like a plane: look where you want to go', 'At speed it turns like a plane: look where you want to go. Pull back to brake'], when: (G, s) => G.me.V > 45, ok: () => false },
    { id: 'h-rkt', say: ['Rockets go where you look. The ring shows where they land: hold Space', 'Rockets go where you look. The ring shows where they land: hold Fire', 'Rockets go where you look. The ring shows where they land: hold B'], when: G => G.me.arm === 'rkt' && !!G.me.gt, ok: (s, G) => G.me.fired > 5 },
    { id: 'h-sight', say: ['The right button looks through the sight, the wheel zooms', 'Sight looks closer', 'Press the right stick in to look through the sight'], when: (G, s) => s.t > 20, ok: () => Hover.step > 0 },
    { id: 'g-order', say: ['Hold Z and push the mouse to tell your side where to go', 'Orders tells your side where to go', 'Hold the D-pad left to tell your side where to go'], when: (G, s) => s.t > 30 && !!G.battle.orders && !G.battle.orders[G.me.team], ok: (s, G) => !!(G.battle.orders && G.battle.orders[G.me.team]) },
    { id: 'h-low', say: ['Stay low and stop behind hills: up high every gun can see you', 'Stay low and stop behind hills: up high every gun can see you', 'Stay low and stop behind hills: up high every gun can see you'], when: (G, s) => s.t > 45 && G.me.agl > 45, ok: () => false }
  ],
  begin() { this.el = this.el || document.getElementById('hint'); this.s = { t: 0, pull: 0, bank: 0, turn: 0, fast: 0, ped: 0, turned: 0, swung: 0, boost: 0, lost: 0, look: 0, hard: 0, order: 0, stick: 0, map: 0 }; this.hide(); this.rest = 2; this.shown = {}; },
  hide() { this.now = null; this.t = 0; if (this.el) this.el.className = ''; },
  // the ones for what I sit in. (An entry with nothing to say stands for the one of that name in another list)
  mine(G, p) {
    const by = (L, from) => L.map(h => h.say ? h : from.find(k => k.id === h.id)), H = p.kind === 'heli'; if (G.gunner) return by(this.front, [...this.land, ...this.hand]); if (p.K.ground) return G.real ? by(this.hatch, this.land) : this.land;
    if (H) { const L = G.real ? by(this.lift, [...this.heli, ...this.strike, ...this.hand]) : by(this.heli, this.strike); return p.mate ? [...this.flier, ...L.filter(h => !['h-gun', 'h-agm', 'c-look'].includes(h.id))] : L; }
    return G.real ? by(this.hand, this.list) : p.store ? [this.list[0], ...this.strike, ...this.list.slice(1)] : this.list;
  },
  step(G, I, dt) {
    const p = G.me, s = this.s; if (!p.alive || G.spectating || !G.battle || G.battle.over) { if (this.now) this.hide(); return; }
    s.t += dt; s.swung += Math.abs(I.ax) + Math.abs(I.ay) + (Math.abs(I.sx) + Math.abs(I.sy)) * dt; if (I.boost) s.boost += dt; if (Math.abs(I.sx) + Math.abs(I.sy) > 0.3) s.stick += dt; if (I.look) s.look += dt; if (I.map) s.map += dt; if (G.real && p.kind === 'heli') { if (p.V > 12) s.fast += dt; if (Math.abs(Cyclic.ped) > 0.4) s.ped += dt; if (Math.abs(Cyclic.hy) > 0.35) s.turned += dt; } if (G.real && p.kind === 'jet') { const b = p.u.y < 0.75; if (Math.abs(Stick.y) > 0.25) s.pull += dt; if (b) s.bank += dt; if (b && p.gs > 3) s.turn += dt; } if (I.hard) s.hard += dt; for (const t of I.taps) if (t.startsWith('order')) s.order++;
    const t = p.tgt; if (t && t.alive) { const o = Hud.at(t.pos, {}); s.lost = o.on ? 0 : s.lost + dt; }
    if (this.now) { this.t += dt; const h = this.now; if (h.ok(s, G)) { this.done.add(h.id); store.set('taught', [...this.done]); this.hide(); this.rest = 1.6; } else if (this.t > 9 || G.warn > 0 || this.t > 2.5 && !h.when(G, s)) { this.hide(); this.rest = 5; } return; }
    if ((this.rest -= dt) > 0 || G.warn > 0) return; const kind = Input.kind === 'touch' ? 1 : Input.kind === 'pad' ? 2 : 0;
    for (const h of this.mine(G, p)) { if (this.done.has(h.id) || h.team && G.battle.mode !== 'team' || h.task && !(h.task === 'any' ? G.battle.mis : (G.battle.free ? 'free' : G.battle.mis ? G.battle.mis.k : 'war') === h.task) || !h.say[kind]) continue; if (h.ok(s, G)) { this.done.add(h.id); continue; } if ((this.shown[h.id] || 0) > 2 || !h.when(G, s)) { if (h.id === 'steer' || h.id === 't-drive' || h.id === 'h-move' || h.id === 'f-gun' || h.id === 'r-stick' || h.id === 'c-stick') return; continue; } this.shown[h.id] = (this.shown[h.id] || 0) + 1; this.now = h; this.t = 0; this.el.textContent = h.say[kind]; this.el.className = 'on'; return; }
  }
};
