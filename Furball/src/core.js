/* Furball, core: maths, random numbers, the save and the settings. Loaded first; all the files share one scope.
   Units everywhere: metres, seconds, radians. A plane's own axes: x right, y up, z back (so it flies towards -z). */
'use strict';
const ID = 'furball';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
const TAU = Math.PI * 2, DEG = Math.PI / 180, G0 = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };          // smooth 0..1 as v goes a..b
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));                                       // glide a towards b, the same at any frame rate
const wrapPi = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const pick = (list, r = Math.random) => list[Math.floor(r() * list.length)];
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const asset = p => (typeof window !== 'undefined' && window.ASSETS && window.ASSETS[p]) || p;
/* Flying by hand, people stay in their seats on the way down (Game.down). Such a wreck turns more slowly, so that you see where you are going, and holds together
   longer. The numbers for it come from its place in the room, so that pilot and gunner tumble the same way. Nothing for everybody else */
const ridden = (p, w) => w.real && p.human && !p.K.ground ? rng((p.slot || 0) * 131 + (p.sortie || 0) * 17 + p.deaths * 7 + 5) : null;
// a file that was packed with gzip (maps and models)
async function unpacked(url) { const b = await fetched(url), m = new Uint8Array(b, 0, 2); return m[0] === 31 && m[1] === 139 ? new Response(new Response(b).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }
// a file from the site: asks whether the browser's own copy is still the newest one (an old model in a new page does not work), and tries again when the line drops
async function fetched(url) { for (let i = 0; ; i++) try { const r = await fetch(url, url.startsWith('data:') ? {} : { cache: i ? 'reload' : 'no-cache' }); if (!r.ok) throw new Error(url.slice(0, 80) + ' ' + r.status); return await r.arrayBuffer(); } catch (e) { if (i > 2) throw e; await new Promise(f => setTimeout(f, 500 * (i + 1))); } }

// ---- the save (this browser) and the settings every game on the site shares (libs/settings) ----
const store = {
  get(k, d) { try { const v = localStorage.getItem(ID + ':' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  put(k, v) { try { localStorage.setItem(ID + ':' + k, JSON.stringify(v)); } catch (e) { /* private window */ } },
  set(k, v) { this.put(k, v); if (typeof Cloud !== 'undefined') Cloud.touch(k); }
};
const RG = typeof window !== 'undefined' && window.RGSettings || null;
const settings = Object.assign({
  volume: 0.8, music: 0.55, voice: 0.9, muted: false, sens: 1, invertY: false, stickUp: false, quality: 'auto', engine: 'auto', reduceFlash: false,
  units: 'us', assist: true, autoPull: true, shakes: true, name: ''
}, store.get('settings', {}));
if (RG) for (const k of ['volume', 'muted', 'sens', 'invertY', 'quality', 'reduceFlash']) if (RG.isSet(k)) settings[k] = RG.get(k);
function setSetting(k, v) {
  settings[k] = v; store.set('settings', settings);
  if (RG && ['volume', 'muted', 'sens', 'invertY', 'quality', 'reduceFlash', 'name'].includes(k)) RG.set(k, k === 'quality' && v === 'ultra' ? 'high' : v);
}
const pilotName = () => settings.name || (RG && RG.playerName && RG.playerName()) || 'You';

// ---- the air ----
const RHO0 = 1.225, SOUND = 335;
const airAt = h => Math.exp(-Math.max(0, h) / 11500);      // how thick the air is, 1 at sea level (a little kinder than the real thing up high)
