// Loads the game's fighting code (no graphics) into Node, for tests and tuning:
//   import { load } from './headless.mjs'; const F = load(); new F.World() ...
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, '..', 'src');
export function load(files = ['core.js', 'arms.js', 'jets.js', 'helis.js', 'tanks.js', 'jet-parts.js', 'heli-parts.js', 'damage.js', 'sim.js', 'flight.js', 'armour.js', 'tank.js', 'heli.js', 'ai.js']) {
  const ctx = { console, performance, setTimeout, clearTimeout }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(HERE, '..', '..', 'libs', 'three', 'three.global.min.js'), 'utf8'), ctx, { filename: 'three' });
  const code = files.filter(f => fs.existsSync(path.join(SRC, f))).map(f => fs.readFileSync(path.join(SRC, f), 'utf8').replace("'use strict';", '')).join('\n;\n');
  vm.runInContext(`(function(){'use strict';${code}\n;window.__look=k=>eval('()=>'+k);})()`, ctx, { filename: 'furball' });
  // F.anything looks that name up in the game's scope (one small function per name: an eval for every look costs gigabytes in a long test)
  const at = {}; return new Proxy({}, { get: (_, k) => typeof k === 'string' ? (at[k] || (at[k] = ctx.__look(k)))() : undefined });
}
