/* ================= SCREEN / FBO ================= */
let W=320,H=180,SCALE=1,FBO=null,BLM=null,BEAMT=null,HIMG=null,HB=null;
// W x H is the pixel-art HUD. The 3D view renders at RW x RH, which depends on the picture setting.
let RW=320,RH=180;
// Picture settings. res: 3D lines (0 = same as the HUD, nearest-neighbour upscale). mode picks the post effect.
const GFX={
 clear:{name:'CLEAR',desc:'FULL RESOLUTION, CLEAN IMAGE',res:1080,snap:false,levels:64,grain:0.55,ca:0.4,mode:0},
 vhs:{name:'VHS',desc:'SOFT, SMEARED COLOUR, WORN TAPE',res:360,snap:false,levels:28,grain:1.1,ca:1.3,mode:1},
 cam:{name:'CAMCORDER',desc:'SHARP, GRAINY HANDHELD VIDEO',res:540,snap:false,levels:40,grain:1.7,ca:0.6,mode:2},
 retro:{name:'RETRO',desc:'CHUNKY 240P PIXELS (THE ORIGINAL)',res:0,snap:true,levels:15,grain:1,ca:1,mode:0}};
const GFX_ORDER=['clear','vhs','cam','retro'];
let GFXK=GFX[store.gfx]?store.gfx:'clear',GFXC=GFX[GFXK];
function applyGfx(k,keep){if(!GFX[k])return;GFXK=k;GFXC=GFX[k];if(!keep){store.gfx=k;save();}RES_K=1;resLock=false;resize();}
// Automatic resolution: if the game runs under ~48 fps for three seconds in a row, the 3D view renders at fewer lines
// (85%, 70%, 55%, 45%, then 35%, never below the HUD's own resolution). After a long smooth spell it tries a step back up, and
// if that's slow again it steps down and stays there. Picking a picture style starts over at 100%.
let RES_K=1,resLock=false;const RES_STEPS=[1,0.85,0.7,0.55,0.45,0.35],PERF={acc:0,n:0,slow:0,fast:0,probe:0,skip:2};
function perfTick(raw){if(PERF.hold||!(raw>0)||raw>0.25)return;PERF.acc+=raw;PERF.n++;if(PERF.acc<1)return;const fps=PERF.n/PERF.acc;PERF.acc=0;PERF.n=0;
 if(PERF.skip>0){PERF.skip--;return;}
 if(PERF.probe>0){PERF.probe--;if(fps<48){resStep(1);resLock=true;PERF.probe=0;PERF.slow=0;return;}}
 if(fps<48){PERF.fast=0;if(++PERF.slow>=3){PERF.slow=0;resStep(1);}}
 else if(fps>58.5){PERF.slow=0;if(RES_K<1&&!resLock&&++PERF.fast>=12){PERF.fast=0;if(resStep(-1))PERF.probe=4;}}
 else PERF.slow=PERF.fast=0;}
function resStep(dir){const i=RES_STEPS.indexOf(RES_K),j=clamp(i+dir,0,RES_STEPS.length-1);if(j===i||!GFXC.res)return false;RES_K=RES_STEPS[j];resize();gfxLabels();return true;}
const CUR={x:160,y:90};
function mkTarget(w,h,depth){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);let rb=null;
 let dtex=null;
 // WebGL2: depth in a texture (24 bit), so the flashlight beam (16c_beam.js) can read it; WebGL1: a 16-bit renderbuffer as before
 if(depth&&GL2){dtex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,dtex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,dtex,0);gl.bindTexture(gl.TEXTURE_2D,null);}
 else if(depth){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);return{tex,fb,rb,dtex,w,h};}
function freeTarget(t){if(!t)return;gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb);if(t.rb)gl.deleteRenderbuffer(t.rb);if(t.dtex)gl.deleteTexture(t.dtex);
 if(t.ms){gl.deleteFramebuffer(t.ms.fb);gl.deleteRenderbuffer(t.ms.cr);gl.deleteRenderbuffer(t.ms.dr);}}
// Anti-aliasing on CLEAR (WebGL2, computers): the scene is drawn into a 4x multisampled buffer (FBO.draw) and
// resolved into FBO.tex before bloom and the picture effects (msResolve). Dropped as soon as the automatic resolution
// steps down, and on phones (memory), and in the other picture styles (they're soft or chunky on purpose).
function mkMS(w,h){if(!GL2)return null;const s=Math.min(4,gl.getParameter(gl.MAX_SAMPLES)||0);if(s<2)return null;
 const fb=gl.createFramebuffer(),cr=gl.createRenderbuffer(),dr=gl.createRenderbuffer();
 gl.bindRenderbuffer(gl.RENDERBUFFER,cr);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.RGBA8,w,h);
 gl.bindRenderbuffer(gl.RENDERBUFFER,dr);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,w,h);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,cr);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dr);
 const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 if(!ok){gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(cr);gl.deleteRenderbuffer(dr);return null;}return{fb,cr,dr,s};}
function msResolve(){if(!FBO||!FBO.ms)return;gl.bindFramebuffer(gl.READ_FRAMEBUFFER,FBO.ms.fb);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,FBO.fb);
 gl.blitFramebuffer(0,0,RW,RH,0,0,RW,RH,gl.COLOR_BUFFER_BIT|(FBO.dtex?gl.DEPTH_BUFFER_BIT:0),gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
function makeFBO(){freeTarget(FBO);if(BLM){freeTarget(BLM.a);freeTarget(BLM.b);}if(BEAMT){freeTarget(BEAMT);BEAMT=null;}
 FBO=mkTarget(RW,RH,true);if(FBO.dtex&&GFXC.res)BEAMT=mkTarget(Math.ceil(RW/4),Math.ceil(RH/4),false);FBO.ms=GFXK==='clear'&&GFXC.res&&RES_K>=1&&!TOUCH?mkMS(RW,RH):null;FBO.draw=FBO.ms?FBO.ms.fb:FBO.fb;const bw=Math.ceil(RW/4),bh=Math.ceil(RH/4);BLM={a:mkTarget(bw,bh,false),b:mkTarget(bw,bh,false),w:bw,h:bh};aoTargets();}
// The 3D view renders at roughly 240 lines and is scaled up by a whole number, so every game pixel is the same size on screen.
const TARGET_H=240;
function resize(){const iw=innerWidth||640,ih=innerHeight||360,k=Math.max(1,Math.round(ih/TARGET_H));H=clamp(Math.floor(ih/k),150,320);W=Math.floor(clamp(iw/k,H*1.2,H*2.3)/2)*2;
 const dpr=window.devicePixelRatio||1,cap=GFXC.res?Math.round(Math.min(GFXC.res,Math.round(ih*dpr))*RES_K):0;PERF.skip=2;
 if(cap>H){RH=cap;RW=Math.round(RH*W/H/2)*2;}else{RW=W;RH=H;}
 glc.width=RW;glc.height=RH;glc.style.imageRendering=GFXC.res?'auto':'';hcv.width=W;hcv.height=H;HIMG=hctx.createImageData(W,H);HB=new Uint32Array(HIMG.data.buffer);makeFBO();
 SCALE=Math.min(k,iw/W,ih/H);const st=$('stack');st.style.width=Math.floor(W*SCALE)+'px';st.style.height=Math.floor(H*SCALE)+'px';uiResize(Math.floor(W*SCALE),Math.floor(H*SCALE));
 CUR.x=W/2;CUR.y=H/2;const rot=$('rot');if(rot)rot.style.display=(TOUCH&&ih>iw)?'block':'none';}
