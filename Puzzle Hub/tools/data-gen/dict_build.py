import sys, json, random, re
sys.path.insert(0,'.')
from dicts import level_set, clean
from pack import pack
D40 = sorted(w for w in clean(level_set(40)) if 3 <= len(w) <= 15)
packed = pack(D40)
print('dict words', len(D40), 'packed KB', len(packed)//1024)
json.dump({'dict': packed}, open('/home/claude/data/dict.json','w'))
# ---------- Honeycomb: a year of puzzles ----------
common20 = level_set(20); common35 = level_set(35)
bee_words = [w for w in D40 if len(w) >= 4 and 's' not in w]
sets = {}
for w in bee_words:
    if len(set(w)) == 7 and w in common35:
        k = ''.join(sorted(set(w)))
        sets.setdefault(k, []).append(w)
random.seed(777)
keys = [k for k in sets if any(p in common20 for p in sets[k])]
random.shuffle(keys)
def score(w, L): return (1 if len(w)==4 else len(w)) + (7 if set(w) >= set(L) else 0)
bee = []
for k in keys:
    L = set(k)
    words = [w for w in bee_words if set(w) <= L]
    best = None
    for c in k:
        if c in 'xzqj': continue
        ws = [w for w in words if c in w]
        if 20 <= len(ws) <= 60:
            if best is None or abs(len(ws)-38) < abs(len(best[1])-38): best = (c, ws)
    if not best: continue
    c, ws = best
    bee.append({'center': c, 'outer': ''.join(x for x in k if x != c), 'n': len(ws)})
    if len(bee) >= 365: break
print('honeycomb puzzles', len(bee), 'avg words', sum(b['n'] for b in bee)/len(bee))
json.dump(bee, open('/home/claude/data/bee365.json','w'))
