import sys, json, random, time
sys.path.insert(0,'.')
from xw import *
import xw_more
N=int(sys.argv[1]); target=int(sys.argv[2]); maxrun=int(sys.argv[3]); outp=sys.argv[4]; count=int(sys.argv[5])
def runs_ok(g, allow_long=False):
    for d,cells in slots_of(g):
        if len(cells)<3 or len(cells)>maxrun: return False
    return True
def connected(g):
    cells=[(r,c) for r in range(N) for c in range(N) if g[r][c]=='.']
    st=[cells[0]]; seen={cells[0]}
    while st:
        r,c=st.pop()
        for dr,dc in((1,0),(-1,0),(0,1),(0,-1)):
            rr,cc=r+dr,c+dc
            if 0<=rr<N and 0<=cc<N and g[rr][cc]=='.' and (rr,cc) not in seen: seen.add((rr,cc)); st.append((rr,cc))
    return len(seen)==len(cells)
def gen_template(rng):
    for _ in range(2000):
        g=[['.']*N for _ in range(N)]; blacks=0
        order=[(r,c) for r in range(N) for c in range(N)]; rng.shuffle(order)
        for r,c in order:
            if blacks>=target: break
            if g[r][c]=='#': continue
            g[r][c]='#'; g[N-1-r][N-1-c]='#'
            # local check: no run of 1-2 created
            bad=False
            for d,cells in slots_of([''.join(x) for x in g]):
                if len(cells)<3: bad=True; break
            if bad or not connected(g):
                g[r][c]='.'; g[N-1-r][N-1-c]='.'; continue
            blacks=sum(row.count('#') for row in g)
        t=[''.join(x) for x in g]
        if runs_ok(t) and connected(g) and blacks>=target-2: return t
    return None
S={w:s for w,s in scored(50).items() if w not in xw_more.BLOCK}
W=Words(S); rng=random.Random(N*7+target); out=[]
t0=time.time()
while len(out)<count and time.time()-t0<int(sys.argv[6]):
    t=gen_template(rng)
    if not t: continue
    g=fill(t,W,rng.randrange(10**6),limit=40)
    if g:
        words=[''.join(g[r][c] for r,c in cells) for d,cells in slots_of(g)]
        avg=sum(S[w] for w in words)/len(words)
        print(round(avg,2), g, flush=True)
        out.append({'grid':g,'words':words,'avg':avg})
        json.dump(out,open(outp,'w'))
