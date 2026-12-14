"""Category definitions for Outlier (WordNet part)."""
import sys
sys.path.insert(0, '/home/claude/build2')
from wn2 import SYN, IDX, syn, closure, entries, show

S = lambda name, n=1: syn(name, n)
GENERIC = ['adult', 'female', 'male', 'young', 'giant', 'game', 'big game', 'head', 'stock', 'pet', 'pest', 'predator', 'prey', 'mount',
           'stray', 'survivor', 'hatchling', 'offspring', 'creature', 'beast', 'brute', 'critter', 'varmint', 'vermin', 'dam', 'sire',
           'mother', 'father', 'baby', 'newborn', 'progeny', 'zooplankton', 'larva', 'pupa', 'nymph', 'imago', 'chordate', 'vertebrate',
           'invertebrate', 'herbivore', 'carnivore', 'omnivore', 'insectivore', 'scavenger', 'grazer', 'browser', 'feeder', 'work animal',
           'domestic animal', 'pack animal', 'draft animal', 'beast of burden', 'livestock', 'poultry', 'fowl', 'fauna', 'world', 'man', 'entire']

# key: (roots, kwargs)
CATS = {
    'mammals': ([S('mammal')], dict(skip=[S('homo', 2), S('young_mammal')], drop_lemmas=GENERIC + ['modern man', 'two year old', 'three year old', 'kid'])),
    'birds': ([S('bird')], dict(skip=[S('young_bird')], drop_lemmas=GENERIC + ['tom', 'long-legs', 'chat', 'bird of night', 'night bird'])),
    'fish': ([S('fish')], dict(skip=[S('young_fish')], drop_lemmas=GENERIC + ['may fish'])),
    'bugs': ([S('insect'), S('arachnid'), S('myriapod')], dict(drop_lemmas=GENERIC)),
    'herps': ([S('reptile'), S('amphibian', 3)], dict(drop_lemmas=GENERIC)),
    'sea': ([S('fish'), S('cetacean'), S('pinniped'), S('sirenian'), S('crustacean'), S('mollusk'), S('cnidarian'), S('echinoderm'),
             S('sea_turtle'), S('sea_snake'), S('sponge', 4), S('sea_otter')], dict(skip=[S('young_fish')], drop_lemmas=GENERIC)),
    'dogs': ([S('dog')], dict()),
    'animals': ([S('animal')], dict(skip=[S('homo', 2), S('young_mammal'), S('young_bird'), S('young_fish')], drop_lemmas=GENERIC)),
    'trees': ([S('tree')], dict()),
    'flowers': ([S('flower')], dict()),
    'plants': ([S('plant', 2)], dict()),
    'herbs': ([S('herb', 2), S('spice', 2), S('flavorer')], dict(skip=[S('condiment'), S('sauce'), S('sweetener'), S('vinegar'), S('dressing', 1)])),
    'vegetables': ([S('vegetable')], dict()),
    'fruits': ([S('edible_fruit'), S('berry')], dict()),
    'food': ([S('food', 2), S('dish', 2)], dict()),
    'dishes': ([S('dish', 2)], dict()),
    'sweets': ([S('dessert'), S('cake', 3), S('pastry', 2), S('candy'), S('cookie'), S('pudding', 3), S('frozen_dessert')], dict()),
    'baked': ([S('baked_goods')], dict()),
    'instruments': ([S('musical_instrument')], dict()),
    'vehicles': ([S('vehicle')], dict()),
    'tools': ([S('tool')], dict()),
    'clothing': ([S('clothing')], dict()),
    'furniture': ([S('furniture')], dict()),
    'kitchen': ([S('kitchen_utensil'), S('cooking_utensil'), S('tableware'), S('kitchen_appliance'), S('home_appliance'), S('cutlery', 2), S('crockery')], dict()),
    'containers': ([S('container')], dict()),
    'buildings': ([S('building')], dict()),
    'minerals': ([S('mineral'), S('gem', 2), S('gem', 5)], dict()),
    'fabrics': ([S('fabric')], dict()),
    'games': ([S('game'), S('game', 3)], dict()),
    'sports': ([S('sport')], dict()),
    'jobs': ([S('worker'), S('professional'), S('skilled_worker'), S('official'), S('entertainer'), S('artist'), S('creator', 2),
              S('scientist'), S('engineer'), S('athlete')], dict(drop_lemmas=['prostitute', 'call girl', 'working girl', 'streetwalker', 'stripper', 'ecdysiast', 'stripteaser',
              'courtesan', 'concubine', 'madam', 'bawd', 'gigolo', 'drug dealer', 'pusher', 'drug peddler', 'hit man', 'hitman', 'assassin', 'executioner', 'hangman',
              'torturer', 'slaver', 'bootlegger', 'moonshiner', 'whoremaster', 'whoremonger', 'procurer', 'panderer', 'lady of pleasure', 'woman of the street', 'tart', 'hustler'])),
    'feelings': ([S('feeling'), S('emotion')], dict(drop_lemmas=['fetish', 'libido', 'eroticism', 'lust', 'lustfulness', 'lechery', 'concupiscence', 'prurience', 'horniness', 'sexual desire', 'carnal desire', 'passion', 'amorousness', 'sexiness', 'desire to kill'])),
    'colors': ([S('color')], dict()),
    'shapes': ([S('plane_figure'), S('solid', 3), S('closed_curve')], dict()),
    'units': ([S('unit_of_measurement')], dict(skip=[S('monetary_unit')])),
    'currencies': ([S('monetary_unit')], dict()),
    'languages': ([S('natural_language'), S('artificial_language')], dict(proper=True)),
    'body': ([S('body_part')], dict(skip=[S('reproductive_organ'), S('buttocks'), S('genitalia'), S('breast', 2), S('nipple')], drop_lemmas=['buns', 'dorsum', 'foreskin', 'prepuce', 'pubes', 'pubic hair', 'perineum', 'hymen', 'maidenhead', 'labium', 'labia', 'pudendum', 'bush', 'beaver', 'bosom'])),
    'bones': ([S('bone')], dict()),
    'dances': ([S('dance', 3), S('dance', 1)], dict()),
    'boats': ([S('vessel', 2), S('boat'), S('ship')], dict()),
    'waters': ([S('body_of_water')], dict(only_inst=True, proper=True)),
    'subjects': ([S('discipline')], dict(skip=[S('role', 2), S('dancing'), S('musical_performance')])),
}


def build(key):
    roots, kw = CATS[key]
    return entries(roots, **kw)


if __name__ == '__main__':
    import sys as _s
    keys = _s.argv[1:] or list(CATS)
    for k in keys:
        e = build(k)
        n = len(e)
        top = ', '.join(x['names'][0][0] for x in e[:30])
        mid = ', '.join(x['names'][0][0] for x in e[n // 3:n // 3 + 8])
        print(f'== {k} ({n})\n  TOP: {top}\n  MID: {mid}')
