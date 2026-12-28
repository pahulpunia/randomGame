/* The air: sunlight scattered by a planet-sized atmosphere, worked out once for each time of day and kept in a small picture (the sky for
   every direction). Everything else takes its light, haze and reflections from it, so the whole view agrees with itself. */
'use strict';
const TIMES = {
  dawn: { n: 'Dawn', el: 9, az: 118, haze: 1.5 }, morning: { n: 'Morning', el: 27, az: 105, haze: 0.9 }, noon: { n: 'Midday', el: 52, az: 150, haze: 0.75 },
  dusk: { n: 'Sunset', el: 6.5, az: 262, haze: 1.9 }, storm: { n: 'Overcast', el: 34, az: 210, haze: 2.2 }
};
const sunFor = t => { const T = TIMES[t], e = T.el * DEG, a = T.az * DEG; return v3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
const Air = (() => {
  const RG0 = 6.36e6, RT = 6.42e6, BR = [5.802e-6, 13.558e-6, 33.1e-6], BO = [0.65e-6, 1.881e-6, 0.085e-6], E0 = 22;
  const depth = [0, 0, 0];
  // how much air (three colours) lies between height h and space, looking up at angle whose cosine is mu
  function throughAir(h, mu, haze, out) {
    const r = RG0 + h, b = r * mu, disc = b * b - r * r + RT * RT, t = -b + Math.sqrt(Math.max(0, disc)), n = 10; let dr = 0, dm = 0, dz = 0; const g = b * b - r * r + RG0 * RG0; if (mu < 0 && g > 0) { out[0] = out[1] = out[2] = 1e3; return; }
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, s = t * u * u, ds = t * 2 * u / n, hh = Math.sqrt(r * r + s * s + 2 * r * s * mu) - RG0; dr += Math.exp(-hh / 8200) * ds; dm += Math.exp(-hh / 1300) * ds; dz += Math.max(0, 1 - Math.abs(hh - 25000) / 15000) * ds; }
    for (let k = 0; k < 3; k++) out[k] = BR[k] * dr + 4.8e-6 * haze * dm + BO[k] * dz;
  }
  // light arriving along dir (cosines: up, and towards the sun)
  function radiance(h0, mu, cosSun, sunUp, haze, out) {
    const r = RG0 + h0, b = r * mu, g = b * b - r * r + RG0 * RG0; let t = -b + Math.sqrt(Math.max(0, b * b - r * r + RT * RT)), hit = false; if (mu < 0 && g > 0) { t = -b - Math.sqrt(g); hit = true; }
    const n = 22, pr = 3 / (16 * Math.PI) * (1 + cosSun * cosSun), gg = 0.78, pm = 3 / (8 * Math.PI) * (1 - gg * gg) * (1 + cosSun * cosSun) / ((2 + gg * gg) * Math.pow(1 + gg * gg - 2 * gg * cosSun, 1.5)), od = [0, 0, 0]; out[0] = out[1] = out[2] = 0;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, s = t * u * u, ds = t * 2 * u / n, R = Math.sqrt(r * r + s * s + 2 * r * s * mu), h = Math.max(0, R - RG0), rr = Math.exp(-h / 8200) * ds, rm = Math.exp(-h / 1300) * ds, oz = Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
      // the sun is as good as infinitely far away: its height angle changes a little along the way
      const m2 = clamp((r * sunUp + s * cosSun) / R, -1, 1); throughAir(h, m2, haze, depth);
      for (let k = 0; k < 3; k++) { const e = BR[k] * rr + 4.8e-6 * haze * rm + BO[k] * oz, T = Math.exp(-(od[k] + e * 0.5)), a = Math.exp(-depth[k]), soft = 0.085 * Math.exp(-Math.min(depth[k], 40) * 0.3); out[k] += T * (BR[k] * rr * (pr * a + soft) + 4.4e-6 * haze * rm * (pm * a + soft)); od[k] += e; }
    }
    // below the horizon: far land and sea, hazy
    if (hit) for (let k = 0; k < 3; k++) { throughAir(0, Math.max(0.02, sunUp), haze, depth); out[k] += Math.exp(-od[k]) * 0.035 * Math.max(0.05, sunUp) * Math.exp(-depth[k]); }
    for (let k = 0; k < 3; k++) out[k] *= E0;
  }
  const W = 128, H = 128, elOf = v => { const s = v * 2 - 1; return Math.sign(s) * s * s * Math.PI / 2; };
  function build(sun, haze, h0 = 2200) {
    const f = new Float32Array(W * H * 4), c = [0, 0, 0], ce = Math.sqrt(1 - sun.y * sun.y);
    for (let y = 0; y < H; y++) { const e = elOf((y + 0.5) / H), mu = Math.sin(e), cs = Math.cos(e); for (let x = 0; x < W; x++) { const ph = (x + 0.5) / W * Math.PI; radiance(h0, mu, mu * sun.y + cs * ce * Math.cos(ph), sun.y, haze, c); const i = (y * W + x) * 4; f[i] = c[0]; f[i + 1] = c[1]; f[i + 2] = c[2]; f[i + 3] = 1; } }
    // the sun's own light, and the light of the whole sky from above, on a level surface
    const d = [0, 0, 0]; throughAir(1500, sun.y, haze, d); const sunE = d.map(v => E0 / Math.PI * Math.exp(-v)), up = [0, 0, 0]; let w = 0;
    for (let y = H / 2; y < H; y++) { const e = elOf((y + 0.5) / H), de = Math.abs(elOf((y + 1) / H) - elOf(y / H)), k = Math.sin(e) * Math.cos(e) * de; w += k * W; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; for (let j = 0; j < 3; j++) up[j] += f[i + j] * k; } } for (let j = 0; j < 3; j++) up[j] /= w;
    const hz = [0, 0, 0]; for (let x = 0; x < W; x++) { const i = ((H / 2 + 3) * W + x) * 4; for (let j = 0; j < 3; j++) hz[j] += f[i + j] / W; }
    return { data: f, W, H, sunE, up, hz };
  }
  // the colour of the sky in a direction, from the picture (for things worked out here and not on the graphics card)
  function look(S, dir, sun, out) { const e = Math.asin(clamp(dir.y, -1, 1)), s = Math.sign(e) * Math.sqrt(Math.abs(e) / (Math.PI / 2)), y = clamp(Math.floor((s * 0.5 + 0.5) * H), 0, H - 1), l = Math.hypot(dir.x, dir.z) * Math.hypot(sun.x, sun.z) || 1, ph = Math.acos(clamp((dir.x * sun.x + dir.z * sun.z) / l, -1, 1)), x = clamp(Math.floor(ph / Math.PI * W), 0, W - 1), i = (y * W + x) * 4; out[0] = S.data[i]; out[1] = S.data[i + 1]; out[2] = S.data[i + 2]; return out; }
  return { build, look, radiance };
})();
