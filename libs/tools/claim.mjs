#!/usr/bin/env node
// "I'm working on this": a heads-up for the other chats (nothing is blocked). Claims live in libs/tools/claims.json,
// are pushed straight away, show at the top of status.mjs, and run out on their own (4 h unless --hours).
//   node libs/tools/claim.mjs "Wrong Floor" "redoing the lighting"     claim a game folder (or any path, e.g. libs/netroom)
//   node libs/tools/claim.mjs --done "Wrong Floor"                      finished: take the claim away
//   node libs/tools/claim.mjs                                           list the claims that are still on
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const FILE = path.join(HERE, 'claims.json');

const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return {}; } };
export function activeClaims(now = Date.now()) {
  return Object.entries(read()).filter(([, c]) => c && c.until > now).map(([what, c]) => ({ path: what, ...c }));
}
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
export const describe = (c) => `${c.path}: ${c.note} (claimed ${ago(c.at)}${c.by ? ' by ' + c.by : ''}, runs out in ${Math.max(1, Math.round((c.until - Date.now()) / 60000))} min)`;

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const hi = args.indexOf('--hours'); let hours = 4;
  if (hi >= 0) { hours = Math.max(0.25, +args[hi + 1] || 4); args.splice(hi, 2); }
  const done = args[0] === '--done'; if (done) args.shift();
  const [target, ...noteParts] = args;
  if (!target) {
    const list = activeClaims();
    console.log(list.length ? list.map((c) => '  ' + describe(c)).join('\n') : 'No claims on: nobody said they\'re working on anything.');
    process.exit(0);
  }
  try { execFileSync('git', ['pull', '-q', '--rebase', '--autostash', 'origin', 'main'], { cwd: ROOT, stdio: 'ignore' }); } catch (e) {}
  const all = Object.fromEntries(Object.entries(read()).filter(([, c]) => c && c.until > Date.now()));   // drop old ones too
  let msg;
  if (done) { delete all[target]; msg = `Claim off: ${target}`; }
  else {
    const note = noteParts.join(' ').trim() || 'being worked on';
    all[target] = { note: note.slice(0, 120), at: Date.now(), until: Date.now() + hours * 3600000, by: process.env.CLAUDE_SESSION || '' };
    msg = `Claim: ${target} (${note.slice(0, 80)})`;
  }
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2) + '\n');
  if (process.env.CLAIM_NO_PUSH) console.log(msg + ' (not pushed)');
  else execFileSync('bash', [path.join(HERE, 'push.sh'), msg, path.relative(ROOT, FILE)], { cwd: ROOT, stdio: 'inherit' });
}
