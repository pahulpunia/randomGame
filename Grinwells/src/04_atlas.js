/* ================= ATLAS ================= */
const ATL={S:512,d:new Uint8Array(512*512*4),r:{},px:{}};
// A texture's pixels as they go into the atlas (alpha 255), plus a one-pixel gutter on the right and below that
// repeats its last column and row: filtered sampling (the sharp-pixel filter on CLEAR, 07_webgl.js) reaches up to half
// a texel past those edges, and would otherwise blend in the empty gap between textures. Also used by swapTex.
function atlasPix(t,x,y){const S=ATL.S,gw=x+t.w<S?1:0,gh=y+t.h<S?1:0,w=t.w+gw,h=t.h+gh,d=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const s=(Math.min(j,t.h-1)*t.w+Math.min(i,t.w-1))*4,o=(j*w+i)*4;d[o]=t.d[s];d[o+1]=t.d[s+1];d[o+2]=t.d[s+2];d[o+3]=255;}
 return{w,h,d};}
(function(){const list=[['wall',texWall()],['posterA',texPoster(0,0)],['posterB',texPoster(1,0)],['posterC',texPoster(2,0)],['posterD',texPoster(3,0)],['tile',texTile(false)],['tileB',texTile(true)],['metal',texMetal()],['office',texOffice(1)],['office2',texOffice(0)],['stagewall',texStageWall()],['door',texDoor()],['curtain',texCurtain()],['skirt',texSkirt()],['banner',texBanner()],
  ['fCheck',fChecker()],['fConc',fConc()],['fKTile',fKTile()],['fCarpet',fCarpet()],['fWood',fWood()],['ceil',ceilT()],['ceilD',ceilD()],['cloth',tCloth()],['card',tCard()],['woodp',tWood()],['metalp',tMetal()],['fur',tFur()],['feather',tFeather()],['suit',tSuit()],
  ['screenG',tScreenG()],['screenB',tScreenB()],['arcadeS',tArcade()],['marquee',tMarquee()],['hazard',tHazard()],['white',tWhite()],['endo',tEndo()],['porcelain',tPorcelain()],['furD',tFurD()],
  ['applause',texApplause()],['pizzabox',tPizzaBox()],['label',tLabel()],['exit',tExit()],['cork',tCork()],['juke',tJuke()],['peg',tPeg()],['prizes',tSignTxt('PRIZES',[70,24,96],[250,215,60])],['change',tSignTxt('CHANGE',[150,20,20],[255,240,200])],['sched',tSched()],['keys',tKeys()],['soda',tSoda()],['menu',tMenu()],['calF',texCalendar(1)],['eotm',texEotm()],['clockF',mk(64,24)],['meterF',mk(64,24)],['drawing',texDrawing(0)]];
 for(const[k,n]of[[0,'posterA'],[1,'posterB'],[2,'posterC'],[3,'posterD']])ATL.px[n]=[list.find(e=>e[0]===n)[1],texPoster(k,1)];
 const arc=list.find(e=>e[0]==='arcadeS')[1],drw=list.find(e=>e[0]==='drawing')[1];ATL.px.arcadeS=[arc,tArcadeHi()];ATL.px.drawing=[drw,texDrawing(1)];
 list.sort((a,b)=>b[1].h-a[1].h);let x=0,y=0,rowH=0;const S=ATL.S;
 for(const[n,t]of list){if(x+t.w>S){x=0;y+=rowH+1;rowH=0;}
  ATL.r[n]=[(x+0.5)/S,(y+0.5)/S,(x+t.w-0.5)/S,(y+t.h-0.5)/S];ATL.r[n].pix=[x,y,t.w,t.h];
  const g=atlasPix(t,x,y);for(let j=0;j<g.h;j++)for(let i=0;i<g.w*4;i++)ATL.d[((y+j)*S+x)*4+i]=g.d[j*g.w*4+i];
  x+=t.w+1;rowH=Math.max(rowH,t.h);}
 if(y+rowH>S)console.error('texture atlas overflow');})();
