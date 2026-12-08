/* ================= INPUT ================= */
let locked=false,noLock=false,dragging=false,lastMX=0,lastMY=0,usedLook=false,pauseOnUnlock=true,lastTouch=-9999;
function look(mx,my){P.a+=mx*0.0026;P.pitch=clamp(P.pitch-my*0.0022,-1.1,1.1);if(Math.abs(mx)+Math.abs(my)>2)usedLook=true;}
function toCanvas(cx,cy){const r=glc.getBoundingClientRect();return{x:(cx-r.left)/r.width*W,y:(cy-r.top)/r.height*H};}
function exitLock(){if(locked&&document.exitPointerLock){pauseOnUnlock=false;document.exitPointerLock();}}
function tryLock(){if(TOUCH||noLock||locked||!glc.requestPointerLock)return;try{const r=glc.requestPointerLock();if(r&&r.catch)r.catch(()=>{noLock=true;});}catch(e){noLock=true;}}
addEventListener('keydown',e=>{if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();const was=keys[e.code];keys[e.code]=true;if(was||e.repeat)return;
 if(STATE==='boot'){bootKey(e.code);return;}if(STATE==='intro'){introAdvance();return;}
 if(STATE==='play'&&!paused){const c=e.code;
  if(c==='KeyF')toggleFlash();else if(c==='KeyE')useAction();else if(c==='Tab'||c==='Space'||c==='KeyC')toggleCams();
  else if(P.role==='m'&&/^Digit[1-3]$/.test(c))netMascKey(c);
  else if(P.cams&&/^Digit[1-9]$/.test(c))selectCam(+c.slice(5)-1);
  else if(P.cams&&(c==='KeyA'||c==='ArrowLeft'))selectCam((P.cam+CAMS.length-1)%CAMS.length);
  else if(P.cams&&(c==='KeyD'||c==='ArrowRight'))selectCam((P.cam+1)%CAMS.length);
  else if(c==='KeyM')skipCall();
  else if(c==='Escape'||c==='KeyP')setPause(true);}
 else if(paused&&(e.code==='Escape'||e.code==='KeyP'))setPause(false);});
addEventListener('keyup',e=>{keys[e.code]=false;});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
glc.addEventListener('mousedown',e=>{if(performance.now()-lastTouch<1200)return;if(STATE!=='play'||paused)return;glc.focus();initAudio();
 if(P.cams){const pt=locked?CUR:toCanvas(e.clientX,e.clientY);camClick(pt.x,pt.y);return;}tryLock();dragging=true;lastMX=e.clientX;lastMY=e.clientY;});
addEventListener('mouseup',()=>{dragging=false;});
addEventListener('mousemove',e=>{if(STATE!=='play'||paused)return;let mx=0,my=0;
 if(locked){mx=e.movementX||0;my=e.movementY||0;}else if(dragging){mx=(e.clientX-lastMX)*1.5;my=(e.clientY-lastMY)*1.5;lastMX=e.clientX;lastMY=e.clientY;}else return;
 if(P.cams){CUR.x=clamp(CUR.x+mx/SCALE,0,W-1);CUR.y=clamp(CUR.y+my/SCALE,0,H-1);return;}look(mx,my);});
document.addEventListener('pointerlockchange',()=>{const was=locked;locked=document.pointerLockElement===glc;if(locked)usedLook=true;if(was&&!locked&&STATE==='play'&&!paused&&pauseOnUnlock)setPause(true);pauseOnUnlock=true;});
document.addEventListener('pointerlockerror',()=>{noLock=true;});
addEventListener('pointerdown',e=>{if(STATE==='boot'){e.preventDefault();bootPointer(e);}else if(STATE==='intro')introAdvance();});
addEventListener('pointerup',()=>{if(STATE==='menu'||STATE==='intro')initAudio();});
addEventListener('pointermove',e=>{menuMouse.x=e.clientX/(innerWidth||1);menuMouse.y=e.clientY/(innerHeight||1);bootHover(e);},{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&STATE==='play'&&!paused&&!NET.live)setPause(true);});
const TS={stick:null,sx:0,sy:0,look:null,lx:0,ly:0},BTNP={},stickEl=$('stick'),knobEl=$('knob');
function touchBtn(k,down){if(k==='watch'){tWatch=down;return;}if(k==='use'){tUse=down;if(down)useAction();}else if(!down)return;else if(k==='light')toggleFlash();else if(k==='cam')toggleCams();else if(k==='run'){tRun=!tRun;updateTouchUI();}else if(k==='pause')setPause(true);else if(k==='skip')skipCall();}
addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;lastTouch=performance.now();initAudio();if(STATE!=='play'||paused)return;
 const tb=e.target&&e.target.closest?e.target.closest('.tb'):null;if(tb){e.preventDefault();BTNP[e.pointerId]=tb.dataset.k;touchBtn(tb.dataset.k,true);return;}
 if(e.target&&e.target.closest&&e.target.closest('.ov'))return;
 if(P.cams){const pt=toCanvas(e.clientX,e.clientY);camClick(pt.x,pt.y);return;}
 if(e.clientX<innerWidth*0.42&&TS.stick===null){TS.stick=e.pointerId;TS.sx=e.clientX;TS.sy=e.clientY;stickEl.style.display='block';stickEl.style.left=e.clientX+'px';stickEl.style.top=e.clientY+'px';knobEl.style.transform='translate(0,0)';}
 else if(TS.look===null){TS.look=e.pointerId;TS.lx=e.clientX;TS.ly=e.clientY;}},{passive:false});
addEventListener('pointermove',e=>{if(e.pointerType==='mouse')return;
 if(e.pointerId===TS.stick){const dx=e.clientX-TS.sx,dy=e.clientY-TS.sy,m=48,l=Math.hypot(dx,dy),k=l>m?m/l:1;stick.x=dx*k/m;stick.y=-dy*k/m;knobEl.style.transform='translate('+(dx*k)+'px,'+(dy*k)+'px)';}
 else if(e.pointerId===TS.look){const dx=e.clientX-TS.lx,dy=e.clientY-TS.ly;TS.lx=e.clientX;TS.ly=e.clientY;if(STATE==='play'&&!paused&&!P.cams)look(dx*2.1,dy*2.1);}},{passive:true});
function endPtr(e){if(e.pointerId===TS.stick){TS.stick=null;stick.x=stick.y=0;stickEl.style.display='none';}if(e.pointerId===TS.look)TS.look=null;if(BTNP[e.pointerId]){touchBtn(BTNP[e.pointerId],false);delete BTNP[e.pointerId];}}
addEventListener('pointerup',endPtr);addEventListener('pointercancel',endPtr);
