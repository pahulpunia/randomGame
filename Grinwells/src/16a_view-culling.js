/* ================= WHAT THE CAMERA CAN SEE ================= */
// The walls go from floor to ceiling, so on the tile map a tile the camera has no straight line to can't be seen.
// Every drawScene casts rays all round the camera over the map (about 1,000, through open tiles until a wall) and
// marks the tiles they reach, plus their neighbours. Then only the rooms, props and mascots on marked tiles are drawn,
// and only the lights that reach a marked tile (their light map, 06_lights.js) are sent to the shader: from the
// office, the rest of the building is skipped. Rays go all round, so turning or tilting the view never shows a gap.
// VIS_ON=false (or F3 overlay key C) draws everything, for comparison.
const VIS=new Uint8Array(NT),VLIST=new Int16Array(NT),VSTAT={tiles:0,rooms:0,props:0,lights:0,mascots:0};let VIS_ON=true,VN=0;
const VROOM=new Uint8Array(32);
function visMark(i){if(VIS[i])return;VIS[i]=1;VLIST[VN++]=i;const r=ROOM[i];if(r>=0)VROOM[r]=1;}
function visCompute(maxD){VIS.fill(0);VROOM.fill(0);VN=0;
 const ex=VIEW.x,ez=VIEW.z,cx=Math.floor(ex),cz=Math.floor(ez),R=Math.min(maxD||40,40);
 if(cx<0||cz<0||cx>=MW||cz>=MH){VIS.fill(1);VROOM.fill(1);VN=0;for(let i=0;i<NT;i++)VLIST[VN++]=i;return;}
 visMark(cz*MW+cx);
 const NR=1024;
 for(let k=0;k<NR;k++){const a=k/NR*TAU,dx=Math.cos(a),dz=Math.sin(a);
  // grid walk (Amanatides-Woo): every tile the ray passes through, until a wall or the fog
  let tx=cx,tz=cz;const sx=dx>0?1:-1,sz=dz>0?1:-1,ddx=Math.abs(1/(dx||1e-9)),ddz=Math.abs(1/(dz||1e-9));
  let mx=(dx>0?tx+1-ex:ex-tx)*ddx,mz=(dz>0?tz+1-ez:ez-tz)*ddz;
  for(;;){if(mx<mz){if(mx>R)break;mx+=ddx;tx+=sx;}else{if(mz>R)break;mz+=ddz;tz+=sz;}
   if(tx<0||tz<0||tx>=MW||tz>=MH)break;const i=tz*MW+tx;visMark(i);if(!isOpen(i))break;}}
 // and every neighbour of a reached tile (things straddle tile edges; a wall's far face is someone else's)
 const n0=VN;for(let q=0;q<n0;q++){const i=VLIST[q],x=i%MW,z=(i-x)/MW;
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Z=z+dz;if(X>=0&&Z>=0&&X<MW&&Z<MH)visMark(Z*MW+X);}}
 VSTAT.tiles=VN;let nr=0;for(let r=0;r<32;r++)nr+=VROOM[r];VSTAT.rooms=nr;}
// is anything within r of (x, z) on a marked tile
function visAt(x,z,r){if(!VIS_ON)return true;const x0=Math.max(0,Math.floor(x-r)),x1=Math.min(MW-1,Math.floor(x+r)),z0=Math.max(0,Math.floor(z-r)),z1=Math.min(MH-1,Math.floor(z+r));
 if(x1<x0||z1<z0)return true;for(let tz=z0;tz<=z1;tz++)for(let tx=x0;tx<=x1;tx++)if(VIS[tz*MW+tx])return true;return false;}
// a top-level prop: its position is in map coordinates; the radius covers its own geometry (big groups always draw)
function visNode(n){if(!VIS_ON)return true;const g=n.g,r=(g&&g.br!==undefined?g.br*(n.s||1):1.2)+0.3;if(r>4)return true;
 const c=g&&g.bc?[n.p[0]+g.bc[0]*(n.s||1),n.p[2]+g.bc[2]*(n.s||1)]:[n.p[0],n.p[2]];return visAt(c[0],c[1],r);}
// does this light reach any marked tile (lights without a light map always count)
function visLight(L){if(!VIS_ON||!L.map)return true;const m=L.map;for(let q=0;q<VN;q++)if(m[VLIST[q]]>0)return true;return false;}
// The building's triangles, sorted room by room (a face belongs to the room it faces), so drawScene draws only the
// rooms that can be seen, the one you're in first. Triangles outside every room go in a chunk that always draws.
function chunkWorld(v){const nt=v.length/36,room=new Int8Array(nt),cnt=new Map(),cen=new Map();
 for(let t=0;t<nt;t++){const o=t*36;const cx=(v[o]+v[o+12]+v[o+24])/3,cz=(v[o+2]+v[o+14]+v[o+26])/3,x=Math.floor(cx+v[o+3]*0.3),z=Math.floor(cz+v[o+5]*0.3);
  const r=x>=0&&z>=0&&x<MW&&z<MH?ROOM[z*MW+x]:-1;room[t]=r;cnt.set(r,(cnt.get(r)||0)+1);
  const c=cen.get(r)||[0,0,0];c[0]+=cx;c[1]+=cz;c[2]++;cen.set(r,c);}
 const order=[...cnt.keys()].sort((a,b)=>a-b),fill=new Map();let acc=0;for(const r of order){fill.set(r,acc);acc+=cnt.get(r);}
 const out=new Float32Array(v.length),chunks=order.map(r=>({room:r,first:fill.get(r)*3,count:cnt.get(r)*3,x:cen.get(r)[0]/cen.get(r)[2],z:cen.get(r)[1]/cen.get(r)[2]}));
 for(let t=0;t<nt;t++){const d=fill.get(room[t]);fill.set(room[t],d+1);out.set(v.subarray?v.subarray(t*36,t*36+36):v.slice(t*36,t*36+36),d*36);}
 return{data:out,chunks};}
// draws the building's chunks that can be seen, nearest room first (fewer hidden pixels get lit)
const WDRAW=[];
function drawWorld(chunks){if(!VIS_ON){gl.drawArrays(gl.TRIANGLES,0,WCOUNT);return;}
 WDRAW.length=0;for(const c of chunks)if(c.room<0||VROOM[c.room])WDRAW.push(c);
 WDRAW.sort((a,b)=>(a.room<0)-(b.room<0)||Math.hypot(a.x-VIEW.x,a.z-VIEW.z)-Math.hypot(b.x-VIEW.x,b.z-VIEW.z));
 for(const c of WDRAW)gl.drawArrays(gl.TRIANGLES,c.first,c.count);}
// for tests and the F3 overlay: window.__view.on = false draws everything
window.__view={get on(){return VIS_ON;},set on(v){VIS_ON=!!v;},stats:VSTAT};
// tests: the player (position x/y, facing a, pitch, flash...) and the game state, to look at fixed views
Object.defineProperty(window.__view,'player',{get(){return P;}});Object.defineProperty(window.__view,'state',{get(){return STATE;}});
