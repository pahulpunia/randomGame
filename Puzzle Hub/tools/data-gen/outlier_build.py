import json, re, collections, sys
sys.path.insert(0, '.')
from outlier_lists import L
lists = {}
for key, txt in L.items():
    rows = [r.strip() for r in txt.strip().split('\n') if r.strip()]
    seen = set(); out = []
    for r in rows:
        parts = r.split('#')
        names = [n.strip() for n in parts[0].split('|') if n.strip()]
        tags = [t.strip() for t in parts[1:] if t.strip()]
        norm = re.sub(r'[^a-z0-9]', '', names[0].lower())
        if norm in seen: print('DUP', key, names[0]); continue
        seen.add(norm)
        out.append({'n': names, 't': tags})
    lists[key] = out
def count(key, pred=lambda e: True): return sum(1 for e in lists[key] if pred(e))
print({k: len(v) for k, v in lists.items()})
assert len(lists['elements']) == 118, len(lists['elements'])
assert len(lists['states']) == 50 and len(lists['statecaps']) == 50
BASE = [
 ('countries', 'Name a country'), ('states', 'Name a US state'), ('statecaps', 'Name a US state capital'),
 ('capitals', 'Name a national capital city'), ('elements', 'Name a chemical element'), ('moons', 'Name a moon in our solar system'),
 ('constellations', 'Name a constellation'), ('mammals', 'Name a mammal'), ('birds', 'Name a bird'), ('fish', 'Name a fish'),
 ('insects', 'Name an insect'), ('dogs', 'Name a dog breed'), ('dinosaurs', 'Name a dinosaur or other prehistoric reptile'),
 ('fruits', 'Name a fruit'), ('vegetables', 'Name a vegetable'), ('colors', 'Name a color'), ('instruments', 'Name a musical instrument'),
 ('sports', 'Name a sport'), ('vehicles', 'Name a vehicle'), ('clothing', 'Name an item of clothing'), ('desserts', 'Name a dessert'),
 ('cheeses', 'Name a cheese'), ('pasta', 'Name a pasta shape'), ('spices', 'Name a spice or herb'), ('gems', 'Name a gemstone'),
 ('trees', 'Name a tree'), ('flowers', 'Name a flower'), ('languages', 'Name a language'), ('boardgames', 'Name a board game'),
 ('greekgods', 'Name a Greek god, goddess or Titan'), ('bones', 'Name a bone in the human body'), ('shapes', 'Name a shape'),
 ('units', 'Name a unit of measurement'), ('currencies', 'Name a currency'), ('subjects', 'Name a school subject'),
 ('dances', 'Name a dance or dance style'), ('genres', 'Name a music genre'), ('fabrics', 'Name a fabric'),
 ('weather', 'Name a kind of weather'), ('breakfast', 'Name a breakfast food'), ('toppings', 'Name a pizza topping'), ('nuts', 'Name a nut')]
prompts = [{'q': q, 'l': k} for k, q in BASE]
for tag, q in [('af', 'Name a country in Africa'), ('eu', 'Name a country in Europe'), ('as', 'Name a country in Asia'),
               ('sa', 'Name a country in South America'), ('na', 'Name a country in North America, Central America or the Caribbean'),
               ('isl', 'Name an island nation'), ('land', 'Name a landlocked country'), ('oc', 'Name a country in Oceania')]:
    prompts.append({'q': q, 'l': 'countries', 't': tag})
prompts.append({'q': 'Name a US state that borders Canada', 'l': 'states', 't': 'can'})
prompts.append({'q': 'Name a US state with a two-word name', 'l': 'states', 'w': 2})
prompts.append({'q': 'Name a chemical element whose name ends in -ium', 'l': 'elements', 'e': 'ium'})
prompts.append({'q': 'Name a noble gas', 'l': 'elements', 't': 'noble'})
LETTER_LISTS = {'countries': 'a country', 'mammals': 'a mammal', 'birds': 'a bird', 'fish': 'a fish', 'fruits': 'a fruit',
                'vegetables': 'a vegetable', 'colors': 'a color', 'sports': 'a sport', 'flowers': 'a flower', 'languages': 'a language',
                'dogs': 'a dog breed', 'capitals': 'a capital city', 'desserts': 'a dessert', 'instruments': 'a musical instrument',
                'states': 'a US state', 'elements': 'a chemical element', 'clothing': 'an item of clothing', 'trees': 'a tree'}
for k, label in LETTER_LISTS.items():
    c = collections.Counter(e['n'][0][0] for e in lists[k])
    letters = [ch for ch, n in c.most_common() if n >= 8][:4]
    for ch in letters:
        prompts.append({'q': f'Name {label} that starts with {ch.upper()}', 'l': k, 's': ch})
def members(p):
    out = []
    for e in lists[p['l']]:
        n = e['n'][0]
        if 't' in p and p['t'] not in e['t']: continue
        if 's' in p and not n.startswith(p['s']): continue
        if 'e' in p and not n.endswith(p['e']): continue
        if 'w' in p and len(n.split()) != p['w']: continue
        out.append(e)
    return out
for p in prompts:
    m = members(p)
    assert len(m) >= 7, (p, len(m))
print(len(prompts), 'prompts')
for p in prompts[-12:]: print(' ', p['q'], len(members(p)))
enc = {k: ['|'.join(e['n']) + ''.join('#' + t for t in e['t']) for e in v] for k, v in lists.items()}
json.dump({'lists': enc, 'prompts': prompts}, open('/home/claude/data/outlier.json', 'w'), separators=(',', ':'))
import os; print(os.path.getsize('/home/claude/data/outlier.json') // 1024, 'KB')
