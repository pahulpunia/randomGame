#!/usr/bin/env node
// Home screen test (root index.html): the Settings panel (theme, preview clips, NEW badges), its online-play check
// (against local stand-in relays) and the Account panel (against Firebase's Auth emulator), on desktop and phone.
// Once per session:  (cd libs/netroom/test && npm install) && (cd libs/account/test && npm install)
//   node assets/test.mjs          screenshots: /tmp/home-test/*.png
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer } from '../libs/tools/pw.mjs';
import { startRelays } from '../libs/netroom/test/relays.mjs';
import { startEmulator, useFirebase, TEST_CONFIG } from '../libs/account/test/emulator.mjs';
import { startRtdb } from '../libs/netroom/test/rtdb.mjs';
import http from 'node:http';

const SHOTS = '/tmp/home-test';
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (cond, what) => { console.log((cond ? '  ok    ' : '  FAIL  ') + what); if (!cond) fails++; };
const shot = async (page, name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };   // after the panel's opening animation
// Firebase answers a wrong password with HTTP 400: expected here, not a page error
const real = (errors) => errors.filter((e) => !/http 400: .*identitytoolkit|http 40[01]: http:\/\/127\.0\.0\.1:936[23]\//.test(e));   // and the two broken stand-ins

const MQTT = 9161, NOSTR = 9261, DEAD = 9169, RTDB = 9361, LOCKED = 9362, NOANON = 9363;
const relays = await startRelays({ mqtt: [MQTT], peer: 0, nostr: [NOSTR], rtdb: [RTDB] });
const db = relays.rtdb(RTDB);
const locked = await startRtdb(LOCKED, { locked: true });            // a database whose rules aren't in yet
const noAnon = http.createServer((req, res) => {                      // a project with Anonymous sign-in off
  res.writeHead(req.method === 'OPTIONS' ? 204 : 400, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' });
  res.end(req.method === 'OPTIONS' ? '' : JSON.stringify({ error: { code: 400, message: 'ADMIN_ONLY_OPERATION' } }));
});
await new Promise((r) => noAnon.listen(NOANON, '127.0.0.1', r));
const emu = await startEmulator();
await emu.clear();
const ROUTES = [
  { name: 'Local MQTT', type: 'mqtt', url: `ws://127.0.0.1:${MQTT}/mqtt` },
  { name: 'Local Firebase', type: 'rtdb', url: db.url, key: 'demo-key', auth: emu.url },
  { name: 'Local Nostr', type: 'nostr', url: `ws://127.0.0.1:${NOSTR}` },
  { name: 'Dead relay', type: 'mqtt', url: `ws://127.0.0.1:${DEAD}/mqtt` },
  { name: 'Rules not in', type: 'rtdb', url: locked.url, key: 'demo-key', auth: emu.url },
  { name: 'No anonymous', type: 'rtdb', url: db.url, key: 'demo-key', auth: `http://127.0.0.1:${NOANON}` }
];
const CONFIG = { ...TEST_CONFIG, databaseURL: db.url };
const SEEN = 'rg-home-seen:pahulpunia/randomGame';

const browser = await launch({ gl: false });
const url = await pageUrl('index.html');

async function open(view = 'desktop', { config, ctx } = {}) {
  let p;
  if (ctx) { const page = await ctx.newPage(); p = { ctx, page, errors: [] }; page.on('pageerror', (e) => p.errors.push(e.message)); }
  else {
    p = await newPage(browser, view, { init: [`localStorage.setItem('netroom:override', ${JSON.stringify(JSON.stringify({ routes: ROUTES }))})`] });
    await useFirebase(p.ctx, emu, { config: config === undefined ? CONFIG : config });
  }
  await p.page.goto(url);
  await p.page.waitForSelector('.slot', { timeout: 20000 });
  return p;
}
const text = (page, sel) => page.locator(sel).first().textContent({ timeout: 10000 });
const until = (page, fn, arg, ms = 10000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rg-settings') || '{}').v || {});
async function submit(page, form, fields) {
  for (const [k, v] of Object.entries(fields)) await page.fill(`form[data-form=${form}] input[name=${k}]`, v);
  await page.click(`form[data-form=${form}] button[type=submit]`);
}
const errOf = async (page, form) => {
  await page.waitForFunction((f) => { const e = document.querySelector(`form[data-form=${f}] .err`); return e && e.textContent; }, form, { timeout: 10000 });
  return text(page, `form[data-form=${form}] .err`);
};

console.log('Settings');
{
  const { page, errors, ctx } = await open('desktop');
  check(await page.locator('#setBtn').isVisible() && await page.locator('#accBtn').isVisible(), 'settings and account buttons next to the search');
  await shot(page, 'desktop');
  await page.click('#setBtn');
  await page.waitForSelector('#setDlg[open] .rt');
  check(await page.locator('.rt').count() === ROUTES.length + 1, 'online play lists Auto and every route');
  check(await page.locator('.rt input[value=auto]').isChecked(), 'Auto is picked to start with');
  await shot(page, 'settings');

  await page.click('#netTest');
  await page.waitForFunction(() => !document.getElementById('netTest').disabled, null, { timeout: 20000 });
  const rows = await page.$$eval('.rt', (rs) => rs.map((r) => ({ name: r.querySelector('.rt-name').textContent, cls: r.querySelector('.rt-res').className, res: r.querySelector('.rt-res').textContent })));
  const row = (n) => rows.find((r) => r.name === n) || {};
  check(/\bok\b/.test(row('Local MQTT').cls) && /ms/.test(row('Local MQTT').res), 'a working MQTT relay shows as working, with its time');
  check(/\bok\b/.test(row('Local Nostr').cls), 'a working Nostr relay shows as working');
  check(/\bok\b/.test(row('Local Firebase').cls), 'the Firebase route (the site\'s own database) shows as working: ' + row('Local Firebase').res);
  check(/\bbad\b/.test(row('Dead relay').cls), 'a dead relay shows as not working: ' + row('Dead relay').res);
  check(/uses Local MQTT/.test(row('Auto').res), 'Auto says which route it would use');
  check(/3 of 6 work here/.test(await text(page, '#netSum')), 'the summary counts what works: ' + await text(page, '#netSum'));
  check(row('Rules not in').res === 'the database rules say no', 'a Firebase database without its rules says so: ' + row('Rules not in').res);
  check(row('No anonymous').res === 'anonymous sign-in is off', 'Firebase with Anonymous sign-in off says so: ' + row('No anonymous').res);
  check(/ADMIN_ONLY_OPERATION/.test(await page.getAttribute('.rt:has-text("No anonymous") .rt-res', 'title') || ''), '...with Firebase\'s own words on hover');
  await shot(page, 'settings-tested');

  await page.click('.rt:has-text("Local Nostr")');
  check(await page.evaluate(() => localStorage.getItem('netroom:route')) === 'Local Nostr', 'picking a route saves it for every game (netroom:route)');
  await page.click('.rt:has-text("Auto")');
  check(await page.evaluate(() => localStorage.getItem('netroom:route')) === null, 'picking Auto clears it');

  const videos = () => page.locator('#grid video').count();
  const hadVideos = await videos();
  await page.click('label[for=cl-off]');
  check(hadVideos > 0 && await videos() === 0, `preview clips Off: no videos (was ${hadVideos})`);
  check(await page.locator('#grid .pat').count() > 0 || await page.locator('#grid img').count() > 0, 'cards keep a cover or a pattern');
  await page.click('label[for=cl-hover]');
  check(await videos() === hadVideos, 'preview clips On hover: videos back');
  check(await page.evaluate(() => [...document.querySelectorAll('#grid video')].every((v) => v.paused)), '...and not playing on their own');
  await page.click('label[for=cl-auto]');

  // the settings every game shares (libs/settings)
  check(/this browser/.test(await text(page, '#setWhere')), 'signed out: settings say they\'re saved in this browser');
  await page.locator('#volume').fill('0.3');
  await page.click('label[for=sound]');
  await page.click('label[for=q-low]');
  await page.locator('#sens').fill('1.5');
  await page.click('label[for=invertY]');
  await page.click('label[for=reduceFlash]');
  await page.fill('#pname', 'Harshan');
  await page.locator('#pname').blur();
  const v = await stored(page);
  check(v.volume === 0.3 && v.muted === true && v.quality === 'low' && v.sens === 1.5 && v.invertY === true && v.reduceFlash === true && v.name === 'Harshan',
    'Sound, Volume, Graphics, Look speed, Invert, Fewer flashes and Name are saved for every game', v);
  check(/30%/.test(await text(page, '[data-show=volume]')) && /1\.5/.test(await text(page, '[data-show=sens]')), 'the sliders show their values');
  {
    const tab = await ctx.newPage();
    await tab.goto(url); await tab.waitForSelector('.slot');
    check(await tab.evaluate(() => RGSettings.get('volume') === 0.3 && RGSettings.playerName() === 'Harshan'), 'another page of the site (any game) reads them');
    await tab.evaluate(() => RGSettings.set('volume', 0.6));
    check(await until(page, () => document.getElementById('volume').value === '0.6'), 'a change made in another page shows here straight away');
    await tab.close();
  }
  await shot(page, 'settings-games');
  await page.click('label[for=th-light]');
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'light theme applies at once');
  await shot(page, 'settings-light');
  await page.keyboard.press('Escape');
  check(await page.locator('#setDlg[open]').count() === 0, 'Escape closes the panel');

  // NEW badges: pretend one game is new
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(s.slice(1))); }, SEEN);
  await page.reload();
  await page.waitForSelector('.slot');
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'the theme is kept after a reload (no dark flash: set before the first paint)');
  check(await page.locator('.new').count() === 1, 'a game you haven\'t seen gets NEW');
  await shot(page, 'desktop-light');
  await page.click('#setBtn');
  await page.click('label[for=badges]');
  check(await page.locator('.new').count() === 0, 'Mark new games off: no NEW');
  await page.click('label[for=badges]');
  await page.click('label[for=th-dark]');
  // click on the backdrop closes it
  await page.mouse.click(8, 8);
  check(await page.locator('#setDlg[open]').count() === 0, 'clicking outside closes the panel');

  // footer link: opens the panel at Online play and runs the test
  await page.click('#netLink');
  await page.waitForSelector('#setDlg[open]');
  await page.waitForFunction(() => document.getElementById('netTest').disabled || /work here|Nothing/.test(document.getElementById('netSum').textContent), null, { timeout: 5000 });
  check(true, '"Check online play" opens the panel and starts the test');
  await page.waitForFunction(() => !document.getElementById('netTest').disabled, null, { timeout: 20000 });
  check(real(errors).length === 0, 'no page errors' + (real(errors).length ? ': ' + real(errors).join(' | ') : ''));
  await ctx.close();
}

console.log('Account');
{
  const { page, errors, ctx } = await open('desktop');
  check(await page.locator('#accBtn .av').count() === 0, 'signed out: the account button is a person icon');
  await page.click('#accBtn');
  await page.waitForSelector('form[data-form=in]');
  await shot(page, 'account-sign-in');
  await page.click('[data-tab=up]');
  await submit(page, 'up', { user: 'ab', pass: 'secret12', pass2: 'secret12' });
  check(/3–16 letters/.test(await errOf(page, 'up')), 'a too-short username is caught');
  await submit(page, 'up', { user: 'Harshan_1', pass: 'secret12', pass2: 'secret13' });
  check(/don’t match/.test(await errOf(page, 'up')), 'two different passwords are caught');
  await submit(page, 'up', { user: 'Harshan_1', pass: 'secret12', pass2: 'secret12' });
  await page.waitForSelector('.me-name', { timeout: 15000 });
  check(await text(page, '.me-name') === 'Harshan_1', 'create account: signed in, with the name as typed');
  check(/Welcome, Harshan_1!/.test(await text(page, '.okmsg')), 'a welcome line');
  check(await text(page, '#accBtn .av') === 'H', 'the header shows the avatar');
  await shot(page, 'account-signed-in');

  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForSelector('.slot');
  check(await page.locator('#accBtn .av').count() === 1, 'after a reload the avatar shows straight away');
  await page.click('#accBtn');
  await page.waitForSelector('.me-name', { timeout: 15000 });
  check(await text(page, '.me-name') === 'Harshan_1', 'still signed in after a reload');

  // settings follow the account (Realtime Database users/<uid>/settings)
  const uid = await page.evaluate(() => JSON.parse(localStorage.getItem('rg-account')).uid);
  await page.keyboard.press('Escape');
  await page.click('#setBtn');
  check(await until(page, () => /account/.test(document.getElementById('setWhere').textContent)), 'signed in: settings say they\'re saved to your account');
  await page.locator('#volume').fill('0.25');
  await page.waitForTimeout(2200);
  check(db.get(`users/${uid}/settings/v/volume`) === 0.25, 'a change goes to your account', db.get(`users/${uid}`));
  await page.keyboard.press('Escape');
  {
    const dev2 = await open('desktop');
    await dev2.page.click('#accBtn');
    await submit(dev2.page, 'in', { user: 'harshan_1', pass: 'secret12' });
    await dev2.page.waitForSelector('.me-name', { timeout: 15000 });
    check(await until(dev2.page, () => RGSettings.get('volume') === 0.25), 'signing in on another device brings your settings');
    await dev2.page.keyboard.press('Escape');
    await dev2.page.click('#setBtn');
    await dev2.page.click('label[for=th-light]');
    await dev2.page.waitForTimeout(2200);
    check(db.get(`users/${uid}/settings/v/theme`) === 'light', 'a change on the other device goes up too');
    check(real(dev2.errors).length === 0, 'no page errors on the other device' + (real(dev2.errors).length ? ': ' + real(dev2.errors).join(' | ') : ''));
    await dev2.ctx.close();
  }
  await page.reload();
  await page.waitForSelector('.slot');
  check(await until(page, () => document.documentElement.dataset.theme === 'light'), '...and reaches the first device on its next visit');
  await page.evaluate(() => RGSettings.set('theme', 'dark'));
  await page.click('#accBtn');
  await page.waitForSelector('.me-name', { timeout: 15000 });

  await page.click('[data-act=pass]');
  await submit(page, 'pass', { old: 'nope123', pass: 'newpass1', pass2: 'newpass1' });
  check(/Wrong password/.test(await errOf(page, 'pass')), 'change password: a wrong current password is caught');
  await submit(page, 'pass', { old: 'secret12', pass: 'newpass1', pass2: 'newpass1' });
  await page.waitForFunction(() => /Password changed/.test(document.querySelector('.okmsg')?.textContent || ''), null, { timeout: 10000 });
  check(true, 'change password works');
  await shot(page, 'account-password-changed');

  await page.click('[data-act=out]');
  await page.waitForSelector('form[data-form=in]');
  check(await page.locator('#accBtn .av').count() === 0, 'sign out: the header goes back to the icon');
  await submit(page, 'in', { user: 'harshan_1', pass: 'secret12' });
  check(/Wrong username or password/.test(await errOf(page, 'in')), 'the old password no longer works');
  await submit(page, 'in', { user: 'HARSHAN_1', pass: 'newpass1' });
  await page.waitForSelector('.me-name', { timeout: 15000 });
  check(await text(page, '.me-name') === 'Harshan_1', 'sign in with any letter case, the name shows as it was made');

  // a second device (another browser) can't take the same name
  {
    const other = await open('desktop');
    await other.page.click('#accBtn');
    await other.page.click('[data-tab=up]');
    await submit(other.page, 'up', { user: 'harshan_1', pass: 'whatever1', pass2: 'whatever1' });
    check(/taken/.test(await errOf(other.page, 'up')), 'a username that\'s taken is caught');
    await other.ctx.close();
  }

  // another tab of the same browser follows sign-out without opening the panel
  const tab2 = await open('desktop', { ctx });
  check(await tab2.page.locator('#accBtn .av').count() === 1, 'another tab shows the same player');

  await page.click('[data-act=delete]');
  await submit(page, 'delete', { pass: 'wrong12' });
  check(/Wrong password/.test(await errOf(page, 'delete')), 'delete account: a wrong password is caught');
  await shot(page, 'account-delete');
  await submit(page, 'delete', { pass: 'newpass1' });
  await page.waitForSelector('form[data-form=in]', { timeout: 15000 });
  check(/deleted/.test(await text(page, '.okmsg')), 'delete account: signed out and told');
  check(db.get('users/' + uid) === null, 'deleting the account deletes its saved settings', db.get('users/' + uid));
  await tab2.page.waitForFunction(() => !document.querySelector('#accBtn .av'), null, { timeout: 10000 });
  check(true, 'the other tab notices the sign-out');
  await submit(page, 'in', { user: 'Harshan_1', pass: 'newpass1' });
  check(/Wrong username or password/.test(await errOf(page, 'in')), 'a deleted account can\'t sign in');
  check(real(errors).length === 0 && real(tab2.errors).length === 0, 'no page errors' + (real(errors).length ? ': ' + real(errors).join(' | ') : ''));
  await ctx.close();
}

console.log('Not set up yet / phone');
{
  // signed in, but the database refuses (its rules aren't in): settings say they're only in this browser
  const { page, errors, ctx } = await open('desktop', { config: { ...TEST_CONFIG, databaseURL: locked.url } });
  await page.click('#accBtn');
  await page.click('[data-tab=up]');
  await submit(page, 'up', { user: 'Locked_1', pass: 'secret12', pass2: 'secret12' });
  await page.waitForSelector('.me-name', { timeout: 15000 });
  await page.keyboard.press('Escape');
  await page.click('#setBtn');
  check(await until(page, () => /said no/.test(document.getElementById('setWhere').textContent)), 'if your account\'s database refuses, Settings says so instead of "Saved to your account"');
  check(real(errors).filter((e) => !/http 401/.test(e)).length === 0, 'no page errors');
  await ctx.close();
}
{
  const { page, errors, ctx } = await open('desktop', { config: null });
  await page.click('#accBtn');
  await page.waitForFunction(() => /coming soon/.test(document.getElementById('accBody').textContent), null, { timeout: 10000 });
  check(true, 'without a Firebase config the account panel says "coming soon"');
  check(real(errors).length === 0, 'no page errors' + (real(errors).length ? ': ' + real(errors).join(' | ') : ''));
  await ctx.close();
}
{
  const { page, errors, ctx } = await open('mobile');
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  check(await fits(), 'phone: nothing sticks out sideways');
  await shot(page, 'phone');
  await page.click('#setBtn');
  await page.waitForSelector('#setDlg[open] .rt');
  await page.waitForTimeout(350);
  const box = await page.locator('#setDlg').boundingBox(), vh = page.viewportSize().height;
  check(box && Math.abs(box.y + box.height - vh) < 2, 'phone: the panel sits at the bottom of the screen');
  await shot(page, 'phone-settings');
  await page.click('#setDlg [data-close]');
  await page.click('#accBtn');
  await page.waitForSelector('form[data-form=in]');
  await page.click('[data-tab=up]');
  await shot(page, 'phone-account');
  check(real(errors).length === 0, 'no page errors' + (real(errors).length ? ': ' + real(errors).join(' | ') : ''));
  await ctx.close();
}

await browser.close();
await closeServer();
await emu.stop();
await relays.close();
await locked.close();
noAnon.close();
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
