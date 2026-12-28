/* Takes the pictures of the maps for the menu out of the game itself: node tools/make-pics.mjs [isles peaks mesa]
   Writes src/pics/<map>.webp. Needs ffmpeg or cwebp for the webp step. */
import { launch, newPage, pageUrl, closeServer } from '../../libs/tools/pw.mjs';
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const dir = path.dirname(path.dirname(fileURLToPath(import.meta.url))), only = process.argv.slice(2);
// where the camera stands, as the first good place found while looking for: ground this high at the lookout, this much rising in front
const SHOTS = {
  isles: { time: 'morning', sky: 'puffs', at: [-9200, 1050, 2600], look: [0.35, -0.22, -1], seed: 3 },
  peaks: { time: 'dawn', sky: 'few', at: [-2600, 2700, 5200], look: [-0.2, -0.20, -1], seed: 2 },
  mesa: { time: 'dusk', sky: 'few', at: [-1500, 1150, 4200], look: [0.25, -0.24, -1], seed: 2 }
};
mkdirSync(path.join(dir, 'src/pics'), { recursive: true });
const b = await launch(), { page } = await newPage(b, '960x540');
await page.goto(await pageUrl('Furball/src/index.html?manual&q=high')); await page.waitForFunction(() => window.game && game.state === 'menu', null, { timeout: 240000 });
for (const [id, s] of Object.entries(SHOTS)) {
  if (only.length && !only.includes(id)) continue; const o = JSON.parse(process.env.SHOT || 'null') || s;
  const url = await page.evaluate(async ({ id, s }) => { game.wipe(); game.scene3d = null; await game.place({ map: id, time: s.time, sky: s.sky, cloudSeed: s.seed }); camera.clearViewOffset(); camera.near = 1.2; camera.fov = 50; camera.updateProjectionMatrix(); const H = MAPS[id].home; camera.position.set(s.at[0], Math.max(s.at[1], groundAt(s.at[0], s.at[2]) + 260), s.at[2]); camera.up.set(0, 1, 0); camera.lookAt(camera.position.x + s.look[0], camera.position.y + s.look[1], camera.position.z + s.look[2]); for (let i = 0; i < 12; i++) Gfx.frame(1 / 30); return canvas.toDataURL('image/png'); }, { id, s: o });
  const png = `/tmp/pic-${id}.png`; writeFileSync(png, Buffer.from(url.split(',')[1], 'base64')); execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', png, '-vf', 'scale=384:216:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', path.join(dir, `src/pics/${id}.webp`)]); if (!process.env.KEEP) unlinkSync(png); console.log(id);
}
await b.close(); closeServer();
