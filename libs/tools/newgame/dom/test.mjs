#!/usr/bin/env node
// Tests for {{TITLE_TEXT}}:  node "{{NAME}}/test.mjs"
// index.html is up to date with src/, then on a computer and on a phone: start, tap the lit tile (scores), tap
// another (costs a second), keys, the round ends, the best score is kept, and no page errors. Screenshots in /tmp.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';

const NAME = {{NAME_JS}}, SHOTS = '/tmp/' + {{ID_JS}} + '-test';
let fails = 0, count = 0;
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
fs.mkdirSync(SHOTS, { recursive: true });

try { execFileSync('node', ['libs/tools/build.mjs', NAME, '--check', '--quiet'], { cwd: REPO_ROOT, stdio: 'pipe' }); ok(true, 'index.html is up to date with src/'); }
catch (e) { ok(false, `index.html is up to date with src/ (run: node libs/tools/build.mjs "${NAME}")`, String(e.stdout || e.message).trim()); }

const browser = await launch({ gl: false });
try {
  for (const view of ['desktop', 'mobile']) {
    console.log('\n' + view);
    const { page, errors } = await newPage(browser, view);
    await page.goto(await pageUrl(NAME + '/index.html'));
    await page.waitForFunction(() => window.game);
    const st = () => page.evaluate(() => window.game.state());
    const tapTile = async i => { const b = await page.locator('.tile').nth(i).boundingBox(); if (view === 'mobile') await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
    fs.writeFileSync(`${SHOTS}/${view}-ready.png`, await page.screenshot());
    if (view === 'mobile') { const b = await page.locator('#start').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else await page.keyboard.press('Enter');
    let s = await st();
    ok(s.state === 'play' && s.lit >= 0, 'the round starts with one tile lit');
    await tapTile(s.lit);
    let s2 = await st();
    ok(s2.score === 1 && s2.lit !== s.lit, 'tapping the lit tile scores and lights another', s2);
    const t0 = s2.left;
    await tapTile((s2.lit + 1) % 16);
    s = await st();
    ok(s.score === 1 && s.left <= t0 - 0.99, 'tapping a dark tile costs a second', [t0, s.left]);
    if (view === 'desktop') {
      const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];
      await page.keyboard.press(keys[s.lit]);
      ok((await st()).score === 2, 'the keyboard taps tiles too');
    }
    fs.writeFileSync(`${SHOTS}/${view}-play.png`, await page.screenshot());
    await page.evaluate(() => window.game.advance(30));
    s = await st();
    ok(s.state === 'over' && s.best === s.score && await page.locator('#start').isVisible(), 'the round ends, the best score is kept and "Play again" shows', s);
    await page.waitForTimeout(300);
    fs.writeFileSync(`${SHOTS}/${view}-over.png`, await page.screenshot());
    ok(!errors.length, 'no page errors', errors);
    await page.close();
  }
} finally {
  await browser.close();
  await closeServer();
}
console.log(`\n${count - fails}/${count} passed. Screenshots in ${SHOTS}/`);
process.exit(fails ? 1 : 0);
