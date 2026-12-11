/* ================= RENDER STATES ================= */
function eyeY(){return P.fy+EYE+P.bobY;}
function renderPlay(dt){updateModels(dt);updateProps(dt);HB.fill(0);if(NET.live)netUpdateAvatars(dt);
 if(P.role==='m'&&NET.live){renderMascotView(dt);netHUD();hudFlush();return;}
 if(P.cams){const c=CAMS[P.cam],yaw=c.a+Math.sin(NOW*0.45+P.cam*1.7)*c.sw;setCam(c.x,c.h,c.y,yaw,c.p,1.2);curFlash=0;
  drawScene({amb:[0.06,0.07,0.06],fog:0.05,lg:1.3,dust:true,spot:{x:c.x,y:c.h-0.35,z:c.y,dx:VIEW.fx,dy:VIEW.fy,dz:VIEW.fz,col:[0.95,1.05,0.95],ci:Math.cos(0.45),co:Math.cos(0.9),rng:15},extra:()=>drawPhantomFor(true)});
  for(const a of ANIMS){a.obs=!a.hidden&&checkSeen(a,true);a.lit=false;}
  let st=Math.min(1,camStatic);if(GUS.state!=='off'&&Math.hypot(GUS.x-c.x,GUS.y-c.y)<2.6)st=Math.max(st,0.3);
  postPass({cam:1,st,bloom:0.6,dark:acDark()});drawCamHUD();drawCamMsg();}
 else{const sh=shake+fear*0.22,ey=eyeY();setCam(P.x+(Math.random()-.5)*sh*0.02,ey+(Math.random()-.5)*sh*0.02,P.y,P.a+(Math.random()-.5)*sh*0.03,P.pitch,0.95);
  // the flashlight stutters when power is low, when Mr. Grin is close, or when something is watching
  let fl=(P.flash&&!PO)?1:0;
  if(fl){let rate=power<15?3:0;if(GRIN.state==='show'&&!GRIN.hidden)rate+=2.5;if(phantom&&phantom.cam===undefined)rate+=4;
   if(flkT>0){flkT-=dt;fl=0.12;}else if(Math.random()<dt*rate)flkT=rand(0.04,0.16);}
  curFlash=fl;const rx=-Math.sin(P.a),rz=Math.cos(P.a);
  drawScene({amb:AMB_V,fog:0.085,dust:true,realShadows:true,spot:curFlash?{x:P.x+rx*0.14,y:ey-0.12,z:P.y+rz*0.14,dx:VIEW.fx,dy:VIEW.fy,dz:VIEW.fz,col:[1.9*curFlash,1.75*curFlash,1.45*curFlash],ci:Math.cos(0.22),co:Math.cos(0.46),rng:13}:null,extra:()=>{drawPhantomFor(false);drawEventsFor(false);}});
  for(const a of ANIMS){a.obs=!a.hidden&&checkSeen(a,false);a.lit=a.id==='grin'?grinLit(a):a.id==='oph'?ophLit(a):a.id==='noo'?nooLit(a):false;}
  postPass({cam:0,bright:P.cams?1:eyeAdapt(dt),red:redPulse,glitch:glitch+(PO&&PO.phase>=1?0.05:0),grain:0.035+fear*0.03,fear,pulse:redPulse,ca:0.004+fear*0.012,dark:acDark(),heat:acHeat()});drawHUD(dt);drawHall();if(GFXK==='cam'&&!P.cams)drawRec();}
 if(NET.live)netHUD();if(tabletT>0)noiseScreen(200,true);hudFlush();}
function renderJump(dt){jsT+=dt;const a=killerA,m=a.mdl,ey=P.fy+EYE,fx=Math.cos(P.a),fz=Math.sin(P.a),rx=-fz,rz=fx;
 updateProps(dt);const J=jumpChoreo(a,jsT,dt);
 // place the model so that its face (not its body) lands where the choreography wants it
 m.root.p[0]=P.x;m.root.p[1]=0;m.root.p[2]=P.y;m.root.r[0]=0;m.root.r[2]=0;m.root.r[1]=Math.atan2(-fx,-fz);worldOf(m.root,IDM);const f=xform(m.head.wm,FACEPT[a.id]);
 m.root.p[0]+=P.x+fx*J.dist+rx*J.side-f[0];m.root.p[1]+=ey+J.up-f[1];m.root.p[2]+=P.y+fz*J.dist+rz*J.side-f[2];
 const sh=J.shake;setCam(P.x+(Math.random()-.5)*sh*0.035,ey+J.camY+(Math.random()-.5)*sh*0.035,P.y,P.a+(Math.random()-.5)*sh*0.035,J.pitch+(Math.random()-.5)*sh*0.02,0.95,J.roll);
 drawScene({amb:[0.05,0.03,0.03],fog:0.05,shadows:false,spot:{x:P.x,y:ey+0.08,z:P.y,dx:fx,dy:-0.05,dz:fz,col:[1.7,1.35,1.2],ci:Math.cos(0.45),co:Math.cos(0.85),rng:4}});
 postPass({cam:0,red:0.9,glitch:0.45+0.35*Math.random(),grain:0.08,ca:0.02+sh*0.025,fear:1,bloom:0.8});HB.fill(0);if(Math.floor(jsT*20)%4===0)blendR(0,0,W,H,180,0,0,0.25);hudFlush();
 if(jsT>1.45){const af=NET.after;NET.after=null;if(NET.live)netSpectate();else if(af==='win')win();else{STATE='dead';deadT=0;overlayShown=false;}}}
// Game over: the mascot's face frozen on a black-and-white, static-filled security feed.
function renderDead(dt){deadT+=dt;const a=killerA,m=a.mdl,ey=P.fy+EYE,fx=Math.cos(P.a),fz=Math.sin(P.a);
 jumpChoreo(a,1.05,1);m.root.p[0]=P.x;m.root.p[1]=0;m.root.p[2]=P.y;m.root.r[1]=Math.atan2(-fx,-fz);worldOf(m.root,IDM);const f=xform(m.head.wm,FACEPT[a.id]),dd=0.7+deadT*0.02;
 m.root.p[0]+=P.x+fx*dd-f[0];m.root.p[1]+=ey-0.05-f[1];m.root.p[2]+=P.y+fz*dd-f[2];
 setCam(P.x,ey,P.y,P.a,0,0.95);drawScene({amb:[0.05,0.05,0.05],fog:0.05,shadows:false,spot:{x:P.x,y:ey+0.1,z:P.y,dx:fx,dy:-0.1,dz:fz,col:[1.8,1.8,1.8],ci:Math.cos(0.5),co:Math.cos(0.9),rng:4}});
 postPass({cam:1,st:deadT<0.45?1.3:0.1+(Math.random()<0.05?0.7:0.08*Math.random()),bloom:0.5});HB.fill(0);blendR(0,Math.round(H*0.2)-6,W,52,0,0,0,0.55);
 drawC('GAME OVER',Math.round(H*0.2),C.r,4,C.sh);drawC((killCause==='air'||killCause==='heat'?'YOU PASSED OUT. ':'')+KNAME[killer]+' FOUND YOU',Math.round(H*0.2)+28,C.w,1,C.sh);drawC('YOU LASTED UNTIL '+hourStr()+' AM',Math.round(H*0.2)+38,C.g,1,C.sh);hudFlush();
 if(deadT>0.9&&!overlayShown){overlayShown=true;$('deadTip').textContent=TIPS[killCause]||TIPS[killer];label($('bRetry'),'TRY AGAIN',3);label($('bMenuD'),'MAIN MENU',3);$('bRetry').disabled=false;if(NET.on){netEndButtons('dead');$('deadTip').textContent=NET.mode==='vs'?'The mascots caught every guard.':'Nobody made it to 6 AM.';}showOv('dead',true);}}
function renderWin(dt){if(NET.on&&P.role==='m'){renderMascWin(dt);return;}winT+=dt;clearGL();HB.fill(0xFF000000);const sc=6,t=clamp((winT-1.0)/1.2,0,1),e=t*t*(3-2*t),tw=textW('5 AM',sc),x0=Math.round((W-tw)/2),y0=Math.round(H/2-24);
 CLY0=y0;CLY1=y0+5*sc;drawText('5',x0,y0-e*7*sc,C.w,sc);drawText('6',x0,y0+(1-e)*7*sc,C.w,sc);CLY0=0;CLY1=1e9;drawText('AM',x0+8*sc,y0,C.w,sc);
 if(winT>3)drawC('NIGHT '+NIGHT+' COMPLETE',y0+5*sc+12,C.y,2);hudFlush();
 if(winT>3.8&&!overlayShown){overlayShown=true;const tc=tapeCount();$('winTip').textContent=NIGHT===5?'You survived the week. Paycheck: $120.50. Night 6 is now unlocked.':NIGHT===7?SECRET_END:NIGHT===6?(store.n7?"You beat Night 6, and you found every tape. The phone is ringing. Night 7 is open.":"You beat Night 6. Grinwell's has never had an employee like you."+(tc<TAPES.length?' Tapes found: '+tc+' of '+TAPES.length+'.':'')):'The sun is up. The mascots are back on stage, as if nothing happened.'+(tc<TAPES.length&&NIGHT>=1?' Tapes found: '+tc+' of '+TAPES.length+'.':'');
  label($('bNext'),NIGHT===6?(store.n7?'NIGHT 7':'PLAY NIGHT 6 AGAIN'):NIGHT===7?'PLAY NIGHT 7 AGAIN':'NIGHT '+(NIGHT+1),3);label($('bMenuW'),'MAIN MENU',3);$('bNext').disabled=false;if(NET.on){netEndButtons('win');$('winTip').textContent=NET.mode==='vs'?'The guards held out until morning.':'Your crew made it to morning.'+(NET.G.some(g=>g.dead&&g.role==='g')?' Not everyone, though.':'');}showOv('win',true);}}
