#!/usr/bin/env node
// Packs the Poly Haven models (CC0) the game uses, and three cars from the Zuujis CC0 car pack
// (github.com/zuujis-cc0/free-game-assets-cars: copy <name>.glb to <src>/car_<name>/car_<name>.glb), into src/models/<name>.glb: one baked colour texture each (the
// ambient occlusion map multiplied in, so the small dents and gaps stay dark; the normal and roughness maps are
// dropped: the game's own shader lights everything), the mesh simplified with meshoptimizer to a triangle budget
// (never further than the error allowed), and positions, normals and UVs quantised and meshopt-compressed
// (EXT_meshopt_compression: src/meshopt-decoder.js, written here from libs/three's copy, unpacks them). Also writes
// tools/models.json and src/model-sizes.js: each model's size in metres.
//
//   npm i --prefix "Wrong Floor/tools"                       once (the game itself needs nothing installed)
//   node "Wrong Floor/tools/make-models.mjs" <folder>          <folder>/<name>/<name>_1k.gltf + .bin + textures/, as
//                                                             Poly Haven's 1k glTF downloads (or the zuujis-cc0 mirror,
//                                                             github.com/zuujis-cc0/polyhaven-models-*) come
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, flatten, join, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'src', 'models');
const SRC = process.argv[2];
if (!SRC) { console.error('usage: node make-models.mjs <folder of Poly Haven 1k glTF models> [name ...]'); process.exit(2); }
// name: [triangle budget, texture size, simplifier error allowed (default 0.008: a share of the model's size, so a
// small thing seen up close, like the camera on the wall, keeps its shape), only the nodes whose names contain this]
// Things you see close up (on the walls at eye height, the fuse box, what you hide behind) get the most.
const MODELS = {
  // on the walls
  security_camera_01: [6000, 512, 0.004], fire_alarm: [3000, 512], wall_clock: [3700, 512], power_box_01: [5000, 512],
  // the fuses' boxes, decor and things to hide behind
  cardboard_box_01: [1600, 512], WetFloorSign_01: [300, 512], plastic_monobloc_chair_01: [2400, 256], plastic_broom: [1600, 256],
  // the car park
  covered_car: [6000, 512, 0.004], old_tyre: [2900, 256], concrete_road_barrier: [1500, 512], utility_box_01: [2400, 512], caged_hanging_light: [4000, 256],
  metal_jerrycan: [3000, 512], propane_tank: [3000, 512], fire_hydrant: [4000, 512, 0.008, '_aged'],
  // the pipeworks
  Barrel_01: [2700, 512], Barrel_02: [2700, 512], wooden_crate_01: [2000, 512], hanging_industrial_lamp: [3000, 256], wooden_ladder: [2400, 256], metal_toolbox: [4000, 512],
  // the office at the start
  metal_office_desk: [4000, 512], modern_arm_chair_01: [4500, 512], SchoolChair_01: [3000, 256], office_notepads: [700, 256], stationery_supplies: [4500, 512],
  // the parked cars: no textures, a colour per material; the glass kept (as dark windows) and the paint white, so the
  // game paints each car its own colour
  car_skipjack: [3000, 0, 0.01, null, { car: true }], car_quickstep: [3000, 0, 0.01, null, { car: true }], car_broadside: [3000, 0, 0.01, null, { car: true }],
};
const only = process.argv.slice(3);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
// the decoder the game needs, as a plain script (the copy in libs/three is a module)
const dec = fs.readFileSync(path.join(HERE, '..', '..', 'libs', 'three', 'examples', 'jsm', 'libs', 'meshopt_decoder.module.js'), 'utf8');
fs.writeFileSync(path.join(HERE, '..', 'src', 'meshopt-decoder.js'), '// Made by tools/make-models.mjs from libs/three/examples/jsm/libs/meshopt_decoder.module.js (MIT, meshoptimizer): unpacks\n// the models (EXT_meshopt_compression). A plain script: sets window.MeshoptDecoder.\n' + dec.replace(/export\s*\{\s*MeshoptDecoder\s*\};?\s*$/, 'window.MeshoptDecoder = MeshoptDecoder;\n'));
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const infoPath = path.join(HERE, 'models.json');
const info = fs.existsSync(infoPath) ? JSON.parse(fs.readFileSync(infoPath, 'utf8')) : {};
let total = 0;
for (const [name, [tris, tex, err, keep, opt = {}]] of Object.entries(MODELS)) {
  if (only.length && !only.includes(name)) continue;
  const dir = path.join(SRC, name), file = fs.existsSync(dir) && fs.readdirSync(dir).find(f => f.endsWith('.gltf') || f.endsWith('.glb'));
  if (!file) { console.log('missing ' + name); continue; }
  const doc = await io.read(path.join(dir, file));
  // one of several variants side by side: keep it, moved to the middle
  if (keep) for (const node of doc.getRoot().listNodes()) { if (!node.getName().includes(keep)) node.dispose(); else node.setTranslation([0, 0, 0]); }
  // glass would come out as an opaque lid (the clock's face, the camera's lens): drop it. A car keeps its windows, dark
  if (!opt.car) for (const me of doc.getRoot().listMeshes()) for (const p of me.listPrimitives()) { const m = p.getMaterial(); if (m && /glass/i.test(m.getName())) p.dispose(); }
  if (opt.car) {
    for (const m of doc.getRoot().listMaterials()) {
      if (m.getName() === 'paint') m.setBaseColorFactor([1, 1, 1, 1]);
      if (m.getName() === 'glass') m.setBaseColorFactor([0.05, 0.06, 0.07, 1]);
    }
    // (the interior stays: the pillars between the windows are part of it, and without them you see through the car)
  }
  // the ambient occlusion (the red of Poly Haven's ARM map) multiplied into the colour, once per colour map
  const baked = new Set();
  for (const m of doc.getRoot().listMaterials()) {
    const base = m.getBaseColorTexture(), occ = m.getOcclusionTexture();
    if (!base || !occ || occ === base || baked.has(base)) continue;
    baked.add(base);
    const { data: d, info: di } = await sharp(Buffer.from(base.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { data: a } = await sharp(Buffer.from(occ.getImage())).resize(di.width, di.height).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0, j = 0; j < a.length; i += 3, j++) { const k = 0.45 + 0.55 * a[j] / 255; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
    base.setImage(await sharp(d, { raw: { width: di.width, height: di.height, channels: 3 } }).png().toBuffer()); base.setMimeType('image/png');
  }
  // keep only the colour map
  // (and opaque: the game draws no cut-outs, so the colour maps can all be JPEGs)
  for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null); m.setAlphaMode('OPAQUE'); }
  await doc.transform(prune(), dedup(), flatten(), join(), weld());
  const count = () => doc.getRoot().listMeshes().reduce((n, me) => n + me.listPrimitives().reduce((k, p) => k + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
  const before = count();
  // (a car keeps the edges of its open parts, the window panes and seams: simplified freely the thin pillar between
  // two side windows went, and you could see through the car)
  if (before > tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tris / before, error: err || 0.008, lockBorder: !!opt.car }));
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 80 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
  const after = count();
  // size in metres (from the accessors' bounds, in the scene's units)
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const node of doc.getRoot().listNodes()) {
    const me = node.getMesh(); if (!me) continue;
    const mtx = node.getWorldMatrix();
    for (const p of me.listPrimitives()) {
      const a = p.getAttribute('POSITION'), v = [0, 0, 0];
      for (let i = 0; i < a.getCount(); i++) {
        a.getElement(i, v);
        const x = mtx[0] * v[0] + mtx[4] * v[1] + mtx[8] * v[2] + mtx[12], y = mtx[1] * v[0] + mtx[5] * v[1] + mtx[9] * v[2] + mtx[13], z = mtx[2] * v[0] + mtx[6] * v[1] + mtx[10] * v[2] + mtx[14];
        lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)]; hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)];
      }
    }
  }
  const out = path.join(OUT, name + '.glb');
  await io.write(out, doc);
  const size = fs.statSync(out).size; total += size;
  info[name] = { lo: lo.map(v => +v.toFixed(3)), hi: hi.map(v => +v.toFixed(3)), tris: Math.round(after) };
  console.log(`${name.padEnd(28)} ${String(Math.round(before)).padStart(6)} -> ${String(Math.round(after)).padStart(5)} tris  ${(size / 1024).toFixed(1).padStart(6)} KB  size ${hi.map((v, i) => (v - lo[i]).toFixed(2)).join(' x ')} m`);
}
fs.writeFileSync(infoPath, JSON.stringify(info, null, 1) + '\n');
// the same sizes as a script the game loads (gen.js places things by their real size before the models are loaded)
const js = Object.entries(info).filter(([n]) => MODELS[n]).map(([n, v]) => `  ${n}: { lo: [${v.lo.join(', ')}], hi: [${v.hi.join(', ')}] },`).join('\n');
fs.writeFileSync(path.join(HERE, '..', 'src', 'model-sizes.js'), `// Made by tools/make-models.mjs: each model's bounds in metres (its own axes, +z its front).\n'use strict';\nconst MODEL_SIZES = {\n${js}\n};\n`);
console.log(`total ${(total / 1024).toFixed(0)} KB`);
