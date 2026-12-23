#!/usr/bin/env node
// Starts a new game: a folder with a small working game, wired to the shared libraries, built and ready to test.
//
//   node libs/tools/newgame.mjs "Star Catch"                    a canvas game on libs/game2d, 1 player
//   node libs/tools/newgame.mjs "Star Catch" --players 2        2 players on one screen (a phone's halves face each other)
//   node libs/tools/newgame.mjs "Tile Tap" --template dom       a page game (HTML buttons) using Game2D's sound and confetti
//   node libs/tools/newgame.mjs "Dark Maze" --template 3d       a first-person three.js game (maze, flashlight, touch stick)
//
// It makes <Name>/src/index.html, src/main.js, src/style.css (the files you edit), game.json (its home-screen card),
// README.md and test.mjs, then builds <Name>/index.html with libs/tools/build.mjs. The game shows up on the home
// screen once it's pushed (pass --hidden to keep it off for now: "hidden" in game.json).
//
// Options: --template canvas | dom | 3d   --players 1 | 2 (canvas)   --title "Shown Title" (default: the folder name)
//          --tagline "One line for the card"   --color "#4cc9f0" (card colour)   --tags "arcade, party"
//          --hidden   --test (run its test.mjs straight away)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const TEMPLATES = path.join(HERE, 'newgame');
const RESERVED = new Set(['libs', 'lib', 'assets', 'shared', 'common', 'node_modules', 'docs', 'tools', 'scripts', 'src']);
const PALETTE = ['#4cc9f0', '#ff5d73', '#3ddc97', '#ffd23f', '#9b5de5', '#f78c6b', '#06d6a0', '#ef476f'];
const DEFAULTS = {
  canvas: { tagline: p => p === 2 ? 'Two players, one screen: catch more falling stars than your friend.' : 'Catch the falling stars before time runs out.', tags: p => ['arcade'].concat(p === 2 ? ['2 players'] : []) },
  dom: { tagline: () => 'Tap the lit tile as fast as you can.', tags: () => ['quick', 'tap'] },
  '3d': { tagline: () => 'Find three keys in a dark maze, then get out.', tags: () => ['3D', 'maze'] },
};

function fail(msg) { console.error(msg); process.exit(2); }
const argv = process.argv.slice(2), o = { template: 'canvas', players: 1 };
let name = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i], next = () => { if (i + 1 >= argv.length) fail('Missing value after ' + a); return argv[++i]; };
  if (a === '--template') o.template = next();
  else if (a === '--players') o.players = +next();
  else if (a === '--title') o.title = next();
  else if (a === '--tagline') o.tagline = next();
  else if (a === '--color') o.color = next();
  else if (a === '--tags') o.tags = next().split(',').map(s => s.trim()).filter(Boolean);
  else if (a === '--hidden') o.hidden = true;
  else if (a === '--test') o.test = true;
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n')); process.exit(0); }
  else if (!name) name = a.trim().replace(/[\\/]+$/, '');
  else fail('Unknown argument ' + a);
}
if (!name) fail('Usage: node libs/tools/newgame.mjs "Game Name" [--template canvas|dom|3d] [--players 2] (--help)');
if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,47}$/u.test(name) && !/^_[\p{L}\p{N} ._-]{1,47}$/u.test(name)) fail(`"${name}": use letters, numbers, spaces, dots, dashes and underscores (folder names become web addresses)`);
if (RESERVED.has(name.toLowerCase())) fail(`"${name}" is a shared folder name, pick another`);
if (!fs.existsSync(path.join(TEMPLATES, o.template))) fail(`No template "${o.template}": ${fs.readdirSync(TEMPLATES).join(', ')}`);
if (o.template === 'canvas' && ![1, 2].includes(o.players)) fail('--players must be 1 or 2');
const dir = path.join(REPO_ROOT, name);
if (fs.existsSync(dir)) fail(`"${name}" already exists`);
if (o.color && !/^#[0-9a-f]{6}$/i.test(o.color)) fail('--color must look like #4cc9f0');

// values for the templates
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const title = o.title || name.replace(/^_+/, '');
const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'game';
const color = o.color || PALETTE[hash(name) % PALETTE.length];
const lum = (() => { const n = parseInt(color.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; })();
const D = DEFAULTS[o.template] || DEFAULTS.canvas;
const tagline = o.tagline || D.tagline(o.players);
const html = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const comment = s => String(s).replace(/\*\//g, '* /');
const vars = {
  NAME: name, NAME_JS: JSON.stringify(name), TITLE: html(title), TITLE_TEXT: comment(title), TITLE_JS: JSON.stringify(title),
  TAGLINE: html(tagline), TAGLINE_TEXT: tagline, ID: id, ID_JS: JSON.stringify(id), PLAYERS: String(o.players),
  PLAYERS_TEXT: o.players === 2 ? 'two players on one screen (on a phone lying flat, the top half is turned to face player 2)' : 'one player', COLOR: color,
};
const fill = s => s.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));

// next free spot on the home screen
let order = 0;
for (const d of fs.readdirSync(REPO_ROOT, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  try { const j = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, d.name, 'game.json'), 'utf8')); if (typeof j.order === 'number') order = Math.max(order, j.order); } catch (e) { /* not a game */ }
}

// copy the template
const made = [];
(function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name), t = path.join(to, e.name);
    if (e.isDirectory()) copy(s, t);
    else if (/\.(html|js|mjs|css|md|json|txt|svg)$/i.test(e.name)) { fs.writeFileSync(t, fill(fs.readFileSync(s, 'utf8'))); made.push(t); }
    else { fs.copyFileSync(s, t); made.push(t); }
  }
})(path.join(TEMPLATES, o.template), dir);
fs.chmodSync(path.join(dir, 'test.mjs'), 0o755);
const card = { title, tagline, color, ink: lum > 0.45 ? '#1b1530' : '#ffffff', tags: o.tags || D.tags(o.players), order: order + 1 };
if (o.hidden) card.hidden = true;
fs.writeFileSync(path.join(dir, 'game.json'), JSON.stringify(card, null, 2) + '\n');
made.push(path.join(dir, 'game.json'));

// build index.html
const r = build(name);
if (r.report.errors.length) { console.error('The build failed:\n  ' + r.report.errors.join('\n  ')); process.exit(1); }
fs.writeFileSync(r.out, r.html);
made.push(r.out);

const rel = f => path.relative(REPO_ROOT, f).split(path.sep).join('/');
console.log(`Made "${name}" (${o.template}${o.template === 'canvas' ? ', ' + o.players + ' player' + (o.players > 1 ? 's' : '') : ''}):`);
for (const f of made) console.log('  ' + rel(f));
console.log(`
Next:
  edit "${name}/src/" and rebuild:  node libs/tools/build.mjs "${name}"   (--watch rebuilds on every save)
  test it:                          node "${name}/test.mjs"
  try it in a browser:              node libs/tools/serve.mjs 8080   then http://127.0.0.1:8080/${encodeURI(name)}/
  push it:                          libs/tools/push.sh "${name}: new game" "${name}"${o.hidden ? '\n  It is hidden from the home screen until you remove "hidden" from game.json.' : ''}${name.startsWith('_') ? '\n  Folders starting with _ never show on the home screen.' : ''}`);
if (o.test) {
  const t = spawnSync('node', [path.join(dir, 'test.mjs')], { cwd: REPO_ROOT, stdio: 'inherit' });
  process.exit(t.status || 0);
}
