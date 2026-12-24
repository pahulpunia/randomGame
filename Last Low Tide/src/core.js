/* Last Low Tide, core: random numbers and noise, difficulty levels, the clock and the tide, saved settings, sound and
   music, and the low-poly geometry builder (Geo) every model is made with. Loaded first; the files share one scope. */
'use strict';
const ID = 'last-low-tide';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, ss = (a, b, v) => smooth((v - a) / (b - a));
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const COARSE = matchMedia('(pointer: coarse)').matches;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let noiseSeed = 1;
function hash2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(noiseSeed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); }
function fbm(x, y, n = 4) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { s += noise(x, y) * a; t += a; a /= 2; x = x * 2.03 + 17; y = y * 2.03 + 31; } return s / t; }

// ---- settings and saved game ----
const store = { get(k, d) { try { const v = localStorage.getItem(ID + ':' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(ID + ':' + k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(ID + ':' + k); } catch (e) {} } };
const settings = Object.assign({ sens: 1, volume: 0.8, music: 0.7, quality: COARSE ? 'low' : 'high', skin: 1 }, store.get('settings', {}));

// ---- how hard it is. Multipliers: damage to you, creature health, how many come, hunger and thirst, how far fire keeps
// them off, what crates hold. keep: the share of materials you still have after dying. once: dying ends the game.
const DIFFS = {
  steady: { n: 'Steady', d: 'Fewer creatures, softer hits, slower hunger. For exploring.', dmg: 0.6, hp: 0.8, count: 0.65, need: 0.75, fear: 1.35, loot: 1.3, keep: 0.5 },
  rough: { n: 'Rough', d: 'How it is meant to be played. The first night will hurt.', dmg: 1, hp: 1, count: 1, need: 1, fear: 1, loot: 1, keep: 0 },
  grim: { n: 'Merciless', d: 'One life. They hit harder, come in numbers, and fire barely slows them.', dmg: 1.18, hp: 1.1, count: 1.15, need: 1.15, fear: 0.8, loot: 0.8, keep: 0, once: true }
};
const DIFF = () => DIFFS[G.diff] || DIFFS.rough;

// ---- the clock and the tide ----
// time is in hours since midnight before day 1. A day runs 5:00 to 5:00, so the night belongs to the day before it.
const HOUR = 25;                                        // real seconds in one game hour (a day is 10 minutes)
const LOW = [0, -5.9, -6.7, -7.7, -8.8, -10, -11.3, -12.6, -13.7, -14.7, -15.3];   // sea level at low tide, by day: further out every day
const lowOf = d => LOW[clamp(d, 1, 10)], kingTide = d => d > 0 && d % 4 === 0;       // every fourth night is a king tide
const peakOf = d => d < 1 ? 0.6 : 1.5 + (Math.min(d, 12) - 1) * 0.55 + Math.max(0, d - 12) * 0.4 + (kingTide(d) ? 1.4 : 0);   // and higher every night, for ever
const dayOf = t => Math.floor((t - 5) / 24) + 1, hourOf = t => ((t - 5) % 24 + 24) % 24 + 5;   // hourOf: 5..29
function tideAt(t) {
  const d = Math.max(1, dayOf(t)), h = hourOf(t);
  if (h < 8) return lerp(peakOf(d - 1), lowOf(d), smooth((h - 5) / 3));
  if (h < 17) return lowOf(d);
  if (h < 20.5) return lerp(lowOf(d), peakOf(d), smooth((h - 17) / 3.5));
  return peakOf(d);
}
const isNight = t => hourOf(t) > 19.6;
const clockText = t => { const h = hourOf(t) % 24, m = Math.floor((h % 1) * 6) * 10; return `${Math.floor(h)}:${String(m).padStart(2, '0')}`; };

// ---- the game object: everything that changes ----
const G = { state: 'title', seed: 7, diff: 'rough', time: 5.6, sea: 0.6, day: 1, clock: 0, sites: [], parts: {}, fitted: {}, plans: {}, beacon: { lit: false, hp: 0, oil: 0, nights: 0, dark: 0 }, deaths: 0, stats: { kills: 0, gathered: 0 }, taken: {}, endless: false, crew: 1, guests: {}, slot: 'save' };

// ---- sound: a small synth, no audio files ----
const Snd = {
  ctx: null, out: null, noise: null, amb: null, music: null, muffle: null,
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { this.ctx = new C(); } catch (e) { return; }
    const c = this.ctx; this.out = c.createGain(); this.out.gain.value = settings.volume; const comp = c.createDynamicsCompressor(), mf = this.muffle = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 20000; this.out.connect(mf); mf.connect(comp); comp.connect(c.destination);
    const mu = this.music = c.createGain(), dl = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(); mu.gain.value = settings.music; dl.delayTime.value = 0.46; fb.gain.value = 0.42; lp.type = 'lowpass'; lp.frequency.value = 1500; mu.connect(lp); lp.connect(this.out); lp.connect(dl); dl.connect(fb); fb.connect(dl); fb.connect(this.out);
    const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = l * 0.6 + w * 0.4; d[i] = l * 1.4; } this.noise = b;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.out); s.start(0, Math.random() * 2); return { g: g.gain, f: fl.frequency }; };
    const o1 = c.createOscillator(), o2 = c.createOscillator(), dg = c.createGain(); o1.type = o2.type = 'triangle'; o1.frequency.value = 55; o2.frequency.value = 58.3; dg.gain.value = 0; o1.connect(dg); o2.connect(dg); dg.connect(this.out); o1.start(); o2.start();
    this.amb = { sea: loop('lowpass', 420, 0.4), wind: loop('bandpass', 700, 1.2), fire: loop('highpass', 1800, 0.5), rain: loop('highpass', 2600, 0.3), storm: loop('lowpass', 130, 0.6), drone: dg.gain };
  },
  setVolume(v) { settings.volume = v; if (this.out) this.out.gain.value = v; }, setMusic(v) { settings.music = v; if (this.music) this.music.gain.value = v; },
  // a soft chord that swells and fades, and a single bell-like note: the music is made of these
  pad(freqs, len = 6, v = 0.05) { if (!this.ctx || G.muteSfx) return; const c = this.ctx, n = c.currentTime; for (const f of freqs) for (const [d, type] of [[0.997, 'triangle'], [1.003, 'sine']]) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f * d; g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v / freqs.length * 1.6, n + len * 0.38); g.gain.linearRampToValueAtTime(0.0001, n + len); o.connect(g); g.connect(this.music); o.start(n); o.stop(n + len + 0.05); } },
  note(f, v = 0.05, at = 0, len = 2.2) { if (!this.ctx || G.muteSfx) return; const c = this.ctx, n = c.currentTime + at; for (const [m, k] of [[1, 1], [2.01, 0.28]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v * k, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, n + len / m); o.connect(g); g.connect(this.music); o.start(n); o.stop(n + len + 0.05); } },
  tone(f0, f1, t, type = 'sine', v = 0.2, at = 0) { if (!this.ctx || G.muteSfx) return; const c = this.ctx, n = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t); g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, n + t); o.connect(g); g.connect(this.out); o.start(n); o.stop(n + t + 0.03); },
  hiss(f0, f1, t, v = 0.3, type = 'bandpass', q = 1, at = 0) { if (!this.ctx || G.muteSfx) return; const c = this.ctx, n = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, n); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.0001, n + t); s.connect(fl); fl.connect(g); g.connect(this.out); s.start(n, Math.random() * 2); s.stop(n + t + 0.02); },
  play(name, v = 1) {
    const r = 0.92 + Math.random() * 0.16;
    switch (name) {
      case 'chop': this.hiss(900 * r, 200, 0.12, 0.6 * v); this.tone(190 * r, 80, 0.12, 'triangle', 0.35 * v); break;
      case 'mine': this.tone(1900 * r, 1500, 0.09, 'square', 0.06 * v); this.hiss(3000 * r, 900, 0.09, 0.4 * v); break;
      case 'metal': this.tone(720 * r, 660, 0.3, 'triangle', 0.14 * v); this.tone(1130 * r, 1090, 0.22, 'sine', 0.1 * v); break;
      case 'swing': this.hiss(500 * r, 1500, 0.14, 0.16 * v); break;
      case 'flesh': this.hiss(420 * r, 120, 0.16, 0.7 * v, 'lowpass'); this.tone(140 * r, 60, 0.12, 'sine', 0.3 * v); break;
      case 'hurt': this.tone(210, 90, 0.25, 'sawtooth', 0.16); this.hiss(300, 100, 0.2, 0.5, 'lowpass'); break;
      case 'pickup': this.tone(420 * r, 640 * r, 0.09, 'triangle', 0.16 * v); break;
      case 'craft': this.tone(330, 330, 0.09, 'triangle', 0.2); this.tone(495, 495, 0.14, 'triangle', 0.2, 0.08); break;
      case 'build': this.tone(130 * r, 90, 0.13, 'triangle', 0.5); this.hiss(700, 200, 0.1, 0.4); this.tone(160 * r, 100, 0.12, 'triangle', 0.4, 0.13); break;
      case 'eat': for (let i = 0; i < 3; i++) this.hiss(1500 * r, 600, 0.06, 0.3, 'bandpass', 1, i * 0.13); break;
      case 'drink': for (let i = 0; i < 3; i++) this.tone(300 + i * 40, 520 + i * 40, 0.09, 'sine', 0.2, i * 0.15); break;
      case 'splash': this.hiss(1200, 300, 0.45, 0.6 * v, 'lowpass'); break;
      case 'step': this.hiss(360 * r, 160, 0.07, 0.14 * v, 'lowpass'); break;
      case 'wetstep': this.hiss(1100 * r, 420, 0.12, 0.13 * v); break;
      case 'deny': this.tone(170, 130, 0.14, 'square', 0.07); break;
      case 'part': [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.45, 'triangle', 0.16, i * 0.11)); break;
      case 'horn': this.tone(116, 113, 2.4, 'sawtooth', 0.12 * v); this.tone(174, 171, 2.4, 'triangle', 0.16 * v); break;
      case 'growl': this.tone(95 * r, 48, 0.8, 'sawtooth', 0.16 * v); this.hiss(240 * r, 110, 0.8, 0.35 * v, 'bandpass', 3); break;
      case 'wader': this.tone(70 * r, 128, 1.5, 'sine', 0.35 * v); this.tone(141 * r, 250, 1.5, 'triangle', 0.09 * v, 0.1); break;
      case 'die': this.tone(180 * r, 36, 0.7, 'sawtooth', 0.15 * v); this.hiss(700, 100, 0.6, 0.4 * v, 'lowpass'); break;
      case 'bow': this.tone(260, 130, 0.1, 'triangle', 0.3); this.hiss(1500, 700, 0.1, 0.2); break;
      case 'ignite': this.hiss(300, 1600, 0.5, 0.5); break;
      case 'douse': this.hiss(4000, 700, 0.9, 0.4, 'highpass'); break;
      case 'thunder': { const d = 0.05 + (1 - v) * 1.4; this.hiss(900, 60, 0.35, 0.9 * v, 'lowpass', 0.7, d); this.hiss(160, 40, 3.2, 1.6 * v, 'lowpass', 0.8, d + 0.08); this.hiss(90, 35, 4.2, 1.2 * v, 'lowpass', 0.8, d + 0.7); break; }
      case 'creak': { const f = 90 + Math.random() * 60; this.tone(f, f * 1.7, 0.7, 'sawtooth', 0.035 * v); this.tone(f * 2.02, f * 3.1, 0.6, 'triangle', 0.03 * v, 0.05); break; }
      case 'crash': this.hiss(2600, 200, 0.5, 1.1 * v); this.tone(120, 32, 0.9, 'triangle', 0.7 * v); this.hiss(300, 40, 1.4, 1.2 * v, 'lowpass'); for (let i = 0; i < 7; i++) this.tone(1800 + Math.random() * 2600, 1500, 0.2, 'sine', 0.05 * v, 0.03 + i * 0.05); break;
      case 'breath': this.hiss(500, 1700, 0.5, 0.35 * v, 'bandpass', 1.4); this.hiss(1200, 420, 0.8, 0.22 * v, 'bandpass', 1.2, 0.65); break;
      case 'bell': for (const [m, k, l] of [[1, 0.34, 5], [2.0, 0.2, 3.6], [2.76, 0.16, 2.6], [5.4, 0.08, 1.2]]) this.tone(196 * m, 195 * m, l, 'sine', k * v); break;
      case 'roar': this.tone(52, 34, 2.6, 'sawtooth', 0.3 * v); this.tone(77, 41, 2.4, 'square', 0.1 * v); this.hiss(200, 60, 2.6, 1.0 * v, 'bandpass', 1.5); break;
      case 'chitter': for (let i = 0; i < 5; i++) this.tone(900 * r + i * 60, 1500 * r, 0.035, 'square', 0.035 * v, i * 0.05); break;
      case 'drifter': this.tone(520 * r, 780 * r, 1.4, 'sine', 0.07 * v); this.tone(783 * r, 1040 * r, 1.2, 'sine', 0.045 * v, 0.2); break;
      case 'spit': this.tone(330 * r, 120, 0.25, 'sine', 0.22 * v); this.hiss(900, 300, 0.2, 0.35 * v); break;
      case 'snap': this.hiss(1400, 180, 0.16, 1.1 * v); this.tone(150, 50, 0.3, 'square', 0.22 * v); break;
      case 'stomp': this.tone(62, 28, 0.6, 'sine', 0.8 * v); this.hiss(180, 50, 0.6, 0.9 * v, 'lowpass'); break;
      case 'flare': this.hiss(5200, 3000, 1.6, 0.35 * v, 'highpass'); break;
      case 'boom': this.hiss(700, 60, 1.1, 1.3 * v, 'lowpass'); this.tone(90, 30, 0.7, 'triangle', 0.6 * v); break;
      case 'break': this.tone(420 * r, 110, 0.16, 'square', 0.12); this.hiss(2200, 500, 0.18, 0.5); break;
      case 'page': this.hiss(3200, 1800, 0.18, 0.22); this.note(659, 0.09, 0.05); this.note(988, 0.07, 0.2); break;
      case 'heart': this.tone(58, 40, 0.16, 'sine', 0.6 * v); this.tone(52, 36, 0.2, 'sine', 0.45 * v, 0.26); break;
      case 'over': [220, 196, 165, 110].forEach((f, i) => this.tone(f, f * 0.98, 0.9, 'triangle', 0.2, i * 0.35)); break;
    }
  },
  // loudness of every background layer, 0 to 1
  ambience(o) { if (!this.amb) return; const t = this.ctx.currentTime, a = this.amb, k = 0.25, w = Math.sin(G.clock * 0.55); a.sea.g.setTargetAtTime((o.sea || 0) * (0.75 + 0.35 * w), t, k); a.sea.f.setTargetAtTime(420 + 160 * w + (o.storm || 0) * 260, t, k); a.wind.g.setTargetAtTime((o.wind || 0) * (0.8 + 0.3 * Math.sin(G.clock * 0.9) * Math.sin(G.clock * 0.37)), t, k); a.wind.f.setTargetAtTime(620 + (o.storm || 0) * 260 + 190 * Math.sin(G.clock * 0.7), t, k); a.fire.g.setTargetAtTime((o.fire || 0) * (0.6 + Math.random() * 0.8), t, 0.05); a.rain.g.setTargetAtTime(o.rain || 0, t, k); a.storm.g.setTargetAtTime(o.storm || 0, t, k); a.drone.setTargetAtTime(o.drone || 0, t, 1); this.muffle.frequency.setTargetAtTime(o.under ? 420 : 20000, t, o.under ? 0.05 : 0.12); }
};
// sparse music: a chord now and then, a few notes over it. Warm by day, uneasy at night
const Music = {
  t: 4, i: 0,
  day: [[146.8, 220, 293.7, 370], [130.8, 196, 293.7, 329.6], [98, 196, 246.9, 293.7], [110, 164.8, 277.2, 329.6]], night: [[73.4, 110, 116.5, 174.6], [69.3, 103.8, 146.8, 155.6], [65.4, 98, 116.5, 155.6], [73.4, 87.3, 130.8, 138.6]], tones: { day: [587.3, 659.3, 740, 880, 987.8, 440], night: [293.7, 311.1, 440, 466.2, 220] },
  step(dt, mood) { if (!Snd.ctx || (this.t -= dt) > 0) return; const n = mood === 'night', c = this[mood][this.i++ % 4]; Snd.pad(c, n ? 11 : 9, n ? 0.075 : 0.085); const k = 1 + Math.floor(Math.random() * 3), s = this.tones[mood]; let at = 1.5 + Math.random() * 2; for (let i = 0; i < k; i++) { Snd.note(s[Math.floor(Math.random() * s.length)], n ? 0.022 : 0.035, at); at += 0.46 * (1 + Math.floor(Math.random() * 3)); } this.t = (n ? 10 : 13) + Math.random() * 12; }
};

// ---- Geo: collects coloured triangles and turns them into one flat-shaded geometry ----
const _col = new THREE.Color(), _v = [V(), V(), V(), V()];
class Geo {
  constructor(seed = 1) { this.p = []; this.c = []; this.m = new THREE.Matrix4(); this.r = rng(seed); this.jit = 0.07; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.m.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s, s)); return this; }
  tri(a, b, c, col) { const k = 1 + (this.r() - 0.5) * 2 * this.jit; _col.set(col); for (const v of [a, b, c]) { _v[0].copy(v).applyMatrix4(this.m); this.p.push(_v[0].x, _v[0].y, _v[0].z); this.c.push(_col.r * k, _col.g * k, _col.b * k); } return this; }
  quad(a, b, c, d, col) { const j = this.jit; this.tri(a, b, c, col); this.tri(a, c, d, col); this.jit = j; return this; }
  box(w, h, d, x, y, z, col, top) { const X = w / 2, Y = h / 2, Z = d / 2, q = (a, b, c, e, k) => this.quad(V(x + a[0] * X, y + a[1] * Y, z + a[2] * Z), V(x + b[0] * X, y + b[1] * Y, z + b[2] * Z), V(x + c[0] * X, y + c[1] * Y, z + c[2] * Z), V(x + e[0] * X, y + e[1] * Y, z + e[2] * Z), k || col);
    q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]); q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], top); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); return this; }
  // a tapered tube from a to b (arrays), radii r0 and r1, n sides, closed ends
  cyl(a, b, r0, r1, n, col, cap) { const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u); const P = (c, r, i) => { const t = i / n * TAU; return c.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); };
    for (let i = 0; i < n; i++) { const a0 = P(A, r0, i), a1 = P(A, r0, i + 1), b0 = P(B, r1, i), b1 = P(B, r1, i + 1); if (r1 > 0.001) this.quad(a0, a1, b1, b0, col); else this.tri(a0, a1, B, col); if (r1 > 0.001) this.tri(b0, b1, B, cap || col); if (r0 > 0.001) this.tri(a1, a0, A, cap || col); } return this; }
  // a lumpy ball, detail 0 or 1
  blob(x, y, z, rx, ry, rz, col, jit = 0.15, detail = 1) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map(), P = i => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 100)).join(); if (!seen.has(k)) seen.set(k, 1 + (this.r() - 0.5) * 2 * jit); const s = seen.get(k); return V(x + p.getX(i) * rx * s, y + p.getY(i) * ry * s, z + p.getZ(i) * rz * s); }; for (let i = 0; i < p.count; i += 3) this.tri(P(i), P(i + 1), P(i + 2), col); g.dispose(); return this; }
  // a flat blade or plate in the y-z plane: points [z, y, half thickness] round its outline, thickest `mid` in the middle at [z, y]
  plate(pts, mid, col, edge) { const n = pts.length, P = (q, s) => V(s * q[2], q[1], q[0]); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], thin = a[2] < 0.003 && b[2] < 0.003; for (const s of [1, -1]) { const t = [P(mid, s), P(a, s), P(b, s)]; if (s < 0) t.reverse(); this.tri(...t, thin && edge ? edge : col); } this.quad(P(a, 1), P(a, -1), P(b, -1), P(b, 1), thin && edge ? edge : col); } return this; }
  // a cord wound round an upright stick: n turns from y0 to y1
  wrap(y0, y1, r, w, n, col, x = 0, z = 0) { for (let i = 0; i < n; i++) { const y = lerp(y0, y1, n > 1 ? i / (n - 1) : 0.5), s = (i % 2 ? 1 : -1) * w * 0.35; this.cyl([x, y - w / 2 + s * 0.2, z], [x, y + w / 2 + s * 0.2, z], r * (0.96 + this.r() * 0.08), r * (0.96 + this.r() * 0.08), 8, col); } return this; }
  // a tube through a list of points [x, y, z, radius]
  path(pts, n, col, col2) { for (let i = 0; i < pts.length - 1; i++) this.cyl(pts[i].slice(0, 3), pts[i + 1].slice(0, 3), pts[i][3], pts[i + 1][3], n, col2 && i % 2 ? col2 : col); return this; }
  // a flat leaf that can be seen from both sides
  leaf(a, b, c, col) { this.tri(a, b, c, col); return this.tri(a, c, b, col); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
