# Adds capital-city coordinates to data/geo.json ("cap": {ISO-2: [lat, lng]}) for the Capital Quiz map pins.
# Capital names come from data/extra.json; coordinates from the geonamescache package (pip install geonamescache).
# A capital that can't be matched falls back to the country's centre point.
import json, os, unicodedata
import geonamescache
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', '..', 'data')
geo = json.load(open(os.path.join(D, 'geo.json')))
countries = json.load(open(os.path.join(D, 'extra.json')))['countries']
def norm(s): return ''.join(ch for ch in unicodedata.normalize('NFKD', s.lower()) if ch.isalnum())
cities = geonamescache.GeonamesCache(min_city_population=500).get_cities().values()
by_cc = {}
for c in cities:
    by_cc.setdefault(c['countrycode'], []).append(c)
ALIAS = {'washingtondc': 'washington', 'kyiv': 'kiev', 'nuku alofa': 'nukualofa'}
cap, missing = {}, []
for k in countries:
    if not k.get('cap'): continue
    want = norm(k['cap']); want = ALIAS.get(want, want)
    best = None
    for c in by_cc.get(k['iso'], []):
        names = [c['name']] + (c.get('alternatenames') or [])
        if any(norm(n) == want for n in names):
            if best is None or c['population'] > best['population']: best = c
    if best: cap[k['iso']] = [round(best['latitude'], 2), round(best['longitude'], 2)]
    else:
        missing.append((k['n'], k['cap']))
        if k['iso'] in geo['c']: cap[k['iso']] = geo['c'][k['iso']][:2]
geo['cap'] = cap
json.dump(geo, open(os.path.join(D, 'geo.json'), 'w'), separators=(',', ':'))
print(len(cap), 'capitals placed; fell back to the country centre for:', missing)
