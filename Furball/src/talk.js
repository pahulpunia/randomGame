/* More people on the radio (radio.js lets one talk at a time and decides who goes first): the gunner in the front seat of your helicopter, or the pilot behind you when
   you sit there yourself, the Major, who leads the Hounds and breaks in on your channel, and what the Cats chat about when nothing happens. What they say is in
   tools/lines.json. */
'use strict';
Object.assign(Radio, {
  told: new Set(),
  // does a computer fly me about? (A friend talks for himself)
  flown() { const me = this.G.me; return !!me && !!me.mate && me.mate.mine && (!!me.pilot || !me.human); },
  /* The gunner talks to you, and only when you fly a helicopter; the computer that flies you says the same things his way. gap: seconds before the same thing is said
     again. True: somebody says something */
  gunner(key, odds = 1, gap = 0, pr = 4, wait = 0) {
    const me = this.G.me, who = !me.mate ? 'gunner' : this.flown() ? 'pilot' : null, k = (who === 'pilot' ? 'p_' : 'h_') + (who === 'pilot' && key === 'engine' ? 'ouch' : key); if (me.kind !== 'heli' || !me.alive || !who || !LINES[who][k] || Math.random() > odds || gap && !this.ok('gun' + key, gap)) return false; if (wait) this.after(wait, who, k, pr); else this.say(who, k, pr, 1.6); return true;
  },
  // what the computer that flies you does next (HeliPilot.to), in his words and as a line on the display
  plan(e) { const k = e.st === 'run' && e.use === 'gun' ? 'gun' : e.st, W = { go: null, pop: 'Coming up: find them', run: e.use === 'gun' ? 'Going in close: use the gun' : 'Going in with rockets: use the gun', hide: 'Going down again' }; if (!this.gunner(k, { go: 0.5, pop: 0.8, run: 0.9, gun: 1, hide: 0.5 }[k], { go: 24, pop: 9, run: 12, gun: 20, hide: 16 }[k], k === 'pop' || k === 'run' ? 4 : 2) && W[e.st]) Hud.note(W[e.st], HC.friend, 2.4); },
  // the Major talks to the Cats
  major(key, wait, odds = 1, gap = 0) { if (this.G.me.team || this.duel || Math.random() > odds || gap && !this.ok('maj' + key, gap)) return false; this.after(wait, 'major', 'm_' + key, 3); return true; },

  // something happened: is it one for them?
  aside(e, G) {
    const me = G.me, B = G.battle, H = me.kind === 'heli' && me.alive; switch (e.t) {
      case 'lock': if (H && e.p === me && e.land) this.gunner('lock', 0.5, 14, 3); break;
      case 'launch': if (!H) break; if (e.q === me && e.p.team !== me.team) { this.hotT = this.t; this.gunner('missile', 1, 5, 6); } else if (e.p === me && e.arm) { if (me.store[e.arm] <= 0) this.gunner('empty', 1, 20, 4, 1.2); else if (e.arm === 'agm') this.gunner('away', 0.4, 16, 3); } break;
      case 'pierced': if (e.by === G.self) this.struck = this.t; break;
      case 'mslEnd': if (H && e.m.own === G.self && e.m.arm === 'agm') this.after(0.4, null, null, 0, () => { if (this.t - (this.struck || -9) > 1.2) this.gunner('miss', 0.8, 10, 3); }); break;
      case 'hit': if (!H || e.p !== me || e.dmg < 2) break; this.hotT = this.t; if (me.dmg.eng > 0.45 && this.once('eng' + me.deaths)) this.gunner('engine', 1, 0, 5, 0.6); else this.gunner('ouch', 0.6, 14, 4); break;
      case 'tear': if (H && e.p === me && e.zone === 5) this.gunner('tail', 1, 8, 7); break;
      case 'reload': if (H && e.p === me && e.k && e.k !== 'heat' && me.store[e.k] <= MISSILES[e.k].by) this.gunner('new', 0.7, 25, 3); break;
      case 'fell': if (H && e.by === G.self && Math.hypot(e.o.x - me.pos.x, e.o.z - me.pos.z) < me.spec.rotor.r + 4) this.gunner('wire', 0.9, 14, 4); break;
      case 'kill': if (e.p === me && e.by && e.by.team === 1) this.major('kill', 4.4, 0.45, 70); else if (e.by === G.self && this.streak >= 3) this.major('streak', 4.2, 0.6, 110); break;
      case 'zone': { if (B.mis) break; const n = B.zones.filter(z => z.own === 1).length; if (e.to === 0 && B.zones.every(z => z.own === 0)) this.major('none', 5.6, 0.8, 120); else if (e.to === 1 && n === 3) this.major('all', 5.6, 0.8, 120); else if (e.to < 0 && e.was === 1) this.major('lose', 1, 0.5, 45); else if (e.to === 1) this.major('take', 4.6, 0.45, 45); break; }
      case 'over': if (e.winner === 0) this.major('loss', 6.2); else if (e.winner === 1) this.major('win', 6.2); break;
    }
  },
  // twice a second: what the gunner sees, and whether it is quiet enough for a chat
  listen(G) {
    const me = G.me, W = G.world, quiet = this.busy <= 0 && !this.q.length && !this.later.length && !(G.warn > 0) && !(me.lastHit && W.t - me.lastHit.t < 12); this.calm = quiet ? (this.calm || 0) + 0.5 : 0;
    if (me.kind === 'heli') {
      const flak = W.units.some(q => q.team !== me.team && q.alive && !q.gone && q.spec.stream && q.tgt === me && q.pos.distanceTo(me.pos) < 2300); if (flak) { this.hotT = this.t; this.gunner('flak', 1, 26, 5); }
      this.upT = me.agl > 150 && W.units.some(q => q.team !== me.team && q.alive && !q.gone && (q.K.air || q.spec.stream)) ? (this.upT || 0) + 0.5 : 0; if (this.upT > 5) this.gunner('high', 0.5, 50, 3);
      if (this.hotT && this.t - this.hotT > 9) { this.hotT = 0; this.gunner('home', 0.5, 50, 2); }
    }
    if (this.calm > 10 && this.t > 40 && this.ok('chat', 60 + Math.random() * 50, 0.3)) { if (Math.random() > (me.kind === 'heli' ? 0.5 : 0) || !this.gunner('quiet', 1, 0, 1)) this.chat(); }
  },
  // two Cats who are both about say something that has nothing to do with the war. None twice until all have been heard
  chat() {
    const by = {}; for (const p of this.mates()) { const v = this.WHO[p.name][0]; if (!by[v] || Math.random() < 0.5) by[v] = p; } const can = CHAT.map((c, i) => i).filter(i => CHAT[i].who.every(v => by[v])); let L = can.filter(i => !this.told.has(i)); if (!L.length) { for (const i of can) this.told.delete(i); L = can; } if (!L.length) return;
    const i = pick(L); this.told.add(i); this.small = { i, j: 0, who: CHAT[i].who.map(v => by[v]) };
  },
  // the next line of it. When something more important has to be said, nobody comes back to it
  chatOn() { const s = this.small, L = CHAT[s.i].lines, p = s.who[s.j % 2]; if (!p.alive || p.gone) { this.small = null; return; } this.speak({ name: p.name, team: 0, rate: this.WHO[p.name][1], text: L[s.j], f: `chat-${s.i}-${s.j}` }); if (++s.j >= L.length) this.small = null; }
});
