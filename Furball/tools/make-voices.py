#!/usr/bin/env python3
"""Speaks the radio script (tools/lines.json) and writes src/voice/<who>-<what>-<n>.mp3 and src/lines.js (the captions).
Lines whose name starts with g_ are only heard in ground battles: they go into src/ground/voice, which is fetched then.
Needs: pip install kokoro-onnx soundfile; ffmpeg; and Kokoro's two files (Apache 2.0) from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 in the folder given with --model.
  python3 Furball/tools/make-voices.py --model /path [who ...] [--ground]     only these speakers; no names: everybody; --ground: only the g_ lines;
  --only key,key: just these lines"""
import json, os, subprocess, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '../src/voice'); os.makedirs(out, exist_ok=True)
a = sys.argv[1:]; model = a[a.index('--model') + 1] if '--model' in a else '/tmp/tts'; ground = '--ground' in a; only = a[a.index('--only') + 1].split(',') if '--only' in a else None; os.makedirs(os.path.join(here, '../src/ground/voice'), exist_ok=True); who = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] != '--model')]
J = json.load(open(os.path.join(here, 'lines.json'))); SR = 24000
with open(os.path.join(here, '../src/lines.js'), 'w') as f:
    f.write("/* Written by tools/make-voices.py from tools/lines.json: what everybody says on the radio. */\n'use strict';\nconst LINES = " + json.dumps(J['lines'], ensure_ascii=False, separators=(',', ':')) + ';\n')
if '--text' in a: sys.exit()
from kokoro_onnx import Kokoro
K = Kokoro(os.path.join(model, 'kokoro-v1.0.int8.onnx'), os.path.join(model, 'voices-v1.0.bin'))
def band(x, lo, hi, soft=0.25):
    n = len(x); X = np.fft.rfft(x, 2 * n); f = np.fft.rfftfreq(2 * n, 1 / SR); g = 1 / (1 + np.exp(-(np.log2(np.maximum(f, 1) / lo)) / soft * 2)) * 1 / (1 + np.exp(np.log2(np.maximum(f, 1) / hi) / soft * 2)); return np.fft.irfft(X * g)[:n]
def pitch(x, k): i = np.arange(0, len(x) - 1, k); return np.interp(i, np.arange(len(x)), x)
def trim(x): e = np.abs(x) > 0.012 * np.abs(x).max(); i = np.where(e)[0]; return x[max(0, i[0] - 240): i[-1] + 900]
def comp(x):   # even out loud and quiet words
    w = int(SR * 0.02); e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')) + 1e-4; g = (e / np.sqrt(np.mean(x * x))) ** -0.45; g = np.convolve(g, np.ones(w) / w, 'same'); return x * np.clip(g, 0.3, 2.6)
rng = np.random.default_rng(3)
for name, L in J['lines'].items():
    if who and name not in who: continue
    V = J['voices'][name]; k = V.get('pitch', 1.0)
    for key, T in L.items():
        if ground and not key.startswith('g_') or only and key not in only: continue
        for i, text in enumerate(T):
            vs = V['v'] if isinstance(V['v'], list) else [V['v']]; parts = [trim(pitch(K.create(text, voice=v, speed=V['speed'] / k, lang=V['lang'])[0].astype(np.float64), k * (1 - 0.05 * j))) for j, v in enumerate(vs)]
            n = max(len(p) + j * 700 for j, p in enumerate(parts)); x = np.zeros(n)
            for j, p in enumerate(parts): x[j * 700: j * 700 + len(p)] += p
            x = comp(x / np.abs(x).max())
            if V.get('clean'): x = band(x, 260, 6500); x = np.tanh(x * 2.2)
            elif V.get('cab'):   # over the intercom, in a loud tank
                x = np.tanh(band(x, 330, 4600) / np.abs(x).max() * 2.6); h = band(rng.standard_normal(len(x) + 900), 500, 4500); x = np.concatenate([np.zeros(300), x, np.zeros(600)]) + h / np.abs(h).max() * 0.018
            else:
                # through a radio: narrow, a little overdriven, some hiss, and the click when the button is let go
                x = band(x, 420, 3300); x = np.tanh(x / np.abs(x).max() * 3.0); h = band(rng.standard_normal(len(x) + 2600), 700, 3800); h /= np.abs(h).max(); y = np.concatenate([np.zeros(700), x, np.zeros(1900)]); y = band(y, 380, 3600); y /= np.abs(y).max(); env = np.full(len(y), 0.035); env[-1700:-500] = np.linspace(0.34, 0.10, 1200); env[-500:] = np.linspace(0.10, 0, 500); env[:200] = np.linspace(0.2, 0.035, 200); x = y * 0.9 + h[:len(y)] * env
            x = x / np.abs(x).max() * 0.92; f = os.path.join(here, '../src/ground/voice', f'{name}-{key[2:]}-{i}.mp3') if key.startswith('g_') else os.path.join(out, f'{name}-{key}-{i}.mp3'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '16000' if not V.get('clean') and not V.get('cab') else '22050', '-c:a', 'libmp3lame', '-b:a', '24k' if not V.get('clean') else '32k', f], input=x.astype(np.float32).tobytes(), check=True); print(f'{name}-{key}-{i} {len(x) / SR:.2f}s', flush=True)
