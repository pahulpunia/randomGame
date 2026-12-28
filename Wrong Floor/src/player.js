/* Wrong Floor: you. Input (keyboard and mouse with pointer lock; on a phone a stick on the left, look on the right and
   buttons), walking, sprinting (stamina), crouching, peeking round corners (Q / E held: the head goes out sideways up to
   LEAN m, as far as the walls let it, and the view tilts; leanX / leanZ is how far it really is), the phone's light
   (battery), footsteps and the noise they make, calm, and using things (the nearest thing in front of you within
   reach: `target`).
   Noise radii (metres of walking): crouch 1.2, walk 5.5, sprint 14, a splash 11; carpet takes a quarter off, nearby
   steam three quarters. */
'use strict';
const Input = (() => {
  const keys = {}, look = { dx: 0, dy: 0 }, stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, mag: 0 }, lookTouch = { id: null, x: 0, y: 0 };
  const taps = [];   // one-off presses: 'use', 'light', 'crouch', 'chalk', 'pause'
  const canvas = Gfx.canvas;
  let active = false;
  addEventListener('keydown', e => {
    if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return; }
    keys[e.code] = true;
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { taps.push('use'); keys.Use = true; }
    if (e.code === 'KeyF') taps.push('light');
    if (e.code === 'KeyG') taps.push('chalk');
    if (e.code === 'KeyC') taps.push('crouch');
    if (e.code === 'Escape' || e.code === 'KeyP') taps.push('pause');
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (!keys.KeyE && !keys.Enter && !keys.Space) keys.Use = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { look.dx += e.movementX; look.dy += e.movementY; } });
  canvas.addEventListener('click', () => { if (active) lock(); });
  // pointer lock: ask for raw mouse movement, fall back to plain; browsers refuse without a click or key press (fine)
  function lock() {
    if (IS_TOUCH || !canvas.requestPointerLock || document.pointerLockElement === canvas) return;
    const plain = () => { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* refused */ } };
    try { const r = canvas.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(e => { if (e && e.name === 'NotSupportedError') plain(); }); } catch (e) { plain(); }
  }
  function unlock() { if (document.pointerLockElement && document.exitPointerLock) try { document.exitPointerLock(); } catch (e) {} }
  // touch: left half walks, right half looks; buttons handle their own touches
  const pad = document.getElementById('pad'), knob = document.getElementById('knob');
  addEventListener('touchstart', e => {
    if (!active) return;
    for (const t of e.changedTouches) {
      if (t.target.closest && t.target.closest('button, .screen, #note')) continue;
      if (t.clientX < innerWidth * 0.45 && stick.id === null) { Object.assign(stick, { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0, mag: 0 }); pad.style.left = t.clientX + 'px'; pad.style.top = t.clientY + 'px'; pad.classList.add('on'); }
      else if (lookTouch.id === null) Object.assign(lookTouch, { id: t.identifier, x: t.clientX, y: t.clientY });
    }
  }, { passive: true });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === stick.id) {
        const dx = t.clientX - stick.x0, dy = t.clientY - stick.y0, len = Math.hypot(dx, dy), m = Math.min(1, len / 56), k = m / (len || 1);
        stick.x = dx * k; stick.y = dy * k; stick.mag = m; knob.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; pad.classList.toggle('run', m > 0.93);
      } else if (t.identifier === lookTouch.id) { look.dx += (t.clientX - lookTouch.x) * 2.4; look.dy += (t.clientY - lookTouch.y) * 2.4; lookTouch.x = t.clientX; lookTouch.y = t.clientY; }
    }
  }, { passive: true });
  const touchEnd = e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = stick.mag = 0; pad.classList.remove('on', 'run'); knob.style.transform = ''; } if (t.identifier === lookTouch.id) lookTouch.id = null; } };
  addEventListener('touchend', touchEnd); addEventListener('touchcancel', touchEnd);
  for (const b of document.querySelectorAll('[data-tap]')) {
    const fire = e => { e.preventDefault(); e.stopPropagation(); taps.push(b.dataset.tap); };
    b.addEventListener('touchstart', fire, { passive: false }); b.addEventListener('mousedown', e => { if (!IS_TOUCH) fire(e); });
  }
  // buttons held down (peeking): a key of their own while a finger is on them
  for (const b of document.querySelectorAll('[data-hold]')) {
    const on = v => e => { e.preventDefault(); e.stopPropagation(); keys[b.dataset.hold] = v; b.classList.toggle(b.dataset.tap ? 'held' : 'on', v); };   // (the hand button is both: tapped, and held to turn a valve)
    b.addEventListener('touchstart', on(true), { passive: false }); b.addEventListener('touchend', on(false)); b.addEventListener('touchcancel', on(false));
  }
  // use held down (turning a valve): E, Enter or Space (keys.Use stays on while one is held, even after main.js clears
  // KeyE so you don't peek), or a finger on the hand button
  return { keys, look, stick, taps, lock, unlock, get using() { return !!(keys.Use || keys.UseTouch); }, get active() { return active; }, set active(v) { active = v; if (!v) { stick.id = null; stick.x = stick.y = stick.mag = 0; pad.classList.remove('on', 'run'); lookTouch.id = null; } }, take() { return taps.splice(0); }, clear() { taps.length = 0; look.dx = look.dy = 0; } };
})();

const Player = (() => {
  const P = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: false, crouchT: 0, stamina: 1, exhausted: false, restT: 0, calm: 1, battery: 1, flash: false,
    fuses: 0, stepAcc: 0, bob: 0, moving: 0, sprinting: false, light: 0, hidden: false, adrenaline: 0, target: null, eye: 1.62, auto: null, shake: 0, flashFlicker: 0,
    lean: 0, leanK: 0, leanX: 0, leanZ: 0, roll: 0, turning: null, pushT: 0 };
  const EYE = 1.62, EYE_LOW = 0.98, LEAN = 0.42;
  P.facingT = T => { const dx = T.x - P.x, dz = T.z - P.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz) / d; };
  function reset(L, keep) {
    Object.assign(P, { x: L.start.x, z: L.start.z, yaw: L.start.yaw, pitch: 0, vx: 0, vz: 0, crouch: false, crouchT: 0, stamina: 1, exhausted: false, fuses: 0, stepAcc: 0, adrenaline: 0, target: null, auto: null, shake: 0, lean: 0, leanK: 0, leanX: 0, leanZ: 0, roll: 0 });
    if (!keep) { P.calm = 1; P.battery = 1; }
    P.turning = null; P.pushT = 0;
    P.calm = Math.max(P.calm, 0.75); P.flash = L.def.kind !== 'rooms' && P.battery > 0.05;
  }
  // one fixed step of moving. G: the game (level, noise(), surface...)
  function update(dt, G) {
    const L = G.L, def = L.def, k = Input.keys, s = Input.stick;
    // looking
    const sens = 0.0023 * SETTINGS.sens;
    P.yaw -= Input.look.dx * sens; P.pitch = clamp(P.pitch - Input.look.dy * sens * (SETTINGS.invertY ? -1 : 1), -1.35, 1.35); Input.look.dx = Input.look.dy = 0;
    const locked = document.pointerLockElement === Gfx.canvas;
    if (!locked) { if (k.ArrowLeft) P.yaw += 2.2 * dt; if (k.ArrowRight) P.yaw -= 2.2 * dt; }
    // wanting to move
    let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - s.y, st = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + s.x;
    if (locked) st += (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
    if (P.auto) { f = P.auto.f; st = 0; }
    const l = Math.hypot(f, st); if (l > 1) { f /= l; st /= l; }
    const moving = l > 0.1;
    const wantRun = (k.ShiftLeft || k.ShiftRight || s.mag > 0.93 || (P.auto && P.auto.run)) && moving && f > 0.2;
    if (wantRun && P.crouch) P.crouch = false;
    P.sprinting = wantRun && !P.exhausted && P.stamina > 0;
    if (P.sprinting) { P.stamina -= dt / (P.adrenaline > 0 ? 10 : 7.5); P.restT = 0; if (P.stamina <= 0) { P.stamina = 0; P.exhausted = true; } }
    else { P.restT += dt; if (P.restT > 0.8) P.stamina = Math.min(1, P.stamina + dt / (moving ? 5 : 3.5)); if (P.stamina > 0.4) P.exhausted = false; }
    P.adrenaline = Math.max(0, P.adrenaline - dt);
    P.crouchT += ((P.crouch ? 1 : 0) - P.crouchT) * Math.min(1, dt * 9);
    const speed = P.auto ? P.auto.speed : P.crouch ? 1.25 : P.sprinting ? 4.6 * (P.adrenaline > 0 ? 1.08 : 1) : P.exhausted ? 2.1 : 2.4;
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    const tvx = (-sy * f + cy * st) * speed, tvz = (-cy * f - sy * st) * speed, acc = moving ? 12 : 16;
    P.vx += (tvx - P.vx) * Math.min(1, dt * acc); P.vz += (tvz - P.vz) * Math.min(1, dt * acc);
    // move, a few small steps so thin walls can't be skipped
    const ox = P.x, oz = P.z, n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / 0.07)), p = { x: P.x, z: P.z };
    for (let i = 0; i < n; i++) { p.x += P.vx * dt / n; p.z += P.vz * dt / n; L.resolve(p, PLAYER_R); }
    P.x = p.x; P.z = p.z;
    const moved = Math.hypot(P.x - ox, P.z - oz);
    P.moving = moved / dt;
    // head bob and footsteps
    P.bob += moved * (P.sprinting ? 2.1 : 2.5);
    P.stepAcc += moved;
    const stride = P.crouch ? 0.55 : P.sprinting ? 0.95 : 0.72;
    if (P.stepAcc > stride) {
      P.stepAcc -= stride;
      const splash = L.puddleAt(P.x, P.z) > 0.5, loud = P.crouch ? 0.15 : P.sprinting ? 1 : 0.55;
      Sound.step(def.surface, loud, splash);
      let r = P.crouch ? 1.2 : P.sprinting ? 14 : 5.5;
      if (def.surface === 'carpet') r *= 0.75;
      if (splash) r = Math.max(r, P.crouch ? 6 : 11);
      if (G.steamNear(P.x, P.z)) r *= 0.25;
      G.noise(P.x, P.z, r, 'step');
    }
    // peeking: Q / E (E stops peeking when it uses something, main.js), the phone's two buttons; not while running
    const want = P.auto || P.sprinting ? 0 : (k.KeyQ || k.PeekL ? -1 : 0) + (k.KeyE || k.PeekR ? 1 : 0);
    P.lean += (want - P.lean) * Math.min(1, dt * 7); if (Math.abs(P.lean) < 0.003) P.lean = 0;
    // the head goes out to the side as far as it can without going into a wall
    const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), out = P.lean * LEAN;
    let got = 0;
    for (let i = 1; i <= 6; i++) { const t = out * i / 6; if (L.solidAt(P.x + rx * t, P.z + rz * t, 0.14)) break; got = t; }
    P.leanX = rx * got; P.leanZ = rz * got; P.leanK = got / LEAN;
    P.roll = -(0.35 * P.lean + 0.65 * P.leanK) * 0.17;
    P.eye = lerp(EYE, EYE_LOW, P.crouchT) - Math.abs(P.leanK) * 0.06 + Math.sin(P.bob * 2) * (P.sprinting ? 0.045 : 0.025) * clamp(P.moving / 2.4, 0, 1);
    // phone light and battery
    if (P.flash) {
      P.battery = Math.max(0, P.battery - dt * def.battery);
      if (P.battery <= 0) { P.flash = false; G.toast('Your phone died.'); Sound.pickup('deny'); }
    }
    P.flashFlicker = P.battery < 0.08 && P.flash ? (Math.random() < 0.12 ? 0.25 : 1) : 1;
    P.light = L.lightAt(P.x, P.z);
  }
  // what's in front of you to use
  const LABEL = {
    fuse: () => 'Take the fuse', bank: () => 'Take the power bank', note: () => 'Read the note',
    cooler: it => (it.cups > 0 ? `Drink some water (${it.cups} cup${it.cups > 1 ? 's' : ''} left)` : 'The bottle is empty'),
    fusebox: (it, L) => (L.powered ? 'The fuse box hums' : P.fuses > 0 ? `Fit ${P.fuses > 1 ? P.fuses + ' fuses' : 'the fuse'} (${L.fusesIn}/${L.fusesNeeded})` : `Fuse box: ${L.fusesIn} of ${L.fusesNeeded} fuses`),
    exit: (it, L) => (L.powered ? (L.def.kind === 'rooms' ? 'Go through the door' : L.def.n === -2 ? 'Take the lift up' : 'Take the lift down') : L.valvesNeeded ? 'No pressure' : 'No power'),
    valve: it => (it.open ? '' : it.turn > 0 ? `Keep turning the valve (${Math.round(it.turn * 100)}%)` : 'Hold to turn the valve'),
    gauge: (it, L) => (L.powered ? 'The needle is in the green' : `Pressure: ${L.valvesOpen} of ${L.valvesNeeded} valves open`),
  };
  function findTarget(L) {
    const fx = -Math.sin(P.yaw) * Math.cos(P.pitch), fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * Math.cos(P.pitch);
    let best = null, bs = 1e9;
    for (const it of L.items) {
      if (!LABEL[it.type] || it.taken || it.open) continue;
      const dx = it.ix - P.x, dy = it.iy - P.eye, dz = it.iz - P.z, dh = Math.hypot(dx, dz), d = Math.hypot(dh, dy);
      if (dh > 1.75 || d > 2.1) continue;
      const cos = (dx * fx + dy * fy + dz * fz) / (d || 1), lim = d < 0.9 ? 0.55 : 0.82;
      if (cos < lim) continue;
      if (dh > 0.35 && !L.los(P.x, P.z, it.ix - dx / dh * 0.3, it.iz - dz / dh * 0.3)) continue;
      const sc = (1 - cos) * 3 + d * 0.3;
      if (sc < bs) { bs = sc; best = it; }
    }
    P.target = best;
    return best ? LABEL[best.type](best, L) : '';
  }
  return { P, LEAN, reset, update, findTarget };
})();
