#!/usr/bin/env node
// Tests for Fizz Kickers:  node "Fizz Kickers/test.mjs"
// The build is current; the menu starts a match (keys and touch); driving, jumping, flying, wall riding, flips, burst,
// goals, overtime and the results screen work; computer players score in every arena and Hard beats Easy.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer, REPO_ROOT } from '../libs/tools/pw.mjs';
const NAME = 'Fizz Kickers', SHOTS = '/tmp/fizz-kickers-test';
let fails = 0, count = 0;
const ok = (c, what, extra) => { count++; console.log((c ? '  ok   ' : '  FAIL ') + what + (!c && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!c) fails++; };
fs.mkdirSync(SHOTS, { recursive: true });
try { execFileSync('node', ['libs/tools/build.mjs', NAME, '--check', '--quiet'], { cwd: REPO_ROOT, stdio: 'pipe' }); ok(true, 'index.html is up to date with src/'); }
catch (e) { ok(false, 'index.html is up to date with src/', String(e.stdout || e.message)); }

const browser = await launch();
try {
  for (const view of ['desktop', { width: 844, height: 390, hasTouch: true, isMobile: true }]) {
    const phone = view !== 'desktop'; console.log(phone ? '\nphone, sideways' : '\ndesktop');
    const { page, errors } = await newPage(browser, phone ? 'mobile' : view);
    if (phone) await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(await pageUrl(NAME + '/index.html?g2d-manual')); await page.waitForFunction(() => window.FK);
    const step = n => page.evaluate(n => { Game2D.debug.step(n); }, n), st = () => page.evaluate(() => Game2D.debug.state()), ev = s => page.evaluate(s);
    const shot = async n => fs.writeFileSync(`${SHOTS}/${phone ? 'phone' : 'desktop'}-${n}.png`, await page.screenshot());
    await step(90); await shot('menu');
    if (phone) { const p = await ev('(()=>{const c=FK.g.toClient(420,330+5*78+48);return {x:c.x,y:c.y}})()'); await page.touchscreen.tap(p.x, p.y); } else await page.keyboard.press('Enter');
    await step(40); let s = await st(); ok(s.scene === 'match', 'the menu starts a match', s.scene);
    await step(200); s = await st(); ok(s.user.state === 'play', 'the countdown finishes', s.user.state);
    // practice: controls
    const practice = async a => { await ev(`FK.play({ mode: 'practice', arena: ${a} }), 1`); await step(5); await ev('FK.M.ball.x = CX, FK.M.ball.y = 500, 1'); };
    const car = async () => (await st()).user.cars[0];
    await practice(1);
    if (phone) {
      await ev("Game2D.debug.press('p1', 'stick', 150, 0), 1"); await step(25); ok((await car()).vx > 250, 'the stick drives', await car());
      await ev("Game2D.debug.press('p1', 'a', 0, 0), 1"); await step(6); ok(!(await car()).ground, 'JUMP jumps'); await shot('play');
    } else {
      const k = page.keyboard;
      await k.down('KeyA'); let top = 9999, minX = 9999; for (let i = 0; i < 75; i++) { await step(4); const c = await car(); top = Math.min(top, c.y); minX = Math.min(minX, c.x); } await k.up('KeyA');
      ok(top < 1000 && minX < 300, 'holding left drives up the wall', [top, minX]);
      // the camera keeps the player on screen, and the arrow case (ball far away) draws without errors
      await practice(0); await ev('FK.M.ball.x = FW - 400, 1'); await k.down('KeyA'); let seen = true; for (let i = 0; i < 20; i++) { await step(6); seen = seen && await ev('(()=>{const c=FK.M.cars[0],p=FK.g.camera.toScreen(c.x,c.y),v=FK.g.view;return p.x>v.x+60&&p.x<v.x+v.w-60&&p.y>v.y+60&&p.y<v.y+v.h-20})()'); } await k.up('KeyA');
      ok(seen, 'the camera keeps you on screen'); await shot('far-ball');
      await practice(0); await step(20); let c0 = await car();
      await k.press('Space'); await step(6); let c = await car(); ok(c.y < c0.y - 25, 'jump', [c0.y, c.y]);
      await k.down('KeyD'); await k.press('Space'); await step(3); c = await car(); ok(c.vx > 420, 'jump again + direction flips', c); await k.up('KeyD');
      await practice(0); await step(20); await k.press('Space'); await step(3); await k.down('KeyW'); await k.down('KeyK'); await step(50); c = await car(); ok(c.y < c0.y - 340, 'fizz flies straight up', c); await k.up('KeyW'); await k.up('KeyK');
      await practice(0); await step(20); await ev('Object.assign(FK.M.ball, { x: FK.M.cars[0].x + 100, y: FK.M.cars[0].y - 20, vx: 0, vy: 0 }), 1'); await k.press('KeyL'); await step(2); ok((await ev('FK.M.ball.vx')) > 300, 'burst shoves the ball');
      // a driven ball ends up as a goal; overtime; results
      await ev("FK.play({ mode: 'solo', level: 0 }), 1"); await step(260);
      await ev('Object.assign(FK.M.ball, { x: FW - 320, y: 890, vx: 900, vy: 0 }), 1'); await step(40); s = await st(); ok(s.user.score[0] === 1 && s.user.state === 'goal', 'a ball in the right juicer scores for Grape', s.user); await shot('goal');
      await step(420); await ev('FK.M.score = [1, 1], FK.M.left = 0.05, 1'); await step(10); ok(await ev('FK.M.overtime'), 'a tie goes to extra time');
      await step(200); await ev('Object.assign(FK.M.ball, { x: 320, y: 890, vx: -900, vy: 0 }), 1'); await step(400); s = await st(); ok(s.user.state === 'over' && s.user.score[1] === 2, 'the next goal wins', s.user); await shot('over');
      await k.press('Enter'); await step(30); s = await st(); ok(s.scene === 'match' && s.user.score[1] === 0, 'rematch', s.user);
      // two players on one keyboard
      await ev("FK.play({ mode: 'duel' }), 1"); await step(230); await k.down('KeyD'); await k.down('ArrowLeft'); await step(20); s = await st();
      ok(s.user.cars[0].vx > 200 && s.user.cars[1].vx < -200, 'duel: WASD drives Grape, the arrows drive Lime', s.user.cars); await k.up('KeyD'); await k.up('ArrowLeft'); await shot('duel');
      // computer against computer, without drawing
      for (const arena of [0, 1, 2]) {
        const r = await page.evaluate(arena => {
          Game2D.sound.muted = true; const { M, sim } = FK, tot = [0, 0]; let stuck = 0, bad = 0, px = 0, py = 0, still = 0;
          for (let n = 0; n < 6; n++) {
            sim.setupMatch({ mode: 'demo', size: n % 2 + 1, level: 2, arena, minutes: 2, cars: [] }); const flip = n % 2;
            for (const c of M.cars) c.level = c.team === flip ? 2 : 0;
            for (let i = 0; i < 7200; i++) { FK.g.frame = i; sim.updateMatch(1 / 60); const b = M.ball;
              if (!isFinite(b.x) || b.y > FLOOR + 10 || b.y < 80) bad++;
              if (M.state === 'play' && Math.hypot(b.x - px, b.y - py) < 0.4) { if (++still > 600) { stuck++; still = 0; } } else still = 0; px = b.x; py = b.y; }
            tot[0] += M.score[flip]; tot[1] += M.score[1 - flip];
          }
          return { hard: tot[0], easy: tot[1], stuck, bad };
        }, arena);
        console.log('       12 minutes, Hard : Easy', JSON.stringify(r));
        ok(r.hard > r.easy * 1.3 && r.hard >= 12, `arena ${arena + 1}: computers score and Hard beats Easy`, r); ok(!r.stuck && !r.bad, `arena ${arena + 1}: the ball never sticks or escapes`, r);
      }
    }
    ok(!errors.length, 'no page errors', errors); await page.close();
  }
} finally { await browser.close(); await closeServer(); }
console.log(`\n${count - fails}/${count} passed. Screenshots in ${SHOTS}/`);
process.exit(fails ? 1 : 0);
