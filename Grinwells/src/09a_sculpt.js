/* ================= SCULPTED PARTS ================= */
// The mascots are sculpted rather than assembled: each body part is a signed distance field made of
// soft-blended shapes, turned into a smooth mesh with surface nets. Colour, gloss, fur lumps, ambient
// occlusion and grime are baked into the vertices, so the parts need no texture.
//
// A shape is made by one of the SC functions below and takes an options object:
//   k   blend radius with what came before (0 = hard edge)   c   colour [r,g,b]
//   e   em value (>0 glows, <0 shiny, see the shader)        op  'add' (default), 'cut' or 'paint'
//   f   fur lumps (displacement, world units)                m   colour mottling (0..1, default 0.2)
//   rot [ry,rx,rz] rotation about the shape's centre          soft  edge width of a paint
//   ck  colour blend width (defaults to k)          fn  custom displacement pattern (x,y,z)=>-0.5..0.5, scaled by f
//   fk  how much the displacement pattern darkens the colour (feather edges)
//   op 'and' keeps only what is inside the shape (intersection)
// Shapes are applied in order, so a 'cut' removes everything added before it and later shapes can fill the hole.
const SC=(()=>{
 const V3=(x,y,z)=>[x,y,z];
 // rotation (ry, rx, rz order, like M4.trs) as a 3x3 matrix; shapes use its transpose to go world -> local
 function rot3(ry,rx,rz){const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx),cz=Math.cos(rz),sz=Math.sin(rz);
  // R = Ry * Rx * Rz
  const a=[cz,sz,0,-sz,cz,0,0,0,1],b=[1,0,0,0,cx,sx,0,-sx,cx],c=[cy,0,-sy,0,1,0,sy,0,cy];
  const mul=(p,q)=>{const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++){let s=0;for(let k=0;k<3;k++)s+=p[k*3+j]*q[i*3+k];r[i*3+j]=s;}return r;};
  return mul(c,mul(b,a));}// column-major: r[col*3+row]
 function local(o,cx,cy,cz){if(!o.rot)return null;const m=rot3(o.rot[0]||0,o.rot[1]||0,o.rot[2]||0);
  return(x,y,z)=>{x-=cx;y-=cy;z-=cz;return[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];};}
 function mk(o,d,b){const s={k:0,c:[1,1,1],e:0,op:'add',f:0,m:0.2,soft:0.01,a:1,...o,d,b};if(s.ck===undefined)s.ck=Math.max(s.k,0.004);return s;}
 const R=Math.max;
 return{
  // ellipsoid (iq's distance bound)
  ell(cx,cy,cz,rx,ry,rz,o={}){const L=local(o,cx,cy,cz),m=R(rx,ry,rz);
   return mk(o,(x,y,z)=>{let px,py,pz;if(L)[px,py,pz]=L(x,y,z);else{px=x-cx;py=y-cy;pz=z-cz;}
    const a=px/rx,b=py/ry,c=pz/rz,k0=Math.sqrt(a*a+b*b+c*c),k1=Math.sqrt(a*a/(rx*rx)+b*b/(ry*ry)+c*c/(rz*rz));return k1<1e-9?-Math.min(rx,ry,rz):k0*(k0-1)/k1;},
    [cx-m,cy-m,cz-m,cx+m,cy+m,cz+m]);},
  // sphere-swept line from a (radius ra) to b (radius rb)
  cone(a,b,ra,rb,o={}){const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],l2=bx*bx+by*by+bz*bz,rr=ra-rb,a2=l2-rr*rr,il2=1/l2,sg=Math.sign(rr);
   return mk(o,(x,y,z)=>{const px=x-a[0],py=y-a[1],pz=z-a[2],yv=px*bx+py*by+pz*bz,zv=yv-l2,qx=px*l2-bx*yv,qy=py*l2-by*yv,qz=pz*l2-bz*yv,x2=qx*qx+qy*qy+qz*qz,y2=yv*yv*l2,z2=zv*zv*l2,k=sg*rr*rr*x2;
    if(Math.sign(zv)*a2*z2>k)return Math.sqrt(x2+z2)*il2-rb;if(Math.sign(yv)*a2*y2<k)return Math.sqrt(x2+y2)*il2-ra;return(Math.sqrt(x2*a2*il2)+yv*rr)*il2-ra;},
    [Math.min(a[0]-ra,b[0]-rb),Math.min(a[1]-ra,b[1]-rb),Math.min(a[2]-ra,b[2]-rb),R(a[0]+ra,b[0]+rb),R(a[1]+ra,b[1]+rb),R(a[2]+ra,b[2]+rb)]);},
  // rounded box; sizes are full extents, r = corner radius
  box(cx,cy,cz,sx,sy,sz,r,o={}){const L=local(o,cx,cy,cz),hx=sx/2-r,hy=sy/2-r,hz=sz/2-r,m=Math.hypot(sx,sy,sz)/2;
   return mk(o,(x,y,z)=>{let px,py,pz;if(L)[px,py,pz]=L(x,y,z);else{px=x-cx;py=y-cy;pz=z-cz;}
    const qx=Math.abs(px)-hx,qy=Math.abs(py)-hy,qz=Math.abs(pz)-hz;return Math.hypot(R(qx,0),R(qy,0),R(qz,0))+Math.min(R(qx,R(qy,qz)),0)-r;},
    [cx-m,cy-m,cz-m,cx+m,cy+m,cz+m]);},
  // torus around the local y axis
  ring(cx,cy,cz,Rr,r,o={}){const L=local(o,cx,cy,cz),m=Rr+r;
   return mk(o,(x,y,z)=>{let px,py,pz;if(L)[px,py,pz]=L(x,y,z);else{px=x-cx;py=y-cy;pz=z-cz;}return Math.hypot(Math.hypot(px,pz)-Rr,py)-r;},[cx-m,cy-m,cz-m,cx+m,cy+m,cz+m]);},
  // a bent tube through points with a radius per point
  tube(pts,rads,o={}){const segs=[];for(let i=0;i<pts.length-1;i++)segs.push(SC.cone(pts[i],pts[i+1],rads[i],rads[i+1]));
   const b=[9,9,9,-9,-9,-9];for(const s of segs)for(let j=0;j<3;j++){b[j]=Math.min(b[j],s.b[j]);b[j+3]=R(b[j+3],s.b[j+3]);}
   return mk(o,(x,y,z)=>{let d=1e9;for(const s of segs){const v=s.d(x,y,z);if(v<d)d=v;}return d;},b);},
  // capped cylinder along the local y axis, edges rounded by rr
  cyl(cx,cy,cz,r,hgt,rr,o={}){const L=local(o,cx,cy,cz),m=Math.hypot(r,hgt/2);
   return mk(o,(x,y,z)=>{let px,py,pz;if(L)[px,py,pz]=L(x,y,z);else{px=x-cx;py=y-cy;pz=z-cz;}const dx=Math.hypot(px,pz)-r+rr,dy=Math.abs(py)-hgt/2+rr;return Math.min(R(dx,dy),0)+Math.hypot(R(dx,0),R(dy,0))-rr;},[cx-m,cy-m,cz-m,cx+m,cy+m,cz+m]);},
  // any distance function with its bounding box
  fn(d,b,o={}){return mk(o,d,b);},
  // a painted line on a front surface: distance in the xy plane, only where z > z0
  stroke(pts,r,z0,o={}){const b=[9,9,z0,-9,-9,1];for(const p of pts){b[0]=Math.min(b[0],p[0]-r);b[1]=Math.min(b[1],p[1]-r);b[3]=R(b[3],p[0]+r);b[4]=R(b[4],p[1]+r);}
   return mk(o,(x,y,z)=>{let d=1e9;for(let i=0;i<pts.length-1;i++){const a=pts[i],c=pts[i+1],ex=c[0]-a[0],ey=c[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*ex+(y-a[1])*ey)/(ex*ex+ey*ey))),dx=x-a[0]-ex*t,dy=y-a[1]-ey*t;d=Math.min(d,Math.hypot(dx,dy));}
    return R(d-r,z0-z);},b);},
  V3};
})();

// cheap value noise in [0,1]
function vnoise(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),fx=x-X,fy=y-Y,fz=z-Z,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz);
 const h=(i,j,k)=>{let n=(X+i)*374761393+(Y+j)*668265263+(Z+k)*1442695041;n=(n^(n>>>13))*1274126177;return((n^(n>>>16))>>>0)/4294967296;};
 const a=h(0,0,0)+(h(1,0,0)-h(0,0,0))*u,b=h(0,1,0)+(h(1,1,0)-h(0,1,0))*u,c=h(0,0,1)+(h(1,0,1)-h(0,0,1))*u,d=h(0,1,1)+(h(1,1,1)-h(0,1,1))*u;
 const e=a+(b-a)*v,f=c+(d-c)*v;return e+(f-e)*w;}
// matted fur: lumpy clumps with finer strands on top
// matted fur: soft clumps plus creased (ridged) strands
const furN=(x,y,z)=>vnoise(x*34,y*34,z*34)*0.6+(1-Math.abs(vnoise(x*78+7,y*78,z*78)*2-1))*0.4-0.55;

// overlapping feather shingles in rows around the local y axis, centred on (cx,cz); returns -0.5..0.5
function featherFn(cx,cz,w,hgt){return(x,y,z)=>{const j=vnoise(x*23,y*23,z*23)-0.5,r=y/hgt+j*0.5,row=Math.floor(r),u=Math.atan2(z-cz,x-cx)*0.16/w+(row&1)*0.5+j*0.4,fu=u-Math.floor(u)-0.5,v=r-row+fu*fu*1.6;return(v-Math.floor(v))-0.5;};}
// Mesh a part into g (a GB). o: h cell size, ao strength, dirt (darkening towards y = o.dirtY0), seed.
function sculpt(g,shapes,o={}){
 const h=o.h||0.01,seed=o.seed||0,adds=shapes.filter(s=>s.op==='add'),maxF=Math.max(0,...shapes.map(s=>s.f)),maxK=Math.max(0,...shapes.map(s=>s.k));
 const smin=(a,b,k)=>{if(k<=0)return a<b?a:b;const t=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-t*t*k*0.25;};
 // distance from a point to a shape's bounding box: a cheap lower bound used to skip shapes that can't matter
 const bd=(s,x,y,z)=>{const b=s.b,dx=Math.max(b[0]-x,0,x-b[3]),dy=Math.max(b[1]-y,0,y-b[4]),dz=Math.max(b[2]-z,0,z-b[5]);return Math.sqrt(dx*dx+dy*dy+dz*dz)-s.f;};
 const solid=shapes.filter(s=>s.op!=='paint');
 const D=(x,y,z,useF)=>{let d=1e9,n=0;if(useF&&maxF>0)n=furN(x+seed,y,z);
  for(const s of solid){const dp=()=>s.f&&useF?s.f*(s.fn?s.fn(x,y,z):n):0;
   if(s.op==='add'){if(d<1e8&&bd(s,x,y,z)>d+s.k)continue;d=smin(d,s.d(x,y,z)-dp(),s.k);}
   else if(s.op==='and'){d=-smin(-d,-(s.d(x,y,z)-dp()),s.k);}
   else{if(bd(s,x,y,z)>s.k-d)continue;d=-smin(-d,s.d(x,y,z)-dp(),s.k);}}return d;};
 // full evaluation with colour/em/mottle tracked through the same blends
 const F=(x,y,z)=>{let d=1e9,c=[0,0,0],e=0,m=0,dk=0;const n=maxF>0?furN(x+seed,y,z):0;
  for(const s of shapes){const v=s.d(x,y,z);
   if(s.op==='paint'){const t=Math.min(1,Math.max(0,0.5-v/(2*s.soft)))*s.a;if(t>0){for(let i=0;i<3;i++)c[i]+=(s.c[i]-c[i])*t;if(s.e!==undefined&&s.pe)e+=(s.e-e)*t;if(s.pm!==undefined)m+=(s.pm-m)*t;}continue;}
   const pn=s.fn?s.fn(x,y,z):n,vv=v-(s.f?s.f*pn:0);
   if(s.op==='and'){d=-smin(-d,-vv,s.k);continue;}
   if(s.op==='add'){const t=Math.min(1,Math.max(0,0.5+0.5*(d-vv)/s.ck));d=smin(d,vv,s.k);for(let i=0;i<3;i++)c[i]+=(s.c[i]-c[i])*t;e+=(s.e-e)*t;m+=(s.m-m)*t;dk+=((s.fk?s.fk*(0.5-pn):0)-dk)*t;}
   else{const t=Math.min(1,Math.max(0,0.5-0.5*(d+vv)/s.ck));d=-smin(-d,vv,s.k);if(s.cc){for(let i=0;i<3;i++)c[i]+=(s.cc[i]-c[i])*t;e+=((s.ce||0)-e)*t;m+=(0.05-m)*t;}}}
  if(dk)for(let i=0;i<3;i++)c[i]*=1-dk;return{d,c,e,m};};
 // bounds
 const b=[9,9,9,-9,-9,-9];for(const s of adds)for(let j=0;j<3;j++){b[j]=Math.min(b[j],s.b[j]);b[j+3]=Math.max(b[j+3],s.b[j+3]);}
 const pad=2*h+maxK*0.5+maxF;for(let j=0;j<3;j++){b[j]-=pad;b[j+3]+=pad;}
 const nx=Math.ceil((b[3]-b[0])/h)+1,ny=Math.ceil((b[4]-b[1])/h)+1,nz=Math.ceil((b[5]-b[2])/h)+1,G=new Float32Array(nx*ny*nz),I=(i,j,k)=>(k*ny+j)*nx+i;
 // evaluate in 4x4x4 blocks: a block whose centre is far from the surface just takes the centre's value (only the sign matters there)
 const BS=4,far=Math.sqrt(3)*(BS-1)/2*h*1.6+h+maxF;
 for(let k0=0;k0<nz;k0+=BS)for(let j0=0;j0<ny;j0+=BS)for(let i0=0;i0<nx;i0+=BS){const k1=Math.min(nz,k0+BS),j1=Math.min(ny,j0+BS),i1=Math.min(nx,i0+BS);
  const dc=D(b[0]+(i0+(i1-i0-1)/2)*h,b[1]+(j0+(j1-j0-1)/2)*h,b[2]+(k0+(k1-k0-1)/2)*h,false);
  if(Math.abs(dc)>far){for(let k=k0;k<k1;k++)for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++)G[I(i,j,k)]=dc;continue;}
  for(let k=k0;k<k1;k++)for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){const x=b[0]+i*h,y=b[1]+j*h,z=b[2]+k*h;let d=D(x,y,z,false);if(maxF>0&&Math.abs(d)<maxF*2+h*2)d=D(x,y,z,true);G[I(i,j,k)]=d;}}
 // one vertex per cell that the surface crosses, at the mean of its edge crossings
 const cid=new Int32Array((nx-1)*(ny-1)*(nz-1)).fill(-1),CI=(i,j,k)=>(k*(ny-1)+j)*(nx-1)+i,P=[];
 const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],off=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],v=new Float32Array(8);
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let neg=0;for(let q=0;q<8;q++){v[q]=G[I(i+off[q][0],j+off[q][1],k+off[q][2])];if(v[q]<0)neg++;}
  if(neg===0||neg===8)continue;let sx=0,sy=0,sz=0,c=0;
  for(const[a,e]of E){if((v[a]<0)===(v[e]<0))continue;const t=v[a]/(v[a]-v[e]);sx+=off[a][0]+(off[e][0]-off[a][0])*t;sy+=off[a][1]+(off[e][1]-off[a][1])*t;sz+=off[a][2]+(off[e][2]-off[a][2])*t;c++;}
  cid[CI(i,j,k)]=P.length/3;P.push(b[0]+(i+sx/c)*h,b[1]+(j+sy/c)*h,b[2]+(k+sz/c)*h);}
 // pull each vertex onto the surface and take the normal from the field's gradient
 const nV=P.length/3,N=new Float32Array(nV*3),ep=h*0.3;
 // gradient from four samples on a tetrahedron; its average also estimates the distance at the centre
 for(let q=0;q<nV;q++){let x=P[q*3],y=P[q*3+1],z=P[q*3+2];
  const a=D(x+ep,y-ep,z-ep,true),b2=D(x-ep,y-ep,z+ep,true),c=D(x-ep,y+ep,z-ep,true),e=D(x+ep,y+ep,z+ep,true);
  let gx=a-b2-c+e,gy=-a-b2+c+e,gz=-a+b2-c+e;const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;
  const d=Math.max(-h,Math.min(h,(a+b2+c+e)/4));x-=gx*d;y-=gy*d;z-=gz*d;
  P[q*3]=x;P[q*3+1]=y;P[q*3+2]=z;N[q*3]=gx;N[q*3+1]=gy;N[q*3+2]=gz;}
 // vertex colour: material, mottling, ambient occlusion, grime
 const COL=new Float32Array(nV*3),EM=new Float32Array(nV),aoK=o.ao===undefined?0.8:o.ao,occ=o.occ||[],steps=[0.006,0.016,0.032,0.06];
 const Dao=(x,y,z)=>{let d=D(x,y,z,false);for(const s of occ)d=Math.min(d,s.d(x,y,z));return d;};
 for(let q=0;q<nV;q++){const x=P[q*3],y=P[q*3+1],z=P[q*3+2],nx_=N[q*3],ny_=N[q*3+1],nz_=N[q*3+2],r=F(x,y,z);
  let oc=0,ws=0;for(let s=0;s<steps.length;s++){const t=steps[s],w=1/(s+1);oc+=w*Math.max(0,t-Dao(x+nx_*t,y+ny_*t,z+nz_*t))/t;ws+=w;}
  const ao=1-aoK*Math.min(1,oc/ws*1.6),mt=1+r.m*((vnoise(x*30+seed,y*30,z*30)-0.5)*1.2+(vnoise(x*7,y*7+seed,z*7)-0.5)*0.8);
  const stain=1-(o.stain===undefined?0.3:o.stain)*Math.min(1,Math.max(0,(vnoise(x*5.3+seed*3,y*5.3,z*5.3)-0.58)*6))*Math.min(1,r.m*4);
  const dirt=o.dirtY!==undefined?1-(o.dirt||0.35)*Math.min(1,Math.max(0,(o.dirtY-y)/(o.dirtH||0.3))):1,k=ao*mt*stain*dirt;
  COL[q*3]=r.c[0]*k;COL[q*3+1]=r.c[1]*k;COL[q*3+2]=r.c[2]*k;EM[q]=r.e;}
 // faces: every grid edge that crosses the surface becomes a quad joining the four cells around it
 g.ixFlush();const base=g.v.length/12,UVC=[0.5,0.5];
 for(let q=0;q<nV;q++)g.vt(g.P([P[q*3],P[q*3+1],P[q*3+2]]),g.N([N[q*3],N[q*3+1],N[q*3+2]]),UVC,[COL[q*3],COL[q*3+1],COL[q*3+2]],EM[q]);
 const put=q=>g.ix.push(base+q);
 const quad=(a,b2,c,d,flip)=>{if(a<0||b2<0||c<0||d<0)return;if(flip){const t=b2;b2=d;d=t;}
  const d1=Math.hypot(P[a*3]-P[c*3],P[a*3+1]-P[c*3+1],P[a*3+2]-P[c*3+2]),d2=Math.hypot(P[b2*3]-P[d*3],P[b2*3+1]-P[d*3+1],P[b2*3+2]-P[d*3+2]);
  if(d1<=d2){put(a);put(b2);put(c);put(a);put(c);put(d);}else{put(a);put(b2);put(d);put(b2);put(c);put(d);}};
 let tris=0;const t0=g.ix.length;
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=G[I(i,j,k)]<0;if(a!==(G[I(i+1,j,k)]<0))quad(cid[CI(i,j-1,k-1)],cid[CI(i,j,k-1)],cid[CI(i,j,k)],cid[CI(i,j-1,k)],!a);}
 for(let k=1;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=1;i<nx-1;i++){const a=G[I(i,j,k)]<0;if(a!==(G[I(i,j+1,k)]<0))quad(cid[CI(i-1,j,k-1)],cid[CI(i-1,j,k)],cid[CI(i,j,k)],cid[CI(i,j,k-1)],!a);}
 for(let k=0;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const a=G[I(i,j,k)]<0;if(a!==(G[I(i,j,k+1)]<0))quad(cid[CI(i-1,j-1,k)],cid[CI(i,j-1,k)],cid[CI(i,j,k)],cid[CI(i-1,j,k)],!a);}
 g.ixFrom=g.v.length/12;tris=(g.ix.length-t0)/3;SCULPT_STATS.tris+=tris;SCULPT_STATS.verts+=nV;SCULPT_STATS.parts++;return g;}
const SCULPT_STATS={tris:0,verts:0,parts:0};
