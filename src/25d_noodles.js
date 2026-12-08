/* ================= NOODLES: THE SNAKE IN THE VENTS ================= */
// Noodles crawls through the ceiling ducts from vent to vent (you hear him sliding overhead, and his eyes glint in
// the vent he's sitting in), now and then hanging out of a vent to look around, and works his way toward you.
// At the office vent he pushes on the grate: hold the handle underneath until he gives up and slithers away.
// If nobody holds it in time, he comes through. Out in the building, don't walk under a vent he's hanging from;
// light in his eyes sends him back up into the duct.
// States: off, wait (in the duct at vent g), peek (hanging out of vent g), duct (crawling from g to ng),
// push (at the office vent), drop (coming through, during his jumpscare).
function nooOccupied(){if(NET.live)return netGuards().some(g=>inOffice(g.st.x,g.st.y));return!P.dead&&P.role!=='m'&&inOffice(P.x,P.y);}
// the vent he wants: the office if you're in it, otherwise the one closest to you
function nooTargetVent(){if(inOffice(P.x,P.y))return VOFF;let b=0,bd=1e9;for(let i=0;i<VENTS.length;i++){if(i===VOFF)continue;const d=Math.hypot(VENTS[i].x-P.x,VENTS[i].y-P.y);if(d<bd){bd=d;b=i;}}return b;}
function nooPlace(a,i){const v=VENTS[i];a.g=i;a.x=v.x;a.y=v.y;}
function nooHop(a,to,k){const A=VENTS[a.g],B=VENTS[to];a.ng=to;a.prog=0;a.dur=Math.hypot(B.x-A.x,B.y-A.y)/(NC.noo.speed*(k||1)*pupK())+0.6;a.state='duct';a.hidden=true;a.slT=0.1;a.drop=0;}
function nooWait(a,t){a.state='wait';a.hidden=true;a.timer=t;a.drop=0;}
// pick the next vent: usually toward you, sometimes anywhere; away from you right after a scare
function nooMove(a){const c=NC.noo,tv=nooTargetVent(),nb=VADJ[a.g];let next;
 if(tv===a.g){if(!a.peeked&&a.g!==VOFF){nooPeek(a);return;}nooWait(a,rand(2,4));a.peeked=false;return;}
 if(a.scared){a.scared=false;const d=ventBFS(tv).dist;next=nb.reduce((b,i)=>d[i]>d[b]?i:b,nb[0]);}
 else if(Math.random()<(MB.show?1:c.aggr))next=ventRoute(a.g,tv)[0];
 else{const o=nb.filter(i=>i!==a.last&&i!==VOFF);next=o.length?o[Math.floor(Math.random()*o.length)]:nb[0];}
 if(next===undefined){nooWait(a,2);return;}
 a.last=a.g;nooHop(a,next,1);}
function nooPeek(a){a.peeked=true;a.state='peek';a.hidden=false;a.timer=netCtlOn(a)?30:rand(2.8,5);a.drop=0;a.fear=0;a.under=0;sfxHiss(a.x,a.y,0.8);}
// beaten (or done with a kill): slither off to a vent at least three ducts away and rest there
function nooRetreat(a,beaten){const c=NC.noo;a.push=0;a.res=0;if(beaten)a.ventCD=VS_VENT_CD;
 if(beaten){sfxThud(a.x,a.y,0.9);sfxHiss(a.x,a.y,1);}
 const{dist}=ventBFS(a.g),far=[];for(let i=0;i<VENTS.length;i++)if(dist[i]>=3)far.push(i);
 const t=far.length?far[Math.floor(Math.random()*far.length)]:0;a.route=ventRoute(a.g,t);a.rest=rand(c.cool[0],c.cool[1]);
 if(a.route.length)nooHop(a,a.route.shift(),1.8);else nooWait(a,a.rest);}
function updateNoo(a,dt){const c=NC.noo;
 if(a.state==='off'){if(gameT>=c.start){nooPlace(a,Math.random()<0.5?0:4);nooWait(a,rand(c.dwell[0],c.dwell[1]));a.last=-1;sfxHiss(a.x,a.y,0.6);}return;}
 a.timer-=dt;a.ventCD=Math.max(0,(a.ventCD||0)-dt);
 if(a.state==='duct'){a.prog+=dt/a.dur;const A=VENTS[a.g],B=VENTS[a.ng],k=Math.min(1,a.prog);a.x=A.x+(B.x-A.x)*k;a.y=A.y+(B.y-A.y)*k;a.face=Math.atan2(B.y-A.y,B.x-A.x);
  a.slT-=dt;if(a.slT<=0){a.slT=rand(0.45,0.8);sfxSlither(a.x,a.y);}
  if(a.prog>=1){nooPlace(a,a.ng);if(a.route&&a.route.length)nooHop(a,a.route.shift(),1.8);else{nooWait(a,a.rest||rand(c.dwell[0],c.dwell[1]));a.rest=0;a.peeked=false;}}
  return;}
 if(a.state==='wait'){a.face=Math.atan2(P.y-a.y,P.x-a.x);
  if(a.g===VOFF){if(nooOccupied()){a.state='push';a.push=0;a.res=0;a.rattleT=0.4;sfxRattle(a.x,a.y,1);}else if(a.timer<=0)nooRetreat(a,false);return;}
  if(netCtlOn(a))return;// in versus the mascot player picks where he goes
  if(a.timer<=0){if(!a.peeked&&Math.random()<c.peek)nooPeek(a);else nooMove(a);}
  return;}
 if(a.state==='peek'){a.drop=Math.min(1,a.drop+dt*2.4);a.face=Math.atan2(P.y-a.y,P.x-a.x);
  if(a.lit){a.fear+=dt;if(a.fear>0.8){sfxHiss(a.x,a.y,1);a.scared=true;nooWait(a,0.4);return;}}else a.fear=Math.max(0,a.fear-dt);
  // walking under him is a bad idea: a hiss, then he drops on you
  const dU=Math.hypot(P.x-a.x,P.y-a.y);
  if(dU<0.75&&!P.dead&&a.drop>0.6){if(a.under===0)sfxHiss(a.x,a.y,1.2);a.under+=dt;if(a.under>0.5){jumpscare('noo');a.under=0;return;}}else a.under=0;
  if(a.timer<=0)nooWait(a,0.4);
  return;}
 if(a.state==='push'){
  if(!nooOccupied()){nooWait(a,rand(4,7));return;}
  const held=netVentHold();a.rattleT-=dt;
  if(a.rattleT<=0){a.rattleT=held?rand(0.45,0.65):rand(0.2,0.32);sfxRattle(a.x,a.y,held?0.55:1);}
  if(held){a.res+=dt;a.push=Math.max(0,a.push-dt*0.3);if(a.res>=c.hold)nooRetreat(a,true);}
  else{a.push+=dt/c.grace;if(a.push>=1){if(inOffice(P.x,P.y)&&!P.dead){a.state='drop';jumpscare('noo');}else a.push=0.7;}}}}
// the office vent's handle: hold it from underneath (it freezes you in place, like the generator)
function ventInteract(){const dx=VENT.hx-P.x,dy=VENT.hy-P.y,dist=Math.hypot(dx,dy);if(dist>0.95||!inOffice(P.x,P.y))return;
 const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/(dist||1);if((f>0.2||dist<0.45)&&(!INTER||dist<INTER.dist||INTER.type==='door'))INTER={type:'vent',dist};}
function ventPrompt(){if(P.ventHold)return NOO.state==='push'?'HOLDING THE VENT SHUT...':'HOLDING THE VENT HANDLE';
 return(TOUCH?'HOLD USE: ':'HOLD [E]: ')+(NOO.state==='push'?'HOLD THE VENT SHUT':'HOLD THE VENT HANDLE');}
function netVentHold(){if(!NET.live)return!!P.ventHold;return NET.G.some(g=>!g.dead&&g.role==='g'&&g.st.ventHold);}
function nooLit(a){return a.state==='peek'&&faceLit(a,6,0.4);}
