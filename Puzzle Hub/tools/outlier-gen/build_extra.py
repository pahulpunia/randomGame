"""Data for the new games: country facts, elements, word-search themes and fill-in grids."""
import json, re, random, sys, unicodedata
sys.path.insert(0, '/home/claude/build'); sys.path.insert(0, '/home/claude/build2')
import geonamescache
from wordfreq import zipf_frequency
from dicts import BAD
from outlier_lists import L

def norm(s):
    s = unicodedata.normalize('NFD', s); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]', '', s.lower().replace('&', 'and'))

# ---------- countries ----------
gc = geonamescache.GeonamesCache(); G = gc.get_countries()
cur = {}
for row in L['countries'].strip().split('\n'):
    names = [n.strip() for n in row.split('#')[0].split('|') if n.strip()]
    for n in names: cur[norm(n)] = names[0]
FIX_CAP = {'KZ': 'Astana', 'MM': 'Naypyidaw', 'NL': 'Amsterdam', 'FM': 'Palikir'}
SKIP_CAP = {'BO', 'ZA', 'IL', 'PS', 'CI', 'LK', 'VA', 'EH', 'XK', 'TW'}
SKIP_ALL = {'TW', 'XK', 'PS', 'EH', 'VA'}
def title(n):
    return ' '.join(w if w in ('and', 'of', 'the') and i else w[:1].upper() + w[1:] for i, w in enumerate(n.split(' ')))
countries = []
for iso, c in G.items():
    k = norm(c['name']); k2 = norm(c['name'].replace('The ', ''))
    disp = cur.get(k) or cur.get(k2)
    if not disp or iso in SKIP_ALL: continue
    cap = FIX_CAP.get(iso, c['capital'])
    countries.append({'n': title(disp), 'cap': None if iso in SKIP_CAP or not cap else cap, 'pop': c['population'], 'area': int(c['areakm2']), 'ct': c['continentcode'], 'iso': iso})
countries.sort(key=lambda x: -x['pop'])
print('countries', len(countries), [x['n'] for x in countries[:8]], 'missing caps', [x['n'] for x in countries if not x['cap']])

# ---------- elements ----------
EL = '''H Hydrogen|He Helium|Li Lithium|Be Beryllium|B Boron|C Carbon|N Nitrogen|O Oxygen|F Fluorine|Ne Neon|Na Sodium|Mg Magnesium|Al Aluminum|Si Silicon|P Phosphorus|S Sulfur|Cl Chlorine|Ar Argon|K Potassium|Ca Calcium|Sc Scandium|Ti Titanium|V Vanadium|Cr Chromium|Mn Manganese|Fe Iron|Co Cobalt|Ni Nickel|Cu Copper|Zn Zinc|Ga Gallium|Ge Germanium|As Arsenic|Se Selenium|Br Bromine|Kr Krypton|Rb Rubidium|Sr Strontium|Y Yttrium|Zr Zirconium|Nb Niobium|Mo Molybdenum|Tc Technetium|Ru Ruthenium|Rh Rhodium|Pd Palladium|Ag Silver|Cd Cadmium|In Indium|Sn Tin|Sb Antimony|Te Tellurium|I Iodine|Xe Xenon|Cs Cesium|Ba Barium|La Lanthanum|Ce Cerium|Pr Praseodymium|Nd Neodymium|Pm Promethium|Sm Samarium|Eu Europium|Gd Gadolinium|Tb Terbium|Dy Dysprosium|Ho Holmium|Er Erbium|Tm Thulium|Yb Ytterbium|Lu Lutetium|Hf Hafnium|Ta Tantalum|W Tungsten|Re Rhenium|Os Osmium|Ir Iridium|Pt Platinum|Au Gold|Hg Mercury|Tl Thallium|Pb Lead|Bi Bismuth|Po Polonium|At Astatine|Rn Radon|Fr Francium|Ra Radium|Ac Actinium|Th Thorium|Pa Protactinium|U Uranium|Np Neptunium|Pu Plutonium|Am Americium|Cm Curium|Bk Berkelium|Cf Californium|Es Einsteinium|Fm Fermium|Md Mendelevium|No Nobelium|Lr Lawrencium|Rf Rutherfordium|Db Dubnium|Sg Seaborgium|Bh Bohrium|Hs Hassium|Mt Meitnerium|Ds Darmstadtium|Rg Roentgenium|Cn Copernicium|Nh Nihonium|Fl Flerovium|Mc Moscovium|Lv Livermorium|Ts Tennessine|Og Oganesson'''
elements = [e.split(' ') for e in EL.split('|')]
assert len(elements) == 118

# ---------- word search themes ----------
P = json.load(open('/home/claude/build2/lists_preview.json'))
THEMES = [('Mammals', 'mammals'), ('Birds', 'birds'), ('Fish', 'fish'), ('Creepy-crawlies', 'bugs'), ('Sea creatures', 'sea'), ('Dog breeds', 'dogs'),
          ('Trees', 'trees'), ('Flowers', 'flowers'), ('Fruits', 'fruits'), ('Vegetables', 'vegetables'), ('Desserts', 'sweets'), ('Baked goods', 'baked'),
          ('Herbs & spices', 'herbs'), ('Instruments', 'instruments'), ('Vehicles', 'vehicles'), ('Tools', 'tools'), ('Clothing', 'clothing'),
          ('Furniture', 'furniture'), ('In the kitchen', 'kitchen'), ('Buildings', 'buildings'), ('Gems & minerals', 'minerals'), ('Fabrics', 'fabrics'),
          ('Games', 'games'), ('Sports', 'sports'), ('Jobs', 'jobs'), ('Feelings', 'feelings'), ('Colors', 'colors'), ('Shapes', 'shapes'),
          ('Units', 'units'), ('Languages', 'languages'), ('Body parts', 'body'), ('School subjects', 'subjects'), ('Dances', 'dances'), ('Boats', 'boats'),
          ('Countries', 'countries'), ('US states', 'states'), ('Capital cities', 'capitals'), ('Elements', 'elements'), ('Constellations', 'constellations'),
          ('Greek myths', 'greek'), ('Dishes', 'dishes')]
themes = []
for title_, key in THEMES:
    ws = []
    for e in P[key][:140]:
        w = e.split('#')[0].split('|')[0]
        if not re.fullmatch(r"[A-Za-z][A-Za-z '\-]*", w): continue
        k = re.sub(r"[^A-Za-z]", '', w).upper()
        if not 4 <= len(k) <= 10 or k.lower() in BAD: continue
        if k not in ws: ws.append(k)
        if len(ws) >= 45: break
    if len(ws) >= 24: themes.append([title_, ws])
print('themes', len(themes), [(t, len(w)) for t, w in themes][:6])

# ---------- fill-in (kriss-kross) grids ----------
packed = json.load(open('/home/claude/data/dict.json'))['dict']
words_all, prev = [], ''
for m in re.finditer(r'(\d)([a-z]+)', packed):
    w = prev[:int(m.group(1))] + m.group(2); words_all.append(w); prev = w
common = sorted({w for w in words_all if 4 <= len(w) <= 8 and w.isalpha() and w not in BAD and zipf_frequency(w, 'en') >= 3.6})
print('fill-in word pool', len(common))
def make_grid(r, N=11, target=15):
    grid = {}
    placed = []
    def fits(w, x, y, d):
        dx, dy = (1, 0) if d == 'a' else (0, 1)
        if not (0 <= x and 0 <= y and x + dx * (len(w) - 1) < N and y + dy * (len(w) - 1) < N): return -1
        bx, by = x - dx, y - dy
        if (bx, by) in grid: return -1
        ex, ey = x + dx * len(w), y + dy * len(w)
        if (ex, ey) in grid: return -1
        cross = 0
        for i, ch in enumerate(w):
            cx, cy = x + dx * i, y + dy * i
            g = grid.get((cx, cy))
            if g:
                if g[0] != ch or d in g[1]: return -1
                cross += 1
            else:
                # no side-touching neighbours
                for sx, sy in ((dy, dx), (-dy, -dx)):
                    if (cx + sx, cy + sy) in grid: return -1
        return cross
    def put(w, x, y, d):
        dx, dy = (1, 0) if d == 'a' else (0, 1)
        for i, ch in enumerate(w):
            k = (x + dx * i, y + dy * i)
            if k in grid: grid[k] = (ch, grid[k][1] + d)
            else: grid[k] = (ch, d)
        placed.append((w, x, y, d))
    pool = common[:]; r.shuffle(pool)
    first = next(w for w in pool if len(w) >= 7)
    put(first, (N - len(first)) // 2, N // 2, 'a')
    used = {first}
    for w in pool:
        if len(placed) >= target: break
        if w in used: continue
        best = None
        for (gx, gy), (ch, ds) in list(grid.items()):
            for i, c in enumerate(w):
                if c != ch: continue
                for d in 'ad':
                    if d in ds: continue
                    x, y = (gx - i, gy) if d == 'a' else (gx, gy - i)
                    cr = fits(w, x, y, d)
                    if cr > 0 and (not best or cr > best[0] or (cr == best[0] and r.random() < .3)): best = (cr, x, y, d)
        if best:
            put(w, best[1], best[2], best[3]); used.add(w)
    return placed
fillins = []
for day in range(400):
    r = random.Random(7000 + day)
    best = None
    for t in range(6):
        p = make_grid(r)
        if not best or len(p) > len(best): best = p
        if len(best) >= 15: break
    xs = [x for w, x, y, d in best] + [x + (len(w) - 1 if d == 'a' else 0) for w, x, y, d in best]
    ys = [y for w, x, y, d in best] + [y + (len(w) - 1 if d == 'd' else 0) for w, x, y, d in best]
    mx, my = min(xs), min(ys)
    fillins.append([f'{w},{x - mx},{y - my},{d}' for w, x, y, d in best])
print('fill-ins', len(fillins), 'sizes', sorted({len(f) for f in fillins}), fillins[0])
json.dump({'countries': countries, 'elements': elements, 'themes': themes, 'fillins': fillins}, open('/home/claude/data/extra.json', 'w'), separators=(',', ':'))
import os; print('extra.json KB', os.path.getsize('/home/claude/data/extra.json') // 1024)
