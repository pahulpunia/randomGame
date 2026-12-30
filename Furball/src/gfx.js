/* Drawing: the renderer, the light every shader shares (U and AIR_GLSL), and the steps of a frame:
     solid things and sky into an HDR picture (Gfx.main) -> clouds at a lower resolution (clouds.js) -> the two put together ->
     smoke, fire and light on top (fx.js) -> glow, exposure, the pilot's eyes (blackout), film look -> screen. */
'use strict';
const canvas = document.getElementById('view');
// WebGPU where the browser and the graphics card have it, WebGL everywhere else: same shaders, same picture (libs/webgpu)
let renderer = null;
const scene = new THREE.Scene(), fxScene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 1.2, 95000);
scene.matrixWorldAutoUpdate = true;

const QUALITY = {
  low: { msaa: 0, dpr: 1, cloud: 0.25, steps: 26, light: 2, grid: 88, glow: 4, shadow: 0, trees: 0, woods: { r: 700, k: 0.5 }, puffs: 0.45, fine: false, smoke: 0, burn: 9, haze: 0, sparks: 0, shafts: 0 },
  medium: { msaa: 4, dpr: 1.25, cloud: 0.34, steps: 44, light: 3, grid: 128, glow: 5, shadow: 1024, trees: 0.4, woods: { r: 1400, k: 0.45 }, puffs: 0.7, fine: true, smoke: 3, burn: 13, haze: 1, sparks: 8192, shafts: 0 },
  high: { msaa: 4, dpr: 1.5, cloud: 0.5, steps: 66, light: 5, grid: 176, glow: 6, shadow: 2048, trees: 1, woods: { r: 2400, k: 0.36 }, puffs: 1, fine: true, smoke: 5, burn: 18, haze: 1, sparks: 32768, shafts: 1 },
  ultra: { msaa: 4, dpr: 2, cloud: 0.6, steps: 96, light: 6, grid: 224, glow: 6, shadow: 4096, trees: 1.6, woods: { r: 3400, k: 0.32 }, puffs: 1, fine: true, smoke: 8, burn: 30, haze: 1, sparks: 98304, ss: 1.4, shafts: 1 }
};
// what every shader knows
const U = {
  uTime: { value: 0 }, uFine: { value: 0 }, uCam: { value: v3() }, uSky: { value: null }, uSunDir: { value: v3(0, 1, 0) }, uSunE: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uAmbLow: { value: new THREE.Color() },
  uAirP: { value: new THREE.Vector4(6e-6, 1 / 1500, 1 / 8500, 0) }, uCov: { value: null }, uCl: { value: new THREE.Vector4(1500, 3800, 0.5, 0) }, uWind: { value: new THREE.Vector2() }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }
};
const AIR_GLSL = `
  uniform sampler2D uSky, uCov; uniform vec3 uCam, uSunDir, uSunE, uAmb, uAmbLow; uniform vec4 uAirP, uCl; uniform vec2 uWind; uniform float uTime;
  #define MAPSIZE ${LAND.S.toFixed(1)}
  vec3 skyAt(vec3 d) { float e = asin(clamp(d.y, -1., 1.)), v = .5 + .5 * sign(e) * sqrt(abs(e) * .63661977); float u = acos(clamp(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)), -1., 1.)) * .31830989; return textureLod(uSky, vec2(u, v), 0.).rgb; }
  // how much light gets through the air between the eye and a point rel away from it
  vec3 airT(vec3 rel) { float d = length(rel), kr = uAirP.z * rel.y, km = uAirP.y * rel.y, fr = exp(-uCam.y * uAirP.z) * (abs(kr) > .001 ? (1. - exp(-kr)) / kr : 1.), fm = exp(-uCam.y * uAirP.y) * (abs(km) > .001 ? (1. - exp(-km)) / km : 1.); return exp(-(vec3(5.8e-6, 13.6e-6, 33.1e-6) * fr + uAirP.x * fm) * d); }
  vec3 hazeAt(vec3 rel) { vec3 v = normalize(rel); return skyAt(normalize(vec3(v.x, max(v.y, .006) , v.z))); }
  vec3 withAir(vec3 c, vec3 rel) { vec3 T = airT(rel); return c * T + hazeAt(rel) * (1. - T); }
  // the shadow of the clouds on whatever is under them
  float cloudShade(vec3 p) { float up = uCl.x + 250. - p.y; if (up < 0.) return 1.; vec2 q = p.xz + uSunDir.xz / max(.16, uSunDir.y) * up; float c = textureLod(uCov, q / MAPSIZE + .5 + uWind, 1.2).r; return 1. - uCl.w * smoothstep(uCl.z - .04, uCl.z + .22, c); }
`;

// ---- drawing a whole screen with one shader ----
const FS_VERT = `out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }`;
const fsQuad = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g); m.frustumCulled = false; const s = new THREE.Scene(), c = new THREE.Camera(); s.add(m); s.matrixWorldAutoUpdate = false; return { m, s, c }; })();
const fsMat = (frag, uniforms, o = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false }, o));
function fsDraw(mat, target) { fsQuad.m.material = mat; renderer.setRenderTarget(target || null); renderer.render(fsQuad.s, fsQuad.c); }

const Gfx = {
  q: null, name: '', scale: 1, w: 0, h: 0, exposure: 1, screen: null, // screen: draw into this target instead of the page (tests)
  eyes: { black: 0, red: 0, hurt: 0, flash: 0, blur: 0, warp: 0 },
  async start() {
    const asked = (/[?&](webgl|webgpu)\b/.exec(location.search) || [])[1], no = store.get('nogpu', null); this.pick = settings.engine; this.asked = asked; this.soft = asked === 'webgpu'; this.why = no && (no.crash ? Date.now() - no.t < 2.6e9 : no.at === document.lastModified || Math.abs(Date.now() - no.t) < 6e5) ? String(no.why) : ''; const pick = asked || (this.why ? 'webgl' : settings.engine); if (pick !== 'webgl') renderer = await GPU3.create({ canvas, software: this.soft });
    if (!renderer) { try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { document.body.classList.add('nogl'); if (no && Math.abs(Date.now() - no.t) < 18e4) this.wait(); throw e; } renderer.info.autoReset = false; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; }
    renderer.autoClear = false; this.gpu = !!renderer.isWebGPU; this.born = performance.now(); if (this.gpu) { renderer.onLost = () => this.lost(); renderer.onError = m => this.trouble(m); }
  },
  /* The graphics driver won't take something, or crashes. First do without the sparks that the card works out itself, then without WebGPU: until
     there is a newer page if it refused something, for a month if it crashed, or until somebody presses "Try WebGPU again". */
  trouble(m, k = 1, crash = false) {
    const t = performance.now(); this.bad = (t - (this.badT || 0) < (crash ? 3e5 : 6e4) ? this.bad || 0 : 0) + k; this.badT = t; if (!Sparks.off) { Sparks.off = true; Sparks.setSize(0); }
    if (this.bad < 9 || this.asked || this.gone) return; this.gone = true; store.put('nogpu', { at: document.lastModified, t: Date.now(), crash, why: String(m).slice(0, 300) }); location.reload();
  },
  /* The driver crashed: everything on the card is gone, so send it all again. Browsers put up with that once: after a second crash within two
     minutes they refuse to draw any 3D for a while. So one crash right after the start, or two later on, and it's WebGL from then on. */
  async lost() {
    const why = 'The graphics driver crashed.'; this.trouble(why, performance.now() - this.born < 45e3 ? 9 : 5, true);
    for (let i = 0; i < 5 && !this.gone; i++) { await new Promise(r => setTimeout(r, 400 * (i + 1))); const a = await GPU3.open(this.soft).catch(() => null); if (a) { renderer.adapter = a.adapter; renderer.use(a.device); Clouds.keep = 0; return; } }
    if (!this.gone) { this.trouble(why, 9, true); if (!this.gone) location.reload(); }
  },
  // the browser has switched 3D off after two crashes: say so, look every few seconds whether it's back, and start by itself
  wait() {
    document.querySelector('#nogl p').textContent = 'Your graphics driver crashed twice, so the browser has switched 3D off for about two minutes. The game starts by itself after that.';
    const t = setInterval(() => { if (document.createElement('canvas').getContext('webgl2')) { clearInterval(t); location.reload(); } }, 5000);
  },
  // get every shader ready while something is loading, so that the first explosion doesn't hold up a fight
  async warm() {
    const all = [], on = (t, s, c) => { renderer.setRenderTarget(t); all.push(this.gpu ? renderer.warm(s, c) : renderer.compileAsync(s, c)); }, full = (m, t) => { fsQuad.m.material = m; on(t, fsQuad.s, fsQuad.c); }; UC.tDepth.value = Clouds.uM.tDepth.value = this.main.depthTexture;
    on(this.main, scene, camera); on(this.hdr, fxScene, camera); if (Gfx.q.haze) { if (!Haze.mA) Haze.make(); on(this.haze, Haze.scene, camera); } if (Shade.rt) { scene.overrideMaterial = Shade.mat; Shade.cam.layers.set(3); on(Shade.rt, scene, Shade.cam); scene.overrideMaterial = null; } full(this.mComp, this.hdr); full(this.mDown, this.glow[0]); full(this.mUp, this.glow[0]); full(this.mShaft, this.shaft); full(this.mFinal, null); full(Clouds.mat, Clouds.cur); full(Clouds.mRes, Clouds.a); await Promise.all(all);
  },
  setQuality(name) {
    this.name = name; const Q = this.q = QUALITY[name]; U.uFine.value = Q.fine ? 1 : 0; for (const k of ['main', 'hdr', 'haze', 'shaft']) if (this[k]) { this[k].dispose(); this[k] = null; }
    this.w = 0; Land3D.setGrid(Q.grid); Clouds.setQuality(Q); this.resize();
    renderer.shadowMap.enabled = !!Q.shadow; renderer.shadowMap.type = THREE.PCFShadowMap; if (this.onQuality) this.onQuality(Q);
  },
  /* The camera's lens: the only place that sets it. fov: how much it sees from top to bottom, near: where it starts, sx, sy: how far the middle of the
     picture is moved (in screens). The picture always has the window's shape: setViewOffset takes that from its first two numbers. */
  lens(fov, near = 1.2, sx = 0, sy = 0) { const w = innerWidth, h = innerHeight; camera.fov = fov; camera.near = near; camera.aspect = w / h; if (sx || sy) camera.setViewOffset(w, h, -sx * w, -sy * h, w, h); else { camera.view = null; camera.updateProjectionMatrix(); } UC.uNF.value.set(near, camera.far); },
  resize() {
    const Q = this.q, dpr = Math.max(Math.min(window.devicePixelRatio || 1, Q.dpr), innerWidth * innerHeight < 2.4e6 ? Q.ss || 0 : 0) * this.scale, w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    const T = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    if (!this.main) { this.main = new THREE.WebGLRenderTarget(w, h, { ...T, samples: Q.msaa, depthBuffer: true }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = THREE.NearestFilter; this.hdr = new THREE.WebGLRenderTarget(w, h, { ...T, depthBuffer: false }); this.haze = new THREE.WebGLRenderTarget(2, 2, { ...T, depthBuffer: false }); this.shaft = new THREE.WebGLRenderTarget(2, 2, { ...T, depthBuffer: false }); this.glow = []; for (let i = 0; i < Q.glow; i++) this.glow.push(new THREE.WebGLRenderTarget(2, 2, { ...T, depthBuffer: false })); }
    this.main.setSize(w, h); this.hdr.setSize(w, h); this.haze.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.shaft.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); let a = w, b = h; for (const g of this.glow) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); g.setSize(a, b); } Clouds.resize(w, h); UF.uPx.value.set(w, h);
  },
  // the light of a time of day
  setLight(time, look) {
    const T = TIMES[time], sun = sunFor(time), S = Air.build(sun, T.haze * (look.haze || 1)); this.sky = S; this.sun = sun; this.time = time;
    const tex = new THREE.DataTexture(new Uint16Array(S.data.length), S.W, S.H, THREE.RGBAFormat, THREE.HalfFloatType); for (let i = 0; i < S.data.length; i++) tex.image.data[i] = THREE.DataUtils.toHalfFloat(Math.min(6e4, S.data[i])); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true; if (U.uSky.value) U.uSky.value.dispose(); U.uSky.value = tex;
    U.uSunDir.value.copy(sun); U.uSunE.value.setRGB(...S.sunE, THREE.LinearSRGBColorSpace); U.uAmb.value.setRGB(...S.up, THREE.LinearSRGBColorSpace); const g = look.bounce || [0.12, 0.12, 0.1]; U.uAmbLow.value.setRGB(...[0, 1, 2].map(i => (S.sunE[i] * sun.y * 0.7 + S.up[i]) * g[i] * 1.6 + S.hz[i] * 0.1), THREE.LinearSRGBColorSpace);
    U.uAirP.value.set(4.4e-6 * T.haze * (look.haze || 1) * 1.6, 1 / 1500, 1 / 8500, 0);
    const lum = c => c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; this.exposure = 0.34 / (lum(S.sunE) * Math.max(0.12, sun.y) * 0.13 + lum(S.up) * 0.35 + lum(S.hz) * 0.22) * (look.expo || 1); this.envDirty = true;
  },
  frame(dt) {
    renderer.info.reset(); U.uCam.value.copy(camera.position); camera.updateMatrixWorld(); const Q = this.q;
    Woods3D.update(camera); Land3D.update(); if (Field3D.on) Field3D.update(camera, this.near || 12, dt); renderer.setRenderTarget(this.main); renderer.clear(true, true, false); renderer.render(scene, camera);
    Clouds.draw(this.main, dt); UC.tScene.value = this.main.texture; UC.tDepth.value = this.main.depthTexture; UC.tCloud.value = Clouds.out.textures[0]; UC.tCloudD.value = Clouds.out.textures[1]; UC.uLow.value.set(Clouds.out.width, Clouds.out.height); fsDraw(this.mComp, this.hdr);
    if (fxScene.children.length) { renderer.setRenderTarget(this.hdr); renderer.render(fxScene, camera); }
    if (Haze.on) { Haze.mA.material.uniforms.uTall.value = camera.projectionMatrix.elements[5] * 0.5; renderer.setRenderTarget(this.haze); renderer.clear(true, false, false); renderer.render(Haze.scene, camera); }
    // glow: halve it again and again, then add the steps back up
    let src = this.hdr.texture; for (let i = 0; i < this.glow.length; i++) { UB.tSrc.value = src; UB.uFirst.value = i ? 0 : 1; UB.uPx.value.set(1 / (i ? this.glow[i - 1].width : this.w), 1 / (i ? this.glow[i - 1].height : this.h)); UB.uCut.value = 1.15 / this.exposure; fsDraw(this.mDown, this.glow[i]); src = this.glow[i].texture; }
    for (let i = this.glow.length - 1; i > 0; i--) { UB.tSrc.value = this.glow[i].texture; UB.uPx.value.set(1 / this.glow[i].width, 1 / this.glow[i].height); fsDraw(this.mUp, this.glow[i - 1]); }
    const e = this.eyes; UF.tHaze.value = this.haze.texture; UF.uHaze.value = Haze.on ? 1 : 0; UF.tScene.value = this.hdr.texture; UF.tGlow.value = this.glow[0].texture; UF.uExpo.value = this.exposure; UF.uEyes.value.set(e.black, e.red, e.hurt, e.flash); UF.uSpeed.value = e.blur; UF.uSeed.value = (UF.uSeed.value + 0.618) % 1;
    // shafts of sunlight: what the clouds and the hills leave of the sun, smeared away from it (only while it is near the view)
    camera.getWorldDirection(_g1); const front = _g1.dot(this.sun); _g1.copy(this.sun).multiplyScalar(1e5).add(camera.position).project(camera); const x = _g1.x * 0.5 + 0.5, y = _g1.y * 0.5 + 0.5, out = Math.max(Math.abs(_g1.x), Math.abs(_g1.y)), k = Q.shafts && front > 0.05 ? ss(2.1, 1.1, out) : 0; UF.uShaft.value = k; if (k > 0) { UR.uSun.value.set(x, y); UR.uAsp.value = this.w / this.h; UR.tScene.value = this.main.depthTexture; UR.tCloud.value = Clouds.out.textures[0]; fsDraw(this.mShaft, this.shaft); } UF.tShaft.value = this.shaft.texture; UF.uSunCol.value.copy(U.uSunE.value); fsDraw(this.mFinal, this.screen);
  }
};
const _g1 = v3();

// ---- scene + clouds. The clouds are drawn small, so the edges of near things pick the cloud sample that saw the same depth ----
const UC = { tScene: { value: null }, tDepth: { value: null }, tCloud: { value: null }, tCloudD: { value: null }, uLow: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(camera.near, camera.far) } };
Gfx.mComp = fsMat(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tScene, tDepth, tCloud, tCloudD; uniform vec2 uLow, uNF;
  float dist(float z) { return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }
  void main() { vec4 c = texture(tScene, vUv); float d = dist(texture(tDepth, vUv).r); vec2 p = vUv * uLow - .5, f = fract(p), b = (floor(p) + .5) / uLow, e = 1. / uLow; vec4 s = vec4(0.); float w = 0.;
    for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1), uv = b + k * e; vec2 g = texture(tCloudD, uv).rg; float q = mix(1. - f.x, f.x, k.x) * mix(1. - f.y, f.y, k.y) + .001, r = abs(g.y - d) / min(max(d, 1.), max(g.y, 1.)); q /= .0004 + r * r;
      // this sample looked further than the thing in this pixel: only the cloud in front of that thing counts
      s += texture(tCloud, uv) * q * (g.y > d * 1.12 ? (1. - smoothstep(.75, 1.25, g.x / d)) : 1.); w += q; }
    s *= smoothstep(2., 16., d) / max(w, 1e-5); o = vec4(c.rgb * (1. - s.a) + s.rgb, 1.); }`, UC);

// ---- glow ----
const UB = { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 1 }, uCut: { value: 1 } };
Gfx.mDown = fsMat(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst, uCut;
  vec3 s(vec2 k) { vec3 c = min(max(texture(tSrc, vUv + k * uPx).rgb, vec3(0.)), vec3(400.)); /* also turns a broken pixel black, so that it can't spread */ if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uCut * .55, uCut * 2.2, l) * .9 + .1; c /= 1. + l * .012 / uCut; } return c; }
  void main() { vec3 c = s(vec2(0.)) * .125; for (int i = 0; i < 4; i++) { vec2 q = vec2(i & 1, i >> 1) * 2. - 1.; c += s(q) * .125 + s(q * 2.) * .03125 + s(vec2(q.x, 0.) * (i < 2 ? 2. : 0.) + vec2(0., q.y) * (i < 2 ? 0. : 2.)) * .0625; } o = vec4(c, 1.); }`, UB);
Gfx.mUp = fsMat(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uPx;
  void main() { vec3 c = texture(tSrc, vUv).rgb * .25; for (int i = 0; i < 4; i++) { vec2 q = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(tSrc, vUv + q * uPx).rgb * .0625; c += texture(tSrc, vUv + (i < 2 ? vec2(q.x, 0.) : vec2(0., i == 2 ? -1. : 1.)) * uPx).rgb * .125; } o = vec4(c * .86, 1.); }`, UB, { blending: THREE.AdditiveBlending, transparent: true });

// ---- shafts of light ----
const UR = { tScene: { value: null }, tCloud: { value: null }, uSun: { value: new THREE.Vector2() }, uAsp: { value: 1.6 } };
Gfx.mShaft = fsMat(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tScene, tCloud; uniform vec2 uSun; uniform float uAsp;
  float open(vec2 p) { if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return .0; vec2 q = (p - uSun) * vec2(uAsp, 1.); float near = exp(-dot(q, q) * 9.); return near * step(.99999, texture(tScene, p).r) * (1. - textureLod(tCloud, p, 0.).a); }
  void main() { vec2 d = (uSun - vUv) / 30. * .92; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0., w = 1.; vec2 p = vUv + d * j; for (int i = 0; i < 30; i++) { s += open(p) * w; w *= .972; p += d; } o = vec4(vec3(s / 19.), 1.); }`, UR);

// ---- the last step: glow, a hint of flare, tone, and what the pilot's body does to the view ----
const UF = { tScene: { value: null }, tGlow: { value: null }, tHaze: { value: null }, uHaze: { value: 0 }, tShaft: { value: null }, uShaft: { value: 0 }, uSunCol: { value: new THREE.Color() }, uExpo: { value: 1 }, uEyes: { value: new THREE.Vector4() }, uSpeed: { value: 0 }, uSeed: { value: 0 }, uPx: { value: new THREE.Vector2() }, uSunUv: { value: v3() }, uFade: { value: 1 }, uGrade: { value: v3(1, 1, 1) } };
Gfx.mFinal = fsMat(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tScene, tGlow, tHaze, tShaft; uniform vec3 uSunCol; uniform float uShaft, uExpo, uSpeed, uSeed, uFade, uHaze; uniform vec4 uEyes; uniform vec2 uPx; uniform vec3 uSunUv, uGrade;
  // the curve films use: soft in the highlights, a little deeper in the shadows (Stephen Hill's fit of ACES)
  vec3 film(vec3 c) { c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
  float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed * 91.7) * 43758.5453); }
  void main() { vec2 q = vUv - .5; float asp = uPx.x / uPx.y, r2 = dot(q * vec2(asp, 1.), q * vec2(asp, 1.)); vec2 at = vUv; if (uHaze > .5) at = clamp(vUv + texture(tHaze, vUv).rg, .001, .999); vec3 c = min(max(texture(tScene, at).rgb, vec3(0.)), vec3(5e4));
    if (uSpeed > .004) { vec3 s = c; float k = 1.; for (int i = 1; i < 7; i++) { float t = float(i) / 6.; s += min(texture(tScene, at - q * t * uSpeed * smoothstep(.02, .55, r2)).rgb, vec3(5e4)); k++; } c = s / k; }
    if (uShaft > 0.) { vec2 e = 1.5 / vec2(textureSize(tShaft, 0)); float s = (texture(tShaft, vUv + e).r + texture(tShaft, vUv - e).r + texture(tShaft, vUv + vec2(e.x, -e.y)).r + texture(tShaft, vUv + vec2(-e.x, e.y)).r) * .25; c += uSunCol * s * s * uShaft * .55; } c += texture(tGlow, vUv).rgb * .055; c *= uExpo * uGrade;
    // greying out: colour goes first, then the edges close in
    float g = uEyes.x, l = dot(c, vec3(.3, .6, .1)); c = mix(c, vec3(l), smoothstep(.05, .7, g)); float rim = length(q * vec2(asp, 1.)) ; c *= 1. - smoothstep(0., .3, g) * smoothstep(mix(1.15, .06, pow(g, .8)), mix(1.35, .34, pow(g, .8)), rim) ; c *= 1. - smoothstep(.86, 1., g) * .9;
    c = mix(c, vec3(.6, .03, .02) * (.3 + l), uEyes.y * .75); c += vec3(.55, .05, .02) * uEyes.z * smoothstep(.12, .75, r2) ; c += uEyes.w;
    c *= 1. - .30 * smoothstep(.18, 1.05, r2); c = film(c * 1.35); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (rnd(gl_FragCoord.xy) - .5) * .012; o = vec4(c * uFade, 1.); }`, UF);

// ---- the sky behind everything, with the sun in it ----
const skyMesh = new THREE.Mesh(fsQuad.m.geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uInv: { value: new THREE.Matrix4() } }, depthWrite: false, depthFunc: THREE.LessEqualDepth,
  vertexShader: `uniform mat4 uInv; out vec3 vD; void main() { gl_Position = vec4(position.xy, 1., 1.); vec4 p = uInv * vec4(position.xy, 1., 1.); vD = p.xyz / p.w - cameraPosition; }`,
  fragmentShader: `precision highp float; in vec3 vD; out vec4 o; ${AIR_GLSL} void main() { vec3 d = normalize(vD); float s = dot(d, uSunDir); vec3 c = skyAt(d); float disc = smoothstep(.99996, .99998, s); c += uSunE * (disc * 900. + pow(max(s, 0.), 5200.) * 2. + pow(max(s, 0.), 260.) * .05) * smoothstep(-.012, .004, d.y); o = vec4(c, 1.); }` }));
skyMesh.frustumCulled = false; skyMesh.renderOrder = 50; skyMesh.onBeforeRender = (r, s, c) => { skyMesh.material.uniforms.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); }; scene.add(skyMesh);
