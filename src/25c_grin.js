/* ================= MR. GRIN: HIDE AND SEEK, AND THE STRINGS ================= */
// From NC.grin.start each night Mr. Grin plays hide and seek. He hides in one of GRIN_SPOTS and the APPLAUSE signs (over
// the stage and on the office wall) light up and slowly die. Find him before they go out: hold your flashlight on his
// smile, or keep him on a camera feed. If the signs go dark first he comes for you, and only a shut office keeps him out
// (it costs power).
// While he's awake he also works the others like puppets: string tension builds on Gus and Ophelia (they get faster and
// faint strings show above them) until you cut the strings at the puppet rig in the passage behind the stage.
const GRIN_SPOTS=[{x:19.5,y:1.5,f:Math.PI/2},{x:5.9,y:2.55,f:Math.PI/2},{x:4.5,y:12.4,f:-2.3},{x:29.6,y:11.5,f:-2.4},
 {x:25.95,y:1.55,f:Math.PI/2},{x:28.3,y:21.85,f:-Math.PI/2},{x:2.75,y:21.55,f:-0.8},{x:23.3,y:12.4,f:-2.6}];
const HS={t:0,dur:60,last:-1,cool:0,seenT:0,litT:0,showT:0,found:0};
const PUP={T:0,cool:0,cut:0};
const hsDur=()=>clamp(80-NIGHT*6,40,72),pupK=()=>1+0.32*PUP.T;
function resetGrinGame(){Object.assign(HS,{t:0,dur:hsDur(),last:-1,cool:0,seenT:0,litT:0,showT:0,found:0});Object.assign(PUP,{T:0,cool:0,cut:0});P.rigHold=false;applauseLevel(0);rigLights();}
function applauseLevel(v){for(const n of APPLAUSE)n.tint[3]=v*1.7;}
function rigLights(){RIG.bulbs.forEach((b,i)=>{const on=PUP.T*5>i+0.15;b.tint[0]=b.tint[1]=b.tint[2]=on?3:0.35;b.tint[3]=on?1.4:0;});}
// a new round: a spot away from you and out of your sight
function hsStart(a){const ok=i=>i!==HS.last&&Math.hypot(GRIN_SPOTS[i].x-P.x,GRIN_SPOTS[i].y-P.y)>6&&!los(P.x,P.y,GRIN_SPOTS[i].x,GRIN_SPOTS[i].y);
 const opts=GRIN_SPOTS.map((s,i)=>i).filter(ok),i=opts.length?opts[Math.floor(Math.random()*opts.length)]:(HS.last+1)%GRIN_SPOTS.length,s=GRIN_SPOTS[i];
 HS.last=i;HS.t=0;HS.dur=hsDur();HS.seenT=0;HS.litT=0;a.x=s.x;a.y=s.y;a.face=s.f;a.vy=FH[Math.floor(s.y)*MW+Math.floor(s.x)];a.path=[];a.state='hide';a.hidden=false;a.jit=0;
 sfxHum(APPLAUSE[0].p[0],APPLAUSE[0].p[2]);}
function hsFound(a){a.state='found';a.hidden=true;a.jit=0;HS.found++;HS.cool=Math.max(8,rand(16,24)-NIGHT*1.5);applauseLevel(0);sfxLaugh(a.x,a.y);sfxServo(a.x,a.y);}
function updateGrin(a,dt){const c=NC.grin;
 if(a.state==='off'){if(gameT>=c.start){a.state='found';a.hidden=true;HS.cool=1.5;}return;}
 updatePuppets(dt);
 if(a.state==='found'){HS.cool-=dt;if(HS.cool<=0)hsStart(a);return;}
 if(a.state==='hide'){HS.t+=dt;const left=1-HS.t/HS.dur;applauseLevel(left>0.25?1:(Math.random()<0.18?0.15:left*4));
  if(a.lit){HS.litT+=dt;a.jit=1;}else{HS.litT=Math.max(0,HS.litT-dt*0.5);a.jit=0;}a.burn=HS.litT*1.8;
  if(P.cams&&a.obs)HS.seenT+=dt;else HS.seenT=Math.max(0,HS.seenT-dt*0.5);
  if(HS.litT>0.6||HS.seenT>1.1){hsFound(a);return;}
  if(HS.t>=HS.dur){a.state='show';HS.showT=0;a.jit=1;applauseLevel(0);sfxScreech(a.x,a.y);glitch=Math.max(glitch,0.45);}
  return;}
 if(a.state==='show'){HS.showT+=dt;a.jit=1;a.burn=1.1;
  if(a.lit&&HS.showT<1.2){hsFound(a);return;}// a last-second save
  if(HS.showT>3){const shut=inOffice(P.x,P.y)&&DOORS.every(d=>d.target===0&&d.open<0.1);
   if(shut){for(const d of DOORS){d.shake=0.4;sfxBang(d.x+.5,d.y+.5);}power=Math.max(0,power-6);a.state='found';a.hidden=true;a.jit=0;HS.cool=Math.max(10,rand(18,26)-NIGHT*1.5);}
   else jumpscare('grin');}}}
// string tension: builds while he's awake, snaps back to zero at the rig
function updatePuppets(dt){if(PUP.cool>0)PUP.cool-=dt;else PUP.T=Math.min(1,PUP.T+dt/Math.max(55,100-NIGHT*7));
 if(PUP.T>0.4&&Math.random()<dt*0.3*PUP.T){const a=Math.random()<0.5?GUS:OPH;if(!a.hidden)sfxCreak(a.x,a.y);}
 const hold=!!(INTER&&INTER.type==='rig'&&(keys.KeyE||tUse)&&!P.cams);P.rigHold=hold;
 if(hold&&PUP.T>0.05){PUP.cut+=dt;if(Math.random()<dt*6)sfxClank(RIG.x,RIG.y);
  if(PUP.cut>=1.4){PUP.T=0;PUP.cool=28;PUP.cut=0;sfxPop(RIG.x,RIG.y);sfxScreech(GRIN.x,GRIN.y);for(const a of[GUS,OPH])if(!a.hidden)sfxServo(a.x,a.y);}}
 else PUP.cut=Math.max(0,PUP.cut-dt*2);
 rigLights();}
function grinInteract(){const dx=RIG.x-P.x,dy=RIG.y-P.y,dist=Math.hypot(dx,dy);if(dist>1.3||GRIN.state==='off')return;const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/(dist||1);if(f>0.45&&(!INTER||dist<INTER.dist))INTER={type:'rig',dist};}
function rigPrompt(){if(PUP.T<0.05)return'THE STRINGS ARE SLACK';if(P.rigHold)return'CUTTING THE STRINGS'+'...'.slice(0,1+Math.floor(PUP.cut*2.2)%3);return(TOUCH?'HOLD USE: ':'HOLD [E]: ')+'CUT THE STRINGS';}
// the strings themselves: faint lines from the ceiling to Gus's and Ophelia's hands and heads
const STRB=gl.createBuffer(),STRV=new Float32Array(12*12);
function drawStrings(){if(PUP.T<0.04)return;let n=0;
 for(const a of[GUS,OPH]){if(a.hidden||a.state==='off'||!inView(a))continue;const m=a.mdl,js=a.id==='gus'?[m.armL.hand,m.armR.hand,m.head]:[m.wingL.fo,m.wingR.fo,m.head];
  for(const j of js){const p=xform(j.wm,[0,0,0]),top=CH[clamp(Math.floor(p[2]),0,MH-1)*MW+clamp(Math.floor(p[0]),0,MW-1)];
   for(const y of[top,p[1]]){const o=n*12;STRV[o]=p[0]+(y===top?Math.sin(NOW*0.7+o)*0.02:0);STRV[o+1]=y;STRV[o+2]=p[2];n++;}}}
 if(!n)return;const u=MP.u;gl.bindBuffer(gl.ARRAY_BUFFER,STRB);gl.bufferData(gl.ARRAY_BUFFER,STRV.subarray(0,n*12),gl.DYNAMIC_DRAW);bindVBO(STRB);
 gl.uniformMatrix4fv(u.uM,false,IDM);gl.uniform4f(u.uFlat,0.82,0.8,0.72,0.1+0.26*PUP.T);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
 gl.drawArrays(gl.LINES,0,n);gl.disable(gl.BLEND);gl.uniform4f(u.uFlat,0,0,0,0);bindVBO(DVBO);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);}
// puppet jerks on top of a pose: arms twitch up as if yanked
function pupJerk(m,a){if(PUP.T<0.2||a.state==='off'||a.hidden)return;const k=PUP.T,ph=NOW*2.3+(a.id==='gus'?0:1.7),j=Math.max(0,Math.sin(ph))**6*0.35*k;
 const L=m.armL?m.armL.up:m.wingL.up,R=m.armR?m.armR.up:m.wingR.up;L.tr[0]-=j;R.tr[0]-=j*0.6;L.tr[2]-=j*0.4;R.tr[2]+=j*0.5;m.head.tr[2]+=Math.sin(ph*0.5)*0.12*k;}
