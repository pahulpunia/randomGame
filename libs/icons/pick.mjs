#!/usr/bin/env node
// Writes a small icon data file with only the icons a game uses, to load after icons.js (instead of all.js).
//   node libs/icons/pick.mjs --out "My Game/src/icon-data.js" heart trophy settings
//   node libs/icons/pick.mjs --out "My Game/src/icon-data.js" --scan "My Game/src"   (finds Icons.svg('x'),
//        Icons.draw(ctx, 'x', ...), Icons.el/url/paths('x') and data-icon="x" in the files there)
// Both can be combined. Prints the names it wrote, and close matches for any it doesn't know.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2); let out = null; const want = new Set(), scan = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--out') out = args[++i]; else if (args[i] === '--scan') scan.push(args[++i]); else if (args[i] === '--help' || args[i] === '-h') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 6).join('\n')); process.exit(0); } else want.add(args[i]); }
const walk = p => fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap(f => f === 'node_modules' ? [] : walk(path.join(p, f))) : [p];
for (const dir of scan) for (const f of walk(dir)) {
  if (!/\.(js|mjs|html|htm)$/.test(f) || (out && path.resolve(f) === path.resolve(out))) continue;
  const s = fs.readFileSync(f, 'utf8');
  for (const re of [/Icons\.(?:svg|el|url|paths|has)\(\s*['"`]([a-z0-9-]+)['"`]/g, /Icons\.draw\(\s*[^,()]+,\s*['"`]([a-z0-9-]+)['"`]/g, /data-icon=["']([a-z0-9-]+)["']/g]) for (const m of s.matchAll(re)) want.add(m[1]);
}
if (!want.size) { console.error('no icon names given or found (see --help)'); process.exit(2); }
const ctx = { Icons: { add(d) { ctx.data = d; } } }; vm.runInNewContext(fs.readFileSync(path.join(HERE, 'all.js'), 'utf8'), ctx);
const meta = JSON.parse(fs.readFileSync(path.join(HERE, 'meta.json'), 'utf8')).icons;
const data = {}, bad = [];
for (const n of [...want].sort()) { if (ctx.data[n]) data[n] = ctx.data[n]; else bad.push(n); }
const near = n => Object.keys(meta).filter(k => k.includes(n) || n.includes(k) || (meta[k].t || []).includes(n)).slice(0, 8);
const js = `// Icons this game uses, for libs/icons/icons.js (Tabler Icons, MIT). Made by: node libs/icons/pick.mjs (run it again after using new icons)\nIcons.add(${JSON.stringify(data)});\n`;
if (out) { fs.writeFileSync(out, js); console.log(`wrote ${out}: ${Object.keys(data).length} icons, ${(js.length / 1024).toFixed(1)} KB (${Object.keys(data).join(' ')})`); }
else process.stdout.write(js);
for (const n of bad) console.error(`unknown icon "${n}"` + (near(n).length ? `; close: ${near(n).join(' ')}` : '; try node libs/icons/find.mjs'));
process.exit(bad.length ? 1 : 0);
