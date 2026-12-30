/* Drawing a battlefield up close: shadows of everything on everything, photographs of real ground, blades of grass round the camera, houses, walls,
   rocks. The land under it is land3d.js, which takes the shared parts from here (FU, FIELD_GLSL, PHOTO_GLSL, SUN_GLSL), its trees are in woods3d.js. Its files are
   only fetched when somebody plays a ground battle. */
'use strict';
const later = p => (typeof window !== 'undefined' && window.ASSETS ? 'src/' : '') + p;
const _im = () => new THREE.Matrix4();
const FU = {
  uH: { value: null }, uN: { value: null }, uSnow: { value: 1000 }, // the map's heights and slopes (land3d.js fills them), and where snow begins
  uFH: { value: null }, uFL: { value: null }, uFM: { value: null }, uFN: { value: null }, uFP: { value: new THREE.Vector4(0, 0, 1, 0) }, uPhoto: { value: null },
  uShA: { value: null }, uShB: { value: null }, uShMA: { value: _im() }, uShMB: { value: _im() }, uShK: { value: new THREE.Vector4(0, 1 / 2048, 1 / 2048, 0) }, uClear: { value: 0 }, uUnder: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -1e4, 0, 1)) }, uUnderY: { value: Array.from({ length: 6 }, () => new THREE.Vector4(1, 1, 0, 0)) }
};
// the battlefield's heights and what grows there; w = a place on the map
const FIELD_GLSL = `
  uniform sampler2D uFH, uFM, uFN; uniform vec4 uFP;
  vec2 fieldUv(vec2 w) { return (w - uFP.xy) * uFP.z + ${(0.5 / FIELD.N).toFixed(8)}; }
  float fieldShare(vec2 w) { vec2 f = (w - uFP.xy) * uFP.z, e = min(f, 1. - f); return uFP.w * smoothstep(0., ${(FIELD.EDGE / FIELD.S).toFixed(6)}, min(e.x, e.y)); }
  float fieldAt(vec2 w, float lod) { return dot(textureLod(uFH, fieldUv(w), lod).rg, vec2(1.)); }
`;
const PHOTO_GLSL = `
  uniform highp sampler2DArray uPhoto;
  vec3 photo(vec2 p, float k, vec2 dx, vec2 dy) { return textureGrad(uPhoto, vec3(p, k), dx, dy).rgb * 2.; }
  float grey(vec3 c) { return dot(c, vec3(.25, .6, .15)); }
  vec3 two(vec2 a, vec2 ax, vec2 ay, vec2 b, vec2 bx, vec2 by, float k, float one) { vec3 q = photo(b, k, bx, by); return one > .99 ? q : mix(photo(a, k, ax, ay) * mix(vec3(1.), q, .55), q, one); }
`;
// how much sun reaches a place past everything that stands on the field, and how dark it is right under a tank
const SUN_GLSL = `
  uniform highp sampler2D uShA, uShB; uniform mat4 uShMA, uShMB; uniform vec4 uShK; uniform vec4 uUnder[6], uUnderY[6];
  float sunOn(vec3 w, float nl) {
    if (uShK.x < .5) return 1.; float b = 1. - nl, r = 1.; vec3 p = (uShMA * vec4(w, 1.)).xyz * .5 + .5; vec2 e = abs(p.xy - .5); float k = smoothstep(.45, .495, max(e.x, e.y));
    if (k < 1. && p.z < 1.) { float s = 0., z = p.z - .00012 - .0003 * b; for (int i = 0; i < 9; i++) s += step(z, texture(uShA, p.xy + (vec2(i % 3, i / 3) - 1.) * uShK.y * 1.25).r); r = s / 9.; }
    if (k > 0.) { p = (uShMB * vec4(w, 1.)).xyz * .5 + .5; e = abs(p.xy - .5); float q = 1., j = smoothstep(.42, .495, max(e.x, e.y)); if (j < 1. && p.z < 1.) { float s = 0., z = p.z - .0005 - .0012 * b; for (int i = 0; i < 5; i++) s += step(z, texture(uShB, p.xy + vec2(i == 1 ? 1. : i == 2 ? -1. : 0., i == 3 ? 1. : i == 4 ? -1. : 0.) * uShK.z * .9).r); q = mix(s / 5., 1., j); } r = mix(r, q, k); }
    return r; }
  float underneath(vec3 w) { float a = 1.; for (int i = 0; i < 6; i++) { vec4 u = uUnder[i], y = uUnderY[i]; vec2 q = w.xz - u.xy; if (dot(q, q) > 60.) continue; vec2 l = abs(vec2(q.x * u.w - q.y * u.z, q.x * u.z + q.y * u.w)) - y.xy; float d = length(max(l, vec2(0.))) + min(max(l.x, l.y), 0.); a *= 1. - .8 * smoothstep(1.5, -.9, d) * smoothstep(1.6, .3, abs(w.y - y.z)); } return a; }
`;
// light on something that stands on the field
const FLIT_GLSL = `${AIR_GLSL} ${SUN_GLSL} ${FIELD_GLSL} uniform sampler2D uN;
  vec3 lit(vec3 alb, vec3 N, float sun, float ao) { float nl = max(dot(N, uSunDir), 0.); return alb * (uSunE * nl * sun + mix(uAmbLow, uAmb, N.y * .5 + .5) * ao * 1.55); }
  // the hills' shadows: the battlefield's own, and those of the map round it
  float hillSun(vec3 w) { float k = fieldShare(w.xz), a = 0.; if (k > 0.) a = k * textureLod(uFN, fieldUv(w.xz), 1.).a; if (k < 1.) a += (1. - k) * textureLod(uN, w.xz / MAPSIZE + .5, 0.).a; return smoothstep(.04, .7, a); }
  float speck(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
/* Ground pictures for each kind of map, in this order: open ground, woodland floor, roads and bare earth, rock. */
const PHOTOS = { isles: ['grass', 'forest', 'mud', 'cliff'], peaks: ['snow', 'forest', 'gravel', 'rock'], mesa: ['sand', 'dry', 'gravel', 'cliff'] };
const WALLS = ['plaster', 'brick', 'roof', 'slate', 'planks', 'boards', 'concrete', 'stone', 'details'];

// ---- grass: clumps of blades in a square that follows the camera; each place always grows the same clump ----
const GRASS_VERT = `precision highp float; precision highp sampler2D; in vec4 aB; uniform sampler2D uDet, uFL; uniform vec4 uG, uG2; uniform int uKind; uniform float uSnow; out vec3 vC; out vec3 vW; out float vT; ${FLIT_GLSL}
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() { int n = int(uG.x); vec2 cell = floor(uCam.xz / uG.y) + vec2(gl_InstanceID % n, gl_InstanceID / n) - floor(uG.x * .5); float a = h2(cell), b = h2(cell + 31.7), k = h2(cell * 1.7 + 9.); vec2 g = (cell + vec2(a, b)) * uG.y; vec4 m = textureLod(uFM, fieldUv(g), 0.); float d = length(g - uCam.xz), tall = textureLod(uFL, fieldUv(g), 0.).r * fieldShare(g); gl_Position = vec4(0., 0., 2., 1.); vC = vec3(0.); vW = vec3(0.); vT = 0.;
    float grow = tall * smoothstep(uG.z, uG.z * .7, d) * smoothstep(uG.w * .72, uG.w, d + .001) * step(k * .75, tall * (uKind == 0 ? 1.25 : uKind == 1 ? .30 : .26)); if (grow < .08) return;
    float y = fieldAt(g, 0.), c = cos(a * 6.283), s = sin(a * 6.283), H = grow * (uKind == 0 ? .30 + .42 * b : .22 + .3 * b) * aB.w; if (m.a > .5) { if (m.b < .37) H = .62 + .22 * b; else if (m.b < .62) H *= 1.3; } vec2 q = vec2(aB.x * c - aB.y * s, aB.x * s + aB.y * c); vec2 lean = vec2(cos(aB.z + a * 9.), sin(aB.z + a * 9.));
    vec2 wind = (sin(uTime * 1.7 + g * .23) + .6 * sin(uTime * 3.1 + g.yx * .57)) * vec2(.10, .07); float t = position.y; vec3 w = vec3(g.x + q.x, y, g.y + q.y); w.xz += (lean * .38 + wind) * H * t * t; w.y += H * t * (1. - .16 * t); vec3 to = normalize(uCam - w); vec2 across = normalize(vec2(-to.z, to.x) + lean * .35); w.xz += across * position.x * (uG2.x + uG2.x * .6 * b) * (1. + d * uG2.y) * (1. - t * .92);
    vec4 n1 = textureLod(uDet, mat2(.8, .6, -.6, .8) * g / 1350., 0.), n2 = textureLod(uDet, g / 370., 0.); vec3 col = uKind == 0 ? mix(vec3(.105, .150, .032), vec3(.225, .225, .080), smoothstep(.2, .85, n2.a * .4 + b * .6)) : uKind == 1 ? mix(vec3(.23, .19, .115), vec3(.34, .29, .19), b) : mix(vec3(.30, .235, .125), vec3(.42, .34, .19), b); if (m.a > .5) { if (m.b < .37) col = mix(vec3(.40, .30, .115), vec3(.55, .43, .20), b); else if (m.b < .62) col = mix(vec3(.10, .155, .034), vec3(.16, .215, .055), b); }
    vec3 N = normalize(vec3(lean.x * .5, 1.2, lean.y * .5)); float sun = sunOn(vec3(g.x, y + .25, g.y), .9) * cloudShade(w) * hillSun(w), back = pow(max(dot(-to, uSunDir), 0.), 4.); vec3 e = lit(col, N, sun, .35 + .65 * t) * (.42 + .75 * t) + uSunE * col * vec3(1.2, 1.25, .6) * back * .6 * sun * t; vC = withAir(e * underneath(vec3(g.x, y, g.y)), w - uCam); vW = w; vT = t; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const GRASS_FRAG = `precision highp float; in vec3 vC; in float vT; out vec4 o; void main() { o = vec4(vC, 1.); }`;

// ---- houses, walls and everything else made of bricks and boards ----
const propVert = moving => `precision highp float; in vec4 aM; in vec2 aUv; out vec3 vW, vN; out vec2 vUv; out float vAo; flat out vec2 vM; void main() { vW = ${moving ? '(modelMatrix * vec4(position, 1.)).xyz' : 'position'}; vN = ${moving ? 'mat3(modelMatrix) * normal' : 'normal'}; vUv = aUv; vM = aM.xy; vAo = aM.z / 255.; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const PROP_FRAG = `precision highp float; precision highp sampler2D; precision highp sampler2DArray; in vec3 vW, vN; in vec2 vUv; in float vAo; flat in vec2 vM; out vec4 o; uniform sampler2DArray uWalls; uniform sampler2D uDet; uniform vec3 uInk[16]; uniform float uWhite; ${FLIT_GLSL}
  void main() { vec3 N = normalize(vN), rel = vW - uCam; float d = length(rel); vec3 V = -rel / d; if (!gl_FrontFacing) N = -N; vec2 dx = dFdx(vUv), dy = dFdy(vUv); vec4 t = textureGrad(uWalls, vec3(vUv, vM.x), dx, dy); if (t.a < .4) discard; int k = int(vM.y + .5); vec3 alb = t.rgb * uInk[k]; float ao = vAo;
    // bricks and tiles stand out a little; damp and dirt climb up from the ground
    if (d < 90.) { float e = .004, h = dot(t.rgb, vec3(.33)), hx = dot(textureGrad(uWalls, vec3(vUv + vec2(e, 0.), vM.x), dx, dy).rgb, vec3(.33)), hy = dot(textureGrad(uWalls, vec3(vUv + vec2(0., e), vM.x), dx, dy).rgb, vec3(.33)); vec3 T = normalize(abs(N.y) > .9 ? vec3(1., 0., 0.) : cross(vec3(0., 1., 0.), N)), B = cross(N, T); N = normalize(N + (T * (h - hx) - B * (h - hy)) * 1.3 * (1. - smoothstep(30., 90., d))); }
    vec4 n = texture(uDet, vW.xz / 37. + vW.y / 29.); alb *= .80 + .36 * n.r; alb = mix(alb, alb * vec3(.55, .50, .42), (1. - smoothstep(.0, .55, ao)) * .5);
    float cap = uWhite * smoothstep(.35, .62, N.y + (n.a - .5) * .25); alb = mix(alb, vec3(.80, .83, .88), cap); float nl = max(dot(N, uSunDir), 0.), sun = nl > 0. ? sunOn(vW + normalize(vN) * .07, nl) * cloudShade(vW) * hillSun(vW) : 0.; vec3 c = lit(alb, N, sun, .3 + .7 * ao);
    if (vM.x > 7.5 && t.b > t.r * 1.15 && t.r < .12) { vec3 R = reflect(-V, N); float f = .06 + .9 * pow(1. - max(dot(N, V), 0.), 4.); c = mix(c, skyAt(normalize(vec3(R.x, abs(R.y) + .03, R.z))), f * .8 + .12); }
    o = vec4(withAir(c, rel), 1.); }`;
// rocks and bales: one shape many times
const ROCK_VERT = `precision highp float; in vec4 iA, iB; out vec3 vW, vN, vO; out float vTone; void main() { float c = cos(iA.w), d = sin(iA.w); vec3 p = position * vec3(iB.x, iB.y, iB.z), n = normalize(normal / vec3(iB.x, iB.y, iB.z)); p = vec3(p.x * c + p.z * d, p.y, p.z * c - p.x * d); n = vec3(n.x * c + n.z * d, n.y, n.z * c - n.x * d); vO = p; vN = n; vW = iA.xyz + p; vTone = iB.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const ROCK_FRAG = `precision highp float; precision highp sampler2D; in vec3 vW, vN, vO; in float vTone; out vec4 o; uniform vec3 uCol, uCol2; uniform float uWhite, uLayer, uTile; ${PHOTO_GLSL} ${FLIT_GLSL}
  void main() { vec3 N = normalize(vN), rel = vW - uCam, g = abs(N), dX = dFdx(vO), dY = dFdy(vO); float d = length(rel); g = pow(g, vec3(4.)); g /= g.x + g.y + g.z; float k = 1. / uTile; vec3 a = vec3(0.); if (g.x > .05) a += g.x * photo(vO.zy * k, uLayer, dX.zy * k, dY.zy * k); if (g.y > .05) a += g.y * photo(vO.xz * k, uLayer, dX.xz * k, dY.xz * k); if (g.z > .05) a += g.z * photo(vO.xy * k, uLayer, dX.xy * k, dY.xy * k); float h = grey(a); N = normalize(N + (dFdx(h) * cross(dY, N) - dFdy(h) * cross(dX, N)) * -.0); vec3 alb = mix(uCol, uCol2, vTone) * a; alb = mix(alb, vec3(.80, .83, .88), uWhite * smoothstep(.45, .7, N.y + (h - 1.) * .3));
    float nl = max(dot(N, uSunDir), 0.), sun = nl > 0. ? sunOn(vW + N * .08, nl) * cloudShade(vW) * hillSun(vW) : 0.; o = vec4(withAir(lit(alb, N, sun, .4 + .6 * smoothstep(-.4, .9, N.y)), rel), 1.); }`;
const SOLID_SHADE = `precision highp float; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`, ROCK_SHADE = `precision highp float; in vec4 iA, iB; void main() { float c = cos(iA.w), d = sin(iA.w); vec3 p = position * vec3(iB.x, iB.y, iB.z); gl_Position = projectionMatrix * viewMatrix * vec4(iA.xyz + vec3(p.x * c + p.z * d, p.y, p.z * c - p.x * d), 1.); }`, SHADE_F = `precision highp float; out vec4 o; void main() { o = vec4(1.); }`;
const shadeMat = (v, f, u = {}, side = THREE.DoubleSide) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: Object.assign({}, u, U), vertexShader: v, fragmentShader: f, side, colorWrite: false });

const Field3D = {
  scene: new THREE.Scene(), group: new THREE.Group(), own: [], pend: [], made: null, on: false, camA: new THREE.OrthographicCamera(), camB: new THREE.OrthographicCamera(), n: 0, lastB: 0,
  // ---- files ----
  async stack(names, S, dir, own = {}) { const px = await Promise.all(names.map(n => own[n] ? own[n](S) : pixelsAt(later(`${dir}/${n}.webp`), S))), d = new Uint8Array(S * S * 4 * names.length); px.forEach((p, i) => d.set(p, i * S * S * 4)); const t = new THREE.DataArrayTexture(d, S, S, names.length); Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true }); return t; },
  async load(tell = () => {}) {
    if (!this.files) this.files = Promise.all([Woods3D.files(), this.stack(WALLS, 512, 'ground', { details: drawDetails }).then(t => this.walls = t)]).catch(e => { this.files = null; throw e; }); await this.files; await tell(0.6);
  },
  // ---- one battlefield ----
  async build(id, tell) {
    await this.load(tell); if (this.made === FIELD.key) { this.fresh(); return; } this.clear(); const F = FIELD, S = F.site, N = F.N, Q = Gfx.q; this.made = F.key; this.id = id; const kind = MAPS[id].kind;
    // heights in two halves (see Land3D.load), slopes, how much sky and sun a place gets, and what grows where
    const half = THREE.DataUtils.toHalfFloat, hd = new Uint16Array(N * N * 2), nd = new Uint8Array(N * N * 4), HT = new Map(), LT = new Uint16Array(4097); for (let i = 0; i <= 4096; i++) LT[i] = half(i / 1024 - 2); for (let i = 0; i < N * N; i++) { const h = Math.max(-60, F.H[i]), q = Math.round(h / 4); let a = HT.get(q); if (a === undefined) HT.set(q, a = half(q * 4)); hd[i * 2] = a; hd[i * 2 + 1] = LT[clamp(Math.round((h - q * 4 + 2) * 1024), 0, 4096)]; }
    const soft = blurEdge(F.H, N, 6), wide = blurEdge(F.H, N, 22), sh = this.hillShade(F, Gfx.sun); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, l = i ? o - 1 : o, r = i < N - 1 ? o + 1 : o, u = j ? o - N : o, d = j < N - 1 ? o + N : o, gx = (F.H[r] - F.H[l]) / (2 * F.C), gz = (F.H[d] - F.H[u]) / (2 * F.C), k = 1 / Math.sqrt(1 + gx * gx + gz * gz); nd[o * 4] = 127.5 - gx * k * 127; nd[o * 4 + 1] = 127.5 - gz * k * 127; nd[o * 4 + 2] = clamp((1 - 0.05 * (soft[o] - F.H[o]) - 0.018 * (wide[o] - F.H[o])) * 200, 60, 250); nd[o * 4 + 3] = 255 * sh[o]; }
    const T = (d, f, t, o = {}) => { const x = Object.assign(new THREE.DataTexture(d, N, N, f, t), { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }, o); x.needsUpdate = true; return x; }; FU.uFH.value = T(hd, THREE.RGFormat, THREE.HalfFloatType); FU.uFN.value = T(nd, THREE.RGBAFormat, THREE.UnsignedByteType); FU.uFM.value = T(new Uint8Array(F.M), THREE.RGBAFormat, THREE.UnsignedByteType); FU.uFL.value = Object.assign(T(new Uint8Array(F.L), THREE.RedFormat, THREE.UnsignedByteType), { generateMipmaps: false, minFilter: THREE.LinearFilter }); FU.uFP.value.set(F.X0, F.Z0, 1 / F.S, 1); await tell(0.7);
    FU.uPhoto.value = await this.stack(PHOTOS[id], 1024, 'ground'); await tell(0.85);
    this.pend.push(Woods3D.field(F.trees, kind)); this.rocks(kind); this.props(S, kind); this.grass(kind); await Promise.all(this.pend); scene.add(this.group); this.fresh(); await tell(1);
  },
  fresh() { this.lastB = 0; Woods3D.renew(); if (this.prop) this.reprop(); this.on = true; this.group.visible = true; },
  off() { this.on = false; this.group.visible = false; FU.uShK.value.x = 0; },
  clear() { for (const m of [...this.group.children, ...this.own]) { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); } this.own = []; Woods3D.unfield(); this.pend = []; for (const k of ['uFH', 'uFL', 'uFM', 'uFN', 'uPhoto']) if (FU[k].value) { FU[k].value.dispose(); FU[k].value = null; } this.made = null; },
  // the hills' own shadows on the field, for a low sun
  hillShade(F, sun) { const N = F.N, H = F.H, S = new Float32Array(N * N), flat = Math.hypot(sun.x, sun.z), dx = sun.x / flat, dz = sun.z / flat, rise = sun.y / flat * F.C, big = 40; for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) { let k = 1; const h = H[j * N + i]; for (let s = 2, st = 2; s < 420; s += st, st = Math.min(14, st * 1.18)) { const X = i + dx * s, Z = j + dz * s; if (X < 0 || Z < 0 || X >= N - 1 || Z >= N - 1) break; const e = H[Math.round(Z) * N + Math.round(X)] - h - rise * s; if (e > -0.4) { k = Math.min(k, 1 - ss(-0.4, 0.5 + s * 0.012, e)); if (!k) break; } } const x = (i - N / 2) * F.C + F.cx, z = (j - N / 2) * F.C + F.cz; if (k) k *= sunAt(x, h, z); S[j * N + i] = k; } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (i & 1 || j & 1) { const a = i & ~1, b = j & ~1, c = Math.min(N - 2, a + (i & 1) * 2), d = Math.min(N - 2, b + (j & 1) * 2); S[j * N + i] = (S[b * N + a] + S[b * N + c] + S[d * N + a] + S[d * N + c]) / 4; } return S; },

  mesh(g, m, o = {}, to = this.group) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; Object.assign(q, o); to.add(q); if (to === this.scene) this.own.push(q); return q; },
  // two carpets: fine blades close by, broader ones out to forty or sixty metres
  grass(kind) { const k = Gfx.q.trees; this.gr = []; if (!k) return; const [n, m] = k > 1 ? [190, 170] : k < 1 ? [84, 84] : [140, 124], c = k < 1 ? 0.30 : 0.25, e = k > 1 ? 0.66 : 0.62; this.carpet(kind, n, c, k < 1 ? 6 : 8, 0, 0.0058, 0.05); this.carpet(kind, m, e, k < 1 ? 5 : 7, n * c * 0.5, 0.0095, 0.045); },
  carpet(kind, n, cell, per, from, w0, w1) {
    const P = [], B = [], I = [], r = rng(5 + per); for (let i = 0; i < per; i++) { const a = r() * TAU, d = r() * cell * 0.62, b = [Math.cos(a) * d, Math.sin(a) * d, r() * TAU, 0.6 + r() * 0.6], o = P.length / 3; P.push(-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, 0, 1, 0); for (let q = 0; q < 5; q++) B.push(...b); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); g.instanceCount = n * n; const u = Object.assign({ uG: { value: new THREE.Vector4(n, cell, n * cell * 0.5, from) }, uG2: { value: new THREE.Vector4(w0, w1, 0, 0) }, uDet: Land3D.uni.uDet, uKind: { value: kind }, uSnow: { value: 0 } }, FU, U); this.gr.push(this.mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE.DoubleSide }), { renderOrder: 12 }));
  },
  rocks(kind) {
    const F = FIELD, shapes = [0, 1, 2].map(rockShape), look = [[[0.19, 0.18, 0.155], [0.30, 0.285, 0.25]], [[0.13, 0.13, 0.135], [0.23, 0.225, 0.22]], [[0.34, 0.155, 0.085], [0.50, 0.28, 0.165]]][kind];
    const many = (L, g, u) => { if (!L.length) return; const q = new THREE.InstancedBufferGeometry(), A = new Float32Array(L.length * 4), B = new Float32Array(L.length * 4); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); L.forEach((o, i) => { A.set([o.x, o.y, o.z, o.yaw], i * 4); B.set(o.t === 'rock' ? [o.s, o.s * o.tall, o.s, hash2(o.z, o.x)] : [1, 1, 1, o.v], i * 4); o.n = i; }); q.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); q.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); q.instanceCount = L.length; const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: Object.assign(u, FU, U), vertexShader: ROCK_VERT, fragmentShader: ROCK_FRAG }); this.mesh(q, m, { renderOrder: 13 }); this.mesh(q, shadeMat(ROCK_SHADE, SHADE_F), {}, this.scene); return q; };
    for (let v = 0; v < 3; v++) many(F.rocks.filter(o => o.v === v), shapes[v], { uCol: { value: v3(...look[0]) }, uCol2: { value: v3(...look[1]) }, uWhite: { value: kind === 1 ? 1 : 0 }, uLayer: { value: 3 }, uTile: { value: 2.6 } });
    this.baleQ = many(F.bales, baleShape(), { uCol: { value: v3(0.42, 0.32, 0.13) }, uCol2: { value: v3(0.55, 0.44, 0.21) }, uWhite: { value: 0 }, uLayer: { value: 0 }, uTile: { value: 0.9 } });
  },
  // something small was knocked away
  drop(o) { if (o.t === 'bale' && this.baleQ) { const a = this.baleQ.attributes.iB; a.array.fill(0.001, o.n * 4, o.n * 4 + 3); a.needsUpdate = true; } else if (o.t === 'wall' || o.t === 'house') this.reprop(); else if (o.t === 'tree') Woods3D.touch(o); },
  props(S, kind) {
    const b = new Build(), F = FIELD; for (const h of F.houses) { h.from = b.I.length; House[['mill', 'mast', 'hut', 'tower'].includes(h.kind) ? h.kind : S.style](b, h); h.to = b.I.length; House.ruin(b, h, S.style); h.end = b.I.length; } for (const w of F.walls) { w.from = b.I.length; House.wall(b, w, S.style); w.to = w.end = b.I.length; }
    const g = this.prop = b.geometry(); this.propI = Uint32Array.from(b.I); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.I.length), 1)); g.index.setUsage(THREE.DynamicDrawUsage); const ink = INKS[S.style].map(c => new THREE.Color(...c)); while (ink.length < 16) ink.push(new THREE.Color(1, 1, 1)); const uni = Object.assign({ uWalls: { value: this.walls }, uDet: Land3D.uni.uDet, uInk: { value: ink }, uWhite: { value: kind === 1 ? 1 : 0 } }, FU, U), mat = moving => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: propVert(moving), fragmentShader: PROP_FRAG, side: THREE.DoubleSide }); this.mesh(g, mat(false), { renderOrder: 11 }); this.mesh(g, shadeMat(SOLID_SHADE, SHADE_F), {}, this.scene); this.sails = null; const m = F.houses.find(h => h.kind === 'mill'); if (m) { const s = new Build(); House.sails(s, m); const q = s.geometry(); q.setIndex(s.I); this.sails = this.mesh(q, mat(true), { renderOrder: 11 }); this.sailS = this.mesh(q, shadeMat(SOLID_SHADE, SHADE_F), {}, this.scene); this.millAt = m; }
  },
  // which houses and walls are still there
  reprop() { const g = this.prop, F = FIELD, I = g.index.array, all = this.propI; let n = 0; const add = (a, b) => { I.set(all.subarray(a, b), n); n += b - a; }; for (const h of F.houses) if (h.ruin) add(h.to, h.end); else add(h.from, h.to); for (const w of F.walls) if (!w.gone) add(w.from, w.to); g.index.clearUpdateRanges(); g.index.needsUpdate = true; g.setDrawRange(0, n); },

  // ---- shadows: a sharp picture of what is close, a coarser one of the rest of what you can see ----
  size(n) { if (n === this.sn) return; this.sn = n; for (const k of ['a', 'b']) if (this[k]) { this[k].dispose(); this[k] = null; } if (!n) return; for (const k of ['a', 'b']) { const t = this[k] = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } FU.uShA.value = this.a.depthTexture; FU.uShB.value = this.b.depthTexture; FU.uShK.value.y = FU.uShK.value.z = 1 / n; },
  aim(c, at, r, m) { const s = Gfx.sun, up = Math.abs(s.y) > 0.98 ? v3(1, 0, 0) : v3(0, 1, 0), n = this.sn, z = _im().lookAt(s, v3(), up), q = new Q4().setFromRotationMatrix(z), i = q.clone().conjugate(), p = at.clone().applyQuaternion(i), t = 2 * r / n; p.x = Math.round(p.x / t) * t; p.y = Math.round(p.y / t) * t; p.applyQuaternion(q); c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 1400; c.position.copy(p).addScaledVector(s, 700); c.quaternion.copy(q); c.updateProjectionMatrix(); c.updateMatrixWorld(); m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); },
  shade(cam, near) {
    const n = Gfx.q.shadow ? Math.min(2048, Gfx.q.shadow) : 0; this.size(n); FU.uShK.value.x = n ? 1 : 0; if (!n) return; cam.getWorldDirection(_g1); const zoom = this.zoom, R = clamp(near * 1.2 + 14, 24, 60); this.aim(this.camA, _p6.copy(cam.position).addScaledVector(_g1, Math.min(near + 8, R * 0.7)), R, FU.uShMA.value); this.draw(this.a, this.camA);
    if (this.n++ % 3 === 0 || this.lastB === 0) { this.lastB = 1; const w = zoom < 0.5 ? 220 : 250; this.aim(this.camB, _p6.copy(cam.position).addScaledVector(_g1, zoom < 0.5 ? Math.min(900, 190 / zoom) : w * 0.7), w, FU.uShMB.value); this.draw(this.b, this.camB); }
  },
  draw(t, c) { renderer.setRenderTarget(t); renderer.clear(true, true, false); renderer.render(this.scene, c); },
  // every frame, before the picture. near: how far the middle of the picture is from the camera
  update(cam, near, dt) {
    if (!this.on) return; this.zoom = Math.tan(cam.fov * DEG / 2) / Math.tan(30 * DEG); if (this.gr) for (const g of this.gr) g.visible = cam.position.y - groundAt(cam.position.x, cam.position.z) < 45;
    if (this.sails) { const m = this.millAt, a = U.uTime.value * 0.42; for (const q of [this.sails, this.sailS]) { q.rotation.set(0, m.yaw, 0); q.position.set(m.x + Math.sin(m.yaw) * 3.1, m.y + m.h * 0.86, m.z + Math.cos(m.yaw) * 3.1); q.rotateZ(a); q.visible = !m.gone; q.updateMatrixWorld(); } }
    this.scene.updateMatrixWorld(); this.shade(cam, near);
  },
  async warm() { const all = [], on = (t, s, c) => { renderer.setRenderTarget(t); all.push(Gfx.gpu ? renderer.warm(s, c) : renderer.compileAsync(s, c)); }; if (this.a) on(this.a, this.scene, this.camA); await Promise.all(all); }
};
async function pixelsAt(url, S) { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(img, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; }
// box blur twice, not wrapping round
function blurEdge(h, N, r) { let a = h, b = new Float32Array(N * N), c = new Float32Array(N * N); const w = 1 / (2 * r + 1); for (let p = 0; p < 2; p++) { for (let y = 0; y < N; y++) { const o = y * N; let s = 0; for (let k = -r; k <= r; k++) s += a[o + clamp(k, 0, N - 1)]; for (let x = 0; x < N; x++) { b[o + x] = s * w; s += a[o + Math.min(N - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } } for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += b[clamp(k, 0, N - 1) * N + x]; for (let y = 0; y < N; y++) { c[y * N + x] = s * w; s += b[Math.min(N - 1, y + r + 1) * N + x] - b[Math.max(0, y - r) * N + x]; } } a = c.slice(); } return a; }
