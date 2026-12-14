import sys, json, random
sys.path.insert(0,'.')
from dicts import level_set, clean
D40 = [w for w in clean(level_set(40)) if 3 <= len(w) <= 15]
sol_src = [w for w in clean(level_set(20)) if 5 <= len(w) <= 10 and all(w[i] != w[i+1] for i in range(len(w)-1))]
random.seed(31337)
by_first = {}
for w in sol_src: by_first.setdefault(w[0], []).append(w)
def side_assign(letters, words):
    bad = set()
    for w in words:
        for a, b in zip(w, w[1:]): bad.add((a, b)); bad.add((b, a))
    sides = [[], [], [], []]
    order = sorted(letters, key=lambda x: -sum(1 for p in bad if p[0] == x))
    def bt(i):
        if i == len(order): return True
        x = order[i]; tried_empty = False
        for s in sides:
            if len(s) >= 3: continue
            if not s:
                if tried_empty: continue
                tried_empty = True
            if any((x, y) in bad for y in s): continue
            s.append(x)
            if bt(i + 1): return True
            s.pop()
        return False
    return [''.join(s) for s in sides] if bt(0) else None
# pre-index dictionary by letter set bitmask for speed
def mask(w):
    m = 0
    for ch in w: m |= 1 << (ord(ch) - 97)
    return m
DM = [(w, mask(w)) for w in D40]
out = []; seen = set()
cands = sol_src[:]; random.shuffle(cands)
for w1 in cands:
    opts = by_first.get(w1[-1], [])[:]
    random.shuffle(opts)
    for w2 in opts:
        L = set(w1) | set(w2)
        if len(L) != 12 or w2 == w1: continue
        key = ''.join(sorted(L))
        if key in seen: continue
        if any(c in L for c in 'qxz') and random.random() < .7: continue
        sides = side_assign(L, [w1, w2])
        if not sides: continue
        side_of = {c: i for i, s in enumerate(sides) for c in s}
        Lm = mask(''.join(L))
        n = 0
        for w, m in DM:
            if m & ~Lm: continue
            if all(side_of[a] != side_of[b] for a, b in zip(w, w[1:])): n += 1
        if n < 150: continue
        seen.add(key)
        random.shuffle(sides); sides = [''.join(random.sample(s, 3)) for s in sides]
        out.append({'sides': sides, 'solution': [w1, w2], 'n': n})
        break
    if len(out) >= 365: break
print(len(out), 'puzzles; valid words min/avg', min(p['n'] for p in out), sum(p['n'] for p in out)//len(out))
json.dump(out, open('/home/claude/data/lbox365.json', 'w'))
