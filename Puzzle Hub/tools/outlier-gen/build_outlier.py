"""Build the Outlier answer data (pool of answers + per-category ranked lists + prompts)."""
import json, re, sys, math, gzip, base64, collections, unicodedata
sys.path.insert(0, '/home/claude/build2'); sys.path.insert(0, '/home/claude/build')
from wordfreq import zipf_frequency
from wn2 import SYN, IDX, CAPS, syn, closure, good_lemma, plain_name
from cats import CATS, build as wn_build
from heads import H
from outlier_lists import L
from dicts import level_set

ENGLISH = level_set(50)
LOWER_NOUNS = set()
for o, s in SYN.items():
    for w in s['w']:
        b = re.sub(r'\(.*\)$', '', w)
        if b[:1].islower():
            for t in b.lower().split('_'):
                LOWER_NOUNS.add(t)


def norm(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    s = s.lower().replace('&', 'and')
    return re.sub(r'[^a-z0-9]', '', s)


def parse_rows(txt, single_line_items=False):
    rows = []
    if single_line_items:
        for item in txt.strip().split('|'):
            item = item.strip()
            if item: rows.append(([item], []))
        return rows
    for r in txt.strip().split('\n'):
        r = r.strip()
        if not r: continue
        parts = r.split('#')
        names = [n.strip() for n in parts[0].split('|') if n.strip()]
        tags = [t.strip() for t in parts[1:] if t.strip()]
        rows.append((names, tags))
    return rows


def fix_case(name, style):
    """Curated names are lower-case; give them display casing."""
    if style == 'title':
        small = {'and', 'of', 'the', 'de', 'la', 'di', 'au', 'el', 'to', 'du', 'da', 'des', 'del', 'van', 'von'}
        out = []
        for i, w in enumerate(name.split(' ')):
            if w != w.lower(): out.append(w)
            elif i and w in small: out.append(w)
            elif re.fullmatch(r'[ivx]+', w) and i: out.append(w.upper())
            elif re.fullmatch(r'[bcdfghjklmnpqrstvwxz]{2,3}', w): out.append(w.upper())
            else: out.append('-'.join(p[:1].upper() + p[1:] for p in w.split('-')))
        return ' '.join(out)
    words = name.split(' ')
    out = []
    for i, w in enumerate(words):
        lw = w.lower()
        if i == 0:
            out.append(w[:1].upper() + w[1:])
        elif lw in CAPS and lw not in LOWER_NOUNS and lw not in ENGLISH:
            out.append(w[:1].upper() + w[1:])
        else:
            out.append(w)
    return ' '.join(out)


class Entry:
    __slots__ = ('names', 'amb', 'tags', 'score')

    def __init__(self, names, amb=None, tags=None, score=0.0):
        self.names = list(names)
        self.amb = set(amb or [])
        self.tags = list(tags or [])
        self.score = score

    def keys(self):
        return [norm(n) for n in self.names]

    def add(self, names, amb=()):
        have = {norm(n) for n in self.names}
        for n in names:
            k = norm(n)
            if k and k not in have:
                self.names.append(n); have.add(k)
                if n in amb: self.amb.add(n)

    def encode(self):
        disp = self.names[0]
        if disp[:1].islower(): disp = disp[:1].upper() + disp[1:]
        rest = sorted(set(self.names[1:]) - {disp}, key=lambda n: (n in self.amb, n.lower()))
        seen = {norm(disp)}; out = [disp]
        for n in rest:
            k = norm(n)
            if not k or k in seen: continue
            seen.add(k)
            out.append(('~' if n in self.amb else '') + n)
        return '|'.join(out) + ''.join('#' + t for t in self.tags)


def from_wn(c):
    names = [n for n, a in c['names']]
    amb = [n for n, a in c['names'] if a]
    return Entry(names, amb, score=c['score'])


def assemble(head_rows, cands, style='sentence', tail=True, drop_sub=()):
    """Head entries in order (merged with matching WordNet candidates), then the WordNet tail by score."""
    by_key = collections.defaultdict(list)
    for i, c in enumerate(cands):
        for n, a in c['names']:
            by_key[norm(n)].append(i)
    used = set()
    out = []
    seen_keys = set()
    for names, tags in head_rows:
        keys = [norm(n) for n in names]
        if keys[0] in seen_keys:
            continue
        hits = []
        for k in keys:
            for i in by_key.get(k, []):
                if i not in used and i not in hits: hits.append(i)
        disp = names[0]
        casing = {}
        for i in hits:
            for n, a in cands[i]['names']:
                casing[norm(n)] = n
        disp_c = casing.get(norm(disp))
        disp_c = disp_c if disp_c and disp_c.lower() == disp.lower() and disp_c != disp.lower() else fix_case(disp, style)
        e = Entry([disp_c] + [casing.get(norm(n), n) for n in names[1:]], tags=tags)
        for i in hits:
            used.add(i)
            e.add([n for n, a in cands[i]['names']], [n for n, a in cands[i]['names'] if a])
        seen_keys.update(e.keys())
        out.append(e)
    if tail:
        disp_index = {}
        for e in out:
            disp_index.setdefault(norm(e.names[0]), e)
        for i, c in enumerate(cands):
            if i in used: continue
            names = [n for n, a in c['names'] if not any(s in n.lower() for s in drop_sub)]
            if not names: continue
            c2 = dict(c); c2['names'] = [(n, a) for n, a in c['names'] if n in names]
            e = from_wn(c2)
            k = norm(e.names[0])
            if k in disp_index:
                disp_index[k].add(e.names, e.amb)
                continue
            if all(kk in seen_keys for kk in e.keys()):
                continue
            disp_index[k] = e
            seen_keys.update(e.keys())
            out.append(e)
    return out


def interleave(*lists):
    """Round-robin merge; an item may be (list, weight) to take several per turn."""
    specs = [(l, 1) if not isinstance(l, tuple) else l for l in lists]
    ptr = [0] * len(specs)
    out, seen = [], set()
    while any(ptr[i] < len(specs[i][0]) for i in range(len(specs))):
        for i, (l, w) in enumerate(specs):
            took = 0
            while took < w and ptr[i] < len(l):
                names, tags = l[ptr[i]]; ptr[i] += 1
                k = norm(names[0])
                if k not in seen:
                    seen.add(k); out.append((names, [])); took += 1
    return out


R = {k: parse_rows(v) for k, v in L.items()}
HR = {k: parse_rows(v, single_line_items=(k == 'colors_css')) for k, v in H.items()}
WN = {k: wn_build(k) for k in CATS}

LISTS = {}
STYLE = {}


def cat(key, heads, wn=None, style='sentence', drop_sub=()):
    cands = WN[wn or key] if (wn or key) in WN else []
    LISTS[key] = assemble(heads, cands, style, drop_sub=drop_sub)


cat('mammals', R['mammals'])
cat('birds', R['birds'])
cat('fish', R['fish'])
cat('bugs', HR['bugs'] + R['insects'])
cat('herps', HR['herps'] + R['dinosaurs'])
cat('sea', HR['sea'] + R['fish'])
cat('dogs', R['dogs'])
cat('animals', interleave((R['mammals'], 3), (R['birds'], 2), HR['sea'], HR['bugs'], HR['herps'], R['fish']))
cat('trees', R['trees'])
cat('flowers', R['flowers'])
cat('plants', interleave(R['flowers'], R['trees'], R['vegetables'], R['spices'], R['fruits']))
cat('herbs', R['spices'])
cat('vegetables', R['vegetables'])
cat('fruits', R['fruits'])
cat('food', interleave(R['fruits'], R['vegetables'], HR['dishes'], R['desserts'], HR['baked'], R['breakfast'], R['cheeses'], R['pasta'], R['nuts'], R['toppings']))
cat('dishes', HR['dishes'] + R['breakfast'])
cat('sweets', R['desserts'])
cat('baked', HR['baked'])
cat('instruments', R['instruments'])
cat('vehicles', R['vehicles'])
cat('tools', HR['tools'])
cat('clothing', R['clothing'])
cat('furniture', HR['furniture'])
cat('kitchen', HR['kitchen'])
cat('containers', HR['containers'])
cat('buildings', HR['buildings'])
cat('minerals', R['gems'])
cat('fabrics', R['fabrics'])
cat('games', HR['games'] + R['boardgames'])
cat('sports', R['sports'])
cat('jobs', HR['jobs'])
cat('feelings', HR['feelings'])
cat('colors', R['colors'] + HR['colors_css'])
cat('shapes', R['shapes'] + HR['shapes_extra'])
cat('units', R['units'])
cat('currencies', R['currencies'], drop_sub=('monetary unit', 'subunit'))
cat('languages', R['languages'], style='title')
cat('body', HR['body'])
cat('bones', R['bones'])
cat('subjects', R['subjects'])
cat('dances', R['dances'])
cat('boats', HR['boats'])
cat('waters', HR['waters'], style='title')

# Closed sets (no WordNet tail)
for k, style in [('countries', 'title'), ('states', 'title'), ('statecaps', 'title'), ('capitals', 'title'),
                 ('elements', 'sentence'), ('constellations', 'title')]:
    LISTS[k] = assemble(R[k], [], style, tail=False)
LISTS['presidents'] = assemble(HR['presidents'], [], 'title', tail=False)
LISTS['shakespeare'] = assemble(HR['shakespeare'], [], 'title', tail=False)

# Greek mythology: curated gods + WordNet's Greek-mythology figures
greek = SYN[syn('greek_mythology')]['dmem']
BEINGS = {syn('imaginary_being'), syn('spiritual_being'), syn('deity'), syn('person'), syn('mythical_monster'), syn('mythical_being')}


def is_being(o, depth=0):
    if o in BEINGS: return True
    if depth > 12: return False
    s = SYN[o]
    return any(is_being(h, depth + 1) for h in s['hyper'] + s['ihyper'])


gcands = []
for o in greek:
    if not is_being(o): continue
    names = []
    for w in SYN[o]['w']:
        g = good_lemma(w, proper=True)
        if g and g[:1].isupper(): names.append((g, False))
    if names:
        gcands.append({'score': zipf_frequency(names[0][0].lower(), 'en'), 'names': names, 'off': o})
gcands.sort(key=lambda c: -c['score'])
LISTS['greek'] = assemble(R['greekgods'], gcands, 'title')
print('greek', len(LISTS['greek']), [e.names[0] for e in LISTS['greek'][60:90]])

# ---------- cities ----------
import geonamescache
gc = geonamescache.GeonamesCache()
COUNTRIES = gc.get_countries()
CONT = {iso: c['continentcode'] for iso, c in COUNTRIES.items()}
FULL = {'US', 'CA', 'GB', 'AU', 'MX', 'IE', 'NZ'}
wn_city_names = collections.defaultdict(list)
for root in [syn('city'), syn('town'), syn('national_capital'), syn('state_capital'), syn('port')]:
    for o in closure(root, inst=True):
        if not SYN[o]['ihyper']: continue
        names = [g for g in (good_lemma(w, proper=True) for w in SYN[o]['w']) if g]
        for n in names:
            wn_city_names[norm(n)].append(names)
MANUAL = {'New York City': ['NYC', 'New York', 'Big Apple'], 'Los Angeles': ['LA', 'L.A.'], 'San Francisco': ['SF', 'San Fran', 'Frisco'],
          'Washington, D.C.': ['Washington DC', 'DC', 'Washington'], 'Las Vegas': ['Vegas'], 'Philadelphia': ['Philly'],
          'Mexico City': ['CDMX', 'Ciudad de Mexico'], 'Ho Chi Minh City': ['Saigon', 'HCMC'], 'Mumbai': ['Bombay'], 'Kolkata': ['Calcutta'],
          'Chennai': ['Madras'], 'Beijing': ['Peking'], 'Saint Petersburg': ['St Petersburg', 'St. Petersburg', 'Leningrad'],
          'Kyiv': ['Kiev'], 'Bengaluru': ['Bangalore'], 'Yangon': ['Rangoon'], 'Guangzhou': ['Canton'], 'Saint Louis': ['St Louis', 'St. Louis'],
          'Saint Paul': ['St Paul', 'St. Paul'], 'New Orleans': ['NOLA'], 'Rio de Janeiro': ['Rio'], 'Hong Kong': ['HK'], 'Munich': ['Munchen', 'München'],
          'Cologne': ['Koln', 'Köln'], 'Florence': ['Firenze'], 'Venice': ['Venezia'], 'Naples': ['Napoli'], 'Rome': ['Roma'], 'Milan': ['Milano'],
          'Lisbon': ['Lisboa'], 'Prague': ['Praha'], 'Vienna': ['Wien'], 'Warsaw': ['Warszawa'], 'Moscow': ['Moskva'], 'Seoul': ['Soul']}
cities = []
for c in gc.get_cities().values():
    cc = c['countrycode']; pop = c['population'] or 0
    name = c['name']
    wn_hit = norm(name) in wn_city_names
    if cc in FULL:
        ok = pop >= 15000 or wn_hit
    elif CONT.get(cc) == 'EU':
        ok = pop >= 50000 or (wn_hit and pop >= 5000)
    else:
        ok = pop >= 100000 or (wn_hit and pop >= 20000)
    if not ok: continue
    if not re.search(r'[A-Za-z]', name): continue
    cities.append(c)
# popularity: population, plus fame for the best-known city of a famous name
cities = [c for c in cities if not re.match(r'^(Sector \d|New Territories|Hong Kong Island|Kowloon City)', c['name'])]
primary = {}
for c in cities:
    k = norm(c['name'])
    if k in wn_city_names and (k not in primary or (c['population'] or 0) > (primary[k]['population'] or 0)):
        primary[k] = c
scored = []
for c in cities:
    name = c['name']; pop = max(c['population'] or 0, 1000)
    lp = math.log10(pop)
    sc = lp
    k = norm(name)
    if primary.get(k) is c:
        low = unicodedata.normalize('NFD', name.lower())
        low = ''.join(ch for ch in low if unicodedata.category(ch) != 'Mn')
        z = zipf_frequency(low, 'en')
        toks = [t for t in re.split(r"[ \-']", low) if t]
        if low in ENGLISH or low in LOWER_NOUNS or (len(toks) > 1 and all(t in ENGLISH for t in toks)):
            z = min(z, lp - 2.0)
        sc += 1.2 * max(0.0, z - 2.5)
    scored.append((sc, c))
scored.sort(key=lambda x: -x[0])
city_entries = []
for sc, c in scored:
    name = c['name']
    names = [name]
    if name in MANUAL: names += MANUAL[name]
    if (c['population'] or 0) >= 1000000:
        alts = []
        for a in c.get('alternatenames', []):
            if not re.fullmatch(r"[A-Za-z][A-Za-z .'\-]{2,29}", a): continue
            if norm(a) == norm(name): continue
            if zipf_frequency(a.lower(), 'en') >= 2.5 or norm(a) in wn_city_names:
                alts.append(a)
        names += alts[:2]
    for group in wn_city_names.get(norm(name), [])[:1]:
        names += [g for g in group if len(g.split()) <= 4]
    tag = 'US-' + c['admin1code'] if c['countrycode'] == 'US' else c['countrycode']
    city_entries.append(Entry(names, tags=[tag], score=sc))
LISTS['cities'] = city_entries
print('cities', len(city_entries), [e.names[0] for e in city_entries[:25]])
ca = [e.names[0] for e in city_entries if e.tags == ['US-CA']]
print('CA', len(ca), ca[:20], 'Clovis rank', ca.index('Clovis') if 'Clovis' in ca else None)
eu = [e.names[0] for e in city_entries if CONT.get(e.tags[0]) == 'EU']
print('EU', len(eu), eu[:25], 'Venice', eu.index('Venice') if 'Venice' in eu else None)
asia = [e.names[0] for e in city_entries if CONT.get(e.tags[0]) == 'AS']
print('AS', len(asia), asia[:25])

# ---------- extra tags for closed lists ----------
def tag_names(key, tag, names):
    want = {norm(n) for n in names}
    hit = 0
    for e in LISTS[key]:
        if any(k in want for k in e.keys()):
            if tag not in e.tags: e.tags.append(tag)
            hit += 1
    assert hit == len(want), (key, tag, hit, len(want), want - {k for e in LISTS[key] for k in e.keys()})


tag_names('elements', 'hal', ['fluorine', 'chlorine', 'bromine', 'iodine', 'astatine', 'tennessine'])
tag_names('elements', 'alk', ['lithium', 'sodium', 'potassium', 'rubidium', 'cesium', 'francium'])
tag_names('elements', 'ae', ['beryllium', 'magnesium', 'calcium', 'strontium', 'barium', 'radium'])
tag_names('elements', 'gas', ['hydrogen', 'helium', 'nitrogen', 'oxygen', 'fluorine', 'neon', 'chlorine', 'argon', 'krypton', 'xenon', 'radon'])
tag_names('elements', 'sym1', ['hydrogen', 'boron', 'carbon', 'nitrogen', 'oxygen', 'fluorine', 'phosphorus', 'sulfur', 'potassium', 'vanadium', 'yttrium', 'iodine', 'tungsten', 'uranium'])
tag_names('constellations', 'zod', ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpius', 'sagittarius', 'capricornus', 'aquarius', 'pisces'])
tag_names('states', 'pac', ['washington', 'oregon', 'california', 'alaska', 'hawaii'])
tag_names('states', 'mex', ['california', 'arizona', 'new mexico', 'texas'])
tag_names('states', 'atl', ['maine', 'new hampshire', 'massachusetts', 'rhode island', 'connecticut', 'new york', 'new jersey', 'delaware', 'maryland', 'virginia', 'north carolina', 'south carolina', 'georgia', 'florida'])
tag_names('states', 'lakes', ['minnesota', 'wisconsin', 'illinois', 'indiana', 'michigan', 'ohio', 'pennsylvania', 'new york'])
tag_names('states', 'ne', ['maine', 'new hampshire', 'vermont', 'massachusetts', 'rhode island', 'connecticut'])
tag_names('states', 'mw', ['ohio', 'indiana', 'illinois', 'michigan', 'wisconsin', 'minnesota', 'iowa', 'missouri', 'north dakota', 'south dakota', 'nebraska', 'kansas'])
# capitals by continent (via geonames country capitals)
cap_cont = {}
for iso, c in COUNTRIES.items():
    if c.get('capital'): cap_cont[norm(c['capital'])] = c['continentcode']
cap_cont.update({norm('washington dc'): 'NA', norm('kyiv'): 'EU', norm('nuuk'): 'NA'})
miss = []
for e in LISTS['capitals']:
    ct = next((cap_cont[k] for k in e.keys() if k in cap_cont), None)
    if ct: e.tags.append(ct.lower())
    else: miss.append(e.names[0])
print('capitals without continent:', miss)

# ---------- prompts ----------
PROMPTS = []


def P(q, l, g, **f):
    PROMPTS.append(dict(q=q, l=l, g=g, **f))


P('Name a mammal', 'mammals', 'animal'); P('Name a bird', 'birds', 'animal'); P('Name a fish', 'fish', 'animal')
P('Name an insect, spider or other creepy-crawly', 'bugs', 'animal'); P('Name a reptile or amphibian', 'herps', 'animal')
P('Name a creature that lives in the sea', 'sea', 'animal'); P('Name a breed or type of dog', 'dogs', 'animal'); P('Name an animal', 'animals', 'animal')
P('Name a tree', 'trees', 'plant'); P('Name a flower', 'flowers', 'plant'); P('Name a plant', 'plants', 'plant')
P('Name a fruit', 'fruits', 'food'); P('Name a vegetable', 'vegetables', 'food'); P('Name a food', 'food', 'food')
P('Name a meal or dish', 'dishes', 'food'); P('Name a dessert or sweet treat', 'sweets', 'food'); P('Name a baked good', 'baked', 'food')
P('Name a herb, spice or seasoning', 'herbs', 'food')
P('Name a musical instrument', 'instruments', 'object'); P('Name a vehicle', 'vehicles', 'object'); P('Name a tool', 'tools', 'object')
P('Name an item of clothing', 'clothing', 'object'); P('Name a piece of furniture', 'furniture', 'object')
P("Name something you'd find in a kitchen", 'kitchen', 'object'); P('Name a kind of container', 'containers', 'object')
P('Name a type of building', 'buildings', 'object'); P('Name a gemstone or mineral', 'minerals', 'object'); P('Name a fabric', 'fabrics', 'object')
P('Name a game (not a sport)', 'games', 'fun'); P('Name a sport', 'sports', 'fun'); P('Name a shape', 'shapes', 'mind')
P('Name a dance or dance style', 'dances', 'fun'); P('Name a kind of boat or ship', 'boats', 'object')
P('Name a river, lake, sea or ocean', 'waters', 'geo2')
P('Name a job or profession', 'jobs', 'people'); P('Name a US president', 'presidents', 'people')
P('Name an emotion or feeling', 'feelings', 'mind'); P('Name a color', 'colors', 'mind'); P('Name a unit of measurement', 'units', 'mind')
P('Name a currency', 'currencies', 'mind'); P('Name a language', 'languages', 'mind'); P('Name a school subject or field of study', 'subjects', 'mind')
P('Name a part of the body', 'body', 'body'); P('Name a bone', 'bones', 'body')
P('Name a play by Shakespeare', 'shakespeare', 'culture'); P('Name a god, hero or monster from Greek mythology', 'greek', 'culture')
# geography
P('Name a country', 'countries', 'country')
for t, q in [('af', 'Name a country in Africa'), ('eu', 'Name a country in Europe'), ('as', 'Name a country in Asia'),
             ('sa', 'Name a country in South America'), ('na', 'Name a country in North America, Central America or the Caribbean'),
             ('oc', 'Name a country in Oceania'), ('isl', 'Name an island nation'), ('land', 'Name a landlocked country')]:
    P(q, 'countries', 'country', t=t)
P('Name a country whose name is two or more words', 'countries', 'country', w=2)
P('Name a country that ends in -stan', 'countries', 'country', e='stan')
P('Name a country that ends in -land', 'countries', 'country', e='land')
P('Name a country that ends in -ia', 'countries', 'country', e='ia')
P('Name a US state', 'states', 'state'); P('Name a US state that borders Canada', 'states', 'state', t='can')
P('Name a US state with a two-word name', 'states', 'state', w=2); P('Name a US state on the Pacific Ocean', 'states', 'state', t='pac')
P('Name a US state that borders Mexico', 'states', 'state', t='mex'); P('Name a US state on the Atlantic coast', 'states', 'state', t='atl')
P('Name a US state that touches a Great Lake', 'states', 'state', t='lakes'); P('Name a New England state', 'states', 'state', t='ne')
P('Name a Midwest state', 'states', 'state', t='mw'); P('Name a US state that ends in A', 'states', 'state', e='a')
P('Name a US state capital', 'statecaps', 'state')
P('Name a national capital city', 'capitals', 'capital')
for t, q in [('eu', 'Name a capital city in Europe'), ('af', 'Name a capital city in Africa'), ('as', 'Name a capital city in Asia'),
             ('sa', 'Name a capital city in South America'), ('na', 'Name a capital city in North or Central America or the Caribbean')]:
    P(q, 'capitals', 'capital', t=t)
P('Name a chemical element', 'elements', 'science'); P('Name a noble gas', 'elements', 'science', t='noble')
P('Name a chemical element that ends in -ium', 'elements', 'science', e='ium'); P('Name a halogen', 'elements', 'science', t='hal')
P('Name an alkali metal', 'elements', 'science', t='alk'); P('Name an alkaline earth metal', 'elements', 'science', t='ae')
P('Name an element that is a gas at room temperature', 'elements', 'science', t='gas')
P('Name an element whose symbol is a single letter', 'elements', 'science', t='sym1')
P('Name a constellation', 'constellations', 'science'); P('Name a constellation of the zodiac', 'constellations', 'science', t='zod')
# cities
P('Name a city in the United States', 'cities', 'city', cc='US')
STATE_NAMES = {s['code']: s['name'] for s in gc.get_us_states().values()}
STATE_NAMES.update({'WA': 'Washington State', 'NY': 'New York State'})
for code in ['CA', 'FL', 'NY', 'IL', 'TX', 'MA', 'OH', 'NJ', 'WA', 'PA']:
    P(f'Name a city in {STATE_NAMES[code]}', 'cities', 'city', cc='US-' + code)
for cc, q in [('CA', 'Name a city in Canada'), ('GB', 'Name a city or town in the United Kingdom'), ('MX', 'Name a city in Mexico'),
              ('AU', 'Name a city or town in Australia'), ('CN', 'Name a city in China'), ('IN', 'Name a city in India'), ('JP', 'Name a city in Japan'),
              ('BR', 'Name a city in Brazil'), ('DE', 'Name a city in Germany'), ('FR', 'Name a city in France'), ('IT', 'Name a city in Italy'),
              ('ES', 'Name a city in Spain')]:
    P(q, 'cities', 'city', cc=cc)
for ct, q in [('EU', 'Name a city in Europe'), ('AS', 'Name a city in Asia'), ('AF', 'Name a city in Africa'), ('SA', 'Name a city in South America')]:
    P(q, 'cities', 'city', ct=ct)


def first_letter(e):
    return norm(e.names[0])[:1]


def members(p):
    out = []
    for e in LISTS[p['l']]:
        n = norm(e.names[0]); raw = e.names[0].lower()
        if 't' in p and p['t'] not in e.tags: continue
        if 's' in p and not n.startswith(p['s']): continue
        if 'e' in p and not n.endswith(p['e']): continue
        if 'w' in p and len(raw.split()) < p['w']: continue
        if 'cc' in p and not (e.tags and (e.tags[0] == p['cc'] or e.tags[0].startswith(p['cc'] + '-'))): continue
        if 'ct' in p and not (e.tags and CONT.get(e.tags[0][:2]) == p['ct']): continue
        out.append(e)
    return out


LETTER = [('animals', 'Name an animal that starts with {}', 'animal', 150), ('plants', 'Name a plant that starts with {}', 'plant', 150),
          ('food', 'Name a food that starts with {}', 'food', 100), ('jobs', 'Name a job that starts with {}', 'people', 90),
          ('mammals', 'Name a mammal that starts with {}', 'animal', 90), ('birds', 'Name a bird that starts with {}', 'animal', 90),
          ('cities', 'Name a city that starts with {}', 'city', 600), ('countries', 'Name a country that starts with {}', 'country', 10),
          ('elements', 'Name a chemical element that starts with {}', 'science', 9), ('body', 'Name a body part that starts with {}', 'body', 120),
          ('vehicles', 'Name a vehicle that starts with {}', 'object', 60), ('clothing', 'Name an item of clothing that starts with {}', 'object', 60),
          ('languages', 'Name a language that starts with {}', 'mind', 60), ('subjects', 'Name a subject or field of study that starts with {}', 'mind', 60)]
for key, q, g, mn in LETTER:
    cnt = collections.Counter(first_letter(e) for e in LISTS[key])
    for ch, n in sorted(cnt.items(), key=lambda x: -x[1]):
        if n >= mn and ch.isalpha():
            P(q.format(ch.upper()), key, g, s=ch, letter=1)

small = []
for p in PROMPTS:
    m = len(members(p)); p['_n'] = m
    if m < 4: raise SystemExit(f'too small: {p}')
    if m < 250 and not any(k in p for k in ('t', 's', 'e', 'w')) and p['l'] not in ('countries', 'states', 'statecaps', 'capitals', 'elements', 'constellations', 'presidents', 'shakespeare'):
        small.append((p['q'], m))
print(len(PROMPTS), 'prompts;', 'open prompts under 250:', small)
print('letter prompts:', sum(1 for p in PROMPTS if p.get('letter')))
for p in PROMPTS:
    if p.get('letter'): print('  ', p['q'], p['_n'], end=';')
print()

# ---------- encode: shared pool of answer strings + ranked index lists ----------
pool, pool_ix, lists_ix = [], {}, {}
for k, v in LISTS.items():
    arr = []
    for e in v:
        s = e.encode()
        if s not in pool_ix:
            pool_ix[s] = len(pool); pool.append(s)
        arr.append(pool_ix[s])
    lists_ix[k] = arr


def b36(n):
    d = '0123456789abcdefghijklmnopqrstuvwxyz'; s = ''
    while True:
        s = d[n % 36] + s; n //= 36
        if not n: return s


def runs(arr):
    out, i = [], 0
    while i < len(arr):
        j = i
        while j + 1 < len(arr) and arr[j + 1] == arr[j] + 1: j += 1
        out.append(b36(arr[i]) + ('+' + b36(j - i) if j - i >= 2 else ''))
        if 0 < j - i < 2: out.extend(b36(arr[k]) for k in range(i + 1, j + 1))
        i = j + 1
    return ','.join(out)


used_lists = sorted({p['l'] for p in PROMPTS})
payload = {
    'pool': '\n'.join(pool),
    'lists': {k: runs(lists_ix[k]) for k in used_lists},
    'prompts': [{k: v for k, v in p.items() if not k.startswith('_')} for p in PROMPTS],
    'cont': CONT,
}
raw = json.dumps(payload, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
gz = gzip.compress(raw, 9, mtime=0)
b64 = base64.b64encode(gz).decode()
print(f'pool {len(pool)} entries; raw {len(raw)//1024} KB; gzip {len(gz)//1024} KB; base64 {len(b64)//1024} KB')
open('/home/claude/data/outlier2.b64', 'w').write(b64)
json.dump({k: [e.encode() for e in v] for k, v in LISTS.items()}, open('/home/claude/build2/lists_preview.json', 'w'), ensure_ascii=False, indent=0)
