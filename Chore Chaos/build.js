// Builds index.html from src/: the page shell (head.html) with every script inlined, in this order.
// Run: node "Chore Chaos/build.js"
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'src');
const ORDER = ['core.js', 'world.js', 'hazards.js', 'body.js', 'runner.js', 'cpu.js', 'flow.js', 'gfx.js', 'areas.js', 'hazart.js', 'draw.js', 'ui.js'];
const js = ORDER.map(f => `/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(dir, f), 'utf8').trimEnd()).join('\n\n');
const shell = fs.readFileSync(path.join(dir, 'head.html'), 'utf8');
const out = shell.replace('/* BUILD:SCRIPTS */', () => '"use strict";\n' + js);
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('built index.html', (out.length / 1024).toFixed(0) + ' KB');
