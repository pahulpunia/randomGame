#!/usr/bin/env node
// Puzzle Hub multiplayer test: two headless players (one desktop, one phone) play Four in a Row over local
// stand-in relays, switch the room's connection by hand, and one leaves. Prints one line per check.
//   node "Puzzle Hub/test.mjs"            (once per session first: cd libs/netroom/test && npm install)
//   SHOTS=/tmp/ph node "Puzzle Hub/test.mjs"   also saves screenshots of both screens
import { launch, newPage, pageUrl, closeServer } from '../libs/tools/pw.mjs';
import { startRelays } from '../libs/netroom/test/relays.mjs';

const SHOTS = process.env.SHOTS;
const relays = await startRelays({ mqtt: [9101, 9102], peer: 0 });
const routes = [{ name: 'Local A', type: 'mqtt', url: 'ws://127.0.0.1:9101/mqtt' }, { name: 'Local B', type: 'mqtt', url: 'ws://127.0.0.1:9102/mqtt' }];
const init = `try { localStorage.setItem('netroom:override', ${JSON.stringify(JSON.stringify({ routes, probe: 500, probeMax: 1500 }))}); localStorage.removeItem('netroom:route'); localStorage.setItem('ph:seen:fourrow', '1'); } catch (e) {}`;   // + skip the how-to-play popup
const browser = await launch({ gl: false });
let failed = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (extra && !ok ? '  (' + extra + ')' : '')); if (!ok) failed++; };
const until = async (page, fn, arg, ms = 8000) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const discs = (page) => page.locator('.fr-disc').count();

try {
  const A = await newPage(browser, 'desktop', { init: [init] }), B = await newPage(browser, 'mobile', { init: [init] });
  const url = await pageUrl('Puzzle Hub/index.html#/fourrow');

  // Ann creates a room, Bob joins it with the code
  await A.page.goto(url); await A.page.fill('input[placeholder="Your name"]', 'Ann');
  await A.page.click('button:has-text("Create a room")');
  check('room opens with a code', await until(A.page, () => document.querySelectorAll('.mp-bigcode span').length === 4));
  const code = (await A.page.locator('.mp-bigcode span').allTextContents()).join('');
  check('connects on the first route (Auto)', await until(A.page, () => document.querySelector('.mp-net.up') && document.querySelector('.mp-picker').selectedOptions[0].textContent === 'Auto (Local A)'));
  await B.page.goto(url); await B.page.fill('input[placeholder="Your name"]', 'Bob'); await B.page.fill('input.mp-code-in', code);
  await B.page.click('.mp-row button:has-text("Join")');
  const two = (p) => until(p, () => document.querySelectorAll('.mp-person').length === 2);
  check('both lobbies list both players', (await two(A.page)) && (await two(B.page)));
  await shot(A.page, 'lobby-desktop'); await shot(B.page, 'lobby-phone');

  // a game: Ann (host) starts and wins down the first column
  await A.page.click('button:has-text("Start game")');
  check('the game starts on both screens', (await until(A.page, () => !!document.querySelector('.fr-board'))) && (await until(B.page, () => !!document.querySelector('.fr-board'))));
  const moves = [[A, 0], [B, 1], [A, 0], [B, 1], [A, 0], [B, 1], [A, 0]];
  let synced = true;
  for (let i = 0; i < moves.length; i++) {
    const [P, col] = moves[i], other = P === A ? B : A;
    await until(P.page, () => document.querySelector('.fr-board.live'), null, 5000);
    await P.page.locator('.fr-col').nth(col).click();
    if (!(await until(other.page, (n) => document.querySelectorAll('.fr-disc').length === n, i + 1, 5000))) { synced = false; break; }
  }
  check('every move shows up on the other screen', synced, `A ${await discs(A.page)} discs, B ${await discs(B.page)}`);
  check('both screens agree Ann won', (await until(A.page, () => /You win/.test(document.querySelector('.mp-turn.big')?.textContent))) && (await until(B.page, () => /Ann wins/.test(document.querySelector('.mp-turn.big')?.textContent))));
  await shot(A.page, 'over-desktop'); await shot(B.page, 'over-phone');

  // Ann picks the other route by hand: Bob (on Auto) follows, and the rematch plays there
  await A.page.selectOption('.mp-picker', 'Local B');
  check('Bob follows a hand-picked route', await until(B.page, () => document.querySelector('.mp-picker').selectedOptions[0].textContent === 'Auto (Local B)' && document.querySelector('.mp-net.up'), null, 9000));
  check("Ann's menu shows her choice", await until(A.page, () => document.querySelector('.mp-picker').selectedOptions[0].textContent === 'Local B \u2713' && document.querySelector('.mp-net.up')));
  await A.page.click('button:has-text("Rematch")');
  check('rematch starts on the new route', (await until(B.page, () => document.querySelectorAll('.fr-disc').length === 0 && document.querySelector('.fr-board.live'))));
  await B.page.locator('.fr-col').nth(3).click();
  check('moves still sync after the switch', await until(A.page, () => document.querySelectorAll('.fr-disc').length === 1));

  // the bar's drop-down isn't rebuilt by the 2.5 s ticks (so it stays open while someone picks)
  const same = await B.page.evaluate(async () => { const s = document.querySelector('.mp-picker'), o = s.options[0]; await new Promise(r => setTimeout(r, 6000)); return document.querySelector('.mp-picker') === s && s.options[0] === o; });
  check('connection menu survives redraws', same);

  // Ann leaves: Bob's room shows one player
  await A.page.click('button:has-text("Leave")');
  check('Bob sees Ann leave', await until(B.page, () => document.querySelector('.mp-bar .mp-chip:nth-child(2)')?.textContent.includes('1'), null, 6000));

  const errs = [...A.errors, ...B.errors];
  check('no page errors', !errs.length, errs.slice(0, 3).join(' / '));
} catch (e) { check('test ran', false, e.message); }

await browser.close(); await closeServer(); await relays.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
