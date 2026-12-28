/* Sparks and glowing bits by the ten thousand, moved by the graphics card itself (WebGPU only; elsewhere FX.sparks does a few hundred).
   The page only says "this many, from here, this fast"; a compute shader makes them, another moves them all and writes the streaks that the
   same shader as for tracers draws (fx.js). Slots are used round and round: the oldest go first. */
'use strict';
const Sparks = {
  on: false, N: 0, head: 0, jobs: [], alive: 0, MAXJ: 48,
  setSize(N) {
    if (this.off || !renderer.isWebGPU || !FX.mS) { this.on = false; if (this.mesh) this.mesh.visible = false; return; } if (N === this.N && this.dev === renderer.device) { this.on = N > 0; return; } this.N = N; this.on = N > 0; if (this.mesh) { fxScene.remove(this.mesh); this.mesh = null; } for (const b of this.bufs || []) b.destroy(); this.bufs = null; if (!N) return;
    const d = this.dev = renderer.device, S = GPUBufferUsage.STORAGE, mk = (size, usage) => d.createBuffer({ size, usage }), state = mk(N * 48, S), out = ['aA', 'aB', 'aC'].map(() => mk(N * 16, S | GPUBufferUsage.VERTEX)), uni = this.uni = mk(48, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST), jobs = this.jobBuf = mk(this.MAXJ * 64, S | GPUBufferUsage.COPY_DST); this.bufs = [state, ...out, uni, jobs];
    const code = `
      struct P { p: vec3f, t: f32, v: vec3f, life: f32, c: vec3f, w: f32 }
      struct U { dt: f32, n: u32, jobs: u32, seed: f32, wind: vec3f, len: f32, total: u32, a: u32, b: u32, c: u32 }
      // at.w: speed, v.w: seconds, c.w: width; first: slot, many, how narrow the cone is (0 all round), hang (how little it slows down)
      struct J { at: vec4f, v: vec4f, c: vec4f, first: u32, many: u32, cone: f32, hang: f32 }
      @group(0) @binding(0) var<storage, read_write> s: array<P>;
      @group(0) @binding(1) var<storage, read_write> oA: array<vec4f>;
      @group(0) @binding(2) var<storage, read_write> oB: array<vec4f>;
      @group(0) @binding(3) var<storage, read_write> oC: array<vec4f>;
      @group(0) @binding(4) var<uniform> u: U;
      @group(0) @binding(5) var<storage, read> j: array<J>;
      fn h(x: u32) -> f32 { var a = x * 747796405u + 2891336453u; a = ((a >> ((a >> 28u) + 4u)) ^ a) * 277803737u; a = (a >> 22u) ^ a; return f32(a) / 4294967295.; }
      @compute @workgroup_size(64) fn birth(@builtin(global_invocation_id) g: vec3u) {
        var k = g.x; if (k >= u.total) { return; } var q = 0u; loop { if (q >= u.jobs || k < j[q].many) { break; } k -= j[q].many; q++; } if (q >= u.jobs) { return; } let e = j[q]; let r = g.x * 7u + u32(u.seed * 1e6);
        let z = h(r) * 2. - 1.; let an = h(r + 1u) * 6.2831853; let sq = sqrt(max(0., 1. - z * z)); var d = vec3f(cos(an) * sq, sin(an) * sq, z); let vl = length(e.v.xyz); if (e.cone > 0. && vl > 1.) { d = normalize(mix(d, e.v.xyz / vl, e.cone)); }
        let sp = e.at.w * (.12 + pow(h(r + 2u), 1.7) * 1.1); var o: P; o.p = e.at.xyz + d * h(r + 3u) * (.5 + sp * .02); o.v = e.v.xyz * e.hang + d * sp; o.t = 0.; o.life = e.v.w * (.12 + pow(h(r + 4u), 1.6) * 1.1); let hot = pow(h(r + 5u), 3.2); o.c = e.c.xyz * (.10 + 1.5 * hot); o.w = e.c.w * (.5 + h(r + 6u)); s[(e.first + k) % u.n] = o; }
      @compute @workgroup_size(64) fn drift(@builtin(global_invocation_id) g: vec3u) {
        let i = g.x; if (i >= u.n) { return; } var o = s[i]; if (o.life <= 0. || o.t >= o.life) { oA[i] = vec4f(0.); oC[i] = vec4f(0.); return; }
        // small light things: the air stops them quickly, eddies push them about, then they fall
        o.t += u.dt; let r = f32(i % 97u) * .37; let e = vec3f(sin(o.p.y * .31 + r + o.t * 5.), sin(o.p.z * .27 + r * 2. + o.t * 4.), sin(o.p.x * .29 + r * 3. + o.t * 6.)); o.v *= exp(-(1.1 + 26. * o.w) * u.dt * .55); o.v += (vec3f(0., -9.8, 0.) + e * 16. * smoothstep(0., .5, o.t)) * u.dt; o.p += o.v * u.dt; s[i] = o;
        let k = 1. - o.t / o.life; let tw = .75 + .25 * sin(o.t * 60. + r * 9.); oA[i] = vec4f(o.p, o.w); oB[i] = vec4f(o.p - o.v * u.len - vec3f(0., .002, 0.), 0.); oC[i] = vec4f(o.c * vec3f(k, pow(k, 1.9), pow(k, 3.4)) * k * tw, min(1., k * 1.6) * smoothstep(.0, .09, o.t)); }`;
    const mod = d.createShaderModule({ code }), lay = d.createBindGroupLayout({ entries: [0, 1, 2, 3].map(binding => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } })).concat([{ binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }, { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }]) }), pl = d.createPipelineLayout({ bindGroupLayouts: [lay] });
    this.pMake = d.createComputePipeline({ layout: pl, compute: { module: mod, entryPoint: 'birth' } }); this.pMove = d.createComputePipeline({ layout: pl, compute: { module: mod, entryPoint: 'drift' } }); this.bind = d.createBindGroup({ layout: lay, entries: [state, ...out, uni, jobs].map((buffer, binding) => ({ binding, resource: { buffer } })) });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', QUAD.p); g.setIndex(QUAD.i); ['aA', 'aB', 'aC'].forEach((n, i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(4), 4); a.gpuBuffer = out[i]; g.setAttribute(n, a); }); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(v3(), 1e9); this.mesh = new THREE.Mesh(g, FX.mS.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; fxScene.add(this.mesh); this.head = 0; this.alive = 0;
  },
  // n sparks from p. v: what they fly along with, speed: how fast they scatter, life in seconds, c: light, w: width in metres
  burst(p, v, n, speed, life, c, w, cone = 0, hang = 0.75) { n = Math.min(Math.round(n), this.N >> 2); if (n < 1 || this.jobs.length >= this.MAXJ) return; this.jobs.push([p.x, p.y, p.z, speed, v ? v.x : 0, v ? v.y : 0, v ? v.z : 0, life, c[0], c[1], c[2], w, this.head, n, cone, hang]); this.head = (this.head + n) % this.N; this.alive = Math.max(this.alive, life * 1.3); },
  clear() { this.jobs.length = 0; this.alive = 0; if (this.mesh) this.mesh.visible = false; },
  update(dt) {
    if (!this.on) return; if (this.dev !== renderer.device) { const n = this.N; this.N = 0; this.bufs = null; this.setSize(n); } this.alive -= dt; this.mesh.visible = this.alive > 0 || this.jobs.length > 0; if (!this.mesh.visible || !dt) return; const d = this.dev, J = this.jobs, a = new ArrayBuffer(Math.max(1, J.length) * 64), f = new Float32Array(a), i = new Uint32Array(a); let total = 0; J.forEach((q, k) => { q.forEach((v, m) => { if (m === 12 || m === 13) i[k * 16 + m] = v; else f[k * 16 + m] = v; }); total += q[13]; });
    const u = new ArrayBuffer(48), uf = new Float32Array(u), ui = new Uint32Array(u); uf[0] = dt; ui[1] = this.N; ui[2] = J.length; uf[3] = Math.random(); uf[7] = 0.022; ui[8] = total; d.queue.writeBuffer(this.uni, 0, u); if (J.length) d.queue.writeBuffer(this.jobBuf, 0, a); const p = renderer.encoder().beginComputePass(); p.setBindGroup(0, this.bind); if (total) { p.setPipeline(this.pMake); p.dispatchWorkgroups(Math.ceil(total / 64)); } p.setPipeline(this.pMove); p.dispatchWorkgroups(Math.ceil(this.N / 64)); p.end(); J.length = 0;
  }
};
