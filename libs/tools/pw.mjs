// Shared Playwright setup for testing the games headlessly (used by pagetest.mjs and the netroom test;
// import it from your own test scripts too). Finds the Playwright install, launches Chrome with WebGL
// working through SwiftShader, and collects page errors without the sandbox's proxy noise.
//
//   import { launch, newPage, VIEWS, pageUrl } from '../../libs/tools/pw.mjs';
//   const browser = await launch();
//   const { page, errors } = await newPage(browser, 'mobile');
//   await page.goto(await pageUrl('Puzzle Hub/index.html'));
//   ...
//   console.log(errors); await browser.close(); await closeServer();
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, REPO_ROOT } from './serve.mjs';

export { REPO_ROOT };

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const tries = ['playwright', '/opt/npm-tools/node_modules/playwright'];
  try { tries.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch (e) {}
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('Playwright not found. Install it with: npm i -g playwright');
}
export const playwright = loadPlaywright();

const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
// SwiftShader gives headless Chrome a working (slow, software) WebGL 1 and 2.
export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export const VIEWS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  laptop: { viewport: { width: 1536, height: 864 } },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  landscape: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
};
export function viewOpts(v) {
  if (typeof v === 'object') return v;
  if (VIEWS[v]) return VIEWS[v];
  const m = /^(\d+)x(\d+)$/.exec(v || '');
  if (m) return { viewport: { width: +m[1], height: +m[2] } };
  throw new Error(`Unknown view "${v}". Use ${Object.keys(VIEWS).join(', ')} or WIDTHxHEIGHT`);
}

export async function launch({ gl = true, headless = true, args = [] } = {}) {
  return playwright.chromium.launch({
    headless, executablePath: CHROME,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', ...(gl ? GL_ARGS : []), ...args]
  });
}

// Lines the sandbox's network proxy and Google sign-in probes print; never real game errors.
const NOISE = /agent-proxy|accounts\.google|Allowed domains|Use the Read tool|ERR_TUNNEL_CONNECTION_FAILED|net::ERR_|favicon\.ico|GPU stall due to ReadPixels|Automatic fallback to software WebGL/i;
export const isNoise = (t) => NOISE.test(t);

// A page plus an `errors` array that fills with uncaught exceptions and console.error lines,
// and a `logs` array with everything else the page printed.
export async function newPage(browser, view = 'desktop', { init = [] } = {}) {
  const ctx = await browser.newContext(viewOpts(view));
  for (const s of init) await ctx.addInitScript(s);
  const page = await ctx.newPage();
  const errors = [], logs = [];
  page.on('pageerror', e => errors.push('pageerror: ' + (e.stack || e.message || e).toString().split('\n').slice(0, 3).join(' | ')));
  page.on('console', m => {
    const t = m.text(); if (isNoise(t)) return;
    if (/^Failed to load resource/.test(t)) return;          // reported with its URL below
    if (m.type() === 'error') errors.push('console.error: ' + t); else logs.push(m.type() + ': ' + t);
  });
  page.on('response', r => { if (r.status() >= 400 && !isNoise(r.url())) errors.push(`http ${r.status()}: ${r.url()}`); });
  return { ctx, page, errors, logs };
}

// Turns a repo path ('Grinwells/index.html') or a local file into a URL. With serve (the default) it starts
// one shared static server for the repo, so modules and fetch() work; otherwise a file:// URL.
let shared = null;
export async function pageUrl(target, { serve = true } = {}) {
  if (/^(https?|file):/.test(target)) return target;
  const cut = target.search(/[?#]/);               // keep the whole query + hash ('x.html#/game?room=AB')
  const p = cut < 0 ? target : target.slice(0, cut), q = cut < 0 ? '' : target.slice(cut);
  let abs = path.resolve(fs.existsSync(path.resolve(p)) ? path.resolve(p) : path.join(REPO_ROOT, p));
  if (!fs.existsSync(abs)) throw new Error('No such page: ' + target);
  if (fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html');
  const inRepo = abs.startsWith(REPO_ROOT + path.sep);
  if (!serve || !inRepo) return 'file://' + abs + q;
  if (!shared) shared = await startServer();
  return shared.url + path.relative(REPO_ROOT, abs).split(path.sep).map(encodeURIComponent).join('/') + q;
}
export async function closeServer() { if (shared) { await shared.close(); shared = null; } }
