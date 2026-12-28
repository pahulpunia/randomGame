#!/usr/bin/env node
// Records a home-screen preview clip (640x360 H.264, no audio) of a game frame by frame: the game runs in
// manual mode and every video frame is exactly 1/fps of game time, so the clip is smooth even though the
// sandbox renders slowly. Works with any Game2D game; other canvas games can pass --step.
//
//   node libs/game2d/record.mjs <page> --out "My Game/preview-1.mp4" [options]
//
//   <page>            repo path ("My Game", "libs/game2d/demo.html?scene=party"), a local file or a URL
//   --out FILE        the .mp4 to write (default preview.mp4)
//   --seconds 8       clip length (or --frames N)
//   --fps 30          clip frame rate. A 60 Hz game takes 2 steps per frame.
//   --size 640x360    viewport and clip size (the home-screen cards use 640x360)
//   --setup JS        run once after the page loads: start a match, pick a scene... may return a promise
//   --warmup N        game steps to run before the first frame (skip a countdown, let things settle)
//   --each JS         run before every frame, with `frame` (0, 1, 2...) in scope: scripted input
//   --step JS         advance one video frame yourself, for pages not built on Game2D: "Game.run(1/30); Game.render()"
//   --canvas SEL      the canvas to film (default: the Game2D game's, else the first canvas)
//   --quality 0.92    JPEG quality of the captured frames      --crf 20    H.264 quality (lower = better, bigger)
//   --keep DIR        also save the frames as JPEGs in DIR
//
// Example (the party scene of the demo, 6 seconds):
//   node libs/game2d/record.mjs "libs/game2d/demo.html?scene=party" --seconds 6 --warmup 60 --out /tmp/party.mp4
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launch, newPage, pageUrl, closeServer } from '../tools/pw.mjs';

const argv = process.argv.slice(2);
const o = { out: 'preview.mp4', fps: 30, size: '640x360', quality: 0.92, crf: 20, warmup: 0 };
let target = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i], next = () => { if (i + 1 >= argv.length) { console.error('Missing value after ' + a); process.exit(2); } return argv[++i]; };
  if (a === '--out') o.out = next();
  else if (a === '--seconds') o.seconds = +next();
  else if (a === '--frames') o.frames = +next();
  else if (a === '--fps') o.fps = +next();
  else if (a === '--size') o.size = next();
  else if (a === '--setup') o.setup = next();
  else if (a === '--warmup') o.warmup = +next();
  else if (a === '--each') o.each = next();
  else if (a === '--step') o.step = next();
  else if (a === '--canvas') o.canvas = next();
  else if (a === '--quality') o.quality = +next();
  else if (a === '--crf') o.crf = +next();
  else if (a === '--keep') o.keep = next();
  else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n')); process.exit(0); }
  else if (!target) target = a;
  else { console.error('Unknown argument ' + a); process.exit(2); }
}
if (!target) { console.error('Usage: node libs/game2d/record.mjs <page> --out clip.mp4 [--seconds 8] [--setup JS] ... (--help)'); process.exit(2); }
const m = /^(\d+)x(\d+)$/.exec(o.size);
if (!m) { console.error('--size must look like 640x360'); process.exit(2); }
const W = +m[1], H = +m[2], frames = o.frames || Math.round((o.seconds || 8) * o.fps);
if (o.keep) fs.mkdirSync(o.keep, { recursive: true });
fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });

// manual mode from the first line of the page, so nothing moves before we step it
const withFlag = target.includes('?') ? target.replace('?', '?g2d-manual&') : target + '?g2d-manual';
const url = await pageUrl(/^(https?|file):/.test(target) ? target : withFlag);
const browser = await launch();
const { page, errors } = await newPage(browser, { viewport: { width: W, height: H }, deviceScaleFactor: 1 });
let ok = false;
try {
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(300);
  await page.evaluate(() => { if (window.Game2D) Game2D.debug.manual(true); });
  if (o.setup) await page.evaluate(js => Promise.resolve((0, eval)(js)), o.setup);
  if (o.warmup) await page.evaluate(n => window.Game2D && Game2D.debug.step(n), o.warmup);
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(o.fps), '-c:v', 'mjpeg', '-i', '-',
    '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},format=yuv420p`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-preset', 'veryfast', '-crf', String(o.crf), '-movflags', '+faststart', '-an', o.out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('error', rej); ff.on('close', code => (code === 0 ? res() : rej(new Error('ffmpeg exited with ' + code)))); });
  const t0 = Date.now();
  for (let f = 0; f < frames; f++) {
    const data = await page.evaluate(([f, o]) => {
      if (o.each) new Function('frame', o.each)(f);
      const G = window.Game2D, g = G && G.debug.game;
      if (o.step) (0, eval)(o.step);
      else if (g) g.step(Math.max(1, Math.round(1 / (g.dt * o.fps))));
      const cv = o.canvas ? document.querySelector(o.canvas) : g ? g.canvas : document.querySelector('canvas');
      return cv ? cv.toDataURL('image/jpeg', o.quality) : null;
    }, [f, o]);
    if (!data) throw new Error('No canvas to film (use --canvas)');
    const buf = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
    if (o.keep) fs.writeFileSync(path.join(o.keep, `frame-${String(f).padStart(4, '0')}.jpg`), buf);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 30 === 29) process.stdout.write(`\r${f + 1}/${frames} frames`);
  }
  ff.stdin.end();
  await done;
  ok = true;
  console.log(`\rwrote ${o.out}: ${frames} frames, ${(frames / o.fps).toFixed(1)} s at ${o.fps} fps, ${W}x${H}, ${(fs.statSync(o.out).size / 1024).toFixed(0)} KB (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} catch (e) {
  console.error('\n' + (e.message || e));
} finally {
  await browser.close();
  await closeServer();
}
if (errors.length) console.error('page errors:\n  ' + [...new Set(errors)].slice(0, 20).join('\n  '));
process.exit(ok && !errors.length ? 0 : 1);
