#!/usr/bin/env node
// Tests for {{TITLE_TEXT}}:  node "{{NAME}}/test.mjs"
// index.html is up to date with src/, then on a computer and on a phone: the start screen, starting a round, walking
// (and not through walls), the three keys, the exit, the best time kept, and no page errors. Screenshots in /tmp.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';

const NAME = {{NAME_JS}}, SHOTS = '/tmp/' + {{ID_JS}} + '-test';
let fails = 0, count = 0;
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
fs.mkdirSync(SHOTS, { recursive: true });

try { execFileSync('node', ['libs/tools/build.mjs', NAME, '--check', '--quiet'], { cwd: REPO_ROOT, stdio: 'pipe' }); ok(true, 'index.html is up to date with src/'); }
catch (e) { ok(false, `index.html is up to date with src/ (run: node libs/tools/build.mjs "${NAME}")`, String(e.stdout || e.message).trim()); }

const browser = await launch();
try {
  for (const view of ['desktop', 'mobile']) {
    console.log('\n' + view);
    const { page, errors } = await newPage(browser, view);
    await page.goto(await pageUrl(NAME + '/index.html'));
    await page.waitForFunction(() => window.game);
    fs.writeFileSync(`${SHOTS}/${view}-title.png`, await page.screenshot());
    ok((await page.evaluate(() => game.state().state)) === 'title', 'the start screen shows');
    await page.evaluate(() => game.start(42));
    let s = await page.evaluate(() => game.state());
    ok(s.state === 'play' && s.keys === 0, 'a round starts');
    // walk forward for a second: you move, and never end up inside a wall
    const s1 = await page.evaluate(() => { game.press('KeyW'); const r = game.step(1); game.press('KeyW', false); return r; });
    ok(Math.hypot(s1.x - s.x, s1.z - s.z) > 0.2, 'walking forward moves you', [s, s1]);
    const inWall = await page.evaluate(() => { game.press('KeyW'); game.press('ShiftLeft'); let bad = false; for (let i = 0; i < 40; i++) { game.step(0.1); const p = game.state(); if (game.solid(p.x, p.z)) bad = true; } game.press('KeyW', false); game.press('ShiftLeft', false); return bad; });
    ok(!inWall, 'running into walls for 4 seconds never goes through one');
    fs.writeFileSync(`${SHOTS}/${view}-play.png`, await page.screenshot());
    // the keys, then the exit
    const lv = await page.evaluate(() => ({ keys: game.level().keys.map(k => [k.x, k.z]), exit: [game.level().exit.x, game.level().exit.z] }));
    await page.evaluate(([x, z]) => game.teleport(x, z), lv.exit);
    ok((await page.evaluate(() => game.state().state)) === 'play', 'the exit stays shut without the keys');
    for (const [x, z] of lv.keys) await page.evaluate(([x, z]) => game.teleport(x, z), [x, z]);
    ok((await page.evaluate(() => game.state().keys)) === 3, 'all three keys picked up');
    await page.evaluate(([x, z]) => game.teleport(x, z), lv.exit);
    s = await page.evaluate(() => game.state());
    ok(s.state === 'won' && s.best > 0, 'the exit ends the round and keeps the best time', s);
    ok(await page.evaluate(() => document.getElementById('overlay').classList.contains('show')), 'the result shows, with Play again');
    fs.writeFileSync(`${SHOTS}/${view}-won.png`, await page.screenshot());
    ok(!errors.length, 'no page errors', errors.slice(0, 3));
    await page.context().close();
  }
} finally { await browser.close(); await closeServer(); }
console.log(`\n${count - fails}/${count} passed (screenshots in ${SHOTS})`);
process.exit(fails ? 1 : 0);
