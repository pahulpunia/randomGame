#!/usr/bin/env node
// Packs the rigged mascot meshes into assets/models/ (no dependencies).
// Usage: node tools/make-models.js <folder with gus_rigged.glb, grin_rigged.glb>
//
// The GLBs come from the local model pipeline described in README.md (TRELLIS.2 in ComfyUI -> Blender decimate + skin).
// Each assets/models/<id>.skel.json lists the joints (game units, Y up, facing +Z) and the node tree the game rebuilds:
// bone names match the joint names the pose code already uses (hips, torso, armL.up, ...). This tool works out every
// node's rest offset and bind matrix from those joints, then writes
//   <id>.mdl   gzip of: positions u16x3 (quantised to the bounding box), normals i8x3, uvs u16x2, joints u8x4,
//              weights u8x4 (sorted, sum 255), shininess u8, indices u16
//   <id>.jpg   the base colour texture (AO already baked in by the Blender step)
//   manifest.json   per model: counts, bounding box, nodes {name, parent, p, fixed, skin index}, inverse bind matrices,
//              eye glint positions and the jumpscare face point (both in head space)
// skel.rigid makes everything inside its zones follow one bone (the head) fully, except what the jaw already holds:
// Blender's heat weights smear a long snout between head and neck, which tears the face when the head turns.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'assets', 'models');
const IDS = ['gus', 'grin'];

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
  const img = i => { const im = json.images[json.textures[i].source], bv = json.bufferViews[im.bufferView]; return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); };
  return { json, acc, img };
}

// ---------- small 3x3 / affine helpers (row-major 3x3 arrays) ----------
const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mul3 = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; };
const tr3 = a => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const mv3 = (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// rotation taking unit vector a onto unit vector b (shortest arc)
function rotMin(a, b) {
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (c < -0.9999) throw new Error('rotMin: opposite vectors');
  const K = [0, -k[2], k[1], k[2], 0, -k[0], -k[1], k[0], 0], K2 = mul3(K, K), f = 1 / (1 + c);
  return I3().map((v, i) => v + K[i] + K2[i] * f);
}
// the game's node rotation: M4.trs builds Ry * Rx * Rz from r = [rx, ry, rz]
function euler(r) {
  const [x, y, z] = r, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  return mul3(mul3([cy, 0, sy, 0, 1, 0, -sy, 0, cy], [1, 0, 0, 0, cx, -sx, 0, sx, cx]), [cz, -sz, 0, sz, cz, 0, 0, 0, 1]);
}
const r4 = v => Math.round(v * 1e5) / 1e5;

function pack(id, glbDir) {
  const skel = JSON.parse(fs.readFileSync(path.join(OUT, id + '.skel.json'), 'utf8'));
  const g = readGLB(path.join(glbDir, id + '_rigged.glb')), js = g.json;
  // ---- skeleton: bind rotations, rest offsets, inverse bind matrices ----
  const J = skel.joints, R = {}, nodes = [], skin = [], ib = [];
  for (const b of skel.bones) {
    const par = b.parent, Rp = par ? R[par] : I3(), Jp = par ? J[par] : [0, 0, 0];
    let Rb = Rp;
    if (b.aim) Rb = mul3(rotMin(norm(mv3(Rp, b.rest)), norm(sub(J[b.aim], J[b.name]))), Rp);
    // A fixed node that skins vertices (forearm twist) leaves its rotation out of the bind pose, so the mesh twists at
    // rest; a fixed node that skins nothing (the palm flip) keeps it, so only its children's local axes change.
    if (b.fixed && !b.deform) Rb = mul3(Rp, euler(b.fixed));
    R[b.name] = Rb;
    const p = mv3(tr3(Rp), sub(J[b.name], Jp)).map(r4);
    const n = { n: b.name, par: par || null, p };
    if (b.fixed) n.f = b.fixed.map(r4);
    if (b.deform) {
      n.s = skin.length; skin.push(b.name);
      const Rt = tr3(Rb), t = mv3(Rt, J[b.name]);
      // column-major 3x4 (the game multiplies affine matrices in this layout)
      ib.push(...[Rt[0], Rt[3], Rt[6], Rt[1], Rt[4], Rt[7], Rt[2], Rt[5], Rt[8], -t[0], -t[1], -t[2]].map(r4));
    }
    nodes.push(n);
  }
  const head = skel.joints.head, Rh = tr3(R.head), toHead = v => mv3(Rh, sub(v, head)).map(r4);
  // ---- mesh ----
  const prim = js.meshes[0].primitives[0], A = prim.attributes;
  const P = g.acc(A.POSITION), N = g.acc(A.NORMAL), UV = g.acc(A.TEXCOORD_0), JN = g.acc(A.JOINTS_0), WT = g.acc(A.WEIGHTS_0);
  const COL = A.COLOR_0 !== undefined ? g.acc(A.COLOR_0) : null, colN = COL ? js.accessors[A.COLOR_0].type === 'VEC4' ? 4 : 3 : 0;
  const IDX = g.acc(prim.indices), nv = P.length / 3, ni = IDX.length;
  if (nv > 65535) throw new Error(id + ': too many vertices for 16-bit indices (' + nv + ')');
  // GLB joint index -> our skin index
  const gjn = js.skins[0].joints.map(i => js.nodes[i].name), remap = gjn.map(n => { const k = skin.indexOf(n); if (k < 0) throw new Error(id + ': GLB bone ' + n + ' not in skel'); return k; });
  const ss = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const rig = skel.rigid, rigB = rig ? skin.indexOf(rig.bone) : -1, jawB = skin.indexOf('jaw');
  const zoneW = i => { if (!rig) return 0; let h = 0; const v = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], b = rig.band;
    for (const z of rig.zones) { let w = 1; for (const [ax, op, t] of z) { const c = ax === '|x|' ? Math.abs(v[0]) : v['xyz'.indexOf(ax)]; w *= op === '>' ? ss(t - b, t + b, c) : ss(t + b, t - b, c); } h = Math.max(h, w); }
    return h; };
  let nRigid = 0;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[i * 3 + c]); hi[c] = Math.max(hi[c], P[i * 3 + c]); }
  const pos = new Uint16Array(nv * 3), uv = new Uint16Array(nv * 2), idx = new Uint16Array(IDX), nrm = new Int8Array(nv * 3);
  const jnt = new Uint8Array(nv * 4), wgt = new Uint8Array(nv * 4), spc = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) {
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = Math.round((P[i * 3 + c] - lo[c]) / (hi[c] - lo[c]) * 65535); nrm[i * 3 + c] = Math.round(Math.max(-1, Math.min(1, N[i * 3 + c])) * 127); }
    for (let c = 0; c < 2; c++) uv[i * 2 + c] = Math.round(Math.max(0, Math.min(1, UV[i * 2 + c])) * 65535);
    let ws = [0, 1, 2, 3].map(k => [WT[i * 4 + k], remap[JN[i * 4 + k]]]);
    const h = zoneW(i);
    if (h > 0) {
      const m = new Map(); for (const [w, b] of ws) m.set(b, (m.get(b) || 0) + w);
      const wj = m.get(jawB) || 0;
      for (const [b, w] of m) if (b !== jawB) m.set(b, w * (1 - h));
      m.set(rigB, (m.get(rigB) || 0) + h * (1 - wj)); ws = [...m].map(([b, w]) => [w, b]); if (h > 0.5) nRigid++;
    }
    ws = ws.sort((a, b) => b[0] - a[0]).slice(0, 4); while (ws.length < 4) ws.push([0, 0]);
    const tot = ws.reduce((s, w) => s + w[0], 0) || 1; let left = 255;
    for (let k = 0; k < 4; k++) { const q = k < 3 ? Math.round(ws[k][0] / tot * 255) : left; wgt[i * 4 + k] = Math.max(0, Math.min(left, q)); left -= wgt[i * 4 + k]; jnt[i * 4 + k] = wgt[i * 4 + k] ? ws[k][1] : 0; }
    if (left > 0) wgt[i * 4] += left;
    spc[i] = COL && colN === 4 ? Math.round(Math.max(0, Math.min(1, COL[i * 4 + 3])) * 255) : 0;
  }
  for (const k of idx) if (k >= nv) throw new Error(id + ': index out of range');
  const raw = Buffer.concat([pos, uv, idx, nrm, jnt, wgt, spc].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const gz = zlib.gzipSync(raw, { level: 9 });
  const tex = g.img(js.materials[0].pbrMetallicRoughness.baseColorTexture.index);
  fs.writeFileSync(path.join(OUT, id + '.mdl'), gz);
  fs.writeFileSync(path.join(OUT, id + '.jpg'), tex);
  console.log(`${id}: ${nv} verts (${nRigid} on the rigid head), ${ni / 3} tris, ${skin.length} bones; mesh ${(raw.length / 1024).toFixed(0)} KB -> ${(gz.length / 1024).toFixed(0)} KB gz, texture ${(tex.length / 1024).toFixed(0)} KB`);
  return { nv, ni, lo: lo.map(r4), hi: hi.map(r4), nodes, skin, ib, eyes: skel.eyes.map(toHead), face: toHead(skel.face), jaw: skel.jaw };
}

const dir = process.argv[2];
if (!dir) { console.error('usage: node tools/make-models.js <folder with <id>_rigged.glb>'); process.exit(1); }
const man = {};
for (const id of IDS) man[id] = pack(id, dir);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(man));
console.log('wrote assets/models/manifest.json');
