/* ================= BUILD WORLD ================= */
buildLevel();const genLight=buildProps();
DG.detail=1.7;const MODELS={gus:buildGus(),oph:buildOph(),grin:buildGrin()};DG.detail=1;
const BLOB=D(g=>{g.tex('white');for(let i=0;i<14;i++){const a0=i/14*TAU,a1=(i+1)/14*TAU;g.tri([0,0,0],[Math.cos(a1)*0.3,0,Math.sin(a1)*0.3],[Math.cos(a0)*0.3,0,Math.sin(a0)*0.3],[.5,.5],[.5,.5],[.5,.5],[1,1,1],0,null,[0,1,0]);}});
const WVBO=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,WVBO);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(WG.v),gl.STATIC_DRAW);const WCOUNT=WG.v.length/12;
const DVBO=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,DVBO);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(DG.v),gl.STATIC_DRAW);
WG.v=null;DG.v=null;
const PBUF=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,PBUF);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
