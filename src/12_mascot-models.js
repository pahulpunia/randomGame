/* ================= MASCOT MODELS ================= */
// Each mascot is a tree of jointed nodes. rig() (MODEL POSES) records rest positions so poses can be blended.
// The body parts are sculpted (see SCULPTED PARTS); small hard details like teeth and wires are plain geometry.
// em values: >0 glows, <0 is shininess (specular). Models face +z.
const SPM=-0.7,SPT=-0.4,SPP=-0.55;
// Goat horn: ridged, rising from the top of the head and sweeping back. t1 < 1 snaps it short.
function hornPts(side,t1){const pts=[],rads=[],n=Math.round(30*t1);for(let i=0;i<=n;i++){const t=i/30,th=t*1.95;
  pts.push([side*(0.05+0.075*t),0.21+0.155*Math.sin(th),0.025-0.155*(1-Math.cos(th))]);rads.push(0.036*(1-0.85*t)*(1+0.07*Math.sin(t*55)));}return{pts,rads};}
function buildGus(){
 const S=SC,FD=[.25,.16,.095],FM=[.42,.27,.16],FL=[.56,.4,.25],BL=[.64,.53,.38],HN=[.5,.45,.35],HB=[.82,.78,.66],HT=[.16,.13,.1],EN=[.42,.43,.47],ED=[.13,.13,.15],BK=[.012,.008,.006],RD=[.48,.045,.055],TE=[.82,.77,.58],TM=[.68,.68,.72],MO=[.07,.01,.012],NO=[.08,.055,.045],EY=[.62,.57,.38],PT=[.3,.25,.17],ST=[.07,.045,.03],WR=[.72,.1,.1],WB=[.12,.22,.72],WY=[.8,.68,.1];
 const FUR=0.0075,W=g=>g.tex('white'),MET={c:EN,e:SPM,m:0.05},DMET={c:ED,e:SPM,m:0.05};
 const root=nd(null,[0,0,0],[0,0,0],0.9);
 const hips=nd(D(g=>{W(g);sculpt(g,[S.ell(0,0.03,-0.01,0.2,0.13,0.16,{c:FM,f:FUR}),S.ell(-0.085,-0.01,-0.06,0.1,0.1,0.1,{c:FM,f:FUR,k:0.05}),S.ell(0.085,-0.01,-0.06,0.1,0.1,0.1,{c:FM,f:FUR,k:0.05})],{h:0.0169,seed:1});}),[0,0.64,0]);root.kids.push(hips);
 const leg=(sx,endo,seed)=>{
  const th=nd(D(g=>{W(g);sculpt(g,[S.cone([0,-0.01,0],[0,-0.27,0.012],0.088,0.066,{c:FM,f:FUR}),S.ell(0,-0.1,-0.005,0.096,0.11,0.094,{c:FM,f:FUR,k:0.06})],{h:0.0158,seed});}),[sx,0,0]);
  const L=[S.ell(0,0,0.015,0.062,0.058,0.064,{c:FD,f:FUR*0.8})];
  if(endo)L.push(S.cone([0,-0.03,0],[0,-0.1,0],0.063,0.058,{c:FD,f:FUR*1.4,k:0.02}),S.cone([0,-0.225,0],[0,-0.265,0],0.055,0.06,{c:FD,f:FUR*1.4,k:0.01}),
   S.cone([-0.021,-0.06,0],[-0.021,-0.25,0],0.013,0.013,MET),S.cone([0.021,-0.06,0],[0.021,-0.25,0],0.013,0.013,MET),S.cone([0,-0.1,0.026],[0,-0.21,0.026],0.021,0.021,DMET));
  else L.push(S.cone([0,-0.02,0],[0,-0.25,0],0.06,0.052,{c:FD,f:FUR,k:0.03}));
  L.push(S.ell(0,-0.26,0.005,0.071,0.04,0.071,{c:FL,f:FUR*1.5,k:0.02}),
   S.box(-0.029,-0.305,0.045,0.052,0.07,0.15,0.022,{c:HT,e:-0.3,m:0.1,k:0.008}),S.box(0.029,-0.305,0.045,0.052,0.07,0.15,0.022,{c:HT,e:-0.3,m:0.1,k:0.008}),
   S.box(0,-0.37,0.03,0.4,0.06,0.5,0,{op:'cut'}));
  const sh=nd(D(g=>{W(g);sculpt(g,L,{h:0.0124,seed:seed+5,dirtY:-0.1,dirtH:0.22,dirt:0.45});}),[0,-0.3,0]);
  th.kids.push(sh);return{th,sh};};
 const legL=leg(-0.11,false,3),legR=leg(0.11,true,7);
 const torso=nd(D(g=>{W(g);sculpt(g,[
   S.ell(0,0.15,0.02,0.235,0.2,0.2,{c:FM,f:FUR}),
   S.ell(0,0.33,-0.01,0.25,0.21,0.19,{c:FM,f:FUR,k:0.09,rot:[0,0.12,0]}),
   S.ell(0,0.37,-0.09,0.19,0.16,0.13,{c:FM,f:FUR,k:0.07}),
   S.ell(-0.18,0.42,-0.02,0.11,0.08,0.1,{c:FM,f:FUR,k:0.06}),S.ell(0.18,0.42,-0.02,0.11,0.08,0.1,{c:FM,f:FUR,k:0.06}),
   S.ell(0,0.5,0,0.12,0.06,0.11,{c:FD,f:FUR*1.6,k:0.05}),
   S.ell(0,0.19,0.17,0.15,0.18,0.09,{op:'paint',c:BL,soft:0.035}),
   S.box(0,0.3,-0.2,0.07,0.6,0.2,0.03,{op:'paint',c:FD,soft:0.03}),
   // a mismatched repair patch, sewn on with big stitches
   S.box(-0.14,0.27,0.2,0.085,0.085,0.16,0.012,{op:'paint',c:PT,soft:0.004,pm:0.45,rot:[0,0,0.12]}),
   S.stroke([[-0.18,0.223],[-0.096,0.233],[-0.1,0.317],[-0.185,0.307],[-0.18,0.223]],0.0025,0.08,{op:'paint',c:ST,soft:0.0015}),
   // a ragged tear in the chest with the metal ribcage behind it
   S.ell(0.1,0.33,0.195,0.066,0.076,0.07,{op:'cut',k:0.012,cc:BK,ck:0.02,f:FUR*2}),
   S.box(0.1,0.29,0.14,0.12,0.013,0.04,0.005,MET),S.box(0.1,0.33,0.14,0.12,0.013,0.04,0.005,MET),S.box(0.1,0.37,0.14,0.12,0.013,0.04,0.005,MET),
   S.box(0.1,0.33,0.13,0.022,0.13,0.03,0.006,DMET),
   // bow tie
   S.ell(-0.056,0.5,0.125,0.054,0.036,0.022,{c:RD,m:0.12,k:0.006,rot:[0,0,0.35]}),S.ell(0.056,0.5,0.125,0.054,0.036,0.022,{c:RD,m:0.12,k:0.006,rot:[0,0,-0.35]}),
   S.ell(0,0.5,0.138,0.021,0.024,0.02,{c:[.32,.03,.04],m:0.12,k:0.004}),
   // stitched scar across the belly
   S.stroke([[-0.17,0.1],[-0.11,0.14],[-0.05,0.165],[0,0.17]],0.004,0.05,{op:'paint',c:[.09,.05,.035],soft:0.002}),
   ...[0,1,2,3,4].map(i=>S.stroke([[-0.155+i*0.034,0.098+i*0.017],[-0.15+i*0.034,0.128+i*0.017]],0.0028,0.05,{op:'paint',c:[.09,.05,.035],soft:0.002})),
  ],{h:0.0153,seed:11,occ:[S.ell(0,0.68,0.06,0.12,0.12,0.14)]});
  g.tube([[0.07,0.31,0.15],[0.055,0.24,0.205],[0.075,0.16,0.232]],[0.007,0.007,0.005],4,WR).tube([[0.125,0.32,0.15],[0.145,0.23,0.2],[0.13,0.14,0.225]],[0.007,0.007,0.005],4,WB).tube([[0.1,0.29,0.16],[0.11,0.21,0.212]],[0.006,0.005],4,WY);
 }),[0,0.02,0]);
 const neck=nd(D(g=>{g.tex('endo').cyl(0,0,0,0.048,0.042,0.16,8,EN,SPM).cyl(0,0.05,0,0.052,0.052,0.012,8,ED,SPM).cyl(0,0.1,0,0.05,0.05,0.012,8,ED,SPM);
  g.tex('white').tube([[0.03,0.01,0.035],[0.042,0.08,0.05],[0.026,0.15,0.035]],[0.006,0.006,0.006],3,WR).tube([[-0.03,0.01,0.03],[-0.045,0.08,0.035],[-0.022,0.15,0.025]],[0.006,0.006,0.006],3,WB);}),[0,0.52,0]);
 const hL=hornPts(-1,1),hR=hornPts(1,0.48),he=hR.pts[hR.pts.length-1];
 const head=nd(D(g=>{W(g);sculpt(g,[
   S.ell(0,0.12,-0.025,0.128,0.118,0.13,{c:FM,f:FUR}),
   S.ell(0,0.15,0.05,0.1,0.085,0.1,{c:FM,f:FUR,k:0.05}),
   S.ell(0,0.07,0.15,0.056,0.062,0.125,{c:FL,f:FUR*0.6,k:0.05,ck:0.035,rot:[0,0.2,0]}),
   S.cone([0,0.165,0.07],[0,0.105,0.245],0.042,0.03,{c:FL,f:FUR*0.5,k:0.045}),
   S.ell(-0.06,0.06,0.09,0.05,0.048,0.06,{c:FL,f:FUR*0.6,k:0.04}),S.ell(0.06,0.06,0.09,0.05,0.048,0.06,{c:FL,f:FUR*0.6,k:0.04}),
   S.ell(0,0.075,0.262,0.04,0.035,0.03,{op:'paint',c:NO,soft:0.012,pe:1,e:-0.3,pm:0.06}),
   S.ell(-0.019,0.082,0.268,0.0065,0.013,0.012,{op:'cut',k:0.003,cc:BK,rot:[0,0,-0.55]}),S.ell(0.019,0.082,0.268,0.0065,0.013,0.012,{op:'cut',k:0.003,cc:BK,rot:[0,0,0.55]}),
   S.box(0,0.035,0.262,0.005,0.045,0.04,0.002,{op:'cut',k:0.004,cc:NO}),
   S.box(0,-0.05,0.17,0.3,0.1,0.28,0.01,{op:'cut',k:0.01,cc:MO,ck:0.006}),
   S.cone([-0.118,0.2,0.065],[-0.024,0.178,0.132],0.027,0.02,{c:FD,f:FUR*1.2,k:0.03}),S.cone([0.118,0.2,0.065],[0.024,0.178,0.132],0.027,0.02,{c:FD,f:FUR*1.2,k:0.03}),
   ...[-1,1].flatMap(sd=>[S.ell(sd*0.072,0.15,0.13,0.04,0.035,0.04,{op:'cut',k:0.01,cc:BK,ck:0.012}),
    S.ell(sd*0.072,0.147,0.116,0.03,0.03,0.028,{c:EY,e:-0.35,m:0.18}),
    S.ell(sd*0.072,0.168,0.12,0.037,0.017,0.031,{c:FM,f:FUR*0.5,k:0.008,rot:[sd*0.35,0,sd*0.25]})]),
   S.ell(0,0.225,-0.005,0.07,0.032,0.075,{c:FD,f:FUR*2.4,k:0.04}),
   S.ell(-0.165,0.11,-0.03,0.028,0.1,0.05,{c:FM,f:FUR,k:0.02,rot:[0,0,-0.9]}),
   S.ell(0.15,0.14,-0.03,0.026,0.05,0.045,{c:FM,f:FUR,k:0.02,rot:[0,0,0.7]}),
   S.tube(hL.pts,hL.rads,{c:HN,m:0.14,k:0.016,e:-0.15}),S.tube(hR.pts,hR.rads,{c:HN,m:0.14,k:0.016,e:-0.15}),
   S.ell(he[0],he[1],he[2],0.03,0.03,0.03,{op:'paint',c:HB,soft:0.012}),
  ],{h:0.0096,seed:31});
  g.tex('endo').push().t(0.15,0.14,-0.03).rz(0.7-Math.PI/2).box(0.06,0,0,0.07,0.009,0.009,EN,SPM).box(0.09,0,0.018,0.009,0.009,0.045,EN,SPM).box(0.09,0,-0.016,0.009,0.009,0.03,EN,SPM).pop();
  g.tex('white');for(let i=0;i<5;i++){const x=-0.03+i*0.015;g.box(x,-0.008,0.232-Math.abs(x)*0.9,0.012,0.022,0.01,TE,SPT);}
  g.tex('endo');for(let i=0;i<4;i++)g.box(-0.0225+i*0.015,-0.004,0.18,0.01,0.02,0.008,TM,SPM);
 }),[0,0.15,0.02]);
 const eyes=nd(D(g=>{g.tex('white');for(const sd of[-1,1])g.push().t(sd*0.072,0.145,0.142).ry(sd*0.35).sbox(0,0,0,0.024,0.0075,0.008,0.6,[1,.66,.2],1,8,6).pop();}));eyes.tint=[1,1,1,0];
 const jaw=nd(D(g=>{W(g);sculpt(g,[
   S.cone([0,-0.026,-0.02],[0,-0.03,0.14],0.058,0.044,{c:FL,f:FUR*0.7}),
   S.box(0,0.05,0.08,0.3,0.1,0.32,0.008,{op:'cut',k:0.008,cc:MO}),
   S.ell(0,-0.075,0.1,0.034,0.04,0.026,{c:FD,f:FUR*2,k:0.03}),S.cone([0,-0.09,0.1],[0,-0.185,0.118],0.028,0.006,{c:FD,f:FUR*2.2,k:0.03}),
  ],{h:0.0096,seed:41});
  g.tex('white');for(let i=0;i<4;i++){const x=-0.0225+i*0.015;g.box(x,0.009,0.15-Math.abs(x)*0.9,0.012,0.02,0.01,TE,SPT);}
  g.tex('endo');for(let i=0;i<3;i++)g.box(-0.015+i*0.015,0.007,0.1,0.01,0.018,0.008,TM,SPM);}),[0,0,0.08]);
 const arm=(sx,endo,seed)=>{
  const up=nd(D(g=>{W(g);sculpt(g,[S.ell(0,-0.01,0,0.085,0.078,0.085,{c:FM,f:FUR}),S.cone([0,-0.03,0],[0,-0.26,0.01],0.074,0.058,{c:FM,f:FUR,k:0.04})],{h:0.0141,seed});}),[sx,0.43,0]);
  const A=[S.ell(0,0,0,0.056,0.054,0.056,{c:FD,f:FUR*0.8})];
  if(endo)A.push(S.cone([0,-0.02,0],[0,-0.085,0],0.058,0.054,{c:FD,f:FUR*1.5,k:0.02}),S.cone([-0.018,-0.05,0],[-0.018,-0.24,0],0.011,0.011,MET),S.cone([0.018,-0.05,0],[0.018,-0.24,0],0.011,0.011,MET),
   S.cone([0,-0.09,0.022],[0,-0.2,0.022],0.019,0.019,DMET),S.ell(0,-0.245,0,0.03,0.016,0.03,{...MET,k:0.01}));
  else A.push(S.cone([0,-0.02,0],[0,-0.23,0.005],0.056,0.05,{c:FD,f:FUR,k:0.03}),S.ell(0,-0.225,0.003,0.061,0.03,0.061,{c:FL,f:FUR*1.5,k:0.015}));
  const fore=nd(D(g=>{W(g);sculpt(g,A,{h:0.0124,seed:seed+3});
   if(endo)g.tube([[0.022,-0.06,0.03],[0.034,-0.14,0.045],[0.02,-0.21,0.04]],[0.006,0.006,0.005],3,WR).tube([[-0.02,-0.07,0.03],[-0.03,-0.15,0.04]],[0.005,0.005],3,WY);}),[0,-0.29,0]);
  const hand=nd(D(g=>{W(g);if(endo)sculpt(g,[S.box(0,-0.03,0,0.07,0.06,0.028,0.008,MET),S.ell(0,0,0,0.026,0.026,0.026,{...DMET,k:0.01})],{h:0.0068,seed:seed+4,ao:0.5});
   else sculpt(g,[S.ell(0,-0.035,0.008,0.052,0.048,0.042,{c:FD,f:FUR}),S.ell(0,-0.06,0.02,0.046,0.03,0.035,{c:FD,f:FUR,k:0.03})],{h:0.0096,seed:seed+4});}),[0,-0.26,0]);
  const fingers=[];for(const dx of[-0.03,0,0.03]){const f=nd(D(g=>{W(g);
   if(endo)sculpt(g,[S.cone([0,0,0],[0,-0.1,0.002],0.0085,0.0075,MET),S.cone([0,-0.1,0.002],[0,-0.135,0.004],0.0075,0.0025,{c:TM,e:SPM,m:0.05,k:0.004})],{h:0.0045,seed:seed+9,ao:0.3});
   else sculpt(g,[S.cone([0,0,0],[0,-0.075,0.004],0.02,0.016,{c:FD,f:FUR*0.6}),S.cone([0,-0.07,0.006],[0,-0.105,0.012],0.012,0.0025,{c:HT,e:SPT,m:0.08,k:0.006})],{h:0.0077,seed:seed+9});}),[dx,-0.065,0.008]);fingers.push(f);hand.kids.push(f);}
  up.kids.push(fore);fore.kids.push(hand);return{up,fore,hand,fingers};};
 const armL=arm(-0.3,false,51),armR=arm(0.3,true,61);
 head.kids.push(eyes,jaw);neck.kids.push(head);torso.kids.push(neck,armL.up,armR.up);hips.kids.push(legL.th,legR.th,torso);
 return rig({root,hips,torso,neck,head,eyes,jaw,legL,legR,armL,armR});}

function buildOph(){
 const S=SC,CR=[.56,.46,.34],SH=[.38,.3,.21],DK=[.2,.16,.12],WH=[.82,.8,.74],BR=[.66,.6,.48],RIM=[.66,.63,.56],BK=[.012,.012,.016],BE=[.66,.42,.12],BE2=[.52,.33,.09],EN=[.42,.43,.47],ED=[.13,.13,.15],TM=[.68,.68,.72],RE=[1,.12,.06],CRK=[.16,.13,.1];
 const W=g=>g.tex('white'),MET={c:EN,e:SPM,m:0.05},FE=0.003;
 const root=nd(null,[0,0,0],[0,0,0],1.05);
 const hips=nd(null,[0,0.34,0]);root.kids.push(hips);
 const leg=(sx,seed)=>{
  const th=nd(D(g=>{W(g);sculpt(g,[S.ell(0,-0.035,0,0.08,0.1,0.08,{c:SH,f:FE,fn:featherFn(0,0,0.03,0.035),fk:0.2}),S.cone([0,-0.08,0],[0,-0.17,0],0.024,0.02,{...MET,k:0.01})],{h:0.009,seed});}),[sx,0,0]);
  const T=[S.ell(0,0,0,0.031,0.031,0.031,MET),S.cone([0,0,0],[0,-0.15,0.005],0.019,0.017,{...MET,k:0.006}),S.ell(0,-0.152,0.005,0.026,0.022,0.026,{c:ED,e:SPM,m:0.05,k:0.01})];
  for(const a of[-0.55,0,0.55]){const sa=Math.sin(a),ca=Math.cos(a);T.push(S.tube([[0,-0.152,0.005],[sa*0.055,-0.158,ca*0.055],[sa*0.1,-0.162,ca*0.1],[sa*0.12,-0.175,ca*0.12]],[0.015,0.012,0.008,0.002],{c:DK,e:SPM*0.5,m:0.1,k:0.008}));}
  T.push(S.tube([[0,-0.152,0.005],[0,-0.16,-0.05],[0,-0.175,-0.07]],[0.013,0.009,0.002],{c:DK,e:SPM*0.5,m:0.1,k:0.008}),S.box(0,-0.21,0,0.4,0.07,0.4,0,{op:'cut'}));
  const sh=nd(D(g=>{W(g);sculpt(g,T,{h:0.0062,seed:seed+2,ao:0.5});}),[0,-0.17,0]);
  th.kids.push(sh);return{th,sh};};
 const legL=leg(-0.085,3),legR=leg(0.085,5);
 const body=nd(D(g=>{W(g);sculpt(g,[
   S.ell(0,0.21,0.02,0.25,0.2,0.215,{c:CR,f:FE,fn:featherFn(0,0,0.05,0.045),fk:0.16}),
   S.ell(0,0.43,0.0,0.305,0.3,0.25,{c:CR,f:FE,fn:featherFn(0,0,0.05,0.045),fk:0.16,k:0.1}),
   S.ell(0,0.68,-0.02,0.275,0.14,0.22,{c:CR,f:FE*1.3,fn:featherFn(0,-0.02,0.04,0.035),fk:0.18,k:0.1}),
   S.ell(0,0.06,-0.2,0.13,0.05,0.11,{c:SH,f:FE,fn:featherFn(0,-0.2,0.03,0.03),fk:0.2,k:0.04,rot:[0,0.55,0]}),
   S.ell(0,0.36,0.2,0.19,0.3,0.12,{op:'paint',c:BR,soft:0.05}),
   S.ell(0,0.45,-0.18,0.3,0.4,0.16,{op:'paint',c:SH,soft:0.09}),
   // torn chest panel with the endoskeleton behind it
   S.ell(-0.15,0.45,0.235,0.07,0.085,0.075,{op:'cut',k:0.01,cc:BK,ck:0.02,f:0.01}),
   S.box(-0.15,0.41,0.165,0.1,0.012,0.04,0.005,MET),S.box(-0.15,0.45,0.165,0.1,0.012,0.04,0.005,MET),S.box(-0.15,0.49,0.165,0.1,0.012,0.04,0.005,MET),
   // speaker grille set into the belly
   S.box(0.08,0.215,0.235,0.11,0.1,0.06,0.012,{op:'cut',k:0.006,cc:[.08,.08,.09]}),
  ],{h:0.0181,seed:11,occ:[S.ell(0,0.95,0,0.25,0.22,0.23)]});
  g.tex('metalp').box(0.08,0.215,0.212,0.1,0.09,0.012,[.3,.3,.32],SPM);g.tex('white');for(let i=0;i<4;i++)g.box(0.08,0.185+i*0.02,0.219,0.08,0.006,0.006,[.05,.05,.06]);
  g.tex('white').tube([[-0.13,0.43,0.2],[-0.14,0.34,0.25],[-0.12,0.27,0.255]],[0.006,0.006,0.005],3,[.7,.1,.1]);
 }),[0,0,0]);
 const neck=nd(D(g=>{g.tex('endo').cyl(0,-0.04,0,0.05,0.045,0.14,8,EN,SPM).cyl(0,0.02,0,0.054,0.054,0.012,8,ED,SPM);g.tex('white').tube([[0.03,-0.02,0.03],[0.036,0.09,0.036]],[0.005,0.005],3,[.7,.1,.1]);}),[0,0.72,0]);
 const head=nd(D(g=>{W(g);sculpt(g,[
   S.ell(0,0.165,-0.01,0.31,0.205,0.235,{c:CR,f:FE,fn:featherFn(0,-0.01,0.045,0.04),fk:0.16}),
   S.ell(-0.16,0.06,0.02,0.12,0.1,0.15,{c:CR,f:FE,fn:featherFn(0,-0.01,0.04,0.035),fk:0.16,k:0.06}),S.ell(0.16,0.06,0.02,0.12,0.1,0.15,{c:CR,f:FE,fn:featherFn(0,-0.01,0.04,0.035),fk:0.16,k:0.06}),
   S.ell(0,0.22,-0.17,0.28,0.2,0.15,{op:'paint',c:SH,soft:0.09}),
   // the facial disc: a smooth plastic face plate, dished in like an owl's, and cracked
   S.ell(0,0.17,0.105,0.225,0.185,0.12,{c:WH,m:0.12,k:0.02,ck:0.012}),
   S.ell(0,0.165,0.27,0.19,0.155,0.09,{op:'cut',k:0.03,cc:WH,ck:0.03}),
   S.cone([-0.18,0.31,0.1],[-0.025,0.245,0.2],0.032,0.022,{c:CR,f:FE*0.6,fn:featherFn(0,0,0.02,0.025),fk:0.15,k:0.03}),
   S.cone([0.18,0.31,0.1],[0.025,0.245,0.2],0.032,0.022,{c:CR,f:FE*0.6,fn:featherFn(0,0,0.02,0.025),fk:0.15,k:0.03}),
   S.cone([-0.14,0.3,-0.02],[-0.23,0.46,-0.07],0.045,0.006,{c:SH,f:FE,fn:featherFn(-0.17,-0.02,0.015,0.02),fk:0.4,k:0.04}),
   S.cone([0.14,0.3,-0.02],[0.23,0.46,-0.07],0.045,0.006,{c:SH,f:FE,fn:featherFn(0.17,-0.02,0.015,0.02),fk:0.4,k:0.04}),
   // left eye: a huge glossy black doll's eye in a raised rim
   S.ring(-0.095,0.19,0.178,0.083,0.018,{c:RIM,e:-0.3,m:0.08,k:0.012,rot:[0,Math.PI/2,0]}),
   S.ell(-0.095,0.19,0.165,0.078,0.078,0.05,{c:BK,e:-1.0,m:0.02,k:0.006}),
   // right eye: smashed in, the red endoskeleton eye showing through
   S.ell(0.095,0.19,0.215,0.085,0.085,0.085,{op:'cut',k:0.006,cc:[.03,.025,.025],f:0.012}),
   S.ring(0.095,0.19,0.16,0.083,0.016,{c:RIM,e:-0.3,m:0.08,k:0.01,rot:[0,Math.PI/2,0]}),
   S.box(0.1,0.13,0.2,0.2,0.12,0.12,0,{op:'cut',k:0.004,cc:[.03,.025,.025],rot:[0,0,-0.5]}),
   S.ell(0.095,0.19,0.13,0.046,0.046,0.04,{...MET,k:0.004}),
   // cracks spreading from the broken eye
   S.stroke([[0.03,0.34],[0.06,0.29],[0.045,0.25],[0.07,0.235]],0.0045,0.1,{op:'paint',c:CRK,soft:0.002}),
   S.stroke([[0.17,0.13],[0.18,0.1],[0.215,0.07]],0.004,0.05,{op:'paint',c:CRK,soft:0.002}),
   S.stroke([[0.18,0.22],[0.215,0.25],[0.23,0.29]],0.0035,0.05,{op:'paint',c:CRK,soft:0.002}),
   S.stroke([[-0.17,0.08],[-0.13,0.05],[-0.1,0.055],[-0.07,0.04]],0.0032,0.08,{op:'paint',c:CRK,soft:0.002}),
   S.ell(0,0.11,0.2,0.04,0.035,0.04,{c:BE2,m:0.08,k:0.015}),
  ],{h:0.0119,seed:21});
  g.tex('endo');for(let i=0;i<4;i++)g.box(-0.024+i*0.016,0.088,0.19,0.008,0.016,0.006,TM,SPM);
 }),[0,0.1,0]);
 const eyes=nd(D(g=>{g.tex('white').sph(-0.097,0.192,0.214,0.011,0.011,0.006,6,4,[1,1,1],1).sph(0.095,0.19,0.172,0.016,0.016,0.008,6,4,RE,1.3);}));eyes.tint=[1,1,1,0];
 const beak=nd(D(g=>{W(g);sculpt(g,[S.tube([[0,0.025,-0.015],[0,0.022,0.03],[0,0.004,0.07],[0,-0.03,0.092],[0,-0.06,0.088]],[0.03,0.024,0.016,0.008,0.002],{c:BE,e:-0.4,m:0.12}),
   S.ell(0,0.01,0.02,0.02,0.04,0.06,{op:'and',k:0.006}),S.box(0,-0.07,0.02,0.1,0.06,0.07,0,{op:'cut',k:0.003,cc:BE2})],{h:0.0047,seed:31});
  g.tex('endo');for(let i=0;i<3;i++)g.box(-0.012+i*0.012,-0.006,0.0,0.006,0.012,0.005,TM,SPM);}),[0,0.105,0.21]);
 const wing=(s,seed)=>{
  const up=nd(D(g=>{W(g);sculpt(g,[S.ell(s*0.03,-0.13,0,0.055,0.2,0.15,{c:SH,f:FE,fn:featherFn(0,0,0.03,0.035),fk:0.2,rot:[0,-0.15,s*0.1]})],{h:0.0124,seed});}),[s*0.27,0.6,0]);
  const F=[S.ell(s*0.03,-0.11,-0.03,0.048,0.16,0.125,{c:SH,f:FE,fn:featherFn(0,0,0.03,0.035),fk:0.2,rot:[0,-0.25,s*0.06]}),S.ell(0,-0.2,-0.06,0.05,0.12,0.12,{op:'paint',c:DK,soft:0.05})];
  for(let i=0;i<5;i++)F.push(S.ell(s*0.03,-0.28-i*0.01,-0.12+i*0.04,0.01,0.135,0.022,{c:DK,f:0.002,k:0.01,rot:[0,-0.45+i*0.07,0]}));
  const fo=nd(D(g=>{W(g);sculpt(g,F,{h:0.0096,seed:seed+1});g.tex('white');for(const dz of[-0.03,0,0.03])g.push().t(0,-0.29,dz+0.02).rx(0.25).cyl(0,-0.075,0,0.002,0.011,0.075,4,DK,SPT).pop();}),[0,-0.26,0]);
  up.kids.push(fo);return{up,fo};};
 const wingL=wing(-1,41),wingR=wing(1,45);
 head.kids.push(eyes,beak);neck.kids.push(head);body.kids.push(wingL.up,wingR.up,neck);hips.kids.push(legL.th,legR.th,body);
 return rig({root,hips,body,neck,head,eyes,beak,legL,legR,wingL,wingR});}

function buildGrin(){
 const S=SC,SU=[.1,.085,.125],SL=[.075,.062,.095],RD=[.5,.04,.07],GL=[.86,.85,.8],FA=[.9,.87,.8],GO=[.78,.62,.2],BK=[.008,.008,.012],MO=[.06,0,.012],TE=[1,1,.95],TM=[.68,.68,.72],CK=[.84,.5,.5],SH=[.025,.022,.03],WS=[.82,.8,.76],CRK=[.2,.17,.15];
 const W=g=>g.tex('white'),SUIT={c:SU,m:0.12},GLOV={c:GL,e:SPP,m:0.08};
 const root=nd(null,[0,0,0],[0,0,0],0.86);
 const hips=nd(D(g=>{W(g);sculpt(g,[S.ell(0,-0.035,0,0.155,0.1,0.125,SUIT)],{h:0.015,seed:1});}),[0,0.62,0]);root.kids.push(hips);
 const leg=(sx,seed)=>{const th=nd(D(g=>{W(g);sculpt(g,[S.cone([0,0,0],[0,-0.3,0],0.05,0.042,SUIT)],{h:0.0137,seed});}),[sx,0,0]);
  const sh=nd(D(g=>{W(g);sculpt(g,[S.ell(0,0,0,0.044,0.044,0.044,SUIT),S.cone([0,0,0],[0,-0.27,0],0.042,0.036,{...SUIT,k:0.01}),
    S.ell(0,-0.3,0.045,0.048,0.03,0.12,{c:SH,e:SPP,m:0.04,k:0.02}),S.cone([0,-0.3,0.08],[0,-0.31,0.17],0.04,0.014,{c:SH,e:SPP,m:0.04,k:0.02}),
    S.box(0,-0.355,0.05,0.3,0.06,0.5,0,{op:'cut'})],{h:0.01,seed:seed+2,ao:0.6});}),[0,-0.31,0]);
  th.kids.push(sh);return{th,sh};};
 const legL=leg(-0.075,3),legR=leg(0.075,5);
 const torso=nd(D(g=>{W(g);sculpt(g,[
   S.ell(0,0.13,0,0.145,0.17,0.115,SUIT),
   S.ell(0,0.38,0,0.185,0.22,0.135,{...SUIT,k:0.09}),
   S.ell(-0.165,0.54,0,0.07,0.045,0.075,{...SUIT,k:0.04}),S.ell(0.165,0.54,0,0.07,0.045,0.075,{...SUIT,k:0.04}),
   S.ell(0,0.585,0,0.075,0.04,0.07,{c:WS,m:0.05,k:0.03}),
   // shirt front between the lapels, with the bow tie and shirt studs
   S.box(0,0.45,0.13,0.085,0.28,0.1,0.01,{op:'paint',c:WS,soft:0.006,pm:0.05,rot:[0,0,0]}),
   S.box(-0.058,0.43,0.122,0.065,0.27,0.025,0.008,{c:SL,m:0.1,k:0.006,rot:[0,0,0.32]}),S.box(0.058,0.43,0.122,0.065,0.27,0.025,0.008,{c:SL,m:0.1,k:0.006,rot:[0,0,-0.32]}),
   S.ell(-0.045,0.565,0.128,0.042,0.026,0.018,{c:RD,m:0.12,k:0.004,rot:[0,0,0.3]}),S.ell(0.045,0.565,0.128,0.042,0.026,0.018,{c:RD,m:0.12,k:0.004,rot:[0,0,-0.3]}),
   S.ell(0,0.565,0.137,0.017,0.019,0.016,{c:[.3,.02,.04],m:0.1,k:0.003}),
   S.ell(0,0.25,0.123,0.012,0.012,0.01,{c:GO,e:SPM,m:0.05,k:0.003}),S.ell(0,0.32,0.13,0.012,0.012,0.01,{c:GO,e:SPM,m:0.05,k:0.003}),
   // breast pocket with a red handkerchief
   S.stroke([[0.07,0.44],[0.135,0.435]],0.003,0.05,{op:'paint',c:BK,soft:0.002}),S.ell(0.1,0.455,0.12,0.03,0.02,0.05,{op:'paint',c:RD,soft:0.004}),
   // coat tails
   S.ell(-0.055,-0.08,-0.105,0.06,0.17,0.022,{...SUIT,k:0.03,rot:[0,0.12,0.08]}),S.ell(0.055,-0.08,-0.105,0.06,0.17,0.022,{...SUIT,k:0.03,rot:[0,0.12,-0.08]}),
  ],{h:0.0119,seed:11,occ:[S.ell(0,0.85,0,0.2,0.21,0.19)]});}),[0,0.02,0]);
 const arm=(s,seed)=>{const up=nd(D(g=>{W(g);sculpt(g,[S.ell(0,0,0,0.05,0.05,0.05,SUIT),S.cone([0,-0.01,0],[0,-0.31,0],0.042,0.036,{...SUIT,k:0.02})],{h:0.0106,seed});}),[s*0.2,0.56,0]);
  const fo=nd(D(g=>{W(g);sculpt(g,[S.ell(0,0,0,0.037,0.037,0.037,SUIT),S.cone([0,0,0],[0,-0.28,0],0.036,0.031,{...SUIT,k:0.01}),S.cone([0,-0.27,0],[0,-0.31,0],0.043,0.04,{...GLOV,k:0.008})],{h:0.0094,seed:seed+1});}),[0,-0.32,0]);
  const hand=nd(D(g=>{W(g);sculpt(g,[S.ell(0,-0.035,0,0.043,0.05,0.026,GLOV),S.ell(0,-0.06,0,0.04,0.025,0.022,{...GLOV,k:0.02})],{h:0.0069,seed:seed+2,ao:0.6});}),[0,-0.3,0]);
  const fingers=[];for(const dx of[-0.027,-0.009,0.009,0.027]){const f=nd(D(g=>{W(g);sculpt(g,[S.cone([0,0,0],[0,-0.1,0],0.0095,0.0085,GLOV),S.ell(0,-0.1,0,0.0095,0.0095,0.0095,{...GLOV,k:0.003}),S.cone([0,-0.1,0],[0,-0.19,0.003],0.0085,0.004,{...GLOV,k:0.003})],{h:0.0052,seed:seed+5,ao:0.4});}),[dx,-0.07,0]);fingers.push(f);hand.kids.push(f);}
  up.kids.push(fo);fo.kids.push(hand);return{up,fore:fo,hand,fingers};};
 const armL=arm(-1,21),armR=arm(1,31);
 const neckA=nd(D(g=>{g.tex('white').cyl(0,0,0,0.062,0.052,0.08,10,[.7,.69,.66]);}),[0,0.6,0]);
 const neckB=nd(D(g=>{g.tex('endo').cyl(0,0,0,0.036,0.034,0.15,8,TM,SPM).cyl(0,0.04,0,0.036,0.036,0.012,8,TM,SPM).cyl(0,0.09,0,0.036,0.036,0.012,8,TM,SPM);}),[0,0.04,0]);
 // The head is an oversized porcelain shell. The front of the chin is a separate piece (jaw) that drops like a ventriloquist dummy's.
 const HC=0.21,yCut=0.1325,CW=1.15,lip=x=>yCut+0.035+0.055*Math.min(1,(x/0.16)**2);
 const chin=pad=>S.fn((x,y,z)=>Math.max(y-yCut+pad,(Math.abs(Math.atan2(x,z))-CW)*Math.hypot(x,z)+pad),[-0.25,-0.05,-0.05,0.25,yCut+0.01,0.3]);
 const shell=o=>S.ell(0,HC,0,0.2,0.21,0.192,{c:FA,e:SPP,m:0.07,...o});
 const smile=S.fn((x,y,z)=>Math.max(yCut-0.004-y,y-lip(x),0.13-z),[-0.2,yCut-0.01,0.1,0.2,yCut+0.1,0.25],{op:'cut',k:0.006,cc:MO});
 const head=nd(D(g=>{W(g);sculpt(g,[
   shell(),
   S.ell(-0.1,HC-0.04,0.125,0.06,0.05,0.055,{c:FA,e:SPP,m:0.07,k:0.05}),S.ell(0.1,HC-0.04,0.125,0.06,0.05,0.055,{c:FA,e:SPP,m:0.07,k:0.05}),
   S.ell(0,HC+0.08,0.13,0.14,0.032,0.06,{c:FA,e:SPP,m:0.07,k:0.04}),
   S.ell(0,HC+0.005,0.188,0.02,0.032,0.022,{c:FA,e:SPP,m:0.07,k:0.025}),
   S.ell(-0.105,HC-0.045,0.165,0.045,0.026,0.04,{op:'paint',c:CK,soft:0.02}),S.ell(0.105,HC-0.045,0.165,0.045,0.026,0.04,{op:'paint',c:CK,soft:0.02}),
   // hollow eyes, the left one bigger
   S.ell(-0.078,HC+0.048,0.175,0.05,0.06,0.06,{op:'cut',k:0.012,cc:BK,ck:0.015}),S.ell(0.074,HC+0.042,0.175,0.04,0.048,0.055,{op:'cut',k:0.012,cc:BK,ck:0.015}),
   // the grin, and the gap where the chin piece sits
   smile,{...chin(-0.003),op:'cut',k:0,cc:MO},
   S.ell(0.13,HC+0.135,0.13,0.035,0.028,0.03,{op:'cut',k:0.004,cc:[.32,.29,.26],rot:[0.78,-0.5,0]}),
   S.stroke([[0.08,HC+0.205],[0.098,HC+0.15],[0.09,HC+0.11],[0.108,HC+0.07],[0.097,HC+0.02]],0.003,0.1,{op:'paint',c:CRK,soft:0.0015}),
   S.stroke([[0.098,HC+0.15],[0.14,HC+0.16],[0.165,HC+0.19]],0.0025,0.08,{op:'paint',c:CRK,soft:0.0015}),
   S.stroke([[-0.14,HC+0.12],[-0.11,HC+0.15],[-0.115,HC+0.19]],0.0025,0.08,{op:'paint',c:CRK,soft:0.0015}),
   // a battered top hat
   S.cyl(0.015,HC+0.285,-0.01,0.122,0.23,0.012,{c:SU,m:0.1,rot:[0,-0.06,-0.13]}),S.cyl(0.004,HC+0.175,-0.008,0.2,0.018,0.008,{c:SU,m:0.1,k:0.01,rot:[0,-0.06,-0.13]}),
   S.cyl(0.004,HC+0.2,-0.009,0.13,0.045,0,{op:'paint',c:RD,soft:0.004,rot:[0,-0.06,-0.13]}),
   S.ell(0.06,HC+0.36,0.08,0.06,0.04,0.05,{op:'cut',k:0.03,cc:SU}),
  ],{h:0.0085,seed:41});
  g.tex('white');for(let i=0;i<13;i++){const x=-0.15+0.3*i/12,y=lip(x)-0.011,z=0.192*Math.sqrt(Math.max(0,1-(x/0.2)**2-((y-HC)/0.21)**2))-0.004;g.push().t(x,y,z).ry(Math.atan2(x,z)).box(0,0,0,0.019,0.022,0.012,TE,0.4).pop();}
  g.tex('endo');for(let i=0;i<9;i++){const x=-0.12+0.24*i/8,z=0.192*Math.sqrt(Math.max(0,1-(x/0.2)**2-((yCut-0.012-HC)/0.21)**2))-0.03;g.push().t(x,yCut-0.012,z).ry(Math.atan2(x,z)).box(0,0,0,0.016,0.03,0.012,TM,SPM).pop();}
 }),[0,0.12,0]);
 const eyes=nd(D(g=>{g.tex('white').sph(-0.078,HC+0.046,0.15,0.011,0.011,0.008,6,4,[1,1,1],1).sph(0.074,HC+0.04,0.152,0.009,0.009,0.007,6,4,[1,1,1],1);}));eyes.tint=[1,1,1,0];
 const jaw=nd(D(g=>{W(g);sculpt(g,[shell(),{...chin(0),op:'and',k:0}],{h:0.0077,seed:51,ao:0.4});
  g.tex('white');for(let i=0;i<12;i++){const x=-0.14+0.28*i/11,y=yCut+0.009,z=0.192*Math.sqrt(Math.max(0,1-(x/0.2)**2-((y-HC)/0.21)**2))-0.006;g.push().t(x,y,z).ry(Math.atan2(x,z)).box(0,0,0,0.018,0.02,0.012,TE,0.4).pop();}}));
 head.kids.push(eyes,jaw);neckB.kids.push(head);neckA.kids.push(neckB);torso.kids.push(armL.up,armR.up,neckA);hips.kids.push(legL.th,legR.th,torso);
 return rig({root,hips,torso,neckA,neckB,head,eyes,jaw,legL,legR,armL,armR});}
