#!/usr/bin/env python3
"""Makes src/ground/*.webp: close-up photographs of grass, earth, rock, snow, walls and roofs for the ground battles.
Raw material: CC0 photo textures from polyhaven.com and ambientcg.com (which one is which: CREDITS.md), as <name>.jpg or .png in one folder:
  python3 Furball/tools/make-ground.py /folder/with/the/photos [name ...]
Ground pictures are kept as "how much brighter or darker than usual is it here", around a grey of 0.5 for every colour, so that the land's own
paint (land3d.js) decides what colour grass has and the photograph only adds the blades. Big light and dark patches are taken out, because they would
show as a pattern when the picture repeats."""
import os, sys
import numpy as np, cv2
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '../src/ground'); os.makedirs(out, exist_ok=True)
src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/photos'; only = sys.argv[2:]
def load(n):
    for e in ('.jpg', '.png'):
        if os.path.exists(os.path.join(src, n + e)): return cv2.imread(os.path.join(src, n + e), cv2.IMREAD_COLOR).astype(np.float32) / 255
    raise SystemExit('missing ' + n)
def wrap_blur(x, s): n = x.shape[0]; y = np.tile(x, (3, 3, 1)) if x.ndim == 3 else np.tile(x, (3, 3)); y = cv2.GaussianBlur(cv2.resize(y, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA), (0, 0), s / 4); y = cv2.resize(y, (n * 3, n * 3), interpolation=cv2.INTER_LINEAR); return y[n:2 * n, n:2 * n]
def save(n, x, q): cv2.imwrite(os.path.join(out, n + '.webp'), np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, os.path.getsize(os.path.join(out, n + '.webp')) // 1024, 'KB')
# ground: (photo, pixels, how much of the big patches to take out, how much of its own colours to keep, contrast, quality)
GROUND = {'grass': ('grass', 1024, 0.9, 0.75, 1.0, 72), 'meadow': ('sparse', 1024, 0.85, 0.8, 1.1, 72), 'forest': ('forest', 1024, 0.8, 0.9, 1.0, 70), 'mud': ('mud', 1024, 0.75, 0.12, 1.0, 70), 'gravel': ('gravel', 1024, 0.8, 0.9, 1.0, 70), 'rock': ('rocks', 1024, 0.7, 0.7, 1.0, 70), 'cliff': ('cliff', 1024, 0.7, 0.5, 1.1, 72), 'snow': ('snow', 1024, 0.6, 0.6, 1.3, 78), 'dry': ('dry', 1024, 0.85, 0.7, 1.0, 72), 'sand': ('dirt', 1024, 0.8, 0.6, 1.2, 74)}
for n, (f, S, flat, own, con, q) in GROUND.items():
    if only and n not in only: continue
    x = cv2.resize(load(f), (S, S), interpolation=cv2.INTER_AREA) ** 2.2; m = x.mean((0, 1)); y = x / m; low = wrap_blur(y, S / 14); y = y / (low * flat + (1 - flat)); g = y @ np.array([0.1, 0.65, 0.25], np.float32); y = y * own + g[..., None] * (1 - own); y = y / y.mean((0, 1)); y = np.maximum(y, 0.02) ** con; y /= y.mean((0, 1)); save(n, np.clip(y * 0.5, 0, 1) ** (1 / 2.2), q)
# walls and roofs keep their colours: (photo, pixels, quality)
WALLS = {'plaster': ('plaster', 512, 74), 'brick': ('brick', 512, 72), 'roof': ('roof', 512, 74), 'slate': ('slate', 512, 74), 'planks': ('planks', 512, 72), 'boards': ('boards', 512, 72), 'concrete': ('concrete', 512, 72), 'stone': ('rocks', 512, 72)}
for n, (f, S, q) in WALLS.items():
    if only and n not in only: continue
    x = cv2.resize(load(f), (S, S), interpolation=cv2.INTER_AREA); save(n, x, q)
