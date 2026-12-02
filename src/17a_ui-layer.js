/* ================= UI LAYER (screen resolution) ================= */
// A second 2D canvas at the display's real resolution, used for the in-game HUD and the camera screen,
// so text and lines stay small and sharp while the 3D view stays chunky. Everything here is in device pixels.
const ucv=$('ui'),uctx=ucv.getContext('2d');let UIU=3,UDPR=1,uiUsed=false;
function uiResize(cssW,cssH){UDPR=Math.min(window.devicePixelRatio||1,3);ucv.width=Math.max(1,Math.round(cssW*UDPR));ucv.height=Math.max(1,Math.round(cssH*UDPR));
 UIU=Math.max(2,Math.round(UDPR*Math.max(2,cssH/330)));uctx.imageSmoothingEnabled=false;}
function uiClear(){uctx.setTransform(1,0,0,1,0,0);uctx.globalAlpha=1;uctx.clearRect(0,0,ucv.width,ucv.height);uiUsed=false;}
function uGlyphs(s,x,y,u){uctx.beginPath();for(let i=0;i<s.length;i++){const g=FONT[s[i]]||FONT['?'];for(let r=0;r<5;r++)for(let q=0;q<3;q++)if(g.charCodeAt(r*3+q)===49)uctx.rect(x+(i*4+q)*u,y+r*u,u,u);}uctx.fill();}
// Pixel-font text. align: undefined (left), 'c' or 'r'. Returns the width.
function uText(s,x,y,col,u,align,alpha,shadow){s=String(s).toUpperCase();u=u||UIU;const w=(s.length*4-1)*u;if(align==='c')x-=w/2;else if(align==='r')x-=w;x=Math.round(x);y=Math.round(y);
 uctx.globalAlpha=alpha==null?1:alpha;if(shadow!==false){uctx.fillStyle='rgba(0,0,0,0.7)';const o=Math.max(1,Math.round(u/2));uGlyphs(s,x+o,y+o,u);}uctx.fillStyle=col;uGlyphs(s,x,y,u);uctx.globalAlpha=1;return w;}
function uBox(x,y,w,h,col,alpha){uctx.globalAlpha=alpha==null?1:alpha;uctx.fillStyle=col;uctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));uctx.globalAlpha=1;}
function uRound(x,y,w,h,r){uctx.beginPath();uctx.moveTo(x+r,y);uctx.lineTo(x+w-r,y);uctx.quadraticCurveTo(x+w,y,x+w,y+r);uctx.lineTo(x+w,y+h-r);uctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);uctx.lineTo(x+r,y+h);uctx.quadraticCurveTo(x,y+h,x,y+h-r);uctx.lineTo(x,y+r);uctx.quadraticCurveTo(x,y,x+r,y);uctx.closePath();}
