/* {{TITLE_TEXT}}: a first-person 3D starter on three.js (libs/three, the global build: window.THREE).
   Find the three keys in a dark maze, then the exit. A new maze every round (seeded, so tests can repeat one).

   Controls: computer: click to play (the mouse turns), WASD or arrows to walk, Shift to run, Q/E also turn.
             phone: drag on the left half to walk (a stick appears), drag on the right half to look.
   Pieces to reuse: the maze (makeMaze), walls as one InstancedMesh, circle-against-grid collision (move), the
   flashlight that follows the camera, the touch stick, a fixed-step loop (step) and the test hooks at the end. */
'use strict';
const ID = {{ID_JS}}, N = 11, TILE = 1.6, WALL_H = 2.6, EYE = 1.6, R = 0.3;   // maze cells a side, metres a tile, player radius

// ---- renderer, scene, camera ----
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // bright spots roll off instead of burning out to white
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
scene.fog = new THREE.FogExp2(0x05060a, 0.11);
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 80);
camera.rotation.order = 'YXZ';
scene.add(camera, new THREE.HemisphereLight(0x8a9bb8, 0x20160f, 0.7));
// the flashlight: a spotlight carried by the camera, aimed a little ahead
const torch = new THREE.SpotLight(0xfff1d6, 9, 18, 0.5, 0.5, 1.4);
torch.position.set(0.15, -0.15, 0); torch.target.position.set(0, -0.1, -1);
camera.add(torch, torch.target);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---- the maze: recursive backtracker on an N x N grid of cells; walls are the tiles between them ----
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const G = 2 * N + 1;                                   // tile grid: odd tiles are cells, even ones walls
let grid = new Uint8Array(G * G), level = null;
function makeMaze(seed) {
  const rand = rng(seed); grid = new Uint8Array(G * G).fill(1);
  const open = (x, z) => { grid[z * G + x] = 0; };
  const stack = [[0, 0]], seen = new Set(['0,0']); open(1, 1);
  while (stack.length) {
    const [cx, cz] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [cx + dx, cz + dz, dx, dz]).filter(([x, z]) => x >= 0 && z >= 0 && x < N && z < N && !seen.has(x + ',' + z));
    if (!next.length) { stack.pop(); continue; }
    const [x, z, dx, dz] = next[Math.floor(rand() * next.length)];
    open(2 * cx + 1 + dx, 2 * cz + 1 + dz); open(2 * x + 1, 2 * z + 1); seen.add(x + ',' + z); stack.push([x, z]);
  }
  for (let i = 0; i < N; i++) { const x = 1 + Math.floor(rand() * (G - 2)), z = 1 + Math.floor(rand() * (G - 2)); if (x % 2 !== z % 2) open(x, z); }   // a few loops
  // keys in three far-apart dead-ish corners, the exit in the far corner
  const cells = []; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (x + z > 3) cells.push([x, z]);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const keys = []; for (const c of cells) { if (keys.length === 3) break; if (keys.every(k => Math.abs(k[0] - c[0]) + Math.abs(k[1] - c[1]) > 3) && !(c[0] === N - 1 && c[1] === N - 1)) keys.push(c); }
  return { seed, keys: keys.map(c => ({ ...tileCenter(2 * c[0] + 1, 2 * c[1] + 1), got: false })), exit: tileCenter(G - 2, G - 2) };
}
// every tile (a cell or a wall between cells) is TILE metres square
function tileCenter(tx, tz) { return { x: (tx + 0.5) * TILE, z: (tz + 0.5) * TILE }; }
const solid = (x, z) => { const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE); return tx < 0 || tz < 0 || tx >= G || tz >= G || grid[tz * G + tx] === 1; };

// ---- building the level's meshes ----
// textures drawn in code (no image files): grimy blocks for the walls, worn tiles for the floor
function texture(draw, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(7);
  draw(x, r); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.12})`; x.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const wallTex = texture((x, r) => { x.fillStyle = '#7b766a'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#5d594f';
  for (let row = 0; row < 8; row++) { x.fillRect(0, row * 32, 256, 2); for (let k = 0; k < 4; k++) x.fillRect(((row % 2) * 32 + k * 64) % 256, row * 32, 2, 32); } }, [1, 2]);
const floorTex = texture((x, r) => { x.fillStyle = '#3a372f'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#2a2822'; for (let k = 0; k <= 4; k++) { x.fillRect(k * 64 - 1, 0, 2, 256); x.fillRect(0, k * 64 - 1, 256, 2); } }, [G * TILE / 2, G * TILE / 2]);
const wallGeo = new THREE.BoxGeometry(TILE, WALL_H, TILE), wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92 });
const keyGeo = new THREE.OctahedronGeometry(0.18), keyMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb020, emissiveIntensity: 1.6 });
let world = null;
function build(seed) {
  if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
  level = makeMaze(seed); world = new THREE.Group();
  const n = grid.reduce((s, v) => s + v, 0), walls = new THREE.InstancedMesh(wallGeo, wallMat, n), m = new THREE.Matrix4();
  let i = 0; for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) if (grid[z * G + x]) { m.makeTranslation((x + 0.5) * TILE, WALL_H / 2, (z + 0.5) * TILE); walls.setMatrixAt(i++, m); }
  const size = G * TILE, floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(size / 2, 0, size / 2);
  const ceil = floor.clone(); ceil.rotation.x = Math.PI / 2; ceil.position.y = WALL_H; ceil.material = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 1 });
  world.add(walls, floor, ceil);
  for (const k of level.keys) { k.mesh = new THREE.Mesh(keyGeo, keyMat); k.mesh.position.set(k.x, 1.1, k.z); k.light = new THREE.PointLight(0xffc24a, 2.5, 4, 2); k.light.position.copy(k.mesh.position); world.add(k.mesh, k.light); }
  level.door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.12), new THREE.MeshStandardMaterial({ color: 0x5a1c1c, emissive: 0x4a0c0c, emissiveIntensity: 1 }));
  level.door.position.set(level.exit.x, 1.05, level.exit.z + TILE / 2 - 0.07); world.add(level.door);
  scene.add(world);
}

// ---- input: keyboard + mouse (pointer lock), touch stick on the left, look on the right ----
const keys = {}, look = { dx: 0, dy: 0 }, stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, lookTouch = { id: null, x: 0, y: 0 };
addEventListener('keydown', e => { keys[e.code] = true; if (state === 'title' && (e.code === 'Enter' || e.code === 'Space')) start(); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { look.dx += e.movementX; look.dy += e.movementY; } });
canvas.addEventListener('click', () => { if (state === 'play' && canvas.requestPointerLock) try { canvas.requestPointerLock(); } catch (e) {} });
const pad = document.getElementById('pad'), knob = document.getElementById('stick');
addEventListener('touchstart', e => { for (const t of e.changedTouches) { if (state !== 'play') return; if (t.clientX < innerWidth / 2 && stick.id === null) { Object.assign(stick, { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 }); pad.style.left = t.clientX + 'px'; pad.style.top = t.clientY + 'px'; pad.classList.add('on'); } else if (lookTouch.id === null) Object.assign(lookTouch, { id: t.identifier, x: t.clientX, y: t.clientY }); } }, { passive: true });
addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { const dx = t.clientX - stick.x0, dy = t.clientY - stick.y0, l = Math.min(1, Math.hypot(dx, dy) / 50) / (Math.hypot(dx, dy) || 1); stick.x = dx * l; stick.y = dy * l; knob.style.transform = `translate(${stick.x * 32}px,${stick.y * 32}px)`; } else if (t.identifier === lookTouch.id) { look.dx += (t.clientX - lookTouch.x) * 2.2; look.dy += (t.clientY - lookTouch.y) * 2.2; lookTouch.x = t.clientX; lookTouch.y = t.clientY; } } }, { passive: true });
const touchEnd = e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; pad.classList.remove('on'); knob.style.transform = ''; } if (t.identifier === lookTouch.id) lookTouch.id = null; } };
addEventListener('touchend', touchEnd); addEventListener('touchcancel', touchEnd);

// ---- the player ----
const P = { x: 1.5 * TILE, z: 1.5 * TILE, yaw: Math.PI, pitch: 0, t: 0 };
let state = 'title', best = +(localStorage.getItem(ID + ':best') || 0), seed = 1;
// circle against the wall tiles, one axis at a time so you slide along walls
function move(dx, dz) {
  const fits = (x, z) => !(solid(x - R, z - R) || solid(x + R, z - R) || solid(x - R, z + R) || solid(x + R, z + R));
  if (fits(P.x + dx, P.z)) P.x += dx;
  if (fits(P.x, P.z + dz)) P.z += dz;
}
function step(dt) {
  if (state !== 'play') return;
  P.t += dt;
  P.yaw -= look.dx * 0.0025; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - look.dy * 0.0025)); look.dx = look.dy = 0;
  if (keys.KeyQ) P.yaw += 2.2 * dt; if (keys.KeyE) P.yaw -= 2.2 * dt;
  if (keys.ArrowLeft && document.pointerLockElement !== canvas) P.yaw += 2.2 * dt; if (keys.ArrowRight && document.pointerLockElement !== canvas) P.yaw -= 2.2 * dt;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x;
  if (document.pointerLockElement === canvas) s += (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
  const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
  const speed = keys.ShiftLeft || keys.ShiftRight ? 4.2 : 2.6, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  move((-sy * f + cy * s) * speed * dt, (-cy * f - sy * s) * speed * dt);
  for (const k of level.keys) if (!k.got && Math.hypot(k.x - P.x, k.z - P.z) < 0.6) { k.got = true; k.mesh.visible = false; k.light.visible = false; if (level.keys.every(q => q.got)) { level.door.material.color.set(0x1f6b3a); level.door.material.emissive.set(0x0f5a26); } }
  if (level.keys.every(k => k.got) && Math.hypot(level.exit.x - P.x, level.exit.z - P.z) < 0.7) win();
  for (const k of level.keys) if (!k.got) k.mesh.rotation.y += dt * 2;
}
function render() {
  camera.position.set(P.x, EYE + Math.sin(P.t * 9) * 0.02 * (state === 'play' ? 1 : 0), P.z);
  camera.rotation.set(P.pitch, P.yaw, 0);
  renderer.render(scene, camera);
  hud();
}

// ---- screens and HUD ----
const $ = id => document.getElementById(id);
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function hud() {
  if (!level) return;
  $('keys').innerHTML = Icons.svg('key', { filled: true }) + ` ${level.keys.filter(k => k.got).length}/3`;
  $('time').innerHTML = Icons.svg('clock') + ' ' + fmt(P.t);
}
function overlay(show, msg) { $('overlay').classList.toggle('show', show); if (msg !== undefined) $('msg').innerHTML = msg; }
function start(s) {
  seed = s || (Date.now() % 100000) + 1; build(seed);
  // face whichever way the first corridor goes (east: yaw -90 degrees, south: 180)
  Object.assign(P, { x: 1.5 * TILE, z: 1.5 * TILE, yaw: grid[1 * G + 2] === 0 ? -Math.PI / 2 : Math.PI, pitch: 0, t: 0 });
  state = 'play'; overlay(false);
  if (!matchMedia('(pointer: coarse)').matches && canvas.requestPointerLock) try { canvas.requestPointerLock(); } catch (e) {}
}
function win() {
  state = 'won'; if (document.exitPointerLock) try { document.exitPointerLock(); } catch (e) {}
  const t = P.t, record = !best || t < best; if (record) { best = t; try { localStorage.setItem(ID + ':best', String(t)); } catch (e) {} }
  overlay(true, `${Icons.svg('trophy', { filled: true })} Out in ${fmt(t)}${record ? ' (best!)' : ` (best ${fmt(best)})`}`);
  $('start').innerHTML = Icons.svg('player-play', { filled: true }) + ' Play again';
}
$('start').addEventListener('click', () => start());
$('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Left thumb walks, right thumb looks. Find 3 keys, then the exit.' : 'Mouse to look, WASD to walk, Shift to run. Find 3 keys, then the exit.';
Icons.hydrate();
build(seed); render();

// ---- loop: fixed 60 Hz steps, drawn once per frame ----
let last = performance.now(), acc = 0, manual = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!manual) { acc = Math.min(acc + (now - last) / 1000, 0.25); last = now; while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } }
  render();
}
requestAnimationFrame(frame);

// ---- for tests and the console: game.state(), game.start(seed), game.step(seconds), game.teleport(x, z) ----
window.game = {
  state: () => ({ state, x: P.x, z: P.z, yaw: P.yaw, keys: level.keys.filter(k => k.got).length, time: P.t, best, seed }),
  start: (s) => start(s), level: () => level, solid,
  step(seconds) { manual = true; for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60); render(); return this.state(); },
  teleport(x, z) { P.x = x; P.z = z; step(1 / 60); render(); return this.state(); },
  press(code, down = true) { keys[code] = down; }
};
