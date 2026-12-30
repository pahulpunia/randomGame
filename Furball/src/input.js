/* What the player's hands are doing, whatever they hold: mouse and keyboard, a controller, or a phone. Input.read() gives the same answer
   for all of them; pilot.js turns it into flying. The mouse (or a stick) moves an aim point and the jet flies itself there. */
'use strict';
const KEYS = { boost: ['KeyW', 'ShiftLeft', 'ShiftRight'], brake: ['KeyS'], rollL: ['KeyA'], rollR: ['KeyD'], yawL: ['KeyQ'], yawR: ['KeyE'], hard: ['KeyG'], look: ['KeyR'], free: ['KeyC'], map: ['KeyM'], drop: ['Space', 'KeyX'], score: ['Tab'], orders: ['KeyZ'], up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] };
const TAPS = { KeyF: 'flare', KeyT: 'next', KeyV: 'view', KeyG: 'mark', KeyH: 'hold', KeyR: 'lase', KeyX: 'missile', Space: 'missile', Digit1: 'order1', Digit2: 'order2', Digit3: 'order3', Digit4: 'order4', Digit5: 'order5', Digit6: 'order6', Digit7: 'order7' };
const Input = {
  ring: false,      // (is there somebody to give orders to in a battle on the ground? Then the D-pad's left opens the ring)
  on: false, keys: new Set(), taps: new Set(), dx: 0, dy: 0, cx: 0, cy: 0, loose: false, lmb: false, rmb: false, mmb: false, wheel: 0, touch: false, pad: null, kind: 'mouse', had: false, cold: false, ask: false, got: false, want: false, leaving: false, tries: 0, stick: { x: 0, y: 0, id: null }, held: {}, padWas: [], tx: 0, ty: 0,
  init(el) {
    this.el = el; const kill = e => { e.preventDefault(); };
    addEventListener('keydown', e => { if (!this.on || e.target.matches && e.target.matches('input, select, textarea')) return; if (e.ctrlKey || e.metaKey || e.altKey && e.code !== 'AltLeft') return; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) kill(e); if (!e.repeat) { if (TAPS[e.code]) this.taps.add(TAPS[e.code]); this.kind = 'mouse'; } this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.drop());
    el.addEventListener('mousedown', e => { if (!this.on) return; this.kind = 'mouse'; if (document.pointerLockElement !== el && !this.touch) { this.lock(); if (!this.noLock) return; } if (e.button === 0) this.lmb = true; if (e.button === 2) { this.rmb = true; this.taps.add('alt'); } if (e.button === 1) { this.taps.add('next'); kill(e); } });
    addEventListener('mouseup', e => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; }); el.addEventListener('contextmenu', kill);
    addEventListener('mousemove', e => { if (this.on && !this.touch && document.pointerLockElement !== el) { // not captured (yet, or ever): fly towards the cursor
        this.cx = clamp(e.clientX / innerWidth * 2 - 1, -0.92, 0.92); this.cy = clamp(e.clientY / innerHeight * 2 - 1, -0.86, 0.86); this.loose = true; this.kind = 'mouse'; return; }
      if (!this.on || document.pointerLockElement !== el) return; // some browsers send one huge jump now and then: leave it out
      if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; this.dx += e.movementX; this.dy += e.movementY; this.kind = 'mouse'; });
    addEventListener('wheel', e => { if (this.on) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    // (it comes and goes a moment after it was asked for. So: only a mouse that was captured and that nobody let go of pauses the game, and one that arrives when a menu is open already is let go of)
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === el, had = this.got, left = this.leaving; this.got = l; document.body.classList.toggle('locked', l);
      if (l) { this.had = true; this.ask = this.noLock = this.loose = false; this.tries = 0; if (!this.want) this.unlock(); return; }
      this.leaving = false; this.drop(); if (left) { if (this.want) this.lock(); } else if (had && this.on && this.onUnlock) this.onUnlock(); });
    document.addEventListener('pointerlockerror', () => { // refused: nothing was clicked lately, or Esc was only just pressed (ask for a click), or this page never gets it (steer by the mouse's place instead)
      if (document.pointerLockElement === el) return; if (this.had || this.cold) { this.ask = true; if (this.on && ++this.tries < 4) setTimeout(() => { if (this.on) this.lock(); }, 450); } else this.noLock = true; });
    this.initTouch(); if (matchMedia('(hover: none) and (pointer: coarse)').matches) { this.touch = true; this.kind = 'touch'; document.body.classList.add('touch'); }
  },
  // (the ordinary pointer movement, not raw counts: those are wildly fast on a gaming mouse)
  lock() { this.want = true; if (this.touch || this.noLock || document.pointerLockElement === this.el) return; const a = navigator.userActivation; this.cold = !!a && !a.isActive; try { const p = this.el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { this.noLock = true; } },
  unlock() { this.want = false; this.leaving = true; if (document.pointerLockElement) document.exitPointerLock(); else this.leaving = false; },
  drop() { this.loose = false; this.keys.clear(); this.lmb = this.rmb = false; this.held = {}; this.stick.x = this.stick.y = 0; this.stick.id = null; },
  key(n) { return KEYS[n].some(k => this.keys.has(k)); },

  // ---- phone: left thumb steers or drives (the stick appears where you put it), buttons on the right; in a tank the right side aims by dragging ----
  initTouch() {
    const root = document.getElementById('touch'); if (!root) return; const st = document.getElementById('stick'), nub = st.firstElementChild, zone = document.getElementById('steer'); let ox = 0, oy = 0;
    addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } this.kind = 'touch'; }, { passive: true });
    zone.addEventListener('pointerdown', e => { if (this.stick.id !== null) return; this.stick.id = e.pointerId; zone.setPointerCapture(e.pointerId); ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.classList.add('on'); });
    const move = e => { if (e.pointerId !== this.stick.id) return; let x = (e.clientX - ox) / 62, y = (e.clientY - oy) / 62; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; ox += (l - 1) * 62 * x * 0.5; oy += (l - 1) * 62 * y * 0.5; } this.stick.x = x; this.stick.y = y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, end = e => { if (e.pointerId !== this.stick.id) return; this.stick.id = null; this.stick.x = this.stick.y = 0; nub.style.transform = ''; st.classList.remove('on'); };
    zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    // the buttons change with what you sit in (UI.pads), so one ear for all of them. A finger that slides while it holds the trigger still aims
    const down = new Map(), aim = document.getElementById('aim'), slide = (e, d) => { this.tx += e.clientX - d.x; this.ty += e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; };
    root.addEventListener('pointerdown', e => { const b = e.target.closest('button[data-k]'); if (!b) return; e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); const k = b.dataset.k, hold = 'hold' in b.dataset; down.set(e.pointerId, { b, k, hold, x: e.clientX, y: e.clientY, drag: 'drag' in b.dataset }); if (hold) this.held[k] = true; if (!hold || 'tap' in b.dataset) this.taps.add(k); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) {} });
    const up = e => { const d = down.get(e.pointerId); if (!d) return; down.delete(e.pointerId); d.b.classList.remove('on'); if (d.hold) this.held[d.k] = false; }; root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('pointermove', e => { const d = down.get(e.pointerId); if (d && d.drag) slide(e, d); }); root.addEventListener('contextmenu', e => e.preventDefault());
    let a = null; aim.addEventListener('pointerdown', e => { if (a) return; a = { id: e.pointerId, x: e.clientX, y: e.clientY }; aim.setPointerCapture(e.pointerId); }); aim.addEventListener('pointermove', e => { if (a && e.pointerId === a.id) slide(e, a); }); const off = e => { if (a && e.pointerId === a.id) a = null; }; aim.addEventListener('pointerup', off); aim.addEventListener('pointercancel', off);
  },
  // ---- controller ----
  gamepad() {
    let g = null; try { for (const q of navigator.getGamepads ? navigator.getGamepads() : []) if (q && q.connected && q.mapping === 'standard') { g = q; break; } } catch (e) {} if (!g) { this.pad = null; return null; }
    const dead = v => { const a = Math.abs(v); return a < 0.13 ? 0 : Math.sign(v) * Math.pow((a - 0.13) / 0.87, 1.5); }, b = i => g.buttons[i] ? g.buttons[i].value : 0, was = this.padWas, tap = (i, n) => { const on = b(i) > 0.5; if (on && !was[i]) this.taps.add(n); was[i] = on; };
    const P = { x: dead(g.axes[0]), y: dead(g.axes[1]), lx: dead(g.axes[2]), ly: dead(g.axes[3]), boost: b(7), brake: b(6), gun: b(0) > 0.5, drop: b(1) > 0.5, hard: b(10) > 0.5, rollL: b(4) > 0.5, rollR: b(5) > 0.5, orders: b(14) > 0.5 && !!this.ring, look: b(3) > 0.5 && (this.yT = (this.yT || 0) + 1) > 16 }; if (b(3) <= 0.5) { if (this.yT && this.yT <= 16) this.taps.add('next'); this.yT = 0; }
    tap(1, 'missile'); tap(10, 'mark'); tap(2, 'flare'); tap(11, 'view'); tap(12, 'order1'); tap(15, 'order2'); tap(13, 'order3'); if (!this.ring) tap(14, 'order4'); tap(9, 'pause'); if (P.x || P.y || P.boost > 0.3 || P.brake > 0.3 || P.gun) this.kind = 'pad'; this.pad = g; return P;
  },
  rumble(a, b, ms) { const g = this.pad, v = g && g.vibrationActuator; if (v && this.kind === 'pad') try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: b }); } catch (e) {} },

  // one answer for all of them. ax, ay: how far to swing the aim this frame (radians); sx, sy: a stick held over
  read() {
    const s = settings.sens, inv = settings.invertY ? -1 : 1, P = this.gamepad(), k = 2 * Math.tan(camera.fov * DEG / 2) / innerHeight * 1.15 * s, h = this.held, o = { ax: this.dx * k, ay: -this.dy * k * inv, sx: 0, sy: 0, lx: 0, ly: 0, wheel: this.wheel, px: this.dx, py: this.dy };
    this.dx = this.dy = this.wheel = 0; if (this.tx || this.ty) o.drag = [this.tx * k * 1.25, -this.ty * k * 1.25 * inv]; this.tx = this.ty = 0; o.sx = (this.key('right') ? 1 : 0) - (this.key('left') ? 1 : 0); o.sy = ((this.key('up') ? 1 : 0) - (this.key('down') ? 1 : 0)) * inv;
    if (P) { o.sx += P.x * s; o.sy += P.y * -inv * s; o.lx = P.lx; o.ly = -P.ly; } o.sx += this.stick.x * 1.05; o.sy += -this.stick.y * inv * 1.05;
    // the same stick for driving: forwards is forwards, whatever climbing is set to
    o.mx = (this.key('right') ? 1 : 0) - (this.key('left') ? 1 : 0) + this.stick.x + (P ? P.x : 0); o.my = (this.key('up') ? 1 : 0) - (this.key('down') ? 1 : 0) - this.stick.y - (P ? P.y : 0);
    o.boost = this.key('boost') || !!h.boost || P && P.boost > 0.3; o.brake = this.key('brake') || !!h.brake || P && P.brake > 0.3; o.roll = (this.key('rollR') || P && P.rollR ? 1 : 0) - (this.key('rollL') || P && P.rollL ? 1 : 0); o.yaw = (this.key('yawR') ? 1 : 0) - (this.key('yawL') ? 1 : 0); o.slide = (this.key('rollR') ? 1 : 0) - (this.key('rollL') ? 1 : 0); o.rise = (h.rise || P && P.rollR ? 1 : 0) - (h.sink || P && P.rollL ? 1 : 0);      // (a helicopter: sideways, and up or down)
    
    // for somebody who flies by hand (stick.js, cyclic.js): the throttle pushed forwards or pulled back, the burner, the air brake, turning the head
    o.lever = clamp((this.keys.has('KeyW') || h.boost ? 1 : 0) - (this.keys.has('KeyS') || h.brake ? 1 : 0) + (P ? P.boost - P.brake : 0), -1, 1); o.burn = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); o.airbrake = this.keys.has('KeyB'); o.peek = this.rmb;
    o.gun = this.lmb || !!h.gun || P && P.gun; o.hard = this.key('hard') || !!h.hard || P && P.hard; o.look = this.key('look') || !!h.look || P && P.look; o.free = this.key('free'); o.map = this.key('map') || !!h.map; o.loose = this.key('drop') || !!h.missile || P && P.drop; o.drop = o.loose || this.rmb; o.score = this.key('score'); o.orders = this.key('orders') || P && P.orders; o.taps = this.taps; this.taps = new Set(); return o;
  }
};
