#!/usr/bin/env node
// Reads code without reading whole files: handy for files with very long lines (Grinwell's src/, built pages),
// where grep prints entire 1,000-character lines and Read costs thousands of tokens.
//
//   node libs/tools/peek.mjs <file|folder> <word>          every match, with 70 characters either side (not the whole line)
//   node libs/tools/peek.mjs <file|folder> --def <name>    the whole definition of a function / const / let / class / method
//   node libs/tools/peek.mjs <file|folder> --outline       the top-level definitions of each file, with line numbers
//
// Options: --ctx N (characters either side, default 70), --max N (matches, default 40), --ext js,mjs,html,css,py
// Folders are searched recursively (node_modules and dot-folders skipped). Output: path:line:col  ...text...
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = k => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const CTX = +opt('--ctx', 70), MAX = +opt('--max', 40), EXT = new Set(opt('--ext', 'js,mjs,cjs,html,htm,css,py,json').split(','));
const def = opt('--def', null), outline = flag('--outline');
const [target, word] = args;
if (!target || !fs.existsSync(target)) { console.error('no such file or folder: ' + target); process.exit(2); }
const files = (function walk(p) {
  const st = fs.statSync(p);
  if (!st.isDirectory()) return [p];
  return fs.readdirSync(p).sort().flatMap(f => f === 'node_modules' || f.startsWith('.') ? [] : walk(path.join(p, f))).filter(f => EXT.has(path.extname(f).slice(1)));
})(target);
const lineCol = (s, i) => { let line = 1, last = -1; for (let k = s.indexOf('\n'); k !== -1 && k < i; k = s.indexOf('\n', k + 1)) { line++; last = k; } return [line, i - last]; };
const one = t => t.replace(/\s+/g, ' ');

// from an opening brace/paren to its partner, skipping strings, template literals, comments and regexes (roughly)
function matchEnd(s, i) {
  const open = s[i], close = { '{': '}', '(': ')', '[': ']' }[open]; let depth = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === '`') { const q = c; for (k++; k < s.length && s[k] !== q; k++) if (s[k] === '\\') k++; continue; }
    if (c === '/' && s[k + 1] === '/') { k = s.indexOf('\n', k); if (k < 0) return s.length; continue; }
    if (c === '/' && s[k + 1] === '*') { k = s.indexOf('*/', k + 2) + 1; if (k <= 0) return s.length; continue; }
    if (c === open) depth++; else if (c === close && --depth === 0) return k + 1;
  }
  return s.length;
}
// a definition's text: from its start to the end of its body (or the end of the statement)
function definition(s, start) {
  let k = start, depth = 0;
  for (; k < s.length; k++) {
    const c = s[k];
    if (c === '{' || c === '(' || c === '[') { const e = matchEnd(s, k); if (c === '{' && depth === 0 && /function|class|=>|\)\s*$/.test(s.slice(start, k))) return s.slice(start, e); k = e - 1; continue; }
    if (c === '"' || c === "'" || c === '`') { const q = c; for (k++; k < s.length && s[k] !== q; k++) if (s[k] === '\\') k++; continue; }
    if (c === ';' || (c === '\n' && !/[,=(+\-*/&|?:]\s*$/.test(s.slice(start, k)))) return s.slice(start, k + 1);
  }
  return s.slice(start);
}

let shown = 0;
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  if (outline) {
    const re = /(?:^|[;{}\n])\s*((?:export\s+)?(?:async\s+)?function\*?\s+([\w$]+)\s*\(([^)]*)\)|(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=|(?:export\s+)?class\s+([\w$]+))/g;
    const out = [];
    for (const m of s.matchAll(re)) {
      const at = m.index + m[0].indexOf(m[1]);
      // top level only: nothing open before it (cheap check on braces, ignoring strings)
      const before = s.slice(0, at); const depth = (before.match(/{/g) || []).length - (before.match(/}/g) || []).length;
      const [line] = lineCol(s, at); const name = m[2] || m[4] || m[5];
      out.push({ depth, text: `  ${String(line).padStart(5)}  ${m[2] ? 'function ' + name + '(' + one(m[3]).slice(0, 60) + ')' : (m[5] ? 'class ' : '') + name}` });
    }
    // the outermost level that has definitions (a file wrapped in (function () { ... })() has them one level in)
    const top = Math.min(...out.map(o => o.depth)); out.splice(0, out.length, ...out.filter(o => o.depth === top).map(o => o.text));
    console.log(`${f}  (${s.split('\n').length} lines, ${(s.length / 1024).toFixed(1)} KB)` + (out.length ? '\n' + out.slice(0, MAX * 5).join('\n') : ''));
    continue;
  }
  if (def) {
    const n = def.replace(/[$.]/g, '\\$&');
    // function NAME( | const/let/var NAME = | class NAME | NAME(...) { (a method) | NAME: function / NAME: (...) =>
    const re = new RegExp(`(?:async\\s+)?function\\*?\\s+${n}\\s*\\(|(?:const|let|var)\\s+${n}\\s*=|class\\s+${n}\\b|(?<![\\w$.])${n}\\s*\\([^()]*\\)\\s*\\{|(?<![\\w$.])${n}\\s*:\\s*(?:async\\s+)?(?:function|\\()`, 'g');
    for (const m of s.matchAll(re)) {
      const text = definition(s, m.index), [line, col] = lineCol(s, m.index);
      if (/^[\w$]+\s*\(/.test(m[0]) && /^(if|for|while|switch|catch|return)\b/.test(m[0])) continue;
      console.log(`${f}:${line}:${col}  (${text.length} chars)\n${text}\n`);
      if (++shown >= MAX) process.exit(0);
    }
    continue;
  }
  if (!word) { console.error('give a word to find, or --def NAME, or --outline'); process.exit(2); }
  for (let i = s.indexOf(word); i !== -1; i = s.indexOf(word, i + word.length)) {
    const [line, col] = lineCol(s, i), ls = s.lastIndexOf('\n', i) + 1, le = (s.indexOf('\n', i) + 1 || s.length + 1) - 1;
    const a = Math.max(ls, i - CTX), b = Math.min(le, i + word.length + CTX);
    console.log(`${f}:${line}:${col}  ${a > ls ? '…' : ''}${one(s.slice(a, b))}${b < le ? '…' : ''}`);
    if (++shown >= MAX) { console.log(`(stopped at ${MAX} matches; --max N for more)`); process.exit(0); }
  }
}
if ((def || word) && !outline && !shown) { console.log('no matches'); process.exit(1); }
