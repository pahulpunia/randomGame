/* The game's loop: starting, saving, days, dying and winning, one fixed 60 Hz step, drawing, and the test hooks. */
'use strict';
G.taken = [];
const Game = {
  start(sv) {
    Build.clear(); Mobs.clear(); for (const s of shots) scene.remove(s.m); shots.length = 0; const seed = sv ? sv.seed : 1 + Math.floor(Math.random() * 99999); if (seed !== G.seed || !worldGroup || G.used) buildWorld(seed); G.used = true;
    Object.assign(G, { time: 5.55, taken: [], parts: {}, fitted: {}, beacon: { lit: false, hp: 0 }, deaths: 0, stats: { kills: 0, gathered: 0 }, built: 0 }); Inv.items = {}; Inv.tools = {}; Object.assign(P, { hp: 100, food: 85, water: 80, warm: 100, stam: 100, air: 100, wet: 0, dead: false, sleeping: null, tool: 'hands', vx: 0, vz: 0, vy: 0, pitch: -0.04, swing: 0, cool: 0, focus: null });
    if (sv) { Object.assign(G, { time: sv.time, parts: sv.parts, fitted: sv.fitted, beacon: sv.beacon, deaths: sv.deaths, stats: sv.stats, built: 1 }); Inv.items = sv.items; Inv.tools = sv.tools; Object.assign(P, sv.p); for (const p of sv.pieces) Build.add(p); }
    G.day = Math.max(1, dayOf(G.time)); washUp(G.day, sv ? sv.taken : []); if (sv) G.taken = sv.taken.slice(); for (const w of G.wrecks) if (G.parts[w.part]) { w.taken = true; w.glow.visible = false; } if (!sv) this.toBeach(); equip(P.tool); UI.dirty = true; UI.open = false; $('menu').classList.remove('show'); UI.screen(null); G.sea = tideAt(G.time); G.state = 'play'; document.body.classList.add('play'); clearInput(); lock();
    if (!sv) { UI.toast('The sea is leaving. Take what you can before it comes back', true); this.save(); }
  },
  // stand on the beach on the side of the first wreck, looking out to sea
  toBeach() { const w = G.wrecks[0]; let a = w.a, r = 70; const clear = q => { const x = Math.cos(q), z = Math.sin(q); for (let d = 30; d < 66; d += 1.5) if (Math.abs(heightAt(x * d, z * d)) < 3 && Col.near(x * d, z * d).some(c => Math.hypot(c.x - x * d, c.z - z * d) < 2.6)) return false; return true; }; for (let i = 0; i < 30; i++) { const q = w.a + (i % 2 ? 1 : -1) * i * 0.03; if (clear(q)) { a = q; break; } } while (r > 20 && heightAt(Math.cos(a) * r, Math.sin(a) * r) < 1.5) r--; P.x = Math.cos(a) * r; P.z = Math.sin(a) * r; for (let i = 0; i < 6; i++) Col.push(P, PR + 0.4, heightAt(P.x, P.z), 1.7); P.y = heightAt(P.x, P.z); P.x0 = P.x; P.y0 = P.y; P.z0 = P.z; P.yaw = Math.atan2(-(w.x - P.x), -(w.z - P.z)); P.vy = 0; },
  save() { if (G.state !== 'play' || P.dead) return; store.set('save', { v: 1, seed: G.seed, time: G.time, parts: G.parts, fitted: G.fitted, beacon: G.beacon, deaths: G.deaths, stats: G.stats, items: Inv.items, tools: Inv.tools, taken: G.taken, p: { x: P.x, y: P.y, z: P.z, yaw: P.yaw, hp: P.hp, food: P.food, water: P.water, warm: P.warm, wet: P.wet, tool: P.tool }, pieces: Build.list.map(({ kind, x, y, z, ry, roof, hp, fuel, water, open }) => ({ kind, x, y, z, ry, roof, hp, fuel, water, open })) }); },
  pause() { if (G.state !== 'play' || P.dead) return; this.save(); G.state = 'paused'; clearInput(); UI.pause(); document.body.classList.remove('play'); unlock(); },
  resume() { G.state = 'play'; UI.screen(null); document.body.classList.add('play'); clearInput(); lock(); },
  toTitle() { G.state = 'title'; hand.visible = false; Build.stop(); UI.open = false; $('menu').classList.remove('show'); unlock(); UI.title(); },
  revive() { G.deaths++; for (const k in Inv.items) { Inv.items[k] = Math.floor(Inv.items[k] / 2); if (!Inv.items[k]) delete Inv.items[k]; } const h = hourOf(G.time); G.time += h < 6 ? 6 - h : 30 - h; this.newDay(); G.sea = tideAt(G.time); Mobs.clear(); Object.assign(P, { hp: 60, food: Math.max(45, P.food), water: Math.max(45, P.water), warm: 70, wet: 0, air: 100, dead: false, vx: 0, vz: 0 }); for (const p of Build.list) if (p.kind === 'campfire') p.fuel = 0; if (G.beacon.lit) { G.beacon = { lit: false, hp: 0 }; } this.toBeach(); G.state = 'play'; UI.screen(null); document.body.classList.add('play'); UI.dirty = true; clearInput(); lock(); UI.toast(`Day ${G.day}. You made it to the beach`, true); this.save(); },
  newDay() { const d = Math.max(1, dayOf(G.time)); if (d === G.day) return; G.day = d; G.taken = G.taken.filter(id => id < G.fixedNodes && !REPLANT[Nodes[id].kind]); washUp(d); UI.dirty = true; },
  win() { G.state = 'won'; hand.visible = false; G.wonT = 0; store.del('save'); const w = store.get('wins', null); if (!w || G.day < w.day) store.set('wins', { day: G.day }); Build.stop(); UI.open = false; $('menu').classList.remove('show'); document.body.classList.remove('play'); unlock(); Snd.play('horn', 2); G.time = Math.floor(G.time / 24) * 24 + 5.9; for (const c of Mobs.list) c.leave = true; UI.screen(''); G.winA = G.wrecks[0].a + 2.6; ship.visible = true; }
};
// the ship that comes for you
const ship = (() => { const g = new Geo(5); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) { const rib = shipRib(4.6, 5, 0.45), z0 = (i / 10 - 0.5) * 36, z1 = ((i + 1) / 10 - 0.5) * 36, a = rib(i / 10), b = rib((i + 1) / 10); for (let k = 0; k < 3; k++) { const q = [V(a[k][0] * s, a[k][1], z0), V(b[k][0] * s, b[k][1], z1), V(b[k + 1][0] * s, b[k + 1][1], z1), V(a[k + 1][0] * s, a[k + 1][1], z0)]; if (s > 0) q.reverse(); g.quad(...q, k < 2 ? '#c4533b' : '#f3ece0'); } g.quad(V(-a[3][0], 4.8, z0), V(-b[3][0], 4.8, z1), V(b[3][0], 4.8, z1), V(a[3][0], 4.8, z0), '#a97a48'); } g.box(6, 4, 9, 0, 7, -7, '#f3ece0').box(5, 2.4, 6, 0, 10.1, -7, '#f3ece0').box(5.1, 0.9, 6.1, 0, 10.3, -7, '#26474e').cyl([0, 11, -9.5], [0, 14.5, -10], 1, 0.9, 9, '#ff7a59').cyl([0, 5, 8], [0, 13, 8], 0.2, 0.12, 6, '#f3ece0'); const m = new THREE.Mesh(g.build(), MAT.flat); m.visible = false; scene.add(m); return m; })();

function step(dt) {
  G.clock += dt; const playing = G.state === 'play';
  if (playing && !UI.open || (playing && P.dead)) {
    const fast = P.sleeping ? 9 : 1; for (let i = 0; i < fast; i++) {
      const h0 = hourOf(G.time), sea0 = G.sea; G.time += dt / HOUR; const h1 = hourOf(G.time); G.sea = tideAt(G.time); U.uWet.value = G.sea < sea0 ? Math.max(G.sea, U.uWet.value - dt * 0.02) : Math.max(U.uWet.value, G.sea);
      const at = h => h0 < h && h1 >= h; if (at(15.6)) { UI.toast('The tide turns soon', true); Snd.play('horn', 0.7); } if (at(17)) { UI.toast(`The sea is coming back. Tonight it reaches ${peakOf(G.day).toFixed(1)} m`, true); Snd.play('horn'); } if (at(19.8)) UI.toast(G.day === 1 ? 'Something is moving in the water. Stay high, stay near fire' : G.day === 3 ? 'Something tall is out there tonight. Fire won\'t stop it' : 'They\'re coming', true);
      if (h1 < h0) { if (G.beacon.lit && G.time - (G.beacon.litAt || 0) > 5) { stepPlayer(dt); Game.win(); break; } Game.newDay(); P.sleeping = null; UI.toast(`Day ${G.day}. ${G.day <= 5 ? 'The sea goes out further today' : 'Still here'}`, true); Game.save(); }
      Build.step(dt); Mobs.step(dt); if (P.sleeping) { needs(dt); if (Mobs.list.some(c => c.kind !== 'crab' && Math.hypot(c.x - P.x, c.z - P.z) < 11)) { P.sleeping = null; UI.toast('Something woke you', true); Snd.play('growl'); } }
      if (P.dead) break;
    }
    stepPlayer(dt); placeCamera(dt); stepTool(dt); stepShots(dt); P.focus = P.dead ? null : focusOn(3.1); Build.update(); if ((G.saveT = (G.saveT || 0) + dt) > 12) { G.saveT = 0; Game.save(); }
  }
  if (G.state === 'won') { G.wonT += dt; G.sea = lerp(G.sea, 0.5, dt * 0.05); Mobs.step(dt); if (G.wonT > 8.5 && !G.wonShown) { G.wonShown = true; UI.won(); } } else { G.wonShown = false; ship.visible = false; }
  stepFalling(dt); FX.step(dt); for (const w of G.wrecks) if (!w.taken) { w.glow.rotation.y += dt * 1.5; w.glow.position.y = w.py + 1.25 + Math.sin(G.clock * 2) * 0.08; }
  Beacon.beams.rotation.y += dt * 0.5; Beacon.beams.visible = G.beacon.lit; Beacon.lamp.material.color.setHex(G.beacon.lit ? 0xfff0b8 : 0x39424a);
}
function render(dt = 1 / 60, k = 1) {
  let hour;
  if (G.state === 'title') { const t = G.clock * 0.42 + 6.3, loop = 6.3 + (t - 6.3) % 14.2; hour = loop; G.sea = tideAt(loop); U.uWet.value = 1; const a = (G.wrecks[0] ? G.wrecks[0].a : 0) + 0.35 + Math.sin(G.clock * 0.03) * 0.5; camera.position.set(Math.cos(a) * 118, 9 + Math.sin(G.clock * 0.08) * 2, Math.sin(a) * 118); camera.lookAt(0, 6, 0); camera.rotateY(camera.aspect > 1 ? 0.2 : 0); }
  else if (G.state === 'won') { hour = hourOf(G.time); const a = G.winA, s = 175 - Math.min(95, G.wonT * 9); ship.position.set(Math.cos(a) * s, G.sea - 1.6 + Math.sin(G.clock) * 0.25, Math.sin(a) * s); ship.rotation.set(Math.sin(G.clock * 0.7) * 0.02, Math.atan2(-Math.cos(a), -Math.sin(a)) + 0.35, Math.sin(G.clock * 0.9) * 0.03); camera.position.set(Beacon.x - Math.cos(a - 0.35) * 21, Beacon.y + 10, Beacon.z - Math.sin(a - 0.35) * 21); camera.lookAt(ship.position.x * 0.6, 8, ship.position.z * 0.6); }
  else { hour = hourOf(G.time); if (G.state === 'play') turn(); placeCamera(0, k); }
  const under = camera.position.y < G.sea - 0.02; updateSky(hour, G.state === 'title' ? { x: 0, y: 0, z: 0 } : camera.position, under); const big = G.state === 'title' || G.state === 'won' ? 90 : 48, sc = sun.shadow.camera; if (sc.right !== big) { sc.left = sc.bottom = -big; sc.right = sc.top = big; sc.updateProjectionMatrix(); }
  stepLights(); UI.hud(dt); renderer.render(scene, camera);
  const r = Math.hypot(camera.position.x, camera.position.z), [, fd] = Build.nearFire(P.x, P.z, P.y), near = clamp(1 - Math.abs(camera.position.y - G.sea) / 26, 0.15, 1), quiet = G.state === 'paused' ? 0.3 : 1; Snd.ambience((under ? 0.5 : 0.34 * near) * quiet, clamp(0.05 + r / 1500 + camera.position.y / 300, 0.03, 0.2) * quiet, fd < 9 ? 0.16 * (1 - fd / 9) * quiet : 0, G.state === 'play' && skyNow.night > 0.5 ? 0.05 : 0, under);
}

// ---- loop: fixed 60 Hz steps, drawn once per frame; the picture gets a little softer if the computer can't keep up ----
let last = performance.now(), acc = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const el = (now - last) / 1000; last = now; acc = Math.min(acc + el, 0.1); while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } render(Math.min(el, 0.05), clamp(acc * 60, 0, 1));
  if (el < 0.2 && ++frames > 60) { slow = slow * 0.97 + el * 0.03; if (frames % 90 === 0) { if (slow > 0.024 && pixelScale > 0.55) { pixelScale *= 0.85; resize(); } } }
}
buildWorld(store.get('save', { seed: 1 + Math.floor(Math.random() * 99999) }).seed); washUp(1); UI.title(); equip('hands');
requestAnimationFrame(frame);

// ---- for tests and the console: game.state(), game.start(seed), game.run(seconds), game.time(hours), game.give({ wood: 9 }) ----
window.game = {
  state: () => ({ state: G.state, day: G.day, hour: hourOf(G.time), sea: G.sea, x: P.x, y: P.y, z: P.z, hp: P.hp, food: P.food, water: P.water, warm: P.warm, tool: P.tool, swim: P.swim, items: Object.assign({}, Inv.items), tools: Object.keys(Inv.tools), mobs: Mobs.list.map(c => c.kind), pieces: Build.list.map(p => p.kind), parts: Object.keys(G.parts), fitted: Object.keys(G.fitted), beacon: Object.assign({}, G.beacon), deaths: G.deaths, info: { calls: renderer.info.render.calls, tris: renderer.info.render.triangles } }),
  manual(on = true) { G.manual = on; last = performance.now(); }, draw(dt) { render(dt); }, run(s, draw = true) { G.manual = true; for (let i = 0; i < Math.round(s * 60); i++) step(1 / 60); if (draw) render(); return this.state(); },
  start(seed) { G.manual = true; Game.start(null); if (seed && seed !== G.seed) { buildWorld(seed); washUp(1); Game.toBeach(); } render(); return this.state(); }, time(t) { G.time = t; Game.newDay(); G.sea = tideAt(t); U.uWet.value = Math.max(G.sea, 0.8); return this.state(); }, give(o) { for (const k in o) if (TOOLS[k]) Inv.tools[k] = true; else Inv.add(k, o[k], true); UI.dirty = true; },
  go(x, z, yaw, pitch = 0) { P.x = x; P.z = z; P.y = Col.ground(x, z, heightAt(x, z) + 0.3); P.vx = P.vz = P.vy = 0; P.ground = true; if (yaw !== undefined) P.yaw = yaw; P.pitch = pitch; }, face(x, y, z) { P.yaw = Math.atan2(-(x - P.x), -(z - P.z)); P.pitch = Math.atan2(y - (P.y + EYE), Math.hypot(x - P.x, z - P.z)); }, key(c, on = true) { keys[c] = on; }, G, P, Inv, Build, Mobs, Nodes, Col, Beacon, Game, UI, heightAt, use, attack, equip, snack
};
