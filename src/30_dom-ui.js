/* ================= DOM UI ================= */
function showOv(id,on){$(id).classList.toggle('show',on);}
function showTouch(on){$('touch').classList.toggle('show',!!(on&&TOUCH));if(!on){TS.stick=null;TS.look=null;stick.x=stick.y=0;stickEl.style.display='none';tUse=false;}}
let lastCamVis=null;
function updateTouchUI(){$('touch').classList.toggle('cams',P.cams);$('tbLight').classList.toggle('on',P.flash);$('tbRun').classList.toggle('on',tRun);$('tbCam').classList.toggle('on',P.cams);}
function updateCamBtn(){const v=STATE==='play'&&inOffice(P.x,P.y)&&!PO;if(v!==lastCamVis){lastCamVis=v;$('tbCam').classList.toggle('hide',!v);}}
function pixCanvas(cv,s,col,extra){const w=textW(s,1)+1,h=extra?8:6;cv.width=w;cv.height=h;const c=cv.getContext('2d');c.clearRect(0,0,w,h);for(let i=0;i<s.length;i++){const g=FONT[s[i]]||FONT['?'];for(let r=0;r<5;r++)for(let q=0;q<3;q++)if(g.charCodeAt(r*3+q)===49){c.fillStyle='#000';c.fillRect(i*4+q+1,r+1,1,1);c.fillStyle=col;c.fillRect(i*4+q,r,1,1);}}if(extra)extra(c);return{w,h};}
function label(btn,s,sc){const cv=document.createElement('canvas');cv.className='pc';const d=pixCanvas(cv,s,'#e6e2d6');const k=innerWidth<700?sc:sc+1;cv.style.width=d.w*k+'px';cv.style.height=d.h*k+'px';btn.textContent='';btn.appendChild(cv);btn.setAttribute('aria-label',s);}
function buildMenu(){
 pixCanvas($('title'),"GRINWELL'S",'#ece6d6',c=>{c.fillStyle='#b01818';for(const[x,h]of[[1,2],[13,3],[22,2],[30,3],[37,1]])c.fillRect(x,5,1,h);});
 pixCanvas($('subtitle'),'NIGHT SHIFT','#c82828');pixCanvas($('pauseTitle'),'PAUSED','#e6e2d6');
 label($('bNew'),'NEW GAME',4);label($('bCont'),'CONTINUE NIGHT '+store.night,4);label($('bHelp'),'HOW TO PLAY',4);label($('bBack'),'BACK',3);label($('bResume'),'RESUME',4);label($('bQuit'),'QUIT TO MENU',4);
 $('bCont').disabled=store.night<=1;
 $('helpKeys').innerHTML=TOUCH?'<b>Left thumb</b>: drag to walk. <b>Right thumb</b>: drag to look.<br><b>USE</b>: doors (hold it at the generator). <b>LIGHT</b>: flashlight. <b>RUN</b>: sprint on/off. <b>CAM</b>: security cameras (only in the office); tap a number to switch.':
  '<b>WASD</b> walk, <b>mouse</b> look (click the screen first), <b>Shift</b> run.<br><b>F</b> flashlight, <b>E</b> doors (hold E at the generator).<br><b>Tab</b> or <b>Space</b> opens the cameras (only in the office); <b>1 to 9</b> or <b>A/D</b> switch cameras. <b>Esc</b> pauses.';}
$('bNew').onclick=()=>{initAudio();startNight(1);};
$('bCont').onclick=()=>{initAudio();startNight(clamp(store.night,1,6));};
$('bHelp').onclick=()=>{showOv('help',true);};
$('bBack').onclick=()=>{showOv('help',false);};
$('bResume').onclick=()=>{setPause(false);tryLock();};
$('bQuit').onclick=()=>toMenu();
$('bRetry').onclick=()=>{initAudio();startNight(NIGHT);};
$('bMenuD').onclick=()=>toMenu();$('bMenuW').onclick=()=>toMenu();
$('bNext').onclick=()=>{initAudio();startNight(Math.min(6,NIGHT+1));};
