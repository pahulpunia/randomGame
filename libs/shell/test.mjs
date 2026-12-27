#!/usr/bin/env node
// libs/shell test: every built game has the loading screen; on a slow connection it shows at once with a back arrow
// and a bar that moves, then goes away when the page has loaded; Ctrl+W (closing the tab) asks first once you've played.
//   node libs/shell/test.mjs             SHOTS=/tmp/shell node libs/shell/test.mjs   also saves screenshots
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, pageUrl, closeServer } from '../tools/pw.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SHOTS = process.env.SHOTS;
let failed = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (extra && !ok ? '  (' + extra + ')' : '')); if (!ok) failed++; };

// 1. every game folder's built page has it (a build without it means that game's build doesn't add it)
const games = fs.readdirSync(ROOT).filter(d => fs.existsSync(path.join(ROOT, d, 'game.json')) && fs.existsSync(path.join(ROOT, d, 'index.html')));
const missing = games.filter(g => !fs.readFileSync(path.join(ROOT, g, 'index.html'), 'utf8').includes('<!-- game-shell'));
check(`all ${games.length} games have the loading screen`, !missing.length, 'missing: ' + missing.join(', ') + ' (rebuild them)');

// 2. on a slow line (500 KB/s): Puzzle Hub (one big script) and Chore Chaos (many small ones)
const browser = await launch({ gl: false });
for (const [game, view] of [['Puzzle Hub', 'desktop'], ['Chore Chaos', 'mobile']]) {
  const { page, errors } = await newPage(browser, view);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 500 * 1024, uploadThroughput: 200 * 1024 });
  const nav = page.goto(await pageUrl(game + '/index.html'), { waitUntil: 'load', timeout: 60000 });
  let first = null, seen = [];
  for (let t = 0; t < 40; t++) {
    await page.waitForTimeout(150);
    const s = await page.evaluate(() => { const e = document.getElementById('gs-load'); return e && { pct: +e.getAttribute('aria-valuenow'), back: document.getElementById('gs-back')?.getAttribute('href'), op: getComputedStyle(e).opacity }; }).catch(() => null);
    if (s) { if (!first) first = s; seen.push(s.pct); if (SHOTS && seen.length === 4) await page.screenshot({ path: `${SHOTS}/${game}-${view}-loading.png` }); }
    if (seen.length >= 8 && seen[seen.length - 1] > 10) break;
  }
  check(`${game}: loading screen shows while it downloads`, !!first, 'never saw it');
  check(`${game}: back arrow goes to the home screen`, first && first.back === '../');
  check(`${game}: the bar moves`, seen.length > 2 && seen[seen.length - 1] > seen[0], seen.join(' '));
  await nav;
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const gone = await page.waitForFunction(() => !document.getElementById('gs-load'), null, { timeout: 5000 }).then(() => true, () => false);
  check(`${game}: gone once the page has loaded`, gone);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${game}-${view}-loaded.png` });
  // closing the tab: no question before you've touched the game, one after
  let asked = 0;
  page.on('dialog', d => { if (d.type() === 'beforeunload') asked++; d.dismiss().catch(() => {}); });
  if (game === 'Puzzle Hub') {
    await page.close({ runBeforeUnload: true }); await new Promise(r => setTimeout(r, 500));
    check(`${game}: closing before playing doesn't ask`, asked === 0);
  } else {
    await page.mouse.click(5, 300); await page.keyboard.press('KeyX');
    await page.close({ runBeforeUnload: true }); await new Promise(r => setTimeout(r, 500));
    check(`${game}: closing after playing asks "Leave site?"`, asked === 1, 'asked ' + asked);
  }
  check(`${game}: no page errors`, !errors.length, errors.slice(0, 2).join(' / '));
}
await browser.close(); await closeServer();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
