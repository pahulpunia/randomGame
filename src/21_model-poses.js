/* ================= MODEL POSES ================= */
// Every joint has a target rotation (tr) and position (tp). Pose functions write targets each frame and
// poseApply eases the joints toward them (k = speed; 1e6 snaps). n.kk overrides the speed for one joint.
// n.rb is a fixed offset added to every pose (the skinned mascots hold their arms a little away from the body).
function rig(m){const list=[];(function walk(n){for(const k of n.kids){if(!k.fixed)list.push(k);walk(k);}})(m.root);
 for(const n of list){n.p0=n.p.slice();n.tr=[0,0,0];n.tp=n.p.slice();n.kk=0;}m.list=list;return m;}
function poseReset(m){for(const n of m.list){n.tr[0]=n.tr[1]=n.tr[2]=0;n.tp[0]=n.p0[0];n.tp[1]=n.p0[1];n.tp[2]=n.p0[2];n.kk=0;}}
function poseApply(m,dt,k){const f=k>=1e5?1:1-Math.exp(-k*dt);
 for(const n of m.list){const q=n.kk?(n.kk>=1e5?1:1-Math.exp(-n.kk*dt)):f;if(q<=0)continue;const r=n.r,p=n.p,tr=n.tr,tp=n.tp;
  const b=n.rb;if(b){r[0]+=(tr[0]+b[0]-r[0])*q;r[1]+=(tr[1]+b[1]-r[1])*q;r[2]+=(tr[2]+b[2]-r[2])*q;}else{r[0]+=(tr[0]-r[0])*q;r[1]+=(tr[1]-r[1])*q;r[2]+=(tr[2]-r[2])*q;}p[0]+=(tp[0]-p[0])*q;p[1]+=(tp[1]-p[1])*q;p[2]+=(tp[2]-p[2])*q;}}
function poseSnap(m){poseApply(m,1,1e6);}
const RT=(n,x,y,z)=>{n.tr[0]=x;n.tr[1]=y;n.tr[2]=z;};
const PT=(n,x,y,z)=>{n.tp[0]=n.p0[0]+x;n.tp[1]=n.p0[1]+y;n.tp[2]=n.p0[2]+z;};
const curl=(fs,v,spread)=>{fs.forEach((f,i)=>{f.tr[0]=v;f.tr[2]=(i-(fs.length-1)/2)*(spread||0);});};
const wrapA=x=>Math.atan2(Math.sin(x),Math.cos(x));
// Draw a model in a temporary pose without disturbing its real one (used for apparitions).
function withPose(m,fn,draw){const sv=m.list.map(n=>[n.r[0],n.r[1],n.r[2],n.p[0],n.p[1],n.p[2]]);poseReset(m);fn(m);poseSnap(m);draw();
 m.list.forEach((n,i)=>{const s=sv[i];n.r[0]=s[0];n.r[1]=s[1];n.r[2]=s[2];n.p[0]=s[3];n.p[1]=s[4];n.p[2]=s[5];});}

function twitch(a,dt,rate,amp){if(a.twT<=0&&Math.random()<dt*rate){a.twT=rand(0.12,0.4);a.twA=(Math.random()-.5)*amp;}}

function poseGus(a,dt){const m=a.mdl,st=a.state;poseReset(m);let k=10,F=0,Z=0,glow=0;
 const mv=a.moving;if(mv)a.wph+=dt*(st==='charge'?12.5:st==='hunt'?10:6.2);const s=Math.sin(a.wph),c=Math.cos(a.wph);
 const dpx=P.x-a.x,dpy=P.y-a.y,dP=Math.hypot(dpx,dpy),rel=wrapA(Math.atan2(dpy,dpx)-a.face);
 if(st==='lurk'){const kq=clamp(1-a.timer/(a.lurkDur||4),0,1),lx=Math.cos(a.face)>0?1:-1;
  if(a.lurkV===1){ // hunched at the office window, hands pressed on the glass
   F=0.3;Z=-0.74;PT(m.hips,0,-0.13,0);RT(m.legL.th,-0.5,0,-0.06);RT(m.legR.th,-0.42,0,0.06);RT(m.legL.sh,0.9,0,0);RT(m.legR.sh,0.8,0,0);
   RT(m.torso,0.52,0,0);RT(m.neck,-0.25,0,0);RT(m.head,-0.3,clamp(-rel,-0.6,0.6),Math.sin(NOW*0.8)*0.45);
   RT(m.armL.up,-1.6,0,-0.4);RT(m.armR.up,-1.6,0,0.4);RT(m.armL.fore,-0.75,0,0);RT(m.armR.fore,-0.75,0,0);curl(m.armL.fingers,-0.15,0.35);curl(m.armR.fingers,-0.15,0.35);
   RT(m.jaw,0.08+0.1*(0.5+0.5*Math.sin(NOW*2.3))+0.25*kq,0,0);k=5;}
  else{ // beside the doorway, one hand gripping the frame, leaning in to peek at you
   F=0.24+0.12*kq;Z=0.3;const grip=lx>0?m.armL:m.armR,oth=lx>0?m.armR:m.armL;
   PT(m.hips,0,-0.06,0);RT(m.legL.th,-0.15,0,0);RT(m.legR.th,0.05,0,0);RT(m.legL.sh,0.35,0,0);RT(m.legR.sh,0.15,0,0);
   RT(m.torso,0.3+0.1*kq,0.15*lx,-lx*(0.28+0.18*kq));
   RT(grip.up,-1.3,0,-0.1*lx);RT(grip.fore,-0.55,0,0);curl(grip.fingers,1.35,0.08);
   RT(oth.up,0.1,0,0.05*lx);RT(oth.fore,-0.3,0,0);curl(oth.fingers,0.3+0.35*Math.max(0,Math.sin(NOW*6.3)),0.25);
   RT(m.neck,-0.1,0,-lx*0.15);RT(m.head,-0.08,clamp(-rel,-0.7,0.7)*0.7,-lx*(0.35+0.4*kq)+Math.sin(NOW*1.9)*0.05);
   RT(m.jaw,0.06+0.09*(0.5+0.5*Math.sin(NOW*2.2))+(kq>0.82?0.42:0.12*kq),0,0);k=4+6*kq;}
  twitch(a,dt,0.5,0.6);glow=0.25+1.0*kq;}
 else if(st==='door'){ // hammering on the shut door; the strike lands on the bang sound
  F=0.26;const sg=a.bangArm?1:-1,arm=a.bangArm?m.armR:m.armL,oth=a.bangArm?m.armL:m.armR;
  if(a.bangT<0.09){RT(arm.up,-1.55,0,sg*0.08);RT(arm.fore,-0.12,0,0);arm.up.kk=arm.fore.kk=50;RT(m.torso,0.42,sg*0.18,0);}
  else if(a.bangPh<0.22){RT(arm.up,-1.35,0,sg*0.15);RT(arm.fore,-0.55,0,0);RT(m.torso,0.32,sg*0.1,0);}
  else{RT(arm.up,-2.55,0,sg*0.32);RT(arm.fore,-1.35,0,0);RT(m.torso,0.2,-sg*0.12,0);}
  curl(arm.fingers,1.5,0);RT(oth.up,-1.4,0,-sg*0.18);RT(oth.fore,-0.3,0,0);curl(oth.fingers,-0.1,0.3);
  PT(m.hips,0,-0.04,0);RT(m.legL.th,-0.2,0,0);RT(m.legR.th,0.1,0,0);RT(m.legL.sh,0.3,0,0);RT(m.legR.sh,0.2,0,0);
  RT(m.neck,0.05,0,0);RT(m.head,a.bangPh<0.12?0.12:0,Math.sin(NOW*8)*0.06,0.12*Math.sin(NOW*1.3));RT(m.jaw,0.22+0.22*Math.abs(Math.sin(NOW*5.5)),0,0);k=15;glow=0.9;}
 else if(st==='hunt'||st==='charge'){const ch=st==='charge';
  if(mv){const A=ch?1.15:1;
   RT(m.legL.th,-s*0.75*A,0,0);RT(m.legL.sh,Math.max(0,c)*1.1+0.12,0,0);RT(m.legR.th,s*0.62*A,0,0);RT(m.legR.sh,Math.max(0,-c)*0.85+0.12,0,0);
   PT(m.hips,0,Math.abs(c)*0.05-0.035,0);RT(m.hips,0,s*0.14,0);RT(m.torso,ch?0.5:0.42,-s*0.2,0);}
  else{PT(m.hips,0,-0.05,0);RT(m.legL.th,-0.3,0,0);RT(m.legL.sh,0.45,0,0);RT(m.legR.th,0.15,0,0);RT(m.legR.sh,0.3,0,0);RT(m.torso,0.4,Math.sin(NOW*2)*0.1,0);}
  const reach=ch?-1.35:-0.9,sw=mv?s*0.3:Math.sin(NOW*4)*0.08;
  RT(m.armL.up,reach+sw,0,-0.26);RT(m.armR.up,reach-sw,0,0.26);RT(m.armL.fore,ch?-0.25:-0.5,0,0);RT(m.armR.fore,ch?-0.2:-0.45,0,0);
  curl(m.armL.fingers,-0.25,0.4);curl(m.armR.fingers,-0.25,0.4);
  RT(m.neck,-0.22,0,0);RT(m.head,-0.28+c*0.08,clamp(-rel,-0.5,0.5)*0.5+Math.sin(NOW*7)*0.06,0);
  RT(m.jaw,(ch?0.55:0.3)+0.14*Math.sin(NOW*(ch?17:12)),0,0);k=18;glow=ch?1.4:0.9;}
 else if(mv){ // limping walk: the damaged right leg drags
  RT(m.legL.th,-s*0.5,0,0);RT(m.legL.sh,Math.max(0,c)*0.75+0.06,0,0);RT(m.legR.th,s*0.34,0,0);RT(m.legR.sh,Math.max(0,-c)*0.3+0.06,0,0);
  PT(m.hips,0,Math.abs(c)*0.028-(s<0?0.022:0),0);RT(m.hips,0,s*0.1,s>0?0.04:-0.07);RT(m.torso,0.2,-s*0.16,0);
  RT(m.armL.up,s*0.42,0,-0.1);RT(m.armL.fore,-0.35,0,0);curl(m.armL.fingers,0.3,0.15);
  RT(m.armR.up,-s*0.3,0,0.14);RT(m.armR.fore,-0.15,0,0);curl(m.armR.fingers,0.15,0.25);
  RT(m.neck,0.05,0,0);RT(m.head,-0.05+c*0.05,st==='search'?Math.sin(NOW*1.3)*0.7:Math.sin(a.wph*0.5)*0.12,0.06);RT(m.jaw,0.05,0,0);k=14;glow=st==='search'?0.45:0.2;}
 else if(st==='off'){ // slumped on stage. When nobody is watching, the head turns to follow you.
  // (a light slump: his long snout points straight at you if the head drops much further)
  RT(m.torso,0.07,0,0);RT(m.neck,0.03,0,0);RT(m.armL.up,0.04,0,-0.04);RT(m.armR.up,0,0,0.05);RT(m.armL.fore,-0.12,0,0);RT(m.armR.fore,-0.05,0,0);
  curl(m.armL.fingers,0.5,0.1);curl(m.armR.fingers,0.3,0.2);RT(m.jaw,0.02,0,0);
  if(a.stare){const s=a.stare,sd=Math.hypot(s.x-a.x,s.y-a.y);trackHead(a,dt,wrapA(Math.atan2(s.y-a.y,s.x-a.x)-a.face),sd,1.15,s.h);}else trackHead(a,dt,rel,dP,1.15);
  RT(m.head,0.06+a.tpitch*0.6,a.tyaw,0.1);k=4;glow=a.stare?0.7:a.track?0.16:0;twitch(a,dt,0.12,0.9);}
 else{ // idle / paused: breathing, scanning the room, fingers twitching
  const br=Math.sin(NOW*1.6+a.x);RT(m.legL.th,0.02,0,-0.04);RT(m.legR.th,-0.02,0,0.04);RT(m.legL.sh,0.08,0,0);RT(m.legR.sh,0.06,0,0);
  RT(m.torso,0.12+br*0.015,0,0);RT(m.armL.up,0.05,0,-0.06);RT(m.armL.fore,-0.25,0,0);RT(m.armR.up,0,0,0.08);RT(m.armR.fore,-0.1,0,0);
  curl(m.armL.fingers,0.4+0.25*Math.sin(NOW*3.1),0.15);curl(m.armR.fingers,0.2+0.3*Math.max(0,Math.sin(NOW*5.3)),0.3);
  RT(m.head,0.08,st==='pause'?Math.sin(NOW*0.7+a.x)*0.9:Math.sin(NOW*0.4)*0.5,0.05);RT(m.jaw,0.04,0,0);k=6;glow=0.15;twitch(a,dt,0.25,0.9);}
 if(a.twT>0){a.twT-=dt;m.head.tr[1]+=a.twA;m.head.tr[2]+=a.twA*0.3;m.head.kk=38;}
 pupJerk(m,a);poseApply(m,dt,k);
 if(glow>0.5){m.head.r[0]+=(Math.random()-.5)*0.025;m.head.r[1]+=(Math.random()-.5)*0.025;}
 const fx=Math.cos(a.face),fz=Math.sin(a.face),q=Math.min(1,dt*(st==='charge'||st==='hunt'?10:4.5));
 a.ox+=(fx*F-a.ox)*q;a.oz+=(fz*F+Z-a.oz)*q;a.glow+=(glow-a.glow)*Math.min(1,dt*6);m.eyes.tint[3]=a.glow;}

// Head tracking for "inactive" mascots: only moves while the player isn't looking at them.
function trackHead(a,dt,rel,dP,lim,th){
 if(STATE==='menu'){a.track=true;a.tyaw+=(a.myaw-a.tyaw)*Math.min(1,dt*2);a.tpitch+=(0.05-a.tpitch)*Math.min(1,dt*2);return;}
 a.track=STATE==='play'&&gameT>HOUR*0.4&&dP<9;
 if(!a.track){a.tyaw*=1-Math.min(1,dt*0.5);a.tpitch*=1-Math.min(1,dt*0.5);return;}
 if(a.obs)return;const want=clamp(-rel,-lim,lim),wp=clamp(Math.atan2((a.vy+a.headY)-(th===undefined?P.fy+EYE:th),Math.max(0.5,dP))-0.25,-0.3,0.4);
 a.tyaw+=(want-a.tyaw)*Math.min(1,dt*1.6);a.tpitch+=(wp-a.tpitch)*Math.min(1,dt*1.6);}

// Ophelia: a set of frozen poses. She only changes pose while unseen; when you look back you catch the last bit of the motion.
const OPH_POSE=[
 m=>{RT(m.head,0.05,0,0.12);},
 m=>{RT(m.head,0,0,1.25);RT(m.wingL.up,0,0,-0.25);RT(m.wingR.up,0,0,0.25);RT(m.wingL.fo,-0.3,0,0);RT(m.wingR.fo,-0.3,0,0);},
 m=>{RT(m.body,0.38,0,0);RT(m.neck,-0.3,0,0);RT(m.head,-0.35,0,0);RT(m.wingL.up,0.45,0,-0.5);RT(m.wingR.up,0.45,0,0.5);RT(m.wingL.fo,-0.9,0,0);RT(m.wingR.fo,-0.9,0,0);},
 m=>{RT(m.head,0,Math.PI,0.15);RT(m.wingL.up,0.1,0,-0.1);},
 m=>{PT(m.hips,0,-0.1,0);RT(m.legL.th,-0.7,0,-0.1);RT(m.legR.th,-0.7,0,0.1);RT(m.legL.sh,1.1,0,0);RT(m.legR.sh,1.1,0,0);RT(m.body,0.45,0,0);RT(m.wingL.up,-0.2,0,-1.25);RT(m.wingR.up,-0.2,0,1.25);RT(m.wingL.fo,0,0,-0.5);RT(m.wingR.fo,0,0,0.5);RT(m.head,-0.4,0,-0.5);RT(m.beak,0.35,0,0);},
 m=>{RT(m.wingR.up,-1.45,0.2,0.15);RT(m.wingR.fo,-0.2,0,0);RT(m.head,0.1,0,-0.6);RT(m.body,0.1,0.2,0);},
 m=>{PT(m.neck,0,0.14,0);RT(m.head,0,0.3,Math.PI);RT(m.wingL.up,0,0,-0.12);RT(m.wingR.up,0,0,0.12);},
 m=>{RT(m.body,0.3,0,0);PT(m.neck,0,0.08,0.05);RT(m.neck,-0.2,0,0);RT(m.head,-0.2,0,0.35);RT(m.beak,0.55,0,0);RT(m.wingL.up,-0.6,0,-1.35);RT(m.wingR.up,-0.6,0,1.35);RT(m.wingL.fo,-0.4,0,-0.4);RT(m.wingR.fo,-0.4,0,0.4);}];
const OPH_NV=7,OPH_THREAT=7;
function poseOph(a,dt){const m=a.mdl;poseReset(m);let k;
 const fly=a.state==='fly'||a.state==='swoop';
 if(fly){// wings spread and beating, body level, legs tucked back; a swoop sweeps the wings back
  const sw=a.state==='swoop',w=Math.sin(NOW*(sw?17:11))*(sw?0.35:0.6);
  RT(m.body,sw?1.0:0.85,0,0);RT(m.neck,-0.55,0,0);RT(m.head,sw?-0.35:-0.25,0,0);RT(m.legL.th,1.1,0,-0.1);RT(m.legR.th,1.1,0,0.1);RT(m.legL.sh,-0.4,0,0);RT(m.legR.sh,-0.4,0,0);
  RT(m.wingL.up,sw?0.5:0,0,-1.25-w);RT(m.wingR.up,sw?0.5:0,0,1.25+w);RT(m.wingL.fo,0,0,-0.35-w*0.5);RT(m.wingR.fo,0,0,0.35+w*0.5);
  if(sw)RT(m.beak,0.5,0,0);k=1e6;}
 else if(a.state==='peck'){// bent to the door, beak first
  const pk=a.obs?0.3:Math.max(0,Math.sin(NOW*13))*0.5;RT(m.body,0.5+pk*0.3,0,0);PT(m.neck,0,0.02,0.06);RT(m.neck,-0.15,0,0);RT(m.head,-0.25+pk,0,0);RT(m.beak,0.15,0,0);
  RT(m.wingL.up,0.1,0,-0.35);RT(m.wingR.up,0.1,0,0.35);k=a.obs?0:30;}
 else{(OPH_POSE[a.variant]||OPH_POSE[0])(m);
  if(STATE==='menu')k=3;else if(a.state==='off')k=a.obs?0:3;else if(a.obs){if(a.settle>0){a.settle-=dt;k=26;}else k=0;}else k=0;
  // light in her face: she leans away, wings lifting, beak open (the longer it lasts, the closer she is to fleeing)
  const fr=clamp((a.fear||0)/Math.max(0.3,NC.oph.fear||1),0,1);
  if(fr>0.05&&STATE==='play'){m.body.tr[0]-=0.25*fr;m.head.tr[1]+=0.6*fr;m.beak.tr[0]+=0.6*fr;m.wingL.up.tr[2]-=1.0*fr;m.wingR.up.tr[2]+=1.0*fr;k=Math.max(k,14);}}
 pupJerk(m,a);poseApply(m,dt,k);
 // her eyes glow brighter (and redder) the closer she is to you
 const heat=a.state==='off'||STATE!=='play'?0:clamp(1-Math.hypot(P.x-a.x,P.y-a.y)/9,0,1),hot=a.state==='peck'||a.state==='swoop';
 m.eyes.tint[0]=1;m.eyes.tint[1]=1-0.55*heat;m.eyes.tint[2]=1-0.75*heat;m.eyes.tint[3]=a.state==='off'?0.12:(0.35+1.1*heat+(hot?0.6+0.4*Math.sin(NOW*14):0));}
// Noodles hangs from a vent: the body sways, the head stays level, watches you and flicks its tongue
function poseNoo(a,dt){const m=a.mdl;poseReset(m);const t=NOW*1.25+(a.g||0)*1.7;
 for(let i=0;i<NOO_SEG;i++)RT(m.segs[i],Math.sin(t+i*0.75)*0.09+(i>=NOO_SEG-2?-0.42:0),0,Math.cos(t*0.8+i*0.95)*0.1);
 let sx=0,sz=0;for(let i=0;i<NOO_SEG;i++){sx+=m.segs[i].tr[0];sz+=m.segs[i].tr[2];}RT(m.head,-sx+0.05*Math.sin(t*0.6),0.25*Math.sin(t*0.37),-sz);
 const hiss=(a.under||0)>0||(a.fear||0)>0.2;RT(m.jaw,hiss?0.5:0.06,0,0);
 const fl=(NOW*0.55+(a.g||0)*0.3)%2.2<0.18||hiss;PT(m.tongue,0,0,fl?0:-0.075);
 poseApply(m,dt,18);m.eyes.tint[3]=a.state==='off'?0:(hiss?1.5:0.95);}

// Mr. Grin moves like stop-motion: his limbs update in steps about nine times a second.
function poseGrin(a,dt){const m=a.mdl;poseReset(m);a.stepT+=dt;a.snap=false;if(a.stepT>=0.11){a.stepT=0;a.snap=true;if(a.moving&&a.state==='stalk'&&!a.hidden&&STATE==='play'&&Math.random()<0.45)playS('squeak_1',{x:a.x,y:a.y,max:11,vol:0.22,rate:1.7,vary:0.18,rev:0.3});}
 const mv=a.moving;if(mv)a.wph+=dt*3.6;const s=Math.sin(a.wph),c=Math.cos(a.wph),dP=Math.hypot(P.x-a.x,P.y-a.y);
 RT(m.torso,0.12,0,0);RT(m.head,0.12,0,0.32);RT(m.armL.up,0.05,0,-0.04);RT(m.armR.up,0.05,0,0.04);RT(m.armL.fore,-0.12,0,0);RT(m.armR.fore,-0.12,0,0);curl(m.armL.fingers,0.35,0.06);curl(m.armR.fingers,0.35,0.06);
 if(mv){const l=Math.max(0,s),r=Math.max(0,-s);RT(m.legL.th,-0.8*l,0,0);RT(m.legL.sh,1.3*l,0,0);RT(m.legR.th,-0.8*r,0,0);RT(m.legR.sh,1.3*r,0,0);
  PT(m.hips,0,0.04*Math.abs(s),0);RT(m.torso,0.14,s*0.12,-s*0.06);RT(m.armL.up,-0.25*r+0.1,0,-0.1);RT(m.armR.up,-0.25*l+0.1,0,0.1);RT(m.head,0.1+0.08*Math.abs(c),s*0.15,0.3+0.1*s);}
 if(a.state==='stalk'&&dP<2.6){const q=1-dP/2.6;PT(m.neckB,0,0.14*q,0);RT(m.torso,0.12+0.2*q,0,0);RT(m.head,0.1,0,0.3+0.4*q);curl(m.armL.fingers,0.35+0.8*q,0.1);curl(m.armR.fingers,0.35+0.8*q,0.1);}
 if(a.state==='po'){ // crouched in the doorway, swaying to the music box, face just under the frame
  const sw=Math.sin((PO?PO.t2:NOW)*2.1);PT(m.hips,0,-0.15,0);RT(m.legL.th,-0.55,0,-0.12);RT(m.legR.th,-0.55,0,0.12);RT(m.legL.sh,0.95,0,0);RT(m.legR.sh,0.95,0,0);
  RT(m.torso,0.4,0,sw*0.12);RT(m.neckA,-0.2,0,0);PT(m.neckB,0,0.08,0);RT(m.head,-0.22,0,-sw*0.45);RT(m.armL.up,0.1,0,-0.1-0.05*sw);RT(m.armR.up,0.1,0,0.1-0.05*sw);curl(m.armL.fingers,0.3+0.5*Math.max(0,sw),0.1);curl(m.armR.fingers,0.3+0.5*Math.max(0,-sw),0.1);}
 if(a.state==='hide'){ // hiding: crouched low, head cocked, fingers tapping on his knees
  const tp=Math.max(0,Math.sin(NOW*5.3));PT(m.hips,0,-0.2,0);RT(m.legL.th,-0.85,0,-0.18);RT(m.legR.th,-0.85,0,0.18);RT(m.legL.sh,1.35,0,0);RT(m.legR.sh,1.35,0,0);
  RT(m.torso,0.42,0,0);RT(m.neckA,-0.15,0,0);RT(m.head,-0.25,0,0.42+Math.sin(NOW*0.6)*0.08);RT(m.armL.up,-0.55,0,-0.25);RT(m.armR.up,-0.55,0,0.25);RT(m.armL.fore,-0.6,0,0);RT(m.armR.fore,-0.6,0,0);
  curl(m.armL.fingers,0.25+0.5*tp,0.1);curl(m.armR.fingers,0.25+0.5*(1-tp),0.1);}
 if(STATE==='menu'||a.state==='off'){trackHead(a,dt,wrapA(Math.atan2(P.y-a.y,P.x-a.x)-a.face),dP,0.9);RT(m.head,0.12+a.tpitch,a.tyaw,0.32);}
 if(a.jit){const b=clamp(a.burn/1.1,0,1);RT(m.armL.up,-2.1,0,-0.25);RT(m.armR.up,-2.1,0,0.25);RT(m.armL.fore,-1.7,0,0);RT(m.armR.fore,-1.7,0,0);curl(m.armL.fingers,1.2,0.3);curl(m.armR.fingers,1.2,0.3);
  RT(m.torso,-0.15,0,0);RT(m.head,-0.45,0.6,0.2);PT(m.jaw,0,-0.02-0.03*Math.random(),0);poseApply(m,dt,30);
  const j=0.06+0.18*b;for(const n of[m.head,m.torso,m.armL.up,m.armR.up])for(let i=0;i<3;i++)n.r[i]+=(Math.random()-.5)*j;}
 else if(a.twT>0){a.twT-=dt;m.head.tr[1]+=a.twA;poseApply(m,dt,STATE==='menu'?8:30);}
 else poseApply(m,dt,a.snap?1e6:(STATE==='menu'?3:0));
 m.eyes.hide=a.frame===2;m.eyes.tint[3]=a.state==='off'?0.1:a.state==='po'?1.1:a.state==='hide'?0.9:0.5;
 // during the power outage his face glows faintly in the doorway
 if(a.state==='po'){if(!m.head.tint)m.head.tint=[1,1,1,0];m.head.tint[3]=(a.frame===2?0.18:0.32)+0.06*Math.sin(NOW*5);}else m.head.tint=null;}

// Jumpscares: each mascot has its own lunge. Returns where to put the model and how to move the camera.
function jumpChoreo(a,t,dt){const m=a.mdl;poseReset(m);const J={dist:0.5,side:0,up:0,roll:0,pitch:0,camY:0,shake:0.8};let k=35;
 if(a.id==='noo'){const q=clamp(t/0.16,0,1),e=1-(1-q)*(1-q);J.dist=lerp(0.75,0.42,e);J.up=lerp(0.55,-0.02,e);J.pitch=lerp(0.35,0.05,e);J.side=0;
  for(let i=0;i<NOO_SEG;i++)RT(m.segs[i],Math.sin(t*9+i)*0.04,0,Math.cos(t*7+i)*0.05);RT(m.head,-0.25+Math.sin(t*31)*0.06,Math.sin(t*43)*0.1,Math.sin(t*27)*0.08);
  RT(m.jaw,0.85+0.1*Math.sin(t*36),0,0);PT(m.tongue,0,0,0);J.shake=t<0.2?1:0.7;m.eyes.tint[3]=1.6;poseApply(m,dt,t<0.16?1e6:35);return J;}
 if(a.id==='gus'){const q=clamp((t-0.05)/0.1,0,1),grab=clamp((t-0.55)/0.25,0,1);
  J.dist=t<0.05?1.15:lerp(1.15,0.5,q*q)-0.1*grab;J.side=t<0.05?0.3:lerp(0.3,0,q);J.up=t<0.05?-0.12:-0.02;
  RT(m.torso,0.35,0,0);RT(m.neck,-0.15,0,0);RT(m.head,-0.4+Math.sin(t*23)*0.05,Math.sin(t*47)*0.14,Math.sin(t*31)*0.12);RT(m.jaw,0.8+0.12*Math.sin(t*38),0,0);
  RT(m.armL.up,-1.45,0,-0.75+0.45*grab);RT(m.armR.up,-1.45,0,0.75-0.45*grab);RT(m.armL.fore,-0.35,0,0);RT(m.armR.fore,-0.35,0,0);
  curl(m.armL.fingers,-0.2+1.4*grab,0.35);curl(m.armR.fingers,-0.2+1.4*grab,0.35);
  J.shake=t<0.3?1:0.6+0.4*grab;J.roll=grab*0.2*Math.sin(t*3.3);J.pitch=-0.05*grab;J.camY=-0.05*grab;m.eyes.tint[3]=0.7;}
 else if(a.id==='oph'){const q=clamp(t/0.12,0,1);J.dist=lerp(0.95,0.5,q);J.up=-0.02;
  RT(m.body,0.32,0,0);PT(m.neck,0,0.1,0.05);RT(m.neck,-0.2,0,0);RT(m.head,-0.15+Math.sin(t*29)*0.05,Math.sin(t*41)*0.12,t<0.13?Math.PI:Math.sin(t*33)*0.15);
  RT(m.beak,0.6+0.25*Math.abs(Math.sin(t*30)),0,0);RT(m.wingL.up,-0.6,0,-1.4);RT(m.wingR.up,-0.6,0,1.4);RT(m.wingL.fo,-0.5,0,-0.5);RT(m.wingR.fo,-0.5,0,0.5);
  if(t>0.12&&t<0.17)k=1e6;J.shake=0.85;m.eyes.tint[3]=0.6;}
 else{const r=clamp(t/0.28,0,1),dr=clamp((t-0.25)/0.25,0,1);J.dist=0.55;J.up=lerp(-0.6,-0.03,1-(1-r)*(1-r));
  PT(m.neckB,0,0.15,0);RT(m.torso,0.25,0,0);RT(m.head,0.05,Math.sin(t*19)*0.08,lerp(0.65,0,r)+Math.sin(t*27)*0.1*dr);PT(m.jaw,0,-0.075*dr-0.012*Math.sin(t*40)*dr,0);
  RT(m.armL.up,-1.55,0,-0.7);RT(m.armR.up,-1.55,0,0.7);RT(m.armL.fore,-0.7,0,0);RT(m.armR.fore,-0.7,0,0);
  curl(m.armL.fingers,0.4+0.5*Math.sin(t*9),0.2);curl(m.armR.fingers,0.4+0.5*Math.sin(t*9+1),0.2);J.shake=0.4+0.6*dr;m.eyes.hide=false;m.eyes.tint[3]=0.6;}
 poseApply(m,dt,k);return J;}

// Still poses for apparitions (drawn as silhouettes with glowing eyes).
function phantomPose(m,id){if(id==='gus'){RT(m.torso,0.1,0,0);RT(m.head,0.1,0,0.45);RT(m.jaw,0.25,0,0);curl(m.armL.fingers,0.6,0.1);curl(m.armR.fingers,0.6,0.1);}
 else if(id==='oph')RT(m.head,0,0,1.3);else{PT(m.neckB,0,0.12,0);RT(m.head,0.05,0,0.5);RT(m.torso,0.1,0,0);}}

function updateModels(dt){for(const a of ANIMS){const m=a.mdl,fh=FH[clamp(Math.floor(a.y),0,MH-1)*MW+clamp(Math.floor(a.x),0,MW-1)]||0;a.vy+=(fh-a.vy)*Math.min(1,dt*10);
 if(a.id==='noo'){if(a.hidden&&STATE!=='jumpscare'&&STATE!=='dead')continue;poseNoo(a,dt);const v=VENTS[a.g>=0?a.g:0];// the root slides down out of the vent; what's above the ceiling is hidden by it
  m.root.p[0]=v.x;m.root.p[1]=v.h+0.4+(1-(a.drop||0))*0.62;m.root.p[2]=v.y;m.root.r[1]=Math.atan2(Math.cos(a.face),Math.sin(a.face));continue;}
 if(a.id==='gus')poseGus(a,dt);else if(a.id==='oph')poseOph(a,dt);else poseGrin(a,dt);
 if(m.eyes&&m.eyes.tint){const t=m.eyes.tint,off=STATE==='play'&&a.state==='off';if(off){t[0]=t[1]=t[2]=0.1;t[3]=0;}else if(a.id!=='oph'){t[0]=t[1]=t[2]=1;}}
 if(a.id!=='grin'||a.snap||a.state!=='stalk'||a.jit){m.root.p[0]=a.x+a.ox;m.root.p[1]=a.vy+(a.fh||0);m.root.p[2]=a.y+a.oz;m.root.r[1]=Math.atan2(Math.cos(a.face),Math.sin(a.face));}}}
function updateProps(dt){const pw=!PO&&power>0;updateVents(dt);
 for(const d of DOORS){d.node.p[1]=d.open*1.33-(d.jam>0?Math.sin((1-d.jam/0.5)*Math.PI)*0.4:0);d.node.p[0]=d.x+0.5+(d.shake>0?(Math.random()-.5)*0.04:0);// a dented door's button blinks amber (faster the worse it is); a broken one flickers
  const dm=d.dmg||0,amber=d.target===0&&dm>=2&&(NOW*(1+dm))%1<0.5;
  d.btn.tint=pw?(d.broken>0?(NOW%0.16<0.08?[1,.55,.05,1.6]:[.25,.1,0,.2]):amber?[1,.6,.05,1.3]:d.target===0?[1,.15,.1,1.2]:[.2,1,.3,0.8]):[.3,.3,.3,0];}
 for(const L of LIGHTS)if(L.node)L.node.tint[3]=L.cur*1.6;
 for(const n of POWERED){n.tint[3]=pw?n.pem*(n.isScreen?0.85+0.15*Math.random():1):0;}
 dressAnim(dt,pw);
 for(const n of PROPN)if(n.isFan&&pw&&fanOn)n.r[2]+=dt*18;
 for(const c of CAMS)c.led.tint[3]=pw&&(NOW%1.6)<0.2?1.2:0;
 genLight.tint[3]=(NOW%1)<(FUEL.run>0||P.crankHold?0.7:0.15)?1.4:0.1;fuelProps();}
