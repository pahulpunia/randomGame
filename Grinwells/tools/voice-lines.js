#!/usr/bin/env node
// Lists every line that gets a recorded voice and writes tools/voice/lines.json for the voice generator.
// Usage: node tools/voice-lines.js        -> writes the list, then prints the lines that have no recording yet
//
// Voiced: the phone calls in MSGS (the phone guy; style 'other' is Harold), Harold's night 6 calls (HCALLS, HMISS),
// SHOWTIME, and the tape logs in TAPES (Harold).
// Asides and toasts stay text only. Each line is keyed by a hash of its subtitle text (vid() in src/28_audio.js does
// the same at runtime), so an edited line simply has no recording until it's generated again; the game then shows the
// subtitle on its own, like before. 'say' is what the voice reads: sentence case, numbers spelled out, and a few
// hand-written replacements in SAY below.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'voice', 'lines.json');
const VOICE = path.join(ROOT, 'assets', 'voice');

// Must match vid() in src/28_audio.js.
function vid(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }

// Pulls `const NAME=<literal>;` out of a source file (the data tables are plain literals).
function literal(file, name) {
  const src = fs.readFileSync(path.join(ROOT, 'src', file), 'utf8');
  const at = src.indexOf('const ' + name + '=');
  if (at < 0) throw new Error(name + ' not found in ' + file);
  let i = src.indexOf('=', at) + 1, depth = 0, q = null;
  const start = i;
  if (src[i] === '"' || src[i] === "'") { let j = i + 1; while (src[j] !== src[i]) j += src[j] === '\\' ? 2 : 1; return vm.runInNewContext(src.slice(i, j + 1)); }
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') q = c;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (depth === 0) { i++; break; } }
  }
  return vm.runInNewContext('(' + src.slice(start, i) + ')');
}

// Whole-line replacements where the automatic version would read wrong (subtitle text -> spoken text).
const SAY = {
  "LISTEN TO ME. GET OUT OF THE BUILDING BEFORE HE-": { say: 'Listen to me. Get out of the building before he comes', cut: 'comes' },
  '...WHO LET YOU IN?': { say: 'Who... who let you in?' },
  // "wound" as in winding (Kokoro reads [word](/phonemes/) as a pronunciation)
  'MY MUSIC BOX IS ON YOUR DESK. KEEP IT WOUND. THE BAND BEHAVES AS LONG AS THE SONG PLAYS.':
    { say: 'My music box is on your desk. Keep it [wound](/wˈWnd/). The band behaves as long as the song plays.' },
};
// Words that keep a capital (everything else goes to sentence case so the voice doesn't spell out shouted words).
const PROPER = ["Grinwell's", 'Grinwell', 'Gus', 'Ophelia', 'Noodles', 'Dale', 'Harold', 'Monday', 'March', 'June', 'July', 'August',
  'September', 'November', 'May', 'I', "I'm", "I'll", "I've", "I'd"];
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 10: 'tenth' };
const two = n => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
const year = y => two(Math.floor(y / 100)) + ' ' + (y % 100 < 10 ? 'oh ' + ONES[y % 100] : two(y % 100));

// Abbreviations are parked as placeholders while the case changes, so their dots don't start new sentences.
const ABBR = { am: 'A.M.', ac: 'A.C.', mrgrin: 'Mister Grin' };
function spoken(text) {
  if (SAY[text]) return SAY[text].say;
  let s = text
    .replace(/\b(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER) (\d{1,2}), (\d{4})/g, (m, mo, d, y) => mo + ' ' + ORD[+d] + ', ' + year(+y))
    .replace(/\b(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER) (\d{4})/g, (m, mo, y) => mo + ', ' + year(+y))
    .replace(/\b(19\d\d)\b/g, (m, y) => year(+y))
    .replace(/'(\d\d)\b/g, (m, y) => two(+y))
    .replace(/\b(\d{1,2}) AM\b\.?/g, (m, h) => ONES[+h] + ' \u0001AM\u0001')
    .replace(/\bMR\. GRIN\b/g, '\u0001MRGRIN\u0001')
    .replace(/\bAC\b/g, '\u0001AC\u0001')
    .replace(/\bTAPE (\d)\./g, (m, n) => 'TAPE ' + ONES[+n] + '.')
    .replace(/\b(\d{1,2})\b/g, (m, n) => two(+n))
    .toLowerCase();
  s = s.replace(/(^|(?<!\.)[.?!]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  for (const w of PROPER) s = s.replace(new RegExp("(^|[^A-Za-z'])" + w.toLowerCase().replace(/[.']/g, c => '\\' + c) + "(?![A-Za-z'])", 'gi'), (m, a) => a + w);
  return s.replace(/\u0001(\w+)\u0001/g, (m, k) => ABBR[k]);
}

function collect() {
  const lines = [], seen = new Set();
  const add = (text, who, fx, speed) => {
    const id = vid(text);
    if (seen.has(id)) return;
    seen.add(id);
    const o = { id, who, fx, speed, text, say: spoken(text) };
    if (SAY[text] && SAY[text].cut) o.cut = SAY[text].cut;
    lines.push(o);
  };
  const MSGS = literal('13_game-data.js', 'MSGS');
  for (const n of Object.keys(MSGS)) for (const [k, text, opt] of MSGS[n]) {
    const style = opt && opt.style;
    if (style === 'aside') continue;
    if (style === 'other') add(text, 'harold', 'other', 0.88);
    else add(text, 'phone', 'phone', +n >= 6 ? 1.1 : 1.0);
  }
  for (const text of literal('13_game-data.js', 'HCALLS')) add(text, 'harold', 'other', 0.88);
  add(literal('13_game-data.js', 'HMISS'), 'harold', 'other', 0.88);
  add(literal('13_game-data.js', 'SHOWTIME'), 'harold', 'other', 0.8);
  for (const text of literal('13_game-data.js', 'GUSBOX')) add(text, 'gus', 'robot', 1.05);
  const TAPES = literal('11b_event-props.js', 'TAPES');
  TAPES.forEach((t, i) => t.lines.forEach(text => add(text, 'harold', i === TAPES.length - 1 ? 'tape8' : 'tape', 0.95)));
  return lines;
}
const recorded = () => fs.existsSync(path.join(VOICE, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(VOICE, 'manifest.json'), 'utf8')) : {};
// build.js uses this to warn about lines that have no recording
function missing() { const have = recorded(); return collect().filter(l => !have[l.id]); }
module.exports = { collect, missing, vid };

if (require.main === module) {
  const lines = collect();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, '[\n' + lines.map(l => JSON.stringify(l)).join(',\n') + '\n]\n');
  const gone = missing();
  console.log(`${lines.length} voiced lines (${lines.filter(l => l.who === 'phone').length} phone guy, ${lines.filter(l => l.who === 'harold').length} Harold) -> ${path.relative(ROOT, OUT)}`);
  console.log(gone.length ? `${gone.length} without a recording yet:\n` + gone.map(l => `  ${l.id}  ${l.who.padEnd(6)} ${l.say}`).join('\n') : 'every line has a recording');
}
