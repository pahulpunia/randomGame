#!/usr/bin/env python3
"""Makes src/sfx/*.mp3 and src/sounds.js: engines, flybys, cannons, missiles, explosions, hits, the air base behind the menu.
Raw material: CC0 recordings from OpenGameArt (named in CREDITS.md), through the zuujis-cc0 mirrors on GitHub:
  git clone --filter=blob:none --no-checkout https://github.com/zuujis-cc0/opengameart-sound-effect-9 ...   (also -3, -8, -9, -10, -11, music-5)
  python3 Furball/tools/make-sounds.py --packs /folder/with/the/clones --jets /folder/with/the/recordings [name ...]
The jets are real: CC0 recordings from freesound.org, kept on GitHub by two other projects (JETS below says which file is which).
Wind, the coilgun and part of the afterburner's crackle are made from scratch. Loops are written with a bit of themselves in front and behind, so that they
join up whatever the mp3 decoder adds (audio.js loops the middle)."""
import json, os, subprocess, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '../src/sfx'); os.makedirs(out, exist_ok=True)
a = sys.argv[1:]; packs = a[a.index('--packs') + 1] if '--packs' in a else '/tmp/snd'; jets = a[a.index('--jets') + 1] if '--jets' in a else '/tmp/snd3'; only = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] not in ('--packs', '--jets'))]
SR = 44100; PAD = 0.12; rng = np.random.default_rng(7); TAU = 2 * np.pi; info = {}
def git(repo, path): return subprocess.run(['git', '-C', os.path.join(packs, 'opengameart-' + repo), 'show', 'HEAD:' + path], capture_output=True, check=True).stdout
def dec(raw, ch=1): x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], input=raw, capture_output=True, check=True).stdout, np.float32).astype(np.float64); return x if ch == 1 else x.reshape(-1, ch).T
def rec(repo, path, t0=0.0, dur=None, at=None):
    """a piece of a recording; at='hit': start a hair before its loudest moment after t0"""
    x = dec(git(repo, path)); s = int(t0 * SR); x = x[s:]
    if at == 'hit': w = 64; e = np.convolve(np.abs(x[:SR * 12]), np.ones(w) / w, 'same'); k = int(np.argmax(e)); j = np.where(e[:k + 1] < e[k] * 0.12)[0]; x = x[max(0, (j[-1] if len(j) else k) - 40):]
    return x[:int(dur * SR)] if dur else x
# https://raw.githubusercontent.com/heshamhabib/rapx/HEAD/artsrc/audio/aircraft/source/<fs...>.mp3 and
# https://raw.githubusercontent.com/DreamCloudWalker/DreamCloudWalker.github.io/HEAD/airCombat/public/audio/<name>.mp3 (saved as ac-<name>.mp3)
JETS = {'loop': 'fs269064-jet-loop', 'f22': 'fs187734-f22-idle', 'f18a': 'fs135495-f18-pass01', 'f18b': 'fs135496-f18-pass02', 'jet': 'fs189446-jet-flyby', 'f15': 'fs324370-f15-flyover', 'f16': 'fs343747-f16-flyby',
        'rumble': 'ac-rumble', 'cockpit': 'ac-cockpit', 'missile': 'ac-missile', 'beep': 'ac-beep', 'radio': 'ac-radio', 'xa': 'ac-explosion_a', 'xb': 'ac-explosion_b', 'xc': 'ac-explosion_c', 'xd': 'ac-explosion_d', 'xe': 'ac-explosion_e'}
def real(k, t0=0.0, dur=None): x = dec(open(os.path.join(jets, JETS[k] + '.mp3'), 'rb').read())[int(t0 * SR):]; return x[:int(dur * SR)] if dur else x
def sec(t): return int(round(t * SR))
def rms(x): return np.sqrt(np.mean(x * x)) + 1e-12
def nrm(x, r=1.0): return x / rms(x) * r
def pk(x, p=1.0): return x / (np.abs(x).max() + 1e-12) * p
def gain(f, lo, hi, s=0.35): f = np.maximum(f, 1); return 1 / (1 + (lo / f) ** (2 / s * 1.2)) / (1 + (f / hi) ** (2 / s * 1.2))
def eq(x, lo, hi, s=0.35):          # keep lo..hi Hz (goes round the ends: right for loops; one-shots get silence behind them first)
    n = len(x); return np.fft.irfft(np.fft.rfft(x) * gain(np.fft.rfftfreq(n, 1 / SR), lo, hi, s), n)
def cut(x, lo, hi, s=0.35): n = len(x); return eq(np.concatenate([x, np.zeros(n)]), lo, hi, s)[:n]
def hum(n, lo, hi, tilt=0.5, s=0.35):   # noise with no beginning and no end
    f = np.fft.rfftfreq(n, 1 / SR); X = gain(f, lo, hi, s) * np.maximum(f, 5) ** -tilt * np.exp(1j * rng.uniform(0, TAU, len(f))) * rng.rayleigh(1, len(f)); X[0] = 0; return nrm(np.fft.irfft(X, n))
def sway(n, lo, hi, depth):         # slow, never quite the same, and it closes on itself
    f = np.fft.rfftfreq(n, 1 / SR); X = np.where((f >= lo) & (f <= hi), 1, 0) * np.exp(1j * rng.uniform(0, TAU, len(f))); X[0] = 0; y = np.fft.irfft(X, n); return 1 + y / (np.abs(y).max() + 1e-9) * depth
def crackle(n, rate, fall, jag=0.6):   # what makes a jet on afterburner tear the air: many small sharp fronts, each jumping up and falling off
    y = np.zeros(n); k = rng.integers(0, n, int(rate * n / SR)); np.add.at(y, k, rng.lognormal(0, jag, len(k))); t = np.arange(sec(0.05)) / SR; ker = np.exp(-t / fall) - 0.32 * np.exp(-t / (fall * 4)); K = np.zeros(n); K[:len(ker)] = ker; y = np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(K), n); return nrm(y - y.mean())
def fade(x, i=0.0, o=0.0): x = x.copy(); a_, b_ = min(len(x), sec(i)), min(len(x), sec(o)); x[:a_] *= np.linspace(0, 1, a_) if a_ else 1; x[len(x) - b_:] *= np.linspace(1, 0, b_) ** 2 if b_ else 1; return x
def mix(n, *parts):                 # (sound, gain, start time)
    y = np.zeros(sec(n)); 
    for x, g, t in parts: s = sec(t); m = min(len(x), len(y) - s); y[s:s + m] += x[:m] * g
    return y
def sub(f0, f1, fall, dur): t = np.arange(sec(dur)) / SR; f = f1 + (f0 - f1) * np.exp(-t / (fall * 0.6)); return np.sin(np.cumsum(f) / SR * TAU) * np.exp(-t / fall)
def room(x, long, dark, wet):       # the sound rolling away over the land
    n = len(x) + sec(long); t = np.arange(sec(long)) / SR; h = rng.standard_normal(len(t)) * np.exp(-t / (long / 4.5)); h = cut(h, 40, dark); m = 2 ** int(np.ceil(np.log2(n + len(h)))); w = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:n]; y = np.zeros(n); y[:len(x)] = x; return y + w / (np.abs(w).max() + 1e-9) * np.abs(x).max() * wet
def fast(x, k): i = np.arange(0, len(x) - 1, k); return np.interp(i, np.arange(len(x)), x)
def flat(x, win=0.4, floor=0.2):     # the same loudness from start to end
    w = sec(win); e = np.sqrt(np.convolve(np.pad(x * x, (w, w), 'reflect'), np.hanning(w) / np.hanning(w).sum(), 'same')[w:-w]) + 1e-9; return x / np.maximum(e, e.max() * floor)
def level(x, bands=((40, 160), (160, 600), (600, 2400), (2400, 14000)), win=0.5):   # and the same colour: every band flattened by itself
    return sum(flat(cut(x, lo, hi, 0.2), win, 0.12) * rms(cut(x, lo, hi, 0.2)) for lo, hi in bands)
def ring(x, L, over=0.7):           # a loop of L seconds: its end is mixed into its start
    n, m = sec(L), sec(over); assert len(x) >= n + m, (len(x) / SR, L, over); y = x[:n].copy(); t = np.linspace(0, np.pi / 2, m); y[:m] = x[:m] * np.sin(t) + x[n:n + m] * np.cos(t); return y
def save(name, x, kb=64, loop=False, r=None, sr=SR, ch=1, more=None):
    x = np.atleast_2d(x)
    if loop: x = nrm(x, r or 0.13); L = x.shape[1]; p = sec(PAD); x = np.concatenate([x[:, L - p:], x, x[:, :p]], 1)
    else: x = pk(x, 0.94)
    top = np.abs(x).max(); x = x / max(1, top / 0.98); info[name] = {'loop': round((x.shape[1] - 2 * sec(PAD)) / SR, 5)} if loop else dict(more or {})
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-ar', str(sr), '-ac', str(ch), '-c:a', 'libmp3lame', '-b:a', f'{kb}k', os.path.join(out, name + '.mp3')], input=x.T.astype(np.float32).tobytes(), check=True); print(f'{name:9} {x.shape[1] / SR:5.2f} s  {os.path.getsize(os.path.join(out, name + ".mp3")) // 1024:4} KB  rms {rms(x):.3f}  peak {np.abs(x).max():.2f}', flush=True)
want = lambda *n: not only or any(k in only for k in n)
FIRE = 'the-free-firearm-sound-library/Prepared SFX Library/Prepared SFX Library/'

# ---- engines and air ----
if want('jet'):
    x = ring(level(real('loop', 9, 7.2)), 6); r = ring(level(real('rumble', 0.4, 7.2)), 6); save('jet', nrm(eq(x, 38, 9000)) + 0.35 * nrm(eq(r, 60, 5000)), 72, True)
if want('burner'):
    # what a jet leaves behind it just after it has gone over your head, held still, and torn a little more
    n = sec(5); x = ring(level(real('jet', 5.4, 6.0)), 5); y = ring(level(real('f18a', 24.2, 6.0)), 5); save('burner', np.tanh((nrm(eq(x, 34, 11000)) + 0.45 * nrm(eq(y, 180, 9000)) + 0.30 * crackle(n, 260, 0.0018, 0.8) + 0.12 * crackle(n, 1200, 0.0006, 0.7)) * 0.62), 80, True)
if want('whine'):
    x = ring(level(real('f22', 2, 6.2), ((500, 1500), (1500, 4000), (4000, 14000))), 5); save('whine', eq(x, 600, 13000), 64, True, 0.09)
if want('cabin'):
    x = ring(flat(real('cockpit', 0.5, 9.0), 0.8), 8); save('cabin', 0.35 * eq(x, 30, 95) + eq(x, 95, 9000), 56, True, 0.11)
# four real passes. peak: when it is loudest, so that the game can make that moment and the closest one meet
for name, k, t0, t1, lo in (('fly1', 'f18a', 21.6, 28.8, 120), ('fly2', 'f18b', 20.6, 28.8, 130), ('fly3', 'jet', 1.6, 9.4, 45), ('fly4', 'f16', 18.0, 26.0, 60)):
    if want(name): x = fade(cut(real(k, t0, t1 - t0), lo, 14000, 0.15), 0.7, 2.6); w = sec(0.12); e = np.convolve(x * x, np.ones(w) / w, 'same'); save(name, np.tanh(pk(x) * 1.5), 64, more={'peak': round(float(np.argmax(e)) / SR, 2)})
if want('wind'):
    n = sec(5); save('wind', hum(n, 160, 5200, 0.75) * sway(n, 0.4, 3, 0.25) * sway(n, 4, 11, 0.22) + 0.5 * hum(n, 550, 900, 0.2) * sway(n, 0.3, 2, 0.5), 64, True)

# ---- cannons: real rifle shots, one after another as fast as the gun fires, over a thump ----
def gunloop(shots, rate, dur, thump, body, jit, bright, drive):
    n = sec(dur); y = np.zeros(n * 2); k = int(round(rate * dur))
    for i in range(k * 2):
        s = shots[rng.integers(len(shots))] * rng.uniform(0.85, 1.1); t = int((i / rate + rng.normal(0, jit)) * SR) % (n * 2); m = np.arange(t, t + len(s)) % (n * 2); y[m] += s
    y = y[:n] + y[n:]; y = eq(y, 45, bright) + body * eq(y, 90, 420); t = np.arange(n) / SR; q = t * rate % 1 / rate; y = nrm(y) + thump[1] * np.sin(TAU * thump[0] * q) * np.exp(-q / thump[2]); return np.tanh(nrm(y) * drive)
def shotpiece(path, dur, k=1.0): x = fast(rec('sound-effect-11', FIRE + path, at='hit', dur=dur * k + 0.05), k)[:sec(dur)]; return pk(fade(x, 0, dur * 0.6))
if want('gun1', 'gun2', 'gunend'):
    A = [shotpiece(p, 0.075, k) for p, k in (('AK-47/C_31P.wav', 0.78), ('AK-47/C_27P.wav', 0.74), ('Marlin 336/I_17P.wav', 0.7), ('Mosin Nagant/M_21P.wav', 0.8))]; B = [shotpiece(p, 0.11, 0.72) for p in ('Mosin Nagant/M_21P.wav', 'Mossberg/N_26P.wav', 'Tikka/W_24P.wav')]
    n = sec(1); t = np.arange(n) / SR; tear = nrm(hum(n, 900, 7000, 0.6) * (0.25 + np.exp(-(t * 90 % 1) / 0.30))); save('gun1', np.tanh(nrm(gunloop(A, 90, 1.0, (92, 1.0, 0.007), 1.3, 0.00018, 9500, 0.8)) * 0.8 + 0.22 * tear), 88, True, 0.22); save('gun2', gunloop(B, 32, 1.0, (72, 1.3, 0.016), 1.0, 0.0006, 8000, 0.42), 80, True, 0.2)
    x = rec('sound-effect-11', FIRE + 'Tikka/W_24P.wav', at='hit', dur=1.3); x = cut(x, 60, 3200); x = fade(pk(x[sec(0.03):]), 0.004, 0.5); save('gunend', room(x, 1.1, 1500, 0.6)[:sec(1.7)], 56)
if want('coil'):
    def zap(): t = np.arange(sec(0.09)) / SR; f = 420 + 3100 * np.exp(-t / 0.009); return np.sin(np.cumsum(f) / SR * TAU) * np.exp(-t / 0.018) + 0.35 * np.sin(TAU * 1370 * t) * np.exp(-t / 0.03) + 0.6 * rng.standard_normal(len(t)) * np.exp(-t / 0.0025) + 0.9 * np.sin(TAU * 88 * t) * np.exp(-t / 0.02)
    save('coil', gunloop([zap() for _ in range(4)], 24, 1.0, (80, 0.7, 0.012), 0.4, 0.0003, 12000, 0.5), 72, True, 0.18)

# ---- missiles ----
def bands(n, *b):                   # noise in bands, each dying away at its own speed: something loud leaving
    t = np.arange(n) / SR; return sum(g * hum(n, lo, hi, 0.5) * np.minimum(1, t / up) * np.exp(-t / dn) for lo, hi, g, up, dn in b)
if want('launch'):
    m = pk(fast(rec('sound-effect-8', 'various-sound-effects/sounds_8/clang_metal.wav', at='hit', dur=0.5), 0.62)); x = pk(real('missile')); n = sec(1.2); c = crackle(n, 500, 0.0012, 0.8) * np.exp(-np.arange(n) / SR / 0.4)
    save('launch', fade(np.tanh(mix(3.2, (cut(m, 80, 2600), 0.35, 0), (x, 1.15, 0.03), (nrm(c, 0.10), 1, 0.05))), 0, 1.4), 72)
if want('pass'):
    n = sec(1.7); t = np.arange(n) / SR; k = 1.55 - 0.95 / (1 + np.exp(-(t - 0.55) / 0.07)); src = nrm(crackle(sec(3), 700, 0.0009)) + 0.6 * hum(sec(3), 700, 6000, 0.4); x = np.interp(np.cumsum(k) % (len(src) - 1), np.arange(len(src)), src); env = 1 / (1 + ((t - 0.55) / np.where(t < 0.55, 0.12, 0.26)) ** 2); save('pass', fade(x * env, 0.03, 0.4), 64)

# ---- things blowing up ----
if want('boom1', 'boom2', 'boom3', 'boomfar', 'hit1', 'splash', 'flare'):
    E = lambda i: pk(rec('sound-effect-9', f'explosions-4/{i}.ogg')); cf = pk(rec('sound-effect-9', 'cannon-fire/cannon_fire_0.ogg')); bl = [pk(rec('sound-effect', f'150-combat-sound-effects/150gameeffectsounds/03_explosions_destruction/BlastImpact_0{i}_s01.wav')) for i in (1, 2, 3)]; e8 = pk(rec('sound-effect-9', 'explosion-8/explosion_1.wav')); dull = pk(rec('sound-effect-6', 'various-sound-effects-0/dull_explosion.wav')); me = pk(rec('sound-effect-8', 'mechanical-explosion/mechanical_explosion.wav')); far = pk(rec('sound-effect-8', 'basic-sound-effects/explosion_distant_0.mp3')); T = lambda x: np.tanh(pk(x) * 1.9)
    xa, xb, xe = pk(real('xa', 0.8)), pk(real('xb')), pk(real('xe', 0.05)); save('boom1', fade(T(mix(3.0, (xe, 1.1, 0), (bl[0], 0.45, 0), (cf, 0.5, 0), (sub(82, 30, 0.42, 1.6), 0.8, 0))), 0, 1.3), 72)
    save('boom2', fade(T(mix(3.0, (xb, 1.2, 0), (bl[1], 0.5, 0), (dull, 0.45, 0), (sub(74, 34, 0.36, 1.4), 0.8, 0))), 0, 1.4), 72)
    save('boom3', fade(T(mix(3.0, (xa, 1.2, 0), (bl[2], 0.6, 0), (me, 0.4, 0), (sub(95, 36, 0.3, 1.2), 0.8, 0))), 0, 1.3), 72)
    x = mix(1.6, (cut(dull, 30, 380), 1, 0), (far, 1.2, 0), (sub(60, 30, 0.5, 1.4), 0.7, 0)); save('boomfar', fade(cut(room(pk(x), 2.2, 420, 0.8), 28, 520), 0.004, 1.4), 48, sr=22050)
    base = '27-metal-audio-samples-sfx/27-Metal-Audio-Samples-blacklodgegames.com_/27-Metal-Audio-Samples-blacklodgegames.com/'
    for i, (k, s) in enumerate([('02', 0.8), ('05', 0.95), ('09', 0.72)]):
        m = pk(fast(rec('sound-effect-9', base + f'dull_metal_collision_{k}_44k_32bit_stereo.wav', at='hit', dur=0.6), s)); save(f'hit{i + 1}', fade(np.tanh(mix(0.42, (cut(bl[i], 90, 7000), 0.8, 0), (cut(m, 160, 7000), 0.9, 0.002), (sub(120, 60, 0.05, 0.2), 0.7, 0)) * 1.7), 0, 0.2), 56)
    save('splash', fade(pk(rec('sound-effect-9', 'ocean-splash/cannon_miss_0.ogg', at='hit', dur=1.6)), 0, 0.6), 56)
    p = pk(rec('sound-effect-9', '25-cc0-bang-firework-sfx/25-CC0-bang-sfx/shot_01.ogg', at='hit', dur=0.3)); n = sec(0.6); t = np.arange(n) / SR; save('flare', fade(mix(0.6, (cut(p, 70, 3000), 0.9, 0), (hum(n, 1500, 7000, 0.3) * np.minimum(1, t / 0.02) * np.exp(-t / 0.16), 0.13, 0.015)), 0, 0.2), 48)

# ---- small things ----
if want('tick'):
    t = np.arange(sec(0.12)) / SR; save('tick', np.sin(TAU * 1870 * t) * np.exp(-t / 0.009) + 0.6 * np.sin(TAU * 2790 * t) * np.exp(-t / 0.006) + 0.35 * cut(rng.standard_normal(len(t)), 2500, 9000) * np.exp(-t / 0.002), 48)
if want('click'):
    x = rec('sound-effect-3', 'small-metal-clasp-open-close-switching/small_metal_clasp.mp3', at='hit', dur=0.16); save('click', fade(pk(x), 0, 0.1), 48)

# ---- the missile warning, and the air base behind the menu: turbines far off and voices on the radio ----
if want('rwr'): save('rwr', fade(pk(cut(real('beep'), 300, 9000)), 0.002, 0.012), 56)
if want('base'): x = ring(flat(real('f22', 1, 13.5), 1.2), 12, 1.2); save('base', eq(x, 60, 1500, 0.6) + 0.5 * hum(sec(12), 70, 420, 0.8) * sway(sec(12), 0.1, 0.6, 0.4), 40, True, 0.10, 22050)
if want('chat'): save('chat', fade(cut(real('radio'), 260, 3600), 0.8, 1.2), 40, sr=22050)

old = {}; f = os.path.join(here, '../src/sounds.js')
if only and os.path.exists(f): old = json.loads(open(f).read().split('SOUNDS = ')[1].rstrip().rstrip(';'))
old.update(info); old = {k: v for k, v in old.items() if os.path.exists(os.path.join(out, k + '.mp3'))}; open(f, 'w').write("/* Written by tools/make-sounds.py. loop: how long the part that repeats is, in seconds (it starts a little way in, see audio.js). */\n'use strict';\nconst SOUNDS = " + json.dumps(old, separators=(',', ':')) + ';\n')
