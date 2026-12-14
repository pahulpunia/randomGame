import json, re, os
WL = '/home/claude/vendor/node_modules/wordlist-english/'
LEVELS = [10,20,35,40,50,55,60,70]
_cache = {}
def level_set(maxlv):
    if maxlv in _cache: return _cache[maxlv]
    s = set()
    for lv in LEVELS:
        if lv > maxlv: break
        for v in ('english','american'):
            for w in json.load(open(f'{WL}{v}-words-{lv}.json')):
                if re.fullmatch(r'[a-z]+', w): s.add(w)
    _cache[maxlv] = s
    return s
BAD = set()
for w in json.load(open('/home/claude/vendor/node_modules/naughty-words/en.json')):
    w = w.strip().lower()
    if re.fullmatch(r'[a-z]+', w): BAD.add(w)
# extra exclusions: slurs, crude or grim words not wanted as answers
BAD |= set('''nazi nazis rape raped rapes rapist kill kills killed killer slut sluts whore whores bitch bitches bastard bastards
cunt cunts dick dicks cock cocks prick pricks pussy tits titty boob boobs penis vagina anal anus semen sperm horny porn porno
fag fags faggot dyke dykes homo homos queer spic spics kike kikes chink chinks gook gooks wop wops retard retards
nigger niggers negro negroes coon coons darkie jap japs paki pakis tranny shit shits shitty fuck fucks fucked fucker
crap craps damn damned hell piss pissed arse arses ass asses butt butts turd turds poop poops poopy wank wanks wanker
twat twats bollocks bugger buggers sodomy sodomize orgasm orgasms erotic nude nudes naked sexy sexual dildo dildos
lynch lynched suicide murder murders murdered corpse corpses heroin cocaine meth junkie hooker hookers pimp pimps
incest pedophile molest molested molester abuse abused booze stoned'''.split())
def clean(s):
    return {w for w in s if w not in BAD}
