/* Weather: each day gets its own, from the island's seed. Fog hides what is coming, showers and rain fill catchers and put
   out open fires, storms do both with a swell, thunder and a bolder sea. King tides always bring a storm. */
'use strict';
const Weather = {
  storm: 0, rain: 0, fog: 0, mist: 0, wind: 0.2, flash: 0, boltT: 8, flashes: [], force: null,
  // storm, rain, fog and wind for each kind of weather
  KIND: { clear: [0, 0, 0, 0.2], fog: [0, 0, 1, 0.08], shower: [0.42, 0.55, 0.06, 0.32], rain: [0.6, 0.78, 0.12, 0.45], storm: [1, 1, 0.05, 1], murk: [0.12, 0, 0.72, 0.12] },
  // what the day holds: [kind, from, to] in hours (5 to 29); where two overlap the first one counts. Fog comes in the morning
  // (day 2 always has some) or, some evenings, rolls in with the tide and stays the night ("murk"). Most days have a shower too
  plan(day) {
    if (this.days && this.days.seed === G.seed && this.days.day === day) return this.days.list; const r = rng(G.seed * 131 + day * 7919), k = r(), a = r(), b = r(), c = r(), list = [], add = (kind, from, long) => list.push([kind, from, from + long]);
    if (kingTide(day)) add('storm', 17.5, 10.5); else if (day < 2) add('shower', 12 + a * 1.4, 3.4); else if (day === 2) { add('fog', 5, 4.5 + a * 2); add('shower', 19.5 + b * 2, 4); } else if (k < 0.16) add('fog', 5, 5.5 + a * 4); else if (k < 0.32) add('murk', 17.2 + a * 2, 12); else if (k < 0.56) add('rain', 7 + a * 11, 7 + b * 6); else if (k < 0.68) add('storm', 13 + a * 5, 11);
    if (day > 2 && b < 0.42) add('shower', 6 + c * 18, 3 + a * 2.4); this.days = { seed: G.seed, day, list }; return list;
  },
  now() { const h = hourOf(G.time), f = this.force; if (f) return h >= f.from && h <= f.to ? f.kind : 'clear'; const p = this.plan(G.day).find(q => h >= q[1] && h <= q[2]); return p ? p[0] : 'clear'; },
  // thin mist over the wet sand and the water, every dawn and dusk, more of it some days than others
  mistAt(t) { const h = hourOf(t), d = dayOf(t), k = 0.45 + 0.55 * rng(G.seed * 17 + d * 331)(); return Math.max(ss(10, 6.4, h), ss(17.6, 20.5, h) * 0.75) * k; },
  step(dt) {
    const to = this.KIND[this.now()], e = dt / 14, mv = (a, b) => a + clamp(b - a, -e, e); this.storm = mv(this.storm, to[0]); this.rain = mv(this.rain, to[1]); this.fog = mv(this.fog, to[2]); this.wind = mv(this.wind, to[3]); this.mist = mv(this.mist, this.mistAt(G.time) * (1 - this.storm * 0.8)); SWELL.value = 0.09 + this.storm * 0.5 + this.rain * 0.06;
    if (this.storm > 0.6 && (this.boltT -= dt) <= 0) { this.boltT = 5 + Math.random() * 15; this.strike(0.35 + Math.random() * 0.65); } this.glow(dt);
  },
  // lightning: a couple of quick flickers, then thunder after a pause that depends on how near it was
  strike(near = 1, loud = 1) { this.flashes.push({ t: 0, k: 0.45 + near * 0.55 }); if (loud) Snd.thunder(near, loud); },
  glow(dt) { let f = 0; for (let i = this.flashes.length - 1; i >= 0; i--) { const q = this.flashes[i]; q.t += dt; const t = q.t; f = Math.max(f, q.k * (t < 0.07 ? 1 : t < 0.13 ? 0.15 : t < 0.2 ? 0.9 : Math.exp(-(t - 0.2) * 7))); if (t > 0.9) this.flashes.splice(i, 1); } this.flash = f * calm(); },
  jump() { [this.storm, this.rain, this.fog, this.wind] = this.KIND[this.now()]; this.mist = this.mistAt(G.time) * (1 - this.storm * 0.8); SWELL.value = 0.09 + this.storm * 0.5 + this.rain * 0.06; skyU.uRainy.value = this.rain; this.flash = 0; this.flashes.length = 0; },
  clear() { this.storm = this.rain = this.fog = this.mist = this.flash = 0; this.wind = 0.2; this.flashes.length = 0; SWELL.value = 0.09; }
};
