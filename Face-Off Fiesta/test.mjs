#!/usr/bin/env node
// Tests for Face-Off Fiesta:  node "Face-Off Fiesta/test.mjs"
// index.html is up to date with src/, then on a computer (landscape, keys) and on a phone (portrait, touch, face to
// face): the title screen, starting a tournament and getting both players ready, every mini-game played computer vs
// computer to a winner, the controls reaching the right player the right way round, the result -> next game ->
// champion flow, and no page errors. Screenshots in /tmp/face-off-fiesta-test.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';

const NAME = 'Face-Off Fiesta', SHOTS = '/tmp/face-off-fiesta-test';
let fails = 0, count = 0;
const ok = (cond, what, extra) => { count++; console.log((cond ? '  ok   ' : '  FAIL ') + what + (!cond && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
fs.mkdirSync(SHOTS, { recursive: true });

try { execFileSync('node', ['libs/tools/build.mjs', NAME, '--check', '--quiet'], { cwd: REPO_ROOT, stdio: 'pipe' }); ok(true, 'index.html is up to date with src/'); }
catch (e) { ok(false, `index.html is up to date with src/ (run: node libs/tools/build.mjs "${NAME}")`, String(e.stdout || e.message).trim()); }

const browser = await launch({ gl: false });      // a 2D canvas game: no WebGL needed
try {
  for (const view of ['desktop', 'mobile']) {
    const phone = view === 'mobile';
    console.log('\n' + view + (phone ? ' (portrait, touch: face to face)' : ' (landscape, keyboard)'));
    const { page, errors } = await newPage(browser, view);
    await page.goto(await pageUrl(NAME + '/index.html?g2d-manual'));
    await page.waitForFunction(() => window.FF && window.Game2D);
    const ev = (f, a) => page.evaluate(f, a), step = n => ev(n => Game2D.debug.step(n), n), ins = () => ev(() => FF.inspect());
    await step(10);
    ok((await ins()).scene === 'title', 'the title screen shows');
    fs.writeFileSync(`${SHOTS}/${view}-title.png`, await page.screenshot());

    // start a tournament from the menu, then both players say they're ready
    await ev(() => { SETTINGS.opp = 0; SETTINGS.target = 5; });
    if (phone) {
      // the ▶ end of the TOURNAMENT button changes how many wins it takes, without starting
      const p = await ev(() => { const b = title.items()[0]; return g.toClient(b.x + b.w - 30, b.y + b.h / 2); });
      await page.touchscreen.tap(p.x, p.y); await step(10);
      ok(await ev(() => SETTINGS.target) === 7 && (await ins()).scene === 'title', 'tapping ▶ on TOURNAMENT sets first to 7 wins');
      await ev(() => { SETTINGS.target = 5; });
    }
    if (phone) { const p = await ev(() => { const b = title.items()[0]; return g.toClient(b.x + b.w / 2, b.y + b.h / 2); }); await page.touchscreen.tap(p.x, p.y); }
    else await page.keyboard.press('Enter');
    await step(60);
    let st = await ins();
    ok(st.scene === 'match' && st.match.phase === 'intro', 'TOURNAMENT starts a game on its intro screen', st);
    ok(phone ? st.faceToFace : st.land, phone ? 'the phone screen is split face to face' : 'the computer screen is side by side');
    fs.writeFileSync(`${SHOTS}/${view}-intro.png`, await page.screenshot());
    if (phone) await ev(() => { Game2D.debug.tapControl('p1', 'a'); Game2D.debug.step(5); Game2D.debug.tapControl('p2', 'a'); });
    else { await page.keyboard.press('Space'); await step(5); await page.keyboard.press('Enter'); }
    await step(60);
    ok((await ins()).match.phase === 'play', 'both players ready -> the game starts');

    // every mini-game, computer vs computer, to a winner
    const ids = await ev(() => FF.games());
    for (const id of ids) {
      await ev(id => FF.play(id, { p1: 2, p2: 0 }), id);
      let secs = 0;
      for (; secs < 200; secs++) { st = await ev(() => { Game2D.debug.step(60); return FF.inspect(); }); if (st.match.phase === 'result') break; if (secs === 6) fs.writeFileSync(`${SHOTS}/${view}-${id}.png`, await page.screenshot()); }
      ok(st.match.phase === 'result' && (st.match.winner === 0 || st.match.winner === 1), `${id}: played to a winner (${secs} s, score ${st.match.sc.join('-')})`, st.match);
    }

    // controls reach the right player, the right way round
    const go = async (id) => { await ev(id => FF.play(id, { p1: null, p2: null }), id); await step(160); };
    if (phone) {
      await go('tug');
      for (let k = 0; k < 10; k++) await ev(k => { Game2D.debug.tapControl('p1', 'a'); if (k % 4 === 0) Game2D.debug.tapControl('p2', 'a'); Game2D.debug.step(6); }, k);
      ok(await ev(() => MATCH.M.s.pos) > 0.05, 'tug of war: tapping your half pulls toward you');
      await go('math');
      const q = await ev(() => MATCH.M.s.q.ok);
      await ev(q => { Game2D.debug.tapControl('p2', q === 0 ? 'left' : 'right'); Game2D.debug.step(3); }, q);
      ok((await ev(() => MATCH.M.sc))[1] === 1, 'math clash: player 2 picks with THEIR left / right');
      await go('sumo');
      const x0 = await ev(() => MATCH.M.s.b[1].x);
      await ev(() => { Game2D.debug.press('p2', 'stick', 50, 0); Game2D.debug.step(40); Game2D.debug.release('p2', 'stick'); });
      ok(await ev(() => MATCH.M.s.b[1].x) < x0 - 20, "bumper sumo: player 2 pushing to their right goes to the screen's left");
      await go('hockey');
      await ev(() => { Game2D.debug.pointer('down', 55, 120, 800, { type: 'touch' }); Game2D.debug.step(20); });
      const m = await ev(() => MATCH.M.s.m[0]);
      ok(Math.abs(m.x - 120) < 3 && Math.abs(m.y - 800) < 3, 'puck rush: the mallet follows your finger', m);
      await ev(() => { Game2D.debug.pointer('up', 55, 120, 800, { type: 'touch' }); });
      await go('trails');
      await ev(() => { Game2D.debug.tapControl('p2', 'left'); Game2D.debug.step(8); });
      const p2 = await ev(() => [MATCH.M.s.p[1].dx, MATCH.M.s.p[1].dy]);
      ok(p2[0] === 1 && p2[1] === 0, 'light trails: player 2 (riding down) turning left goes to the screen\'s right', p2);
      await go('laps');
      const a0 = await ev(() => { const c = MATCH.M.s.cars[1]; Object.assign(c, { x: LP.cx - LP.rc, y: LP.mid, a: -Math.PI / 2, v: 300 }); return c.a; });   // mid-straight, away from the kerbs
      await ev(() => { Game2D.debug.press('p2', 'left'); Game2D.debug.step(8); Game2D.debug.release('p2', 'left'); });
      ok(await ev(() => MATCH.M.s.cars[1].a) < a0 - 0.2, 'turbo laps: player 2 holding their left steers their car left');
      await go('potato');
      const hp = await ev(() => ({ h: MATCH.M.s.h, cue: MATCH.M.s.cue }));
      await ev(({ h, cue }) => { Game2D.debug.tapControl('p' + (h + 1), cue === 0 ? 'left' : 'right'); Game2D.debug.step(3); }, hp);
      ok(await ev(() => MATCH.M.s.flying), 'hot potato: tapping the side the arrow shows throws it');
      await go('copycat'); await step(200);
      const first = await ev(() => MATCH.M.s.phase === 'play' ? MATCH.M.s.seq[0] : -1);
      await ev(f => { Game2D.debug.tapControl('p2', ['up', 'left', 'right', 'down'][f]); Game2D.debug.step(3); }, first);
      ok(first >= 0 && await ev(() => MATCH.M.s.at[1]) === 1, 'copycat: player 2 plays back the first pad on their own pads');
    } else {
      await go('hockey');
      const y0 = await ev(() => MATCH.M.s.m[0].y);
      await page.keyboard.down('KeyD'); await step(20); await page.keyboard.up('KeyD');
      ok(await ev(() => MATCH.M.s.m[0].y) < y0 - 20, 'puck rush: BLUE (left) pressing D moves toward RED');
      await go('tug');
      for (let k = 0; k < 10; k++) { await page.keyboard.press('Enter'); await step(6); }
      ok(await ev(() => MATCH.M.s.pos) < -0.05, 'tug of war: RED tapping ENTER pulls toward RED');
      await ev(() => FF.play('kick', { p1: null, p2: null })); await step(30);
      await page.keyboard.press('Space'); await step(2);
      ok(await ev(() => MATCH.M.s.phase) === 'fly', 'spot kick: SPACE shoots for BLUE');
      const kx0 = await ev(() => MATCH.M.s.kx);
      await page.keyboard.down('ArrowUp'); await step(12); await page.keyboard.up('ArrowUp');
      ok(await ev(() => MATCH.M.s.kx) < kx0 - 10, 'spot kick: RED keeps goal with the arrow keys');
      await go('laps');
      const c0 = await ev(() => { const c = MATCH.M.s.cars[0]; Object.assign(c, { x: LP.cx - LP.rc, y: LP.mid, a: -Math.PI / 2, v: 300 }); return c.a; });
      await page.keyboard.down('KeyD'); await step(8); await page.keyboard.up('KeyD');
      ok(await ev(() => MATCH.M.s.cars[0].a) > c0 + 0.2, 'turbo laps: BLUE holding D steers right');
      await go('snow');
      await page.keyboard.press('Enter'); await step(2);
      ok(await ev(() => MATCH.M.s.balls.some(b => b.i === 1)), 'snowball fight: RED throws with ENTER');
      await go('stack');
      await ev(() => { const T = MATCH.M.s.t[0]; T.mov.x = T.blocks[0].x0; });
      await page.keyboard.press('Space'); await step(2);
      ok(await ev(() => MATCH.M.s.t[0].blocks.length) === 2, 'stack up: BLUE drops a block with SPACE');
    }

    // result -> next game -> ... -> champion
    await ev(() => FF.play('quick', { p1: 2, p2: 0, tour: true, target: 2 }));
    for (let k = 0; k < 60 && (await ins()).match.phase !== 'result'; k++) await step(60);
    const w = (await ins()).match.winner;
    await step(70);
    fs.writeFileSync(`${SHOTS}/${view}-result.png`, await page.screenshot());
    await ev(() => { SEATS[1] = null; });            // a person is playing: the result waits for a tap
    await ev(() => MATCH.items()[0].click()); await step(30);
    st = await ins();
    ok(st.scene === 'match' && st.match.phase === 'intro' && st.match.game !== 'quick', 'NEXT GAME moves on to a different mini-game', st.match);
    await ev(w => { TOUR.wins[w] = 1; MATCH.M.win(w); }, w); await step(70);
    await ev(() => MATCH.items()[0].click()); await step(100);
    ok((await ins()).scene === 'final', 'reaching the target wins shows the champion');
    fs.writeFileSync(`${SHOTS}/${view}-final.png`, await page.screenshot());
    ok(!errors.length, 'no page errors', errors.slice(0, 3));
    await page.close();
  }
} finally {
  await browser.close();
  await closeServer();
}
console.log(`\n${count - fails}/${count} passed. Screenshots in ${SHOTS}/`);
process.exit(fails ? 1 : 0);
