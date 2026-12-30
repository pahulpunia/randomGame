/* Draws a three.js scene with WebGPU, from the same GLSL (ShaderMaterial, glslVersion GLSL3) that THREE.WebGLRenderer draws, so a game has one
   set of shaders and picks the engine when it starts:

     const renderer = await GPU3.create({ canvas }) || new THREE.WebGLRenderer({ canvas });      // null: this browser or graphics card can't

   It does what our own-shader games need and nothing else: Mesh, InstancedMesh, InstancedBufferGeometry, groups, layers, render order, frustum
   culling, render targets (several colours, antialiased, with a depth texture you can read), Data / Data3D / DataArray / Canvas textures,
   blending, depth, culling, scene.overrideMaterial (depth only). It doesn't do three.js's own lit materials: those need three's WebGPURenderer.
   Shaders and pictures behave as in WebGL (see glsl2wgsl.js). Extras for WebGPU only code: renderer.device, renderer.encoder() (the command
   encoder of this frame, for compute passes) and attribute.gpuBuffer (draw from a buffer that a compute shader fills). */
(function (root) {
  'use strict';
  const T = root.THREE, align = (n, a) => Math.ceil(n / a) * a, CHUNK = 1 << 20;
  const FORMAT = new Map([[T.RGBAFormat, { [T.UnsignedByteType]: ['rgba8unorm', 4], [T.HalfFloatType]: ['rgba16float', 8], [T.FloatType]: ['rgba32float', 16] }], [T.RGFormat, { [T.UnsignedByteType]: ['rg8unorm', 2], [T.HalfFloatType]: ['rg16float', 4], [T.FloatType]: ['rg32float', 8] }], [T.RedFormat, { [T.UnsignedByteType]: ['r8unorm', 1], [T.HalfFloatType]: ['r16float', 2], [T.FloatType]: ['r32float', 4] }]]);
  const formatOf = t => { const f = FORMAT.get(t.format), r = f && f[t.type]; if (!r) throw new Error(`GPU3: texture format ${t.format} with type ${t.type} isn't supported`); return r; };
  const WRAP = { [T.RepeatWrapping]: 'repeat', [T.ClampToEdgeWrapping]: 'clamp-to-edge', [T.MirroredRepeatWrapping]: 'mirror-repeat' }, MIPS = new Set([T.NearestMipmapNearestFilter, T.NearestMipmapLinearFilter, T.LinearMipmapNearestFilter, T.LinearMipmapLinearFilter]);
  const FACTOR = { [T.ZeroFactor]: 'zero', [T.OneFactor]: 'one', [T.SrcColorFactor]: 'src', [T.OneMinusSrcColorFactor]: 'one-minus-src', [T.SrcAlphaFactor]: 'src-alpha', [T.OneMinusSrcAlphaFactor]: 'one-minus-src-alpha', [T.DstAlphaFactor]: 'dst-alpha', [T.OneMinusDstAlphaFactor]: 'one-minus-dst-alpha', [T.DstColorFactor]: 'dst', [T.OneMinusDstColorFactor]: 'one-minus-dst', [T.SrcAlphaSaturateFactor]: 'src-alpha-saturated' };
  const EQUATION = { [T.AddEquation]: 'add', [T.SubtractEquation]: 'subtract', [T.ReverseSubtractEquation]: 'reverse-subtract', [T.MinEquation]: 'min', [T.MaxEquation]: 'max' };
  const DEPTH = { [T.NeverDepth]: 'never', [T.AlwaysDepth]: 'always', [T.LessDepth]: 'less', [T.LessEqualDepth]: 'less-equal', [T.EqualDepth]: 'equal', [T.GreaterEqualDepth]: 'greater-equal', [T.GreaterDepth]: 'greater', [T.NotEqualDepth]: 'not-equal' };
  const blend = (sc, dc, sa, da, op = 'add', opA = op) => ({ color: { srcFactor: sc, dstFactor: dc, operation: op }, alpha: { srcFactor: sa, dstFactor: da, operation: opA } });
  function blendOf(m) {
    const pre = m.premultipliedAlpha; switch (m.blending) {
      case T.NoBlending: return null; case T.NormalBlending: return m.transparent ? blend(pre ? 'one' : 'src-alpha', 'one-minus-src-alpha', 'one', 'one-minus-src-alpha') : null; case T.AdditiveBlending: return blend(pre ? 'one' : 'src-alpha', 'one', 'one', 'one');
      case T.CustomBlending: return blend(FACTOR[m.blendSrc], FACTOR[m.blendDst], FACTOR[m.blendSrcAlpha === null ? m.blendSrc : m.blendSrcAlpha], FACTOR[m.blendDstAlpha === null ? m.blendDst : m.blendDstAlpha], EQUATION[m.blendEquation], EQUATION[m.blendEquationAlpha === null ? m.blendEquation : m.blendEquationAlpha]);
    } throw new Error('GPU3: this blending isn\'t supported');
  }
  // what a buffer of numbers is called
  function vertexFormat(a) {
    const n = a.itemSize, A = a.array, k = a.normalized; if (A instanceof Float32Array) return n === 1 ? 'float32' : 'float32x' + n; const name = A instanceof Uint8Array || A instanceof Uint8ClampedArray ? ['uint8', 'unorm8'] : A instanceof Int8Array ? ['sint8', 'snorm8'] : A instanceof Uint16Array ? ['uint16', 'unorm16'] : A instanceof Int16Array ? ['sint16', 'snorm16'] : A instanceof Uint32Array ? ['uint32'] : null;
    if (!name || k && !name[1] || n === 3 && name[0] !== 'uint32') throw new Error('GPU3: vertex data of this kind isn\'t supported (use Float32Array, or 2 or 4 small numbers)'); return (k ? name[1] : name[0]) + (n > 1 ? 'x' + n : '');
  }
  const intKind = a => a.array instanceof Float32Array || a.normalized ? '' : a.array instanceof Int8Array || a.array instanceof Int16Array ? 'i' : 'u';

  // ---- filling the uniform block ----
  const V = (v, k) => Array.isArray(v) || ArrayBuffer.isView(v) ? v[k] : k === 0 ? (v.x !== undefined ? v.x : v.r) : k === 1 ? (v.y !== undefined ? v.y : v.g) : k === 2 ? (v.z !== undefined ? v.z : v.b) : v.w;
  const vec = n => (d, o, v) => { if (v.isColor) { d[o] = v.r; d[o + 1] = v.g; if (n > 2) d[o + 2] = v.b; return; } if (v.x !== undefined) { d[o] = v.x; d[o + 1] = v.y; if (n > 2) d[o + 2] = v.z; if (n > 3) d[o + 3] = v.w; return; } for (let k = 0; k < n; k++) d[o + k] = V(v, k); };
  const PUT = { float: (d, o, v) => { d[o] = v; }, vec2: vec(2), vec3: vec(3), vec4: vec(4), mat4: (d, o, v) => { const e = v.elements || v; for (let i = 0; i < 16; i++) d[o + i] = e[i]; }, mat3: (d, o, v) => { const e = v.elements || v; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) d[o + c * 4 + r] = e[c * 3 + r]; }, mat2: (d, o, v) => { const e = v.elements || v; for (let i = 0; i < 4; i++) d[o + i] = e[i]; } };
  for (const [t, n] of [['int', 1], ['uint', 1], ['bool', 1], ['ivec2', 2], ['ivec3', 3], ['ivec4', 4], ['uvec2', 2], ['uvec3', 3], ['uvec4', 4]]) PUT[t] = (d, o, v, I) => { if (n === 1) I[o] = v; else for (let k = 0; k < n; k++) I[o + k] = V(v, k); };
  const STRIDE = t => t === 'mat4' ? 16 : t === 'mat3' ? 12 : 4;
  // what a shader may ask for that isn't one of the material's own uniforms
  const _mv = new T.Matrix4(), _n = new T.Matrix3(), _p = new T.Vector3(), OWN = {
    modelMatrix: (o) => o.matrixWorld, viewMatrix: (o, c) => c.matrixWorldInverse, projectionMatrix: (o, c) => c.projectionMatrix, modelViewMatrix: (o, c) => _mv.multiplyMatrices(c.matrixWorldInverse, o.matrixWorld), normalMatrix: (o, c) => _n.getNormalMatrix(_mv.multiplyMatrices(c.matrixWorldInverse, o.matrixWorld)), cameraPosition: (o, c) => _p.setFromMatrixPosition(c.matrixWorld)
  };
  let ids = 0;

  class Program {
    constructor(R, key, src, depth, ints) {
      const d = R.device, s = this.s = root.GLSL2WGSL({ vertex: src.v, fragment: src.f, defines: src.d, depth, ints }); this.id = ++ids; this.key = key; this.bytes = align(s.bytes, 16); this.slot = align(this.bytes, 256);
      const mod = (code, what) => { const m = d.createShaderModule({ code, label: src.name + ' ' + what }); m.getCompilationInfo().then(i => { for (const q of i.messages) if (q.type === 'error') console.error(`WebGPU ${src.name} ${what} ${q.lineNum}: ${q.message}\n${code.split('\n')[q.lineNum - 1]}`); }); return m; };
      this.vs = mod(s.vs, 'vertex'); this.fs = s.fs ? mod(s.fs, 'fragment') : null; const vis = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
      this.g0 = s.uniforms.length ? d.createBindGroupLayout({ entries: [{ binding: 0, visibility: vis, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: this.bytes } }] }) : null;
      this.g1 = s.textures.length ? d.createBindGroupLayout({ entries: s.textures.flatMap((t, i) => [{ binding: i * 2, visibility: vis, texture: t.depth ? { sampleType: 'depth', multisampled: t.depth === 'ms' } : { sampleType: 'float', viewDimension: { sampler3D: '3d', sampler2DArray: '2d-array', samplerCube: 'cube' }[t.type] || '2d' } }, ...(t.depth ? [] : [{ binding: i * 2 + 1, visibility: vis, sampler: { type: 'filtering' } }])]) }) : null;
      this.layout = d.createPipelineLayout({ bindGroupLayouts: [this.g0 || R.none, ...(this.g1 ? [this.g1] : [])] }); this.writes = s.uniforms.map(u => ({ n: u.name, o: u.offset / 4, size: u.size, put: PUT[u.type], own: OWN[u.name], step: STRIDE(u.type) })); this.tex = s.textures; this.attrs = s.attributes; this.binds = new Map();
    }
  }

  class Renderer {
    constructor(canvas, adapter, device) {
      this.domElement = canvas; this.adapter = adapter; this.isWebGPU = true; this.autoClear = false; this.shadowMap = { enabled: false }; this.capabilities = { getMaxAnisotropy: () => 16, maxTextureSize: device.limits.maxTextureDimension2D }; this.info = { autoReset: false, render: { calls: 0, triangles: 0 }, memory: { textures: 0, geometries: 0 }, programs: [], reset() { this.render.calls = this.render.triangles = 0; } };
      this.ctx = canvas.getContext('webgpu'); this.format = navigator.gpu.getPreferredCanvasFormat(); this.frustum = new T.Frustum(); this.vp = new T.Matrix4(); this.sphere = new T.Sphere(); this.onLost = this.onError = null; this.use(device);
    }
    // everything made on the graphics card hangs off here, so that a new device (after a driver restart) starts clean
    use(device) {
      this.device = device; this.ctx.configure({ device, format: this.format, alphaMode: 'opaque' }); this.textures = new WeakMap(); this.targets = new WeakMap(); this.buffers = new WeakMap(); this.sources = new Map(); this.progs = new Map(); this.pipes = new Map(); this.waiting = new Map(); this.samplers = new Map(); this.blits = {}; this.chunks = []; this.chunk = 0; this.trash = []; this.enc = null; this.target = null; this.toClear = null;
      this.none = device.createBindGroupLayout({ entries: [] }); this.empty = device.createBindGroup({ layout: this.none, entries: [] }); device.addEventListener('uncapturederror', e => { if (device === this.device) this.fail(e.error.message.split('\n').slice(0, 6).join(' ')); }); device.lost.then(i => { if (device === this.device && i.reason !== 'destroyed' && this.onLost) this.onLost(i); });
    }
    encoder() { return this.enc || (this.enc = this.device.createCommandEncoder()); }
    setPixelRatio() {} getPixelRatio() { return 1; }
    setSize(w, h) { this.domElement.width = w; this.domElement.height = h; }
    setRenderTarget(t) { if (this.toClear && t !== this.target) this.pass([]).end(); this.target = t || null; } getRenderTarget() { return this.target; }
    clear(color = true, depth = true) { this.toClear = { color, depth }; }
    dispose() { this.device.destroy(); }

    // ---- textures ----
    sampler(t) {
      const mip = MIPS.has(t.minFilter), lin = t.minFilter === T.LinearFilter || t.minFilter === T.LinearMipmapLinearFilter || t.minFilter === T.LinearMipmapNearestFilter, mag = t.magFilter === T.LinearFilter, mips = t.minFilter === T.LinearMipmapLinearFilter || t.minFilter === T.NearestMipmapLinearFilter, an = lin && mag && mips ? Math.max(1, Math.min(16, t.anisotropy || 1)) : 1, k = [t.wrapS, t.wrapT, t.wrapR, lin, mag, mip, mips, an].join();
      let s = this.samplers.get(k); if (!s) { s = { id: ++ids, s: this.device.createSampler({ addressModeU: WRAP[t.wrapS], addressModeV: WRAP[t.wrapT], addressModeW: WRAP[t.wrapR] || 'clamp-to-edge', minFilter: lin ? 'linear' : 'nearest', magFilter: mag ? 'linear' : 'nearest', mipmapFilter: mips ? 'linear' : 'nearest', lodMaxClamp: mip ? 32 : 0, maxAnisotropy: an }) }; this.samplers.set(k, s); } return s;
    }
    drop(e) { if (e && e.tex) this.trash.push(e.tex); if (e && e.ms) this.trash.push(e.ms); }
    texture(t, kind) {
      if (!t) return this.blank(kind); if (t.renderTarget) { this.targetOf(t.renderTarget); return this.textures.get(t); } let e = this.textures.get(t); if (e && e.version === t.version) return e; const im = t.image; if (!im || !(im.width > 0) || im.complete === false) return this.blank(kind);
      const d = this.device, three = !!t.isData3DTexture, arr = !!t.isDataArrayTexture, [f0, bytes] = formatOf(t), format = f0 === 'rgba8unorm' && t.colorSpace === T.SRGBColorSpace ? 'rgba8unorm-srgb' : f0, w = im.width, h = im.height, n = three || arr ? im.depth : 1, levels = !three && t.generateMipmaps && MIPS.has(t.minFilter) ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
      if (!e || e.w !== w || e.h !== h || e.n !== n || e.format !== format || e.levels !== levels) { this.drop(e); if (!e) t.addEventListener('dispose', () => { const q = this.textures.get(t); if (q) { this.drop(q); this.textures.delete(t); this.info.memory.textures--; } }), this.info.memory.textures++; const tex = d.createTexture({ size: [w, h, n], format, mipLevelCount: levels, dimension: three ? '3d' : '2d', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | (three ? 0 : GPUTextureUsage.RENDER_ATTACHMENT) }); e = { id: ++ids, tex, view: tex.createView({ dimension: three ? '3d' : arr ? '2d-array' : '2d' }), w, h, n, layers: arr ? n : 1, format, levels }; this.textures.set(t, e); }
      e.version = t.version; if (im.data) d.queue.writeTexture({ texture: e.tex }, im.data, { bytesPerRow: w * bytes, rowsPerImage: h }, [w, h, n]); else d.queue.copyExternalImageToTexture({ source: im, flipY: !!t.flipY }, { texture: e.tex, premultipliedAlpha: !!t.premultiplyAlpha, colorSpace: 'srgb' }, [w, h]); if (levels > 1) this.mipmaps(e); if (t.onUpdate) t.onUpdate(t); return e;
    }
    blank(kind) { const k = 'blank' + kind; if (this[k + 'Of'] === this.device) return this[k]; const three = kind === 'sampler3D', arr = kind === 'sampler2DArray', dep = kind === 'depth', tex = this.device.createTexture({ size: [1, 1, 1], format: dep ? 'depth32float' : 'rgba8unorm', dimension: three ? '3d' : '2d', usage: GPUTextureUsage.TEXTURE_BINDING }); this[k + 'Of'] = this.device; return this[k] = { id: ++ids, tex, view: tex.createView({ dimension: three ? '3d' : arr ? '2d-array' : '2d' }) }; }
    // each level is the one above it at half the size
    mipmaps(e) {
      const d = this.device, B = this.blits[e.format] || (this.blits[e.format] = (() => { const m = d.createShaderModule({ code: '@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler; struct O { @builtin(position) p: vec4f, @location(0) u: vec2f } @vertex fn v(@builtin(vertex_index) i: u32) -> O { let q = vec2f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1.); return O(vec4f(q, 0., 1.), vec2f(q.x * .5 + .5, .5 - q.y * .5)); } @fragment fn f(i: O) -> @location(0) vec4f { return textureSampleLevel(t, s, i.u, 0.); }' }); return d.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format: e.format }] } }); })()), s = this.blitS && this.blitD === d ? this.blitS : (this.blitD = d, this.blitS = d.createSampler({ minFilter: 'linear', magFilter: 'linear' })), enc = d.createCommandEncoder();
      for (let y = 0; y < (e.layers || 1); y++) for (let l = 1; l < e.levels; l++) { const at = q => e.tex.createView({ dimension: '2d', baseMipLevel: q, mipLevelCount: 1, baseArrayLayer: y, arrayLayerCount: 1 }), p = enc.beginRenderPass({ colorAttachments: [{ view: at(l), loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(B); p.setBindGroup(0, d.createBindGroup({ layout: B.getBindGroupLayout(0), entries: [{ binding: 0, resource: at(l - 1) }, { binding: 1, resource: s }] })); p.draw(3); p.end(); } d.queue.submit([enc.finish()]);
    }
    // a picture to draw into: one or more colours, perhaps antialiased, perhaps with a depth picture that can be read afterwards
    targetOf(rt) {
      let e = this.targets.get(rt); const n = rt.samples > 1 ? 4 : 1; if (e && e.w === rt.width && e.h === rt.height && e.n === n) return e; const d = this.device, free = q => { for (const c of [...q.color, ...(q.depth ? [q.depth] : [])]) this.drop(c); }; if (e) free(e); else rt.addEventListener('dispose', () => { const q = this.targets.get(rt); if (q) { free(q); this.targets.delete(rt); for (const t of rt.textures) this.textures.delete(t); if (rt.depthTexture) this.textures.delete(rt.depthTexture); } });
      const size = [rt.width, rt.height], use = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC; e = { w: rt.width, h: rt.height, n, color: rt.textures.map(t => { const format = formatOf(t)[0], tex = d.createTexture({ size, format, usage: use }), ms = n > 1 ? d.createTexture({ size, format, sampleCount: n, usage: GPUTextureUsage.RENDER_ATTACHMENT }) : null, c = { id: ++ids, tex, view: tex.createView(), ms, msView: ms && ms.createView(), format }; this.textures.set(t, c); return c; }), depth: null };
      if (rt.depthBuffer) { const tex = d.createTexture({ size, format: 'depth32float', sampleCount: n, usage: GPUTextureUsage.RENDER_ATTACHMENT | (rt.depthTexture ? GPUTextureUsage.TEXTURE_BINDING : 0) }); e.depth = { id: ++ids, tex, view: tex.createView(), format: 'depth32float' }; if (rt.depthTexture) this.textures.set(rt.depthTexture, e.depth); } e.sig = e.color.map(c => c.format).join() + '|' + (e.depth ? 'd' : '') + '|' + n; e.sigD = '|' + (e.depth ? 'd' : '') + '|' + n; this.targets.set(rt, e); return e;
    }

    // ---- numbers ----
    buffer(a, usage) {
      if (a.gpuBuffer) return a.gpuBuffer; let e = this.buffers.get(a); const A = a.array; if (e && e.version === a.version) return e.buf; const q = this.device.queue, bytes = align(A.byteLength, 4);
      if (!e || e.bytes !== bytes) { if (e) this.trash.push(e.buf); e = { buf: this.device.createBuffer({ size: Math.max(4, bytes), usage: usage | GPUBufferUsage.COPY_DST }), bytes, version: -1 }; this.buffers.set(a, e); this.send(e.buf, A, 0, A.length); } else if (a.updateRanges && a.updateRanges.length) for (const r of a.updateRanges) this.send(e.buf, A, r.start, Math.min(r.count, A.length - r.start)); else this.send(e.buf, A, 0, A.length); e.version = a.version; return e.buf;
    }
    send(buf, A, start, count) { const b = A.BYTES_PER_ELEMENT; if (count <= 0) return; let from = start * b, to = (start + count) * b; from -= from & 3; if (to & 3) { to = align(to, 4); if (to > A.byteLength) { const last = to - 4, pad = new Uint8Array(4); pad.set(new Uint8Array(A.buffer, A.byteOffset + last, A.byteLength - last)); this.device.queue.writeBuffer(buf, last, pad); to = last; } } if (to > from) this.device.queue.writeBuffer(buf, from, A.buffer, A.byteOffset + from, to - from); }
    slot(bytes) { let c = this.chunks[this.chunk]; if (c && c.at + bytes > CHUNK) c = this.chunks[++this.chunk]; if (!c) { const ab = new ArrayBuffer(CHUNK); c = this.chunks[this.chunk] = { id: ++ids, buf: this.device.createBuffer({ size: CHUNK, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), f: new Float32Array(ab), i: new Int32Array(ab), at: 0, bind: new Map() }; } const at = c.at; c.at += bytes; this.slotAt = at; return c; }

    // ---- shaders and pipelines ----
    source(m) { let s = m.__gpu; if (s && s.v === m.vertexShader && s.f === m.fragmentShader) return s; const d = m.defines && Object.keys(m.defines).length ? m.defines : null, k = m.vertexShader + '\n@@\n' + m.fragmentShader + (d ? JSON.stringify(d) : ''); s = this.sources.get(k); if (!s) { const tex = [...(m.vertexShader + m.fragmentShader).matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?sampler\w+\s+([^;]+);/g)].flatMap(x => x[1].split(',').map(n => n.trim())); s = { id: ++ids, v: m.vertexShader, f: m.fragmentShader, d, tex: [...new Set(tex)], name: m.name || 'shader ' + ids }; this.sources.set(k, s); } m.__gpu = s; return s; }
    program(m, geo, ints) {
      const s = this.source(m), un = m.uniforms; let k = s.id + ints.k; for (const n of s.tex) { const q = un[n], t = q && q.value; if (t && t.isDepthTexture) k += n + (t.renderTarget && t.renderTarget.samples > 1 ? '+' : '-'); } let p = this.progs.get(k); if (p) return p; const depth = {}; for (const n of s.tex) { const t = un[n] && un[n].value; if (t && t.isDepthTexture) depth[n] = t.renderTarget && t.renderTarget.samples > 1 ? 'ms' : 'one'; } p = new Program(this, k, s, depth, ints.map); this.progs.set(k, p); this.info.programs.push(p); return p;
    }
    ints(g) { let e = g.__gpuInts; if (!e) { const map = {}; let k = '|'; for (const n in g.attributes) { const q = intKind(g.attributes[n]); if (q) { map[n] = q; k += n + q; } } e = g.__gpuInts = { map, k }; } return e; }
    shape(p, g, o) {   // how this geometry's numbers are laid out for this program
      const key = p.id; let m = g.__gpuShape; if (!m) m = g.__gpuShape = new Map(); const inst = o.isInstancedMesh ? 'i' : ''; let s = m.get(key + inst); if (s) return s; const list = p.attrs.map(q => { const a = q.name === 'instanceMatrix' ? o.instanceMatrix : g.attributes[q.name]; if (!a) throw new Error(`GPU3: ${p.key}: the geometry has no "${q.name}"`); const step = a.isInstancedBufferAttribute ? 'instance' : 'vertex', bytes = a.itemSize * a.array.BYTES_PER_ELEMENT; return q.type === 'mat4' ? { arrayStride: 64, stepMode: step, attributes: [0, 1, 2, 3].map(i => ({ shaderLocation: q.loc + i, offset: i * 16, format: 'float32x4' })) } : { arrayStride: bytes, stepMode: step, attributes: [{ shaderLocation: q.loc, offset: 0, format: vertexFormat(a) }] }; });
      const k = list.map(b => b.arrayStride + b.stepMode[0] + b.attributes[0].format).join(); s = { list, k }; m.set(key + inst, s); return s;
    }
    pipeline(p, m, shape, T_, soon) {
      const flip = this.target ? 1 : 0, dw = m.depthTest && m.depthWrite, soft = !!m.alphaToCoverage && T_.n > 1 && T_.colors.length > 0, k = `${p.id};${shape.k};${T_.sig};${flip}${soft ? 'c' : ''}${m.side}${m.blending}${m.transparent ? 1 : 0}${m.premultipliedAlpha ? 1 : 0}${m.depthTest ? 1 : 0}${dw ? 1 : 0}${m.depthFunc}${m.colorWrite ? 1 : 0}${m.blending === T.CustomBlending ? [m.blendSrc, m.blendDst, m.blendSrcAlpha, m.blendDstAlpha, m.blendEquation, m.blendEquationAlpha].join() : ''}`; let r = this.pipes.get(k); if (r) return r; if (soon && this.waiting.has(k)) return this.waiting.get(k);
      const b = blendOf(m), d = { label: p.s.name, layout: p.layout, vertex: { module: p.vs, buffers: shape.list, constants: { FLIP: flip ? -1 : 1 } }, primitive: { topology: 'triangle-list', frontFace: flip ? 'cw' : 'ccw', cullMode: m.side === T.DoubleSide ? 'none' : m.side === T.BackSide ? 'front' : 'back' }, multisample: { count: T_.n, alphaToCoverageEnabled: soft } };
      if (T_.colors.length) d.fragment = { module: p.fs, targets: T_.colors.map(format => ({ format, blend: b || undefined, writeMask: m.colorWrite ? 15 : 0 })) }; if (T_.depth) d.depthStencil = { format: T_.depth, depthWriteEnabled: dw, depthCompare: m.depthTest ? DEPTH[m.depthFunc] : 'always' };
      if (soon) { const w = this.device.createRenderPipelineAsync(d).then(q => { this.pipes.set(k, q); this.waiting.delete(k); }, e => { this.waiting.delete(k); this.fail(e.message); }); this.waiting.set(k, w); return w; } r = this.device.createRenderPipeline(d); this.pipes.set(k, r); return r;
    }

    // ---- a pass ----
    layoutOf(noColor) { if (!this.target) return { sig: this.format, colors: [this.format], depth: null, n: 1 }; const e = this.targetOf(this.target); return { sig: noColor ? e.sigD : e.sig, colors: noColor ? [] : e.color.map(c => c.format), depth: e.depth && e.depth.format, n: e.n }; }
    pass(list, noColor) {
      const c = this.toClear; this.toClear = null; const op = c && c.color ? 'clear' : 'load', black = { r: 0, g: 0, b: 0, a: 1 }; if (!this.target) return this.encoder().beginRenderPass({ colorAttachments: [{ view: this.ctx.getCurrentTexture().createView(), loadOp: op, clearValue: black, storeOp: 'store' }] });
      const rt = this.target, e = this.targetOf(rt); return this.encoder().beginRenderPass({ colorAttachments: noColor ? [] : e.color.map(q => q.ms ? { view: q.msView, resolveTarget: q.view, loadOp: op, clearValue: black, storeOp: rt.storeMultisampledColorBuffer === false ? 'discard' : 'store' } : { view: q.view, loadOp: op, clearValue: black, storeOp: 'store' }), ...(e.depth ? { depthStencilAttachment: { view: e.depth.view, depthLoadOp: c && c.depth ? 'clear' : 'load', depthClearValue: 1, depthStoreOp: 'store' } } : {}) });
    }
    gather(scene, camera, every) {
      const solid = [], clear = [], over = scene.overrideMaterial, F = this.frustum, S = this.sphere, VP = this.vp.elements; const walk = o => {
        if (!o.visible && !every) return; if (o.isMesh && (every || o.layers.test(camera.layers))) { const g = o.geometry, m = over || o.material; if (m && m.visible) { let ok = true; if (o.frustumCulled && !every) { if (!g.boundingSphere) g.computeBoundingSphere(); ok = F.intersectsSphere(S.copy(g.boundingSphere).applyMatrix4(o.matrixWorld)); } if (ok) { const e = o.matrixWorld.elements; (m.transparent ? clear : solid).push({ o, g, m, z: VP[2] * e[12] + VP[6] * e[13] + VP[10] * e[14] + VP[14] }); } } } for (const c of o.children) walk(c);
      }; walk(scene); solid.sort((a, b) => a.o.renderOrder - b.o.renderOrder || a.z - b.z); clear.sort((a, b) => a.o.renderOrder - b.o.renderOrder || b.z - a.z); return solid.concat(clear);
    }
    look(scene, camera) { if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld(); if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld(); this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.vp); }
    render(scene, camera) {
      this.look(scene, camera); const over = scene.overrideMaterial, list = this.gather(scene, camera), noColor = !!over && !over.colorWrite; for (const d of list) d.o.onBeforeRender(this, scene, camera, d.g, d.m, null);
      // anything new (textures, numbers) is sent before the pass is written down
      const L = this.layoutOf(noColor), jobs = []; for (const d of list) { const j = this.prepare(d, camera, L); if (j) jobs.push(j); } const pass = this.pass(list, noColor); let lp = null, l1 = null, li = null; const lv = []; for (const j of jobs) {
        if (j.pipe !== lp) { pass.setPipeline(j.pipe); lp = j.pipe; } if (j.b0) pass.setBindGroup(0, j.b0, [j.at]); else pass.setBindGroup(0, this.empty); if (j.b1 && j.b1 !== l1) { pass.setBindGroup(1, j.b1); l1 = j.b1; } for (let i = 0; i < j.vb.length; i++) if (lv[i] !== j.vb[i]) { pass.setVertexBuffer(i, j.vb[i]); lv[i] = j.vb[i]; }
        if (j.ib) { if (j.ib !== li) { pass.setIndexBuffer(j.ib, j.ix); li = j.ib; } pass.drawIndexed(j.count, j.inst, j.first); } else pass.draw(j.count, j.inst, j.first); this.info.render.calls++; this.info.render.triangles += j.count / 3 * j.inst;
      } pass.end(); if (!this.target) this.submit();
    }
    // depth-only drawing (scene.overrideMaterial) has shaders of its own
    plain(m, o) { if (m.isShaderMaterial) return m; const k = (o.isInstancedMesh ? 'i' : 'm') + m.side, D = this.depthOnly || (this.depthOnly = {}); return D[k] || (D[k] = { vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * ${o.isInstancedMesh ? 'instanceMatrix * ' : ''}vec4(position, 1.); }`, fragmentShader: '', uniforms: {}, side: m.side, blending: T.NoBlending, transparent: false, premultipliedAlpha: false, depthTest: true, depthWrite: true, depthFunc: T.LessEqualDepth, colorWrite: false, name: 'depth only' }); }
    prepare({ o, g, m: m0 }, camera, L) {
      const m = this.plain(m0, o), dr = g.drawRange, ix = g.index, total = ix ? ix.count : g.attributes.position.count, first = dr.start, count = Math.min(total - first, dr.count); let inst = 1; if (o.isInstancedMesh) inst = o.count; else if (g.isInstancedBufferGeometry) { inst = g.instanceCount; if (inst === Infinity) { inst = 1; for (const n in g.attributes) { const a = g.attributes[n]; if (a.isInstancedBufferAttribute) { inst = a.count; break; } } } } if (count <= 0 || inst <= 0) return null;
      if (!g.__gpuFree) { g.__gpuFree = true; g.addEventListener('dispose', () => { for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])]) { const e = this.buffers.get(a); if (e) { this.trash.push(e.buf); this.buffers.delete(a); } } }); }
      const p = this.program(m, g, this.ints(g)), shape = this.shape(p, g, o), pipe = this.pipeline(p, m, shape, L), vb = p.attrs.map(q => this.buffer(q.name === 'instanceMatrix' ? o.instanceMatrix : g.attributes[q.name], GPUBufferUsage.VERTEX)), j = { pipe, vb, count, inst, first, b0: null, at: 0, b1: null, ib: ix ? this.buffer(ix, GPUBufferUsage.INDEX) : null, ix: ix ? (ix.array instanceof Uint32Array ? 'uint32' : 'uint16') : null };
      if (p.g0) { const c = this.slot(p.slot), at = this.slotAt, b = at / 4, un = m.uniforms; for (const w of p.writes) { const q = un[w.n]; let v; if (q) v = q.value; else if (w.own) v = w.own(o, camera); else throw new Error(`GPU3: no uniform "${w.n}"`); if (v === null || v === undefined) continue; if (w.size) for (let i = 0; i < w.size && i < v.length; i++) w.put(c.f, b + w.o + i * w.step, v[i], c.i); else w.put(c.f, b + w.o, v, c.i); } j.at = at; j.b0 = c.bind.get(p.id); if (!j.b0) { j.b0 = this.device.createBindGroup({ layout: p.g0, entries: [{ binding: 0, resource: { buffer: c.buf, offset: 0, size: p.bytes } }] }); c.bind.set(p.id, j.b0); } }
      if (p.g1) j.b1 = this.bindTextures(p, m); return j;
    }
    bindTextures(p, m) {
      let k = ''; const es = p.tex.map(t => { const u = m.uniforms[t.name], v = u ? u.value : null, e = this.texture(v, t.depth ? 'depth' : t.type), s = t.depth ? null : this.sampler(v || BLANK); k += e.id + (s ? '.' + s.id : '') + ','; return { e, s }; }); let b = p.binds.get(k); if (b) return b; if (p.binds.size > 80) p.binds.clear(); b = this.device.createBindGroup({ layout: p.g1, entries: es.flatMap(({ e, s }, i) => [{ binding: i * 2, resource: e.view }, ...(s ? [{ binding: i * 2 + 1, resource: s.s }] : [])]) }); p.binds.set(k, b); return b;
    }
    // the driver refused something; the page can decide what to do without
    fail(m) { console.error('WebGPU: ' + m); if (this.onError) this.onError(m); }
    submit() {
      const q = this.device.queue; for (let i = 0; i <= this.chunk && i < this.chunks.length; i++) { const c = this.chunks[i]; if (c.at) q.writeBuffer(c.buf, 0, c.f.buffer, 0, c.at); c.at = 0; } this.chunk = 0; if (this.enc) { q.submit([this.enc.finish()]); this.enc = null; } for (const t of this.trash) t.destroy(); this.trash.length = 0;
    }
    // the numbers in a render target, as WebGLRenderer.readRenderTargetPixels would give them (row 0 at the bottom); for tests and photos
    async read(rt, i = 0) {
      this.submit(); const e = this.targetOf(rt).color[i], d = this.device, w = e.tex.width, h = e.tex.height, half = e.format === 'rgba16float', px = half ? 8 : 4, row = align(w * px, 256), buf = d.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), enc = d.createCommandEncoder(); if (!half && e.format !== 'rgba8unorm') throw new Error('GPU3.read: only rgba8 and rgba16f'); enc.copyTextureToBuffer({ texture: e.tex }, { buffer: buf, bytesPerRow: row }, [w, h]); d.queue.submit([enc.finish()]); await buf.mapAsync(GPUMapMode.READ);
      const a = buf.getMappedRange(), out = half ? new Float32Array(w * h * 4) : new Uint8Array(w * h * 4), A = half ? new Uint16Array(a) : new Uint8Array(a), R = half ? row / 2 : row; for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) out[y * w * 4 + x] = half ? T.DataUtils.fromHalfFloat(A[y * R + x]) : A[y * R + x]; buf.destroy(); return out;
    }
    // get everything in a scene ready to draw into the current target, without holding the page up. Resolves when it is
    warm(scene, camera) { this.look(scene, camera); const over = scene.overrideMaterial, L = this.layoutOf(!!over && !over.colorWrite), all = []; for (const d of this.gather(scene, camera, true)) { if (over && !d.o.layers.test(camera.layers)) continue; const m = this.plain(d.m, d.o), p = this.program(m, d.g, this.ints(d.g)), r = this.pipeline(p, m, this.shape(p, d.g, d.o), L, true); if (r && r.then) all.push(r); } return Promise.all(all); }
  }
  const BLANK = { wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping, wrapR: T.ClampToEdgeWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter, anisotropy: 1 };

  // software: also take a WebGPU that runs on the processor (tests do; players are better off with WebGL then)
  async function open(software) {
    if (typeof navigator === 'undefined' || !navigator.gpu) return null; const adapter = await navigator.gpu.requestAdapter(/Windows/.test(navigator.userAgent) ? {} : { powerPreference: 'high-performance' }); if (!adapter) return null; const i = adapter.info || {}; if (!software && (adapter.isFallbackAdapter || i.isFallbackAdapter || /swiftshader|llvmpipe|lavapipe|basic render/i.test([i.vendor, i.architecture, i.device, i.description].join(' ')))) return null;
    const requiredFeatures = ['timestamp-query', 'float32-filterable'].filter(f => adapter.features.has(f)); return { adapter, device: await adapter.requestDevice({ requiredFeatures }) };
  }
  async function create({ canvas, software = false } = {}) { try { const a = await open(software); return a ? new Renderer(canvas, a.adapter, a.device) : null; } catch (e) { console.warn('WebGPU not used: ' + e.message); return null; } }
  root.GPU3 = { create, open, Renderer };
})(window);
