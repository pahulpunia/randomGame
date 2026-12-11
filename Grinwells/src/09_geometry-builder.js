/* ================= GEOMETRY BUILDER ================= */
class GB{
 constructor(){this.v=[];this.ix=[];this.ixFrom=0;this.ixOn=false;this.parts=[];this.m=M4.I();this.st=[];this.tm=new Float32Array(16);this.uv=[0,0,1,1];this.detail=1;}
 // indexed geometry (sculpted parts): plain triangles added since the last indexed batch get indices too
 ixFlush(){const n=this.v.length/12;for(let i=this.ixFrom;i<n;i++)this.ix.push(i);this.ixFrom=n;this.ixOn=true;}
 tex(n){this.uv=ATL.r[n];return this;}
 push(){this.st.push(this.m.slice());return this;}
 pop(){this.m=this.st.pop();return this;}
 tf(x,y,z,ry,rx,rz,s){M4.trs(this.tm,x||0,y||0,z||0,ry||0,rx||0,rz||0,s===undefined?1:s);M4.mul(this.m,this.m,this.tm);return this;}
 t(x,y,z){return this.tf(x,y,z);}
 ry(a){return this.tf(0,0,0,a);}
 rx(a){return this.tf(0,0,0,0,a);}
 rz(a){return this.tf(0,0,0,0,0,a);}
 P(p){const m=this.m,x=p[0],y=p[1],z=p[2];return[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];}
 N(n){const m=this.m,x=n[0],y=n[1],z=n[2],a=[m[0]*x+m[4]*y+m[8]*z,m[1]*x+m[5]*y+m[9]*z,m[2]*x+m[6]*y+m[10]*z],l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];}
 vt(p,n,uv,c,e){const r=this.uv;this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],r[0]+uv[0]*(r[2]-r[0]),r[1]+(1-uv[1])*(r[3]-r[1]),c[0],c[1],c[2],e);}
 tri(a,b,c,ua,ub,uc,col,em,ctr,nrm,cb,cc){const A=this.P(a),B=this.P(b),C=this.P(c);let n;
  if(nrm)n=this.N(nrm);else{const e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const l=Math.hypot(n[0],n[1],n[2]);if(l<1e-12)return;n=[n[0]/l,n[1]/l,n[2]/l];
   if(ctr){const O=this.P(ctr),mx=(A[0]+B[0]+C[0])/3-O[0],my=(A[1]+B[1]+C[1])/3-O[1],mz=(A[2]+B[2]+C[2])/3-O[2];if(n[0]*mx+n[1]*my+n[2]*mz<0)n=[-n[0],-n[1],-n[2]];}}
  this.vt(A,n,ua,col,em);this.vt(B,n,ub,cb||col,em);this.vt(C,n,uc,cc||col,em);}
 quad(a,b,c,d,col,em,ctr,nrm,uv,cols){const U=uv||Q_UV,k=cols||[col,col,col,col];this.tri(a,b,c,U[0],U[1],U[2],k[0],em,ctr,nrm,k[1],k[2]);this.tri(a,c,d,U[0],U[2],U[3],k[0],em,ctr,nrm,k[2],k[3]);return this;}
 box(cx,cy,cz,sx,sy,sz,col,em){const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2,C=[cx,cy,cz];em=em||0;
  this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],col,em,C);this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],col,em,C);
  this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],col,em,C);this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col,em,C);
  this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],col,em,C);this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],col,em,C);return this;}
 // Curved shapes get smooth (per-vertex) normals; detail scales their segment counts (raised for the mascots).
 quadN(a,b,c,d,na,nb,nc,nd,col,em,uv){const U=uv||Q_UV,A=this.P(a),B=this.P(b),C=this.P(c),E=this.P(d),NA=this.N(na),NB=this.N(nb),NC=this.N(nc),NE=this.N(nd);
  this.vt(A,NA,U[0],col,em);this.vt(B,NB,U[1],col,em);this.vt(C,NC,U[2],col,em);this.vt(A,NA,U[0],col,em);this.vt(C,NC,U[2],col,em);this.vt(E,NE,U[3],col,em);return this;}
 cyl(cx,cy,cz,rb,rt,h,seg,col,em,noCap){seg=Math.max(3,Math.round(seg*this.detail));const C=[cx,cy+h/2,cz];em=em||0;const sl=h?(rb-rt)/h:0,nl=Math.hypot(1,sl);
  for(let i=0;i<seg;i++){const a0=i/seg*TAU,a1=(i+1)/seg*TAU,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
   const b0=[cx+rb*c0,cy,cz+rb*s0],b1=[cx+rb*c1,cy,cz+rb*s1],t1=[cx+rt*c1,cy+h,cz+rt*s1],t0=[cx+rt*c0,cy+h,cz+rt*s0],u0=i/seg,u1=(i+1)/seg,n0=[c0/nl,sl/nl,s0/nl],n1=[c1/nl,sl/nl,s1/nl];
   this.quadN(b0,b1,t1,t0,n0,n1,n1,n0,col,em,[[u0,0],[u1,0],[u1,1],[u0,1]]);
   if(!noCap){if(rb>0)this.tri([cx,cy,cz],b1,b0,[.5,.5],[.5+c1/2,.5+s1/2],[.5+c0/2,.5+s0/2],col,em,C);if(rt>0)this.tri([cx,cy+h,cz],t0,t1,[.5,.5],[.5+c0/2,.5+s0/2],[.5+c1/2,.5+s1/2],col,em,C);}}return this;}
 // Rounded box (a superellipsoid): sizes are full extents like box(); e near 0 is boxy, 1 is an ellipsoid.
 sbox(cx,cy,cz,sx,sy,sz,e,col,em,su0,sv0){const su=Math.max(4,Math.round((su0||12)*this.detail)),sv=Math.max(4,Math.round((sv0||10)*this.detail)),rx=sx/2,ry=sy/2,rz=sz/2;em=em||0;
  const S=(w,k)=>Math.sign(w)*Math.pow(Math.abs(w),k),P_=(p,a)=>[cx+rx*S(Math.sin(p),e)*S(Math.cos(a),e),cy+ry*S(Math.cos(p),e),cz+rz*S(Math.sin(p),e)*S(Math.sin(a),e)];
  const N_=(p,a)=>{const x=S(Math.sin(p),2-e)*S(Math.cos(a),2-e)/rx,y=S(Math.cos(p),2-e)/ry,z=S(Math.sin(p),2-e)*S(Math.sin(a),2-e)/rz,l=Math.hypot(x,y,z)||1;return[x/l,y/l,z/l];};
  for(let j=0;j<sv;j++){const q0=j/sv*Math.PI,q1=(j+1)/sv*Math.PI;for(let i=0;i<su;i++){const b0=i/su*TAU,b1=(i+1)/su*TAU;
   this.quadN(P_(q1,b0),P_(q1,b1),P_(q0,b1),P_(q0,b0),N_(q1,b0),N_(q1,b1),N_(q0,b1),N_(q0,b0),col,em,[[i/su,1-(j+1)/sv],[(i+1)/su,1-(j+1)/sv],[(i+1)/su,1-j/sv],[i/su,1-j/sv]]);}}return this;}
 sph(cx,cy,cz,rx,ry,rz,su,sv,col,em){return this.sphB(cx,cy,cz,rx,ry,rz,su,sv,0,Math.PI,0,TAU,col,em);}
 // Part of an ellipsoid: polar angle p0..p1 (0 = top), azimuth a0..a1 (PI/2 = front, +z).
 sphB(cx,cy,cz,rx,ry,rz,su,sv,p0,p1,a0,a1,col,em){su=Math.max(3,Math.round(su*this.detail));sv=Math.max(2,Math.round(sv*this.detail));em=em||0;
  const P_=(p,a)=>[cx+rx*Math.sin(p)*Math.cos(a),cy+ry*Math.cos(p),cz+rz*Math.sin(p)*Math.sin(a)];
  const N_=(p,a)=>{const x=Math.sin(p)*Math.cos(a)/rx,y=Math.cos(p)/ry,z=Math.sin(p)*Math.sin(a)/rz,l=Math.hypot(x,y,z)||1;return[x/l,y/l,z/l];};
  for(let j=0;j<sv;j++){const q0=p0+(p1-p0)*j/sv,q1=p0+(p1-p0)*(j+1)/sv;for(let i=0;i<su;i++){const b0=a0+(a1-a0)*i/su,b1=a0+(a1-a0)*(i+1)/su;
   this.quadN(P_(q1,b0),P_(q1,b1),P_(q0,b1),P_(q0,b0),N_(q1,b0),N_(q1,b1),N_(q0,b1),N_(q0,b0),col,em,[[i/su,1-(j+1)/sv],[(i+1)/su,1-(j+1)/sv],[(i+1)/su,1-j/sv],[i/su,1-j/sv]]);}}return this;}
 tube(pts,rads,seg0,col,em){em=em||0;const seg=Math.max(3,Math.round(seg0*this.detail));for(let k=0;k<pts.length-1;k++){const p0=pts[k],p1=pts[k+1],r0=rads[k],r1=rads[k+1];
   let d=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]];const L=Math.hypot(d[0],d[1],d[2])||1;d=[d[0]/L,d[1]/L,d[2]/L];
   const ax=Math.abs(d[1])<0.9?[0,1,0]:[1,0,0];let u=[d[1]*ax[2]-d[2]*ax[1],d[2]*ax[0]-d[0]*ax[2],d[0]*ax[1]-d[1]*ax[0]];const ul=Math.hypot(u[0],u[1],u[2]);u=[u[0]/ul,u[1]/ul,u[2]/ul];
   const w=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]],C=[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2,(p0[2]+p1[2])/2];
   const Nn=a=>[u[0]*Math.cos(a)+w[0]*Math.sin(a),u[1]*Math.cos(a)+w[1]*Math.sin(a),u[2]*Math.cos(a)+w[2]*Math.sin(a)];
   const R=(p,r,a)=>{const n=Nn(a);return[p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r];};
   for(let i=0;i<seg;i++){const a0=i/seg*TAU,a1=(i+1)/seg*TAU;this.quadN(R(p0,r0,a0),R(p0,r0,a1),R(p1,r1,a1),R(p1,r1,a0),Nn(a0),Nn(a1),Nn(a1),Nn(a0),col,em,[[i/seg,0],[(i+1)/seg,0],[(i+1)/seg,1],[i/seg,1]]);
    if(k===0&&r0>0)this.tri(p0,R(p0,r0,a1),R(p0,r0,a0),[.5,.5],[1,0],[0,0],col,em,C);if(k===pts.length-2&&r1>0)this.tri(p1,R(p1,r1,a0),R(p1,r1,a1),[.5,.5],[1,0],[0,0],col,em,C);}
   if(k>0&&r0>0.012)this.sph(p0[0],p0[1],p0[2],r0,r0,r0,seg0,3,col,em);}return this;}
}
const Q_UV=[[0,0],[1,0],[1,1],[0,1]];
const WG=new GB(),DG=new GB(),FG=new GB();// FG: soft blends where two wall textures meet
function nd(g,p,r,s){return{g:g||null,p:p||[0,0,0],r:r||[0,0,0],s:s===undefined?1:s,kids:[],tint:null,hide:false,glass:false,lm:new Float32Array(16),wm:new Float32Array(16)};}
function D(fn){DG.m=M4.I();DG.st=[];const first=DG.v.length/12,ifirst=DG.ix.length;DG.ixFrom=first;DG.ixOn=false;fn(DG);
 if(!DG.ixOn)return gBounds({first,count:DG.v.length/12-first},first,DG.v.length/12);
 DG.ixFlush();const part={first,vcount:DG.v.length/12-first,ifirst,count:DG.ix.length-ifirst,idx:true};DG.parts.push(part);return gBounds(part,first,DG.v.length/12);}
// a bounding sphere in the node's own space (bc centre, br radius), so the shadow pass can skip parts out of a light's reach
function gBounds(part,a,b){const v=DG.v;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;
 for(let i=a;i<b;i++){const o=i*12,x=v[o],y=v[o+1],z=v[o+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
 if(b>a){part.bc=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];part.br=Math.hypot(x1-x0,y1-y0,z1-z0)/2;}return part;}
const PROPN=[],POWERED=[];
