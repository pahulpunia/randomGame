// Firebase's Auth emulator and the Firebase SDK files, for tests (the sandbox can't reach Google's servers).
// Needs `npm install` in this folder once.
//
//   import { startEmulator, useFirebase } from '../libs/account/test/emulator.mjs';
//   const emu = await startEmulator();     // http://127.0.0.1:9099, a throwaway project "demo-rg"
//   await useFirebase(ctx, emu);           // a Playwright context: Google's CDN -> these SDK files,
//                                          // libs/account/config.js -> a test config, the emulator turned on
//   await emu.clear();                     // delete every test account
//   await emu.stop();
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SDK = path.join(HERE, 'node_modules', 'firebase');
const BIN = path.join(HERE, 'node_modules', '.bin', 'firebase');
export const PROJECT = 'demo-rg';
export const TEST_CONFIG = { apiKey: 'demo-key', authDomain: PROJECT + '.firebaseapp.com', projectId: PROJECT, appId: '1:1:web:1' };

const up = async (url) => { try { return (await fetch(url + '/')).ok; } catch (e) { return false; } };
const clear = (url) => fetch(`${url}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });

export async function startEmulator({ port = 9099 } = {}) {
  if (!fs.existsSync(BIN)) throw new Error('Run `npm install` in libs/account/test first');
  const url = `http://127.0.0.1:${port}`;
  if (await up(url)) return { url, clear: () => clear(url), stop: async () => {} };   // one is already running
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-auth-emu-'));
  fs.writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({
    emulators: { auth: { port, host: '127.0.0.1' }, ui: { enabled: false }, singleProjectMode: true }
  }));
  const proc = spawn(BIN, ['emulators:start', '--only', 'auth', '--project', PROJECT], {
    cwd: dir, env: { ...process.env, FIREBASE_CLI_DISABLE_UPDATE_CHECK: '1' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  let out = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });
  for (let i = 0; i < 120 && !(await up(url)); i++) {
    if (proc.exitCode != null) throw new Error('The Auth emulator stopped:\n' + out);
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!(await up(url))) { proc.kill('SIGKILL'); throw new Error('The Auth emulator did not start:\n' + out); }
  return {
    url,
    clear: () => clear(url),
    stop: () => new Promise((res) => {
      const t = setTimeout(() => proc.kill('SIGKILL'), 5000);
      proc.once('exit', () => { clearTimeout(t); fs.rmSync(dir, { recursive: true, force: true }); res(); });
      proc.kill('SIGINT');
    })
  };
}

// config: the test config by default, null for "accounts not set up yet", undefined to use the real config.js
export async function useFirebase(ctx, emu, { config = TEST_CONFIG } = {}) {
  const want = JSON.parse(fs.readFileSync(path.join(SDK, 'package.json'), 'utf8')).version;
  await ctx.route(/^https:\/\/www\.gstatic\.com\/firebasejs\/([^/]+)\/(firebase-[a-z-]+\.js)$/, (route) => {
    const [, version, name] = /firebasejs\/([^/]+)\/(firebase-[a-z-]+\.js)$/.exec(route.request().url());
    const file = path.join(SDK, name);
    if (version !== want) return route.fulfill({ status: 404, body: `the test has Firebase ${want}, the page asked for ${version} (update package.json here)` });
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'no ' + name });
    route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(file) });
  });
  if (config !== undefined) {
    await ctx.route(/\/libs\/account\/config\.js(\?.*)?$/, (r) =>
      r.fulfill({ status: 200, contentType: 'text/javascript', body: `window.RG_FIREBASE_CONFIG = ${JSON.stringify(config)};` }));
  }
  if (emu) await ctx.addInitScript((u) => { try { localStorage.setItem('rg-account:emulator', u); } catch (e) {} }, emu.url);
}
