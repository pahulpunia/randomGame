/* ================= UPDATE ================= */
// In multiplayer, a client doesn't run the mascots, doors, power or clock: those come from the host's snapshots.
function updatePlay(dt){const cli=NET.live&&!NET.host,me=!P.dead&&P.role!=='m';
 if(cli)netApplySnap(dt);else{gameT+=dt;if(gameT>=HOUR*6){if(NET.live)netEnd('win');else win();return;}}
 if(phoneT>0){phoneT-=dt;if(phoneT<=0&&P.role!=='m')sfxPhone();}
 if(NEV){NEV.t-=dt;if(NEV.t<=0)NEV=null;}if(toast){toast.t-=dt;if(toast.t<=0||(toast.door&&!inDoorway(toast.door)))toast=null;}if(tabletT>0)tabletT-=dt;
 if(!cli){NET.fwd=true;for(const d of DOORS){if(d.cool>0)d.cool-=dt;if(d.broken>0){d.broken-=dt;d.target=1;}if(d.dmg>0){d.healT=(d.healT||0)+dt;if(d.healT>=VS_HEAL){d.healT=0;d.dmg--;}}
  if(d.open!==d.target){if(d.target<d.open){d.open=Math.max(d.target,d.open-5.5*dt);if(d.open===0){sfxSlam(d.x+.5,d.y+.5);emitNoise(d.x+.5,d.y+.5,6);}}else d.open=Math.min(d.target,d.open+(d.broken>0?0.6:2.2)*dt);}if(d.shake>0)d.shake-=dt;if(d.jam>0)d.jam-=dt;}NET.fwd=false;}
 updatePlayer(dt);if(P.role==='m')netMascotLocal(dt);updateInteract();
 if(P.cams&&!P.dead&&!inOffice(P.x,P.y)){P.cams=false;updateTouchUI();}
 if(!PO){P.crankHold=me&&P.can>=0&&!!(INTER&&INTER.type==='gen'&&(keys.KeyE||tUse));P.crank=false;
  if(P.crankHold){P.pour=(P.pour||0)+dt;P.glugT=(P.glugT||0)-dt;if(P.glugT<=0){P.glugT=0.42;sfxGlug(GEN.x,GEN.y);}if(P.pour>=FUEL_POUR&&!cli){fuelUse(P.can);P.pour=0;}}else P.pour=0;
  P.rigHold=me&&!!(INTER&&INTER.type==='rig'&&(keys.KeyE||tUse)&&!P.cams);P.ventHold=me&&!!(INTER&&INTER.type==='vent'&&(keys.KeyE||tUse)&&!P.cams);P.windHold=me&&!!(INTER&&INTER.type==='mbox'&&(keys.KeyE||tUse)&&!P.cams);
  if(!cli){const ag=netAgg();
   const closed=DOORS.filter(d=>d.target===0).length;power-=(NC.drain+closed*0.2+(ag.cams?0.12:0)+(acFan()?0.08:0))*dt;if(NET.live)netPour(dt);acUpdate(dt);updateGadgets(dt);
   if(power<=0){power=0;NET.fwd=true;startPowerOut();NET.fwd=false;}}}
 if(!cli){if(!PO)runAI(dt);else if(me)updatePowerOut(dt);else netPOFade(dt);}
 else if(PO){if(me&&!PO.ghost)updatePowerOut(dt);else netPOFade(dt);}
 VENT.hold=!!P.ventHold||(NET.live&&NET.G.some(g=>g.slot!==NET.slot&&!g.dead&&g.st.ventHold));
 if(STATE!=='play')return;
 if(P.role!=='m')updateScares(dt);
 if(FUEL.run>0)FUEL.run-=dt;if(P.can>=0&&!FUEL.cans[P.can])P.can=-1;acLocal(dt);gadgetLocal(dt);
 if(NET.live){if(!cli)netTouch();if(STATE!=='play')return;}
 else for(const a of ANIMS){if(a.hidden||a.id==='noo'||a.state==='fly'||a.state==='swoop')continue;if(Math.hypot(a.x-P.x,a.y-P.y)<0.5){jumpscare(a.id,a.state==='off'||a.state==='gone'?'touch':a.id);return;}}
 let nd_=99;if(me)for(const a of ANIMS){if(a.state==='off'||a.state==='gone'||a.hidden)continue;const d=Math.hypot(a.x-P.x,a.y-P.y);if(d<nd_)nd_=d;}
 if(nd_<6.5){heartT-=dt;if(heartT<=0){const k=1-nd_/6.5;sfxHeart(0.35+k*0.65);heartT=1.15-k*0.7;redPulse=Math.max(redPulse,0.15+k*0.45);}}
 redPulse=Math.max(0,redPulse-dt*1.2);glitch=Math.max(0,glitch-dt);camStatic=Math.max(0,camStatic-dt*1.6);shake=Math.max(0,shake-dt*2);
 if(!msgCur){const tapeOn=msgQ.some(m=>m.k==='tape')&&callEnd>=0;for(let i=0;i<msgQ.length;i++){const m=msgQ[i];if(tapeOn&&m.k!=='tape')continue;const ready=m.k==='now'?true:m.k==='tape'?callEnd>=0:typeof m.k==='number'?gameT>=m.k:m.k==='oph'?OPH.state!=='off':m.k==='grin'?GRIN.state==='hide':m.k==='pup'?PUP.T>0.35:m.k==='pow'?power<55:m.k==='peck'?OPH.state==='peck':m.k==='noo'?NOO.state!=='off':m.k==='noopush'?NOO.state==='push':m.k==='noopeek'?NOO.state==='peek':false;if(ready){if(voiceWait(m.text))break;msgCur={k:m.k,text:m.text,t:0,last:0,style:m.style,cut:m.cut,hold:m.hold,rate:34};msgQ.splice(i,1);
   // a recorded line types out as it's spoken (a cut-off one finishes right where the recording stops) and clears soon after
   const vd=m.style==='aside'?0:voicePlay(msgCur);if(vd){msgCur.vd=vd;msgCur.rate=m.cut?m.text.length/vd:Math.max(14,m.text.length/(vd*0.9));}else if(m.style==='other')playS('voice',{vol:0.35,rate:0.62,lp:1800,rev:0.6});break;}}}
 else{msgCur.t+=dt;const typed=Math.floor(msgCur.t*msgCur.rate);if(!msgCur.vd&&typed<=msgCur.text.length&&typed>msgCur.last){if(typed%3===0)sfxType();msgCur.last=typed;}
  const typeT=msgCur.text.length/msgCur.rate,hold=msgCur.hold===undefined?(msgCur.vd?1.3:4.5):msgCur.hold;
  if(msgCur.t>(msgCur.vd?Math.max(typeT,msgCur.vd):typeT)+hold)endMsg();}
 voiceTick();
 if(posterCreepy>0){posterCreepy-=dt;if(posterCreepy<=0)setCreepy(false);}if(hall){hall.t-=dt;if(hall.t<=0)hall=null;}
 if(NIGHT>=2&&gameT/HOUR>=(NIGHT>=3?1.5:3)&&!PO){hallT-=dt;if(hallT<=0){hallT=rand(18,40)/(1+NIGHT*0.15);const r=Math.random();
  if(r<0.35){hall={type:'face',t:rand(0.06,0.14),who:['gus','oph','grin'][Math.floor(Math.random()*3)]};sfxWhisper();}
  else if(r<0.6)hall={type:'text',t:0.2,text:['STAY','SMILE','BEHIND YOU','JOIN US','NO EXIT'][Math.floor(Math.random()*5)]};
  else{posterCreepy=rand(6,12);setCreepy(true);}}}
 ambT-=dt;if(ambT<=0&&!PO){ambT=rand(7,18);const cand=FLOORS.filter(i=>{const d=Math.hypot(i%MW+.5-P.x,Math.floor(i/MW)+.5-P.y);return d>5&&d<14;});if(cand.length){const i=cand[Math.floor(Math.random()*cand.length)],x=i%MW+.5,y=Math.floor(i/MW)+.5,r=Math.random();
  if(r<0.3)sfxClank(x,y);else if(r<0.5)sfxCreak(x,y);else if(r<0.66&&gameT>HOUR*1.5)sfxLaugh(x,y);else if(r<0.82){sfxThud(x,y,0.5);setTimeout(()=>sfxThud(x,y,0.45),450);}else if(r<0.9&&NIGHT>=3)sfxHum(x,y);else sfxWhisper();}}
 updateEvents(dt);updateInstruments();updateLoops();}
