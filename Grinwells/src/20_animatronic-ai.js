/* ================= ANIMATRONIC AI ================= */
// While you're in the office, Gus works his way toward it a room at a time: each stop is mostly one that's closer to
// the office and a short walk from him (now and then a detour), and never one of the last three he stopped at, so he
// doesn't pace between two rooms. He doesn't know where you are once you leave the office (unless he sees or hears
// you, or something makes a noise near him): then he just wanders from room to room, stopping a few seconds in each.
// Early in the night (calmUntil) he keeps to the far side of the building: he edges closer but no nearer than 9 tiles,
// and once there he waits rather than wandering back.
const OFFICE_AT=[16,21];
function pickRoam(a){a.lurked=false;const recent=a.recent||(a.recent=[]),calm=gameT<(a.calmUntil||0),seek=inOffice(P.x,P.y),[ox,oz]=OFFICE_AT,here=Math.hypot(a.x-ox,a.y-oz);let best=-1,bs=1e9;
 for(let i=0;i<WAYPOINTS.length;i++){const w=WAYPOINTS[i],dp=Math.hypot(w[0]-ox,w[1]-oz),dg=Math.hypot(w[0]-a.x,w[1]-a.y);
  if(dg<2||recent.includes(i)||calm&&(dp<9||seek&&dp>here-0.5))continue;
  const s=seek?dp+0.6*dg+rand(0,Math.random()<0.2?14:4):0.5*dg+rand(0,12);if(s<bs){bs=s;best=i;}}
 if(best<0){if(calm){a.path=[];return;}best=Math.floor(Math.random()*WAYPOINTS.length);}
 recent.push(best);if(recent.length>3)recent.shift();
 const w=WAYPOINTS[best];if(!setPath(a,w[0],w[1],true))a.path=[];}
// He gives up on a shut door: off to a room well away from the office (a different one each time, not always back to
// the stage), where he stands a while (NC.gus.rest seconds) before he starts working his way back. That's the time
// to go and fetch fuel; the cameras show where he went.
function gusLeave(a){const recent=a.recent||(a.recent=[]),[ox,oz]=OFFICE_AT,far=[];
 for(let i=0;i<WAYPOINTS.length;i++){const w=WAYPOINTS[i];if(!recent.includes(i)&&Math.hypot(w[0]-ox,w[1]-oz)>=10)far.push(i);}
 if(!far.length){pickRoam(a);return;}const i=far[Math.floor(Math.random()*far.length)],w=WAYPOINTS[i];recent.push(i);if(recent.length>3)recent.shift();
 const r=NC.gus.rest||[15,25];a.restT=rand(r[0],r[1]);if(!setPath(a,w[0],w[1],true)){a.path=[];a.restT=0;}}
function gusSees(a,d){if(d>12)return false;sampleL(P.x,P.y);const pl=(SR+SG+SB)/3;let range=Math.max((P.flash&&!P.cams&&!PO)?9.5:0,pl>0.45?10.5:pl>0.12?6.5:2.8);if(d>range)return false;
 if(a.state!=='hunt'&&a.state!=='charge'&&d>2.2){const f=(Math.cos(a.face)*(P.x-a.x)+Math.sin(a.face)*(P.y-a.y))/d;if(f<0.3)return false;}
 return los(a.x,a.y,P.x,P.y);}
// Gus hears footsteps: walking carries about 2.4 tiles, running 6.5 (less through walls). Right next to him, he always notices you.
function gusHears(a,dP){if(dP<1.35)return true;if(P.noise<=0||gameT<a.ignoreUntil)return false;return dP<P.noise*(los(a.x,a.y,P.x,P.y)?1:0.55);}
function doorOutside(a){const tx=a.x|0,ty=a.y|0;for(const d of DOORS)if(d.ox===tx&&d.oy===ty)return d;return null;}
// Gus has walked up to an office door while you're inside: bang if it's shut, otherwise peek in, then come in.
function atOfficeDoor(a,chasing){const d=doorOutside(a);if(!d||!inOffice(P.x,P.y))return false;a.face=Math.atan2(d.y+0.5-a.y,d.x+0.5-a.x);
 if(d.target===0||d.open<0.9){a.state='door';a.bdoor=d;a.timer=rand(3.5,6.5);a.bangT=0.3;return true;}
 if(!a.lurked){a.lurked=true;a.state='lurk';a.lurkDoor=d;a.timer=chasing?rand(0.45,0.85):rand(NC.gus.lurk[0],NC.gus.lurk[1]);a.lurkDur=a.timer;a.lurkV=chasing?0:(Math.random()<0.4?1:0);sfxGrowl(a.x,a.y);return true;}
 a.state='charge';a.repath=0;return true;}
// Gus wakes once the phone call is over (plus c.call seconds), or at the latest 90 s after c.start.
// For the first c.calm seconds he only wanders the far side of the building.
function gusWakes(c){if(gameT<c.start)return false;return c.call===undefined||gameT>=c.start+90||(callEnd>=0&&gameT>=callEnd+c.call);}
function updateGus(a,dt){const c0=NC.gus,pk=pupK(),c=pk>1.001?{...c0,walk:c0.walk*pk,chase:c0.chase*pk}:c0;// Mr. Grin's strings speed him up
 if(a.state==='off'){if(gusWakes(c)){a.state='idle';a.timer=rand(1,2.5);a.calmUntil=gameT+(c.calm||0);}return;}
 a.moving=false;const dP=Math.hypot(P.x-a.x,P.y-a.y);
 const calm=a.state==='idle'||a.state==='roam'||a.state==='pause'||a.state==='search';
 const heard=calm&&gusHears(a,dP),seen=calm&&gameT>a.ignoreUntil&&gusSees(a,dP),clear=(seen||heard)&&los(a.x,a.y,P.x,P.y);
 if(calm&&(seen||heard&&clear)){a.state='hunt';a.lost=0;a.repath=0;a.lkx=P.x;a.lky=P.y;if(gameT>a.bleatCD){sfxBleat(a.x,a.y);a.bleatCD=gameT+7;}if(dP<10&&!P.cams)sfxStinger(0.9);}
 else if(heard&&a.state!=='search'){a.state='search';a.lkx=P.x;a.lky=P.y;setPath(a,a.lkx,a.lky,true);}
 else if(calm&&NEV&&gameT>a.ignoreUntil&&a.state!=='search'&&Math.hypot(NEV.x-a.x,NEV.y-a.y)<NEV.r){a.state='search';a.lkx=NEV.x;a.lky=NEV.y;setPath(a,a.lkx,a.lky,true);}
 // the music box ran down (night 7): he knows where you are
 else if(calm&&MB.show&&gameT>(a.showRe||0)){a.showRe=gameT+2.5;a.state='search';a.lkx=P.x;a.lky=P.y;setPath(a,a.lkx,a.lky,true);}
 // his broken voice box: every minute or so while he's roaming within earshot (not while he's after you)
 if(calm&&!a.hidden){if(a.boxT===undefined)a.boxT=gameT+rand(20,45);else if(gameT>a.boxT){a.boxT=gameT+rand(45,90);if(dP>3.5&&dP<15&&Math.random()<0.6)sfxGusBox(Math.floor(Math.random()*GUSBOX.length),a.x,a.y);}}
 if(a.restT&&a.state!=='roam')a.restT=0;
 switch(a.state){
  case'idle':a.timer-=dt;if(a.timer<=0){a.state='roam';pickRoam(a);}break;
  case'roam':case'search':{const r=follow(a,dt,c.walk);
   if(r==='done'){if(!atOfficeDoor(a,false)){a.state='pause';a.timer=a.restT||(inOffice(P.x,P.y)?rand(0.8,2.2):rand(2.5,6));a.restT=0;}}
   else if(r==='blocked'){if(inOffice(P.x,P.y)){a.state='door';a.timer=rand(3.5,6.5);a.bangT=0;}else{a.state='pause';a.timer=1;}}
   break;}
  case'pause':if(atOfficeDoor(a,false))break;a.timer-=dt;a.face+=Math.sin(NOW*1.3)*dt*2;if(a.timer<=0){a.state='roam';pickRoam(a);}break;
  case'hunt':{const sees=gusSees(a,dP);
   if(sees){a.lkx=P.x;a.lky=P.y;a.lost=0;}else{a.lost+=dt;if(a.lost>4.5){a.state='search';setPath(a,a.lkx,a.lky,true);break;}}
   a.repath-=dt;if(a.repath<=0){a.repath=0.35;setPath(a,a.lkx,a.lky,true);}
   if(sees&&dP<1.3)moveToward(a,P.x,P.y,c.chase*dt);
   else{const r=follow(a,dt,c.chase);if(r==='blocked'){a.state='door';a.timer=rand(3.5,6.5);a.bangT=0;}else if(r==='done'&&!atOfficeDoor(a,true)&&!sees&&a.lost>1.5){a.state='search';a.path=[];}}
   if(dP<5)shake=Math.max(shake,0.35*(1-dP/5));break;}
  case'lurk':{const d=a.lurkDoor;a.timer-=dt;a.face=Math.atan2(d.y+0.5-a.y,d.x+0.5-a.x);
   if(d.target===0){a.state='door';a.bdoor=d;a.timer=rand(3.5,6);a.bangT=0.4;break;}
   if(!inOffice(P.x,P.y)){a.state='hunt';a.lost=0;a.lkx=P.x;a.lky=P.y;break;}
   if(a.timer<=0){a.state='charge';a.repath=0;sfxBleat(a.x,a.y);a.bleatCD=gameT+4;}break;}
  case'charge':{a.repath-=dt;if(a.repath<=0){a.repath=0.25;setPath(a,P.x|0,P.y|0,true);}
   if(dP<1.4&&los(a.x,a.y,P.x,P.y))moveToward(a,P.x,P.y,3.8*dt);
   else{const r=follow(a,dt,3.8);if(r==='blocked'){a.state='door';a.timer=rand(3,5.5);a.bangT=0;}else if(r==='done'){a.state='hunt';a.lost=0;}}
   shake=Math.max(shake,0.3);break;}
  case'door':{const d=a.bdoor||a.lurkDoor||DOORS[0];a.timer-=dt;a.bangT-=dt;a.bangPh+=dt;a.face=Math.atan2(d.y+0.5-a.y,d.x+0.5-a.x);
   if(d.target===1&&d.open>0.9&&inOffice(P.x,P.y)){a.state='charge';a.repath=0;break;}
   if(!inOffice(P.x,P.y)&&(gusHears(a,dP)||gusSees(a,dP))){a.state='hunt';a.lost=0;a.repath=0;a.lkx=P.x;a.lky=P.y;if(gameT>a.bleatCD){sfxBleat(a.x,a.y);a.bleatCD=gameT+5;}break;}
   if(a.bangT<=0){a.bangT=rand(0.55,1.0);a.bangPh=0;a.bangArm^=1;d.shake=0.3;sfxBang(d.x+.5,d.y+.5);}
   if(a.timer<=0){a.state='roam';a.ignoreUntil=gameT+7;a.lurked=false;gusLeave(a);}break;}}
 if(dP<0.62&&a.state!=='door')jumpscare('gus');}
// Ophelia only moves while nobody is watching her, in person or on camera. She hops toward you a tile at a time
// (clattering), pecks at a shut office door (tap-tap-tap, each peck costs a little power) and then gives up and flies
// off where you can see and hear her go, hooting once she lands far away. Torchlight held on her face up close scares
// her off. Her eyes glow brighter the closer she gets. On later nights some hops make no sound, and from a few metres
// she can swoop at you if you leave her unwatched; catch her in the act and she drops to the floor.
// States: off, on (hopping), peck (at a shut door), fly (flying away), swoop (flying at you).
function ophClear(x0,y0,x1,y1){const n=Math.ceil(Math.hypot(x1-x0,y1-y0)/0.15);for(let i=1;i<n;i++)if(solidA(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n))return false;return true;}
// how high she can fly here without her head going through the ceiling
function ophCeil(a){const i=clamp(Math.floor(a.y),0,MH-1)*MW+clamp(Math.floor(a.x),0,MW-1);return Math.max(0.05,CH[i]-FH[i]-1.3);}
function ophDoorAt(a){const tx=Math.floor(a.x),ty=Math.floor(a.y);for(const d of DOORS)if(tx===d.ox&&ty===d.oy)return d;return null;}
function updateOph(a,dt){const c=NC.oph;
 if(a.state==='off'){if(gameT>=c.start){a.state='on';a.moveT=c.interval;sfxHoot(a.x,a.y,2);}return;}
 const dP=Math.hypot(P.x-a.x,P.y-a.y);a.swCD=Math.max(0,(a.swCD||0)-dt);
 if(a.state==='fly'||a.state==='swoop'){ophFly(a,dt,dP);return;}
 // torchlight held on her face, up close, scares her off
 if(a.lit&&dP<5.5&&!a.ctlFly){a.fear=(a.fear||0)+dt;if(a.fear>=c.fear){ophFlee(a,true);return;}}else a.fear=Math.max(0,(a.fear||0)-dt*0.6);
 if(a.state==='peck'){const d=a.pd;
  if(!d||d.target===1){a.state='on';a.moveT=0.6;a.pd=null;}// the door opened: she carries on in
  else if(!a.obs){a.peckT-=dt;a.pkT-=dt;a.face=Math.atan2(d.y+.5-a.y,d.x+.5-a.x);
   if(a.pkT<=0){a.pkT=rand(0.42,0.62);sfxPeck(d.x+.5,d.y+.5);d.shake=Math.max(d.shake,0.12);power=Math.max(0,power-c.pc);}
   if(a.peckT<=0){ophFlee(a,false);return;}}
  if(a.state==='peck'){a.unseen=a.obs?0:a.unseen+dt;return;}}
 if(a.obs){if(!a.wasObs){a.wasObs=true;if(a.jumped){let v;if(dP<2.4)v=OPH_THREAT;else do{v=Math.floor(Math.random()*OPH_NV);}while(v===a.variant);a.variant=v;a.settle=0.2;a.jumped=false;sfxServo(a.x,a.y);if(dP<3.2&&!P.cams)sfxStinger(1);}}a.unseen=0;}
 else if(!netCtlOn(a)){a.wasObs=false;a.unseen+=dt;a.moveT-=dt;
  // a swoop: from a few metres away, if you've left her unwatched for a moment
  if(c.swoop>0&&a.swCD<=0&&dP>1.4&&dP<c.swoop&&a.unseen>1.1&&ophClear(a.x,a.y,P.x,P.y)){a.state='swoop';a.swCD=9;a.flapT=0;a.fh=0.1;sfxFlap(a.x,a.y,1.3);return;}
  if(a.moveT<=0){a.moveT=c.interval*(1-0.35*PUP.T)*(MB.show?0.6:1)*rand(0.75,1.25);
   const d0=ophDoorAt(a);
   if(d0&&d0.target===0&&inOffice(P.x,P.y)){a.state='peck';a.pd=d0;a.peckT=c.peck;a.pkT=0.35;a.face=Math.atan2(d0.y+.5-a.y,d0.x+.5-a.x);sfxScreech(d0.x+.5,d0.y+.5);return;}
   let p=findPath(Math.floor(a.x),Math.floor(a.y),Math.floor(P.x),Math.floor(P.y),false);
   // the office is shut: head for the nearer door and peck at it
   if(!p&&inOffice(P.x,P.y)){const d=DOORS.reduce((b,q)=>Math.hypot(q.ox+.5-a.x,q.oy+.5-a.y)<Math.hypot(b.ox+.5-a.x,b.oy+.5-a.y)?q:b,DOORS[0]);p=findPath(Math.floor(a.x),Math.floor(a.y),d.ox,d.oy,false);if(p&&!p.length)p=null;}
   if(p&&p.length){const n=p[0];a.x=n.x+0.5;a.y=n.y+0.5;a.face=Math.atan2(P.y-a.y,P.x-a.x);a.jumped=true;a.blockT=0;if(Math.random()>=(c.quiet||0))sfxClatter(a.x,a.y);}
   else if(!p){a.blockT+=c.interval;if(a.blockT>9){a.blockT=0;relocate(a,11);}}}}
 if(dP<1.05&&a.unseen>0.45&&los(a.x,a.y,P.x,P.y))jumpscare('oph');}
// fly off somewhere far from you and out of sight, preferably back the way she came
function ophFlee(a,scared){a.fear=0;a.pd=null;a.wasObs=false;
 const cands=FLOORS.filter(i=>{const x=i%MW+.5,y=Math.floor(i/MW)+.5;return!BLOCK[i]&&!inOffice(x,y)&&Math.hypot(x-P.x,y-P.y)>10&&!los(P.x,P.y,x,y);});
 let best=-1,bs=-1e9;for(let k=0;k<14&&cands.length;k++){const i=cands[Math.floor(Math.random()*cands.length)],x=i%MW+.5,y=Math.floor(i/MW)+.5,s=Math.hypot(x-P.x,y-P.y)-0.5*Math.hypot(x-a.x,y-a.y);if(s>bs){bs=s;best=i;}}
 const p=best>=0?findPath(Math.floor(a.x),Math.floor(a.y),best%MW,Math.floor(best/MW),false):null;
 if(scared)sfxScreech(a.x,a.y);
 if(!p||!p.length){relocate(a,10);a.state='on';a.moveT=NC.oph.interval*3;return;}
 a.path=p;a.state='fly';a.fh=Math.max(a.fh||0,0.05);a.flapT=0;a.hidden=false;sfxFlap(a.x,a.y,1.2);}
function ophFly(a,dt,dP){const sw=a.state==='swoop';a.flapT-=dt;if(a.flapT<=0){a.flapT=sw?0.15:0.24;sfxFlap(a.x,a.y,sw?1:0.8);}
 if(sw){// straight at you, about chest height; if you catch her in the act she drops and freezes
  a.fh+=(Math.min(0.5,ophCeil(a))-a.fh)*Math.min(1,dt*6);a.face=Math.atan2(P.y-a.y,P.x-a.x);
  if(a.obs||PO){a.state='on';a.fh=0;a.variant=4;a.settle=0.25;a.moveT=NC.oph.interval*1.5;a.unseen=0;a.wasObs=true;a.jumped=false;sfxServo(a.x,a.y);return;}
  const st=5.2*dt,k=Math.min(st,Math.max(0,dP-0.5))/Math.max(dP,1e-3),nx=a.x+(P.x-a.x)*k,ny=a.y+(P.y-a.y)*k;
  if(solidA(nx,ny)){a.state='on';a.fh=0;return;}a.x=nx;a.y=ny;
  if(dP<0.95){a.fh=0;a.state='on';a.unseen=1;jumpscare('oph');}return;}
 // flying away along her path; she comes down for the last tile and hoots once she's landed
 if(!a.path.length){a.state='on';a.fh=0;a.moveT=NC.oph.interval*3+rand(2,5);a.unseen=0;a.variant=0;a.ctlFly=false;sfxHoot(a.x,a.y,1);return;}
 const n=a.path[0],tx=n.x+0.5,ty=n.y+0.5,dx=tx-a.x,dy=ty-a.y,dd=Math.hypot(dx,dy),st=4.4*dt;
 a.fh+=((a.path.length<=1&&dd<1.2?0:Math.min(1.05,ophCeil(a)))-a.fh)*Math.min(1,dt*3.5);a.face=Math.atan2(dy,dx);
 if(dd<=st){a.x=tx;a.y=ty;a.path.shift();}else{a.x+=dx/dd*st;a.y+=dy/dd*st;}}
// updateGrin: see MR. GRIN (25c_grin.js)
function startPowerOut(){PO={t:0,phase:0,dur:rand(8,16),t2:0,t3:0,noteT:0,mi:0,steps:0};
 P.flash=false;P.cams=false;P.crank=false;updateTouchUI();DOORS.forEach(d=>d.target=1);sfxPowerDown();
 let spot=null;
 if(inOffice(P.x,P.y)){const d=DOORS[Math.random()<0.5?0:1];spot={x:d.x+0.5+(d.x<16?0.05:-0.05),y:d.y+0.5};}
 else{let best=-9;for(const i of FLOORS){const x=i%MW+.5,y=Math.floor(i/MW)+.5,d=Math.hypot(x-P.x,y-P.y);if(d<2.5||d>5.5||BLOCK[i]||!los(P.x,P.y,x,y))continue;const f=(Math.cos(P.a)*(x-P.x)+Math.sin(P.a)*(y-P.y))/d+Math.random()*0.3;if(f>best){best=f;spot={x,y};}}
  if(!spot){relocate(GRIN,3);spot={x:GRIN.x,y:GRIN.y};}}
 GRIN.x=spot.x;GRIN.y=spot.y;GRIN.state='po';GRIN.hidden=false;GRIN.frame=2;GRIN.jit=0;}
function updatePowerOut(dt){PO.t+=dt;GRIN.face=Math.atan2(P.y-GRIN.y,P.x-GRIN.x);
 globalLight=PO.t<1.2?(Math.random()<0.45?1-PO.t/1.2:0):0;
 if(PO.phase===0&&PO.t>2.4)PO.phase=1;
 if(PO.phase===1){PO.t2+=dt;GRIN.frame=(Math.floor(PO.t2*4)%2)?2:0;PO.noteT-=dt;if(PO.noteT<=0){const nn=MBOX[PO.mi%MBOX.length];PO.mi++;PO.noteT=nn[1]*0.36;if(nn[0])sfxNote(nn[0],GRIN.x,GRIN.y,40,1);}
  if(PO.t2>PO.dur){PO.phase=2;GRIN.hidden=true;}}
 if(PO.phase===2){PO.t3+=dt;const st=[1.0,1.8,2.4,2.8];if(PO.steps<st.length&&PO.t3>st[PO.steps]){PO.steps++;sfxThud(P.x+Math.cos(P.a+2)*(4-PO.steps),P.y+Math.sin(P.a+2)*(4-PO.steps),1.2);}if(PO.t3>3.3){GRIN.hidden=false;jumpscare('grin');}}}
