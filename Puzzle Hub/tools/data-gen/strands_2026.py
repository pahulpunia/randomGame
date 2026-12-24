# Word Weave boards for strands_themes2026.py: picks words that fill exactly 48 cells, lays them out with
# strands_gen.py's generator, keeps the board with the fewest look-alike paths. Writes /home/claude/wwgen/new_strands.json.
import sys, os, json, time, random
sys.path.insert(0, '/home/claude/randomgame/Puzzle Hub/tools/data-gen')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strands_themes2026 import THEMES
src = open('/home/claude/randomgame/Puzzle Hub/tools/data-gen/strands_gen.py').read()
_g = src[:src.index('content=json.load')].replace('for attempt in range(4000):', 'for attempt in range(250):')
_g = _g.replace("        remaining=list(words)\n", "        remaining=list(words); dl=time.time()+1.5\n")
_g = _g.replace("        def fill():\n            if not remaining: return True\n", "        def fill():\n            if not remaining: return True\n            if time.time()>dl: return False\n")
assert 'dl=time.time()+1.5' in _g and 'if time.time()>dl' in _g
ns = {}; exec(_g, ns)
R, C = 8, 6
NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]

def paths(grid, word, limit=3):
    out = []
    def dfs(r, c, k, seen):
        if len(out) >= limit: return
        if grid[r][c] != word[k]: return
        seen.append(r * C + c)
        if k == len(word) - 1: out.append(list(seen))
        else:
            for dr, dc in NB:
                rr, cc = r + dr, c + dc
                if 0 <= rr < R and 0 <= cc < C and rr * C + cc not in seen: dfs(rr, cc, k + 1, seen)
        seen.pop()
    for r in range(R):
        for c in range(C): dfs(r, c, 0, [])
    return out

def pick(span, pool):
    need = 48 - len(span)
    best = None
    def dfs(i, chosen, left):
        nonlocal best
        if left == 0:
            if 4 <= len(chosen) <= 8:
                score = sum(pool.index(w) for w in chosen) + 3 * abs(len(chosen) - 6)
                if best is None or score < best[0]: best = (score, list(chosen))
            return
        if i == len(pool) or left < 0 or len(chosen) >= 8: return
        w = pool[i]
        if len(w) <= left: chosen.append(w); dfs(i + 1, chosen, left - len(w)); chosen.pop()
        dfs(i + 1, chosen, left)
    dfs(0, [], need)
    return best and best[1]

old = json.load(open('/home/claude/randomgame/Puzzle Hub/data/strands.json'))
seen_spans = {p['span'] for p in old}
import os
out = json.load(open('/home/claude/wwgen/new_strands.json')) if os.path.exists('/home/claude/wwgen/new_strands.json') else []
done = {p['span'] for p in out}
for k, (clue, span, pool) in enumerate(THEMES):
    if span in done: continue
    assert span not in seen_spans, span
    words = pick(span, pool)
    if not words: print('NO SUBSET', span, file=sys.stderr); continue
    ok = None; best = None; t0 = time.time(); attempt = 0
    print('theme', span, words, flush=True)
    while time.time() - t0 < 120 and (best is None or (best[0] > 2 and attempt < 6)):
        attempt += 1
        res = ns['generate'](span, words, 7000 + k * 100 + attempt)
        if not res: continue
        grid, place = res
        extra = sum(len(paths(grid, w)) - 1 for w in place)
        if best is None or extra < best[0]: best = (extra, grid, place)
    if not best: print('NO BOARD', span, file=sys.stderr); continue
    ok = (best[1], best[2])
    print('  alternative paths:', best[0], flush=True)
    grid, place = ok
    out.append({'clue': clue, 'span': span, 'grid': grid, 'place': place, 'bonus': []})
    print(len(out), span, words, flush=True)
    json.dump(out, open('/home/claude/wwgen/new_strands.json', 'w'))
json.dump(out, open('/home/claude/wwgen/new_strands.json', 'w'))
print('done', len(out), file=sys.stderr)
