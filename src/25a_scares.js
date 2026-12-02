/* ================= SCARES ================= */
// fear (0..1) drives breathing, camera shake and the post-processing. Apparitions, fake footsteps and
// camera hallucinations are timed so they stay rare.
let fear=0,phantom=null,phantomT=50,echo=null,echoT=80,breathT=0,camHallT=50,flkT=0,phoneT=0,thunderT=40;
function updateFear(dt){let f=0;
 for(const a of ANIMS){if(a.hidden||a.state==='off'||a.state==='gone')continue;const d=Math.hypot(a.x-P.x,a.y-P.y),vis=los(a.x,a.y,P.x,P.y);
  let k=clamp(1-d/(vis?9:6),0,1);if(a.id==='gus'&&(a.state==='hunt'||a.state==='charge'||a.state==='lurk'||a.state==='door'))k=Math.max(k,0.45+0.55*k);if(a.id==='grin'&&a.lit)k=Math.max(k,0.7);f=Math.max(f,k);}
 sampleL(P.x,P.y);const dark=1-clamp((SR+SG+SB)/3/0.12,0,1);f=Math.max(f,dark*(P.flash?0.08:0.22));
 if(PO)f=Math.max(f,0.55+0.45*Math.min(1,PO.t/10));if(phantom&&phantom.cam===undefined)f=Math.max(f,0.5);
 fear+=(f-fear)*Math.min(1,dt*(f>fear?2.5:0.5));}
// A dark figure in your peripheral vision. It is gone when you look straight at it or light it.
function spawnPhantom(){const ids=['gus','grin','oph'].filter(id=>{const a=ANIMS.find(q=>q.id===id);return a.hidden||a.state==='gone'||Math.hypot(a.x-P.x,a.y-P.y)>9;});if(!ids.length)return false;
 let best=null,bs=-1;for(const i of FLOORS){if(BLOCK[i])continue;const x=i%MW+.5,y=Math.floor(i/MW)+.5,dx=x-P.x,dy=y-P.y,d=Math.hypot(dx,dy);if(d<3.5||d>8.5)continue;
  const da=Math.abs(wrapA(Math.atan2(dy,dx)-P.a));if(da<0.22||da>0.62||!los(P.x,P.y,x,y))continue;sampleL(x,y);const lum=(SR+SG+SB)/3;if(lum>0.07)continue;
  const sc=Math.random()+(0.07-lum)*6;if(sc>bs){bs=sc;best={x,y};}}
 if(!best)return false;phantom={id:ids[Math.floor(Math.random()*ids.length)],x:best.x,y:best.y,vy:FH[Math.floor(best.y)*MW+Math.floor(best.x)],t:0,life:rand(1.4,2.8),face:Math.atan2(P.y-best.y,P.x-best.x)};sfxWhisper();playS('ghost_hi',{vol:0.16,lp:3500,rev:0.7});return true;}
// A face right in front of a security camera for a split second.
function spawnCamPhantom(){const c=CAMS[P.cam],yaw=c.a+Math.sin(NOW*0.45+P.cam*1.7)*c.sw,x=c.x+Math.cos(yaw)*0.85,y=c.y+Math.sin(yaw)*0.85;
 phantom={id:['gus','grin','oph'][Math.floor(Math.random()*3)],x,y,vy:FH[clamp(Math.floor(y),0,MH-1)*MW+clamp(Math.floor(x),0,MW-1)]+(c.h-1.38),t:0,life:0.32,face:Math.atan2(c.y-y,c.x-x),cam:P.cam};
 camStatic=1.2;sfxStatic(0.35,0.3);sfxWhisper();}
function updatePhantom(dt){if(!phantom)return;phantom.t+=dt;
 if(phantom.cam!==undefined){if(!P.cams||P.cam!==phantom.cam||phantom.t>phantom.life){phantom=null;camStatic=Math.max(camStatic,0.6);}return;}
 const dx=phantom.x-P.x,dy=phantom.y-P.y,d=Math.hypot(dx,dy),da=Math.abs(wrapA(Math.atan2(dy,dx)-P.a)),lit=curFlash>0.3&&da<0.3;
 if(P.cams||phantom.t>phantom.life||da<0.13||lit||d<2.6||!los(P.x,P.y,phantom.x,phantom.y)){if(da<0.25||lit)glitch=Math.max(glitch,0.3);phantom=null;}}
function drawPhantomFor(cam){if(!phantom||(phantom.cam!==undefined)!==!!cam)return;drawSilhouette(phantom.id,phantom.x,phantom.y,phantom.vy,phantom.face);}
function updateScares(dt){updateFear(dt);updatePhantom(dt);
 // a storm outside: distant thunder now and then, and the lights stutter with it
 if(!PO){thunderT-=dt;if(thunderT<=0){thunderT=rand(55,120);sfxThunder();setTimeout(()=>{if(STATE==='play'&&!PO)for(const L of LIGHTS)if(Math.random()<0.6)L.gf=rand(0.05,0.25);},250);}}
 lampFlick=(GUS.state==='lurk'||GUS.state==='door'||(GRIN.state==='stalk'&&!GRIN.hidden&&Math.hypot(GRIN.x-16,GRIN.y-21)<4))?1:0;
 const early=gameT<HOUR*(NIGHT>=3?0.8:1.6);
 if(!PO&&!early&&!P.cams&&!phantom){phantomT-=dt;if(phantomT<=0)phantomT=spawnPhantom()?rand(45,90)/(1+NIGHT*0.12):rand(6,12);}
 if(!PO&&P.cams&&NIGHT>=2&&!phantom&&gameT>HOUR){camHallT-=dt;if(camHallT<=0){camHallT=rand(35,80);spawnCamPhantom();}}
 // footsteps that copy yours from behind, with one extra step after you stop
 if(!PO&&!early&&!echo&&!inOffice(P.x,P.y)){echoT-=dt;if(echoT<=0&&P.mv>0.3){echoT=rand(70,140);echo={n:3+Math.floor(Math.random()*4)};}}
 if(echo&&P.mv<0.05){sfxStepAt(P.x-Math.cos(P.a)*2.4,P.y-Math.sin(P.a)*2.4,1.1,0.35);echo=null;}
 // breathing speeds up with fear or exhaustion
 const ex=P.exh?0.9:(P.stam<STAM_MAX*0.45&&P.mv>0.5?0.5:0),bf=Math.max(fear,ex);
 if(bf>0.28){breathT-=dt;if(breathT<=0){const per=lerp(2.6,0.85,clamp((bf-0.28)/0.72,0,1));breathT=per;sfxBreath(lerp(0.025,0.085,bf),per);}}else breathT=Math.min(breathT,0.6);}
function onPlayerStep(){if(echo&&echo.n>0){echo.n--;sfxStepAt(P.x-Math.cos(P.a)*2.6,P.y-Math.sin(P.a)*2.6,0.85,0.17+Math.random()*0.05);if(echo.n<=0)echo=null;}}
function resetScares(){phoneT=0.6;thunderT=rand(25,60);fear=0;phantom=null;phantomT=rand(40,70);echo=null;echoT=rand(60,110);breathT=0;camHallT=rand(40,70);lampFlick=0;flkT=0;}
