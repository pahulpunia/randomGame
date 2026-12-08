/* ================= ATLAS ================= */
const ATL={S:512,d:new Uint8Array(512*512*4),r:{},px:{}};
(function(){const list=[['wall',texWall()],['posterA',texPoster(0,0)],['posterB',texPoster(1,0)],['posterC',texPoster(2,0)],['posterD',texPoster(3,0)],['tile',texTile(false)],['tileB',texTile(true)],['metal',texMetal()],['office',texOffice(1)],['office2',texOffice(0)],['stagewall',texStageWall()],['door',texDoor()],['curtain',texCurtain()],['skirt',texSkirt()],['banner',texBanner()],
  ['fCheck',fChecker()],['fConc',fConc()],['fKTile',fKTile()],['fCarpet',fCarpet()],['fWood',fWood()],['ceil',ceilT()],['ceilD',ceilD()],['cloth',tCloth()],['card',tCard()],['woodp',tWood()],['metalp',tMetal()],['fur',tFur()],['feather',tFeather()],['suit',tSuit()],
  ['screenG',tScreenG()],['screenB',tScreenB()],['arcadeS',tArcade()],['marquee',tMarquee()],['hazard',tHazard()],['white',tWhite()],['endo',tEndo()],['porcelain',tPorcelain()],['furD',tFurD()],
  ['applause',texApplause()],['pizzabox',tPizzaBox()],['label',tLabel()],['exit',tExit()],['cork',tCork()],['juke',tJuke()],['peg',tPeg()],['prizes',tSignTxt('PRIZES',[70,24,96],[250,215,60])],['change',tSignTxt('CHANGE',[150,20,20],[255,240,200])],['sched',tSched()],['keys',tKeys()],['soda',tSoda()],['menu',tMenu()],['calF',texCalendar(1)],['eotm',texEotm()],['clockF',mk(64,24)],['meterF',mk(64,24)],['drawing',texDrawing(0)]];
 for(const[k,n]of[[0,'posterA'],[1,'posterB'],[2,'posterC'],[3,'posterD']])ATL.px[n]=[list.find(e=>e[0]===n)[1],texPoster(k,1)];
 const arc=list.find(e=>e[0]==='arcadeS')[1],drw=list.find(e=>e[0]==='drawing')[1];ATL.px.arcadeS=[arc,tArcadeHi()];ATL.px.drawing=[drw,texDrawing(1)];
 list.sort((a,b)=>b[1].h-a[1].h);let x=0,y=0,rowH=0;const S=ATL.S;
 for(const[n,t]of list){if(x+t.w>S){x=0;y+=rowH+1;rowH=0;}
  for(let j=0;j<t.h;j++)for(let i=0;i<t.w;i++){const s=(j*t.w+i)*4,d=((y+j)*S+x+i)*4;ATL.d[d]=t.d[s];ATL.d[d+1]=t.d[s+1];ATL.d[d+2]=t.d[s+2];ATL.d[d+3]=255;}
  ATL.r[n]=[(x+0.5)/S,(y+0.5)/S,(x+t.w-0.5)/S,(y+t.h-0.5)/S];ATL.r[n].pix=[x,y,t.w,t.h];x+=t.w+1;rowH=Math.max(rowH,t.h);}
 if(y+rowH>S)console.error('texture atlas overflow');})();
