/* What the player's hands are doing, whatever they hold: mouse and keyboard, a controller, or a phone. Input.read() gives the same answer
   for all of them; pilot.js turns it into flying. The mouse (or a stick) moves an aim point and the jet flies itself there. */
'use strict';
const KEYS = { boost: ['KeyW', 'ShiftLeft', 'ShiftRight'], brake: ['KeyS'], rollL: ['KeyA'], rollR: ['KeyD'], yawL: ['KeyQ'], yawR: ['KeyE'], hard: ['Space'], look: ['KeyR'], free: ['KeyC'], score: ['Tab'], up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] };
const TAPS = { KeyF: 'flare', KeyT: 'next', KeyV: 'view', KeyX: 'missile', Digit1: 'order1', Digit2: 'order2', Digit3: 'order3', Digit4: 'order4' };
const Input = {
  on: false, keys: new Set(), taps: new Set(), dx: 0, dy: 0, mx: 0, my: 0, lmb: false, mmb: false, wheel: 0, touch: false, pad: null, kind: 'mouse', stick: { x: 0, y: 0, id: null }, held: {}, padWas: [],
  init(el) {
    this.el = el; const kill = e => { e.preventDefault(); };
    addEventListener('keydown', e => { if (!this.on || e.target.matches && e.target.matches('input, select, textarea')) return; if (e.ctrlKey || e.metaKey || e.altKey && e.code !== 'AltLeft') return; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) kill(e); if (!e.repeat) { if (TAPS[e.code]) this.taps.add(TAPS[e.code]); this.kind = 'mouse'; } this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.drop());
    el.addEventListener('mousedown', e => { if (!this.on) return; this.kind = 'mouse'; if (document.pointerLockElement !== el && !this.touch) { this.lock(); if (!this.noLock) return; } if (e.button === 0) this.lmb = true; if (e.button === 2) this.taps.add('missile'); if (e.button === 1) { this.taps.add('next'); kill(e); } });
    addEventListener('mouseup', e => { if (e.button === 0) this.lmb = false; }); el.addEventListener('contextmenu', kill);
    addEventListener('mousemove', e => { if (this.noLock && this.on && !this.touch) { // no mouse capture here: the mouse's distance from the middle works like a stick
        const d = Math.min(innerWidth, innerHeight) * 0.42, f = v => { const a = Math.min(1, Math.max(0, Math.abs(v) / d - 0.06)); return Math.sign(v) * a; }; this.mx = f(e.clientX - innerWidth / 2); this.my = f(e.clientY - innerHeight / 2); this.kind = 'mouse'; return; }
      if (!this.on || document.pointerLockElement !== el) return; // some browsers send one huge jump now and then: leave it out
      if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; this.dx += e.movementX; this.dy += e.movementY; this.kind = 'mouse'; });
    addEventListener('wheel', e => { if (this.on) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === el; document.body.classList.toggle('locked', l); if (!l) { this.drop(); if (this.on && this.onUnlock && !this.leaving) this.onUnlock(); } this.leaving = false; });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    this.initTouch(); if (matchMedia('(hover: none) and (pointer: coarse)').matches) { this.touch = true; this.kind = 'touch'; document.body.classList.add('touch'); }
  },
  lock() { if (this.touch || this.noLock) return; try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(e => { if (e.name === 'NotSupportedError') { const q = this.el.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } }); } catch (e) { this.noLock = true; } },
  unlock() { this.leaving = true; if (document.pointerLockElement) document.exitPointerLock(); else this.leaving = false; },
  drop() { this.keys.clear(); this.lmb = false; this.held = {}; this.stick.x = this.stick.y = 0; this.stick.id = null; },
  key(n) { return KEYS[n].some(k => this.keys.has(k)); },

  // ---- phone: left thumb steers (the stick appears where you put it), buttons on the right ----
  initTouch() {
    const root = document.getElementById('touch'); if (!root) return; const st = document.getElementById('stick'), nub = st.firstElementChild, zone = document.getElementById('steer'); let ox = 0, oy = 0;
    addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } this.kind = 'touch'; }, { passive: true });
    zone.addEventListener('pointerdown', e => { if (this.stick.id !== null) return; this.stick.id = e.pointerId; zone.setPointerCapture(e.pointerId); ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.classList.add('on'); });
    const move = e => { if (e.pointerId !== this.stick.id) return; let x = (e.clientX - ox) / 62, y = (e.clientY - oy) / 62; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; ox += (l - 1) * 62 * x * 0.5; oy += (l - 1) * 62 * y * 0.5; } this.stick.x = x; this.stick.y = y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, end = e => { if (e.pointerId !== this.stick.id) return; this.stick.id = null; this.stick.x = this.stick.y = 0; nub.style.transform = ''; st.classList.remove('on'); };
    zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    for (const b of root.querySelectorAll('button[data-k]')) { const k = b.dataset.k, hold = 'hold' in b.dataset; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); if (hold) this.held[k] = true; else this.taps.add(k); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) {} }); const up = () => { b.classList.remove('on'); if (hold) this.held[k] = false; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault()); }
  },
  // ---- controller ----
  gamepad() {
    let g = null; try { for (const q of navigator.getGamepads ? navigator.getGamepads() : []) if (q && q.connected && q.mapping === 'standard') { g = q; break; } } catch (e) {} if (!g) { this.pad = null; return null; }
    const dead = v => { const a = Math.abs(v); return a < 0.13 ? 0 : Math.sign(v) * Math.pow((a - 0.13) / 0.87, 1.5); }, b = i => g.buttons[i] ? g.buttons[i].value : 0, was = this.padWas, tap = (i, n) => { const on = b(i) > 0.5; if (on && !was[i]) this.taps.add(n); was[i] = on; };
    const P = { x: dead(g.axes[0]), y: dead(g.axes[1]), lx: dead(g.axes[2]), ly: dead(g.axes[3]), boost: b(7), brake: b(6), gun: b(0) > 0.5, hard: b(10) > 0.5, rollL: b(4) > 0.5, rollR: b(5) > 0.5, look: b(3) > 0.5 && (this.yT = (this.yT || 0) + 1) > 16 }; if (b(3) <= 0.5) { if (this.yT && this.yT <= 16) this.taps.add('next'); this.yT = 0; }
    tap(1, 'missile'); tap(2, 'flare'); tap(11, 'view'); tap(12, 'order1'); tap(15, 'order2'); tap(13, 'order3'); tap(14, 'order4'); tap(9, 'pause'); if (P.x || P.y || P.boost > 0.3 || P.brake > 0.3 || P.gun) this.kind = 'pad'; this.pad = g; return P;
  },
  rumble(a, b, ms) { const g = this.pad, v = g && g.vibrationActuator; if (v && this.kind === 'pad') try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: b }); } catch (e) {} },

  // one answer for all of them. ax, ay: how far to swing the aim this frame (radians); sx, sy: a stick held over
  read() {
    const s = settings.sens, inv = settings.invertY ? -1 : 1, P = this.gamepad(), k = 0.00125 * s, h = this.held, o = { ax: this.dx * k, ay: -this.dy * k * inv, sx: 0, sy: 0, lx: 0, ly: 0, wheel: this.wheel };
    this.dx = this.dy = this.wheel = 0; o.sx = (this.key('right') ? 1 : 0) - (this.key('left') ? 1 : 0); o.sy = ((this.key('up') ? 1 : 0) - (this.key('down') ? 1 : 0)) * inv;
    if (P) { o.sx += P.x * s; o.sy += P.y * -inv * s; o.lx = P.lx; o.ly = -P.ly; } o.sx += this.stick.x * 1.05; o.sy += -this.stick.y * inv * 1.05; if (this.noLock && this.kind === 'mouse') { o.sx += this.mx * 1.2 * s; o.sy += -this.my * 1.2 * s * inv; }
    o.boost = this.key('boost') || !!h.boost || P && P.boost > 0.3; o.brake = this.key('brake') || !!h.brake || P && P.brake > 0.3; o.roll = (this.key('rollR') || P && P.rollR ? 1 : 0) - (this.key('rollL') || P && P.rollL ? 1 : 0); o.yaw = (this.key('yawR') ? 1 : 0) - (this.key('yawL') ? 1 : 0);
    o.gun = this.lmb || !!h.gun || P && P.gun; o.hard = this.key('hard') || !!h.hard || P && P.hard; o.look = this.key('look') || !!h.look || P && P.look; o.free = this.key('free'); o.score = this.key('score'); o.taps = this.taps; this.taps = new Set(); return o;
  }
};
