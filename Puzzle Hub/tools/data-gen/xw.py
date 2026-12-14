import sys, json, random, time
sys.path.insert(0,'.')
from dicts import level_set, clean
def slots_of(t):
    R=len(t); C=len(t[0]); slots=[]
    for r in range(R):
        c=0
        while c<C:
            if t[r][c]!='#':
                s=c
                while c<C and t[r][c]!='#': c+=1
                slots.append(('A',[(r,x) for x in range(s,c)]))
            else: c+=1
    for c in range(C):
        r=0
        while r<R:
            if t[r][c]!='#':
                s=r
                while r<R and t[r][c]!='#': r+=1
                slots.append(('D',[(x,c) for x in range(s,r)]))
            else: r+=1
    return slots
def validate(t):
    R=len(t); C=len(t[0])
    assert all(len(row)==C for row in t)
    for r in range(R):
        for c in range(C):
            assert t[r][c]==t[R-1-r][C-1-c], ('asym', r, c)
    for d,cells in slots_of(t): assert len(cells)>=3, (d,cells)
class Words:
    def __init__(self, words_scored):
        self.by_len={}; self.idx={}; self.score={}
        for w,s in words_scored.items():
            self.by_len.setdefault(len(w),[]).append(w); self.score[w]=s
        for L,ws in self.by_len.items():
            for w in ws:
                for i,ch in enumerate(w): self.idx.setdefault((L,i,ch),set()).add(w)
    def cands(self, pattern):
        L=len(pattern); res=None
        for i,ch in enumerate(pattern):
            if ch!='.':
                s=self.idx.get((L,i,ch),set())
                res = s if res is None else res & s
                if not res: return set()
        return set(self.by_len.get(L,[])) if res is None else res
def fill(t, W, seed=0, limit=30):
    random.seed(seed)
    R=len(t); C=len(t[0]); g=[list(row) for row in t]
    slots=slots_of(t)
    cell_slots={}
    for i,(d,cells) in enumerate(slots):
        for cell in cells: cell_slots.setdefault(cell,[]).append(i)
    used=set(); assigned={}
    deadline=time.time()+limit
    def pat(i): return ''.join(g[r][c] for r,c in slots[i][1])
    def bt():
        if time.time()>deadline: return False
        best=None; bc=None
        for i in range(len(slots)):
            if i in assigned: continue
            p=pat(i)
            cs=W.cands(p)-used
            if '.' not in p:
                if p in used or p not in W.score: return False
                cs={p}
            if best is None or len(cs)<len(bc): best,bc=i,cs
            if not cs: return False
        if best is None: return True
        cl=sorted(bc, key=lambda w: -W.score[w]*random.random())[:60]
        for w in cl:
            changed=[]
            for (r,c),ch in zip(slots[best][1],w):
                if g[r][c]=='.': g[r][c]=ch; changed.append((r,c))
            ok=True
            for (r,c) in changed:
                for j in cell_slots[(r,c)]:
                    if j!=best and j not in assigned and not (W.cands(pat(j))-used-{w}):
                        ok=False; break
                if not ok: break
            if ok:
                assigned[best]=w; used.add(w)
                if bt(): return True
                del assigned[best]; used.discard(w)
            for r,c in changed: g[r][c]='.'
        return False
    if bt(): return [''.join(row) for row in g]
    return None
def scored(maxlv):
    s={}
    for lv,sc in [(10,10),(20,8),(35,5),(40,3),(50,2),(55,1),(60,.5)]:
        if lv>maxlv: break
        for w in clean(level_set(lv)):
            if 3<=len(w)<=15 and w.upper() not in s: s[w.upper()]=sc
    return s
