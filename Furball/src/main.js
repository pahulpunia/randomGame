/* Runs the game: loads a fight, steps it 60 times a second whatever the screen does, moves everything on screen in between, and keeps the
   picture smooth by drawing at a lower resolution when the computer can't keep up. Game is also what the tests hold on to (window.game). */
'use strict';
// far jets are drawn larger than they are: a screen shows much less than an eye would see
const bigger = d => d < 90 ? 1 : 1 + 0.95 * (1 - Math.exp((90 - d) / 620));
const Game = {
  state: 'boot', world: null, battle: null, me: null, views: new Map(), acc: 0, time: 0, slow: 1, showHud: false, outside: false, warn: 0, spectating: false, scene3d: null, fps: 60, manual: /[?&]manual\b/.test(location.search), I: null,
  async boot() {
    const hold = window.GameShell && GameShell.hold ? GameShell.hold() : () => {}; try {
      Hud.init(); Input.init(canvas); UI.init(); Sound.init(); Gfx.onQuality = Q => { Shade.size(Q.shadow); FX.level = Q.puffs; }; Gfx.setQuality(this.pickQuality()); addEventListener('resize', () => { Gfx.resize(); Hud.size(); }); await Promise.all([FX.load(), document.fonts ? Promise.all([document.fonts.load('800 40px "Big Shoulders Stencil"'), document.fonts.load('700 16px B612'), document.fonts.load('400 16px B612')]).catch(() => {}) : 0]);
      await this.title(); this.state = 'menu'; UI.show('title'); } finally { hold(); }
    Cloud.load(); { const j = NetRoom.joinLink(); if (j) Net.enter(j.code); }
    // online the fight goes on while another tab is in front: a worker's clock isn't slowed down in the background
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); let was = performance.now(); w.onmessage = () => { const now = performance.now(), dt = clamp((now - was) / 1000, 0, 0.1); was = now; if (document.hidden && Net.live && this.state === 'fight' && !this.manual) { this.silent = true; try { this.tick(dt); } finally { this.silent = false; } } }; } catch (e) {}
    Input.onUnlock = () => { if (this.state === 'fight' && !this.battle.over) this.pause(true); }; if (!this.manual) requestAnimationFrame(t => this.loop(t)); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'fight') this.pause(true); });
  },
  pickQuality() { const q = settings.quality; this.auto = q === 'auto'; if (QUALITY[q]) return q; if (/[?&]q=(\w+)/.test(location.search) && QUALITY[RegExp.$1]) return RegExp.$1; const m = navigator.deviceMemory || 8, c = navigator.hardwareConcurrency || 8; let gl = ''; try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); gl = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) {} if (/swiftshader|llvmpipe|software/i.test(gl)) return 'low'; if (COARSE) return m >= 6 && c >= 8 ? 'medium' : 'low'; if (/RTX|RX [5-9]\d{3}|Arc|M[1-9] (Pro|Max|Ultra)/i.test(gl)) return 'high'; if (/Intel|UHD|Iris|Mali|Adreno/i.test(gl)) return 'medium'; return 'high'; },
  setQuality(q) { setSetting('quality', q); Gfx.scale = 1; this.auto = q === 'auto'; const n = this.pickQuality(); if (n === Gfx.name) { Gfx.resize(); return; } const fine = QUALITY[n].fine !== Gfx.q.fine; Gfx.setQuality(n); if (fine && LAND.map) loadLand(LAND.map, Gfx.sun, QUALITY[n].fine); },

  // ---- getting a place ready: land, light, clouds ----
  async place(o, tell = () => {}) { const sun = sunFor(o.time); await loadLand(o.map, sun, Gfx.q.fine, tell); const kind = MAPS[o.map].kind; Gfx.setLight(o.time, { haze: kind === 2 ? 1.15 : kind === 1 ? 0.85 : 1, bounce: kind === 2 ? [0.30, 0.18, 0.11] : kind === 1 ? [0.20, 0.21, 0.23] : [0.08, 0.10, 0.07], expo: { noon: 1.28, morning: 1.18, dawn: 1.1, dusk: 1.08 }[o.time] || 1.15 }); Clouds.lay(o.sky, o.cloudSeed || 1); this.here = o; Land3D.uni.uSnow.value = kind === 1 ? 1050 : 9999; },
  async addView(p) { const M = await Models.get(p.jet.id), v = new PlaneView(M, p.paint || 'alley', p.no || 7); v.fx = new PlaneFx(v); p.view = v; this.views.set(p, v); return v; },
  wipe() { Net.live = false; for (const v of this.views.values()) { v.fx.dispose(); v.dispose(); } this.views.clear(); FX.clear(); this.world = null; this.battle = null; this.me = null; this.showHud = false; this.slow = 1; this.robot = null; this.endAt = 0; this.spectating = false; this.hero = null; },

  // ---- the title: your own jet and two friends over the sea of cloud ----
  async title(o) {
    this.wipe(); const s = o || store.get('last', {}), jet = JETS[s.jet] && !JETS[s.jet].drone ? s.jet : 'ocelot'; const spot = { map: 'peaks', time: 'dawn', sky: 'sea' }; if (!this.here || this.here.map !== spot.map || this.here.time !== spot.time || this.here.sky !== spot.sky) await this.place(spot);
    const w = this.world = new World({ ground: () => 0 }), lead = w.add(new Plane(jet, 0, '')); lead.paint = s.paint || 'alley'; lead.no = 7; const mates = ['caracal', 'lynx'].map((j, i) => { const p = w.add(new Plane(j === jet ? 'ocelot' : j, 0, '')); p.paint = 'alley'; p.no = 13 + i * 9; return p; }); for (const p of w.planes) { p.place(v3(0, 2650, 0), v3(0, 0, -1), 210); p.pow = 0.8; await this.addView(p); } this.hero = lead; this.scene3d = { kind: 'title', lead, mates, x: 2600, z: 9000, a: this.scene3d ? this.scene3d.a : 0, drag: 0, t: 0 };
  },
  async swapHero(jet, paint) { const S = this.scene3d; if (!S || S.kind !== 'title') return; const old = S.lead, id = S.want = jet + paint, M = await Models.get(jet); if (S !== this.scene3d || S.want !== id) return; if (old.jet.id !== jet) { const v = this.views.get(old); v.fx.dispose(); v.dispose(); this.views.delete(old); old.jet = JETS[jet]; old.reset(); old.pow = 0.8; old.paint = paint; await this.addView(old); } else { old.paint = paint; old.view.paint(paint); } },
  drawTitle(dt) {
    const S = this.scene3d; S.t += dt; const t = S.t, v = 170, dir = 0.72; S.x += Math.sin(dir) * v * dt; S.z -= Math.cos(dir) * v * dt; const base = _p1.set(S.x, 2550 + Math.sin(t * 0.2) * 20, S.z), hang = UI.page === 'hangar' || UI.page === 'team' || UI.page === 'duel'; S.h = damp(S.h || 0, UI.page === 'hangar' ? 1 : 0, 2.4, dt); const q = new THREE.Quaternion();
    const put = (p, off, k) => { p.rpos = p.rpos || v3(); p.rq = p.rq || new Q4(); q.setFromEuler(new THREE.Euler(0.035 + Math.sin(t * 0.7 + k) * 0.012, -dir + Math.sin(t * 0.31 + k * 2) * 0.012, Math.sin(t * 0.43 + k * 1.7) * 0.045 - 0.05, 'YXZ')); p.pos.copy(off).applyAxisAngle(YUP, -dir).add(base); p.pos.y += Math.sin(t * 0.6 + k * 3) * 0.7; p.q.copy(q); p.vel.set(Math.sin(dir) * v, 0, -Math.cos(dir) * v); axes(p); p.vh.copy(p.vel).normalize(); p.rpos.copy(p.pos); p.rq.copy(p.q); p.alpha = 0.05; p.V = v; p.w.set(0, 0, Math.sin(t * 0.43 + k) * 0.1); };
    put(S.lead, _p2.set(0, 0, 0), 0); put(S.mates[0], _p2.set(30, 3, 21), 1); put(S.mates[1], _p2.set(-28, 6, 27), 2);
    const J = S.lead.jet, port = innerWidth < innerHeight; S.a = damp(S.a, S.drag, 6, dt); const az = lerp(0.74 + Math.sin(t * 0.09) * 0.10, 0.9 + t * 0.08, S.h) + S.a, el = lerp(0.13 + Math.sin(t * 0.07) * 0.03, 0.24, S.h), open = UI.el.classList.contains('show'), cw = open && !port ? UI.el.offsetWidth / innerWidth : 0, ch = open && port ? UI.el.offsetHeight / innerHeight : 0, d = Math.max(J.len / (0.384 * camera.aspect * (1 - cw)), J.len * 0.62 / (0.384 * (1 - ch))) * lerp(0.68, 0.61, S.h), a = dir + az; S.side = damp(S.side === undefined ? cw / 2 : S.side, cw / 2, 7, dt); S.up = damp(S.up === undefined ? -ch / 2 : S.up, -ch / 2, 7, dt); // the jet sits in the middle of whatever the menu leaves free
    camera.position.set(Math.sin(a) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(a) * Math.cos(el) * d).add(base); camera.near = 1.2; camera.fov = 42; UC.uNF.value.set(1.2, camera.far); camera.lookAt(base);
    const side = S.side, up = S.up + 0.01; camera.updateProjectionMatrix(); camera.setViewOffset(1000, 1000, -side * 1000, -up * 1000, 1000, 1000); camera.updateProjectionMatrix(); for (const p of S.mates) p.view.group.visible = true;
  },

  // ---- a fight ----
  async begin(o) {
    this.state = 'loading'; this.showHud = false; Hud.hide(); UI.loading(o); this.last = o; await new Promise(r => setTimeout(r, 60)); this.wipe(); this.scene3d = null; camera.clearViewOffset(); const tell = async k => { UI.progress(k * 0.7); await new Promise(r => setTimeout(r, 0)); };
    o.cloudSeed = o.cloudSeed || 1 + Math.floor(Math.random() * 40); await this.place(o, tell); const B = this.battle = o.mode === 'net' ? new NetBattle(o) : new Battle(o); B.onMe = (p, first) => { Cam.reset(p); this.spectating = false; if (!first) UI.dead(null); }; const w = this.world = B.build(); this.me = B.me; let i = 0; for (const p of w.planes) { await this.addView(p); UI.progress(0.7 + 0.3 * ++i / w.planes.length); await new Promise(r => setTimeout(r, 0)); }
    Hud.clear(); Hints.begin(); this.acc = 0; this.time = 0; this.slow = 1; this.showHud = true; this.lastTouch = null; Clouds.keep = 0; this.me.tgt = nextTarget(this.me, w, this.me.f); Sound.begin(o); this.state = 'fight'; Net.live = o.mode === 'net'; if (Net.live) B.sync(Net.S); UI.show(null); Input.on = true; Input.drop(); Radio.begin(this); if (!Input.touch) Input.lock(); if (this.onBegin) this.onBegin();
  },
  pause(on) { if (Net.live) { // the others fly on
      if (this.state !== 'fight') return; if (on) { Input.on = false; Input.drop(); Input.unlock(); if (!this.battle.over) this.autofly(0.45); UI.show('pause'); } else { this.hands(); UI.show(null); Input.on = true; Input.drop(); if (!Input.touch) Input.lock(); } return; }
    if (on && this.state === 'fight') { this.state = 'paused'; Input.on = false; Input.drop(); Input.unlock(); UI.show('pause'); Sound.hush(true); } else if (!on && this.state === 'paused') { this.state = 'fight'; UI.show(null); Input.on = true; Input.drop(); if (!Input.touch) Input.lock(); Sound.hush(false); } },
  async leave(to = 'title') { if (to !== 'room') Net.quit(); this.showHud = false; Hud.hide(); this.state = 'loading'; Input.on = false; Input.unlock(); UI.loading(null); Sound.end(); Radio.stop(); await new Promise(r => setTimeout(r, 40)); await this.title(); this.state = 'menu'; UI.show(to === 'room' && Net.room ? 'room' : 'title'); },

  hands() { if (this.robot && this.me) { this.me.pilot = null; Cam.aim.copy(this.me.f); } this.robot = null; },
  // online: a different jet is yours now
  take(p) { this.robot = null; this.me = p; this.spectating = false; UI.dead(null); Cam.reset(p); p.tgt = nextTarget(p, this.world, p.f); },
  autofly(skill = 0.8, o = {}) { const P = new Pilot(this.me, this.world, skill, { style: 'angles', nerve: 0.8, seed: 3, ...o }); this.robot = P; return P; },
  // what happened in the last step: tell the effects, the HUD, the sound and the radio
  events() {
    const w = this.world, me = this.me, B = this.battle; for (const e of w.ev) {
      B.event(e); Sound.event(e, this); Radio.event(e, this);
      switch (e.t) {
        case 'hit': if (e.how === 'gun') FX.hit(e.pos, e.p.vel); if (e.p === me) { Hud.hurt(e.by ? e.by.pos : e.pos); Cam.shake = Math.min(1.2, Cam.shake + (e.how === 'missile' ? 1 : 0.28)); Gfx.eyes.hurt = Math.min(1, Gfx.eyes.hurt + e.dmg / 60); Input.rumble(0.8, 0.5, 120); } if (e.by === me) { Hud.hitT = 0.22; Hud.hitKill = false; } break;
        case 'claim': FX.hit(e.pos, e.p.vel); if (e.by === me) { Hud.hitT = 0.22; Hud.hitKill = false; } break;
        case 'launch': { const at = _p1.copy(e.m.pos); FX.flash(at, 7, [60, 36, 18], 0.12, e.p.vel); for (let i = 0; i < 4; i++) FX.puff({ x: at.x, y: at.y, z: at.z, vx: e.p.vel.x * 0.75, vy: e.p.vel.y * 0.75, vz: e.p.vel.z * 0.75, drag: 1.2, r: 1.2, grow: 4, life: 1, kind: 2, c: 0.9, a: 0.6 }); e.m.trail = FX.trail('msl'); if (e.p === me) { Cam.shake = Math.max(Cam.shake, 0.4); Input.rumble(0.3, 0.8, 160); } break; }
        case 'mslEnd': if (e.m.trail) e.m.trail.on = false; break;
        case 'boom': FX.boom(e.pos, e.vel, e.size); this.thump(e.pos, 1); break;
        case 'splash': if (e.pos.distanceToSquared(camera.position) < 2.2e6) FX.ground(e.pos, e.water, 0.8); break;
        case 'kill': Hud.kill(e, me); if (e.burst || e.how === 'ground') { FX.wreck(e.pos, e.vel, clamp(e.p.jet.len / 15, 0.6, 1.3)); this.thump(e.pos, 1.6); } else FX.boom(e.pos, e.vel, 0.7); if (!e.p.jet.drone && e.how !== 'ground' && e.how !== 'bump' && Math.random() < 0.7) FX.chute(e.pos, e.vel);
          if (e.by === me) { Hud.hitKill = true; Hud.hitT = 0.5; const solo = !e.helped.length; Hud.pop('Splash ' + e.p.name, e.how === 'ground' ? 'Flew into the ground trying to shake you' : e.how === 'missile' ? 'Missile kill' : 'Gun kill', HC.white); this.bump('kills'); } else if (e.helped.includes(me)) Hud.pop('Assist', e.p.name + ' went down', HC.friend);
          if (e.p === me) { this.spectating = true; Cam.orbit = Math.atan2(camera.position.x - e.pos.x, camera.position.z - e.pos.z); Cam.dead = 0; this.grave = e.pos.clone(); this.killer = e.by; UI.dead(e); Gfx.eyes.hurt = 1; } break;
        case 'crash': FX.wreck(e.pos, v3(0, 30, 0), 1); FX.ground(e.pos, groundAt(e.pos.x, e.pos.z) < 0.01, 3.2); this.thump(e.pos, 1.4); break; case 'burst': FX.wreck(e.pos, e.vel, 1); this.thump(e.pos, 1.2); break;
        case 'fooled': if (e.q === me) Hud.note('Flares worked', HC.good, 1.6); break;
        case 'over': this.finish(e.winner); break;
      } } w.ev.length = 0;
  },
  thump(p, k) { const d = p.distanceTo(camera.position); if (d < 700) Cam.shake = Math.min(1.5, Cam.shake + k * (1 - d / 700) * 0.8); },
  bump(k, n = 1) { const s = store.get('stats', {}); s[k] = (s[k] || 0) + n; store.set('stats', s); },
  finish(winner) { this.slow = Net.live ? 0.6 : 0.3; this.endAt = 3.4; if (this.battle.mode === 'duel') { const d = store.get('aces', {}); if (winner === 0) { d[this.battle.ace.id] = (d[this.battle.ace.id] || 0) + 1; store.set('aces', d); } } else this.bump(winner === this.me.team ? 'wins' : 'losses'); this.bump('fights'); },

  tick(dt) {
    this.time += dt; const w = this.world; if (this.state === 'fight' || this.state === 'paused' && false) {
      const I = this.I = this.auto_ ? this.auto_() : Input.read(), me = this.me, B = this.battle; for (const t of I.taps) this.tap(t); Hints.step(this, I, dt); const ok = me.alive && !this.spectating; if (ok) { if (this.robot && me.pilot) { Cam.aim.copy(this.robot.aim); Cam.lookK = 0; } else Cam.hands(I, me, dt, me.tgt && me.tgt.alive); } if (this.endAt) { this.endAt -= dt; if (this.endAt <= 0) { this.endAt = 0; this.done(); return; } }
      this.acc = Math.min(this.acc + dt * this.slow, STEP * 6); while (this.acc >= STEP) { this.acc -= STEP; if (me.alive && !me.pilot) { Cam.fly(me, I, STEP, w); if (this.wantFlare) { me.ctl.flr = true; } else me.ctl.flr = false; me.ctl.msl = !!this.wantMsl; } B.step(STEP); w.step(STEP); this.wantFlare = false; this.wantMsl = false; this.events(); if (this.state !== 'fight') return; } if (Net.live) Net.frame(dt);
      if (ok && (!me.tgt || !me.tgt.alive)) { me.tgt = nextTarget(me, w, Cam.f); me.lockT = 0; } const R = Math.hypot(me.pos.x - w.cx, me.pos.z - w.cz); this.outside = R > w.R * 0.94; if (R > w.R * 1.12 && me.alive) { Cam.aim.lerp(_p1.set(w.cx - me.pos.x, 0, w.cz - me.pos.z).normalize(), 1 - Math.exp(-2.5 * dt)).normalize(); }
      // clouds between you and them hide them from your eyes and your HUD
      if ((this.eyeN = (this.eyeN || 0) + 1) % 6 === 0) for (const p of w.planes) if (p !== me && p.alive) p.hidden = p.pos.distanceTo(me.pos) < 350 ? 0 : damp(p.hidden || 0, Clouds.between(camera.position, p.pos), 8, 0.1);
    }
    this.draw(dt);
  },
  tap(t) { const me = this.me, w = this.world; switch (t) { case 'missile': if (me.alive) { if (me.locked) this.wantMsl = true; else if (me.msl <= 0) Hud.note('No missiles left: they reload one at a time', HC.warn, 2); else if (!me.tgt) this.tap('next'); else Hud.note('No lock yet: hold the nose near it', HC.ink, 1.6); } break; case 'flare': if (me.alive) { this.wantFlare = true; Hud.seenKeys.flare = (Hud.seenKeys.flare || 0) + 1; store.set('hints', Hud.seenKeys); } break; case 'next': me.tgt = nextTarget(me, w, Cam.look, me.tgt); me.lockT = 0; Sound.ui('tick'); break; case 'view': Cam.view = (Cam.view + 1) % 3; Cam.snap = false; break; case 'pause': this.pause(true); break; default: if (t.startsWith('order')) { const r = this.battle.order(+t[5]); if (r) { Hud.note({ attack: 'Wingmen: attack my target', cover: 'Wingmen: cover me', form: 'Wingmen: form up', free: 'Wingmen: free to engage' }[r.o], HC.friend, 2); Radio.order(r); } } } },

  // put everything where it is right now, between two steps, and draw
  draw(dt) {
    const w = this.world, me = this.me, x = this.state === 'fight' ? this.acc : 0, playing = this.state === 'fight' || this.state === 'paused', still = this.state === 'paused'; U.uTime.value += still ? 0 : dt; if (this.scene3d) this.drawTitle(dt);
    else if (w) for (const p of w.planes) { p.rpos = (p.rpos || v3()).copy(p.pos).addScaledVector(p.vel, x); p.rq = (p.rq || new Q4()).copy(p.q); const l = p.w.length(); if (l > 1e-4) p.rq.multiply(_dq.setFromAxisAngle(_a.copy(p.w).multiplyScalar(1 / l), l * x)); }
    if (playing && w && !still) { if (this.spectating && this.grave) Cam.mourn(this.killerWreck() || this.grave, this.killer && this.killer.alive ? this.killer.pos : null, dt); else if (me) Cam.place(me, me.rpos, me.rq, dt, me.tgt && me.tgt.alive ? me.tgt : null); }
    { const c = playing && !!me && me.alive && !this.spectating && Cam.view === 2 && !me.jet.drone; if (c || Cockpit.on) Cockpit.update(this, c, c ? me.rq : null); if (me && me.view) for (const L of me.view.lods) if (L.parts.glass) L.parts.glass.m.visible = !c; if (me && me.view) me.view.u.uCabin.value = c ? 1.75 : 0; }
    const cam = camera.position, tiny = Math.tan(camera.fov * DEG / 2); let mi = 0; FX.extra = FX.extra || []; FX.extra.length = 0;
    if (w) for (const p of w.planes) { const v = p.view; if (!v) continue; const d = p.rpos.distanceTo(cam), hero = p === me && playing || p === this.hero && !!this.scene3d; v.hero = hero; const vis = hero ? 1 : playing ? bigger(d) : 1; if ((this.eyeN + p.id) % 8 === 0 || v.lit === undefined) v.lit = sunAt(p.pos.x, p.pos.y, p.pos.z) * this.cloudLit(p.pos); const sp = p.pos, sq = p.q; p.pos = p.rpos; p.q = p.rq; v.update(p, still ? 0 : dt, d * tiny / 0.6, vis); p.pos = sp; p.q = sq; if (!still) v.fx.update(p, dt, d);
      // missiles still on their rails
      const I = v.model.info; if (!p.gone && p.alive && d < 900 && I.msl && !I.bay) { let k = 0; for (const m of I.msl) for (const s of [1, -1]) { if (k < p.rails.length && p.rails[k] && mi < 400) { _p1.set(m[0] * s, m[1], m[2]).multiplyScalar(vis).applyQuaternion(p.rq).add(p.rpos); FX.mM.setMatrixAt(mi++, _m4.compose(_p1, p.rq, _p2.setScalar(1.25 * vis))); } k++; } }
      if (p.gunOn && p.alive && d < 3500) { _p1.set(...v.fx.gunAt).applyQuaternion(p.rq).add(p.rpos); FX.extra.push({ p: _p1.clone(), r: 1.7 + Math.random() * 1.6, c: GUNS[p.jet.gun].coil ? [20, 40, 90] : [70, 42, 18], a: Math.random() < 0.75 ? 1 : 0.2 }); } }
    if (w) for (const m of w.missiles) { if (mi >= 418) break; _p1.copy(m.pos).addScaledVector(m.vel, x); _m4.lookAt(_p2.set(0, 0, 0), m.dir, YUP); _dq.setFromRotationMatrix(_m4); const k = 1.4 + ss(200, 1800, _p1.distanceTo(cam)) * 2; FX.mM.setMatrixAt(mi++, _m4.compose(_p1, _dq, _p2.setScalar(k))); if (m.trail && !still) m.trail.add(_p3.copy(_p1).addScaledVector(m.dir, -1.8).clone(), m.burn ? 1 : 0.28); } FX.mM.count = mi; FX.mM.visible = mi > 0; if (mi) FX.mM.instanceMatrix.needsUpdate = true;
    if (w && !still) { for (const f of w.flares) { if (!f.trail) f.trail = FX.trail('flare'); f.trail.add(f.pos.clone(), clamp(f.heat, 0, 1)); } this.flareTrails(w); }
    FX.update(still ? 0 : dt * (playing ? this.slow : 1), playing ? w : null, cam, p => p.team === 0 ? [34, 17, 5] : [9, 30, 8]);
    const e = Gfx.eyes, rf = settings.reduceFlash; e.black = damp(e.black, me && me.alive && playing ? 0.8 * ss(0.4, 1.05, me.black) : 0, 8, dt); e.red = damp(e.red, me && playing ? me.red : 0, 6, dt); e.hurt = Math.max(0, e.hurt - dt * 1.6); e.flash = 0; e.blur = damp(e.blur, me && playing && me.alive && !rf && Cam.view !== 2 ? 0.05 * ss(230, 420, me.V) + 0.035 * me.abk : 0, 4, dt); const inC = me && playing ? Clouds.at(cam.x, cam.y, cam.z) : 0; this.inCloud = damp(this.inCloud || 0, inC, 5, dt);
    Sound.frame(this, dt); Radio.frame(dt); if (this.silent) return; const hv = me && playing && me.alive ? me.view : this.hero && this.scene3d ? this.hero.view : null; if (hv && Gfx.q.shadow) Shade.draw(hv); else Shade.on = false; Gfx.frame(dt); if (Hud.x) Hud.draw(this, dt);
  },
  flareTrails(w) { if (!this.fl) this.fl = new Set(); for (const f of w.flares) this.fl.add(f); for (const f of this.fl) if (f.t > 3.75) { if (f.trail) f.trail.on = false; this.fl.delete(f); } },
  killerWreck() { return this.me && this.me.wreck ? this.me.pos : null; },
  cloudLit(p) { const S = Clouds.sky; if (!S || p.y > S.top) return 1; const s = Gfx.sun, y = Math.max(0, S.base + 250 - p.y) / Math.max(0.16, s.y); return clamp(1 - Clouds.at(p.x + s.x * y, S.base + 260, p.z + s.z * y) * 0.75 - Clouds.at(p.x, p.y, p.z) * 0.5, 0.15, 1); },
  done() { this.state = 'over'; this.showHud = false; Hud.hide(); Input.on = false; Input.unlock(); Sound.over(this.battle.over.winner); UI.results(this.battle); },

  loop(now) { requestAnimationFrame(t => this.loop(t)); const dt = clamp((now - (this.was || now)) / 1000, 0, 0.1); this.was = now; if (!dt) return; this.pace(dt); try { this.tick(dt); } catch (e) { if (!this.broke) { this.broke = true; console.error(e); } } },
  // too slow for a while: draw fewer pixels; still too slow: a simpler picture. Never the other way during a fight
  pace(dt) { if (document.hidden || this.state === 'loading' || this.state === 'boot') return; this.ft = lerp(this.ft || 0.016, dt, 0.05); this.slowT = this.ft > 1 / 50 ? (this.slowT || 0) + dt : 0; if (this.slowT > 1.6 && (this.auto || settings.quality === 'auto')) { this.slowT = -1; this.ft = 0.016; if (Gfx.scale > 0.62) { Gfx.scale *= 0.85; Gfx.resize(); } else { const next = { ultra: 'high', high: 'medium', medium: 'low' }[Gfx.name]; if (next) { Gfx.scale = 1; Gfx.setQuality(next); if (!QUALITY[next].fine && LAND.map) loadLand(LAND.map, Gfx.sun, false); } } } }
};
window.game = Game;
