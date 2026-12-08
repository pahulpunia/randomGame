#!/usr/bin/env node
// Packs the photo-scanned props into assets/props/ (no npm dependencies; ffmpeg shrinks the textures).
// Usage: node tools/make-props.js <folder with <name>.glb> [name ...]
//
// The GLBs come from the Blender step on the laptop: each Poly Haven model (CC0) is joined into one mesh, decimated
// to the triangle budget in tools/props.json and its colour baked into a single texture. Every prop becomes
//   <name>.prp      gzip of: positions u16x3 (quantised to the bounding box), uvs u16x2, indices u16, normals i8x3
//   <name>.jpg      the baked colour, shrunk to the size tools/props.json asks for (64-256 px) so it sits with the
//                   pixel-art textures instead of looking pasted in
//   manifest.json   per prop {nv, ni, lo, hi, sp}: real metres, Y up, the mesh moved so its footprint is centred on
//                   the origin and it stands on y = 0; sp is its shininess (0..1, from tools/props.json)
// With names after the folder only those props are (re)packed; the others already in the manifest are kept.
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const OUT = path.join(__dirname, '..', 'assets', 'props');
const LIST = JSON.parse(fs.readFileSync(path.join(__dirname, 'props.json'), 'utf8'));

// ---------- GLB ----------
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readGLB(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error(file + ' is not a GLB');
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4), chunk = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(chunk.toString('utf8')); else bin = chunk;
    off += 8 + len;
  }
  const acc = i => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type];
    const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || T.BYTES_PER_ELEMENT * n;
    const out = new T(a.count * n), view = new DataView(bin.buffer, bin.byteOffset + start);
    const get = { 5121: 'getUint8', 5120: 'getInt8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = view[get](k * stride + c * T.BYTES_PER_ELEMENT, true);
    if (a.normalized) { const f = new Float32Array(out.length), mx = { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType]; for (let k = 0; k < out.length; k++) f[k] = out[k] / mx; return f; }
    return out;
  };
  const img = i => { const im = json.images[json.textures[i].source], bv = json.bufferViews[im.bufferView]; return { bytes: bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength), mime: im.mimeType }; };
  return { json, acc, img };
}

// ---------- node transforms (column-major 4x4, like glTF) ----------
function trs(n) {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
const mul4 = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };

function pack(name, dir, info) {
  const g = readGLB(path.join(dir, name + '.glb')), js = g.json;
  const P = [], N = [], UV = [], IDX = [];let tex = null;
  // every mesh primitive in the scene, moved by its node's world transform
  const walk = (ni, parent) => {
    const n = js.nodes[ni], m = mul4(parent, trs(n));
    if (n.mesh !== undefined) for (const pr of js.meshes[n.mesh].primitives) {
      const pos = g.acc(pr.attributes.POSITION), nrm = pr.attributes.NORMAL !== undefined ? g.acc(pr.attributes.NORMAL) : null;
      const uv = pr.attributes.TEXCOORD_0 !== undefined ? g.acc(pr.attributes.TEXCOORD_0) : null, base = P.length / 3, cnt = pos.length / 3;
      for (let i = 0; i < cnt; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        if (nrm) { const a = nrm[i * 3], b = nrm[i * 3 + 1], c = nrm[i * 3 + 2], nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); } else N.push(0, 1, 0);
        UV.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0);
      }
      const ix = pr.indices !== undefined ? g.acc(pr.indices) : Array.from({ length: cnt }, (_, i) => i);
      for (const k of ix) IDX.push(base + k);
      const mat = pr.material !== undefined ? js.materials[pr.material] : null, bt = mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture;
      if (!tex && bt) tex = g.img(bt.index);
    }
    for (const k of n.children || []) walk(k, m);
  };
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const ni of js.scenes[js.scene || 0].nodes) walk(ni, I4);
  const nv = P.length / 3, ni = IDX.length;
  if (!nv || !ni) throw new Error(name + ': no mesh');
  if (nv > 65535) throw new Error(name + `: ${nv} vertices is too many for 16-bit indices (decimate harder)`);
  if (!tex) throw new Error(name + ': no base colour texture');
  // stand it on y = 0 with its footprint centred
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[i * 3 + c]); hi[c] = Math.max(hi[c], P[i * 3 + c]); }
  const sh = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] += sh[c];
  for (let c = 0; c < 3; c++) { lo[c] += sh[c]; hi[c] += sh[c]; if (hi[c] - lo[c] < 1e-6) hi[c] = lo[c] + 1e-6; }
  const pos = new Uint16Array(nv * 3), uv = new Uint16Array(nv * 2), idx = new Uint16Array(IDX), nrm = new Int8Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = Math.round((P[i * 3 + c] - lo[c]) / (hi[c] - lo[c]) * 65535); nrm[i * 3 + c] = Math.round(Math.max(-1, Math.min(1, N[i * 3 + c])) * 127); }
    for (let c = 0; c < 2; c++) uv[i * 2 + c] = Math.round(Math.max(0, Math.min(1, UV[i * 2 + c])) * 65535);// the bake keeps them in 0..1
  }
  const raw = Buffer.concat([pos, uv, idx, nrm].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const gz = zlib.gzipSync(raw, { level: 9 });
  // shrink the texture with ffmpeg (area filter, so the photo detail averages into a few clean pixels)
  const size = info.tex || 128, tmp = path.join(os.tmpdir(), 'prop_' + name + (tex.mime === 'image/png' ? '.png' : '.jpg')), jpg = path.join(OUT, name + '.jpg');
  fs.writeFileSync(tmp, tex.bytes);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-vf', `scale=${size}:${size}:flags=area`, '-q:v', '3', jpg]);
  fs.unlinkSync(tmp);
  fs.writeFileSync(path.join(OUT, name + '.prp'), gz);
  const r4 = v => Math.round(v * 1e4) / 1e4, jb = fs.statSync(jpg).size;
  console.log(`${name}: ${nv} verts, ${ni / 3} tris, ${(hi[0] - lo[0]).toFixed(2)} x ${(hi[1] - lo[1]).toFixed(2)} x ${(hi[2] - lo[2]).toFixed(2)} m; mesh ${(gz.length / 1024).toFixed(1)} KB gz, texture ${size}px ${(jb / 1024).toFixed(1)} KB`);
  return { nv, ni, lo: lo.map(r4), hi: hi.map(r4), sp: info.sp || 0 };
}

const dir = process.argv[2], only = process.argv.slice(3);
if (!dir) { console.error('usage: node tools/make-props.js <folder with <name>.glb> [name ...]'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const mf = path.join(OUT, 'manifest.json'), man = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
let n = 0;
for (const info of LIST) {
  if (only.length && !only.includes(info.name)) continue;
  if (!fs.existsSync(path.join(dir, info.name + '.glb'))) { if (only.length) console.error(info.name + '.glb not found'); continue; }
  man[info.name] = pack(info.name, dir, info); n++;
}
fs.writeFileSync(mf, JSON.stringify(man));
console.log(`packed ${n} prop(s); assets/props/manifest.json lists ${Object.keys(man).length}`);
