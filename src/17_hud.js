/* ================= HUD (2D overlay) ================= */
const pk=(r,g,b)=>(0xFF000000|(b<<16)|(g<<8)|r)>>>0;
const C={w:pk(230,226,214),g:pk(150,146,138),r:pk(214,40,40),y:pk(226,196,60),gr:pk(90,210,100),k:pk(0,0,0),dk:pk(46,44,42),sh:pk(8,5,5)};
let CLY0=0,CLY1=1e9;
function fillR(x,y,w,h,col){x=Math.round(x);y=Math.round(y);const x0=Math.max(0,x),x1=Math.min(W,x+w),y0=Math.max(0,y,CLY0),y1=Math.min(H,y+h,CLY1);for(let yy=y0;yy<y1;yy++){const r=yy*W;for(let xx=x0;xx<x1;xx++)HB[r+xx]=col;}}
function blendR(x,y,w,h,R,G,B,a){x=Math.round(x);y=Math.round(y);const x0=Math.max(0,x),x1=Math.min(W,x+w),y0=Math.max(0,y),y1=Math.min(H,y+h),A=Math.round(a*255);
 for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const p=yy*W+xx,c=HB[p];if((c>>>24)===0)HB[p]=((A<<24)|(B<<16)|(G<<8)|R)>>>0;else{const r=c&255,g=(c>>8)&255,b=(c>>16)&255;HB[p]=(0xFF000000|((b+(B-b)*a)<<16)|((g+(G-g)*a)<<8)|(r+(R-r)*a))>>>0;}}}
function drawText0(s,x,y,col,sc){for(let i=0;i<s.length;i++){const g=FONT[s[i]]||FONT['?'];for(let r=0;r<5;r++)for(let q=0;q<3;q++)if(g.charCodeAt(r*3+q)===49)fillR(x+i*4*sc+q*sc,y+r*sc,sc,sc,col);}}
function drawText(s,x,y,col,sc,sh){s=String(s).toUpperCase();sc=sc||1;x=Math.round(x);y=Math.round(y);if(sh)drawText0(s,x+sc,y+sc,sh,sc);drawText0(s,x,y,col,sc);}
function drawC(s,y,col,sc,sh){sc=sc||1;drawText(s,(W-textW(String(s),sc))/2,y,col,sc,sh);}
function wrap(s,n){const w=s.split(' '),out=[];let l='';for(const k of w){if((l+' '+k).trim().length>n){out.push(l.trim());l=k;}else l+=' '+k;}if(l.trim())out.push(l.trim());return out;}
function colA(r,g,b,a){return pk((r*a)|0,(g*a)|0,(b*a)|0);}
function blitA(tex,dx,dy,dw,dh,alpha,red){const x0=Math.max(0,Math.floor(dx)),x1=Math.min(W,Math.ceil(dx+dw)),y0=Math.max(0,Math.floor(dy)),y1=Math.min(H,Math.ceil(dy+dh));
 for(let y=y0;y<y1;y++){const ty=Math.floor((y+.5-dy)/dh*tex.h);if(ty<0||ty>=tex.h)continue;for(let x=x0;x<x1;x++){const tx=Math.floor((x+.5-dx)/dw*tex.w);if(tx<0||tx>=tex.w)continue;const i=(ty*tex.w+tx)<<2;if(tex.d[i+3]===0)continue;
  let r=tex.d[i],g=tex.d[i+1],b=tex.d[i+2];if(red){r=r*(1-red*0.25)+red*30;g*=1-red*0.85;b*=1-red*0.85;}const p=y*W+x,c=HB[p];
  if((c>>>24)===0)HB[p]=((Math.round(alpha*255)<<24)|((b|0)<<16)|((g|0)<<8)|(r|0))>>>0;else{const cr=c&255,cg=(c>>8)&255,cb=(c>>16)&255;HB[p]=(0xFF000000|((cb+(b-cb)*alpha)<<16)|((cg+(g-cg)*alpha)<<8)|(cr+(r-cr)*alpha))>>>0;}}}}
function noiseScreen(amt,tint){for(let p=0;p<W*H;p++){const y=(p/W)|0;let v=Math.random()*amt;if(y&1)v*=0.7;v|=0;HB[p]=tint?pk(v,(v*0.9)|0,(v*0.85)|0):pk(v,v,v);}}
function hudFlush(){hctx.putImageData(HIMG,0,0);}
