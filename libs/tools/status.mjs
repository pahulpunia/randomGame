#!/usr/bin/env node
// One look at the whole repo, so a chat can get its bearings without a dozen git/ls/cat calls:
//   node libs/tools/status.mjs            every game folder: last commit, how it's built and whether index.html is
//                                         up to date, its test, and any one-time note (CLAUDE.md) waiting in it
//   node libs/tools/status.mjs "Name"     just that folder, plus its last 5 commits
// Read-only: builds nothing, changes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = new Set(['libs', 'lib', 'assets', 'shared', 'common', 'node_modules', 'docs', 'tools', 'scripts', 'src']);
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return ''; } };
const only = process.argv[2];
const folders = fs.readdirSync(ROOT).filter(f => !f.startsWith('.') && !SKIP.has(f) && fs.statSync(path.join(ROOT, f)).isDirectory() && fs.existsSync(path.join(ROOT, f, 'index.html')))
  .filter(f => !only || f === only);
if (only && !folders.length) { console.error(`no game folder "${only}"`); process.exit(2); }
// newest modification time of the files under a folder
const newest = dir => { let t = 0; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const s = fs.statSync(p); if (s.isDirectory()) { if (f !== 'node_modules') walk(p); } else t = Math.max(t, s.mtimeMs); } }; if (fs.existsSync(dir)) walk(dir); return t; };
const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

// claims (libs/tools/claim.mjs): other chats saying what they're working on
{ const { activeClaims, describe } = await import('./claim.mjs'); const c = activeClaims().filter(x => !only || x.path === only || x.path.startsWith(only + '/'));
  if (c.length) console.log('Being worked on (claim.mjs, just a heads-up):\n' + c.map(x => '  ' + describe(x)).join('\n') + '\n'); }
const dirty = git('status', '--porcelain');
for (const f of folders) {
  const dir = path.join(ROOT, f), has = n => fs.existsSync(path.join(dir, n));
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8')); } catch (e) {}
  const last = git('log', '-1', '--format=%ct|%s', '--', f).split('|');
  const lines = [`${f}${meta.title && meta.title !== f ? `  (${meta.title})` : ''}${meta.hidden ? '  [hidden]' : ''}${f.startsWith('_') ? '  [not on the home screen]' : ''}`];
  lines.push(`  last commit: ${last[0] ? ago(+last[0] * 1000) + ': ' + (last[1] || '').slice(0, 90) : 'none'}`);
  // how it's built, and whether the built page is older than its sources
  let build = 'no build (index.html is the source)';
  if (has('src')) {
    const how = has('build.py') ? `python3 "${f}/build.py"` : has('build.js') ? `node "${f}/build.js"` : `node libs/tools/build.mjs "${f}"`;
    const stale = newest(path.join(dir, 'src')) > fs.statSync(path.join(dir, 'index.html')).mtimeMs + 1000;
    build = `${how}${stale ? '   (index.html looks OLDER than src/: rebuild)' : ''}`;
  }
  lines.push(`  build: ${build}`);
  if (has('test.mjs')) lines.push(`  test: node "${f}/test.mjs"`);
  if (has('CLAUDE.md')) lines.push(`  NOTE waiting: ${f}/CLAUDE.md (one-time note for this game's chat)`);
  const mine = dirty.split('\n').filter(l => l.slice(3).replace(/^"/, '').startsWith(f + '/')).length;
  if (mine) lines.push(`  uncommitted changes: ${mine} file(s)`);
  console.log(lines.join('\n'));
  if (only) console.log('  recent:\n' + git('log', '-5', '--format=%h %cr  %s', '--', f).split('\n').map(l => '    ' + l).join('\n'));
}
if (!only) {
  const lib = git('log', '-1', '--format=%ct|%s', '--', 'libs').split('|');
  console.log(`\nlibs/: last commit ${lib[0] ? ago(+lib[0] * 1000) + ': ' + lib[1].slice(0, 90) : 'none'}   (libs/README.md lists everything)`);
  const behind = git('rev-list', '--count', 'HEAD..origin/main');
  if (behind && behind !== '0') console.log(`origin/main has ${behind} commit(s) you don't have: git pull (or push.sh rebases for you)`);
}
