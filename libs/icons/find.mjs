#!/usr/bin/env node
// Finds icons by name or tag: node libs/icons/find.mjs ghost   |   node libs/icons/find.mjs arrow left
// Every word must match the name or a tag. "*" marks icons that also come filled. Browse them all: libs/icons/index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const meta = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'meta.json'), 'utf8')).icons;
const words = process.argv.slice(2).map(w => w.toLowerCase());
if (!words.length) { console.log('usage: node libs/icons/find.mjs <word> [more words]'); process.exit(2); }
const hit = (n, w) => n.includes(w) || (meta[n].t || []).some(t => t.toLowerCase().includes(w)) || (meta[n].c || '').toLowerCase() === w;
const found = Object.keys(meta).filter(n => words.every(w => hit(n, w)));
// names that match directly first
found.sort((a, b) => (words.every(w => b.includes(w)) - words.every(w => a.includes(w))) || a.length - b.length || a.localeCompare(b));
console.log(found.length ? found.slice(0, 80).map(n => n + (meta[n].f ? '*' : '')).join('  ') + (found.length > 80 ? `  ... (${found.length})` : '') : 'none');
