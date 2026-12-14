"""WordNet 3.1 helpers for building Outlier answer lists."""
import re, math, collections, sys
sys.path.insert(0, '/home/claude/build')
from wordfreq import zipf_frequency
from dicts import BAD

DICT = '/home/claude/vendor2/node_modules/wordnet-db/dict/'
SYN = {}
IDX = {}
SENSE = collections.defaultdict(list)   # lemma -> [(pos, offset, tagcount)]
CAPS = set()                            # lemmas that appear capitalised in some noun synset
GENUS = set()


def _load():
    with open(DICT + 'data.noun', encoding='latin-1') as f:
        for line in f:
            if line.startswith('  '):
                continue
            head, _, gloss = line.partition(' | ')
            p = head.split()
            off = int(p[0]); wcnt = int(p[3], 16)
            words = [p[4 + 2 * i] for i in range(wcnt)]
            k = 4 + 2 * wcnt
            pcnt = int(p[k]); k += 1
            hypo, inst, hyper, ihyper, dom, dmem, mero = [], [], [], [], [], [], []
            for i in range(pcnt):
                sym, o, pos = p[k], int(p[k + 1]), p[k + 2]; k += 4
                if pos != 'n':
                    continue
                if sym == '~': hypo.append(o)
                elif sym == '~i': inst.append(o)
                elif sym == '@': hyper.append(o)
                elif sym == '@i': ihyper.append(o)
                elif sym == ';c': dom.append(o)
                elif sym == '-c': dmem.append(o)
            SYN[off] = {'w': words, 'hypo': hypo, 'inst': inst, 'hyper': hyper, 'ihyper': ihyper,
                        'dom': dom, 'dmem': dmem, 'gloss': gloss.strip()}
            for w in words:
                base = re.sub(r'\(.*\)$', '', w)
                if base[:1].isupper():
                    CAPS.add(base.lower())
                if base.lower().startswith('genus_'):
                    GENUS.add(base[6:].lower())
    with open(DICT + 'index.noun', encoding='latin-1') as f:
        for line in f:
            if line.startswith('  '):
                continue
            p = line.split()
            pcnt = int(p[3])
            IDX[p[0]] = [int(x) for x in p[4 + pcnt + 2:]]
    POS = {'1': 'n', '2': 'v', '3': 'a', '4': 'r', '5': 'a'}
    with open(DICT + 'index.sense', encoding='latin-1') as f:
        for line in f:
            key, off, sno, cnt = line.split()
            lemma, _, rest = key.partition('%')
            SENSE[lemma].append((POS[rest[0]], int(off), int(cnt)))


_load()


def syn(lemma, n=1):
    return IDX[lemma.replace(' ', '_').lower()][n - 1]


def closure(roots, inst=True, hypo=True, skip=()):
    if isinstance(roots, int):
        roots = [roots]
    skipset = set()
    for s in skip:
        skipset |= closure(s, inst=True)
    out, st = set(), list(roots)
    while st:
        o = st.pop()
        if o in out or o in skipset:
            continue
        out.add(o)
        s = SYN[o]
        if hypo: st.extend(s['hypo'])
        if inst: st.extend(s['inst'])
    return out


def show(off):
    s = SYN[off]
    return f"{off} {s['w']} :: {s['gloss'][:90]}"


TAXA = ('genus ', 'family ', 'order ', 'class ', 'phylum ', 'subfamily ', 'suborder ', 'superfamily ', 'tribe ',
        'division ', 'subclass ', 'infraorder ', 'kingdom ', 'subgenus ', 'section ', 'superorder ', 'subphylum ')
HEADS = set('''insect bird seabird fish mammal marsupial reptile amphibian plant tree shrub herb vine fern mollusk mollusc
crustacean snake lizard arthropod invertebrate vertebrate rodent primate ungulate carnivore worm bug animal grass
alga fungus moss liverwort orchid palm conifer bivalve gastropod cephalopod'''.split())
OFFENSIVE = re.compile(r"squaw|nigg|jew(?!el)|gypsy|gipsy|hottentot|kaffir|chinaman|redskin|eskimo|coolie|darkie|darky|pickaninny|wetback|injun|"
                       r"\b(?:negro\w*|sex|sexual|erotic|nude|naked|porn\w*|penis|vagina|vulva|clitoris|testicles?|scrotum|nipples?|breasts?|buttocks?|"
                       r"anus|rectum|genitals?|genitalia|crotch|groin|semen|sperm|condom|tampon|dildo|bra|brassiere|thong|panties|lingerie|g-string|codpiece|"
                       r"bitch\w*|cunt|dick|cock|pussy|tits?|titty|boobs?|ass|arse|butt|piss\w*|shit\w*|crap|fuck\w*|damn\w*|whore\w*|harlot|bastard|"
                       r"hooker|pimp|cocaine|heroin|opium|marijuana|cannabis|hashish|ganja|reefer|meth|methamphetamine|lsd|tobacco|cigar|cigarette|"
                       r"murder\w*|kill|killing|suicide|rape|rapist|corpse|feces|faeces|excrement|urine|vomit|midget|fag|faggot|fags|queer|homo|dyke|"
                       r"lesbo|tranny|retard\w*|spastic|cripple|slave\w*|nazi|hitler|mammy)\b")


def plain_name(w):
    return re.sub(r'\(.*\)$', '', w).replace('_', ' ')


def good_lemma(w, proper=False, offensive=OFFENSIVE):
    s = plain_name(w)
    low = s.lower()
    if len(s) < 2 or len(s) > 30 or re.search(r'[\d().,/:;!?"]', s):
        return None
    toks = re.split(r"[ \-]", low)
    if len(toks) > 4:
        return None
    if any(t in BAD for t in re.split(r"[ \-']", low)):
        return None
    if offensive is not None and offensive.search(low):
        return None
    if low.startswith(TAXA):
        return None
    first = s.split(' ')[0]
    if first[:1].isupper() and first.lower() in GENUS:
        if not proper or ' ' in s:
            return None
    words = s.split(' ')
    if len(words) >= 2 and words[0][:1].isupper() and words[1][:1].islower() and zipf_frequency(words[1].lower(), 'en') < 1.6:
        return None   # Felis catus, Ursus arctos
    if len(words) == 2 and words[0][:1].islower() and re.search(r'(ous|form|id|ine|oid|ate|al)$', words[0]) and words[1].lower() in HEADS:
        return None   # dictyopterous insect, dasyurid marsupial
    if len(words) == 2 and words[1].lower() in ('family', 'genus', 'order'):
        return None
    return s


STOP = set('''a an the and or but if of in on at to for by as is are was were be been am it its this that these those
he she they we you i me my your our their his her him them us up down out over under so no not nor yes all any some each
few more most other such only own same than too very can will just do does did done have has had having may might must
shall should would could one two three four five six seven eight nine ten first last next here there when where why how
what which who whom whose about after again against because before between both during from further into off once
through until while with without above below sent got get let say said see seen'''.split())


def lemma_score(name, off):
    """Rough popularity of `name` used for the sense at `off` (higher = more common)."""
    low = name.lower()
    toks = [t for t in re.split(r"[ \-]", low) if t]
    z = zipf_frequency(low, 'en')
    if len(toks) > 1:
        zt = [zipf_frequency(t, 'en') for t in toks]
        z = min(z, min(zt) - 0.6 * (len(toks) - 1) - (0.8 if min(zt) > 4.0 else 0))
    key = low.replace(' ', '_')
    senses = SENSE.get(key, [])
    amb = False
    mine = sum(c for pos, o, c in senses if pos == 'n' and o == off)
    if len(toks) == 1 and mine == 0 and zipf_frequency(low, 'en') >= 4.5:
        amb = True     # very frequent word, yet this sense never shows up in tagged text
    if low in STOP:
        amb = True
    if len(senses) > 1:
        tot = sum(c for _, _, c in senses)
        share = (mine + 0.3) / (tot + 0.3 * len(senses))
        z += max(math.log10(share), -3.0)
        if share < 0.25 and zipf_frequency(low, 'en') >= 3.0:
            amb = True
    if key in CAPS and name[:1].islower():
        z -= 1.0
        if zipf_frequency(low, 'en') >= 3.0:
            amb = True
    return z, amb


ABBR_OK = set()


def is_abbr(name):
    if name.isupper() and len(name) <= 5:
        return True
    if len(name) <= 2:
        return True
    if len(name) <= 4 and ' ' not in name and not re.search(r'[aeiouy]', name.lower()):
        return True
    if len(name) <= 3 and any(ch.isupper() for ch in name[1:]):
        return True
    if len(name) <= 3 and name.islower() and zipf_frequency(name, 'en') < 3.0:
        return True
    return False


def entries(roots, skip=(), inst=False, only_inst=False, proper=False, include_roots=False, drop_lemmas=(),
            drop_offs=(), generic_penalty=True, offensive=OFFENSIVE, amb_drop=3.8):
    """Return [{'score', 'names': [(name, amb)], 'off'}] sorted best first."""
    if isinstance(roots, int):
        roots = [roots]
    offs = closure(roots, inst=inst or only_inst, skip=skip)
    if only_inst:
        keep = set()
        for o in offs:
            keep.update(SYN[o]['inst'])
        offs &= keep
    if not include_roots:
        offs -= set(roots)
    offs -= set(drop_offs)
    drop = {d.lower() for d in drop_lemmas}
    head_words = set()
    for r in roots:
        for w in SYN[r]['w']:
            head_words.add(plain_name(w).lower().split(' ')[-1])
    res = []
    for o in offs:
        cand = []
        for w in SYN[o]['w']:
            g = good_lemma(w, proper, offensive)
            if not g or g.lower() in drop or any(g.lower() == c[0].lower() for c in cand):
                continue
            sc, amb = lemma_score(g, o)
            z = zipf_frequency(g.lower(), 'en')
            if amb and z >= amb_drop:
                continue            # 'queen' for a bee, 'jack' for a fish: too ambiguous to keep
            ab = is_abbr(g)
            cand.append((g, sc, amb or ab, ab))
        if not cand:
            continue
        full = [c for c in cand if not c[3]] or cand
        best = max(c[1] for c in full)
        cand.sort(key=lambda c: (c[3], c[2], -c[1]))
        names = [(c[0], c[2]) for c in cand][:6]
        if generic_penalty and len(SYN[o]['hypo']) >= 4:
            last = names[0][0].lower().split(' ')[-1]
            anc_heads = set(head_words)
            st, seen = list(SYN[o]['hyper']), set()
            while st:
                a = st.pop()
                if a in seen: continue
                seen.add(a)
                for w in SYN[a]['w']:
                    anc_heads.add(plain_name(w).lower().split(' ')[-1])
                st.extend(SYN[a]['hyper'])
            if ' ' in names[0][0] and last in anc_heads:
                best -= 1.5
        if not proper and ' ' not in names[0][0] and names[0][0][:1].isupper():
            best -= 1.0     # 'Arab' (a horse), 'Angus' (a cow): real, but rarely the answer people mean
        res.append({'score': best, 'names': names, 'off': o})
    res.sort(key=lambda x: (-x['score'], len(x['names'][0][0])))
    return res
