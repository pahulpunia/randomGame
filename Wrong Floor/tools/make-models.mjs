#!/usr/bin/env node
// Packs the Poly Haven models (CC0) the game uses into src/models/<name>.glb: one small baked colour texture each
// (the normal and roughness maps are dropped: the game's own shader lights everything), the mesh simplified with
// meshoptimizer to a triangle budget, and positions, normals and UVs quantised (KHR_mesh_quantization, which three.js
// reads as it is). Also writes src/models/models.json: each model's size in metres.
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
import { weld, simplify, prune, dedup, flatten, join, quantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'src', 'models');
const SRC = process.argv[2];
if (!SRC) { console.error('usage: node make-models.mjs <folder of Poly Haven 1k glTF models> [name ...]'); process.exit(2); }
// name: [triangle budget, texture size, simplifier error allowed (default 0.06; it's a share of the model's size,
// so keep it small for big smooth things like the car's cover), only the nodes whose names contain this]
const MODELS = {
  // the fuses' boxes, decor and things to hide behind
  cardboard_box_01: [400, 256], WetFloorSign_01: [300, 256], plastic_monobloc_chair_01: [700, 128], plastic_broom: [300, 128],
  security_camera_01: [500, 128], fire_alarm: [400, 128], power_box_01: [1200, 256, 0.2], wall_clock: [400, 128],
  // the car park
  covered_car: [2200, 256, 0.01], old_tyre: [400, 128], concrete_road_barrier: [300, 256], utility_box_01: [500, 256], caged_hanging_light: [1200, 128],
  metal_jerrycan: [400, 128], propane_tank: [500, 128], fire_hydrant: [500, 128, 0.06, '_aged'],
  // the pipeworks
  Barrel_01: [600, 256], Barrel_02: [600, 128], wooden_crate_01: [300, 256], hanging_industrial_lamp: [900, 128], wooden_ladder: [400, 128], metal_toolbox: [600, 128],
  // the office at the start
  metal_office_desk: [700, 256], modern_arm_chair_01: [900, 256], SchoolChair_01: [600, 128], office_notepads: [300, 128], stationery_supplies: [600, 128],
};
const only = process.argv.slice(3);
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const infoPath = path.join(HERE, 'models.json');
const info = fs.existsSync(infoPath) ? JSON.parse(fs.readFileSync(infoPath, 'utf8')) : {};
let total = 0;
for (const [name, [tris, tex, err, keep]] of Object.entries(MODELS)) {
  if (only.length && !only.includes(name)) continue;
  const dir = path.join(SRC, name), file = fs.existsSync(dir) && fs.readdirSync(dir).find(f => f.endsWith('.gltf'));
  if (!file) { console.log('missing ' + name); continue; }
  const doc = await io.read(path.join(dir, file));
  // one of several variants side by side: keep it, moved to the middle
  if (keep) for (const node of doc.getRoot().listNodes()) { if (!node.getName().includes(keep)) node.dispose(); else node.setTranslation([0, 0, 0]); }
  // glass would come out as an opaque lid (the clock's face, the camera's lens): drop it
  for (const me of doc.getRoot().listMeshes()) for (const p of me.listPrimitives()) { const m = p.getMaterial(); if (m && /glass/i.test(m.getName())) p.dispose(); }
  // keep only the colour map
  // (and opaque: the game draws no cut-outs, so the colour maps can all be JPEGs)
  for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null); m.setAlphaMode('OPAQUE'); }
  await doc.transform(prune(), dedup(), flatten(), join(), weld());
  const count = () => doc.getRoot().listMeshes().reduce((n, me) => n + me.listPrimitives().reduce((k, p) => k + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
  const before = count();
  if (before > tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tris / before, error: err || 0.06, lockBorder: false }));
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [tex, tex], quality: 80 }), prune(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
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
