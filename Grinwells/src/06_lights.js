/* ================= LIGHTS ================= */
const AMB=[0.012,0.013,0.022],AMB_V=[0.02,0.022,0.034];
const LIGHTS=[
 {x:12.6,z:3.3,h:1.9,c:[0.8,0.36,0.9],r:5.5,f:'flicker',fx:'spot'},{x:18.4,z:3.3,h:1.9,c:[0.85,0.38,0.75],r:5.5,f:'steady',fx:'spot'},
 {x:11.5,z:9.0,h:1.85,c:[0.55,0.44,0.3],r:5.6,f:'steady',fx:'bulb'},{x:19.5,z:9.0,h:1.85,c:[0.55,0.44,0.3],r:5.6,f:'dying',fx:'bulb'},
 {x:3.2,z:9.0,h:0.9,c:[0.26,0.16,0.55],r:4.0,f:'arcade',fx:'none'},{x:26.0,z:2.2,h:1.54,c:[0.38,0.48,0.48],r:4.2,f:'buzz',fx:'tube'},
 {x:12.0,z:16.2,h:1.48,c:[0.5,0.42,0.3],r:3.7,f:'flicker',fx:'bulb'},{x:20.0,z:17.6,h:1.5,c:[0.75,0.05,0.04],r:4.4,f:'pulse',fx:'red'},
 {x:15.24,z:19.47,h:0.8,c:[0.72,0.6,0.4],r:3.6,f:'lamp',fx:'lamp'},{x:16.0,z:19.75,h:0.72,c:[0.1,0.24,0.2],r:2.0,f:'screen',fx:'none'},
 {x:5.0,z:18.4,h:1.45,c:[0.5,0.28,0.07],r:4.6,f:'flicker',fx:'bulb'},{x:5.0,z:2.0,h:1.45,c:[0.38,0.3,0.16],r:3.6,f:'dying',fx:'bulb'},
 {x:28.6,z:7.6,h:0.9,c:[0.07,0.14,0.18],r:2.6,f:'steady',fx:'none'},{x:25.5,z:19.0,h:1.48,c:[0.08,0.09,0.13],r:3.4,f:'dying',fx:'bulb'},
 {x:15.5,z:12.4,h:1.85,c:[0.3,0.26,0.2],r:4.2,f:'flicker',fx:'bulb'},{x:16.0,z:16.2,h:1.45,c:[0.2,0.17,0.1],r:2.6,f:'dying',fx:'bulb'},
 // the office's own ceiling light: bright and steady, so the office is the one well-lit room. It lights you up for
 // anything looking in through the windows (gusSees), it stutters when Gus is close by, and it dies with the power.
 // box: it only reaches inside the office (fading out across the doorways), so none of it spills into the halls.
 {x:16.0,z:21.0,h:1.54,c:[2.0,1.95,1.8],r:5.4,f:'office',fx:'tube',box:[13.9,18.9,18.1,23.1]}];
function losW(x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy),n=Math.ceil(d/0.15);for(let i=1;i<n;i++){const x=x0+dx*i/n,y=y0+dy*i/n;if(!isOpen(Math.floor(y)*MW+Math.floor(x)))return false;}return true;}
for(const L of LIGHTS){L.ph=Math.random()*10;L.off=0;L.cur=1;L.map=new Float32Array(NT);
 for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx;if(!isOpen(i))continue;const d=Math.hypot(tx+.5-L.x,ty+.5-L.z);if(d>=L.r||!losW(L.x,L.z,tx+.5,ty+.5))continue;if(L.box&&(tx+.5<L.box[0]||tx+.5>L.box[2]||ty+.5<L.box[1]||ty+.5>L.box[3]))continue;L.map[i]=Math.pow(1-d/L.r,1.5);}
 const tmp=L.map.slice();for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx;if(isOpen(i))continue;let s=0,n=0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=tx+dx,ny=ty+dy;if(nx<0||ny<0||nx>=MW||ny>=MH)continue;const j=ny*MW+nx;if(isOpen(j)){s+=tmp[j];n++;}}if(n)L.map[i]=s/n;}}
const LR=new Float32Array(NT),LG=new Float32Array(NT),LB=new Float32Array(NT);
let globalLight=1,PO=null,power=100,NOW=0;
function lightMul(L,t,dt){switch(L.f){
 case'flicker':if(L.off>0){L.off-=dt;return 0.06;}if(Math.random()<0.25*dt)L.off=rand(0.05,0.3);return 0.9+0.1*Math.sin(t*13.7+L.ph)*Math.sin(t*7.1+L.ph*2);
 case'buzz':return Math.random()<0.07?0.15:0.88+Math.random()*0.12;
 case'pulse':return 0.5+0.5*Math.sin(t*2.6+L.ph);
 case'dying':if(L.off>0){L.off-=dt;return 0.12;}if(Math.random()<0.6*dt)L.off=rand(0.1,0.6);return 0.6+0.15*Math.sin(t*31+L.ph)+0.1*Math.random();
 case'screen':return 0.85+0.15*Math.random();
 case'arcade':return 0.8+0.2*Math.sin(t*5+L.ph);
 case'office':if(L.off>0){L.off-=dt;return 0.6;}if(Math.random()<0.05*dt)L.off=rand(0.03,0.08);return 1;
 default:return 1;}}
let lampFlick=0;
// Lights near an active Gus stutter as he passes, and the desk lamp flickers when something is at the office.
function updateLights(dt){LR.fill(AMB[0]);LG.fill(AMB[1]);LB.fill(AMB[2]);
 const gx=(STATE==='play'&&GUS&&GUS.state!=='off'&&!GUS.hidden&&!PO)?GUS:null;
 for(const L of LIGHTS){let m0=lightMul(L,NOW,dt)*globalLight*(L.ev===undefined?1:L.ev);
  if(L.gf>0){L.gf-=dt;m0*=0.08;}else if(gx&&L.h>1.3){const d=Math.hypot(L.x-gx.x,L.z-gx.y);if(d<3.4&&Math.random()<dt*4*(1-d/3.4))L.gf=rand(0.04,0.2);}
  if(L.f==='lamp'&&lampFlick>0&&!(L.gf>0)&&Math.random()<dt*7)L.gf=rand(0.03,0.14);
  L.cur=m0;const m=L.cur;if(m<=0.002)continue;const cr=L.c[0]*m,cg=L.c[1]*m,cb=L.c[2]*m,mp=L.map;for(let i=0;i<NT;i++){const v=mp[i];if(v>0){LR[i]+=v*cr;LG[i]+=v*cg;LB[i]+=v*cb;}}}}
// Your eyes adjust to the light where you stand: in the bright office the picture is darkened a little, so the halls
// outside look black; step out and they take a couple of seconds to adjust back (bright adjusts quickly, dark slowly).
let EYE_AD=1;
function eyeAdapt(dt){sampleL(P.x,P.y);const pl=(SR+SG+SB)/3,k=clamp((pl-0.25)/0.6,0,1),tgt=1-0.22*k*k*(3-2*k);
 EYE_AD+=(tgt-EYE_AD)*Math.min(1,dt*(tgt<EYE_AD?3:0.55));return EYE_AD;}
let SR=0,SG=0,SB=0;
function sampleL(x,y){let fx=x-0.5,fy=y-0.5;if(fx<0)fx=0;else if(fx>MW-1.001)fx=MW-1.001;if(fy<0)fy=0;else if(fy>MH-1.001)fy=MH-1.001;
 const ix=fx|0,iy=fy|0,ax=fx-ix,ay=fy-iy,i=iy*MW+ix,w00=(1-ax)*(1-ay),w10=ax*(1-ay),w01=(1-ax)*ay,w11=ax*ay;
 SR=LR[i]*w00+LR[i+1]*w10+LR[i+MW]*w01+LR[i+MW+1]*w11;SG=LG[i]*w00+LG[i+1]*w10+LG[i+MW]*w01+LG[i+MW+1]*w11;SB=LB[i]*w00+LB[i+1]*w10+LB[i+MW]*w01+LB[i+MW+1]*w11;}
