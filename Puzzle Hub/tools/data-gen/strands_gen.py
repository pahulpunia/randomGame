import sys, json, random, time
sys.path.insert(0,'.')
from dicts import level_set, clean
R, C = 8, 6
NB = [(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
def neighbors(r,c):
    for dr,dc in NB:
        rr,cc = r+dr,c+dc
        if 0<=rr<R and 0<=cc<C: yield rr,cc,dr,dc
def crosses(edges, r,c, rr,cc):
    if r!=rr and c!=cc:
        a=(r,cc); b=(rr,c)
        return (a,b) in edges or (b,a) in edges
    return False
def components(grid):
    seen=set(); comps=[]
    for r in range(R):
        for c in range(C):
            if grid[r][c] is None and (r,c) not in seen:
                st=[(r,c)]; seen.add((r,c)); n=0
                while st:
                    x,y=st.pop(); n+=1
                    for xx,yy,_,_ in neighbors(x,y):
                        if grid[xx][yy] is None and (xx,yy) not in seen:
                            seen.add((xx,yy)); st.append((xx,yy))
                comps.append(n)
    return comps
def feasible(comps, lengths):
    # can lengths be partitioned to exactly fill each component size?
    lengths=sorted(lengths, reverse=True); comps=sorted(comps, reverse=True)
    if sum(comps)!=sum(lengths): return False
    if comps and min(comps) < min(lengths, default=0): return False
    # backtracking assignment
    rem=list(comps)
    def bt(i):
        if i==len(lengths): return all(x==0 for x in rem)
        tried=set()
        for j in range(len(rem)):
            if rem[j]>=lengths[i] and rem[j] not in tried:
                tried.add(rem[j]); rem[j]-=lengths[i]
                ok = (rem[j]==0 or rem[j]>=min(lengths[i+1:], default=99)) and bt(i+1)
                rem[j]+=lengths[i]
                if ok: return True
        return False
    return bt(0)
def walk(grid, edges, start, length, deadline, must_end=None):
    path=[start]; grid[start[0]][start[1]]='#'
    def dfs():
        if time.time()>deadline: return False
        if len(path)==length:
            return must_end is None or must_end(path[-1])
        r,c=path[-1]
        nbs=[(rr,cc) for rr,cc,_,_ in neighbors(r,c) if grid[rr][cc] is None and not crosses(edges,r,c,rr,cc)]
        random.shuffle(nbs)
        # prefer orthogonal moves a bit for readability
        nbs.sort(key=lambda p: (p[0]!=r and p[1]!=c) and random.random()<.5)
        for nb in nbs:
            path.append(nb); grid[nb[0]][nb[1]]='#'; edges.add((path[-2],nb))
            if dfs(): return True
            edges.discard((path[-2],nb)); grid[nb[0]][nb[1]]=None; path.pop()
        return False
    if dfs(): return path
    grid[start[0]][start[1]]=None
    return None
def generate(span, words, seed):
    random.seed(seed)
    for attempt in range(4000):
        grid=[[None]*C for _ in range(R)]; edges=set()
        horiz = len(span) < 8 or random.random()<.6
        if horiz:
            start=(random.randrange(R),0); end=lambda p: p[1]==C-1
        else:
            start=(0,random.randrange(C)); end=lambda p: p[0]==R-1
        sp = walk(grid, edges, start, len(span), time.time()+.05, end)
        if not sp: continue
        if not feasible(components(grid), [len(w) for w in words]): 
            for r,c in sp: grid[r][c]=None
            continue
        placed={'__span__':sp}
        remaining=list(words)
        def fill():
            if not remaining: return True
            # first empty cell in row-major order
            first=next((r,c) for r in range(R) for c in range(C) if grid[r][c] is None)
            opts=list(dict.fromkeys(remaining)); random.shuffle(opts)
            for w in opts:
                for _ in range(6):
                    p = walk(grid, edges, first, len(w), time.time()+.02)
                    if not p: break
                    remaining.remove(w)
                    if feasible(components(grid), [len(x) for x in remaining]) and fill():
                        placed[w]=p; return True
                    remaining.append(w)
                    for a,b in zip(p,p[1:]): edges.discard((a,b))
                    for r,c in p: grid[r][c]=None
            return False
        t0=time.time()
        if fill():
            letters=[['?']*C for _ in range(R)]
            out={}
            for w,p in placed.items():
                word = span if w=='__span__' else w
                for (r,c),ch in zip(p,word): letters[r][c]=ch
                out[word]=[r*C+c for r,c in p]
            return [''.join(row) for row in letters], out
    return None
def find_words(grid, dictionary, exclude):
    trie={}
    for w in dictionary:
        node=trie
        for ch in w: node=node.setdefault(ch,{})
        node['$']=w
    found=set(); g=[row.lower() for row in grid]
    def dfs(r,c,node,seen):
        ch=g[r][c]
        if ch not in node: return
        node=node[ch]
        if '$' in node: found.add(node['$'])
        seen.add((r,c))
        for rr,cc,_,_ in neighbors(r,c):
            if (rr,cc) not in seen: dfs(rr,cc,node,seen)
        seen.discard((r,c))
    for r in range(R):
        for c in range(C): dfs(r,c,trie,set())
    return sorted(w for w in found if w.upper() not in exclude)
content=json.load(open('strands_content.json'))
dictionary=[w for w in clean(level_set(50)) if 4<=len(w)<=12]
out=[]
for i,p in enumerate(content):
    t=time.time()
    res=generate(p['span'], p['words'], 1000+i)
    assert res, p['span']
    grid, placement = res
    bonus=find_words(grid, dictionary, set(placement))
    out.append({'clue':p['clue'],'span':p['span'],'grid':grid,'place':placement,'bonus':bonus})
    print(p['span'], round(time.time()-t,2),'s', len(bonus),'bonus'); print('\n'.join('   '+' '.join(r) for r in grid))
json.dump(out, open('/home/claude/data/strands.json','w'))
