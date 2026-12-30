# WebGPU for three.js games that write their own shaders

`webgpu.js` draws a three.js scene with WebGPU, using the same GLSL `ShaderMaterial`s that `THREE.WebGLRenderer` draws. The GLSL is translated
when the page loads (`glsl2wgsl.js`, a few milliseconds), so there is **one set of shaders**, the picture is the same on both, and browsers
without WebGPU get WebGL. Furball is built on it.

```html
<script src="../../libs/three/three.global.min.js"></script>
<script src="../../libs/webgpu/glsl2wgsl.js"></script>
<script src="../../libs/webgpu/webgpu.js"></script>
```

```js
const renderer = await GPU3.create({ canvas }) || new THREE.WebGLRenderer({ canvas });   // null: no WebGPU here (or only a software one)
renderer.setSize(w, h, false); renderer.autoClear = false;
renderer.setRenderTarget(target); renderer.clear(true, true, false); renderer.render(scene, camera);   // the same calls either way
```

A frame ends when something is drawn to the canvas (`setRenderTarget(null)`): that's when the work is sent off.

## What it can draw

Mesh, InstancedMesh, InstancedBufferGeometry, groups, layers, `renderOrder`, frustum culling, `scene.overrideMaterial` (depth only); render
targets with several colours, antialiasing (`samples: 4`) and a `depthTexture` that shaders read with `texture()` as usual; Data, Data3D,
DataArray and Canvas textures (RGBA, RG or R; 8-bit, half or full float) with small versions made for you; normal, additive and custom blending; `alphaToCoverage`
(soft edges for leaves and grass in an antialiased target).

It doesn't draw three.js's own lit materials (MeshStandardMaterial, lights, shadow maps, sprites, lines, points). A game that uses those needs
three's own `WebGPURenderer`, which in turn doesn't take GLSL.

## Writing shaders

GLSL ES 3.00 (`glslVersion: THREE.GLSL3`), as for WebGL. Not supported: structs, `switch`, `inverse()`, textures as function parameters,
assignments inside expressions, `#define` with parameters. The error says which line. A reversed `smoothstep(b, a, x)` works, and so do
variables outside of functions (`vec3 at; bool plant() { at = ...; }`).

- Integers in vertex data (`Uint8Array`, not normalised) arrive as floats, like in WebGL. Use 2 or 4 per vertex, not 3 (WebGPU can't).
- `c ? a : b` works both sides out, unless one of them reads a texture or calls a function (then it becomes an `if`).

## Only on WebGPU

- `renderer.isWebGPU`, `renderer.device`, `renderer.encoder()`: this frame's command encoder, for compute passes before you render.
- `attribute.gpuBuffer = buffer`: draw from a buffer a compute shader fills (usage `VERTEX | STORAGE`).
- `await renderer.warm(scene, camera)`: get every shader in a scene ready for the current target while something is loading, hidden things too.
- `renderer.onError = message => ...` when the driver refuses something (a frame with an error in it isn't drawn at all, so do without that
  part, or reload with WebGL).
- `renderer.onLost = () => ...` when the graphics driver restarts; `const a = await GPU3.open(); renderer.use(a.device)` sends everything again.
  Browsers put up with one crash: after a second within two minutes they refuse any 3D (WebGL too) on that site for a while. So switch to
  WebGL after the first one if it came right after the start (Furball's `Gfx.lost` and `Gfx.wait` do all this).
- `await renderer.read(target)`: the numbers in a render target (tests, photos).

## Testing

`node libs/webgpu/test.mjs` draws one scene that uses all of this with both engines and compares the numbers. Headless Chrome needs
`--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader` and `GPU3.create({ canvas, software: true })`, and it can't show a WebGPU canvas in
screenshots: use `renderer.read()`, or full Chrome on a virtual screen (`xvfb-run`).
