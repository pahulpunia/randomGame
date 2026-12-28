/* Wrong Floor: sound. Recorded CC0 sound effects (src/sfx/, made by tools/make-sfx.py; README Credits) played
   through the Web Audio API, plus a few things that are better made live: the lamps' 120 Hz hum (its level follows the
   light where you stand, so it fades when the Tenant kills the lamps near you), steam, the car alarm's siren, and a
   low chase drone under the recorded one.
   play(name, opts) picks one of name_1, name_2... at random (or name itself), with a little pitch variation, at a place
   in the world (HRTF) or in your head; a convolver gives each floor its own room. update() drives the loops: hum, the
   floor's ambience, chase music, heartbeat, breathing and the odd distant noise.
   The Tenant's voice: scream() when it sees you, growls as it runs, roar() when it loses you; huff() (a snort) close
   by while it doesn't know where you are, moan() and wail() further off, and now and then mimic(), a scream it copies,
   from far away. scare() is the scream when it gets you, the one sound the ducking leaves alone.
   fizz(list): each loose fuse in the list fizzes where it lies, a buzz you can follow from about 16 m. */
'use strict';
const Sound = (() => {
  let ctx = null, master, duck, dry, loud, harsh, wet, verb, noise, comp;
  const loops = {}, buf = {}, groups = {}, heard = [];   // heard: the last few things played (for the tests)
  let kind = 'rooms', nextBeat = 0, nextBreath = 0, nextAmb = 6, muted = false, loaded = false;
  const lastL = [0, 0, 0];
  const now = () => ctx.currentTime;
  const NAMES = ('amb_aircon amb_rain amb_rumble amb_tick amb_wind bank boom_1 boom_2 boom_3 breath_1 breath_2 buzz chalk_1 chalk_2 clang_1 clang_2 click_1 click_2 crack_1 crack_2 crack_3 crack_4 crackle creak_1 creak_2 creak_3 deny door_close door_open door_unlock drink drink_2 drip_1 drip_2 drone drone_2 fall_air fuse_in fuse_take gasp glitch_1 glitch_2 fizz leak growl_1 growl_2 growl_3 growl_4 heart horn huff_1 huff_2 lift_ding lift_door lift_door_old lift_start light_off light_on mimic_1 mimic_2 mimic_3 mimic_4 mimic_5 mimic_6 moan_1 moan_2 paper phone_buzz pipe_rush power_off power_on roar scare_scream scream_1 scream_2 scream_3 scream_4 scream_5 scream_6 snarl_long splash_1 splash_2 static step_carpet_1 step_carpet_2 step_carpet_3 step_carpet_4 step_concrete_1 step_concrete_2 step_concrete_3 step_concrete_4 step_metal_1 step_metal_2 step_metal_3 step_metal_4 sting thud typing valve_1 valve_2 valve_3 wail_1 wail_2 whisper_1 whisper_2 whisper_3 whisper_4 whisper_5 whisper_6 whoosh').split(' ');
  for (const n of NAMES) { const g = n.replace(/_\d+$/, ''); (groups[g] = groups[g] || []).push(n); }
  // start fetching straight away (decoding needs the AudioContext, which needs a click)
  const fetched = {};
  for (const n of NAMES) fetched[n] = fetch(asset('sfx/' + n + '.mp3')).then(r => r.arrayBuffer()).catch(() => null);

  function makeNoise(seconds) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function impulse(seconds, decay, bright) {
    const len = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * bright; d[i] = lp * Math.pow(1 - i / len, decay); } }
    return b;
  }
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = SETTINGS.muted ? 0 : SETTINGS.volume;
    duck = ctx.createGain();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    duck.connect(master); master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(duck);
    loud = ctx.createGain(); loud.connect(master);   // past the ducking (the Tenant's screams)
    // and torn: a scream through this comes out distorted (the low layer under each of its screams)
    harsh = ctx.createWaveShaper(); harsh.oversample = '2x';
    { const n = 1024, c = new Float32Array(n), k = 4; for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } harsh.curve = c; }
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160; const hg = ctx.createGain(); hg.gain.value = 0.7;
    harsh.connect(hp); hp.connect(hg); hg.connect(loud);
    verb = ctx.createConvolver(); wet = ctx.createGain(); wet.gain.value = 0.3; verb.connect(wet); wet.connect(duck);
    noise = makeNoise(2);
    setRoom(kind);
    // the hum: 120 Hz mains buzz and its harmonics, and a thin whine
    const hum = ctx.createGain(); hum.gain.value = 0; hum.connect(dry);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(hum);
    for (const [f, g, type] of [[120, 0.045, 'sawtooth'], [240, 0.016, 'square'], [60, 0.025, 'sine'], [360, 0.007, 'triangle']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(lp); o.start(); }
    const whine = ctx.createOscillator(); whine.frequency.value = 7830; const wg = ctx.createGain(); wg.gain.value = 0.0012; whine.connect(wg); wg.connect(hum); whine.start();
    loops.hum = hum;
    // a low drone under the chase music
    const cg = ctx.createGain(); cg.gain.value = 0; cg.connect(dry); cg.connect(verb);
    const cl = ctx.createBiquadFilter(); cl.type = 'lowpass'; cl.frequency.value = 300; cl.Q.value = 3; cl.connect(cg);
    for (const f of [55, 55.8, 82.4]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.05; o.connect(g); g.connect(cl); o.start(); }
    loops.synthChase = cg; loops.synthChaseF = cl;
    // decode the recordings, then start the beds
    Promise.all(NAMES.map(n => fetched[n].then(ab => (ab ? ctx.decodeAudioData(ab.slice(0)).then(b => { buf[n] = b; }).catch(() => {}) : null)))).then(() => {
      loaded = true;
      for (const [k, n] of [['aircon', 'amb_aircon'], ['rumble', 'amb_rumble'], ['wind', 'amb_wind'], ['rain', 'amb_rain'], ['tick', 'amb_tick'], ['drone', 'drone'], ['drone2', 'drone_2']]) loops[k] = bed(n);
    });
  }
  // a looping recording that's always running (silent until update() turns it up)
  function bed(name) {
    if (!buf[name]) return null;
    const s = ctx.createBufferSource(); s.buffer = buf[name]; s.loop = true;
    const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(dry);
    if (name !== 'amb_tick') { const sg = ctx.createGain(); sg.gain.value = 0.4; g.connect(sg); sg.connect(verb); }
    s.start(0, Math.random() * buf[name].duration);
    return g;
  }
  function setRoom(k) {
    kind = k; if (!ctx) return;
    verb.buffer = k === 'carpark' || k === 'outside' ? impulse(2.8, 3, 0.35) : k === 'pipes' ? impulse(1.7, 2.5, 0.6) : k === 'lift' ? impulse(0.3, 4, 0.5) : impulse(0.6, 3.5, 0.25);
    wet.gain.value = k === 'carpark' ? 0.55 : k === 'pipes' ? 0.45 : k === 'outside' ? 0.3 : 0.25;
  }
  function setVolume(v) { if (master) master.gain.setTargetAtTime(muted || SETTINGS.muted ? 0 : v, now(), 0.05); }   // (SETTINGS.muted: the site's mute)
  function mute(m) { muted = m; setVolume(SETTINGS.volume); }
  function listener(x, y, z, fx, fz) {
    if (!ctx) return; const L = ctx.listener;
    lastL[0] = x; lastL[1] = y; lastL[2] = z;
    if (L.positionX) { const t = now(); L.positionX.setValueAtTime(x, t); L.positionY.setValueAtTime(y, t); L.positionZ.setValueAtTime(z, t); L.forwardX.setValueAtTime(fx, t); L.forwardY.setValueAtTime(0, t); L.forwardZ.setValueAtTime(fz, t); L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t); }
    else { L.setPosition(x, y, z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  // an output: at a place in the world (pos), or in your head; `send` of it goes to the room
  function out(pos, send = 0.3, ref = 1.3, roll = 1.3, bus = dry) {
    const g = ctx.createGain();
    let node = g;
    if (pos) {
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 80;
      if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
      g.connect(p); node = p;
    }
    node.connect(bus);
    if (send > 0) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(verb); }
    return g;
  }
  const ok = () => !!ctx;
  // play a recording. opts: pos [x,y,z], gain, rate (and jitter: random pitch spread), send, at (start time), lp (low-pass Hz),
  // ref / roll (how it fades with distance), over (past the ducking), harsh (past it and distorted)
  function play(name, o = {}) {
    if (!ok()) return null;
    const list = groups[name] || [name], n = list[Math.floor(Math.random() * list.length)], b = buf[n];
    if (!b) return null;
    heard.push(name); if (heard.length > 40) heard.shift();
    const s = ctx.createBufferSource(); s.buffer = b;
    s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * (o.jitter != null ? o.jitter : 0.06));
    const g = out(o.pos, o.send != null ? o.send : 0.25, o.ref, o.roll, o.harsh ? harsh : o.over ? loud : dry); g.gain.value = o.gain != null ? o.gain : 1;
    let head = s;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); head = f; }
    head.connect(g);
    const t = o.at || now();
    if (o.fade) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain != null ? o.gain : 1), t + o.fade); }
    s.start(t, o.offset || 0);
    return { src: s, gain: g };
  }
  // ---- live-made sounds ----
  function burst(o, { t = now(), dur = 0.1, a = 0.004, gain = 0.2, type = 'bandpass', f = 1000, q = 1, f2 }) {
    const s = ctx.createBufferSource(); s.buffer = noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
    s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05);
  }
  function steam(x, y, z, dur) {
    if (!ok()) return; const o = out([x, y, z], 0.4), t = now();
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 1400;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.25); g.gain.setValueAtTime(0.5, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.1);
    play('clang', { pos: [x, y, z], gain: 0.4, rate: 0.7 });
  }
  // a car alarm: the horn and a whooping siren for `dur` seconds
  function carAlarm(x, y, z, dur = 8) {
    if (!ok()) return; const t = now(), o = out([x, y, z], 0.5, 3, 0.9);
    const s = ctx.createOscillator(); s.type = 'square'; const lfo = ctx.createOscillator(); lfo.frequency.value = 3.2; const lg = ctx.createGain(); lg.gain.value = 420;
    s.frequency.value = 1100; lfo.connect(lg); lg.connect(s.frequency);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.05); g.gain.setValueAtTime(0.25, t + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(o); s.start(t); lfo.start(t); s.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    for (let k = 0; k < dur / 0.9; k++) play('horn', { pos: [x, y, z], gain: 0.9, at: t + k * 0.9, jitter: 0, ref: 3, roll: 0.9 });
  }

  // ---- what the game calls ----
  function step(surface, loud, splash) {
    if (!ok()) return;
    const g = 0.35 + loud * 0.65;
    play(surface === 'carpet' ? 'step_carpet' : surface === 'concrete' ? 'step_concrete' : 'step_metal', { gain: g * (surface === 'carpet' ? 0.9 : 0.75), send: kind === 'carpark' ? 0.4 : 0.15, jitter: 0.08 });
    if (splash) play('splash', { gain: 0.6 + loud * 0.4, send: 0.4 });
  }
  // someone else's footstep, where they are
  function stepAt(surface, x, z, loud, splash) {
    if (!ok()) return;
    play(surface === 'carpet' ? 'step_carpet' : surface === 'concrete' ? 'step_concrete' : 'step_metal', { pos: [x, 0.1, z], gain: (0.35 + loud * 0.65) * 0.8, send: kind === 'carpark' ? 0.4 : 0.15, jitter: 0.08, ref: 1.2, roll: 1.1 });
    if (splash) play('splash', { pos: [x, 0.05, z], gain: 0.5 + loud * 0.4, send: 0.4 });
  }
  function tenantStep(x, y, z, hard) {
    if (!ok()) return;
    play('thud', { pos: [x, y, z], gain: 0.55 * hard + 0.15, rate: 0.62, jitter: 0.1, send: 0.35, lp: 1800 });
    if (Math.random() < 0.35 * hard + 0.1) play('crack', { pos: [x, 1.5, z], gain: 0.45 + 0.3 * hard, rate: 0.9, jitter: 0.12, send: 0.3 });
  }
  function tenantClick(x, y, z) { if (ok()) play('click', { pos: [x, y, z], gain: 0.7, rate: 0.75, jitter: 0.2, send: 0.3 }); }
  function growl(x, y, z, big) { if (ok()) play(big ? 'snarl_long' : 'growl', { pos: [x, y, z], gain: big ? 0.9 : 0.75, rate: 0.72, jitter: 0.08, send: 0.4 }); }
  function moan(x, y, z) { if (ok()) play('moan', { pos: [x, y, z], gain: 0.55, rate: 0.6, jitter: 0.08, send: 0.5, lp: 2500 }); }
  // it's seen you: a scream that carries (from where it is), the same an octave down and torn under it, a roar, a
  // stinger and a boom; everything else drops away while it screams
  function scream(x, y, z) {
    if (!ok()) return;
    const p = [x, y, z], t = now();
    duckAll(0.3, 1.0);
    play('scream', { pos: p, gain: 1.6, rate: 0.86, jitter: 0.05, send: 0.7, ref: 4, roll: 0.9, over: true });
    play('scream', { pos: p, gain: 0.9, rate: 0.58, jitter: 0.03, send: 0.5, ref: 4, roll: 0.9, harsh: true, at: t + 0.03 });
    play('roar', { pos: p, gain: 1.0, rate: 0.9, jitter: 0.05, send: 0.5, ref: 3, roll: 0.9, over: true, at: t + 0.1 });
    play('sting', { gain: 1.1, send: 0.5, jitter: 0, over: true });
    play('boom', { gain: 1.1, send: 0.4, jitter: 0, over: true });
  }
  function roar(x, y, z) { if (ok()) play('roar', { pos: [x, y, z], gain: 0.8, rate: 0.85, jitter: 0.08, send: 0.7, ref: 2.5, lp: 2200 }); }
  // close by, while it doesn't know where you are: a low snort through its nose, out in the room (not in your ear)
  function huff(x, y, z) { if (ok()) play('huff', { pos: [x, y, z], gain: 0.5, rate: 0.62, jitter: 0.08, send: 0.45, ref: 1.6, roll: 1.2, lp: 1800 }); }
  // further off: wails; far away (far): the same, carried through the rooms, or a scream it copies, a woman's
  function wail(x, y, z, far) { if (ok()) play('wail', { pos: [x, y, z], gain: far ? 0.95 : 0.6, rate: 0.8, jitter: 0.08, send: far ? 0.9 : 0.5, ref: far ? 6 : 2, roll: 1, lp: far ? 2800 : 4000 }); }
  function mimic(x, y, z) { if (ok()) play('mimic', { pos: [x, y, z], gain: 0.7, rate: 0.97, jitter: 0.05, send: 0.95, ref: 6, roll: 1, lp: 3800 }); }
  // how far a place is from your ears
  function dist(x, z) { return Math.hypot(x - lastL[0], z - lastL[2]); }
  // true (and the clock starts again) if no Tenant has said anything for `gap` seconds: they take turns
  let lastVoice = -99;
  function quiet(gap) { if (!ok() || now() - lastVoice < gap) return false; lastVoice = now(); return true; }
  function pickup(what) {
    if (!ok()) return;
    if (what === 'fuse') play('fuse_take', { gain: 0.8 });
    else if (what === 'bank') play('bank', { gain: 0.7 });
    else if (what === 'note') play('paper', { gain: 0.8 });
    else if (what === 'drink') { play('drink', { gain: 0.8 }); play('drink_2', { gain: 0.6, at: now() + 0.5 }); }
    else if (what === 'deny') play('deny', { gain: 0.8 });
    else if (what === 'light_on') play('light_on', { gain: 0.6, jitter: 0.02 });
    else if (what === 'light_off') play('light_off', { gain: 0.6, jitter: 0.02 });
  }
  // a valve: every push on its wheel groans (a rusty hinge, slowed down); fully open it clanks and water bangs through
  // the pipes; the gauge's needle ticks up; the last one: the whole run of pipes bangs, and the lift wakes
  function valvePush(x, y, z) { if (ok()) play('valve', { pos: [x, y, z], gain: 0.85, rate: 0.7, jitter: 0.08, send: 0.35, ref: 1.6, roll: 1 }); }
  function valveOpen(x, y, z) {
    if (!ok()) return;
    play('clang', { pos: [x, y, z], gain: 0.9, rate: 0.6, send: 0.5 });
    play('pipe_rush', { pos: [x, y + 0.8, z], gain: 0.9, rate: 0.85, send: 0.6, ref: 2, roll: 0.9, at: now() + 0.12 });
  }
  function gaugeTick(x, y, z) { if (ok()) { play('click', { pos: [x, y, z], gain: 0.7, rate: 0.8, ref: 2 }); play('pipe_rush', { pos: [x, y + 0.6, z], gain: 0.5, rate: 0.75, send: 0.5, ref: 2, roll: 0.9, at: now() + 0.6 }); } }
  function pressureUp(x, y, z) {
    if (!ok()) return; const t = now();
    play('pipe_rush', { pos: [x, y, z], gain: 1, rate: 0.62, send: 0.7, ref: 3, roll: 0.8, jitter: 0 });
    play('boom', { gain: 0.7, at: t + 0.1, jitter: 0 });
    for (let k = 0; k < 3; k++) play('clang', { pos: [x, y + 0.8, z], gain: 0.7, rate: 0.5 + k * 0.12, send: 0.6, at: t + 0.3 + k * 0.4 });
    play('lift_start', { pos: [x, y, z], gain: 0.8, send: 0.5, ref: 3, at: t + 1.4, jitter: 0 });
  }
  function fuseIn(x, y, z) { if (!ok()) return; play('fuse_in', { pos: [x, y, z], gain: 0.9 }); play('buzz', { pos: [x, y, z], gain: 0.25, at: now() + 0.15 }); }
  function powerUp(x, y, z) {
    if (!ok()) return;
    play('power_on', { pos: [x, y, z], gain: 1, send: 0.6, ref: 3, roll: 0.8, jitter: 0 });
    play('boom', { gain: 0.6, at: now() + 0.1, jitter: 0 });
    play('buzz', { pos: [x, y, z], gain: 0.5, at: now() + 0.5, ref: 3 });
  }
  function door(lift) {
    if (!ok()) return;
    if (lift) { play('lift_ding', { gain: 0.8, jitter: 0.01 }); play('lift_door', { gain: 0.8, at: now() + 0.6, jitter: 0 }); }
    else { play('door_unlock', { gain: 0.8 }); play('door_open', { gain: 0.9, at: now() + 0.35 }); }
  }
  // low calm: voices that aren't there, somewhere round you in the dark (a few metres off, not at your ear)
  function whisper() {
    if (!ok()) return;
    const a = Math.random() * TAU, r = 3.5 + Math.random() * 3;
    play('whisper', { pos: [lastL[0] + Math.cos(a) * r, 1.4, lastL[2] + Math.sin(a) * r], gain: 0.4, rate: 0.85 + Math.random() * 0.2, send: 0.8, ref: 2, roll: 1, lp: 3000 });
  }
  function distant() {
    if (!ok()) return;
    const a = Math.random() * TAU, d = 14 + Math.random() * 16, pos = [lastL[0] + Math.cos(a) * d, 1.5, lastL[2] + Math.sin(a) * d], r = Math.random();
    const o = { pos, gain: 0.8, send: 0.9, ref: 2, roll: 1, lp: 3000 };
    if (kind === 'pipes') play(r < 0.45 ? 'clang' : r < 0.7 ? 'drip' : 'boom', Object.assign(o, { rate: 0.8 + Math.random() * 0.3 }));
    else if (kind === 'carpark') play(r < 0.5 ? 'drip' : r < 0.75 ? 'boom' : 'creak', Object.assign(o, { gain: r < 0.5 ? 0.6 : 0.8 }));
    else play(r < 0.45 ? 'creak' : r < 0.75 ? 'boom' : 'door_close', Object.assign(o, { rate: r < 0.45 ? 0.8 : 1 }));
  }
  function crackle(x, y, z, big) { if (!ok()) return; play('crackle', { pos: [x, y, z], gain: big ? 0.8 : 0.35, jitter: 0.2, send: 0.1 }); if (big && Math.random() < 0.6) play('glitch', { pos: [x, y, z], gain: 0.5 }); }
  function buzz(x, y, z) { if (ok()) play('crackle', { pos: [x, y, z], gain: 0.5, rate: 0.75, jitter: 0.25, send: 0.15, ref: 1.5, roll: 1 }); }
  // the loose fuses' fizz and the shut valves' hiss: one looped voice per thing in `list` (a fuse's x, y, z; a valve's
  // wheel), fading out by 16 m (the hiss by 14 m); the rest stop
  const fizzes = new Map(), LOOPS = { fuse: ['fizz', 0.55, 16], valve: ['leak', 0.42, 14] };
  function fizz(list) {
    if (!ok()) return;
    for (const it of list) {
      if (fizzes.has(it)) continue;
      const [name, gain, far] = LOOPS[it.type] || LOOPS.fuse, b = buf[name]; if (!b) continue;
      const x = it.type === 'valve' ? it.ix : it.x, y = it.type === 'valve' ? it.iy : it.y, z = it.type === 'valve' ? it.iz : it.z;
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = 0.85 + Math.random() * 0.3;
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.refDistance = 0.8; p.maxDistance = far; p.rolloffFactor = 1;
      if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
      const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(gain, now(), 0.4);
      const sg = ctx.createGain(); sg.gain.value = 0.12;
      s.connect(g); g.connect(p); p.connect(dry); g.connect(sg); sg.connect(verb);
      s.start(now(), Math.random() * b.duration);
      fizzes.set(it, { s, g });
    }
    for (const [it, f] of fizzes) if (!list.includes(it)) { f.g.gain.setTargetAtTime(0, now(), 0.06); f.s.stop(now() + 0.4); fizzes.delete(it); }
  }
  // it's got you: its scream right in your face, the same an octave down and torn, a second scream, a roar, a snarl,
  // static, a boom and a crack, everything else gone; then your ears ring
  function scare() {
    if (!ok()) return;
    const t = now();
    duckAll(0.08, 2.0);
    play('scare_scream', { gain: 1.6, rate: 0.9, jitter: 0, send: 0.35, over: true });
    play('scare_scream', { gain: 0.9, rate: 0.6, jitter: 0, send: 0.2, harsh: true, at: t + 0.02 });
    play('scream', { gain: 1.1, rate: 0.74, jitter: 0.05, send: 0.4, over: true, at: t + 0.04 });
    play('roar', { gain: 1.0, rate: 0.8, jitter: 0, send: 0.3, over: true, at: t + 0.1 });
    play('snarl_long', { gain: 0.9, rate: 0.8, send: 0.4, over: true, at: t + 0.5 });
    play('static', { gain: 0.8, jitter: 0, over: true });
    play('boom', { gain: 1.4, jitter: 0, over: true });
    play('crack', { gain: 1, at: t + 0.25, over: true });
    const o = ctx.createOscillator(), g = ctx.createGain(), a = t + 0.7;   // the ringing
    o.frequency.value = 3400 + Math.random() * 600; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.03, a + 0.2); g.gain.exponentialRampToValueAtTime(0.0004, a + 3.2);
    o.connect(g); g.connect(loud); o.start(a); o.stop(a + 3.3);
  }
  function duckAll(level, seconds) { if (!ok()) return; const t = now(); duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t); duck.gain.linearRampToValueAtTime(level, t + 0.05); duck.gain.setValueAtTime(level, t + seconds); duck.gain.linearRampToValueAtTime(1, t + seconds + 1.5); }
  function sting() { if (ok()) play('boom', { gain: 0.8, send: 0.6, rate: 0.8, jitter: 0 }); }

  // ---- every frame: loops follow the game ----
  function setLoop(k, v, tc = 0.4) { if (loops[k]) loops[k].gain.setTargetAtTime(v, now(), tc); }
  function update(dt, s) {
    if (!ok()) return;
    const t = now(), on = s.playing ? 1 : 0, room = s.room || kind;
    const humLevel = (on || s.scene ? 1 : 0) * clamp(s.light, 0, 1.3) * (room === 'rooms' ? 1 : room === 'carpark' ? 0.4 : room === 'office' ? 0.35 : 0.25);
    setLoop('hum', humLevel * 0.85, 0.12);
    setLoop('aircon', (room === 'rooms' ? 0.35 : room === 'office' ? 0.5 : 0) * (s.playing || s.scene ? 1 : 0), 0.8);
    setLoop('rumble', (room === 'pipes' ? 0.7 : room === 'carpark' ? 0.35 : room === 'lift' ? 0.5 : 0) * (s.playing || s.scene ? 1 : 0), 0.8);
    setLoop('wind', (room === 'carpark' ? 0.35 : room === 'outside' ? 0.4 : 0) * (s.playing || s.scene ? 1 : 0), 1);
    setLoop('rain', room === 'outside' ? 0.8 : 0, 1);
    setLoop('tick', room === 'office' && s.scene ? 0.5 : 0, 0.3);
    const ch = on * (s.chase || 0);
    setLoop('drone', ch * 0.6, ch > 0.1 ? 0.3 : 1.2);
    setLoop('drone2', on * Math.max(0, (s.fear || 0) - 0.35) * 0.5, 1.0);
    setLoop('synthChase', ch * 0.4, ch > 0.1 ? 0.3 : 1.2);
    if (loops.synthChaseF) loops.synthChaseF.frequency.setTargetAtTime(250 + ch * 1200, t, 0.4);
    // heartbeat when afraid
    if (s.playing && s.fear > 0.22 && t >= nextBeat) {
      const bpm = 62 + s.fear * 95, at = Math.max(t, nextBeat);
      play('heart', { gain: 0.35 + s.fear * 0.65, at, jitter: 0, send: 0 });
      nextBeat = at + 60 / bpm;
    }
    // breathing when out of breath
    if (s.playing && s.breath > 0.05 && t >= nextBreath) {
      const r = play(s.breath > 0.6 ? 'breath_1' : 'breath_2', { gain: 0.25 + s.breath * 0.45, send: 0.1, jitter: 0.04 });
      nextBreath = t + (r && r.src.buffer ? r.src.buffer.duration * 0.95 : 2) + 0.2;
    }
    // now and then, something far away
    nextAmb -= dt;
    if (s.playing && nextAmb <= 0) { distant(); nextAmb = 8 + Math.random() * 14; }
  }
  return { init, setRoom, setVolume, mute, listener, update, play, step, stepAt, tenantStep, tenantClick, growl, moan, scream, roar, huff, wail, mimic, dist, quiet, heard, fizz, pickup, fuseIn, powerUp, valvePush, valveOpen, gaugeTick, pressureUp, door, whisper, distant, crackle, buzz, steam, carAlarm, scare, sting, duckAll,
    get ctx() { return ctx; }, get loaded() { return loaded; }, get missing() { return NAMES.filter(n => !buf[n]); }, get fizzing() { return fizzes.size; }, NAMES };
})();
