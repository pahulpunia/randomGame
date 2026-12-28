/* The first flights: one short line at a time, shown when it is useful and gone for good once you have done it. */
'use strict';
const Hints = {
  done: new Set(store.get('taught', [])), now: null, t: 0, rest: 2.5, s: {},
  // say: mouse, touch, controller. when: it makes sense to say this now. ok: they've got it
  list: [
    { id: 'steer', say: ['Move the mouse: the jet turns to follow the ring', 'Drag here on the left to steer: the jet follows the ring', 'The left stick moves the ring, and the jet follows it'], when: () => true, ok: s => s.swung > 1.6 },
    { id: 'burner', say: ['Hold W for the afterburner', 'Hold Burner for the afterburner', 'Hold the right trigger for the afterburner'], when: (G, s) => s.t > 3, ok: s => s.boost > 1 },
    { id: 'gun', say: ['Put the cross on the circle, not on the jet, and hold the left button', 'Put the cross on the circle, not on the jet, and hold Gun', 'Put the cross on the circle, not on the jet, and hold A'], when: G => { const p = G.me, t = p.tgt; return t && t.alive && !(t.hidden > 0.6) && t.pos.distanceTo(p.pos) < 750 && offNose(p, t) < 0.35; }, ok: (s, G) => G.me.hits > 4 },
    { id: 'missile', say: ['LOCK: your missile can see them. Right button fires', 'LOCK: your missile can see them. Tap Missile', 'LOCK: your missile can see them. B fires'], when: G => G.me.locked && G.me.msl > 0, ok: (s, G) => G.me.fired > 0 },
    { id: 'find', say: ['Lost them? The red arrow points the way. Hold R to turn after them', 'Lost them? The red arrow points the way. Hold Follow to turn after them', 'Lost them? The red arrow points the way. Hold Y to turn after them'], when: (G, s) => s.lost > 2.5, ok: s => s.look > 0.8 },
    { id: 'hard', say: ['Hold Space to pull harder than the jet likes. It costs a lot of speed', 'Pull the stick all the way over to turn hardest', 'Press the left stick in to pull harder. It costs a lot of speed'], when: (G, s) => G.me.gs > 6.5 && G.me.V > 200 && s.t > 25, ok: s => s.hard > 0.5 },
    { id: 'orders', team: 1, say: ['Your wingmen take orders: 1 attack my target, 2 cover me', '', 'Your wingmen take orders: D-pad up attack my target, right cover me'], when: (G, s) => s.t > 50 && !(G.warn > 0), ok: s => s.order > 0 }
  ],
  begin() { this.el = this.el || document.getElementById('hint'); this.s = { t: 0, swung: 0, boost: 0, lost: 0, look: 0, hard: 0, order: 0 }; this.hide(); this.rest = 2; this.shown = {}; },
  hide() { this.now = null; this.t = 0; if (this.el) this.el.className = ''; },
  step(G, I, dt) {
    const p = G.me, s = this.s; if (!p.alive || G.spectating || !G.battle || G.battle.over) { if (this.now) this.hide(); return; }
    s.t += dt; s.swung += Math.abs(I.ax) + Math.abs(I.ay) + (Math.abs(I.sx) + Math.abs(I.sy)) * dt; if (I.boost) s.boost += dt; if (I.look) s.look += dt; if (I.hard) s.hard += dt; for (const t of I.taps) if (t.startsWith('order')) s.order++;
    const t = p.tgt; if (t && t.alive) { const o = Hud.at(t.pos, {}); s.lost = o.on ? 0 : s.lost + dt; }
    if (this.now) { this.t += dt; const h = this.now; if (h.ok(s, G)) { this.done.add(h.id); store.set('taught', [...this.done]); this.hide(); this.rest = 1.6; } else if (this.t > 9 || G.warn > 0 || this.t > 2.5 && !h.when(G, s)) { this.hide(); this.rest = 5; } return; }
    if ((this.rest -= dt) > 0 || G.warn > 0) return; const kind = Input.kind === 'touch' ? 1 : Input.kind === 'pad' ? 2 : 0;
    for (const h of this.list) { if (this.done.has(h.id) || h.team && G.battle.mode !== 'team' || !h.say[kind]) continue; if (h.ok(s, G)) { this.done.add(h.id); continue; } if ((this.shown[h.id] || 0) > 2 || !h.when(G, s)) { if (h.id === 'steer') return; continue; } this.shown[h.id] = (this.shown[h.id] || 0) + 1; this.now = h; this.t = 0; this.el.textContent = h.say[kind]; this.el.className = 'on'; return; }
  }
};
