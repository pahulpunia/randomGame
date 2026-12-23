/* ================= BUILD WORLD ================= */
buildLevel();const genLight=buildProps();dressRooms();realProps();
DG.detail=1.7;const SC_T0=performance.now(),MODELS={gus:buildSkinned('gus',[1,.66,.2],0.24),oph:buildOph(),grin:buildSkinned('grin',[1,1,1],0.14),noo:buildNoodles()};SCULPT_STATS.ms=Math.round(performance.now()-SC_T0);DG.detail=1;
const GUARDM=buildGuards();
const BLOB=D(g=>{g.tex('white');for(let i=0;i<14;i++){const a0=i/14*TAU,a1=(i+1)/14*TAU;g.tri([0,0,0],[Math.cos(a1)*0.3,0,Math.sin(a1)*0.3],[Math.cos(a0)*0.3,0,Math.sin(a0)*0.3],[.5,.5],[.5,.5],[.5,.5],[1,1,1],0,null,[0,1,0]);}});
// the building, sorted room by room so only the rooms in view get drawn (16a_view-culling.js)
const WCH=chunkWorld(new Float32Array(WG.v)),WVBO=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,WVBO);gl.bufferData(gl.ARRAY_BUFFER,WCH.data,gl.STATIC_DRAW);const WCOUNT=WG.v.length/12;
const FVBO=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,FVBO);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(FG.v.length?FG.v:[0]),gl.STATIC_DRAW);const FCOUNT=FG.v.length/12;FG.v=null;
const DVBO=gl.createBuffer(),DIBO=gl.createBuffer(),UINT_IX=GL2||!!gl.getExtension('OES_element_index_uint');
if(!UINT_IX){for(const pt of DG.parts){const st=DG.v.length/12;for(let i=0;i<pt.count;i++){const o=DG.ix[pt.ifirst+i]*12;for(let j=0;j<12;j++)DG.v.push(DG.v[o+j]);}pt.first=st;pt.idx=false;}DG.ix=[];}
gl.bindBuffer(gl.ARRAY_BUFFER,DVBO);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(DG.v),gl.STATIC_DRAW);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(DG.ix.length?DG.ix:[0]),gl.STATIC_DRAW);
WG.v=null;DG.v=null;
const PBUF=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,PBUF);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
