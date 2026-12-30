/* The jets on screen: loads the models (tools/make-jets.mjs), paints them (panel lines, camouflage, squadron marks) and moves their
   flaps, rudders and canards with what the pilot is doing. One PlaneView per plane in the fight. */
'use strict';
const Models = {
  all: {}, got: {}, marks: null,      // (all: on their way, got: here)
  async get(id) { return this.all[id] || (this.all[id] = this.load(id).then(m => this.got[id] = m)); },
  async load(id) {
    const b = await unpacked(SPECS[id].kind === 'heli' ? later(`models/${id}.heli`) : asset(`models/${id}.jet`)), n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), at = 8 + n, lods = head.lod.map((L, li) => {
      const out = {}; for (const [name, q] of Object.entries(L)) {
        const P = new Int16Array(b.slice(at + q.p, at + q.p + q.nv * 6)), N = new Int8Array(b.slice(at + q.n, at + q.n + q.nv * 3)), A = new Uint8Array(b.slice(at + q.a, at + q.a + q.nv * 4)), I = new Uint16Array(b.slice(at + q.i, at + q.i + q.ni * 2)), side = /R$/.test(name);
        const geo = (both, flip) => { const m = both ? 2 : 1, p = new Float32Array(q.nv * 3 * m), nn = new Int8Array(q.nv * 4 * m), a = new Uint8Array(q.nv * 4 * m), ix = new Uint32Array(q.ni * m); for (let c = 0; c < m; c++) { const mir = both ? c === 1 : flip, o = c * q.nv; for (let i = 0; i < q.nv; i++) { const s = mir ? -1 : 1; p[(o + i) * 3] = P[i * 3] * q.k * s; p[(o + i) * 3 + 1] = P[i * 3 + 1] * q.k; p[(o + i) * 3 + 2] = P[i * 3 + 2] * q.k; nn[(o + i) * 4] = N[i * 3] * s; nn[(o + i) * 4 + 1] = N[i * 3 + 1]; nn[(o + i) * 4 + 2] = N[i * 3 + 2]; const z = A[i * 4 + 2]; a[(o + i) * 4] = mir && A[i * 4] === 15 ? 14 : A[i * 4]; a[(o + i) * 4 + 1] = A[i * 4 + 1]; a[(o + i) * 4 + 2] = z === 9 ? 5 : z && mir ? z + 1 : z; a[(o + i) * 4 + 3] = A[i * 4 + 3]; } for (let i = 0; i < q.ni; i += 3) { ix[c * q.ni + i] = I[i] + o; ix[c * q.ni + i + 1] = I[i + (mir ? 2 : 1)] + o; ix[c * q.ni + i + 2] = I[i + (mir ? 1 : 2)] + o; } }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g; };
        if (side) { const base = name.slice(0, -1); out[base + 'R'] = { g: geo(false, false), pivot: q.pivot, axis: q.axis }; out[base + 'L'] = { g: geo(false, true), pivot: [-q.pivot[0], q.pivot[1], q.pivot[2]], axis: [q.axis[0], -q.axis[1], -q.axis[2]] }; } else out[name] = { g: geo(true), pivot: q.pivot, axis: q.axis };
      } return out;
    });
    // far away the moving parts don't matter: one piece
    for (let i = 1; i < lods.length; i++) { const g = Object.entries(lods[i]).filter(([k]) => k !== 'glass').map(([, v]) => v.g); lods[i] = { body: { g: THREE.BufferGeometryUtils ? THREE.BufferGeometryUtils.mergeGeometries(g) : THREE.mergeGeometries(g), pivot: [0, 0, 0], axis: [1, 0, 0] }, ...(lods[i].glass ? { glass: lods[i].glass } : {}) }; }
    const M = { id, info: head.info, lods }; M.skin = paintSkin(M); return M;
  }
};
// room in the skin picture: seen from above, from below, from the side
const SKIN = { S: 2048, top: [0, 0.36], bot: [0.36, 0.36], side: [0.72, 0.28] };
function skinSpace(M) { const J = SPECS[M.id], L = M.info.L; return { z0: -M.info.cg - 0.2, zl: L + 0.8, x1: J.span / 2 + 0.25, y0: -1.75, yl: M.info.tall || 5.4 }; }
/* Panel lines, screws, hatches, dirt and soot, drawn once per type as two grey pictures (how dark, how deep) and packed into one texture. */
function paintSkin(M) {
  const S = QUALITY[Gfx.name || 'high'].fine ? SKIN.S : SKIN.S / 2, sp = skinSpace(M), r = rng(M.id.length * 7 + M.id.charCodeAt(0)), P = M.info.prof, cv = () => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#808080'; x.fillRect(0, 0, S, S); x.lineCap = 'round'; return x; }, deep = cv(), dark = cv(), k = S / 2048;
  const Z = z => (z - sp.z0) / sp.zl * S, V = { top: x => (SKIN.top[0] + Math.abs(x) / sp.x1 * SKIN.top[1]) * S, bot: x => (SKIN.bot[0] + Math.abs(x) / sp.x1 * SKIN.bot[1]) * S, side: y => (SKIN.side[0] + (y - sp.y0) / sp.yl * SKIN.side[1]) * S };
  const prof = z => { let i = 0; while (i < P.length - 2 && z > P[i + 1][0]) i++; const t = clamp((z - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1); return [1, 2, 3].map(c => lerp(P[i][c], P[i + 1][c], t)); }, z0 = P[0][0], z1 = P[P.length - 1][0];
  const line = (view, a, b, c, d, w = 1) => { const x0 = Z(a), y0 = V[view](b), x1 = Z(c), y1 = V[view](d); deep.strokeStyle = 'rgba(20,20,20,.85)'; deep.lineWidth = 2.1 * w * k; deep.beginPath(); deep.moveTo(x0, y0); deep.lineTo(x1, y1); deep.stroke(); dark.strokeStyle = 'rgba(30,30,30,.55)'; dark.lineWidth = 1.7 * w * k; dark.beginPath(); dark.moveTo(x0, y0); dark.lineTo(x1, y1); dark.stroke(); dark.strokeStyle = 'rgba(50,46,40,.055)'; dark.lineWidth = 15 * w * k; dark.beginPath(); dark.moveTo(x0, y0); dark.lineTo(x1, y1); dark.stroke();
    const l = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(l / (9 * k)), nx = -(y1 - y0) / l * 5 * k, ny = (x1 - x0) / l * 5 * k; if (w >= 0.8) { deep.fillStyle = 'rgba(60,60,60,.75)'; dark.fillStyle = 'rgba(60,60,60,.35)'; for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n) + nx, y = lerp(y0, y1, i / n) + ny; deep.fillRect(x - k, y - k, 2 * k, 2 * k); dark.fillRect(x - k, y - k, 2 * k, 2 * k); } }
    // oil and rain run back from every seam
    if (w >= 0.8 && Math.abs(x1 - x0) < l * 0.8) for (let i = 0; i < l / (70 * k); i++) { const t = r(), x = lerp(x0, x1, t), y = lerp(y0, y1, t), e = (30 + r() * 120) * k, g = dark.createLinearGradient(x, 0, x + e, 0), q = (0.05 + r() * 0.13).toFixed(3); g.addColorStop(0, `rgba(40,36,30,${q})`); g.addColorStop(1, 'rgba(40,36,30,0)'); dark.fillStyle = g; dark.fillRect(x, y - (1 + r() * 3) * k, e, (1.5 + r() * 5) * k); } };
  const hatch = (view, z, v, w, h, big) => { const x = Z(z), y = V[view](v), X = w / sp.zl * S, Y = view === 'side' ? h / sp.yl * SKIN.side[1] * S : h / sp.x1 * SKIN.top[1] * S; for (const [c, s, q] of [[deep, 'rgba(25,25,25,.8)', 1.8], [dark, 'rgba(35,35,35,.45)', 1.5]]) { c.strokeStyle = s; c.lineWidth = q * k; c.beginPath(); c.roundRect(x - X / 2, y - Y / 2, X, Y, Math.min(X, Y) * (big ? 0.12 : 0.3)); c.stroke(); } dark.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${(0.02 + r() * 0.045).toFixed(3)})`; dark.fill(); };
  // big soft unevenness first: paint that has faded and been touched up
  for (let i = 0; i < 240; i++) { const x = r() * S, y = r() * S, q = (20 + r() * 120) * k, g = dark.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(${r() < 0.5 ? '255,255,255' : '30,28,24'},${(0.03 + r() * 0.05).toFixed(3)})`); g.addColorStop(1, 'rgba(128,128,128,0)'); dark.fillStyle = g; dark.save(); dark.translate(x, y); dark.scale(2.2, 1); dark.translate(-x, -y); dark.fillRect(x - q, y - q, q * 2, q * 2); dark.restore(); }
  // the wings' own lines came from the model
  for (const v of ['top', 'bot', 'side']) for (const [a, b, c, d, w] of JET_LINES[M.id][v]) line(v, a, b, c, d, w);
  // frames round the body, stringers along it, hatches in between
  const fr = []; for (let z = z0 + 1.1; z < z1 - 0.2; z += 0.62 + r() * 0.62) fr.push(z); for (const z of fr) { const [w, t, b] = prof(z), q = r() < 0.4 ? 1.15 : 0.85; line('top', z, 0, z, w * 0.98, q); line('bot', z, 0, z, w * 0.98, q); line('side', z, b, z, t, q); }
  for (const f of [0.33, 0.7]) for (let i = 0; i < fr.length - 1; i++) { if (r() < 0.16) continue; const a = prof(fr[i]), b = prof(fr[i + 1]); line('top', fr[i], a[0] * f, fr[i + 1], b[0] * f, 0.7); line('bot', fr[i], a[0] * f, fr[i + 1], b[0] * f, 0.7); } for (const f of [0.24, 0.5, 0.74]) for (let i = 0; i < fr.length - 1; i++) { if (r() < 0.2) continue; const a = prof(fr[i]), b = prof(fr[i + 1]); line('side', fr[i], lerp(a[2], a[1], f), fr[i + 1], lerp(b[2], b[1], f), 0.7); }
  for (let i = 0; i < 46; i++) { const z = lerp(z0 + 1.6, z1 - 0.4, r()), [w, t, b] = prof(z), v = pick(['side', 'side', 'bot', 'top'], r); hatch(v, z, v === 'side' ? lerp(b, t, 0.15 + r() * 0.65) : w * (0.15 + r() * 0.6), 0.12 + r() * r() * 0.6, 0.08 + r() * 0.2, r() < 0.4); } for (let i = 0; i < 26; i++) hatch(r() < 0.5 ? 'top' : 'bot', lerp(0.5, z1 - 1.5, r()), lerp(1.3, sp.x1 - 1, r()), 0.12 + r() * 0.3, 0.1 + r() * 0.2, false);
  // soot round the jet pipes, dust thrown up under the belly
  for (const v of ['top', 'bot', 'side']) { const g = dark.createLinearGradient(Z(z1 - 2.2), 0, Z(z1 + 0.3), 0); g.addColorStop(0, 'rgba(20,18,16,0)'); g.addColorStop(1, 'rgba(20,18,16,.38)'); dark.fillStyle = g; const w = prof(z1 - 1)[0] * 1.15; if (v === 'side') dark.fillRect(Z(z1 - 2.2), V.side(-0.9), S, V.side(0.8) - V.side(-0.9)); else dark.fillRect(Z(z1 - 2.2), V[v](0), S, V[v](w) - V[v](0)); }
  const a = deep.getImageData(0, 0, S, S).data, b = dark.getImageData(0, 0, S, S).data, o = new Uint8Array(S * S * 4), gl = tileNoise(256, 5, 16, 4); for (let i = 0; i < S * S; i++) { o[i * 4] = b[i * 4]; o[i * 4 + 1] = a[i * 4]; o[i * 4 + 2] = clamp((gl[(i % S >> 1 & 255) + ((i / S | 0) >> 1 & 255) * 256] - 0.5) * 420 + 128, 0, 255); o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, S, S, THREE.RGBAFormat); Object.assign(t, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true }); return t;
}

/* Paint jobs. pat: 0 plain (grey above, light below), 1 cloudy patches, 2 sharp splinters, 3 tiger stripes, 4 digital, 5 two-tone with a flash.
   c: main, second, belly, accent (nose band, fin tips, marks). tail: what is on the fin (MARK), face: on the nose, if anything. */
const PAINTS = {
  alley: { n: 'Alley Cats', pat: 3, c: ['#8d969d', '#3c4247', '#a9b1b6', '#ff7a1f'], mark: 'cat', face: 'grin' }, hounds: { n: 'The Hounds', pat: 2, c: ['#4a5058', '#2b3036', '#6b7279', '#d3202b'], mark: 'dog', face: 'snarl' },
  ghost: { n: 'Low viz', pat: 0, c: ['#7f8890', '#6d767e', '#9aa3aa', '#59636b'], mark: 'cat', quiet: 1 }, sea: { n: 'Deep water', pat: 1, c: ['#5f7f93', '#2f5068', '#9db4c0', '#e8f1f4'], mark: 'cat', tail: 'fish', face: 'grin' }, jungle: { n: 'Undergrowth', pat: 1, c: ['#5c6347', '#33402c', '#8d9384', '#e7c94a'], mark: 'cat', tail: 'paw', face: 'catEye' }, sand: { n: 'Litter box', pat: 1, c: ['#b89b73', '#8a6644', '#b9b3a6', '#2e8f8a'], mark: 'cat', tail: 'claw', face: 'scars' }, arctic: { n: 'Whiteout', pat: 2, c: ['#dfe5e8', '#8fa3b0', '#c3ccd1', '#1f9ad6'], mark: 'cat', tail: 'frost', face: 'grin' }, night: { n: 'Black cat', pat: 0, c: ['#1b1d21', '#141519', '#24272c', '#ffd23f'], mark: 'cat', tail: 'night', face: 'catEye' }, pixel: { n: 'Pixel', pat: 4, c: ['#7d8a86', '#46534f', '#a3adaa', '#6fe0b0'], mark: 'cat', tail: 'pixel', face: 'scars' }
};
const MATS = [[0.5, 0.5, 0.5, 0.42, 0], [0.16, 0.15, 0.145, 0.42, 0.9], [0.13, 0.135, 0.14, 0.5, 0], [0.02, 0.02, 0.022, 0.6, 0], [0.05, 0.052, 0.055, 0.8, 0], [0.045, 0.047, 0.05, 0.5, 0], [0.32, 0.33, 0.33, 0.6, 0], [0.30, 0.42, 0.16, 0.5, 0], [0.42, 0.43, 0.42, 0.28, 0], [0.62, 0.62, 0.6, 0.45, 0], [0.09, 0.08, 0.075, 0.5, 0.8], [0.012, 0.010, 0.008, 0.06, 0.3], [0.085, 0.10, 0.065, 0.9, 0], [0.018, 0.02, 0.022, 0.5, 0], [0.5, 0.02, 0.01, 0.3, 0], [0.01, 0.4, 0.06, 0.3, 0], [0.02, 0.02, 0.02, 0.6, 0], [0.42, 0.42, 0.41, 0.3, 0.9], [0.4, 0.01, 0.01, 0.2, 0]];
const PLANE_VERT = `
  precision highp float; in vec4 aM; out vec3 vO, vN, vW, vG; out vec2 vM; flat out int vK, vZ; uniform vec4 uPart[9];
  void main() { vO = position; vG = normal; vK = int(aM.x + .5); vZ = int(aM.z + .5); vM = vec2(aM.y, aM.w) / 255.; if (uPart[vZ].x > 1.4) { gl_Position = vec4(0., 0., 2., 1.); return; } vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PLANE_FRAG = `
  precision highp float; precision highp sampler2D; precision highp sampler3D; in vec3 vO, vN, vW, vG; in vec2 vM; flat in int vK, vZ; out vec4 o; ${AIR_GLSL} ${MARK_GLSL}
  // uPart: which stretch of each part there is (from, to), how hot its torn edge still is, how uneven the edge is. uDmg: where it has been hit
  uniform vec4 uPart[9], uNoz[2]; uniform sampler3D uDmg; uniform vec3 uBox, uBoxK; uniform float uWorn;
  uniform sampler2D uSkin, uMarks; uniform highp sampler2D uShadow; uniform mat4 uShM; uniform float uShOn, uShPx, uLit, uPow, uBurn, uHurt, uSeed, uPat, uDetail, uWarn; uniform vec4 uSp, uSq; uniform vec3 uC[4]; uniform vec4 uMat[19]; uniform float uMet[19], uDn; uniform vec4 uDp[18], uDq[18]; uniform mat3 uRot; uniform float uFuture, uCabin, uFlick, uFine, uPet, uBack; uniform vec3 uEye;
  // in the seat: what is left out of the jet's own skin, because the cockpit you look out of is there (cockpit.js)
  bool inside(float d) { if (uCabin <= 0.) return false; if (gl_FragCoord.z < .021) return true; vec3 e = vO - uEye; if (uBack > 1.5) return e.z > -.80 && e.z < uBack - 2. && abs(e.x) < .60 && e.y > -1.3; if (uBack > .5) return e.z > -.80 && e.z < .95 && abs(e.x) < .62 && e.y > -1.4; return d < uCabin && (abs(e.x) < (e.z < .52 ? .53 : .74) || e.y > -.08) && (e.z < .52 || e.y > -.29 && e.z < 1.3); }
  float h31(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float shadow(vec3 w, float nl) { if (uShOn < .5) return 1.; vec4 q = uShM * vec4(w, 1.); vec3 p = q.xyz * .5 + .5; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1. || p.z > 1.) return 1.; float s = 0., b = .0012 + .0022 * (1. - nl); for (int i = 0; i < 9; i++) s += step(p.z - b, texture(uShadow, p.xy + (vec2(i % 3, i / 3) - 1.) * uShPx * 1.3).r); return s / 9.; }
  // the paint at one place: how much of the second colour, how much belly, the coloured tip of the fin, the matt black ahead of the windscreen
  vec4 coat(vec3 O) {
    vec3 p = O * .55 + uSeed; float under = (1. - smoothstep(-.35, .1, vG.y - max(0., O.y) * .3)), n = vn(p * vec3(1.3, 1.6, .9)) * .62 + vn(p * vec3(3.4, 3.2, 2.4)) * .38, k = 0.;
    if (uPat < .5) k = smoothstep(.35, .65, vn(p * .7)) * .8; else if (uPat < 1.5) k = smoothstep(.485, .515, n); else if (uPat < 2.5) { vec2 q = vec2(O.z * .42 + abs(O.x) * .30, O.x * .62 - O.z * .16 + O.y * .5); vec2 c = floor(q), f = fract(q); float a = h31(vec3(c, 3.)); k = step(.5, a) ; float cutd = f.x + f.y * (a * 1.4 - .4) - .55 - a * .3; if (cutd > 0.) k = step(.5, h31(vec3(c, 9.))); }
    else if (uPat < 3.5) { float w = O.z * 1.25 + abs(O.x) * .85 + (vn(O * 1.4) - .5) * 1.5, s = abs(fract(w * .5) - .5) * 2., wid = .20 + .30 * smoothstep(-2., 6., O.z) * smoothstep(-.6, .6, vG.y + O.y * .8 + .35) + .25 * smoothstep(1.2, 2.4, O.y); k = smoothstep(1. - wid - .02, 1. - wid + .02, s) * step(-1.8, O.z); under *= 1. - smoothstep(1.2, 1.8, O.y); }
    else if (uPat < 4.5) { vec3 c = floor(O * 4.) / 4. * .55 + uSeed; k = step(.5, vn(c * vec3(1.6, 1.6, 1.1)) * .6 + vn(c * 4.2) * .4); } else k = step(O.y * .5 + O.z * .12, .1);
    float fin = smoothstep(uSq.w - .02, uSq.w + .02, O.y); float glare = (1. - smoothstep(.27, .30, abs(O.x) - (O.z - uFuture) * .02)) * smoothstep(.35, .5, vG.y) * smoothstep(uFuture - 1.9, uFuture - 1.86, O.z) * smoothstep(uFuture + .5, uFuture + .45, O.z) * step(O.y, 1.05);
    return vec4(k, under, fin, glare);
  }
  void main() {
    vec3 N = normalize(vN), rel = vW - uCam; float d = length(rel); if (inside(d)) discard; vec3 V = -rel / d; if (!gl_FrontFacing) N = -N;
    // torn off here: nothing past a ragged edge
    vec4 pt = uPart[vZ]; float edge = 9.; if (pt.x > -.5 || pt.y < 1.5) { float j = vM.y + (vn(vO * 2.3 + 4.) * .6 + vn(vO * 7.3) * .4 - .5) * pt.w; if (j < pt.x || j > pt.y) discard; edge = min(j - pt.x, pt.y - j) / pt.w; } vec3 g = abs(vG); vec4 mt = uMat[vK]; vec3 alb = mt.rgb; float rough = mt.w, met = uMet[vK], ao = vM.x; vec3 emi = vec3(0.);
    // the skin picture, seen from the side this bit of the aircraft faces
    float u = (vO.z - uSp.x) / uSp.y; bool side = g.x > g.y * 1.15; vec2 uv = side ? vec2(u, uSq.y + (vO.y - uSp.z) / uSp.w * uSq.z) : vec2(u, (vG.y > 0. ? 0. : .36) + abs(vO.x) / uSq.x * .36); vec2 dx = vec2(dFdx(vO.z) / uSp.y, side ? dFdx(vO.y) / uSp.w * uSq.z : dFdx(abs(vO.x)) / uSq.x * .36), dy = vec2(dFdy(vO.z) / uSp.y, side ? dFdy(vO.y) / uSp.w * uSq.z : dFdy(abs(vO.x)) / uSq.x * .36);
    vec4 sk = textureGrad(uSkin, uv, dx, dy); vec3 oX = dFdx(vO), oY = dFdy(vO);
    if (vK == 0 || vK == 2 || vK == 5) {
      if (vK == 0) {
        // where two colours meet, one look per pixel gives steps: take four
        vec4 ct; if (uFine > .5) ct = (coat(vO + oX * .125 + oY * .375) + coat(vO - oX * .125 - oY * .375) + coat(vO + oX * .375 - oY * .125) + coat(vO - oX * .375 + oY * .125)) * .25; else ct = coat(vO); float k = ct.x, under = ct.y;
        alb = mix(mix(uC[0], uC[1], k), mix(uC[2], uC[1], uPat > 2.5 && uPat < 3.5 ? k * .85 : 0.), under * (uPat > 2.5 && uPat < 3.5 ? .85 : 1.)); rough = .46 + .1 * k;
        // coloured fin tips and leading edges in the squadron's colour; matt black ahead of the windscreen
        alb = mix(alb, uC[3], ct.z); float glare = ct.w; alb = mix(alb, vec3(.018), glare); rough = mix(rough, .85, glare);
      } else if (vK == 2) alb = mix(alb, uC[0] * .55, .45);
      // squadron marks and numbers
      if (d < 700. && vK == 0) for (int i = 0; i < 18; i++) {
        if (float(i) >= uDn) break; vec4 a = uDp[i], b = uDq[i]; float ax = b.z; vec2 q, gx, gy; if (ax < 1.5) { float w = ax < .5 ? 1. : -1.; if (vG.y * w < .5) continue; q = vec2((vO.x - a.y) * w, vO.z - a.x); gx = vec2(oX.x, oX.z); gy = vec2(oY.x, oY.z); } else { if (g.x < .55) continue; q = vec2((vO.z - a.x) * (ax < 2.5 ? -sign(vG.x) : 1.), a.y - vO.y); gx = oX.zy; gy = oY.zy; }
        vec2 m = markAt(q / a.zw, b); if (m.x < 0.) continue; vec2 k = markStep(a.zw, b); vec4 t = textureGrad(uMarks, m, gx * k, gy * k); alb = mix(alb, markInk(b.y, t, uC[3]), t.a * .94); }
      float sh = sk.r * 2.; alb *= mix(1., sh * sh * .6 + sh * .4, uDetail); rough += (sk.b - .5) * .22 * uDetail;
      // small dents and seams; scuffed bare metal along sharp edges
      vec2 e = vec2(1. / 2048.); float hz = textureGrad(uSkin, uv + vec2(e.x, 0.), dx, dy).g - textureGrad(uSkin, uv - vec2(e.x, 0.), dx, dy).g, hv = textureGrad(uSkin, uv + vec2(0., e.y), dx, dy).g - textureGrad(uSkin, uv - vec2(0., e.y), dx, dy).g; vec3 bn = vec3(side ? 0. : hv * sign(vO.x), side ? hv : 0., hz) * .85 * uDetail; N = normalize(N - uRot * bn);
      if (uHurt > .9) { float b = vn(vO * 2.3 + uSeed * 3.) * .6 + vn(vO * 9.) * .4; alb = mix(alb, vec3(.018, .016, .015), smoothstep(.3, .75, b) * .8); }
    }
    // ---- battle damage ----
    bool skin = vK == 0 || vK == 2 || vK == 5; float acr = side ? vO.y : vO.x;
    if (uWorn > .5 && (skin || vK == 1)) {
      vec3 q = (vO - uBox) * uBoxK; float dm = textureLod(uDmg, q, 0.).r, st = max(textureLod(uDmg, q - vec3(0., 0., .7 * uBoxK.z), 0.).r, textureLod(uDmg, q - vec3(0., 0., 1.6 * uBoxK.z), 0.).r * .75);
      // oil and soot blown back from every hole
      alb *= 1. - .62 * smoothstep(.08, .55, st) * smoothstep(.38, .66, vn(vec3(acr * 9., vG.x * 3., vO.z * .55)) * .7 + vn(vec3(acr * 27., 1., vO.z * 1.3)) * .3);
      if (dm > .015) {
        float n = vn(vO * vec3(3.4, 3.4, 2.7) + uSeed) * .48 + vn(vO * 9.1) * .32 + vn(vO * 24.) * .20, rip = dm * 1.3 + n - 1.13;
        alb = mix(alb, vec3(.022, .02, .019), smoothstep(.04, .5, dm + (n - .5) * .55) * .82); rough = mix(rough, .82, smoothstep(.1, .5, dm));
        // the paint has gone round the hole and the metal is bent out
        float rim = smoothstep(-.15, -.05, rip); alb = mix(alb, mix(vec3(.09), vec3(.46, .45, .43), step(.48, vn(vO * 31.))), rim * .85); met = mix(met, .75, rim); rough = mix(rough, .36, rim); N = normalize(N + (vec3(vn(vO * 21.), vn(vO * 19. + 3.), vn(vO * 23. + 7.)) - .5) * 1.5 * smoothstep(-.3, -.04, rip));
        if (rip > 0.) { // no skin left: the ribs it was fixed to, then nothing
          float ra = abs(fract(acr * 2.05) - .5), rz = abs(fract(vO.z * 1.55 + .3) - .5); bool rib = min(ra, rz) < .062 + .02 * n; if (vZ > 0 && (!rib || rip > .34)) discard;
          alb = rib ? vec3(.20, .21, .105) * (.4 + .8 * n) : vec3(.014, .014, .012); met = rib ? .35 : 0.; rough = .62; ao *= rib ? .7 : .3; }
      }
    }
    if (edge < 1.6) { float n = vn(vO * 13.) * .6 + vn(vO * 31.) * .4; alb = mix(alb, vec3(.02, .018, .016), smoothstep(1.5, .2, edge + (n - .5)) * .88); if (edge < .13 + n * .1) { alb = vec3(.42, .41, .39) * n; met = .8; rough = .4; } emi += vec3(15., 4.2, .7) * pt.z * pt.z * smoothstep(.55, 0., edge + n * .2) * n; }
    // looking at the inside of the skin, through a hole or past a torn edge: green primer, frames and dark
    if (!gl_FrontFacing && (skin || vK == 1)) { float fr = min(abs(fract(acr * 2.05) - .5), abs(fract(vO.z * 1.55 + .3) - .5)); alb = vec3(.115, .125, .055) * (fr < .07 ? 1.5 : .55); met = 0.; rough = .8; ao = .34; }
    if (vK == 1 || vK == 10 || vK == 16) {
      // the jet pipe nearest to here. r: metres from its middle, back: metres in from its end, an: which way round
      vec4 nz = uNoz[0]; if (uNoz[1].w > 0. && abs(vO.x - uNoz[1].x) < abs(vO.x - nz.x)) nz = uNoz[1]; vec2 h = vO.xy - nz.xy; float r = length(h), an = atan(h.y, h.x), R0 = max(nz.w / 1.6, .1), back = nz.z - vO.z, pipe = nz.w > 0. && back > -.6 && back < 3. * R0 + 1.2 && (uPet > .5 ? r : abs(h.y) * .6) < R0 * 1.6 ? 1. : 0.;
      if (vK == 16) { // looking up it: the rings and spokes that hold the flame, dark against what glows behind them; with the burner lit, rings of fire
        float q = uPet > .5 ? r / (R0 * 1.12) : abs(h.y) / (R0 * 1.6), s = abs(fract(an * 2.2282) - .5) * .4488 * r, hold = uPet > .5 ? max(max(smoothstep(.05, .025, abs(q - .5)), smoothstep(.05, .025, abs(q - .82))), smoothstep(.02, .01, s) * step(.2, q)) : 0., ring = exp(-pow((q - .52) * 9., 2.)) + exp(-pow((q - .86) * 10., 2.)) * .8;
        alb = vec3(.05); emi += vec3(1.3, .30, .05) * uPow * uPow * (.12 + .34 * vn(vec3(h * 8., 2.))) * smoothstep(1.25, .45, q) * (1. - hold * .88) + mix(vec3(9., 4.6, 4.2), vec3(26., 15., 9.), ring) * uBurn;
      } else {
        float heat = vn(vec3(vO.x * 9., vO.y * 9., vO.z * 2.)); alb *= .7 + .6 * heat; alb = mix(alb, alb * vec3(1.3, .95, .7), smoothstep(.4, .8, heat) * .6);
        if (pipe * uPet > .5) { // sixteen petals with a narrower strip between each two, a dark gap at every edge, and no petal quite like the next
          float P = an * 2.54648 + .13, f = fract(P), strip = step(f, .26), own = h31(vec3(floor(P), strip, 7.)), e = min(min(f, 1. - f), abs(f - .26)) * r * .3927, gap = mix(smoothstep(.002, .010, e), .86, smoothstep(30., 130., d));
          if (vK == 1) { float b = back / (R0 * 2.4) + (heat - .5) * .25; alb = mix(vec3(.27, .26, .25), vec3(.19, .19, .235), smoothstep(.12, .5, b)); alb = mix(alb, vec3(.33, .28, .21), smoothstep(.5, .95, b) * .55); alb *= (.75 + .45 * own) * mix(.38, 1., smoothstep(-.01, .09, back)) * (1. - .42 * strip); rough = .34 + .22 * own; met = .9; N = normalize(N + normalize(uRot * vec3(-h.y, h.x, 0.)) * (f - .63) * .3 * (1. - strip)); }
          else { alb = vec3(.36, .345, .32) * (.5 + .65 * vn(vec3(an * 5., back * 1.3, 3.))) * (.78 + .4 * own) * (1. - .5 * strip); met = .05; rough = .8; }
          alb *= mix(.2, 1., gap);
        } else if (pipe > .5 && vK == 10) { // a flat one: plates across
          alb = vec3(.34, .325, .30) * (.5 + .65 * vn(vec3(vO.x * 4., back * 2.3, 5.))) * mix(.35, 1., smoothstep(.02, .06, abs(fract(back * 4.6) - .5))); met = .05; rough = .8; }
        // (the glow comes from deep inside: at the end of the pipe there is daylight on it)
        if (vK == 10) emi += vec3(1., .22, .04) * (uPow * uPow * .25 * mix(1., uPet > .5 ? smoothstep(.4, 2.4, back / R0) : smoothstep(1.4, 5.5, back / R0), pipe) + uBurn * 5.) * (.5 + .5 * ao);
      }
    }
    if (vK == 7) emi += vec3(.42, .60, .20) * .35 * uWarn; if (vK == 13) { vec2 q = vec2(abs(vO.x) * 5.6, vO.y * 5.2 + vO.z * 3.); vec2 f = abs(fract(q) - .5); float on = step(max(f.x, f.y), .36); emi += on * mix(vec3(.01, .07, .045), vec3(.02, .05, .09), step(.5, h31(floor(vec3(q, 1.))))) * (.4 + .9 * step(.62, vn(vec3(q * 9., uSeed)))) ; } if (vK == 18) emi += vec3(3.2, .10, .05); if (vK == 14 || vK == 15) emi += mt.rgb * 26. * step(fract(uTime * .9 + uSeed), .5);
    // light
    float nl = max(dot(N, uSunDir), 0.), sun = uLit * (nl > 0. ? shadow(vW + N * .02, nl) : 0.); vec3 H = normalize(uSunDir + V), R = reflect(-V, N); float nv = max(dot(N, V), 1e-3), nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), a = rough * rough, a2 = a * a, q = nh * nh * (a2 - 1.) + 1.; vec3 f0 = mix(vec3(.04), alb, met), F = f0 + (1. - f0) * pow(1. - vh, 5.); float D = a2 / (3.1416 * q * q), k = (rough + 1.) * (rough + 1.) / 8., G = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * .25;
    vec3 diff = alb * (1. - met), amb = mix(uAmbLow, uAmb, N.y * .5 + .5), c = diff * (uSunE * nl * sun + amb * ao) + uSunE * 3.1416 * nl * sun * D * G * F;
    // what it reflects: sky above, land below, blurred by how rough it is
    vec3 rf = R.y > 0. ? skyAt(normalize(vec3(R.x, max(R.y, .02), R.z))) : mix(skyAt(normalize(vec3(R.x, .02, R.z))), uAmbLow * 1.4, smoothstep(0., .35, -R.y)); rf = mix(rf, amb, rough * .75); vec3 fr = f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - nv, 5.); c += rf * fr * mix(ao, 1., .25) * smoothstep(-.3, .3, ao - .2);
    if (uBurn > .01) { vec3 g0 = gl_FrontFacing ? vG : -vG; float e = 0.; for (int i = 0; i < 2; i++) { if (uNoz[i].w <= 0.) continue; for (int k = 0; k < 2; k++) { vec3 l = uNoz[i].xyz + vec3(0., 0., .5 + 2.6 * float(k)) - vO; float r2 = dot(l, l); e += max(0., dot(g0, l) / sqrt(r2) * .75 + .25) * uNoz[i].w / (uNoz[i].w * uNoz[i].w + r2) * (k == 0 ? 1. : .6); } } c += (diff + f0 * .4) * vec3(34., 14.5, 5.2) * e * uBurn * uFlick * mix(ao, 1., .3); }
    c += emi * 2.; o = vec4(withAir(c, rel), 1.);
  }`;
const GLASS_FRAG = `
  precision highp float; precision highp sampler2D; in vec3 vO, vN, vW, vG; in vec2 vM; flat in int vK, vZ; out vec4 o; ${AIR_GLSL} uniform float uLit, uHud;
  void main() { vec3 N = normalize(vN), rel = vW - uCam; float d = length(rel); vec3 V = -rel / d; if (dot(N, V) < 0.) N = -N; float nv = max(dot(N, V), 0.); vec3 R = reflect(-V, N), H = normalize(uSunDir + V); if (vK == 1) { o = vec4(vec3(.05, .32, .14) * .16, .10); return; }
    float f = .07 + .93 * pow(1. - nv, 4.); vec3 rf = R.y > 0. ? skyAt(normalize(vec3(R.x, max(R.y, .02), R.z))) : mix(skyAt(normalize(vec3(R.x, .02, R.z))), uAmbLow * 1.3, smoothstep(0., .3, -R.y)); vec3 c = rf * f * 1.1 + uSunE * 3.1416 * uLit * (pow(max(dot(N, H), 0.), 900.) * 60. + pow(max(dot(N, H), 0.), 60.) * .35) * (f + .04); c += vec3(.55, .36, .10) * .03 * uAmb; c += vec3(.012, .014, .016) * uSunE; float a = clamp(f * 1.1 + .30, 0., 1.); o = vec4(withAir(c / max(a, .01), rel), a); }`;

// ---- the shadow the player's own jet throws on itself ----
const Shade = {
  rt: null, cam: new THREE.OrthographicCamera(-12, 12, 12, -12, 1, 60), m: new THREE.Matrix4(), mat: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), on: false,
  size(n) { if (this.rt) { this.rt.dispose(); this.rt = null; } this.n = n; if (!n) return; this.rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true }); this.rt.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter; },
  draw(view) { if (!this.rt || !view) { this.on = false; return; } const r = SPECS[view.id].len * 0.62, c = this.cam; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 2 + 40; c.position.copy(view.group.position).addScaledVector(U.uSunDir.value, r + 20); c.up.set(0, 0, 1); c.lookAt(view.group.position); c.updateProjectionMatrix(); c.updateMatrixWorld(); c.layers.set(3); view.group.updateMatrixWorld(true); this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); scene.overrideMaterial = this.mat; renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.render(scene, c); scene.overrideMaterial = null; this.on = true; }
};
const _hex = h => new THREE.Color(h);
/* Where a jet has been hit: a small box of numbers round it (0 untouched .. 255 gone), which the shader reads at every point of the skin. */
const WORN = { X: 44, Y: 14, Z: 60 };
const NO_WEAR = (() => { const t = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); Object.assign(t, { format: THREE.RedFormat, type: THREE.UnsignedByteType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true }); return t; })();
const wholeParts = () => Array.from({ length: PARTS }, () => new THREE.Vector4(-1, 2, 0, 0.2));
class PlaneView {
  constructor(model, paint, no = 0) {
    this.model = model; this.id = model.id; this.no = no; this.group = new THREE.Group(); this.lod = -1; this.lods = []; this.sm = { el: 0, ai: 0, ru: 0, fl: 0, br: 0 }; if (!Models.marks) Models.marks = drawMarks(); const sp = skinSpace(model), I = model.info, eye = I.points && I.points.eye || [0, 0.9, -4];
    this.u = Object.assign({ uSkin: { value: model.skin }, uMarks: { value: Models.marks }, uShadow: { value: null }, uShM: { value: Shade.m }, uShOn: { value: 0 }, uShPx: { value: 1 / 2048 }, uLit: { value: 1 }, uPow: { value: 0.7 }, uBurn: { value: 0 }, uHurt: { value: 0 }, uSeed: { value: no * 3.71 }, uPat: { value: 0 }, uDetail: { value: 1 }, uWarn: { value: 1 }, uFuture: { value: eye[2] - 0.75 }, uEye: { value: v3(...eye) }, uCabin: { value: 0 }, uBack: { value: SPECS[model.id].kind === 'heli' ? 1 : 0 }, uFlick: { value: 1 }, uPet: { value: (I.nozzles || []).some(n => n.length > 4) ? 0 : 1 }, uWorn: { value: 0 }, uDmg: { value: NO_WEAR }, uBox: { value: v3() }, uBoxK: { value: v3(1, 1, 1) }, uPart: { value: wholeParts() }, uNoz: { value: [0, 1].map(i => { const N = (I.nozzles || []).flatMap(n => n[0] > 0.01 ? [n, [-n[0], ...n.slice(1)]] : [n])[i]; return N ? new THREE.Vector4(N[0], N[1], N[2], N[3] * 1.6) : new THREE.Vector4(); }) },
      uSp: { value: new THREE.Vector4(sp.z0, sp.zl, sp.y0, sp.yl) }, uSq: { value: new THREE.Vector4(sp.x1, SKIN.side[0], SKIN.side[1], I.finTip || 2.75) }, uC: { value: [_hex('#888'), _hex('#444'), _hex('#aaa'), _hex('#f80')] }, uMat: { value: MATS.map(m => new THREE.Vector4(m[0], m[1], m[2], m[3])) }, uMet: { value: MATS.map(m => m[4]) }, uDn: { value: 0 }, uDp: { value: Array.from({ length: 18 }, () => new THREE.Vector4()) }, uDq: { value: Array.from({ length: 18 }, () => new THREE.Vector4()) }, uRot: { value: new THREE.Matrix3() }, uHud: { value: 0 } }, U);
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: PLANE_VERT, fragmentShader: PLANE_FRAG, side: THREE.DoubleSide }); this.glass = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: PLANE_VERT, fragmentShader: GLASS_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.NormalBlending });
    model.lods.forEach((L, i) => { const g = new THREE.Group(), parts = {}; for (const [n, q] of Object.entries(L)) { const m = new THREE.Mesh(q.g, n === 'glass' ? this.glass : this.mat); m.renderOrder = n === 'glass' ? 60 : 20; m.matrixAutoUpdate = false; if (i === 0 && n !== 'glass') m.layers.enable(3); parts[n] = { m, pivot: v3(...q.pivot), axis: v3(...q.axis).normalize(), at: 0 }; g.add(m); } g.visible = false; this.group.add(g); this.lods.push({ g, parts }); }); this.paint(paint); scene.add(this.group);
  }
  paint(name) {
    const P = typeof name === 'string' ? PAINTS[name] : name, u = this.u; P.c.forEach((c, i) => u.uC.value[i].copy(_hex(c))); u.uPat.value = P.pat; const D = this.marks(P); if (!Gfx.q.fine) D.length = Math.min(D.length, 9);
    D.forEach((d, i) => { u.uDp.value[i].set(...d[0]); u.uDq.value[i].set(d[1][0], d[1][1], d[1][2], d[1][3] || 0); }); u.uDn.value = D.length; this.killed = -1;
  }
  // how wide, how high (top and bottom) the body is at z
  girth(z) { const P = this.model.info.prof; let i = 0; while (i < P.length - 2 && z > P[i + 1][0]) i++; const t = clamp((z - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1); return [1, 2, 3].map(c => lerp(P[i][c], P[i + 1][c], t)); }
  /* What is painted where: [along, across or up, how long, how high] [picture, colour (INK), seen from (0 above, 1 below, 2 the side, readable from both, 3 the side, looking
     forwards on both), more (marks.js)]. The important ones first: on low settings the rest is left out */
  marks(P) {
    const I = this.model.info, dog = P.mark === 'dog', heli = SPECS[this.id].kind === 'heli', sp = SPECS[this.id].span, no = String(this.no % 100).padStart(2, '0'), m = I.marks || { wing: [sp * 0.33, 1.6], fin: [4.6, 2.0, 0.95], num: [-4.3, 0.05, 0.42] }, eye = I.points && I.points.eye, dark = P.pat === 2 || P.pat === 3, [w, wz] = m.wing, D = [], own = MARK[this.id], G = z => this.girth(z), tail = MARK[P.tail] || (dog ? MARK.dogHead : MARK.catHead), soft = P.quiet ? INK.black : null;
    if (!heli) D.push([[wz, -w, 1.15, 1.15], [dog ? MARK.dog : MARK.cat, soft === null ? INK.pale : soft, 0]], [[wz, w, 1.15, 1.15], [dog ? MARK.dog : MARK.cat, INK.black, 1]]);
    if (m.fin[2]) D.push([[m.fin[0], m.fin[1], m.fin[2], m.fin[2]], [tail, soft === null ? dark ? INK.pale : INK.accent : soft, 3]]);
    D.push([[m.num[0], m.num[1], m.num[2] * 1.3, m.num[2]], [+no[0], soft === null ? INK.pale : soft, 2, +no[1] + 1]]); if (!eye) return D;
    const ez = eye[2], [, top, low] = G(ez), hi = top - low;
    // the row of kills, empty at first (update fills it)
    { const z = ez - (heli ? 0.75 : 0.30), g = G(z); this.tally = D.length; D.push([[z, g[1] - (heli ? 0.42 : 0.34), heli ? 1.28 : 1.5, heli ? 0.16 : 0.19], [dog ? MARK.bone : MARK.fish, INK.pale, 3, -0.6]]); }
    // the type's own emblem, behind the seat
    if (own && !P.quiet) { const s = clamp(hi * 0.38, 0.44, 0.66), M = I.mouth, box = M && M[0] > G(M[2] + 0.4)[0] + 0.12, z = box ? M[2] + 1.15 : ez + 2.35, g = G(z); D.push([m.own ? [m.own[0], m.own[1], m.own[2], m.own[2]] : [z, box ? M[1] + 0.06 : lerp(g[2], g[1], 0.60), s, s], [own, INK.own, 3]]); }
    if (!heli) D.push([[wz + 0.1, w, 1.5, 1.05], [dog ? MARK.HD : MARK.AC, soft === null ? INK.pale : soft, 0]]);
    // a face on the nose
    if (P.face || heli && !P.quiet) {      // (helicopters always have one: the cats grin, the hounds show their teeth)
      const nose = I.prof[0][0], f = P.face || (dog ? 'snarl' : 'grin'), wide = f === 'grin' || f === 'snarl'; if (heli) { if (wide) D.push([m.mouth, [MARK[f], INK.own, 3, -20]]); D.push([m.eye, [dog ? MARK.dogEye : MARK.catEye, INK.own, 3]]); }
      else if (!wide) { const z = m.num[0] - 0.98, g = G(z), h = g[1] - g[2]; if (f === 'scars') D.push([[z, lerp(g[2], g[1], 0.5), 0.95, Math.min(0.6, h * 0.62)], [MARK.scars, INK.accent, 3]]); else D.push([[z - 0.05, lerp(g[2], g[1], 0.58), 0.52, 0.36], [MARK[f], INK.own, 3]]); }
    }
    // the small print
    { const z = ez + (heli ? 0.35 : 0.72), g = G(z); D.push([[z, g[1] - 0.40, 0.44, 0.30], [MARK.rescue, INK.yellow, 2]]); } if (I.mouth && !heli) { const [x, y, z] = I.mouth, g = G(z); if (x > g[0] * 0.7) D.push([[z + 0.42, y - (x > g[0] + 0.12 ? 0.30 : 0), 0.30, 0.30], [MARK.intake, INK.red, 2]]); }
    { const z = heli ? ez + 0.9 : m.num[0] + 0.82, g = G(z); D.push([[z, lerp(g[2], g[1], 0.24), 0.34, 0.30], [MARK.print, dark || P.quiet ? INK.black : INK.pale, 2]]); }
    if (!heli) for (const s of [-1, 1]) D.push([[wz + 1.02, s * w * 0.62, 0.62, 0.52], [MARK.noStep, INK.black, 0]]); else { const z = m.num[0] + 1.45, g = G(z); D.push([[z, (g[1] + g[2]) / 2, 0.34, 0.44], [MARK.stripes, INK.accent, 2]]); for (const s of [-1, 1]) D.push([[wz + 0.05, s * sp * 0.35, 0.50, 0.42], [MARK.noStep, INK.black, 0]]); }
    if (!heli) D.push([[ez + 2.95, G(ez + 1.45)[2] * 0.35, 0.30, 0.26], [MARK.danger, INK.yellow, 2]]);
    return D.slice(0, 18);
  }
  // ---- damage ----
  // the rough edge of a tear is about half a metre deep, whatever the part's length
  jag(z) { const S = this.model.info.spans, k = z ? S && S[z === 5 ? (S[9] ? 9 : 5) : z & 1 ? z : z - 1] : null; return z ? 0.75 / (k ? Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]) : 3) : 0.9 / this.model.info.L; }
  // wear the skin down round a point (its own axes, metres): k = how much (0.45 is a shell), r = how far
  wear(x, y, z, k, r) {
    const { X, Y, Z } = WORN, u = this.u, sp = skinSpace(this.model); if (!this.worn) { this.worn = new Uint8Array(X * Y * Z); this.wearTex = new THREE.Data3DTexture(this.worn, X, Y, Z); Object.assign(this.wearTex, { format: THREE.RedFormat, type: THREE.UnsignedByteType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1 }); this.wearTex.users = 1; u.uDmg.value = this.wearTex; u.uWorn.value = 1; u.uBox.value.set(-sp.x1, sp.y0, sp.z0); u.uBoxK.value.set(1 / (2 * sp.x1), 1 / sp.yl, 1 / sp.zl); }
    const cx = (x + sp.x1) / (2 * sp.x1) * X - 0.5, cy = (y - sp.y0) / sp.yl * Y - 0.5, cz = (z - sp.z0) / sp.zl * Z - 0.5, sx = 2 * sp.x1 / X, sy = sp.yl / Y, sz = sp.zl / Z, W = this.worn; for (let c = Math.max(0, Math.floor(cz - r * 2 / sz)); c <= Math.min(Z - 1, cz + r * 2 / sz + 1); c++) for (let b = Math.max(0, Math.floor(cy - r * 2 / sy)); b <= Math.min(Y - 1, cy + r * 2 / sy + 1); b++) for (let a = Math.max(0, Math.floor(cx - r * 2 / sx)); a <= Math.min(X - 1, cx + r * 2 / sx + 1); a++) { const e = ((a - cx) * sx) ** 2 + (Math.max(0, Math.abs(b - cy) * sy - 0.3)) ** 2 + ((c - cz) * sz) ** 2, i = (c * Y + b) * X + a; W[i] = Math.min(255, W[i] + 255 * k * Math.exp(-e / (r * r))); }
    this.wearTex.needsUpdate = true;
  }
  letGo(t) { if (t && --t.users <= 0) t.dispose(); }
  // good as new (a fresh jet). Pieces still falling keep the old picture of what hit them
  clean() { this.letGo(this.wearTex); this.worn = this.wearTex = null; const u = this.u; u.uDmg.value = NO_WEAR; u.uWorn.value = 0; for (const q of u.uPart.value) q.set(-1, 2, 0, 0.2); this.lifeSeen = null; if (this.fx) this.fx.heal(); }
  // it was hit: s = where (spotOn), how hard. Holes there, and what comes out of them
  hurt(s, dmg, how) {
    const r = Math.random, big = how === 'missile', W = this.fx && this.fx.wounds; if (big) { this.wear(s.x, s.y, s.z, 0.9, 0.75); for (const q of s.bits || []) this.wear(q[0], q[1], q[2], 0.35 + r() * 0.3, 0.2 + r() * 0.2); } else this.wear(s.x, s.y, s.z, 0.30 + clamp(dmg / 30, 0, 0.4), 0.28 + clamp(dmg / 50, 0, 0.25) + r() * 0.1);
    if (!W) return; if (s.zone === 1 || s.zone === 2) { if (big ? r() < 0.8 : r() < 0.16 + dmg / 90) W.open(big && r() < 0.6 ? 'fire' : 'fuel', s.x, s.y, s.z, s.zone, s.u, big ? 12 : 9 + r() * 12); } else if (s.zone === 0 && s.z > this.model.info.L * 0.08 && r() < (big ? 0.9 : 0.12)) W.open(big ? 'fire' : 'smoke', s.x * 0.8, s.y, s.z, 0, 0.7, big ? 9 : 14);
  }
  // a part came off (or, quiet, had already come off before we saw it)
  tear(z, u, from, p, quiet) { const S = spotIn(p, z, Math.max(0.03, u - 0.04), {}); if (!quiet) Debris.tore(this, z, u, from, p); this.cutAt(z, u, quiet ? 0 : 1); if (!this.fx) return; const W = this.fx.wounds; W.cut(z, u); this.fx.off(); if (z < 3) W.open(quiet ? 'smoke' : 'fire', S.x, S.y, S.z + 0.4, z, u - 0.05, quiet ? 6 : 14); }
  // part z ends at u from now on (or, for the body, everything behind u is gone)
  cutAt(z, u, hot = 1) { const q = this.u.uPart.value[z]; q.y = u; q.z = hot; q.w = this.jag(z); }
  set hero(on) { this.isHero = on; }
  // take over a plane's place, attitude and controls. dist: how far from the camera
  update(p, dt, dist, scale = 1) {
    const G = this.group, u = this.u, s = this.sm, J = p.spec; G.visible = !p.gone; if (this.lifeSeen !== p.life) { if (this.lifeSeen) this.clean(); this.lifeSeen = p.life; } if (p.gone) return; G.position.copy(p.pos); G.quaternion.copy(p.q); G.scale.setScalar(scale); const px = dist / scale, l = px < 260 || this.isHero ? 0 : px < 900 ? 1 : 2; if (l !== this.lod) { this.lod = l; this.lods.forEach((L, i) => L.g.visible = i === l); }
    u.uLit.value = damp(u.uLit.value, this.lit === undefined ? 1 : this.lit, 6, dt); u.uPow.value = p.pow; u.uBurn.value = p.abk; u.uHurt.value = p.alive ? clamp(1 - p.hp / p.hpMax, 0, 1) * 0.8 : 1; u.uFlick.value = 0.82 + Math.random() * 0.32; for (const q of u.uPart.value) if (q.z > 0) q.z = Math.max(0, q.z - dt * 0.28); u.uDetail.value = 1 - ss(60, 420, px) * 0.75; u.uShOn.value = this.isHero && Shade.on ? 1 : 0; u.uShadow.value = Shade.rt ? Shade.rt.depthTexture : null; u.uShPx.value = 1 / (Shade.n || 2048); u.uRot.value.setFromMatrix4(_m4.makeRotationFromQuaternion(p.q)); u.uWarn.value = Gfx.night || 0.25;
    if (this.tally && p.kills !== this.killed) { this.killed = p.kills; u.uDq.value[this.tally].w = -clamp(p.kills || 0.6, 0.6, 8); }
    if (l) return; const k = dt * 14, el = clamp(p.w.x * 0.5 - p.alpha * 0.5 + (p.ctl.wx || 0) * 0.08, -0.42, 0.42), ai = clamp((p.ctl.roll || 0) * 0.32, -0.35, 0.35), ru = clamp((p.ctl.rud || 0) * 0.4 - p.beta * 1.5, -0.4, 0.4); s.el = damp(s.el, el, 14, dt); s.ai = damp(s.ai, ai, 16, dt); s.ru = damp(s.ru, ru, 14, dt); s.fl = damp(s.fl, ss(0.18, 0.5, p.alpha) * 0.3 + ss(150, 95, p.V) * 0.22, 4, dt); s.br = damp(s.br, p.brk, 8, dt); this.pose(s);
  }
  pose(s) {
    const P = this.lods[0].parts, set = (n, a) => { const q = P[n]; if (!q || Math.abs(q.at - a) < 1e-4) return; q.at = a; q.m.matrix.makeRotationAxis(q.axis, a).setPosition(0, 0, 0); _g1.copy(q.pivot).applyMatrix4(q.m.matrix); q.m.matrix.setPosition(q.pivot.x - _g1.x, q.pivot.y - _g1.y, q.pivot.z - _g1.z); q.m.matrixWorldNeedsUpdate = true; };
    // el > 0: nose up. Trailing edges behind the middle go up, canards ahead of it tip nose up. Both flaps' axes point outwards on the right
    set('flapR', -s.el * 0.7 + s.ai * 0.6 + s.fl); set('flapL', -s.el * 0.7 - s.ai * 0.6 + s.fl); set('ailR', s.ai - s.br * 0.5 + s.fl * 0.4); set('ailL', -s.ai - s.br * 0.5 + s.fl * 0.4); set('canR', s.el * 0.9); set('canL', s.el * 0.9); set('elvR', -s.el + s.ai * 0.35); set('elvL', -s.el - s.ai * 0.35); set('rudC', s.ru); set('rudR', s.ru + s.br * 0.45); set('rudL', s.ru - s.br * 0.45); set('brkC', s.br * 0.9); for (const n of SWING) set(n, -s.el * 0.65);
  }
  dispose() { this.letGo(this.wearTex); this.wearTex = null; scene.remove(this.group); this.mat.dispose(); this.glass.dispose(); }
}
const _m4 = new THREE.Matrix4(), SWING = ['nozR', 'nozL', 'nozC'];      // (jet pipes that swing)
