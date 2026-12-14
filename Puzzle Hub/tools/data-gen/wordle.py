import sys, json, random
sys.path.insert(0,'.')
from dicts import level_set, clean
big = clean({w for w in level_set(70) if len(w)==5})
base20 = level_set(20); base35 = level_set(35); base50 = level_set(50)
def is_inflected(w, d):
    if w.endswith('s') and not w.endswith(('ss','us','is')) and (w[:-1] in d or (w.endswith('es') and w[:-2] in d)): return True
    if w.endswith('ed') and (w[:-2] in d or w[:-1] in d or (len(w)>3 and w[-3]==w[-4] and w[:-3] in d)): return True
    if w.endswith('ied') and (w[:-3]+'y') in d: return True
    if w.endswith('er') and w[:-2] in d and len(w[:-2])>=3: return True
    if w.endswith('est') and w[:-3] in d: return True
    return False
ans = sorted(w for w in clean(level_set(35)) if len(w)==5 and not is_inflected(w, base50))
# keep familiar words: present at level 20, or a short list of fun level-35 words
ans20 = [w for w in ans if w in base20]
print(len(ans), len(ans20))
random.seed(20261208)
random.shuffle(ans20)
json.dump({'answers': ans20, 'guesses': sorted(big | set(ans20))}, open('/home/claude/data/wordle.json','w'))
print(ans20[:60])
