/* ================= PATHING / COLLISION ================= */
const PREV=new Int16Array(NT),QUEUE=new Int16Array(NT),DX4=[1,-1,0,0],DY4=[0,0,1,-1];
function walkable(i,ign){const c=MAP[i];if(c===T_DOOR){if(ign)return true;const d=DOORMAP[i];return d.target===1&&d.open>0.9;}return c===0&&!BLOCK[i];}
function findPath(sx,sy,tx,ty,ign){sx=clamp(sx,0,MW-1);sy=clamp(sy,0,MH-1);tx=clamp(tx,0,MW-1);ty=clamp(ty,0,MH-1);if(sx===tx&&sy===ty)return[];
 const s=sy*MW+sx,g=ty*MW+tx;PREV.fill(-1);PREV[s]=s;let h=0,tl=0;QUEUE[tl++]=s;
 while(h<tl){const i=QUEUE[h++];if(i===g)break;const x=i%MW,y=(i/MW)|0;for(let k=0;k<4;k++){const nx=x+DX4[k],ny=y+DY4[k];if(nx<0||ny<0||nx>=MW||ny>=MH)continue;const j=ny*MW+nx;if(PREV[j]!==-1)continue;if(j!==g&&!walkable(j,ign))continue;PREV[j]=i;QUEUE[tl++]=j;}}
 if(PREV[g]===-1)return null;const path=[];let c=g;while(c!==s){path.push({x:c%MW,y:(c/MW)|0});c=PREV[c];}path.reverse();return path;}
function setPath(a,tx,ty,ign){const p=findPath(a.x|0,a.y|0,tx|0,ty|0,ign);a.path=p||[];return !!p;}
function solidLOS(x,y){const i=(y|0)*MW+(x|0),c=MAP[i];if(c===0||c===T_WIN)return false;if(c===T_DOOR)return DOORMAP[i].open<0.6;return true;}
function los(x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy),n=Math.ceil(d/0.2);for(let i=1;i<n;i++){if(solidLOS(x0+dx*i/n,y0+dy*i/n))return false;}return true;}
function solidAt(x,y){const tx=Math.floor(x),ty=Math.floor(y);if(tx<0||ty<0||tx>=MW||ty>=MH)return true;const c=MAP[ty*MW+tx];if(c===0)return false;if(c===T_DOOR)return DOORMAP[ty*MW+tx].open<0.85;return true;}
function freeCircle(x,y){if(solidAt(x-PR,y-PR)||solidAt(x+PR,y-PR)||solidAt(x-PR,y+PR)||solidAt(x+PR,y+PR))return false;for(const b of COLL){const cx=clamp(x,b.x0,b.x1),cz=clamp(y,b.z0,b.z1);if((x-cx)*(x-cx)+(y-cz)*(y-cz)<PR*PR)return false;}return true;}
function movePlayer(dx,dy){const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/0.08)||1;for(let s=0;s<steps;s++){if(freeCircle(P.x+dx/steps,P.y))P.x+=dx/steps;if(freeCircle(P.x,P.y+dy/steps))P.y+=dy/steps;}}
function solidA(x,y){const i=(y|0)*MW+(x|0),c=MAP[i];if(c===0)return false;if(c===T_DOOR)return DOORMAP[i].open<0.9;return true;}
function moveToward(a,x,y,st){const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);if(d<1e-3)return;const k=Math.min(st,d)/d,nx=a.x+dx*k,ny=a.y+dy*k;if(!solidA(nx,ny)){a.x=nx;a.y=ny;}a.face=Math.atan2(dy,dx);a.moving=true;a.stepAcc+=st;if(a.stepAcc>0.62){a.stepAcc=0;if(a.id==='gus')sfxGusStep(a.x,a.y,1.1);}}
// is there a clear, wide-enough straight run from (x0,y0) to (x1,y1)? (walkable tiles only, no doors)
function clearRun(x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy);if(d<1e-3)return true;const nx=-dy/d*0.3,ny=dx/d*0.3,n=Math.ceil(d/0.2);
 for(let k=1;k<=n;k++){const t=k/n,x=x0+dx*t,y=y0+dy*t;for(const o of[-1,0,1]){const tx=Math.floor(x+nx*o),ty=Math.floor(y+ny*o);if(tx<0||ty<0||tx>=MW||ty>=MH)return false;const i=ty*MW+tx;if(MAP[i]!==0||BLOCK[i])return false;}}return true;}
// The grid path goes tile by tile, which makes a staircase on diagonals. Skip ahead to the furthest node there's a
// straight run to (never past a door, the lurk and bang logic needs those).
function smoothPath(a){let k=0;while(a.path.length>=2&&k<4){const n0=a.path[0],n1=a.path[1];if(MAP[n0.y*MW+n0.x]!==0||MAP[n1.y*MW+n1.x]!==0)break;if(!clearRun(a.x,a.y,n1.x+0.5,n1.y+0.5))break;a.path.shift();k++;}}
function follow(a,dt,sp){if(!a.path||!a.path.length)return'done';smoothPath(a);const n=a.path[0],i=n.y*MW+n.x;
 if(MAP[i]===T_DOOR){const d=DOORMAP[i];if(d.target===0||d.open<0.9){a.bdoor=d;return'blocked';}
  if(a.id==='gus'&&!a.lurked&&inOffice(P.x,P.y)&&a.state!=='charge'){const ch=a.state==='hunt';a.lurked=true;a.state='lurk';a.lurkDoor=d;a.timer=ch?rand(0.45,0.85):rand(NC.gus.lurk[0],NC.gus.lurk[1]);a.lurkDur=a.timer;a.lurkV=ch?0:(Math.random()<0.4?1:0);sfxGrowl(a.x,a.y);return'lurk';}}
 else if(MAP[i]!==0){a.path=[];return'done';}
 const tx=n.x+0.5,ty=n.y+0.5,dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy),st=sp*dt;a.moving=true;if(d>1e-3)a.face=Math.atan2(dy,dx);
 if(d<=st){a.x=tx;a.y=ty;a.path.shift();}else{a.x+=dx/d*st;a.y+=dy/d*st;}
 a.stepAcc+=st;if(a.stepAcc>0.62){a.stepAcc=0;if(a.id==='gus')sfxGusStep(a.x,a.y,(a.state==='hunt'||a.state==='charge')?1.1:0.75);}
 return'moving';}
function relocate(a,minD){const c=FLOORS.filter(i=>{const x=i%MW+.5,y=Math.floor(i/MW)+.5;return!BLOCK[i]&&!inOffice(x,y)&&Math.hypot(x-P.x,y-P.y)>minD&&!los(P.x,P.y,x,y);});const i=c.length?c[Math.floor(Math.random()*c.length)]:FLOORS[0];a.x=i%MW+.5;a.y=Math.floor(i/MW)+.5;a.path=[];}
function emitNoise(x,y,r){NEV={x,y,r,t:0.35};}
