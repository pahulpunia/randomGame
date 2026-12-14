# Builds data/elements.json for the Element Quiz from the `mendeleev` package (pip install mendeleev).
# Per element (by atomic number): symbol, name, mass, density (g/cm3), melting point (K), year discovered
# (0 = known since ancient times), group, period, and family (category).
import json, os
from mendeleev.fetch import fetch_table
t = fetch_table('elements')
# melting points live in their own table (one row per allotrope): keep the first real one per element
mp = {}
for _, r in fetch_table('phasetransitions').sort_values('id').iterrows():
    z, v = int(r['atomic_number']), r['melting_point']
    if v == v and v is not None and z not in mp and r['is_transition'] != True:
        mp[z] = float(v)
NOBLE = {2, 10, 18, 36, 54, 86, 118}
HAL = {9, 17, 35, 53, 85, 117}
NONMETAL = {1, 6, 7, 8, 15, 16, 34}
METALLOID = {5, 14, 32, 33, 51, 52}
POST = {13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116}
def family(z, group):
    if z in NOBLE: return 'noble gas'
    if z in HAL: return 'halogen'
    if z in NONMETAL: return 'nonmetal'
    if z in METALLOID: return 'metalloid'
    if z in POST: return 'post-transition metal'
    if 57 <= z <= 71: return 'lanthanide'
    if 89 <= z <= 103: return 'actinide'
    if group == 1: return 'alkali metal'
    if group == 2: return 'alkaline earth metal'
    return 'transition metal'
def num(v, nd):
    try:
        v = float(v)
        return None if v != v else round(v, nd)
    except (TypeError, ValueError):
        return None
out = []
for _, r in t.sort_values('atomic_number').iterrows():
    z = int(r['atomic_number'])
    g = None if r['group_id'] != r['group_id'] else int(r['group_id'])
    yr = r['discovery_year']
    yr = 0 if (yr != yr or yr is None) else int(yr)
    out.append({'z': z, 's': r['symbol'], 'n': r['name'], 'm': num(r['atomic_weight'], 3), 'd': num(r['density'], 4),
                'mp': num(mp.get(z), 1), 'y': yr, 'g': g, 'p': int(r['period']), 'f': family(z, g)})
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'elements.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
print(len(out), 'elements', os.path.getsize(path), 'bytes')
for z in (1, 6, 26, 79, 80, 35, 92):
    print(out[z - 1])
