/* ================= NIGHT EVENTS ================= */
// Scripted moments that keep each night eventful without giving the player chores, plus the collectible tapes.
// Night 1 teaches and unsettles; nights 2 to 6 each get a signature event; night 7 (secret) gets everything.
let EV={},sighting=null;
const ARCADE_POS=[3.2,9.0],DRAWING_POS=[16.92,22.98];
// which events run on which night
const EVN={stare:[1],window:[1,6,7],arcade:{2:150,6:60,7:40},lights:{3:200,6:150,7:100},drawing:[2,7],finale:[1],surge:{4:160,6:240,7:200},audience:[3,7],camMsg:[5,6,7]};
function resetEvents(playing){if(EV.drawn)swapTex('drawing',0);if(EV.arcadeOn)swapTex('arcadeS',0);
 for(const L of LIGHTS)L.ev=undefined;GUS.stare=null;sighting=null;
 EV={stare:0,stareT:0,windowDone:false,arcadeOn:false,arcadeT:0,lights:0,lightsT:0,lightsI:0,drawn:false,drawSeen:false,drawT:0,finale:false,surge:0,surgeT:0,lampT:0,cut:0,cutT:0,camMsgT:0,camMsgCam:-1};
 placeAudience(playing&&EVN.audience.includes(NIGHT));
 if(playing&&EVN.audience.includes(NIGHT)){OPH.x=11.6;OPH.y=14.6;OPH.face=Math.PI/2;OPH.vy=FH[14*MW+11];}
 placeTapes(playing);}
const evOn=(k)=>Array.isArray(EVN[k])?EVN[k].includes(NIGHT):EVN[k][NIGHT]!==undefined;
const lookAt=(x,y)=>{const dx=x-P.x,dy=y-P.y;return{d:Math.hypot(dx,dy),da:Math.abs(wrapA(Math.atan2(dy,dx)-P.a))};};

function updateEvents(dt){if(STATE!=='play'||PO)return;
 // ---- camera stare: Gus turns to look into the stage camera while you're watching another feed, then he's gone
 if(evOn('stare')&&GUS.state==='off'&&EV.stare<4){
  const onStage=P.cams&&P.cam===0;
  if(EV.stare===0&&onStage){EV.stareT+=dt;if(EV.stareT>1.5){EV.stare=1;EV.stareT=0;}}
  else if(EV.stare===1&&!onStage){EV.stare=2;GUS.stare={x:CAMS[0].x,y:CAMS[0].y,h:CAMS[0].h};}
  else if(EV.stare===2&&onStage){EV.stareT+=dt;if(EV.stareT>1.4){EV.stare=3;camStatic=1.4;sfxStatic(0.6,0.35);GUS.hidden=true;GUS.stare=null;EV.stareT=0;}}
  else if(EV.stare===3&&!onStage)EV.stare=4;}
 if(GUS.hidden&&GUS.state!=='off'&&EV.stare>=3&&EV.stare<9){EV.stare=9;GUS.hidden=false;const far=WAYPOINTS.filter(p=>Math.hypot(p[0]-P.x,p[1]-P.y)>10);const w=far[Math.floor(Math.random()*far.length)]||WAYPOINTS[2];GUS.x=w[0];GUS.y=w[1];GUS.vy=FH[Math.floor(w[1])*MW+Math.floor(w[0])];GUS.path=[];}
 // ---- a figure standing in the dark dining room that's gone once you look away
 if(evOn('window')&&!EV.windowDone&&gameT>20&&!P.cams){const r=ROOM[Math.floor(P.y)*MW+Math.floor(P.x)];if(r===R_WHALL||r===R_EHALL||r===R_DINING){if(spawnSighting())EV.windowDone=true;}}
 if(sighting){const s=sighting,{d,da}=lookAt(s.x,s.y);s.t+=dt;if(da<0.25&&!s.seen){s.seenT+=dt;if(s.seenT>0.35){s.seen=true;sfxStinger(0.5);}}
  if(P.cams||d<3.2||(s.seen&&da>0.75)||s.t>14||!los(P.x,P.y,s.x,s.y)){if(da<0.3&&d<3.2)glitch=Math.max(glitch,0.4);sighting=null;}}
 // ---- the arcade switches itself on and plays its tune; every machine now shows the same high score
 if(evOn('arcade')&&!EV.arcadeOn&&gameT>=EVN.arcade[NIGHT]){EV.arcadeOn=true;swapTex('arcadeS',1);sfxArcadeTune(ARCADE_POS[0],ARCADE_POS[1]);LIGHTS[4].ev=1.8;setTimeout(()=>{if(LIGHTS[4].ev)LIGHTS[4].ev=undefined;},6000);}
 // ---- the lights go out one by one, coming closer to the office, then all come back
 if(evOn('lights')&&EV.lights===0&&gameT>=EVN.lights[NIGHT]){EV.lights=1;EV.lightsI=0;EV.lightsT=0;
  EV.order=LIGHTS.map((L,i)=>i).filter(i=>!inOffice(LIGHTS[i].x,LIGHTS[i].z)).sort((a,b)=>Math.hypot(LIGHTS[b].x-16,LIGHTS[b].z-21)-Math.hypot(LIGHTS[a].x-16,LIGHTS[a].z-21));}
 if(EV.lights===1){EV.lightsT-=dt;if(EV.lightsT<=0){const i=EV.order[EV.lightsI++],L=LIGHTS[i];L.ev=0;sfxBreaker(L.x,L.z);EV.lightsT=0.55;if(EV.lightsI>=EV.order.length){EV.lights=2;EV.lightsT=4.5;}}}
 else if(EV.lights===2){EV.lightsT-=dt;if(EV.lightsT<=0){EV.lights=3;for(const L of LIGHTS){if(L.ev===0){L.ev=undefined;L.gf=rand(0.05,0.4);}}sfxBreaker(16,12,1.2);sfxStinger(0.45);}}
 // ---- the child's drawing in the office changes while your back is turned
 if(evOn('drawing')&&gameT>=240){const{d,da}=lookAt(DRAWING_POS[0],DRAWING_POS[1]);
  if(!EV.drawn&&(da>1.1||!inOffice(P.x,P.y))){EV.drawn=true;swapTex('drawing',1);}
  else if(EV.drawn&&!EV.drawSeen&&inOffice(P.x,P.y)&&da<0.35&&d<3.4){EV.drawT+=dt;if(EV.drawT>0.6){EV.drawSeen=true;sfxStinger(0.55);sfxWhisper();}}}
 // ---- night 1 finale: just before six, Gus comes for the office
 if(evOn('finale')&&!EV.finale&&gameT>=HOUR*5.5&&GUS.state!=='off'&&!GUS.hidden){const st=GUS.state;if(st==='idle'||st==='roam'||st==='pause'||st==='search'){EV.finale=true;
  const d=DOORS.slice().sort((a,b)=>Math.hypot(a.ox-GUS.x,a.oy-GUS.y)-Math.hypot(b.ox-GUS.x,b.oy-GUS.y))[0];GUS.state='search';GUS.lkx=d.ox+0.5;GUS.lky=d.oy+0.5;GUS.lurked=false;setPath(GUS,GUS.lkx,GUS.lky,true);}}
 // ---- power surge: every light flares, then a blackout, and the desk lamp blows
 if(evOn('surge')&&EV.surge===0&&gameT>=EVN.surge[NIGHT]){EV.surge=1;EV.surgeT=0.45;for(const L of LIGHTS)L.ev=2.4;sfxBoom(0.7);sfxBreaker(16,20,1.4);}
 if(EV.surge===1){EV.surgeT-=dt;if(EV.surgeT<=0){EV.surge=2;EV.surgeT=0.9;for(const L of LIGHTS)L.ev=0;power=Math.max(1,power-8);sfxPop(15.24,19.47);}}
 else if(EV.surge===2){EV.surgeT-=dt;if(EV.surgeT<=0){EV.surge=3;EV.lampT=45;for(const L of LIGHTS)L.ev=undefined;LIGHTS[8].ev=0;}}
 if(EV.lampT>0){EV.lampT-=dt;if(EV.lampT<=0){LIGHTS[8].ev=undefined;LIGHTS[8].gf=0.3;}}
 // ---- Mr. Grin's messages, only visible on the cameras
 if(evOn('camMsg')&&P.cams){if(EV.camMsgCam!==P.cam){EV.camMsgCam=P.cam;EV.camMsgT=0;}EV.camMsgT+=dt;if(EV.camMsgT>1.6&&EV.camMsgT-dt<=1.6){camStatic=Math.max(camStatic,0.9);sfxStatic(0.25,0.2);}}else EV.camMsgCam=-1;
 updateCut(dt);updateTapes(dt);}

function spawnSighting(){let best=null,bs=-1;
 for(const i of FLOORS){if(BLOCK[i]||ROOM[i]!==R_DINING)continue;const x=i%MW+.5,y=Math.floor(i/MW)+.5,{d,da}=lookAt(x,y);if(d<5||d>10||da>0.32||!los(P.x,P.y,x,y))continue;
  sampleL(x,y);const lum=(SR+SG+SB)/3;if(lum>0.2)continue;const sc=Math.random()*0.5+(0.2-lum)*6-da*2;if(sc>bs){bs=sc;best={x,y};}}
 if(!best)return false;sighting={id:'gus',x:best.x,y:best.y,vy:FH[Math.floor(best.y)*MW+Math.floor(best.x)],face:Math.atan2(P.y-best.y,P.x-best.x),t:0,seen:false,seenT:0};return true;}
function drawEventsFor(cam){if(sighting&&!cam)drawSilhouette(sighting.id,sighting.x,sighting.y,sighting.vy,sighting.face);}

// A line finishing (or being hung up on). The opening call is over once its last timed line is done.
function endMsg(){msgCur=null;if(callEnd<0&&!msgQ.some(m=>typeof m.k==='number'))callEnd=gameT;}
// M or the HANG UP button: drops the rest of the opening call, or the rest of the tape that's playing.
function canSkip(){return !!(msgCur&&msgCur.style!=='aside'&&STATE==='play'&&!paused&&P.role!=='m');}
function skipCall(){if(!canSkip())return;voiceStop();const k=msgCur.k;
 if(typeof k==='number')msgQ=msgQ.filter(m=>typeof m.k!=='number');else if(k==='tape')while(msgQ.length&&msgQ[0].style==='tape')msgQ.shift();
 sfxClick();endMsg();}

// the phone call that gets cut off mid-sentence (messages marked cut in MSGS)
function updateCut(dt){if(msgCur&&msgCur.cut&&!msgCur.cutDone&&msgCur.t*msgCur.rate>=msgCur.text.length){msgCur.cutDone=true;msgCur.hold=0.35;EV.cut=1;EV.cutT=0.4;sfxPhoneCut();}
 if(EV.cut===1){EV.cutT-=dt;if(EV.cutT<=0){EV.cut=2;msgQ.unshift({k:'now',text:'(THE LINE GOES DEAD.)',style:'aside'});}}}

function placeAudience(on){AUD.forEach((n,i)=>{n.hide=!on;n.p[0]=11.22;n.p[1]=0;n.p[2]=17.6+i*1.05;n.r[1]=Math.PI/2;});}

// ---- collectible tapes (data and models in EVENT PROPS) ----
function placeTapes(playing){TAPES.forEach((t,i)=>{const on=playing&&NIGHT>=t.n&&NIGHT<7&&!tapeHave(i);t.node.hide=t.glint.hide=!on;const fy=FH[Math.floor(t.y)*MW+Math.floor(t.x)]+t.h;t.node.p[1]=fy;t.glint.p[1]=fy;});}
function updateTapes(dt){for(const t of TAPES){if(t.glint.hide)continue;const ph=(NOW+t.x)%1.6;t.glint.tint[3]=ph<0.14?1:0;}}
function extraInteract(){for(let i=0;i<TAPES.length;i++){const t=TAPES[i];if(t.node.hide)continue;const dx=t.x-P.x,dy=t.y-P.y,dist=Math.hypot(dx,dy);if(dist>1.3)continue;
  const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/(dist||1);if(f>0.55&&(!INTER||dist<INTER.dist))INTER={type:'tape',i,dist,label:'PICK UP THE TAPE'};}}
function useExtra(it){if(it.type!=='tape')return;const t=TAPES[it.i];store.tapes=(store.tapes||0)|(1<<it.i);save();t.node.hide=t.glint.hide=true;sfxTape();
 const k=tapeCount();const busy=callEnd<0||(msgCur&&msgCur.style!=='tape');if(busy)toast={t:2.2,s:'TAPE SAVED. IT PLAYS WHEN THE CALL ENDS'};
 voicePrep(t.lines);msgQ.unshift(...t.lines.map((s,j)=>({k:'tape',text:s,style:'tape'})),{k:'tape',text:k>=TAPES.length?'ALL 8 TAPES FOUND. SOMETHING IS WAITING AFTER NIGHT 6.':'TAPES FOUND: '+k+' OF '+TAPES.length,style:'aside'});}
// Mr. Grin's messages, scrawled across the camera feeds (night 5 onwards); nothing is there in person
const CAMMSG=['HE SEES YOU','SMILE','1987','WE KEPT HIS FACE','NO EXIT','STAY FOR CAKE','BEHIND YOU','HE IS STILL HERE','6 AM IS A LIE'];
function drawCamMsg(){if(!evOn('camMsg')||!P.cams||EV.camMsgT<1.6)return;const s=CAMMSG[P.cam%CAMMSG.length],sc=W>=400?3:2,w=textW(s,sc),x=Math.round(W*0.12+((P.cam*37)%5)*W*0.08),y=Math.round(H*(0.28+((P.cam*17)%4)*0.08)),j=Math.random()<0.15?2:0;
 const col=colA(170,12,10,0.8+0.2*Math.sin(NOW*9));for(let i=0;i<s.length;i++)drawText(s[i],Math.min(W-w-4,x)+i*4*sc+(j?(Math.random()-0.5)*j:0),y+Math.round(Math.sin(i*1.7+P.cam)*2),col,sc);}
