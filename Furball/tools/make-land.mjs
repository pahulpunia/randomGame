// Packs the maps made by make-land.c for the game:  node make-land.mjs <folder with *.f32>   (what is in src/land/<map>.bin: see pack-land.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from './pack-land.mjs';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'land'), N = 1024, Q = 2;
fs.mkdirSync(OUT, { recursive: true });
for (const m of ['isles', 'peaks', 'mesa']) {
  const f = k => { const b = fs.readFileSync(path.join(process.argv[2], `${m}.${k}.f32`)); return new Float32Array(b.buffer, b.byteOffset, N * N); };
  const h = f('h'), r = f('r'), q = new Int32Array(N * N), rb = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { q[i] = Math.round((Math.max(-48, h[i]) + 64) * Q); rb[i] = Math.max(0, Math.min(255, Math.round((r[i] + 50) * 1.02))); }
  const A = pack(q, rb, N); fs.writeFileSync(path.join(OUT, m + '.bin'), A); console.log(m, (A.length / 1024).toFixed(0) + ' KB');
}
