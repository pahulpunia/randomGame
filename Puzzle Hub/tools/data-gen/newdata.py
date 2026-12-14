import sys, json, random, collections
sys.path.insert(0, '.')
from dicts import level_set, clean
D40 = set(w for w in clean(level_set(40)) if 3 <= len(w) <= 15)
base50 = level_set(50)
def inflected(w):
    if w.endswith('s') and not w.endswith(('ss', 'us', 'is')) and (w[:-1] in base50 or (w.endswith('es') and w[:-2] in base50)): return True
    if w.endswith('ed') and (w[:-2] in base50 or w[:-1] in base50): return True
    return False
# ---------- Swapgrid: waffle-shaped grids of six 5-letter words ----------
W5 = sorted(w for w in clean(level_set(35)) if len(w) == 5 and not inflected(w) and w in D40)
idx = collections.defaultdict(set)
for w in W5:
    for i, ch in enumerate(w): idx[(i, ch)].add(w)
def cands(constraints):
    res = None
    for i, ch in constraints:
        s = idx[(i, ch)]
        res = s if res is None else res & s
        if not res: return set()
    return set(W5) if res is None else res
random.seed(2027)
waffles = []; seen = set()
order = W5[:]
tries = 0
while len(waffles) < 365 and tries < 200000:
    tries += 1
    r0 = random.choice(order)
    c0s = list(cands([(0, r0[0])]) - {r0}); random.shuffle(c0s)
    done = False
    for c0 in c0s[:12]:
        c2s = list(cands([(0, r0[2])]) - {r0, c0}); random.shuffle(c2s)
        for c2 in c2s[:12]:
            c4s = list(cands([(0, r0[4])]) - {r0, c0, c2}); random.shuffle(c4s)
            for c4 in c4s[:12]:
                r2s = list(cands([(0, c0[2]), (2, c2[2]), (4, c4[2])]) - {r0, c0, c2, c4})
                if not r2s: continue
                r4s = list(cands([(0, c0[4]), (2, c2[4]), (4, c4[4])]) - {r0, c0, c2, c4})
                if not r4s: continue
                r2 = random.choice(r2s); r4s = [w for w in r4s if w != r2]
                if not r4s: continue
                r4 = random.choice(r4s)
                key = frozenset([r0, r2, r4, c0, c2, c4])
                if key in seen: continue
                seen.add(key)
                grid = [r0, c0[1] + '#' + c2[1] + '#' + c4[1], r2, c0[3] + '#' + c2[3] + '#' + c4[3], r4]
                waffles.append(grid); done = True; break
            if done: break
        if done: break
print('waffles', len(waffles), 'tries', tries, waffles[:2])
# ---------- Rungs: word ladder pairs ----------
def neighbors(w, words):
    out = []
    for i in range(len(w)):
        for ch in 'abcdefghijklmnopqrstuvwxyz':
            if ch != w[i]:
                x = w[:i] + ch + w[i + 1:]
                if x in words: out.append(x)
    return out
common20 = level_set(20)
ladders = []
for L, want in [(4, 220), (5, 145)]:
    words = set(w for w in D40 if len(w) == L)
    ends = [w for w in words if w in common20 and not inflected(w)]
    random.shuffle(ends)
    for s in ends:
        dist = {s: 0}; q = collections.deque([s])
        while q:
            u = q.popleft()
            if dist[u] >= 6: continue
            for v in neighbors(u, words):
                if v not in dist: dist[v] = dist[u] + 1; q.append(v)
        targets = [w for w, d in dist.items() if d in (4, 5) and w in common20 and not inflected(w)]
        if not targets: continue
        t = random.choice(targets)
        ladders.append({'a': s, 'b': t, 'par': dist[t]})
        if sum(1 for x in ladders if len(x['a']) == L) >= want: break
random.shuffle(ladders)
print('ladders', len(ladders), collections.Counter(x['par'] for x in ladders), ladders[:4])
json.dump({'waffles': waffles, 'ladders': ladders}, open('/home/claude/data/newgames.json', 'w'))
