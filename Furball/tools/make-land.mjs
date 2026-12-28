// Packs the maps made by make-land.c for the game:  node make-land.mjs <folder with *.f32>   (needs sharp: npm i sharp, NODE_PATH or a node_modules above)
// src/land/<map>.webp: heights in quarter to half metres, stored as the difference from what the neighbours predict (lossless).
// src/land/<map>-r.webp: distance to the nearest river's edge, one byte. src/land.js (decodeLand) reads both.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(path.join(process.cwd(), 'x.js')), sharp = require('sharp');
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'land'), N = 1024, Q = 2;
fs.mkdirSync(OUT, { recursive: true });
for (const m of ['isles', 'peaks', 'mesa']) {
  const f = k => { const b = fs.readFileSync(path.join(process.argv[2], `${m}.${k}.f32`)); return new Float32Array(b.buffer, b.byteOffset, N * N); };
  const h = f('h'), r = f('r'), q = new Int32Array(N * N), px = Buffer.alloc(N * N * 3), rb = Buffer.alloc(N * N);
  for (let i = 0; i < N * N; i++) { q[i] = Math.round((Math.max(-48, h[i]) + 64) * Q); rb[i] = Math.max(0, Math.min(255, Math.round((r[i] + 50) * 1.02))); }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const a = x ? q[i - 1] : y ? q[i - N] : 0, b = y ? q[i - N] : a, c = x && y ? q[i - N - 1] : b, p = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c;
    const d = q[i] - p, z = d < 0 ? -2 * d - 1 : 2 * d; px[i * 3 + 1] = z & 255; px[i * 3] = z >> 8;
  }
  const A = await sharp(px, { raw: { width: N, height: N, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer(), B = await sharp(rb, { raw: { width: N, height: N, channels: 1 } }).webp({ quality: 82, effort: 6 }).toBuffer();
  fs.writeFileSync(path.join(OUT, m + '.webp'), A); fs.writeFileSync(path.join(OUT, m + '-r.webp'), B); console.log(m, (A.length / 1024).toFixed(0) + ' KB heights,', (B.length / 1024).toFixed(0) + ' KB rivers');
}
