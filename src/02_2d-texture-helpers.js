/* ================= 2D TEXTURE HELPERS ================= */
const mk=(w,h)=>({w,h,d:new Uint8ClampedArray(w*h*4)});
function px(t,x,y,c){x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=t.w||y>=t.h)return;const i=(y*t.w+x)<<2;t.d[i]=c[0];t.d[i+1]=c[1];t.d[i+2]=c[2];t.d[i+3]=c.length>3?c[3]:255;}
function rect(t,x,y,w,h,c){for(let j=Math.floor(y);j<y+h;j++)for(let i=Math.floor(x);i<x+w;i++)px(t,i,j,c);}
function ell(t,cx,cy,rx,ry,c){for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++)for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry;if(dx*dx+dy*dy<=1)px(t,x,y,c);}}
function line(t,x0,y0,x1,y1,c,th){const n=Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*2)+1;for(let k=0;k<=n;k++){const x=x0+(x1-x0)*k/n,y=y0+(y1-y0)*k/n;if(!th||th<=1)px(t,x,y,c);else ell(t,x,y,th/2,th/2,c);}}
function ptri(t,ax,ay,bx,by,cx,cy,c){const x0=Math.floor(Math.min(ax,bx,cx)),x1=Math.ceil(Math.max(ax,bx,cx)),y0=Math.floor(Math.min(ay,by,cy)),y1=Math.ceil(Math.max(ay,by,cy));const s=(X,Y,x1_,y1_,x2_,y2_)=>(X-x2_)*(y1_-y2_)-(x1_-x2_)*(Y-y2_);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=x+.5,Y=y+.5,d1=s(X,Y,ax,ay,bx,by),d2=s(X,Y,bx,by,cx,cy),d3=s(X,Y,cx,cy,ax,ay);const neg=d1<0||d2<0||d3<0,pos=d1>0||d2>0||d3>0;if(!(neg&&pos))px(t,x,y,c);}}
function dark(t,x,y,f){x=((Math.floor(x)%t.w)+t.w)%t.w;y=Math.floor(y);if(y<0||y>=t.h)return;const i=(y*t.w+x)<<2;t.d[i]*=f;t.d[i+1]*=f;t.d[i+2]*=f;}
function blend(t,x,y,c,a){x=((Math.floor(x)%t.w)+t.w)%t.w;y=Math.floor(y);if(y<0||y>=t.h)return;const i=(y*t.w+x)<<2;t.d[i]+=(c[0]-t.d[i])*a;t.d[i+1]+=(c[1]-t.d[i+1])*a;t.d[i+2]+=(c[2]-t.d[i+2])*a;}
function drips(t,n,len,f){for(let k=0;k<n;k++){const x=Math.floor(sr()*t.w),y0=Math.floor(sr()*t.h*0.45),L=3+Math.floor(sr()*len);for(let j=0;j<L;j++)dark(t,x,y0+j,f+(1-f)*(j/L));}}
function blotch(t,n,rm,f){for(let k=0;k<n;k++){const cx=sr()*t.w,cy=sr()*t.h,r=1+sr()*rm;for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){const d=Math.hypot(x-cx,y-cy)/r;if(d<1&&sr()<1.15-d)dark(t,x,y,f+(1-f)*d);}}}
function nz(t,a){for(let i=0;i<t.w*t.h;i++){const k=i<<2;if(t.d[k+3]!==255)continue;const n=(sr()-.5)*a;t.d[k]+=n;t.d[k+1]+=n;t.d[k+2]+=n;}}
function txt(t,s,x,y,c,sc){sc=sc||1;for(let i=0;i<s.length;i++){const g=FONT[s[i]];if(!g)continue;for(let r=0;r<5;r++)for(let q=0;q<3;q++)if(g.charCodeAt(r*3+q)===49)rect(t,x+(i*4+q)*sc,y+r*sc,sc,sc,c);}}
function fill(t,f){for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++)px(t,x,y,f(x,y,sr()-.5));return t;}
/* photo layers: small CC0 maps from assets/tex (see tools/make-tex.js), never shown raw.
   Each map keeps its luminance L (0..1), mean m, and 3rd/97th percentiles lo/hi. */
const PHOTO=(()=>{const P=TEXPACK(),o={};for(const k in P){const p=P[k],b=atob(p.d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  const N=p.w*p.h,L=new Float32Array(N);let m=0;for(let i=0;i<N;i++){L[i]=(p.c===1?u[i]:u[i*3]*0.299+u[i*3+1]*0.587+u[i*3+2]*0.114)/255;m+=L[i];}
  const s=Float32Array.from(L).sort();o[k]={w:p.w,h:p.h,c:p.c,u,L,m:m/N,lo:s[(N*0.03)|0],hi:s[(N*0.97)|0]};}return o;})();
// map index for texel (x,y) of a w*h texture; o.ox/o.oy shift the map (fractions) so two textures don't share the same stains
function pIdx(p,x,y,w,h,o){const sx=Math.floor((x/w+(o.ox||0))*p.w),sy=Math.floor((y/h+(o.oy||0))*p.h);return(((sy%p.h)+p.h)%p.h)*p.w+(((sx%p.w)+p.w)%p.w);}
function pEach(t,name,o,f){const p=PHOTO[name];if(!p)return t;o=o||{};const y0=o.y0||0,y1=o.y1===undefined?t.h:o.y1;
  for(let y=y0;y<y1;y++)for(let x=0;x<t.w;x++)f(p,pIdx(p,x,y,t.w,t.h,o),(y*t.w+x)<<2);return t;}
// fine detail: scale texels by the map's deviation from its mean
function pDetail(t,name,k,o){return pEach(t,name,o,(p,j,i)=>{const f=clamp(1+k*(p.L[j]-p.m)/p.m,0.3,1.7);t.d[i]*=f;t.d[i+1]*=f;t.d[i+2]*=f;});}
// grime: darken (and optionally tint) where the map is dark
function pGrime(t,name,k,o,tint){return pEach(t,name,o,(p,j,i)=>{const v=1-clamp((p.L[j]-p.lo)/(p.hi-p.lo),0,1),f=1-k*v*v;
  t.d[i]*=f;t.d[i+1]*=f;t.d[i+2]*=f;if(tint){const a=v*v*k*0.6;t.d[i]+=(tint[0]-t.d[i])*a;t.d[i+1]+=(tint[1]-t.d[i+1])*a;t.d[i+2]+=(tint[2]-t.d[i+2])*a;}});}
// a texture from a colour map, graded to a target mean colour; sat scales saturation, con contrast
function pColor(name,w,h,mean,sat,con){const t=mk(w,h),p=PHOTO[name];if(!p){fill(t,()=>mean);return t;}
  const M=[0,0,0],N=p.w*p.h;for(let i=0;i<N;i++)for(let c=0;c<3;c++)M[c]+=p.u[i*3+c]/N;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=pIdx(p,x,y,w,h,{}),c=[0,1,2].map(q=>mean[q]*(1+con*(p.u[j*3+q]-M[q])/M[q])),l=c[0]*0.299+c[1]*0.587+c[2]*0.114;
    px(t,x,y,c.map(v=>clamp(l+(v-l)*sat,0,255)));}return t;}
