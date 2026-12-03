/* ================= ANIMATRONIC AI ================= */
function pickRoam(a){a.lurked=false;let w;const r=Math.random();
 if(gameT<(a.calmUntil||0)){const far=WAYPOINTS.filter(p=>Math.hypot(p[0]-P.x,p[1]-P.y)>9&&p[1]<13);if(far.length){w=far[Math.floor(Math.random()*far.length)];if(!setPath(a,w[0],w[1],true))a.path=[];return;}}
 if(inOffice(P.x,P.y)&&r<0.5)w=Math.random()<0.5?[12.5,21.5]:[19.5,21.5];
 else if(r<0.75){const s=WAYPOINTS.slice().sort((p,q)=>Math.hypot(p[0]-P.x,p[1]-P.y)-Math.hypot(q[0]-P.x,q[1]-P.y));w=s[Math.floor(Math.random()*3)];}
 else w=WAYPOINTS[Math.floor(Math.random()*WAYPOINTS.length)];
 if(!setPath(a,w[0],w[1],true))a.path=[];}
function gusSees(a,d){if(d>12)return false;sampleL(P.x,P.y);const pl=(SR+SG+SB)/3;let range=(P.flash&&!P.cams&&!PO)?9.5:(pl>0.12?6.5:2.8);if(P.crank)range=12;if(d>range)return false;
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
function updateGus(a,dt){const c=NC.gus;
 if(a.state==='off'){if(gusWakes(c)){a.state='idle';a.timer=rand(2,6);a.calmUntil=gameT+(c.calm||0);}return;}
 a.moving=false;const dP=Math.hypot(P.x-a.x,P.y-a.y);
 const calm=a.state==='idle'||a.state==='roam'||a.state==='pause'||a.state==='search';
 const heard=calm&&gusHears(a,dP),seen=calm&&gameT>a.ignoreUntil&&gusSees(a,dP),clear=(seen||heard)&&los(a.x,a.y,P.x,P.y);
 if(calm&&(seen||heard&&clear)){a.state='hunt';a.lost=0;a.repath=0;a.lkx=P.x;a.lky=P.y;if(gameT>a.bleatCD){sfxBleat(a.x,a.y);a.bleatCD=gameT+7;}if(dP<10&&!P.cams)sfxStinger(0.9);}
 else if(heard&&a.state!=='search'){a.state='search';a.lkx=P.x;a.lky=P.y;setPath(a,a.lkx,a.lky,true);}
 else if(calm&&NEV&&gameT>a.ignoreUntil&&a.state!=='search'&&Math.hypot(NEV.x-a.x,NEV.y-a.y)<NEV.r){a.state='search';a.lkx=NEV.x;a.lky=NEV.y;setPath(a,a.lkx,a.lky,true);}
 switch(a.state){
  case'idle':a.timer-=dt;if(a.timer<=0){a.state='roam';pickRoam(a);}break;
  case'roam':case'search':{const r=follow(a,dt,c.walk);
   if(r==='done'){if(!atOfficeDoor(a,false)){a.state='pause';a.timer=rand(1.5,4);}}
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
   if(a.timer<=0){a.state='roam';a.ignoreUntil=gameT+7;a.lurked=false;if(!setPath(a,15.5,3.5,true))pickRoam(a);}break;}}
 if(dP<0.62&&a.state!=='door')jumpscare('gus');}
function updateOph(a,dt){const c=NC.oph;
 if(a.state==='off'){if(gameT>=c.start){a.state='on';a.moveT=c.interval;}return;}
 const dP=Math.hypot(P.x-a.x,P.y-a.y);
 if(a.obs){if(!a.wasObs){a.wasObs=true;if(a.jumped){let v;if(dP<2.4)v=OPH_THREAT;else do{v=Math.floor(Math.random()*OPH_NV);}while(v===a.variant);a.variant=v;a.settle=0.2;a.jumped=false;sfxServo(a.x,a.y);if(dP<3.2&&!P.cams)sfxStinger(1);}}a.unseen=0;}
 else{a.wasObs=false;a.unseen+=dt;a.moveT-=dt;
  if(a.moveT<=0){a.moveT=c.interval*rand(0.75,1.25);const p=findPath(a.x|0,a.y|0,P.x|0,P.y|0,false);
   if(p&&p.length){const n=p[0];a.x=n.x+0.5;a.y=n.y+0.5;a.face=Math.atan2(P.y-a.y,P.x-a.x);a.jumped=true;a.blockT=0;sfxClatter(a.x,a.y);}
   else if(!p){a.blockT+=c.interval;if(a.blockT>9){a.blockT=0;relocate(a,11);}}}}
 if(dP<1.05&&a.unseen>0.45&&los(a.x,a.y,P.x,P.y))jumpscare('oph');}
function updateGrin(a,dt){const c=NC.grin;
 if(a.state==='off'){if(gameT>=c.start){a.state='stalk';a.repath=0;a.noteT=0;a.mi=0;}return;}
 if(a.state==='gone'){a.timer-=dt;if(a.timer<=0)a.state='stalk';return;}
 const dP=Math.hypot(P.x-a.x,P.y-a.y);a.jit=0;a.moving=false;
 if(a.lit){a.burn+=dt;a.jit=1;a.face=Math.atan2(P.y-a.y,P.x-a.x);if(a.burn>1.1){sfxScreech(a.x,a.y);glitch=0.5;a.state='gone';a.burn=0;a.timer=Math.max(7,rand(15,24)-NIGHT*1.6);relocate(a,12);}return;}
 a.burn=Math.max(0,a.burn-dt*0.5);
 a.repath-=dt;if(a.repath<=0){a.repath=0.9;if(!setPath(a,P.x|0,P.y|0,false))setPath(a,P.x|0,P.y|0,true);}
 if(dP<1.4&&los(a.x,a.y,P.x,P.y))moveToward(a,P.x,P.y,c.speed*dt);
 else{const r=follow(a,dt,c.speed);if(r==='blocked'){a.blockT+=dt;if(a.blockT>9){a.blockT=0;a.state='gone';a.timer=rand(8,14);relocate(a,12);}}else a.blockT=Math.max(0,a.blockT-dt);}
 a.noteT-=dt;if(a.noteT<=0){const nn=MBOX[a.mi%MBOX.length];a.mi++;a.noteT=nn[1]*0.38;if(dP<11&&nn[0])sfxNote(nn[0],a.x,a.y,12,0.9);}
 if(dP<0.85&&los(a.x,a.y,P.x,P.y))jumpscare('grin');}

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
