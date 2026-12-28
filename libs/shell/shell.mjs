#!/usr/bin/env node
// The game shell every built game page gets (README.md): a loading screen in the game's colours with a back arrow to
// the home screen (shown from the first bytes, gone once the page has loaded) and a "Leave site?" check so Ctrl+W
// doesn't close a game by accident. Builds add it: libs/tools/build.mjs (import addShell), Grinwells/build.js and
// Puzzle Hub/build.py (run this file). By hand, on a built page:   node libs/shell/shell.mjs "Game Name"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const START = '<!-- game-shell', END = '<!-- /game-shell -->';
const MARK = /<script>GameShell\.at\(\d+\)<\/script>/g;

const hex = c => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || ''); if (!m) return null; let h = m[1]; if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const css = rgb => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Where the top-level <script> tags start (outside other scripts), so progress marks can go in front of them.
function scriptStarts(html, from) {
  const at = [], re = /<script\b/gi;
  re.lastIndex = from;
  for (let m; (m = re.exec(html));) { at.push(m.index); const e = html.indexOf('</script', m.index); if (e < 0) break; re.lastIndex = e + 8; }
  return at;
}

export function addShell(html, gameDir) {
  html = strip(html);
  const body = /<body[^>]*>/i.exec(html);
  if (!body) return html;                                     // not a page we can add to
  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(path.join(gameDir, 'game.json'), 'utf8')); } catch (e) {}
  const title = meta.title || path.basename(gameDir);
  const bg = hex(meta.color) || [32, 34, 40];
  const ink = hex(meta.ink) || (lum(bg) > 0.55 ? [20, 20, 24] : [248, 248, 250]);
  const deep = css(bg.map(v => v * 0.42)), mid = css(bg.map(v => v * 0.8)), inkc = css(ink);
  const arrow = fs.readFileSync(path.join(HERE, '..', 'icons', 'outline', 'arrow-left.svg'), 'utf8').replace(/\s*xmlns="[^"]*"/, '').replace(/width="24" height="24"/, 'width="22" height="22" aria-hidden="true"');
  // the settings every game shares (libs/settings): RGSettings is there from the first script on
  const settingsJs = fs.readFileSync(path.join(HERE, '..', 'settings', 'settings.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
  // and the account (libs/account): RGAccount for cloud saves; signed-in players show friends which game they're in
  const accountJs = ['config.js', 'account.js'].map((f) => fs.readFileSync(path.join(HERE, '..', 'account', f), 'utf8')).join('\n').replace(/<\/script/gi, '<\\/script');
  const insertAt = body.index + body[0].length;
  // progress marks in front of every later top-level script: what share of the page has arrived by then
  const marks = scriptStarts(html, insertAt);
  const total = Buffer.byteLength(html), byteAt = i => Buffer.byteLength(html.slice(0, i));
  const fr = marks.map(i => +(byteAt(i) / total).toFixed(4));
  let out = html.slice(0, insertAt), last = insertAt;
  marks.forEach((i, k) => { out += html.slice(last, i) + `<script>GameShell.at(${k})</script>`; last = i; });
  out += html.slice(last);
  const block = `
${START} (libs/shell, added by the build: a loading screen with a back arrow, the Ctrl+W check, RGSettings from libs/settings and RGAccount from libs/account) -->
<style>
#gs-load{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 90% at 50% 38%,${mid},${deep});color:${inkc};font:600 15px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;animation:gs-in .25s .15s both;transition:opacity .3s}
#gs-load.gs-out{opacity:0;pointer-events:none}
@keyframes gs-in{from{opacity:0}}
#gs-back{position:absolute;top:max(14px,env(safe-area-inset-top));left:max(14px,env(safe-area-inset-left));width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:inherit;background:${inkc}1f;text-decoration:none;transition:background .15s}
#gs-back:hover,#gs-back:focus-visible{background:${inkc}38;outline:none}
#gs-load .gs-mid{width:min(340px,76vw);text-align:center}
#gs-load .gs-name{font-weight:800;font-size:clamp(24px,6vw,40px);letter-spacing:-.01em;margin-bottom:22px;text-wrap:balance}
#gs-load .gs-bar{height:6px;border-radius:3px;background:${inkc}26;overflow:hidden}
#gs-load .gs-bar i{display:block;height:100%;width:100%;background:${inkc};border-radius:3px;transform-origin:left;transform:scaleX(0)}
#gs-load .gs-pct{margin-top:10px;font-size:13px;opacity:.7;font-variant-numeric:tabular-nums}
</style>
<div id="gs-load" role="progressbar" aria-label="Loading ${esc(title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
<a id="gs-back" href="../" title="All games" aria-label="Back to all games">${arrow}</a>
<div class="gs-mid"><div class="gs-name">${esc(title)}</div><div class="gs-bar"><i></i></div><div class="gs-pct">Loading</div></div>
</div>
<script>
${settingsJs}</script>
<script>
${accountJs}
// signed in on this device: friends can see which game this is (libs/account presence), a moment after it loads
(function () { try {
  var A = window.RGAccount; if (!A || !A.configured() || !A.cached()) return;
  var parts = location.pathname.split('/').filter(Boolean), f = parts[parts.length - 1] || '';
  if (/\.html?$/i.test(f)) f = parts[parts.length - 2] || '';
  var go = function () { A.presence.start(decodeURIComponent(f)); };
  if (document.readyState === 'complete') setTimeout(go, 1500); else addEventListener('load', function () { setTimeout(go, 1500); });
} catch (e) {} })();
</script>
<script>
// GameShell: the bar follows the page as it streams in (marks before each script), estimating inside long stretches;
// it goes away on window load (or later: const done = GameShell.hold(); ... done()). GameShell.guard(false) turns
// off the "Leave site?" check that stops Ctrl+W from closing the game once you've played (any link click skips it).
window.GameShell=(function(){var M=${JSON.stringify(fr)},N=${total},el=document.getElementById('gs-load'),bar=el.querySelector('i'),pct=el.querySelector('.gs-pct');
var c=navigator.connection,rate=((c&&c.downlink)||4)*250,k=-1,f0=0,t0=performance.now(),shown=0,end=0,holds=0,loaded=0,gone=0,armed=0,leaving=0,guard=1;
function cap(){return k+1<M.length?M[k+1]:0.97}
function draw(){if(gone)return;var est=end?1:Math.min(cap()-0.004,f0+rate*(performance.now()-t0)/N);shown=Math.max(shown,shown+(est-shown)*0.2);
 bar.style.transform='scaleX('+shown.toFixed(4)+')';var p=Math.round(shown*100);pct.textContent='Loading '+p+'%';el.setAttribute('aria-valuenow',p);requestAnimationFrame(draw)}
function finish(){if(gone||holds)return;end=1;el.style.pointerEvents='none';setTimeout(function(){el.classList.add('gs-out');setTimeout(function(){gone=1;el.remove()},320)},120)}
requestAnimationFrame(draw);
addEventListener('load',function(){loaded=1;finish()});
['keydown','pointerdown'].forEach(function(e){addEventListener(e,function(){if(gone)armed=1},true)});
addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a){leaving=1;setTimeout(function(){leaving=0},1500)}},true);
addEventListener('beforeunload',function(e){if(armed&&guard&&!leaving){e.preventDefault();e.returnValue=''}});
return{at:function(i){var t=performance.now(),f=M[i],b=(f-f0)*N,dt=t-t0;if(k>=0&&b>200000&&dt>40)rate=rate*0.4+b/dt*0.6;k=i;f0=f;t0=t},
 hold:function(){holds++;var once=0;return function(){if(once)return;once=1;holds--;if(loaded)finish()}},
 guard:function(on){guard=on?1:0}}})();
</script>
${END}`;
  return out.slice(0, insertAt) + block + out.slice(insertAt);
}

// Take the shell (and its marks) out again, so adding it twice changes nothing.
export function strip(html) {
  const a = html.indexOf(START), b = html.indexOf(END);
  if (a >= 0 && b > a) html = html.slice(0, a).replace(/\n$/, '') + html.slice(b + END.length);
  return html.replace(MARK, '');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const game = process.argv[2];
  if (!game) { console.error('Usage: node libs/shell/shell.mjs "Game Name" [page.html]   (default: Game Name/index.html)'); process.exit(2); }
  const dir = path.resolve(HERE, '..', '..', game), file = process.argv[3] ? path.resolve(process.argv[3]) : path.join(dir, 'index.html');
  const html = fs.readFileSync(file, 'utf8'), next = addShell(html, dir);
  if (next !== html) fs.writeFileSync(file, next);
  console.log(`${path.relative(process.cwd(), file)}: loading screen ${next.includes(START) ? 'in place' : 'not added (no <body>)'}`);
}
