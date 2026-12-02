#!/usr/bin/env node
// Turns a few CC0 photo materials from ambientCG into the tiny raw maps in assets/tex/ (needs ffmpeg).
// Usage: node tools/make-tex.js <folder with the downloaded ambientCG material folders>
// The game never shows these photos as they are: src/03_textures.js uses them as grime, grain and
// colour layers on top of its own pixel-art textures, so the look stays consistent. See CREDITS in README.md.
// Every source is tileable, and each map is scaled from the whole image (or a whole number of repeats),
// so the maps still tile at their small sizes.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const SRC = process.argv[2];
if (!SRC) { console.error('usage: node tools/make-tex.js <source folder>'); process.exit(1); }
const OUT = path.join(__dirname, '..', 'assets', 'tex');
fs.mkdirSync(OUT, { recursive: true });

// name, ambientCG material, width, height, channels (1 = grey, 3 = colour), crop (fraction of the image, from the top left)
const MAPS = [
  ['grime', 'Wallpaper002C', 64, 100, 1],   // blotchy stains for walls and floors
  ['plaster', 'Plaster007', 64, 100, 1],    // fine wall surface detail
  ['rust', 'Metal026', 64, 100, 3],         // rusted metal for the back rooms and the door shutters
  ['fabric', 'Fabric040', 64, 100, 1],      // weave for the stage curtains
  ['carpet', 'Carpet012', 64, 64, 1],       // carpet fibre
  ['conc', 'Concrete042B', 64, 64, 3],      // back-room concrete floor
  ['wood', 'WoodFloor043', 64, 64, 3],      // stage boards
  ['stone', 'Concrete036', 64, 64, 1],      // grain for tiled floors
  ['ceil', 'OfficeCeiling001', 64, 64, 1, 0.5], // two by two ceiling tiles per map
];

function find(dir, name, depth) {
  if (depth > 3) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.name === name) { const f = path.join(p, '1K-JPG', name + '_1K-JPG_Color.jpg'); if (fs.existsSync(f)) return f; }
    const r = find(p, name, depth + 1); if (r) return r;
  }
  return null;
}

const manifest = {};
let total = 0;
for (const [name, mat, w, h, c, crop] of MAPS) {
  const file = find(SRC, mat, 0);
  if (!file) { console.error('missing ' + mat); process.exit(1); }
  const vf = (crop ? `crop=iw*${crop}:ih*${crop}:0:0,` : '') + `scale=${w}:${h}:flags=lanczos`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', c === 1 ? 'gray' : 'rgb24', '-'], { maxBuffer: 1 << 24 });
  if (r.status !== 0 || r.stdout.length !== w * h * c) { console.error('ffmpeg failed for ' + mat + ': ' + r.stderr); process.exit(1); }
  fs.writeFileSync(path.join(OUT, name + '.raw'), r.stdout);
  manifest[name] = { w, h, c, src: mat };
  total += r.stdout.length;
  console.log(name.padEnd(8), mat.padEnd(18), `${w}x${h}x${c}`);
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
console.log(`${Object.keys(manifest).length} maps, ${(total / 1024).toFixed(1)} KB`);
