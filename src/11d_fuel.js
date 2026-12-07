/* ================= FUEL (THE GENERATOR) ================= */
// The generator runs on gas. A few cans lie around the building each night: pick one up (you can carry one at a time,
// and it slows you down a little), take it to the generator off the west hall and hold USE to pour it in for a chunk
// of power. Pouring is quiet; the walk there and back is the risk. In multiplayer the host owns the cans.
const FUEL_SPOTS=[[27.6,11.5],[23.3,21.4],[6.9,2.5],[1.7,11.5],[29.3,2.5],[8.2,12.5],[23.5,6.3],[16.6,15.6],[8.4,17.3],[28.5,17.5],[2.7,19.8],[20.6,12.6],[13.2,6.2]];
const FUEL={cans:[],run:0},FUEL_N=4,FUEL_POUR=2.6,FUEL_GAIN=22,FUEL_NODES=[];
for(let i=0;i<FUEL_N;i++){const n=nd(D(g=>{const R=[.66,.1,.07];g.tex('metalp').box(0,0.13,0,0.2,0.24,0.1,R).box(0,0.255,0,0.2,0.018,0.1,[.5,.08,.06]);
 for(const dx of[-0.06,0,0.06])g.box(dx,0.285,0,0.018,0.04,0.02,[.3,.3,.3]);g.box(0,0.305,0,0.15,0.016,0.025,[.25,.25,.25]);
 g.push().t(0.075,0.27,0).rz(-0.6).cyl(0,0,0,0.015,0.012,0.08,6,[.75,.6,.12]).pop();}),[0,-9,0]);n.hide=true;FUEL_NODES.push(n);PROPN.push(n);}
// fresh cans for the night: four on the first two nights, three after that
function fuelPlace(){const ok=FUEL_SPOTS.filter(([x,y])=>{const i=Math.floor(y)*MW+Math.floor(x);return MAP[i]===0&&!BLOCK[i]&&!inOffice(x,y);});
 for(let i=ok.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ok[i],ok[j]]=[ok[j],ok[i]];}
 FUEL.cans=ok.slice(0,NIGHT<=2?4:3).map(([x,y])=>({x,y,st:0,by:-1,r:Math.random()*TAU}));FUEL.run=0;P.can=-1;P.pour=0;}
function fuelProps(){FUEL_NODES.forEach((n,i)=>{const c=FUEL.cans[i];n.hide=!c||c.st!==0;if(n.hide)return;n.p[0]=c.x;n.p[2]=c.y;n.p[1]=FH[Math.floor(c.y)*MW+Math.floor(c.x)]||0;n.r[1]=c.r||0;});}
function fuelInteract(){if(P.can>=0)return;FUEL.cans.forEach((c,i)=>{if(c.st!==0)return;const dx=c.x-P.x,dy=c.y-P.y,dist=Math.hypot(dx,dy);if(dist>1.2)return;
 const f=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/(dist||1);if((f>0.4||dist<0.5)&&(!INTER||dist<INTER.dist))INTER={type:'can',i,dist,label:'PICK UP THE FUEL CAN'};});}
function fuelPick(i){const c=FUEL.cans[i];if(!c||c.st!==0)return;playS('clank_1',{vol:0.25,rate:1.6,rev:0.1});
 if(NET.live&&!NET.host){netToHost({t:'can',i});return;}c.st=1;c.by=NET.live?NET.slot:0;P.can=i;}
// pour it in: the can is used up and the power jumps; the generator runs for a few seconds
function fuelUse(i){const c=FUEL.cans[i];if(!c||c.st!==1)return;c.st=2;power=Math.min(100,power+FUEL_GAIN);FUEL.run=4;if(c.by===(NET.live?NET.slot:0))P.can=-1;
 NET.fwd=true;sfxBreaker(GEN.x,GEN.y,0.6);NET.fwd=false;}
// a guard who goes down drops their can where they fell
function fuelDrop(slot,x,y){for(const c of FUEL.cans)if(c.st===1&&c.by===slot){c.st=0;c.by=-1;c.x=x;c.y=y;}}
function fuelPrompt(){if(P.can<0)return'THE GENERATOR NEEDS FUEL. LOOK FOR A GAS CAN';if(P.crankHold)return'POURING'+'...'.slice(0,1+Math.floor((P.pour||0)*2.5)%3);return(TOUCH?'HOLD USE: ':'HOLD [E]: ')+'POUR IN THE FUEL';}
