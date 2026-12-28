/* The radio: Perch (who watches the fight from far away), your wingmen, the aces, and your own jet's warnings. Lines are in lines.js, their
   recordings in voice/. One person talks at a time; when several want to, the more important one goes first and small talk is dropped. */
'use strict';
const Radio = window.Radio = {
  WHO: { Jinx: ['b', 1.03], Tux: ['a', 0.97], Calico: ['b', 0.95], Manx: ['c', 0.97], Socks: ['a', 1.05], Pickles: ['b', 1.08], Ziggy: ['c', 1.05], Mochi: ['b', 1], Smudge: ['a', 0.92], Boots: ['c', 1], Biscuit: ['a', 1.01], Marble: ['c', 0.93] },
  q: [], busy: 0, buf: new Map(), used: {}, cd: {}, later: [], t: 0, G: null, said: new Set(), streak: 0, streakT: 0,
  begin(G) { this.stop(); this.G = G; this.el = document.getElementById('radio'); const B = G.battle; this.duel = B.mode === 'duel'; if (this.duel) { this.ace = B.ace; this.after(1, 'perch', 'duel', 5); if (B.ace.quiet) this.after(4.6, null, null, 5, () => this.show(B.ace.n, 'says nothing', 1, 2.6)); else this.after(4.4, B.ace.id, 'start', 5); } else { this.after(1.2, 'perch', 'start', 5); this.after(6.6, 'mate', 'tally', 3); } },
  stop() { this.q.length = this.later.length = 0; this.busy = 0; this.t = 0; this.cd = {}; this.said.clear(); this.streak = 0; this.G = null; if (this.src) { try { this.src.stop(); } catch (e) {} this.src = null; } if (this.el) this.el.innerHTML = ''; },
  after(s, who, key, pr, fn) { this.later.push({ t: this.t + s, who, key, pr, fn }); },
  // may this be said now? each kind has its own pause
  ok(k, gap, odds = 1) { if (this.t < (this.cd[k] || 0) || Math.random() > odds) return false; this.cd[k] = this.t + gap; return true; },
  once(k) { if (this.said.has(k)) return false; this.said.add(k); return true; },
  mates(near) { const G = this.G; return G.world.planes.filter(p => p.team === G.me.team && p !== G.me && !p.human && p.alive && !p.gone && this.WHO[p.name] && (!near || p.pos.distanceTo(G.me.pos) < near)); },
  // who: a speaker in LINES, 'mate' for any wingman, or a plane
  say(who, key, pr = 2, life = 4) {
    if (!this.G) return; let name = 'Perch', team = 2, voice = who, rate = 1; if (who === 'perch' && this.G.me.team === 1 && !['kill', 'double', 'triple', 'many', 'minute', 'nearwin', 'nearlose', 'edge', 'draw', 'back'].includes(key)) return; // Perch is on the Cats' side if (who === 'mate') { const L = this.mates(); if (!L.length) return; who = pick(L); }
    if (typeof who === 'object') { const w = this.WHO[who.name]; if (!w || who.human || who.team !== this.G.me.team) return; name = who.name; voice = w[0]; rate = w[1]; team = 0; } else if (who !== 'perch') { const A = ACES.find(a => a.id === who); name = A ? A.n : 'Perch'; team = 1; }
    const L = LINES[voice] && LINES[voice][key]; if (!L) return; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && this.used[voice + key] === i) i = (i + 1) % L.length; this.used[voice + key] = i; const it = { name, team, rate, text: L[i], f: `${voice}-${key}-${i}`, pr, until: this.t + life }; this.q.push(it); this.q.sort((a, b) => b.pr - a.pr); if (this.q.length > 3) this.q.length = 3; this.fetch(it.f);
  },
  async fetch(f) { if (this.buf.has(f)) return this.buf.get(f); if (!Sound.ctx) return null; const p = fetch(asset('voice/' + f + '.mp3')).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => { const p = Sound.ctx.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); })).catch(() => null); this.buf.set(f, p); return p; },
  async speak(it) {
    this.busy = 9; const b = settings.voice > 0 && !settings.muted ? await this.fetch(it.f) : null, len = b ? b.duration / it.rate : 0.7 + it.text.length * 0.055; if (!this.G) return; this.busy = len + 0.25; this.show(it.name, it.text, it.team, len + 0.9); if (!b || !Sound.ctx) return; const n = Sound.ctx.createBufferSource(); n.buffer = b; n.playbackRate.value = it.rate; n.connect(Sound.voice); n.start(); this.src = n; Sound.duckFor(len);
  },
  show(name, text, team, s) { if (!this.el) return; for (const o of this.el.children) o.remove(); const p = document.createElement('p'); p.className = 't' + team; p.innerHTML = `<b>${esc(name)}</b>${esc(text)}`; this.el.append(p); void p.offsetWidth; p.classList.add('on'); clearTimeout(this.hide); this.hide = setTimeout(() => { p.classList.remove('on'); setTimeout(() => p.remove(), 300); }, s * 1000); },
  // the jet itself: not on the radio, never waits
  async warn(key, gap) { if (!this.ok('jet-' + key, gap) || this.t < (this.jetT || 0) || !Sound.ctx) return; this.jetT = this.t + 1.3; const b = await this.fetch('jet-' + key + '-0'); if (!b || !this.G) return; const n = Sound.ctx.createBufferSource(), g = Sound.ctx.createGain(); n.buffer = b; g.gain.value = 0.8; n.connect(g); g.connect(Sound.voice); n.start(); Sound.duckFor(b.duration); },

  order({ o, by }) { this.say(by, o, 4, 3); },
  event(e, G) {
    if (!this.G) return; const me = G.me, B = G.battle, d = this.duel; switch (e.t) {
      case 'kill': {
        if (d) break; const by = e.by, p = e.p;
        if (by === me) {
          this.streak = this.t - this.streakT < 14 ? this.streak + 1 : 1; this.streakT = this.t; const saved = e.p.tgt && e.p.tgt !== me && e.p.tgt.team === me.team && e.p.tgt.alive && e.p.tgt.pos.distanceTo(p.pos) < 1300 ? e.p.tgt : null; if (this.streak === 2) this.after(0.6, 'perch', 'double', 5); else if (this.streak === 3) this.after(0.6, 'perch', 'triple', 5); else if (this.streak > 3) { if (this.ok('many', 20)) this.after(0.6, 'perch', 'many', 5); } else if (saved && this.ok('thanks', 12)) this.after(0.9, saved, 'thanks', 4); else if (Math.random() < 0.6) this.after(0.6, 'perch', 'kill', 4); else this.after(0.8, 'mate', 'nice', 3);
        } else if (by && by.team === me.team) { if (this.ok('splash', 5, 0.75)) this.after(0.4, by, 'splash', 3); } if (p === me) this.after(1.0, 'perch', 'died', 5); else if (p.team === me.team && this.ok('down', 5, 0.85)) this.say(p, 'down', 4, 2.5);
        const [a, b] = B.score, g = B.goal; if (B.over) break; if ((me.team ? b : a) === g - 1 && this.once('nw')) this.after(2.6, 'perch', 'nearwin', 5); else if ((me.team ? a : b) === g - 1 && this.once('nl')) this.after(2.6, 'perch', 'nearlose', 5); else if (Math.max(a, b) === Math.floor(g / 2) && a > b && this.once('half')) this.after(2.6, 'perch', 'half', 3); else if (a - b >= 4 && this.ok('lead', 60)) this.after(2.6, 'perch', 'ahead', 3); else if (b - a >= 4 && this.ok('lead', 45)) this.after(2.6, 'perch', 'behind', 3); break;
      }
      case 'hit': if (d) { const a = B.w.planes.find(p => p.ace); if (e.p !== a || e.by !== me || !LINES[B.ace.id]) break; const f = a.hp / a.hpMax; if (f < 0.35 && f > 0 && this.once('low')) this.say(B.ace.id, 'low', 4); else if (f < 0.8 && this.once('hurt')) this.say(B.ace.id, 'hit', 4); } else if (e.p !== me && e.p.team === me.team && e.p.alive && e.p.hp / e.p.hpMax < 0.5 && this.ok('hurt', 16, 0.5)) this.say(e.p, 'hit', 2); break;
      case 'launch': if (e.q === me && !d && this.ok('msl', 14, 0.7)) { const L = this.mates(3500); if (L.length) this.say(pick(L), 'missile', 5, 1.2); } break;
      case 'back': if (e.p === me && Math.random() < 0.6) this.after(0.8, 'perch', 'back', 3); break;
      case 'over': { this.q.length = this.later.length = 0; const w = e.winner; if (d) { if (LINES[B.ace.id]) { this.after(0.7, B.ace.id, w === 0 ? 'lose' : 'win', 6); this.after(2.8, 'perch', w === 0 ? 'duelwin' : 'duellose', 5); } else this.after(1, 'perch', w === 0 ? 'duelwin' : 'duellose', 5); } else this.after(0.8, 'perch', w === 2 ? 'draw' : w === me.team ? 'win' : 'lose', 6); break; }
    }
  },
  frame(dt) {
    const G = this.G; if (!G || G.state === 'paused') return; this.t += dt; for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if (this.t >= l.t) { this.later.splice(i, 1); if (l.fn) l.fn(); else this.say(l.who, l.key, l.pr); } }
    if (this.busy > 0) this.busy -= dt; else { this.q = this.q.filter(i => i.until > this.t); const it = this.q.shift(); if (it) this.speak(it); }
    const me = G.me, W = G.world, B = G.battle; if (!W || !me || !me.alive || G.state !== 'fight' || B.over) return; if (me.pulling) this.warn('pull', 1.9); else if (me.V < me.jet.vc * 0.5) this.warn('slow', 5); if (me.hp / me.hpMax < 0.35) { if (this.once('dmg' + me.deaths)) this.warn('damage', 1); } if (me.flr === 0 && this.once('flr' + Math.floor(this.t / 25))) this.warn('flares', 20); if (me.ammo <= 0) this.warn('gun', 25); if (G.outside && this.ok('edge', 11)) this.say('perch', 'edge', 5);
    if (this.duel) return; if (B.left < 60 && this.once('min')) this.say('perch', 'minute', 5); if ((this.look = (this.look || 0) - dt) > 0) return; this.look = 0.5;
    // somebody sees something you can't, or needs a hand
    let six = null, need = null; for (const q of W.planes) { if (q.team === me.team || !q.alive || q.gone) continue; const t = q.tgt; if (!t || !t.alive || t.team !== me.team) continue; const d = q.pos.distanceTo(t.pos); if (d > 900 || offNose(q, t) > 0.3) continue; _a.copy(q.pos).sub(t.pos).normalize(); if (_a.dot(t.f) > -0.6) continue; if (t === me) six = q; else if (t.hp / t.hpMax < 0.75) need = t; }
    if (six && this.ok('six', 18, 0.7)) { const L = this.mates(4000); if (L.length) this.say(pick(L), 'six', 5, 1.4); } else if (need && this.ok('help', 26, 0.6)) this.say(need, 'help', 3); else if (this.t > 20 && this.ok('go', 34, 0.5)) this.say('mate', 'engage', 1, 1.5);
  }
};
