#!/usr/bin/env node
// Builds the single self-contained index.html from src/.
// Usage: node build.js            -> writes index.html
//        node build.js --watch    -> rebuilds whenever a file in src/ changes
// No dependencies: everything (renderer, textures, models, audio) is generated in code.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'index.html');

function build() {
  const shell = fs.readFileSync(path.join(SRC, 'shell.html'), 'utf8');
  const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
  const parts = files.map(f => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\s+$/, ''));
  const js = "(function(){\n'use strict';\n" + parts.join('\n') + '\n})();';
  try {
    new vm.Script(js, { filename: 'game.js' });
  } catch (e) {
    // Map the error back to the source file it came from.
    const m = /game\.js:(\d+)/.exec(e.stack || '');
    if (m) {
      let line = +m[1] - 2;
      for (const p of parts) {
        const n = p.split('\n').length;
        if (line <= n) { console.error(`Syntax error in ${p.split('\n')[0]} near line ${line - 1}: ${e.message}`); break; }
        line -= n;
      }
    } else console.error(e);
    return false;
  }
  if (!shell.includes('/*@@GAME@@*/')) throw new Error('src/shell.html is missing the /*@@GAME@@*/ marker');
  const html = shell.replace('/*@@GAME@@*/', () => js);
  fs.writeFileSync(OUT, html);
  console.log(`index.html  ${(html.length / 1024).toFixed(1)} KB  (${files.length} modules)`);
  return true;
}

const ok = build();
if (process.argv.includes('--watch')) {
  let t = null;
  fs.watch(SRC, () => { clearTimeout(t); t = setTimeout(build, 120); });
  console.log('watching src/ ...');
} else if (!ok) process.exit(1);
