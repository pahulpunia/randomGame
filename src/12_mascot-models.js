/* ================= MASCOT MODELS ================= */
// Each mascot is a tree of jointed nodes. rig() (MODEL POSES) records rest positions so poses can be blended.
// em values: >0 glows, <0 is shininess (specular). Models face +z.
const SPM=-0.7,SPT=-0.4,SPP=-0.55;
// z of the front surface of an ellipsoid at (x,y); the largest over several ellipsoids.
function frontZ(list,x,y){let z=-9;for(const e of list){const q=1-((x-e[0])/e[3])**2-((y-e[1])/e[4])**2;if(q>0)z=Math.max(z,e[2]+e[5]*Math.sqrt(q));}return z;}
// A thin dark line (crack, stitch) drawn as small boxes lying on a surface.
function crackOn(g,pts,surf,col,th){for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,L=Math.hypot(b[0]-a[0],b[1]-a[1]);
 g.push().t(mx,my,surf(mx,my)+0.003).rz(Math.atan2(b[1]-a[1],b[0]-a[0])).box(0,0,0,L+th*0.6,th,0.006,col).pop();}}

function buildGus(){
 const FD=[.27,.17,.1],FM=[.46,.29,.17],FL=[.6,.42,.26],BL=[.7,.57,.4],HN=[.5,.44,.34],HB=[.86,.82,.7],EN=[.42,.43,.47],ED=[.13,.13,.15],BK=[.012,.008,.006],RD=[.52,.05,.06],TE=[.84,.79,.6],TM=[.68,.68,.72],MO=[.06,.006,.008],WR=[.72,.1,.1],WB=[.12,.22,.72],WY=[.8,.68,.1];
 const root=nd(null,[0,0,0],[0,0,0],0.9);
 const hips=nd(D(g=>{g.tex('furD').sph(0,0.03,0,0.2,0.13,0.16,8,5,FD);}),[0,0.64,0]);root.kids.push(hips);
 const leg=(sx,endo)=>{
  const th=nd(D(g=>{g.tex('furD').cyl(0,-0.3,0,0.062,0.082,0.3,7,FM);}),[sx,0,0]);
  const sh=nd(D(g=>{g.tex('endo').sph(0,0,0,0.052,0.052,0.052,6,4,EN,SPM);
   if(endo){g.cyl(-0.02,-0.27,0,0.013,0.013,0.27,5,EN,SPM).cyl(0.02,-0.27,0,0.013,0.013,0.27,5,EN,SPM).cyl(0,-0.22,0.022,0.022,0.022,0.13,5,ED,SPM);
    g.tex('furD').cyl(0,-0.09,0,0.062,0.056,0.09,7,FD).cyl(0,-0.29,0,0.058,0.05,0.05,7,FD);}
   else g.tex('furD').cyl(0,-0.29,0,0.05,0.062,0.27,7,FD);
   g.tex('white').sbox(0,-0.31,0.035,0.125,0.065,0.175,0.45,[.08,.055,.035],0,8,6).box(0,-0.31,0.122,0.025,0.062,0.02,BK);}),[0,-0.3,0]);
  th.kids.push(sh);return{th,sh};};
 const legL=leg(-0.11,false),legR=leg(0.11,true);
 const TB=[[0,0.27,0,0.28,0.31,0.22],[0,0.21,0.09,0.18,0.2,0.15]],tz=(x,y)=>frontZ(TB,x,y);
 const torso=nd(D(g=>{
  g.tex('furD').sph(0,0.27,0,0.28,0.31,0.22,10,8,FM).sph(0,0.21,0.09,0.18,0.2,0.15,8,6,BL);
  // torn chest: a dark hole with metal ribs and loose wires
  g.tex('white').sph(0.1,0.34,0.17,0.085,0.09,0.036,7,5,BK);
  g.tex('endo');for(let i=0;i<3;i++)g.box(0.1,0.3+i*0.04,0.207,0.12,0.013,0.02,EN,SPM);g.box(0.1,0.34,0.2,0.02,0.13,0.02,ED,SPM);
  g.tex('white').tube([[0.065,0.31,0.215],[0.055,0.23,0.245],[0.075,0.15,0.24]],[0.007,0.007,0.005],4,WR)
   .tube([[0.125,0.32,0.215],[0.145,0.22,0.243],[0.13,0.13,0.228]],[0.007,0.007,0.005],4,WB)
   .tube([[0.1,0.29,0.222],[0.11,0.2,0.252]],[0.006,0.005],4,WY);
  // stitched scar across the belly
  crackOn(g,[[-0.15,0.12],[-0.1,0.15],[-0.05,0.17],[-0.01,0.17]],tz,[.1,.06,.04],0.006);
  for(let i=0;i<5;i++){const x=-0.14+i*0.032,y=0.125+i*0.012;g.box(x,y,tz(x,y)+0.004,0.005,0.03,0.008,[.1,.06,.04]);}
  // bow tie
  g.push().t(-0.05,0.535,0.19).rz(0.35).box(0,0,0,0.08,0.05,0.03,RD).pop();g.push().t(0.05,0.535,0.19).rz(-0.35).box(0,0,0,0.08,0.05,0.03,RD).pop();g.box(0,0.535,0.2,0.03,0.035,0.03,[.34,.03,.04]);
 }),[0,0.02,0]);
 const neck=nd(D(g=>{g.tex('endo').cyl(0,0,0,0.048,0.042,0.16,6,EN,SPM);g.tex('white').tube([[0.03,0.01,0.035],[0.042,0.08,0.05],[0.026,0.15,0.035]],[0.006,0.006,0.006],3,WR).tube([[-0.03,0.01,0.03],[-0.045,0.08,0.035],[-0.022,0.15,0.025]],[0.006,0.006,0.006],3,WB);}),[0,0.52,0]);
 const head=nd(D(g=>{
  g.tex('furD').sbox(0,0.1,-0.01,0.26,0.23,0.25,0.4,FM).sbox(0,0.065,0.17,0.175,0.135,0.155,0.35,FL).sbox(0,0.205,0.085,0.275,0.05,0.095,0.45,FD);
  g.tex('white').box(0,0.002,0.17,0.15,0.006,0.14,MO)
   .box(0,0.08,0.252,0.075,0.035,0.02,[.12,.07,.05]).box(-0.022,0.075,0.263,0.016,0.012,0.006,[0,0,0]).box(0.022,0.075,0.263,0.016,0.012,0.006,[0,0,0])
   .box(-0.065,0.15,0.117,0.072,0.062,0.02,BK).box(0.065,0.15,0.117,0.072,0.062,0.02,BK);
  g.tex('furD');g.push().t(-0.065,0.186,0.124).rz(-0.34).box(0,0,0,0.092,0.03,0.036,FD).pop();g.push().t(0.065,0.186,0.124).rz(0.34).box(0,0,0,0.092,0.03,0.036,FD).pop();
  // ears: one droops, the other is torn down to its metal frame
  g.push().t(-0.165,0.14,-0.01).rz(0.75).box(-0.03,0,0,0.15,0.035,0.075,FM).pop();
  g.push().t(0.16,0.14,-0.01).rz(-0.55).box(0.02,0,0,0.075,0.035,0.07,FM).pop();
  g.tex('endo').push().t(0.16,0.14,-0.01).rz(-0.55).box(0.085,0,0,0.08,0.01,0.01,EN,SPM).box(0.12,0,0.02,0.01,0.01,0.05,EN,SPM).box(0.12,0,-0.02,0.01,0.01,0.03,EN,SPM).pop();
  // horns: one full curl, one snapped off
  // horns: ridged, curling out to the side and down like a ram's; the right one snapped off
  g.tex('woodp').tube([[-0.08,0.205,-0.02],[-0.14,0.29,-0.06],[-0.22,0.31,-0.13],[-0.28,0.25,-0.18],[-0.3,0.15,-0.15],[-0.27,0.075,-0.08],[-0.215,0.055,-0.025]],[0.042,0.036,0.03,0.025,0.019,0.013,0.006],7,HN)
   .tube([[0.08,0.205,-0.02],[0.14,0.29,-0.06],[0.2,0.305,-0.12]],[0.042,0.036,0.031],7,HN);
  g.tex('white').push().t(0.2,0.305,-0.12).rz(-0.6).rx(-1.0).cyl(0,0,0,0.031,0.005,0.04,6,HB).pop();
  // costume teeth, with a second row of metal teeth further back
  for(let i=0;i<6;i++)g.box(-0.0625+i*0.025,-0.004,0.236,0.016,0.03,0.012,TE,SPT);
  g.tex('endo');for(let i=0;i<5;i++)g.box(-0.05+i*0.025,-0.002,0.19,0.012,0.026,0.01,TM,SPM);
 }),[0,0.15,0.02]);
 const eyes=nd(D(g=>{g.tex('white').sph(-0.064,0.152,0.128,0.017,0.017,0.012,5,4,[1,.66,.2],1).sph(0.064,0.152,0.128,0.017,0.017,0.012,5,4,[1,.66,.2],1);}));eyes.tint=[1,1,1,0];
 const jaw=nd(D(g=>{g.tex('furD').sbox(0,-0.03,0.09,0.155,0.055,0.165,0.35,FL);g.tex('white').box(0,-0.004,0.09,0.13,0.004,0.14,[.09,.012,.016]);
  for(let i=0;i<5;i++)g.box(-0.05+i*0.025,0.008,0.163,0.017,0.026,0.012,TE,SPT);
  g.tex('endo');for(let i=0;i<4;i++)g.box(-0.0375+i*0.025,0.006,0.115,0.012,0.024,0.01,TM,SPM);
  g.tex('furD').cyl(0,-0.15,0.12,0.004,0.036,0.1,5,BL);}),[0,0,0.08]);
 const arm=(sx,endo)=>{
  const up=nd(D(g=>{g.tex('furD').sph(0,-0.01,0,0.078,0.07,0.078,6,4,FM).cyl(0,-0.28,0,0.052,0.066,0.28,7,FM);}),[sx,0.43,0]);
  const fore=nd(D(g=>{g.tex('endo').sph(0,0,0,0.047,0.047,0.047,6,4,EN,SPM);
   if(endo){g.cyl(-0.018,-0.25,0,0.011,0.011,0.25,5,EN,SPM).cyl(0.018,-0.25,0,0.011,0.011,0.25,5,EN,SPM).cyl(0,-0.2,0.022,0.019,0.019,0.12,5,ED,SPM);
    g.tex('furD').cyl(0,-0.085,0,0.056,0.052,0.085,7,FD);
    g.tex('white').tube([[0.022,-0.06,0.03],[0.034,-0.14,0.045],[0.02,-0.21,0.04]],[0.006,0.006,0.005],3,WR).tube([[-0.02,-0.07,0.03],[-0.03,-0.15,0.04]],[0.005,0.005],3,WY);}
   else g.tex('furD').cyl(0,-0.25,0,0.048,0.055,0.25,7,FD);}),[0,-0.29,0]);
  const hand=nd(D(g=>{if(endo)g.tex('endo').box(0,-0.03,0,0.07,0.06,0.028,EN,SPM).sph(0,0,0,0.026,0.026,0.026,5,3,ED,SPM);else g.tex('furD').sbox(0,-0.035,0.005,0.095,0.085,0.075,0.5,FD);}),[0,-0.26,0]);
  const fingers=[];for(const dx of[-0.03,0,0.03]){const f=nd(D(g=>{if(endo){g.tex('endo').cyl(0,-0.1,0,0.006,0.008,0.1,4,EN,SPM).cyl(0,-0.135,0,0.002,0.006,0.035,4,TM,SPM);}
   else{g.tex('furD').cyl(0,-0.055,0,0.015,0.019,0.055,5,FD);g.tex('white').cyl(0,-0.09,0.004,0.002,0.013,0.036,4,HN,SPT);}}),[dx,-0.065,0.008]);fingers.push(f);hand.kids.push(f);}
  up.kids.push(fore);fore.kids.push(hand);return{up,fore,hand,fingers};};
 const armL=arm(-0.3,false),armR=arm(0.3,true);
 head.kids.push(eyes,jaw);neck.kids.push(head);torso.kids.push(neck,armL.up,armR.up);hips.kids.push(legL.th,legR.th,torso);
 return rig({root,hips,torso,neck,head,eyes,jaw,legL,legR,armL,armR});}

function buildOph(){
 const CR=[.76,.72,.62],SH=[.55,.51,.43],DK=[.24,.21,.17],WH=[.78,.77,.72],BK=[.012,.012,.016],BE=[.8,.52,.15],BE2=[.56,.36,.1],EN=[.42,.43,.47],TM=[.68,.68,.72],RE=[1,.12,.06];
 const root=nd(null,[0,0,0],[0,0,0],1.05);
 const hips=nd(null,[0,0.34,0]);root.kids.push(hips);
 const leg=sx=>{const th=nd(D(g=>{g.tex('feather').sph(0,-0.03,0,0.075,0.09,0.075,6,4,SH);g.tex('endo').cyl(0,-0.17,0,0.022,0.026,0.15,5,EN,SPM);}),[sx,0,0]);
  const sh=nd(D(g=>{g.tex('endo').sph(0,0,0,0.03,0.03,0.03,5,3,EN,SPM).cyl(0,-0.16,0,0.017,0.02,0.16,5,EN,SPM);
   g.tex('white');for(const a of[-0.6,0,0.6])g.push().t(0,-0.16,0).ry(a).rx(1.32).cyl(0,0,0,0.015,0.003,0.12,4,DK,SPT).pop();g.push().t(0,-0.16,0).ry(Math.PI).rx(1.15).cyl(0,0,0,0.013,0.003,0.075,4,DK).pop();}),[0,-0.17,0]);
  th.kids.push(sh);return{th,sh};};
 const legL=leg(-0.085),legR=leg(0.085);
 const body=nd(D(g=>{g.tex('feather').sph(0,0.36,0,0.29,0.41,0.26,10,8,CR).sph(0,0.32,0.1,0.2,0.3,0.17,8,6,WH);
  // torn chest panel showing the endoskeleton
  g.tex('white').sph(-0.15,0.45,0.19,0.075,0.09,0.035,6,4,BK);g.tex('endo');for(let i=0;i<3;i++)g.box(-0.15,0.41+i*0.04,0.224,0.1,0.012,0.02,EN,SPM);
  g.tex('white').tube([[-0.13,0.43,0.232],[-0.14,0.34,0.25],[-0.12,0.27,0.25]],[0.006,0.006,0.005],3,[.7,.1,.1]);
  // speaker grille on the belly
  g.tex('metalp').box(0.08,0.22,0.24,0.1,0.09,0.02,[.3,.3,.32],SPM);g.tex('white');for(let i=0;i<4;i++)g.box(0.08,0.19+i*0.02,0.252,0.08,0.006,0.006,[.05,.05,.06]);
 }),[0,0,0]);
 const neck=nd(D(g=>{g.tex('endo').cyl(0,-0.04,0,0.05,0.045,0.14,6,EN,SPM);g.tex('white').tube([[0.03,-0.02,0.03],[0.036,0.09,0.036]],[0.005,0.005],3,[.7,.1,.1]);}),[0,0.72,0]);
 const FC=[[0,0.17,0.12,0.21,0.17,0.11],[0.095,0.19,0.2,0.09,0.09,0.04]],fz=(x,y)=>frontZ(FC,x,y);
 const head=nd(D(g=>{g.tex('feather').sph(0,0.18,0,0.25,0.22,0.23,10,8,CR);
  g.push().t(-0.15,0.35,0.02).rz(0.5).cyl(0,0,0,0.05,0,0.15,5,CR).pop();g.push().t(0.15,0.35,0.02).rz(-0.5).cyl(0,0,0,0.05,0,0.15,5,CR).pop();
  g.tex('white').sph(0,0.17,0.12,0.21,0.17,0.11,10,6,WH);
  // left eye: a huge black eye; right eye: smashed, a red endoskeleton eye inside the socket
  g.sph(-0.095,0.19,0.19,0.105,0.105,0.045,9,6,[.8,.78,.73]).sph(-0.095,0.19,0.22,0.075,0.075,0.03,8,6,BK,-1.0);
  g.sph(0.095,0.19,0.2,0.09,0.09,0.04,8,6,[.04,.03,.03]);g.tex('endo').sph(0.095,0.19,0.212,0.046,0.046,0.032,6,4,EN,SPM);
  g.tex('white');crackOn(g,[[0.03,0.34],[0.06,0.29],[0.045,0.25],[0.085,0.215],[0.13,0.165],[0.15,0.11],[0.195,0.075]],fz,DK,0.009);
  crackOn(g,[[0.13,0.165],[0.17,0.17],[0.2,0.2]],fz,DK,0.007);crackOn(g,[[-0.17,0.08],[-0.13,0.05],[-0.1,0.055]],fz,DK,0.006);
  g.push().t(0,0.125,0.215).rx(2.2).cyl(0,0,0,0.038,0,0.1,5,BE).pop();
  g.tex('endo');for(let i=0;i<4;i++)g.box(-0.024+i*0.016,0.093,0.237,0.008,0.016,0.006,TM,SPM);
 }),[0,0.1,0]);
 const eyes=nd(D(g=>{g.tex('white').sph(-0.097,0.192,0.25,0.012,0.012,0.006,4,3,[1,1,1],1).sph(0.095,0.19,0.245,0.016,0.016,0.012,5,4,RE,1.3);}));eyes.tint=[1,1,1,0];
 const beak=nd(D(g=>{g.tex('white').push().rx(2.85).cyl(0,0,0,0.03,0,0.08,5,BE2).pop();g.tex('endo');for(let i=0;i<3;i++)g.box(-0.016+i*0.016,0.012,0.022,0.007,0.014,0.006,TM,SPM);}),[0,0.105,0.21]);
 const wing=s=>{
  const up=nd(D(g=>{g.tex('feather').sph(0,-0.13,0,0.07,0.16,0.13,7,5,SH);}),[s*0.27,0.6,0]);
  const fo=nd(D(g=>{g.tex('feather').sph(0,-0.14,0,0.05,0.16,0.11,7,5,SH);for(let i=0;i<4;i++)g.box(0,-0.06-i*0.06,-0.1,0.012,0.07,0.08,DK);
   g.tex('white');for(const dz of[-0.03,0,0.03])g.push().t(0,-0.29,dz+0.02).rx(0.25).cyl(0,-0.075,0,0.002,0.011,0.075,4,DK,SPT).pop();}),[0,-0.26,0]);
  up.kids.push(fo);return{up,fo};};
 const wingL=wing(-1),wingR=wing(1);
 head.kids.push(eyes,beak);neck.kids.push(head);body.kids.push(wingL.up,wingR.up,neck);hips.kids.push(legL.th,legR.th,body);
 return rig({root,hips,body,neck,head,eyes,beak,legL,legR,wingL,wingR});}

function buildGrin(){
 const SU=[.075,.065,.095],SH=[.84,.83,.8],RD=[.48,.04,.07],GL=[.86,.85,.8],FA=[.9,.87,.8],GO=[.78,.62,.2],BK=[.008,.008,.012],MO=[.1,0,.018],TE=[1,1,.95],TM=[.68,.68,.72],CK=[.84,.52,.52];
 const root=nd(null,[0,0,0],[0,0,0],0.86);
 const hips=nd(D(g=>{g.tex('suit').cyl(0,-0.05,0,0.14,0.17,0.1,8,SU);}),[0,0.62,0]);root.kids.push(hips);
 const leg=sx=>{const th=nd(D(g=>{g.tex('suit').cyl(0,-0.31,0,0.04,0.05,0.31,6,SU);}),[sx,0,0]);
  const sh=nd(D(g=>{g.tex('suit').sph(0,0,0,0.042,0.042,0.042,5,3,SU).cyl(0,-0.29,0,0.035,0.042,0.29,6,SU);g.tex('white').box(0,-0.3,0.045,0.085,0.045,0.22,[.03,.03,.04],SPP);}),[0,-0.31,0]);
  th.kids.push(sh);return{th,sh};};
 const legL=leg(-0.075),legR=leg(0.075);
 const rz=y=>0.2-0.05*y/0.6+0.012;
 const torso=nd(D(g=>{g.tex('suit').cyl(0,0,0,0.2,0.15,0.6,8,SU);
  g.tex('white').box(0,0.43,rz(0.43),0.075,0.3,0.03,[.7,.69,.66]);
  g.push().t(-0.04,0.565,rz(0.565)+0.01).rz(0.35).box(0,0,0,0.07,0.045,0.03,RD).pop();g.push().t(0.04,0.565,rz(0.565)+0.01).rz(-0.35).box(0,0,0,0.07,0.045,0.03,RD).pop();g.box(0,0.565,rz(0.565)+0.02,0.022,0.03,0.025,[.3,.02,.04]);
  g.box(0,0.24,rz(0.24)+0.004,0.02,0.02,0.02,GO,SPM).box(0,0.32,rz(0.32)+0.004,0.02,0.02,0.02,GO,SPM);
  g.tex('suit').push().t(-0.07,0.02,-0.17).rx(-0.12).box(0,-0.13,0,0.11,0.28,0.02,SU).pop().push().t(0.07,0.02,-0.17).rx(-0.12).box(0,-0.13,0,0.11,0.28,0.02,SU).pop();
 }),[0,0.02,0]);
 const arm=s=>{const up=nd(D(g=>{g.tex('suit').sph(0,0,0,0.05,0.05,0.05,5,3,SU).cyl(0,-0.32,0,0.034,0.04,0.32,6,SU);}),[s*0.2,0.56,0]);
  const fo=nd(D(g=>{g.tex('suit').sph(0,0,0,0.036,0.036,0.036,5,3,SU).cyl(0,-0.3,0,0.03,0.035,0.3,6,SU);g.tex('white').cyl(0,-0.3,0,0.042,0.042,0.045,6,GL);}),[0,-0.32,0]);
  const hand=nd(D(g=>{g.tex('white').sph(0,-0.035,0,0.042,0.05,0.026,6,4,GL,SPP);}),[0,-0.3,0]);
  const fingers=[];for(const dx of[-0.027,-0.009,0.009,0.027]){const f=nd(D(g=>{g.tex('white').cyl(0,-0.1,0,0.006,0.009,0.1,4,GL,SPP).sph(0,-0.1,0,0.008,0.008,0.008,4,3,GL).cyl(0,-0.19,0,0.003,0.008,0.09,4,GL,SPP);}),[dx,-0.07,0]);fingers.push(f);hand.kids.push(f);}
  up.kids.push(fo);fo.kids.push(hand);return{up,fore:fo,hand,fingers};};
 const armL=arm(-1),armR=arm(1);
 const neckA=nd(D(g=>{g.tex('white').cyl(0,0,0,0.062,0.052,0.08,7,[.7,.69,.66]);}),[0,0.6,0]);
 const neckB=nd(D(g=>{g.tex('endo').cyl(0,0,0,0.036,0.034,0.15,6,TM,SPM).cyl(0,0.04,0,0.036,0.036,0.012,6,TM,SPM).cyl(0,0.09,0,0.036,0.036,0.012,6,TM,SPM);}),[0,0.04,0]);
 // The head is an oversized porcelain shell. The front of the chin is a separate piece (jaw) that drops like a ventriloquist dummy's.
 const R=0.2,RY=0.21,RZ=0.192,HC=0.21,PC=1.95,CW=1.15;
 const yCut=HC+RY*Math.cos(PC),rAt=y=>Math.sqrt(Math.max(0,1-((y-HC)/RY)**2));
 const surf=(f,y,k)=>{const r=rAt(y)*(k||1);return[R*r*Math.sin(f),y,RZ*r*Math.cos(f)];};
 const lip=f=>yCut+0.035+0.055*(f/CW)**2;
 const head=nd(D(g=>{
  g.tex('porcelain').sphB(0,HC,0,R,RY,RZ,14,10,0,PC,0,TAU,FA,SPP)
   .sphB(0,HC,0,R,RY,RZ,8,4,PC,Math.PI,Math.PI/2+CW,Math.PI/2-CW+TAU,FA,SPP);
  g.tex('white').sph(0,HC,0,R*0.9,RY*0.9,RZ*0.88,8,6,[.015,0,.006]);
  // the smile: a dark band between the jaw line and the upper lip, curling up at the corners
  const N=14;for(let i=0;i<N;i++){const f0=-CW+2*CW*i/N,f1=-CW+2*CW*(i+1)/N;g.quad(surf(f0,yCut,1.006),surf(f1,yCut,1.006),surf(f1,lip(f1),1.006),surf(f0,lip(f0),1.006),MO,0,[0,HC,0]);}
  for(let i=0;i<13;i++){const f=-CW*0.94+2*CW*0.94*i/12,p=surf(f,lip(f)-0.013,1.008);g.push().t(p[0],p[1],p[2]).ry(f).box(0,0,0,0.021,0.026,0.012,TE,0.4).pop();}
  // metal teeth inside the head, only visible when the jaw drops
  g.tex('endo');for(let i=0;i<9;i++){const f=-0.85+1.7*i/8,p=surf(f,yCut-0.012,0.95);g.push().t(p[0],p[1],p[2]).ry(f).box(0,0,0,0.016,0.03,0.012,TM,SPM).pop();}
  // hollow eyes (the left one bigger), faded cheeks, cracks and a missing chip
  g.tex('white');for(const[f,y,rw,rh]of[[-0.42,HC+0.055,0.046,0.058],[0.4,HC+0.048,0.036,0.046]]){const p=surf(f,y,0.985);g.push().t(p[0],p[1],p[2]).ry(f).sph(0,0,0,rw,rh,0.022,7,5,BK,-1.0).pop();}
  for(const f of[-0.88,0.88]){const p=surf(f,HC-0.035,0.995);g.push().t(p[0],p[1],p[2]).ry(f).sph(0,0,0,0.04,0.024,0.012,6,3,CK).pop();}
  const ck=[[0.42,HC+0.2],[0.5,HC+0.15],[0.46,HC+0.11],[0.55,HC+0.07],[0.5,HC+0.02]];for(let i=0;i<ck.length-1;i++){const a=surf(ck[i][0],ck[i][1],1.004),b=surf(ck[i+1][0],ck[i+1][1],1.004),f=(ck[i][0]+ck[i+1][0])/2;
   const dX=b[0]-a[0],dY=b[1]-a[1],dZ=b[2]-a[2],lx=dX*Math.cos(f)-dZ*Math.sin(f);
   g.push().t((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2).ry(f).rz(Math.atan2(dY,lx)).box(0,0,0,Math.hypot(lx,dY)+0.004,0.006,0.006,[.18,.15,.13]).pop();}
  {const p=surf(0.78,HC+0.14,0.99);g.push().t(p[0],p[1],p[2]).ry(0.78).rx(-0.5).sph(0,0,0,0.04,0.03,0.016,6,4,BK).pop();}
  // a battered top hat
  g.tex('suit').push().t(0.015,HC+0.17,-0.01).rz(-0.13).rx(-0.06).cyl(0,0,0,0.125,0.118,0.23,9,SU).cyl(0,-0.005,0,0.2,0.2,0.02,11,SU).pop();
  g.tex('white').push().t(0.015,HC+0.17,-0.01).rz(-0.13).rx(-0.06).cyl(0,0.02,0,0.129,0.129,0.045,9,RD).pop();
 }),[0,0.12,0]);
 const eyes=nd(D(g=>{g.tex('white');for(const[f,y,r]of[[-0.42,HC+0.05,0.011],[0.4,HC+0.044,0.009]]){const p=surf(f,y,1.012);g.sph(p[0],p[1],p[2],r,r,r*0.8,4,3,[1,1,1],1);}}));eyes.tint=[1,1,1,0];
 const jaw=nd(D(g=>{g.tex('porcelain').sphB(0,HC,0,R,RY,RZ,8,4,PC,Math.PI,Math.PI/2-CW,Math.PI/2+CW,FA,SPP);
  g.tex('white');for(let i=0;i<12;i++){const f=-CW*0.9+2*CW*0.9*i/11,p=surf(f,yCut+0.011,1.008);g.push().t(p[0],p[1],p[2]).ry(f).box(0,0,0,0.02,0.022,0.012,TE,0.4).pop();}}));
 head.kids.push(eyes,jaw);neckB.kids.push(head);neckA.kids.push(neckB);torso.kids.push(armL.up,armR.up,neckA);hips.kids.push(legL.th,legR.th,torso);
 return rig({root,hips,torso,neckA,neckB,head,eyes,jaw,legL,legR,armL,armR});}
