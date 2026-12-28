/* The radio: Perch (who watches the fight from far away), your wingmen, the aces, your own jet's warnings, and in a tank your crew over the intercom. Lines are in lines.js, their
   recordings in voice/. One person talks at a time; when several want to, the more important one goes first and small talk is dropped. */
'use strict';
const Radio = window.Radio = {
  WHO: { Jinx: ['b', 1.03], Tux: ['a', 0.97], Calico: ['b', 0.95], Manx: ['c', 0.97], Socks: ['a', 1.05], Pickles: ['b', 1.08], Ziggy: ['c', 1.05], Mochi: ['b', 1], Smudge: ['a', 0.92], Boots: ['c', 1], Biscuit: ['a', 1.01], Marble: ['c', 0.93] },
  q: [], busy: 0, buf: new Map(), used: {}, cd: {}, later: [], t: 0, G: null, said: new Set(), streak: 0, streakT: 0,
  begin(G) { this.stop(); this.G = G; this.el = document.getElementById('radio'); const B = G.battle; this.duel = B.mode === 'duel'; this.front = !!G.world.field; if (this.front) { this.after(1.2, 'perch', 'g_start', 5); this.had = null; } else if (this.duel) { this.ace = B.ace; this.after(1, 'perch', 'duel', 5); if (B.ace.quiet) this.after(4.6, null, null, 5, () => this.show(B.ace.n, 'says nothing', 1, 2.6)); else this.after(4.4, B.ace.id, 'start', 5); } else { this.after(1.2, 'perch', 'start', 5); this.after(6.6, 'mate', 'tally', 3); } },
  stop() { this.q.length = this.later.length = 0; this.busy = 0; this.t = 0; this.cd = {}; this.said.clear(); this.streak = 0; this.G = null; if (this.src) { try { this.src.stop(); } catch (e) {} this.src = null; } if (this.el) this.el.innerHTML = ''; },
  after(s, who, key, pr, fn) { this.later.push({ t: this.t + s, who, key, pr, fn }); },
  tickets(B, me) { const a = B.tickets[me.team], b = B.tickets[1 - me.team], k = B.tickets0 * 0.2; if (b < k && a > b && this.once('gw')) this.say('perch', 'g_ahead', 4); if (a < k && a < b && this.once('gl')) this.say('perch', 'g_behind', 4); },
  // may this be said now? each kind has its own pause
  ok(k, gap, odds = 1) { if (this.t < (this.cd[k] || 0) || Math.random() > odds) return false; this.cd[k] = this.t + gap; return true; },
  once(k) { if (this.said.has(k)) return false; this.said.add(k); return true; },
  mates(near) { const G = this.G; return G.world.units.filter(p => p.team === G.me.team && p !== G.me && !p.human && p.alive && !p.gone && this.WHO[p.name] && (!near || p.pos.distanceTo(G.me.pos) < near)); },
  // who: a speaker in LINES, 'mate' for any wingman, 'crew' for the people in your tank, or somebody on your side
  say(who, key, pr = 2, life = 4) {
    if (!this.G) return; let name = 'Perch', team = 2, voice = who, rate = 1; if (who === 'perch' && this.G.me.team === 1 && !['kill', 'double', 'triple', 'many', 'minute', 'nearwin', 'nearlose', 'edge', 'draw', 'back', 'g_take', 'g_lose', 'g_all', 'g_none', 'g_died', 'g_back', 'g_kill'].includes(key)) return; // Perch is on the Cats' side if (who === 'mate') { const L = this.mates(); if (!L.length) return; who = pick(L); }
    if (typeof who === 'object') { const w = this.WHO[who.name]; if (!w || who.human || who.team !== this.G.me.team) return; name = who.name; voice = w[0]; rate = w[1]; team = 0; } else if (who === 'crew') { name = 'Crew'; team = 2; } else if (who !== 'perch') { const A = ACES.find(a => a.id === who); name = A ? A.n : 'Perch'; team = 1; }
    const L = LINES[voice] && LINES[voice][key]; if (!L) return; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && this.used[voice + key] === i) i = (i + 1) % L.length; this.used[voice + key] = i; const it = { name, team, rate, text: L[i], f: `${voice}-${key}-${i}`, pr, until: this.t + life }; this.q.push(it); this.q.sort((a, b) => b.pr - a.pr); if (this.q.length > 3) this.q.length = 3; this.fetch(it.f);
  },
  async fetch(f) { if (this.buf.has(f)) return this.buf.get(f); if (!Sound.ctx) return null; const p = fetch(f.includes('-g_') ? later('ground/voice/' + f.replace('-g_', '-') + '.mp3') : asset('voice/' + f + '.mp3')).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => { const p = Sound.ctx.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); })).catch(() => null); this.buf.set(f, p); return p; },
  async speak(it) {
    this.busy = 9; const b = settings.voice > 0 && !settings.muted ? await this.fetch(it.f) : null, len = b ? b.duration / it.rate : 0.7 + it.text.length * 0.055; if (!this.G) return; this.busy = len + 0.25; this.show(it.name, it.text, it.team, len + 0.9); if (!b || !Sound.ctx) return; const n = Sound.ctx.createBufferSource(); n.buffer = b; n.playbackRate.value = it.rate; n.connect(Sound.voice); n.start(); this.src = n; Sound.duckFor(len);
  },
  show(name, text, team, s) { if (!this.el) return; for (const o of this.el.children) o.remove(); const p = document.createElement('p'); p.className = 't' + team; p.innerHTML = `<b>${esc(name)}</b>${esc(text)}`; this.el.append(p); void p.offsetWidth; p.classList.add('on'); clearTimeout(this.hide); this.hide = setTimeout(() => { p.classList.remove('on'); setTimeout(() => p.remove(), 300); }, s * 1000); },
  // the jet itself: not on the radio, never waits
  async warn(key, gap) { if (!this.ok('jet-' + key, gap) || this.t < (this.jetT || 0) || !Sound.ctx) return; this.jetT = this.t + 1.3; const b = await this.fetch('jet-' + key + '-0'); if (!b || !this.G) return; const n = Sound.ctx.createBufferSource(), g = Sound.ctx.createGain(); n.buffer = b; g.gain.value = 0.8; n.connect(g); g.connect(Sound.voice); n.start(); Sound.duckFor(b.duration); },

  order({ o, by }) { this.say(by, o, 4, 3); },
  event(e, G) {
    if (!this.G) return; if (this.front) { this.ground(e, G); return; } const me = G.me, B = G.battle, d = this.duel; switch (e.t) {
      case 'kill': {
        if (d) break; const by = e.by, p = e.p;
        if (by === me) {
          this.streak = this.t - this.streakT < 14 ? this.streak + 1 : 1; this.streakT = this.t; const saved = e.p.tgt && e.p.tgt !== me && e.p.tgt.team === me.team && e.p.tgt.alive && e.p.tgt.pos.distanceTo(p.pos) < 1300 ? e.p.tgt : null; if (this.streak === 2) this.after(0.6, 'perch', 'double', 5); else if (this.streak === 3) this.after(0.6, 'perch', 'triple', 5); else if (this.streak > 3) { if (this.ok('many', 20)) this.after(0.6, 'perch', 'many', 5); } else if (saved && this.ok('thanks', 12)) this.after(0.9, saved, 'thanks', 4); else if (Math.random() < 0.6) this.after(0.6, 'perch', 'kill', 4); else this.after(0.8, 'mate', 'nice', 3);
        } else if (by && by.team === me.team) { if (this.ok('splash', 5, 0.75)) this.after(0.4, by, 'splash', 3); } if (p === me) this.after(1.0, 'perch', 'died', 5); else if (p.team === me.team && this.ok('down', 5, 0.85)) this.say(p, 'down', 4, 2.5);
        const [a, b] = B.score, g = B.goal; if (B.over) break; if ((me.team ? b : a) === g - 1 && this.once('nw')) this.after(2.6, 'perch', 'nearwin', 5); else if ((me.team ? a : b) === g - 1 && this.once('nl')) this.after(2.6, 'perch', 'nearlose', 5); else if (Math.max(a, b) === Math.floor(g / 2) && a > b && this.once('half')) this.after(2.6, 'perch', 'half', 3); else if (a - b >= 4 && this.ok('lead', 60)) this.after(2.6, 'perch', 'ahead', 3); else if (b - a >= 4 && this.ok('lead', 45)) this.after(2.6, 'perch', 'behind', 3); break;
      }
      case 'hit': if (d) { const a = B.w.units.find(p => p.ace); if (e.p !== a || e.by !== me || !LINES[B.ace.id]) break; const f = a.hp / a.hpMax; if (f < 0.35 && f > 0 && this.once('low')) this.say(B.ace.id, 'low', 4); else if (f < 0.8 && this.once('hurt')) this.say(B.ace.id, 'hit', 4); } else if (e.p !== me && e.p.team === me.team && e.p.alive && e.p.hp / e.p.hpMax < 0.5 && this.ok('hurt', 16, 0.5)) this.say(e.p, 'hit', 2); break;
      case 'launch': if (e.q === me && !d && this.ok('msl', 14, 0.7)) { const L = this.mates(3500); if (L.length) this.say(pick(L), 'missile', 5, 1.2); } break;
      case 'back': if (e.p === me && Math.random() < 0.6) this.after(0.8, 'perch', 'back', 3); break;
      case 'over': { this.q.length = this.later.length = 0; const w = e.winner; if (d) { if (LINES[B.ace.id]) { this.after(0.7, B.ace.id, w === 0 ? 'lose' : 'win', 6); this.after(2.8, 'perch', w === 0 ? 'duelwin' : 'duellose', 5); } else this.after(1, 'perch', w === 0 ? 'duelwin' : 'duellose', 5); } else this.after(0.8, 'perch', w === 2 ? 'draw' : w === me.team ? 'win' : 'lose', 6); break; }
    }
  },
  // your crew: right away or not at all
  crew(key, odds = 1, gap = 0) { if (Math.random() < odds && this.G.me.K.ground && (!gap || this.ok('crew' + key, gap))) this.say('crew', key, 6, 0.9); },
  // a battle on the ground
  ground(e, G) {
    const me = G.me, B = G.battle, mine = me.team; switch (e.t) {
      case 'kill': { const by = e.by, p = e.p, land = p.K.ground; if (p === me) { this.q.length = 0; this.after(1.1, 'perch', land ? 'g_died' : 'died', 5); break; } if (by === me) { this.streak = this.t - this.streakT < 25 ? this.streak + 1 : 1; this.streakT = this.t; this.after(0.7, 'perch', this.streak === 2 ? 'double' : this.streak === 3 ? 'triple' : this.streak > 3 && this.ok('many', 30) ? 'many' : land ? 'g_kill' : 'kill', 4); } else if (by && by.team === mine) { if (this.ok('splash', 9, 0.6)) this.after(0.5, by, land ? 'g_splash' : 'splash', 3); } else if (p.team === mine && this.ok('down', 9, 0.7)) this.say(p, land ? 'g_down' : 'down', 3, 2.5); break; }
      case 'pierced': { const R = e.R; if (!e.G && R.out !== 'blast') break; if (e.p === me) { if (!me.alive) break; const n = R.news || [], has = s => n.includes(s); if (R.out === 'bounce' || R.out === 'stopped') this.crew('g_bounce', 0.9, 4); else if (has('Fire')) this.crew('g_fire'); else if (has('Gunner')) this.crew('g_gunner'); else if (has('Driver')) this.crew('g_driver'); else if (n.some(s => /track/i.test(s))) this.crew('g_track'); else if (has('Engine') || has('Gearbox')) this.crew('g_engine'); else if (n.some(s => /^Gun/.test(s))) this.crew('g_gun'); else if (R.out === 'through') this.crew('g_ouch'); }
        else if (e.by === me && e.p.alive && e.G) this.crew(R.out === 'through' ? 'g_pen' : R.out === 'bounce' || R.out === 'stopped' ? 'g_nopen' : '', 0.75, 5); else if (e.p.team === mine && e.p.alive && e.G) { if (R.out === 'through' ? this.ok('help', 24, 0.6) : this.ok('hurt', 24, 0.3)) this.say(e.p, R.out === 'through' ? 'g_help' : 'g_hit', 2, 2); } break; }
      case 'mended': if (e.p === me) this.crew('g_mended'); break; case 'loaded': if (e.p === me) this.crew('g_loaded', 0.35, 9); break; case 'smoke': if (e.p === me) this.crew('g_smoke', 0.8); break; case 'fire': if (e.p === me && me.tk.ammo.reduce((a, b) => a + b, 0) === 1) this.crew('g_last'); break;
      case 'zone': { if (e.to < 0) break; const n = B.zones.filter(z => z.own === e.to).length; if (e.to === mine) { if (n === 3 && this.ok('all', 60)) this.after(0.6, 'perch', 'g_all', 5); else if (this.ok('take', 8)) this.after(0.6, 'perch', 'g_take', 4); } else if (n === 3 && this.ok('none', 60)) this.after(0.6, 'perch', 'g_none', 5); else if (this.ok('lose', 12)) this.after(0.6, 'perch', 'g_lose', 4); break; }
      case 'engage': if (e.p.team === mine && e.p !== me && e.p.K.ground && this.ok('seen', 24, 0.35)) this.say(e.p, 'g_seen', 1, 1.5); break; case 'back': if (e.p === me && Math.random() < 0.6) this.after(0.8, 'perch', me.K.ground ? 'g_back' : 'back', 3); break;
      case 'over': this.q.length = this.later.length = 0; this.after(0.8, 'perch', e.winner === 2 ? 'draw' : e.winner === mine ? (mine ? '' : 'g_win') : mine ? '' : 'g_loss', 6); break;
    }
  },
  frame(dt) {
    const G = this.G; if (!G || G.state === 'paused') return; this.t += dt; for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if (this.t >= l.t) { this.later.splice(i, 1); if (l.fn) l.fn(); else this.say(l.who, l.key, l.pr); } }
    if (this.busy > 0) this.busy -= dt; else { this.q = this.q.filter(i => i.until > this.t); const it = this.q.shift(); if (it) this.speak(it); }
    const me = G.me, W = G.world, B = G.battle; if (!W || !me || !me.alive || G.state !== 'fight' || B.over) return; if (me.K.ground) { if (B.tickets) this.tickets(B, me); if (G.outside && this.ok('edge', 11)) this.say('perch', 'edge', 5); if (this.ok('sky', 4) && W.air.some(q => q.team !== me.team && q.alive && q.pos.distanceTo(me.pos) < 1900) && this.ok('air', 75)) this.say('perch', 'g_air', 4); return; } if (me.pulling) this.warn('pull', 1.9); else if (me.V < me.spec.vc * 0.5) this.warn('slow', 5); if (me.hp / me.hpMax < 0.35) { if (this.once('dmg' + me.deaths)) this.warn('damage', 1); } if (me.flr === 0 && this.once('flr' + Math.floor(this.t / 25))) this.warn('flares', 20); if (me.ammo <= 0) this.warn('gun', 25); if (G.outside && this.ok('edge', 11)) this.say('perch', 'edge', 5);
    if (this.duel) return; if (B.tickets) this.tickets(B, me); if (B.left < 60 && this.once('min')) this.say('perch', 'minute', 5); if ((this.look = (this.look || 0) - dt) > 0) return; this.look = 0.5;
    // somebody sees something you can't, or needs a hand
    let six = null, need = null; for (const q of W.units) { if (q.team === me.team || !q.alive || q.gone) continue; const t = q.tgt; if (!t || !t.alive || t.team !== me.team) continue; const d = q.pos.distanceTo(t.pos); if (d > 900 || offNose(q, t) > 0.3) continue; _a.copy(q.pos).sub(t.pos).normalize(); if (_a.dot(t.f) > -0.6) continue; if (t === me) six = q; else if (t.hp / t.hpMax < 0.75) need = t; }
    if (six && this.ok('six', 18, 0.7)) { const L = this.mates(4000); if (L.length) this.say(pick(L), 'six', 5, 1.4); } else if (need && this.ok('help', 26, 0.6)) this.say(need, 'help', 3); else if (this.t > 20 && this.ok('go', 34, 0.5)) this.say('mate', 'engage', 1, 1.5);
  }
};
