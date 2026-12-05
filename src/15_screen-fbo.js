/* ================= SCREEN / FBO ================= */
let W=320,H=180,SCALE=1,FBO=null,BLM=null,HIMG=null,HB=null;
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
function applyGfx(k,keep){if(!GFX[k])return;GFXK=k;GFXC=GFX[k];if(!keep){store.gfx=k;save();}resize();}
const CUR={x:160,y:90};
function mkTarget(w,h,depth){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);let rb=null;
 if(depth){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);return{tex,fb,rb,w,h};}
function freeTarget(t){if(!t)return;gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb);if(t.rb)gl.deleteRenderbuffer(t.rb);}
function makeFBO(){freeTarget(FBO);if(BLM){freeTarget(BLM.a);freeTarget(BLM.b);}
 FBO=mkTarget(RW,RH,true);const bw=Math.ceil(RW/4),bh=Math.ceil(RH/4);BLM={a:mkTarget(bw,bh,false),b:mkTarget(bw,bh,false),w:bw,h:bh};}
// The 3D view renders at roughly 240 lines and is scaled up by a whole number, so every game pixel is the same size on screen.
const TARGET_H=240;
function resize(){const iw=innerWidth||640,ih=innerHeight||360,k=Math.max(1,Math.round(ih/TARGET_H));H=clamp(Math.floor(ih/k),150,320);W=Math.floor(clamp(iw/k,H*1.2,H*2.3)/2)*2;
 const dpr=window.devicePixelRatio||1,cap=GFXC.res?Math.min(GFXC.res,Math.round(ih*dpr)):0;
 if(cap>H){RH=cap;RW=Math.round(RH*W/H/2)*2;}else{RW=W;RH=H;}
 glc.width=RW;glc.height=RH;glc.style.imageRendering=GFXC.res?'auto':'';hcv.width=W;hcv.height=H;HIMG=hctx.createImageData(W,H);HB=new Uint32Array(HIMG.data.buffer);makeFBO();
 SCALE=Math.min(k,iw/W,ih/H);const st=$('stack');st.style.width=Math.floor(W*SCALE)+'px';st.style.height=Math.floor(H*SCALE)+'px';uiResize(Math.floor(W*SCALE),Math.floor(H*SCALE));
 CUR.x=W/2;CUR.y=H/2;const rot=$('rot');if(rot)rot.style.display=(TOUCH&&ih>iw)?'block':'none';}
