// Builds index.html from src/ with the shared build script: node libs/tools/build.mjs "Chore Chaos"
// (this file just runs it, so `node "Chore Chaos/build.js"` still works). Add --check or --watch as you like.
const path = require('path');
require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'libs', 'tools', 'build.mjs'), 'Chore Chaos', ...process.argv.slice(2)], { stdio: 'inherit' });
