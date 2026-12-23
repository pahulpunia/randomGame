#!/usr/bin/env node
// Tests for libs/tools/build.mjs and libs/tools/newgame.mjs:  node libs/tools/test.mjs   (a couple of minutes)
// Makes throwaway game folders named _tools-test-* (folders starting with _ never reach the home screen) and
// deletes them at the end, whatever happens.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from './pw.mjs';
import { build } from './build.mjs';

let fails = 0, count = 0;
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); if (!cond) fails++; };
const run = (args, opts = {}) => spawnSync('node', args, Object.assign({ cwd: REPO_ROOT, encoding: 'utf8' }, opts));
const tmpGames = ['_tools-test-build', '_tools-test-one', '_tools-test-two', '_tools-test-page', '_tools-test-3d', '_tools-test-hidden'];
const cleanup = () => { for (const n of tmpGames) fs.rmSync(path.join(REPO_ROOT, n), { recursive: true, force: true }); };
cleanup();

// tiny solid-colour PNGs so the build has real pictures to embed
function png(w, h, rgb) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); len.writeUInt32BE(data.length); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgb, y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const RED8 = png(8, 8, [255, 0, 0]), BLUE4 = png(4, 4, [0, 0, 255]);
const browser = await launch({ gl: false });
try {
  console.log('\nbuild.mjs');
  const G = path.join(REPO_ROOT, '_tools-test-build'), S = path.join(G, 'src');
  fs.mkdirSync(path.join(S, 'art'), { recursive: true }); fs.mkdirSync(path.join(S, 'data'), { recursive: true });
  fs.writeFileSync(path.join(S, 'art/dot.png'), RED8); fs.writeFileSync(path.join(S, 'art/bg.png'), BLUE4);
  fs.writeFileSync(path.join(S, 'art/tile-1.png'), BLUE4); fs.writeFileSync(path.join(S, 'art/tile-2.png'), RED8);
  fs.writeFileSync(path.join(S, 'data/levels.json'), '{"levels":[1,2,3]}');
  fs.writeFileSync(path.join(S, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Build test</title>
<meta name="assets" content="art/tile-*.png">
<link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="style.css">
<style>.inline { outline-color: red; background-image: url(art/dot.png); }</style>
</head>
<body>
<a id="home" href="../../index.html">home</a>
<img id="pic" src="art/dot.png" alt="">
<div id="box" class="box inline"></div>
<script type="text/plain" src="https://cdn.example/x.js"></script>
<script src="keep.js" data-keep></script>
<script src="main.js"></script>
<script type="module" src="mod.js"></script>
</body>
</html>
`);
  fs.writeFileSync(path.join(S, 'style.css'), '@import "extra.css";\n.box { width: 10px; height: 10px; background: url("art/bg.png"); }\n');
  fs.writeFileSync(path.join(S, 'extra.css'), '#home { color: rgb(1, 2, 3); }\n');
  fs.writeFileSync(path.join(S, 'keep.js'), 'window.kept = true;\n');
  fs.writeFileSync(path.join(S, 'mod.js'), 'window.modRan = true;\n');
  fs.writeFileSync(path.join(S, 'main.js'), `const asset = p => (window.ASSETS && window.ASSETS[p]) || p;   // asset('art/not-a-file.png') in a comment is ignored
window.weird = '</script>'; /* asset("also/ignored.png") */
window.dyn = n => asset('art/tile-' + n + '.png');
window.urls = { dot: asset('art/dot.png'), levels: asset("data/levels.json"), web: 'http://example.com/a//b' };
`);
  let r = run(['libs/tools/build.mjs', '_tools-test-build']);
  ok(r.status === 0 && /kept as separate files.*keep\.js/.test(r.stdout), 'builds, and reminds about the file kept separate', r.stdout + r.stderr);
  const out = fs.readFileSync(path.join(G, 'index.html'), 'utf8');
  ok(/^<!DOCTYPE html>\n<!-- Built by libs\/tools\/build\.mjs/.test(out), 'the built page says where it comes from, right after the doctype');
  ok(!/src="(main|mod)\.js"|href="style\.css"|src="art\//.test(out) && /src="src\/keep\.js"/.test(out) && /href="\.\.\/index\.html"/.test(out), 'scripts, styles and pictures are pasted in; the kept file and the home link point the right way from the output folder');
  ok(out.includes("window.weird = '<\\/script>'") && out.includes('https://cdn.example/x.js'), '"</script>" inside code is escaped, web addresses stay as they are');
  ok(/window\.ASSETS = \{"art\/dot\.png":"data:image\/png;base64,[^"]+","art\/tile-1\.png":"data:image\/png[^"]+","art\/tile-2\.png":"data:image\/png[^"]+","data\/levels\.json":"data:application\/json;base64,[^"]+"\}/.test(out), "asset() files and <meta name=\"assets\"> patterns are embedded (and asset() in comments isn't)");
  ok(build('_tools-test-build').html === out, 'building twice gives the same file');
  r = run(['libs/tools/build.mjs', '_tools-test-build', '--check']);
  ok(r.status === 0, '--check passes when index.html is up to date', r.stdout);
  fs.appendFileSync(path.join(S, 'main.js'), 'window.changed = 1;\n');
  r = run(['libs/tools/build.mjs', '_tools-test-build', '--check']);
  ok(r.status === 1 && /out of date/.test(r.stdout), '--check fails after a source file changes', r.stdout);
  run(['libs/tools/build.mjs', '_tools-test-build', '--quiet']);
  // the built page and the unbuilt source page work the same way in a browser
  for (const pg of ['_tools-test-build/index.html', '_tools-test-build/src/index.html']) {
    const { page, errors } = await newPage(browser, 'desktop');
    await page.goto(await pageUrl(pg)); await page.waitForTimeout(200);
    const s = await page.evaluate(async () => {
      const lv = await (await fetch(window.urls.levels)).json();
      const tile = await new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(-1); im.src = window.dyn(1); });
      return { pic: document.getElementById('pic').naturalWidth, bg: getComputedStyle(document.getElementById('box')).backgroundImage !== 'none', imported: getComputedStyle(document.getElementById('home')).color,
        levels: lv.levels.length, tile, weird: window.weird, mod: !!window.modRan, kept: !!window.kept, changed: window.changed, icon: !!document.querySelector('link[rel=icon]').href };
    });
    ok(s.pic === 8 && s.bg && s.imported === 'rgb(1, 2, 3)' && s.levels === 3 && s.tile === 4 && s.weird === '</script>' && s.mod && s.kept && s.changed === 1 && !errors.length,
      (pg.includes('/src/') ? 'the unbuilt source page' : 'the built page') + ': pictures, CSS url() and @import, asset() files, module and kept scripts all work', { s, errors });
    await page.close();
  }
  const before = fs.readFileSync(path.join(G, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(S, 'main.js'), "const asset = p => p; window.x = asset('art/missing.png');\n");
  r = run(['libs/tools/build.mjs', '_tools-test-build']);
  ok(r.status === 1 && /missing file: _tools-test-build\/src\/art\/missing\.png/.test(r.stdout) && fs.readFileSync(path.join(G, 'index.html'), 'utf8') === before, 'a missing file stops the build with a clear message and leaves index.html alone', r.stdout);

  console.log('\nnewgame.mjs');
  r = run(['libs/tools/newgame.mjs', 'bad/name']);
  ok(r.status === 2, 'refuses a name that can\'t be a folder', r.stderr);
  r = run(['libs/tools/newgame.mjs', 'Puzzle Hub']);
  ok(r.status === 2 && /already exists/.test(r.stderr), 'refuses an existing game');
  r = run(['libs/tools/newgame.mjs', '_tools-test-hidden', '--hidden', '--color', '#ffd23f', '--title', 'Hidden One', '--tags', 'a, b']);
  const card = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '_tools-test-hidden', 'game.json'), 'utf8'));
  const orders = fs.readdirSync(REPO_ROOT).filter(d => !tmpGames.includes(d)).map(d => { try { return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, d, 'game.json'), 'utf8')).order || 0; } catch (e) { return 0; } });
  ok(r.status === 0 && card.hidden === true && card.title === 'Hidden One' && card.ink === '#1b1530' && card.color === '#ffd23f' && card.tags.join() === 'a,b' && card.order === Math.max(...orders) + 1,
    'game.json: title, colour with readable text colour, tags, hidden, next free order', card);
  for (const [name, args, what] of [['_tools-test-one', [], 'canvas game, 1 player'], ['_tools-test-two', ['--players', '2'], 'canvas game, 2 players face to face'], ['_tools-test-page', ['--template', 'dom'], 'page game'], ['_tools-test-3d', ['--template', '3d'], '3D game']]) {
    r = run(['libs/tools/newgame.mjs', name, ...args]);
    const files = ['index.html', 'game.json', 'README.md', 'test.mjs', 'src/index.html', 'src/main.js', 'src/style.css'].every(f => fs.existsSync(path.join(REPO_ROOT, name, f)));
    const leftovers = ['src/index.html', 'src/main.js', 'README.md', 'test.mjs', 'index.html'].map(f => fs.readFileSync(path.join(REPO_ROOT, name, f), 'utf8')).join('').match(/\{\{[A-Z_]+\}\}/g);
    ok(r.status === 0 && files && !leftovers, `${what}: every file made, no template placeholders left`, { status: r.status, out: r.stdout.slice(-300), leftovers });
    const t = run([path.join(name, 'test.mjs')]);
    const line = (t.stdout.match(/(\d+)\/(\d+) passed/) || [])[0];
    ok(t.status === 0, `${what}: its own test passes (${line})`, t.stdout.split('\n').filter(l => /FAIL/.test(l)).join('\n') || t.stderr);
  }
} finally {
  await browser.close();
  await closeServer();
  cleanup();
}
console.log(`\n${count - fails}/${count} passed`);
process.exit(fails ? 1 : 0);
