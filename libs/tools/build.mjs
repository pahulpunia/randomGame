#!/usr/bin/env node
// Builds a game's index.html as ONE self-contained file from its source page: every local script, stylesheet, icon,
// image and asset the page uses is pasted in, so the game works from GitHub Pages and as a single downloaded file.
// No dependencies.
//
//   node libs/tools/build.mjs "My Game"            <game>/src/index.html  ->  <game>/index.html
//   node libs/tools/build.mjs "My Game" --check    exit 1 if index.html is out of date (game tests run this)
//   node libs/tools/build.mjs "My Game" --watch    rebuild whenever a file it uses changes
//
// The source page is an ordinary page that also works unbuilt (open it through libs/tools/serve.mjs). In it:
//   <script src="main.js">, <script src="../../libs/game2d/game2d.js">   pasted in, in the same order (type="module" too)
//   <link rel="stylesheet" href="style.css">        becomes <style>; url(...) and @import inside are pasted in too
//   <link rel="icon">, <img src>, <audio src>, <video src / poster>, <source src>   local files become data: URLs
//   asset('art/hero.png') in a script               that file is embedded in window.ASSETS. Define once, use everywhere:
//                                                   const asset = p => (window.ASSETS && window.ASSETS[p]) || p;
//                                                   Game2D.loadImage(asset('art/hero.png')), fetch(asset('levels.json'))
//   <meta name="assets" content="art/*.png, sfx/*.ogg">   embeds every matching file (for names built in code)
//   data-keep on a tag                              leave that file separate (the build reminds you to add it to
//                                                   "download" in game.json, so the Download button includes it)
//   http(s):// URLs stay as they are; other relative links (<a href>) are rewritten to work from the output folder.
// Options: --page FILE (default <game>/src/index.html), --out FILE (default <game>/index.html),
//          --max-asset KB (warn above this, default 1500), --quiet
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addShell } from '../shell/shell.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.json': 'application/json', '.txt': 'text/plain', '.csv': 'text/csv',
  '.xml': 'application/xml', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.flac': 'audio/flac', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ogv': 'video/ogg', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.wasm': 'application/wasm',
};
// attributes that point at a file, per tag; their local files are pasted in as data: URLs
const EMBED = { img: ['src'], audio: ['src'], video: ['src', 'poster'], source: ['src'], track: ['src'], input: ['src'], image: ['href', 'xlink:href'], embed: ['src'], object: ['data'] };
const LINK_ATTRS = ['src', 'href', 'poster', 'data', 'action', 'xlink:href'];

const isLocal = u => !!u && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u.trim());
const splitUrl = u => { const m = /^([^?#]*)(.*)$/.exec(u.trim()); return [decodeURI(m[1]), m[2]]; };
const posix = p => p.split(path.sep).join('/');
const escAttr = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// ---- a small HTML tokenizer: tags (with attributes), text, comments, and the raw insides of <script>/<style>
function tokenize(html) {
  const out = [];
  let i = 0;
  const n = html.length;
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { out.push({ t: 'text', s: html.slice(i) }); break; }
    if (lt > i) out.push({ t: 'text', s: html.slice(i, lt) });
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4), end = e < 0 ? n : e + 3; out.push({ t: 'comment', s: html.slice(lt, end) }); i = end; continue; }
    if (/^<!doctype/i.test(html.slice(lt, lt + 9))) { const e = html.indexOf('>', lt); out.push({ t: 'doctype', s: html.slice(lt, e + 1) }); i = e + 1; continue; }
    const m = /^<\/?([a-zA-Z][a-zA-Z0-9:-]*)/.exec(html.slice(lt, lt + 80));
    if (!m) { out.push({ t: 'text', s: '<' }); i = lt + 1; continue; }
    let j = lt + m[0].length, q = null;
    for (; j < n; j++) { const c = html[j]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; }
    const s = html.slice(lt, j + 1), name = m[1].toLowerCase(), closing = html[lt + 1] === '/';
    i = j + 1;
    const tok = { t: closing ? 'close' : 'open', name, s, attrs: closing ? null : parseAttrs(s) };
    out.push(tok);
    if (!closing && (name === 'script' || name === 'style') && !/\/>$/.test(s)) {
      const re = new RegExp('</' + name + '\\s*>', 'ig');
      re.lastIndex = i;
      const mm = re.exec(html);
      tok.raw = html.slice(i, mm ? mm.index : n); tok.close = mm ? mm[0] : '';
      i = mm ? mm.index + mm[0].length : n;
    }
  }
  return out;
}
function parseAttrs(tag) {
  const body = tag.replace(/^<[a-zA-Z][a-zA-Z0-9:-]*/, '').replace(/\/?>$/, ''), attrs = [];
  const re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(body))) attrs.push({ name: m[1].toLowerCase(), value: m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : null });
  return attrs;
}
const getAttr = (tok, n) => { const a = tok.attrs.find(x => x.name === n); return a ? (a.value === null ? '' : a.value) : null; };
const tagText = (name, attrs, selfClose) => '<' + name + attrs.map(a => ' ' + a.name + (a.value === null ? '' : '="' + escAttr(a.value) + '"')).join('') + (selfClose ? ' />' : '>');
const unescAttr = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// JS without its comments (strings and template literals kept), so asset('...') in a comment isn't embedded
function stripComments(code) {
  let out = '', i = 0, q = null;
  const n = code.length;
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (q) { out += c; if (c === '\\') { out += d || ''; i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; out += c; i++; continue; }
    if (c === '/' && d === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; out += ' '; continue; }
    out += c; i++;
  }
  return out;
}

export function build(game, o = {}) {
  const gameDir = path.resolve(REPO_ROOT, game);
  const page = path.resolve(o.page || path.join(gameDir, 'src', 'index.html'));
  const out = path.resolve(o.out || path.join(gameDir, 'index.html'));
  const pageDir = path.dirname(page), outDir = path.dirname(out);
  const maxAsset = (o.maxAsset || 1500) * 1024;
  const report = { scripts: [], styles: [], embedded: [], assets: [], kept: [], warnings: [], errors: [] };
  const inputs = new Set([page]);
  if (!fs.existsSync(page)) throw new Error('No source page at ' + path.relative(REPO_ROOT, page) + ' (make one, or pass --page)');
  const rel = f => posix(path.relative(REPO_ROOT, f));
  const fileOf = (u, base) => { const [p] = splitUrl(u); return p.startsWith('/') ? path.join(REPO_ROOT, p) : path.resolve(base, p); };
  const read = (f, how) => {
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { report.errors.push(`missing file: ${rel(f)} (${how})`); return null; }
    inputs.add(f);
    return fs.readFileSync(f);
  };
  const dataUrl = (f, how) => {
    const b = read(f, how);
    if (!b) return null;
    if (b.length > maxAsset) report.warnings.push(`${rel(f)} is ${(b.length / 1024).toFixed(0)} KB: every visit downloads it inside index.html`);
    return 'data:' + (MIME[path.extname(f).toLowerCase()] || 'application/octet-stream') + ';base64,' + b.toString('base64');
  };
  // a relative link that stays a link: make it work from the output folder
  const relink = (u, base) => {
    if (!isLocal(u)) return u;
    const [p, rest] = splitUrl(u);
    if (p.startsWith('/')) { report.warnings.push(`"${u}" starts with "/": that is the site root on GitHub Pages, not the repo`); return u; }
    if (!p) return u;
    let r = posix(path.relative(outDir, path.resolve(base, p)));
    if (!r) r = './';
    return encodeURI(r) + rest;
  };
  const css = (text, base, from) => text
    .replace(/@import\s+(?:url\(\s*)?(['"])([^'"]+)\1\s*\)?\s*([^;]*);/g, (all, q, u, media) => {
      if (!isLocal(u)) return all;
      const f = fileOf(u, base), b = read(f, '@import in ' + from);
      if (!b) return all;
      const inner = css(b.toString('utf8'), path.dirname(f), rel(f));
      return media.trim() ? `@media ${media.trim()} {\n${inner}\n}` : inner;
    })
    .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (all, q, u) => {
      if (!isLocal(u) || /^data:/i.test(u)) return all;
      const d = dataUrl(fileOf(u, base), 'url() in ' + from);
      if (!d) return all;
      report.embedded.push(rel(fileOf(u, base)));
      return `url("${d}")`;
    });
  const jsTexts = [];
  const assetGlobs = [];
  const toks = tokenize(fs.readFileSync(page, 'utf8'));
  const outParts = [];
  for (const tok of toks) {
    if (tok.t !== 'open') { outParts.push(tok.s); continue; }
    const keep = getAttr(tok, 'data-keep') !== null;
    if (tok.name === 'script') {
      const src = getAttr(tok, 'src'), type = (getAttr(tok, 'type') || '').toLowerCase();
      if (src && isLocal(src) && !keep) {
        const f = fileOf(src, pageDir), b = read(f, '<script src>');
        if (!b) { outParts.push(tok.s + (tok.raw || '') + (tok.close || '')); continue; }
        const code = b.toString('utf8');
        jsTexts.push(code);
        report.scripts.push({ file: rel(f), kb: b.length / 1024 });
        if (getAttr(tok, 'defer') !== null || getAttr(tok, 'async') !== null) report.warnings.push(`${src}: defer/async do nothing once inlined; the script runs where its tag is (put scripts at the end of <body>)`);
        if (type === 'module' && /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]\.{1,2}\//.test(code)) report.warnings.push(`${src}: a module importing relative files breaks once inlined; use classic scripts or bundle them`);
        const attrs = tok.attrs.filter(a => !['src', 'defer', 'async', 'charset', 'integrity', 'crossorigin'].includes(a.name));
        outParts.push(tagText('script', attrs) + `\n/* ===== ${rel(f)} ===== */\n` + code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--').trimEnd() + '\n</script>');
        continue;
      }
      if (src && isLocal(src)) { report.kept.push(rel(fileOf(src, pageDir))); tok.attrs.find(a => a.name === 'src').value = relink(src, pageDir); outParts.push(tagText('script', tok.attrs) + (tok.raw || '') + (tok.close || '')); continue; }
      if (!src && tok.raw && (!type || /javascript|module/.test(type))) jsTexts.push(tok.raw);
      outParts.push(tok.s + (tok.raw || '') + (tok.close || ''));
      continue;
    }
    if (tok.name === 'style') { outParts.push(tok.s + css(tok.raw || '', pageDir, 'a <style> in the page') + (tok.close || '')); continue; }
    if (tok.name === 'meta' && (getAttr(tok, 'name') || '').toLowerCase() === 'assets') { assetGlobs.push(...(getAttr(tok, 'content') || '').split(',').map(s => s.trim()).filter(Boolean)); continue; }
    if (tok.name === 'link') {
      const relAttr = (getAttr(tok, 'rel') || '').toLowerCase().split(/\s+/), href = getAttr(tok, 'href');
      if (href && isLocal(href) && !keep && relAttr.includes('stylesheet')) {
        const f = fileOf(href, pageDir), b = read(f, '<link rel="stylesheet">');
        if (b) {
          report.styles.push({ file: rel(f), kb: b.length / 1024 });
          const media = getAttr(tok, 'media');
          outParts.push((media ? `<style media="${escAttr(media)}">` : '<style>') + `\n/* ===== ${rel(f)} ===== */\n` + css(b.toString('utf8'), path.dirname(f), rel(f)).trimEnd() + '\n</style>');
          continue;
        }
      }
      if (href && isLocal(href) && !keep && relAttr.some(r => r === 'icon' || r === 'apple-touch-icon' || r === 'mask-icon')) {
        const d = dataUrl(fileOf(href, pageDir), '<link rel="icon">');
        if (d) { report.embedded.push(rel(fileOf(href, pageDir))); tok.attrs.find(a => a.name === 'href').value = d; outParts.push(tagText('link', tok.attrs)); continue; }
      }
    }
    // files a tag shows (images, sounds...) are embedded; any other local link is rewritten for the output folder
    let changed = false;
    const embedNames = EMBED[tok.name] || [];
    for (const a of tok.attrs) {
      if (a.value === null || !LINK_ATTRS.includes(a.name) && !(tok.name === 'img' && a.name === 'srcset')) continue;
      const v = unescAttr(a.value);
      if (!isLocal(v)) continue;
      if (embedNames.includes(a.name) && !keep) {
        const d = dataUrl(fileOf(v, pageDir), `<${tok.name} ${a.name}>`);
        if (d) { report.embedded.push(rel(fileOf(v, pageDir))); a.value = d; changed = true; continue; }
      }
      if (a.name === 'srcset') { report.warnings.push('srcset is left as it is'); continue; }
      const nv = relink(v, pageDir);
      if (keep && (a.name === 'src' || a.name === 'href')) report.kept.push(rel(fileOf(v, pageDir)));
      if (nv !== v) { a.value = nv; changed = true; }
    }
    outParts.push(changed ? tagText(tok.name, tok.attrs, /\/>$/.test(tok.s)) : tok.s);
    if (tok.raw !== undefined) outParts.push(tok.raw + tok.close);
  }
  // asset('...') calls in the scripts, plus <meta name="assets"> patterns -> window.ASSETS
  const assetPaths = new Set(), dynamic = [];
  for (const raw of jsTexts) {
    const code = stripComments(raw);
    for (const m of code.matchAll(/\basset\(\s*(['"])([^'"\\\n]+)\1\s*\)/g)) assetPaths.add(m[2]);
    // asset(...) with a path built in code can't be found by reading the code (function asset(p) is the definition)
    for (const m of code.matchAll(/(?<!function\s*)\basset\(([^)\n]{1,60})/g)) {
      if (/^\s*(['"])[^'"\\\n]+\1\s*$/.test(m[1])) continue;
      dynamic.push('asset(' + m[1].trim() + ')');
    }
  }
  if (dynamic.length && !assetGlobs.length) report.warnings.push(`${dynamic.slice(0, 3).join(', ')} build their paths in code, so the build can't see which files they need: list them in <meta name="assets" content="art/*.png"> or they won't be in index.html`);
  for (const g of assetGlobs) {
    const dir = path.posix.dirname(g), pat = path.posix.basename(g);
    if (/[*?]/.test(dir)) { report.errors.push(`assets pattern "${g}": wildcards only work in the file name`); continue; }
    const abs = path.resolve(pageDir, dir);
    if (!fs.existsSync(abs)) { report.errors.push(`assets pattern "${g}": no folder ${rel(abs)}`); continue; }
    const re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]') + '$');
    const hits = fs.readdirSync(abs).filter(f => re.test(f) && fs.statSync(path.join(abs, f)).isFile()).sort();
    if (!hits.length) report.warnings.push(`assets pattern "${g}" matched no files`);
    for (const f of hits) assetPaths.add(dir === '.' ? f : dir + '/' + f);
    inputs.add(abs);
  }
  const assets = {};
  for (const p of [...assetPaths].sort()) { const d = dataUrl(path.resolve(pageDir, p), `asset('${p}')`); if (d) { assets[p] = d; report.assets.push(p); } }
  let html = outParts.join('');
  const pageRel = posix(path.relative(path.dirname(out), page)), gameName = posix(path.relative(REPO_ROOT, gameDir));
  const banner = `<!-- Built by libs/tools/build.mjs from ${pageRel}: edit that page and its files, then run  node libs/tools/build.mjs "${gameName}"  (don't edit this file by hand) -->`;
  html = /^\s*<!doctype[^>]*>/i.test(html) ? html.replace(/^(\s*<!doctype[^>]*>)\r?\n?/i, `$1\n${banner}\n`) : banner + '\n' + html;
  if (report.assets.length) {
    const tag = '<script>window.ASSETS = ' + JSON.stringify(assets).replace(/<\//g, '<\\/') + ';</script>';
    // at the start of <body> (after the loading screen, libs/shell), unless a script in <head> could need it
    const head = (html.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [, ''])[1];
    if (/<body[^>]*>/i.test(html) && !/<script/i.test(head)) html = html.replace(/<body[^>]*>/i, m => `${m}\n${tag}`);
    else html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => `${m}\n${tag}`) : html.replace(/<script/i, m => `${tag}\n${m}`);
  }
  html = addShell(html, gameDir);   // loading screen with a back arrow, Ctrl+W guard (libs/shell)
  report.kept = [...new Set(report.kept)];
  report.embedded = [...new Set(report.embedded)];
  return { html, out, page, inputs: [...inputs], report };
}

function printReport(r, out, html, quiet) {
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  if (!quiet) {
    console.log(`built ${posix(path.relative(process.cwd(), out)) || out}: ${kb(Buffer.byteLength(html))}`);
    if (r.scripts.length) console.log('  scripts: ' + r.scripts.map(s => `${s.file} (${s.kb.toFixed(0)} KB)`).join(', '));
    if (r.styles.length) console.log('  styles:  ' + r.styles.map(s => s.file).join(', '));
    if (r.embedded.length) console.log('  embedded: ' + r.embedded.join(', '));
    if (r.assets.length) console.log('  assets:  ' + r.assets.join(', '));
  }
  if (r.kept.length) console.log('  kept as separate files (list them in "download" in game.json): ' + r.kept.join(', '));
  for (const w of [...new Set(r.warnings)]) console.log('  warning: ' + w);
  for (const e of r.errors) console.log('  ERROR: ' + e);
}

// ---- command line
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2), o = {};
  let game = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') o.check = true;
    else if (a === '--watch') o.watch = true;
    else if (a === '--quiet') o.quiet = true;
    else if (a === '--page') o.page = argv[++i];
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--max-asset') o.maxAsset = +argv[++i];
    else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n')); process.exit(0); }
    else if (!game) game = a.replace(/[\\/]+$/, '');
    else { console.error('Unknown argument ' + a); process.exit(2); }
  }
  if (!game) { console.error('Usage: node libs/tools/build.mjs "My Game" [--check] [--watch] (--help)'); process.exit(2); }
  const once = () => {
    const r = build(game, o);
    if (o.check) {
      const cur = fs.existsSync(r.out) ? fs.readFileSync(r.out, 'utf8') : null;
      if (r.report.errors.length) { printReport(r.report, r.out, r.html, true); return 1; }
      if (cur !== r.html) { console.log(`${posix(path.relative(REPO_ROOT, r.out))} is out of date: run  node libs/tools/build.mjs "${game}"`); return 1; }
      if (!o.quiet) console.log(`${posix(path.relative(REPO_ROOT, r.out))} is up to date`);
      return 0;
    }
    if (r.report.errors.length) { printReport(r.report, r.out, r.html, o.quiet); console.log('not written: fix the errors above'); return 1; }
    fs.writeFileSync(r.out, r.html);
    printReport(r.report, r.out, r.html, o.quiet);
    return r;
  };
  let res;
  try { res = once(); } catch (e) { console.error(e.message); process.exit(1); }
  if (!o.watch) process.exit(typeof res === 'number' ? res : 0);
  // --watch: rebuild when any file the build read changes
  let timer = null, watchers = [];
  const rewatch = files => {
    for (const w of watchers) w.close();
    const dirs = new Map();
    for (const f of files) { const d = fs.existsSync(f) && fs.statSync(f).isDirectory() ? f : path.dirname(f); if (!dirs.has(d)) dirs.set(d, new Set()); dirs.get(d).add(path.basename(f)); }
    watchers = [...dirs].map(([d, names]) => fs.watch(d, (ev, name) => {
      if (name && !names.has(name) && !names.has(path.basename(d))) return;
      clearTimeout(timer);
      timer = setTimeout(() => { const t = Date.now(); try { const r = once(); if (r && r.inputs) { rewatch(r.inputs); console.log(`  (${Date.now() - t} ms)`); } } catch (e) { console.error(e.message); } }, 120);
    }));
  };
  if (res && res.inputs) rewatch(res.inputs);
  console.log('watching for changes (Ctrl+C to stop)');
}
