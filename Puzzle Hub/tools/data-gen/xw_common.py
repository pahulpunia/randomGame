# Fill crossword grids (mini 5x5, midi 9x9, big 13x13) with common words: the repo's dictionary levels, ranked by
# wordfreq, with blocklists. Used for the December 2026 grids; clues are written by hand into xw_data.py.
# usage: python3 xw_common.py mini|midi|big COUNT SECONDS OUT.json SEED   (big: MINZ=2.4 MAXRUN=7 in the environment)
import sys, json, random, time, re
sys.path.insert(0, '/home/claude/randomgame/Puzzle Hub/tools/data-gen')
sys.path.insert(0, '/home/claude/randomgame/Puzzle Hub')
from xw import slots_of, validate, Words, fill
from dicts import level_set, clean
_src = open('/home/claude/randomgame/Puzzle Hub/tools/data-gen/xw_more.py').read()   # xw_more runs a fill when imported: only take its BLOCK list
BLOCK = set(_src.split("BLOCK=set('''")[1].split("'''")[0].split())
from wordfreq import zipf_frequency
import xw_data as X

mode, count, secs, outp, seed = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], int(sys.argv[5])
maxlv = {'mini': 35, 'midi': 40, 'big': 50}[mode]
minz = {'mini': 3.3, 'midi': 3.0, 'big': float(__import__('os').environ.get('MINZ', '2.4'))}[mode]
EXTRA_BLOCK = set('''ERE ERS ENE ESE NNE SSE SSW WSW ESS ENS EMS OHS AHS EHS UMS HMS TSK SHH PST AAH OOH
EER ERST OER NEER ANEW AREA AERO ETAL ONO OLE ALOE SEA'''.split()) - {'AREA', 'ANEW', 'SEA', 'ALOE', 'AERO'}
EXTRA_BLOCK |= set('''CUM CUMS DIKE DIKES DYKE DYKES EROTIC EROTICA ABORT ABORTS ABORTED ABORTION TASER TASERS TASERED WEAPON WEAPONS
BONED BONER BONERS SEXY NUDE NUDES NAKED STRIP STRIPS STRIPPER ORGY KINKY LUST LUSTY HUMP HUMPS BOOTY BUTT BUTTS
GUN GUNS GUNMAN RIFLE RIFLES PISTOL BULLET BULLETS SHOOT SHOOTS SHOT KILL KILLS KILLER SLAY SLAIN MURDER STAB STABS STABBED
RAPE RAPED SUICIDE CORPSE DEAD DEATH DIED DIES DYING BURIED BURY GRAVE COFFIN TOMB WAR WARS BOMB BOMBS NAZI RIOT RIOTS
DRUG DRUGS DOPE STONED BEER BEERS WINE WINES ALE ALES RUM GIN VODKA LAGER BOOZE DRUNK SINNER SINNERS SIN SINS
DISEASE DISEASES TUMOR CANCER VIRUS POLIO OBESE FAT STUPID IDIOT MORON DUMB HELL DAMN CRAP PEE POO POOP FART PUS
SLUT WHORE HOMO GAY QUEER LESBIAN TRANS NEGRO KIKE SPIC CHINK JAP PAKI GOOK WOP HOOKER PIMP OVA OVUM SPERM SEMEN UTERUS BRA BRAS'''.split())
EXTRA_BLOCK |= set('''BULIMIA BULIMIC ANOREXIA ANOREXIC CYST CYSTS CYSTIC TUMORS FELONY FELON FELONS CRIME CRIMES CRIMINAL TERROR TERRORS TERRORIST
HAG HAGS WIMP WIMPS ILLEGAL ADDICT ADDICTS OVERDOSE INSANE LUNATIC PSYCHO MANIAC RETARD SENILE ARSON THIEF THIEVES ROBBER
LOOTER HOSTAGE KIDNAP POISON TOXIC DEMON SATAN EXORCIST CULT CULTS ENEMA URINE URINAL FECES VOMIT PUKE ACNE SCAB SCABS
BOWEL BOWELS COLON RECTAL ANAL ANUS GROIN NIPPLE NIPPLES BREAST BREASTS SEXUAL SEXES SEX ORAL HOOKUP AFFAIR MISTRESS
DIVORCE DIVORCED WIDOWED ORPHAN ORPHANS SLAVE SLAVES SLAVERY GENOCIDE HOLOCAUST PRISON PRISONS INMATE INMATES JAIL
LEPER LEPERS PLAGUE AILING ILLNESS AUTOPSY MORGUE CASKET HEARSE FUNERAL MORTAL MORTUARY'''.split())
S = {}
for w in clean(level_set(maxlv)):
    W = w.upper()
    if not (3 <= len(W) <= 13) or W in BLOCK or W in EXTRA_BLOCK: continue
    z = zipf_frequency(w, 'en')
    need = minz + (0.5 if len(W) == 3 else 0)
    if z < need: continue
    S[W] = round(z, 2)
print('words', len(S), file=sys.stderr)
W = Words(S)
old = set()
for L in (X.MINIS, X.MIDIS, X.DAILIES):
    for p in L: old.add(tuple(p[0]))
rng = random.Random(seed)

def gen_template(N, target, maxrun):
    def connected(g):
        cells = [(r, c) for r in range(N) for c in range(N) if g[r][c] == '.']
        st = [cells[0]]; seen = {cells[0]}
        while st:
            r, c = st.pop()
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                rr, cc = r + dr, c + dc
                if 0 <= rr < N and 0 <= cc < N and g[rr][cc] == '.' and (rr, cc) not in seen: seen.add((rr, cc)); st.append((rr, cc))
        return len(seen) == len(cells)
    for _ in range(3000):
        g = [['.'] * N for _ in range(N)]
        order = [(r, c) for r in range(N) for c in range(N)]; rng.shuffle(order)
        blacks = 0
        for r, c in order:
            if blacks >= target: break
            if g[r][c] == '#': continue
            g[r][c] = '#'; g[N - 1 - r][N - 1 - c] = '#'
            bad = any(len(cells) < 3 for d, cells in slots_of([''.join(x) for x in g]))
            if bad or not connected(g): g[r][c] = '.'; g[N - 1 - r][N - 1 - c] = '.'; continue
            blacks = sum(row.count('#') for row in g)
        t = [''.join(x) for x in g]
        if all(3 <= len(cells) <= maxrun for d, cells in slots_of(t)) and connected(g) and blacks >= target - 2: return t
    return None

MINI_T = [['#....', '.....', '.....', '.....', '....#'], ['....#', '.....', '.....', '.....', '#....'],
          ['##...', '#....', '.....', '....#', '...##'], ['...##', '....#', '.....', '#....', '##...'],
          ['#...#', '.....', '.....', '.....', '#...#'], ['.....', '.....', '.....', '.....', '.....']]
MIDI_T = [['.....#...', '.....#...', '.........', '...#.....', '###...###', '.....#...', '.........', '...#.....', '...#.....'],
          ['...#.....', '...#.....', '.........', '.....#...', '###...###', '...#.....', '.........', '.....#...', '.....#...'],
          ['#....#...', '.....#...', '.........', '...#.....', '...#.#...', '.....#...', '.........', '...#.....', '...#....#'],
          ['....#....', '....#....', '.........', '##.....##', '...#.#...', '##.....##', '.........', '....#....', '....#....'],
          ['...#.....', '...#.....', '...#.....', '.........', '###...###', '.........', '.....#...', '.....#...', '.....#...']]
out, uses = [], {}
t0 = time.time()
while len(out) < count and time.time() - t0 < secs:
    if mode == 'mini': t = rng.choice(MINI_T)
    elif mode == 'midi': t = rng.choice(MIDI_T)
    else: t = gen_template(13, rng.choice([34, 36, 38]), int(__import__('os').environ.get('MAXRUN', '7')))
    if not t: continue
    try: validate(t)
    except AssertionError: continue
    g = fill(t, W, rng.randrange(10 ** 9), limit={'mini': 3, 'midi': 20, 'big': 60}[mode])
    if not g or tuple(g) in old: continue
    words = [''.join(g[r][c] for r, c in cells) for d, cells in slots_of(g)]
    if any(uses.get(w, 0) >= 2 for w in words): continue
    avg = sum(S[w] for w in words) / len(words)
    if avg < {'mini': 4.4, 'midi': 4.1, 'big': 3.6}[mode]: continue
    for w in words: uses[w] = uses.get(w, 0) + 1
    out.append({'grid': g, 'words': words, 'avg': round(avg, 2)}); old.add(tuple(g))
    print(len(out), round(avg, 2), g, flush=True)
    json.dump(out, open(outp, 'w'))
print('done', len(out), round(time.time() - t0), file=sys.stderr)
