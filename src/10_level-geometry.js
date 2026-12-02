/* ================= LEVEL GEOMETRY ================= */
const FLOORTEX=['fCheck','fConc','fKTile','fCarpet','fWood'];
function edgeOf(tx,ty,dx,dz){if(dx===1)return[tx+1,ty+1,tx+1,ty];if(dx===-1)return[tx,ty,tx,ty+1];if(dz===1)return[tx,ty+1,tx+1,ty+1];return[tx+1,ty,tx,ty];}
function faceTex(room,tx,ty,dx,dz){const hsh=((tx*7+ty*13+dx*3+dz*5)%11+11)%11;
 if(room===R_OFFICE)return hsh%3===0?'office':'office2';if(room===R_STAGE)return'stagewall';if(room===R_KITCHEN||room===R_REST)return'tile';
 if(room===R_BACK||room===R_GEN||room===R_STORE||room===R_CLOSET)return'metal';if((room===R_DINING||room===R_WHALL||room===R_EHALL)&&hsh<3)return hsh%2?'posterA':'posterB';return'wall';}
function buildLevel(){const g=WG,D4=[[1,0],[-1,0],[0,1],[0,-1]];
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
    g.tex(faceTex(ROOM[j],tx,ty,dx,dz));
    g.quad([e[0],0,e[1]],[e[2],0,e[3]],[e[2],yb,e[3]],[e[0],yb,e[1]],null,0,null,[dx,0,dz],[[0,0],[1,0],[1,vb],[0,vb]],[c0,c0,c1,c1]);
    g.quad([e[0],yb,e[1]],[e[2],yb,e[3]],[e[2],WALL_H,e[3]],[e[0],WALL_H,e[1]],null,0,null,[dx,0,dz],[[0,vb],[1,vb],[1,1],[0,1]],[c1,c1,c2,c2]);
    if(top>WALL_H)g.quad([e[0],WALL_H,e[1]],[e[2],WALL_H,e[3]],[e[2],top,e[3]],[e[0],top,e[1]],null,0,null,[dx,0,dz],[[0,0.8],[1,0.8],[1,1],[0,1]],[c2,c2,c3,c3]);}}}
 // doors: frames + shutters
 for(const d of DOORS){const x=d.x+0.5,z=d.y+0.5;g.tex('hazard').box(x,0.65,d.y+0.04,0.3,1.3,0.08,[.85,.85,.85]).box(x,0.65,d.y+0.96,0.3,1.3,0.08,[.85,.85,.85]);g.tex('metalp').box(x,1.45,z,0.3,0.3,1.0,[.3,.3,.32]);
  d.node=nd(D(q=>{q.tex('door').box(0,0.65,0,0.07,1.3,0.92,[.9,.9,.9]);}),[x,0,z]);PROPN.push(d.node);}
 // windows
 for(const[tx,ty]of[[13,20],[18,20]]){const x=tx+0.5,C=[.3,.31,.33];g.tex('metalp').box(x,0.275,ty+0.5,0.14,0.55,1.0,C).box(x,1.4,ty+0.5,0.14,0.4,1.0,C).box(x,0.875,ty+0.04,0.14,0.65,0.08,C).box(x,0.875,ty+0.96,0.14,0.65,0.08,C).box(x,0.565,ty+0.5,0.24,0.03,0.92,[.22,.22,.24]);
  const gn=nd(D(q=>{q.tex('white').quad([0,0.58,-0.42],[0,0.58,0.42],[0,1.2,0.42],[0,1.2,-0.42],[.55,.68,.72],0.05,null,[1,0,0]);}),[x,0,ty+0.5]);gn.glass=true;PROPN.push(gn);}}
