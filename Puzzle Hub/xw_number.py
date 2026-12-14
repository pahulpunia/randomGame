import json, sys
def number(grid):
    R=len(grid); C=len(grid[0]); n=0; across=[]; down=[]; nums={}
    for r in range(R):
        for c in range(C):
            if grid[r][c]=='#': continue
            sa = (c==0 or grid[r][c-1]=='#') and c+1<C and grid[r][c+1]!='#'
            sd = (r==0 or grid[r-1][c]=='#') and r+1<R and grid[r+1][c]!='#'
            if sa or sd:
                n+=1; nums[(r,c)]=n
                if sa:
                    w=''; cc=c
                    while cc<C and grid[r][cc]!='#': w+=grid[r][cc]; cc+=1
                    across.append((n,w))
                if sd:
                    w=''; rr=r
                    while rr<R and grid[rr][c]!='#': w+=grid[rr][c]; rr+=1
                    down.append((n,w))
    return across, down
if __name__=='__main__':
    for g in json.loads(sys.argv[1]):
        a,d=number(g)
        print(g); print('  A:', ' '.join(f'{n}.{w}' for n,w in a)); print('  D:', ' '.join(f'{n}.{w}' for n,w in d))
