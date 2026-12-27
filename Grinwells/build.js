#!/usr/bin/env node
// Builds the single self-contained index.html from src/.
// Usage: node build.js            -> writes index.html
//        node build.js --watch    -> rebuilds whenever a file in src/ changes
// No dependencies. Everything is generated in code except the small CC0 sound and texture files, the voice lines and
// the two packed mascot models in assets/, which are inlined so index.html stays one self-contained file.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'index.html');
const SFX = path.join(ROOT, 'assets', 'sfx');
const TEX = path.join(ROOT, 'assets', 'tex');
const MDL = path.join(ROOT, 'assets', 'models');
const VOX = path.join(ROOT, 'assets', 'voice');

// Recorded sounds are inlined as base64 MP3 so index.html keeps working as a single file.
function sfxModule() {
  if (!fs.existsSync(path.join(SFX, 'manifest.json'))) return 'const SFX_DATA={},SFX_META={};';
  const meta = JSON.parse(fs.readFileSync(path.join(SFX, 'manifest.json'), 'utf8')), data = {};
  for (const name of Object.keys(meta)) data[name] = fs.readFileSync(path.join(SFX, name + '.mp3')).toString('base64');
  return 'const SFX_META=' + JSON.stringify(meta) + ';\nconst SFX_DATA=' + JSON.stringify(data) + ';';
}

// Voice lines for the phone calls and tapes (tools/voice-lines.js, tools/voice-pack.js), keyed by a hash of the subtitle.
function voiceModule() {
  if (!fs.existsSync(path.join(VOX, 'manifest.json'))) return 'const VOICE_DATA={},VOICE_META={};';
  const meta = JSON.parse(fs.readFileSync(path.join(VOX, 'manifest.json'), 'utf8')), data = {};
  for (const id of Object.keys(meta)) data[id] = fs.readFileSync(path.join(VOX, id + '.mp3')).toString('base64');
  return 'const VOICE_META=' + JSON.stringify(meta) + ';\nconst VOICE_DATA=' + JSON.stringify(data) + ';';
}

// Photo texture maps are tiny raw byte arrays. They sit in a function declaration at the end of the script;
// declarations are hoisted, so the texture code at the top can call TEXPACK() while the page starts up.
function texModule() {
  if (!fs.existsSync(path.join(TEX, 'manifest.json'))) return 'function TEXPACK(){return {};}';
  const meta = JSON.parse(fs.readFileSync(path.join(TEX, 'manifest.json'), 'utf8')), pack = {};
  for (const [name, m] of Object.entries(meta)) pack[name] = { w: m.w, h: m.h, c: m.c, d: fs.readFileSync(path.join(TEX, name + '.raw')).toString('base64') };
  return 'function TEXPACK(){return ' + JSON.stringify(pack) + ';}';
}

// Skinned mascot meshes (tools/make-models.js): gzip mesh + JPEG texture per model, base64, plus the node/bind data.
function modelModule() {
  if (!fs.existsSync(path.join(MDL, 'manifest.json'))) return 'function MODELPACK(){return {};}';
  const man = JSON.parse(fs.readFileSync(path.join(MDL, 'manifest.json'), 'utf8')), pack = {};
  for (const [id, m] of Object.entries(man)) pack[id] = { m, mdl: fs.readFileSync(path.join(MDL, id + '.mdl')).toString('base64'), jpg: fs.readFileSync(path.join(MDL, id + '.jpg')).toString('base64') };
  return 'function MODELPACK(){return MODELPACK.c||(MODELPACK.c=' + JSON.stringify(pack) + ');}';
}

// Photo-scanned props (tools/make-props.js): gzip mesh + small JPEG per prop, base64, plus the manifest entry.
function propModule() {
  const dir = path.join(ROOT, 'assets', 'props'), mf = path.join(dir, 'manifest.json');
  if (!fs.existsSync(mf)) return 'function PROPPACK(){return {};}';
  const man = JSON.parse(fs.readFileSync(mf, 'utf8')), pack = {};
  for (const [id, m] of Object.entries(man)) pack[id] = { m, prp: fs.readFileSync(path.join(dir, id + '.prp')).toString('base64'), jpg: fs.readFileSync(path.join(dir, id + '.jpg')).toString('base64') };
  return 'function PROPPACK(){return PROPPACK.c||(PROPPACK.c=' + JSON.stringify(pack) + ');}';
}

function build() {
  const shell = fs.readFileSync(path.join(SRC, 'shell.html'), 'utf8');
  const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
  const parts = files.map(f => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\s+$/, ''));
  // three.js (../libs/three, see its README) goes first, as the global THREE the game's code can use
  const three = path.join(ROOT, '..', 'libs', 'three', 'three.global.min.js');
  const lib = fs.existsSync(three) ? '/* ---- libs/three/three.global.min.js ---- */\n' + fs.readFileSync(three, 'utf8').replace(/\s+$/, '') + '\n' : '';
  // multiplayer connections (../libs/netroom, see its README): sets window.NetRoom before the game runs
  const netroom = path.join(ROOT, '..', 'libs', 'netroom', 'netroom.js');
  const libNet = fs.existsSync(netroom) ? '/* ---- libs/netroom/netroom.js ---- */\n' + fs.readFileSync(netroom, 'utf8').replace(/\s+$/, '') + '\n' : '';
  const js = "(function(){\n'use strict';\n" + parts.join('\n') + '\n/* ---- assets/sfx ---- */\n' + sfxModule() + '\n/* ---- assets/voice ---- */\n' + voiceModule() + '\n/* ---- assets/tex ---- */\n' + texModule() + '\n/* ---- assets/models ---- */\n' + modelModule() + '\n/* ---- assets/props ---- */\n' + propModule() + '\n})();';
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
  const html = shell.replace('/*@@GAME@@*/', () => lib + libNet + js);
  fs.writeFileSync(OUT, html);
  // the shared loading screen with a back arrow and the Ctrl+W check (libs/shell)
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, '..', 'libs', 'shell', 'shell.mjs'), 'Grinwells', OUT], { stdio: 'ignore' });
  console.log(`index.html  ${(html.length / 1024).toFixed(1)} KB  (${files.length} modules)`);
  try {
    const gone = require('./tools/voice-lines.js').missing();
    if (gone.length) console.log(`  ${gone.length} voice line(s) have no recording yet: calls and tapes show as text only (node tools/voice-lines.js lists them)`);
  } catch (e) { console.log('  voice check skipped: ' + e.message); }
  return true;
}

const ok = build();
if (process.argv.includes('--watch')) {
  let t = null;
  for (const dir of [SRC, SFX, TEX, MDL]) if (fs.existsSync(dir)) fs.watch(dir, () => { clearTimeout(t); t = setTimeout(build, 120); });
  console.log('watching src/ ...');
} else if (!ok) process.exit(1);
