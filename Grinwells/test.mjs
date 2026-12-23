#!/usr/bin/env node
// Grinwell's render test: boots the game on CLEAR, starts night 1 and checks what the renderer does in fixed views.
//   node Grinwells/test.mjs          (about 2 minutes; screenshots in /tmp/grinwells-test)
// Fails if a frame in the office draws far more than it should (vertex and draw-call budgets), if view culling
// changes the picture (office and three cameras, culling on vs off), if the stats overlay or the lost-graphics
// message are missing, if WebGL2 doesn't get the GLSL 3.00 shaders, or on any page error.
// GRIN_PAGE='Grinwells/index.html?glsl1' runs it on the old WebGL1 shaders. Software rendering (SwiftShader), so frame times mean nothing here:
// it counts work instead.
import fs from 'node:fs';
import { launch, newPage, pageUrl, closeServer } from '../libs/tools/pw.mjs';

const OUT = '/tmp/grinwells-test'; fs.mkdirSync(OUT, { recursive: true });
const BUDGET = { verts: 400000, draws: 250, shadowVerts: 200000 };
let pass = 0, fail = 0;
const ok = (c, what) => { console.log((c ? '  ok   ' : '  FAIL ') + what); c ? pass++ : fail++; };
const INIT = `
localStorage.setItem('grinwells-save', JSON.stringify({ max: 1, night: 1, gfx: 'clear' }));
(() => {
  let vw = 0; const B = window.__b = {};
  const P = WebGL2RenderingContext.prototype;
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { f(a); return o.apply(this, a); }; };
  const add = n => { const k = vw === 256 ? 'cube' : vw === 1024 ? 'torch' : 'scene'; B[k] = (B[k] || 0) + n; B.draws = (B.draws || 0) + 1; B.verts = (B.verts || 0) + n; };
  wrap('viewport', a => { vw = a[2]; });
  wrap('drawArrays', a => add(a[2])); wrap('drawElements', a => add(a[1]));
  const q = []; let t = 0;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__step = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { const cbs = q.splice(0); t += ms; for (const cb of cbs) cb(t); } };
  window.__frame = () => { for (const k in B) delete B[k]; window.__step(1); return { ...B }; };
  // any WebGL error during a few frames (an incomplete framebuffer shows up as a black picture, not a page error)
  window.__glErrors = (n) => { const gl = document.getElementById('gl').getContext('webgl2'); gl.getError(); const e = []; for (let i = 0; i < n; i++) { window.__step(1); const x = gl.getError(); if (x) e.push(x); } return e; };
})();`;

const browser = await launch();
try {
  const { page, errors } = await newPage(browser, { width: 960, height: 540 }, { init: [INIT] });
  await page.goto(await pageUrl(process.env.GRIN_PAGE || 'Grinwells/index.html'), { waitUntil: 'load', timeout: 120000 });
  const step = (n, ms) => page.evaluate(([n, ms]) => window.__step(n, ms), [n, ms]);
  // boot -> menu -> night 1 -> office
  for (let i = 0; i < 12; i++) await step(10, 50);
  await page.mouse.click(480, 270); await page.keyboard.press('Enter');
  for (let i = 0; i < 6; i++) await step(10, 50);
  await page.evaluate(() => document.getElementById('bNew').click());
  for (let i = 0; i < 10; i++) await step(10, 50);
  await page.mouse.click(480, 270); await page.keyboard.press('Space');
  for (let i = 0; i < 16; i++) await step(10, 50);
  await step(40);
  // full resolution, held there (stepping frames headless looks slow to the automatic resolution, which would turn off
  // the anti-aliasing, ambient occlusion and the shadows this test should exercise)
  await page.evaluate(() => window.__view.fullRes && window.__view.fullRes()); await step(3);
  // wait for the photo-scanned props (three.js) to finish loading: they draw into the game's framebuffer
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.T3 && T3.scene.children.length > 30)); i++) await step(5);
  console.log('Office, night 1, CLEAR');
  const glErr = await page.evaluate(() => window.__glErrors(5));
  ok(!glErr.length, 'no WebGL errors over 5 frames' + (glErr.length ? ' (got ' + glErr.join(', ') + ')' : ''));
  // WebGL2 runs the GLSL 3.00 shaders (smooth shadow edges, sharp-pixel filter) unless the page asks for the old ones
  const gl3 = await page.evaluate(() => window.__view.gl3), want3 = !/[?&]glsl1/.test(process.env.GRIN_PAGE || '');
  ok(gl3 === want3, want3 ? 'GLSL 3.00 shaders in use (smooth shadows, steady pixels)' : 'WebGL1 shaders in use (?glsl1)');
  const f = await page.evaluate(() => window.__frame());
  ok(f.verts < BUDGET.verts && f.draws < BUDGET.draws, `one frame: ${f.draws} draws, ${Math.round(f.verts / 1000)}k vertices (budget ${BUDGET.draws}, ${BUDGET.verts / 1000}k)`);
  ok((f.cube || 0) < BUDGET.shadowVerts, `shadow cube maps: ${Math.round((f.cube || 0) / 1000)}k vertices (budget ${BUDGET.shadowVerts / 1000}k)`);
  const shotBuf = await page.screenshot({ path: `${OUT}/office.png` });
  const mean = await page.evaluate(async (b64) => { const i = new Image(); await new Promise(r => { i.onload = r; i.src = 'data:image/png;base64,' + b64; });
    const c = document.createElement('canvas'); c.width = 96; c.height = 54; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 96, 54); const d = x.getImageData(0, 0, 96, 54).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] + d[k + 1] + d[k + 2]; return s / (d.length / 4) / 3; }, shotBuf.toString('base64'));
  ok(mean > 12, `the office isn't black (mean brightness ${mean.toFixed(1)})`);

  // culling must not change the picture: same view with it off and on
  async function same(label) {
    const shots = [];
    for (const on of [false, true]) { await page.evaluate(v => { window.__view.on = v; }, on); await step(2); shots.push((await page.screenshot()).toString('base64')); }
    const d = await page.evaluate(async ([a, b]) => {
      const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
      const [A, B] = await Promise.all([load(a), load(b)]), c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const x = c.getContext('2d');
      x.drawImage(A, 0, 0); const p = x.getImageData(0, 0, c.width, c.height).data; x.drawImage(B, 0, 0); const q = x.getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 90) n++; return n / (p.length / 4);
    }, shots);
    fs.writeFileSync(`${OUT}/${label}.png`, Buffer.from(shots[1], 'base64'));
    ok(d < 0.02, `${label}: view culling leaves the picture the same (${(d * 100).toFixed(2)}% of pixels differ)`);
  }
  await same('office-culling');
  await page.keyboard.press('Tab'); await step(20);
  for (const k of [3, 5, 9]) { await page.keyboard.press('Digit' + k); await step(150); await same('cam' + k); }
  await page.evaluate(() => { window.__view.on = true; });
  await page.keyboard.press('Tab'); await step(20);

  console.log('Overlay and lost graphics');
  await page.keyboard.press('F3'); await step(40);
  const st = await page.evaluate(() => (document.getElementById('stats') || {}).textContent || '');
  ok(/fps/.test(st) && /draws \d+/.test(st) && /rooms/.test(st), 'F3 shows the stats overlay');
  await page.evaluate(() => document.getElementById('gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.getElementById('ctxlost')), 'a lost graphics context shows the reload message');
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} finally { await browser.close(); await closeServer(); }
console.log(`\n${pass}/${pass + fail} passed (screenshots in ${OUT})`);
process.exit(fail ? 1 : 0);
