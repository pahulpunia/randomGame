/* Clouds with real insides: a map says where they are and how tall (Clouds.lay), 3D noise gives them their lumps, and the shader walks along
   every line of sight adding up light. Drawn small, smoothed over time, then laid over the scene by gfx.js. The same map answers
   "can these two see each other" for the fight (Clouds.between), so you can lose a missile in one. */
'use strict';
const SKIES = {
  few: { n: 'Clear', base: 2300, top: 3900, count: 60, big: 0.6, tall: 0.95, cut: 0.2, dark: 0.62 },
  puffs: { n: 'Scattered', base: 1700, top: 4300, count: 120, big: 0.95, tall: 1.15, cut: 0.2, dark: 0.7 },
  towers: { n: 'Towering', base: 1500, top: 6600, count: 74, big: 1.5, tall: 1.9, cut: 0.2, dark: 0.75 },
  sea: { n: 'Sea of cloud', s: 'Sea', base: 760, top: 1720, sea: 0.60, cut: 0.42, dark: 0.7 },
  deck: { n: 'Overcast', base: 2900, top: 4700, sea: 0.74, cut: 0.34, dark: 0.72 }
};
const Clouds = {
  K: 1024, cov: null, out: null, sky: null, keep: 0, SIG: 0.017,
  lay(kind, seed) {
    const S = SKIES[kind], K = this.K, m = K - 1, r = rng(seed * 57 + 3), R = new Float32Array(K * K), H = new Float32Array(K * K); this.sky = S; const px = LAND.S / K, span = S.top - S.base;
    if (S.sea) {
      const a = tileNoise(K, seed + 60, 5, 6), b = tileNoise(K, seed + 61, 3, 3), c = tileNoise(K, seed + 62, 9, 4);
      for (let i = 0; i < K * K; i++) { R[i] = clamp((a[i] * 0.65 + b[i] * 0.35 - 0.5) * 3.4 + S.sea, 0, 1); H[i] = clamp(0.30 + (c[i] - 0.42) * 2.2, 0.06, 1) * ss(S.cut - 0.04, S.cut + 0.3, R[i]); }
    } else for (let k = 0; k < S.count; k++) {
      // one cloud: a pile of overlapping domes on a flat base, the biggest near the middle
      const cx = r() * K, cy = r() * K, size = (380 + 1500 * Math.pow(r(), 1.7)) * S.big, n = 6 + Math.floor(size / 130 * (0.6 + r() * 0.8)), lean = r() * TAU, squash = 0.42 + r() * 0.5, tall = (0.62 + r() * 0.5) * S.tall;
      for (let j = 0; j < n; j++) { const an = r() * TAU, k1 = Math.sqrt(r()), di = k1 * size, ux = Math.cos(an) * di, uy = Math.sin(an) * di * squash, bx = cx + (ux * Math.cos(lean) - uy * Math.sin(lean)) / px, by = cy + (ux * Math.sin(lean) + uy * Math.cos(lean)) / px, rm = (size * (0.52 - 0.30 * k1) + 150) * (0.7 + r() * 0.6), rr = rm / px, hh = Math.min(1, rm * tall * (1.25 - 0.6 * k1) / span), q = Math.ceil(rr), X = Math.floor(bx), Y = Math.floor(by), gx = bx - X, gy = by - Y;
        for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) { const d = ((x - gx) ** 2 + (y - gy) ** 2) / (rr * rr); if (d >= 1) continue; const f = Math.sqrt(1 - d), i = (Y + y & m) * K + (X + x & m); R[i] = Math.max(R[i], Math.min(1, 0.3 + f)); H[i] = Math.max(H[i], hh * Math.pow(f, 0.85)); } }
    }
    // smooth tops, so that steep sides don't show the map's pixels
    { const T = new Float32Array(K * K), W = [0.0625, 0.25, 0.375, 0.25, 0.0625]; for (let n = 0; n < 2; n++) { for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { let v = 0; for (let k = -2; k < 3; k++) v += H[y * K + (x + k & m)] * W[k + 2]; T[y * K + x] = v; } for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { let v = 0; for (let k = -2; k < 3; k++) v += T[(y + k & m) * K + x] * W[k + 2]; H[y * K + x] = v; } } }
    // how far it is to the nearest cloud, so that empty sky can be crossed in one stride
    const D = this.dist(R, S.cut * 0.9, K), px8 = new Uint8Array(K * K * 4); for (let i = 0; i < K * K; i++) { px8[i * 4] = clamp(R[i], 0, 1) * 255; px8[i * 4 + 1] = clamp(H[i], 0, 1) * 255; px8[i * 4 + 2] = clamp(D[i] * px / 8000, 0, 1) * 255; px8[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(px8, K, K, THREE.RGBAFormat); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true }); if (U.uCov.value) U.uCov.value.dispose(); U.uCov.value = t; this.cov = px8; U.uCl.value.set(S.base, S.top, S.cut, S.dark); this.keep = 0;
  },
  dist(R, cut, K) {   // distance to the nearest covered pixel (two sweeps each way, wrapping round)
    const D = new Float32Array(K * K), m = K - 1; for (let i = 0; i < K * K; i++) D[i] = R[i] > cut ? 0 : 1e6; const q = 1.4142;
    for (let p = 0; p < 2; p++) { for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const i = y * K + x, u = (y - 1 & m) * K; D[i] = Math.min(D[i], D[y * K + (x - 1 & m)] + 1, D[u + x] + 1, D[u + (x - 1 & m)] + q, D[u + (x + 1 & m)] + q); } for (let y = K - 1; y >= 0; y--) for (let x = K - 1; x >= 0; x--) { const i = y * K + x, u = (y + 1 & m) * K; D[i] = Math.min(D[i], D[y * K + (x + 1 & m)] + 1, D[u + x] + 1, D[u + (x - 1 & m)] + q, D[u + (x + 1 & m)] + q); } } return D;
  },
  noise() {
    // lumpy noise: points scattered in cells, bright near a point. Two sizes of box
    const make = (N, cells, seed) => {
      const r = rng(seed), G = cells.map(c => { const a = new Float32Array(c * c * c * 3); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }), P = [4, 8, 16].filter(p => p <= N / 4).map(p => { const a = new Float32Array(p * p * p); for (let i = 0; i < a.length; i++) a[i] = r(); return [p, a]; }), out = new Uint8Array(N * N * N * 4), s3 = t => t * t * (3 - 2 * t);
      for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
        const w = [0, 0, 0]; cells.forEach((c, k) => { const u = x / N * c, v = y / N * c, t = z / N * c, i = Math.floor(u), j = Math.floor(v), l = Math.floor(t); let b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) for (let n = -1; n < 2; n++) { const a = (((l + q + c) % c * c + (j + p + c) % c) * c + (i + n + c) % c) * 3, dx = i + n + G[k][a] - u, dy = j + p + G[k][a + 1] - v, dz = l + q + G[k][a + 2] - t, d = dx * dx + dy * dy + dz * dz; if (d < b) b = d; } w[k] = Math.max(0, 1 - Math.sqrt(b)); });
        let pn = 0, am = 0.55; for (const [p, a] of P) { const u = x / N * p, v = y / N * p, t = z / N * p, i = Math.floor(u), j = Math.floor(v), l = Math.floor(t), fu = s3(u - i), fv = s3(v - j), fw = s3(t - l), g = (A, B, C) => a[((C % p) * p + B % p) * p + A % p]; pn += am * lerp(lerp(lerp(g(i, j, l), g(i + 1, j, l), fu), lerp(g(i, j + 1, l), g(i + 1, j + 1, l), fu), fv), lerp(lerp(g(i, j, l + 1), g(i + 1, j, l + 1), fu), lerp(g(i, j + 1, l + 1), g(i + 1, j + 1, l + 1), fu), fv), fw); am *= 0.5; }
        const wf = w[0] * 0.625 + w[1] * 0.25 + w[2] * 0.125; out[o] = clamp((pn * 0.62 + wf * 0.62 - 0.12) * 255, 0, 255); out[o + 1] = clamp((w[1] * 0.6 + w[2] * 0.4) * 1.25 * 255 - 10, 0, 255); out[o + 2] = w[2] * 255; out[o + 3] = pn * 255;
      }
      const t = new THREE.Data3DTexture(out, N, N, N); Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true, unpackAlignment: 1 }); return t;
    }; return [make(48, [3, 7, 14], 5), make(32, [4, 8, 15], 6)];
  },
  init() {
    const [a, b] = this.noise(); this.uM = Object.assign({ tDepth: { value: null }, tN: { value: a }, tE: { value: b }, uInv: { value: new THREE.Matrix4() }, uNF: UC.uNF, uJit: { value: 0 }, uStep: { value: new THREE.Vector4() }, uSig: { value: this.SIG }, uFlashes: { value: 0 } }, U);
    this.mats = {}; this.uR = { tCur: { value: null }, tCurD: { value: null }, tHis: { value: null }, tHisD: { value: null }, uPrev: { value: new THREE.Matrix4() }, uInv: this.uM.uInv, uCam: U.uCam, uKeep: { value: 0 } };
    this.mRes = fsMat(`precision highp float; in vec2 vUv; layout(location = 0) out vec4 o; layout(location = 1) out vec4 oD; uniform sampler2D tCur, tCurD, tHis, tHisD; uniform mat4 uPrev, uInv; uniform vec3 uCam; uniform float uKeep;
      void main() { vec4 c = texture(tCur, vUv), d = texture(tCurD, vUv); oD = d; o = c; if (uKeep <= 0.) return; vec4 p = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 dir = normalize(p.xyz / p.w - uCam); vec4 q = uPrev * vec4(uCam + dir * d.r, 1.); vec2 u = q.xy / q.w * .5 + .5; if (q.w <= 0. || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return;
        // where a near thing was a moment ago (or is now) the old picture is no use
        float od = texture(tHisD, u).g; if (abs(od - d.g) > .3 * min(od, d.g)) return; vec4 a = c, b = c; ivec2 s = textureSize(tCur, 0), k = ivec2(gl_FragCoord.xy); for (int i = 0; i < 9; i++) { ivec2 n = clamp(k + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), s - 1); if (abs(texelFetch(tCurD, n, 0).g - d.g) > .3 * d.g) continue; vec4 e = texelFetch(tCur, n, 0); a = min(a, e); b = max(b, e); } vec4 w = (b - a) * .35 + .01; o = mix(c, clamp(texture(tHis, u), a - w, b + w), uKeep * mix(.55, 1., smoothstep(60., 900., d.r))); }`, this.uR);
  },
  setQuality(Q) { if (!this.uM) this.init(); this.q = Q; this.mat = this.mats[Q.light] || (this.mats[Q.light] = fsMat(MARCH.replace(/LIGHTS/g, Q.light), this.uM)); this.uM.uStep.value.set(Q.steps, Q.steps < 40 ? 80 : 42, Q.steps < 40 ? 0.05 : 1.9 / Q.steps, 0); for (const k of ['cur', 'a', 'b']) if (this[k]) { this[k].dispose(); this[k] = null; } this.w = 0; },
  resize(w, h) {
    const k = this.q.cloud, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (this.w === W && this.h === H && this.cur) return; this.w = W; this.h = H; this.keep = 0;
    const T = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, count: 2 }; for (const n of ['cur', 'a', 'b']) { if (this[n]) this[n].setSize(W, H); else { this[n] = new THREE.WebGLRenderTarget(W, H, T); const [c, d] = this[n].textures; c.minFilter = c.magFilter = THREE.LinearFilter; d.minFilter = d.magFilter = THREE.NearestFilter; d.type = THREE.FloatType; d.type = THREE.HalfFloatType; } } this.out = this.a;
  },
  draw(main) {
    const u = this.uM; _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.tDepth.value = main.depthTexture; u.uInv.value.copy(_vp).invert(); u.uJit.value = (u.uJit.value + 0.61803) % 1; fsDraw(this.mat, this.cur);
    const to = this.out === this.a ? this.b : this.a, R = this.uR; R.tCur.value = this.cur.textures[0]; R.tCurD.value = this.cur.textures[1]; R.tHis.value = this.out.textures[0]; R.tHisD.value = this.out.textures[1]; R.uKeep.value = this.keep; fsDraw(this.mRes, to); R.uPrev.value.copy(_vp); this.out = to; this.keep = 0.86;
  },
  // ---- the same clouds for the fight ----
  at(x, y, z) {
    const S = this.sky, c = this.cov; if (!c || y < S.base || y > S.top) return 0; const K = this.K, m = K - 1, i = ((Math.floor((z / LAND.S + 0.5 + U.uWind.value.y) * K) & m) * K + (Math.floor((x / LAND.S + 0.5 + U.uWind.value.x) * K) & m)) * 4, hz = y - S.base, h = c[i + 1] / 255 * (S.top - S.base); if (c[i] / 255 < S.cut || hz > h) return 0;
    return clamp((Math.min(1, (h - hz) / (230 + 0.22 * h)) - 1.5 * ss(110, 0, hz) - 0.12) * 2.4, 0, 1);
  },
  between(a, b) {   // 0 clear .. 1 hidden
    const S = this.sky; if (!S || Math.max(a.y, b.y) < S.base || Math.min(a.y, b.y) > S.top) return 0; const n = 9, d = a.distanceTo(b) / n; let sum = 0; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; sum += Clouds.at(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k)); } return 1 - Math.exp(-sum * d * 0.0075);
  }
};
const _vp = new THREE.Matrix4();
const MARCH = `
  precision highp float; precision highp sampler3D; in vec2 vUv; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oD; uniform sampler2D tDepth; uniform sampler3D tN, tE; uniform mat4 uInv; uniform vec2 uNF; uniform float uJit, uSig; uniform vec4 uStep; ${AIR_GLSL}
  // how far inside a cloud this is (in lumps of a few hundred metres): under its dome, above its flat bottom
  float shape(vec3 p, vec4 c) { float z = p.y - uCl.x, h = c.g * (uCl.y - uCl.x); if (z < 0. || c.r < uCl.z || z > h + 260.) return -1.; return min(1., (h - z) / (230. + .22 * h)) - 1.5 * (1. - smoothstep(0., 110., z)); }
  float dens(vec3 p, vec4 c, bool fine) { float s = shape(p, c); if (s <= -.62) return 0.; vec3 w = vec3(uTime * 4., -uTime * 1.5, 0.); float n = textureLod(tN, (p + w) / 2900., 0.).r * .5 + textureLod(tN, (p + w) / 1030., 0.).g * .5, d = s * .95 + (n - .54) * 1.7 * smoothstep(-.75, .15, s); if (d <= 0.) return 0.; if (fine) { float e = textureLod(tE, (p + w * 2.) / 310., 0.).r; d -= (1. - e) * .42 * (1. - smoothstep(.05, .8, d)); } return clamp(d * 2.6, 0., 1.); }
  float hg(float c, float g) { return (1. - g * g) / (12.566 * pow(1. + g * g - 2. * g * c, 1.5)); }
  void main() {
    vec4 q = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 dir = normalize(q.xyz / q.w - uCam), fw = normalize((uInv * vec4(0., 0., 1., 1.)).xyz / (uInv * vec4(0., 0., 1., 1.)).w - uCam); float z = texture(tDepth, vUv).r, vz = uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)), scene = z >= 1. ? 1e6 : vz / max(.05, dot(dir, fw));
    float a = (uCl.x - uCam.y) / dir.y, b = (uCl.y - uCam.y) / dir.y, t = max(0., min(a, b)), end = min(max(a, b), min(scene, 52000.)); if (abs(dir.y) < 1e-4) { t = uCam.y > uCl.x && uCam.y < uCl.y ? 0. : 1e6; end = min(scene, 52000.); }
    oC = vec4(0.); oD = vec4(min(max(t, 0.) + 9000., 3e4), min(vz, 6e4), 0., 0.); if (t >= end) return;
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uJit), T = 1., cs = dot(dir, uSunDir), far = 0., fw2 = 0., hz = length(dir.xz); vec3 L = vec3(0.); t += jit * max(uStep.y, t * uStep.z);
    float p1 = hg(cs, .74) * .72 + hg(cs, -.22) * .28, p2 = hg(cs, .38) * .8 + hg(cs, -.1) * .2, p3 = .0796; int N = int(uStep.x);
    for (int i = 0; i < N; i++) {
      if (t > end) break; vec3 p = uCam + dir * t; vec4 c = textureLod(uCov, p.xz / MAPSIZE + .5 + uWind, 0.); float ds = max(uStep.y, t * uStep.z);
      if (c.r < uCl.z) { t += max(ds, c.b * 8000. * .92 / max(hz, .05)); continue; }
      // bend the map a little, differently at every height, so that a steep side breaks up into lumps instead of folds
      vec3 g = textureLod(tN, p / 760., 0.).rag - vec3(.5, .5, .4); vec4 cw = textureLod(uCov, (p.xz + (g.xy * 300. + g.zz * vec2(120., -120.))) / MAPSIZE + .5 + uWind, 0.); if (cw.r >= uCl.z) c = cw;
      float d = dens(p, c, t < 9000.); if (d <= .004) { t += ds; continue; }
      // towards the sun: how much cloud is in the way
      float od = 0., s = 0., st = 46.; for (int k = 0; k < LIGHTS; k++) { s += st; vec3 l = p + uSunDir * s; vec4 e = textureLod(uCov, l.xz / MAPSIZE + .5 + uWind, 0.); od += (LIGHTS < 4 ? clamp(shape(l, e) * 1.6 , 0., 1.) : dens(l, e, false)) * st; st *= LIGHTS < 4 ? 2.6 : 1.9; } od *= uSig;
      // light that has bounced once, a few times, many times
      float sun = p1 * exp(-od) + p2 * .55 * exp(-od * .42) + p3 * .62 * exp(-od * .13); sun *= mix(1., 1. - exp(-d * 9.), .35);
      float hh = clamp((p.y - uCl.x) / (uCl.y - uCl.x) / max(c.g, .05), 0., 1.); vec3 S = uSunE * 3.1416 * sun * 1.95 + (uAmb * mix(.34, 1., hh) + uAmbLow * .3 * (1. - hh)) * mix(1., .72, d); float e = exp(-uSig * d * ds); far += t * T * (1. - e); fw2 += T * (1. - e); L += T * (1. - e) * S; T *= e; if (T < .02) { T = 0.; break; } t += ds;
    }
    float al = 1. - T; if (al < .002) return; far /= max(fw2, 1e-4); vec3 rel = dir * far, k = airT(rel); L = L * k + hazeAt(rel) * (1. - k) * al; float out1 = 1. - smoothstep(36000., 50000., far); oC = vec4(L, al) * out1; oD.r = far;
  }`;
