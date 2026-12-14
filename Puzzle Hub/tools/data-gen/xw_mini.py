import sys, json, random
sys.path.insert(0,'.')
from xw import *
templates = {
 'corners': ['#....','.....','.....','.....','....#'],
 'corners2': ['....#','.....','.....','.....','#....'],
 'stair': ['##...','#....','.....','....#','...##'],
 'stair2': ['...##','....#','.....','#....','##...'],
 'open': ['.....','.....','.....','.....','.....'],
}
for t in templates.values(): validate(t)
S = scored(35)
# exclude words that are awkward to clue fairly
W = Words(S)
res=[]
seed=1
for name in ['corners','stair','corners2','stair2','corners','stair','corners2','stair2','corners','stair','open','corners2']:
    for k in range(40):
        seed+=1
        g=fill(templates[name], W, seed, limit=4)
        if g:
            words=[ ''.join(g[r][c] for r,c in cells) for d,cells in slots_of(g)]
            avg=sum(S[w] for w in words)/len(words)
            if avg>=6.4 and not any(w.endswith("S") and w[:-1] in S for w in words if len(w)>3)+0>1:
                res.append({'t':name,'grid':g,'words':words,'avg':round(avg,2)}); break
for x in res: print(x['t'], x['avg'], x['grid'], x['words'])
json.dump(res, open('/home/claude/data/minis_raw.json','w'))
