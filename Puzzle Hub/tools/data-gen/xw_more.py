import sys, json, random, time
sys.path.insert(0,'.')
from xw import *
BLOCK=set('''UTERI ENEMA HES LORRY DRYS MAMAS EMIR OVERS REARS SHES ANUS ANAL SEMEN NAZI RAPE GORE NAPALM BRA BRAS BOOB TIT TITS PEE POO WEE SEX SEXY
HEROIN OPIUM GUN GUNS RIFLE KILL DIE DIED DIES DEAD DEATH TOMB COFFIN BOMB BOMBS WAR WARS ARMS ISIS ORGY LUST NUDE STD STDS VD AIDS
ERSE ESNE ETUI OLEO ASEA ESTS SSS TORAH KORAN ALLAH JESUS GOD GODS IRS IOU ETAS RHO PSI XIS NUS MUS ETA CHI PHI TAU OHM OHMS MES SNOTS SNOT OCTAL ERST ENS EMS ESS AGINGS LAMS LADES INS DOPED DOPE LAGER ALE ALES BEER BEERS WINE WINES RUM GIN RENAL EDEMA LEA DADO UNSET WASTREL STENTS AORTAS GAMIEST BAREST OBESE FAT FATS UGLY DRUG DRUGS POT TOKE ETH ETHS ELS ERS ESE ENE NNE SSE SSW WSW TSK HMM SHH PST ASS NAZI ORGASM'''.split())
def make(templates, maxlv, minavg, count, limit, seed0, tries=60):
    S={w:s for w,s in scored(maxlv).items() if w not in BLOCK}
    W=Words(S); out=[]; seed=seed0
    for name,t in templates:
        validate(t)
        for k in range(tries):
            seed+=1
            g=fill(t,W,seed,limit=limit)
            if not g: continue
            words=[''.join(g[r][c] for r,c in cells) for d,cells in slots_of(g)]
            avg=sum(S[w] for w in words)/len(words)
            if avg>=minavg:
                out.append({'t':name,'grid':g,'words':words,'avg':round(avg,2)}); print(name,round(avg,2),g,flush=True); break
        if len(out)>=count: break
    return out
mode=sys.argv[1]
if mode=='mini':
    T=[('corners',['#....','.....','.....','.....','....#']),('stair',['##...','#....','.....','....#','...##']),
       ('corners2',['....#','.....','.....','.....','#....']),('stair2',['...##','....#','.....','#....','##...'])]
    res=make(T*4,35,7.2,12,3,int(sys.argv[3]) if len(sys.argv)>3 else 500)
    json.dump(res,open(sys.argv[2] if len(sys.argv)>2 else '/home/claude/data/minis_raw2.json','w'))
elif mode=='midi':
    T=[('m1',['.....#...','.....#...','.........','...#.....','###...###','.....#...','.........','...#.....','...#.....']),
       ('m2',['...#.....','...#.....','.........','.....#...','###...###','...#.....','.........','.....#...','.....#...']),
       ('m3',['#....#...','.....#...','.........','...#.....','...#.#...'.replace('.#.#.','.#.#.'),'.....#...','.........','...#.....','...#....#'])]
    T=[T[0],T[1],T[0],T[1],T[0],T[1]]
    res=make(T*2,40,6.6,10,25,int(sys.argv[3]) if len(sys.argv)>3 else 900,tries=8)
    json.dump(res,open(sys.argv[2] if len(sys.argv)>2 else '/home/claude/data/midis_raw.json','w'))
