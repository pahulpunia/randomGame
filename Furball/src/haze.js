/* Hot air bends light. Behind every engine, over fires and in the ring round a blast, the picture itself wobbles: this draws how far each pixel
   is pushed aside (Gfx.haze, half size), and the last step of the frame (gfx.js) reads the picture from there. */
'use strict';
const Haze = {
  scene: new THREE.Scene(), rings: [], n: 0, on: false, MAX: 90,
  make() {
    const M = this.MAX, P = [], I = []; for (let i = 0; i <= 8; i++) { P.push(i / 8, -1, 0, i / 8, 1, 0); if (i < 8) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const base = { p: new THREE.Float32BufferAttribute(P, 3), i: new THREE.BufferAttribute(new Uint16Array(I), 1) }, mix = { add: 1 };
    const look = `vec2 solid(float vz) { vec2 uv = gl_FragCoord.xy * 2. / uRes; float z = uNF.x * uNF.y / (uNF.y - texture(tDepth, uv).r * (uNF.y - uNF.x)); return vec2(clamp((z - vz) * .8, 0., 1.), 1.); } `;
    // plumes: a band from one point to another that faces the eye
    this.gA = dynGeo({ aA: 4, aB: 4 }, M, base); this.mA = new THREE.Mesh(this.gA, fxMat(`in vec4 aA, aB; out vec2 vS; out vec3 vW; out float vZ, vK; uniform vec3 uCam; void main() { vec3 c = mix(aA.xyz, aB.xyz, position.x), s = normalize(cross(aB.xyz - aA.xyz, c - uCam) + 1e-5); float w = aA.w * (1. + position.x * 3.4); vec3 p = c + s * position.y * w; vS = position.xy; vW = p; vK = aB.w; vec4 q = viewMatrix * vec4(p, 1.); vZ = -q.z; gl_Position = projectionMatrix * q; }`,
      `precision highp sampler3D; in vec2 vS; in vec3 vW; in float vZ, vK; uniform sampler3D tN; uniform float uTall; ${look} void main() { float e = 1. - vS.y * vS.y, a = e * e * smoothstep(0., .05, vS.x) * pow(1. - vS.x, 1.3) * vK * solid(vZ).x; if (a < .004) discard; vec3 p = vW * .55, t = vec3(0., uTime * 1.9, uTime * .7); vec4 n = textureLod(tN, (p + t) * .23, 0.), m = textureLod(tN, (p * 2.3 - t) * .23 + .37, 0.); vec2 d = vec2(n.r - .52, n.a - .42) + vec2(m.g - .45, m.r - .52) * .7; o = vec4(d * a * .30 * uTall / max(vZ, 2.) * vec2(uRes.y / uRes.x, 1.), 0., 0.); }`, { ...mix, uniforms: { tN: Clouds.uM.tN, uTall: { value: 1 } } })); this.mA.frustumCulled = false; this.scene.add(this.mA);
    // rings: the edge of a blast wave
    this.gB = dynGeo({ aP: 4, aK: 4 }, 24, QUAD); this.mB = new THREE.Mesh(this.gB, fxMat(`in vec4 aP, aK; out vec2 vS; out float vZ; out vec4 vK; void main() { vec4 c = viewMatrix * vec4(aP.xyz, 1.); vS = position.xy; vK = aK; vZ = -c.z; gl_Position = projectionMatrix * (c + vec4(position.xy * aP.w, 0., 0.)); }`,
      `in vec2 vS; in float vZ; in vec4 vK; uniform float uTall; ${look} void main() { float r = length(vS); if (r > 1. || r < .01) discard; float b = exp(-pow((r - .82) / vK.y, 2.)); o = vec4(vS / r * -b * vK.x * uTall / max(vZ, 8.) * vec2(uRes.y / uRes.x, 1.) * solid(vZ - 6.).x * smoothstep(6., 30., vZ), 0., 0.); }`, { ...mix, uniforms: { uTall: this.mA.material.uniforms.uTall } })); this.mB.frustumCulled = false; this.scene.add(this.mB);
  },
  ring(p, size) { if (this.rings.length < 24) this.rings.push({ p: p.clone(), s: size, t: 0 }); },
  clear() { this.rings.length = 0; },
  update(dt, planes, cam) {
    if (!Gfx.q.haze) { this.on = false; return; } if (!this.mA) this.make(); let n = 0; const A = this.gA.attributes.aA.array, B = this.gA.attributes.aB.array, put4 = (a, i, x, y, z, w) => { a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = w; };
    if (planes) for (const p of planes) { const v = p.view; if (!v || p.gone || !p.alive) continue; const P = p.rpos || p.pos, d = P.distanceTo(cam); if (d > 900) continue; const k = v.group.scale.x, S = v.fx.flames; for (const { m, g } of S) { if (n >= this.MAX) break; _a.copy(m.position).applyQuaternion(v.group.quaternion).multiplyScalar(k).add(v.group.position); const l = (10 + 26 * p.abk) * k; _b.copy(p.vh || p.f).multiplyScalar(-l).add(_a); put4(A, n, _a.x, _a.y, _a.z, m.userData.r * 1.25 * k); put4(B, n, _b.x, _b.y, _b.z, (0.22 * p.pow + 0.78 * p.abk) * (1 - ss(500, 900, d))); n++; } }
    this.gA.instanceCount = n; put(this.gA, 'aA', n); put(this.gA, 'aB', n); this.mA.visible = n > 0; let r = 0; const C = this.gB.attributes.aP.array, D = this.gB.attributes.aK.array; for (let i = this.rings.length - 1; i >= 0; i--) { const q = this.rings[i]; q.t += dt; const u = q.t / 0.5; if (u > 1) { this.rings.splice(i, 1); continue; } put4(C, r, q.p.x, q.p.y, q.p.z, (6 + 120 * Math.pow(u, 0.8)) * q.s); put4(D, r, 3.4 * q.s * (1 - u) * (1 - u), 0.10 + 0.05 * u, 0, 0); r++; }
    this.gB.instanceCount = r; put(this.gB, 'aP', r); put(this.gB, 'aK', r); this.mB.visible = r > 0; this.on = n + r > 0;
  }
};
