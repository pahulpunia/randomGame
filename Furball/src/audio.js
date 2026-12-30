/* Everything you hear except the radio. Your own jet is five loops of real jets (roar, afterburner, turbine whine, air, and the cabin from the
   seat) mixed by throttle, speed and G; a tank is its diesel, its tracks and the turret's motor; a helicopter its blades, from outside or from the
   seat (OWN). The nearest others of each kind are loops too, with distance and Doppler (OTHERS), and a jet that comes close past is a
   recorded flyby, started so that its loudest moment is the closest one. The seeker's tone is made here on the spot.
   Nothing starts until the first click or key: browsers don't allow it. */
'use strict';
const Sound = window.Sound = {
  OWN: { jet: ['jet', 'burner', 'whine', 'wind', 'cabin'], tank: ['diesel', 'tracks', 'servo'], heli: ['heli', 'helin', 'wind'] }, OTHERS: { jet: ['burner', 5, 2600], tank: ['diesel', 4, 420], heli: ['heli', 3, 2400] },
  ctx: null, buf: {}, on: false, own: null, pools: {}, guns: new Map(), last: {}, inFight: false,
  init() { const go = () => { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } this.start(); }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, go, { passive: true }); document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); }); },
  start() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }, lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(c.destination); this.out = lim;
    this.main = g(1, lim); this.duck = g(1, this.main); this.sfx = g(1, this.duck); this.world = g(1, this.sfx); this.ui_ = g(1, this.main); this.voice = g(1, this.main); this.mus = g(1, this.main); this.musLP = c.createBiquadFilter(); this.musLP.type = 'lowpass'; this.musLP.frequency.value = 20000; this.musLP.connect(this.mus); this.gS = g(0, this.musLP);
    this.levels(); this.load();
  },
  // the short ones first, then the air base behind the menu
  async get(name, rate) { const r = await fetch(SOUNDS[name].land ? later('ground/sfx/' + name + '.mp3') : asset('sfx/' + name + '.mp3')), a = await r.arrayBuffer(), C = rate ? new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, rate) : this.ctx; return new Promise((ok, no) => { const p = C.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); }); },
  async some(L) { await Promise.all(L.map(async n => { if (this.buf[n]) return; const b = await this.get(n), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.012) i++; b.skip = SOUNDS[n].loop ? 0 : Math.max(0, i / b.sampleRate - 0.001); this.buf[n] = b; })); },
  // the sounds of a ground battle, when there is one
  async field() { this.wantLand = true; if (!this.on || this.gotLand) return; this.gotLand = true; try { await this.some(Object.keys(SOUNDS).filter(n => SOUNDS[n].land)); } catch (e) { this.gotLand = false; console.warn('sound: ' + (e && e.message || e)); } },
  async load() {
    try {
      await this.some(Object.keys(SOUNDS).filter(n => n !== 'base' && !SOUNDS[n].land)); this.on = true; if (this.wantLand) this.field();
      this.buf.base = await this.get('base'); this.loop('base', this.gS); this.playing = true;
    } catch (e) { console.warn('sound: ' + (e && e.message || e)); }
  },
  levels() { if (!this.ctx) return; const t = this.ctx.currentTime, m = settings.muted ? 0 : 1, set = (n, v) => n.gain.setTargetAtTime(v * m, t, 0.05); set(this.sfx, Math.pow(settings.volume, 1.4)); set(this.ui_, Math.pow(settings.volume, 1.4) * 0.5); set(this.voice, Math.pow(settings.voice, 1.4) * 0.85); set(this.mus, Math.pow(settings.volume, 1.4)); },

  // ---- one sound, once. at: where in the world (nothing = right here) ----
  play(name, vol = 1, o = {}) {
    if (!this.on || !this.buf[name] || vol <= 0) return null; const c = this.ctx, b = this.buf[name], n = c.createBufferSource(), g = c.createGain(); let wait = o.wait || 0, lp = o.lp || 0, pan = 0; n.buffer = b; n.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.vary === undefined ? 0.08 : o.vary));
    if (o.at) { const d = Math.max(1, o.at.distanceTo(camera.position)), ref = o.ref || 60; vol *= Math.min(1, ref / d) ** (o.fall || 1); if (vol < 0.004) return null; lp = Math.min(lp || 2e4, 16000 * Math.exp(-d / (o.far || 900)) + 260); pan = this.panOf(o.at); wait += o.late === false ? 0 : Math.min(0.7, d / 1100); }
    g.gain.value = vol; let out = n; if (lp && lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; out.connect(f); out = f; } if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; out.connect(p); out = p; } out.connect(g); g.connect(o.bus || this.world); n.start(c.currentTime + wait, b.skip || 0); return n;
  },
  panOf(p) { _a.copy(p).sub(camera.position).normalize(); _b.set(1, 0, 0).applyQuaternion(camera.quaternion); return clamp(_a.dot(_b) * 0.75, -0.75, 0.75); },
  soon(k, gap) { const t = this.ctx ? this.ctx.currentTime : 0; if (t - (this.last[k] || -9) < gap) return false; this.last[k] = t; return true; },
  loop(name, to, rate = 1) { const c = this.ctx, n = c.createBufferSource(); n.buffer = this.buf[name]; n.loop = true; n.loopStart = 0.06; n.loopEnd = 0.06 + SOUNDS[name].loop; n.playbackRate.value = rate; n.connect(to); n.start(0, 0.06 + Math.random() * SOUNDS[name].loop * 0.9); return n; },
  GUN: { vulcan: ['gun1', 1], sting: ['gun1', 0.72], revolver: ['gun2', 1], twin: ['gun2', 0.9], coil: ['coil', 1], flak: ['gun2', 0.6], chin: ['chain', 1.05] },
  ui(k) { if (!this.on) return; if (k === 'click') this.play('click', 1.6, { bus: this.ui_, vary: 0.04 }); else if (this.soon('ui', 0.04)) this.play('click', 0.35, { bus: this.ui_, rate: 1.5 }); },

  // ---- fights ----
  begin(o) { this.inFight = true; this.wasMsl = new Set(); if (o.field) this.field(); this.hush(false); },
  end() { this.inFight = false; this.stop(); this.hush(false); }, over() { this.inFight = false; this.overT = 1; this.stop(1.2); },
  hush(on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.world.gain.setTargetAtTime(on ? 0 : 1, t, 0.06); this.musLP.frequency.setTargetAtTime(on ? 700 : 20000, t, 0.12); this.quiet = on; },
  kill(g, ns, slow) { const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, slow / 3); for (const n of ns) try { n.stop(t + slow * 2 + 0.1); } catch (e) {} },
  stop(slow = 0.1) { if (!this.ctx) return; this.unown(slow); for (const k in this.pools) for (const j of this.pools[k]) this.kill(j.g, [j.n], slow); this.pools = {}; for (const v of this.guns.values()) this.kill(v.g, [v.n], slow); this.guns.clear(); if (this.tone) this.kill(this.tone.g, [this.tone.o, this.tone.m], slow); this.tone = null; },
  unown(slow = 0.1) { if (!this.own) return; for (const k in this.own.g) this.kill(this.own.g[k], [this.own.n[k]], slow); this.own = null; },
  node(to, v = 0) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, low(to, f) { const n = this.ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.connect(to); return n; },
  // your own engine and what goes with it
  build(kind) {
    if (this.own && this.own.kind === kind || this.OWN[kind].some(k => !this.buf[k])) return; this.unown(0.25); const body = this.low(this.world, 6000), O = this.own = { kind, body, g: {}, n: {}, f: {} };
    for (const k of this.OWN[kind]) { O.g[k] = this.node(k === 'jet' || k === 'burner' ? body : this.world); O.f[k] = this.low(O.g[k], 9000); O.n[k] = this.loop(k, O.f[k]); }
    // the seeker: a growl that climbs to a clear tone
    if (!this.tone) { const c = this.ctx, g = this.node(this.world), f = this.low(g, 1500), o = c.createOscillator(), am = c.createGain(), m = c.createOscillator(), mg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 320; am.gain.value = 0.5; m.type = 'square'; m.frequency.value = 27; mg.gain.value = 0.5; m.connect(mg); mg.connect(am.gain); o.connect(am); am.connect(f); o.start(); m.start(); this.tone = { g, o, m, mg, am, f }; }
  },
  // the loops for the others of one kind
  pool(kind) { if (this.pools[kind]) return this.pools[kind]; const [name, n] = this.OTHERS[kind]; if (!this.buf[name]) return []; const c = this.ctx, L = this.pools[kind] = []; for (let i = 0; i < (Input.touch ? Math.min(3, n) : n); i++) { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), g = this.node(p), f = this.low(g, 3000); p.connect(this.world); L.push({ g, f, p, n: this.loop(name, f, 0.9 + i * 0.05), of: null }); } return L; },
  beep(f, len, vol, wait = 0) { if (!this.on) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f * 3; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.setValueAtTime(vol, t + len - 0.008); g.gain.linearRampToValueAtTime(0, t + len); o.connect(l); l.connect(g); g.connect(this.world); o.start(t); o.stop(t + len + 0.02); },

  // a big gun somewhere else: the bang up close, the rumble from far away
  shot(p, big) { const d = p.distanceTo(camera.position); if (d < 800) this.play(big ? 'tank1' : 'tank2', 1.1, { at: p, ref: 90, fall: 0.85, far: 620 }); if (d > 220) this.play('gunfar', big ? 0.95 : 0.7, { at: p, ref: 330, fall: 0.8, far: 5200, rate: big ? 1 : 1.18 }); },
  // what happens on the ground
  land(e, G) {
    const me = G.me, any = n => 1 + Math.floor(Math.random() * n); switch (e.t) {
      case 'fire': { const big = e.G.cal > 100; if (e.p === me) { this.play(big ? 'tank1' : 'tank2', 1.3, { vary: 0.04, lp: Gunner.zoomed ? 5200 : 0 }); this.play('breech', 0.5, { wait: Math.min(1.4, me.spec.load * 0.25), vary: 0.05 }); } else this.shot(e.pos, big); break; }
      case 'loaded': if (e.p === me) { this.play('click', 1.5, { rate: 0.42 }); this.play('hit2', 0.16, { rate: 0.8 }); } break; case 'swap': if (e.p === me) this.play('breech', 0.5); break; case 'mended': if (e.p === me) this.play('breech', 0.45, { rate: 1.2 }); break;
      case 'pierced': { const R = e.R, big = !!e.G; if (e.p === me) { if (!big && R.out !== 'blast') { if (this.soon('hit', 0.05)) this.play('hit' + any(3), 0.75, { vary: 0.3 }); break; } if (R.out === 'bounce') this.play('bounce', 1.1); else this.play('clang' + any(2), R.out === 'through' ? 1.35 : 1); if (R.out === 'through') this.play('boom2', 0.55, { rate: 1.3 }); break; } if (big) this.play(R.out === 'bounce' ? 'bounce' : 'clang' + any(2), 0.85, { at: e.pos, ref: 60, rate: 1.2 }); else if (this.soon('ping', 0.08)) this.play('hit' + any(3), 0.5, { at: e.pos, ref: 40 }); if (e.by === G.self && this.soon('tick', 0.04)) this.play('tick', big ? 0.6 : 0.42, { rate: big ? 0.8 : 1 }); break; }
      case 'dud': this.play('bounce', 0.7, { at: e.pos, ref: 60 }); break; case 'land': this.play('boom3', 0.5, { at: e.pos, ref: 45, rate: 1.5 }); break; case 'splash': if (this.soon('dirt', 0.06)) this.play('hit' + any(3), 0.3, { at: e.pos, ref: 26, rate: 0.7 }); break;
      case 'fell': this.play('timber', e.o.bush ? 0.3 : 0.9, { at: _c.set(e.o.x, e.o.y + 1, e.o.z), ref: 40, rate: e.o.bush ? 1.7 : 1, late: false }); break; case 'crush': this.play('smash', 0.55, { at: _c.set(e.o.x, e.o.y, e.o.z), ref: 35, rate: 1.25, late: false }); break; case 'ruin': this.play('smash', 1.2, { at: _c.set(e.o.x, e.o.y, e.o.z), ref: 110, rate: 0.85 }); break;
      case 'smoke': for (let i = 0; i < 3; i++) this.play('flare', e.p === me ? 0.7 : 0.6, { wait: i * 0.08, rate: 0.62, ...(e.p === me ? {} : { at: e.p.pos, ref: 40 }) }); break; case 'knock': if (e.p === me) this.play('clang2', clamp(e.v * 0.05, 0.12, 0.8), { rate: 0.8 }); break;
      case 'zone': { const ours = e.to === me.team; if (e.to < 0) { if (e.was === me.team) this.beep(330, 0.16, 0.05); } else { this.beep(ours ? 440 : 392, 0.14, 0.055); this.beep(ours ? 660 : 294, 0.24, 0.055, 0.17); } break; }
    }
  },

  event(e, G) {
    if (!this.on) return; const me = G.me; if (Field3D.on) this.land(e, G); switch (e.t) {
      case 'hit': if (e.p === me) { if (e.how === 'missile') { this.play('boom3', 1, { rate: 1.15 }); this.play('hit1', 1); } else if (this.soon('hit', 0.045)) this.play('hit' + (1 + Math.floor(Math.random() * 3)), 0.85, { vary: 0.25 }); } else if (e.by === G.self && e.how === 'gun' && this.soon('tick', 0.04)) this.play('tick', 0.42, { vary: 0.1 }); break;
      // metal giving way: a crack, a long low groan, and air rushing in (the wind loop below)
      case 'tear': if (e.quiet) break; if (e.p === me) { this.play('hit1', 1.1, { rate: 0.55 }); this.play('hit3', 1, { rate: 0.36, wait: 0.05 }); this.play('hit2', 0.7, { rate: 0.3, wait: 0.22 }); this.play('boom2', 0.55, { rate: 1.5 }); } else this.bang(e.p.pos, 0.55); break;
      case 'launch': if (e.arm === 'bomb') { if (e.p === me) this.play('breech', 0.6, { rate: 1.3 }); break; } if (e.arm === 'rkt') { if (this.soon('rkt' + e.p.id, 0.07)) this.play('launch', e.p === me ? 0.6 : 0.6, { rate: 1.55, ...(e.p === me ? {} : { at: e.m.pos, ref: 80 }) }); break; } if (e.p === me) this.play('launch', 0.95); else this.play('launch', 0.8, { at: e.m.pos, ref: 90 }); break;
      case 'flares': { const mine = e.p === me; for (let i = 0; i < 6; i++) this.play('flare', mine ? 0.5 : 0.6, { wait: i * 0.11, vary: 0.3, ...(mine ? {} : { at: e.p.pos, ref: 50 }) }); break; }
      case 'boom': this.bang(e.pos, 0.8 * (e.size || 1)); break; case 'crash': case 'burst': this.bang(e.pos, 1.1); break;
      case 'kill': this.bang(e.pos, 1.5); if (e.by === G.self) { this.play('tick', 0.6, { rate: 0.5 }); this.play('tick', 0.5, { rate: 0.75, wait: 0.07 }); } break;
      case 'splash': if (e.water && e.pos.distanceToSquared(camera.position) < 9e4 && this.soon('spl', 0.07)) this.play('splash', 0.35, { at: e.pos, rate: 1.4 }); break; case 'reload': if (e.p === me) this.play('click', 1.1, { rate: 0.6 }); break;
      case 'lock': if (e.p === me && e.land) { this.beep(880, 0.07, 0.05); this.beep(1175, 0.11, 0.05, 0.09); } break;
    }
  },
  bang(p, size) { const d = p.distanceTo(camera.position); if (d < 900) this.play('boom' + (1 + Math.floor(Math.random() * 3)), Math.min(1.5, size), { at: p, ref: 170, rate: clamp(1.12 - size * 0.16, 0.8, 1.2), fall: 0.8, far: 700 }); if (d > 260) this.play('boomfar', 0.9 * Math.min(1.2, size), { at: p, ref: 420, fall: 0.85, far: 5000 }); },

  // ---- your own machine, mixed by what it is doing ----
  my_jet(O, me, live, cock, pw, set, G) {
    const G_ = live ? me.gs : 0, ab = live ? me.abk : 0, v = live ? clamp(me.V / 330, 0, 1.5) : 0, air = live ? clamp(airAt(me.pos.y), 0.25, 1) : 1;
    set(O.body.frequency, cock ? 520 : 7000 + 6000 * ab, 0.15); set(O.g.cabin.gain, cock ? 0.34 + 0.22 * pw : 0, 0.12); set(O.n.cabin.playbackRate, 0.86 + 0.16 * pw + 0.06 * ab, 0.3); set(O.f.cabin.frequency, 5000, 0.1); set(O.g.jet.gain, live ? (0.42 + 0.40 * pw) * (cock ? 0.8 : 1) : 0, 0.12); set(O.n.jet.playbackRate, 0.80 + 0.28 * pw + 0.08 * ab, 0.15); set(O.f.jet.frequency, 1500 + 7500 * pw * pw, 0.12); set(O.g.burner.gain, live ? ab * 0.80 : 0, 0.10); set(O.n.burner.playbackRate, 0.88 + 0.16 * ab, 0.2); set(O.f.burner.frequency, 1500 + 7500 * ab, 0.12); set(O.g.whine.gain, live ? (0.10 + 0.10 * pw) * (cock ? 1.1 : 1) : 0, 0.15); set(O.n.whine.playbackRate, 0.78 + 0.34 * pw + 0.05 * ab, 0.3);
    set(O.g.wind.gain, live ? (0.07 + 0.42 * v * v + 0.040 * Math.max(0, G_ - 2) + (me.buf || 0) * 0.5 + me.brk * 0.22 + (me.dmg.any ? (1 - me.dmg.lift) * 0.55 * v : 0)) * (0.45 + 0.55 * air) * (cock ? 0.75 : 0.6) : G.spectating ? 0.06 : 0, 0.10); set(O.n.wind.playbackRate, 0.75 + 0.45 * v + 0.02 * G_, 0.15); set(O.f.wind.frequency, 1300 + 5200 * v + 260 * G_, 0.12);
  },
  my_tank(O, me, live, cock, pw, set) {
    const k = me.tk, v = live ? Math.abs(k.v) + Math.abs(k.yawV || 0) * 1.5 : 0, s = live ? Math.min(1, Math.abs(k.yawR) / (me.spec.slew * DEG)) : 0, quiet = me.spec.mass < 30 ? 0.8 : 1; set(O.f.diesel.frequency, cock ? 750 : 7000, 0.12); set(O.g.diesel.gain, live && !k.stall ? (0.26 + 0.40 * pw) * quiet * (cock ? 0.85 : 1) : 0, 0.18); set(O.n.diesel.playbackRate, (0.52 + 0.62 * pw) * (quiet < 1 ? 1.14 : 1), 0.4);
    set(O.f.tracks.frequency, cock ? 600 : 8500, 0.12); set(O.g.tracks.gain, live ? 0.62 * Math.min(1, v / 9) ** 0.8 * quiet : 0, 0.12); set(O.n.tracks.playbackRate, 0.42 + v / 15, 0.15); set(O.f.servo.frequency, cock ? 5000 : 2200, 0.1); set(O.g.servo.gain, 0.16 * Math.min(1, s * 3) * (cock ? 1.3 : 0.7), 0.05); set(O.n.servo.playbackRate, 0.78 + 0.5 * s, 0.08);
  },
  my_heli(O, me, live, cock, pw, set) {
    const v = live ? clamp(me.V / 80, 0, 1.3) : 0, l = live ? clamp((me.gs || 1) - 1, -0.6, 2) : 0; set(O.f.heli.frequency, cock ? 700 : 8000, 0.12); set(O.g.heli.gain, live ? (0.42 + 0.20 * pw + 0.16 * Math.abs(l)) * (cock ? 0.7 : 1) : 0, 0.12); set(O.n.heli.playbackRate, 0.97 + 0.05 * pw + 0.03 * l, 0.25); set(O.g.helin.gain, live && cock ? 0.5 : live ? 0.10 : 0, 0.12); set(O.n.helin.playbackRate, 0.97 + 0.05 * pw + 0.03 * l, 0.25); set(O.f.helin.frequency, 5200, 0.1); set(O.g.wind.gain, live ? 0.05 + 0.20 * v * v : 0, 0.12); set(O.n.wind.playbackRate, 0.7 + 0.3 * v, 0.2); set(O.f.wind.frequency, 1100 + 2600 * v, 0.12);
  },
  // ---- every frame ----
  frame(G, dt) {
    const c = this.ctx; if (!this.on || !c) return; const t = c.currentTime, me = G.me, w = G.world, fight = G.state === 'fight' && !!me && !!w; const set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
    // behind the menu: a flight line some way off, and now and then a voice on the radio
    const home = G.state === 'menu' || G.state === 'boot'; if (this.playing) set(this.gS.gain, home ? 0.75 : 0, 0.6); if (home && this.playing && !document.hidden) { this.chatT = (this.chatT === undefined ? 5 : this.chatT) - dt; if (this.chatT <= 0) { this.chatT = 26 + Math.random() * 22; this.chat = this.play('chat', 0.16, { bus: this.mus, vary: 0 }); } } else if (this.chat) { try { this.chat.stop(); } catch (e) {} this.chat = null; this.chatT = 8; }
    const live = fight && (me.alive || !!G.down) && !G.spectating, kind = me ? me.kind : 'jet'; if (fight) this.build(kind); if (!this.own) return; const O = this.own, land = O.kind === 'tank', cock = live && (kind === 'tank' ? Gunner.zoomed : kind === 'heli' ? Hover.zoomed : G.seat), pw = live ? me.pow : 0;
    if (O.kind === kind) this['my_' + kind](O, me, live, cock, pw, set, G);
    // the nearest others
    if (w) {
      const L = []; for (const q of w.units) { if (q === me && live || !q.alive || q.gone) continue; const d = q.pos.distanceTo(camera.position); if (d < this.OTHERS[q.kind][2]) L.push([d, q]); } L.sort((a, b) => a[0] - b[0]);
      for (const K in this.OTHERS) { const J = this.pools[K] || L.some(([, q]) => q.kind === K) && this.pool(K); if (!J || !J.length) continue; const near = L.filter(([, q]) => q.kind === K).slice(0, J.length); for (const j of J) if (j.of && !near.some(n => n[1] === j.of)) j.of = null;
        for (const [d, q] of near) { let j = J.find(j => j.of === q); if (!j) { j = J.find(j => !j.of); if (!j) continue; j.of = q; j.g.gain.setValueAtTime(0, t); } _a.copy(q.pos).sub(camera.position).multiplyScalar(1 / Math.max(1, d)); const vr = clamp(q.vel.dot(_a) - (live ? me.vel.dot(_a) : 0), -300, 300), dop = clamp(340 / (340 + vr), 0.55, 1.9); let loud, rate, f; if (K === 'jet') { loud = (0.35 + 0.65 * q.pow + 0.5 * q.abk) * Math.min(1, 55 / Math.max(20, d)) ** 0.95 * 0.85; rate = 0.86 + 0.14 * q.abk; f = 700 + 9000 * Math.exp(-d / 330) * (0.6 + 0.4 * q.abk); } else if (K === 'tank') { loud = (0.25 + 0.5 * q.pow) * Math.min(1, 16 / Math.max(8, d)) * (land ? 0.8 : 0.5); rate = 0.55 + 0.6 * q.pow + (q.id % 5) * 0.02; f = 260 + 5000 * Math.exp(-d / 90); } else { loud = 0.95 * Math.min(1, 45 / Math.max(18, d)) ** 0.9; rate = 0.94 + 0.10 * q.pow + (q.id % 3) * 0.015; f = 420 + 8000 * Math.exp(-d / 420); } set(j.g.gain, loud, 0.06); set(j.n.playbackRate, dop * rate, 0.05); set(j.f.frequency, f, 0.08); if (j.p.pan) set(j.p.pan, clamp(this.panOf(q.pos), -0.8, 0.8), 0.05); }
        for (const j of J) if (!j.of) set(j.g.gain, 0, 0.1); }
      // one about to come past: a real flyby, its loudest moment when it is closest (and the sound has got here)
      if (fight) for (const [d, q] of L) { if (q.kind !== 'jet' || d > 900 || t < (q.flyT || 0)) continue; _a.copy(q.pos).sub(camera.position); _b.copy(q.vel); if (live) _b.sub(me.vel); const v2 = _b.lengthSq(); if (v2 < 14400) continue; const k = -_a.dot(_b) / v2; if (k < 0.12 || k > 1.3) continue; const miss = _a.addScaledVector(_b, k).length(); if (miss > 190) continue; q.flyT = t + 7; this.flyby(k + miss / 340, clamp(85 / Math.max(45, miss), 0.4, 1.25) * (0.75 + 0.35 * q.abk), Math.sqrt(v2), this.panOf(q.pos)); break; }
      // cannons: your own up close, the nearest others from where they are
      const F = w.units.filter(q => q.gunOn && q.alive && !q.gone && (q === me || q.pos.distanceTo(camera.position) < 1800)).sort((a, b) => (a === me ? -1 : a.pos.distanceTo(camera.position)) - (b === me ? -1 : b.pos.distanceTo(camera.position))).slice(0, 4);
      for (const q of F) { let u = this.guns.get(q); const d = q === me ? 0 : q.pos.distanceTo(camera.position); if (!u) { const k = this.GUN[q.K.ground ? q.spec.stream : q.spec.gun], b = this.buf[k[0]]; if (!b) continue; const g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); f.type = 'lowpass'; g.gain.value = 0; f.connect(p); p.connect(g); g.connect(this.world); u = { g, f, p, n: this.loop(k[0], f, k[1]), coil: k[0] === 'coil' }; this.guns.set(q, u); } const vol = q === me ? 1 : 0.95 * Math.min(1, 70 / Math.max(25, d)) ** 0.9; set(u.g.gain, vol, 0.006); set(u.f.frequency, q === me ? (cock ? 2600 : 14000) : 500 + 9000 * Math.exp(-d / 420), 0.02); if (u.p.pan && q !== me) set(u.p.pan, this.panOf(q.pos), 0.05); u.vol = vol; }
      for (const [q, u] of this.guns) if (!F.includes(q)) { u.g.gain.cancelScheduledValues(t); u.g.gain.setTargetAtTime(0, t, 0.008); u.n.stop(t + 0.1); this.guns.delete(q); if (!u.coil && u.vol > 0.03) this.play('gunend', u.vol * 0.7, q === me ? { lp: cock ? 1800 : 0 } : { at: q.pos, ref: 70, late: false }); }
      // a missile that goes past
      if (live) for (const m of w.missiles) { const d = m.pos.distanceTo(me.pos); if (m.own !== me && m.pd !== undefined && d > m.pd && m.pd < 160 && !m.heard) { m.heard = true; this.play('pass', 0.9 * clamp(70 / m.pd, 0.3, 1), { vary: 0.1 }); } m.pd = d; }
    }
    // the seeker and the warnings
    const T = this.tone; if (!T) return; const k = live && me.tgt && me.msl > 0 ? me.lockT : 0; set(T.g.gain, k > 0.02 ? (me.locked ? 0.055 : 0.018 + 0.03 * k) : 0, 0.03); set(T.o.frequency, me && me.locked ? 940 : 290 + 330 * k, 0.03); set(T.mg.gain, me && me.locked ? 0.06 : 0.5, 0.03); set(T.am.gain, me && me.locked ? 0.9 : 0.5, 0.03); set(T.f.frequency, me && me.locked ? 2300 : 1300, 0.03);
    if (live) { const mw = G.warn; if (mw > 0) { this.wt = (this.wt || 0) - dt; if (this.wt <= 0) { this.wt = clamp(mw / 3000, 0.095, 0.5); this.play('rwr', 0.34, { vary: 0 }); } } else { this.wt = 0; let eyes = false; for (const q of w.units) if (q.locked && q.tgt === me && q.alive) eyes = true; this.st = (this.st || 0) - dt; if (eyes && this.st <= 0) { this.st = 1.1; this.beep(760, 0.07, 0.05); this.beep(760, 0.07, 0.05, 0.12); } } }
  },
  flyby(at, vol, speed, pan) {
    const i = 1 + Math.floor(Math.random() * 4), n = 'fly' + i, b = this.buf[n]; if (!b) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), rate = clamp(speed / 330, 0.95, 1.5), lead = SOUNDS[n].peak / rate, t = c.currentTime; s.buffer = b; s.playbackRate.value = rate;
    s.connect(p); p.connect(g); g.connect(this.world); if (p.pan) { p.pan.setValueAtTime(pan, t); p.pan.linearRampToValueAtTime(-pan * 0.8, t + at + 1.2); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.max(0.05, at)); if (at > lead) s.start(t + at - lead); else s.start(t, (lead - at) * rate);
  },
  duckFor(s) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.62, t, 0.05); g.setTargetAtTime(1, t + s, 0.18); }
};
