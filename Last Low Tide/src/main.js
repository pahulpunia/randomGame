/* The game's loop: starting, saving, days and nights, the lighthouse's three nights, dying and winning, one fixed 60 Hz
   step, drawing, and the test hooks. */
'use strict';
const blankBeacon = () => ({ lit: false, hp: 0, oil: 0, nights: 0, dark: 0, broken: false });
const Game = {
  // a new island (seed: from the host, or for tests)
  fresh(seed, keep) {
    this.wipe(); if (!Net.on) G.crew = 1; buildWorld(seed || 1 + Math.floor(Math.random() * 99999)); Object.assign(G, { time: 5.55, day: 1, taken: {}, parts: {}, fitted: {}, plans: {}, beacon: blankBeacon(), deaths: 0, stats: { kills: 0, gathered: 0 }, built: 0, endless: false, bossDown: false, chart: false, fire: false, guests: {} });
    Inv.clear(); Object.assign(P, { hp: 100, food: 85, water: 80, warm: 100, stam: 100, air: 100, wet: 0, vx: 0, vz: 0, vy: 0, pitch: -0.02, heal: 0, fed: 0, salv: {}, tool: 'hands', hand: null, lastSel: -1 }); const k = KEEPSAKES[keep]; if (k) { for (const i in k.give || {}) Inv.cram(i, k.give[i]); if (k.tool) Inv.cram(k.tool); if (k.gear) Inv.gear[k.gear] = true; if (k.chart) G.chart = true; }
    washUp(1, {}); if (Net.auth()) Mobs.dawn(1); G.sea = tideAt(G.time); this.toBeach(); Rig.rebuild(); Weather.jump();
  },
  // what you carry and how you are. Friends get it now and then too, so that any copy of the island has everyone in it
  char() { return { name: P.name, inv: Inv.save(), p: { x: P.x, y: P.y, z: P.z, yaw: P.yaw, hp: Math.max(P.hp, P.dead || P.down > 0 ? 35 : 1), food: P.food, water: P.water, warm: P.warm, wet: P.wet, heal: P.heal, fed: P.fed, salv: P.salv } }; },
  // the whole island as plain data: the saved game, and what a friend is sent when they arrive
  pack() { const s = { v: SAVE_V }; for (const k of ['seed', 'time', 'diff', 'taken', 'parts', 'fitted', 'plans', 'beacon', 'deaths', 'stats', 'endless', 'bossDown', 'chart', 'crew', 'guests']) s[k] = G[k]; const c = this.char(); return Object.assign(s, { inv: c.inv, p: c.p, sacks: Sacks.save(), pieces: Build.list.map(({ id, kind, x, y, z, ry, roof, hp, steel, fuel, water, open, items, tools, ammo, grown, soak, catch: got, cook, cooking, chef }) => ({ id, kind, x, y, z, ry, roof, hp, steel, fuel, water, open, items, tools, ammo, grown, soak, catch: got, ...(cook > 0 ? { cook, cooking, chef } : {}) })) }); },
  load(sv) {
    if (sv.v < 5) sturdier(sv); this.wipe(); buildWorld(sv.seed); for (const k of ['time', 'diff', 'taken', 'parts', 'fitted', 'plans', 'beacon', 'deaths', 'stats', 'endless', 'bossDown', 'chart']) G[k] = sv[k]; if (sv.v === 2) { const more = G.fixedNodes - G.fixedOld, t = {}; for (const id in G.taken) t[+id >= G.fixedOld ? +id + more : id] = G.taken[id]; G.taken = t; }   // from before there were torn sails
    G.crew = sv.crew || 1; G.guests = sv.guests || {}; G.built = 1; G.day = Math.max(1, dayOf(G.time)); Object.assign(P, { stam: 100, air: 100, vx: 0, vz: 0, vy: 0, pitch: -0.02, hp: 100, food: 70, water: 70, warm: 100, wet: 0, heal: 0, fed: 0, salv: {} }, sv.p, { tool: 'hands', hand: null, lastSel: -1 }); Inv.load(sv.inv || sv); for (const p of sv.pieces) Build.add(p);
    washUp(G.day, G.taken); for (const w of G.sites) if (G.parts[w.part]) { w.taken = true; w.glow.visible = false; } Sacks.load(sv.sacks || (sv.bundle ? [Object.assign({ by: Net.uid }, sv.bundle)] : [])); if (Net.auth()) Mobs.dawn(G.day); Rig.rebuild(); G.sea = tideAt(G.time); Weather.jump();
  },
  // arriving on a friend's island: as you were last time, or fresh off the sea with a few things to hold on to
  join(s) {
    const c = s.char, late = s.time > 5 + 24; this.load(Object.assign(s, c ? { inv: c.inv || c, p: c.p } : { inv: { items: late ? { bandage: 2, cooked: 2, bottle: 2 } : {}, tools: late ? { spear: TOOLS.spear.wear, hatchet: TOOLS.hatchet.wear } : {}, gear: {} }, p: null })); G.slot = 'coop'; if (!c || heightAt(P.x, P.z) < G.sea - 0.5) this.toBeach(); this.enter(); UI.toast(c ? `Back on the island. Day ${G.day}` : `Day ${G.day}. Somebody is already here`, true);
  },
  wipe() { Build.clear(); Mobs.clear(); Shots.clear(); Sacks.clear(); FX.clear(); G.fixedCounts = null; Object.assign(P, { dead: false, down: 0, spilt: false, watch: null, sleeping: null, held: null, torch: false, swing: 0, cool: 0, draw: 0, focus: null, inv: 0, shake: 0 }); UI.shut(); UI.foeT = 0; $('foe').style.opacity = 0; },
  enter() { P.x0 = P.x; P.y0 = P.y; P.z0 = P.z; syncHand(); UI.dirty = true; UI.shut(); UI.lobbyOn = false; UI.screen(null); $('black').style.opacity = 0; $('caption').style.opacity = 0; document.body.classList.remove('cine'); G.state = 'play'; document.body.classList.add('play'); clearInput(); lock(); this.save(); UI.crewList(); },
  // from the setup screen: the island, the opening, then the first morning. With friends the host begins for everyone
  begin() { G.diff = UI.setup.diff; if (Net.on) return Net.begin(); G.slot = 'save'; this.fresh(null, UI.setup.keep); Intro.play(() => { G.time = 6.1; G.sea = tideAt(G.time); if (!Intro.landed) this.toBeach(); this.enter(); }); },
  start(sv) { G.slot = 'save'; if (sv) this.load(sv); else this.fresh(); this.enter(); },
  // opens a saved island to friends. slot: 'save' (your own) or 'coop' (the one you share)
  share(slot) { const sv = store.get(slot, null); if (!sv) return; G.slot = slot; this.load(sv); Net.open('play'); this.enter(); UI.toast(`Your island is open. The code is ${Net.code}`, true); },
  // stand on the beach on the side of the first wreck, or as far up from there as the water is now, looking out to sea
  toBeach() { const w = G.sites[0]; let a = w.a, r = 70; const clear = q => { const x = Math.cos(q), z = Math.sin(q); for (let d = 30; d < 66; d += 1.5) if (Math.abs(heightAt(x * d, z * d)) < 3 && Col.near(x * d, z * d).some(c => Math.hypot(c.x - x * d, c.z - z * d) < 2.6)) return false; return true; }; for (let i = 0; i < 30; i++) { const q = w.a + (i % 2 ? 1 : -1) * i * 0.03; if (clear(q)) { a = q; break; } } a += [0, 0.035, -0.035, 0.07][P.seat % 4]; const dry = Math.max(1.5, G.sea + 0.3); while (r > 6 && heightAt(Math.cos(a) * r, Math.sin(a) * r) < dry) r--; P.x = Math.cos(a) * r; P.z = Math.sin(a) * r; if (heightAt(P.x, P.z) < dry) { P.x = Beacon.x + 4.5; P.z = Beacon.z + 4.5; } for (let i = 0; i < 6; i++) Col.push(P, PR + 0.4, heightAt(P.x, P.z), 1.7); P.y = heightAt(P.x, P.z); P.x0 = P.x; P.y0 = P.y; P.z0 = P.z; P.yaw = Math.atan2(-(w.x - P.x), -(w.z - P.z)); P.pitch = -0.02; P.vy = 0; P.ground = true; P.swim = false; },
  save() { if (G.state !== 'play' || (P.dead && !Net.on)) return; store.set(G.slot || 'save', Object.assign(this.pack(), { at: Date.now() })); Cloud.push(); if (Net.on && Net.room) Net.room.send('c', { u: P.uid || Net.uid, c: this.char() }); },
  // with friends the island doesn't stop: the menu only covers it
  pause() { if (G.state !== 'play' || (P.dead && !Net.on) || UI.open === 'pause') return; this.save(); if (Net.on) { UI.shut(); UI.open = 'pause'; Build.stop(); } else G.state = 'paused'; clearInput(); UI.pause(); document.body.classList.remove('play'); unlock(); },
  resume() { if (UI.open === 'pause') UI.open = false; if (G.state === 'paused') G.state = 'play'; UI.screen(null); document.body.classList.add('play'); clearInput(); lock(); },
  toTitle() { if (G.state !== 'title') Cloud.push(true); G.state = 'title'; Net.leave(); Build.stop(); UI.shut(); UI.lobbyOn = false; unlock(); Weather.clear(); showBeam(false); document.body.classList.remove('cine'); UI.title(); },

  // ---- going down, dying, and coming back ----
  // with a friend still standing you go down first, and they have a while to get to you
  fall(why) { P.hp = 0; Object.assign(P, { sleeping: null, held: null, torch: false, draw: 0, heal: 0, why }); Build.stop(); Snd.play('over'); if (Net.on && Crew.others.some(q => !q.dead && !q.away && !q.down)) { P.down = 45; UI.shut(); $('menu').classList.remove('show'); UI.toast('You are down. A friend can still get you up', true); Net.push('fell'); return; } this.drown(); },
  up(who) { if (!(P.down > 0) || P.dead) return; P.down = 0; P.hp = 35; P.inv = 2; P.stam = 60; UI.toast(who ? `${who.name} got you back up` : 'You are back up', true); Snd.play('part'); },
  drown() { P.down = 0; P.dead = true; P.hp = 0; if (!Net.on) { setTimeout(() => UI.death(P.why), G.manual ? 0 : 1300); return; } G.deaths++; this.spill(); UI.shut(); UI.toast(DIFF().once ? 'You are gone until the sea gives you back at dawn' : 'The sea has you until dawn', true); },
  // your things stay where you fell, in a sack, and your tools suffer for it
  spill() { if (P.spilt) return; P.spilt = true; const keep = DIFF().keep, drop = {}; for (const id in ITEMS) { const n = Inv.n(id), out = n - Math.floor(n * keep); if (out) { drop[id] = out; Inv.take(id, out); } } Inv.slots.forEach((s, i) => { if (s && isTool(s.id)) s.w = Math.max(Math.min(s.w, 1), s.w - freshOf(s.id) * 0.1); }); Inv.changed(); const h = hourOf(G.time); if (Object.keys(drop).length) Net.op('sack', { id: Net.pid(), x: +P.x.toFixed(2), y: +heightAt(P.x, P.z).toFixed(2), z: +P.z.toFixed(2), day: G.day + (h < 6 ? 0 : 1), by: P.uid || Net.uid, items: drop }); UI.dirty = true; },
  back() { this.spill(); Object.assign(P, { hp: 55, food: Math.max(40, P.food), water: Math.max(40, P.water), warm: 65, wet: 0, air: 100, heal: 0, dead: false, down: 0, spilt: false, watch: null, vx: 0, vz: 0, held: null, torch: false }); this.toBeach(); syncHand(); },
  // nobody is left standing: alone that's you, with friends it's the last of you. Then the night is lost and it's morning
  revive() { if (Net.on && !Net.host) return; const h = hourOf(G.time), t = G.time + (h < 6 ? 6 - h : 30 - h); if (!Net.on) G.deaths++; Net.emit('ashore', t); this.ashore(t); },
  ashore(t) {
    this.spill(); G.time = t; G.sea = tideAt(t); Mobs.clear(); Shots.clear(); this.newDay(); G.sea = tideAt(G.time); Weather.jump(); for (const p of Build.list) if (p.kind === 'campfire') p.fuel = 0; if (G.beacon.lit) { G.beacon.lit = false; G.beacon.hp = Math.max(120, G.beacon.hp); } if (Net.target !== null) Net.target = t;
    this.back(); this.enter(); UI.toast(`Day ${G.day}. You made it to the beach`, true);
  },
  allDown() { if (G.state !== 'play') return; if (!P.dead) { P.down = 0; P.dead = true; P.hp = 0; G.deaths++; this.spill(); } G.state = 'dead'; UI.shut(); unlock(); document.body.classList.remove('play'); UI.allDown(); },

  newDay() {
    const d = Math.max(1, dayOf(G.time)); if (d === G.day) return; G.day = d; for (const id in G.taken) if (id >= G.fixedNodes || (Nodes[id] && BACK[Nodes[id].kind] && d - G.taken[id] >= BACK[Nodes[id].kind])) delete G.taken[id]; const dead = Object.assign({}, G.taken); washUp(d, dead); if (Net.auth()) { Build.dawn(); Mobs.dawn(d); } UI.dirty = true;
    if (d >= 2) Feats.done('night'); if (kingTide(d - 1)) Feats.done('king'); if (!G.fire && d > 1) Feats.done('cold'); if (d >= 20) Feats.done('twenty'); if (G.endless) store.set('nights', Math.max(store.get('nights', 0), d - 1));
  },
  // the morning after: did the light burn all night?
  dawn() { const b = G.beacon, held = b.lit && b.dark < 1.5; if (held) b.nights++; if (held && b.nights >= LIGHT_NIGHTS && !G.endless) { Net.emit('win'); return this.win(); } G.crew = Crew.n(); Net.emit('dawn', G.crew, held ? 1 : 0, b.nights); this.morning(held, b.nights, G.crew); },
  morning(held, nights, crew) {
    G.beacon.nights = nights; G.crew = crew; if (!Net.auth() && dayOf(G.time) === G.day) G.time = 5 + 24 * G.day + 0.001; this.newDay(); P.sleeping = null; const lost = P.dead || P.down > 0; if (lost) { this.back(); UI.shut(); document.body.classList.add('play'); } const w = G.sites.find(q => !q.taken && dryDay(q) === G.day), left = LIGHT_NIGHTS - nights; UI.toast(`Day ${G.day}. ` + (lost ? 'The sea gave you back' : held && !G.endless ? `The light held. ${left} more night${left > 1 ? 's' : ''}` : w ? `${cap(w.where)} is above water today` : G.day <= 10 ? 'The sea goes out further today' : 'Still here'), true); this.save();
  },
  win() { if (G.state === 'won') return; if (P.dead || P.down > 0) this.back(); G.state = 'won'; G.wonT = 0; Cloud.end(G.slot || 'save'); Feats.done('rescue'); if (G.diff === 'grim') Feats.done('grim'); const w = store.get('wins2', null); if (!w || G.day < w.day) store.set('wins2', { day: G.day, diff: G.diff }); Build.stop(); UI.shut(); UI.screen(''); document.body.classList.remove('play'); unlock(); Snd.play('horn', 2); Snd.pad([146.8, 220, 293.7, 370, 440], 13, 0.16); G.time = Math.floor(G.time / 24) * 24 + 5.9; if (Net.target !== null) Net.target = G.time; Weather.clear(); for (const c of Mobs.list) c.leave = true; G.winA = G.sites[0].a + 2.6; ship.visible = true; },
  // no rescue any more: how long can you last?
  stay(told) { if (Net.on && !told) Net.emit('stay'); G.endless = true; ship.visible = false; G.beacon.nights = 0; this.newDay(); P.x = Beacon.x + 4.5; P.z = Beacon.z + 4.5 - P.seat * 1.4; P.y = Col.ground(P.x, P.z, heightAt(P.x, P.z) + 0.3); P.hp = Math.max(60, P.hp); this.enter(); UI.toast('The ship sails without you', true); }
};
// the ship that comes for you
const ship = (() => { const m = new THREE.Mesh(boatGeo(36, 14, shipRib(4.6, 5, 0.45), ['#c4533b', '#c4533b', '#f3ece0'], 4.3, '#a97a48', g => { g.box(6, 4, 9, 0, 6.6, -7, '#f3ece0').box(5, 2.4, 6, 0, 9.8, -7, '#f3ece0').box(5.1, 0.9, 6.1, 0, 10.1, -7, '#26474e').cyl([0, 11, -9.5], [0, 14.5, -10], 1, 0.9, 9, '#ff7a59').cyl([0, 4.3, 8], [0, 13, 8], 0.2, 0.12, 6, '#f3ece0').cyl([0, 9, 8], [0, 6, 13.5], 0.05, 0.05, 4, '#55636a'); for (const s of [-1, 1]) g.path([[s * 3.4, 5.3, 0, 0.5], [s * 3.4, 5.3, 3.4, 0.55]], 7, '#e9b44c'); }), MAT.flat); m.visible = false; scene.add(m); return m; })();

// is something awake and after you, close by? (looked up twice a second, for the music)
let huntT = 0, huntOn = false; const hunted = dt => { if ((huntT -= dt) < 0) { huntT = 0.5; huntOn = !P.dead && Mobs.list.some(c => !c.dead && !c.asleep && !c.asleep0 && c.kind !== 'crab' && Math.hypot(c.x - P.x, c.z - P.z) < 14); } return huntOn; };
function step(dt) {
  P.x0 = P.x; P.y0 = P.y; P.z0 = P.z; Mobs.was(); G.clock += dt; const playing = G.state === 'play', auth = Net.auth(); if (playing) skyNow.night = nightAt(hourOf(G.time)); if (Net.on) { Net.step(dt); Crew.step(dt); } if (G.state === 'intro') { Intro.step(dt); FX.step(dt); return; }
  if (playing && G.state === 'play' && (!UI.open || Net.on || P.dead)) {
    const fast = Net.fast(), b = G.beacon; if (!auth) Net.clock(dt); for (let i = 0; i < fast; i++) {
      const h0 = hourOf(G.time), sea0 = G.sea; G.time += dt / HOUR; const h1 = hourOf(G.time), d = G.day; G.sea = tideAt(G.time); U.uWet.value = G.sea < sea0 ? Math.max(G.sea, U.uWet.value - dt * 0.02) : Math.max(U.uWet.value, G.sea); Weather.step(dt);
      const at = h => h0 < h && h1 >= h; if (at(15.6)) { UI.toast('The tide turns soon', true); Snd.play('horn', 0.7); } if (at(17)) { UI.toast(kingTide(d) ? `King tide tonight: ${peakOf(d).toFixed(1)} m, and a storm with it` : `The sea is coming back. Tonight it reaches ${peakOf(d).toFixed(1)} m`, true); Snd.play('horn'); } if (at(19.8)) { G.fire = false; Snd.play('sting', 0.7); UI.toast({ 1: 'Something is moving in the water', 2: 'More of them tonight, and some are quick', 3: 'Something tall is out there. Fire won\'t stop it', 4: 'Lights are drifting in over the water' }[d] || 'They\'re coming', true); }
      if (!G.fire && h1 > 20 && Build.list.some(p => Build.lit(p))) G.fire = true; if (at(20.5)) Sacks.tide(d);
      if (auth) {   // the lamp, the night's count, and the one that comes on the last night
        if (at(20)) b.dark = 0; if (h1 > 19.6 && b.lit) { b.oil -= dt / HOUR / 3; if (b.oil <= 0) { b.oil = 0; b.lit = false; cry('horn', 1, Beacon.x, Beacon.z, 400); Net.say('The lamp has run dry! It needs oil', true); } } if (h1 > 20 && !b.lit) b.dark += dt / HOUR; if (at(21.8) && !G.bossDown && (G.endless ? d % 8 === 0 : b.lit && b.nights === LIGHT_NIGHTS - 1)) Mobs.wantBoss = true; if (at(12) && G.endless) G.bossDown = false;
        if (h1 < h0) { Game.dawn(); if (G.state !== 'play') { placeCamera(dt); break; } }
      }
      Build.step(dt); if (auth) Mobs.step(dt); if (P.sleeping) { if (fast > 1) needs(dt); if (Mobs.list.some(c => !/crab|maw/.test(c.kind) && Math.hypot(c.x - P.x, c.z - P.z) < 12)) { P.sleeping = null; UI.toast('Something woke you', true); Snd.play('growl'); } }
      if (P.dead && !Net.on) break;
    }
    if (!auth) Mobs.mirror(dt);
    if (G.state === 'play') { stepPlayer(dt); placeCamera(dt); stepTool(dt); Shots.step(dt); P.focus = P.dead || P.down > 0 ? null : focusOn(3.1); const m = P.focus && P.focus.mate; if (m && (keys.KeyE || keys.use)) { P.helping += dt; if (P.helping > 2.4) { P.helping = 0; Net.op('up', m.id); } } else P.helping = 0; Build.update(); if ((G.saveT = (G.saveT || 0) + dt) > 12) { G.saveT = 0; Game.save(); } Music.step(dt, skyNow.night > 0.5 || Weather.storm > 0.5 ? 'night' : 'day', hunted(dt)); if (Net.on && auth && !Crew.up().length && (P.dead || P.down > 0)) { Net.emit('allDown'); Game.allDown(); } }
  }
  if (G.state === 'won') { G.wonT += dt; G.sea = lerp(G.sea, 0.5, dt * 0.05); if (auth) Mobs.step(dt); else Mobs.mirror(dt); if (G.wonT > 8.5 && !G.wonShown) { G.wonShown = true; UI.won(); } } else { G.wonShown = false; ship.visible = false; }
  if (G.state === 'title') Music.step(dt, 'day'); stepFalling(dt); FX.step(dt); for (const w of G.sites) { if (!w.taken) { w.glow.rotation.y += dt * 1.5; w.glow.position.y = w.py + 1.25 + Math.sin(G.clock * 2) * 0.08; } if (w.bell) { w.swing = Math.max(0, (w.swing || 0) - dt * 0.45); w.bell.rotation.x = Math.sin(G.clock * 4.2) * w.swing * 0.22; } }
  Beacon.beams.rotation.y += dt * 0.5; showBeam(G.beacon.lit && G.state !== 'title' && skyNow.night > 0.02, Math.min(1, skyNow.night * 1.4) * (G.beacon.oil < 0.5 && Math.sin(G.clock * 19) * Math.sin(G.clock * 7) > 0.4 ? 0.3 : 1));
}
let drawK = 1;   // how far between the last two steps this picture is
function render(dt = 1 / 60, k = 1) {
  drawK = k; Mobs.between(k); Shots.between(k);
  let hour, focus = camera.position; if (G.state !== 'play' && G.state !== 'paused' && camera.fov !== baseFov()) { camera.fov = baseFov(); camera.updateProjectionMatrix(); }
  if (G.state === 'title') { const loop = 6.3 + (G.clock * 0.42) % 14.2; hour = loop; G.sea = tideAt(loop); U.uWet.value = 1; const a = (G.sites[0] ? G.sites[0].a : 0) + 0.35 + Math.sin(G.clock * 0.03) * 0.5; camera.position.set(Math.cos(a) * 118, 9 + Math.sin(G.clock * 0.08) * 2, Math.sin(a) * 118); camera.lookAt(0, 6, 0); camera.rotateY(camera.aspect > 1 ? 0.2 : 0); focus = { x: 0, y: 0, z: 0 }; }
  else if (G.state === 'intro') hour = Intro.hour;
  else if (G.state === 'won') { hour = hourOf(G.time); const a = G.winA, s = 175 - Math.min(95, G.wonT * 9); ship.position.set(Math.cos(a) * s, G.sea - 1.6 + Math.sin(G.clock) * 0.25, Math.sin(a) * s); ship.rotation.set(Math.sin(G.clock * 0.7) * 0.02, Math.atan2(-Math.cos(a), -Math.sin(a)) + 0.35, Math.sin(G.clock * 0.9) * 0.03); camera.position.set(Beacon.x - Math.cos(a - 0.35) * 21, Beacon.y + 10, Beacon.z - Math.sin(a - 0.35) * 21); camera.lookAt(ship.position.x * 0.6, 8, ship.position.z * 0.6); }
  else { hour = hourOf(G.time); if (G.state === 'play') turn(); placeCamera(0, k); }
  const c = camera.position, under = G.state === 'intro' ? Intro.under : c.y < waterY(c.x, c.z) - 0.02; updateSky(hour, focus, under, Weather); RainFX.set(under ? 0 : Weather.rain, Weather.wind, G.state === 'intro' && Intro.dry, lerp(1, 0.4, skyNow.night) + Weather.flash); sunReach(G.state === 'title' || G.state === 'won'); Object.assign(Gfx.look, { under, fog: under ? 0 : Weather.fog, mist: under ? 0 : Weather.mist, haze: 1 + Weather.rain, drops: under || (P.roofed && G.state === 'play') || (G.state === 'intro' && Intro.dry) ? 0 : Weather.rain * clamp(0.55 + P.pitch, 0.25, 1), exp: G.state === 'intro' ? Intro.exp : 1, lights: under ? null : G.state === 'play' ? lures() : G.state === 'intro' ? Intro.glows : null });
  refreshPools(c.x, c.z); Lawn.step(); Crew.draw(dt); Motion.draw(dt); Gulls.draw(dt); stepLights(); if (G.state === 'intro') Intro.lights(); Rig.update(dt); UI.hud(dt); Gfx.frame();
  Snd.world(dt, under);
}

// ---- loop: fixed 60 Hz steps, drawn once per frame; the picture gets softer if the computer can't keep up, and then plainer ----
let last = performance.now(), acc = 0, slow = 0, frames = 0;
// the same, without drawing, while the page is hidden and friends are on the island (net.js)
function catchUp() { const now = performance.now(); acc = Math.min(acc + (now - last) / 1000, 0.5); last = now; while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } }
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const el = (now - last) / 1000; last = now; acc = Math.min(acc + el, 0.1); while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } render(Math.min(el, 0.05), clamp(acc * 60, 0, 1));
  if (el < 0.2 && ++frames > 60) { slow = slow * 0.97 + el * 0.03; if (frames % 90 === 0 && slow > 0.024) { if (pixelScale > 0.62) { pixelScale *= 0.85; resize(); } else if (Gfx.on && slow > 0.036) { settings.quality = 'low'; pixelScale = 1; applyQuality(); frames = 0; UI.toast('Graphics turned down to keep the game smooth', true); } } }
}
Rig.init(); { const sv = store.get('save', null); buildWorld(readable(sv) ? sv.seed : 1 + Math.floor(Math.random() * 99999)); Lawn.set(Gfx.on, Gfx.ultra); G.taken = {}; washUp(1); G.guests = {}; P.uid = Net.uid; Net.config(); const code = /[?&]island=([A-Za-z0-9]{4})/.exec(location.search); if (code) UI.friends(code[1].toUpperCase()); else if (!Rooms.follow()) UI.title(); Cloud.init(); if (RG) RG.on('*', (v, k, from) => { if (from === 'here' || !SHARED.includes(k)) return; fromHome(k); Snd.setVolume(settings.volume); if (k === 'quality') { pixelScale = 1; applyQuality(); } if (UI.back && $('screen').querySelector('.opts')) UI[UI.back](); }); }
$('skip').addEventListener('click', () => Intro.skip()); requestAnimationFrame(frame); setTimeout(() => Snd.load(), 250);

// ---- for tests and the console: game.state(), game.start(seed), game.run(seconds), game.time(hours), game.give({ wood: 9 }) ----
window.game = {
  state: () => ({ state: G.state, day: G.day, hour: hourOf(G.time), sea: G.sea, x: P.x, y: P.y, z: P.z, hp: P.hp, food: P.food, water: P.water, warm: P.warm, tool: P.tool, hand: P.hand, torch: P.torch, swim: P.swim, items: Object.fromEntries(Object.keys(ITEMS).filter(k => Inv.n(k)).map(k => [k, Inv.n(k)])), tools: Inv.slots.filter(s => s && isTool(s.id)).map(s => s.id), gear: Object.keys(Inv.gear), slots: Inv.slots.map(s => s && [s.id, s.n]), mobs: Mobs.list.map(c => c.kind), pieces: Build.list.map(p => p.kind), parts: Object.keys(G.parts), fitted: Object.keys(G.fitted), beacon: Object.assign({}, G.beacon), deaths: G.deaths, endless: G.endless, info: { calls: renderer.info.render.calls, tris: renderer.info.render.triangles } }),
  manual(on = true) { G.manual = on; last = performance.now(); }, draw(dt) { render(dt); }, run(s, draw = true) { G.manual = true; for (let i = 0; i < Math.round(s * 60); i++) step(1 / 60); if (draw) render(); return this.state(); },
  start(seed, diff = 'rough') { G.manual = true; G.diff = diff; Game.fresh(seed); Game.enter(); render(); return this.state(); }, time(t) { G.time = t; Game.newDay(); G.sea = tideAt(t); U.uWet.value = Math.max(G.sea, 0.8); Weather.jump(); return this.state(); }, give(o) { for (const k in o) if (isTool(k)) { if (!Inv.has(k)) Inv.cram(k); } else if (GEAR[k]) Inv.gear[k] = true; else Inv.cram(k, o[k]); UI.dirty = true; }, strip() { const g = Inv.gear; Inv.clear(); Inv.gear = g; Inv.changed(); },
  go(x, z, yaw, pitch = 0) { P.x = P.x0 = x; P.z = P.z0 = z; P.y = P.y0 = Col.ground(x, z, heightAt(x, z) + 0.3); P.vx = P.vz = P.vy = 0; P.ground = true; if (yaw !== undefined) P.yaw = yaw; P.pitch = pitch; }, face(x, y, z) { P.yaw = Math.atan2(-(x - P.x), -(z - P.z)); P.pitch = Math.atan2(y - (P.y + EYE), Math.hypot(x - P.x, z - P.z)); }, key(c, on = true) { keys[c] = on; }, mouse(on) { mouse.down = on; },
  quality(q) { settings.quality = q; pixelScale = 1; applyQuality(); return Gfx.on; },
  Net, Crew, Sacks, step, G, P, Inv, Chest, Build, Mobs, Nodes, Col, Beacon, Game, UI, Weather, Shots, Intro, Rig, Feats, Pages, RECIPES, TOOLS, ITEMS, heightAt, lowOf, peakOf, use, attack, equip, snack, toggleTorch
};
