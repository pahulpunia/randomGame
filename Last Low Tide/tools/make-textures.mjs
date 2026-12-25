// Makes src/tex/*.webp from Poly Haven's CC0 textures (their 1k JPGs): node tools/make-textures.mjs <folder with the sets in it>
// Each is one grey 512 px picture of the surface's fine detail (big light and dark patches taken out), used over the
// models' own colours. The game works the bumps out from it. Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SRC = process.argv[2], OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/tex'), N = 512;
// name: the set, how big a patch counts as detail (px), how much of its height map to mix in, contrast, quality
const SETS = { sand: ['gravelly_sand', 12, 0.45, 0.13, 46], bed: ['coral_mud_01', 60, 0.4, 0.17, 52], grass: ['leafy_grass', 22, 0.35, 0.14, 44], rock: ['rock_face_03', 60, 0.45, 0.17, 56], wood: ['rough_wood', 26, 0.35, 0.17, 54], paint: ['rusty_metal_04', 90, 0.15, 0.19, 54] };
const files = new Map(); (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.name === '.git') continue; const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else files.set(f.name, p); } })(SRC);
const grey = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `crop=min(iw\\,ih):min(iw\\,ih),scale=${N}:${N}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'gray16le', '-'], { maxBuffer: 1 << 26 }); return Float32Array.from(new Uint16Array(b.buffer, b.byteOffset, N * N), v => v / 65535); };
const blur = (a, r) => { for (let k = 0; k < 3; k++) for (const [s, t] of [[1, N], [N, 1]]) { const o = new Float32Array(N * N); for (let j = 0; j < N; j++) { let m = 0; const at = i => a[((i % N + N) % N) * s + j * t]; for (let i = -r; i <= r; i++) m += at(i); for (let i = 0; i < N; i++) { o[i * s + j * t] = m / (2 * r + 1); m += at(i + r + 1) - at(i - r); } } a = o; } return a; };
const norm = a => { let m = 0, v = 0; for (const x of a) m += x; m /= a.length; for (const x of a) v += (x - m) ** 2; v = Math.sqrt(v / a.length) || 1; return a.map(x => (x - m) / v); };
const fine = (f, r) => { const a = grey(f), b = blur(a, r); return norm(a.map((x, i) => x - b[i])); };
fs.mkdirSync(OUT, { recursive: true });
for (const [name, [set, r, k, c, q]] of Object.entries(SETS)) { const a = fine(files.get(`${set}_diff_1k.jpg`), r), h = fine(files.get(`${set}_disp_1k.jpg`), r), v = norm(a.map((x, i) => x * (1 - k) + h[i] * k)), out = path.join(OUT, name + '.webp'); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${N}x${N}`, '-i', '-', '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', out], { input: Buffer.from(Uint8Array.from(v, x => Math.max(0, Math.min(255, 127.5 + x * c * 255)))) }); console.log(name, (fs.statSync(out).size / 1024).toFixed(0) + ' KB'); }
