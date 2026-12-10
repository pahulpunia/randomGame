#!/usr/bin/env node
// Turns generated voice WAVs into the game's voice clips (assets/voice/*.mp3 + manifest.json). Needs ffmpeg.
// Usage: node tools/voice-pack.js <folder of WAVs>
//
// The WAVs come from Kokoro (any front end), one per line in tools/voice/lines.json, named <id>_<voice>.wav with the
// voice from tools/voice/voices.json. Each one is trimmed, run through the filter for its kind of line, levelled and
// saved as a small 16 kHz MP3 (phone and tape audio has nothing above 8 kHz anyway):
//   phone  the phone guy on the office phone: band-limited, compressed, a little line hiss
//   other  Harold on the phone: the same, pitched down, dirtier and noisier
//   tape   Harold's cassette logs: warm and muffled, wow and flutter, tape hiss
//   tape8  the last tape: the cassette sound with Harold's voice from the phone
//   robot  Gus's broken voice box: warbling, bit-crushed, out of a tiny speaker
// Lines that aren't in lines.json any more are removed; lines without a WAV keep whatever clip they had.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'voice');

const TRIM = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04,areverse,' +
  'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.12,areverse';
// The clipping comes before the band filters so the distortion doesn't put back the treble they take out.
const COMP = 'acompressor=threshold=0.08:ratio=5:attack=4:release=90:makeup=2';
const BAND = 'highpass=f=300,highpass=f=300,lowpass=f=3400,lowpass=f=3400,equalizer=f=1800:t=q:w=1.4:g=5';
const TAPE = 'highpass=f=90,equalizer=f=250:t=q:w=1:g=3,vibrato=f=0.7:d=0.18,vibrato=f=6.5:d=0.02,' +
  'acompressor=threshold=0.1:ratio=3:attack=10:release=150:makeup=1.5,asoftclip=type=tanh:threshold=0.8,lowpass=f=5000,lowpass=f=5000';
const DOWN = 'asetrate=21840,aresample=24000'; // 9% lower and slower
const LINE = 'highpass=f=300,lowpass=f=3400', HISS = 'highpass=f=1500,lowpass=f=6000';
// [voice chain, noise source, loudness]
const FX = {
  phone: [`${COMP},asoftclip=type=atan:threshold=0.75,${BAND}`, `anoisesrc=color=pink:amplitude=0.004:r=24000:seed=7,${LINE}`, -17],
  other: [`${DOWN},${COMP},acrusher=bits=9:mode=log:aa=1:mix=0.35,asoftclip=type=atan:threshold=0.45,${BAND}`, `anoisesrc=color=pink:amplitude=0.009:r=24000:seed=7,${LINE}`, -17],
  tape: [TAPE, `anoisesrc=color=white:amplitude=0.005:r=24000:seed=7,${HISS}`, -18],
  tape8: [`${DOWN},${TAPE}`, `anoisesrc=color=white:amplitude=0.008:r=24000:seed=7,${HISS}`, -18],
  robot: ['vibrato=f=6:d=0.35,tremolo=f=11:d=0.25,acrusher=bits=5:mode=log:aa=0.3:mix=0.5,asoftclip=type=atan:threshold=0.4,' +
    'highpass=f=400,highpass=f=400,lowpass=f=3200,equalizer=f=1200:t=q:w=1:g=6', 'anoisesrc=color=brown:amplitude=0.012:r=24000:seed=7,highpass=f=400,lowpass=f=3000', -16],
};

// One WAV -> one clip; returns its length in seconds.
function render(wav, fx, mp3) {
  const [chain, noise, lufs] = FX[fx];
  // loudnorm works at 192 kHz internally, so resample after it
  const graph = `[0:a]${TRIM},${chain}[v];${noise}[n];[v][n]amix=inputs=2:duration=first:normalize=0,` +
    `loudnorm=I=${lufs}:TP=-1.5:LRA=7,aresample=16000[o]`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-filter_complex', graph, '-map', '[o]', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '24k', mp3]);
  return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).toString().trim();
}
module.exports = { render };
if (require.main === module) main();

function main() {
const lines = JSON.parse(fs.readFileSync(path.join(__dirname, 'voice', 'lines.json'), 'utf8'));
const voices = JSON.parse(fs.readFileSync(path.join(__dirname, 'voice', 'voices.json'), 'utf8'));
const src = process.argv[2];
if (!src) { console.error('usage: node tools/voice-pack.js <folder of WAVs>'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const manPath = path.join(OUT, 'manifest.json');
const man = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};
const keep = new Set(lines.map(l => l.id));
for (const id of Object.keys(man)) if (!keep.has(id)) { delete man[id]; fs.rmSync(path.join(OUT, id + '.mp3'), { force: true }); console.log('removed', id); }

let made = 0;
for (const l of lines) {
  const wav = path.join(src, `${l.id}_${voices[l.who]}.wav`);
  if (!fs.existsSync(wav)) continue;
  const d = render(wav, l.fx, path.join(OUT, l.id + '.mp3'));
  man[l.id] = { d: Math.round(d * 100) / 100, w: l.who, f: l.fx };
  made++;
}
const sorted = {};
for (const l of lines) if (man[l.id]) sorted[l.id] = man[l.id];
fs.writeFileSync(manPath, JSON.stringify(sorted, null, 1) + '\n');
const kb = Object.keys(sorted).reduce((s, id) => s + fs.statSync(path.join(OUT, id + '.mp3')).size, 0) / 1024;
console.log(`${made} clips made; ${Object.keys(sorted).length} of ${lines.length} lines voiced, ${kb.toFixed(0)} KB, ` +
  `${Object.values(sorted).reduce((s, m) => s + m.d, 0).toFixed(0)} s of speech`);
}
