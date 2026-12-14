import sys, json, random, itertools
sys.path.insert(0,'.')
from dicts import level_set, clean
valid_src = sorted(w for w in clean(level_set(40)) if len(w)>=3)
sol_src = [w for w in clean(level_set(20)) if 5<=len(w)<=10 and len(set(w))==len(w) or (5<=len(w)<=10 and all(w[i]!=w[i+1] for i in range(len(w)-1)))]
sol_src = [w for w in sol_src if all(w[i]!=w[i+1] for i in range(len(w)-1))]
random.seed(9090)
by_first = {}
for w in sol_src: by_first.setdefault(w[0], []).append(w)
def side_assign(letters, words):
    letters = sorted(letters)
    # adjacency pairs that must be on different sides
    bad = set()
    for w in words:
        for a,b in zip(w,w[1:]): bad.add((a,b)); bad.add((b,a))
    sides = [[],[],[],[]]
    order = sorted(letters, key=lambda x: -sum(1 for p in bad if p[0]==x))
    def bt(i):
        if i == len(order): return True
        x = order[i]
        tried_empty = False
        for s in sides:
            if len(s) >= 3: continue
            if not s:
                if tried_empty: continue
                tried_empty = True
            if any((x,y) in bad for y in s): continue
            s.append(x)
            if bt(i+1): return True
            s.pop()
        return False
    return [''.join(s) for s in sides] if bt(0) else None
puzzles = []; seen = set()
cands = sol_src[:]; random.shuffle(cands)
for w1 in cands:
    for w2 in by_first.get(w1[-1], []):
        L = set(w1) | set(w2)
        if len(L) != 12 or w2 == w1: continue
        if len(set(w1)) + len(set(w2)) - 1 > 13: continue
        key = ''.join(sorted(L))
        if key in seen: continue
        if any(c in L for c in 'qxz') and random.random() < .7: continue
        sides = side_assign(L, [w1, w2])
        if not sides: continue
        side_of = {c:i for i,s in enumerate(sides) for c in s}
        valid = [w for w in valid_src if set(w) <= L and all(side_of[a]!=side_of[b] for a,b in zip(w,w[1:]))]
        if len(valid) < 120: continue
        seen.add(key)
        random.shuffle(sides); sides = [''.join(random.sample(s,3)) for s in sides]
        puzzles.append({'sides': sides, 'solution': [w1, w2], 'words': valid})
        break
    if len(puzzles) >= 24: break
for p in puzzles[:8]: print(p['sides'], p['solution'], len(p['words']))
print(len(puzzles), sum(len(' '.join(p['words'])) for p in puzzles))
json.dump(puzzles, open('/home/claude/data/lbox.json','w'))
