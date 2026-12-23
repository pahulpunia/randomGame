#!/usr/bin/env node
// Tests for {{TITLE_TEXT}}:  node "{{NAME}}/test.mjs"
// index.html is up to date with src/, then on a computer and on a phone: the title screen, starting a round, the
// controls, catching a star, the whole round to the results screen, and no page errors. Screenshots in /tmp.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';

const NAME = {{NAME_JS}}, PLAYERS = {{PLAYERS}}, SHOTS = '/tmp/' + {{ID_JS}} + '-test';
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
    await page.goto(await pageUrl(NAME + '/index.html?g2d-manual'));
    await page.waitForFunction(() => window.game && window.Game2D);
    const step = n => page.evaluate(n => { Game2D.debug.step(n); }, n), state = () => page.evaluate(() => Game2D.debug.state());
    await step(5);
    ok((await state()).scene === 'title', 'the title screen shows');
    fs.writeFileSync(`${SHOTS}/${view}-title.png`, await page.screenshot());
    if (view === 'mobile') await page.touchscreen.tap(195, 420); else await page.keyboard.press('Enter');
    await step(30);
    let st = await state();
    ok(st.scene === 'play' && st.zones.length === PLAYERS, `starting works (${st.zones.length} touch zone${st.zones.length > 1 ? 's' : ''})`, st.scene);
    await step(200);
    ok(!(await state()).counting, 'the countdown finishes');
    // a star dropped right onto player 1's basket is caught and scores
    const before = (await state()).user.scores[0];
    await page.evaluate(() => { const p = window.game.play; p.stars.push({ x: p.bx(0), y: p.lane(0) - 60, vx: 0, vy: 300, rot: 0, spin: 0, gold: false, to: 0 }); });
    await step(20);
    ok((await state()).user.scores[0] === before + 1, 'catching a star scores');
    // player 1's basket follows their controls (a finger on a phone, the keys on a computer)
    const bx = () => page.evaluate(() => window.game.play.baskets.map(b => b.x));
    let x0 = await bx();
    if (view === 'mobile') { await page.evaluate(() => Game2D.debug.press('p1', 'stick', 40, 0)); await step(20); await page.evaluate(() => Game2D.debug.release('p1', 'stick')); }
    else { const k = PLAYERS === 1 ? 'KeyD' : 'ArrowRight'; await page.keyboard.down(k); await step(20); await page.keyboard.up(k); }
    let x1 = await bx();
    ok(x1[0] > x0[0] + 0.05, "player 1's basket moves right", [x0[0], x1[0]]);
    if (PLAYERS === 2) {
      // player 2 sits across the table on a phone: pushing to THEIR right moves their basket to the screen's left
      x0 = await bx();
      if (view === 'mobile') { await page.evaluate(() => Game2D.debug.press('p2', 'stick', 40, 0)); await step(20); await page.evaluate(() => Game2D.debug.release('p2', 'stick')); }
      else { await page.keyboard.down('KeyD'); await step(20); await page.keyboard.up('KeyD'); }
      x1 = await bx();
      ok(view === 'mobile' ? x1[1] < x0[1] - 0.05 : x1[1] > x0[1] + 0.05, view === 'mobile' ? "player 2's basket moves to the screen's left when they push to their right" : "player 2's basket moves right with D", [x0[1], x1[1]]);
    }
    await step(300);
    fs.writeFileSync(`${SHOTS}/${view}-play.png`, await page.screenshot());
    await step(60 * 31);
    ok((await state()).scene === 'results', 'the round ends on the results screen');
    await step(30);
    fs.writeFileSync(`${SHOTS}/${view}-results.png`, await page.screenshot());
    ok(!errors.length, 'no page errors', errors);
    await page.close();
  }
} finally {
  await browser.close();
  await closeServer();
}
console.log(`\n${count - fails}/${count} passed. Screenshots in ${SHOTS}/`);
process.exit(fails ? 1 : 0);
