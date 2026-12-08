/* ================= DESK GADGETS: THE PHONE (NIGHT 6) AND THE MUSIC BOX (NIGHT 7) ================= */
// Night 6: once the day guy's call has been cut off, Harold rings the office phone every minute or so. Each ring is
// loud enough to draw Gus to the office (emitNoise), so answer it at the desk, or let it ring while you're out in the
// building and use it as a lure. Answering gets you one of his lines (HCALLS); the first call you let ring out, he says
// HMISS anyway. Night 7: Harold's music box sits on the desk playing the song from the tapes. It runs down in about
// 45 s (the song slows and sags as it goes) and holding USE on it winds it back up. If it stops, the show starts
// (SHOWTIME): the band is faster, Gus heads straight for you and Noodles makes for the office, until it's wound past
// halfway. In multiplayer the host owns both; neither is used in versus.
const PHONE={x:16.74,y:19.6,on:false,ring:false,rings:0,ringT:0,next:-1,calls:0,miss:0,lift:0},PH_RINGS=6,PH_GAP=[40,65];
const MB={x:15.3,y:19.64,on:false,wind:1,show:false,noteT:0,mi:0,windT:0,crank:0},MB_DRAIN=1/45,MB_WIND=1/2.2;
// the phone: a beige desk phone with a separate handset that rattles when it rings and lifts when answered
const PHONE_BASE=nd(D(g=>{const B=[.7,.63,.5];g.tex('metalp').box(0,0.025,0,0.17,0.05,0.13,B).box(0,0.052,0.035,0.12,0.012,0.05,[.62,.56,.44]);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)g.box(-0.03+i*0.03,0.06,0.02+j*0.016,0.018,0.006,0.01,[.85,.83,.78]);
 for(const sx of[-0.07,0.07])g.box(sx,0.062,-0.03,0.022,0.025,0.03,[.6,.54,.42]);
 g.tex('white').tube([[0.085,0.02,0.02],[0.13,0.012,0.06],[0.11,0.01,0.12],[0.06,0.012,0.1]],[0.005,0.005,0.005,0.005],3,[.15,.14,.12]);}),[PHONE.x,0.515,PHONE.y]);
const PHONE_HS=nd(D(g=>{const B=[.7,.63,.5];g.tex('metalp').box(0,0,0,0.19,0.03,0.04,B);for(const sx of[-0.085,0.085])g.box(sx,-0.012,0,0.045,0.035,0.055,[.66,.6,.47]);}),[0,0.088,-0.03]);
PHONE_BASE.kids.push(PHONE_HS);PROPN.push(PHONE_BASE);
// the music box: a little wooden box, lid propped open on a figurine, crank on the side (night 7 only)
const MB_NODE=nd(D(g=>{const W=[.42,.25,.13],BR=[.78,.6,.24];g.tex('woodp').box(0,0.04,0,0.15,0.08,0.11,W).box(0,0.083,0,0.155,0.006,0.115,[.36,.21,.11]);
 for(const sx of[-0.072,0.072])for(const sz of[-0.052,0.052])g.box(sx,0.04,sz,0.012,0.082,0.012,BR);
 g.push().t(0,0.086,-0.055).rx(-1.1).tex('woodp').box(0,0,0.055,0.15,0.008,0.11,W).pop();
 g.tex('white').cyl(0,0.086,0,0.018,0.02,0.012,8,BR).cyl(0,0.098,0,0.01,0.012,0.03,6,[.85,.82,.75]).sph(0,0.14,0,0.017,0.018,0.016,6,4,[.9,.86,.78]);
 g.box(0,0.137,0.016,0.018,0.003,0.003,[.25,.05,.05]);}),[MB.x,0.515,MB.y]);
const MB_CRANK=nd(D(g=>{g.tex('metalp').box(0.012,0,0,0.024,0.006,0.006,[.78,.6,.24]).box(0.024,0,0.012,0.006,0.006,0.03,[.78,.6,.24]).cyl(0.024,-0.004,0.03,0.006,0.006,0.022,6,[.3,.18,.1]);}),[0.076,0.045,0]);
MB_NODE.kids.push(MB_CRANK);MB_NODE.hide=true;PROPN.push(MB_NODE);

function nightGadgets(){const vs=NET.live&&NET.mode==='vs';PHONE.on=NIGHT===6&&!vs;PHONE.ring=false;PHONE.next=-1;PHONE.calls=0;PHONE.miss=0;PHONE.lift=0;
 MB.on=NIGHT===7&&!vs;MB.wind=1;MB.show=false;MB.noteT=1.5;MB.mi=0;MB_NODE.hide=!MB.on;}
// host / single player
function updateGadgets(dt){
 if(PHONE.on){if(PHONE.next<0&&callEnd>=0)PHONE.next=gameT+18;
  if(!PHONE.ring&&PHONE.next>0&&gameT>=PHONE.next&&gameT<HOUR*5.8){PHONE.ring=true;PHONE.rings=0;PHONE.ringT=0;}
  if(PHONE.ring){PHONE.ringT-=dt;if(PHONE.ringT<=0){if(PHONE.rings>=PH_RINGS)phoneMissed();else{PHONE.rings++;PHONE.ringT=3;sfxRing(PHONE.x,PHONE.y);emitNoise(PHONE.x,PHONE.y,13);}}}}
 if(MB.on){if(mbHolding())MB.wind=Math.min(1,MB.wind+MB_WIND*dt);else MB.wind=Math.max(0,MB.wind-MB_DRAIN*dt);
  if(!MB.show&&MB.wind<=0){MB.show=true;gadgetSay(SHOWTIME);NET.fwd=true;sfxStinger(1);NET.fwd=false;}else if(MB.show&&MB.wind>=0.5)MB.show=false;}}
function phoneAnswer(){if(!PHONE.ring)return;PHONE.ring=false;PHONE.next=gameT+rand(PH_GAP[0],PH_GAP[1]);
 gadgetSay(hcall(PHONE.calls));PHONE.calls++;PHONE.lift=4;NET.fwd=true;sfxClick();NET.fwd=false;}
// the n-th answered call: the lines in order, then round again (skipping the first, which explains the phone)
const hcall=n=>HCALLS[n<HCALLS.length?n:1+(n-1)%(HCALLS.length-1)];
function phoneMissed(){PHONE.ring=false;PHONE.next=gameT+rand(PH_GAP[0],PH_GAP[1])*0.6;PHONE.miss++;if(PHONE.miss===1)gadgetSay(HMISS);}
// Harold's lines go straight to the front of the queue (they wait for a line that's already playing)
function gadgetSay(t){if(P.role==='m')return;msgQ.unshift({k:'now',text:t,style:'other'});voicePrep([t]);}
// anyone (alive, in the office, looking at it) holding USE on the box
function mbHolding(){if(P.windHold)return true;return NET.live&&NET.G.some(g=>g.slot!==NET.slot&&!g.dead&&g.role==='g'&&g.st.windHold&&Math.hypot(g.st.x-MB.x,g.st.y-MB.y)<1.8);}
// every client: the props, the ringing rattle, the song
function gadgetLocal(dt){
 const rg=PHONE.ring&&NOW%3<1.2;PHONE_BASE.p[0]=PHONE.x+(rg?(Math.random()-.5)*0.006:0);PHONE.lift=Math.max(0,PHONE.lift-dt);
 const up=Math.min(1,PHONE.lift*3,(4-PHONE.lift)*4);PHONE_HS.p[1]=0.088+(rg?Math.random()*0.006:0)+up*0.13;PHONE_HS.p[2]=-0.03+up*0.06;PHONE_HS.r[0]=-up*0.9;
 if(!MB.on||PO)return;MB_CRANK.r[0]-=dt*(P.windHold?9:MB.wind>0?0.8:0);
 if(P.windHold){MB.windT-=dt;if(MB.windT<=0){MB.windT=0.55;playS('wind',{x:MB.x,y:MB.y,max:8,vol:0.35,rate:1.4,vary:0.05,rev:0.1});}}
 if(MB.wind<=0)return;MB.noteT-=dt;if(MB.noteT>0)return;
 // the song from the tapes; below a third wound it slows down and goes flat
 const sag=Math.max(0,0.33-MB.wind)/0.33,nn=MBOX[MB.mi%MBOX.length];MB.mi++;MB.noteT=nn[1]*0.36*(1+sag*1.2);
 if(nn[0])sfxNote(nn[0]-sag*1.5,MB.x,MB.y,14,0.6);}
function gadgetInteract(){const look=(x,y,maxD,minF)=>{const dx=x-P.x,dy=y-P.y,dist=Math.hypot(dx,dy);if(dist>maxD||dist<0.2)return 0;const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/dist;return f>minF?f:0;};
 if(PHONE.on&&PHONE.ring){const f=look(PHONE.x,PHONE.y,1.7,0.9);if(f&&(!INTER||INTER.type==='fan'))INTER={type:'phone',dist:0.5};}
 if(MB.on){const f=look(MB.x,MB.y,1.6,0.93);if(f&&(!INTER||INTER.type==='fan'))INTER={type:'mbox',dist:0.5};}}
function gadgetPrompt(){const k=TOUCH?'USE':'[E]';if(INTER.type==='phone')return k+': ANSWER THE PHONE';return(TOUCH?'HOLD USE':'HOLD [E]')+': WIND THE MUSIC BOX ('+Math.round(MB.wind*100)+'%)';}
function gadgetUse(){if(INTER.type!=='phone')return false;if(NET.live&&!NET.host)netToHost({t:'phone'});else phoneAnswer();return true;}
