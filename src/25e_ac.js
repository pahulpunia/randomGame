/* ================= THE BROKEN AC (NIGHTS 4+) ================= */
// From night 4 the office AC is broken. With both doors shut the air runs out: the picture closes in and fades to
// black, and you hear yourself gasping. Open a door for a few seconds and it comes back. From night 5 the office
// also heats up (faster with the doors shut): the picture shimmers and turns orange. The desk fan cools it down but
// costs power while it runs. If either gets you, you pass out, and whatever is nearest finds you.
// There's no meter on purpose: you read it off the screen. In multiplayer the host owns these numbers.
const OAC={air:1,heat:0,on:false,hot:false,breathT:0};
function acReset(){OAC.on=NIGHT>=4;OAC.hot=NIGHT>=5;OAC.air=1;OAC.heat=OAC.hot?0.2:0;OAC.breathT=0;if(OAC.hot)fanOn=false;}
const acFan=()=>OAC.hot&&fanOn&&!PO&&power>0;
// host / single player: how the office air and heat change
function acUpdate(dt){if(!OAC.on)return;
 const closed=DOORS.filter(d=>d.target===0&&d.open<0.3).length,k=NIGHT>=5?1.25:1;
 if(PO||closed===0)OAC.air+=dt/6;else OAC.air-=dt*k/(closed===2?26:95);
 OAC.air=clamp(OAC.air,0,1);
 if(OAC.hot){OAC.heat+=dt*(acFan()?-1/28:(1/80+closed/240));OAC.heat=clamp(OAC.heat,0,1);}
 if(OAC.air<=0||OAC.heat>=1)acFaint(OAC.air<=0?'air':'heat');}
// passing out: every guard in the office goes down; the nearest awake mascot is the one that finds them
function acFaint(cause){const who=g=>{let b=GUS,bd=1e9;for(const a of ANIMS){if(a.state==='off'||a.id==='noo')continue;const d=Math.hypot(a.x-g.x,a.y-g.y);if(d<bd){bd=d;b=a;}}return b.id;};
 if(NET.live){for(const g of netGuards())if(inOffice(g.st.x,g.st.y)){const id=who(g.st);netAs(g,()=>jumpscare(id,cause));}}
 else if(inOffice(P.x,P.y)&&!P.dead)jumpscare(who(P),cause);
 OAC.air=Math.max(OAC.air,0.45);OAC.heat=Math.min(OAC.heat,0.6);}
// what this player sees and hears (only inside the office)
function acDark(){if(!OAC.on||P.dead||P.role==='m'||!inOffice(P.x,P.y))return 0;const a=clamp((0.55-OAC.air)/0.55,0,1),h=clamp((OAC.heat-0.82)/0.18,0,1);return Math.max(a*a*(3-2*a),h*0.85);}
function acHeat(){if(!OAC.hot||P.dead||P.role==='m'||!inOffice(P.x,P.y))return 0;return clamp((OAC.heat-0.45)/0.55,0,1);}
function acLocal(dt){const d=acDark();if(d<0.15)return;OAC.breathT-=dt;if(OAC.breathT<=0){const per=lerp(2.6,1.1,d);OAC.breathT=per;sfxBreath(0.05+0.1*d,per);}}
