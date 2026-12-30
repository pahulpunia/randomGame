/* The tanks on screen: the models (tools/make-tanks.mjs), their paint, mud, dents and burns, and everything on them that moves: turret, gun, wheels on
   their springs, and tracks laid link by link round the wheels. One TankView per tank in the fight; what is left of a tank stays on the field as a husk. */
'use strict';
const TankModels = {
  all: {}, got: {}, get(id) { return this.all[id] || (this.all[id] = this.load(id).then(m => this.got[id] = m).catch(e => { delete this.all[id]; throw e; })); },
  async load(id) {
    const b = await unpacked(later(`models/${id}.tank`)), n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), at = 8 + n, T = TANKS[id];
    // some parts of the file as one shape; what was made as a right half gets its left half here (names that end in R were made whole)
    const shape = (L, names) => {
      const S = names.flatMap(k => L[k] ? /R$/.test(k) ? [[L[k], 1]] : [[L[k], 1], [L[k], -1]] : []); if (!S.length) return null; let nv = 0, ni = 0; for (const [q] of S) { nv += q.nv; ni += q.ni; } const p = new Float32Array(nv * 3), nn = new Int8Array(nv * 4), a = new Uint8Array(nv * 4), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, e = 0;
      for (const [q, s] of S) { const P = new Int16Array(b.slice(at + q.p, at + q.p + q.nv * 6)), N = new Int8Array(b, at + q.n, q.nv * 3), A = new Uint8Array(b, at + q.a, q.nv * 4), I = new Uint16Array(b.slice(at + q.i, at + q.i + q.ni * 2)); for (let i = 0; i < q.nv; i++) { p[(o + i) * 3] = P[i * 3] * q.k * s; p[(o + i) * 3 + 1] = P[i * 3 + 1] * q.k; p[(o + i) * 3 + 2] = P[i * 3 + 2] * q.k; nn[(o + i) * 4] = N[i * 3] * s; nn[(o + i) * 4 + 1] = N[i * 3 + 1]; nn[(o + i) * 4 + 2] = N[i * 3 + 2]; a[(o + i) * 4] = A[i * 4]; a[(o + i) * 4 + 1] = A[i * 4 + 1]; } for (let i = 0; i < q.ni; i += 3) { ix[e++] = I[i] + o; ix[e++] = I[i + (s < 0 ? 2 : 1)] + o; ix[e++] = I[i + (s < 0 ? 1 : 2)] + o; } o += q.nv; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g; };
    const lods = head.lod.map((L, i) => Object.fromEntries(Object.entries({ hull: ['hull', 'hullR'], turret: ['turret', 'turretR'], gun: i ? ['gun', 'gunR', 'tube'] : ['gun', 'gunR'], tube: i ? [] : ['tube'], dish: ['dish'], wheel: ['wheelR'], drive: ['driveR'], idle: ['idleR'], link: ['linkR'] }).map(([k, v]) => [k, shape(L, v)]).filter(([, g]) => g)));
    return { id, T, info: head.info, lods };
  }
};
const TANK_PARTS = `precision highp float; in vec4 aM; out vec3 vO, vN, vW, vG; out float vAo; flat out int vK;`;
// uFall: how far a building has come down (0..1), and how high its ground is
const TANK_VERT = `${TANK_PARTS} uniform vec2 uFall;
  void main() { vO = position; vG = normal; vK = int(aM.x + .5); vAo = aM.y / 255.; vec3 p = position; if (uFall.x > 0.) { float h = p.y - uFall.y, a = sin(p.x * 1.7 + p.z * .9) * .5 + sin(p.z * 2.3 - p.x * .6) * .35; p.y = uFall.y + h * (1. - uFall.x * clamp(.72 + a * .38, .15, 1.)); p.xz += vec2(sin(p.z * 1.9 + h), sin(p.x * 2.1 - h)) * .28 * uFall.x * min(h * .6, 1.); } vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
// wheels and links: iW = where (across, up, along) and how far it has turned
const GEAR_VERT = `${TANK_PARTS} in vec4 iW; uniform vec2 uSteer;
  void main() { vec3 p = position, n = normal; vO = position + vec3(0., 0., float(gl_InstanceID) * .73); vG = normal; vK = int(aM.x + .5); vAo = aM.y / 255.; if (iW.x < 0.) { p.xz = -p.xz; n.xz = -n.xz; } float c = cos(iW.w), s = sin(iW.w); p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); if (iW.z < uSteer.y) { c = cos(uSteer.x); s = sin(uSteer.x); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); } vec4 w = modelMatrix * vec4(p + iW.xyz, 1.); vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; if (iW.y < -50.) gl_Position = vec4(0., 0., 2., 1.); }`;
/* What it is made of: paint, bare steel, rubber, holes, canvas, glass, wood, lamps, tracks, red reflectors, rope, earth, concrete, flags in the team's colour: colour and roughness, how metallic. */
const TANK_MATS = [[0.5, 0.5, 0.5, 0.66, 0], [0.17, 0.165, 0.16, 0.46, 0.8], [0.022, 0.022, 0.024, 0.85, 0], [0.012, 0.012, 0.012, 0.9, 0], [0.14, 0.13, 0.085, 0.95, 0], [0.018, 0.024, 0.026, 0.08, 0.2], [0.19, 0.115, 0.06, 0.8, 0], [0.62, 0.62, 0.58, 0.12, 0.3], [0.105, 0.092, 0.08, 0.52, 0.65], [0.42, 0.018, 0.012, 0.35, 0], [0.16, 0.135, 0.095, 0.95, 0], [0.10, 0.09, 0.05, 0.97, 0], [0.27, 0.262, 0.245, 0.9, 0], [0.5, 0.5, 0.5, 0.9, 0]];
const TANK_FRAG = `
  precision highp float; precision highp sampler2D; in vec3 vO, vN, vW, vG; in float vAo; flat in int vK; out vec4 o; ${FLIT_GLSL}
  uniform sampler2D uMarks; uniform vec4 uMat[14]; uniform float uMet[14]; uniform vec3 uC[4], uMud; uniform vec4 uSoot; uniform float uPat, uSeed, uDetail, uBurnt, uHot, uLow, uGear, uWhite, uRings, uFine, uHoles, uDn; uniform vec4 uHole[10], uHow[10], uDp[9], uDq[9]; uniform vec4 uTube; uniform mat3 uRot; ${MARK_GLSL}
  float h31(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  // which of its three colours: x the second one, y the third
  vec2 coat(vec3 O) {
    vec3 p = O * .72 + uSeed; vec2 k = vec2(0.);
    if (uPat < .5) k.x = smoothstep(.35, .65, vn(p)) * .5; else if (uPat < 1.5) { k.x = smoothstep(.49, .51, vn(p * vec3(1., 1.3, .8)) * .66 + vn(p * 2.9) * .34); k.y = smoothstep(.60, .62, vn(p * vec3(1.1, 1.2, .9) + 17.) * .7 + vn(p * 3.1 + 5.) * .3); }
    else if (uPat < 2.5) { vec2 q = vec2(O.z * .62 + abs(O.x) * .5 + O.y * .35, O.x * .7 - O.z * .22 + O.y * .95), c = floor(q), f = fract(q); float a = h31(vec3(c, 3.)); float cutd = f.x + f.y * (a * 1.4 - .4) - .55 - a * .3; float t = cutd > 0. ? h31(vec3(c, 9.)) : a; k = vec2(step(.52, t), step(t, .20)); }
    else if (uPat < 3.5) { float w = O.z * .95 + abs(O.x) * .55 + O.y * .75 + (vn(O * 1.15) - .5) * 1.7, s = abs(fract(w * .72) - .5) * 2., wid = .16 + .30 * vn(O * vec3(.9, 1.6, .9) + 11.); k.x = smoothstep(1. - wid - .02, 1. - wid + .02, s); k.y = smoothstep(.60, .63, vn(p * .8 + 23.)) * (1. - k.x); }
    else { vec3 c = floor(O * 6.) / 6. * .8 + uSeed; k.x = step(.5, vn(c * 1.5) * .6 + vn(c * 4.2) * .4); k.y = step(.64, vn(c * 1.7 + 7.) * .7 + vn(c * 5.) * .3); }
    return k;
  }
  // number, badges and names (marks.js): their colour, and how much of it covers the paint
  vec4 marked(vec3 g, vec3 oX, vec3 oY) {
    vec4 c = vec4(0.);
    for (int i = 0; i < 9; i++) {
      if (float(i) >= uDn) break; vec4 a = uDp[i], b = uDq[i]; float ax = b.z; vec2 q, gx, gy; if (ax < .5) { if (vG.y < .7) continue; q = vec2(vO.x - a.y, vO.z - a.x); gx = vec2(oX.x, oX.z); gy = vec2(oY.x, oY.z); } else if (ax > 3.5) { float w = ax < 4.5 ? 1. : -1.; if (vG.z * w > -.3) continue; q = vec2((a.x - vO.x) * w, a.y - vO.y); gx = oX.xy; gy = oY.xy; } else { if (g.x < .45) continue; q = vec2((vO.z - a.x) * (ax < 2.5 ? -sign(vG.x) : 1.), a.y - vO.y); gx = oX.zy; gy = oY.zy; }
      vec2 m = markAt(q / a.zw, b); if (m.x < 0.) continue; vec2 k = markStep(a.zw, b); vec4 t = textureGrad(uMarks, m, gx * k, gy * k); c = vec4(mix(c.rgb, markInk(b.y, t, uC[3]), t.a), max(c.a, t.a));
    }
    return c;
  }
  void main() {
    vec3 N = normalize(vN), rel = vW - uCam; float d = length(rel); vec3 V = -rel / d; if (!gl_FrontFacing) N = -N; vec3 g = abs(vG), oX = dFdx(vO), oY = dFdy(vO); vec4 mt = uMat[vK]; vec3 alb = mt.rgb, emi = vec3(0.); float rough = mt.w, met = uMet[vK], ao = vAo, up = vG.y, wide = max(length(oX), length(oY));
    float n1 = vn(vO * 3.1 + uSeed), n2 = vn(vO * 11.), n3 = wide < .03 ? vn(vO * 34.) : .5, n = n1 * .55 + n2 * .3 + n3 * .15; bool skin = vK == 0 || vK == 4 && uGear < .5; vec4 mk = skin && uDn > .5 && d < 420. ? marked(g, oX, oY) : vec4(0.);
    if (vK == 0) {
      vec2 k = uFine > .5 ? (coat(vO + oX * .25 + oY * .1) + coat(vO - oX * .25 - oY * .1) + coat(vO + oX * .1 - oY * .25) + coat(vO - oX * .1 + oY * .25)) * .25 : coat(vO); alb = uGear > .5 ? uC[0] * .92 : mix(mix(uC[0], uC[2], k.y), uC[1], k.x); rough += (n2 - .5) * .12;
      // a band round the barrel in the team's colour, and a white ring for each kill
      if (uTube.w > .5) { float a = vO.z - uTube.x; alb = mix(alb, uC[3], step(uTube.y, a) * step(a, uTube.y + .26)); float r = (a - uTube.y - .42) / .13; if (r > 0. && r < uRings && fract(r) < .45) alb = vec3(.62); }
      alb = mix(alb, mk.rgb, mk.a * (.78 + .18 * n2));
      // sun and rain: faded on top, streaks down the sides, bare metal on what gets walked on and bumped into
      float side = smoothstep(.55, .2, g.y), streak = vn(vec3(vO.x * 7., vO.y * .8, vO.z * 7.)); alb *= mix(1., .80 + .34 * streak, side * uDetail * .8); alb *= .90 + .20 * n1; alb = mix(alb, alb * 1.16 + .012, smoothstep(.6, 1., up) * .5);
      float chip = smoothstep(.70, .76, n2 * .5 + n3 * .5) * smoothstep(.52, .66, n1) * uDetail; alb = mix(alb, vec3(.085, .075, .068), chip * .8); met = mix(met, .5, chip * .6); rough = mix(rough, .42, chip * .6);
      if (uSoot.w > 0.) alb *= 1. - .72 * smoothstep(uSoot.w, 0., length((vO - uSoot.xyz) * vec3(1., 1., .75)) + (n - .5) * .5);
    } else if (vK == 4) { alb *= mix(vec3(1.), uC[0] * 2.4 + .3, .4) * (.7 + .6 * n2); alb = mix(alb, mk.rgb, mk.a * (.62 + .2 * n2)); } else if (vK == 13) alb = uC[3] * (.62 + .5 * n1); else if (vK == 6) alb *= .55 + .9 * vn(vO * vec3(22., 22., 2.2)); else if (vK == 11) alb = mix(uMud * (.62 + .6 * n2), vec3(.085, .125, .035) * (.7 + .8 * n2), uWhite > .5 || uMud.r > .3 ? 0. : smoothstep(.34, .62, vn(vO * 1.3) * .6 + n2 * .4)); else if (vK == 12) { alb *= .62 + .55 * n1; alb *= 1. - .45 * smoothstep(.45, .1, g.y) * smoothstep(.45, .75, vn(vec3(vO.x * 2.6, vO.y * .35, vO.z * 2.6))); } else if (vK == 8) { alb *= .7 + .6 * n2; if (up < -.6) { alb = mix(alb, vec3(.24, .225, .21), .55 * n); rough = .34; } }
    // mud from below, dust and snow from above
    if (vK != 5 && vK != 7) { float h = vO.y + uLow, mud = uGear > .5 ? .30 + .62 * smoothstep(.35, .68, n) : smoothstep(1.32, .22, h + (n - .5) * 1.25) * .95; mud = max(mud, smoothstep(.55, .95, up) * smoothstep(.30, .75, n) * (1.15 - ao) * .85); alb = mix(alb, uMud * (.72 + .5 * n2), mud * (vK == 8 ? .62 : .84)); rough = mix(rough, .95, mud * .9); met *= 1. - mud; float sn = uWhite * smoothstep(.50, .62, n1 * .6 + n2 * .4 + (up - .9) * 1.3) * smoothstep(.55, .85, up) * (1. - uGear); alb = mix(alb, vec3(.78, .81, .86), sn); rough = mix(rough, .9, sn); }
    // ---- where shells hit ----
    if (uHoles > .5) for (int i = 0; i < 10; i++) { vec4 q = uHole[i], w = uHow[i]; if (q.w <= 0.) continue; vec3 e = vO - q.xyz; if (dot(e, e) > 4. * q.w * q.w + .3) continue; float r = length(e) + (n2 - .5) * .035 + (n3 - .5) * .02;
      if (w.w < .5) { // through: a small dark hole with a bright lip, soot round it
        alb = mix(alb, vec3(.02, .018, .017), smoothstep(q.w * 4.5, q.w * 1.2, r) * .75); float lip = smoothstep(q.w * 1.9, q.w * 1.45, r); alb = mix(alb, vec3(.40, .37, .34), lip); met = mix(met, .8, lip); rough = mix(rough, .32, lip); N = normalize(N + uRot * normalize(e + 1e-4) * lip * .55); if (r < q.w) { alb = vec3(.004); met = 0.; rough = 1.; ao = 0.; } }
      else if (w.w < 1.5) { // bounced: a long bright scrape the way it went
        float a = dot(e, w.xyz), b = length(e - w.xyz * a) + (n3 - .5) * .02, k = smoothstep(q.w * .45, q.w * .12, b) * smoothstep(-q.w * .5, 0., a) * smoothstep(q.w * 3.6, q.w * .4, a); alb = mix(alb, vec3(.46, .44, .42), k); met = mix(met, .85, k); rough = mix(rough, .28, k); N = normalize(N - uRot * w.xyz * k * .35); }
      else { float k = smoothstep(q.w * 2., q.w * .15, r + (n - .5) * q.w); alb = mix(alb, vec3(.017, .016, .015), k * .9); rough = mix(rough, .95, k); float p = step(.70, vn(vO * 19.)) * smoothstep(q.w, 0., r); alb = mix(alb, vec3(.33, .31, .29), p * .7); met = mix(met, .6, p * .7); } }
    // ---- burnt out ----
    if (vK == 4 && uBurnt > .3 && n < uBurnt * 1.05 - .28) discard;
    if (uBurnt > 0.) { float b = vn(vO * 1.7 + uSeed) * .55 + n2 * .3 + n3 * .15, k = smoothstep(1. - uBurnt * 1.35, 1.15 - uBurnt * 1.35, b), r = smoothstep(.40, .70, vn(vO * 2.9 + 3.)); vec3 ch = mix(vec3(.020, .018, .017), mix(vec3(.135, .062, .030), vec3(.21, .19, .17), smoothstep(.5, .78, vn(vO * 4.3 + 9.))), r * (.35 + .65 * smoothstep(-.3, .8, up))); if (vK == 5 || vK == 7) ch = vec3(.01); if (vK > 10) ch = mix(alb * .30, vec3(.022, .020, .019), smoothstep(.35, .65, b)); alb = mix(alb, ch * (.7 + .6 * n2), k); rough = mix(rough, .95, k); met *= 1. - k * .8; emi += vec3(11., 2.6, .28) * uHot * pow(clamp(vn(vO * 4.5 + vec3(0., -uTime * .35, 0.)) * .7 + n2 * .3 - .5, 0., .5) * 2.4, 2.) * (1.3 - ao); }
    if (!gl_FrontFacing) { alb = vec3(.09, .09, .085); ao *= .4; met = 0.; }
    if (uDetail > .4 && (skin || vK == 8)) { float e = .012; vec3 p = vO * 26.; float q = vn(p); N = normalize(N - uRot * (vec3(vn(p + vec3(.3, 0., 0.)), vn(p + vec3(0., .3, 0.)), vn(p + vec3(0., 0., .3))) - q) * .16 * smoothstep(.02, .006, wide)); }
    // ---- light ----
    float nl = max(dot(N, uSunDir), 0.), sun = nl > 0. ? sunOn(vW + normalize(vN) * .07, nl) * cloudShade(vW) * hillSun(vW) : 0.; vec3 H = normalize(uSunDir + V), R = reflect(-V, N); float nv = max(dot(N, V), 1e-3), nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), a = rough * rough, a2 = a * a, q = nh * nh * (a2 - 1.) + 1.; vec3 f0 = mix(vec3(.04), alb, met), F = f0 + (1. - f0) * pow(1. - vh, 5.); float D = a2 / (3.1416 * q * q), k = (rough + 1.) * (rough + 1.) / 8., G = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * .25;
    vec3 diff = alb * (1. - met), amb = mix(uAmbLow, uAmb, N.y * .5 + .5), c = diff * (uSunE * nl * sun + amb * ao * 1.45) + uSunE * 3.1416 * nl * sun * D * G * F;
    vec3 rf = R.y > 0. ? skyAt(normalize(vec3(R.x, max(R.y, .02), R.z))) : mix(skyAt(normalize(vec3(R.x, .02, R.z))) * .5, uAmbLow * 1.3, smoothstep(0., .25, -R.y)); rf = mix(rf, amb, min(1., rough * 1.1)); vec3 fr = f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - nv, 5.); c += rf * fr * ao * (.35 + .65 * smoothstep(-.4, .4, R.y));
    o = vec4(withAir(c + emi, rel), 1.);
  }`;
/* Paint for the ground: by kind of map (grass, snow, sand), Alley Cats and Hounds. pat as in PAINTS; c: main, second, third, team colour. */
const TANK_PAINTS = [
  [{ pat: 3, c: ['#7f8752', '#31361f', '#94734a', '#ff7a1f'], mark: 'cat' }, { pat: 2, c: ['#6c7566', '#2b3233', '#99907a', '#d3202b'], mark: 'dog' }],
  [{ pat: 3, c: ['#c3c9cb', '#6d787d', '#a3adb0', '#ff7a1f'], mark: 'cat' }, { pat: 2, c: ['#aab2b6', '#3d464c', '#d5dadc', '#d3202b'], mark: 'dog' }],
  [{ pat: 3, c: ['#b4915f', '#5f4025', '#8f6b40', '#ff7a1f'], mark: 'cat' }, { pat: 2, c: ['#917a59', '#463b30', '#b7a27c', '#d3202b'], mark: 'dog' }]
];
const TANK_MUD = [[0.115, 0.085, 0.052], [0.36, 0.36, 0.37], [0.40, 0.255, 0.15]];

/* A track runs round its wheels like a belt: straight pieces between them and arcs round them. Fills out[] with where every link lies and how it is turned. */
const Belt = {
  c: [], e: [],
  // side 0 left, 1 right. sp: how far the springs are pressed in; run: how far it has turned; off: broken
  lay(T, sp, side, run, off, n, out, o) {
    const N = T.wheels.length, cg = T.cg, t = 0.075, C = this.c, E = this.e, x = (side ? 1 : -1) * T.gauge / 2; C.length = E.length = 0; if (!off) C.push([T.front[0], T.front[1] - cg, T.front[2]], [T.back[0], T.back[1] - cg, T.back[2]]); for (let i = N - 1; i >= 0; i--) C.push([T.wheels[i], T.rw + t - cg + sp[side * N + i], T.rw]);
    let len = 0; const add = q => { E.push(q); len += q.l; }, M = C.length; if (off) { const y = -cg + t * 0.6, a = C[M - 1], b = C[0]; add({ z: T.back[0] + 4.6, y: y - 0.02, dz: -1, dy: 0, l: T.back[0] + 4.6 - b[0] - 0.6 }); add({ z: b[0] + 0.6, y, dz: -1, dy: 0, l: b[0] + 0.6 - a[0] + 0.5 }); }
    else { const L = []; for (let i = 0; i < M; i++) { const a = C[i], b = C[(i + 1) % M], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), c = (a[2] - b[2]) / l, s = Math.sqrt(Math.max(0, 1 - c * c)), uz = dz / l, uy = dy / l, nz = uz * c - uy * s, ny = uy * c + uz * s; L.push({ a: Math.atan2(ny, nz), z0: a[0] + nz * a[2], y0: a[1] + ny * a[2], z1: b[0] + nz * b[2], y1: b[1] + ny * b[2] }); }
      for (let i = 0; i < M; i++) { const s = L[i], l = Math.hypot(s.z1 - s.z0, s.y1 - s.y0), w = C[(i + 1) % M], q = L[(i + 1) % M]; add({ z: s.z0, y: s.y0, dz: (s.z1 - s.z0) / l, dy: (s.y1 - s.y0) / l, l, sag: i === 0 ? 0.035 : 0 }); let turn = s.a - q.a; while (turn < 0) turn += TAU; if (turn < 5.4) add({ arc: w, a: s.a, l: turn * w[2] }); } }
    const p = len / n; let i = 0, at = 0, s0 = off ? 0 : ((-run % p) + p) % p, first = off ? 0 : Math.floor(((-run % len) + len) % len / p);
    for (let k = 0; k < n; k++) { const s = s0 + k * p; while (i < E.length - 1 && s > at + E[i].l) at += E[i++].l; const e = E[i], u = s - at; let z, y, nz, ny; if (e.arc) { const a = e.a - u / e.arc[2]; nz = Math.cos(a); ny = Math.sin(a); z = e.arc[0] + nz * e.arc[2]; y = e.arc[1] + ny * e.arc[2]; } else { z = e.z + e.dz * u; y = e.y + e.dy * u - (e.sag ? e.sag * Math.abs(Math.sin(u / e.l * Math.PI * 4)) : 0); nz = -e.dy; ny = e.dz; } const j = o + (off ? k : (k + first) % n) * 4; out[j] = x; out[j + 1] = y; out[j + 2] = z; out[j + 3] = Math.atan2(-nz, -ny); }
  },
  // how many links a track has
  count(T) { const l = 2 * (T.back[0] - T.front[0]) + Math.PI * (T.front[2] + T.back[2]) + 0.5; return Math.round(l / 0.16); }
};
const tankShade = () => tankShade.m || (tankShade.m = shadeMat(SOLID_SHADE, SHADE_F));
class TankView {
  constructor(model, paint, no = 0, kind = 0) {
    this.model = model; this.id = model.id; this.no = no; this.kind = kind; const T = this.T = model.T; this.group = new THREE.Group(); this.cast = new THREE.Group(); this.lod = -1; this.lods = []; this.hits = { hull: [], turret: [], gun: [] }; this.burnt = this.lean = this.leanV = 0; if (!Models.marks) Models.marks = drawMarks(); const none = () => new THREE.Vector4(0, 0, 0, 0), zero = () => Array.from({ length: 10 }, none);
    this.u = Object.assign({ uMarks: { value: Models.marks }, uMat: { value: TANK_MATS.map(m => new THREE.Vector4(m[0], m[1], m[2], m[3])) }, uMet: { value: TANK_MATS.map(m => m[4]) }, uC: { value: [_hex('#666'), _hex('#444'), _hex('#555'), _hex('#f80')] }, uMud: { value: v3(...TANK_MUD[kind]) }, uPat: { value: 1 }, uSeed: { value: no * 3.71 }, uDetail: { value: 1 }, uBurnt: { value: 0 }, uHot: { value: 0 }, uLow: { value: T.cg }, uWhite: { value: kind === 1 ? 1 : 0 }, uRings: { value: 0 }, uFall: { value: new THREE.Vector2(0, -T.cg) }, uSteer: { value: new THREE.Vector2(0, T.wheeled ? 0 : -1e6) } }, FU, U);
    const mat = (o, vert = TANK_VERT) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.u, uHole: { value: zero() }, uHow: { value: zero() }, uHoles: { value: 0 }, uGear: { value: 0 }, uSoot: { value: none() }, uTube: { value: none() }, uDn: { value: 0 }, uDp: { value: zero().slice(0, 9) }, uDq: { value: zero().slice(0, 9) }, uRot: { value: new THREE.Matrix3() }, ...o }, vertexShader: vert, fragmentShader: TANK_FRAG, side: THREE.DoubleSide });
    const G = T.gun, z0 = T.turret ? T.turret.at[0] : 0; this.mats = { hull: mat({ uSoot: { value: T.side ? new THREE.Vector4(T.deck * 0.62, T.side[3][1] - T.cg - 0.1, T.side[3][0] + 0.1, 0.95) : none() } }), turret: mat({}), gun: mat({}), tube: mat({ uTube: { value: G ? new THREE.Vector4(z0 + G.at[0] - G.len, G.len * 0.46, 0, G.twin ? 0 : 1) : none() } }), dish: mat({}), gear: mat({ uGear: { value: 1 } }, GEAR_VERT) };
    // where the middle of each turning part is
    this.at = { turret: v3(0, 0, z0), gun: G ? v3(0, G.at[1] - T.cg, z0 + G.at[0]) : v3() }; const n = this.links = T.box ? 0 : Belt.count(T), N = T.wheels.length, spin = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(k * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.gear = T.still ? {} : T.box ? { wheel: spin(N * 2) } : { wheel: spin(N * 2), drive: spin(2), idle: spin(2), link: spin(n * 2) };
    model.lods.forEach((L, i) => { const g = new THREE.Group(), parts = {}; for (const [k, q] of Object.entries(L)) { let geo = q; if (this.gear[k]) { geo = new THREE.InstancedBufferGeometry(); for (const a in q.attributes) geo.setAttribute(a, q.attributes[a]); geo.setIndex(q.index); geo.setAttribute('iW', this.gear[k]); geo.instanceCount = this.gear[k].count; } const m = new THREE.Mesh(geo, this.gear[k] ? this.mats.gear : this.mats[k] || this.mats.gun); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 18; parts[k] = m; g.add(m); } g.visible = false; this.group.add(g); this.lods.push({ g, parts }); });
    { const L = model.lods[2]; this.cparts = {}; for (const k of ['hull', 'turret', 'gun', 'dish']) if (L[k]) { const m = new THREE.Mesh(L[k], tankShade()); m.matrixAutoUpdate = false; m.frustumCulled = false; this.cast.add(this.cparts[k] = m); } } this.paint(paint); scene.add(this.group); Field3D.scene.add(this.cast);
  }
  paint(P) {
    if (typeof P === 'string') P = PAINTS[P]; if (!P) P = TANK_PAINTS[this.kind][0]; P.c.forEach((c, i) => this.u.uC.value[i].copy(_hex(c))); this.u.uPat.value = P.pat; const D = this.marks(P);
    for (const k of ['hull', 'turret', 'gun', 'tube']) { const M = this.mats[k].uniforms, L = D[k] || []; M.uDn.value = L.length; L.forEach((d, i) => { M.uDp.value[i].set(...d[0]); M.uDq.value[i].set(d[1][0], d[1][1], d[1][2], d[1][3] || 0); }); }
  }
  /* What is painted on it, by part: as in PlaneView.marks, with two more sides to see them from (4 the front, 5 the back; then the first number is how far across). Where there is room for them
     is in the model (make-tanks.mjs, J.marks): own: the type's emblem, num: its number, roof: for whoever looks down, front, back, skirt: along the tracks, name: on the barrel. */
  marks(P) {
    const T = this.T, I = this.model.info.marks || {}, D = { hull: [], turret: [], gun: [], tube: [] }, dog = P.mark === 'dog', head = dog ? MARK.dogHead : MARK.catHead, no = String(this.no % 100).padStart(2, '0'), num = [+no[0], INK.pale, 2, +no[1] + 1], own = MARK[this.id], y = v => v - T.cg, put = (part, k, f) => { for (const [p, a, b, s, w = s] of I[k] || []) D[p || part].push([[a, f[2] === 0 ? b : y(b), w, s], f]); };
    if (own) put('turret', 'own', [own, INK.own, 3]); put('turret', 'num', num); put('turret', 'roof', [head, INK.accent, 0]); put('hull', 'front', [num[0], INK.pale, 4, num[3]]); put('hull', 'back', [head, INK.pale, 5]); put('hull', 'side', [head, INK.accent, 2]); put('hull', 'sign', [MARK.kibble, INK.white, 2, -20]); put('hull', 'skirt', [dog ? MARK.bone : MARK.paw, INK.pale, 2, -3]); put('hull', 'warn', [MARK.danger, INK.yellow, 2]); put('hull', 'print', [MARK.print, INK.pale, 2]); put('tube', 'name', [MARK.names + (dog ? 8 : 0) + (this.no + (this.id.charCodeAt(1) & 3)) % 4 * 2, INK.pale, 2, -20]); return D;
  }
  // a shell left a mark. part: hull, turret or gun; at, dir: in the hull's axes with the turret straight ahead; what: 0 through, 1 bounced, 2 burst on it
  dent(part, at, dir, what, r) { const L = this.hits[part], M = this.mats[part].uniforms; L.push([at, dir, what, r]); if (L.length > 10) L.shift(); L.forEach(([p, d, w, r], i) => { M.uHole.value[i].set(p[0], p[1], p[2], r); M.uHow.value[i].set(d[0], d[1], d[2], w); }); M.uHoles.value = 1; if (part === 'gun') { const t = this.mats.tube.uniforms; t.uHole.value = M.uHole.value; t.uHow.value = M.uHow.value; t.uHoles.value = 1; } }
  // R: what a shell did (armour.js). Its mark goes on the part it hit, where that part is with the turret straight ahead
  struck(p, R, G) {
    const A = Armour.of(this.id), S = R.side && R.side[0], part = S ? S.part : HULL, tk = { yaw: R.yaw, pit: R.pit }, at = Armour.into(A, tk, part, R.at, false, [0, 0, 0]), dir = Armour.into(A, tk, part, R.off || R.dir, true, [0, 0, 0]); if (part >= TOWER) at[2] += A.pivot[2]; if (part === GUN) { at[1] += A.gun[1]; at[2] += A.gun[2]; }
    const name = ['hull', 'turret', 'gun'][part], he = G && G.k === 'he'; if (he) this.dent(name, at, dir, 2, 0.75); else this.dent(name, at, dir, R.out === 'through' ? 0 : R.out === 'bounce' ? 1 : 2, R.out === 'through' ? G.cal / 2100 : R.out === 'bounce' ? 0.16 : 0.15);
  }
  clean() { for (const k of ['hull', 'turret', 'gun', 'tube']) { const M = this.mats[k].uniforms; M.uHoles.value = 0; for (const q of M.uHole.value) q.set(0, 0, 0, 0); } this.hits = { hull: [], turret: [], gun: [] }; this.burnt = 0; this.u.uBurnt.value = this.u.uHot.value = 0; this.toss = null; }
  set hero(on) { this.isHero = on; }
  update(p, dt, dist, scale = 1) {
    const G = this.group, k = p.tk; if (this.lifeSeen !== p.life) { if (this.lifeSeen) this.clean(); this.lifeSeen = p.life; } G.visible = !p.gone && !this.hide; this.cast.visible = !p.gone; if (p.gone) return; G.position.copy(p.pos); G.quaternion.copy(p.q); G.scale.setScalar(scale); this.cast.position.copy(p.pos); this.cast.quaternion.copy(p.q); const far = this.T.still ? dist * 0.45 : dist, l = this.isHero || far < 42 ? 0 : far < 170 ? 1 : 2; if (l !== this.lod) { this.lod = l; this.lods.forEach((L, i) => L.g.visible = i === l); }
    this.u.uDetail.value = 1 - ss(30, 120, dist) * 0.8; this.burnt = p.alive ? 0 : Math.min(1, this.burnt + dt * 0.7); this.u.uBurnt.value = p.alive ? (k.fire > 0 ? Math.min(0.45, k.fire * 0.1) : 0) : this.burnt; this.u.uHot.value = damp(this.u.uHot.value, p.alive ? 0 : p.wreck && p.wreck.t < 1 ? 1 : 0, p.alive || this.u.uHot.value < 0.9 ? 0.06 : 3, dt); this.u.uRings.value = Math.min(9, p.kills || 0);
    this.pose(p, dt); if (l < 2) this.roll(k.sp, k.run, k.off);
  }
  // turret, gun, recoil, the turning dish
  pose(p, dt) {
    if (this.T.box) { this.ruin(p, dt); return; } const k = p.tk, A = this.at, T = this.T, tm = _m5.makeRotationY(k.yaw), g = _g2.copy(A.turret).applyMatrix4(tm); tm.setPosition(A.turret.x - g.x, 0, A.turret.z - g.z); if (this.toss) this.tossed(tm, dt, p); const gm = _m6.makeRotationX(k.pit), h = _g2.copy(A.gun).applyMatrix4(gm); gm.setPosition(0, A.gun.y - h.y, A.gun.z - h.z); gm.premultiply(tm); const back = 0.42 * Math.pow(k.kick || 0, 1.5); this.spin = (this.spin || 0) + dt * (p.alive ? 2.6 : 0);
    this.lods.forEach((L, i) => { if (i !== this.lod) return; const P = L.parts; P.turret.matrix.copy(tm); P.gun.matrix.copy(gm); if (P.tube) P.tube.matrix.makeTranslation(0, 0, back).premultiply(gm); if (P.dish) { P.dish.matrix.makeTranslation(-this.dishZ().x, 0, -this.dishZ().z).premultiply(_m7.makeRotationY(this.spin)).premultiply(_m7.makeTranslation(this.dishZ().x, 0, this.dishZ().z)).premultiply(tm); } for (const n in P) P[n].matrixWorldNeedsUpdate = true; });
    const C = this.cparts; C.turret.matrix.copy(tm); C.gun.matrix.copy(gm); if (C.dish) C.dish.matrix.copy(tm); for (const n in C) C[n].matrixWorldNeedsUpdate = true; const R = _m5.makeRotationFromQuaternion(p.q); this.mats.hull.uniforms.uRot.value.setFromMatrix4(R); this.mats.gear.uniforms.uRot.value.setFromMatrix4(R); _m7.makeRotationY(k.yaw).premultiply(R); this.mats.turret.uniforms.uRot.value.setFromMatrix4(_m7); _m7.multiply(_m6.makeRotationX(k.pit)); this.mats.gun.uniforms.uRot.value.setFromMatrix4(_m7); this.mats.tube.uniforms.uRot.value.setFromMatrix4(_m7);
  }
  // the ammunition went up and took the turret with it: it flies, tumbles, and stays where it falls. m: the turret's place on the hull, changed here
  tossed(m, dt, p) {
    const o = this.toss, H = _m6.compose(this.group.position, this.group.quaternion, _one), T = this.T, c = _g3.set(0, (T.turret.at[1] + T.turret.at[2]) / 2 - T.cg, T.turret.at[0]).applyMatrix4(H); if (!o.rest && dt) { o.v.y -= 9.81 * dt; o.p.addScaledVector(o.v, dt); const w = o.w.length(); if (w > 0.01) o.q.premultiply(_tq.setFromAxisAngle(_g2.copy(o.w).multiplyScalar(1 / w), w * dt)).normalize(); const g = groundAt(c.x + o.p.x, c.z + o.p.z) + 0.55 - (c.y + o.p.y); if (g > 0) { o.p.y += g; if (o.v.y < -4) { Dirt.earth(_g2.set(c.x + o.p.x, c.y + o.p.y - 0.4, c.z + o.p.z).clone(), 0.7); o.v.y *= -0.22; o.v.x *= 0.5; o.v.z *= 0.5; o.w.multiplyScalar(0.45); } else { o.rest = true; // lie flat, one way up or the other
          const u = _g2.set(0, 1, 0).applyQuaternion(this.group.quaternion).applyQuaternion(o.q), to = v3(0, u.y < 0 ? -1 : 1, 0); o.q.premultiply(_tq.setFromUnitVectors(u.normalize(), to.addScaledVector(_g3.set(Math.sin(p.id), 0, Math.cos(p.id)), 0.12).normalize())); } } }
    const C = _g3.set(0, (T.turret.at[1] + T.turret.at[2]) / 2 - T.cg, T.turret.at[0]).applyMatrix4(H); m.premultiply(H).premultiply(_m7.makeTranslation(-C.x, -C.y, -C.z)).premultiply(_m7.makeRotationFromQuaternion(o.q)).premultiply(_m7.makeTranslation(C.x + o.p.x, C.y + o.p.y, C.z + o.p.z)).premultiply(H.invert());
  }
  // trucks and buildings: nothing on them aims. The dish turns, a tower falls over, walls and tanks cave in, a truck burns down to its bones
  ruin(p, dt) {
    const T = this.T, tm = _m5.identity(), R = _m6.makeRotationFromQuaternion(p.q); if (p.alive) { this.lean = 0; this.leanV = 0; this.u.uFall.value.x = 0; this.spin = (this.spin || 0) + dt * 1.1; } else { if (T.topple) { const a = (this.spin || 0) / Math.PI; this.spin = (a + (Math.round(a) - a) * Math.min(1, dt * 2)) * Math.PI; if (this.lean < 1.62) { this.leanV += (0.35 + Math.sin(this.lean) * 2.6) * dt; this.lean = Math.min(1.62, this.lean + this.leanV * dt); if (this.lean >= 1.62) { this.lean = 1.6199; if (this.leanV > 0.7) { this.leanV *= -0.16; const g = this.at.fell || (this.at.fell = v3()); g.set(0, 6, 0).applyQuaternion(p.q); Dirt.earth(g.set(p.pos.x + this.sideways(p) * p.r.x * 6, 0, p.pos.z + this.sideways(p) * p.r.z * 6).setY(groundAt(p.pos.x + p.r.x * 6, p.pos.z + p.r.z * 6)), 1.2); } else this.lean = 1.62; } } } if (T.crush) { const f = this.u.uFall.value; f.x = Math.min(T.crush, f.x + dt * T.crush * 1.7); } }
    if (this.lean) { const y = T.topple - T.cg, s = this.sideways(p); tm.makeTranslation(s * 0.7, y, 0).multiply(_m7.makeRotationZ(-s * this.lean)).multiply(_m7.makeTranslation(-s * 0.7, -y, 0)); } const f = this.u.uFall.value.x;
    this.lods.forEach((L, i) => { if (i !== this.lod) return; const P = L.parts; if (P.turret) { P.turret.matrix.copy(tm); P.turret.matrixWorldNeedsUpdate = true; } if (P.dish) { P.dish.matrix.makeRotationY(this.spin || 0).premultiply(tm); P.dish.matrixWorldNeedsUpdate = true; } }); const C = this.cparts; for (const n in C) { if (n === 'hull') { if (f !== this.cf) { this.cf = f; C.hull.matrix.makeScale(1, 1 - f * 0.72, 1).setPosition(0, -T.cg * f * 0.72, 0); } } else C[n].matrix.copy(tm); C[n].matrixWorldNeedsUpdate = true; }
    this.mats.hull.uniforms.uRot.value.setFromMatrix4(R); this.mats.gear.uniforms.uRot.value.setFromMatrix4(R); R.multiply(tm); this.mats.turret.uniforms.uRot.value.setFromMatrix4(R); this.mats.dish.uniforms.uRot.value.setFromMatrix4(R.multiply(_m7.makeRotationY(this.spin || 0))); if (T.wheeled) this.u.uSteer.value.x = damp(this.u.uSteer.value.x, clamp(Math.atan(p.tk.yawV * 5.2 / Math.max(2, Math.abs(p.tk.v))) * (p.tk.v < 0 ? -1 : 1), -0.6, 0.6), 8, dt);
  }
  sideways(p) { return p.id & 1 ? 1 : -1; }
  dishZ() { return this.dz || (this.dz = v3(0, 0, this.T.turret.at[0] + (this.id === 'pointer' ? 1.0 : 0.85))); }
  roll(sp, run, off) {
    if (this.T.still) return; const T = this.T, N = T.wheels.length, W = this.gear.wheel.array, x = T.gauge / 2, t = 0.075; for (let s = 0; s < 2; s++) { const X = s ? x : -x, r = run[s]; for (let i = 0; i < N; i++) { const o = (s * N + i) * 4; W[o] = X; W[o + 1] = T.rw + t - T.cg + sp[s * N + i]; W[o + 2] = T.wheels[i]; W[o + 3] = -r / T.rw; } if (T.box) continue; for (const [k, q] of [['drive', T.back], ['idle', T.front]]) this.gear[k].array.set([X, q[1] - T.cg, q[0], -r / q[2]], s * 4); Belt.lay(T, sp, s, r, off[s], this.links, this.gear.link.array, s * this.links * 4); } for (const k in this.gear) this.gear[k].needsUpdate = true;
  }
  dispose() { scene.remove(this.group); Field3D.scene.remove(this.cast); for (const L of this.lods) for (const k in L.parts) if (this.gear[k]) L.parts[k].geometry.dispose(); for (const k in this.mats) this.mats[k].dispose(); }
}
/* Burnt-out tanks that stay on the field while their crews fight on in new ones. o: the thing on the field (sim.js, leave()), v: its picture. */
const Husks = {
  L: [], add(o, v) { v.isHero = false; v.hide = false; o.v = v; this.L.push(o); }, drop(o) { const i = this.L.indexOf(o); if (i >= 0) this.L.splice(i, 1); if (o.v) { o.v.fx.dispose(); o.v.dispose(); o.v = null; } }, clear() { while (this.L.length) this.drop(this.L[0]); },
  update(dt, cam, tiny) { for (const o of this.L) { const g = o.g, d = g.pos.distanceTo(cam); g.wreck.t += dt; o.v.update(g, dt, d * tiny / 0.6); o.v.fx.update(g, dt, d); } },
  // the dark place under the six nearest tanks, whole or burnt
  under(units, cam) { const L = []; for (const p of units) if (p.K.ground && !p.gone) L.push(p.rpos ? { pos: p.rpos, f: p.f, spec: p.spec } : p); for (const o of this.L) L.push(o.g); for (const p of L) p.dd = p.pos.distanceToSquared(cam); L.sort((a, b) => a.dd - b.dd); for (let i = 0; i < 6; i++) { const p = L[i], u = FU.uUnder.value[i], y = FU.uUnderY.value[i]; if (!p || p.dd > 14400) { u.set(0, -1e6, 0, 1); continue; } const a = Math.hypot(p.f.x, p.f.z) || 1; u.set(p.pos.x, p.pos.z, p.f.x / a, -p.f.z / a); y.set(p.spec.size[1] / 2, p.spec.size[0] / 2, p.pos.y - p.spec.cg, 0); } }
};
const _m5 = new THREE.Matrix4(), _m6 = new THREE.Matrix4(), _m7 = new THREE.Matrix4(), _g2 = v3(), _g3 = v3(), _one = v3(1, 1, 1);
