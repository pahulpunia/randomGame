/* Wrong Floor: the shared basics. Maths helpers, seeded random numbers and noise, the three floors (all their
   numbers to tune are in FLOORS), the notes you find, settings and the save. Plain script, loaded first. */
'use strict';
const GAME_ID = 'wrong-floor';
// files the build embeds (sfx/*.mp3, models/*.glb: see <meta name="assets"> in index.html); unbuilt, the real path
const asset = p => (window.ASSETS && window.ASSETS[p]) || p;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const fmtTime = s => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };

// mulberry32: small, fast, good enough, and the same on every machine (tests repeat a floor from its seed)
function rng(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = n => Math.floor(r() * n);
  r.range = (a, b) => a + r() * (b - a);
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}
function hash2(x, z, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z, s = 0) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, z, s = 0, oct = 4) { let t = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { t += vnoise(x * f, z * f, s + i * 31) * amp; n += amp; amp *= 0.5; f *= 2.03; } return t / n; }

// ---- the floors. You start on Floor 0 and every exit leads one floor down; the lift on the last one goes up. ----
// cell: metres per grid cell, size: cells a side, height: ceiling. wallsKept: share of a maze's walls left standing.
// light: colour of the ceiling lights, amb: light where no lamp reaches, lit: share of cells with a lamp,
// reach: how far a lamp lights (m). darkZones: areas with no light at all (darkR: their radius in cells). fog: colour and density. tenant: how many, and how fast it chases (m/s; you
// sprint at 4.6 and walk at 2.4). sight: the furthest it can see you (m). grace: seconds before it starts hunting. calmDrain: calm lost a second anyway.
const FLOORS = [
  { n: 0, label: 'FLOOR 0', name: 'The Yellow Rooms', kind: 'rooms', cell: 2.4, size: 22, height: 2.7, fuses: 3,
    wallsKept: 0.4, halls: 5, doorways: 0.24, pillars: 0.16,
    light: [1.0, 0.92, 0.66], amb: 0.07, lit: 0.62, reach: 6.5, power: 1.0, dead: 0.06, flicker: 0.07,
    fog: [0.36, 0.31, 0.15], fogDen: 0.05, exposure: 1.15,
    tenants: 1, chase: 3.35, stalk: 1.3, sight: 26, grace: 24, calmDrain: 1 / 700, battery: 1 / 420,
    coolers: 4, banks: 1, boxes: 7, darkZones: 3, darkR: [2.2, 3.6], surface: 'carpet', notes: [0, 1, 2] },
  { n: -1, label: 'FLOOR −1', name: 'The Lower Car Park', kind: 'carpark', cell: 3.2, size: 15, height: 2.6, fuses: 4,
    wallsKept: 0.12, halls: 0, doorways: 0, pillars: 1,
    light: [0.74, 0.86, 1.0], amb: 0.018, lit: 0.26, reach: 7.5, power: 1.1, dead: 0.3, flicker: 0.14,
    fog: [0.015, 0.018, 0.022], fogDen: 0.085, exposure: 1.3,
    tenants: 1, chase: 3.45, stalk: 1.25, sight: 17, grace: 20, calmDrain: 1 / 520, battery: 1 / 300,
    coolers: 2, banks: 3, boxes: 3, cars: 0.42, puddles: true, darkZones: 2, darkR: [2.2, 3.2], surface: 'concrete', notes: [3, 4, 5] },
  { n: -2, label: 'FLOOR −2', name: 'The Pipeworks', kind: 'pipes', cell: 2.0, size: 21, height: 2.5, fuses: 0, valves: 4,
    wallsKept: 0.8, halls: 2, doorways: 0, pillars: 0,
    light: [1.0, 0.52, 0.26], amb: 0.025, lit: 0.34, reach: 5.0, power: 0.8, dead: 0.12, flicker: 0.22,
    fog: [0.04, 0.018, 0.01], fogDen: 0.09, exposure: 1.1,
    tenants: 2, chase: 3.45, stalk: 1.25, sight: 15, grace: 16, calmDrain: 1 / 480, battery: 1 / 320,
    coolers: 2, banks: 2, boxes: 4, steam: 7, darkZones: 2, darkR: [2.5, 3.5], surface: 'metal', notes: [6, 7, 8] },
];
// Floor −2 has valves instead of fuses (`valves`: how many): the lift there runs on water pressure. Each takes this many
// seconds of holding E on its wheel to open
const VALVE_TURN = 2.8;

// notes left by someone who came this way before you (each one is also a tip)
const NOTES = [
  'Day 2, I think. The carpet is always damp but there is no water anywhere. The lights never go off. I tried counting rooms and lost count somewhere past three hundred.',
  'There is a door marked EXIT with a fuse box beside it. The box is dead. I found one fuse on top of a cardboard box. Where are the others?',
  'Something tall walks these rooms. You can\'t hear it over the hum. But the hum stops when it\'s close. When the lights start to go, turn around and go the other way.',
  'Every car down here is unlocked and none of them has an engine. Crouch behind one and it walks right past.',
  'The splashing carries. It hears the puddles before it hears your feet. Walk round them.',
  'I keep my light off. It sees the light long before it sees me. The phone dies anyway.',
  'The steam is loud. Loud enough that it can\'t hear you. Move while the pipes are screaming. Turn the wheels while they scream too.',
  'There\'s a lift at the bottom, and it runs on the water in these pipes. Every valve down here has to be open before it moves. Somebody wrote UP on the doors in marker. Somebody else crossed it out.',
  'If you\'re reading this, I didn\'t make it to the lift. There are two of them down here. Don\'t stop moving.',
];

// ---- settings and the save (localStorage, wrapped: it can be missing or throw) ----
const store = {
  get(k, d) { try { const v = localStorage.getItem(GAME_ID + ':' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(GAME_ID + ':' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const IS_TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const SETTINGS = Object.assign({ sens: 1, volume: 0.8, quality: IS_TOUCH ? 0 : 1, reduceFlash: false, invertY: false, difficulty: 1 }, store.get('settings', {}));
const QUALITY = [{ name: 'Low', scale: 0.5 }, { name: 'Medium', scale: 0.75 }, { name: 'High', scale: 1 }];
// how hard: multiplies the Tenant's chase speed, how fast it notices you, how far it sees, the grace period, and how fast
// calm and battery run down. Applied as each floor starts (floorDef).
const DIFFICULTY = [
  { name: 'Easy', note: 'Slower, shorter-sighted, more forgiving. Your phone lasts longer.', chase: 0.88, stalk: 0.7, sight: 0.85, grace: 1.6, calm: 0.6, battery: 0.6 },
  { name: 'Normal', note: 'How it was meant to be.', chase: 1, stalk: 1, sight: 1, grace: 1, calm: 1, battery: 1 },
  { name: 'Nightmare', note: 'It is faster, sees further and notices sooner. The light dies quicker.', chase: 1.07, stalk: 1.35, sight: 1.15, grace: 0.6, calm: 1.5, battery: 1.35 },
];
function floorDef(i, diff = SETTINGS.difficulty) {
  const d = DIFFICULTY[diff] || DIFFICULTY[1], f = FLOORS[i];
  return Object.assign({}, f, { chase: f.chase * d.chase, stalk: f.stalk * d.stalk, sight: f.sight * d.sight, grace: f.grace * d.grace, calmDrain: f.calmDrain * d.calm, battery: f.battery * d.battery });
}
function saveSettings() { store.set('settings', SETTINGS); }
// The settings every game on the site shares (libs/settings: set on the home screen, synced to the player's account).
// Where the player has chosen one there, it wins over this game's own; changing one in this game's Settings changes it
// for every game (shareSetting). main.js listens for changes made elsewhere while the game is open.
const RG = typeof RGSettings === 'object' && RGSettings ? RGSettings : null;
const RG_QUALITY = ['low', 'medium', 'high'];
function fromShared(k) {
  if (!RG || !RG.isSet(k)) return false;
  const v = RG.get(k);
  if (k === 'quality') { const q = RG_QUALITY.indexOf(v); if (q >= 0) { SETTINGS.quality = q; SETTINGS.qualityChosen = true; } else { SETTINGS.quality = IS_TOUCH ? 0 : 1; SETTINGS.qualityChosen = false; } }
  else if (k === 'name') SETTINGS.name = String(v || '').trim().slice(0, 14);
  else SETTINGS[k] = v;
  return true;
}
for (const k of ['volume', 'muted', 'sens', 'invertY', 'reduceFlash', 'quality', 'name']) fromShared(k);
if (RG && !SETTINGS.name && RG.playerName()) SETTINGS.name = RG.playerName().slice(0, 14);   // (the signed-in account's name)
function shareSetting(k, v) { if (RG) try { RG.set(k, k === 'quality' ? RG_QUALITY[v] : v); } catch (e) { /* not for us */ } }
// progress: the floor to continue from, the run's time and catches so far, notes found, the best escape
// (t: when it was saved, to tell it from the online copy)
const SAVE = Object.assign({ floor: 0, runTime: 0, deaths: 0, started: false, notes: [], best: 0, escapes: 0, t: 0 }, store.get('save', {}));
function saveGame() { SAVE.t = Date.now(); store.set('save', SAVE); cloudSave(); }
// signed in (libs/account), the save is kept online too, at most every 30 s (and when the page is put away); at start
// main.js takes the online copy if it's newer than this browser's (cloudLoad)
const signedIn = () => typeof RGAccount !== 'undefined' && !!(RGAccount.configured && RGAccount.configured() && RGAccount.current());
let cloudAt = 0, cloudTimer = 0;
function cloudSave() {
  if (!signedIn()) return;
  clearTimeout(cloudTimer); cloudTimer = 0;
  const wait = cloudAt + 30000 - Date.now();
  if (wait > 0) { cloudTimer = setTimeout(cloudSave, wait); return; }
  cloudAt = Date.now();
  try { Promise.resolve(RGAccount.saves.save('Wrong Floor', SAVE)).catch(() => {}); } catch (e) { /* offline */ }
}
addEventListener('visibilitychange', () => { if (document.hidden && cloudTimer) { cloudAt = 0; cloudSave(); } });
