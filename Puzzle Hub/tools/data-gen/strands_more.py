import json, sys, time
sys.path.insert(0, '.')
import importlib.util
spec = importlib.util.spec_from_file_location('sg', 'strands_gen.py')
NEW = [
 {"clue":"Hit the slopes","span":"SKISEASON","words":["GOGGLES","HELMET","SNOWBOARD","MITTENS","POLES","PARKA"]},
 {"clue":"Bake sale","span":"FROMTHEOVEN","words":["BROWNIES","MUFFINS","CUPCAKES","ECLAIRS","COOKIES"]},
 {"clue":"Still waters","span":"PONDLIFE","words":["TADPOLE","LILYPAD","DRAGONFLY","TURTLE","CATTAIL","FROG"]},
 {"clue":"Munchies","span":"SNACKATTACK","words":["POPCORN","NACHOS","PRETZELS","LICORICE","GUMDROPS"]},
 {"clue":"Castle crew","span":"ROYALCOURT","words":["KING","QUEEN","PRINCE","KNIGHT","JESTER","SQUIRE","BARON"]},
 {"clue":"Tune up","span":"ORCHESTRA","words":["VIOLIN","TRUMPET","CLARINET","TROMBONE","FLUTE","CELLO"]},
]
for p in NEW:
    n = len(p['span']) + sum(map(len, p['words']))
    assert n == 48, (p['span'], n)
src = open('strands_gen.py').read()
src = src[:src.index('content=json.load')]  # only the helper functions
ns = {}
exec(src, ns)
out = json.load(open('/home/claude/data/strands.json'))
for i, p in enumerate(NEW):
    t = time.time()
    res = ns['generate'](p['span'], p['words'], 5000 + i)
    assert res, p['span']
    grid, place = res
    out.append({'clue': p['clue'], 'span': p['span'], 'grid': grid, 'place': place, 'bonus': []})
    print(p['span'], round(time.time() - t, 1), 's'); print('\n'.join('   ' + ' '.join(r) for r in grid))
json.dump(out, open('/home/claude/data/strands.json', 'w'))
print(len(out), 'boards')
