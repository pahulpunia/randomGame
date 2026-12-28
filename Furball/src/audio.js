/* Everything you hear except the radio. Your own jet is five loops of real jets (roar, afterburner, turbine whine, air, and the cabin from the
   seat) mixed by throttle, speed and G; the nearest other jets are loops too, with distance and Doppler, and one that comes close past is a
   recorded flyby, started so that its loudest moment is the closest one. The seeker's tone is made here on the spot.
   Nothing starts until the first click or key: browsers don't allow it. */
'use strict';
const Sound = window.Sound = {
  ctx: null, buf: {}, on: false, own: null, jets: [], guns: new Map(), last: {}, inFight: false,
  init() { const go = () => { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } this.start(); }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, go, { passive: true }); document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); }); },
  start() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }, lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(c.destination); this.out = lim;
    this.main = g(1, lim); this.duck = g(1, this.main); this.sfx = g(1, this.duck); this.world = g(1, this.sfx); this.ui_ = g(1, this.main); this.voice = g(1, this.main); this.mus = g(1, this.main); this.musLP = c.createBiquadFilter(); this.musLP.type = 'lowpass'; this.musLP.frequency.value = 20000; this.musLP.connect(this.mus); this.gS = g(0, this.musLP);
    this.levels(); this.load();
  },
  // the short ones first, then the air base behind the menu
  async get(name, rate) { const r = await fetch(asset('sfx/' + name + '.mp3')), a = await r.arrayBuffer(), C = rate ? new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, rate) : this.ctx; return new Promise((ok, no) => { const p = C.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); }); },
  async load() {
    try {
      await Promise.all(Object.keys(SOUNDS).filter(n => n !== 'base').map(async n => { const b = await this.get(n), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.012) i++; b.skip = SOUNDS[n].loop ? 0 : Math.max(0, i / b.sampleRate - 0.001); this.buf[n] = b; })); this.on = true;
      this.buf.base = await this.get('base'); this.loop('base', this.gS); this.playing = true;
    } catch (e) { console.warn('sound: ' + (e && e.message || e)); }
  },
  levels() { if (!this.ctx) return; const t = this.ctx.currentTime, m = settings.muted ? 0 : 1, set = (n, v) => n.gain.setTargetAtTime(v * m, t, 0.05); set(this.sfx, Math.pow(settings.volume, 1.4)); set(this.ui_, Math.pow(settings.volume, 1.4) * 0.5); set(this.voice, Math.pow(settings.voice, 1.4) * 0.85); set(this.mus, Math.pow(settings.volume, 1.4)); },

  // ---- one sound, once. at: where in the world (nothing = right here) ----
  play(name, vol = 1, o = {}) {
    if (!this.on || !this.buf[name]) return null; const c = this.ctx, b = this.buf[name], n = c.createBufferSource(), g = c.createGain(); let wait = o.wait || 0, lp = o.lp || 0, pan = 0; n.buffer = b; n.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.vary === undefined ? 0.08 : o.vary));
    if (o.at) { const d = Math.max(1, o.at.distanceTo(camera.position)), ref = o.ref || 60; vol *= Math.min(1, ref / d) ** (o.fall || 1); if (vol < 0.004) return null; lp = Math.min(lp || 2e4, 16000 * Math.exp(-d / (o.far || 900)) + 260); pan = this.panOf(o.at); wait += o.late === false ? 0 : Math.min(0.7, d / 1100); }
    g.gain.value = vol; let out = n; if (lp && lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; out.connect(f); out = f; } if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; out.connect(p); out = p; } out.connect(g); g.connect(o.bus || this.world); n.start(c.currentTime + wait, b.skip || 0); return n;
  },
  panOf(p) { _a.copy(p).sub(camera.position).normalize(); _b.set(1, 0, 0).applyQuaternion(camera.quaternion); return clamp(_a.dot(_b) * 0.75, -0.75, 0.75); },
  soon(k, gap) { const t = this.ctx ? this.ctx.currentTime : 0; if (t - (this.last[k] || -9) < gap) return false; this.last[k] = t; return true; },
  loop(name, to, rate = 1) { const c = this.ctx, n = c.createBufferSource(); n.buffer = this.buf[name]; n.loop = true; n.loopStart = 0.06; n.loopEnd = 0.06 + SOUNDS[name].loop; n.playbackRate.value = rate; n.connect(to); n.start(0, 0.06 + Math.random() * SOUNDS[name].loop * 0.9); return n; },
  ui(k) { if (!this.on) return; if (k === 'click') this.play('click', 1.6, { bus: this.ui_, vary: 0.04 }); else if (this.soon('ui', 0.04)) this.play('click', 0.35, { bus: this.ui_, rate: 1.5 }); },

  // ---- fights ----
  begin(o) { this.inFight = true; this.wasMsl = new Set(); this.build(); this.hush(false); },
  end() { this.inFight = false; this.stop(); this.hush(false); }, over() { this.inFight = false; this.overT = 1; this.stop(1.2); },
  hush(on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.world.gain.setTargetAtTime(on ? 0 : 1, t, 0.06); this.musLP.frequency.setTargetAtTime(on ? 700 : 20000, t, 0.12); this.quiet = on; },
  stop(slow = 0.1) { if (!this.own) return; const t = this.ctx.currentTime, kill = (g, ns) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, slow / 3); for (const n of ns) try { n.stop(t + slow * 2 + 0.1); } catch (e) {} }; for (const k in this.own.g) kill(this.own.g[k], [this.own.n[k]]); for (const j of this.jets) kill(j.g, [j.n]); for (const v of this.guns.values()) kill(v.g, [v.n]); this.guns.clear(); kill(this.tone.g, [this.tone.o, this.tone.m]); this.own = null; this.jets = []; },
  build() {
    if (!this.on || this.own) return; const c = this.ctx, gain = (to, v = 0) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, lp = (to, f) => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.connect(to); return n; }; const body = lp(this.world, 6000), O = this.own = { body, g: {}, n: {}, f: {} };
    for (const k of ['jet', 'burner', 'whine', 'wind', 'cabin']) { O.g[k] = gain(k === 'jet' || k === 'burner' ? body : this.world); O.f[k] = lp(O.g[k], 9000); O.n[k] = this.loop(k, O.f[k]); }
    for (let i = 0; i < (Input.touch ? 3 : 5); i++) { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), g = gain(p), f = lp(g, 3000); p.connect(this.world); this.jets.push({ g, f, p, n: this.loop('burner', f, 0.9 + i * 0.05), of: null }); }
    // the seeker: a growl that climbs to a clear tone
    const g = gain(this.world), f = lp(g, 1500), o = c.createOscillator(), am = c.createGain(), m = c.createOscillator(), mg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 320; am.gain.value = 0.5; m.type = 'square'; m.frequency.value = 27; mg.gain.value = 0.5; m.connect(mg); mg.connect(am.gain); o.connect(am); am.connect(f); o.start(); m.start(); this.tone = { g, o, m, mg, am, f };
  },
  beep(f, len, vol, wait = 0) { if (!this.on) return; const c = this.ctx, t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f * 3; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.setValueAtTime(vol, t + len - 0.008); g.gain.linearRampToValueAtTime(0, t + len); o.connect(l); l.connect(g); g.connect(this.world); o.start(t); o.stop(t + len + 0.02); },

  event(e, G) {
    if (!this.on) return; const me = G.me; switch (e.t) {
      case 'hit': if (e.p === me) { if (e.how === 'missile') { this.play('boom3', 1, { rate: 1.15 }); this.play('hit1', 1); } else if (this.soon('hit', 0.045)) this.play('hit' + (1 + Math.floor(Math.random() * 3)), 0.85, { vary: 0.25 }); } else if (e.by === me && e.how === 'gun' && this.soon('tick', 0.04)) this.play('tick', 0.42, { vary: 0.1 }); break;
      // metal giving way: a crack, a long low groan, and air rushing in (the wind loop below)
      case 'tear': if (e.quiet) break; if (e.p === me) { this.play('hit1', 1.1, { rate: 0.55 }); this.play('hit3', 1, { rate: 0.36, wait: 0.05 }); this.play('hit2', 0.7, { rate: 0.3, wait: 0.22 }); this.play('boom2', 0.55, { rate: 1.5 }); } else this.bang(e.p.pos, 0.55); break;
      case 'launch': if (e.p === me) this.play('launch', 0.95); else this.play('launch', 0.8, { at: e.m.pos, ref: 90 }); break;
      case 'flares': { const mine = e.p === me; for (let i = 0; i < 6; i++) this.play('flare', mine ? 0.5 : 0.6, { wait: i * 0.11, vary: 0.3, ...(mine ? {} : { at: e.p.pos, ref: 50 }) }); break; }
      case 'boom': this.bang(e.pos, 0.8 * (e.size || 1)); break; case 'crash': case 'burst': this.bang(e.pos, 1.1); break;
      case 'kill': this.bang(e.pos, 1.5); if (e.by === me) { this.play('tick', 0.6, { rate: 0.5 }); this.play('tick', 0.5, { rate: 0.75, wait: 0.07 }); } break;
      case 'splash': if (e.water && e.pos.distanceToSquared(camera.position) < 9e4 && this.soon('spl', 0.07)) this.play('splash', 0.35, { at: e.pos, rate: 1.4 }); break; case 'reload': if (e.p === me) this.play('click', 1.1, { rate: 0.6 }); break;
    }
  },
  bang(p, size) { const d = p.distanceTo(camera.position); if (d < 900) this.play('boom' + (1 + Math.floor(Math.random() * 3)), Math.min(1.5, size), { at: p, ref: 170, rate: clamp(1.12 - size * 0.16, 0.8, 1.2), fall: 0.8, far: 700 }); if (d > 260) this.play('boomfar', 0.9 * Math.min(1.2, size), { at: p, ref: 420, fall: 0.85, far: 5000 }); },

  // ---- every frame ----
  frame(G, dt) {
    const c = this.ctx; if (!this.on || !c) return; const t = c.currentTime, me = G.me, w = G.world, fight = G.state === 'fight' && !!me && !!w; if (fight && !this.own) this.build(); const set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
    // behind the menu: a flight line some way off, and now and then a voice on the radio
    const home = G.state === 'menu' || G.state === 'boot'; if (this.playing) set(this.gS.gain, home ? 0.75 : 0, 0.6); if (home && this.playing && !document.hidden) { this.chatT = (this.chatT === undefined ? 5 : this.chatT) - dt; if (this.chatT <= 0) { this.chatT = 26 + Math.random() * 22; this.chat = this.play('chat', 0.16, { bus: this.mus, vary: 0 }); } } else if (this.chat) { try { this.chat.stop(); } catch (e) {} this.chat = null; this.chatT = 8; }
    if (!this.own) return; const O = this.own, live = fight && me.alive && !G.spectating, cock = live && Cam.view === 2, G_ = live ? me.gs : 0, pw = live ? me.pow : 0, ab = live ? me.abk : 0, v = live ? clamp(me.V / 330, 0, 1.5) : 0, air = live ? clamp(airAt(me.pos.y), 0.25, 1) : 1;
    set(O.body.frequency, cock ? 520 : 7000 + 6000 * ab, 0.15); set(O.g.cabin.gain, cock ? 0.34 + 0.22 * pw : 0, 0.12); set(O.n.cabin.playbackRate, 0.86 + 0.16 * pw + 0.06 * ab, 0.3); set(O.f.cabin.frequency, 5000, 0.1); set(O.g.jet.gain, live ? (0.42 + 0.40 * pw) * (cock ? 0.8 : 1) : 0, 0.12); set(O.n.jet.playbackRate, 0.80 + 0.28 * pw + 0.08 * ab, 0.15); set(O.f.jet.frequency, 1500 + 7500 * pw * pw, 0.12); set(O.g.burner.gain, live ? ab * 0.80 : 0, 0.10); set(O.n.burner.playbackRate, 0.88 + 0.16 * ab, 0.2); set(O.f.burner.frequency, 1500 + 7500 * ab, 0.12); set(O.g.whine.gain, live ? (0.10 + 0.10 * pw) * (cock ? 1.1 : 1) : 0, 0.15); set(O.n.whine.playbackRate, 0.78 + 0.34 * pw + 0.05 * ab, 0.3);
    set(O.g.wind.gain, live ? (0.07 + 0.42 * v * v + 0.040 * Math.max(0, G_ - 2) + (me.buf || 0) * 0.5 + me.brk * 0.22 + (me.dmg.any ? (1 - me.dmg.lift) * 0.55 * v : 0)) * (0.45 + 0.55 * air) * (cock ? 0.75 : 0.6) : G.spectating ? 0.06 : 0, 0.10); set(O.n.wind.playbackRate, 0.75 + 0.45 * v + 0.02 * G_, 0.15); set(O.f.wind.frequency, 1300 + 5200 * v + 260 * G_, 0.12);
    // the nearest other jets
    if (w) {
      const L = []; for (const q of w.planes) { if (q === me && live || !q.alive || q.gone) continue; const d = q.pos.distanceTo(camera.position); if (d < 2600) L.push([d, q]); } L.sort((a, b) => a[0] - b[0]); const near = L.slice(0, this.jets.length); for (const j of this.jets) if (j.of && !near.some(n => n[1] === j.of)) j.of = null;
      for (const [d, q] of near) { let j = this.jets.find(j => j.of === q); if (!j) { j = this.jets.find(j => !j.of); if (!j) continue; j.of = q; j.g.gain.setValueAtTime(0, t); } _a.copy(q.pos).sub(camera.position).multiplyScalar(1 / Math.max(1, d)); const vr = clamp(q.vel.dot(_a) - (live ? me.vel.dot(_a) : 0), -300, 300); const loud = (0.35 + 0.65 * q.pow + 0.5 * q.abk) * Math.min(1, 55 / Math.max(20, d)) ** 0.95; set(j.g.gain, loud * 0.85, 0.06); set(j.n.playbackRate, clamp(340 / (340 + vr), 0.55, 1.9) * (0.86 + 0.14 * q.abk), 0.05); set(j.f.frequency, 700 + 9000 * Math.exp(-d / 330) * (0.6 + 0.4 * q.abk), 0.08); if (j.p.pan) set(j.p.pan, clamp(this.panOf(q.pos), -0.8, 0.8), 0.05); }
      for (const j of this.jets) if (!j.of) set(j.g.gain, 0, 0.1);
      // one about to come past: a real flyby, its loudest moment when it is closest (and the sound has got here)
      if (fight) for (const [d, q] of L) { if (d > 900 || t < (q.flyT || 0)) continue; _a.copy(q.pos).sub(camera.position); _b.copy(q.vel); if (live) _b.sub(me.vel); const v2 = _b.lengthSq(); if (v2 < 14400) continue; const k = -_a.dot(_b) / v2; if (k < 0.12 || k > 1.3) continue; const miss = _a.addScaledVector(_b, k).length(); if (miss > 190) continue; q.flyT = t + 7; this.flyby(k + miss / 340, clamp(85 / Math.max(45, miss), 0.4, 1.25) * (0.75 + 0.35 * q.abk), Math.sqrt(v2), this.panOf(q.pos)); break; }
      // cannons: your own up close, the nearest others from where they are
      const F = w.planes.filter(q => q.gunOn && q.alive && !q.gone && (q === me || q.pos.distanceTo(camera.position) < 1800)).sort((a, b) => (a === me ? -1 : a.pos.distanceTo(camera.position)) - (b === me ? -1 : b.pos.distanceTo(camera.position))).slice(0, 4);
      for (const q of F) { let u = this.guns.get(q); const d = q === me ? 0 : q.pos.distanceTo(camera.position); if (!u) { const k = { vulcan: ['gun1', 1], sting: ['gun1', 0.72], revolver: ['gun2', 1], twin: ['gun2', 0.9], coil: ['coil', 1] }[q.jet.gun], g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); f.type = 'lowpass'; g.gain.value = 0; f.connect(p); p.connect(g); g.connect(this.world); u = { g, f, p, n: this.loop(k[0], f, k[1]), coil: k[0] === 'coil' }; this.guns.set(q, u); } const vol = q === me ? 1 : 0.95 * Math.min(1, 70 / Math.max(25, d)) ** 0.9; set(u.g.gain, vol, 0.006); set(u.f.frequency, q === me ? (cock ? 2600 : 14000) : 500 + 9000 * Math.exp(-d / 420), 0.02); if (u.p.pan && q !== me) set(u.p.pan, this.panOf(q.pos), 0.05); u.vol = vol; }
      for (const [q, u] of this.guns) if (!F.includes(q)) { u.g.gain.cancelScheduledValues(t); u.g.gain.setTargetAtTime(0, t, 0.008); u.n.stop(t + 0.1); this.guns.delete(q); if (!u.coil && u.vol > 0.03) this.play('gunend', u.vol * 0.7, q === me ? { lp: cock ? 1800 : 0 } : { at: q.pos, ref: 70, late: false }); }
      // a missile that goes past
      if (live) for (const m of w.missiles) { const d = m.pos.distanceTo(me.pos); if (m.own !== me && m.pd !== undefined && d > m.pd && m.pd < 160 && !m.heard) { m.heard = true; this.play('pass', 0.9 * clamp(70 / m.pd, 0.3, 1), { vary: 0.1 }); } m.pd = d; }
    }
    // the seeker and the warnings
    const T = this.tone, k = live && me.tgt && me.msl > 0 ? me.lockT : 0; set(T.g.gain, k > 0.02 ? (me.locked ? 0.055 : 0.018 + 0.03 * k) : 0, 0.03); set(T.o.frequency, me && me.locked ? 940 : 290 + 330 * k, 0.03); set(T.mg.gain, me && me.locked ? 0.06 : 0.5, 0.03); set(T.am.gain, me && me.locked ? 0.9 : 0.5, 0.03); set(T.f.frequency, me && me.locked ? 2300 : 1300, 0.03);
    if (live) { const mw = G.warn; if (mw > 0) { this.wt = (this.wt || 0) - dt; if (this.wt <= 0) { this.wt = clamp(mw / 3000, 0.095, 0.5); this.play('rwr', 0.34, { vary: 0 }); } } else { this.wt = 0; let eyes = false; for (const q of w.planes) if (q.locked && q.tgt === me && q.alive) eyes = true; this.st = (this.st || 0) - dt; if (eyes && this.st <= 0) { this.st = 1.1; this.beep(760, 0.07, 0.05); this.beep(760, 0.07, 0.05, 0.12); } } }
  },
  flyby(at, vol, speed, pan) {
    const i = 1 + Math.floor(Math.random() * 4), n = 'fly' + i, b = this.buf[n]; if (!b) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), rate = clamp(speed / 330, 0.95, 1.5), lead = SOUNDS[n].peak / rate, t = c.currentTime; s.buffer = b; s.playbackRate.value = rate;
    s.connect(p); p.connect(g); g.connect(this.world); if (p.pan) { p.pan.setValueAtTime(pan, t); p.pan.linearRampToValueAtTime(-pan * 0.8, t + at + 1.2); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.max(0.05, at)); if (at > lead) s.start(t + at - lead); else s.start(t, (lead - at) * rate);
  },
  duckFor(s) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.62, t, 0.05); g.setTargetAtTime(1, t + s, 0.18); }
};
