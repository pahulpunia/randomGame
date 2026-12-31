/* Gulls. By day a few of them circle over every crate the tide has left dry, so that you can find one from a long way
   off. Open it and they fly away. Only to look at (and hear): each screen works them out for itself. */
'use strict';
const Gulls = {
  MOST: 48, mesh: null, flocks: [], lookT: 0, cryT: 5, n: 0,
  init() {
    const g = new Geo(51).tex(1); g.jit = 0.03; g.cyl([0, 0, -0.30], [0, 0.02, 0.10], 0.03, 0.078, 6, '#f3f1ea').cyl([0, 0.02, 0.10], [0, 0.035, 0.29], 0.078, 0.05, 6, '#f8f6f0').cyl([0, 0.035, 0.28], [0, 0.012, 0.41], 0.024, 0.007, 4, '#e9a13c').leaf(V(0, 0.005, -0.24), V(-0.11, 0, -0.47), V(0.11, 0, -0.47), '#eceae2');
    for (const s of [-1, 1]) { const a = V(s * 0.05, 0.04, 0.13), b = V(s * 0.05, 0.04, -0.09), c = V(s * 0.44, 0.05, 0.17), d = V(s * 0.42, 0.05, -0.05), e = V(s * 0.80, 0.045, 0.02), f = V(s * 0.72, 0.045, -0.09), t = V(s * 1.02, 0.04, -0.13); g.leaf(a, b, d, '#a9b4ba').leaf(a, d, c, '#b6c0c5').leaf(c, d, f, '#a9b4ba').leaf(c, f, e, '#b6c0c5').leaf(e, f, t, '#252a2d'); }
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aGull; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat out_=max(abs(position.x)-.05,0.); transformed.y+=out_*mix(.16,sin(uTime*10.5+aGull.x*6.2832-out_*1.5)*.62+.10,aGull.y);'); };
    const geo = g.build(); this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.MOST * 2), 2); geo.setAttribute('aGull', this.a); this.mesh = new THREE.InstancedMesh(geo, m, this.MOST); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
  },
  // the crates that are dry and near enough to matter
  look() {
    const h = hourOf(G.time), c = camera.position, out = G.state === 'play' && h > 6.2 && h < 18.3 && Weather.storm < 0.8 ? Nodes.filter(n => n.kind === 'crate' && n.alive && n.y > G.sea - 0.1 && Math.hypot(n.x - c.x, n.z - c.z) < 300).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 12) : [];
    for (const f of this.flocks) if (!f.out && !out.includes(f.n)) f.out = 0.001; for (const n of out) if (!this.flocks.some(f => f.n === n && !f.out)) this.flocks.push({ n, t: 0, out: 0, k: 3 + n.id % 2, dir: n.id % 3 ? 1 : -1, R: 4.2 + (n.id * 7 % 5) * 0.6, H: 10 + (n.id * 13 % 5) });
  },
  draw(dt) {
    if (G.state !== 'play' && G.state !== 'paused') { this.flocks.length = 0; if (this.mesh) this.mesh.count = 0; return; } if (G.state === 'paused' && !Net.on) dt = 0; if (!this.mesh) this.init(); if ((this.lookT -= dt) <= 0) { this.lookT = 0.5; this.look(); }
    let i = 0; const c = camera.position, near = []; for (let q = this.flocks.length - 1; q >= 0; q--) {
      const f = this.flocks[q], n = f.n, d = Math.hypot(n.x - c.x, n.z - c.z), come = smooth(Math.min(1, f.t / 4)); f.t += dt; if (f.out && (f.out += dt / 5) >= 1) { this.flocks.splice(q, 1); continue; } if (!f.out && d < 120) near.push([f, d]);
      for (let b = 0; b < f.k && i < this.MOST; b++) {
        const R = f.R + b * 1.3 + (1 - come) * 14, a = f.dir * f.t * (6.2 - b * 0.5) / (f.R + b * 1.3) + b * 2.3 + n.id, go = f.out * f.out * 70, x = Math.cos(a) * R, z = Math.sin(a) * R, away = b * 2.1 + n.id; let vx = -Math.sin(a) * f.dir, vz = Math.cos(a) * f.dir; const e = Math.min(1, f.out * 5); vx = lerp(vx, Math.cos(away), e); vz = lerp(vz, Math.sin(away), e);
        _gp.set(n.x + x + Math.cos(away) * go, n.y + f.H + b * 1.5 + Math.sin(f.t * 0.7 + b * 2) * 0.7 + (1 - come) * 20 + go * 0.45, n.z + z + Math.sin(away) * go); _ge.set(-0.05 - e * 0.15, Math.atan2(vx, vz), f.dir * 0.45 * (1 - e), 'YXZ'); const s = lerp(1.15, 3.4, clamp((d - 20) / 140, 0, 1)) * Math.min(1, f.t * 1.5) * (1 - clamp((f.out - 0.75) * 4, 0, 1)); _gm.compose(_gp, _gq.setFromEuler(_ge), _gs.setScalar(Math.max(s, 0.001))); this.mesh.setMatrixAt(i, _gm);
        this.a.setXY(i, (n.id * 0.37 + b * 0.31) % 1, Math.max(e, 1 - come, smooth(clamp(Math.sin(f.t * 0.55 + b * 1.9 + n.id) * 2 - 0.4, 0, 1)))); i++;
      }
    }
    this.mesh.count = this.n = i; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true;
    if (near.length && (this.cryT -= dt) < 0) { this.cryT = 4 + Math.random() * 7; const [f, d] = near[Math.floor(Math.random() * near.length)]; Snd.play('gull', clamp(1.25 - d / 130, 0.25, 1.1), { x: f.n.x, y: f.n.y + f.H, z: f.n.z, far: clamp(d / 150, 0, 0.8) }); if (d < 90 && !store.get('gulls', 0) && !UI.open) { store.set('gulls', 1); UI.toast('Gulls. They circle where the tide has left a crate'); } }
  }
};
const _gp = V(), _gs = V(), _gq = new THREE.Quaternion(), _ge = new THREE.Euler(), _gm = new THREE.Matrix4();
