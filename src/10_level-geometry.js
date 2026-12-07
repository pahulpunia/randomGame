/* ================= LEVEL GEOMETRY ================= */
const FLOORTEX=['fCheck','fConc','fKTile','fCarpet','fWood'];
function edgeOf(tx,ty,dx,dz){if(dx===1)return[tx+1,ty+1,tx+1,ty];if(dx===-1)return[tx,ty,tx,ty+1];if(dz===1)return[tx,ty+1,tx+1,ty+1];return[tx+1,ty,tx,ty];}
function faceTex(room,tx,ty,dx,dz){const hsh=((tx*7+ty*13+dx*3+dz*5)%11+11)%11;
 if(room===R_OFFICE)return hsh%3===0?'office':'office2';if(room===R_STAGE)return'stagewall';if(room===R_KITCHEN||room===R_REST)return hsh===4?'tileB':'tile';
 if(room===R_BACK||room===R_GEN||room===R_STORE||room===R_CLOSET)return'metal';return POSTER_AT.get(tx+','+ty+','+dx+','+dz)||'wall';}
// A dozen posters for the public rooms: at least 3.2 m apart, and the same design never twice within 9 m.
const POSTER_AT=new Map();
function placePosters(){const cand=[],KINDS=['posterA','posterB','posterC','posterD'],placed=[];
 for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){if(isOpen(ty*MW+tx))continue;for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=tx+dx,nz=ty+dz;if(nx<0||nz<0||nx>=MW||nz>=MH)continue;
  const j=nz*MW+nx,r=ROOM[j];if(MAP[j]!==0||(r!==R_DINING&&r!==R_WHALL&&r!==R_EHALL))continue;cand.push({tx,ty,dx,dz,x:tx+0.5+dx*0.5,z:ty+0.5+dz*0.5,h:((tx*73+ty*151+dx*7+dz*13)%97+97)%97});}}
 cand.sort((a,b)=>a.h-b.h);
 for(const c of cand){if(placed.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<3.2))continue;
  const k=KINDS.filter(k=>!placed.some(p=>p.k===k&&Math.hypot(p.x-c.x,p.z-c.z)<9)).sort((a,b)=>placed.filter(p=>p.k===a).length-placed.filter(p=>p.k===b).length)[0];
  if(!k)continue;placed.push({...c,k});POSTER_AT.set(c.tx+','+c.ty+','+c.dx+','+c.dz,k);if(placed.length>=12)break;}}
// Where two different wall textures meet (along a wall or round a corner), each side gets a strip of the other one
// fading from 50% at the shared edge to nothing 0.45 m in, so the change is gradual. Drawn blended over the walls.
const WFAM=t=>t.startsWith('poster')||t==='wall'?'wall':t.startsWith('tile')?'tile':t.startsWith('office')?'office':t;
function buildSeams(faces){const at=new Map(),key=(x,z)=>x+','+z,W=0.45,yb=0.42,vb=yb/WALL_H;
 faces.forEach((f,i)=>{for(const end of[0,1]){const k=key(f.e[end*2],f.e[end*2+1]);if(!at.has(k))at.set(k,[]);at.get(k).push({i,end});}});
 const strip=(f,end,tex)=>{const u0=end?1-W:0,u1=end?1:W,a0=end?0:0.5,a1=end?0.5:0,P=u=>[f.e[0]+(f.e[2]-f.e[0])*u,f.e[1]+(f.e[3]-f.e[1])*u],p0=P(u0),p1=P(u1),n=[f.dx,0,f.dz];
  FG.tex(tex);const q=(y0,y1,v0,v1,s0,s1)=>FG.quad([p0[0],y0,p0[1]],[p1[0],y0,p1[1]],[p1[0],y1,p1[1]],[p0[0],y1,p0[1]],null,0,null,n,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],[[a0,s0,0],[a1,s0,0],[a1,s1,0],[a0,s1,0]]);
  q(0,yb,0,vb,.45,1);q(yb,WALL_H,vb,1,1,.72);if(f.top>WALL_H)q(WALL_H,f.top,0.8,1,.72,.45);};
 for(const list of at.values())for(let a=0;a<list.length;a++)for(let b=0;b<list.length;b++){if(a===b)continue;const A=faces[list[a].i],B=faces[list[b].i];
  if(A.fam===B.fam||A.dx*B.dx+A.dz*B.dz<-0.5)continue;if(A.fam==='wall'&&B.fam==='tile')continue;strip(A,list[a].end,B.fam);}}
function buildLevel(){const g=WG,D4=[[1,0],[-1,0],[0,1],[0,-1]],faces=[];placePosters();
 for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx;
  if(isOpen(i)){const h=FH[i];
   const ao=(cx,cz)=>{let s=0;for(const[dx,dz]of[[-1,-1],[0,-1],[-1,0],[0,0]]){const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=MW||z>=MH||!isOpen(z*MW+x))s++;}const v=1-0.16*s;return[v,v,v];};
   const a00=ao(tx,ty),a10=ao(tx+1,ty),a11=ao(tx+1,ty+1),a01=ao(tx,ty+1);
   g.tex(FLOORTEX[FLR[i]]).quad([tx,h,ty+1],[tx+1,h,ty+1],[tx+1,h,ty],[tx,h,ty],null,0,null,[0,1,0],null,[a01,a11,a10,a00]);
   const ch=CH[i];g.tex(ROOM[i]===R_STAGE?'ceilD':'ceil').quad([tx,ch,ty],[tx+1,ch,ty],[tx+1,ch,ty+1],[tx,ch,ty+1],null,0,null,[0,-1,0],null,[a00,a10,a11,a01]);
   for(const[dx,dz]of D4){const nx=tx+dx,nz=ty+dz;if(nx<0||nz<0||nx>=MW||nz>=MH)continue;const j=nz*MW+nx;if(!isOpen(j))continue;const e=edgeOf(tx,ty,dx,dz);
    if(FH[j]<h){const y0=FH[j];g.tex('skirt').quad([e[0],y0,e[1]],[e[2],y0,e[3]],[e[2],h,e[3]],[e[0],h,e[1]],[1,1,1],0,null,[dx,0,dz]);}
    if(CH[j]<ch){const y0=CH[j],cc=[.6,.6,.6];g.tex(ROOM[i]===R_STAGE?'stagewall':'wall').quad([e[0],y0,e[1]],[e[2],y0,e[3]],[e[2],ch,e[3]],[e[0],ch,e[1]],null,0,null,[-dx,0,-dz],[[1,0.8],[0,0.8],[0,1],[1,1]],[cc,cc,[.45,.45,.45],[.45,.45,.45]]);}}
  }else{for(const[dx,dz]of D4){const nx=tx+dx,nz=ty+dz;if(nx<0||nz<0||nx>=MW||nz>=MH)continue;const j=nz*MW+nx;if(!isOpen(j))continue;
    const e=edgeOf(tx,ty,dx,dz),yb=0.42,vb=yb/WALL_H,c0=[.45,.45,.45],c1=[1,1,1],c2=[.72,.72,.72],c3=[.45,.45,.45],top=CH[j];
    const ft=faceTex(ROOM[j],tx,ty,dx,dz);g.tex(ft);faces.push({e,dx,dz,fam:WFAM(ft),top});
    g.quad([e[0],0,e[1]],[e[2],0,e[3]],[e[2],yb,e[3]],[e[0],yb,e[1]],null,0,null,[dx,0,dz],[[0,0],[1,0],[1,vb],[0,vb]],[c0,c0,c1,c1]);
    g.quad([e[0],yb,e[1]],[e[2],yb,e[3]],[e[2],WALL_H,e[3]],[e[0],WALL_H,e[1]],null,0,null,[dx,0,dz],[[0,vb],[1,vb],[1,1],[0,1]],[c1,c1,c2,c2]);
    if(top>WALL_H){if(ft.startsWith('poster'))g.tex('wall');g.quad([e[0],WALL_H,e[1]],[e[2],WALL_H,e[3]],[e[2],top,e[3]],[e[0],top,e[1]],null,0,null,[dx,0,dz],[[0,0.8],[1,0.8],[1,1],[0,1]],[c2,c2,c3,c3]);}}}}
 buildSeams(faces);
 // doors: frames + shutters
 for(const d of DOORS){const x=d.x+0.5,z=d.y+0.5;g.tex('hazard').box(x,0.65,d.y+0.04,0.3,1.3,0.08,[.85,.85,.85]).box(x,0.65,d.y+0.96,0.3,1.3,0.08,[.85,.85,.85]);g.tex('metalp').box(x,1.45,z,0.3,0.3,1.0,[.3,.3,.32]);
  d.node=nd(D(q=>{q.tex('door').box(0,0.65,0,0.07,1.3,0.92,[.9,.9,.9]);}),[x,0,z]);PROPN.push(d.node);}
 // windows
 for(const[tx,ty]of[[13,20],[18,20]]){const x=tx+0.5,C=[.3,.31,.33];g.tex('metalp').box(x,0.275,ty+0.5,0.14,0.55,1.0,C).box(x,1.4,ty+0.5,0.14,0.4,1.0,C).box(x,0.875,ty+0.04,0.14,0.65,0.08,C).box(x,0.875,ty+0.96,0.14,0.65,0.08,C).box(x,0.565,ty+0.5,0.24,0.03,0.92,[.22,.22,.24]);
  const gn=nd(D(q=>{q.tex('white').quad([0,0.58,-0.42],[0,0.58,0.42],[0,1.2,0.42],[0,1.2,-0.42],[.55,.68,.72],0.05,null,[1,0,0]);}),[x,0,ty+0.5]);gn.glass=true;PROPN.push(gn);}}
