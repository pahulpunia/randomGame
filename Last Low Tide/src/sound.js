/* Sound. Everything you hear is a real recording, cut, layered and packed into sfx/*.mp3 by tools/make-sounds.py (who made
   them: CREDITS.md); sound-map.js says where each clip sits. Sounds out in the world have a place: they come from
   their side, get duller and echo more with distance. Behind them run the loops (sea, wind, rain...) and the music, which
   the game plays itself on strings, piano and wine glasses. */
'use strict';
// each clip: how loud, how much its pitch varies from one time to the next, how much echo
const MIX = {
  chop: [0.72, 0.05, 0.10], timber: [0.75, 0.04, 0.2], thud: [0.9, 0.06, 0.25], mine: [0.66, 0.06, 0.14], rockfall: [0.7, 0.05, 0.2], metal: [0.42, 0.06, 0.2], bash: [0.8, 0.08, 0.2], swing: [0.2, 0.1, 0.02], flesh: [0.6, 0.08, 0.05], hurt: [0.8, 0.06, 0.03], ouch: [0.85, 0.03, 0.03], pain: [1.05, 0.03, 0.05], dying: [0.95, 0.02, 0.12],
  bag: [0.32, 0.05, 0], draw: [0.24, 0.06, 0.02], lid: [0.4, 0.05, 0.06], rivet: [0.5, 0.04, 0.1], clang: [0.7, 0.06, 0.25], rip: [0.5, 0.05, 0.02], pickup: [0.3, 0.08, 0], cloth: [0.16, 0.06, 0], craft: [0.36, 0.04, 0.02], build: [0.55, 0.05, 0.12], eat: [0.3, 0.05, 0], drink: [0.3, 0.05, 0], splash: [0.6, 0.06, 0.12], swim: [0.2, 0.1, 0.03],
  sand: [0.13, 0.08, 0], mud: [0.16, 0.1, 0], grass: [0.14, 0.1, 0], plank: [0.2, 0.07, 0.03], stone: [0.12, 0.07, 0.03], steel: [0.16, 0.07, 0.1], wade: [0.22, 0.1, 0.02], thunk: [0.4, 0.08, 0.04], deny: [0.24, 0.02, 0],
  bow: [0.42, 0.06, 0.05], ignite: [0.5, 0.05, 0.05], douse: [0.45, 0.05, 0.05], creak: [0.24, 0.1, 0.1], gate: [0.7, 0.03, 0.4], crash: [1.0, 0.06, 0.3], break: [0.6, 0.06, 0.05], page: [0.4, 0.05, 0], glass: [0.7, 0.05, 0.2], click: [0.3, 0.04, 0.05],
  flare: [0.4, 0.05, 0.1], boom: [1.1, 0.06, 0.35], heart: [0.6, 0.01, 0], breath: [0.22, 0.05, 0], gasp: [0.4, 0.04, 0.02],
  growl: [0.85, 0.08, 0.18], snarl: [0.95, 0.07, 0.15], rattle: [0.55, 0.08, 0.2], wader: [0.9, 0.06, 0.5], die: [0.8, 0.07, 0.25], squeal: [0.5, 0.1, 0.12], roar: [1.35, 0.04, 0.5], chitter: [0.42, 0.12, 0.1], drifter: [0.6, 0.06, 0.5], spit: [0.55, 0.1, 0.12], snap: [0.85, 0.07, 0.1], stomp: [1.15, 0.06, 0.25],
  horn: [0.5, 0, 0.7], bell: [0.65, 0, 0.6], thunder: [1.7, 0.06, 0.25], rumble: [1.1, 0.08, 0.3], wave: [0.3, 0.08, 0.05], gull: [0.12, 0.05, 0.4], ram: [1.5, 0.02, 0.3], knock: [1.1, 0.06, 0.3], groan: [0.8, 0.05, 0.35], moan: [0.9, 0.05, 0.6], sting: [0.6, 0, 0.3], drown: [0.55, 0, 0.1]
};
// the loops: how loud each is when it is wanted in full
const LAYERS = { sea: 0.52, wind: 0.38, gale: 0.42, rain: 0.50, roof: 0.56, fire: 0.60, night: 0.09, under: 0.7, drone: 0.16, engine: 0.40, radio: 0.12 };
const Snd = {
  ctx: null, out: null, music: null, muffle: null, echo: null, buf: {}, off: {}, amb: {}, live: [], last: {}, seen: {}, t: { wave: 2, gull: 9, far: 30, heart: 0, breath: 0 },
  // decoded as soon as the page is up, before the first click, so that nothing comes late
  load() {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O || this.asked) return Promise.resolve(); this.asked = true; const oc = new O(1, 1, 44100);
    const bytes = u => fetch(u).then(r => r.arrayBuffer()).catch(() => { const s = atob(u.slice(u.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; });
    // the tick at the start of each file shows how much silence the decoder put in front
    return Promise.all(['hits', 'beasts', 'loops', 'music'].map(k => bytes(asset('sfx/' + k + '.mp3')).then(a => new Promise((ok, no) => { const p = oc.decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); })).then(b => { const d = b.getChannelData(0), n = Math.floor(b.sampleRate * 0.24); let at = 0; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[at])) at = i; this.off[k] = d[at] ? at / b.sampleRate - 0.1001 : 0; this.buf[k] = b; }).catch(() => {})));
  },
  start(given) {
    if (this.ctx && !given) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C && !given) return; try { this.ctx = given || new C(); } catch (e) { return; } this.load();
    const c = this.ctx, mf = this.muffle = c.createBiquadFilter(), k = c.createDynamicsCompressor(); this.amb = {}; this.live = []; this.out = this.vol(settings.muted ? 0 : settings.volume); mf.type = 'lowpass'; mf.frequency.value = 20000; k.threshold.value = -16; k.knee.value = 14; k.ratio.value = 4; k.attack.value = 0.004; k.release.value = 0.22; this.out.connect(mf); mf.connect(k); k.connect(c.destination);
    // echo: a couple of seconds of noise that dies away and gets duller, which is what open country gives back
    const n = Math.floor(c.sampleRate * 2.8), ir = c.createBuffer(2, n, c.sampleRate); for (let q = 0; q < 2; q++) { const d = ir.getChannelData(q); let l = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; l += (Math.random() * 2 - 1 - l) * (0.5 * Math.exp(-t * 1.3) + 0.05); d[i] = t < 0.014 ? 0 : l * Math.exp(-t * 2.3); } } this.echo = c.createConvolver(); this.echo.buffer = ir; this.echo.connect(this.out);
    this.music = this.vol(settings.music); const send = this.vol(0.55); this.music.connect(this.out); this.music.connect(send); send.connect(this.echo);
  },
  vol(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; },
  setVolume(v) { settings.volume = v; if (this.out) this.out.gain.value = settings.muted ? 0 : v; }, setMusic(v) { settings.music = v; if (this.music) this.music.gain.value = v; },
  // plays a clip. v: 1 is its normal loudness. o: rate, at (seconds from now), and for a sound out in the world x, z, y and far (0 near to 1 as far as it can be heard)
  play(name, v = 1, o = {}) {
    if (!this.ctx || G.muteSfx) return null; if (CUES[name]) return CUES[name](v); const m = CLIPS[name], b = m && this.buf[m[0]]; if (!b) return null; const c = this.ctx, now = c.currentTime + (o.at || 0); if (!o.at && now - (this.seen[name] || -9) < 0.04) return null; this.seen[name] = now;
    const [vol, vary, wet] = MIX[name] || [0.5, 0.05, 0.1], n = m.length - 1; let i = Math.floor(Math.random() * n); if (n > 1 && i === this.last[name]) i = (i + 1) % n; this.last[name] = i; const [s, d] = m[1 + i], src = c.createBufferSource(), g = this.vol(vol * v); src.buffer = b; src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * vary); src.connect(g);
    let end = g; const far = o.far || 0; if (o.x !== undefined) { const f = c.createBiquadFilter(), p = c.createPanner(), q = { p, x: o.x, y: o.y === undefined ? G.sea + 1 : o.y, z: o.z }; f.type = 'lowpass'; f.frequency.value = lerp(17000, 1100, Math.pow(far, 0.6)); p.panningModel = COARSE ? 'equalpower' : 'HRTF'; p.rolloffFactor = 0; g.connect(f); f.connect(p); end = p; this.place(q); this.live.push(q); src.onended = () => { const k = this.live.indexOf(q); if (k >= 0) this.live.splice(k, 1); }; }
    end.connect(this.out); const w = wet + far * 0.35; if (w > 0.005) { const e = this.vol(w); g.connect(e); e.connect(this.echo); } src.start(Math.max(0, now), s + this.off[m[0]], d); return { src, g };
  },
  // where a sound is from where you stand and look (it moves as you turn)
  place(q) { const c = camera.position, v = _snd.set(q.x - c.x, q.y - c.y, q.z - c.z).applyQuaternion(_sndq.copy(camera.quaternion).invert()), l = v.length(), k = l > 3 ? 3 / l : 1; if (l < 0.6) v.set(0, 0, -1); if (q.p.positionX) { q.p.positionX.value = v.x * k; q.p.positionY.value = v.y * k; q.p.positionZ.value = v.z * k; } else q.p.setPosition(v.x * k, v.y * k, v.z * k); },
  // thunder: near means a crack at once, far means a rumble after a while
  thunder(near = 1, v = 1) { this.play(near > 0.55 ? 'thunder' : 'rumble', (0.45 + near * 0.6) * v, { at: 0.05 + (1 - near) * 2.2 }); },
  // ---- instruments ----
  // the sample nearest to a note, and how fast to play it
  tone(kind, f) { let b = null, bd = 9; for (const t of TONES[kind]) { const d = Math.abs(Math.log2(f / t[0])); if (d < bd) { bd = d; b = t; } } return [b, f / b[0]]; },
  // a chord that swells and fades. voices: which instrument takes the low and which the high notes
  pad(freqs, len = 6, v = 0.05, voices = ['low', 'high']) {
    if (!this.ctx || G.muteSfx || !this.buf.music) return; const c = this.ctx, n = c.currentTime; for (const f of freqs) { const kind = f < 262 ? voices[0] : voices[1], [t, rate] = this.tone(kind, f), s = c.createBufferSource(), g = c.createGain(), o = this.off.music, k = v * 1.15 * (kind === 'glass' ? 0.55 : kind === 'high' ? 0.62 : 1); s.buffer = this.buf.music; s.loop = true; s.loopStart = t[1] + o; s.loopEnd = t[1] + t[2] + o; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 0.003);
      g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(k, n + len * 0.36); g.gain.setValueAtTime(k, n + len * 0.55); g.gain.linearRampToValueAtTime(0.0001, n + len); s.connect(g); g.connect(this.music); s.start(n, t[1] + o + Math.random() * t[2]); s.stop(n + len + 0.05); }
  },
  note(f, v = 0.05, at = 0, len = 3.2, kind = 'piano') {
    if (!this.ctx || G.muteSfx || !this.buf.music) return; const c = this.ctx, n = c.currentTime + at, [t, rate] = this.tone(kind, f), s = c.createBufferSource(), g = c.createGain(), o = this.off.music; s.buffer = this.buf.music; s.playbackRate.value = rate; s.connect(g); g.connect(this.music);
    if (kind === 'piano') { g.gain.value = v * 5; s.start(n, t[1] + o, t[2]); } else { s.loop = true; s.loopStart = t[1] + o; s.loopEnd = t[1] + t[2] + o; g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v * 3, n + len * 0.4); g.gain.linearRampToValueAtTime(0.0001, n + len); s.start(n, t[1] + o); s.stop(n + len + 0.05); }
  },
  // ---- the background ----
  // sets a loop's loudness (0 to 1 or so); each runs twice, out of step, one left and one right
  layer(name, v, rate = 1, soft = 0.35) {
    let a = this.amb[name]; const c = this.ctx; if (!a) { if (v < 0.004 || !this.buf.loops) return; const [s, d] = LOOPS[name], o = this.off.loops, one = /engine|radio/.test(name); a = this.amb[name] = { g: this.vol(0), s: [] }; a.g.connect(this.out); for (const side of one ? [0] : [-0.75, 0.75]) { const q = c.createBufferSource(); q.buffer = this.buf.loops; q.loop = true; q.loopStart = s + o; q.loopEnd = s + d + o; let e = q; if (side && c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = side; q.connect(e); } e.connect(a.g); q.start(0, s + o + d * (side > 0 ? 0.47 : 0.02)); a.s.push(q); } }
    a.g.gain.setTargetAtTime(v * LAYERS[name], c.currentTime, soft); if (rate !== a.rate) { a.rate = rate; for (const q of a.s) q.playbackRate.setTargetAtTime(rate, c.currentTime, 0.12); }
  },
  // everything that depends on where you are and what the sky is doing; called for every picture
  world(dt, under) {
    if (!this.ctx) return; for (const q of this.live) this.place(q); const c = camera.position, w = Weather, st = w.storm, n = skyNow.night, play = G.state === 'play', cine = G.state === 'intro' ? Intro.mix || {} : null, hush = G.state === 'paused' ? 0.25 : 1, roof = play && P.roofed, r = Math.hypot(c.x, c.z), near = clamp(1 - Math.abs(c.y - G.sea) / 26, 0.15, 1), k = hush * (under ? 0.2 : roof ? 0.6 : 1), [, fd] = play ? Build.nearFire(P.x, P.z, P.y) : [0, 99], T = this.t;
    const L = { sea: (0.5 + st * 0.5) * near * k, wind: (clamp(0.12 + r / 700 + c.y / 90, 0.1, 0.5) + w.wind * 0.6) * (1 - st * 0.6) * k * (0.8 + 0.25 * Math.sin(G.clock * 0.31) * Math.sin(G.clock * 0.13)), gale: st * k * (0.85 + 0.2 * Math.sin(G.clock * 0.5)), rain: under ? 0 : w.rain * (roof ? 0.3 : 0.9) * hush, roof: roof ? w.rain * 0.9 * hush : 0, fire: under ? 0 : (fd < 11 ? Math.pow(1 - fd / 11, 1.6) : 0) * 0.9 * hush + (play && P.torch ? 0.12 * hush : 0), night: under ? 0 : n * (1 - w.rain) * (1 - st) * clamp(1.4 - r / 60, 0, 1) * hush, under: under ? hush : 0, drone: play ? Math.max(n > 0.5 ? 0.5 : 0, w.fog * 0.35) * hush : 0, engine: 0, radio: 0 };
    if (cine) Object.assign(L, cine); for (const i in LAYERS) this.layer(i, L[i], i === 'engine' && cine && cine.pitch || 1, cine ? 0.15 : 0.35); this.muffle.frequency.setTargetAtTime(under ? 520 : 20000, c2(this), under ? 0.05 : 0.12);
    if (under || cine || hush < 1) return;
    // now and then: a wave running up the beach, gulls by day, and at night something far out
    if ((T.wave -= dt) < 0) { T.wave = 3.5 + Math.random() * 5; const a = Math.atan2(c.z, c.x) + (Math.random() - 0.5) * 1.6; if (near > 0.5) this.play('wave', near * (0.6 + Math.random() * 0.5), { x: c.x + Math.cos(a) * 14, z: c.z + Math.sin(a) * 14, y: G.sea, far: 0.1 }); }
    if ((T.gull -= dt) < 0) { T.gull = 14 + Math.random() * 30; if (n < 0.2 && st < 0.4 && w.rain < 0.4) { const a = Math.random() * TAU; this.play('gull', 0.6 + Math.random() * 0.6, { x: c.x + Math.cos(a) * 40, y: c.y + 16, z: c.z + Math.sin(a) * 40, far: 0.35 }); } }
    if (!play) return; if ((T.far -= dt) < 0) { T.far = 38 + Math.random() * 60; if (n > 0.6 || w.fog > 0.6) { const a = Math.random() * TAU; this.play(Math.random() < 0.55 ? 'moan' : 'wader', 0.26, { x: c.x + Math.cos(a) * 90, z: c.z + Math.sin(a) * 90, far: 0.9, rate: 0.85 }); } }
    // your own body
    if (P.dead) return; if (P.hp < 32 && !(P.down > 0) && (T.heart -= dt) < 0) { T.heart = lerp(0.85, 1.25, P.hp / 32); this.play('heart', lerp(1, 0.35, P.hp / 32)); } if (P.tired && (T.breath -= dt) < 0) { T.breath = 1.7; this.play('breath', 1); }
  }
};
const _snd = new THREE.Vector3(), _sndq = new THREE.Quaternion(), c2 = s => s.ctx.currentTime;
// little tunes rather than clips
const CUES = {
  part() { [587.3, 740, 880, 1174.7].forEach((f, i) => Snd.note(f, 0.1, i * 0.14)); Snd.pad([146.8, 220, 293.7, 440], 6.5, 0.13); return null; },
  over() { Snd.pad([73.4, 110, 174.6], 7, 0.2, ['trem', 'high']); [293.7, 261.6, 220].forEach((f, i) => Snd.note(f, 0.1, 0.4 + i * 0.9)); Snd.play('sting', 0.8); return null; }
};
// sparse music: a chord now and then, a few notes over it. Warm by day, uneasy at night, and the strings shiver while something hunts you
const Music = {
  t: 3, i: 0, d: 0,
  day: [[146.8, 220, 293.7, 370], [130.8, 196, 293.7, 329.6], [98, 196, 246.9, 293.7], [110, 164.8, 277.2, 329.6]], night: [[73.4, 110, 233.1, 349.2], [69.3, 103.8, 293.7, 311.1], [65.4, 98, 233.1, 311.1], [73.4, 87.3, 261.6, 277.2]], tones: { day: [587.3, 659.3, 740, 880, 440, 493.9], night: [587.3, 622.3, 698.5, 932.3] },
  step(dt, mood, hunted) {
    if (!Snd.ctx || !Snd.buf.music) return; if (hunted && (this.d -= dt) < 0) { this.d = 2.6; Snd.pad([73.4, 77.8, 146.8], 4.2, 0.085, ['trem', 'trem']); } if ((this.t -= dt) > 0) return; const n = mood === 'night', c = this[mood][this.i++ % 4]; Snd.pad(c, n ? 12 : 10, n ? 0.08 : 0.095, n ? ['low', 'glass'] : ['low', 'high']);
    const k = 1 + Math.floor(Math.random() * (n ? 2 : 4)), s = this.tones[mood]; let at = 1.2 + Math.random() * 2; for (let i = 0; i < k; i++) { const f = s[Math.floor(Math.random() * s.length)]; if (n) Snd.note(f, 0.018, at, 4.5, 'glass'); else Snd.note(f, 0.042, at); at += 0.52 * (1 + Math.floor(Math.random() * 3)); } this.t = (n ? 11 : 13) + Math.random() * 12;
  }
};
// what is under your feet
function footstep(v = 1) {
  const g = heightAt(P.x, P.z), deep = G.sea - P.y, on = Col.on; if (deep > 0.1) return Snd.play('wade', v * clamp(0.6 + deep, 0.6, 1.4));
  if (P.y - g > 0.1 && on) { const o = on.owner; return Snd.play(o ? STEELY.test(o.kind) ? 'steel' : 'plank' : on.r ? 'stone' : /plane|freighter|rig|sub/.test(on.of || '') ? 'steel' : on.of === 'chapel' ? 'stone' : 'plank', v); }
  return Snd.play(deep > 0.01 || P.y < Math.min(U.uWet.value, 1) - 1 ? 'mud' : g > 2.9 ? 'grass' : 'sand', v);
}
document.addEventListener('visibilitychange', () => { if (Snd.ctx && Snd.out && !Net.on) Snd.out.gain.setTargetAtTime(document.hidden ? 0 : settings.volume, Snd.ctx.currentTime, 0.15); });
