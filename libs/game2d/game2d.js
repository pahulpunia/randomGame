/* Game2D: a small shared library for 2D canvas games in the randomGame repo.
   One classic script, no dependencies, one global: Game2D. Load it with <script src="../libs/game2d/game2d.js">
   or paste it into a game's build. README.md in this folder documents the whole API; demo.html uses every part.

   The parts work on their own too (a DOM app like Puzzle Hub can use just the sound, tweens, rng or the
   confetti overlay without making a canvas game):
     Game2D.create(opts) ...... a game: canvas, screen fitting, fixed 60 Hz loop, input, camera, fx, scenes, pause
     input / controllers ...... keyboard, mouse, multi-touch, gamepads; control sets per player (WASD, arrows, IJKL,
                                numpad, gamepads 1-4, touch, CPU); split-screen touch zones, rotatable for face-to-face
     Draw, Sheet, Cache ....... cartoon drawing helpers, sprite sheets (pixel-art mode), cached layers
     Camera ................... follow (one target or a group), zoom, bounds, shake, screen <-> world, parallax
     Fx ....................... tweens, timers, sequences, particles, screen flash
     sound .................... tiny WebAudio synth with presets, unlocked on the first input, mute remembered
     physics .................. shape tests, raycasts, simple bodies (World), Verlet points/sticks/ropes/ragdolls
     overlay .................. a click-through effects layer over any page (confetti for DOM apps)
     math, ease, rng, color, vec, debug

   Other games depend on this file: keep the API backward compatible (add things, don't rename or change them). */
;(function (root) {
  'use strict';
  if (root.Game2D && root.Game2D.version) return;          // loaded twice (inlined + script tag): keep the first
  const VERSION = '1.0.0';
  const HAS_DOM = typeof window !== 'undefined' && typeof document !== 'undefined';
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const noop = () => {};
  const INK = '#2b2233';                     // default outline colour for the cartoon look
  const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Trebuchet MS", system-ui, sans-serif';

  /* ======================================================================================================
     math, ease, rng, color, vec
     ====================================================================================================== */
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (a === b ? 0 : (v - a) / (b - a));
  const remap = (v, a, b, c, d, clamped) => { let t = invLerp(a, b, v); if (clamped) t = clamp(t); return lerp(c, d, t); };
  const smoothstep = (a, b, v) => { const t = clamp(invLerp(a, b, v)); return t * t * (3 - 2 * t); };
  const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
  // Frame-rate independent smoothing toward b. rate ~ how many times per second it closes most of the gap (5 = smooth, 20 = snappy).
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const wrap = (v, a, b) => { const r = b - a; return r === 0 ? a : ((((v - a) % r) + r) % r) + a; };
  const angleDiff = (a, b) => wrap(b - a, -Math.PI, Math.PI);   // shortest signed turn from a to b
  const lerpAngle = (a, b, t) => a + angleDiff(a, b) * t;
  const dampAngle = (a, b, rate, dt) => a + angleDiff(a, b) * (1 - Math.exp(-rate * dt));
  const snap = (v, step) => Math.round(v / step) * step;
  const pingpong = (t, len = 1) => { const m = wrap(t, 0, len * 2); return len - Math.abs(m - len); };
  const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  // A springy value: s = { v: value, vel: 0 }. Call every step; returns s.v. Good for squash/stretch and wobbly UI.
  function spring(s, target, stiffness = 200, damping = 14, dt = 1 / 60) {
    s.vel = (s.vel || 0) + (stiffness * (target - s.v) - damping * s.vel) * dt;
    s.v += s.vel * dt;
    return s.v;
  }
  const math = { TAU, clamp, lerp, invLerp, remap, smoothstep, approach, damp, wrap, angleDiff, lerpAngle, dampAngle,
    snap, pingpong, sign, dist, spring, deg: r => r * 180 / Math.PI, rad: d => d * Math.PI / 180 };

  // Easing functions: t in 0..1 -> 0..1. Use by name ('outBack') anywhere an ease is accepted, or call directly.
  const c1 = 1.70158, c2 = c1 * 1.525, c3 = c1 + 1, c4 = TAU / 3, c5 = TAU / 4.5;
  function outBounce(t) {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  }
  const ease = {
    linear: t => t,
    inQuad: t => t * t, outQuad: t => 1 - (1 - t) * (1 - t), inOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    inCubic: t => t * t * t, outCubic: t => 1 - Math.pow(1 - t, 3), inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    inQuart: t => t * t * t * t, outQuart: t => 1 - Math.pow(1 - t, 4), inOutQuart: t => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
    inSine: t => 1 - Math.cos(t * Math.PI / 2), outSine: t => Math.sin(t * Math.PI / 2), inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    inExpo: t => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)), outExpo: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    inOutExpo: t => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
    inBack: t => c3 * t * t * t - c1 * t * t, outBack: t => 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2),
    inOutBack: t => (t < 0.5 ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2 : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2),
    inElastic: t => (t === 0 ? 0 : t === 1 ? 1 : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4)),
    outElastic: t => (t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1),
    inOutElastic: t => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * c5)) / 2 : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * c5)) / 2 + 1),
    inBounce: t => 1 - outBounce(1 - t), outBounce,
    inOutBounce: t => (t < 0.5 ? (1 - outBounce(1 - 2 * t)) / 2 : (1 + outBounce(2 * t - 1)) / 2),
  };
  const easeFn = e => (typeof e === 'function' ? e : (e && ease[e]) || ease.outQuad);

  // Seeded random numbers (mulberry32). rng(seed) -> r; r() gives [0, 1). Same seed, same sequence: use it for
  // daily puzzles, replays, deterministic tests and preview recordings. Seeds can be numbers or strings.
  function hash(s) { s = String(s); let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    if (seed === undefined || seed === null) seed = (Math.random() * 4294967296) >>> 0;
    let a = typeof seed === 'number' ? (seed >>> 0) : hash(seed);
    const r = function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.range = (lo, hi) => (hi === undefined ? r() * lo : lo + r() * (hi - lo));          // float in [lo, hi)
    r.int = (lo, hi) => (hi === undefined ? Math.floor(r() * (lo + 1)) : lo + Math.floor(r() * (hi - lo + 1)));   // inclusive
    r.pick = arr => arr[Math.floor(r() * arr.length)];
    r.shuffle = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; };
    r.chance = p => r() < p;
    r.sign = () => (r() < 0.5 ? -1 : 1);
    r.angle = () => r() * TAU;
    r.gauss = (mean = 0, sd = 1) => { let u = 0; while (u === 0) u = r(); return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r()); };
    // weighted pick: r.weighted(['a','b'], [3, 1]) or r.weighted([{ w: 3, v: 'a' }, ...]) -> the value
    r.weighted = (items, weights) => {
      const w = weights || items.map(it => it.w), total = w.reduce((s, x) => s + x, 0);
      let k = r() * total;
      for (let i = 0; i < items.length; i++) { k -= w[i]; if (k < 0) return weights ? items[i] : items[i].v; }
      return weights ? items[items.length - 1] : items[items.length - 1].v;
    };
    r.fork = salt => rng((Math.floor(r() * 4294967296) ^ hash(salt === undefined ? '' : salt)) >>> 0);
    Object.defineProperty(r, 'state', { get: () => a >>> 0, set: v => { a = v | 0; } });
    return r;
  }

  // Colours: helpers that take any CSS colour string and return CSS colour strings.
  const colorCache = new Map();
  let colorCtx = null;
  function parseColor(c) {
    if (typeof c !== 'string') return { r: 0, g: 0, b: 0, a: 1 };
    let hit = colorCache.get(c);
    if (hit) return hit;
    let m = /^#([0-9a-f]{3,8})$/i.exec(c.trim()), out = null;
    if (m) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.split('').map(x => x + x).join('');
      const n = parseInt(h.slice(0, 6), 16);
      out = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
    } else if ((m = /^rgba?\(([^)]+)\)$/i.exec(c.trim()))) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      out = { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    } else if (HAS_DOM) {
      if (!colorCtx) colorCtx = document.createElement('canvas').getContext('2d');
      colorCtx.fillStyle = '#000'; colorCtx.fillStyle = c;
      const v = colorCtx.fillStyle;              // always '#rrggbb' or 'rgba(...)', which the branches above read
      out = /^(#|rgb)/i.test(v) ? parseColor(v) : { r: 0, g: 0, b: 0, a: 1 };
    } else out = { r: 0, g: 0, b: 0, a: 1 };
    if (colorCache.size > 500) colorCache.clear();
    colorCache.set(c, out);
    return out;
  }
  const css = (r, g, b, a = 1) => (a >= 1 ? `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})` : `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`);
  const color = {
    parse: parseColor,
    rgb: css,
    hsl: (h, s, l, a = 1) => `hsla(${+h.toFixed(2)},${+s.toFixed(2)}%,${+l.toFixed(2)}%,${a})`,
    mix(a, b, t) { const p = parseColor(a), q = parseColor(b); return css(lerp(p.r, q.r, t), lerp(p.g, q.g, t), lerp(p.b, q.b, t), lerp(p.a, q.a, t)); },
    shade(c, amt) { return amt >= 0 ? color.mix(c, '#ffffff', amt) : color.mix(c, '#000000', -amt); },   // -1 black .. 0 .. 1 white
    alpha(c, a) { const p = parseColor(c); return css(p.r, p.g, p.b, p.a * a); },
  };

  // Vectors are plain { x, y } objects; these return new objects.
  const vec = {
    v: (x = 0, y = 0) => ({ x, y }),
    add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
    sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
    scale: (a, s) => ({ x: a.x * s, y: a.y * s }),
    len: a => Math.hypot(a.x, a.y),
    len2: a => a.x * a.x + a.y * a.y,
    norm: a => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
    dot: (a, b) => a.x * b.x + a.y * b.y,
    cross: (a, b) => a.x * b.y - a.y * b.x,
    perp: a => ({ x: -a.y, y: a.x }),
    rot: (a, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return { x: a.x * c - a.y * s, y: a.x * s + a.y * c }; },
    angle: a => Math.atan2(a.y, a.x),
    fromAngle: (ang, len = 1) => ({ x: Math.cos(ang) * len, y: Math.sin(ang) * len }),
    lerp: (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
    dist: (a, b) => Math.hypot(b.x - a.x, b.y - a.y),
    limit: (a, max) => { const l = Math.hypot(a.x, a.y); return l > max ? { x: a.x / l * max, y: a.y / l * max } : { x: a.x, y: a.y }; },
    reflect: (v, n) => { const d = 2 * (v.x * n.x + v.y * n.y); return { x: v.x - d * n.x, y: v.y - d * n.y }; },
  };

  /* ======================================================================================================
     Fx: tweens, timers, sequences, particles, screen flash. Every game has two: g.fx runs on game time (fixed
     steps: frozen while paused or in hit-stop, slowed by slow motion) and g.ui runs on real time (menus, pause
     screen). new Game2D.Fx() works on its own too: call fx.update(dt) yourself.
     ====================================================================================================== */
  // Things that finish (tweens, timers, sequences) are "thenable": `await g.fx.wait(1)` or tween.then(...).
  // Note: promise callbacks run after the current step, so for frame-exact chains use fx.sequence() instead.
  function thenable(obj) {
    obj._cbs = [];
    obj.then = function (res, rej) { return new Promise(r => { if (this.done) r(this._ok); else this._cbs.push(r); }).then(res, rej); };
    obj._finish = function (ok) { if (this.done) return; this.done = true; this._ok = ok; const cbs = this._cbs; this._cbs = []; for (const f of cbs) f(ok); };
  }

  class Tween {
    constructor(target, props, dur, o) {
      this.target = target; this.to = props || {}; this.dur = Math.max(1e-6, dur || 0); this.o = o || {};
      this.t = -(this.o.delay || 0); this.ease = easeFn(this.o.ease); this.from = null; this.done = false;
      this.repeat = this.o.repeat || 0; this.yoyo = !!this.o.yoyo; this.back = false;
      thenable(this);
    }
    _start() {
      const f = this.o.from || {};
      this.from = {};
      for (const k in this.to) this.from[k] = k in f ? f[k] : (+this.target[k] || 0);
      if (this.o.onStart) this.o.onStart(this.target);
    }
    _step(dt) {
      if (this.done) return true;
      this.t += dt;
      if (this.t < 0) return false;
      if (!this.from) this._start();
      const k = this.t >= this.dur - 1e-9 ? 1 : this.t / this.dur, e = this.ease(this.back ? 1 - k : k);
      for (const p in this.to) this.target[p] = this.from[p] + (this.to[p] - this.from[p]) * e;
      if (this.o.onUpdate) this.o.onUpdate(this.target, e);
      if (k >= 1) {
        if (this.repeat > 0) { if (this.repeat !== Infinity) this.repeat--; this.t -= this.dur; if (this.yoyo) this.back = !this.back; return false; }
        if (this.o.onDone) this.o.onDone(this.target);
        this._finish(true);
        return true;
      }
      return false;
    }
    // Stop now. jumpToEnd = true sets the final values (and still calls onDone).
    stop(jumpToEnd) {
      if (this.done) return this;
      if (jumpToEnd) {
        if (!this.from) this._start();
        for (const p in this.to) this.target[p] = this.back ? this.from[p] : this.to[p];
        if (this.o.onDone) this.o.onDone(this.target);
      }
      this._finish(!!jumpToEnd);
      return this;
    }
  }

  class Timer {
    constructor(delay, fn, every, times) {
      this.left = delay; this.fn = fn; this.every = every || 0; this.times = times === undefined ? Infinity : times;
      this.count = 0; this.done = false; thenable(this);
    }
    _step(dt) {
      if (this.done) return true;
      this.left -= dt;
      while (this.left <= 1e-9 && !this.done) {
        this.count++;
        const r = this.fn ? this.fn(this.count) : undefined;
        if (this.every > 0 && r !== false && this.count < this.times) this.left += this.every;
        else this._finish(true);
      }
      return this.done;
    }
    cancel() { this._finish(false); return this; }
  }

  // A frame-exact chain: fx.sequence().wait(0.5).call(fn).tween(obj, { x: 10 }, 0.3).until(() => ready).loop()
  class Sequence {
    constructor() { this.steps = []; this.i = 0; this.left = null; this.cur = null; this.looping = false; this.done = false; thenable(this); }
    wait(sec) { this.steps.push({ w: sec }); return this; }
    call(fn) { this.steps.push({ c: fn }); return this; }
    tween(target, props, dur, o) { this.steps.push({ t: [target, props, dur, o] }); return this; }
    until(fn) { this.steps.push({ u: fn }); return this; }
    loop() { this.looping = true; return this; }
    cancel() { if (this.cur) this.cur.stop(); this._finish(false); return this; }
    _step(dt) {
      let budget = dt, wrapped = 0, guard = 0;
      while (!this.done && guard++ < 10000) {
        if (this.i >= this.steps.length) {
          if (this.looping && this.steps.length && wrapped++ < 1) { this.i = 0; continue; }
          if (!this.looping) this._finish(true);
          break;
        }
        const s = this.steps[this.i];
        if (s.c) { s.c(this); this.i++; continue; }
        if (s.u) { if (s.u()) { this.i++; continue; } break; }
        if (s.w !== undefined) {
          if (this.left === null) this.left = s.w;
          if (budget >= this.left - 1e-9) { budget -= this.left; this.left = null; this.i++; wrapped = 0; continue; }
          this.left -= budget; break;
        }
        if (s.t) {
          if (!this.cur) this.cur = new Tween(s.t[0], s.t[1], s.t[2], s.t[3]);
          if (this.cur._step(budget)) { budget = Math.max(0, this.cur.t - this.cur.dur); this.cur = null; this.i++; wrapped = 0; continue; }
          break;
        }
        this.i++;
      }
      return this.done;
    }
  }

  // Particle presets: g.fx.emit('confetti', x, y), or pass your own options (or a preset name plus overrides).
  //   count, speed [min,max], angle (radians, -PI/2 = up), spread (radians around angle), gravity, drag (per second),
  //   life [min,max] s, size [min,max], sizeEnd (multiplier at the end), colors [...], shape ('circle' | 'square' |
  //   'confetti' | 'spark' | 'star' | 'ring' | 'text'), text, spin [min,max] rad/s, fade, blend ('lighter'),
  //   outline (ink edge), lw, radius (spawn area), vx / vy (added velocity), floor (y to bounce on), bounce, draw(ctx, p, alpha, size)
  const PARTICLES = {
    confetti: { count: 40, speed: [220, 560], angle: -Math.PI / 2, spread: 1.5, gravity: 620, drag: 1.5, life: [1.5, 2.6], size: [5, 9], shape: 'confetti', spin: [-10, 10], colors: ['#ff5d73', '#ffd23f', '#3ddc97', '#4cc9f0', '#9b5de5', '#ff9f1c'] },
    dust: { count: 8, speed: [30, 120], angle: -Math.PI / 2, spread: 2.8, gravity: -30, drag: 3.5, life: [0.35, 0.7], size: [4, 8], sizeEnd: 2, colors: ['rgba(214,204,190,0.85)', 'rgba(190,180,168,0.8)'], fade: true },
    sparks: { count: 14, speed: [180, 520], spread: TAU, gravity: 500, drag: 2.5, life: [0.18, 0.45], size: [1.5, 3], shape: 'spark', colors: ['#fff7c2', '#ffd84d', '#ff9a3d'], blend: 'lighter', fade: true },
    smoke: { count: 10, speed: [10, 60], angle: -Math.PI / 2, spread: 1.2, gravity: -50, drag: 1.2, life: [0.8, 1.6], size: [8, 15], sizeEnd: 2.4, colors: ['rgba(130,130,140,0.45)', 'rgba(100,100,110,0.4)'], fade: true },
    stars: { count: 10, speed: [90, 300], spread: TAU, gravity: 220, drag: 1.5, life: [0.5, 0.9], size: [5, 9], shape: 'star', spin: [-6, 6], colors: ['#ffe066', '#ffffff'], fade: true, outline: true },
    pop: { count: 1, speed: [0, 0], life: [0.32, 0.32], size: [8, 8], sizeEnd: 5, shape: 'ring', colors: ['#ffffff'], fade: true, lw: 3 },
    debris: { count: 10, speed: [150, 420], angle: -Math.PI / 2, spread: 2.2, gravity: 1400, drag: 0.4, life: [0.8, 1.4], size: [4, 8], shape: 'square', spin: [-12, 12], colors: ['#c98b4a', '#a86a33'], outline: true, bounce: 0.35 },
    trail: { count: 1, speed: [0, 0], life: [0.3, 0.3], size: [4, 4], sizeEnd: 0, colors: ['rgba(255,255,255,0.6)'], fade: true },
  };

  class Fx {
    constructor(seed) {
      this.tweens = []; this.timers = []; this.seqs = []; this.parts = []; this.flashes = [];
      this.rand = typeof seed === 'function' ? seed : rng(seed); this.maxParticles = 2500; this.time = 0;
    }
    update(dt) {
      this.time += dt;
      stepAll(this.timers, dt); stepAll(this.seqs, dt); stepAll(this.tweens, dt);
      const P = this.parts; let j = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        p.age += dt;
        if (p.age >= p.life) continue;
        if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.fs * dt;
        if (p.floor !== undefined && p.y > p.floor) {
          p.y = p.floor;
          if (p.bounce && Math.abs(p.vy) > 60) { p.vy = -p.vy * p.bounce; p.vx *= 0.7; p.vr *= 0.6; } else { p.vy = 0; p.vx *= 0.85; p.vr *= 0.8; }
        }
        P[j++] = p;
      }
      P.length = j;
      const F = this.flashes; let n = 0;
      for (let i = 0; i < F.length; i++) { F[i].t += dt; if (F[i].t < F[i].dur) F[n++] = F[i]; }
      F.length = n;
    }
    // tween(obj, { x: 100, alpha: 0 }, 0.4, { ease: 'outBack', delay, repeat, yoyo, from, onUpdate, onDone })
    // A new tween stops older ones that animate the same property of the same object (unless override: false).
    tween(target, props, dur, o = {}) {
      if (o.override !== false) for (const t of this.tweens) if (t.target === target && !t.done) for (const k in props) if (k in t.to) { t.stop(); break; }
      const t = new Tween(target, props, dur, o);
      this.tweens.push(t);
      return t;
    }
    // animate(0.5, t => ..., { ease }) calls fn with the eased 0..1 progress every step.
    animate(dur, fn, o = {}) { const s = { t: 0 }; return this.tween(s, { t: 1 }, dur, Object.assign({}, o, { override: false, onUpdate: () => fn(s.t) })); }
    cancelTweens(target) { for (const t of this.tweens) if (t.target === target) t.stop(); return this; }
    after(sec, fn) { const t = new Timer(sec, fn, 0, 1); this.timers.push(t); return t; }
    every(sec, fn, times) { const t = new Timer(sec, fn, sec, times); this.timers.push(t); return t; }
    wait(sec) { return this.after(sec, null); }
    sequence() { const s = new Sequence(); this.seqs.push(s); return s; }
    emit(preset, x, y, o) {
      let c = typeof preset === 'string' ? PARTICLES[preset] : preset;
      if (!c) c = PARTICLES.dust;
      if (o) c = Object.assign({}, c, o);
      const r = this.rand, n = c.count === undefined ? 10 : c.count;
      const pickR = (v, d) => (Array.isArray(v) ? v[0] + r() * (v[1] - v[0]) : v === undefined ? d : v);
      for (let i = 0; i < n; i++) {
        const sp = pickR(c.speed, 100), ang = (c.angle || 0) + (r() - 0.5) * (c.spread === undefined ? TAU : c.spread), s0 = pickR(c.size, 4);
        this.parts.push({
          x: x + (c.radius ? (r() * 2 - 1) * c.radius : 0), y: y + (c.radius ? (r() * 2 - 1) * c.radius : 0),
          vx: Math.cos(ang) * sp + (c.vx || 0), vy: Math.sin(ang) * sp + (c.vy || 0), age: 0, life: Math.max(0.01, pickR(c.life, 0.6)),
          s0, s1: s0 * (c.sizeEnd === undefined ? 1 : c.sizeEnd), color: c.colors ? c.colors[Math.floor(r() * c.colors.length)] : (c.color || '#fff'),
          shape: c.shape || 'circle', rot: r() * TAU, vr: c.spin ? pickR(c.spin, 0) : 0, g: c.gravity || 0, drag: c.drag || 0,
          fade: !!c.fade, blend: c.blend || null, outline: !!c.outline, lw: c.lw || 2, bounce: c.bounce || 0, floor: c.floor,
          flip: r() * TAU, fs: 6 + r() * 8, text: c.text, draw: c.draw || null, size: c.textSize,
        });
      }
      if (this.parts.length > this.maxParticles) this.parts.splice(0, this.parts.length - this.maxParticles);
      return this;
    }
    flash(color = '#ffffff', dur = 0.25, alpha = 0.85) { this.flashes.push({ c: color, t: 0, dur: Math.max(0.01, dur), a: alpha }); return this; }
    get busy() { return !!(this.tweens.length || this.timers.length || this.seqs.length || this.parts.length || this.flashes.length); }
    get particles() { return this.parts.length; }
    // Drop everything (tweens and timers end without calling onDone; their promises resolve false).
    clear() {
      for (const l of [this.tweens, this.timers, this.seqs]) for (const t of l) t._finish(false);
      this.tweens.length = this.timers.length = this.seqs.length = this.parts.length = this.flashes.length = 0;
      return this;
    }
    // Draw the particles (call inside your camera transform for world particles).
    draw(ctx) {
      const P = this.parts;
      if (!P.length) return;
      const ga = ctx.globalAlpha;
      for (const p of P) {
        const k = p.age / p.life, a = p.fade ? 1 - k * k : (k > 0.8 ? (1 - k) / 0.2 : 1), s = p.s0 + (p.s1 - p.s0) * k;
        if (a <= 0 || s <= 0) continue;
        ctx.globalAlpha = ga * a;
        if (p.blend) ctx.globalCompositeOperation = p.blend;
        drawParticle(ctx, p, s, a);
        if (p.blend) ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = ga;
    }
    // Draw the active flashes over a rectangle (Game does this for you over the whole screen).
    drawFlash(ctx, r) {
      if (!this.flashes.length) return;
      const ga = ctx.globalAlpha;
      for (const f of this.flashes) { const k = 1 - f.t / f.dur; ctx.globalAlpha = ga * f.a * k * k; ctx.fillStyle = f.c; ctx.fillRect(r.x, r.y, r.w, r.h); }
      ctx.globalAlpha = ga;
    }
  }
  function stepAll(list, dt) {
    const n = list.length;
    for (let i = 0; i < n; i++) if (!list[i].done) list[i]._step(dt);
    let j = 0;
    for (let i = 0; i < list.length; i++) if (!list[i].done) list[j++] = list[i];
    list.length = j;
  }
  function rotRect(ctx, x, y, w, h, rot) {
    const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hh = h / 2;
    ctx.moveTo(x + (-hw * c + hh * s), y + (-hw * s - hh * c));
    ctx.lineTo(x + (hw * c + hh * s), y + (hw * s - hh * c));
    ctx.lineTo(x + (hw * c - hh * s), y + (hw * s + hh * c));
    ctx.lineTo(x + (-hw * c - hh * s), y + (-hw * s + hh * c));
    ctx.closePath();
  }
  function starPath(ctx, x, y, r, n, inner, rot) {
    for (let i = 0; i < n * 2; i++) {
      const rr = i % 2 ? r * inner : r, a = rot + i * Math.PI / n;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function drawParticle(ctx, p, s, a) {
    switch (p.shape) {
      case 'spark':
        ctx.strokeStyle = p.color; ctx.lineWidth = s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
        break;
      case 'confetti':
        ctx.fillStyle = p.color; ctx.beginPath(); rotRect(ctx, p.x, p.y, s * Math.max(0.15, Math.abs(Math.cos(p.flip))), s * 0.6, p.rot); ctx.fill();
        break;
      case 'square':
        ctx.fillStyle = p.color; ctx.beginPath(); rotRect(ctx, p.x, p.y, s, s, p.rot); ctx.fill();
        if (p.outline) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
        break;
      case 'star':
        ctx.fillStyle = p.color; ctx.beginPath(); starPath(ctx, p.x, p.y, s, 5, 0.45, p.rot); ctx.fill();
        if (p.outline) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke(); }
        break;
      case 'ring':
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.5, p.lw * (1 - p.age / p.life));
        ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.stroke();
        break;
      case 'text':
        ctx.fillStyle = p.color; ctx.font = `900 ${p.size || s * 3}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (p.outline) { ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, (p.size || s * 3) / 6); ctx.lineJoin = 'round'; ctx.strokeText(p.text, p.x, p.y); }
        ctx.fillText(p.text, p.x, p.y);
        break;
      case 'custom':
        if (p.draw) p.draw(ctx, p, a, s);
        break;
      default:
        if (p.draw) { p.draw(ctx, p, a, s); break; }
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.fill();
        if (p.outline) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }

  /* ======================================================================================================
     sound: a tiny WebAudio synth. No audio files. Shared by every game on the page.
       Game2D.sound.play('hit')                      presets: click tap select back jump land hit bump pop score coin
                                                     powerup win lose count go tick whoosh explode shoot error step
       Game2D.sound.tone(440, 0.2, { type: 'triangle', to: 880, vol: 0.1, delay: 0.1 })     (to = sweep end)
       Game2D.sound.noise(0.3, { freq: 800, to: 200, filter: 'lowpass' })
       Game2D.sound.notes(['C5', 'E5', ['G5', 0.4]], { step: 0.1, type: 'square' })
       Game2D.sound.muted = true                     remembered in localStorage ('game2d:muted' unless configured)
       Game2D.sound.configure({ storageKey: 'mygame:muted', volume: 0.8, enabled: () => mySettings.sound })
     The AudioContext starts on the first tap/click/key press anywhere (browsers block sound before that);
     sounds played before then are skipped rather than piling up.
     ====================================================================================================== */
  const sound = (function () {
    let ac = null, master = null, noiseBuf = null, primed = false;
    const last = {};
    const S = { storageKey: 'game2d:muted', enabled: null, throttle: 0.03, muted: false, volume: 0.8, onChange: null };
    function loadMuted() { try { S.muted = root.localStorage.getItem(S.storageKey) === '1'; } catch (e) { /* private mode */ } }
    if (HAS_DOM) loadMuted();
    function ctx() {
      if (!HAS_DOM) return null;
      if (!ac) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        try { ac = new AC(); } catch (e) { return null; }
        const comp = ac.createDynamicsCompressor();      // keeps many overlapping sounds from clipping
        comp.threshold.value = -12; comp.ratio.value = 4;
        master = ac.createGain(); master.gain.value = S.volume;
        master.connect(comp); comp.connect(ac.destination);
      }
      return ac;
    }
    function unlock() {
      const a = ctx();
      if (!a) return;
      if (a.state !== 'running' && a.resume) { try { const p = a.resume(); if (p && p.catch) p.catch(noop); } catch (e) { /* ignore */ } }
      if (!primed) {
        primed = true;
        try { const b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); } catch (e) { /* iOS needs one sound started from a gesture */ }
      }
    }
    if (HAS_DOM) for (const ev of ['pointerdown', 'keydown', 'touchend', 'mousedown']) root.addEventListener(ev, unlock, { capture: true, passive: true });
    function ready() {
      if (S.muted || (S.enabled && !S.enabled())) return null;
      const a = ac;                                     // don't create one here: only a user gesture may
      return a && a.state === 'running' ? a : null;
    }
    function dest(a, o) {
      if (o.pan && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); p.connect(master); return p; }
      return master;
    }
    function tone(freq, dur = 0.15, o = {}) {
      if (typeof o === 'string') o = { type: o };
      const a = ready();
      if (!a) return;
      const t = a.currentTime + (o.delay || 0), vol = o.vol === undefined ? 0.08 : o.vol, att = o.attack || 0.005;
      const osc = a.createOscillator(), g = a.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(Math.max(1, freq), t);
      if (o.to) { if (o.curve === 'linear') osc.frequency.linearRampToValueAtTime(o.to, t + dur); else osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + dur); }
      if (o.detune) osc.detune.value = o.detune;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + att);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(att + 0.01, dur));
      osc.connect(g); g.connect(dest(a, o));
      if (o.vibrato) {
        const lfo = a.createOscillator(), lg = a.createGain();
        lfo.frequency.value = o.vibrato.rate || 6; lg.gain.value = o.vibrato.depth || freq * 0.03;
        lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
      }
      osc.start(t); osc.stop(t + dur + 0.05);
    }
    function noise(dur = 0.2, o = {}) {
      const a = ready();
      if (!a) return;
      if (!noiseBuf) {
        noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        let s = 12345;
        for (let i = 0; i < ch.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; ch[i] = s / 0x3fffffff - 1; }
      }
      const t = a.currentTime + (o.delay || 0), vol = o.vol === undefined ? 0.15 : o.vol;
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = noiseBuf; src.loop = true;
      f.type = o.filter || 'bandpass';
      f.frequency.setValueAtTime(o.freq || 1000, t);
      if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
      f.Q.value = o.q === undefined ? 0.8 : o.q;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + (o.attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(dest(a, o));
      src.start(t, (t * 7.31) % 0.5); src.stop(t + dur + 0.05);
    }
    // 'A4' -> 440, 'C#5', 'Bb3'; numbers pass through
    function note(n) {
      if (typeof n === 'number') return n;
      const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(n));
      if (!m) return 440;
      const semi = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
      return 440 * Math.pow(2, ((+m[3] + 1) * 12 + semi - 69) / 12);
    }
    // notes(['C5', 'E5', ['G5', 0.4], null], { step: 0.1, len, type, vol }): one after another; [note, length]; null = rest
    function notes(list, o = {}) {
      let d = o.delay || 0;
      const step = o.step || 0.1;
      for (const it of list) {
        const n = Array.isArray(it) ? it[0] : it, len = Array.isArray(it) ? it[1] : (o.len || step * 1.6);
        if (n) tone(note(n), len, Object.assign({}, o, { delay: d }));
        d += step;
      }
    }
    const presets = {
      click: () => tone(1300, 0.04, { type: 'triangle', vol: 0.06, to: 700 }),
      tap: () => tone(620, 0.07, { type: 'triangle', vol: 0.08, to: 900 }),
      select: () => notes(['E5', 'B5'], { step: 0.06, len: 0.08, type: 'triangle', vol: 0.07 }),
      back: () => tone(520, 0.1, { type: 'triangle', vol: 0.07, to: 300 }),
      jump: () => tone(380, 0.13, { type: 'square', vol: 0.04, to: 720 }),
      land: () => noise(0.07, { vol: 0.12, freq: 260, q: 0.6 }),
      hit: () => { noise(0.22, { vol: 0.3, freq: 420 }); tone(190, 0.24, { type: 'sawtooth', vol: 0.06, to: 50 }); },
      bump: () => { tone(160, 0.12, { type: 'sine', vol: 0.14, to: 60 }); noise(0.06, { vol: 0.08, freq: 300 }); },
      pop: () => tone(280, 0.09, { type: 'sine', vol: 0.12, to: 950 }),
      score: () => notes(['E5', 'B5'], { step: 0.08, len: 0.16, type: 'triangle', vol: 0.09 }),
      coin: () => { tone(988, 0.07, { type: 'square', vol: 0.035 }); tone(1319, 0.2, { type: 'square', vol: 0.035, delay: 0.07 }); },
      powerup: () => notes(['C5', 'E5', 'G5', 'C6', 'E6'], { step: 0.05, len: 0.09, type: 'square', vol: 0.035 }),
      win: () => notes(['C5', 'E5', 'G5', ['C6', 0.45]], { step: 0.11, len: 0.2, type: 'triangle', vol: 0.1 }),
      lose: () => notes(['G4', 'Eb4', ['C4', 0.5]], { step: 0.18, len: 0.24, type: 'square', vol: 0.045 }),
      count: () => tone(587, 0.14, { type: 'triangle', vol: 0.11 }),
      go: () => { tone(784, 0.1, { type: 'triangle', vol: 0.11 }); tone(1175, 0.3, { type: 'triangle', vol: 0.11, delay: 0.09 }); },
      tick: () => tone(1100, 0.03, { type: 'square', vol: 0.025 }),
      whoosh: () => noise(0.28, { vol: 0.12, freq: 500, to: 2600, q: 1.4 }),
      explode: () => { noise(0.7, { vol: 0.45, freq: 900, to: 60, filter: 'lowpass', q: 0.3 }); tone(110, 0.45, { type: 'sawtooth', vol: 0.06, to: 30 }); },
      shoot: () => { tone(1100, 0.13, { type: 'square', vol: 0.04, to: 180 }); noise(0.06, { vol: 0.12, freq: 2500 }); },
      error: () => { tone(150, 0.22, { type: 'sawtooth', vol: 0.05 }); tone(156, 0.22, { type: 'sawtooth', vol: 0.05 }); },
      step: () => tone(115, 0.04, { type: 'triangle', vol: 0.03 }),
    };
    function play(name, o = {}) {
      const p = presets[name];
      if (!p || !ready()) return false;
      const t = now();
      if (!o.force && last[name] && t - last[name] < S.throttle * 1000) return false;   // the same sound 50 times in one frame is just loud
      last[name] = t;
      p(o);
      return true;
    }
    return {
      tone, noise, note, notes, play, presets, unlock,
      define(name, fn) { presets[name] = fn; return this; },
      get ctx() { return ctx(); },
      get output() { ctx(); return master; },
      get ready() { return !!ready(); },
      get muted() { return S.muted; },
      set muted(v) { S.muted = !!v; try { root.localStorage.setItem(S.storageKey, S.muted ? '1' : '0'); } catch (e) { /* ignore */ } if (S.onChange) S.onChange(S.muted); },
      toggle() { this.muted = !this.muted; return this.muted; },
      get volume() { return S.volume; },
      set volume(v) { S.volume = clamp(v); if (master) master.gain.value = S.volume; },
      configure(o = {}) {
        if (o.storageKey) { S.storageKey = o.storageKey; if (HAS_DOM) loadMuted(); }
        if (o.volume !== undefined) this.volume = o.volume;
        if (o.enabled !== undefined) S.enabled = o.enabled;
        if (o.throttle !== undefined) S.throttle = o.throttle;
        if (o.onChange !== undefined) S.onChange = o.onChange;
        if (o.muted !== undefined) this.muted = o.muted;
        return this;
      },
    };
  })();
  const vibrate = (pattern) => { try { if (HAS_DOM && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ } };

  /* ======================================================================================================
     Input: keyboard, mouse, multi-touch, gamepads, per-player controllers and touch zones.
     Read it in update (fixed steps): presses that happen between steps are kept until the next step sees them,
     so a quick tap is never lost and never counted twice.
       g.input.down('KeyW') / pressed('Space') / released('ArrowLeft')     keyboard, by KeyboardEvent.code
       g.input.pointer  { x, y, down, pressed, released, type }            primary pointer (mouse or first finger)
       g.input.pointers Map(id -> { id, x, y, sx, sy, type, owner })       every finger / pen / mouse button held
       g.input.taps     [{ x, y, id, type, zone }]                          short taps finished this step
       g.input.pads[i]  .down('a') .pressed('start') .axes .rumble()        gamepads 0-3 (standard mapping)
       g.input.nav      { up, down, left, right, confirm, back }            menu navigation from any keyboard / pad
       g.input.controller('wasd')  -> Controller: the same buttons for every kind of player (see below)
     ====================================================================================================== */
  class Btn {
    constructor() { this.held = false; this.down = false; this.pressed = false; this.released = false; this.time = 0; this._p = 0; this._r = 0; }
    press() { if (!this.held) { this.held = true; this._p++; } }
    release() { if (this.held) { this.held = false; this._r++; } }
    latch(dt) {                     // events since the last step -> this step's state
      this.pressed = this._p > 0; this.released = this._r > 0; this.down = this.held || this.pressed;
      this._p = this._r = 0; this.time = this.down ? this.time + dt : 0;
    }
    derive(d, dt) { this.pressed = d && !this.down; this.released = !d && this.down; this.down = d; this.time = d ? this.time + dt : 0; }
    reset() { this.held = this.down = this.pressed = this.released = false; this._p = this._r = 0; this.time = 0; }
  }

  // Control sets. Every controller has the same actions: up down left right (plus analog x, y), a b c d, start.
  const ACTIONS = ['up', 'down', 'left', 'right', 'a', 'b', 'c', 'd', 'start'];
  const KEYMAPS = {
    keyboard: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], a: ['Space', 'KeyJ', 'KeyZ'], b: ['KeyK', 'KeyX'], c: ['KeyL', 'KeyC'], d: ['KeyI', 'KeyV'], start: ['Enter'] },
    wasd: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], a: ['KeyE'], b: ['KeyQ'], c: ['KeyR'], d: ['KeyF'], start: [] },
    arrows: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], a: ['Slash', 'ShiftRight'], b: ['Period', 'ControlRight'], c: ['Comma'], d: ['Semicolon'], start: [] },
    ijkl: { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], a: ['KeyO'], b: ['KeyU'], c: ['KeyP'], d: ['KeyH'], start: [] },
    numpad: { up: ['Numpad8'], down: ['Numpad5', 'Numpad2'], left: ['Numpad4'], right: ['Numpad6'], a: ['Numpad9'], b: ['Numpad7'], c: ['NumpadAdd'], d: ['Numpad0'], start: [] },
  };
  const SCHEME_NAMES = { keyboard: 'Keyboard', wasd: 'Keys W A S D', arrows: 'Arrow keys', ijkl: 'Keys I J K L', numpad: 'Number pad', pad0: 'Controller 1', pad1: 'Controller 2', pad2: 'Controller 3', pad3: 'Controller 4', touch: 'Touch screen', cpu: 'CPU' };
  const PAD_BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right', 'home'];
  const PAD_LABELS = { a: 'A', b: 'B', c: 'X', d: 'Y', start: 'Start', up: '↑', down: '↓', left: '←', right: '→' };
  const DIR_LABELS = { up: '▲', down: '▼', left: '◀', right: '▶' };
  function keyLabel(code) {
    if (!code) return '';
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad\d$/.test(code)) return 'Num ' + code.slice(6);
    return { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Right Shift',
      ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'",
      Backspace: 'Backspace', Escape: 'Esc', Tab: 'Tab', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadEnter: 'Num Enter', NumpadDecimal: 'Num .' }[code] || code;
  }
  const controls = {
    keymaps: KEYMAPS, names: SCHEME_NAMES, actions: ACTIONS, keyLabel,
    // Add or replace a keyboard control set: Game2D.controls.define('zx', { left: ['KeyZ'], right: ['KeyX'], a: ['KeyC'] })
    define(name, map) { const m = {}; for (const a of ACTIONS) m[a] = (map[a] || []).slice(); KEYMAPS[name] = m; if (map.name) SCHEME_NAMES[name] = map.name; return m; },
    // 'wasd', 'a' -> 'E'   'pad0', 'a' -> 'A'
    label(scheme, action) {
      const km = KEYMAPS[scheme];
      if (km) return km[action] && km[action].length ? keyLabel(km[action][0]) : '';
      if (/^pad/.test(scheme)) return PAD_LABELS[action] || action;
      return DIR_LABELS[action] || String(action).toUpperCase();
    },
    // multiplayer control sets in the order a menu would offer them
    list(o = {}) { return ['wasd', 'arrows', 'ijkl', 'numpad', 'pad0', 'pad1', 'pad2', 'pad3'].concat(o.touch ? ['touch'] : [], o.cpu ? ['cpu'] : []); },
  };

  class Pad {
    constructor(i) {
      this.index = i; this.connected = false; this.id = ''; this.axes = [0, 0, 0, 0]; this.lt = 0; this.rt = 0; this.gp = null; this.justPressed = [];
      this.btn = {};
      for (const n of PAD_BUTTONS) this.btn[n] = new Btn();
      this.stick = { up: new Btn(), down: new Btn(), left: new Btn(), right: new Btn() };   // left stick as digital directions (menus)
    }
    _poll(gp, dz) {
      this.justPressed.length = 0;
      this.gp = gp || null;
      if (!gp) {
        if (this.connected) { for (const n of PAD_BUTTONS) this.btn[n].release(); this.axes = [0, 0, 0, 0]; this.lt = this.rt = 0; }
        this.connected = false;
        return;
      }
      this.connected = true; this.id = gp.id || '';
      const ax = gp.axes || [];
      for (let s = 0; s < 2; s++) {
        let x = ax[s * 2] || 0, y = ax[s * 2 + 1] || 0;
        const m = Math.hypot(x, y);
        if (m < dz) x = y = 0; else { const k = Math.min(1, (m - dz) / (1 - dz)) / m; x *= k; y *= k; }
        this.axes[s * 2] = x; this.axes[s * 2 + 1] = y;
      }
      const B = gp.buttons || [];
      for (let i = 0; i < PAD_BUTTONS.length; i++) {
        const b = B[i], v = b ? (typeof b === 'object' ? (b.pressed || b.value > 0.5) : b > 0.5) : false, st = this.btn[PAD_BUTTONS[i]];
        if (v && !st.held) { st.press(); this.justPressed.push(PAD_BUTTONS[i]); } else if (!v && st.held) st.release();
      }
      this.lt = B[6] ? (B[6].value || 0) : 0; this.rt = B[7] ? (B[7].value || 0) : 0;
    }
    _latch(dt) {
      for (const n of PAD_BUTTONS) this.btn[n].latch(dt);
      const x = this.axes[0], y = this.axes[1];
      this.stick.left.derive(x < -0.5, dt); this.stick.right.derive(x > 0.5, dt); this.stick.up.derive(y < -0.5, dt); this.stick.down.derive(y > 0.5, dt);
    }
    down(n) { const b = this.btn[n]; return !!b && b.down; }
    pressed(n) { const b = this.btn[n]; return !!b && b.pressed; }
    released(n) { const b = this.btn[n]; return !!b && b.released; }
    any() { for (const n of PAD_BUTTONS) if (this.btn[n].pressed) return true; return false; }
    get lx() { return this.axes[0]; } get ly() { return this.axes[1]; } get rx() { return this.axes[2]; } get ry() { return this.axes[3]; }
    rumble(ms = 150, strong = 0.6, weak = 0.4) {
      const a = this.gp && this.gp.vibrationActuator;
      try { if (a && a.playEffect) { const p = a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (p && p.catch) p.catch(noop); } } catch (e) { /* ignore */ }
    }
  }

  /* A Controller gives every kind of player the same buttons, so game code doesn't care what a player holds:
       const c = g.input.controller('wasd')   // 'keyboard' 'wasd' 'arrows' 'ijkl' 'numpad' 'pad0'-'pad3'
                                               // 'touch' / 'touch:p2' (a touch zone), 'cpu' / 'cpu:2' (scripted)
       c.x, c.y          stick / keys, -1..1, as the player sees it
       c.sx, c.sy        the same turned into screen directions (differs only for rotated touch zones)
       c.down('a') c.pressed('a') c.released('a') c.held('a') (seconds)   actions: up down left right a b c d start
       c.set({ x: 1, a: true }), c.tap('a')                               drive a CPU controller from your AI
       c.label('a')      what to show in "press X" prompts ('E', 'A', '✋')                                       */
  class Controller {
    constructor(input, scheme) {
      this.input = input; this.scheme = scheme; this.x = 0; this.y = 0; this.sx = 0; this.sy = 0; this.rotate = 0;
      this.deadzone = 0.5; this.active = false; this.lastActive = -1; this._cpu = {}; this._tap = {};
      this.btn = {};
      for (const a of ACTIONS) this.btn[a] = new Btn();
    }
    down(a) { const b = this.btn[a]; return !!b && b.down; }
    pressed(a) { const b = this.btn[a]; return !!b && b.pressed; }
    released(a) { const b = this.btn[a]; return !!b && b.released; }
    held(a) { const b = this.btn[a]; return b ? b.time : 0; }
    any() { for (const a of ACTIONS) if (this.btn[a].pressed) return true; return false; }
    label(a) { return this.input.label(this.scheme, a); }
    set(v) { Object.assign(this._cpu, v); return this; }
    tap(a) { this._tap[a] = true; return this; }
    pad() { const m = /^pad(\d)$/.exec(this.scheme); return m ? this.input.pads[+m[1]] : null; }
    zone() { const m = /^touch(?::(.+))?$/.exec(this.scheme); return m ? (m[1] ? this.input.zone(m[1]) : (this.input.zones[0] || null)) : null; }
    rumble(ms, strong, weak) { const p = this.pad(); if (p) p.rumble(ms, strong, weak); else if (/^touch/.test(this.scheme)) vibrate(Math.min(ms || 60, 80)); return this; }
    _update(dt) {
      const inp = this.input, sc = this.scheme, d = {};
      let x = 0, y = 0, rot = 0;
      const km = inp.keymaps[sc];
      if (km) {
        for (const a of ACTIONS) {
          let v = false;
          const codes = km[a];
          if (codes) for (const code of codes) { const k = inp.keys.get(code); if (k && k.down) { v = true; break; } }
          d[a] = v;
        }
        x = (d.right ? 1 : 0) - (d.left ? 1 : 0); y = (d.down ? 1 : 0) - (d.up ? 1 : 0);
      } else if (/^pad\d$/.test(sc)) {
        const p = inp.pads[+sc[3]];
        if (p && p.connected) {
          x = p.axes[0]; y = p.axes[1];
          if (p.btn.left.down) x = -1; if (p.btn.right.down) x = 1; if (p.btn.up.down) y = -1; if (p.btn.down.down) y = 1;
          d.a = p.btn.a.down; d.b = p.btn.b.down; d.c = p.btn.x.down; d.d = p.btn.y.down; d.start = p.btn.start.down;
        }
      } else if (/^touch/.test(sc)) {
        const z = this.zone();
        if (z) { const s = z._state(); x = s.x; y = s.y; for (const a of ACTIONS) d[a] = !!s.btn[a]; rot = z.rotate; }
      } else {
        const c = this._cpu;
        x = clamp(+c.x || 0, -1, 1); y = clamp(+c.y || 0, -1, 1);
        for (const a of ACTIONS) d[a] = !!(c[a] || this._tap[a]);
        this._tap = {};
      }
      const t = this.deadzone;
      d.left = d.left || x <= -t; d.right = d.right || x >= t; d.up = d.up || y <= -t; d.down = d.down || y >= t;
      this.x = x; this.y = y; this.rotate = rot;
      if (rot === 0) { this.sx = x; this.sy = y; } else if (rot === 180) { this.sx = -x; this.sy = -y; } else if (rot === 90) { this.sx = -y; this.sy = x; } else if (rot === 270) { this.sx = y; this.sy = -x; }
      else { const r = rot * Math.PI / 180; this.sx = x * Math.cos(r) - y * Math.sin(r); this.sy = x * Math.sin(r) + y * Math.cos(r); }
      let act = x !== 0 || y !== 0;
      for (const a of ACTIONS) { this.btn[a].derive(!!d[a], dt); if (this.btn[a].down) act = true; }
      this.active = act;
      if (act) this.lastActive = inp.g ? inp.g.frame : 0;
    }
  }

  /* Touch zones: split the screen between players. Each zone has its own on-screen controls and drives the
     controller 'touch:<id>'. rotate: 0 (player at the bottom edge), 180 (player at the top edge, e.g. two people
     facing each other over a phone on a table), 90 (left edge) or 270 (right edge). Everything about a zone is
     laid out and drawn the way its player sees it; zone.draw(ctx, fn) lets you draw your own text/UI that way.
       g.input.setZones(Game2D.touch.faceToFace({ controls: Game2D.touch.layouts.stickAndButton() }))
     Control definitions (positions are in the player's view: at = [fx, fy] of the zone + dx, dy in CSS px):
       { type: 'button', action: 'a', label: 'A', at: [1, 1], dx: -70, dy: -70, r: 40 }
       { type: 'stick', at: [0, 1], dx: 90, dy: -90, r: 60, axis: 'xy' | 'x' | 'y', floating: true, region: [0, 0, 0.5, 1] }
       { type: 'area', action: 'a', region: [0, 0, 1, 1], label: 'TAP!' }      a whole part of the zone is the button
     Sizes are in CSS pixels so buttons are the same physical size on every screen.                          */
  class TouchControl {
    constructor(zone, d) {
      this.zone = zone; this.type = d.type || 'button';
      this.action = d.action || (this.type === 'stick' ? 'stick' : d.id || 'a'); this.id = d.id || this.action;
      this.label = d.label === undefined ? (this.type === 'button' ? (DIR_LABELS[this.action] || this.action.toUpperCase()) : '') : d.label;
      this.at = d.at || [0.5, 0.5]; this.dx = d.dx || 0; this.dy = d.dy || 0;
      this.r = d.r || (this.type === 'stick' ? 60 : 40); this.hit = d.hit || 1.3; this.color = d.color || null;
      this.region = d.region || null; this.floating = d.floating !== false; this.axis = d.axis || 'xy';
      this.hidden = !!d.hidden; this.slide = d.slide !== false; this.deadzone = d.deadzone === undefined ? 0.18 : d.deadzone;
      this.px = 0; this.py = 0; this.cx = 0; this.cy = 0; this.rv = 1;
      this.pointer = null; this.pset = new Set(); this.down = false; this.latched = false; this.justPressed = false; this._p = false;
      this.kx = 0; this.ky = 0; this.presses = 0;
    }
    _press() { if (!this.down) { this.down = true; this._p = true; this.presses++; } }
    _release(id) {
      if (this.type === 'area') { this.pset.delete(id); if (this.pset.size) return; } else this.pointer = null;
      this.down = false;
      if (this.type === 'stick') { this.kx = this.ky = 0; this.cx = this.px; this.cy = this.py; }
    }
    _inRegion(l) { const z = this.zone, r = this.region || [0, 0, 1, 1]; return l.x >= r[0] * z.lw && l.x <= (r[0] + r[2]) * z.lw && l.y >= r[1] * z.lh && l.y <= (r[1] + r[3]) * z.lh; }
  }
  class TouchZone {
    constructor(input, d) {
      this.input = input; this.id = d.id === undefined ? 'p' + (input.zones.length + 1) : String(d.id);
      this.rect = d.rect || { x: 0, y: 0, w: 1, h: 1 }; this.rotate = (((d.rotate || 0) % 360) + 360) % 360;
      this.color = d.color || '#ffffff'; this.label = d.label || ''; this.tint = d.tint || null; this.safe = d.safe !== false; this.data = d.data;
      this.controls = (d.controls || touch.layouts.stickAndButton()).map(c => new TouchControl(this, c));
      this.x = 0; this.y = 0; this.w = 0; this.h = 0; this.lw = 0; this.lh = 0; this.inset = { L: 0, T: 0, R: 0, B: 0 };
      this.pointers = new Map(); this.taps = []; this._taps = []; this._st = { x: 0, y: 0, btn: {} };
    }
    get controller() { return this.input.controller('touch:' + this.id); }
    control(id) { return this.controls.find(c => c.id === id || c.action === id) || null; }
    _layout() {
      const g = this.input.g, v = g.view, s = g.scale, sf = g.safe;
      this.x = v.x + this.rect.x * v.w; this.y = v.y + this.rect.y * v.h; this.w = this.rect.w * v.w; this.h = this.rect.h * v.h;
      const side = this.rotate === 90 || this.rotate === 270;
      this.lw = side ? this.h : this.w; this.lh = side ? this.w : this.h;
      let l = 0, t = 0, r = 0, b = 0;                      // screen-edge safe-area insets that touch this zone
      if (this.safe && sf) {
        if (this.x <= v.x + 0.5) l = sf.left; if (this.y <= v.y + 0.5) t = sf.top;
        if (this.x + this.w >= v.x + v.w - 0.5) r = sf.right; if (this.y + this.h >= v.y + v.h - 0.5) b = sf.bottom;
      }
      this.inset = this.rotate === 180 ? { L: r, T: b, R: l, B: t } : this.rotate === 90 ? { L: t, T: r, R: b, B: l } : this.rotate === 270 ? { L: b, T: l, R: t, B: r } : { L: l, T: t, R: r, B: b };
      const I = this.inset;
      for (const c of this.controls) {
        c.rv = c.r / s;
        if (c.type === 'area') { const rg = c.region || [0, 0, 1, 1]; c.px = (rg[0] + rg[2] / 2) * this.lw; c.py = (rg[1] + rg[3] / 2) * this.lh; }
        else { c.px = I.L + c.at[0] * (this.lw - I.L - I.R) + c.dx / s; c.py = I.T + c.at[1] * (this.lh - I.T - I.B) + c.dy / s; }
        if (c.pointer === null) { c.cx = c.px; c.cy = c.py; }
      }
    }
    contains(x, y) { return x >= this.x && x < this.x + this.w && y >= this.y && y < this.y + this.h; }
    // screen (virtual) <-> the zone's own coordinates (0..lw, 0..lh, as its player sees it)
    toLocal(sx, sy) {
      const dx = sx - (this.x + this.w / 2), dy = sy - (this.y + this.h / 2);
      let lx, ly;
      switch (this.rotate) {
        case 0: lx = dx; ly = dy; break;
        case 180: lx = -dx; ly = -dy; break;
        case 90: lx = dy; ly = -dx; break;
        case 270: lx = -dy; ly = dx; break;
        default: { const r = -this.rotate * Math.PI / 180; lx = dx * Math.cos(r) - dy * Math.sin(r); ly = dx * Math.sin(r) + dy * Math.cos(r); }
      }
      return { x: lx + this.lw / 2, y: ly + this.lh / 2 };
    }
    toScreen(lx, ly) {
      const u = lx - this.lw / 2, v = ly - this.lh / 2;
      let dx, dy;
      switch (this.rotate) {
        case 0: dx = u; dy = v; break;
        case 180: dx = -u; dy = -v; break;
        case 90: dx = -v; dy = u; break;
        case 270: dx = v; dy = -u; break;
        default: { const r = this.rotate * Math.PI / 180; dx = u * Math.cos(r) - v * Math.sin(r); dy = u * Math.sin(r) + v * Math.cos(r); }
      }
      return { x: this.x + this.w / 2 + dx, y: this.y + this.h / 2 + dy };
    }
    // a direction as the player sees it -> screen direction (and back)
    toScreenDir(x, y) { const a = this.toScreen(this.lw / 2 + x, this.lh / 2 + y); return { x: a.x - (this.x + this.w / 2), y: a.y - (this.y + this.h / 2) }; }
    apply(ctx) { ctx.translate(this.x + this.w / 2, this.y + this.h / 2); if (this.rotate) ctx.rotate(this.rotate * Math.PI / 180); ctx.translate(-this.lw / 2, -this.lh / 2); return this; }
    // draw(ctx, (w, h, zone) => { ... }) with the zone's own coordinates, upright for its player
    draw(ctx, fn) { ctx.save(); this.apply(ctx); try { fn(this.lw, this.lh, this); } finally { ctx.restore(); } return this; }
    _pick(l, slideFrom) {
      let best = null, bd = Infinity;
      for (const c of this.controls) {
        if (c === slideFrom || c.type === 'area' || c.hidden) continue;
        if (c.pointer !== null) continue;
        if (slideFrom && c.type !== 'button') continue;
        const d = Math.hypot(l.x - c.px, l.y - c.py);
        let ok = d <= c.rv * c.hit;
        if (!ok && !slideFrom && c.type === 'stick' && c.floating && c.region) ok = c._inRegion(l);
        if (ok && d < bd) { bd = d; best = c; }
      }
      if (!best && !slideFrom) for (const c of this.controls) if (c.type === 'area' && c._inRegion(l)) { best = c; break; }
      return best;
    }
    _grab(c, zp, l) {
      zp.control = c;
      if (c.type === 'area') c.pset.add(zp.id); else c.pointer = zp.id;
      if (c.type === 'stick') {
        if (c.floating && Math.hypot(l.x - c.px, l.y - c.py) > c.rv * 0.5) { c.cx = l.x; c.cy = l.y; } else { c.cx = c.px; c.cy = c.py; }
        this._stick(c, l);
      }
      c._press();
    }
    _stick(c, l) {
      let dx = l.x - c.cx, dy = l.y - c.cy;
      if (c.axis === 'x') dy = 0; else if (c.axis === 'y') dx = 0;
      const R = c.rv;
      let m = Math.hypot(dx, dy);
      if (c.floating && m > R) { const k = (m - R) / m; c.cx += dx * k; c.cy += dy * k; dx -= dx * k; dy -= dy * k; m = R; }
      let vx = m > R ? dx / m : dx / R, vy = m > R ? dy / m : dy / R;
      const len = Math.hypot(vx, vy), dz = c.deadzone;
      if (len < dz) vx = vy = 0; else { const k = Math.min(1, (len - dz) / (1 - dz)) / len; vx *= k; vy *= k; }
      c.kx = vx; c.ky = vy;
    }
    _down(p) {
      const l = this.toLocal(p.x, p.y), zp = { id: p.id, x: l.x, y: l.y, sx: l.x, sy: l.y, control: null };
      this.pointers.set(p.id, zp);
      const c = this._pick(l, null);
      if (c) this._grab(c, zp, l);
      return true;
    }
    _move(p) {
      const zp = this.pointers.get(p.id);
      if (!zp) return;
      const l = this.toLocal(p.x, p.y);
      zp.x = l.x; zp.y = l.y;
      const c = zp.control;
      if (c && c.type === 'stick') this._stick(c, l);
      else if (c && c.type === 'button' && c.slide) {
        const d = Math.hypot(l.x - c.px, l.y - c.py);
        if (d > c.rv * c.hit) {
          const nb = this._pick(l, c);
          if (nb) { c._release(zp.id); this._grab(nb, zp, l); } else if (d > c.rv * c.hit * 1.8) { c._release(zp.id); zp.control = null; }
        }
      } else if (c && c.type === 'area' && !c._inRegion(l)) {
        c._release(zp.id); zp.control = null;
        const nb = this._pick(l, null); if (nb) this._grab(nb, zp, l);
      } else if (!c) { const nb = this._pick(l, null); if (nb && nb.type !== 'stick') this._grab(nb, zp, l); }
    }
    _up(p, tap) {
      const zp = this.pointers.get(p.id);
      if (!zp) return;
      this.pointers.delete(p.id);
      if (zp.control) zp.control._release(zp.id);
      if (tap) this._taps.push({ x: zp.x, y: zp.y, id: p.id });
    }
    _latch() {
      for (const c of this.controls) { c.justPressed = c._p; c.latched = c.down || c._p; c._p = false; }
      this.taps = this._taps; this._taps = [];
    }
    _state() {
      const st = this._st;
      st.x = 0; st.y = 0;
      for (const a of ACTIONS) st.btn[a] = false;
      for (const c of this.controls) {
        if (c.type === 'stick') { st.x += c.kx; st.y += c.ky; }
        else if (c.latched) st.btn[c.action] = true;
      }
      st.x = clamp(st.x, -1, 1); st.y = clamp(st.y, -1, 1);
      if (st.btn.left || st.btn.right) st.x = (st.btn.right ? 1 : 0) - (st.btn.left ? 1 : 0) || st.x;
      if (st.btn.up || st.btn.down) st.y = (st.btn.down ? 1 : 0) - (st.btn.up ? 1 : 0) || st.y;
      return st;
    }
    _drawControls(ctx) {
      const g = this.input.g, u = 1 / g.scale;
      this.draw(ctx, (lw, lh) => {
        if (this.tint) { ctx.fillStyle = this.tint; ctx.fillRect(0, 0, lw, lh); }
        for (const c of this.controls) {
          if (c.hidden) continue;
          const col = c.color || this.color;
          if (c.type === 'area') {
            if (c.label) g.draw.text(c.label, c.px, c.py, { size: Math.min(lw, lh) * 0.14, color: c.down ? col : 'rgba(255,255,255,0.35)', stroke: c.down ? INK : 'rgba(0,0,0,0.25)' });
            continue;
          }
          if (c.type === 'stick') {
            ctx.beginPath(); ctx.arc(c.cx, c.cy, c.rv, 0, TAU);
            ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill(); ctx.lineWidth = 2.5 * u; ctx.strokeStyle = c.down ? color.alpha(col, 0.8) : 'rgba(255,255,255,0.35)'; ctx.stroke();
            const kx = c.cx + c.kx * c.rv, ky = c.cy + c.ky * c.rv;
            ctx.beginPath(); ctx.arc(kx, ky, c.rv * 0.46, 0, TAU);
            ctx.fillStyle = c.down ? color.alpha(col, 0.75) : 'rgba(255,255,255,0.38)'; ctx.fill();
            ctx.lineWidth = 2.5 * u; ctx.strokeStyle = 'rgba(20,14,30,0.55)'; ctx.stroke();
            continue;
          }
          const r = c.rv * (c.down ? 0.94 : 1);
          ctx.beginPath(); ctx.arc(c.px, c.py, r, 0, TAU);
          ctx.fillStyle = c.down ? color.alpha(col, 0.6) : 'rgba(255,255,255,0.16)'; ctx.fill();
          ctx.lineWidth = 3 * u; ctx.strokeStyle = c.down ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)'; ctx.stroke();
          if (c.label) g.draw.text(c.label, c.px, c.py + r * 0.04, { size: r * 0.78, color: '#fff', strokeWidth: Math.max(2 * u, r * 0.12) });
        }
      });
    }
  }
  // Ready-made zone splits and control layouts. Every split takes { controls, colors, ids, tint } and returns zone
  // definitions for g.input.setZones(). controls can be a list (same for everyone) or a function (index) -> list.
  const ZONE_COLORS = ['#4cc9f0', '#ff5d73', '#3ddc97', '#ffd23f'];
  function zoneDefs(rects, rots, o) {
    return rects.map((r, i) => ({
      id: (o.ids && o.ids[i]) || 'p' + (i + 1), rect: r, rotate: rots[i], color: (o.colors && o.colors[i]) || ZONE_COLORS[i % 4],
      controls: typeof o.controls === 'function' ? o.controls(i) : o.controls, tint: o.tint ? color.alpha((o.colors && o.colors[i]) || ZONE_COLORS[i % 4], 0.08) : null,
      label: (o.labels && o.labels[i]) || '',
    }));
  }
  const touch = {
    // two players facing each other over a phone lying flat: p1 bottom half, p2 top half turned 180°
    faceToFace: (o = {}) => zoneDefs([{ x: 0, y: 0.5, w: 1, h: 0.5 }, { x: 0, y: 0, w: 1, h: 0.5 }], [0, 180], o),
    // two players side by side (both at the bottom edge, phone held sideways): p1 left half, p2 right half
    sideBySide: (o = {}) => zoneDefs([{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }], [0, 0], o),
    // players at the two short ends of a phone lying flat sideways: p1 left half (turned 90°), p2 right half (270°)
    ends: (o = {}) => zoneDefs([{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }], [90, 270], o),
    // four players: p1 bottom-left, p2 bottom-right, p3 top-left and p4 top-right (both turned 180°)
    quarters: (o = {}) => zoneDefs([{ x: 0, y: 0.5, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, { x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }], [0, 0, 180, 180], o),
    // one player, the whole screen
    single: (o = {}) => zoneDefs([{ x: 0, y: 0, w: 1, h: 1 }], [o.rotate || 0], o),
    layouts: {
      stickAndButton: (o = {}) => [{ type: 'stick', at: [0, 1], dx: 95, dy: -95, r: o.r || 58, region: [0, 0, 0.5, 1] }, { type: 'button', action: 'a', at: [1, 1], dx: -78, dy: -82, r: 44, label: o.label }],
      stickAndButtons: (actions = ['a', 'b'], o = {}) => [{ type: 'stick', at: [0, 1], dx: 95, dy: -95, r: o.r || 58, region: [0, 0, 0.5, 1] }]
        .concat(actions.map((a, i) => ({ type: 'button', action: a, at: [1, 1], dx: [-72, -158, -64, -150][i % 4], dy: [-70, -44, -156, -130][i % 4], r: 38, label: o.labels ? o.labels[i] : undefined }))),
      // ◀ ▶ on the left, actions on the right (a platformer: leftRight(['up', 'a'], { labels: ['▲', '✋'] }))
      leftRight: (actions = ['a'], o = {}) => [{ type: 'button', action: 'left', at: [0, 1], dx: 62, dy: -66, r: 40 }, { type: 'button', action: 'right', at: [0, 1], dx: 158, dy: -66, r: 40 }]
        .concat(actions.map((a, i) => ({ type: 'button', action: a, at: [1, 1], dx: -62 - i * 96, dy: -66, r: 40, label: o.labels ? o.labels[i] : undefined }))),
      // one big button: the whole zone (or a region of it)
      oneButton: (action = 'a', label = '', region) => [{ type: 'area', action, label, region }],
      // left half / right half of the zone are two buttons
      twoButtons: (actions = ['left', 'right'], labels = ['', '']) => [{ type: 'area', action: actions[0], label: labels[0], region: [0, 0, 0.5, 1] }, { type: 'area', action: actions[1], label: labels[1], region: [0.5, 0, 0.5, 1] }],
      // a left-right slider stick across the zone (paddle games)
      slider: (o = {}) => [{ type: 'stick', axis: 'x', at: [0.5, 1], dy: -70, r: o.r || 60, region: [0, 0, 1, 1] }].concat(o.button ? [{ type: 'button', action: o.button, at: [1, 1], dx: -60, dy: -150, r: 36 }] : []),
    },
  };

  const PREVENT_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown'];
  const isTyping = t => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
  class Input {
    constructor(g, o = {}) {
      this.g = g; this.o = o; this.keys = new Map(); this.pointers = new Map(); this.pads = [0, 1, 2, 3].map(i => new Pad(i));
      this.mouse = { x: 0, y: 0, over: false, wheel: 0, _wheel: 0, btn: [new Btn(), new Btn(), new Btn()] };
      this.pointer = { x: 0, y: 0, down: false, pressed: false, released: false, type: 'mouse', id: null, _b: new Btn() };
      this.taps = []; this._taps = []; this.controllers = new Map(); this.zones = []; this.zoneShow = 'touch'; this.lastType = 'mouse';
      this.touchSeen = !!(HAS_DOM && root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
      this.nav = { up: false, down: false, left: false, right: false, confirm: false, back: false, any: false };
      this.keymaps = KEYMAPS; this.deadzone = 0.2; this.mode = o.keyboard === undefined ? 'window' : o.keyboard;
      this.preventKeys = o.preventKeys === undefined ? PREVENT_KEYS : o.preventKeys;
      this._h = {};
      this._bind();
    }
    _bind() {
      const g = this.g, cv = g.canvas, h = this._h;
      if (this.mode) {
        const kt = this.mode === 'focus' ? cv : root;
        h.kd = e => this._key(e, true); h.ku = e => this._key(e, false);
        kt.addEventListener('keydown', h.kd); kt.addEventListener('keyup', h.ku);
        if (this.mode === 'focus' && !cv.hasAttribute('tabindex')) cv.tabIndex = 0;
        h.kt = kt;
      }
      h.blur = () => this.releaseAll();
      root.addEventListener('blur', h.blur);
      h.pd = e => this._pd(e); h.pm = e => this._pm(e); h.pu = e => this._pu(e, false); h.pc = e => this._pu(e, true);
      h.pl = e => { if (e.pointerType === 'mouse') this.mouse.over = false; };
      h.wh = e => { this.mouse._wheel += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1); if (this.o.preventWheel) e.preventDefault(); };
      h.cm = e => e.preventDefault();
      cv.addEventListener('pointerdown', h.pd); cv.addEventListener('pointermove', h.pm); cv.addEventListener('pointerup', h.pu);
      cv.addEventListener('pointercancel', h.pc); cv.addEventListener('lostpointercapture', h.pc); cv.addEventListener('pointerleave', h.pl);
      cv.addEventListener('wheel', h.wh, { passive: !this.o.preventWheel }); cv.addEventListener('contextmenu', h.cm);
    }
    _destroy() {
      const g = this.g, cv = g.canvas, h = this._h;
      if (h.kt) { h.kt.removeEventListener('keydown', h.kd); h.kt.removeEventListener('keyup', h.ku); }
      root.removeEventListener('blur', h.blur);
      cv.removeEventListener('pointerdown', h.pd); cv.removeEventListener('pointermove', h.pm); cv.removeEventListener('pointerup', h.pu);
      cv.removeEventListener('pointercancel', h.pc); cv.removeEventListener('lostpointercapture', h.pc); cv.removeEventListener('pointerleave', h.pl);
      cv.removeEventListener('wheel', h.wh); cv.removeEventListener('contextmenu', h.cm);
    }
    _key(e, isDown) {
      if (this.g.destroyed) return;
      if (isDown && isTyping(e.target)) return;
      const code = e.code || e.key;
      if (!code) return;
      let k = this.keys.get(code);
      if (!k) { k = new Btn(); this.keys.set(code, k); }
      if (isDown) {
        k.press();
        this.g._onKey(code, e);
        const pk = this.preventKeys;
        if (pk && (pk === true || pk.indexOf(code) >= 0) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      } else k.release();
    }
    releaseAll() {
      for (const k of this.keys.values()) k.release();
      for (const b of this.mouse.btn) b.release();
      for (const id of [...this.pointers.keys()]) this._up(id, undefined, undefined, true);
    }
    _pd(e) {
      if (this.g.destroyed) return;
      if (e.cancelable) e.preventDefault();
      if (this.mode === 'focus') { try { this.g.canvas.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }
      try { this.g.canvas.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointers can't be captured */ }
      const v = this.g.toVirtual(e.clientX, e.clientY);
      this._down(e.pointerId, v.x, v.y, e.pointerType || 'mouse', e.button || 0);
    }
    _pm(e) { if (this.g.destroyed) return; const v = this.g.toVirtual(e.clientX, e.clientY); this._move(e.pointerId, v.x, v.y, e.pointerType || 'mouse'); }
    _pu(e, cancel) { if (this.g.destroyed) return; const v = this.g.toVirtual(e.clientX, e.clientY); this._up(e.pointerId, v.x, v.y, cancel); }
    _down(id, x, y, type, button) {
      if (this.pointers.has(id)) this._up(id, x, y, true);
      const g = this.g;
      this.lastType = type;
      if (type !== 'mouse') this.touchSeen = true;
      const p = { id, x, y, sx: x, sy: y, type, button, t0: g.realTime, moved: 0, owner: null };
      this.pointers.set(id, p);
      if (type === 'mouse') { this.mouse.x = x; this.mouse.y = y; this.mouse.over = true; const b = this.mouse.btn[button]; if (b) b.press(); }
      if (this.pointer.id === null || type === 'mouse') { this.pointer.id = id; this.pointer.type = type; this.pointer.x = x; this.pointer.y = y; this.pointer._b.press(); }
      if (g._uiPointer(p, 'down')) { p.owner = 'ui'; return; }
      for (const z of this.zones) if (z.contains(x, y)) { z._down(p); p.owner = z; break; }
    }
    _move(id, x, y, type) {
      if (type === 'mouse') { this.mouse.x = x; this.mouse.y = y; this.mouse.over = true; }
      if (this.pointer.id === id || (this.pointer.id === null && type === 'mouse')) { this.pointer.x = x; this.pointer.y = y; }
      const p = this.pointers.get(id);
      if (!p) return;
      p.moved = Math.max(p.moved, Math.hypot(x - p.sx, y - p.sy) * this.g.scale);
      p.x = x; p.y = y;
      if (p.owner === 'ui') this.g._uiPointer(p, 'move'); else if (p.owner) p.owner._move(p);
    }
    _up(id, x, y, cancel) {
      const p = this.pointers.get(id);
      if (!p) return;
      this.pointers.delete(id);
      if (x !== undefined) { p.x = x; p.y = y; }
      if (p.type === 'mouse') { const b = this.mouse.btn[p.button]; if (b) b.release(); }
      if (this.pointer.id === id) { this.pointer._b.release(); this.pointer.x = p.x; this.pointer.y = p.y; this.pointer.id = null; }
      const tap = !cancel && p.moved < 14 && this.g.realTime - p.t0 < 0.4;
      if (tap) this._taps.push({ x: p.x, y: p.y, id, type: p.type, zone: p.owner && p.owner !== 'ui' ? p.owner.id : null, ui: p.owner === 'ui' });
      if (p.owner === 'ui') this.g._uiPointer(p, cancel ? 'cancel' : 'up'); else if (p.owner) p.owner._up(p, tap);
    }
    _pollPads() {
      let list = null;
      try { list = HAS_DOM && navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { list = null; }
      for (let i = 0; i < 4; i++) {
        const gp = list && list[i], p = this.pads[i];
        p._poll(gp && gp.connected !== false ? gp : null, this.deadzone);
        for (const n of p.justPressed) this.g._onPad(i, n);
      }
    }
    _beginStep(dt) {
      for (const k of this.keys.values()) k.latch(dt);
      for (const b of this.mouse.btn) b.latch(dt);
      for (const p of this.pads) p._latch(dt);
      const pb = this.pointer._b;
      pb.latch(dt); this.pointer.down = pb.down; this.pointer.pressed = pb.pressed; this.pointer.released = pb.released;
      this.mouse.wheel = this.mouse._wheel; this.mouse._wheel = 0;
      this.taps = this._taps; this._taps = [];
      for (const z of this.zones) z._latch();
      for (const c of this.controllers.values()) c._update(dt);
      const P = k => { const b = this.keys.get(k); return !!(b && b.pressed); };
      const n = this.nav;
      n.up = P('ArrowUp') || P('KeyW'); n.down = P('ArrowDown') || P('KeyS'); n.left = P('ArrowLeft') || P('KeyA'); n.right = P('ArrowRight') || P('KeyD');
      n.confirm = P('Enter') || P('Space') || P('NumpadEnter'); n.back = P('Backspace');
      for (const p of this.pads) {
        if (!p.connected) continue;
        n.up = n.up || p.btn.up.pressed || p.stick.up.pressed; n.down = n.down || p.btn.down.pressed || p.stick.down.pressed;
        n.left = n.left || p.btn.left.pressed || p.stick.left.pressed; n.right = n.right || p.btn.right.pressed || p.stick.right.pressed;
        n.confirm = n.confirm || p.btn.a.pressed; n.back = n.back || p.btn.b.pressed;
      }
      n.any = n.up || n.down || n.left || n.right || n.confirm || n.back;
    }
    // keyboard by KeyboardEvent.code; pass a list to check any of them
    down(code) { if (Array.isArray(code)) return code.some(c => this.down(c)); const k = this.keys.get(code); return !!(k && k.down); }
    pressed(code) { if (Array.isArray(code)) return code.some(c => this.pressed(c)); const k = this.keys.get(code); return !!(k && k.pressed); }
    released(code) { if (Array.isArray(code)) return code.some(c => this.released(c)); const k = this.keys.get(code); return !!(k && k.released); }
    anyKey() { for (const k of this.keys.values()) if (k.pressed) return true; return false; }
    mouseDown(b = 0) { const x = this.mouse.btn[b]; return !!(x && x.down); }
    mousePressed(b = 0) { const x = this.mouse.btn[b]; return !!(x && x.pressed); }
    mouseReleased(b = 0) { const x = this.mouse.btn[b]; return !!(x && x.released); }
    // the pointer in world coordinates of a camera (default: the game's camera)
    world(p = this.pointer, cam = this.g.camera) { return cam.toWorld(p.x, p.y); }
    controller(scheme = 'keyboard') {
      let c = this.controllers.get(scheme);
      if (!c) { c = new Controller(this, scheme); this.controllers.set(scheme, c); }
      return c;
    }
    // "Press a button to join": the first control set (from the list) with any button pressed this step, or null.
    detect(schemes) {
      const list = schemes || controls.list().concat(this.zones.map(z => 'touch:' + z.id));
      for (const s of list) {
        const km = this.keymaps[s];
        if (km) { for (const a of ACTIONS) for (const code of km[a] || []) { const k = this.keys.get(code); if (k && k.pressed) return s; } continue; }
        const m = /^pad(\d)$/.exec(s);
        if (m) { const p = this.pads[+m[1]]; if (p.connected && p.any()) return s; continue; }
        const t = /^touch(?::(.+))?$/.exec(s);
        if (t) { const z = t[1] ? this.zone(t[1]) : this.zones[0]; if (z && (z.taps.length || z.controls.some(c => c.justPressed))) return s; }
      }
      return null;
    }
    label(scheme, action) {
      const t = /^touch(?::(.+))?$/.exec(scheme);
      if (t) {
        const z = t[1] ? this.zone(t[1]) : this.zones[0], c = z && z.controls.find(k => k.action === action);
        return c ? (c.label || DIR_LABELS[action] || action.toUpperCase()) : (DIR_LABELS[action] || action.toUpperCase());
      }
      return controls.label(scheme, action);
    }
    setZones(defs, o = {}) {
      for (const p of this.pointers.values()) if (p.owner && p.owner !== 'ui') p.owner = null;
      this.zones = [];
      for (const d of defs || []) this.zones.push(new TouchZone(this, d));
      if (o.show) this.zoneShow = o.show;
      this.layoutZones();
      return this.zones;
    }
    clearZones() { return this.setZones([]); }
    zone(id) { return this.zones.find(z => z.id === String(id)) || null; }
    layoutZones() { for (const z of this.zones) z._layout(); }
    // are the on-screen controls showing? show: 'touch' (once a finger has touched, or on touch devices), 'always', 'never'
    zonesVisible() { return this.zones.length > 0 && (this.zoneShow === 'always' || (this.zoneShow === 'touch' && this.touchSeen)); }
    _drawZones(ctx) { if (this.zonesVisible()) for (const z of this.zones) z._drawControls(ctx); }
    // Tests: dispatch a real PointerEvent on the canvas at virtual screen coordinates.
    simulate(type, id, x, y, o) {
      o = o || {};
      const c = this.g.toClient(x, y), down = type === 'down' || type === 'move';
      const ev = new PointerEvent('pointer' + type, { pointerId: id, pointerType: o.pointerType || 'touch', clientX: c.x, clientY: c.y, bubbles: true, cancelable: true, isPrimary: !!o.primary, button: 0, buttons: down ? 1 : 0 });
      this.g.canvas.dispatchEvent(ev);
      return this;
    }
  }

  /* ======================================================================================================
     Draw: helpers for a consistent cartoon look. g.draw is bound to the game's canvas; new Game2D.Draw(ctx)
     wraps any 2D context (an offscreen canvas, a cache). Coordinates are whatever the context's transform says
     (virtual units inside a game, world units inside camera.draw).
     A "paint" says how to fill and outline a shape:
       '#ffcc00'                                  fill, with the style's ink outline (d.style.outline = false turns it off)
       { fill: '#fc0', stroke: '#000', lw: 3 }    stroke: false / null for no outline; leave out fill for outline only
       { fill, alpha: 0.5, dash: [6, 4] }
     d.style = { ink, line, outline, font, weight, text, textStroke } holds the defaults.
     ====================================================================================================== */
  function rrPath(c, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    let tl, tr, br, bl;
    if (Array.isArray(r)) { tl = r[0] || 0; tr = r.length > 1 ? r[1] : tl; br = r.length > 2 ? r[2] : tl; bl = r.length > 3 ? r[3] : tr; }
    else tl = tr = br = bl = r || 0;
    const m = Math.min(w, h) / 2;
    tl = Math.min(tl, m); tr = Math.min(tr, m); br = Math.min(br, m); bl = Math.min(bl, m);
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y); if (tr) c.arcTo(x + w, y, x + w, y + tr, tr);
    c.lineTo(x + w, y + h - br); if (br) c.arcTo(x + w, y + h, x + w - br, y + h, br);
    c.lineTo(x + bl, y + h); if (bl) c.arcTo(x, y + h, x, y + h - bl, bl);
    c.lineTo(x, y + tl); if (tl) c.arcTo(x, y, x + tl, y, tl);
    c.closePath();
  }
  // points can be [[x, y], ...], [{ x, y }, ...] or a flat [x, y, x, y, ...]
  function eachPoint(pts, fn) {
    if (!pts || !pts.length) return;
    if (typeof pts[0] === 'number') { for (let i = 0; i + 1 < pts.length; i += 2) fn(pts[i], pts[i + 1], i / 2); return; }
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (Array.isArray(p)) fn(p[0], p[1], i); else fn(p.x, p.y, i); }
  }
  function toXY(pts) { const out = []; eachPoint(pts, (x, y) => out.push({ x, y })); return out; }
  function wrapLines(c, str, width) {
    const out = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (line && c.measureText(t).width > width) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }

  class Draw {
    constructor(ctx, g) {
      this.ctx = ctx; this.g = g || null;
      this.style = { ink: INK, line: 2.5, outline: true, font: FONT, weight: 800, text: '#ffffff', textStroke: INK };
    }
    _paint(paint) {
      const c = this.ctx, st = this.style;
      let fill = null, stroke = null, lw = st.line, alpha, dash;
      if (paint === undefined || paint === null) stroke = st.ink;
      else if (typeof paint === 'object' && paint.constructor === Object) {
        fill = paint.fill === undefined ? null : paint.fill;
        stroke = paint.stroke === undefined ? (st.outline && fill ? st.ink : (fill ? null : st.ink)) : paint.stroke;
        if (paint.lw !== undefined) lw = paint.lw;
        alpha = paint.alpha; dash = paint.dash;
      } else { fill = paint; stroke = st.outline ? st.ink : null; }
      let ga = 0;
      if (alpha !== undefined) { ga = c.globalAlpha; c.globalAlpha = ga * alpha; }
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke && lw > 0) {
        c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
        if (dash) c.setLineDash(dash);
        c.stroke();
        if (dash) c.setLineDash([]);
      }
      if (alpha !== undefined) c.globalAlpha = ga;
      return this;
    }
    rect(x, y, w, h, paint) { const c = this.ctx; c.beginPath(); c.rect(x, y, w, h); return this._paint(paint); }
    // r: one radius or [topLeft, topRight, bottomRight, bottomLeft]
    rrect(x, y, w, h, r, paint) { const c = this.ctx; c.beginPath(); rrPath(c, x, y, w, h, r); return this._paint(paint); }
    circle(x, y, r, paint) { const c = this.ctx; c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); return this._paint(paint); }
    ellipse(x, y, rx, ry, paint, rot = 0) { const c = this.ctx; c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); return this._paint(paint); }
    poly(pts, paint) { const c = this.ctx; c.beginPath(); eachPoint(pts, (x, y, i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); return this._paint(paint); }
    // path(points, paint, { closed, smooth }): smooth draws a rounded curve through the points (blobs, ropes, hair)
    path(pts, paint, o = {}) {
      const c = this.ctx, P = toXY(pts), n = P.length;
      if (n < 2) return this;
      c.beginPath();
      if (!o.smooth || n < 3) { c.moveTo(P[0].x, P[0].y); for (let i = 1; i < n; i++) c.lineTo(P[i].x, P[i].y); if (o.closed) c.closePath(); }
      else if (o.closed) {
        const m = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        let s = m(P[n - 1], P[0]);
        c.moveTo(s.x, s.y);
        for (let i = 0; i < n; i++) { const e = m(P[i], P[(i + 1) % n]); c.quadraticCurveTo(P[i].x, P[i].y, e.x, e.y); }
        c.closePath();
      } else {
        c.moveTo(P[0].x, P[0].y);
        for (let i = 1; i < n - 1; i++) { const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2; c.quadraticCurveTo(P[i].x, P[i].y, mx, my); }
        c.lineTo(P[n - 1].x, P[n - 1].y);
      }
      return this._paint(o.closed ? paint : (typeof paint === 'string' ? { stroke: paint } : paint));
    }
    line(x1, y1, x2, y2, col = this.style.ink, lw = this.style.line) { const c = this.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); return this._paint({ stroke: col, lw }); }
    lines(pts, col = this.style.ink, lw = this.style.line, smooth) { return this.path(pts, { stroke: col, lw }, { smooth }); }
    arc(x, y, r, a0, a1, paint, pie) { const c = this.ctx; c.beginPath(); if (pie) c.moveTo(x, y); c.arc(x, y, r, a0, a1); if (pie) c.closePath(); return this._paint(pie ? paint : (typeof paint === 'string' ? { stroke: paint } : paint)); }
    ring(x, y, r, thick, col) { const c = this.ctx; c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); return this._paint({ stroke: col || this.style.ink, lw: thick }); }
    star(x, y, r, paint, n = 5, inner = 0.48, rot = -Math.PI / 2) { const c = this.ctx; c.beginPath(); starPath(c, x, y, r, n, inner, rot); return this._paint(paint); }
    // a thick rounded stick from (x1, y1) to (x2, y2), outlined: arms, legs, pipes
    capsule(x1, y1, x2, y2, r, paint) {
      const c = this.ctx, st = this.style;
      const fill = typeof paint === 'object' && paint && paint.constructor === Object ? paint.fill : paint;
      const stroke = typeof paint === 'object' && paint && paint.constructor === Object && paint.stroke !== undefined ? paint.stroke : (st.outline ? st.ink : null);
      const lw = typeof paint === 'object' && paint && paint.lw !== undefined ? paint.lw : st.line;
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = r * 2 + lw * 2; c.stroke(); }
      if (fill) { c.strokeStyle = fill; c.lineWidth = r * 2; c.stroke(); }
      return this;
    }
    // the same for a bent limb through several points: limb([[x,y], [x,y], [x,y]], width, color)
    limb(pts, w, col, outline = this.style.outline ? this.style.ink : null) {
      if (outline) this.path(pts, { stroke: outline, lw: w + this.style.line * 2 });
      return this.path(pts, { stroke: col, lw: w });
    }
    arrow(x1, y1, x2, y2, col = this.style.ink, lw = this.style.line, head = 10) {
      const a = Math.atan2(y2 - y1, x2 - x1);
      this.line(x1, y1, x2, y2, col, lw);
      return this.path([[x2 - Math.cos(a - 0.5) * head, y2 - Math.sin(a - 0.5) * head], [x2, y2], [x2 - Math.cos(a + 0.5) * head, y2 - Math.sin(a + 0.5) * head]], { stroke: col, lw });
    }
    // a lumpy round shape (clouds, bushes, splats). o: { n: 9 bumps, wobble: 0.18, seed }
    blob(x, y, r, paint, o = {}) {
      const n = o.n || 9, w = o.wobble === undefined ? 0.18 : o.wobble, rr = rng(o.seed === undefined ? 7 : o.seed), pts = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU, k = r * (1 + (rr() * 2 - 1) * w); pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k * (o.squash || 1)]); }
      return this.path(pts, paint, { closed: true, smooth: true });
    }
    // text(str, x, y, { size, color, align, baseline, weight, font, stroke (colour or false), strokeWidth,
    //   shadow (true or colour), shadowX, shadowY, maxWidth (shrinks to fit), minSize, wrap (width), lineHeight, alpha })
    // returns the font size it used
    text(str, x, y, o = {}) {
      const c = this.ctx, st = this.style;
      str = String(str);
      let size = o.size || 24;
      const weight = o.weight || st.weight, family = o.font || st.font;
      c.font = `${weight} ${size}px ${family}`;
      let lines = o.wrap ? wrapLines(c, str, o.wrap) : str.split('\n');
      if (o.maxWidth) {
        let w = 0;
        for (const l of lines) w = Math.max(w, c.measureText(l).width);
        if (w > o.maxWidth) { size = Math.max(o.minSize || 6, size * o.maxWidth / w); c.font = `${weight} ${size}px ${family}`; if (o.wrap) lines = wrapLines(c, str, o.wrap); }
      }
      c.textAlign = o.align || 'center'; c.textBaseline = o.baseline || 'middle';
      const lh = size * (o.lineHeight || 1.15), n = lines.length, base = c.textBaseline;
      const y0 = base === 'top' || base === 'hanging' ? y : base === 'middle' ? y - (n - 1) * lh / 2 : y - (n - 1) * lh;
      const fill = o.color || st.text, stroke = o.stroke === undefined ? st.textStroke : o.stroke, sw = o.strokeWidth || Math.max(2, size / 6);
      const ga = c.globalAlpha;
      if (o.alpha !== undefined) c.globalAlpha = ga * o.alpha;
      c.lineJoin = 'round'; c.miterLimit = 2;
      for (let i = 0; i < n; i++) {
        const s = lines[i], ly = y0 + i * lh;
        if (o.shadow) {
          const sc = o.shadow === true ? 'rgba(20,10,30,0.35)' : o.shadow, sx = o.shadowX || 0, sy = o.shadowY === undefined ? Math.max(1.5, size * 0.08) : o.shadowY;
          c.fillStyle = sc;
          if (stroke) { c.lineWidth = sw; c.strokeStyle = sc; c.strokeText(s, x + sx, ly + sy); }
          c.fillText(s, x + sx, ly + sy);
        }
        if (stroke) { c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(s, x, ly); }
        c.fillStyle = fill; c.fillText(s, x, ly);
      }
      if (o.alpha !== undefined) c.globalAlpha = ga;
      return size;
    }
    measure(str, o = {}) { const c = this.ctx; c.font = `${o.weight || this.style.weight} ${o.size || 24}px ${o.font || this.style.font}`; return c.measureText(String(str)).width; }
    // a soft round shadow on the ground under something
    shadow(x, y, rx, ry, a = 0.25) {
      const c = this.ctx;
      ry = ry === undefined ? rx * 0.28 : ry;
      c.save(); c.translate(x, y); c.scale(1, ry / Math.max(0.01, rx));
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, `rgba(25,12,35,${a})`); gr.addColorStop(0.6, `rgba(25,12,35,${a * 0.75})`); gr.addColorStop(1, 'rgba(25,12,35,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
      return this;
    }
    glow(x, y, r, col = '#ffffff', a = 1, additive = false) {
      const c = this.ctx, gr = c.createRadialGradient(x, y, 0, x, y, r), ga = c.globalAlpha;
      gr.addColorStop(0, col); gr.addColorStop(1, color.alpha(col, 0));
      c.globalAlpha = ga * a; if (additive) c.globalCompositeOperation = 'lighter';
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.globalAlpha = ga; if (additive) c.globalCompositeOperation = 'source-over';
      return this;
    }
    // softShadow({ blur: 12, color, x: 0, y: 4 }, () => draw things) gives whatever fn draws a blurred drop shadow
    softShadow(o, fn) {
      const c = this.ctx, k = this._pxScale();
      c.save(); c.shadowColor = o.color || 'rgba(20,10,30,0.35)'; c.shadowBlur = (o.blur === undefined ? 12 : o.blur) * k;
      c.shadowOffsetX = (o.x || 0) * k; c.shadowOffsetY = (o.y === undefined ? 4 : o.y) * k;
      try { fn(this); } finally { c.restore(); }
      return this;
    }
    _pxScale() { const t = this.ctx.getTransform ? this.ctx.getTransform() : null; return t ? Math.hypot(t.a, t.b) : 1; }
    // gradients: colours spread evenly, or [offset, colour] pairs
    linear(x0, y0, x1, y1, ...stops) { return addStops(this.ctx.createLinearGradient(x0, y0, x1, y1), stops); }
    radial(x, y, r, ...stops) { return addStops(this.ctx.createRadialGradient(x, y, 0, x, y, r), stops); }
    // image(img, x, y, { w, h, scale, anchor: [0.5, 1], center, rot, flipX, flipY, alpha, sx, sy, sw, sh (source rect) })
    image(img, x, y, o = {}) {
      if (!img) return this;
      const c = this.ctx, sw = o.sw || img.naturalWidth || img.width, sh = o.sh || img.naturalHeight || img.height;
      if (!sw || !sh) return this;
      const w = o.w || sw * (o.scale || 1), h = o.h || sh * (o.scale || 1);
      const ax = o.anchor ? o.anchor[0] : o.center ? 0.5 : 0, ay = o.anchor ? o.anchor[1] : o.center ? 0.5 : 0;
      const snap = this.g && this.g.pixelArt && o.snap !== false;
      if (!o.rot && !o.flipX && !o.flipY && o.alpha === undefined) {
        let dx = x - w * ax, dy = y - h * ay;
        if (snap) { dx = Math.round(dx); dy = Math.round(dy); }
        c.drawImage(img, o.sx || 0, o.sy || 0, sw, sh, dx, dy, w, h);
        return this;
      }
      c.save();
      c.translate(snap ? Math.round(x) : x, snap ? Math.round(y) : y);
      if (o.rot) c.rotate(o.rot);
      if (o.flipX || o.flipY) c.scale(o.flipX ? -1 : 1, o.flipY ? -1 : 1);
      if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
      c.drawImage(img, o.sx || 0, o.sy || 0, sw, sh, -w * ax, -h * ay, w, h);
      c.restore();
      return this;
    }
    sprite(sheet, frame, x, y, o) { sheet.draw(this, frame, x, y, o); return this; }
    cached(cache, x, y, o) { cache.draw(this, x, y, o); return this; }
    // transforms: push({ x, y, rot, scale, sx, sy, alpha }) ... pop(), or with({...}, () => ...)
    push(o = {}) {
      const c = this.ctx;
      c.save();
      if (o.x || o.y) c.translate(o.x || 0, o.y || 0);
      if (o.rot) c.rotate(o.rot);
      if (o.scale !== undefined || o.sx !== undefined || o.sy !== undefined) c.scale(o.sx === undefined ? (o.scale === undefined ? 1 : o.scale) : o.sx, o.sy === undefined ? (o.scale === undefined ? 1 : o.scale) : o.sy);
      if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
      return this;
    }
    pop() { this.ctx.restore(); return this; }
    with(o, fn) { this.push(o); try { fn(this); } finally { this.pop(); } return this; }
    // fill the whole visible screen (inside a game) or the whole canvas
    clear(col) {
      const c = this.ctx;
      if (this.g) { const v = this.g.view; if (col) { c.fillStyle = col; c.fillRect(v.x, v.y, v.w, v.h); } else c.clearRect(v.x, v.y, v.w, v.h); }
      else { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (col) { c.fillStyle = col; c.fillRect(0, 0, c.canvas.width, c.canvas.height); } else c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
      return this;
    }
  }
  function addStops(gr, stops) {
    const n = stops.length;
    stops.forEach((s, i) => { if (Array.isArray(s)) gr.addColorStop(clamp(s[0]), s[1]); else gr.addColorStop(n > 1 ? i / (n - 1) : 0, s); });
    return gr;
  }

  // Images and sprite sheets
  function makeCanvas(w = 1, h = 1) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  // Draw a picture once in code and use it like an image: canvasImage(64, 64, (d, ctx) => d.circle(32, 32, 20, '#f60'))
  function canvasImage(w, h, fn, o = {}) {
    const s = o.scale || 1, cv = makeCanvas(w * s, h * s), ctx = cv.getContext('2d');
    ctx.setTransform(s, 0, 0, s, 0, 0);
    if (o.pixelArt) ctx.imageSmoothingEnabled = false;
    fn(new Draw(ctx, null), ctx);
    return cv;
  }
  function loadImage(src) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Game2D: could not load image ' + src)); im.src = src; });
  }
  function loadImages(map) {
    const keys = Object.keys(map);
    return Promise.all(keys.map(k => loadImage(map[k]))).then(list => { const out = {}; keys.forEach((k, i) => { out[k] = list[i]; }); return out; });
  }
  // A grid sprite sheet: Game2D.sheet(img, 32, 32).anim('run', [4, 5, 6, 7], 12)
  //   d.sprite(sheet, 'run', x, y, { t: time, scale: 2, flipX }) or a frame number; anchor defaults to the centre
  class Sheet {
    constructor(img, fw, fh, o = {}) { this.img = img; this.fw = fw; this.fh = fh || fw; this.margin = o.margin || 0; this.spacing = o.spacing || 0; this.anchor = o.anchor || [0.5, 0.5]; this.anims = {}; }
    get cols() { const w = this.img.naturalWidth || this.img.width || 0; return Math.max(1, Math.floor((w - 2 * this.margin + this.spacing) / (this.fw + this.spacing))); }
    get count() { const h = this.img.naturalHeight || this.img.height || 0; return this.cols * Math.max(1, Math.floor((h - 2 * this.margin + this.spacing) / (this.fh + this.spacing))); }
    frameRect(i) { const cols = this.cols, cx = i % cols, cy = Math.floor(i / cols); return [this.margin + cx * (this.fw + this.spacing), this.margin + cy * (this.fh + this.spacing), this.fw, this.fh]; }
    anim(name, frames, fps = 10, loop = true) { this.anims[name] = { frames, fps, loop }; return this; }
    frame(name, t) {
      const a = this.anims[name];
      if (!a) return 0;
      let i = Math.floor(t * a.fps);
      i = a.loop ? i % a.frames.length : Math.min(i, a.frames.length - 1);
      return a.frames[i];
    }
    duration(name) { const a = this.anims[name]; return a ? a.frames.length / a.fps : 0; }
    draw(d, frame, x, y, o = {}) {
      if (typeof frame === 'string') frame = this.frame(frame, o.t || 0);
      const r = this.frameRect(frame | 0), s = o.scale || 1;
      return d.image(this.img, x, y, Object.assign({ anchor: this.anchor }, o, { sx: r[0], sy: r[1], sw: r[2], sh: r[3], w: o.w || r[2] * s, h: o.h || r[3] * s }));
    }
  }
  // A layer drawn once into an offscreen canvas at screen resolution and reused every frame (backgrounds,
  // tile maps, text that rarely changes). It redraws by itself when the screen's scale changes.
  //   const bg = g.cache(1200, 400, (d, ctx) => { ...draw in 0..1200 x 0..400... }, { pad: 0, zoom: 1 })
  //   d.cached(bg, x, y)      bg.invalidate() after the content changes
  class Cache {
    constructor(g, w, h, fn, o = {}) {
      this.g = g || null; this.w = w; this.h = h; this.fn = fn; this.pad = o.pad || 0; this.zoom = o.zoom || 1; this.res = o.res || 0;
      this.smooth = o.smooth !== false; this.canvas = null; this.dirty = true; this._res = 0;
      if (g) g._caches.add(this);
    }
    resolution() {
      if (this.res) return this.res;
      const g = this.g, W = this.w + 2 * this.pad, H = this.h + 2 * this.pad;
      let r = (g ? g.scale * g.dpr : (HAS_DOM ? root.devicePixelRatio || 1 : 1)) * this.zoom;
      r = Math.min(r, 8192 / W, 8192 / H, Math.sqrt(48e6 / (W * H)));
      return Math.max(0.02, r);
    }
    ensure() {
      const r = this.resolution();
      if (!this.dirty && this.canvas && Math.abs(r - this._res) < 1e-3) return this.canvas;
      if (!this.canvas) this.canvas = makeCanvas(1, 1);
      const W = this.w + 2 * this.pad, H = this.h + 2 * this.pad;
      this.canvas.width = Math.max(1, Math.ceil(W * r)); this.canvas.height = Math.max(1, Math.ceil(H * r));
      const ctx = this.canvas.getContext('2d');
      ctx.setTransform(r, 0, 0, r, this.pad * r, this.pad * r);
      ctx.imageSmoothingEnabled = this.smooth;
      this.fn(new Draw(ctx, this.g), ctx, this);
      this.dirty = false; this._res = r;
      return this.canvas;
    }
    draw(d, x, y, o = {}) {
      const cv = this.ensure(), c = d.ctx || d, W = this.w + 2 * this.pad, H = this.h + 2 * this.pad;
      if (o.alpha !== undefined) { const ga = c.globalAlpha; c.globalAlpha = ga * o.alpha; c.drawImage(cv, x - this.pad, y - this.pad, W, H); c.globalAlpha = ga; }
      else c.drawImage(cv, x - this.pad, y - this.pad, W, H);
      return this;
    }
    invalidate() { this.dirty = true; return this; }
    free() { if (this.g) this.g._caches.delete(this); this.canvas = null; this.dirty = true; }
  }

  /* ======================================================================================================
     Camera: where the world is seen from. Units are world units; the camera centre shows at anchor [0.5, 0.5]
     of the screen. Every game has one (g.camera); make more with new Game2D.Camera(g, opts) (split screen).
       cam.follow(player) / cam.follow([p1, p2, p3], { zoom: true })   one target, or keep a group in view
       cam.bounds = { x, y, w, h }     never show outside the level      cam.shake(0.4)   trauma 0..1, decays
       cam.draw(ctx, () => { ...world... })   or cam.apply(ctx) ... cam.restore(ctx)
       cam.parallax(ctx, 0.3, (dx) => { ...far layer... }, { repeat: 800 })
       cam.toWorld(sx, sy), cam.toScreen(wx, wy), cam.view (visible world rect), cam.visible(x, y, w, h)
     ====================================================================================================== */
  function wobble(t, seed) { return Math.sin(t * 1.0 + seed) * 0.5 + Math.sin(t * 2.31 + seed * 1.7) * 0.3 + Math.sin(t * 4.17 + seed * 0.3) * 0.2; }
  class Camera {
    constructor(g, o = {}) {
      this.g = g;
      this.x = o.x === undefined ? (g && g.width ? g.width / 2 : 0) : o.x; this.y = o.y === undefined ? (g && g.height ? g.height / 2 : 0) : o.y;
      this.zoom = o.zoom || 1; this.rot = o.rot || 0; this.px = this.x; this.py = this.y; this.pzoom = this.zoom;
      this.bounds = o.bounds || null; this.lerp = o.lerp === undefined ? 8 : o.lerp; this.zoomLerp = o.zoomLerp || 4; this.deadzone = o.deadzone || null;
      this.lookahead = o.lookahead || 0; this.anchor = o.anchor || [0.5, 0.5]; this.minZoom = o.minZoom || 0.3; this.maxZoom = o.maxZoom || 3;
      this.margin = o.margin === undefined ? 80 : o.margin; this.autoZoom = false; this.target = null; this.offset = { x: 0, y: 0 };
      this.trauma = 0; this.shakeMax = o.shake || 12; this.shakeRot = o.shakeRot === undefined ? 0.025 : o.shakeRot; this.decay = o.decay || 1.4;
      this.sx = 0; this.sy = 0; this.sr = 0; this.interpolate = o.interpolate === undefined ? !!(g && g.opts && g.opts.interpolate) : o.interpolate;
      this.screen = o.screen || null;   // { x, y, w, h } part of the screen this camera draws into (split screen); default: the whole view
    }
    reset() {
      const g = this.g;
      this.x = this.px = g && g.width ? g.width / 2 : 0; this.y = this.py = g && g.height ? g.height / 2 : 0; this.zoom = this.pzoom = 1; this.rot = 0;
      this.target = null; this.autoZoom = false; this.bounds = null; this.trauma = 0; this.sx = this.sy = this.sr = 0; this.offset.x = this.offset.y = 0;
      return this;
    }
    _scr() { return this.screen || this.g.view; }
    follow(t, o = {}) {
      this.target = t;
      if (o.lerp !== undefined) this.lerp = o.lerp;
      if (o.zoom !== undefined) this.autoZoom = !!o.zoom;
      if (o.snap) this.snap();
      return this;
    }
    lookAt(x, y, zoom) { this.x = this.px = x; this.y = this.py = y; if (zoom) this.zoom = this.pzoom = zoom; this._clamp(); this.px = this.x; this.py = this.y; return this; }
    snap() { const a = this._aim(); if (a) { this.x = a.x; this.y = a.y; if (a.zoom) this.zoom = a.zoom; } this._clamp(); this.px = this.x; this.py = this.y; this.pzoom = this.zoom; return this; }
    shake(amount = 0.35) { this.trauma = Math.min(1, this.trauma + amount); return this; }
    get w() { return this._scr().w / this.zoom; }
    get h() { return this._scr().h / this.zoom; }
    get view() { const w = this.w, h = this.h; return { x: this.x - w * this.anchor[0], y: this.y - h * this.anchor[1], w, h }; }
    _aim() {
      const t = this.target;
      if (!t) return null;
      if (typeof t === 'function') return t();
      if (Array.isArray(t)) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
        for (const o of t) { if (!o || o.hidden || o.dead) continue; n++; if (o.x < x0) x0 = o.x; if (o.x > x1) x1 = o.x; if (o.y < y0) y0 = o.y; if (o.y > y1) y1 = o.y; }
        if (!n) return null;
        const out = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: 0 };
        if (this.autoZoom) { const s = this._scr(); out.zoom = clamp(Math.min(s.w / (x1 - x0 + this.margin * 2), s.h / (y1 - y0 + this.margin * 2)), this.minZoom, this.maxZoom); }
        return out;
      }
      return { x: t.x + (this.lookahead ? (t.vx || 0) * this.lookahead : 0), y: t.y };
    }
    update(dt) {
      this.px = this.x; this.py = this.y; this.pzoom = this.zoom;
      const a = this._aim();
      if (a) {
        let tx = a.x, ty = a.y;
        if (this.deadzone) {
          const dw = this.deadzone.w / 2, dh = this.deadzone.h / 2;
          tx = tx > this.x + dw ? tx - dw : tx < this.x - dw ? tx + dw : this.x;
          ty = ty > this.y + dh ? ty - dh : ty < this.y - dh ? ty + dh : this.y;
        }
        if (this.lerp > 0) { this.x = damp(this.x, tx, this.lerp, dt); this.y = damp(this.y, ty, this.lerp, dt); } else { this.x = tx; this.y = ty; }
        if (a.zoom) this.zoom = damp(this.zoom, a.zoom, this.zoomLerp, dt);
      }
      this._clamp();
      if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - this.decay * dt);
      const s = this.trauma * this.trauma, T = this.g ? this.g.time : 0;
      this.sx = this.shakeMax * s * wobble(T * 23.1, 1.3); this.sy = this.shakeMax * s * wobble(T * 21.7, 7.1); this.sr = this.shakeRot * s * wobble(T * 17.3, 3.7);
      return this;
    }
    _clamp() {
      const b = this.bounds;
      if (!b) return;
      const w = this.w, h = this.h, ax = this.anchor[0], ay = this.anchor[1];
      this.x = b.w <= w ? b.x + b.w / 2 + w * (ax - 0.5) : clamp(this.x, b.x + w * ax, b.x + b.w - w * (1 - ax));
      this.y = b.h <= h ? b.y + b.h / 2 + h * (ay - 0.5) : clamp(this.y, b.y + h * ay, b.y + b.h - h * (1 - ay));
    }
    _pos() { const a = this.interpolate && this.g ? this.g.alpha : 1; return { x: lerp(this.px, this.x, a), y: lerp(this.py, this.y, a), z: lerp(this.pzoom, this.zoom, a) }; }
    apply(ctx) {
      const s = this._scr(), p = this._pos();
      ctx.save();
      if (this.screen) { ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); }
      ctx.translate(s.x + s.w * this.anchor[0] + this.sx + this.offset.x, s.y + s.h * this.anchor[1] + this.sy + this.offset.y);
      if (this.rot || this.sr) ctx.rotate(this.rot + this.sr);
      ctx.scale(p.z, p.z);
      ctx.translate(-p.x, -p.y);
      return this;
    }
    restore(ctx) { ctx.restore(); return this; }
    draw(ctx, fn) { this.apply(ctx); try { fn(this.view, this); } finally { ctx.restore(); } return this; }
    // screen (virtual) -> world, and back (shake is ignored so aiming stays steady)
    toWorld(sx, sy) {
      const s = this._scr();
      let dx = sx - (s.x + s.w * this.anchor[0]) - this.offset.x, dy = sy - (s.y + s.h * this.anchor[1]) - this.offset.y;
      if (this.rot) { const c = Math.cos(-this.rot), n = Math.sin(-this.rot), x = dx * c - dy * n; dy = dx * n + dy * c; dx = x; }
      return { x: this.x + dx / this.zoom, y: this.y + dy / this.zoom };
    }
    toScreen(wx, wy) {
      const s = this._scr();
      let dx = (wx - this.x) * this.zoom, dy = (wy - this.y) * this.zoom;
      if (this.rot) { const c = Math.cos(this.rot), n = Math.sin(this.rot), x = dx * c - dy * n; dy = dx * n + dy * c; dx = x; }
      return { x: s.x + s.w * this.anchor[0] + dx + this.offset.x, y: s.y + s.h * this.anchor[1] + dy + this.offset.y };
    }
    visible(x, y, w = 0, h = 0, margin = 0) { const v = this.view; return x + w >= v.x - margin && x <= v.x + v.w + margin && y + h >= v.y - margin && y <= v.y + v.h + margin; }
    // Parallax: factor 0 = glued to the screen, 1 = moves with the world, 0.2 = far away. fn(dx, i) is called once,
    // or once per copy with o.repeat = width of one copy (endless backgrounds). o.fy = vertical factor (default factor).
    parallax(ctx, factor, fn, o = {}) {
      const s = this._scr(), p = this._pos(), fy = o.fy === undefined ? factor : o.fy, z = o.zoom === false ? 1 : lerp(1, p.z, factor);
      ctx.save();
      if (this.screen) { ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip(); }
      ctx.translate(s.x + s.w * this.anchor[0] + this.sx * factor, s.y + s.h * this.anchor[1] + this.sy * factor);
      ctx.scale(z, z);
      ctx.translate(-p.x * factor, -p.y * fy);
      try {
        if (o.repeat) {
          const c = p.x * factor, left = c - s.w * this.anchor[0] / z, right = c + s.w * (1 - this.anchor[0]) / z;
          const a = Math.floor((left - (o.offset || 0)) / o.repeat), b = Math.floor((right - (o.offset || 0)) / o.repeat);
          for (let i = a; i <= b; i++) fn(i * o.repeat + (o.offset || 0), i);
        } else fn(0, 0);
      } finally { ctx.restore(); }
      return this;
    }
  }

  /* ======================================================================================================
     physics: shape tests, raycasts, simple bodies and Verlet ropes/ragdolls.
     Rects are { x, y, w, h } with x, y the top-left corner; circles are { x, y, r } (centre).
     Push functions return how far to move the FIRST shape to separate them ({ x, y }), or null.
     ====================================================================================================== */
  function closestOnSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L) : 0;
    return { x: ax + dx * t, y: ay + dy * t, t };
  }
  function rayRect(ox, oy, dx, dy, r, maxT = Infinity) {
    let tmin = -Infinity, tmax = Infinity, nx = 0, ny = 0;
    if (Math.abs(dx) < 1e-12) { if (ox < r.x || ox > r.x + r.w) return null; }
    else {
      let t1 = (r.x - ox) / dx, t2 = (r.x + r.w - ox) / dx, n = -1;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; n = 1; }
      if (t1 > tmin) { tmin = t1; nx = n; ny = 0; }
      if (t2 < tmax) tmax = t2;
    }
    if (Math.abs(dy) < 1e-12) { if (oy < r.y || oy > r.y + r.h) return null; }
    else {
      let t1 = (r.y - oy) / dy, t2 = (r.y + r.h - oy) / dy, n = -1;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; n = 1; }
      if (t1 > tmin) { tmin = t1; nx = 0; ny = n; }
      if (t2 < tmax) tmax = t2;
    }
    if (tmax < tmin || tmax < 0) return null;
    if (tmin < 0) return { t: 0, x: ox, y: oy, nx: 0, ny: 0, inside: true };
    if (tmin > maxT) return null;
    return { t: tmin, x: ox + dx * tmin, y: oy + dy * tmin, nx, ny };
  }
  function rayCircle(ox, oy, dx, dy, c, maxT = Infinity) {
    const fx = ox - c.x, fy = oy - c.y, a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), cc = fx * fx + fy * fy - c.r * c.r;
    if (cc < 0) return { t: 0, x: ox, y: oy, nx: 0, ny: 0, inside: true };
    const disc = b * b - 4 * a * cc;
    if (disc < 0 || !a) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t < 0 || t > maxT) return null;
    const x = ox + dx * t, y = oy + dy * t;
    return { t, x, y, nx: (x - c.x) / c.r, ny: (y - c.y) / c.r };
  }
  function raySeg(ox, oy, dx, dy, s, maxT = Infinity) {
    const ex = s.x2 - s.x1, ey = s.y2 - s.y1, den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) return null;
    const qx = s.x1 - ox, qy = s.y1 - oy, t = (qx * ey - qy * ex) / den, u = (qx * dy - qy * dx) / den;
    if (t < 0 || t > maxT || u < 0 || u > 1) return null;
    let nx = -ey, ny = ex;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; }
    return { t, x: ox + dx * t, y: oy + dy * t, nx, ny };
  }
  function shapeOf(s) {   // a Body counts as its rect or circle
    if (s instanceof Body) return s.circle ? { x: s.x, y: s.y, r: s.r } : s.rect();
    return s;
  }
  const physics = {
    overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    contains: (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
    rectPush(a, b) {
      const dx1 = b.x + b.w - a.x, dx2 = a.x + a.w - b.x, dy1 = b.y + b.h - a.y, dy2 = a.y + a.h - b.y;
      if (dx1 <= 0 || dx2 <= 0 || dy1 <= 0 || dy2 <= 0) return null;
      const px = dx1 < dx2 ? dx1 : -dx2, py = dy1 < dy2 ? dy1 : -dy2;
      return Math.abs(px) < Math.abs(py) ? { x: px, y: 0 } : { x: 0, y: py };
    },
    circleOverlap: (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, r = a.r + b.r; return dx * dx + dy * dy < r * r; },
    circlePush(a, b) {
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), r = a.r + b.r;
      if (d >= r) return null;
      if (d < 1e-9) return { x: r, y: 0 };
      const k = (r - d) / d;
      return { x: dx * k, y: dy * k };
    },
    // circle vs rect: { x, y } to move the circle out, plus the surface normal nx, ny
    circleRect(c, r) {
      const qx = clamp(c.x, r.x, r.x + r.w), qy = clamp(c.y, r.y, r.y + r.h), dx = c.x - qx, dy = c.y - qy, d2 = dx * dx + dy * dy;
      if (d2 >= c.r * c.r) return null;
      if (d2 > 1e-12) { const d = Math.sqrt(d2), k = (c.r - d) / d; return { x: dx * k, y: dy * k, nx: dx / d, ny: dy / d }; }
      const l = c.x - r.x, rr = r.x + r.w - c.x, t = c.y - r.y, b = r.y + r.h - c.y, m = Math.min(l, rr, t, b);
      if (m === t) return { x: 0, y: -(t + c.r), nx: 0, ny: -1 };
      if (m === b) return { x: 0, y: b + c.r, nx: 0, ny: 1 };
      if (m === l) return { x: -(l + c.r), y: 0, nx: -1, ny: 0 };
      return { x: rr + c.r, y: 0, nx: 1, ny: 0 };
    },
    closestOnSeg,
    segDist: (px, py, ax, ay, bx, by) => { const q = closestOnSeg(px, py, ax, ay, bx, by); return Math.hypot(px - q.x, py - q.y); },
    // where segments AB and CD cross: { x, y, t (along AB), u (along CD) } or null
    segSeg(ax, ay, bx, by, cx, cy, dx, dy) {
      const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-12) return null;
      const qx = cx - ax, qy = cy - ay, t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) return null;
      return { x: ax + rx * t, y: ay + ry * t, t, u };
    },
    // first point where segment AB touches circle c: { x, y, t } or null
    segCircle(ax, ay, bx, by, c) {
      const h = rayCircle(ax, ay, bx - ax, by - ay, c, 1);
      return h ? { x: h.x, y: h.y, t: h.t, nx: h.nx, ny: h.ny } : null;
    },
    rayRect, rayCircle, raySeg,
    // Nearest hit along a ray among shapes (rects, circles, segments { x1, y1, x2, y2 } or Bodies). The direction
    // doesn't need to be normalised; t and maxDist are distances. -> { t, x, y, nx, ny, shape } or null
    raycast(ox, oy, dx, dy, maxDist, shapes, o = {}) {
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      let best = null, max = maxDist === undefined ? Infinity : maxDist;
      for (const s of shapes) {
        if (!s || (o.ignore && o.ignore(s))) continue;
        const q = shapeOf(s);
        let h = null;
        if (q.x1 !== undefined) h = raySeg(ox, oy, dx, dy, q, max);
        else if (q.r !== undefined && q.w === undefined) h = rayCircle(ox, oy, dx, dy, q, max);
        else h = rayRect(ox, oy, dx, dy, q, max);
        if (h && (!best || h.t < best.t) && !(o.skipInside && h.inside)) { h.shape = s; best = h; max = h.t; }
      }
      return best;
    },
  };

  /* Bodies: boxes and balls that fall, bounce, slide and land on solid rects (axis-separated, with substeps so fast
     things don't tunnel). Body x, y is the CENTRE.
       const world = new Game2D.World({ gravity: 1800, bounds: { x: 0, y: 0, w: 1600, h: 900 } })
       world.solid(0, 500, 800, 40)                      static rect (top-left); { oneWay: true } for jump-through ledges
       const p = world.add({ x: 100, y: 0, w: 28, h: 60, bounce: 0, friction: 10 })    or { r: 12 } for a ball
       world.step(dt)   ->   p.onGround, p.touching.left/right/top/bottom, p.ground (what it stands on)
     Set p.dropThrough = 0.25 to fall through one-way ledges. world.onHit = (a, b, nx, ny, impact) => {...}       */
  class Body {
    constructor(o = {}) {
      this.x = o.x || 0; this.y = o.y || 0; this.vx = o.vx || 0; this.vy = o.vy || 0; this.px = this.x; this.py = this.y;
      this.r = o.r || 0; this.circle = !!o.r; this.w = this.circle ? this.r * 2 : (o.w || 20); this.h = this.circle ? this.r * 2 : (o.h || 20);
      this.gravity = o.gravity === undefined ? 1 : o.gravity; this.bounce = o.bounce || 0; this.friction = o.friction === undefined ? 10 : o.friction;
      this.drag = o.drag || 0; this.maxSpeed = o.maxSpeed || 5000; this.mass = o.mass === undefined ? 1 : o.mass;
      this.static = !!o.static; this.solid = o.solid !== false; this.collides = o.collides !== false; this.group = o.group || 0;
      this.onGround = false; this.touching = { left: false, right: false, top: false, bottom: false }; this.ground = null; this.dropThrough = 0;
      this.data = o.data; this.world = null;
    }
    get left() { return this.x - this.w / 2; } get right() { return this.x + this.w / 2; }
    get top() { return this.y - this.h / 2; } get bottom() { return this.y + this.h / 2; }
    rect() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }
    // interpolated position for drawing between fixed steps: body.ix(g.alpha)
    ix(a) { return this.px + (this.x - this.px) * a; }
    iy(a) { return this.py + (this.y - this.py) * a; }
  }
  class World {
    constructor(o = {}) {
      this.gravity = o.gravity === undefined ? 1800 : o.gravity; this.bodies = []; this.solids = []; this.bounds = o.bounds || null;
      this.bodyCollisions = o.bodyCollisions !== false; this.onHit = o.onHit || null;
    }
    add(b) { if (!(b instanceof Body)) b = new Body(b); b.world = this; this.bodies.push(b); return b; }
    remove(b) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); b.world = null; return this; }
    solid(x, y, w, h, o = {}) { const s = Object.assign({ x, y, w, h, oneWay: false }, o); this.solids.push(s); return s; }
    removeSolid(s) { const i = this.solids.indexOf(s); if (i >= 0) this.solids.splice(i, 1); return this; }
    clear() { this.bodies.length = 0; this.solids.length = 0; return this; }
    step(dt) {
      for (const b of this.bodies) {
        b.px = b.x; b.py = b.y;
        if (b.static) continue;
        b.vy += this.gravity * b.gravity * dt;
        if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; }
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > b.maxSpeed) { b.vx *= b.maxSpeed / sp; b.vy *= b.maxSpeed / sp; }
        b.onGround = false; b.ground = null;
        b.touching.left = b.touching.right = b.touching.top = b.touching.bottom = false;
        if (b.dropThrough > 0) b.dropThrough -= dt;
        if (b.solid) { if (b.circle) this._moveCircle(b, dt); else this._moveRect(b, dt); } else { b.x += b.vx * dt; b.y += b.vy * dt; }
        this._bounds(b);
        if (b.onGround && b.friction) b.vx *= Math.exp(-b.friction * dt);
      }
      if (this.bodyCollisions) for (let k = 0; k < 2; k++) { if (!this._pairs()) break; for (const b of this.bodies) if (b._pushed) { b._pushed = false; this._unstick(b); } }
      return this;
    }
    // push a body back out of any solid it was shoved into by another body
    _unstick(b) {
      for (const s of this.solids) {
        if (s.off || s.oneWay) continue;
        let p = null, ny = 0, nx = 0;
        if (b.circle) { const q = physics.circleRect(b, s); if (q) { p = q; nx = q.nx; ny = q.ny; } }
        else { const q = physics.rectPush(b.rect(), s); if (q) { p = q; nx = Math.sign(q.x); ny = Math.sign(q.y); } }
        if (!p) continue;
        b.x += p.x; b.y += p.y;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
        if (ny < -0.5) { b.onGround = true; b.touching.bottom = true; b.ground = s; }
      }
    }
    _hit(b, s, nx, ny, impact) { if (this.onHit) this.onHit(b, s, nx, ny, impact); }
    _moveRect(b, dt) {
      const mx = b.vx * dt, my = b.vy * dt;
      const n = Math.max(1, Math.min(16, Math.ceil(Math.max(Math.abs(mx), Math.abs(my)) / (Math.max(1, Math.min(b.w, b.h)) * 0.5))));
      for (let i = 0; i < n; i++) { this._axisX(b, mx / n); this._axisY(b, my / n); }
    }
    _axisX(b, dx) {
      if (!dx) return;
      b.x += dx;
      const hw = b.w / 2, hh = b.h / 2;
      for (const s of this.solids) {
        if (s.oneWay || s.off) continue;
        if (b.x - hw < s.x + s.w && b.x + hw > s.x && b.y - hh < s.y + s.h && b.y + hh > s.y) {
          const imp = Math.abs(b.vx);
          if (dx > 0) { b.x = s.x - hw; b.touching.right = true; } else { b.x = s.x + s.w + hw; b.touching.left = true; }
          b.vx = imp < 30 ? 0 : -b.vx * b.bounce;
          this._hit(b, s, dx > 0 ? -1 : 1, 0, imp);
        }
      }
    }
    _axisY(b, dy) {
      if (!dy) return;
      const hw = b.w / 2, hh = b.h / 2, prevBottom = b.y + hh;
      b.y += dy;
      for (const s of this.solids) {
        if (s.off) continue;
        if (!(b.x - hw < s.x + s.w && b.x + hw > s.x && b.y - hh < s.y + s.h && b.y + hh > s.y)) continue;
        if (s.oneWay && (dy < 0 || b.dropThrough > 0 || prevBottom > s.y + 0.5)) continue;
        const imp = Math.abs(b.vy);
        if (dy > 0) { b.y = s.y - hh; b.onGround = true; b.touching.bottom = true; b.ground = s; b.vy = imp < 60 ? 0 : -b.vy * b.bounce; }
        else { b.y = s.y + s.h + hh; b.touching.top = true; b.vy = imp < 30 ? 0 : -b.vy * b.bounce; }
        this._hit(b, s, 0, dy > 0 ? -1 : 1, imp);
      }
    }
    _moveCircle(b, dt) {
      const mx = b.vx * dt, my = b.vy * dt, n = Math.max(1, Math.min(16, Math.ceil(Math.hypot(mx, my) / (Math.max(1, b.r) * 0.5))));
      for (let i = 0; i < n; i++) {
        const prevBottom = b.y + b.r;
        b.x += mx / n; b.y += my / n;
        for (const s of this.solids) {
          if (s.off) continue;
          if (s.oneWay && (b.vy < 0 || b.dropThrough > 0 || prevBottom > s.y + 0.5)) continue;
          const p = physics.circleRect(b, s);
          if (!p || (s.oneWay && p.ny > -0.5)) continue;
          b.x += p.x; b.y += p.y;
          const vn = b.vx * p.nx + b.vy * p.ny;
          if (vn < 0) { const k = (Math.abs(vn) < 50 ? 1 : 1 + b.bounce) * vn; b.vx -= k * p.nx; b.vy -= k * p.ny; }
          if (p.ny < -0.5) { b.onGround = true; b.touching.bottom = true; b.ground = s; } else if (p.ny > 0.5) b.touching.top = true; else if (p.nx < 0) b.touching.right = true; else b.touching.left = true;
          this._hit(b, s, p.nx, p.ny, Math.max(0, -vn));
        }
      }
    }
    _bounds(b) {
      const B = this.bounds;
      if (!B) return;
      const hw = b.w / 2, hh = b.h / 2;
      if (b.x - hw < B.x) { b.x = B.x + hw; if (b.vx < 0) b.vx = -b.vx * b.bounce; b.touching.left = true; }
      if (b.x + hw > B.x + B.w) { b.x = B.x + B.w - hw; if (b.vx > 0) b.vx = -b.vx * b.bounce; b.touching.right = true; }
      if (B.top !== false && b.y - hh < B.y) { b.y = B.y + hh; if (b.vy < 0) b.vy = -b.vy * b.bounce; b.touching.top = true; }
      if (B.floor !== false && b.y + hh > B.y + B.h) { b.y = B.y + B.h - hh; if (b.vy > 0) b.vy = b.vy < 60 ? 0 : -b.vy * b.bounce; b.onGround = true; b.touching.bottom = true; }
    }
    _pairs() {
      const bs = this.bodies, n = bs.length;
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = bs[i];
        if (!a.collides) continue;
        for (let j = i + 1; j < n; j++) {
          const b = bs[j];
          if (!b.collides || (a.group && a.group === b.group) || (a.static && b.static)) continue;
          let p;
          if (a.circle && b.circle) p = physics.circlePush(a, b);
          else if (!a.circle && !b.circle) p = physics.rectPush(a.rect(), b.rect());
          else { const c = a.circle ? a : b, r = a.circle ? b : a, q = physics.circleRect(c, r.rect()); p = q ? (a.circle ? q : { x: -q.x, y: -q.y }) : null; }
          if (!p) continue;
          let ia = a.static || !a.mass ? 0 : 1 / a.mass, ib = b.static || !b.mass ? 0 : 1 / b.mass;
          // something standing on a solid can't be pushed down into it: stacks stay put
          if (p.y > 0 && a.onGround && a.ground && !(a.ground instanceof Body)) ia = 0;
          if (p.y < 0 && b.onGround && b.ground && !(b.ground instanceof Body)) ib = 0;
          const sum = ia + ib;
          if (!sum) continue;
          a.x += p.x * ia / sum; a.y += p.y * ia / sum; b.x -= p.x * ib / sum; b.y -= p.y * ib / sum;
          if (ia) a._pushed = true;
          if (ib) b._pushed = true;
          any = true;
          const l = Math.hypot(p.x, p.y) || 1, nx = p.x / l, ny = p.y / l;     // normal from b towards a
          const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rv < 0) { const e = Math.min(a.bounce, b.bounce), jj = -(1 + e) * rv / sum; a.vx += jj * ia * nx; a.vy += jj * ia * ny; b.vx -= jj * ib * nx; b.vy -= jj * ib * ny; }
          if (ny < -0.5 && ia) { a.onGround = true; a.touching.bottom = true; a.ground = a.ground || b; }
          if (ny > 0.5 && ib) { b.onGround = true; b.touching.bottom = true; b.ground = b.ground || a; }
          this._hit(a, b, nx, ny, Math.max(0, -rv));
        }
      }
      return any;
    }
    // bodies overlapping a rect
    query(r) { return this.bodies.filter(b => physics.overlap(b.rect(), r)); }
    // nearest solid or body along a ray (o.ignore(shape) to skip, e.g. the shooter) -> hit or null
    raycast(ox, oy, dx, dy, maxDist, o = {}) {
      const list = (o.solids === false ? [] : this.solids.filter(s => !s.off && !s.oneWay)).concat(o.bodies === false ? [] : this.bodies);
      return physics.raycast(ox, oy, dx, dy, maxDist, list, o);
    }
  }

  /* Verlet: points joined by sticks. Ropes, chains, cloth, soft bodies and ragdolls.
       const v = new Game2D.Verlet({ gravity: 1800, floor: 500, bounds: { x: 0, y: 0, w: 800, h: 600 }, iterations: 8 })
       const a = v.point(100, 100, { pinned: true }), b = v.point(150, 100); v.stick(a, b)     // { rope: true } = can go slack
       const rope = v.rope(300, 50, 300, 250, 12)        { points, sticks }; first point pinned
       const guy = v.ragdoll(400, 500, { color: '#3d8bff' })   an 11-point person (see Ragdoll)
       v.step(dt)   v.grab(x, y) -> nearest point (drag it by setting its x, y each step)
     Floor, bounds and solids collide with points; v.collide = p => {...} adds your own.                       */
  const HUMAN = {
    names: ['head', 'neck', 'pelvis', 'elbowL', 'handL', 'elbowR', 'handR', 'kneeL', 'footL', 'kneeR', 'footR'],
    bones: [[0, 1, 14], [1, 2, 26], [1, 3, 15], [3, 4, 15], [1, 5, 15], [5, 6, 15], [2, 7, 18], [7, 8, 18], [2, 9, 18], [9, 10, 18], [0, 2, 40]],
    stiff: [0.28, 0.5, 1, 0.2, 0.13, 0.2, 0.13, 0.5, 0.7, 0.5, 0.7],
    height: 84,
  };
  // A pose for the 11-point person standing with its feet at (x, y). Everything is optional:
  //   face (1 right, -1 left), walk (phase, radians: add speed * dt * 0.05), run (0..1 how fast), air (in the air),
  //   crouch, land (0..1 squash), lean (-1..1), arms: 'swing' | 'up' | 'carry' | 'punch' | 'work', punch (0..1), time, scale
  function humanPose(x, y, o = {}) {
    const f = o.face || 1, s = o.scale || 1, run = clamp(o.run || 0), ph = o.walk || 0, t = o.time || 0, dip = (o.land || 0) * 9;
    const P = (px, py) => ({ x: x + px * s, y: y + py * s });
    const mid = (a, b, ox, oy) => ({ x: (a.x + b.x) / 2 + ox, y: (a.y + b.y) / 2 + oy });
    if (o.crouch) {
      const w = o.arms === 'work' ? Math.sin(t * 20) * 3 : 0;
      const nk = { x: f * 7, y: -44 };
      const hands = o.arms === 'work' ? [{ x: f * 24 + w, y: -18 }, { x: f * 20 - w, y: -12 }] : o.arms === 'carry' ? [{ x: f * 18, y: -36 }, { x: f * 16, y: -30 }] : [{ x: f * 14, y: -14 }, { x: f * 8, y: -10 }];
      const pts = [{ x: nk.x + f * 3, y: nk.y - 14 }, nk, { x: 0, y: -22 }, { x: f * 12, y: -30 }, hands[0], { x: f * 10, y: -26 }, hands[1], { x: -6 + f * 12, y: -14 }, { x: -9, y: 0 }, { x: 6 + f * 12, y: -14 }, { x: 9, y: 0 }];
      const out = pts.map(q => P(q.x, q.y));
      out.face = f;
      return out;
    }
    const bob = o.air ? 0 : Math.abs(Math.sin(ph)) * 3 * run, lean = clamp(o.lean || 0, -1, 1) * 8;
    const pel = { x: 0, y: -36 - bob + dip }, nk = { x: lean, y: -62 - bob + dip * 1.5 };
    const head = { x: nk.x + lean * 0.3, y: nk.y - 14 }, sh = { x: nk.x, y: nk.y + 3 };
    const feet = o.air ? [{ x: -8 - f * 4, y: -10 }, { x: 8 - f * 2, y: -3 }]
      : [0, Math.PI].map(k => ({ x: Math.sin(ph + k) * 16 * run, y: -Math.max(0, Math.cos(ph + k)) * 10 * run }));
    let hands;
    switch (o.arms) {
      case 'up': hands = [{ x: -15 + lean, y: nk.y - 26 + Math.sin(t * 9) * 2 }, { x: 15 + lean, y: nk.y - 28 - Math.sin(t * 9) * 2 }]; break;
      case 'carry': hands = [{ x: f * 18, y: -54 }, { x: f * 16, y: -48 }]; break;
      case 'work': hands = [{ x: f * 22 + Math.sin(t * 20) * 3, y: -52 }, { x: f * 20 - Math.sin(t * 20) * 3, y: -46 }]; break;
      case 'punch': { const e = clamp(o.punch === undefined ? 1 : o.punch); hands = [{ x: f * (6 - 4 * e), y: sh.y + 16 }, { x: nk.x + f * (12 + 22 * e), y: sh.y + 4 - 4 * e }]; break; }
      default:
        hands = o.air ? [{ x: -22, y: nk.y - 16 }, { x: 22, y: nk.y - 18 }]
          : [0, Math.PI].map(k => ({ x: -Math.sin(ph + k) * 15 * run + f * 2, y: sh.y + 26 - Math.abs(Math.sin(ph + k)) * 4 * run }));
    }
    const pts = [head, nk, pel, mid(sh, hands[0], -f * 5, 2), hands[0], mid(sh, hands[1], -f * 5, 2), hands[1], mid(pel, feet[0], f * 6, -1), feet[0], mid(pel, feet[1], f * 6, -1), feet[1]];
    const out = pts.map(q => P(q.x, q.y));
    out.face = f;
    return out;
  }
  class Verlet {
    constructor(o = {}) {
      this.gravity = o.gravity === undefined ? 1800 : o.gravity; this.damping = o.damping === undefined ? 0.99 : o.damping; this.iterations = o.iterations || 8;
      this.points = []; this.sticks = []; this.ragdolls = []; this.floor = o.floor === undefined ? null : o.floor; this.bounds = o.bounds || null;
      this.friction = o.friction === undefined ? 0.35 : o.friction; this.bounce = o.bounce === undefined ? 0.2 : o.bounce; this.solids = o.solids || [];
      this.collide = o.collide || null; this.dt = 1 / 60;
    }
    point(x, y, o = {}) {
      const p = { x, y, ox: x, oy: y, vx: 0, vy: 0, pinned: !!o.pinned, im: 1 / (o.mass || 1), r: o.r || 0, g: o.gravity === undefined ? 1 : o.gravity,
        damping: o.damping, friction: o.friction, tag: o.tag, hitX: 0, hitY: 0 };
      this.points.push(p);
      return p;
    }
    stick(a, b, o = {}) {
      const s = { a, b, len: o.len === undefined ? Math.hypot(b.x - a.x, b.y - a.y) : o.len, k: o.stiffness === undefined ? 1 : o.stiffness, rope: !!o.rope,
        breakAt: o.breakAt || 0, broken: false, tag: o.tag, hidden: !!o.hidden };
      this.sticks.push(s);
      return s;
    }
    // n segments from (x1, y1) to (x2, y2). o: { pinStart (default true), pinEnd, slack (rope can go slack), length (total), r, mass, stiffness }
    rope(x1, y1, x2, y2, n = 10, o = {}) {
      const pts = [], sts = [];
      for (let i = 0; i <= n; i++) pts.push(this.point(lerp(x1, x2, i / n), lerp(y1, y2, i / n), { r: o.r, mass: o.mass }));
      if (o.pinStart !== false) pts[0].pinned = true;
      if (o.pinEnd) pts[n].pinned = true;
      for (let i = 0; i < n; i++) sts.push(this.stick(pts[i], pts[i + 1], { rope: !!o.slack, stiffness: o.stiffness, len: o.length ? o.length / n : undefined }));
      return { points: pts, sticks: sts };
    }
    ragdoll(x, y, o) { const r = new Ragdoll(this, x, y, o); this.ragdolls.push(r); return r; }
    remove(item) {
      if (item instanceof Ragdoll) { this.ragdolls = this.ragdolls.filter(r => r !== item); this.points = this.points.filter(p => item.points.indexOf(p) < 0); this.sticks = this.sticks.filter(s => item.sticks.indexOf(s) < 0); }
      else if (item && item.points && item.sticks) { this.points = this.points.filter(p => item.points.indexOf(p) < 0); this.sticks = this.sticks.filter(s => item.sticks.indexOf(s) < 0); }
      else if (item && item.a && item.b) this.sticks = this.sticks.filter(s => s !== item);
      else { this.points = this.points.filter(p => p !== item); this.sticks = this.sticks.filter(s => s.a !== item && s.b !== item); }
      return this;
    }
    clear() { this.points.length = 0; this.sticks.length = 0; this.ragdolls.length = 0; return this; }
    grab(x, y, radius = 30) { let best = null, bd = radius; for (const p of this.points) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; }
    step(dt = 1 / 60) {
      this.dt = dt;
      const g = this.gravity * dt * dt;
      for (const p of this.points) {
        p.hitX = p.hitY = 0;
        if (p.pinned) { p.ox = p.x; p.oy = p.y; p.vx = p.vy = 0; continue; }
        const d = p.damping === undefined ? this.damping : p.damping;
        p.vx = (p.x - p.ox) * d; p.vy = (p.y - p.oy) * d;
        p.ox = p.x; p.oy = p.y;
        p.x += p.vx; p.y += p.vy + g * p.g;
      }
      for (const r of this.ragdolls) r._drive(dt);
      for (let it = 0; it < this.iterations; it++) {
        for (const s of this.sticks) this._solve(s);
        for (const r of this.ragdolls) r._pin();
        for (const p of this.points) if (!p.pinned) this._project(p);
      }
      // bounce and friction once per step, for points that ended up touching something
      for (const p of this.points) {
        if (p.pinned || (!p.hitX && !p.hitY)) continue;
        const f = p.friction === undefined ? this.friction : p.friction;
        if (p.hitY) { const vx = p.x - p.ox; p.oy = Math.abs(p.vy) < 1.2 ? p.y : p.y + p.vy * this.bounce; p.ox = p.x - vx * (1 - f); }
        if (p.hitX) { const vy = p.y - p.oy; p.ox = Math.abs(p.vx) < 1.2 ? p.x : p.x + p.vx * this.bounce; p.oy = p.y - vy * (1 - f * 0.5); }
      }
      for (const r of this.ragdolls) r._post(dt);
      let broke = false;
      for (const s of this.sticks) if (s.breakAt && Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) > s.len * s.breakAt) { s.broken = true; broke = true; }
      if (broke) this.sticks = this.sticks.filter(s => !s.broken);
      return this;
    }
    _solve(s) {
      const a = s.a, b = s.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
      if (s.rope && d <= s.len) return;
      const ia = a.pinned ? 0 : a.im, ib = b.pinned ? 0 : b.im, sum = ia + ib;
      if (!sum) return;
      const k = (d - s.len) / d * s.k;
      a.x += dx * k * ia / sum; a.y += dy * k * ia / sum;
      b.x -= dx * k * ib / sum; b.y -= dy * k * ib / sum;
    }
    _project(p) {
      const r = p.r || 0;
      if (this.floor !== null && p.y > this.floor - r) { p.y = this.floor - r; p.hitY = 1; }
      const B = this.bounds;
      if (B) {
        if (p.x < B.x + r) { p.x = B.x + r; p.hitX = 1; } else if (p.x > B.x + B.w - r) { p.x = B.x + B.w - r; p.hitX = 1; }
        if (p.y < B.y + r) { p.y = B.y + r; p.hitY = -1; } else if (p.y > B.y + B.h - r) { p.y = B.y + B.h - r; p.hitY = 1; }
      }
      for (const s of this.solids) {
        if (s.off) continue;
        if (s.oneWay) {
          // a ragdoll that is still standing follows its character, which may be dropping through: only limp ones land
          if (p.passOneWay || (p.tag instanceof Ragdoll && !p.tag.limp)) continue;
          if (p.oy <= s.y - r + 0.5 && p.y > s.y - r && p.x >= s.x && p.x <= s.x + s.w) { p.y = s.y - r; p.hitY = 1; }
          continue;
        }
        const x0 = s.x - r, x1 = s.x + s.w + r, y0 = s.y - r, y1 = s.y + s.h + r;
        if (p.x <= x0 || p.x >= x1 || p.y <= y0 || p.y >= y1) continue;
        const l = p.x - x0, rr = x1 - p.x, t = p.y - y0, b = y1 - p.y, m = Math.min(l, rr, t, b);
        if (m === t) { p.y = y0; p.hitY = 1; } else if (m === b) { p.y = y1; p.hitY = -1; } else if (m === l) { p.x = x0; p.hitX = 1; } else { p.x = x1; p.hitX = 1; }
      }
      if (this.collide) this.collide(p);
    }
  }
  /* Ragdoll: an 11-point person (head, neck, pelvis, elbows, hands, knees, feet) made of Verlet points.
     While it's fine, every point is pulled toward a pose by a spring (loose arms and head, firmer legs, the pelvis
     follows your character controller exactly), so limbs lag and wobble. knock() turns the springs off and it flops.
       const guy = verlet.ragdoll(x, groundY, { color: '#3d8bff', scale: 1 })
       every step: guy.vx = player.vx; guy.vy = player.vy; guy.pose(Game2D.physics.humanPose(player.x, player.y, { face, walk, run, air }))
       guy.knock(600, -400, 200)  ->  limp;  guy.getUp()  ->  springs blend back in;  guy.draw(g.draw)            */
  class Ragdoll {
    constructor(v, x, y, o = {}) {
      this.v = v; this.scale = o.scale || 1; this.stiff = (o.stiff || HUMAN.stiff).slice(); this.limp = false; this.pin = o.pin !== false;
      this.blend = 1; this.target = null; this.color = o.color || '#3d8bff'; this.dark = o.dark || null; this.face = 1; this.vx = 0; this.vy = 0; this.data = o.data;
      const pose = humanPose(x, y, { scale: this.scale });
      this.points = pose.map(q => v.point(q.x, q.y, { r: o.r === undefined ? 2 : o.r, tag: this, friction: o.friction }));
      this.sticks = HUMAN.bones.map(([a, b, len]) => v.stick(this.points[a], this.points[b], { len: len * this.scale, tag: this, hidden: a === 0 && b === 2 }));
      this.p = {};
      HUMAN.names.forEach((n, i) => { this.p[n] = this.points[i]; });
    }
    pose(target, face) { this.target = target; if (face) this.face = face; else if (target && target.face) this.face = target.face; return this; }
    _drive(dt) {
      if (this.limp || !this.target) return;
      const k = this.blend;
      if (this.blend < 1) this.blend = Math.min(1, this.blend + dt * 2.5);
      for (let i = 0; i < 11; i++) { const p = this.points[i], t = this.target[i], s = this.stiff[i] * k; p.x += (t.x - p.x) * s; p.y += (t.y - p.y) * s; }
    }
    _pin() { if (this.limp || !this.target || !this.pin || this.blend < 1) return; const p = this.points[2], t = this.target[2]; p.x = t.x; p.y = t.y; }
    _post(dt) { if (this.limp || !this.target || !this.pin || this.blend < 1) return; const p = this.points[2]; p.ox = p.x - this.vx * dt; p.oy = p.y - this.vy * dt; }
    // go limp with a push (units/s); spin adds a tumble
    knock(vx, vy, spin = 0) {
      this.limp = true;
      const dt = this.v.dt || 1 / 60, H = HUMAN.height * this.scale;
      let feet = -Infinity;
      for (const p of this.points) if (p.y > feet) feet = p.y;
      for (const p of this.points) {
        const hgt = (feet - p.y) / H, px = vx * (0.7 + hgt * 0.5) + spin * hgt, py = vy * (0.8 + hgt * 0.4);
        p.ox = p.x - px * dt; p.oy = p.y - py * dt;
      }
      return this;
    }
    getUp() { this.limp = false; this.blend = 0; return this; }
    move(dx, dy) { for (const p of this.points) { p.x += dx; p.y += dy; p.ox += dx; p.oy += dy; } return this; }
    get center() { let x = 0, y = 0; for (const p of this.points) { x += p.x; y += p.y; } return { x: x / 11, y: y / 11 }; }
    // a simple cartoon person; o: { color, dark, alpha (interpolation 0..1), limb (thickness), eyes }
    draw(d, o = {}) {
      const a = o.alpha === undefined ? 1 : o.alpha, s = this.scale, col = o.color || this.color, dark = o.dark || this.dark || color.shade(col, -0.3);
      const P = this.points.map(p => ({ x: p.ox + (p.x - p.ox) * a, y: p.oy + (p.y - p.oy) * a }));
      const w = (o.limb || 7) * s, xy = i => [P[i].x, P[i].y];
      d.limb([xy(1), xy(3), xy(4)], w, dark);
      d.limb([xy(2), xy(7), xy(8)], w, dark);
      d.limb([xy(1), xy(2)], w * 2.2, col);
      d.limb([xy(2), xy(9), xy(10)], w, col);
      d.limb([xy(1), xy(5), xy(6)], w, col);
      const hx = P[0].x, hy = P[0].y, r = 11 * s;
      d.circle(hx, hy, r, col);
      if (o.eyes !== false) {
        let ux = P[0].x - P[1].x, uy = P[0].y - P[1].y;             // the way the head points (up when standing)
        const ul = Math.hypot(ux, uy) || 1, f = this.face || 1;
        ux /= ul; uy /= ul;
        const rx = -uy * f, ry = ux * f;                             // towards where it faces
        const eye = this.limp ? (x, y) => { d.line(x - 2 * s, y - 2 * s, x + 2 * s, y + 2 * s, INK, 1.6 * s); d.line(x - 2 * s, y + 2 * s, x + 2 * s, y - 2 * s, INK, 1.6 * s); } : (x, y) => d.circle(x, y, 1.9 * s, { fill: INK, stroke: null });
        eye(hx + rx * r * 0.2 + ux * r * 0.15, hy + ry * r * 0.2 + uy * r * 0.15);
        eye(hx + rx * r * 0.62 + ux * r * 0.15, hy + ry * r * 0.62 + uy * r * 0.15);
      }
      return this;
    }
  }

  /* ======================================================================================================
     Game2D.create(opts) -> a game: a canvas that fits the screen, a fixed 60 Hz loop, input, a camera, fx, scenes.
       width, height     design size in virtual units. Leave out for 1 unit = 1 CSS pixel.
       fit               'contain' (default with a size: the whole design is visible; g.view also covers the bars so
                         you can fill them), 'cover' (fill the screen, crop the edges), 'width', 'height', 'pixels'
       parent / canvas   where it goes. Default: a full-page canvas on <body>. Inside another element it fills that
                         element (or keeps the design's aspect ratio if the element has no height).
       background        colour cleared every frame ('#15131c'); null = transparent
       update(dt, g), render(ctx, alpha, g), init(g)      or use scenes (g.scenes.add / go)
       pause             { title, items: [{ label, action }], button: 'touch' | 'always' | false }: built-in pause menu,
                         opened with Esc / P / a gamepad's Start, or the on-screen button on touch screens
       orientation       'landscape' | 'portrait': phones held the other way get a "turn your phone" screen
       pixelArt, integer pixel art: no smoothing, images at whole units; integer: whole-number scaling
       maxDpr            sharpness cap, default 2      fps: steps per second, default 60
       keyboard          'window' (default), 'focus' (only while the canvas has focus) or false
       interpolate       true: the camera draws between steps; use g.lerp() / body.ix(g.alpha) for your things too
       seed              seed for g.rand and particle randomness. Manual mode defaults to 1 (reproducible).
       manual            no automatic loop: advance with g.step(n). Also turned on by ?g2d-manual in the URL.
       debug             fps, zones, pointers and safe area drawn on top. Also ?g2d-debug in the URL.
       autoDestroy       clean up when the canvas leaves the page (single-page apps). Default true.
     The game's own pieces: g.canvas g.ctx g.draw g.input g.camera g.fx g.ui g.scenes g.rand, g.view (visible
     rect in virtual units), g.safe (safe-area insets), g.scale, g.dpr, g.time, g.frame, g.alpha, g.timeScale, g.paused.
     ====================================================================================================== */
  const instances = [];
  let manualAll = false;
  const QS = HAS_DOM && root.location ? new URLSearchParams(root.location.search) : null;
  const qflag = n => !!(QS && QS.has(n));
  let pageStyled = false;
  function addPageStyle() {
    if (pageStyled || !HAS_DOM) return;
    pageStyled = true;
    const st = document.createElement('style');
    st.id = 'game2d-page';
    st.textContent = 'html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}';
    document.head.appendChild(st);
  }
  let safeProbe = null;
  function readSafe() {
    if (!safeProbe) {
      safeProbe = document.createElement('div');
      safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
      document.body.appendChild(safeProbe);
    }
    const cs = getComputedStyle(safeProbe);
    return { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
  }

  class Scenes {
    constructor(g) { this.g = g; this.list = {}; this.cur = null; this.name = null; this.data = null; this.tr = null; }
    // add('play', { enter(data, g, from), exit(g, to), update(dt, g), render(ctx, alpha, g), pausable }) or add({ menu: {...}, play: {...} })
    add(name, sc) {
      if (typeof name === 'object') { for (const k in name) this.add(k, name[k]); return this; }
      this.list[name] = sc;
      return this;
    }
    // go('play', data, { fade: 0.3, color: '#000', keepFx, keepCamera, keepZones })
    go(name, data, o = {}) {
      if (!this.list[name]) throw new Error('Game2D: no scene called "' + name + '"');
      const fade = o.fade || 0;
      if (fade > 0 && this.cur) { this.tr = { name, data, o, t: 0, dur: fade, phase: 'out', color: o.color || '#000' }; return this; }
      this._switch(name, data, o);
      if (fade > 0) this.tr = { t: 0, dur: fade, phase: 'in', color: o.color || '#000', o };
      return this;
    }
    _switch(name, data, o) {
      const g = this.g, prev = this.cur, prevName = this.name;
      if (prev && prev.exit) prev.exit(g, name);
      if (!o.keepFx) g.fx.clear();
      if (!o.keepCamera) g.camera.reset();
      if (!o.keepZones && g.input) g.input.clearZones();
      g._count = null; g.counting = false; g._hitStop = 0; g.timeScale = 1;
      this.cur = this.list[name]; this.name = name; this.data = data;
      if (this.cur.enter) this.cur.enter(data, g, prevName);
      g.emit('scene', name, prevName);
    }
    get transitioning() { return !!this.tr; }
    _frozen() { return !!(this.tr && this.tr.phase === 'out' && this.tr.o.freeze !== false); }
    _tick(dt) {
      const tr = this.tr;
      if (!tr) return;
      tr.t += dt;
      if (tr.t < tr.dur) return;
      if (tr.phase === 'out') { this.tr = null; this._switch(tr.name, tr.data, tr.o); this.tr = { t: 0, dur: tr.dur, phase: 'in', color: tr.color, o: tr.o }; }
      else this.tr = null;
    }
    _draw(c) {
      const tr = this.tr;
      if (!tr) return;
      const k = clamp(tr.t / tr.dur), v = this.g.view;
      c.globalAlpha = tr.phase === 'out' ? k : 1 - k;
      c.fillStyle = tr.color; c.fillRect(v.x, v.y, v.w, v.h);
      c.globalAlpha = 1;
    }
  }

  class Game {
    constructor(o = {}) {
      if (!HAS_DOM) throw new Error('Game2D.create needs a browser page');
      if (!document.body && !o.canvas && !o.parent) throw new Error('Game2D.create: <body> does not exist yet; put your script at the end of the body');
      this.opts = o; this.destroyed = false; this.running = false;
      this.width = o.width || 0; this.height = o.height || 0; this.fit = o.fit || (this.width && this.height ? 'contain' : 'pixels');
      this.maxDpr = o.maxDpr || 2; this.integer = !!o.integer; this.pixelArt = !!o.pixelArt;
      this.background = o.background === undefined ? '#15131c' : o.background;
      this.dt = 1 / (o.fps || 60); this.maxSteps = o.maxSteps || 6; this.maxDelta = 0.25;
      this.timeScale = 1; this.time = 0; this.realTime = 0; this.frame = 0; this.alpha = 1; this.acc = 0;
      this.paused = false; this.pauseReason = null; this._hitStop = 0; this.counting = false; this._count = null;
      this.manual = !!o.manual || manualAll || qflag('g2d-manual'); this.debug = !!o.debug || qflag('g2d-debug');
      this.seed = o.seed === undefined ? (this.manual ? 1 : undefined) : o.seed;
      this.rand = rng(this.seed); this.fx = new Fx(this.rand.fork('fx')); this.ui = new Fx(this.rand.fork('ui'));
      this.view = { x: 0, y: 0, w: 1, h: 1 }; this.scale = 1; this.dpr = 1; this.cssW = 0; this.cssH = 0;
      this.safe = { top: 0, right: 0, bottom: 0, left: 0, css: { top: 0, right: 0, bottom: 0, left: 0 } };
      this._ev = {}; this._caches = new Set(); this._fps = 60; this._fc = 0; this._ft = 0; this._raf = 0; this._last = now();
      this._setupCanvas();
      this.ctx = this.canvas.getContext('2d');
      this.draw = new Draw(this.ctx, this);
      this.camera = new Camera(this, o.camera || {});
      this.input = o.input === false ? null : new Input(this, o);
      this.scenes = new Scenes(this);
      this.onUpdate = o.update || null; this.onRender = o.render || null; this.inspect = o.inspect || null;
      this.pauseKeys = o.pauseKeys === undefined ? ['Escape', 'KeyP'] : o.pauseKeys; this.pauseMenu = null; this.pauseButton = false;
      if (o.pause) this.setPause(o.pause === true ? {} : o.pause);
      this.orientation = null; this.rotateNeeded = false; this._rotPause = false; this._rot = null; this.rotateText = o.rotateText || '';
      this._tick = t => this._frame(t);
      this._bindWindow();
      if (o.orientation) this.orientation = o.orientation;
      this.resize();
      instances.push(this);
      if (o.init) o.init(this);
      if (o.autoStart !== false) this.start();
    }
    _setupCanvas() {
      const o = this.opts;
      let cv = o.canvas, parent = o.parent;
      if (typeof cv === 'string') cv = document.querySelector(cv);
      if (typeof parent === 'string') parent = document.querySelector(parent);
      this.ownsCanvas = !cv;
      if (!cv) { cv = document.createElement('canvas'); (parent || document.body).appendChild(cv); }
      this.canvas = cv;
      this.fullPage = this.ownsCanvas && (!parent || parent === document.body);
      const s = cv.style;
      if (this.ownsCanvas) {
        if (this.fullPage) {
          s.position = 'fixed'; s.left = '0'; s.top = '0'; s.width = '100%'; s.height = '100%'; s.display = 'block';
          if (o.zIndex !== undefined) s.zIndex = String(o.zIndex);
          if (o.pageStyle !== false && !o.overlay) addPageStyle();
        } else {
          s.display = 'block'; s.width = '100%'; s.height = '100%';
          if (!parent.clientHeight && this.width && this.height) { s.height = 'auto'; s.aspectRatio = this.width + ' / ' + this.height; }
        }
      }
      if (o.overlay) { s.pointerEvents = 'none'; s.zIndex = String(o.zIndex === undefined ? 2147483000 : o.zIndex); }
      else { s.touchAction = 'none'; s.userSelect = 'none'; s.webkitUserSelect = 'none'; s.webkitTouchCallout = 'none'; s.webkitTapHighlightColor = 'transparent'; s.outline = 'none'; }
    }
    _bindWindow() {
      const h = this._wh = {};
      h.resize = () => this.resize();
      h.vis = () => this._visibility();
      root.addEventListener('resize', h.resize);
      root.addEventListener('orientationchange', h.resize);
      document.addEventListener('visibilitychange', h.vis);
      if (root.ResizeObserver) { this._ro = new ResizeObserver(h.resize); this._ro.observe(this.canvas); }
    }
    _visibility() {
      if (this.destroyed) return;
      if (document.hidden) {
        if (this.opts.pauseOnHide !== false && this.pauseMenu && !this.paused && this.running && !this.manual && this._canPause()) this.pause('hidden');
        this.emit('hidden');
      } else { this._last = now(); this.emit('visible'); }
    }
    // Re-fit to the canvas's size (called on resizes for you).
    resize() {
      if (this.destroyed) return this;
      const r = this.canvas.getBoundingClientRect(), cw = r.width, ch = r.height;
      if (cw < 1 || ch < 1) return this;
      const dpr = Math.min(this.maxDpr, root.devicePixelRatio || 1);
      let W = this.width, H = this.height, s = 1;
      if (this.fit === 'pixels' || !W || !H) { W = cw; H = ch; if (this.fit === 'pixels') { this.width = cw; this.height = ch; } }
      else {
        const sx = cw / W, sy = ch / H;
        s = this.fit === 'cover' ? Math.max(sx, sy) : this.fit === 'width' ? sx : this.fit === 'height' ? sy : Math.min(sx, sy);
        if (this.integer && s * dpr >= 1) s = Math.floor(s * dpr + 1e-6) / dpr;
      }
      const vw = cw / s, vh = ch / s;
      this.view = { x: (W - vw) / 2, y: (H - vh) / 2, w: vw, h: vh };
      const pw = Math.max(1, Math.round(cw * dpr)), ph = Math.max(1, Math.round(ch * dpr));
      if (this.canvas.width !== pw) this.canvas.width = pw;
      if (this.canvas.height !== ph) this.canvas.height = ph;
      this.scale = s; this.dpr = dpr; this.cssW = cw; this.cssH = ch;
      const sa = this.fullPage || this.opts.safeArea ? readSafe() : { top: 0, right: 0, bottom: 0, left: 0 };
      this.safe = { top: sa.top / s, right: sa.right / s, bottom: sa.bottom / s, left: sa.left / s, css: sa };
      if (this.input) this.input.layoutZones();
      this._checkRotate();
      this.emit('resize', this);
      if (this.manual || !this.running || this._sleeping) this._renderSoon();
      return this;
    }
    // redraw once the current code is done (a resize in the middle of a scene's enter() must not draw a half-set-up scene)
    _renderSoon() {
      if (this._rs) return;
      this._rs = true;
      Promise.resolve().then(() => { this._rs = false; if (!this.destroyed) this._render(1); });
    }
    // Change the design size (per scene, for example).
    setSize(w, h, fit) { this.width = w; this.height = h; if (fit) this.fit = fit; this.camera.reset(); return this.resize(); }
    toVirtual(clientX, clientY) { const r = this.canvas.getBoundingClientRect(); return { x: this.view.x + (clientX - r.left) / this.scale, y: this.view.y + (clientY - r.top) / this.scale }; }
    toClient(x, y) { const r = this.canvas.getBoundingClientRect(); return { x: r.left + (x - this.view.x) * this.scale, y: r.top + (y - this.view.y) * this.scale }; }

    start() {
      if (this.running || this.destroyed) return this;
      this.running = true; this._last = now(); this._sleeping = false;
      if (!this.manual && !this._raf) this._raf = requestAnimationFrame(this._tick);
      return this;
    }
    stop() { this.running = false; if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0; return this; }
    setManual(on) {
      this.manual = !!on;
      if (on) { if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0; }
      else if (this.running && !this._raf) { this._last = now(); this._raf = requestAnimationFrame(this._tick); }
      return this;
    }
    // Wake a sleeping game (opts.sleep: the loop stops while there is nothing to animate).
    wake() { if (this.destroyed) return this; if (!this.running) return this.start(); if (this._sleeping && !this.manual && !this._raf) { this._sleeping = false; this._last = now(); this._raf = requestAnimationFrame(this._tick); } this._sleeping = false; return this; }
    _frame(t) {
      this._raf = 0;
      if (!this.running || this.destroyed || this.manual) return;
      if (this.opts.autoDestroy !== false) { if (this.canvas.isConnected) this._wasIn = true; else if (this._wasIn) { this.destroy(); return; } }
      this._raf = requestAnimationFrame(this._tick);
      let dt = (t - this._last) / 1000;
      this._last = t;
      if (!(dt > 0)) dt = 0; else if (dt > this.maxDelta) dt = this.maxDelta;
      this._fc++; this._ft += dt;
      if (this._ft >= 0.5) { this._fps = this._fc / this._ft; this._fc = 0; this._ft = 0; }
      this._realFrame(dt);
      this.acc += dt * (this.paused || this._rotPause ? 1 : this.timeScale);
      let n = 0;
      while (this.acc >= this.dt) { if (n >= this.maxSteps) { this.acc = 0; break; } this._step(); this.acc -= this.dt; n++; }
      this._render(this.acc / this.dt);
      if (this.opts.sleep && !this.fx.busy && !this.ui.busy && !this._count) { this._sleeping = true; cancelAnimationFrame(this._raf); this._raf = 0; this._render(1); }
    }
    _realFrame(dt) {
      this.realTime += dt;
      if (Math.abs(Math.min(this.maxDpr, root.devicePixelRatio || 1) - this.dpr) > 1e-3) this.resize();
      if (this.input) this.input._pollPads();
      this.ui.update(dt);
    }
    // Advance exactly n fixed steps and draw once: tests, frame-by-frame recording, manual mode.
    step(n = 1) {
      if (this.destroyed) return this;
      for (let i = 0; i < n; i++) { this._realFrame(this.dt); this._step(); }
      this.acc = 0;
      this._render(1);
      return this;
    }
    _step() {
      const dt = this.dt, inp = this.input;
      if (inp) inp._beginStep(dt);
      if (this.paused || this._rotPause) { if (this.paused && this.pauseMenu) this._pauseStep(); return; }
      this.frame++; this.time += dt;
      if (this._hitStop > 0) this._hitStop -= dt;
      else {
        const sc = this.scenes;
        if (!sc._frozen()) {
          if (sc.cur && sc.cur.update) sc.cur.update(dt, this);
          if (this.onUpdate) this.onUpdate(dt, this);
          this.emit('update', dt);
        }
        this.fx.update(dt);
      }
      this.camera.update(dt);
      this.scenes._tick(dt);
      this._countTick(dt);
    }
    _render(alpha) {
      if (this.destroyed) return;
      this.alpha = clamp(alpha);
      const c = this.ctx, k = this.scale * this.dpr, v = this.view;
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (this.background) { c.fillStyle = this.background; c.fillRect(0, 0, this.canvas.width, this.canvas.height); }
      else c.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const base = () => c.setTransform(k, 0, 0, k, -v.x * k, -v.y * k);
      base();
      c.imageSmoothingEnabled = !this.pixelArt;
      c.save();
      try {
        const sc = this.scenes.cur;
        if (sc && sc.render) sc.render(c, this.alpha, this);
        if (this.onRender) this.onRender(c, this.alpha, this);
        this.emit('render', c, this.alpha);
      } finally { c.restore(); }
      base(); c.globalAlpha = 1;
      this.fx.drawFlash(c, v);
      this.scenes._draw(c);
      this._countDraw(c);
      this.ui.draw(c);
      this.ui.drawFlash(c, v);
      if (this.input) this.input._drawZones(c);
      this.emit('overlay', c);
      this._drawPauseUI(c);
      if (this.debug) this._drawDebug(c);
    }

    // ---- time tricks ----
    // Freeze the game for a moment (a heavy hit). Rendering, the camera shake and UI keep going.
    hitStop(sec = 0.08) { this._hitStop = Math.max(this._hitStop, sec); return this; }
    // Slow motion that eases back to normal speed over dur real seconds (after hold seconds).
    slowMo(scale = 0.3, dur = 0.8, o = {}) { this.ui.cancelTweens(this); this.timeScale = scale; this.ui.tween(this, { timeScale: 1 }, dur, { ease: o.ease || 'inQuad', delay: o.hold || 0 }); return this; }
    shake(amount) { this.camera.shake(amount); return this; }
    flash(col, dur, a) { this.fx.flash(col, dur, a); return this; }
    // interpolation helpers for render(): g.lerp(prevX, x), g.ix(obj) uses obj.px / obj.x
    lerp(a, b) { return a + (b - a) * this.alpha; }
    ix(o) { return o.px === undefined ? o.x : o.px + (o.x - o.px) * this.alpha; }
    iy(o) { return o.py === undefined ? o.y : o.py + (o.y - o.py) * this.alpha; }
    cache(w, h, fn, o) { return new Cache(this, w, h, fn, o); }
    controller(scheme) { return this.input ? this.input.controller(scheme) : null; }

    // ---- countdown: g.countdown({ from: 3, step: 0.8, go: 'GO!', zones: true }).then(() => play)
    // g.counting is true until GO. With touch zones showing, every player gets the numbers facing them.
    countdown(o = {}) {
      const cd = { from: o.from === undefined ? 3 : o.from, step: o.step || 0.8, goTime: o.goTime || 0.7, t: 0, n: -1, go: o.go === undefined ? 'GO!' : o.go,
        sound: o.sound !== false, zones: o.zones !== false, color: o.color || '#ffd84d', size: o.size || 0, went: false, onGo: o.onGo, onDone: o.onDone, done: false };
      thenable(cd);
      if (this._count) this._count._finish(false);
      this._count = cd; this.counting = true;
      if (cd.from <= 0) this._countTick(0);
      else { cd.n = cd.from; if (cd.sound) sound.play('count', { force: true }); }
      return cd;
    }
    _countTick(dt) {
      const cd = this._count;
      if (!cd) return;
      cd.t += dt;
      const idx = Math.floor(cd.t / cd.step + 1e-9);
      if (idx < cd.from) { const n = cd.from - idx; if (n !== cd.n) { cd.n = n; if (cd.sound) sound.play('count', { force: true }); } }
      else if (!cd.went) {
        cd.went = true; this.counting = false;
        if (cd.sound) sound.play('go', { force: true });
        if (cd.onGo) cd.onGo(this);
        cd._finish(true);
      }
      if (cd.t >= cd.from * cd.step + cd.goTime - 1e-9) { this._count = null; if (cd.onDone) cd.onDone(this); }
    }
    _countDraw(c) {
      const cd = this._count;
      if (!cd) return;
      const local = cd.went ? (cd.t - cd.from * cd.step) / cd.goTime : (cd.t % cd.step) / cd.step;
      const label = cd.went ? cd.go : String(cd.n);
      const pop = ease.outBack(clamp(local * 3)), fade = cd.went ? 1 - clamp((local - 0.5) * 2) : 1 - clamp((local - 0.78) * 4.5);
      const at = (x, y, w, h) => { const size = (cd.size || Math.min(w, h) * (cd.went ? 0.26 : 0.34)) * (0.55 + 0.45 * pop); this.draw.text(label, x, y, { size, color: cd.color, alpha: fade, strokeWidth: size * 0.13, shadow: true, maxWidth: w * 0.9 }); };
      if (cd.zones && this.input && this.input.zonesVisible()) for (const z of this.input.zones) z.draw(c, (lw, lh) => at(lw / 2, lh / 2, lw, lh));
      else { const v = this.view; at(v.x + v.w / 2, v.y + v.h / 2, v.w, v.h); }
    }

    // ---- pause ----
    // setPause({ title, items: [{ label: 'Quit' | (g) => string, action: g => ... }], button: 'touch' | 'always' | false,
    //   at: where the button goes (see _pauseBtn), resume: 'Resume' label, sound: true adds a Sound on/off item, keys })
    setPause(o = {}) {
      this.pauseMenu = { title: o.title || 'Paused', items: o.items || [], sound: o.sound !== false, resume: o.resume || 'Resume', at: o.at || 'auto', sel: 0 };
      this.pauseButton = o.button === undefined ? 'touch' : o.button;
      if (o.keys) this.pauseKeys = o.keys;
      return this;
    }
    pause(reason = 'user') {
      if (this.paused) return this;
      this.paused = true; this.pauseReason = reason;
      if (this.pauseMenu) this.pauseMenu.sel = 0;
      this.emit('pause', reason);
      return this;
    }
    resume() { if (!this.paused) return this; this.paused = false; this.pauseReason = null; this._last = now(); this.emit('resume'); return this; }
    togglePause() { return this.paused ? this.resume() : this.pause(); }
    _canPause() { const sc = this.scenes.cur; return !this.destroyed && !!(this.pauseMenu || this.opts.pausable) && !(sc && sc.pausable === false); }
    _onKey(code, e) { if (!e.repeat && this.pauseKeys && this.pauseKeys.indexOf(code) >= 0 && this._canPause()) { this.togglePause(); if (e.cancelable) e.preventDefault(); } }
    _onPad(i, name) { if (name === 'start' && this._canPause()) this.togglePause(); }
    _pauseItems() {
      const m = this.pauseMenu;
      return [{ label: m.resume, action: () => this.resume() }].concat(m.items, m.sound ? [{ label: () => 'Sound: ' + (sound.muted ? 'Off' : 'On'), action: () => { sound.toggle(); } }] : []);
    }
    _pauseStep() {
      const m = this.pauseMenu, nav = this.input && this.input.nav;
      if (!m || !nav) return;
      const items = this._pauseItems();
      if (nav.up) { m.sel = (m.sel + items.length - 1) % items.length; sound.play('tick'); }
      if (nav.down) { m.sel = (m.sel + 1) % items.length; sound.play('tick'); }
      if (nav.confirm) this._pauseActivate(items[m.sel]);
      else if (nav.back) this.resume();
    }
    _pauseActivate(it) { sound.play('select'); if (it && it.action) it.action(this); }
    // where the on-screen pause button goes: at: 'top-right' | 'top-left' | 'top' | 'right' | [fx, fy] | 'auto' (default:
    // top-right, or where the players' halves meet on the screen edge when some are turned around, away from their thumbs)
    _pauseBtn() {
      const u = 1 / this.scale, v = this.view, r = 21 * u, m = 12 * u, sf = this.safe;
      let at = (this.pauseMenu && this.pauseMenu.at) || 'auto';
      if (at === 'auto') {
        const zs = this.input && this.input.zonesVisible() ? this.input.zones : [];
        if (zs.some(z => z.rotate)) { const mid = v.y + v.h / 2; at = zs.some(z => Math.abs(z.y - mid) < 1 || Math.abs(z.y + z.h - mid) < 1) ? 'right' : 'top'; }
        else at = 'top-right';
      }
      if (Array.isArray(at)) return { x: v.x + at[0] * v.w, y: v.y + at[1] * v.h, r };
      const top = v.y + sf.top + m + r, right = v.x + v.w - sf.right - m - r;
      if (at === 'right') return { x: right, y: v.y + v.h / 2, r };
      if (at === 'top') return { x: v.x + v.w / 2, y: top, r };
      if (at === 'top-left') return { x: v.x + sf.left + m + r, y: top, r };
      return { x: right, y: top, r };
    }
    _pauseBtnVisible() {
      if (this.paused || !this.pauseButton || !this._canPause()) return false;
      return this.pauseButton === 'always' || (this.pauseButton === 'touch' && !!this.input && this.input.touchSeen);
    }
    _pauseLayout() {
      const u = 1 / this.scale, v = this.view, items = this._pauseItems(), W = Math.min(v.w - 32 * u, 300 * u), ih = 50 * u, gap = 10 * u, titleH = 64 * u;
      const H = titleH + items.length * (ih + gap) + 14 * u, x = v.x + (v.w - W) / 2, y = v.y + (v.h - H) / 2;
      return { x, y, W, H, titleH, items, rects: items.map((it, i) => ({ x: x + 14 * u, y: y + titleH + i * (ih + gap), w: W - 28 * u, h: ih })) };
    }
    _hitPauseItem(x, y) { const L = this._pauseLayout(); for (let i = 0; i < L.rects.length; i++) { const r = L.rects[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; } return -1; }
    // pointers for the pause button / menu; returns true when the pointer belongs to them
    _uiPointer(p, phase) {
      if (phase === 'down') {
        if (this.paused && this.pauseMenu) { p._item = this._hitPauseItem(p.x, p.y); if (p._item >= 0) this.pauseMenu.sel = p._item; return true; }
        if (this._pauseBtnVisible()) { const b = this._pauseBtn(); if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 1.5) { p._btn = true; return true; } }
        return false;
      }
      if (phase === 'move') { if (this.paused && this.pauseMenu && p._item !== undefined) { const i = this._hitPauseItem(p.x, p.y); if (i >= 0) this.pauseMenu.sel = i; } return true; }
      if (phase === 'up') {
        if (p._btn) { const b = this._pauseBtn(); if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r * 2) { sound.play('click'); this.pause('user'); } }
        else if (this.paused && this.pauseMenu && p._item !== undefined) { const i = this._hitPauseItem(p.x, p.y); if (i >= 0 && i === p._item) this._pauseActivate(this._pauseItems()[i]); }
      }
      return true;
    }
    _drawPauseUI(c) {
      const d = this.draw, u = 1 / this.scale, v = this.view;
      if (this._pauseBtnVisible()) {
        const b = this._pauseBtn();
        d.circle(b.x, b.y, b.r, { fill: 'rgba(20,14,30,0.45)', stroke: 'rgba(255,255,255,0.75)', lw: 2.5 * u });
        d.rrect(b.x - 7 * u, b.y - 8 * u, 5 * u, 16 * u, 1.5 * u, { fill: '#fff', stroke: null });
        d.rrect(b.x + 2 * u, b.y - 8 * u, 5 * u, 16 * u, 1.5 * u, { fill: '#fff', stroke: null });
      }
      if (!this.paused || !this.pauseMenu) return;
      c.fillStyle = 'rgba(12,8,24,0.62)'; c.fillRect(v.x, v.y, v.w, v.h);
      const L = this._pauseLayout(), m = this.pauseMenu;
      d.rrect(L.x, L.y, L.W, L.H, 18 * u, { fill: '#2a2147', stroke: 'rgba(255,255,255,0.15)', lw: 2 * u });
      d.text(m.title, L.x + L.W / 2, L.y + L.titleH / 2 + 4 * u, { size: 30 * u, color: '#ffd84d', maxWidth: L.W - 30 * u, strokeWidth: 5 * u });
      L.rects.forEach((r, i) => {
        const sel = i === m.sel, it = L.items[i], label = typeof it.label === 'function' ? it.label(this) : it.label;
        d.rrect(r.x, r.y, r.w, r.h, 12 * u, { fill: sel ? '#ffd84d' : '#3e3266', stroke: sel ? '#ffffff' : null, lw: 2.5 * u });
        d.text(label, r.x + r.w / 2, r.y + r.h / 2 + u, { size: 20 * u, color: sel ? INK : '#ffffff', stroke: sel ? false : INK, strokeWidth: 3.5 * u, maxWidth: r.w - 20 * u });
      });
    }

    // ---- "turn your phone" ----
    setOrientation(want, text) { this.orientation = want || null; if (text) this.rotateText = text; this._checkRotate(); return this; }
    _checkRotate() {
      const want = this.orientation, coarse = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
      const portrait = root.innerHeight > root.innerWidth;
      const need = !!want && (coarse || !!this.opts.rotateAlways) && (want === 'landscape' ? portrait : !portrait);
      const changed = need !== this.rotateNeeded;
      this.rotateNeeded = need; this._rotPause = need && this.opts.rotatePause !== false;
      if (need && !this._rot) {
        const el = document.createElement('div');
        el.className = 'game2d-rotate';
        el.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:rgba(16,12,28,0.97);color:#fff;font:800 20px ' + FONT + ';text-align:center;padding:24px;touch-action:none;user-select:none;-webkit-user-select:none';
        el.innerHTML = '<svg width="96" height="96" viewBox="0 0 96 96" style="animation:game2d-rot 2s ease-in-out infinite"><rect x="30" y="12" width="36" height="72" rx="7" fill="none" stroke="#fff" stroke-width="5"/><circle cx="48" cy="74" r="3.5" fill="#fff"/></svg><div></div><style>@keyframes game2d-rot{0%,25%{transform:rotate(0)}55%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}</style>';
        document.body.appendChild(el);
        this._rot = el;
      }
      if (this._rot) {
        this._rot.style.display = need ? 'flex' : 'none';
        this._rot.children[1].textContent = this.rotateText || (want === 'portrait' ? 'Turn your phone upright' : 'Turn your phone sideways');
      }
      if (changed) this.emit('orientation', need);
    }

    // ---- events: on('update' | 'render' | 'overlay' | 'resize' | 'pause' | 'resume' | 'scene' | 'orientation' | 'hidden' | 'visible' | 'destroy', fn)
    on(n, f) { (this._ev[n] || (this._ev[n] = [])).push(f); return this; }
    off(n, f) { const l = this._ev[n]; if (l) { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); } return this; }
    emit(n, a, b) { const l = this._ev[n]; if (l) for (const f of l.slice()) f(a, b); }

    // Everything about the game for tests and debugging (also Game2D.debug.state()).
    state() {
      const inp = this.input, v = this.view;
      const r = n => Math.round(n * 100) / 100;
      return {
        frame: this.frame, time: r(this.time), realTime: r(this.realTime), paused: this.paused, pauseReason: this.pauseReason, timeScale: r(this.timeScale),
        hitStop: this._hitStop > 0, counting: this.counting, scene: this.scenes.name, manual: this.manual, running: this.running,
        size: { width: this.width, height: this.height, fit: this.fit }, view: { x: r(v.x), y: r(v.y), w: r(v.w), h: r(v.h) }, scale: r(this.scale), dpr: this.dpr,
        canvas: { width: this.canvas.width, height: this.canvas.height }, safe: { top: r(this.safe.top), right: r(this.safe.right), bottom: r(this.safe.bottom), left: r(this.safe.left) },
        rotateNeeded: this.rotateNeeded, camera: { x: r(this.camera.x), y: r(this.camera.y), zoom: r(this.camera.zoom), trauma: r(this.camera.trauma) },
        pauseButton: (() => { const b = this._pauseBtn(), cl = this.toClient(b.x, b.y); return { visible: this._pauseBtnVisible(), x: r(b.x), y: r(b.y), clientX: r(cl.x), clientY: r(cl.y) }; })(),
        pauseMenu: this.paused && this.pauseMenu ? this._pauseLayout().rects.map((rc, i) => { const cl = this.toClient(rc.x + rc.w / 2, rc.y + rc.h / 2), it = this._pauseItems()[i]; return { label: typeof it.label === 'function' ? it.label(this) : it.label, clientX: r(cl.x), clientY: r(cl.y), selected: i === this.pauseMenu.sel }; }) : null,
        fx: { tweens: this.fx.tweens.length, timers: this.fx.timers.length, particles: this.fx.parts.length },
        pointers: inp ? [...inp.pointers.values()].map(p => ({ id: p.id, x: r(p.x), y: r(p.y), type: p.type, owner: p.owner === 'ui' ? 'ui' : p.owner ? p.owner.id : null })) : [],
        zones: inp ? inp.zones.map(z => ({
          id: z.id, rotate: z.rotate, rect: { x: r(z.x), y: r(z.y), w: r(z.w), h: r(z.h) },
          controls: z.controls.map(c => { const s = z.toScreen(c.px, c.py), cl = this.toClient(s.x, s.y); return { id: c.id, type: c.type, action: c.action, x: r(s.x), y: r(s.y), clientX: r(cl.x), clientY: r(cl.y), r: r(c.rv), down: c.down, presses: c.presses, stick: [r(c.kx), r(c.ky)] }; }),
        })) : [],
        controllers: inp ? [...inp.controllers.entries()].reduce((o, [k, c]) => { o[k] = { x: r(c.x), y: r(c.y), sx: r(c.sx), sy: r(c.sy), down: ACTIONS.filter(a => c.btn[a].down) }; return o; }, {}) : {},
        user: this.inspect ? this.inspect(this) : undefined,
      };
    }
    _drawDebug(c) {
      const d = this.draw, u = 1 / this.scale, v = this.view, inp = this.input, s = this.safe;
      if (inp) for (const z of inp.zones) {
        c.save(); c.strokeStyle = z.color; c.lineWidth = 2 * u; c.setLineDash([6 * u, 4 * u]); c.strokeRect(z.x + u, z.y + u, z.w - 2 * u, z.h - 2 * u); c.restore();
        z.draw(c, (lw, lh) => { d.text(z.id + '  ' + z.rotate + '°', 10 * u, 16 * u, { size: 13 * u, align: 'left', color: z.color, strokeWidth: 3 * u }); d.arrow(lw / 2, lh * 0.6, lw / 2, lh * 0.4, z.color, 2 * u, 8 * u); });
      }
      if (inp) for (const p of inp.pointers.values()) { d.circle(p.x, p.y, 16 * u, { fill: 'rgba(255,255,255,0.2)', stroke: '#fff', lw: 2 * u }); d.text(String(p.id), p.x, p.y - 26 * u, { size: 12 * u, strokeWidth: 3 * u }); }
      c.strokeStyle = 'rgba(255,80,80,0.6)'; c.lineWidth = u; c.strokeRect(v.x + s.left, v.y + s.top, v.w - s.left - s.right, v.h - s.top - s.bottom);
      const lines = ['fps ' + this._fps.toFixed(0) + '  frame ' + this.frame + '  t ' + this.time.toFixed(2), 'scene ' + (this.scenes.name || '-') + (this.paused ? '  PAUSED' : '') + (this.manual ? '  MANUAL' : '') + '  x' + this.timeScale.toFixed(2),
        'view ' + v.w.toFixed(0) + 'x' + v.h.toFixed(0) + '  scale ' + this.scale.toFixed(2) + '  dpr ' + this.dpr, 'fx ' + this.fx.parts.length + ' particles, ' + this.fx.tweens.length + ' tweens'];
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(v.x + s.left + 4 * u, v.y + s.top + 4 * u, 280 * u, lines.length * 16 * u + 8 * u);
      lines.forEach((l, i) => d.text(l, v.x + s.left + 10 * u, v.y + s.top + 15 * u + i * 16 * u, { size: 12 * u, align: 'left', stroke: false, weight: 600, font: 'ui-monospace, Menlo, Consolas, monospace' }));
    }
    destroy() {
      if (this.destroyed) return;
      this.stop();
      this.destroyed = true;
      if (this.input) this.input._destroy();
      const h = this._wh;
      root.removeEventListener('resize', h.resize); root.removeEventListener('orientationchange', h.resize);
      document.removeEventListener('visibilitychange', h.vis);
      if (this._ro) this._ro.disconnect();
      if (this._rot) this._rot.remove();
      if (this._count) this._count._finish(false);
      this.fx.clear(); this.ui.clear();
      for (const c of this._caches) c.canvas = null;
      if (this.ownsCanvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
      const i = instances.indexOf(this);
      if (i >= 0) instances.splice(i, 1);
      this.emit('destroy', this);
      this._ev = {};
    }
  }

  /* overlay: a click-through canvas over the whole page for effects in DOM apps (puzzle sites, menus).
       const fx = Game2D.overlay()
       fx.confetti()                                   from the top middle; or { from: element | '#selector' | [fx, fy] | { x, y } }
       fx.burst('stars', document.querySelector('.tile'))   any particle preset from any element / point
       fx.flash('#fff', 0.3)
     The loop only runs while something is moving. Respects prefers-reduced-motion unless { force: true }.      */
  let overlayInst = null;
  function overlay(o = {}) {
    if (overlayInst && !overlayInst.game.destroyed) return overlayInst;
    const g = new Game({ overlay: true, input: false, background: null, fit: 'pixels', sleep: true, autoStart: false, autoDestroy: false, zIndex: o.zIndex, maxDpr: o.maxDpr, seed: o.seed });
    g.onRender = c => g.fx.draw(c);
    const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const pt = at => {
      if (at === undefined || at === null) at = [0.5, 0.4];
      if (typeof at === 'string') at = document.querySelector(at);
      if (Array.isArray(at)) return { x: at[0] * g.view.w, y: at[1] * g.view.h };
      if (at && at.getBoundingClientRect) { const r = at.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
      return { x: at.x || 0, y: at.y || 0 };
    };
    const ov = {
      game: g, canvas: g.canvas, fx: g.fx,
      burst(preset, at, opts = {}) {
        if (reduced() && !opts.force) return this;
        const p = pt(at);
        g.fx.emit(preset, p.x, p.y, opts);
        g.wake();
        return this;
      },
      // confetti({ from, count, power, rain }) — rain: true drops it from the whole top edge instead
      confetti(c = {}) {
        if (reduced() && !c.force) return this;
        const h = g.view.h, k = clamp(h / 800, 0.6, 1.6) * (c.power || 1);
        if (c.rain) {
          const n = c.count || 120;
          for (let i = 0; i < n; i++) g.fx.emit('confetti', g.rand() * g.view.w, -20 - g.rand() * 60, { count: 1, speed: [20, 120], angle: Math.PI / 2, spread: 1, gravity: 300, drag: 0.6, life: [2.5, 4] });
        } else {
          const p = pt(c.from === undefined ? [0.5, 0.4] : c.from);
          g.fx.emit('confetti', p.x, p.y, { count: c.count || 80, speed: [300 * k, 820 * k], gravity: 900 * k, size: [6, 11] });
        }
        g.wake();
        return this;
      },
      flash(col = '#ffffff', dur = 0.3, a = 0.7) { if (reduced()) return this; g.fx.flash(col, dur, a); g.wake(); return this; },
      clear() { g.fx.clear(); g.wake(); return this; },
      destroy() { g.destroy(); overlayInst = null; },
    };
    overlayInst = ov;
    return ov;
  }

  /* debug: hooks for tests, headless runs and frame-by-frame recording (libs/tools/pw.mjs, libs/game2d/record.mjs)
       Game2D.debug.manual(true)        stop every game's automatic loop; then Game2D.debug.step(n) advances exactly n steps
       Game2D.debug.state()             frame, scene, view, zones with each control's screen + client position, controllers...
       Game2D.debug.shot('image/jpeg', 0.9)   canvas.toDataURL of the current game
       Game2D.debug.key('Space', true / false), .tap(x, y), .pointer('down' | 'move' | 'up', id, x, y)
       Game2D.debug.press('p2', 'a') / .release('p2', 'a') / .tapControl('p2', 'a')   touch a zone's control      */
  const debug = {
    get games() { return instances.slice(); },
    get game() { for (let i = instances.length - 1; i >= 0; i--) if (!instances[i].opts.overlay) return instances[i]; return instances[instances.length - 1] || null; },
    manual(on = true) { manualAll = !!on; for (const g of instances) g.setManual(on); return manualAll; },
    step(n = 1, g) { g = g || debug.game; if (!g) return null; g.step(n); return g.frame; },
    state(g) { g = g || debug.game; return g ? g.state() : null; },
    shot(type = 'image/png', q, g) { g = g || debug.game; return g ? g.canvas.toDataURL(type, q) : null; },
    key(code, down = true) { root.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true })); return debug; },
    pointer(type, id, x, y, o, g) { g = g || debug.game; if (g && g.input) g.input.simulate(type, id, x, y, o); return debug; },
    tap(x, y, o, g) { debug.pointer('down', 901, x, y, o, g); debug.pointer('up', 901, x, y, o, g); return debug; },
    control(zoneId, controlId, g) {
      g = g || debug.game;
      const z = g && g.input && g.input.zone(zoneId), c = z && z.control(controlId);
      if (!c) return null;
      const s = z.toScreen(c.px, c.py), cl = g.toClient(s.x, s.y);
      return { x: s.x, y: s.y, clientX: cl.x, clientY: cl.y, r: c.rv, down: c.down, presses: c.presses };
    },
    // press a control; dx, dy then drag it (in the zone player's own directions, virtual units): push a stick
    press(zoneId, controlId, dx = 0, dy = 0, g) {
      g = g || debug.game;
      const z = g && g.input && g.input.zone(zoneId), c = z && z.control(controlId);
      if (!c) return null;
      const id = 700 + (hash(zoneId + '/' + controlId) % 200), s = z.toScreen(c.px, c.py);
      debug.pointer('down', id, s.x, s.y, null, g);
      if (dx || dy) { const m = z.toScreen(c.px + dx, c.py + dy); debug.pointer('move', id, m.x, m.y, null, g); }
      return id;
    },
    release(zoneId, controlId, g) { const p = debug.control(zoneId, controlId, g); if (!p) return null; debug.pointer('up', 700 + (hash(zoneId + '/' + controlId) % 200), p.x, p.y, null, g); return true; },
    tapControl(zoneId, controlId, g) { debug.press(zoneId, controlId, 0, 0, g); return debug.release(zoneId, controlId, g); },
  };

  /* ======================================================================================================
     The global
     ====================================================================================================== */
  const api = {
    version: VERSION,
    create: o => new Game(o),
    overlay, debug, sound, vibrate, touch, controls, physics, math, ease, color, vec, rng, hash,
    particles: PARTICLES, human: HUMAN, humanPose,
    sheet: (img, fw, fh, o) => new Sheet(img, fw, fh, o), loadImage, loadImages, makeCanvas, canvasImage,
    Game, Input, Controller, TouchZone, Pad, Draw, Sheet, Cache, Camera, Fx, Tween, Timer, Sequence, Body, World, Verlet, Ragdoll, Scenes,
    get instances() { return instances.slice(); },
  };
  physics.humanPose = humanPose;
  physics.Body = Body; physics.World = World; physics.Verlet = Verlet;
  root.Game2D = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
