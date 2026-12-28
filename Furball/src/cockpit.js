/* The view from the seat. The jets' own cockpits are made to be looked into from outside; this one is made to be looked out of: hood, sight
   glass, canopy frame, side consoles and three screens that work (who is where, the horizon, weapons and damage). Metres, with the pilot's eye
   at 0,0,0 and the nose towards -z. It is drawn into the nearest sliver of the depth range, so the far camera never has to come closer. */
'use strict';
const Cockpit = {
  on: false, sets: {}, tick: 0,
  // front: where the front hoop of the canopy is, for the jets that have one there
  FRONT: { caracal: 0.74, lynx: 0.80, jackal: 0.56, mastiff: 0.86 },

  /* ---- shapes ---- */
  shape(id) {
    const P = [], N = [], A = [], fut = JETS[id].gen === 'Near future', a = v3(), b = v3(), n = v3();
    const tri = (p, q, r, m, u, np, nq, nr) => { if (!np) { n.crossVectors(a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]), b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize(); np = nq = nr = [n.x, n.y, n.z]; } [[p, np, 0], [q, nq, 1], [r, nr, 2]].forEach(([k, l, i]) => { P.push(...k); N.push(...l); A.push(u ? u[i][0] : 0, u ? u[i][1] : 0, m); }); };
    const quad = (p, q, r, s, m, u) => { tri(p, q, r, m, u && [u[0], u[1], u[2]]); tri(p, r, s, m, u && [u[0], u[2], u[3]]); };
    const both = f => { f(1); f(-1); }, flip = (s, ...q) => s > 0 ? q : [q[0], q[3], q[2], q[1]];
    // a smooth sheet through rows of points
    const sheet = (R, m, out = 1) => { const nn = R.map((r, i) => r.map((p, j) => { const u = R[Math.min(R.length - 1, i + 1)][j], d = R[Math.max(0, i - 1)][j], e = r[Math.min(r.length - 1, j + 1)], w = r[Math.max(0, j - 1)]; n.crossVectors(a.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]), b.set(e[0] - w[0], e[1] - w[1], e[2] - w[2])).normalize().multiplyScalar(out); return [n.x, n.y, n.z]; })); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < R[0].length - 1; j++) { tri(R[i][j], R[i + 1][j], R[i + 1][j + 1], m, null, nn[i][j], nn[i + 1][j], nn[i + 1][j + 1]); tri(R[i][j], R[i + 1][j + 1], R[i][j + 1], m, null, nn[i][j], nn[i + 1][j + 1], nn[i][j + 1]); } };
    // a box: middle, size, material, tilt (round x), and a frame of its own for things that sit on the panel
    const box = (c, z, m, t = 0) => { const co = Math.cos(t), si = Math.sin(t), v = [-1, 1].flatMap(X => [-1, 1].flatMap(Y => [-1, 1].map(Z => { const y = Y * z[1] / 2, w = Z * z[2] / 2; return [c[0] + X * z[0] / 2, c[1] + y * co - w * si, c[2] + y * si + w * co]; }))); for (const [i, j, k, l] of [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]]) quad(v[i], v[j], v[k], v[l], m); };
    const arc = (k, f) => Array.from({ length: k + 1 }, (_, i) => f(i / k));
    // the hood over the panel: leather, its lip rolled under
    const hood = []; for (const [z, y] of [[-1.46, -0.350], [-1.20, -0.292], [-0.98, -0.266], [-0.83, -0.258], [-0.775, -0.261], [-0.758, -0.270], [-0.762, -0.284], [-0.80, -0.292]]) hood.push(arc(18, t => { const x = (t * 2 - 1) * 0.47, q = Math.abs(x) / 0.47; return [x, y - 0.115 * Math.pow(q, 2.4), z - 0.035 * q * q]; })); sheet(hood, 0, 1);
    // the panel, leaning back
    const T = -0.24, py = y => -0.81 + (y + 0.30) * -0.25; quad([-0.45, -0.95, py(-0.95)], [0.45, -0.95, py(-0.95)], [0.45, -0.28, py(-0.28) - 0.02], [-0.45, -0.28, py(-0.28) - 0.02], 1);
    const screens = fut ? [[-0.227, -0.420, 0.205, 0.205, 0], [0, -0.420, 0.205, 0.205, 1], [0.227, -0.420, 0.205, 0.205, 2]] : [[-0.222, -0.418, 0.186, 0.186, 0], [0, -0.438, 0.186, 0.186, 1], [0.222, -0.418, 0.186, 0.186, 2]];
    for (const [x, y, w, h, k] of screens) {
      const z = py(y); box([x, y, z + 0.008], [w + 0.034, h + 0.034, 0.03], 3, T); const e = 0.0245, co = Math.cos(T), si = Math.sin(T), c = (X, Y) => [x + X * w / 2, y + Y * h / 2 * co - e * si, z + 0.004 + Y * h / 2 * si + e * co], u0 = (k + (fut && k !== 1 ? 0 : 0)) / 3, u1 = (k + 1) / 3; quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), 2, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
      const nB = fut ? 0 : 5; for (let i = 0; i < nB; i++) { const q = (i / 4 - 0.5) * 0.74; for (const [X, Y] of [[q * w, h / 2 + 0.009], [q * w, -h / 2 - 0.009], [w / 2 + 0.009, q * h], [-w / 2 - 0.009, q * h]]) box([x + X, y + Y * co, z + 0.028 + Y * si], [0.0115, 0.0095, 0.008], 4, T); }
    }
    // small things on the panel and the pedestal between the legs
    if (!fut) { for (let i = 0; i < 4; i++) { box([-0.368, -0.36 - i * 0.045, py(-0.36 - i * 0.045) + 0.012], [0.05, 0.03, 0.022], i % 2 ? 4 : 3, T); box([0.368, -0.36 - i * 0.045, py(-0.36 - i * 0.045) + 0.012], [0.05, 0.03, 0.022], i % 2 ? 3 : 4, T); } box([0, -0.309, py(-0.309) + 0.016], [0.16, 0.026, 0.03], 3, T); for (let i = 0; i < 6; i++) box([-0.062 + i * 0.025, -0.309, py(-0.309) + 0.034], [0.016, 0.014, 0.008], 4, T); }
    box([0, -0.88, -0.58], [0.21, 0.5, 0.26], 1); box([0, -0.625, -0.50], [0.10, 0.014, 0.05], 6);
    // the sill: one strip up one side, round the front of the windscreen and back down the other
    { const path = [], n = 40; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, k = Math.abs(t), sg = Math.sign(t) || 1; if (k > 0.5) path.push([sg * 0.487, 0, lerp(-0.80, 0.80, (k - 0.5) * 2), sg, 0]); else { const g = k * Math.PI; path.push([sg * Math.sin(g) * 0.487, -0.11 * Math.pow(Math.cos(g), 1.5), -0.80 - Math.cos(g) * 0.86, sg * Math.sin(g), -Math.cos(g)]); } } sheet([[-0.034, -0.36], [-0.034, -0.268], [-0.028, -0.253], [-0.012, -0.246], [0.012, -0.247], [0.026, -0.258], [0.030, -0.285], [0.030, -0.36]].map(([o, h]) => path.map(p => [p[0] + p[3] * o, p[1] + h, p[2] + p[4] * o])), 5, -1); }
    // side walls, consoles
    both(s => {
      const wall = []; for (const [x, y] of [[0.456, -0.29], [0.452, -0.42], [0.435, -0.535]]) wall.push(arc(6, t => [s * x, y, -1.1 + t * 1.9])); sheet(wall, 1, s);
      quad(...flip(s, [s * 0.255, -0.535, 0.7], [s * 0.437, -0.535, 0.7], [s * 0.437, -0.535, -0.72], [s * 0.255, -0.535, -0.72]), 1); quad(...flip(-s, [s * 0.255, -0.535, 0.7], [s * 0.255, -0.535, -0.72], [s * 0.255, -1.1, -0.72], [s * 0.255, -1.1, 0.7]).reverse(), 1);
      for (let i = 0; i < 5; i++) { box([s * 0.345, -0.527, -0.56 + i * 0.20], [0.155, 0.022, 0.165], 3); for (let j = 0; j < 6; j++) box([s * (0.295 + (j % 3) * 0.05), -0.510, -0.60 + i * 0.20 + (j > 2 ? 0.075 : 0)], [0.018, 0.018, 0.018], 4); }
      // ribs on the wall, a handle under the sill
      for (let i = 0; i < 4; i++) box([s * 0.449, -0.405, -0.70 + i * 0.36], [0.014, 0.20, 0.020], 5); box([s * 0.447, -0.312, -0.20], [0.024, 0.020, 0.17], s > 0 ? 6 : 5);
      if (fut) box([s * 0.4525, -0.300, -0.30], [0.006, 0.006, 1.3], 7);
    });
    // floor, footwell and the wall behind the seat
    quad([-0.52, -1.08, -1.4], [0.52, -1.08, -1.4], [0.52, -1.08, 0.85], [-0.52, -1.08, 0.85], 0); quad([-0.52, -1.1, -1.12], [0.52, -1.1, -1.12], [0.52, -0.30, -1.12], [-0.52, -0.30, -1.12], 0); quad([-0.50, -1.1, 0.62], [0.50, -1.1, 0.62], [0.50, -0.27, 0.70], [-0.50, -0.27, 0.70], 0); both(s => quad([s * 0.44, -0.95, -0.66], [s * 0.53, -0.95, -0.66], [s * 0.53, -0.27, -0.83], [s * 0.44, -0.27, -0.83], 1));
    // the sight: a box on the hood, the glass held by two thin posts
    box([0, -0.236, -0.92], [0.166, 0.075, 0.24], 0); box([0, -0.194, -0.91], [0.126, 0.012, 0.12], 3); both(s => { box([s * 0.1005, -0.072, -0.90], [0.0065, 0.28, 0.013], 3, 0.30); }); box([0, 0.064, -0.942], [0.202, 0.005, 0.011], 3, 0.30);
    // the hoops of the canopy
    const hoop = (z0, lean, w, t, m) => { const R = []; for (const [r, k] of [[-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) R.push(arc(26, q => { const g = Math.PI * q, rx = 0.487 + r * t, ry = 0.74 + r * t, y = Math.sin(g) * ry; return [Math.cos(g) * rx, -0.255 + y, z0 + lean * y + k * w]; })); for (let i = 0; i < 4; i++) sheet([R[i], R[i + 1]], m, 1); };
    const F = this.FRONT[id]; if (F) hoop(-F, 0.50, 0.042, 0.026, 0); hoop(0.44, -0.12, 0.07, 0.03, 0);
    // the seat behind the pilot's head
    box([0, 0.02, 0.40], [0.22, 0.26, 0.10], 0, 0.1); box([0, -0.48, 0.42], [0.42, 0.72, 0.13], 0, 0.14); both(s => box([s * 0.137, -0.06, 0.43], [0.035, 0.44, 0.10], 5, 0.12));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(A, 3)); return g;
  },
  // the canopy itself and the sight glass: only what they reflect
  glass() {
    const P = [], K = [], I = [], add = (R, k) => { const o = P.length / 3, w = R[0].length; R.forEach(r => r.forEach(p => { P.push(...p); K.push(k); })); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = o + i * w + j; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } };
    add(Array.from({ length: 13 }, (_, i) => { const t = i / 12, z = lerp(-1.85, 0.75, t), h = 0.86 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(t * 0.62 + 0.03, 0, 1))), 0.62); return Array.from({ length: 21 }, (_, j) => { const g = Math.PI * j / 20; return [Math.cos(g) * 0.52 * Math.min(1, 0.25 + h), -0.27 + Math.sin(g) * h, z]; }); }), 0);
    add([[[-0.097, -0.20, -0.86], [0.097, -0.20, -0.86]], [[-0.097, 0.063, -0.941], [0.097, 0.063, -0.941]]], 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  },
  GLASS: [[-0.097, -0.185, -0.865], [0.097, -0.185, -0.865], [0.097, 0.060, -0.940], [-0.097, 0.060, -0.940]],
  NEAR: 'vec4 near(vec4 v) { vec4 c = projectionMatrix * v; float z = -v.z, d = 20. * (z - .05) / 19.95; c.z = d * .02 - c.w; return c; }',

  init() {
    this.cv = document.createElement('canvas'); this.cv.width = 1152; this.cv.height = 384; this.cx = this.cv.getContext('2d'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 4;
    this.u = Object.assign({ uScr: { value: this.tex }, uSun: { value: v3() }, uGlow: { value: 1 }, uTone: { value: new THREE.Color() }, uDet: { value: Land3D.det.a }, uLitC: { value: 1 } }, U);
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `precision highp float; in vec3 aM; out vec3 vP, vN, vL, vA; ${this.NEAR} void main() { vP = position; vL = normal; vA = aM; vN = mat3(modelMatrix) * normal; gl_Position = near(modelViewMatrix * vec4(position, 1.)); }`,
      fragmentShader: `precision highp float; precision highp sampler2D; in vec3 vP, vN, vL, vA; out vec4 o; uniform sampler2D uScr, uDet; uniform vec3 uSun, uTone; uniform float uGlow, uLitC; ${AIR_GLSL}
        // is the sun in here? follow its light back to where it crossed the sill
        float sunIn(vec3 p) { vec3 s = uSun; float tx = (sign(s.x) * .5 - p.x) / (abs(s.x) < 1e-3 ? 1e-3 : s.x), tz = ((s.z < 0. ? -.80 : .5) - p.z) / (abs(s.z) < 1e-3 ? 1e-3 : s.z); if (tx < 0.) tx = 9.; if (tz < 0.) tz = 9.; float t = min(tx, tz), y = p.y + s.y * t; return smoothstep(-.03, .03, y + .25) * smoothstep(-.05, .1, s.y); }
        void main() { int m = int(vA.z + .5); vec3 V = normalize(-vP), N = normalize(vN), L = normalize(vL); if (dot(L, V) < 0.) { N = -N; L = -L; } vec3 c = vec3(.021, .022, .024); float g = .10, r = 18.; vec4 d = texture(uDet, vP.xz * 5.5 + vP.y * 3.1);
          if (m == 0) { c = vec3(.026, .027, .029) * (.7 + .6 * d.a); g = .05; r = 8.; } else if (m == 1) { c = uTone * (.85 + .3 * d.r); g = .06; r = 14.; } else if (m == 3) { c = vec3(.034); g = .14; r = 26.; } else if (m == 4) { c = vec3(.115, .118, .12); g = .15; r = 20.; } else if (m == 5) { c = uTone * 1.9 + .02; g = .25; r = 30.; } else if (m == 6) c = mod(floor((vP.z + vP.x + vP.y) * 70.), 2.) < .5 ? vec3(.75, .52, .03) : vec3(.02);
          float sh = sunIn(vP + L * .01) * uLitC, nl = max(dot(L, uSun), 0.), ao = mix(.16, 1., smoothstep(-.80, -.20, vP.y)) * (.55 + .45 * L.y); vec3 H = normalize(V + uSun); float sp = pow(max(dot(L, H), 0.), r) * g; vec3 R = reflect(-V, L); float fr = pow(1. - max(dot(L, V), 0.), 4.);
          vec3 e = c * (uSunE * nl * sh + uAmb * ao * 1.15 + uAmbLow * .25) + uSunE * sp * sh + uAmb * fr * .10 * ao;
          if (m == 2) { vec3 t = texture(uScr, vA.xy).rgb; e = t * t * uGlow * .85 + uAmb * (.010 + fr * .20) + uSunE * sh * (.004 + pow(max(dot(L, H), 0.), 240.) * .4); } else if (m == 7) e = vec3(1., .34, .05) * uGlow * .9;
          o = vec4(e, 1.); }` });
    this.gm = fxMat(`in float aK; out vec3 vP, vN, vL; out float vK; ${this.NEAR} void main() { vP = position; vL = normal; vN = mat3(modelMatrix) * normal; vK = aK; gl_Position = near(modelViewMatrix * vec4(position, 1.)); }`,
      `in vec3 vP, vN, vL; in float vK; uniform float uGlow; uniform mat4 uIn; void main() { if (vK < .5 && texture(tDepth, gl_FragCoord.xy / uRes).r < .0102) discard; vec3 V = normalize(-vP), L = normalize(vL), N = normalize(vN), D = normalize(mat3(uIn) * vP); float f = .02 + .98 * pow(1. - abs(dot(L, V)), 5.); vec3 col;
        if (vK > .5) col = vec3(.10, .34, .16) * uGlow * .020 + uAmb * .012; else { vec3 r = reflect(D, N); float s = max(dot(D, uSunDir), 0.); col = skyAt(normalize(vec3(r.x, abs(r.y) * .8 + .05, r.z))) * min(f, .28) * .5 + uSunE * (pow(s, 90.) * .010 + pow(s, 12.) * .0035); } o = vec4(col, 0.); }`, { add: 1, uniforms: { uGlow: this.u.uGlow, uIn: { value: new THREE.Matrix4() } } });
    this.pane = new THREE.Mesh(this.glass(), this.gm); this.pane.frustumCulled = false; this.pane.renderOrder = 30; this.pane.visible = false; fxScene.add(this.pane);
  },
  mesh(id) { if (!this.u) this.init(); if (!this.sets[id]) { const m = new THREE.Mesh(this.shape(id), this.mat); m.frustumCulled = false; m.renderOrder = 15; m.visible = false; scene.add(m); this.sets[id] = m; } return this.sets[id]; },

  // every frame: where it is, how the light falls in, what the screens say
  update(G, show, q) {
    const p = G.me; if (this.was && (!show || this.was !== p.jet.id)) { this.sets[this.was].visible = false; this.pane.visible = false; this.was = null; } this.on = show; if (!show) return; const id = p.jet.id, m = this.mesh(id); this.was = id; m.visible = this.pane.visible = true;
    for (const o of [m, this.pane]) { o.position.copy(this.at); o.quaternion.copy(q); } this.gm.uniforms.uIn.value.makeRotationFromQuaternion(q); this.u.uSun.value.copy(Gfx.sun).applyQuaternion(_dq.copy(q).conjugate()); this.u.uGlow.value = 1 / Gfx.exposure; this.u.uLitC.value = p.view && p.view.lit !== undefined ? p.view.lit : 1; const f = JETS[id].gen === 'Near future'; this.u.uTone.value.setRGB(...(f ? [0.045, 0.048, 0.052] : id === 'jackal' || id === 'mastiff' ? [0.05, 0.115, 0.115] : [0.085, 0.092, 0.098]), THREE.LinearSRGBColorSpace);
    if (G.time - (this.drawn || -9) > 0.07 || G.time < this.drawn) { this.drawn = G.time; this.screens(G, p, f); this.tex.needsUpdate = true; }
  },
  screens(G, p, fut) {
    const x = this.cx, S = 384, W = G.world, main = fut ? '#7fe4ff' : '#7dff9a', dim = fut ? '#2c6f86' : '#2f7a45', red = '#ff5b45', amb = '#ffc24a', blue = '#8fc7ff'; x.fillStyle = fut ? '#04121a' : '#03110a'; x.fillRect(0, 0, S * 3, S); const page = (i, f) => { x.save(); x.translate(i * S + S / 2, S / 2); x.beginPath(); x.rect(-S / 2, -S / 2, S, S); x.clip(); x.scale(S / 200, S / 200); f(); x.restore(); }; const T = (s, X, Y, z = 11, c = main, al = 'center') => { x.font = `700 ${z}px B612, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = c; x.fillText(s, X, Y); }, L = (c, w, f) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); f(); x.stroke(); };
    // who is where, nose up
    page(0, () => { const R = 82, k = R / 6000, h = Math.atan2(p.vh.x, -p.vh.z), co = Math.cos(-h), si = Math.sin(-h); for (const r of [R, R * 0.667, R * 0.333]) L(dim, 1, () => x.arc(0, 8, r, 0, TAU)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - h; L(dim, i % 3 ? 1 : 2, () => { x.moveTo(Math.sin(a) * (R - 5), 8 - Math.cos(a) * (R - 5)); x.lineTo(Math.sin(a) * R, 8 - Math.cos(a) * R); }); if (i % 3 === 0) T('NESW'[i / 3], Math.sin(a) * (R - 13), 8 - Math.cos(a) * (R - 13), 9, dim); }
      for (const q of W.planes) { if (q === p || !q.alive || q.gone) continue; const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z; let X = (dx * co - dz * si) * k, Y = (dx * si + dz * co) * k; const l = Math.hypot(X, Y); if (l > R - 4) { X *= (R - 4) / l; Y *= (R - 4) / l; } const b = Math.atan2(q.vh.x, -q.vh.z) - h; x.save(); x.translate(X, Y + 8); if (q === p.tgt) L('#fff', 1.4, () => x.arc(0, 0, 9, 0, TAU)); x.rotate(b); x.fillStyle = q.team !== p.team ? red : blue; x.beginPath(); x.moveTo(0, -7); x.lineTo(4.4, 5); x.lineTo(-4.4, 5); x.fill(); x.restore(); } L(main, 2, () => { x.moveTo(0, 0); x.lineTo(5, 15); x.lineTo(0, 12); x.lineTo(-5, 15); x.closePath(); }); T(String(Math.round(((h / DEG) + 360) % 360)).padStart(3, '0'), 0, -87, 13); });
    // the horizon
    page(1, () => { const r = 74, pitch = Math.asin(clamp(p.f.y, -1, 1)), roll = Math.atan2(p.r.y, p.u.y); x.save(); x.translate(0, 4); x.beginPath(); x.arc(0, 0, r, 0, TAU); x.clip(); x.rotate(roll); const y = pitch / DEG * 2.3; x.fillStyle = fut ? '#174b78' : '#1f5f98'; x.fillRect(-120, -400, 240, 400 + y); x.fillStyle = '#5b4327'; x.fillRect(-120, y, 240, 400); L('#fff', 2, () => { x.moveTo(-120, y); x.lineTo(120, y); }); for (let d = -80; d <= 80; d += 10) if (d) { const Y = y - d * 2.3, w = d % 20 ? 14 : 24; if (Math.abs(Y) < r) { L('#fff', 1.2, () => { x.moveTo(-w, Y); x.lineTo(w, Y); }); if (d % 20 === 0) T(String(Math.abs(d)), w + 10, Y, 8, '#fff'); } } x.restore(); L(amb, 3.4, () => { x.moveTo(-34, 4); x.lineTo(-12, 4); x.lineTo(-6, 11); x.moveTo(34, 4); x.lineTo(12, 4); x.lineTo(6, 11); }); L(dim, 1.5, () => x.arc(0, 4, r, 0, TAU)); T(String(Units.speed(p.V)), -96, -86, 15, main, 'left'); T(Units.alt(p.pos.y).toLocaleString('en-US'), 96, -86, 15, main, 'right'); T(p.gs.toFixed(1) + ' G', 0, 90, 12, p.gs > 8 ? red : main); });
    // weapons and damage
    page(2, () => { const J = p.jet, f = p.hp / p.hpMax, col = f > 0.66 ? main : f > 0.33 ? amb : red; if (p.view) { x.globalAlpha = 0.9; x.drawImage(Hud.tinted(p.view.model, col), -52, -70, 104, 104); x.globalAlpha = 1; } for (let i = 0; i < J.msl; i++) { const X = -78 + (i % 2) * 156, Y = -48 + (i >> 1) * 34; L(i < p.msl ? main : dim, i < p.msl ? 4 : 1.4, () => { x.moveTo(X, Y - 11); x.lineTo(X, Y + 11); x.moveTo(X - 5, Y + 11); x.lineTo(X + 5, Y + 11); }); } T(p.locked ? 'LOCK' : p.msl ? 'SEEK' : 'RELOAD', 0, -86, 13, p.locked ? red : p.msl ? main : amb); T('GUN ' + p.ammo, -88, 62, 13, p.ammo > 60 ? main : red, 'left'); T('FLR ' + p.flr, 88, 62, 13, p.flr ? main : red, 'right'); x.fillStyle = dim; x.fillRect(-88, 76, 176, 9); x.fillStyle = col; x.fillRect(-88, 76, 176 * f, 9); });
  },
  // what the sight glass shows, on top of the picture: a pitch ladder and where the jet is really going
  ladder(H, p) {
    const x = H.x, s = H.s, o = {}, q = p.rq || p.q; x.save(); x.beginPath(); let ok = true; this.GLASS.forEach((g, i) => { _p6.set(...g).applyQuaternion(q).add(this.at); H.at(_p6, o); if (!o.front && _p6.sub(camera.position).dot(Cam.look) < 0) ok = false; i ? x.lineTo(o.x, o.y) : x.moveTo(o.x, o.y); }); if (!ok) { x.restore(); return; } x.closePath(); x.clip(); const col = '#9dffb0', line = (w, f) => { x.beginPath(); f(); x.strokeStyle = col; x.lineWidth = w * s; x.stroke(); }; x.globalAlpha = 0.85; const h = Math.atan2(p.f.x, -p.f.z), P = (e, a) => { _p6.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(900).add(camera.position); H.at(_p6, o); return o.front ? [o.x, o.y] : null; }, c = Math.max(0.2, Math.cos(Math.asin(clamp(p.f.y, -1, 1))));
    for (let d = -85; d <= 85; d += 5) { const e = d * DEG; if (Math.abs(e - Math.asin(clamp(p.f.y, -1, 1))) > 0.2) continue; const w0 = 0.012 / c, w1 = (d ? 0.045 : 0.09) / c; for (const k of [-1, 1]) { const a = P(e, h + k * w0), b = P(e, h + k * w1); if (a && b) { if (d < 0) x.setLineDash([5 * s, 4 * s]); line(1.3, () => { x.moveTo(...a); x.lineTo(...b); }); x.setLineDash([]); if (d && k > 0) { x.fillStyle = col; x.font = `700 ${9.5 * s}px B612, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(String(Math.abs(d)), b[0] + 3 * s, b[1]); } } } }
    _p6.copy(p.vh).multiplyScalar(900).add(camera.position); H.at(_p6, o); if (o.front) line(1.5, () => { x.arc(o.x, o.y, 5 * s, 0, TAU); x.moveTo(o.x + 5 * s, o.y); x.lineTo(o.x + 13 * s, o.y); x.moveTo(o.x - 5 * s, o.y); x.lineTo(o.x - 13 * s, o.y); x.moveTo(o.x, o.y - 5 * s); x.lineTo(o.x, o.y - 11 * s); }); x.restore();
  },
  at: v3()
};
