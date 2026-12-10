#!/usr/bin/env node
// Turns the original CC0 recordings into the small mono MP3s in assets/sfx/ (needs ffmpeg).
// Usage: node tools/make-sfx.js <folder with the downloaded originals>
// The originals come from OpenGameArt (via the zuujis-cc0 GitHub mirror) and Kenney; see CREDITS in README.md.
// Loops are written with a little extra audio on each side (a periodic extension) and their loop points
// are stored in assets/sfx/manifest.json, so they loop seamlessly whatever the MP3 decoder does with padding.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const SRC = process.argv[2];
if (!SRC) { console.error('usage: node tools/make-sfx.js <source folder>'); process.exit(1); }
const OUT = path.join(__dirname, '..', 'assets', 'sfx');
fs.mkdirSync(OUT, { recursive: true });

const OGA8 = 'opengameart-sound-effect-8', OGA9 = 'opengameart-sound-effect-9', OGA3 = 'opengameart-sound-effect-3', OGA4 = 'opengameart-sound-effect-4', OGA1 = 'opengameart-sound-effect';
const KEN = 'impact/addons/kenney impact sounds';
const METAL27 = OGA9 + '/27-metal-audio-samples-sfx/27-Metal-Audio-Samples-blacklodgegames.com_/27-Metal-Audio-Samples-blacklodgegames.com/';
const STEPS = OGA8 + '/metal-footsteps-on-concrete/metal_steps_48k24b/';
const HITS = OGA3 + '/horror-hit-soundpack-1/horror_hit_soundpack_1/Horror Hit Soundpack 1/Sound/Pitches/';

// name, file, start s, duration s (0 = to the end), options
// opts: sr (sample rate), kbps, peak (dBFS) or rms (dBFS) target, fi/fo (fade in/out s), loop (crossfade s)
const SFX = [
  // Gus: metal feet, heavy metal thuds, servos, a motor whine, a broken voice box, growls
  ...['01', '02', '04', '05', '15', '23'].map((n, i) => ['gstep_' + (i + 1), STEPS + 'metal_steps_' + n + '.wav', 0, 0, { fo: 0.03 }]),
  ...['000', '002', '004'].map((n, i) => ['gthud_' + (i + 1), KEN + '/impact_metal_heavy_' + n + '.ogg', 0, 0.16, { fo: 0.07 }]),
  ['servo_1', OGA9 + '/mechanical-sounds/mechanical1.wav', 0, 0, {}],
  ['servo_2', OGA9 + '/mechanical-sounds/mechanical2.wav', 0, 0, {}],
  ['squeak_1', OGA9 + '/mechanical-sounds/squeakyclick1.wav', 0, 0, {}],
  ['clunk_1', OGA9 + '/mechanical-sounds/lightclunk1.wav', 0, 0, {}],
  ['clank_1', OGA9 + '/mechanical-sounds/clank1.wav', 0, 0, {}],
  ['motor', OGA3 + '/motor-sound-effect/motor_looping_0.mp3', 0.05, 0.85, { loop: 0.12, rms: -20 }],
  ['growl_1', OGA9 + '/16-monster-growls/monster_-_starninjas/monster.3.ogg', 0, 0, { fo: 0.1 }],
  ['growl_2', OGA9 + '/16-monster-growls/monster_-_starninjas/monster.5.ogg', 0, 0, { fo: 0.1 }],
  ['growl_3', OGA9 + '/16-monster-growls/monster_-_starninjas/monster.8.ogg', 0, 0, { fo: 0.15 }],
  ['voice_1', OGA4 + '/robot-voice/robot_voice_2.mp3', 0, 0, { sr: 22050, kbps: 32, fo: 0.2 }],
  ['voice_2', OGA4 + '/robot-voice/robot_voice_4.mp3', 0, 0, { sr: 22050, kbps: 32, fo: 0.2 }],
  // the office doors
  ['door_slam', OGA9 + '/iron-door/iron_door_0.ogg', 0, 0, { fo: 0.1 }],
  ['door_move', OGA3 + '/old-elevator-door/old_elevator_door.mp3', 0.6, 1.2, { fi: 0.05, fo: 0.3 }],
  ...['001', '003', '004'].map((n, i) => ['bang_' + (i + 1), KEN + '/impact_plate_heavy_' + n + '.ogg', 0, 0, { fo: 0.08 }]),
  ...['07', '12', '13'].map((n, i) => ['clang_' + (i + 1), METAL27 + 'dull_metal_collision_' + n + '_44k_32bit_stereo.wav', 0, 0, { fo: 0.15 }]),
  ['wobble_1', METAL27 + 'wobble_08_44k_32bit_stereo.wav', 0, 0, { fo: 0.2 }],
  ['jam', METAL27 + 'metal_grit_01_44k_32bit_stereo.wav', 0, 0, { fo: 0.15 }],
  // scares
  ['jumpscare', OGA3 + '/jumpscare-sound/jumpscare.wav', 0, 2.6, { fo: 0.8 }],
  ['sting_1', HITS + 'Very Bassy/Very Bassy 3.wav', 0, 3.2, { fo: 1.2, sr: 22050, kbps: 40 }],
  ['sting_2', HITS + 'Very Bassy/Very Bassy 2.wav', 0, 3.2, { fo: 1.2, sr: 22050, kbps: 40 }],
  ['laugh_1', OGA9 + '/evil-laugh-2/evil_laugh_02_0.ogg', 0, 0, { sr: 22050, kbps: 32, fo: 0.3 }],
  ['laugh_2', OGA8 + '/ghostly-cackle-laugh-1/ghostly_cackle_laugh_1.ogg', 0.55, 3.3, { sr: 22050, kbps: 32, fo: 0.6 }],
  ['ghost_hi', OGA9 + '/scary-high-pitched-ghost/scaryhighpitchedghost_0.ogg', 5, 5, { sr: 22050, kbps: 32, fi: 0.8, fo: 1.5 }],
  ['ghost_hum', OGA8 + '/ghostly-humming/ghostly_humming.ogg', 10, 9, { sr: 22050, kbps: 32, fi: 1, fo: 2 }],
  ['creak', OGA3 + '/creaky-door-hinge-spooky/creaky_door_hinge.wav', 0, 0, { sr: 22050, kbps: 32, fo: 0.4 }],
  ['thunder', OGA9 + '/rain-long-thunder/rain-thunder.ogg', 20.8, 9, { sr: 22050, kbps: 32, fi: 0.2, fo: 3 }],
  // ambience loops
  ['amb_rain', OGA8 + '/rain-on-window-loop/rain_on_window_loop.wav', 0, 10.8, { sr: 22050, kbps: 32, loop: 1.2, rms: -20 }],
  ['amb_vent', OGA9 + '/airvent-loop/airvent-large-loop.wav', 0, 7.4, { sr: 22050, kbps: 32, loop: 1.0, rms: -20 }],
  ['amb_drone', OGA4 + '/droning-sound-effects/drone60.wav', 3, 14, { sr: 22050, kbps: 32, loop: 2.5, rms: -18 }],
  ['amb_horror', OGA8 + '/ambient-horror/ambient_horror_0.ogg', 1, 16, { sr: 22050, kbps: 32, loop: 3, rms: -18 }],
  ['static', OGA1 + '/frequency-static-sound-effects/static1.wav', 5, 2.5, { sr: 22050, kbps: 32, loop: 0.3, rms: -16 }],
  ['buzz', OGA9 + '/electric-buzz/buzz_0.ogg', 0.08, 0.9, { loop: 0.15, rms: -20 }],
  ['gen', OGA4 + '/generator-loop/loop_generator_1.mp3', 0.1, 5.2, { sr: 22050, kbps: 40, loop: 0.6, rms: -16 }],
  // odds and ends
  ['powerdown', OGA8 + '/electricity-game-sound-pack/powerdown.wav', 0, 0, { fo: 0.3 }],
  ['phone', OGA9 + '/crank-movie-telephone-ringtone/crank_ringtone.mp3', 0, 5.6, { sr: 22050, kbps: 40, fo: 0.4 }],
  ['tape', OGA8 + '/tape-recorder-opening-and-closing-sound-effects/tape_recorder_closing.wav', 0, 0, {}],
  ['flash_on', OGA3 + '/light-switch-turn-on-and-off-sfx-0/lightswitch_1/light_switch_turn_on.mp3', 0, 0, {}],
  ['flash_off', OGA3 + '/light-switch-turn-on-and-off-sfx-0/lightswitch_1/light_switch_turn_off.mp3', 0, 0, {}],
  ['tick', OGA9 + '/clock-wind-sounds/tickloop-amp.wav', 0, 0, {}],
  ['wind', OGA9 + '/clock-wind-sounds/multiwind1.wav', 0, 0, { fo: 0.1 }],
  // the player's own footsteps (Kenney)
  ...['000', '001', '002', '003'].map((n, i) => ['step_c' + (i + 1), KEN + '/footstep_concrete_' + n + '.ogg', 0, 0, { fo: 0.05, peak: -4 }]),
  ...['000', '001', '002'].map((n, i) => ['step_k' + (i + 1), KEN + '/footstep_carpet_' + n + '.ogg', 0, 0, { fo: 0.05, peak: -4 }]),
];

function decode(file, start, dur, sr) {
  const args = ['-v', 'error'];
  if (start) args.push('-ss', String(start));
  if (dur) args.push('-t', String(dur));
  args.push('-i', file, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-');
  const r = spawnSync('ffmpeg', args, { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg failed on ' + file + ': ' + r.stderr);
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
function wav16(x, sr) {
  const buf = Buffer.alloc(44 + x.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + x.length * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  return buf;
}
const manifest = {};
let total = 0;
for (const [name, rel, start, dur, o] of SFX) {
  const sr = o.sr || 32000, kbps = o.kbps || 48;
  let x = decode(path.join(SRC, rel), start, dur, sr);
  // trim leading silence on one-shots (keeps the attack right on time)
  if (!o.loop) { let i = 0; const thr = 0.004; while (i < x.length && Math.abs(x[i]) < thr) i++; x = x.subarray(Math.max(0, i - Math.round(sr * 0.002))); }
  let loop = null;
  if (o.loop) {
    // crossfade the end into the start, then add a periodic extension of E seconds on both sides
    const X = Math.round(o.loop * sr), L = x.length - X, body = new Float32Array(L);
    for (let i = 0; i < L; i++) body[i] = x[i];
    for (let i = 0; i < X; i++) { const t = i / X; body[i] = x[i] * Math.sqrt(t) + x[L + i] * Math.sqrt(1 - t); }
    const E = Math.round(0.25 * sr), y = new Float32Array(L + 2 * E);
    for (let i = 0; i < y.length; i++) y[i] = body[((i - E) % L + L) % L];
    x = y; loop = [E / sr, (E + L) / sr];
  } else {
    const fi = Math.round((o.fi || 0.003) * sr), fo = Math.round((o.fo || 0.02) * sr);
    for (let i = 0; i < Math.min(fi, x.length); i++) x[i] *= i / fi;
    for (let i = 0; i < Math.min(fo, x.length); i++) x[x.length - 1 - i] *= i / fo;
  }
  let pk = 0, ss = 0; for (const v of x) { pk = Math.max(pk, Math.abs(v)); ss += v * v; }
  const rms = Math.sqrt(ss / x.length);
  let g = o.rms !== undefined ? Math.pow(10, o.rms / 20) / (rms || 1) : Math.pow(10, (o.peak !== undefined ? o.peak : -1) / 20) / (pk || 1);
  if (pk * g > 0.97) g = 0.97 / pk;
  for (let i = 0; i < x.length; i++) x[i] *= g;
  const tmp = path.join(OUT, '.tmp.wav'), mp3 = path.join(OUT, name + '.mp3');
  fs.writeFileSync(tmp, wav16(x, sr));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', kbps + 'k', '-ac', '1', mp3]);
  if (r.status !== 0) throw new Error('encode failed for ' + name + ': ' + r.stderr);
  fs.unlinkSync(tmp);
  const size = fs.statSync(mp3).size; total += size;
  manifest[name] = loop ? { loop: loop.map(v => +v.toFixed(5)) } : {};
  console.log(name.padEnd(12), (x.length / sr).toFixed(2) + 's', (size / 1024).toFixed(1) + 'KB');
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('total', (total / 1024).toFixed(0) + 'KB in', SFX.length, 'files');
