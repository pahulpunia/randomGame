/* ================= FLOW ================= */
function startNight(n){NIGHT=n;NC=NIGHTS[n];gameT=0;power=100;PO=null;globalLight=1;
 Object.assign(P,{x:16,y:21.4,a:-Math.PI/2,pitch:0,fy:0,bob:0,bobY:0,flash:true,cams:false,cam:0,stam:STAM_MAX,exh:false,crank:false,mv:0,noise:0});
 DOORS.forEach(d=>{d.open=1;d.target=1;d.shake=0;d.jam=0;d.cool=0;});makeAnims();setCreepy(false);
 msgQ=(MSGS[n]||[]).map(m=>({k:m[0],text:m[1],...(m[2]||{})}));msgCur=null;callEnd=msgQ.some(m=>typeof m.k==='number')?-1:0;fanOn=true;toast=null;NEV=null;glitch=0;hall=null;hallT=rand(25,45);posterCreepy=0;camStatic=0;tabletT=0;shake=0;redPulse=0;ambT=rand(5,10);
 tRun=false;stick.x=stick.y=0;resetScares();resetEvents(true);resetGrinGame();instKey='';beginIntro(n);paused=false;overlayShown=false;['menu','dead','win','pause','help'].forEach(i=>showOv(i,false));showTouch(false);updateTouchUI();setLoops();}
function jumpscare(who,cause){if(STATE!=='play')return;STATE='jumpscare';killer=who;killCause=cause||who;killerA=ANIMS.find(a=>a.id===who);killerA.hidden=false;jsT=0;P.cams=false;P.crank=false;showTouch(false);sfxScream();setLoops();exitLock();}
function win(){STATE='win';winT=0;P.cams=false;overlayShown=false;showTouch(false);setLoops();exitLock();chime();if(NIGHT<=6){store.night=Math.min(6,NIGHT+1);store.max=Math.max(store.max,store.night);}if(NIGHT===6&&tapeCount()>=TAPES.length)store.n7=true;if(NIGHT===7)store.n7done=true;save();}
function toMenu(){STATE='menu';paused=false;PO=null;globalLight=1;setCreepy(false);makeAnims();resetScares();resetEvents(false);menuFade=0;menuShown=true;menuNote={i:0,t:1.5};['dead','win','pause','help'].forEach(i=>showOv(i,false));showOv('menu',true);buildMenu();showTouch(false);exitLock();setLoops();}
function setPause(on){if(on&&STATE!=='play')return;paused=on;showOv('pause',on);if(on){exitLock();if(AC&&AC.state==='running')AC.suspend();}else{if(AC&&AC.state==='suspended')AC.resume();}}
