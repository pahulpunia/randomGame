import sys, json, random
sys.path.insert(0,'.')
from dicts import level_set, clean
ansdict = sorted(w for w in clean(level_set(40)) if len(w)>=4 and 's' not in w)
common = level_set(20)
pangram_src = [w for w in ansdict if len(set(w))==7 and w in level_set(35)]
sets = {}
for w in pangram_src:
    k = ''.join(sorted(set(w)))
    sets.setdefault(k, []).append(w)
random.seed(4242)
keys = list(sets); random.shuffle(keys)
puzzles = []; used_letters = []
def score(w, letters):
    s = 1 if len(w)==4 else len(w)
    if set(w) >= set(letters): s += 7
    return s
for k in keys:
    if not any(p in common for p in sets[k]): continue  # at least one familiar pangram
    L = set(k)
    words = [w for w in ansdict if set(w) <= L]
    best = None
    for c in k:
        if c in 'xzqj': continue
        ws = [w for w in words if c in w]
        if 22 <= len(ws) <= 55:
            tot = sum(score(w,k) for w in ws)
            if best is None or abs(len(ws)-38) < abs(len(best[1])-38): best = (c, ws, tot)
    if not best: continue
    # avoid too-similar letter sets
    if any(len(L & u) >= 6 for u in used_letters): continue
    used_letters.append(L)
    c, ws, tot = best
    puzzles.append({'center': c, 'outer': ''.join(x for x in k if x != c), 'words': ws, 'pangrams': [w for w in ws if set(w)==L]})
    if len(puzzles) >= 40: break
for p in puzzles[:6]:
    print(p['center'], p['outer'], len(p['words']), p['pangrams'], ' '.join(p['words']))
print(len(puzzles))
json.dump(puzzles, open('/home/claude/data/bee.json','w'))
