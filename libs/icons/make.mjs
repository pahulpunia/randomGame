#!/usr/bin/env node
// Rebuilds libs/icons from the Tabler Icons npm package (MIT). Only needed to update or change the selection:
//   npm pack @tabler/icons && tar xzf tabler-icons-*.tgz       (in any scratch folder)
//   node libs/icons/make.mjs <that folder>/package
// Writes outline/*.svg, filled/*.svg, all.js (every icon's data for icons.js) and meta.json (names, tags, categories).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.argv[2];
if (!PKG || !fs.existsSync(path.join(PKG, 'icons.json'))) { console.error('usage: node libs/icons/make.mjs <unpacked @tabler/icons package folder>'); process.exit(2); }
const meta = JSON.parse(fs.readFileSync(path.join(PKG, 'icons.json'), 'utf8'));
const nodes = { o: JSON.parse(fs.readFileSync(path.join(PKG, 'tabler-nodes-outline.json'), 'utf8')), f: JSON.parse(fs.readFileSync(path.join(PKG, 'tabler-nodes-filled.json'), 'utf8')) };
const version = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8')).version;

// ---- the selection ----
// Whole categories that suit games, minus the noise below.
const CATEGORIES = ['Games', 'Mood', 'Animals', 'Sport', 'Gestures', 'Weather', 'Food', 'Nature', 'Vehicles', 'Shapes', 'Health', 'Buildings', 'Zodiac'];
// Never: brands and trademarks, religion, alcohol/smoking, landmarks, money/crypto variants, rude gestures.
const NEVER = /^brand-|lego|pacman|bitcoin|dollar|discount|middle-finger|christianity|menorah|mosque|church|jewish|torii|confucius|ankh|^om$|^cross(-off)?$|cannabis|smoking|beer|glass-gin|glass-cocktail|glass-champagne|michelin|eiffel|burj|rating-|copyright|copyleft|registered|trademark|servicemark|^ce(-off)?$|^badge-/;
// In whole categories, skip the "thing + modifier" variants (cloud-dollar, heart-cog, ...) and most "-off" versions.
const VARIANT = /-(ai|bolt|cancel|code|cog|down|exclamation|flame|key|pause|pin|question|search|share|spark|up|shield|signal|link|hand|move|eco|infinity|ribbon|stats|dot|lock|edit|star|heart|check|plus|plus-2|minus|minus-2|x|off|percentage|asterisk|forbid|forbid-2|dashed|dotted|dashed-[a-z0-9-]+)$/;
const KEEP_VARIANTS = new Set(['circle-check', 'circle-x', 'circle-plus', 'circle-minus', 'circle-dot', 'circle-dashed', 'square-check', 'square-x', 'square-plus', 'square-minus', 'heart-broken', 'mood-x', 'hand-off', 'ghost-off', 'sword-off', 'trophy-off', 'puzzle-off', 'robot-off', 'cloud-off', 'moon-off', 'sun-off', 'heart-off', 'hearts-off', 'star-off', 'diamond-off', 'egg-cracked', 'triangle-inverted', 'square-rotated', 'circle-half', 'triangle-dashed', 'square-dashed']);
// Plus these, from the other categories (system, arrows, devices, map, design, text...). Missing names are skipped.
const EXTRA = `
home home-2 menu menu-2 dots dots-vertical dots-circle-horizontal settings settings-2 adjustments adjustments-horizontal adjustments-alt x check checks plus minus
info-circle info-square help help-circle help-square question-mark exclamation-mark exclamation-circle alert-triangle alert-circle alert-octagon
search zoom-in zoom-out zoom-reset trash trash-x edit pencil pencil-off eraser copy clipboard clipboard-check clipboard-list share share-2 share-3 link unlink external-link
download upload refresh reload rotate rotate-2 rotate-clockwise rotate-clockwise-2 rotate-360 arrow-back-up arrow-forward-up history restore
lock lock-open lock-off key keyframe eye eye-off eye-closed bell bell-off bell-ringing star star-off star-half stars sparkles bookmark bookmark-off flag flag-2 flag-3 flag-off pin pinned
filter sort-ascending sort-descending list list-check list-numbers list-details layout-grid layout-list apps category layout-dashboard
user user-circle user-plus user-minus user-x user-check user-off user-question users users-group users-plus user-scan friends crown crown-off
logout login login-2 power toggle-left toggle-right checkbox square-check square-x square-plus square-minus circle-check circle-x circle-plus circle-minus
clock clock-play clock-pause clock-stop alarm alarm-off hourglass hourglass-empty hourglass-high hourglass-low stopwatch calendar calendar-event calendar-check calendar-stats
bolt bolt-off droplet droplet-filled bulb bulb-off battery battery-1 battery-2 battery-3 battery-4 battery-off battery-charging
wifi wifi-0 wifi-1 wifi-2 wifi-off world world-off language fingerprint qrcode scan
arrows-maximize arrows-minimize maximize minimize loader loader-2 loader-3 loader-quarter progress progress-check focus focus-2 focus-centered target target-off crosshair
ban forbid shield shield-check shield-off shield-half award medal medal-2 trophy gift gift-card coin coins diamond shopping-cart shopping-bag basket tag tags ticket wallet cash receipt package box box-seam
mail mail-opened message message-2 message-circle message-dots message-off messages messages-off send send-2 inbox phone phone-call phone-off at bubble bubble-text
microphone microphone-off camera camera-off photo video video-off movie music music-off headphones headphones-off headset
volume volume-2 volume-3 volume-off player-play player-pause player-stop player-record player-skip-back player-skip-forward player-track-next player-track-prev player-eject repeat repeat-once repeat-off arrows-shuffle
arrow-up arrow-down arrow-left arrow-right arrow-up-right arrow-up-left arrow-down-right arrow-down-left arrows-up-down arrows-left-right arrows-move arrows-exchange arrows-diagonal arrows-random
arrow-bar-up arrow-bar-down arrow-bar-left arrow-bar-right arrow-big-up arrow-big-down arrow-big-left arrow-big-right arrow-back arrow-forward corner-up-left corner-up-right corner-down-left corner-down-right
chevron-up chevron-down chevron-left chevron-right chevrons-up chevrons-down chevrons-left chevrons-right caret-up caret-down caret-left caret-right
circle-arrow-up circle-arrow-down circle-arrow-left circle-arrow-right square-arrow-up square-arrow-down square-arrow-left square-arrow-right arrow-loop-left arrow-loop-right arrow-curve-left arrow-curve-right arrow-ramp-left arrow-ramp-right switch-horizontal switch-vertical transfer arrow-iteration arrow-bounce
device-gamepad device-gamepad-2 device-gamepad-3 keyboard mouse device-mobile device-mobile-rotated device-tablet device-desktop device-laptop device-tv device-tv-old device-watch device-speaker printer cpu plug plug-connected antenna-bars-1 antenna-bars-3 antenna-bars-5 bluetooth cardboards screen-share
map map-2 map-pin map-pins compass route route-2 current-location location navigation road road-sign sign-left sign-right traffic-cone traffic-lights anchor lifebuoy beach tent campfire trees tree mountain pyramid
brush palette color-picker color-swatch paint bucket bucket-droplet ruler ruler-2 scissors shape vector wand writing typography letter-case highlight texture grain
file file-text notes note book book-2 books notebook quote abc alphabet-latin hash
divide equal equal-not percentage math-symbols infinity square-root sum calculator
bomb confetti magnet rocket planet mask masks-theater ladder tools hammer shovel flashlight candle radar spy detective eye-table
olympic-torch backpack jacket stairs barrel trident yarn wheat
letter-a letter-b letter-c letter-d letter-e letter-f letter-g letter-h letter-i letter-j letter-k letter-l letter-m letter-n letter-o letter-p letter-q letter-r letter-s letter-t letter-u letter-v letter-w letter-x letter-y letter-z
number-0 number-1 number-2 number-3 number-4 number-5 number-6 number-7 number-8 number-9 number-10 number-11 number-12
`.trim().split(/\s+/);

const pick = new Set();
for (const [name, m] of Object.entries(meta)) {
  if (NEVER.test(name) || !nodes.o[name]) continue;
  if (CATEGORIES.includes(m.category) && (!VARIANT.test(name) || KEEP_VARIANTS.has(name))) pick.add(name);
}
const missing = [];
for (const name of EXTRA) { if (NEVER.test(name)) continue; if (nodes.o[name]) pick.add(name); else if (!nodes.f[name.replace(/-filled$/, '')]) missing.push(name); }
const names = [...pick].sort();

// ---- each SVG element as a path ----
const n = v => +(+v).toFixed(3);
function toPath([tag, a]) {
  switch (tag) {
    case 'path': return a.d;
    case 'circle': { const cx = n(a.cx), cy = n(a.cy), r = n(a.r); return `M${n(cx - r)} ${cy}a${r} ${r} 0 1 0 ${n(2 * r)} 0a${r} ${r} 0 1 0 ${n(-2 * r)} 0`; }
    case 'ellipse': { const cx = n(a.cx), cy = n(a.cy), rx = n(a.rx), ry = n(a.ry); return `M${n(cx - rx)} ${cy}a${rx} ${ry} 0 1 0 ${n(2 * rx)} 0a${rx} ${ry} 0 1 0 ${n(-2 * rx)} 0`; }
    case 'line': return `M${n(a.x1)} ${n(a.y1)}L${n(a.x2)} ${n(a.y2)}`;
    case 'polyline': case 'polygon': { const p = a.points.trim().split(/[\s,]+/).map(Number); let d = `M${p[0]} ${p[1]}`; for (let i = 2; i < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`; return tag === 'polygon' ? d + 'Z' : d; }
    case 'rect': {
      const x = n(a.x || 0), y = n(a.y || 0), w = n(a.width), h = n(a.height); let rx = a.rx !== undefined ? +a.rx : (a.ry !== undefined ? +a.ry : 0), ry = a.ry !== undefined ? +a.ry : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx) return `M${x} ${y}h${w}v${h}h${-w}Z`;
      return `M${n(x + rx)} ${y}h${n(w - 2 * rx)}a${n(rx)} ${n(ry)} 0 0 1 ${n(rx)} ${n(ry)}v${n(h - 2 * ry)}a${n(rx)} ${n(ry)} 0 0 1 ${n(-rx)} ${n(ry)}h${n(-(w - 2 * rx))}a${n(rx)} ${n(ry)} 0 0 1 ${n(-rx)} ${n(-ry)}v${n(-(h - 2 * ry))}a${n(rx)} ${n(ry)} 0 0 1 ${n(rx)} ${n(-ry)}Z`;
    }
    default: throw new Error('unknown SVG element ' + tag);
  }
}
const invisible = d => /^M0 0h24v24H0z$/.test(d);
const paths = list => list.map(toPath).filter(d => !invisible(d));
const svgFile = (ds, filled) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" ${filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${ds.map(d => `<path d="${d}"/>`).join('')}</svg>\n`;

for (const dir of ['outline', 'filled']) { fs.rmSync(path.join(OUT, dir), { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, dir)); }
const data = {}, info = {};
let nf = 0;
for (const name of names) {
  const o = paths(nodes.o[name]); const f = nodes.f[name] ? paths(nodes.f[name]) : null;
  fs.writeFileSync(path.join(OUT, 'outline', name + '.svg'), svgFile(o, false));
  if (f) { fs.writeFileSync(path.join(OUT, 'filled', name + '.svg'), svgFile(f, true)); nf++; }
  data[name] = f ? [o, f] : [o];
  const m = meta[name] || {};
  info[name] = { c: m.category || '', t: (m.tags || []).filter(t => typeof t === 'string').slice(0, 12) };
  if (f) info[name].f = 1;
}
fs.writeFileSync(path.join(OUT, 'all.js'), `// Every icon in libs/icons, for icons.js (Tabler Icons ${version}, MIT, see LICENSE-tabler.txt). Generated by make.mjs.\n// name: [outline paths, filled paths (when there is a filled version)]\nIcons.add(${JSON.stringify(data)});\n`);
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ version, count: names.length, filled: nf, icons: info }));
fs.copyFileSync(path.join(PKG, 'LICENSE'), path.join(OUT, 'LICENSE-tabler.txt'));
console.log(`${names.length} icons (${nf} also filled), all.js ${(fs.statSync(path.join(OUT, 'all.js')).size / 1024).toFixed(0)} KB`);
(await import('./own.mjs')).merge();   // and our own icons
if (missing.length) console.log('not in this Tabler version (skipped):', missing.join(' '));
