/* ================= PLAYER ================= */
const keys={},stick={x:0,y:0};let tUse=false,tRun=false,tWatch=false;
function updatePlayer(dt){
 if(P.cams||P.dead){P.mv=0;P.noise=0;P.crank=P.crankHold=false;return;}
 let turn=0;if(keys.ArrowLeft)turn-=1;if(keys.ArrowRight)turn+=1;P.a+=turn*2.3*dt;
 let mx=0,my=0;if(keys.KeyW||keys.ArrowUp)my+=1;if(keys.KeyS||keys.ArrowDown)my-=1;if(keys.KeyA)mx-=1;if(keys.KeyD)mx+=1;
 mx+=stick.x;my+=stick.y;let len=Math.hypot(mx,my);if(len>1){mx/=len;my/=len;len=1;}
 const M=P.role==='m'?NET.ctl:null,want=(keys.ShiftLeft||keys.ShiftRight||tRun)&&len>0.3&&!P.exh&&M!=='oph';
 if(want){P.stam-=dt;if(P.stam<=0){P.stam=0;P.exh=true;}}else{P.stam=Math.min(STAM_MAX,P.stam+dt*0.55);if(P.exh&&P.stam>1.2)P.exh=false;}
 if(P.crankHold||P.rigHold||P.ventHold||(M&&netMascFrozen()))len=0;
 const sp=(M==='oph'?2.1:M==='gus'?(want?3.0:1.55):(want?3.05:1.75))*len,dX=Math.cos(P.a),dY=Math.sin(P.a),rX=-dY,rY=dX,vx=dX*my+rX*mx,vy=dY*my+rY*mx,vl=Math.hypot(vx,vy)||1;
 if(len>0.05)movePlayer(vx/vl*sp*dt*(P.can>=0&&!M?0.85:1),vy/vl*sp*dt*(P.can>=0&&!M?0.85:1));
 P.mv=len;P.noise=len>0.05?(want?6.5:2.4*Math.min(1,len)):0;
 if(len>0.05){const prev=Math.sin(P.bob*2);P.bob+=dt*sp*2.6;const cur=Math.sin(P.bob*2);if(prev>0&&cur<=0&&!M){sfxStep(want?1:0.55);if(want)emitNoise(P.x,P.y,5.5);onPlayerStep();}}
 P.bobY=Math.sin(P.bob*2)*0.022*Math.min(1,len)*(want?1.5:1);
 const fh=FH[clamp(Math.floor(P.y),0,MH-1)*MW+clamp(Math.floor(P.x),0,MW-1)]||0;P.fy+=(fh-P.fy)*Math.min(1,dt*9);}
function updateInteract(){INTER=null;if(P.cams||PO||P.dead||P.role==='m')return;const io=inOffice(P.x,P.y);
 for(const d of DOORS){const cx=d.x+.5,cy=d.y+.5,dx=cx-P.x,dy=cy-P.y,dist=Math.hypot(dx,dy);if(dist<(io?2.9:1.7)){const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/(dist||1);if(f>(dist>1.6?0.6:0.35)||dist<0.8){if(!INTER||dist<INTER.dist)INTER={type:'door',d,dist};}}}
 {const dx=GEN.x-P.x,dy=GEN.y-P.y,dist=Math.hypot(dx,dy);if(dist<1.6){const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/(dist||1);if(f>0.2)INTER={type:'gen',dist};}}
 // the desk fan: look straight at it from close by
 if(!INTER||INTER.dist>1){const dx=16.86-P.x,dy=19.31-P.y,dist=Math.hypot(dx,dy);if(dist<1.5&&dist>0.3){const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/dist;if(f>0.96)INTER={type:'fan',dist};}}
 extraInteract();grinInteract();ventInteract();fuelInteract();gadgetInteract();}
function inDoorway(d){return P.x+PR>d.x&&P.x-PR<d.x+1&&P.y+PR>d.y&&P.y-PR<d.y+1;}
// a short cooldown after each use, so the door can't be spammed
function toggleDoor(d){if(PO||d.cool>0)return;if(d.broken>0){sfxJam(d.x+.5,d.y+.5);toast={t:1.4,s:'THE DOOR IS BROKEN'};return;}if(NET.live&&!NET.host){netToHost({t:'door',i:DOORS.indexOf(d)});return;}
 if(d.target===1){if(inDoorway(d)){toast={t:1.2,s:'STEP OUT OF THE DOORWAY',door:d};return;}
  for(const a of ANIMS){if(!a.hidden&&Math.abs(a.x-(d.x+0.5))<0.72&&Math.abs(a.y-(d.y+0.5))<0.55){jamDoor(d);return;}}d.target=0;}else d.target=1;
 d.cool=0.8;sfxWhir(d.x+.5,d.y+.5);}
// Something is standing in the doorway: the shutter drops a little, grinds against it and springs back up.
function jamDoor(d){if(d.jam>0)return;d.jam=0.5;d.shake=0.4;sfxJam(d.x+.5,d.y+.5);toast={t:1.4,s:"IT WON'T CLOSE"};}
function useAction(){if(STATE!=='play'||paused||P.cams)return;if(P.role==='m'){netAbility(1);return;}if(!INTER)return;if(INTER.type==='door')toggleDoor(INTER.d);else if(INTER.type==='fan'){if(NET.live&&!NET.host)netToHost({t:'fan'});else fanOn=!fanOn;sfxClick();}else if(INTER.type==='can')fuelPick(INTER.i);else if(!gadgetUse())useExtra(INTER);}
function toggleFlash(){if(STATE!=='play'||paused||P.dead)return;if(P.role==='m'){netAbility(2);return;}if(PO){sfxClick();return;}P.flash=!P.flash;if(!playS(P.flash?'flash_on':'flash_off',{vol:0.55,vary:0.03,rev:0.05}))sfxClick();updateTouchUI();}
function toggleCams(){if(STATE!=='play'||paused||P.dead)return;if(P.role==='m'){netMascKey('Tab');return;}if(PO)return;if(!P.cams&&!inOffice(P.x,P.y)){toast={t:2,s:'THE CAMERAS ONLY WORK FROM THE OFFICE'};sfxBlip(200);return;}
 P.cams=!P.cams;camStatic=0.8;tabletT=0.16;P.crank=false;sfxBlip(P.cams?520:360);CUR.x=W/2;CUR.y=H/2;updateTouchUI();}
function selectCam(i){P.cam=i;camStatic=0.7;sfxBlip(700);}
