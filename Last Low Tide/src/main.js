/* The game's loop: starting, saving, days and nights, the lighthouse's three nights, dying and winning, one fixed 60 Hz
   step, drawing, and the test hooks. */
'use strict';
const blankBeacon = () => ({ lit: false, hp: 0, oil: 0, nights: 0, dark: 0, broken: false });
const Game = {
  // a new island (seed: only for tests)
  fresh(seed, keep) {
    this.wipe(); buildWorld(seed || 1 + Math.floor(Math.random() * 99999)); Object.assign(G, { time: 5.55, day: 1, taken: {}, parts: {}, fitted: {}, plans: {}, beacon: blankBeacon(), deaths: 0, stats: { kills: 0, gathered: 0 }, built: 0, endless: false, bossDown: false, chart: false, fire: false }); this.setBundle(null);
    Inv.items = {}; Inv.tools = {}; Inv.gear = {}; Object.assign(P, { hp: 100, food: 85, water: 80, warm: 100, stam: 100, air: 100, wet: 0, vx: 0, vz: 0, vy: 0, pitch: -0.02, heal: 0, fed: 0, tool: 'hands' }); const k = KEEPSAKES[keep]; if (k) { for (const i in k.give || {}) Inv.items[i] = k.give[i]; if (k.tool) Inv.tools[k.tool] = TOOLS[k.tool].wear; if (k.gear) Inv.gear[k.gear] = true; if (k.chart) G.chart = true; }
    washUp(1, {}); Mobs.dawn(1); this.toBeach(); Rig.rebuild(); G.sea = tideAt(G.time); Weather.jump();
  },
  load(sv) {
    this.wipe(); buildWorld(sv.seed); for (const k of ['time', 'diff', 'taken', 'parts', 'fitted', 'plans', 'beacon', 'deaths', 'stats', 'endless', 'bossDown', 'chart']) G[k] = sv[k]; G.built = 1; G.day = Math.max(1, dayOf(G.time)); Inv.items = sv.items; Inv.tools = sv.tools; Inv.gear = sv.gear; Object.assign(P, { stam: 100, air: 100, vx: 0, vz: 0, vy: 0, pitch: -0.02 }, sv.p); for (const p of sv.pieces) Build.add(p);
    washUp(G.day, G.taken); for (const w of G.sites) if (G.parts[w.part]) { w.taken = true; w.glow.visible = false; } this.setBundle(sv.bundle); Mobs.dawn(G.day); Rig.rebuild(); G.sea = tideAt(G.time); Weather.jump();
  },
  wipe() { Build.clear(); Mobs.clear(); Shots.clear(); FX.clear(); G.fixedCounts = null; Object.assign(P, { dead: false, sleeping: null, held: null, torch: false, swing: 0, cool: 0, draw: 0, focus: null, inv: 0, shake: 0 }); UI.shut(); UI.foeT = 0; $('foe').style.opacity = 0; },
  enter() { P.x0 = P.x; P.y0 = P.y; P.z0 = P.z; equip(P.tool); UI.dirty = true; UI.shut(); UI.screen(null); G.state = 'play'; document.body.classList.add('play'); clearInput(); lock(); this.save(); },
  // from the setup screen: the island, the opening, then the first morning
  begin() { const s = UI.setup; G.diff = s.diff; this.fresh(null, s.keep); Intro.play(() => { G.time = 6.1; G.sea = tideAt(G.time); this.toBeach(); this.enter(); }); },
  start(sv) { if (sv) this.load(sv); else this.fresh(); this.enter(); },
  // stand on the beach on the side of the first wreck, looking out to sea
  toBeach() { const w = G.sites[0]; let a = w.a, r = 70; const clear = q => { const x = Math.cos(q), z = Math.sin(q); for (let d = 30; d < 66; d += 1.5) if (Math.abs(heightAt(x * d, z * d)) < 3 && Col.near(x * d, z * d).some(c => Math.hypot(c.x - x * d, c.z - z * d) < 2.6)) return false; return true; }; for (let i = 0; i < 30; i++) { const q = w.a + (i % 2 ? 1 : -1) * i * 0.03; if (clear(q)) { a = q; break; } } while (r > 20 && heightAt(Math.cos(a) * r, Math.sin(a) * r) < 1.5) r--; P.x = Math.cos(a) * r; P.z = Math.sin(a) * r; for (let i = 0; i < 6; i++) Col.push(P, PR + 0.4, heightAt(P.x, P.z), 1.7); P.y = heightAt(P.x, P.z); P.x0 = P.x; P.y0 = P.y; P.z0 = P.z; P.yaw = Math.atan2(-(w.x - P.x), -(w.z - P.z)); P.pitch = -0.02; P.vy = 0; P.ground = true; P.swim = false; },
  save() { if (G.state !== 'play' || P.dead) return; const s = { v: 2 }; for (const k of ['seed', 'time', 'diff', 'taken', 'parts', 'fitted', 'plans', 'beacon', 'deaths', 'stats', 'bundle', 'endless', 'bossDown', 'chart']) s[k] = G[k]; store.set('save', Object.assign(s, { items: Inv.items, tools: Inv.tools, gear: Inv.gear, p: { x: P.x, y: P.y, z: P.z, yaw: P.yaw, hp: P.hp, food: P.food, water: P.water, warm: P.warm, wet: P.wet, heal: P.heal, fed: P.fed, tool: P.tool }, bundle: G.bundle && { x: G.bundle.x, y: G.bundle.y, z: G.bundle.z, day: G.bundle.day, items: G.bundle.items }, pieces: Build.list.map(({ kind, x, y, z, ry, roof, hp, fuel, water, open, items, ammo, grown, soak, catch: got }) => ({ kind, x, y, z, ry, roof, hp, fuel, water, open, items, ammo, grown, soak, catch: got })) })); },
  pause() { if (G.state !== 'play' || P.dead) return; this.save(); G.state = 'paused'; clearInput(); UI.pause(); document.body.classList.remove('play'); unlock(); },
  resume() { G.state = 'play'; UI.screen(null); document.body.classList.add('play'); clearInput(); lock(); },
  toTitle() { G.state = 'title'; Build.stop(); UI.shut(); unlock(); Weather.clear(); showBeam(false); UI.title(); },
  // what you dropped when you died, in a sack
  setBundle(b) { if (G.bundle && G.bundle.mesh) { scene.remove(G.bundle.mesh); G.bundle.mesh.children[0].geometry.dispose(); } G.bundle = null; if (!b || !Object.keys(b.items).length) return; G.bundle = b; const m = b.mesh = new THREE.Group(), q = new THREE.Mesh(new Geo(14).blob(0, 0.26, 0, 0.36, 0.3, 0.32, '#c9b68c', 0.12, 1).path([[0, 0.48, 0, 0.14], [0, 0.56, 0, 0.06], [0, 0.66, 0, 0.12]], 7, '#b9a578').wrap(0.55, 0.57, 0.075, 0.03, 1, '#a8432f').build(), MAT.flat); q.castShadow = true; const s = glowSprite(0xffd36b, 1.6); s.position.y = 0.4; m.add(q, s); m.position.set(b.x, b.y, b.z); scene.add(m); Object.defineProperty(b, 'mesh', { enumerable: false, value: m, configurable: true }); },
  revive() {
    G.deaths++; const keep = DIFF().keep, drop = {}; for (const k in Inv.items) { const left = Math.floor(Inv.items[k] * keep), out = Inv.items[k] - left; if (out) drop[k] = out; Inv.items[k] = left; if (!left) delete Inv.items[k]; } for (const t in Inv.tools) { Inv.tools[t] -= (TOOLS[t].wear || TOOLS[t].burn) * 0.3; if (Inv.tools[t] <= 0) delete Inv.tools[t]; }
    const bx = P.x, bz = P.z, by = heightAt(P.x, P.z), h = hourOf(G.time); G.time += h < 6 ? 6 - h : 30 - h; Mobs.clear(); Shots.clear(); this.newDay(); this.setBundle({ x: bx, y: by, z: bz, day: G.day, items: drop }); G.sea = tideAt(G.time); Weather.jump(); Object.assign(P, { hp: 55, food: Math.max(40, P.food), water: Math.max(40, P.water), warm: 65, wet: 0, air: 100, heal: 0, dead: false, vx: 0, vz: 0, held: null, torch: false }); for (const p of Build.list) if (p.kind === 'campfire') p.fuel = 0; if (G.beacon.lit) { G.beacon.lit = false; G.beacon.hp = Math.max(120, G.beacon.hp); }
    this.toBeach(); if (!Inv.has(P.tool)) P.tool = 'hands'; this.enter(); UI.toast(`Day ${G.day}. You made it to the beach`, true);
  },
  newDay() {
    const d = Math.max(1, dayOf(G.time)); if (d === G.day) return; G.day = d; for (const id in G.taken) if (id >= G.fixedNodes || (Nodes[id] && BACK[Nodes[id].kind] && d - G.taken[id] >= BACK[Nodes[id].kind])) delete G.taken[id]; const dead = Object.assign({}, G.taken); washUp(d, dead); Build.dawn(); Mobs.dawn(d); UI.dirty = true;
    if (d >= 2) Feats.done('night'); if (kingTide(d - 1)) Feats.done('king'); if (!G.fire && d > 1) Feats.done('cold'); if (d >= 20) Feats.done('twenty'); if (G.endless) store.set('nights', Math.max(store.get('nights', 0), d - 1));
  },
  // the morning after: did the light burn all night?
  dawn() {
    const b = G.beacon, held = b.lit && b.dark < 1.5; if (held) b.nights++; if (held && b.nights >= LIGHT_NIGHTS && !G.endless) return this.win(); this.newDay(); P.sleeping = null; const w = G.sites.find(q => !q.taken && dryDay(q) === G.day), left = LIGHT_NIGHTS - b.nights; UI.toast(`Day ${G.day}. ` + (held && !G.endless ? `The light held. ${left} more night${left > 1 ? 's' : ''}` : w ? `${cap(w.where)} is above water today` : G.day <= 10 ? 'The sea goes out further today' : 'Still here'), true); this.save();
  },
  win() { G.state = 'won'; G.wonT = 0; store.del('save'); Feats.done('rescue'); if (G.diff === 'grim') Feats.done('grim'); const w = store.get('wins2', null); if (!w || G.day < w.day) store.set('wins2', { day: G.day, diff: G.diff }); Build.stop(); UI.shut(); document.body.classList.remove('play'); unlock(); Snd.play('horn', 2); Snd.pad([146.8, 220, 293.7, 370, 440], 13, 0.16); G.time = Math.floor(G.time / 24) * 24 + 5.9; Weather.clear(); for (const c of Mobs.list) c.leave = true; UI.screen(''); G.winA = G.sites[0].a + 2.6; ship.visible = true; },
  // no rescue any more: how long can you last?
  stay() { G.endless = true; ship.visible = false; G.beacon.nights = 0; this.newDay(); P.x = Beacon.x + 4.5; P.z = Beacon.z + 4.5; P.y = Col.ground(P.x, P.z, heightAt(P.x, P.z) + 0.3); P.hp = Math.max(60, P.hp); this.enter(); UI.toast('The ship sails without you', true); }
};
// the ship that comes for you
const ship = (() => { const m = new THREE.Mesh(boatGeo(36, 14, shipRib(4.6, 5, 0.45), ['#c4533b', '#c4533b', '#f3ece0'], 4.3, '#a97a48', g => { g.box(6, 4, 9, 0, 6.6, -7, '#f3ece0').box(5, 2.4, 6, 0, 9.8, -7, '#f3ece0').box(5.1, 0.9, 6.1, 0, 10.1, -7, '#26474e').cyl([0, 11, -9.5], [0, 14.5, -10], 1, 0.9, 9, '#ff7a59').cyl([0, 4.3, 8], [0, 13, 8], 0.2, 0.12, 6, '#f3ece0').cyl([0, 9, 8], [0, 6, 13.5], 0.05, 0.05, 4, '#55636a'); for (const s of [-1, 1]) g.path([[s * 3.4, 5.3, 0, 0.5], [s * 3.4, 5.3, 3.4, 0.55]], 7, '#e9b44c'); }), MAT.flat); m.visible = false; scene.add(m); return m; })();

function step(dt) {
  G.clock += dt; const playing = G.state === 'play'; if (playing) skyNow.night = nightAt(hourOf(G.time)); if (G.state === 'intro') { Intro.step(dt); FX.step(dt); return; }
  if (playing && !UI.open || (playing && P.dead)) {
    const fast = P.sleeping ? 9 : 1, b = G.beacon; for (let i = 0; i < fast; i++) {
      const h0 = hourOf(G.time), sea0 = G.sea; G.time += dt / HOUR; const h1 = hourOf(G.time), d = G.day; G.sea = tideAt(G.time); U.uWet.value = G.sea < sea0 ? Math.max(G.sea, U.uWet.value - dt * 0.02) : Math.max(U.uWet.value, G.sea); Weather.step(dt);
      const at = h => h0 < h && h1 >= h; if (at(15.6)) { UI.toast('The tide turns soon', true); Snd.play('horn', 0.7); } if (at(17)) { UI.toast(kingTide(d) ? `King tide tonight: ${peakOf(d).toFixed(1)} m, and a storm with it` : `The sea is coming back. Tonight it reaches ${peakOf(d).toFixed(1)} m`, true); Snd.play('horn'); } if (at(19.8)) { G.fire = false; UI.toast({ 1: 'Something is moving in the water', 2: 'More of them tonight, and some are quick', 3: 'Something tall is out there. Fire won\'t stop it', 4: 'Lights are drifting in over the water' }[d] || 'They\'re coming', true); }
      if (at(20)) b.dark = 0; if (h1 > 19.6 && b.lit) { b.oil -= dt / HOUR / 3; if (b.oil <= 0) { b.oil = 0; b.lit = false; Snd.play('horn'); UI.toast('The lamp has run dry! It needs oil', true); } } if (h1 > 20 && !b.lit) b.dark += dt / HOUR; if (!G.fire && h1 > 20 && Build.list.some(p => Build.lit(p))) G.fire = true;
      if (at(20.5) && G.bundle && d >= G.bundle.day && peakOf(d) > G.bundle.y) { Game.setBundle(null); UI.toast('The tide has taken what you dropped'); } if (at(21.8) && !G.bossDown && (G.endless ? d % 8 === 0 : b.lit && b.nights === LIGHT_NIGHTS - 1)) Mobs.wantBoss = true; if (at(12) && G.endless) G.bossDown = false;
      if (h1 < h0) { Game.dawn(); if (G.state !== 'play') { placeCamera(dt); break; } } Build.step(dt); Mobs.step(dt); if (P.sleeping) { needs(dt); if (Mobs.list.some(c => !/crab|maw/.test(c.kind) && Math.hypot(c.x - P.x, c.z - P.z) < 12)) { P.sleeping = null; UI.toast('Something woke you', true); Snd.play('growl'); } }
      if (P.dead) break;
    }
    if (G.state === 'play') { stepPlayer(dt); placeCamera(dt); stepTool(dt); Shots.step(dt); P.focus = P.dead ? null : focusOn(3.1); Build.update(); if ((G.saveT = (G.saveT || 0) + dt) > 12) { G.saveT = 0; Game.save(); } Music.step(dt, skyNow.night > 0.5 || Weather.storm > 0.5 ? 'night' : 'day'); }
  }
  if (G.state === 'won') { G.wonT += dt; G.sea = lerp(G.sea, 0.5, dt * 0.05); Mobs.step(dt); if (G.wonT > 8.5 && !G.wonShown) { G.wonShown = true; UI.won(); } } else { G.wonShown = false; ship.visible = false; }
  if (G.state === 'title') Music.step(dt, 'day'); stepFalling(dt); FX.step(dt); for (const w of G.sites) { if (!w.taken) { w.glow.rotation.y += dt * 1.5; w.glow.position.y = w.py + 1.25 + Math.sin(G.clock * 2) * 0.08; } if (w.bell) { w.swing = Math.max(0, (w.swing || 0) - dt * 0.45); w.bell.rotation.x = Math.sin(G.clock * 4.2) * w.swing * 0.22; } }
  Beacon.beams.rotation.y += dt * 0.5; showBeam(G.beacon.lit && G.state !== 'title' && skyNow.night > 0.02, Math.min(1, skyNow.night * 1.4) * (G.beacon.oil < 0.5 && Math.sin(G.clock * 19) * Math.sin(G.clock * 7) > 0.4 ? 0.3 : 1));
}
function render(dt = 1 / 60, k = 1) {
  let hour, focus = camera.position;
  if (G.state === 'title') { const loop = 6.3 + (G.clock * 0.42) % 14.2; hour = loop; G.sea = tideAt(loop); U.uWet.value = 1; const a = (G.sites[0] ? G.sites[0].a : 0) + 0.35 + Math.sin(G.clock * 0.03) * 0.5; camera.position.set(Math.cos(a) * 118, 9 + Math.sin(G.clock * 0.08) * 2, Math.sin(a) * 118); camera.lookAt(0, 6, 0); camera.rotateY(camera.aspect > 1 ? 0.2 : 0); focus = { x: 0, y: 0, z: 0 }; }
  else if (G.state === 'intro') hour = Intro.hour;
  else if (G.state === 'won') { hour = hourOf(G.time); const a = G.winA, s = 175 - Math.min(95, G.wonT * 9); ship.position.set(Math.cos(a) * s, G.sea - 1.6 + Math.sin(G.clock) * 0.25, Math.sin(a) * s); ship.rotation.set(Math.sin(G.clock * 0.7) * 0.02, Math.atan2(-Math.cos(a), -Math.sin(a)) + 0.35, Math.sin(G.clock * 0.9) * 0.03); camera.position.set(Beacon.x - Math.cos(a - 0.35) * 21, Beacon.y + 10, Beacon.z - Math.sin(a - 0.35) * 21); camera.lookAt(ship.position.x * 0.6, 8, ship.position.z * 0.6); }
  else { hour = hourOf(G.time); if (G.state === 'play') turn(); placeCamera(0, k); }
  const c = camera.position, under = G.state === 'intro' ? Intro.under : c.y < waterY(c.x, c.z) - 0.02; updateSky(hour, focus, under, Weather); RainFX.set(under ? 0 : Weather.rain, Weather.wind, P.roofed && G.state === 'play' || G.state === 'intro' && Intro.room && Intro.room.visible, lerp(1, 0.4, skyNow.night) + Weather.flash); const big = G.state === 'title' || G.state === 'won' ? 90 : 48, sc = sun.shadow.camera; if (sc.right !== big) { sc.left = sc.bottom = -big; sc.right = sc.top = big; sc.updateProjectionMatrix(); }
  refreshPools(c.x, c.z); stepLights(); if (G.state === 'intro') Intro.lights(); Rig.update(dt); UI.hud(dt); renderer.render(scene, camera); Rig.draw();
  const r = Math.hypot(c.x, c.z), [, fd] = Build.nearFire(P.x, P.z, P.y), near = clamp(1 - Math.abs(c.y - G.sea) / 26, 0.15, 1), quiet = G.state === 'paused' ? 0.3 : 1, indoors = P.roofed && G.state === 'play' ? 0.55 : 1, st = Weather.storm; Snd.ambience({ sea: (under ? 0.5 : (0.34 + st * 0.3) * near) * quiet, wind: (clamp(0.05 + r / 1500 + c.y / 300, 0.03, 0.2) + Weather.wind * 0.16 * indoors) * quiet, fire: fd < 9 && G.state !== 'intro' ? 0.16 * (1 - fd / 9) * quiet : 0, rain: under ? 0 : Weather.rain * 0.2 * indoors * quiet, storm: st * 0.75 * quiet, drone: G.state === 'play' && skyNow.night > 0.5 ? 0.05 : 0, under });
}

// ---- loop: fixed 60 Hz steps, drawn once per frame; the picture gets a little softer if the computer can't keep up ----
let last = performance.now(), acc = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const el = (now - last) / 1000; last = now; acc = Math.min(acc + el, 0.1); while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } render(Math.min(el, 0.05), clamp(acc * 60, 0, 1));
  if (el < 0.2 && ++frames > 60) { slow = slow * 0.97 + el * 0.03; if (frames % 90 === 0) { if (slow > 0.024 && pixelScale > 0.55) { pixelScale *= 0.85; resize(); } } }
}
Rig.init(); { const sv = store.get('save', null); buildWorld(sv && sv.v === 2 ? sv.seed : 1 + Math.floor(Math.random() * 99999)); G.taken = {}; washUp(1); UI.title(); }
$('skip').addEventListener('click', () => Intro.skip()); requestAnimationFrame(frame);

// ---- for tests and the console: game.state(), game.start(seed), game.run(seconds), game.time(hours), game.give({ wood: 9 }) ----
window.game = {
  state: () => ({ state: G.state, day: G.day, hour: hourOf(G.time), sea: G.sea, x: P.x, y: P.y, z: P.z, hp: P.hp, food: P.food, water: P.water, warm: P.warm, tool: P.tool, torch: P.torch, swim: P.swim, items: Object.assign({}, Inv.items), tools: Object.keys(Inv.tools), gear: Object.keys(Inv.gear), mobs: Mobs.list.map(c => c.kind), pieces: Build.list.map(p => p.kind), parts: Object.keys(G.parts), fitted: Object.keys(G.fitted), beacon: Object.assign({}, G.beacon), deaths: G.deaths, endless: G.endless, info: { calls: renderer.info.render.calls, tris: renderer.info.render.triangles } }),
  manual(on = true) { G.manual = on; last = performance.now(); }, draw(dt) { render(dt); }, run(s, draw = true) { G.manual = true; for (let i = 0; i < Math.round(s * 60); i++) step(1 / 60); if (draw) render(); return this.state(); },
  start(seed, diff = 'rough') { G.manual = true; G.diff = diff; Game.fresh(seed); Game.enter(); render(); return this.state(); }, time(t) { G.time = t; Game.newDay(); G.sea = tideAt(t); U.uWet.value = Math.max(G.sea, 0.8); Weather.jump(); return this.state(); }, give(o) { for (const k in o) if (TOOLS[k] && !TOOLS[k].thrown) Inv.tools[k] = TOOLS[k].wear || TOOLS[k].burn; else if (GEAR[k]) Inv.gear[k] = true; else Inv.items[k] = Inv.n(k) + o[k]; UI.dirty = true; },
  go(x, z, yaw, pitch = 0) { P.x = P.x0 = x; P.z = P.z0 = z; P.y = P.y0 = Col.ground(x, z, heightAt(x, z) + 0.3); P.vx = P.vz = P.vy = 0; P.ground = true; if (yaw !== undefined) P.yaw = yaw; P.pitch = pitch; }, face(x, y, z) { P.yaw = Math.atan2(-(x - P.x), -(z - P.z)); P.pitch = Math.atan2(y - (P.y + EYE), Math.hypot(x - P.x, z - P.z)); }, key(c, on = true) { keys[c] = on; }, mouse(on) { mouse.down = on; },
  G, P, Inv, Build, Mobs, Nodes, Col, Beacon, Game, UI, Weather, Shots, Intro, Rig, Feats, Pages, RECIPES, TOOLS, heightAt, lowOf, peakOf, use, attack, equip, snack, toggleTorch
};
