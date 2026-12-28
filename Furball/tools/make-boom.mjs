// Packs the frames of make-boom and make-dust: node make-boom.mjs boom0=a.raw boom1=b.raw puff=c.raw dust=d.raw (any of them) -> src/fx/<name>.webp
// (left: light, heat, sky light; right: opacity)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(path.join(process.cwd(), 'x.js')), sharp = require('sharp'), OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'fx'); fs.mkdirSync(OUT, { recursive: true });
for (const [n, file] of process.argv.slice(2).map(a => a.split('='))) {
  const a = fs.readFileSync(file), N = 1024, o = Buffer.alloc(N * 2 * N * 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = (y * N + x) * 4, d = (y * N * 2 + x) * 3, e = d + N * 3; o[d] = a[s]; o[d + 1] = a[s + 1]; o[d + 2] = a[s + 2]; o[e] = o[e + 1] = o[e + 2] = a[s + 3]; }
  const b = await sharp(o, { raw: { width: N * 2, height: N, channels: 3 } }).webp({ quality: 74, effort: 6 }).toBuffer(); fs.writeFileSync(path.join(OUT, n + '.webp'), b); console.log(n, (b.length / 1024).toFixed(0) + ' KB');
}
