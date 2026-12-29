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
  // a jet over a battlefield
  strike: [
    { id: 's-arm', say: ['Keys 1 to 4 pick what to use, Space fires it', 'Weapon changes what you use, Fire fires it', 'The D-pad picks what to use, B fires it'], when: (G, s) => s.t > 4, ok: (s, G) => s.order > 1 || G.me.fired > 2 },
    { id: 's-mark', say: ['Red diamonds are targets your side has marked. T goes to the next one', 'Red diamonds are targets your side has marked. Target goes to the next one', 'Red diamonds are targets your side has marked. Y goes to the next one'], when: G => G.world.marks.some(m => m.team === G.me.team && m.by !== G.me), ok: (s, G) => G.me.kills > 1 },
    { id: 's-agm', say: ['Hold the nose on it until it says LOCK, then press Space', 'Hold the nose on it until it says LOCK, then tap Fire', 'Hold the nose on it until it says LOCK, then press B'], when: G => G.me.arm === 'agm' && G.me.gt && G.me.gLock > 0.05, ok: (s, G) => G.me.fired > 0 },
    { id: 's-ring', say: ['The ring is where it would land. Put it on the target, then Space', 'The ring is where it would land. Put it on the target, then Fire', 'The ring is where it would land. Put it on the target, then B'], when: G => (G.me.arm === 'bomb' || G.me.arm === 'rkt') && !!G.me.gt, ok: (s, G) => G.me.fired > 3 }
  ],
  // the same in a tank
  land: [
    { id: 't-drive', say: ['W and S drive, A and D turn. The turret follows the mouse', 'Drag on the left to drive, on the right to aim', 'The left stick drives, the right stick aims'], when: () => true, ok: s => s.boost > 2.5 || s.stick > 2 },
    { id: 'm-convoy', task: 'convoy', say: ['The sign K is where the trucks are. Get to a place that overlooks the road', 'The sign K is where the trucks are. Get to a place that overlooks the road', 'The sign K is where the trucks are. Get to a place that overlooks the road'], when: (G, s) => s.t > 8, ok: (s, G) => (G.me.caps || 0) > 0 || s.t > 60 },
    { id: 'm-base', task: 'base', say: ['Radar, fuel, ammunition, command bunker: R, F, A and C on the map. All four have to go', 'Radar, fuel, ammunition, command bunker: the signs R, F, A and C. All four have to go', 'Radar, fuel, ammunition, command bunker: R, F, A and C on the map. All four have to go'], when: (G, s) => s.t > 8, ok: (s, G) => (G.me.caps || 0) > 0 || s.t > 60 },
    { id: 'm-mark', task: 'any', say: ['Space marks the truck or building you look at, and your pilots and tanks go for it', 'Mark the truck or building you look at, and your pilots and tanks go for it', 'Y marks the truck or building you look at, and your pilots and tanks go for it'], when: G => { const q = Gunner.onto; return q && q.alive && q.spec.camp; }, ok: (s, G) => G.world.marks.some(m => m.by === G.me && m.q && m.q.spec.camp) },
    { id: 't-zone', task: 'war', say: ['Drive into a zone and stay there: A, B or C, they are on the map', 'Drive into a zone and stay there: A, B or C', 'Drive into a zone and stay there: A, B or C, they are on the map'], when: (G, s) => s.t > 12, ok: (s, G) => (G.me.caps || 0) > 0 || s.t > 90 },
    { id: 't-fire', say: ['Wait for the circle to reach the cross. Green goes through, red bounces off', 'Wait for the circle to reach the cross. Green goes through, red bounces off', 'Wait for the circle to reach the cross. Green goes through, red bounces off'], when: G => { const q = Gunner.onto; return q && q.alive && q.team !== G.me.team; }, ok: (s, G) => G.me.tk && G.me.tk.shots > 1 && G.me.hits > 0 },
    { id: 't-sight', say: ['The right button looks through the sight, the wheel zooms', 'Sight looks through the sight', 'Press the right stick in to look through the sight'], when: (G, s) => s.t > 25 && G.me.spec.rounds, ok: () => Gunner.step > 0 },
    { id: 't-mark', say: ['Space marks the enemy you look at, for everybody on your side', 'Mark shows everybody the enemy you look at', 'Y marks the enemy you look at, for everybody on your side'], when: (G, s) => s.t > 40 && Gunner.onto && Gunner.onto.team !== G.me.team && Gunner.onto.alive, ok: (s, G) => G.world.marks.some(m => m.by === G.me) },
    { id: 't-track', say: ['A track is off. Stand still and the crew puts it back. F hides you in smoke', 'A track is off. Stand still and the crew puts it back. Smoke hides you', 'A track is off. Stand still and the crew puts it back. X hides you in smoke'], when: G => G.me.tk && (G.me.tk.off[0] || G.me.tk.off[1]), ok: () => false }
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
    { id: 'h-low', say: ['Stay low and stop behind hills: up high every gun can see you', 'Stay low and stop behind hills: up high every gun can see you', 'Stay low and stop behind hills: up high every gun can see you'], when: (G, s) => s.t > 45 && G.me.agl > 45, ok: () => false }
  ],
  begin() { this.el = this.el || document.getElementById('hint'); this.s = { t: 0, swung: 0, boost: 0, lost: 0, look: 0, hard: 0, order: 0, stick: 0 }; this.hide(); this.rest = 2; this.shown = {}; },
  hide() { this.now = null; this.t = 0; if (this.el) this.el.className = ''; },
  step(G, I, dt) {
    const p = G.me, s = this.s; if (!p.alive || G.spectating || !G.battle || G.battle.over) { if (this.now) this.hide(); return; }
    s.t += dt; s.swung += Math.abs(I.ax) + Math.abs(I.ay) + (Math.abs(I.sx) + Math.abs(I.sy)) * dt; if (I.boost) s.boost += dt; if (Math.abs(I.sx) + Math.abs(I.sy) > 0.3) s.stick += dt; if (I.look) s.look += dt; if (I.hard) s.hard += dt; for (const t of I.taps) if (t.startsWith('order')) s.order++;
    const t = p.tgt; if (t && t.alive) { const o = Hud.at(t.pos, {}); s.lost = o.on ? 0 : s.lost + dt; }
    if (this.now) { this.t += dt; const h = this.now; if (h.ok(s, G)) { this.done.add(h.id); store.set('taught', [...this.done]); this.hide(); this.rest = 1.6; } else if (this.t > 9 || G.warn > 0 || this.t > 2.5 && !h.when(G, s)) { this.hide(); this.rest = 5; } return; }
    if ((this.rest -= dt) > 0 || G.warn > 0) return; const kind = Input.kind === 'touch' ? 1 : Input.kind === 'pad' ? 2 : 0;
    for (const h of p.K.ground ? this.land : p.kind === 'heli' ? this.heli.map(h => h.say ? h : this.strike.find(k => k.id === h.id)) : p.store ? [this.list[0], ...this.strike, ...this.list.slice(1)] : this.list) { if (this.done.has(h.id) || h.team && G.battle.mode !== 'team' || h.task && !(h.task === 'any' ? G.battle.mis : (G.battle.mis ? G.battle.mis.k : 'war') === h.task) || !h.say[kind]) continue; if (h.ok(s, G)) { this.done.add(h.id); continue; } if ((this.shown[h.id] || 0) > 2 || !h.when(G, s)) { if (h.id === 'steer' || h.id === 't-drive' || h.id === 'h-move') return; continue; } this.shown[h.id] = (this.shown[h.id] || 0) + 1; this.now = h; this.t = 0; this.el.textContent = h.say[kind]; this.el.className = 'on'; return; }
  }
};
