/* Drawing the ground and the sea, out to the horizon. The mesh is a set of square rings round the camera, each twice as coarse as the one
   inside it, lifted to the heights on the graphics card; the shader decides what grows where and draws water wherever the land is below 0.
   In a ground battle there are three more rings inside, down to 2.25 m, that follow the battlefield's own ground, and photographs of real grass,
   earth and rock show up close by (landFrag(true)). */
'use strict';
const Land3D = {
  mesh: null, uni: null,
  setGrid(G, deep = this.deep || 0) {
    G = G >> 3 << 3; if (this.G === G && this.deep === deep) return; this.G = G; this.deep = deep; const L = 7 + deep, P = [], I = [], h = G / 2, hole = G / 4 - 1;
    for (let l = 0; l < L; l++) {
      const at = P.length / 3; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) P.push(i, j, l);
      for (let j = -h; j < h; j++) for (let i = -h; i < h; i++) { if (l && i >= -hole && i < hole && j >= -hole && j < hole) continue; const a = at + (j + h) * (G + 1) + i + h, b = a + 1, c = a + G + 1, d = c + 1; if ((i + j) & 1) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { this.make(g); } this.uni.uGrid.value.set(18 / 2 ** deep, G / 2);
  },
  make(g) {
    this.detail(); const D = this.det;
    this.uni = Object.assign({ uGrid: { value: new THREE.Vector2(18, 88) }, uH: { value: null }, uN: { value: null }, uRiv: { value: null }, uDet: { value: D.a }, uDetN: { value: D.n }, uKind: { value: 0 }, uSnow: { value: 1000 }, uLodK: { value: 0 }, uMid: { value: new THREE.Vector2() } }, FU, U);
    const mat = this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, vertexShader: landVert(false), fragmentShader: landFrag(false) }); this.matF = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, vertexShader: landVert(true), fragmentShader: landFrag(true) });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh);
  },
  // heights and normals as textures the card can blend between (a height is split in two halves so that half precision is enough)
  load() {
    const L = LAND, M = L.M, H = L.H, N = L.N, m = M - 1, half = THREE.DataUtils.toHalfFloat, hd = new Uint16Array(M * M * 2), nd = new Uint8Array(M * M * 4), cell = L.S / M, r = M / N;
    const HT = new Uint16Array(1024); for (let i = 0; i < 1024; i++) HT[i] = half(i * 4 - 64); const LT = new Uint16Array(4097); for (let i = 0; i <= 4096; i++) LT[i] = half(i / 1024 - 2);
    for (let i = 0; i < M * M; i++) { const h = Math.max(-60, H[i]), q = Math.round(h / 4); hd[i * 2] = HT[q + 16]; hd[i * 2 + 1] = LT[clamp(Math.round((h - q * 4 + 2) * 1024), 0, 4096)]; }
    for (let y = 0; y < M; y++) { const u = (y - 1 & m) * M, d = (y + 1 & m) * M, o = y * M, vy = (y + 0.5) / r - 0.5, j0 = Math.floor(vy), fy = vy - j0, A = (j0 & N - 1) * N, B = (j0 + 1 & N - 1) * N; for (let x = 0; x < M; x++) { const i = o + x, gx = (Math.max(0, H[o + (x + 1 & m)]) - Math.max(0, H[o + (x - 1 & m)])) / (2 * cell), gz = (Math.max(0, H[d + x]) - Math.max(0, H[u + x])) / (2 * cell), k = 1 / Math.sqrt(1 + gx * gx + gz * gz), vx = (x + 0.5) / r - 0.5, i0 = Math.floor(vx), fx = vx - i0, e = i0 & N - 1, g = i0 + 1 & N - 1, mixed = f => (f[A + e] * (1 - fx) + f[A + g] * fx) * (1 - fy) + (f[B + e] * (1 - fx) + f[B + g] * fx) * fy; nd[i * 4] = 127.5 - gx * k * 127; nd[i * 4 + 1] = 127.5 - gz * k * 127; nd[i * 4 + 2] = clamp(mixed(L.ao) * 200, 0, 255); nd[i * 4 + 3] = 255 * ss(-16, 10, Math.max(0, H[i]) - mixed(L.shade)); } }
    const T = (d, f, t, o = {}) => { const x = Object.assign(new THREE.DataTexture(d, M, M, f, t), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }, o); x.needsUpdate = true; return x; };
    for (const k of ['uH', 'uN', 'uRiv']) if (this.uni[k].value) this.uni[k].value.dispose();
    this.uni.uH.value = T(hd, THREE.RGFormat, THREE.HalfFloatType); this.uni.uN.value = T(nd, THREE.RGBAFormat, THREE.UnsignedByteType, { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
    const rv = new THREE.DataTexture(L.riv, N, N, THREE.RedFormat, THREE.UnsignedByteType); Object.assign(rv, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true }); this.uni.uRiv.value = rv;
    this.uni.uKind.value = MAPS[L.map].kind; L.fresh = false;
  },
  // small repeating patterns: soft noise, tree crowns, broken rock, grain; and the bumps of rock, crowns and water
  detail() {
    const K = 512, a = tileNoise(K, 3, 4, 7), g = tileNoise(K, 9, 64, 3), rk = new Float32Array(K * K), cr = new Float32Array(K * K), wv = tileNoise(K, 21, 12, 4), r1 = tileNoise(K, 31, 6, 6), r2 = tileNoise(K, 37, 10, 5);
    for (let i = 0; i < K * K; i++) rk[i] = 1 - Math.abs(r1[i] * 2 - 1) * 1.5 - Math.abs(r2[i] * 2 - 1) * 0.7;
    const C = 44, r = rng(77), px = new Float32Array(C * C * 3); for (let i = 0; i < C * C; i++) { px[i * 3] = r(); px[i * 3 + 1] = r(); px[i * 3 + 2] = 0.55 + r() * 0.45; }
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const u = x / K * C, v = y / K * C, i = Math.floor(u), j = Math.floor(v); let b = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = ((j + q + C) % C * C + (i + p + C) % C) * 3, dx = i + p + px[k] - u, dy = j + q + px[k + 1] - v, d = (dx * dx + dy * dy) / (px[k + 2] * px[k + 2] * 0.62); if (d < 1) b = Math.max(b, Math.sqrt(1 - d) * px[k + 2]); } cr[y * K + x] = b; }
    const A = new Uint8Array(K * K * 4), B = new Uint8Array(K * K * 4), m = K - 1, nor = (f, x, y, k, o, at) => { B[o + at] = clamp(127.5 + (f[y * K + (x - 1 & m)] - f[y * K + (x + 1 & m)]) * k, 0, 255); B[o + at + 1] = clamp(127.5 + (f[(y - 1 & m) * K + x] - f[(y + 1 & m) * K + x]) * k, 0, 255); };
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const i = y * K + x, o = i * 4; A[o] = clamp((a[i] - 0.5) * 420 + 127, 0, 255); A[o + 1] = cr[i] * 255; A[o + 2] = clamp(rk[i] * 200 + 90, 0, 255); A[o + 3] = clamp((g[i] - 0.5) * 420 + 127, 0, 255); nor(rk, x, y, 420, o, 0); nor(wv, x, y, 900, o, 2); }
    const T = d => { const t = new THREE.DataTexture(d, K, K, THREE.RGBAFormat); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true }); return t; }; this.det = { a: T(A), n: T(B) };
  },
  // mid: where the finest rings are, if not round the camera (looking through a sight: round what you look at)
  mid: null,
  update() { if (LAND.fresh && LAND.shade) this.load(); this.mesh.visible = !!this.uni.uH.value; const f = FIELD.on; this.mesh.material = f ? this.matF : this.mat; this.setGrid(this.G, f ? 3 : 0); const m = this.mid || camera.position; this.uni.uMid.value.set(m.x, m.z); this.uni.uLodK.value = Math.log2(this.uni.uGrid.value.x / (LAND.S / LAND.M)); }
};
const landVert = field => `
  precision highp float; precision highp sampler2D; uniform vec2 uGrid; uniform sampler2D uH; uniform vec3 uCam; uniform vec2 uMid; uniform float uLodK; out vec3 vW; ${field ? FIELD_GLSL : ''}
  void main() { float cell = uGrid.x * exp2(position.z); vec2 g = position.xy, c = floor(uMid / (2. * cell)) * 2. * cell; float e = max(abs(g.x), abs(g.y)) / uGrid.y, m = clamp((e - .7) / .26, 0., 1.);
    vec2 w = c + (g - mod(g, 2.) * m) * cell; float lod = max(0., position.z + m + uLodK), h = max(0., dot(textureLod(uH, w / ${LAND.S.toFixed(1)} + .5, lod).rg, vec2(1.)));
    ${field ? 'float k = fieldShare(w); if (k > 0.) h = mix(h, fieldAt(w, position.z + m), k);' : ''}
    vec3 p = vec3(w.x, h, w.y); vW = p; vec3 r = p - uCam; float d2 = dot(r.xz, r.xz); p.y -= d2 * 7.86e-8; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const landFrag = field => `
  precision highp float; precision highp sampler2D; in vec3 vW; out vec4 o; uniform sampler2D uH, uN, uRiv, uDet, uDetN; uniform int uKind; uniform float uSnow; ${AIR_GLSL} ${field ? FIELD_GLSL + PHOTO_GLSL + SUN_GLSL : ''}
  vec3 lit(vec3 alb, vec3 N, float sun, float ao) { float nl = max(dot(N, uSunDir), 0.); return alb * (uSunE * nl * sun + mix(uAmbLow, uAmb, N.y * .5 + .5) * ao); }
  void main() {
    vec3 rel = vW - uCam; float d = length(rel); vec3 V = -rel / d; vec2 uv = vW.xz / MAPSIZE + .5; vec4 nm = texture(uN, uv); float H = dot(texture(uH, uv).rg, vec2(1.));
    vec3 N = vec3(nm.r * 2. - 1., 0., nm.g * 2. - 1.); N.y = sqrt(max(.03, 1. - dot(N.xz, N.xz))); N = normalize(N); ${field ? `float fin = fieldShare(vW.xz); vec4 fm = vec4(0.); float nk = nm.a, nb = nm.b;
    if (fin > 0.) { vec2 fu = fieldUv(vW.xz); fm = textureLod(uFM, fu, clamp(log2(max(d, 1.) / 700.), 0., 6.)); vec4 fn = textureLod(uFN, fu, clamp(log2(max(d, 1.) / 900.), 0., 6.)); vec3 M = vec3(fn.r * 2. - 1., 0., fn.g * 2. - 1.); M.y = sqrt(max(.03, 1. - dot(M.xz, M.xz))); N = normalize(mix(N, M, fin)); nk = mix(nk, fn.a, fin); nb = mix(nb, fn.b, fin); H = mix(H, vW.y, fin); }` : 'float nk = nm.a, nb = nm.b;'}
    float slope = 1. - N.y, ao = nb * 1.275, sun = smoothstep(.04, .7, nk), shade = cloudShade(vW); sun *= shade;
    mat2 R = mat2(.8, .6, -.6, .8); vec2 P = vW.xz; vec4 n0 = texture(uDet, P / 5200.), n1 = texture(uDet, R * P / 1350.), n2 = texture(uDet, P / 370.), n3 = texture(uDet, R * P / 83.); vec4 tn = texture(uDetN, P / 210.), tm = texture(uDetN, R * P / 47.);
    // rock faces are seen from the side, so their detail runs up them, not across the map
    vec2 Q = abs(N.x) > abs(N.z) ? vW.zy : vW.xy; vec4 f1 = texture(uDet, Q / vec2(260., 190.)), f2 = texture(uDet, Q / vec2(61., 47.)); vec2 fb = texture(uDetN, Q / 120.).rg * 2. - 1.;
    float rockiness = 0.; vec3 alb; float rough = 0., mac = n0.r * .55 + n1.r * .45, crown = 0.; vec2 bump = vec2(0.); float near = exp(-d / 5200.);
    if (uKind == 0) {
      float rock = smoothstep(.27, .43, slope + (n2.b - .5) * .16 + (n1.r - .5) * .14 + smoothstep(620., 1100., H) * .10), sand = (1. - smoothstep(2.5, 7.5, H + (n2.r - .5) * 5.)) * (1. - rock);${field ? ' rock = mix(rock, smoothstep(.36, .5, slope + (n2.b - .5) * .1), fin);' : ''}
      float wood = smoothstep(.40, .53, mac + (n2.r - .5) * .18 + .06 - smoothstep(420., 780., H) * .5 - sand); ${field ? 'wood = mix(wood, fm.g, fin); ' : ''}wood *= 1. - rock; crown = wood;
      vec3 grass = mix(vec3(.085, .115, .030), vec3(.185, .180, .070), smoothstep(.3, .75, n1.r * .6 + n2.a * .4)); grass = mix(grass, vec3(.20, .165, .085), smoothstep(350., 800., H + (n1.r - .5) * 300.) * .7);
      vec3 trees = mix(vec3(.018, .040, .012), vec3(.045, .075, .020), n2.r) * (.45 + .95 * mix(.6, texture(uDet, P / 330.).g, near));
      vec3 stone = mix(vec3(.155, .140, .118), vec3(.30, .285, .25), f1.b * .6 + n1.r * .4) * (.55 + .75 * f2.b); stone = mix(stone, vec3(.09, .10, .045), smoothstep(.55, .8, n1.r) * .5);
      ${field ? `trees = mix(trees, mix(vec3(.082, .085, .036), vec3(.170, .145, .080), n2.r), fin); grass = mix(grass, mix(vec3(.105, .135, .036), vec3(.185, .190, .068), smoothstep(.25, .8, n2.a * .5 + n3.r * .5)), fin * .8);
      { vec3 q = fm.b < .37 ? vec3(.36, .275, .115) : fm.b < .62 ? vec3(.105, .145, .035) : vec3(.150, .098, .058); float in_ = fm.a, way = fm.b < .37 ? dot(P, vec2(.98, .19)) : dot(P, vec2(-.19, .98)), w = fm.b < .62 ? .9 : 1.7; q *= 1. + (fm.b < .62 ? .16 : .34) * sin(way * 6.2832 / w) * (1. - smoothstep(24., 90., d)) + (n3.r - .5) * .35; grass = mix(grass, q, in_ * fin); }` : ''}
      alb = mix(mix(grass, trees, wood), stone, rock); ${field ? 'alb = mix(alb, mix(vec3(.175, .125, .078), vec3(.285, .220, .145), n3.a * .7 + n2.r * .3), fm.r * fin * (1. - rock)); ' : ''}alb = mix(alb, mix(vec3(.46, .39, .27), vec3(.55, .49, .36), n3.a), sand); alb *= mix(1., .55, (1. - smoothstep(.2, 1.6, H)) * sand); rockiness = rock;
    } else if (uKind == 1) {
      float rock = smoothstep(.24, .40, slope + (n2.b - .5) * .18 + (n1.r - .5) * .12), line = uSnow + (n1.r - .5) * 520. + (n2.r - .5) * 160. - (N.z) * 260.;
      float wood = smoothstep(.36, .5, mac + (n2.r - .5) * .2 + .10) * (1. - rock) * smoothstep(line + 60., line - 260., H); ${field ? 'wood = mix(wood, fm.g * (1. - rock), fin); ' : ''}crown = wood * .9;
      vec3 grass = mix(vec3(.090, .092, .040), vec3(.165, .140, .075), n1.r), trees = mix(vec3(.012, .026, .016), vec3(.026, .045, .024), n2.r) * (.4 + 1. * mix(.6, texture(uDet, P / 260.).g, near));
      vec3 stone = mix(vec3(.085, .085, .092), vec3(.215, .205, .20), f1.b * .55 + n1.r * .45) * (.5 + .8 * f2.b); ${field ? 'trees = mix(trees, mix(vec3(.060, .050, .036), vec3(.12, .10, .075), n2.r), fin); ' : ''}alb = mix(mix(grass, trees, wood), stone, rock); ${field ? 'alb = mix(alb, mix(vec3(.105, .095, .085), vec3(.20, .185, .17), n3.a), fm.r * fin * (1. - rock)); ' : ''}
      float snow = smoothstep(line - 130., line + 90., H + (n3.r - .5) * 90.) * (1. - smoothstep(.33, .50, slope + (f1.b - .5) * .20 + (f2.b - .5) * .12)); snow = max(snow, crown * smoothstep(line - 520., line - 60., H) * .32 * smoothstep(.45, .8, n3.a)); ${field ? 'snow = mix(snow, clamp(1.15 - rock * 1.6 - fm.r * (.55 + .5 * smoothstep(.35, .65, n3.a)) - fm.g * .42 * smoothstep(.4, .6, n3.r), 0., 1.), fin); ' : ''}alb = mix(alb, vec3(.78, .81, .86) * (.93 + .1 * n3.r), snow); rockiness = rock * (1. - snow); crown *= 1. - snow; rough = snow;
    } else {
      float y = H + (n1.r - .5) * 46. + (n2.r - .5) * 14., b1 = texture(uDet, vec2(y / 610., .37)).r, b2 = texture(uDet, vec2(y / 170., .71)).a, face = smoothstep(.10, .24, slope + (n2.b - .5) * .07);
      vec3 band = mix(vec3(.34, .130, .062), vec3(.47, .235, .120), smoothstep(.3, .7, b1)); band = mix(band, vec3(.60, .42, .28), smoothstep(.58, .74, b2) * .75); band = mix(band, vec3(.22, .075, .045), (1. - smoothstep(.28, .42, b2)) * .7); band *= .62 + .62 * f2.b * .6 + .3 * f1.b;
      vec3 dust = mix(vec3(.40, .235, .130), vec3(.50, .33, .20), n1.r) * (.86 + .25 * n2.r); float bush = smoothstep(.60, .74, texture(uDet, P / 300.).g) * smoothstep(.35, .7, mac + .08) * (1. - face); ${field ? 'bush *= 1. - fin * .85; face = mix(face, smoothstep(.22, .42, slope + (n2.b - .5) * .1), fin); ' : ''}dust = mix(dust, vec3(.115, .120, .060), bush * mix(.35, .8, near));
      alb = mix(dust, band, face); ${field ? 'alb = mix(alb, mix(vec3(.44, .300, .185), vec3(.56, .41, .27), n3.a), fm.r * fin * .8); ' : ''}float green = (1. - smoothstep(8., 70., H + (n2.r - .5) * 40.)) * (1. - face) * smoothstep(.35, .6, n1.r + .1); alb = mix(alb, vec3(.075, .098, .035) * (.6 + .8 * texture(uDet, P / 260.).g), green); crown = green * .8; rockiness = face;
    }
    ${field ? `{ // close by: photographs of the real thing, in two sizes so that it doesn't look like tiles. They only make it lighter and darker; the colour is the land's own
      float gone = smoothstep(420., 1300., d); if (gone < 1.) { vec2 aX = dFdx(vW.xz), aY = dFdy(vW.xz); float one = smoothstep(26., 105., d), wr = clamp(rockiness, 0., 1.), wd = fm.r * fin * (1. - wr) * (uKind == 1 ? 1. - rough * .7 : 1.), wf = clamp(crown * 1.1, 0., 1.) * (1. - wr) * (1. - wd) * (uKind == 1 ? 1. - rough * .6 : 1.), wm = max(0., 1. - wr - wd - wf); vec3 ph = vec3(0.); vec2 s1 = P / 2.7, x1 = aX / 2.7, y1 = aY / 2.7, s2 = R * P / 10.3, x2 = R * aX / 10.3, y2 = R * aY / 10.3;
        if (wm > .01) ph += wm * two(s1, x1, y1, s2, x2, y2, 0., one); if (wf > .01) ph += wf * two(s1, x1, y1, s2, x2, y2, 1., one); if (wd > .01) ph += wd * two(s1, x1, y1, s2, x2, y2, 2., one);
        if (wr > .01) { bool sx = abs(N.x) > abs(N.z); vec2 q = sx ? vW.zy : vW.xy, qx = sx ? dFdx(vW).zy : dFdx(vW).xy, qy = sx ? dFdy(vW).zy : dFdy(vW).xy; ph += wr * two(q / 4.1, qx / 4.1, qy / 4.1, q.yx / 15., qx.yx / 15., qy.yx / 15., 3., one); }
        alb *= mix(ph, vec3(1.), gone);
        // and they stand up a little: what is dark lies deeper
        if (d < 80.) { float k = wm > .5 ? 0. : wf > .5 ? 1. : wd > .5 ? 2. : 3., e = .008, h0 = grey(photo(s1, k, x1, y1)), hx = grey(photo(s1 + vec2(e, 0.), k, x1, y1)), hz = grey(photo(s1 + vec2(0., e), k, x1, y1)); bump += clamp(vec2(h0 - hx, h0 - hz) * 1.1, -.8, .8) * (1. - smoothstep(20., 80., d)) * (uKind == 1 ? .5 : 1.); } } }` : ''}
    // small bumps: rock, tree crowns, grain
    bump += fb * rockiness * .95 * near; bump += (tn.rg * 2. - 1.) * rockiness * .35; if (crown > .01) { vec2 e = vec2(1.6 / 512., 0.); vec2 q = P / 300.; float c0 = texture(uDet, q).g; bump += vec2(texture(uDet, q - e).g - texture(uDet, q + e).g, texture(uDet, q - e.yx).g - texture(uDet, q + e.yx).g) * crown * 1.5 * near${field ? ' * (1. - fin)' : ''}; }
    vec3 n = normalize(N + vec3(bump.x, 0., bump.y) * mix(1., .4, rough)); alb *= 1. - crown * .15; ao *= mix(1., .72 + .4 * mac, .6);
    ${field ? 'sun *= mix(1., sunOn(vW + N * .06, max(dot(N, uSunDir), 0.)), step(d, 1200.)); ao *= mix(1., .8, fm.g * fin) * underneath(vW) * 1.55; ' : ''}vec3 c = lit(alb, n, sun, ao); if (rough > .3) c += uSunE * sun * pow(max(dot(n, normalize(uSunDir + V)), 0.), 40.) * .10 * rough;
    // ---- water: the sea, lakes and rivers ----
    float rv = texture(uRiv, uv).r * 255. / 1.02 - 50. + (n3.r - .5) * 9., river = H > .3 ? (1. - smoothstep(4., 16., rv)) * (1. - smoothstep(6000., 12000., d))${field ? ' * (1. - smoothstep(.0, .4, fin))' : ''} : 0., wet = max((1. - smoothstep(-.05, .12, H)), river);
    if (wet > 0.) {
      float t = uTime, far = 1. / (1. + d * .00042); vec2 w = (texture(uDetN, P / 340. + vec2(t * .0032, t * .0021)).ba * 2. - 1.) * .55 + (texture(uDetN, R * P / 121. - vec2(t * .007, -t * .005)).ba * 2. - 1.) * .5 * far + (texture(uDetN, P.yx / 39. + vec2(-t * .021, t * .017)).ba * 2. - 1.) * .55 * far * far;
      float gust = smoothstep(.3, .75, texture(uDet, P / 3900. + t * .0006).r); w *= mix(.45, 1.1, gust) * (river > .5 ? .55 : 1.); vec3 wn = normalize(vec3(w.x * .20, 1., w.y * .20)), rd = reflect(-V, wn); rd.y = abs(rd.y) + .015; rd = normalize(rd);
      float f = .02 + .98 * pow(1. - max(dot(V, wn), 0.), 5.) * (.55 + .45 * far), deep = max(0., -H); vec3 body = uKind == 0 ? mix(vec3(.10, .34, .30), vec3(.006, .040, .060), 1. - exp(-deep * .13)) : uKind == 1 ? mix(vec3(.05, .15, .15), vec3(.004, .024, .032), 1. - exp(-deep * .12)) : mix(vec3(.16, .13, .07), vec3(.035, .060, .045), 1. - exp(-deep * .2)); vec3 bed = alb * .5; body = mix(bed, body, 1. - exp(-deep * .55 - river * 1.6));
      vec3 wc = body * (uSunE * max(uSunDir.y, 0.) * sun * .55 + uAmb * .8); wc = mix(wc, skyAt(rd) * mix(.72, 1., shade), clamp(f, 0., 1.));
      // the sun's path on the water: every wave is a small mirror, further off they blend into a wide shine
      float a = mix(.10, .27, clamp(1. - far, 0., 1.)) * mix(.75, 1.2, gust); a *= a; vec3 hv = normalize(uSunDir + V); float nh = max(dot(normalize(vec3(w.x * .12, 1., w.y * .12)), hv), 0.), q = nh * nh * (a * a - 1.) + 1., D = min(a * a / (3.1416 * q * q), 60.), nv = max(V.y, .04), nl = max(uSunDir.y, .02); wc += uSunE * 3.1416 * sun * D * (.02 + .98 * pow(1. - max(dot(hv, V), 0.), 5.)) * .25 / (nv + nl) * 1.1;
      float foam = river > 0. ? smoothstep(.10, .22, slope) * smoothstep(.45, .8, n3.a) : smoothstep(.35, .95, sin(H * 2.1 + t * .85 + n2.r * 9.) * .5 + .5) * smoothstep(-3.4, -.1, H) * smoothstep(.38, .7, n3.a) * .8 + smoothstep(.70, .86, gust * .5 + texture(uDet, P / 150. + t * .004).a * .5) * smoothstep(.62, .8, n3.a) * .35 * far; wc = mix(wc, vec3(.75) * (uSunE * max(uSunDir.y, 0.) * sun + uAmb), clamp(foam, 0., 1.));
      c = mix(c, wc, wet);
    }
    c = withAir(c, rel); c = mix(c, skyAt(normalize(rel)), smoothstep(62e3, 92e3, d)); o = vec4(clamp(c, 0., 2500.), 1.);
  }`;
