/* ================= GUARD MODEL (other players in multiplayer) ================= */
// A plain night guard in uniform: cap, badge, belt and a torch in the right hand. One copy per player slot,
// told apart by the coloured cap band and armband. Units match the level (eye height 1.0).
const GUARD_COL=[[0.9,0.22,0.18],[0.25,0.52,0.98],[0.98,0.8,0.22],[0.3,0.86,0.42]];
const GUARD_CSS=['#e6463a','#4a86f0','#f0c838','#4cd668'];
function buildGuard(k){const C=GUARD_COL[k],shirt=[.2,.25,.36],pants=[.1,.1,.13],skin=[.8,.62,.5],blk=[.05,.05,.06],cap=[.12,.14,.22];
 const leg=sx=>nd(D(g=>{g.tex('white').tube([[0,0,0],[0,-0.27,0.01],[0,-0.5,0]],[0.055,0.048,0.042],8,pants).box(0,-0.53,0.035,0.08,0.05,0.15,blk);}),[sx,0,0]);
 const arm=(sx,torch)=>nd(D(g=>{g.tex('white').tube([[0,0,0],[0,-0.17,0],[0,-0.33,0.01]],[0.045,0.04,0.035],8,shirt).sph(0,-0.36,0.01,0.035,0.04,0.035,6,4,skin);
  if(sx<0)g.box(0,-0.06,0,0.1,0.05,0.1,C,0.35);// armband
  if(torch)g.cyl(0,-0.48,0.02,0.022,0.026,0.16,8,[.15,.15,.16]);}),[sx,0.31,0]);
 const root=nd(null),hips=nd(D(g=>{g.tex('white').sbox(0,0.02,0,0.25,0.12,0.15,0.4,pants);}),[0,0.56,0]);
 const torso=nd(D(g=>{g.tex('white').sbox(0,0.17,0,0.3,0.34,0.17,0.35,shirt).box(0,0.0,0,0.31,0.04,0.18,blk)
  .box(0.075,0.25,0.086,0.045,0.05,0.01,[.9,.78,.32],0.25).box(-0.075,0.24,0.086,0.06,0.012,0.01,[.85,.85,.8],0.1)
  .box(0.12,0.0,0.07,0.05,0.06,0.04,blk);}),[0,0.05,0]);
 const head=nd(D(g=>{g.tex('white').cyl(0,-0.03,0,0.035,0.035,0.05,6,skin).sph(0,0.085,0.005,0.075,0.088,0.08,10,8,skin)
  .cyl(0,0.13,0,0.083,0.079,0.06,12,cap).box(0,0.135,0.08,0.15,0.012,0.08,blk).cyl(0,0.13,0,0.085,0.085,0.016,12,C,0.3)
  .box(0,0.16,0.078,0.025,0.025,0.006,[.9,.78,.32],0.25).box(-0.028,0.095,0.073,0.018,0.01,0.006,[.05,.04,.04]).box(0.028,0.095,0.073,0.018,0.01,0.006,[.05,.04,.04]);}),[0,0.34,0]);
 const lens=nd(D(g=>{g.tex('white').cyl(0,0,0,0.021,0.021,0.006,8,[1,.95,.8],0);}),[0,-0.484,0.02]);
 const legL=leg(-0.07),legR=leg(0.07),armL=arm(-0.19,false),armR=arm(0.19,true);armR.kids.push(lens);
 torso.kids.push(head,armL,armR);hips.kids.push(torso,legL,legR);root.kids.push(hips);
 return{root,hips,torso,head,legL,legR,armL,armR,lens,col:C};}
function buildGuards(){const out=[];for(let k=0;k<4;k++)out.push(buildGuard(k));return out;}
// pose one guard: walking swing, torch arm raised when the light is on, head follows where they look
function poseGuard(m,s,dt){const sw=Math.sin(s.bob*2)*0.55*Math.min(1,s.mv||0);
 m.root.p[0]=s.vx;m.root.p[1]=s.fy;m.root.p[2]=s.vz;m.root.r[1]=Math.atan2(Math.cos(s.a),Math.sin(s.a));
 m.hips.p[1]=0.56+Math.abs(Math.sin(s.bob*2))*0.012*Math.min(1,s.mv||0);
 m.legL.r[0]=sw;m.legR.r[0]=-sw;m.armL.r[0]=-sw*0.7;m.armL.r[2]=-0.06;
 const aim=s.cams?-0.5:(s.flash?-1.45-s.pitch*0.85:sw*0.7);m.armR.r[0]+=(aim-m.armR.r[0])*Math.min(1,dt*10);m.armR.r[2]=0.05;
 m.head.r[0]=-s.pitch*0.6;m.torso.r[0]=s.cams?0.25:0.03;
 m.lens.tint=m.lens.tint||[1,1,1,0];m.lens.tint[3]=s.flash&&!s.cams?1.6:0;m.lens.tint[0]=m.lens.tint[1]=m.lens.tint[2]=s.flash&&!s.cams?1:0.2;}
