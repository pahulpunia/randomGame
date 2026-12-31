#!/usr/bin/env python3
"""Makes src/sfx/*.mp3 and src/sound-map.js out of free recordings (all CC0; who made them is in CREDITS.md).

    python3 -I tools/make-sounds.py <folder with the packs> [out folder]      needs ffmpeg, numpy and scipy

The folder holds the packs as they come (one folder each, named as on opengameart.org), plus Kenney's Impact Sounds and RPG
Audio and the VSCO-2-CE and VCSL instrument samples. Every line below is one clip of the game: which recordings it is
layered from, which part of them, and how they are tuned and filtered. Clips are packed into a few files with a tick at the
start; sound.js finds the tick, so it does not matter how much silence a browser's MP3 decoder adds."""
import json, os, subprocess, sys
import numpy as np
from scipy import signal

SR = 44100
SRC, OUT = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
KIND = {'.flac': 0, '.wav': 1, '.ogg': 2, '.mp3': 3}
files, used = {}, set()
for a, _, names in os.walk(SRC, followlinks=True):
    if '/.git' in a or '__MACOSX' in a: continue
    for f in names:
        b, e = os.path.splitext(f)
        if e.lower() in KIND: files.setdefault(b.replace('.mp3', '').rstrip('_'), []).append((KIND[e.lower()], os.path.join(a, f)))
cache = {}


def find(pack, name):
    hits = sorted(q for q in files.get(name, []) if '/' + pack + '/' in q[1])
    if not hits: raise SystemExit(f'no recording "{name}" in the pack "{pack}"')
    used.add(pack); return hits[0][1]


def load(p):
    if p not in cache: cache[p] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, dtype=np.float32).astype(np.float64)
    return cache[p]


db = lambda g: 10 ** (g / 20)
filt = lambda x, f, kind, n=2: signal.sosfilt(signal.butter(n, min(f, SR * 0.49), kind, fs=SR, output='sos'), x)


def loud(x, w=0.05):   # the loudest twentieth of a second, leaving out the deepest rumble (small speakers can't play it)
    y = filt(x, 90, 'high'); n = max(1, int(SR * w)); c = np.cumsum(np.concatenate([[0], y * y])); k = np.arange(0, max(1, len(y) - n), n // 4); return np.sqrt(np.max(c[np.minimum(k + n, len(y))] - c[k]) / n) + 1e-9


def L(pack, name, ss=0, t=None, g=0, r=1.0, hp=0, lp=0, fi=0.003, fo=0.03, at=0, rev=False):
    """one layer: seconds ss to ss + t of a recording, at g dB, played r times as fast, starting `at` seconds in"""
    x = load(find(pack, name)); x = x[int(ss * SR):int((ss + t) * SR) if t else None].copy()
    if rev: x = x[::-1].copy()
    if r != 1: x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), filt(x, SR * 0.46 / r, 'low', 4) if r > 1 else x)
    if hp: x = filt(x, hp, 'high')
    if lp: x = filt(x, lp, 'low')
    if fi == 0.003: x = x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * db(-24))) - 90):]   # a hit starts at its hit, so that layers land together
    a, b = min(len(x), int(fi * SR)), min(len(x), int(fo * SR)); x[:a] *= np.linspace(0, 1, a); x[len(x) - b:] *= np.linspace(1, 0, b) ** 1.5
    return np.concatenate([np.zeros(int(at * SR)), x / loud(x) * db(g)])


def limit(x, th=0.6): return np.where(np.abs(x) > th, np.sign(x) * (th + (0.92 - th) * np.tanh((np.abs(x) - th) / (0.92 - th))), x)


def clip(*layers, level=-14, fo=0):
    n = max(map(len, layers)); x = sum(np.pad(q, (0, n - len(q))) for q in layers); e = np.abs(x); on = np.nonzero(e > e.max() * db(-44))[0]; x = x[max(0, on[0] - 90):on[-1] + 200]
    if fo: b = min(len(x), int(fo * SR)); x[len(x) - b:] *= np.linspace(1, 0, b) ** 1.6
    return limit(x / loud(x) * db(level))


def loop(x, length, cross=1.0, level=-20):
    """a piece that runs on into its own beginning; a little of each end is repeated outside it"""
    n, c = int(length * SR), int(cross * SR)
    if len(x) < n + c: raise SystemExit(f'too short to loop: {len(x) / SR:.1f} s for {length} + {cross}')
    y = x[:n].copy(); k = np.linspace(0, np.pi / 2, c); y[:c] = x[n:n + c] * np.cos(k) + x[:c] * np.sin(k); y *= db(level) / np.sqrt(np.mean(filt(y, 90, 'high') ** 2)); y = limit(y); p = int(0.12 * SR); return np.concatenate([y[-p:], y, y[:p]])


def pitch(x, lo, hi):   # what note a recording really is (cycles a second)
    out = []
    for s in (0.35, 0.5, 0.65):
        q = x[int(len(x) * s):][:8192]; q = q - q.mean(); a = np.fft.irfft(np.abs(np.fft.rfft(q * np.hanning(len(q)), 32768)) ** 2)[:len(q)]; k0, k1 = int(SR / hi), int(SR / lo); k = k0 + int(np.argmax(a[k0:k1])); u, v, w = a[k - 1], a[k], a[k + 1]; out.append(SR / (k + (u - w) / (2 * (u - 2 * v + w))))
    return float(np.median(out))


I, R = 'kenney_impactsounds', 'kenney_rpgaudio'
MAN = 'voice-clip-pack-male-adventurer-rpg'
SNARL, CRACK, SPLAT, SWISH, MUD, CREA, WET, BONE = 'monster-snarls', '35-wooden-crackshitsdestructions', '8-wet-squish-slurp-impacts', 'swish-bamboo-stick-weapon-swhoshes', '25-cc0-mud-sfx', '80-cc0-creature-sfx', '40-cc0-water-splash-slime-sfx', 'deep-bone-crackbreak-sfx'

HITS = {   # tools, things, feet and water
    'chop': [clip(L(R, 'chop', r=r), L(I, f'impactWood_heavy_00{i}', g=-1, r=1.1), L(CRACK, f'crack0{i + 1}', t=0.22, g=-9, fo=0.15)) for i, r in enumerate((0.92, 1.0, 1.08, 0.86))],
    'timber': [clip(L('tree-chop-fall-thud', 'chop-tree-fall', ss=0.98, t=0.68, r=0.62, g=-2), L(CRACK, 'crack05', t=1.0, g=-4, r=0.8), L('tree-creaking', 'tree_creak', ss=2.7, t=0.9, g=-6, r=0.7), fo=0.2)],
    'thud': [clip(L(I, 'impactPlank_medium_001', r=0.62), L(I, 'impactSoft_heavy_000', g=2), L(CRACK, 'impactwood03', t=0.9, g=-8, fo=0.6), fo=0.3)],
    'mine': [clip(L(I, f'impactMining_00{i}', t=0.42, fo=0.3), L('stonecutter-sfx', 'stonecutter_0', ss=s, t=0.24, g=-5, r=1.12, hp=500, fo=0.15)) for i, s in enumerate((0.04, 0.46, 0.92, 0.04))],
    'rockfall': [clip(L('breaking-rock', 'rock_break_0'), L(I, 'impactMining_003', t=0.5, g=-2, r=0.8, fo=0.3), L('digging-underground', 'dig_underground_1', ss=0.3, t=0.9, g=-8, fo=0.7))],
    'metal': [clip(L('27-metal-audio-samples-sfx', f'dull_metal_collision_{n}_44k_32bit_stereo', t=0.8, fo=0.4), L(I, f'impactMetal_medium_00{i}', g=-4)) for i, n in enumerate(('08', '11', '12'))],
    'bash': [clip(L(I, f'impactPlank_medium_00{i}', r=0.78), L(I, f'impactWood_heavy_00{i}', g=0, r=0.8), L(CRACK, f'crack0{i + 6}', t=0.4, g=-8, fo=0.3), fo=0.15) for i in range(3)],
    'swing': [clip(L(SWISH, f'swosh-{n}', hp=120)) for n in ('05', '08', '12', '20')],
    'flesh': [clip(L(SPLAT, f'impactsplat{n}', t=0.5, fo=0.35), L(I, f'impactPunch_heavy_00{i}', t=0.3, g=0, fo=0.2)) for i, n in enumerate(('01', '03', '04', '07'))],
    'hurt': [clip(L(I, f'impactPunch_heavy_00{i}', r=0.86), L(I, f'impactSoft_heavy_00{i}', g=-1), L(R, f'cloth{i + 1}', t=0.4, g=-9)) for i in range(3)],
    'ouch': [clip(L(MAN, f'hurt{n}', hp=110)) for n in (3, 4, 6, 7, 8)],      # your voice: a small knock, a bad one, the last
    'pain': [clip(L(MAN, f'hurt{n}', hp=110)) for n in (0, 1, 2)],
    'dying': [clip(L(MAN, f'death{n}', hp=110)) for n in (0, 1)],
    'bag': [clip(L(R, f'clothBelt{n}', t=0.6), L(R, f'beltHandle{m}', t=0.35, at=0.05, g=-6)) for n, m in (('', 1), ('2', 2))],
    'draw': [clip(L(R, f'drawKnife{n}', r=0.8, lp=5200), L(R, f'handleSmallLeather{m}', t=0.35, g=-2)) for n, m in ((1, ''), (2, '2'), (3, ''))],
    'lid': [clip(L(R, 'doorOpen_2', r=1.25, t=0.7), L(R, 'creak1', r=1.2, t=0.4, g=-8)), clip(L(R, 'doorClose_4', r=1.1, t=0.6), L(I, 'impactPlank_medium_002', at=0.02, g=-9, r=1.2))],
    'rivet': [clip(*[L(I, f'impactMetal_medium_00{j}', at=0.17 * k, r=1.05 + 0.06 * k, g=-k, t=0.3, fo=0.2) for k, j in enumerate(q)], L(I, 'impactPlate_heavy_002', g=-5, r=1.1), L(R, 'metalLatch', at=0.52, g=-5)) for q in ((0, 1, 2), (3, 4, 0))],
    'clang': [clip(L(I, f'impactPlate_heavy_00{i}', r=0.86), L(I, f'impactMetal_heavy_00{i}', g=-4)) for i in range(4)],
    'rip': [clip(L(R, 'knifeSlice', g=-4), L(R, 'cloth1', at=0.03, r=0.8), L(R, 'cloth2', at=0.2, r=0.9)), clip(L(R, 'knifeSlice2', g=-4), L(R, 'cloth3', at=0.03, r=0.8), L(R, 'cloth4', at=0.2, r=0.9))],
    'pickup': [clip(L(R, 'handleSmallLeather'), L(R, 'cloth3', t=0.3, g=-6)), clip(L(R, 'handleSmallLeather2'), L(R, 'beltHandle1', g=-9, lp=5000)), clip(L(R, 'dropLeather', r=1.25), L(R, 'cloth4', t=0.3, g=-6))],
    'craft': [clip(L(I, f'impactWood_medium_00{i}', r=1.2), L(I, f'impactWood_medium_00{i + 1}', at=0.17, r=1.3, g=-1), L(R, 'metalLatch', at=0.36, g=-3), L(R, 'cloth2', at=0.02, t=0.4, g=-10)) for i in range(2)],
    'build': [clip(L(I, f'impactPlank_medium_00{i}'), L(I, f'impactPlank_medium_00{i + 1}', at=0.21, r=1.06, g=-1), L(I, f'impactMetal_light_00{i}', g=-13), L(I, f'impactMetal_light_00{i + 1}', at=0.21, g=-14)) for i in range(3)],
    'eat': [clip(L('7-eating-crunches', f'crunch.{n}', ss=s, t=t)) for n, s, t in ((2, 0.24, 0.8), (5, 0.12, 0.68), (6, 0.1, 0.62))],
    'drink': [clip(*[L('liquid-bottle-drink-set', f'swallow-0{n}', t=0.34, at=i * 0.34, g=-i, hp=140, r=r) for i, n in enumerate((1, 4, 1))]) for r in (1.0, 0.9)],
    'splash': [clip(L('ocean-splash', 'cannon_miss_0', t=1.3, fo=0.9, hp=70, g=-2), L(WET, 'splash_04', at=0.02)), clip(L('water-splash-and-sand-footsteps', 'splash2_0', ss=0.64, t=1.0, fo=0.5), L(WET, 'splash_01', g=-2), L('ocean-splash', 'cannon_miss_0', ss=0.1, t=0.9, g=-7, fo=0.7))],
    'swim': [clip(L('skippy-fish-water-sound-collection', 'swim', ss=s, t=0.7, hp=160, fo=0.3)) for s in (0.35, 1.1)] + [clip(L(WET, 'splash_12', r=0.8))],
    'sand': [clip(L('fantozzis-footsteps-grasssand-stone', f'Fantozzi-Sand{n}', hp=90)) for n in ('L1', 'R1', 'L2', 'R2', 'L3', 'R3')],
    'mud': [clip(L(MUD, f'mud_{n}', lp=6000)) for n in ('06', '08', '10', '13', '25')],
    'grass': [clip(L(I, f'footstep_grass_00{i}')) for i in range(5)],
    'plank': [clip(L(I, f'footstep_wood_00{i}', g=-3), L('different-steps-on-wood-stone-leaves-gravel-and-mud', f'wood0{w}', r=r)) for i, w, r in ((0, 1, 1), (1, 3, 1), (2, 2, 1.1), (3, 3, 0.9), (4, 1, 1.12))],
    'steel': [clip(L('fantozzis-footsteps-grasssand-stone', f'Fantozzi-Stone{n}', hp=90, g=-2), L(I, f'impactPlate_light_00{i}', g=-3, r=0.7, lp=3500)) for i, n in enumerate(('L1', 'R1', 'L2', 'R3'))],
    'thunk': [clip(L(I, f'impactSoft_medium_00{i}'), L(I, f'impactWood_light_00{i}', g=-3, r=0.8)) for i in range(3)],
    'cloth': [clip(L(R, f'cloth{i}', t=0.45, fo=0.2)) for i in (1, 2)],
    'stone': [clip(L('fantozzis-footsteps-grasssand-stone', f'Fantozzi-Stone{n}', hp=90)) for n in ('L1', 'R1', 'L2', 'R3')],
    'wade': [clip(L(WET, f'splash_{n}', r=0.92)) for n in ('09', '10', '15', '02')],
    'deny': [clip(L(I, 'impactWood_light_002', r=0.62, lp=1400), L(I, 'impactWood_light_003', r=0.55, lp=1400, at=0.1))],
    'bow': [clip(L(SWISH, 'swosh-09', g=-2), L(I, f'impactWood_light_00{i}', g=-3, r=1.3), L('27-metal-audio-samples-sfx', 'wobble_04_44k_32bit_stereo', t=0.2, g=-9, r=0.7, fo=0.15)) for i in range(2)],
    'ignite': [clip(L('catching-fire', 'flame_0', r=0.7), L('fire-crackling', 'fire-1', ss=0.3, t=0.9, at=0.25, g=-7, fo=0.5))],
    'douse': [clip(L('boiling-water-loops', 'cooking_without_cover_01_0', ss=2, t=1.9, r=1.15, hp=900, fo=1.6), L('rain-loopable', '2', ss=3, t=1.6, hp=1800, g=-3, fo=1.5), L(WET, 'slime_04', g=-7))],
    'creak': [clip(L(R, f'creak{i}', r=0.72)) for i in (1, 2, 3)] + [clip(L('creaky-door-hinge-spooky', 'creaky_door_hinge', ss=0.55, t=1.3, r=0.85, fo=0.3))],
    'gate': [clip(L('creaky-door-hinge-spooky', 'creaky_door_hinge', ss=0.55, t=1.0, r=0.55, fo=0.4), L('stone-door', 'stone_door', g=-5, r=0.8), L(I, 'impactPlate_heavy_001', at=1.5, g=0, r=0.8))],
    'crash': [clip(L(CRACK, f'impactwood0{a}', t=1.6, fo=0.9), L(CRACK, f'impactwood0{b}', t=1.5, at=0.14, g=-3, r=0.8, fo=0.9), L(I, 'impactPlank_medium_002', at=0.3, g=-6, r=0.7), L('muffled-distant-explosion', 'NenadSimic - Muffled Distant Explosion', t=1.2, g=-3, fo=0.9)) for a, b in ((1, 3), (2, 4))],
    'break': [clip(L(CRACK, f'crack0{a}', t=0.5, r=1.2, fo=0.35), L(BONE, f'Deep Break {b}', t=0.4, g=-4, fo=0.2)) for a, b in ((7, 9), (2, 10))],
    'page': [clip(L('10-book-page-flips', f'book_flip.{n}', t=0.8, fo=0.3)) for n in (4, 5, 8)],
    'glass': [clip(L('glass-break', 'glass_breaking'))],
    'click': [clip(L(R, 'metalClick', t=0.22))],
    'flare': [clip(L('catching-fire', 'flame_0', r=1.3), L('rain-loopable', '2', ss=6, t=1.7, hp=2600, g=-3, fo=1.5), L('fire-crackling', 'fire-1', ss=0.9, t=1.6, g=-9, hp=700, fo=0.8))],
    'boom': [clip(L('battle-at-sea', 'cannon_fire_1', t=1.9, fo=1.3), L('catching-fire', 'flame_0', g=-4, r=0.6), L('glass-break', 'glass_breaking', t=0.5, g=-12, fo=0.3))],
    'heart': [clip(L('heartbeat-single-sound', 'heartbeat', ss=0.06, t=0.9, lp=900))],
    'breath': [clip(L('breathing-tired', 'breathing tired', ss=a, t=b, hp=620, fi=0.05, fo=0.15)) for a, b in ((0, 1.5), (1.5, 1.6))],
    'gasp': [clip(L(CREA, 'breath', r=0.8, hp=200), L(WET, 'splash_11', g=-9))],
}

rub = lambda n, t, r, **k: L('Bass Drum 2', f'bassdrum_rub{n}', t=t, r=r, hp=45, **k)
sn = lambda f, a, b, **k: L(SNARL, f, ss=a, t=b - a, fo=0.12, fi=0.02, **k)
BEASTS = {   # voices, weather and everything big
    'growl': [clip(sn('monster-snarl-5', a, b, r=r)) for a, b, r in ((0.32, 1.58, 0.86), (4.02, 5.6, 0.92), (10.96, 12.34, 0.84), (13.06, 14.4, 0.95))],
    'snarl': [clip(sn('monster-snarl-attack', a, b, r=0.92)) for a, b in ((8.78, 9.8), (10.54, 11.78), (16.48, 17.64))],
    'rattle': [clip(sn('monster-snarls_0', a, b, r=0.8)) for a, b in ((0.16, 2.3), (9.72, 11.9))],
    'wader': [clip(rub(n, t, r, fo=0.8), L('undead-moans', f'undead-{u}', r=0.42, g=-9, lp=900, fi=0.3, fo=0.8)) for n, t, r, u in ((10, 3.4, 0.95, 1), (12, 2.4, 0.72, 2), (7, 2.6, 0.85, 4))],
    'drifter': [clip(L('Slow', a, ss=2.0, t=1.5, r=r, fi=0.5, fo=1.1), L('Slow', a, ss=5.0, t=1.6, r=r * 1.06, g=-3, fi=0.7, fo=1.2), L('undead-moans', u, r=0.55, g=-9, lp=1500, fi=0.5, fo=1.2)) for a, r, u in (('glass2_F#4_Slow_1_Main', 0.52, 'undead-2'), ('glass3_A#4_Slow_1_Main', 0.46, 'undead-3'))],
    'die': [clip(sn('monster-snarls-2_0', 4.52, 6.4, r=0.86), L('monster-or-beast-sounds', 'Dieing Beast', r=0.7, g=-6, fo=0.5)), clip(sn('monsters-snarls-3_0', 12.08, 13.9, r=0.8), L('monster-or-beast-sounds', 'Dieing Beast', r=0.6, g=-7, fo=0.6))],
    'squeal': [clip(L('small-pest-aliencreature', 'death1', t=0.9, r=1.15, fo=0.4)), clip(L('small-pest-aliencreature', 'death3', r=1.2))],
    'roar': [clip(L('cc0-deep-monster-roar', 'monster_roar', t=5.2, r=0.95, fo=1.6), L('monster-sfx', 'Monster SFX', r=0.72, g=-3, fo=1.0))],
    'chitter': [clip(L('tiny-vicious-creature', 'tiny-vicious-creature_0', ss=a, t=b - a, r=1.1)) for a, b in ((2.3, 3.2), (4.04, 4.62), (5.06, 5.88), (6.28, 6.9))],
    'spit': [clip(L(CREA, f'spit_0{i}', r=0.7), L(WET, f'slime_{s}', g=-3, r=0.8)) for i, s in ((1, '15'), (3, '16'))],
    'snap': [clip(L('5-break-crunch-impacts', f'impactcrunch0{n}', ss=s, t=0.42, g=-1, fo=0.2), L(I, f'impactWood_heavy_00{i}', r=0.7), L(BONE, f'Deep Break {b}', t=0.4, g=-3, fo=0.2)) for i, (n, s, b) in enumerate(((4, 0.12, 1), (3, 0.05, 6), (1, 0.4, 8)))],
    'stomp': [clip(L('Bass Drum 2', 'bassdrum_hit_ff', t=1.1, fo=0.9, r=0.8, g=2), L(I, f'impactSoft_heavy_00{i}', r=0.7), L(MUD, f'mud_{m}', g=-5, r=0.6)) for i, m in ((0, '18'), (1, '19'))],
    'horn': [clip(L('sus', 'Tuba3_sus_A#0_v2_rr1_Mid', t=2.7, r=0.98, fi=0.12, fo=0.7), L('sus', 'Tuba3_sus_D#1_v3_rr1_Mid', t=2.7, r=0.985, fi=0.10, fo=0.8, g=-4), L('foghorn-kinda-gross', 'foghorn_kinda_gross', r=0.86, g=-12, lp=900, fi=0.15, fo=0.8))],
    'bell': [clip(L('Tubular Bells 1', 'chimes_C3_f_rr1', t=3.8, r=0.74, fo=2.6), L(I, 'impactBell_heavy_001', g=-8, r=0.6))],
    'thunder': [clip(L('rain-long-thunder', 'rain-thunder', ss=20.95, t=6.4, hp=28, fi=0.02, fo=3.6))],
    'rumble': [clip(L('rain-long-thunder', 'rain-thunder', ss=23.6, t=6.0, hp=28, lp=420, fi=0.7, fo=3.2, r=0.9)), clip(L('rain-long-thunder', 'rain-thunder', ss=27, t=5.4, hp=28, lp=300, fi=0.9, fo=3.0, r=0.8))],
    'wave': [clip(L('beach-ocean-waves', f'wave_0{i}_cc0-18363__jasinski__alkaibeach', hp=60, fi=0.3, fo=0.7)) for i in (1, 2, 4)] + [clip(L('water-waves', f'wave_0{i}_cc0-11505__transitking__wavesound', hp=90, fi=0.2, fo=0.6)) for i in (2, 3)],
    'gull': [clip(L('solo-seagull-sound-effects', f'Seagull Ambient {i}', hp=1200, fi=0.02, fo=0.1)) for i in (4, 5, 6)] + [clip(L('solo-seagull-sound-effects', 'Seagull Big Ambient 2', ss=0.2, t=3.0, hp=1200, fi=0.05, fo=0.5))],
    # for the opening
    'ram': [clip(L('ship-rams-ship', 'ship_ram_ship_0', ss=0.5, t=6.2, fo=2.6), L('Bass Drum 2', 'bassdrum_hit_ff', t=1.5, r=0.7, fo=1.2, g=-1))],
    'knock': [clip(L('Bass Drum 2', 'bassdrum_hit_mf1', t=1.5, r=0.72, fo=1.3), L(I, 'impactPlank_medium_003', r=0.45, g=-3, lp=900), L(I, 'impactPlate_heavy_002', r=0.42, g=-8, lp=1200))],
    'groan': [clip(L('creaky-door-hinge-spooky', 'creaky_door_hinge', ss=0.55, t=1.5, r=0.30, lp=1800, fi=0.2, fo=1.0), rub(2, 4.2, 0.8, g=-3, fi=0.3, fo=1.4))],
    'moan': [clip(rub(12, 2.6, 0.42, fi=0.3, fo=1.6), rub(10, 3.4, 0.55, g=-3, fi=0.5, fo=1.8, at=0.8), L('undead-moans', 'undead-3', r=0.26, g=-10, lp=600, fi=0.8, fo=2.2))],
    'sting': [clip(L('horror-hit-soundpack-1', 'Bassy 5', t=4.4, fo=2.0)), clip(L('horror-hit-soundpack-1', 'Bassy 1', t=4.2, fo=1.8))],
    'drown': [clip(L('water-splash-and-sand-footsteps', 'drowning_0', ss=0.3, t=4.3, fo=0.5, r=0.9), L('bubble-sound-effects', 'bubbles-loop1-amp', g=-5, t=4.4))],
}

LOOPS = {   # [recording, seconds]: the world in the background
    'sea': [loop(L('sea-and-river-wave-sounds', 'VistulaShort_0', ss=150, t=24, hp=55, fo=0), 21, 2.5), 21],
    'wind': [loop(L('wind1', 'wind1', ss=6, t=17, fo=0), 14, 2), 14],
    'gale': [loop(L('storm-arwen-2022', 'storm_arwen_2022', ss=96, t=18.5, hp=45, fo=0), 16, 2) + loop(L('windy-ambient-noise', 'windy_ambiance_0', ss=40, t=18.5, hp=260, fo=0), 16, 2, level=-27), 16],
    'rain': [loop(L('rain-loopable', '1', ss=4, t=14, fo=0), 12, 1.5), 12],
    'roof': [loop(L('rain-on-window-loop', 'rain_on_window_loop', fo=0), 9.4, 1), 9.4],
    'fire': [loop(L('fireplace-sound-loop', 'fire', ss=2, t=13, hp=120, fo=0), 11, 1.5, level=-25) + loop(np.tile(L('fire-crackling', 'fire-1_0', hp=180, fi=0.05, fo=0.05), 4)[:13 * SR], 11, 1.5, level=-24), 11],
    'night': [loop(L('crickets-ambient-noise-loopable', 'crickets_1', hp=900, fo=0), 10.4, 0.8), 10.4],
    'under': [loop(L('underwater-or-space-engine-rumble', 'underwater_or_space_engine_0', ss=20, t=14, hp=35, lp=420, fo=0), 11, 2), 11],
    'drone': [loop(L('4-atmospheric-ghostly-loops', 'atmoseerie02', hp=50, fo=0), 17, 2.5), 17],
    'engine': [loop(L('steamboat-engine-sound', 'steamboat_engine', hp=40, lp=2600, fo=0), 6.3, 0.6), 6.3],
    'radio': [loop(L('radio-noise-1', 'radio_noise_loop', ss=10, t=5, fo=0), 4, 0.6), 4],
}

MUSIC, notes = {}, {}
for k, pack, names, lo, hi in (('low', 'susvib', ('susvib_C1_v1_1', 'susvib_G1_v1_1', 'susvib_D2_v1_1', 'susvib_A2_v1_1'), 50, 260), ('high', 'susVib', ('VlnEns_susVib_D3_v1', 'VlnEns_susVib_A3_v1', 'VlnEns_susVib_E4_v1', 'VlnEns_susVib_B4_v1'), 240, 1100), ('trem', 'trem', ('trem_E1_v1_1', 'trem_D2_v1_1'), 60, 180), ('glass', 'Slow', ('glass1_D#4_Slow_1_Main', 'glass2_F#4_Slow_1_Main', 'glass3_A#4_Slow_1_Main', 'glass4_D5_Slow_2_Main'), 250, 1300)):
    for i, n in enumerate(names): x = L(pack, n, ss=1.4, t=5.4, hp=40, fo=0); notes.setdefault(k, []).append(round(pitch(x, lo, hi), 2)); MUSIC.setdefault(k, []).append(loop(x, 3.7, 1.3, level=-18))
for n, lo, hi in (('D2', 60, 160), ('E3', 140, 360), ('A#3', 200, 500), ('E4', 280, 700), ('A#4', 400, 1000), ('D5', 500, 1300)): x = L('Sus', f'JHPiano_Sus_Close_{n}_vl2_rr1', t=3.6, fo=2.2); notes.setdefault('piano', []).append(round(pitch(x[SR // 5:], lo, hi), 2)); MUSIC.setdefault('piano', []).append(clip(x))


def pack(name, groups, rate, kbps):
    """puts clips one after the other and returns where each one starts and how long it lasts"""
    gap, tick = np.zeros(int(0.07 * SR)), np.zeros(int(0.25 * SR)); tick[int(0.1 * SR):int(0.1 * SR) + 9] = [0.2, 0.5, 0.8, 0.95, 0.95, 0.95, 0.8, 0.5, 0.2]; out, at, where = [tick], len(tick), {}
    for k, clips in groups.items():
        for x in clips: where.setdefault(k, []).append([round(at / SR, 4), round(len(x) / SR, 4)]); out += [x, gap]; at += len(x) + len(gap)
    x = np.concatenate(out + [np.zeros(SR // 10)]).astype(np.float32); f = os.path.join(OUT, 'sfx', name + '.mp3'); os.makedirs(os.path.dirname(f), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-ar', str(rate), '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', f], input=x.tobytes(), check=True)
    print(f'{name}: {sum(map(len, groups.values()))} clips, {len(x) / SR:.0f} s, {os.path.getsize(f) // 1024} KB'); return where


where = {'hits': pack('hits', HITS, 32000, 64), 'beasts': pack('beasts', BEASTS, 32000, 64)}
lp = pack('loops', {k: [v[0]] for k, v in LOOPS.items()}, 32000, 56); mu = pack('music', MUSIC, 32000, 56); p = 0.12
js = lambda o: json.dumps(o, separators=(',', ':'))
with open(os.path.join(OUT, 'sound-map.js'), 'w', encoding='utf-8') as f:
    f.write('/* Where each sound sits in sfx/*.mp3, in seconds. Written by tools/make-sounds.py: change the recipe there, not this file. */\n\'use strict\';\n')
    f.write('const CLIPS = {   // name: [file, [start, length], ...]\n' + ''.join(f'  {k}: {js([n] + v)},\n' for n, w in where.items() for k, v in w.items()) + '};\n')
    f.write('const LOOPS = {   // name: [start, length], both ends run into each other\n' + ''.join(f'  {k}: {js([round(v[0][0] + p, 4), LOOPS[k][1]])},\n' for k, v in lp.items()) + '};\n')
    f.write('const TONES = {   // instrument: [cycles a second, start, length], ...\n' + ''.join(f'  {k}: {js([[notes[k][i], round(a + (0 if k == "piano" else p), 4), 3.7 if k != "piano" else n] for i, (a, n) in enumerate(v)])},\n' for k, v in mu.items()) + '};\n')
print('packs used:', ', '.join(sorted(used)))
