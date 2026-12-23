#!/usr/bin/env node
// One-command headless check of any page in the repo: loads it, runs optional steps, takes screenshots and
// reports every uncaught error. Replaces the throwaway smoke.py / v1.py scripts each session used to write.
//
//   node libs/tools/pagetest.mjs <page> [options]
//
//   <page>             repo path ("Puzzle Hub/index.html", "Grinwells"), a local file, or a URL. Add ?query or #hash freely.
//   --view V           desktop (default), laptop, mobile, landscape, tablet, WIDTHxHEIGHT, or "both" (desktop + mobile).
//                      Repeatable: --view mobile --view 1920x1080
//   --wait MS          wait after load before steps (default 800)
//   --eval JS          run JS in the page after load (repeatable, runs in order; its result is printed)
//   --init JS          run JS before any page script (repeatable), e.g. --init "localStorage.clear()"
//   --steps FILE.mjs   export default async ({ page, shot, wait, ev, log, view, errors }) => { ... }
//   --shot NAME        name of the final screenshot (default "final"; "none" to skip)
//   --out DIR          where screenshots go (default /tmp/pagetest)
//   --full             full-page screenshots
//   --small            screenshots at half size (a quarter of the pixels: far fewer tokens to look at)
//   --file             open as file:// instead of serving the repo over http
//   --no-gl            launch without the SwiftShader WebGL flags
//   --strict           exit with code 1 if the page logged any error
//   --logs             also print the page's console.log output
//
// Examples
//   node libs/tools/pagetest.mjs "Puzzle Hub" --view both
//   node libs/tools/pagetest.mjs "Puzzle Hub/index.html#/sudoku" --view mobile --wait 1200
//   node libs/tools/pagetest.mjs Grinwells --view 1280x720 --wait 3000 --eval "typeof THREE"
//   node libs/tools/pagetest.mjs "Puzzle Hub" --steps my-steps.mjs --strict
//
// In --steps:  shot('name') saves OUT/<view>_<name>.png and returns the path; ev(js) = page.evaluate;
// wait(ms); log(...) prints; `page` is a Playwright Page (page.keyboard, page.mouse, page.click(sel)...).
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { launch, newPage, pageUrl, closeServer } from './pw.mjs';

const argv = process.argv.slice(2);
const o = { views: [], evals: [], inits: [], wait: 800, shot: 'final', out: '/tmp/pagetest', full: false, serve: true, gl: true, strict: false, logs: false };
let target = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i], next = () => { if (i + 1 >= argv.length) { console.error('Missing value after ' + a); process.exit(2); } return argv[++i]; };
  if (a === '--view') o.views.push(next());
  else if (a === '--wait') o.wait = +next();
  else if (a === '--eval') o.evals.push(next());
  else if (a === '--init') o.inits.push(next());
  else if (a === '--steps') o.steps = next();
  else if (a === '--shot') o.shot = next();
  else if (a === '--out') o.out = next();
  else if (a === '--full') o.full = true;
  else if (a === '--small') o.small = true;
  else if (a === '--file') o.serve = false;
  else if (a === '--no-gl') o.gl = false;
  else if (a === '--strict') o.strict = true;
  else if (a === '--logs') o.logs = true;
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n')); process.exit(0); }
  else if (!target) target = a;
  else { console.error('Unknown argument ' + a); process.exit(2); }
}
if (!target) { console.error('Usage: node libs/tools/pagetest.mjs <page> [--view both] [--eval JS] [--steps file.mjs] ... (--help)'); process.exit(2); }
if (!o.views.length) o.views = ['desktop'];
o.views = o.views.flatMap(v => v === 'both' ? ['desktop', 'mobile'] : [v]);
fs.mkdirSync(o.out, { recursive: true });

const stepsFn = o.steps ? (await import(pathToFileURL(path.resolve(o.steps)).href)).default : null;
const url = await pageUrl(target, { serve: o.serve });
const browser = await launch({ gl: o.gl });
let failed = 0;
const fmt = (v) => { try { return typeof v === 'string' ? v : JSON.stringify(v); } catch (e) { return String(v); } };
try {
  for (const view of o.views) {
    const tag = view.replace(/[^a-z0-9x]/gi, '');
    const { page, errors, logs } = await newPage(browser, view, { init: o.inits });
    const shots = [];
    const shot = async (name) => {
    const f = path.join(o.out, `${tag}_${name}.png`);
    if (!o.small) await page.screenshot({ path: f, fullPage: o.full });
    else {   // shrink in the page itself (no image library needed)
      const b64 = (await page.screenshot({ fullPage: o.full })).toString('base64');
      const half = await page.evaluate(async (s) => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = 'data:image/png;base64,' + s; });
        const c = document.createElement('canvas'); c.width = Math.ceil(i.width / 2); c.height = Math.ceil(i.height / 2); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/png').split(',')[1]; }, b64);
      fs.writeFileSync(f, Buffer.from(half, 'base64'));
    }
    shots.push(f); return f;
  };
    const t0 = Date.now();
    console.log(`\n== ${view}: ${url}`);
    try { await page.goto(url, { waitUntil: 'load', timeout: 60000 }); } catch (e) { errors.push('load: ' + e.message.split('\n')[0]); }
    await page.waitForTimeout(o.wait);
    for (const js of o.evals) {
      try { console.log(`eval ${js.length > 60 ? js.slice(0, 57) + '...' : js}  ->  ${fmt(await page.evaluate(js))}`); }
      catch (e) { errors.push('eval: ' + e.message.split('\n')[0]); }
    }
    if (stepsFn) {
      try { await stepsFn({ page, shot, view, errors, wait: (ms) => page.waitForTimeout(ms), ev: (js, arg) => page.evaluate(js, arg), log: (...a) => console.log(...a) }); }
      catch (e) { errors.push('steps: ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')); }
    }
    if (o.shot !== 'none') { try { await shot(o.shot); } catch (e) { errors.push('screenshot: ' + e.message); } }
    if (o.logs && logs.length) console.log('page log:\n  ' + logs.slice(-60).join('\n  '));
    console.log(`time ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    console.log('screenshots:\n  ' + (shots.join('\n  ') || '(none)'));
    if (errors.length) { failed += errors.length; console.log(`ERRORS (${errors.length}):\n  ` + [...new Set(errors)].slice(0, 40).join('\n  ')); }
    else console.log('no errors');
    await page.context().close();
  }
} finally {
  await browser.close();
  await closeServer();
}
process.exit(o.strict && failed ? 1 : 0);
