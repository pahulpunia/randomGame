import re, collections
DICT = '/home/claude/vendor2/node_modules/wordnet-db/dict/'
SYN = {}
def load():
    with open(DICT + 'data.noun', encoding='latin-1') as f:
        for line in f:
            if line.startswith('  '): continue
            head, _, gloss = line.partition(' | ')
            p = head.split()
            off = int(p[0]); wcnt = int(p[3], 16)
            words = [p[4 + 2 * i] for i in range(wcnt)]
            k = 4 + 2 * wcnt
            pcnt = int(p[k]); k += 1
            hypo, inst, hyper = [], [], []
            for i in range(pcnt):
                sym, o, pos = p[k], int(p[k + 1]), p[k + 2]; k += 4
                if pos != 'n': continue
                if sym == '~': hypo.append(o)
                elif sym == '~i': inst.append(o)
                elif sym in ('@', '@i'): hyper.append(o)
            SYN[off] = {'w': words, 'hypo': hypo, 'inst': inst, 'hyper': hyper, 'gloss': gloss.strip()}
    idx = {}
    with open(DICT + 'index.noun', encoding='latin-1') as f:
        for line in f:
            if line.startswith('  '): continue
            p = line.split()
            lemma = p[0]; scnt = int(p[2]); pcnt = int(p[3])
            offs = [int(x) for x in p[4 + pcnt + 2:]]
            idx[lemma] = offs
    return idx
IDX = load()
def syn(lemma, n=1):
    return IDX[lemma.replace(' ', '_').lower()][n - 1]
def closure(off, inst=True, hypo=True, skip=()):
    out, st = set(), [off]
    while st:
        o = st.pop()
        if o in out or o in skip: continue
        out.add(o)
        s = SYN[o]
        if hypo: st.extend(s['hypo'])
        if inst: st.extend(s['inst'])
    return out
def show(off): s = SYN[off]; return f"{off} {s['w']} :: {s['gloss'][:90]}"
