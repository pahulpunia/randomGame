/* Wrong Floor: every sound, made with the Web Audio API (no sound files).
   Loops: the lamps' hum (its level follows the light where you stand, so it fades when the Tenant kills the lamps
   near you), room tone and each floor's own noises, the chase music, heartbeat and breathing (update() drives them).
   One-shots: footsteps per surface, the Tenant's steps and screech (positional, HRTF), pickups, the fuse box, doors,
   whispers when your calm is low, and the scare. A convolver gives each floor its own room. */
'use strict';
const Sound = (() => {
  let ctx = null, master, duck, dry, wet, verb, noise, brown;
  const loops = {};
  let kind = 'rooms', nextBeat = 0, nextBreath = 0, nextAmb = 4, muted = false;
  const now = () => ctx.currentTime;

  function makeNoise(seconds, brownian) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brownian) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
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
    master = ctx.createGain(); master.gain.value = SETTINGS.volume;
    duck = ctx.createGain();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    duck.connect(master); master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(duck);
    verb = ctx.createConvolver(); wet = ctx.createGain(); wet.gain.value = 0.35; verb.connect(wet); wet.connect(duck);
    noise = makeNoise(2, false); brown = makeNoise(4, true);
    setRoom('rooms');
    // the hum: 120 Hz mains buzz and its harmonics, plus a thin whine
    const hum = ctx.createGain(); hum.gain.value = 0; hum.connect(dry);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.connect(hum);
    for (const [f, g, type] of [[120, 0.05, 'sawtooth'], [240, 0.018, 'square'], [60, 0.03, 'sine'], [360, 0.008, 'triangle']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(lp); o.start(); }
    const whine = ctx.createOscillator(); whine.frequency.value = 7830; const wg = ctx.createGain(); wg.gain.value = 0.0016; whine.connect(wg); wg.connect(hum); whine.start();
    const buzz = src(noise, true), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 3; const bg = ctx.createGain(); bg.gain.value = 0.012; buzz.connect(bp); bp.connect(bg); bg.connect(hum); buzz.start();
    loops.hum = hum;
    // room tone
    const tone = src(brown, true), tl = ctx.createBiquadFilter(); tl.type = 'lowpass'; tl.frequency.value = 260; const tg = ctx.createGain(); tg.gain.value = 0.05;
    tone.connect(tl); tl.connect(tg); tg.connect(dry); tone.start(); loops.tone = tg; loops.toneF = tl;
    // machinery (pipeworks) and the car park's draught
    const mg = ctx.createGain(); mg.gain.value = 0; mg.connect(dry);
    for (const f of [41, 43.5, 82]) { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = f > 80 ? 0.02 : 0.05; o.connect(g); g.connect(mg); o.start(); }
    loops.machine = mg;
    const air = src(noise, true), al = ctx.createBiquadFilter(); al.type = 'bandpass'; al.frequency.value = 500; al.Q.value = 0.6; const ag = ctx.createGain(); ag.gain.value = 0; air.connect(al); al.connect(ag); ag.connect(dry); ag.connect(verb); air.start(); loops.air = ag; loops.airF = al;
    // chase music: a low detuned drone, a high cluster, both swelling with `chase`
    const cg = ctx.createGain(); cg.gain.value = 0; cg.connect(dry); cg.connect(verb);
    const cl = ctx.createBiquadFilter(); cl.type = 'lowpass'; cl.frequency.value = 300; cl.Q.value = 4; cl.connect(cg);
    for (const f of [55, 55.8, 82.4, 110.6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.06; o.connect(g); g.connect(cl); o.start(); }
    const hi = ctx.createGain(); hi.gain.value = 0; hi.connect(dry); hi.connect(verb);
    for (const f of [880, 932.3, 1046.5, 1108.7]) { const o = ctx.createOscillator(); o.frequency.value = f; const lfo = ctx.createOscillator(); lfo.frequency.value = 5 + Math.random() * 3; const lg = ctx.createGain(); lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency); const g = ctx.createGain(); g.gain.value = 0.012; o.connect(g); g.connect(hi); o.start(); lfo.start(); }
    loops.chase = cg; loops.chaseF = cl; loops.high = hi;
  }
  function src(buf, loop) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = !!loop; if (loop) s.loopStart = 0; return s; }
  function setRoom(k) {
    kind = k; if (!ctx) return;
    verb.buffer = k === 'carpark' ? impulse(2.6, 3, 0.35) : k === 'pipes' ? impulse(1.6, 2.5, 0.6) : impulse(0.5, 3.5, 0.25);
    wet.gain.value = k === 'carpark' ? 0.55 : k === 'pipes' ? 0.45 : 0.25;
  }
  function setVolume(v) { if (master) master.gain.setTargetAtTime(muted ? 0 : v, now(), 0.05); }
  function mute(m) { muted = m; setVolume(SETTINGS.volume); }
  // where you are and which way you face
  function listener(x, y, z, fx, fz) {
    if (!ctx) return; const L = ctx.listener;
    if (L.positionX) { const t = now(); L.positionX.setValueAtTime(x, t); L.positionY.setValueAtTime(y, t); L.positionZ.setValueAtTime(z, t); L.forwardX.setValueAtTime(fx, t); L.forwardY.setValueAtTime(0, t); L.forwardZ.setValueAtTime(fz, t); L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t); }
    else { L.setPosition(x, y, z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  // an output at a place in the world (or the dry bus if no place), with some of it sent to the room
  function out(pos, send = 0.3) {
    const g = ctx.createGain();
    let node = g;
    if (pos) {
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.3; p.rolloffFactor = 1.3; p.maxDistance = 60;
      if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(pos[0], pos[1], pos[2]);
      g.connect(p); node = p;
    }
    node.connect(dry);
    if (send > 0) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(verb); }
    return g;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function burst(o, { t = now(), dur = 0.1, a = 0.004, gain = 0.2, type = 'bandpass', f = 1000, q = 1, f2, rate = 1 }) {
    const s = src(noise); s.playbackRate.value = rate; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    const g = ctx.createGain(); env(g, t, a, gain, dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05);
  }
  function tone(o, { t = now(), f = 440, f2, dur = 0.3, a = 0.005, gain = 0.2, type = 'sine' }) {
    const s = ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t); if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + a + dur);
    const g = ctx.createGain(); env(g, t, a, gain, dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + a + dur + 0.05);
  }
  const ok = () => !!ctx;

  // ---- one-shots ----
  function step(surface, loud, splash) {
    if (!ok()) return; const o = out(null, kind === 'carpark' ? 0.4 : 0.15), g = 0.08 + loud * 0.22, t = now();
    if (surface === 'carpet') { burst(o, { t, dur: 0.07, gain: g * 0.9, type: 'lowpass', f: 650 + Math.random() * 200 }); burst(o, { t: t + 0.02, dur: 0.05, gain: g * 0.25, f: 1800, q: 2 }); }
    else if (surface === 'concrete') { burst(o, { t, dur: 0.05, gain: g, f: 1900 + Math.random() * 500, q: 1.2 }); tone(o, { t, f: 90, f2: 50, dur: 0.06, gain: g * 0.6 }); }
    else { burst(o, { t, dur: 0.05, gain: g, f: 3000, q: 2 }); tone(o, { t, f: 700 + Math.random() * 500, dur: 0.12, gain: g * 0.12, type: 'triangle' }); tone(o, { t, f: 80, f2: 45, dur: 0.07, gain: g * 0.5 }); }
    if (splash) { burst(o, { t, dur: 0.22, gain: 0.3, type: 'highpass', f: 900 }); for (let i = 0; i < 4; i++) tone(o, { t: t + 0.02 + i * 0.03, f: 500 + Math.random() * 700, f2: 1400, dur: 0.04, gain: 0.04 }); }
  }
  function tenantStep(x, y, z, hard) {
    if (!ok()) return; const o = out([x, y, z], 0.4), t = now();
    tone(o, { t, f: 70, f2: 34, dur: 0.22, gain: 0.45 * hard });
    burst(o, { t, dur: 0.06, gain: 0.25 * hard, type: 'lowpass', f: 500 });
    if (Math.random() < 0.45) burst(o, { t: t + 0.05 + Math.random() * 0.1, dur: 0.025, gain: 0.18 * hard, f: 2600 + Math.random() * 1500, q: 6 });   // a joint cracks
  }
  function tenantClick(x, y, z) { if (!ok()) return; const o = out([x, y, z], 0.3), t = now(); for (let i = 0; i < 3 + Math.floor(Math.random() * 4); i++) burst(o, { t: t + i * (0.03 + Math.random() * 0.05), dur: 0.015, gain: 0.25, f: 3200 + Math.random() * 2000, q: 8 }); }
  function screech(x, y, z) {
    if (!ok()) return; const t = now(), o = out([x, y, z], 0.6);
    const ws = ctx.createWaveShaper(), curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 128 - 1; curve[i] = Math.tanh(v * 6); } ws.curve = curve;
    const g = ctx.createGain(); env(g, t, 0.05, 0.5, 1.0); ws.connect(g); g.connect(o);
    for (const d of [0, 7, -11]) { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(500 + d * 9, t); s.frequency.exponentialRampToValueAtTime(1500 + d * 20, t + 0.35); s.frequency.exponentialRampToValueAtTime(700, t + 1.1); const vib = ctx.createOscillator(); vib.frequency.value = 23; const vg = ctx.createGain(); vg.gain.value = 60; vib.connect(vg); vg.connect(s.frequency); s.connect(ws); s.start(t); vib.start(t); s.stop(t + 1.2); vib.stop(t + 1.2); }
    burst(o, { t, dur: 1.0, gain: 0.25, f: 3000, q: 1, f2: 900 });
    // the stab everyone hears: a falling chord and a boom
    const st = out(null, 0.6);
    for (const f of [146.8, 155.6, 220, 233.1]) tone(st, { t, f: f * 2, f2: f, dur: 1.6, a: 0.02, gain: 0.07, type: 'sawtooth' });
    tone(st, { t, f: 55, f2: 30, dur: 1.2, gain: 0.5 });
  }
  function pickup(what) {
    if (!ok()) return; const o = out(null, 0.2), t = now();
    if (what === 'fuse') { burst(o, { t, dur: 0.03, gain: 0.2, f: 3000, q: 3 }); tone(o, { t: t + 0.02, f: 1318, dur: 0.5, gain: 0.08 }); tone(o, { t: t + 0.02, f: 1976, dur: 0.35, gain: 0.04 }); }
    else if (what === 'bank') { burst(o, { t, dur: 0.02, gain: 0.25, f: 2500, q: 4 }); tone(o, { t: t + 0.06, f: 880, dur: 0.08, gain: 0.07, type: 'square' }); tone(o, { t: t + 0.16, f: 1320, dur: 0.12, gain: 0.07, type: 'square' }); }
    else if (what === 'note') { for (let i = 0; i < 3; i++) burst(o, { t: t + i * 0.06, dur: 0.07, gain: 0.12, f: 4500, q: 0.8 }); }
    else if (what === 'drink') { for (let i = 0; i < 6; i++) { const tt = t + i * 0.16 + Math.random() * 0.04; tone(o, { t: tt, f: 180 + Math.random() * 120, f2: 520 + Math.random() * 300, dur: 0.07, gain: 0.12 }); burst(o, { t: tt, dur: 0.05, gain: 0.05, type: 'lowpass', f: 700 }); } }
    else if (what === 'deny') { tone(o, { t, f: 140, dur: 0.12, gain: 0.1, type: 'square' }); tone(o, { t: t + 0.15, f: 120, dur: 0.18, gain: 0.1, type: 'square' }); }
  }
  function fuseIn(x, y, z) { if (!ok()) return; const o = out([x, y, z], 0.4), t = now(); burst(o, { t, dur: 0.08, gain: 0.4, type: 'lowpass', f: 600 }); tone(o, { t, f: 130, f2: 70, dur: 0.12, gain: 0.3 }); burst(o, { t: t + 0.1, dur: 0.4, gain: 0.06, f: 3500, q: 6 }); }
  function powerUp(x, y, z) {
    if (!ok()) return; const o = out([x, y, z], 0.8), t = now();
    burst(o, { t, dur: 0.15, gain: 0.7, type: 'lowpass', f: 400 }); tone(o, { t, f: 60, f2: 40, dur: 0.6, gain: 0.6 });
    const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(40, t + 0.2); s.frequency.exponentialRampToValueAtTime(120, t + 1.8); const g = ctx.createGain(); env(g, t + 0.2, 0.6, 0.12, 1.4); s.connect(g); g.connect(o); s.start(t + 0.2); s.stop(t + 2.4);
    const a = out(null, 0.7); for (let i = 0; i < 3; i++) { tone(a, { t: t + 0.8 + i * 0.7, f: 740, dur: 0.35, gain: 0.05, type: 'square' }); tone(a, { t: t + 1.15 + i * 0.7, f: 554, dur: 0.3, gain: 0.05, type: 'square' }); }
  }
  function door(lift) {
    if (!ok()) return; const o = out(null, 0.6), t = now();
    if (lift) { tone(o, { t, f: 1046, dur: 1.6, gain: 0.09 }); tone(o, { t: t + 0.03, f: 1318 * 0.985, dur: 1.4, gain: 0.06 }); burst(o, { t: t + 0.4, dur: 1.4, gain: 0.08, type: 'lowpass', f: 300, a: 0.3 }); }
    else { const s = ctx.createOscillator(); s.frequency.setValueAtTime(160, t); s.frequency.linearRampToValueAtTime(110, t + 0.9); const m = ctx.createOscillator(); m.frequency.value = 31; const mg = ctx.createGain(); mg.gain.value = 40; m.connect(mg); mg.connect(s.frequency); const g = ctx.createGain(); env(g, t, 0.1, 0.06, 0.9); s.connect(g); g.connect(o); s.start(t); m.start(t); s.stop(t + 1.1); m.stop(t + 1.1); burst(o, { t, dur: 0.05, gain: 0.35, f: 1800, q: 3 }); }
  }
  function whisper() {
    if (!ok()) return; const a = Math.random() * TAU, o = out([lastL[0] + Math.cos(a) * 2, 1.6, lastL[2] + Math.sin(a) * 2], 0.5), t = now(), dur = 1.2 + Math.random();
    for (const f of [700, 1300, 2600]) { const s = src(noise); const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 9; fl.frequency.setValueAtTime(f, t); for (let k = 1; k < 8; k++) fl.frequency.linearRampToValueAtTime(f * (0.7 + Math.random() * 0.6), t + dur * k / 8); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); for (let k = 1; k < 10; k++) g.gain.linearRampToValueAtTime(Math.random() * 0.25, t + dur * k / 10); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + dur + 0.1); }
  }
  function distant() {
    if (!ok()) return; const a = Math.random() * TAU, d = 14 + Math.random() * 14, pos = [lastL[0] + Math.cos(a) * d, 1.5, lastL[2] + Math.sin(a) * d], o = out(pos, 0.9), t = now(), r = Math.random();
    if (kind === 'pipes') { if (r < 0.5) { tone(o, { t, f: 300 + Math.random() * 500, dur: 1.4, gain: 0.3, type: 'triangle' }); burst(o, { t, dur: 0.1, gain: 0.5, f: 1200, q: 2 }); } else burst(o, { t, dur: 2.0, gain: 0.2, type: 'highpass', f: 2000, a: 0.3 }); }
    else if (kind === 'carpark') { if (r < 0.6) tone(o, { t, f: 1500 + Math.random() * 800, f2: 600, dur: 0.06, gain: 0.25 }); else { burst(o, { t, dur: 0.3, gain: 0.5, type: 'lowpass', f: 300 }); tone(o, { t, f: 50, f2: 30, dur: 0.5, gain: 0.5 }); } }
    else { if (r < 0.5) { burst(o, { t, dur: 0.25, gain: 0.5, type: 'lowpass', f: 250 }); tone(o, { t, f: 45, f2: 30, dur: 0.4, gain: 0.4 }); } else { const s = ctx.createOscillator(); s.type = 'triangle'; s.frequency.setValueAtTime(120, t); s.frequency.linearRampToValueAtTime(85, t + 1.5); const g = ctx.createGain(); env(g, t, 0.3, 0.08, 1.4); s.connect(g); g.connect(o); s.start(t); s.stop(t + 1.9); } }
  }
  function crackle(x, y, z, big) { if (!ok()) return; const o = out([x, y, z], 0.1), t = now(); for (let i = 0; i < (big ? 6 : 2); i++) burst(o, { t: t + Math.random() * 0.12, dur: 0.012, gain: big ? 0.25 : 0.1, f: 4000 + Math.random() * 3000, q: 3 }); if (big) tone(o, { t, f: 120, dur: 0.15, gain: 0.08, type: 'sawtooth' }); }
  function steam(x, y, z, dur) { if (!ok()) return; const o = out([x, y, z], 0.4), t = now(); const s = src(noise, true), fl = ctx.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.value = 1400; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.25); g.gain.setValueAtTime(0.5, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.1); }
  function scare() {
    if (!ok()) return; const t = now(), o = out(null, 0.5);
    const ws = ctx.createWaveShaper(), curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 128 - 1; curve[i] = Math.tanh(v * 9); } ws.curve = curve;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.02); g.gain.setValueAtTime(0.9, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); ws.connect(g); g.connect(o);
    for (const f of [190, 203, 285, 302, 411]) { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 1.6, t); s.frequency.exponentialRampToValueAtTime(f * 0.5, t + 1.4); s.connect(ws); s.start(t); s.stop(t + 1.5); }
    const n = src(noise); const ng = ctx.createGain(); ng.gain.value = 0.6; n.connect(ng); ng.connect(ws); n.start(t); n.stop(t + 1.5);
    tone(o, { t, f: 70, f2: 25, dur: 1.2, gain: 0.8 });
    duckAll(0.1, 1.4);
  }
  function duckAll(level, seconds) { if (!ok()) return; const t = now(); duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t); duck.gain.linearRampToValueAtTime(level, t + 0.05); duck.gain.setValueAtTime(level, t + seconds); duck.gain.linearRampToValueAtTime(1, t + seconds + 1.5); }
  function sting() { if (!ok()) return; const o = out(null, 0.8), t = now(); tone(o, { t, f: 61.7, dur: 3.5, a: 1.2, gain: 0.25, type: 'sawtooth' }); tone(o, { t, f: 65.4, dur: 3.5, a: 1.2, gain: 0.2, type: 'sawtooth' }); burst(o, { t, dur: 3, a: 1, gain: 0.06, type: 'lowpass', f: 800 }); }

  // ---- every frame: loops follow the game ----
  const lastL = [0, 0, 0];
  function update(dt, s) {
    if (!ok()) return;
    const t = now(); lastL[0] = s.x; lastL[1] = 1.6; lastL[2] = s.z;
    const humLevel = s.playing ? clamp(s.light, 0, 1.3) * (kind === 'rooms' ? 1 : kind === 'carpark' ? 0.45 : 0.3) : 0;
    loops.hum.gain.setTargetAtTime(humLevel * 0.9, t, 0.12);
    loops.tone.gain.setTargetAtTime(s.playing ? (kind === 'carpark' ? 0.035 : 0.05) : 0.02, t, 0.5);
    loops.machine.gain.setTargetAtTime(s.playing && kind === 'pipes' ? 0.7 : 0, t, 0.5);
    loops.air.gain.setTargetAtTime(s.playing && kind !== 'rooms' ? (kind === 'carpark' ? 0.05 : 0.03) * (0.7 + 0.3 * Math.sin(t * 0.3)) : 0, t, 0.8);
    const ch = s.playing ? s.chase : 0;
    loops.chase.gain.setTargetAtTime(ch * 0.55, t, ch > 0.1 ? 0.3 : 1.2);
    loops.chaseF.frequency.setTargetAtTime(250 + ch * 1400, t, 0.4);
    loops.high.gain.setTargetAtTime(Math.max(ch, s.fear * 0.5) * 0.35, t, 0.6);
    // heartbeat when afraid
    if (s.playing && s.fear > 0.22 && t >= nextBeat) {
      const bpm = 62 + s.fear * 95, o = out(null, 0), g = 0.1 + s.fear * 0.35;
      tone(o, { t: Math.max(t, nextBeat), f: 58, f2: 38, dur: 0.12, gain: g }); tone(o, { t: Math.max(t, nextBeat) + 0.17, f: 52, f2: 36, dur: 0.12, gain: g * 0.7 });
      nextBeat = Math.max(t, nextBeat) + 60 / bpm;
    }
    // breathing when out of breath (or crouched and scared)
    if (s.playing && (s.breath > 0.05) && t >= nextBreath) {
      const o = out(null, 0.1), dur = 0.45 + (1 - s.breath) * 0.4, g = 0.03 + s.breath * 0.1;
      const n1 = src(noise), f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 1100; f1.Q.value = 0.9; const g1 = ctx.createGain(); g1.gain.setValueAtTime(0.0001, t); g1.gain.linearRampToValueAtTime(g, t + dur * 0.6); g1.gain.linearRampToValueAtTime(0.0001, t + dur); n1.connect(f1); f1.connect(g1); g1.connect(o); n1.start(t, Math.random()); n1.stop(t + dur + 0.05);
      const n2 = src(noise), f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 800; f2.Q.value = 0.8; const g2 = ctx.createGain(); const t2 = t + dur + 0.08; g2.gain.setValueAtTime(0.0001, t2); g2.gain.linearRampToValueAtTime(g * 1.2, t2 + dur * 0.3); g2.gain.linearRampToValueAtTime(0.0001, t2 + dur * 1.1); n2.connect(f2); f2.connect(g2); g2.connect(o); n2.start(t2, Math.random()); n2.stop(t2 + dur * 1.2);
      nextBreath = t + dur * 2.3 + 0.25 + (1 - s.breath) * 0.8;
    }
    // now and then, something far away
    nextAmb -= dt;
    if (s.playing && nextAmb <= 0) { distant(); nextAmb = 7 + Math.random() * 14; }
  }
  return { init, setRoom, setVolume, mute, listener, update, step, tenantStep, tenantClick, screech, pickup, fuseIn, powerUp, door, whisper, distant, crackle, steam, scare, sting, duckAll, get ctx() { return ctx; } };
})();
