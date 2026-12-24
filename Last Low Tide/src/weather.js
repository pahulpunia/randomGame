/* Weather: each day gets its own, from the island's seed. Fog hides what is coming, rain fills catchers and puts out open
   fires, storms do both with a swell, thunder and a bolder sea. King tides always bring a storm. */
'use strict';
const Weather = {
  storm: 0, rain: 0, fog: 0, wind: 0.2, flash: 0, boltT: 8, flashes: [], force: null,
  // what the day holds: { kind, from, to } in hours (5 to 29)
  plan(day) { if (kingTide(day)) return { kind: 'storm', from: 17.5, to: 28 }; if (day < 2) return { kind: 'clear', from: 0, to: 0 }; const r = rng(G.seed * 131 + day * 7919), k = r(), a = r(); if (k < 0.42) return { kind: 'clear', from: 0, to: 0 }; if (k < 0.62) return { kind: 'fog', from: 5, to: 10.5 + a * 4 }; if (k < 0.86) return { kind: 'rain', from: 7 + a * 12, to: 13 + a * 14 }; return { kind: 'storm', from: 13 + a * 5, to: 25 + a * 3 }; },
  now() { const p = this.force || this.plan(G.day), h = hourOf(G.time), on = h >= p.from && h <= p.to; return on ? p.kind : 'clear'; },
  step(dt) {
    const k = this.now(), to = { clear: [0, 0, 0, 0.2], fog: [0, 0, 1, 0.08], rain: [0.45, 0.6, 0.12, 0.45], storm: [1, 1, 0.05, 1] }[k], e = dt / 14, mv = (a, b) => a + clamp(b - a, -e, e); this.storm = mv(this.storm, to[0]); this.rain = mv(this.rain, to[1]); this.fog = mv(this.fog, to[2]); this.wind = mv(this.wind, to[3]); SWELL.value = 0.09 + this.storm * 0.5 + this.rain * 0.06;
    if (this.storm > 0.6 && (this.boltT -= dt) <= 0) { this.boltT = 5 + Math.random() * 15; this.strike(0.35 + Math.random() * 0.65); } this.glow(dt);
  },
  // lightning: a couple of quick flickers, then thunder after a pause that depends on how near it was
  strike(near = 1) { this.flashes.push({ t: 0, k: 0.45 + near * 0.55 }); Snd.play('thunder', near); },
  glow(dt) { let f = 0; for (let i = this.flashes.length - 1; i >= 0; i--) { const q = this.flashes[i]; q.t += dt; const t = q.t; f = Math.max(f, q.k * (t < 0.07 ? 1 : t < 0.13 ? 0.15 : t < 0.2 ? 0.9 : Math.exp(-(t - 0.2) * 7))); if (t > 0.9) this.flashes.splice(i, 1); } this.flash = f; },
  jump() { const k = this.now(), to = { clear: [0, 0, 0, 0.2], fog: [0, 0, 1, 0.08], rain: [0.45, 0.6, 0.12, 0.45], storm: [1, 1, 0.05, 1] }[k];[this.storm, this.rain, this.fog, this.wind] = to; SWELL.value = 0.09 + this.storm * 0.5 + this.rain * 0.06; this.flash = 0; this.flashes.length = 0; },
  clear() { this.storm = this.rain = this.fog = this.flash = 0; this.wind = 0.2; this.flashes.length = 0; SWELL.value = 0.09; }
};
