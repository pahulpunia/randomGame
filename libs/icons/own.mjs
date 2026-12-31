#!/usr/bin/env node
// Puts our own icons (own.json, made by own.py) into the set, next to Tabler's: outline/, filled/, all.js and meta.json.
//   node libs/icons/own.mjs            after changing own.py; make.mjs does it by itself
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), at = (...p) => path.join(HERE, ...p);
const svgFile = (ds, filled) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" ${filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${ds.map(d => `<path d="${d}"/>`).join('')}</svg>\n`;
export function merge(extra = {}) {
  const own = { ...JSON.parse(fs.readFileSync(at('own.json'), 'utf8')), ...extra }, js = fs.readFileSync(at('all.js'), 'utf8'), ctx = { Icons: { add(d) { ctx.data = d; } } }; vm.runInNewContext(js, ctx);
  const meta = JSON.parse(fs.readFileSync(at('meta.json'), 'utf8')), data = ctx.data, clash = Object.keys(own).filter(n => data[n] && !(meta.icons[n] || {}).own && !extra[n]); if (clash.length) throw new Error('already in Tabler: ' + clash.join(' '));
  for (const [n, i] of Object.entries(own)) { data[n] = i.f ? [i.o, i.f] : [i.o]; meta.icons[n] = { c: i.c, t: i.t, ...(i.f ? { f: 1 } : {}), ...(extra[n] ? {} : { own: 1 }) }; fs.writeFileSync(at('outline', n + '.svg'), svgFile(i.o, false)); if (i.f) fs.writeFileSync(at('filled', n + '.svg'), svgFile(i.f, true)); }
  const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]])); meta.icons = sorted(meta.icons); meta.count = Object.keys(meta.icons).length; meta.filled = Object.values(meta.icons).filter(i => i.f).length;
  fs.writeFileSync(at('all.js'), js.slice(0, js.indexOf('Icons.add(')) + `Icons.add(${JSON.stringify(sorted(data))});\n`); fs.writeFileSync(at('meta.json'), JSON.stringify(meta));
  console.log(`${Object.keys(own).length} of our own in; ${meta.count} icons in all (${meta.filled} also filled)`);
}
if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) merge();
