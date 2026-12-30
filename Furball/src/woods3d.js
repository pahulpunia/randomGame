/* The trees on screen, on the whole map and on a battlefield. Close by they have branches and leaves (two models of each), further off each one is a flat picture
   taken from the side you are looking from, out to two or three kilometres; past that land3d.js paints their crowns on the ground. The woods of the
   map (woods.js) are planted by the graphics card itself: it gets the patches of 8 x 8 squares that are in view and works out from the same two
   tables where each tree stands. The battlefield's trees come as a list. Every tree also throws its shadow on the ground. The files (ground/) are fetched
   with the first fight; without them there are only the painted woods. */
'use strict';
const TREE_GLSL = `${FLIT_GLSL} uniform float uSnow; uniform sampler2D uDet;
  // how much snow lies on a tree at this height (0..1)
  float frost(float y) { return smoothstep(-330., 40., y - uSnow); }
  // no two parts of a wood have quite the same green
  vec3 shadeOf(vec2 w, float tone) { float n = textureLod(uDet, w / 980., 2.).r; return mix(vec3(1.20, 1.05, .70), vec3(.80, .95, 1.06), n) * (.78 + .44 * tone); }`;
/* ---- close by: branches and leaves ---- iA: where, which way it is turned. iB: size, tone, how far it has fallen, which way (or, standing, how deep in the woods it is) */
const TREE_VERT = `precision highp float; precision highp sampler2D; in vec4 iA, iB; in vec2 aUv; in vec4 aK; uniform vec4 uLod; uniform vec3 uShape, uHue; uniform float uNear; ${TREE_GLSL} out vec3 vW, vN; out vec2 vUv, vK; out float vSun, vDark; flat out vec3 vTint; flat out vec3 vFade;
  // lay a tree over
  vec3 felled(vec3 p) { if (iB.z == 0.) return p; vec3 k = vec3(cos(iB.w), 0., sin(iB.w)); float c = cos(iB.z), s = sin(iB.z); return p * c + cross(k, p) * s + k * dot(k, p) * (1. - c); }
  void main() { float s = iB.x, c = cos(iA.w), d = sin(iA.w), q = length(uCam - iA.xyz - vec3(0., uShape.x * s, 0.)) * uLod.w / s, deep = iB.z == 0. ? iB.w : 0.; vec3 p = position * s, n = normal; float top = clamp(position.y / (uShape.x * 2.), 0., 1.); p = vec3(p.x * c + p.z * d, p.y, p.z * c - p.x * d); n = vec3(n.x * c + n.z * d, n.y, n.z * c - n.x * d);
    vec2 sway = sin(uTime * vec2(1.13, .87) + iA.xz * .06 + p.y * .12) + .5 * sin(uTime * vec2(2.3, 1.9) + iA.zx * .11); p.xz += sway * .0035 * p.y * min(p.y, 9.); if (aK.y > .5) p += n * sin(uTime * 4.1 + p.x * 2.7 + p.z * 3.1 + p.y * 1.7) * .022 * s;
    p = felled(p); n = felled(n); vec3 w = iA.xyz + p; vW = w; vN = n; vUv = aUv; vK = aK.xy; vTint = uHue * shadeOf(iA.xz, iB.y); vFade = vec3(uNear > .5 ? vec2(-1., smoothstep(uLod.x * .86, uLod.x, q)) : vec2(1. - smoothstep(uLod.x * .86, uLod.x, q), smoothstep(uLod.y * .86, uLod.y, q)), frost(iA.y));
    // deep in the woods the others keep the light off all but the top
    vDark = mix(1., .30 + .70 * smoothstep(.25, .95, top), deep); vSun = sunOn(w + uSunDir * .5 * s, .6) * hillSun(w) * mix(1., smoothstep(.20, .80, top + (uSunDir.y - .6) * .3), deep * (uShK.x > .5 ? .35 : 1.)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const TREE_FRAG = `precision highp float; precision highp sampler2D; in vec3 vW, vN; in vec2 vUv, vK; in float vSun, vDark; flat in vec3 vTint; flat in vec3 vFade; out vec4 o; uniform sampler2D uLeaves, uBarkT; uniform vec2 uLeaf; uniform vec3 uTint, uBark; uniform float uClear, uSoft; ${FLIT_GLSL}
  void main() { float sp = speck(gl_FragCoord.xy); if (sp > smoothstep(.3, 1., length(vW - uCam) / (vK.y > .5 ? uClear + .01 : min(uClear * .3, 2.4) + .01))) discard; // leaves right in front of the camera would hide everything
    if (sp < vFade.y || sp > 1. - vFade.x && vFade.x > 0.) discard; vec2 uv = vK.y > .5 ? (uLeaf + vec2(clamp(vUv.x, .004, .996), 1. - clamp(vUv.y, .004, .996))) * .5 : vUv, dx = dFdx(vUv), dy = dFdy(vUv); vec3 rel = vW - uCam, V = normalize(-rel), N = normalize(vN), alb; float ao = vK.x, sun = vSun * cloudShade(vW);
    if (vK.y > .5) { vec4 t = textureGrad(uLeaves, uv, dx * .5, dy * .5); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)) * 262144.)), a = t.a * (1. + lod * .3), cover = uSoft > .5 ? clamp((a - .45) / max(fwidth(a), .05) + .5, 0., 1.) : step(.45, a); if (cover < .06) discard;
      alb = t.rgb * uTint * vTint * vec3(.86, .88, .98); ao = (.4 + .6 * ao) * vDark; if (vFade.z > .01) { vec3 g = cross(dFdx(vW), dFdy(vW)); g *= sign(dot(g, V)); float q = speck(floor(vUv * 23.)) - .5; alb *= mix(vec3(1.), vec3(.70, .66, .84), vFade.z); alb = mix(alb, vec3(.78, .81, .87), max(smoothstep(.25, .72, normalize(g).y + q * .8) * .84, smoothstep(.25, .85, vK.x - .30 + q * .6) * .36) * vFade.z * smoothstep(.30, .75, vK.x)); }
      float thru = pow(max(dot(-V, uSunDir), 0.), 3.); vec3 c = lit(alb, N, sun, ao) + uSunE * alb * vec3(1.35, 1.2, .5) * thru * .75 * sun * ao + uSunE * alb * .12 * sun * ao; o = vec4(withAir(c, rel), cover); return; }
    alb = textureGrad(uBarkT, uv, dx, dy).rgb * 2. * uBark; if (dot(N, V) < 0.) N = -N; o = vec4(withAir(lit(alb, N, sun, (.35 + .65 * ao) * vDark), rel), 1.); }`;
/* ---- further off: one flat picture, taken from about where you are standing (8 x 8 of them round the tree, as make-trees.mjs took them) ----
   plant() finds the tree: tAt its foot, how it is turned, its size, tone, how deep in the woods it is, which of two kinds. uKA: per kind the height of its middle, how far
   the picture reaches from there, how wide it is. uKB: sizes from, to, where the models take over, how many pixels its pictures have. */
const PLANT = `vec3 tAt; float tYaw, tS, tTone, tDeep; int tK; uniform vec4 uKA[2], uKB[2], uLod;`;
const FROM_LIST = `in vec2 aC; in vec4 iA, iB; ${PLANT} bool plant() { tAt = iA.xyz; tYaw = iA.w; tS = iB.x; tTone = iB.y; tDeep = iB.z == 0. ? iB.w : 0.; tK = 0; return iB.z <= .3 && tS > .01; }`;
// uWood: how far, where they begin to get fewer, how many are left at the far end, how often the first kind. uPick: which number of uGrow (1 for that one), which layer
const FROM_MAP = `in vec4 aC; in vec2 iP; ${PLANT} uniform sampler2D uSeeds, uGrow, uH; uniform vec4 uWood, uPick;
  float landAt(vec2 w) { float h = max(0., dot(textureLod(uH, w / MAPSIZE + .5, 0.).rg, vec2(1.))), k = fieldShare(w); if (k > 0.) h = mix(h, fieldAt(w, 0.), k); return h; }
  bool plant() { vec2 c = iP + aC.zw; int l = int(uPick.w), i = int(c.x) + l * 100, j = int(c.y) + l * 64; vec4 r = texelFetch(uSeeds, ivec2(i & 255, j & 255), 0); vec2 g = (c + .1 + r.xy * .8) * 8.; float th = dot(textureLod(uGrow, g / MAPSIZE + .5, 0.).rgb, uPick.xyz), p = r.w + .004; if (p >= th) return false;
    // further off there are fewer and bigger ones, and at the very end they shrink into the painted woods
    tAt = vec3(g.x, landAt(g) - .2, g.y); if (tAt.y < .4) return false; float far = length(tAt - uCam) * uLod.w; if (far > uWood.x) return false; float keep = mix(1., uWood.z, smoothstep(uWood.y, uWood.x, far)), left = th * keep - p; if (left <= 0.) return false; int q = int(r.x * 255. + .5) * 7 + int(r.y * 255. + .5) * 13; tK = float(q & 255) / 256. < uWood.w ? 0 : 1;
    vec4 B = uKB[tK]; tS = mix(B.x, B.y, r.z) * (.72 + .28 * smoothstep(0., .5, th)) * (.55 + .45 * min(1., (th - p) / .08)) * (keep > .999 ? 1. : min(1., left / .04) * inversesqrt(keep)) * (1. - smoothstep(.86, 1., far / uWood.x)); tYaw = (r.x * 3. + r.z) * 6.2831853; tTone = r.y; tDeep = th; return tS > .03; }`;
const CARD_GLSL = `
  vec3 unfold(vec2 c) { vec2 q = c / 7. * 2. - 1.; float a = (q.x + q.y) * .5, b = (q.y - q.x) * .5; return normalize(vec3(a, 1. - abs(a) - abs(b), b)); }
  void side(vec3 v, float y, out vec3 rt, out vec3 up, out vec3 f, out vec2 cell) { float c = cos(y), d = sin(y); vec3 t = vec3(v.x * c - v.z * d, max(v.y, .0), v.x * d + v.z * c); t /= abs(t.x) + abs(t.y) + abs(t.z); cell = floor(clamp(vec2(t.x - t.z, t.x + t.z) * .5 + .5, 0., 1.) * 7. + .5); f = unfold(cell); rt = abs(f.y) > .999 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), f)); up = cross(f, rt); mat3 R = mat3(vec3(c, 0., -d), vec3(0., 1., 0.), vec3(d, 0., c)); rt = R * rt; up = R * up; f = R * f; }`;
const PIC_GLSL = `uniform sampler2D uFar, uFar2; uniform vec4 uKB[2];
  vec4 picture(vec2 uv, float k) { float px = k < .5 ? uKB[0].w : uKB[1].w; vec2 dx = dFdx(uv) * px, dy = dFdy(uv) * px; float lod = clamp(.5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-9), 0., 4.); vec4 t = k < .5 ? textureLod(uFar, uv, lod) : textureLod(uFar2, uv, lod); t.a *= 1. + lod * .35; return t; }`;
const cardVert = from => `precision highp float; precision highp sampler2D; ${TREE_GLSL} ${from} ${CARD_GLSL} uniform vec3 uHue[2]; out vec2 vUv, vQ; out float vSun; flat out vec4 vK; flat out vec3 vR, vU, vF, vTint; out vec3 vT, vHz;
  void main() { gl_Position = vec4(0., 0., 2., 1.); vUv = vec2(0.); vQ = vec2(0.); vSun = 0.; vK = vec4(0.); vR = vec3(0.); vU = vec3(0.); vF = vec3(0.); vTint = vec3(0.); vT = vec3(0.); vHz = vec3(0.); if (!plant()) return;
    vec4 K = uKA[tK]; vec3 c = tAt + vec3(0., K.x * tS, 0.), rt, up, f; float q = length(uCam - c) * uLod.w / tS, end = uKB[tK].z * uLod.y; if (q < end * .84) return; vec2 cell; side(normalize(uCam - c), tYaw, rt, up, f, cell); vec3 w = c + (rt * aC.x + up * aC.y) * K.y * tS, rel = w - uCam;
    vQ = aC.xy; vUv = (cell + vec2(aC.x * .5 + .5, .5 - aC.y * .5)) / 8.; vR = rt; vU = up; vF = f; vK = vec4(smoothstep(end * .86, end, q), float(tK), tDeep, frost(tAt.y)); vTint = uHue[tK] * shadeOf(tAt.xz, tTone);
    vSun = sunOn(c + rt * aC.x * 2. * tS + vec3(0., aC.y * K.x * .8 * tS, 0.) + uSunDir * K.z * tS, .6) * hillSun(c) * cloudShade(c); vT = airT(rel); vHz = hazeAt(rel) * (1. - vT); w.y -= dot(rel.xz, rel.xz) * 7.86e-8; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const CARD_FRAG = `precision highp float; precision highp sampler2D; in vec2 vUv, vQ; in float vSun; flat in vec4 vK; flat in vec3 vR, vU, vF, vTint; in vec3 vT, vHz; out vec4 o; uniform float uSoft; ${FLIT_GLSL} ${PIC_GLSL}
  void main() { vec4 t = picture(vUv, vK.y); float cover = uSoft > .5 ? clamp((t.a - .42) / max(fwidth(t.a), .04) + .5, 0., 1.) : step(.42, t.a); if (cover < .06 || speck(gl_FragCoord.xy) > vK.x) discard;
    // a crown is round: lit from the sun's side, dark below and inside. In the woods only the tops get the sun
    float r = min(1., dot(vQ, vQ) * 1.35), deep = vK.z, high = vQ.y * .5 + .5; vec3 N = normalize(vR * vQ.x + vU * vQ.y + vF * sqrt(1. - r) * .8 + vec3(0., .4, 0.)), V = vF, alb = t.rgb * vTint; float lum = t.g / (t.g + .075); vec3 L = vec3(.3, .6, .1);
    if (vK.w > .01) { alb *= mix(vec3(1.), vec3(.70, .66, .84), vK.w); alb = mix(alb, vec3(.62, .65, .71), vK.w * smoothstep(.44, .80, lum + N.y * .26 + (high - .5) * .22) * .74); }
    float ao = mix(.62 + .38 * high, .22 + .78 * smoothstep(.15, .85, high), deep) * (.55 + .75 * lum), sun = vSun * mix(1., smoothstep(.12, .62, high + (uSunDir.y - .6) * .35), deep) * (.70 + .5 * lum);
    float thru = pow(max(dot(-V, uSunDir), 0.), 3.); vec3 c = lit(alb, N, sun, ao) + uSunE * alb * vec3(1.35, 1.2, .5) * thru * .6 * sun + uSunE * alb * .12 * sun; o = vec4(c * vT + vHz, cover); }`;
/* The shadow on the ground: the picture from the sun's side laid along the sun's rays onto the slope the tree stands on. It takes the sunlight off whatever is there already.
   Close to the camera on a battlefield the shadow maps do this better (field3d.js), so it begins where they end. */
const castVert = from => `precision highp float; precision highp sampler2D; ${FLIT_GLSL} ${from} ${CARD_GLSL} uniform vec2 uCast; out vec2 vUv; flat out float vK; out vec3 vDim;
  void main() { gl_Position = vec4(0., 0., 2., 1.); vUv = vec2(0.); vK = 0.; vDim = vec3(1.); if (!plant()) return; float D = length(tAt - uCam), out_ = D * uLod.w; if (out_ > uCast.y) return; vec2 u = tAt.xz / MAPSIZE + .5; float k = fieldShare(tAt.xz); vec2 g = textureLod(uN, u, 0.).rg; if (k > 0.) g = mix(g, textureLod(uFN, fieldUv(tAt.xz), 1.).rg, k); vec3 n = vec3(g.x * 2. - 1., 0., g.y * 2. - 1.); n.y = sqrt(max(.05, 1. - dot(n.xz, n.xz)));
    float nl = dot(n, uSunDir), sun = hillSun(tAt + vec3(0., 4., 0.)) * cloudShade(tAt), much = sun * smoothstep(.06, .20, nl) * smoothstep(.10, .26, uSunDir.y) * (1. - smoothstep(uCast.y * .7, uCast.y, out_)) * (uShK.x > .5 ? smoothstep(uCast.x * .8, uCast.x, D) : 1.) * (1. - smoothstep(.35, .80, tDeep)); if (much < .02) return;
    vec4 K = uKA[tK]; vec3 c = tAt + vec3(0., K.x * tS + .25, 0.), rt, up, f; vec2 cell; side(uSunDir, tYaw, rt, up, f, cell); vec3 p = c + (rt * aC.x + up * aC.y) * K.y * tS, w = p - uSunDir * (dot(p - tAt - vec3(0., .35, 0.), n) / max(nl, .06)), rel = w - uCam;
    vUv = (cell + vec2(aC.x * .5 + .5, .5 - aC.y * .5)) / 8.; vK = float(tK); vec3 sky = uAmb * 1.3, all = uSunE * nl * sun + sky; vDim = mix(vec3(1.), mix(vec3(1.), sky / all, much * .80), airT(rel));
    // (pulled a little towards the eye, so that the ground itself doesn't hide it)
    w.y -= dot(rel.xz, rel.xz) * 7.86e-8; vec4 a = projectionMatrix * viewMatrix * vec4(w, 1.), b = projectionMatrix * viewMatrix * vec4(w - normalize(rel) * min(D * .06, 7.), 1.); gl_Position = vec4(a.xy, b.w > .1 ? b.z / b.w * a.w : a.z, a.w); }`;
const CAST_FRAG = `precision highp float; precision highp sampler2D; in vec2 vUv; flat in float vK; in vec3 vDim; out vec4 o; ${PIC_GLSL} void main() { float a = smoothstep(.12, .75, picture(vUv, vK).a); if (a < .02) discard; o = vec4(mix(vec3(1.), vDim, a), 1.); }`;
// and for the shadow maps: turned to the sun
const shadeVert = from => `precision highp float; precision highp sampler2D; ${FLIT_GLSL} ${from} ${CARD_GLSL} out vec2 vUv; flat out float vK; void main() { gl_Position = vec4(0., 0., 2., 1.); vUv = vec2(0.); vK = 0.; if (!plant()) return; vec4 K = uKA[tK]; vec3 c = tAt + vec3(0., K.x * tS, 0.), rt, up, f; vec2 cell; side(uSunDir, tYaw, rt, up, f, cell); vUv = (cell + vec2(aC.x * .5 + .5, .5 - aC.y * .5)) / 8.; vK = float(tK); gl_Position = projectionMatrix * viewMatrix * vec4(c + (rt * aC.x + up * aC.y) * K.y * tS, 1.); }`;
const TSHADE_FRAG = `precision highp float; precision highp sampler2D; in vec2 vUv; flat in float vK; out vec4 o; uniform sampler2D uFar, uFar2; void main() { if ((vK < .5 ? textureLod(uFar, vUv, 0.) : textureLod(uFar2, vUv, 0.)).a < .4) discard; o = vec4(1.); }`;

/* What their leaves are multiplied with: the photographs are of leaves held up to the light, a wood is darker and not so green. */
const TREE_HUE = { oak: [0.76, 0.59, 0.84], ash: [0.68, 0.53, 0.74], bush: [0.84, 0.62, 1.0], pine: [0.64, 0.62, 1.05], pine2: [0.66, 0.64, 1.1], dry: [0.62, 0.66, 0.62], scrub: [0.72, 0.74, 0.80] };
const Woods3D = {
  group: new THREE.Group(), kinds: {}, layers: [], on: false, T: null, at: v3(1e9, 0, 0), look: v3(), zoom: 1, dirty: true,
  // ---- files ----
  async bitmap(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); },
  tex(im, o = {}) { const t = new THREE.Texture(im); Object.assign(t, { flipY: false, premultiplyAlpha: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace, needsUpdate: true }, o); return t; },
  files() {
    return this.got || (this.got = (async () => {
      const r = await fetch(later('ground/trees.bin')); if (!r.ok) throw new Error('trees.bin ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), at = 8 + n, T = {};
      for (const [k, h] of Object.entries(H)) T[k] = { ...h, lod: h.lod.map(L => { const P = new Int16Array(b, at + L.p, L.nv * 3), N = new Int8Array(b, at + L.n, L.nv * 3), UV = new Int16Array(b, at + L.u, L.nv * 2), A = new Uint8Array(b, at + L.a, L.nv), I = new Uint16Array(b, at + L.i, L.ni), p = new Float32Array(L.nv * 3), nn = new Int8Array(L.nv * 4), uv = new Float32Array(L.nv * 2), a = new Uint8Array(L.nv * 4); for (let i = 0; i < L.nv; i++) { p[i * 3] = P[i * 3] * L.k; p[i * 3 + 1] = P[i * 3 + 1] * L.k; p[i * 3 + 2] = P[i * 3 + 2] * L.k; nn[i * 4] = N[i * 3]; nn[i * 4 + 1] = N[i * 3 + 1]; nn[i * 4 + 2] = N[i * 3 + 2]; uv[i * 2] = UV[i * 2] / 1024; uv[i * 2 + 1] = UV[i * 2 + 1] / 1024; const leaf = A[i] >= 128; a[i * 4] = leaf ? (A[i] - 128) * 2 : A[i] * 2; a[i * 4 + 1] = leaf ? 255 : 0; } return { p: new THREE.BufferAttribute(p, 3), n: new THREE.BufferAttribute(nn, 4, true), uv: new THREE.BufferAttribute(uv, 2), a: new THREE.BufferAttribute(a, 4, true), i: new THREE.BufferAttribute(I.slice(), 1) }; }) };
      const [lv, bk] = await Promise.all([this.bitmap(later('ground/leaves.webp')), this.bitmap(later('ground/bark.webp'))]); this.leaves = this.tex(lv, { anisotropy: 4 }); this.barkT = this.tex(bk, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }); this.T = T; scene.add(this.group);
    })().catch(e => { this.got = null; throw e; }));
  },
  // one kind of tree: its pictures, and room for the models of those that are near
  kind(k) {
    if (this.kinds[k]) return this.kinds[k]; const T = this.T[k], small = T.h < 4 ? 0.45 : 1, K = this.kinds[k] = { k, T, small, L: [], wild: [], near: [], A: new THREE.Vector4(T.cen, T.R, T.wide * 0.75, 0), pic: { value: null }, px: 1024, hue: v3(...TREE_HUE[k]) };
    K.u = Object.assign({ uLod: { value: new THREE.Vector4(30, 105, 0, 1) }, uShape: { value: v3(T.cen, T.R, T.wide * 0.75) }, uHue: { value: K.hue }, uLeaves: { value: this.leaves }, uBarkT: { value: this.barkT }, uLeaf: { value: new THREE.Vector2(T.leaf & 1, T.leaf >> 1) }, uTint: { value: v3(...T.tint) }, uBark: { value: v3(...T.bark) }, uDet: Land3D.uni.uDet, uSoft: this.uSoft }, FU, U);
    K.come = this.bitmap(later(`ground/far-${k}.webp`)).then(im => { K.pic.value = this.tex(im, { anisotropy: 1 }); K.px = im.width; });
    T.lod.forEach((g, i) => { const cap = i ? 2400 : 420, q = new THREE.InstancedBufferGeometry(), [A, B] = this.room(cap); q.setAttribute('position', g.p); q.setAttribute('normal', g.n); q.setAttribute('aUv', g.uv); q.setAttribute('aK', g.a); q.setIndex(g.i); q.setAttribute('iA', A); q.setAttribute('iB', B); q.instanceCount = 0; K.near.push({ m: this.mesh(q, this.mat(TREE_VERT, TREE_FRAG, { ...K.u, uNear: { value: i ? 0 : 1 } }), 14), A, B, cap }); }); return K;
  },
  uSoft: { value: 1 }, uCast: { value: new THREE.Vector2(215, 1400) },
  room(n, st) { return [0, 1].map(() => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); if (!st) a.setUsage(THREE.DynamicDrawUsage); return a; }); },
  mat(v, f, u, o = {}) { const m = new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide }, o)); if (!o.transparent && !('colorWrite' in o)) m.alphaToCoverage = true; return m; },
  mesh(g, m, order, to = this.group) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; to.add(q); return q; },
  // the three drawings of a lot of flat trees: themselves, their shadows on the ground, and what the shadow maps see
  cards(g, from, u, shadeG = g) {
    const M = [this.mesh(g, this.mat(cardVert(from), CARD_FRAG, u), 16), this.mesh(g, this.mat(castVert(from), CAST_FRAG, u, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 9)]; M.push(this.mesh(shadeG, this.mat(shadeVert(from), TSHADE_FRAG, u, { colorWrite: false }), 0, Field3D.scene)); return M;
  },
  lookOf(Ks, sizes) { return { uKA: { value: Ks.map(K => K.A) }, uKB: { value: Ks.map((K, i) => new THREE.Vector4(sizes[i][0], sizes[i][1], K.small, K.px)) }, uHue: { value: Ks.map(K => K.hue) }, uFar: Ks[0].pic, uFar2: Ks[1].pic, uLod: { value: new THREE.Vector4(30, 105, 0, 1) }, uDet: Land3D.uni.uDet, uSoft: this.uSoft, uCast: this.uCast }; },

  // ---- the woods of a map ----
  async begin(map) {
    this.hy = null; if (this.map === map) { this.on = true; this.group.visible = true; this.dirty = true; return; } await this.files(); this.clear(); const P = WOODS.PLANTS[MAPS[map].kind]; if (!this.uSeeds) { const t = new THREE.DataTexture(WOODS.seeds, 256, 256, THREE.RGBAFormat, THREE.UnsignedByteType); Object.assign(t, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, needsUpdate: true }); this.uSeeds = { value: t }; }
    const all = [...new Set(P.flatMap(L => L.k))].map(k => this.kind(k)); await Promise.all(all.map(K => K.come)); const c = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) c.push(-1, -1, i, j, 1, -1, i, j, 1, 1, i, j, -1, 1, i, j); const aC = new THREE.Float32BufferAttribute(c, 4), ix = []; for (let i = 0; i < 64; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    this.layers = P.map((L, l) => {
      const Ks = L.k.map(k => this.kind(k)), u = Object.assign(this.lookOf(Ks, L.s), { uSeeds: this.uSeeds, uGrow: Land3D.uni.uGrow, uWood: { value: new THREE.Vector4(2000, 900, 0.5, L.first) }, uPick: { value: new THREE.Vector4(l === 0 ? 1 : 0, l === 1 ? 1 : 0, l === 2 ? 1 : 0, l) } }, FU, U), geo = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', aC); g.setAttribute('aC', aC); g.setIndex(ix); const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', a); g.instanceCount = 0; return g; }, g = geo(9000), s = geo(400);
      return { l, L, Ks, u, g, s, m: this.cards(g, FROM_MAP, u, s) };
    }); this.map = map; this.on = true; this.group.visible = true; this.dirty = true;
  },
  off() { this.on = false; this.group.visible = false; const u = Land3D.uni; if (u) { u.uReach.value.set(-1, 0, -1, 0); u.uCastAt.value = 0; } },
  clear() { for (const L of this.layers) this.drop(L.m, L.g, L.s); this.layers = []; this.map = null; },
  drop(M, ...G) { for (const m of M) { m.parent.remove(m); m.material.dispose(); } for (const g of G) g.dispose(); },
  // ---- the battlefield's own ----
  async field(trees, kind) {
    await this.files(); this.unfield(); const by = {}; for (const t of trees) (by[t.k] = by[t.k] || []).push(t); await Promise.all(Object.keys(by).map(k => this.kind(k).come));
    for (const [k, L] of Object.entries(by)) { const K = this.kind(k), g = new THREE.InstancedBufferGeometry(), [A, B] = this.room(L.length, true); g.setAttribute('position', QUAD.p); g.setAttribute('aC', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex(QUAD.i); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = L.length; const u = Object.assign(this.lookOf([K, K], [[1, 1], [1, 1]]), FU, U); K.L = L; K.far = { A, B, g, u, m: this.cards(g, FROM_LIST, u) }; L.forEach((t, i) => { t.n = i; t.K = K; this.put(K.far, i, t); }); } this.dirty = true;
  },
  unfield() { for (const K of Object.values(this.kinds)) { if (K.far) { this.drop(K.far.m, K.far.g); K.far = null; } K.L = []; } },
  put(b, i, t) { const A = b.A.array, B = b.B.array; A[i * 4] = t.x; A[i * 4 + 1] = t.y; A[i * 4 + 2] = t.z; A[i * 4 + 3] = t.yaw; B[i * 4] = t.gone ? 0.001 : t.s; B[i * 4 + 1] = t.tone === undefined ? hash2(t.x, t.z) : t.tone; B[i * 4 + 2] = t.fall || 0; B[i * 4 + 3] = t.fall ? t.dir || 0 : t.deep || 0; },
  // a new battle: all of them stand again
  renew() { for (const K of Object.values(this.kinds)) if (K.far) { K.L.forEach((t, i) => this.put(K.far, i, t)); for (const a of [K.far.A, K.far.B]) { a.clearUpdateRanges(); a.needsUpdate = true; } } this.dirty = true; },
  // a tree that fell, or is falling right now
  touch(t) { this.dirty = true; const K = t.K; if (!K || !K.far) return; this.put(K.far, t.n, t); K.far.B.clearUpdateRanges(); K.far.B.needsUpdate = true; },

  // ---- every frame: which patches are in view, which trees are near enough for branches ----
  // the patches round a place, nearest first
  order(R) { const n = Math.ceil(R / 64) + 1; if (this.ordN >= n) return this.ord; const L = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = Math.hypot(i, j); if (d <= n) L.push([i, j, d]); } L.sort((a, b) => a[2] - b[2]); this.ordN = n; return this.ord = { i: Int16Array.from(L, q => q[0]), j: Int16Array.from(L, q => q[1]), d: Float32Array.from(L, q => q[2] * 64) }; },
  // the middle of a patch and how far it reaches up and down from there
  lie(a, b) { const H = this.hy || (this.hy = new Map()), k = (a & 4095) << 12 | b & 4095; let q = H.get(k); if (q === undefined) { const x = a * 64, z = b * 64, h = [groundAt(x, z), groundAt(x + 64, z), groundAt(x, z + 64), groundAt(x + 64, z + 64), groundAt(x + 32, z + 32)], lo = Math.min(...h), hi = Math.max(...h) + 14; if (H.size > 60000) H.clear(); H.set(k, q = [(lo + hi) / 2, 47 + (hi - lo) / 2]); } return q; },
  update(cam) {
    const on = this.on && !!WOODS.grow, F = Field3D.on; if (!on && !F) return; const Q = Gfx.q, W = Q.woods, P = cam.position, zoom = Math.tan(cam.fov * DEG / 2) / Math.tan(30 * DEG), T = Q.trees || 0.3, f = cam.getWorldDirection(_w3a); this.uSoft.value = Q.msaa ? 1 : 0;
    if (!this.dirty && this.at.distanceToSquared(P) < 0.3 && this.look.dot(f) > 0.99995 && Math.abs(zoom / this.zoom - 1) < 0.02 && this.was === Q) return; this.dirty = false; this.was = Q; this.at.copy(P); this.look.copy(f); this.zoom = zoom;
    const far = Math.max(zoom, 0.5), R = W.r / far, R1 = Math.min(W.r * 0.32, 760) / far, n0 = 30 * (0.6 + 0.5 * T), n1 = 105 * (0.6 + 0.5 * T); this.uCast.value.set(215, Q.trees ? 700 + 700 * Q.trees : 0); Land3D.uni.uCastAt.value = on ? this.uCast.value.y * 0.7 / zoom : 0; Land3D.uni.uReach.value.set(on ? R * 0.80 : -1, on ? R : 0, on ? R1 * 0.7 : -1, on ? R1 : 0); for (const K of Object.values(this.kinds)) { K.u.uLod.value.set(n0 * K.small, n1 * K.small, 0, zoom); if (K.far) { K.far.u.uLod.value.set(n0, n1, 0, zoom); for (const m of K.far.m) m.visible = F; K.far.m[1].visible = F && this.uCast.value.y > 0; } K.wild.length = 0; }
    // the four sides of what the camera sees
    const S = _w3s; cam.updateMatrixWorld(); _w3m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = _w3m.elements; for (let i = 0; i < 4; i++) { const k = i >> 1, s = i & 1 ? -1 : 1, a = e[3] + s * e[k], b = e[7] + s * e[4 + k], c = e[11] + s * e[8 + k], d = e[15] + s * e[12 + k], l = 1 / Math.hypot(a, b, c); S[i * 4] = a * l; S[i * 4 + 1] = b * l; S[i * 4 + 2] = c * l; S[i * 4 + 3] = d * l; }
    const seen = (x, y, z, r) => { for (let i = 0; i < 16; i += 4) if (S[i] * x + S[i + 1] * y + S[i + 2] * z + S[i + 3] < -r) return false; return true; };
    if (on) { const a0 = Math.floor(P.x / 64), b0 = Math.floor(P.z / 64), O = this.order(R), near = n1 * 2.1 / Math.max(zoom, 0.12), c = F ? _w3b.copy(P).addScaledVector(f, zoom < 0.5 ? Math.min(900, 190 / zoom) : 175) : null;
      for (const L of this.layers) { const A = L.g.attributes.iP, X = A.array, B = L.s.attributes.iP, Y = B.array, l = L.l, small = l === 1, RL = small ? R1 : R, u = L.u; let n = 0, m = 0; u.uLod.value.set(n0, n1, 0, zoom); u.uWood.value.set(W.r * (small ? R1 / R : 1) * (zoom / far), W.r * (small ? 0.6 * R1 / R : 0.34) * (zoom / far), small ? 0.6 : W.k, L.L.first);
        for (let i = 0; i < O.i.length; i++) { if (O.d[i] > RL + 50) break; const a = a0 + O.i[i], b = b0 + O.j[i]; if (!WOODS.full(l, a, b)) continue; const [y, r] = this.lie(a, b), x = a * 64 + 32, z = b * 64 + 32, dy = y - P.y; if (c && m < 400 && Math.hypot(x - c.x, z - c.z) < 385) { Y[m * 2] = a * 8; Y[m * 2 + 1] = b * 8; m++; } if (O.d[i] * O.d[i] + dy * dy > (RL + 70) ** 2 || !seen(x, y, z, r + 10) || n >= 9000) continue; X[n * 2] = a * 8; X[n * 2 + 1] = b * 8; n++; if (O.d[i] < near + 50) for (const t of WOODS.patch(l, a, b)) { const K = this.kinds[t.k]; if (K) { t.K = K; K.wild.push(t); } } }
        L.g.instanceCount = n; L.s.instanceCount = m; L.m[0].visible = n > 0; L.m[1].visible = n > 0 && this.uCast.value.y > 0; L.m[2].visible = m > 0; for (const [a, k] of [[A, n], [B, m]]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 2); a.needsUpdate = k > 0; } } }
    this.sort(P, f, zoom, Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * DEG / 2) * Math.hypot(1, cam.aspect)) + 0.12)), n0, n1, F);
  },
  sort(P, f, zoom, wide, n0, n1, F) {
    for (const K of Object.values(this.kinds)) {
      const [a, b] = K.near, l0 = n0 * K.small, l1 = n1 * K.small, hy = K.T.cen; let i = 0, j = 0; for (const M of F ? [K.L, K.wild] : [K.wild]) for (const t of M) { if (t.gone) continue; const dx = t.x - P.x, dy = t.y + hy * t.s - P.y, dz = t.z - P.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), q = d * zoom / t.s; if (q > l1 && !t.fall || q > l1 * 4) continue; if (d > 14 && dx * f.x + dy * f.y + dz * f.z < d * wide - 9) continue; if (q < l0 && i < a.cap) this.put(a, i++, t); if (q > l0 * 0.84 && j < b.cap) this.put(b, j++, t); }
      a.m.geometry.instanceCount = i; b.m.geometry.instanceCount = j; for (const [x, n] of [[a, i], [b, j]]) { x.m.visible = n > 0; for (const q of [x.A, x.B]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = n > 0; } }
    }
  }
};
const _w3a = v3(), _w3b = v3(), _w3m = new THREE.Matrix4(), _w3s = new Float32Array(16);
