/* ================= MASCOT MODELS ================= */
// Each mascot is a tree of jointed nodes. rig() (MODEL POSES) records rest positions so poses can be blended.
// Ophelia is sculpted here (see SCULPTED PARTS); Gus and Mr. Grin are skinned meshes (see SKINNED MASCOTS).
// em values: >0 glows, <0 is shininess (specular). Models face +z.
const SPM=-0.7,SPT=-0.4,SPP=-0.55;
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
   // darker bars across the back, like an owl's barred plumage
   ...[0.24,0.32,0.4,0.48,0.56].map((y,i)=>S.ell(0,y,-0.22,0.27-Math.abs(y-0.4)*0.3,0.02+0.005*(i%2),0.13,{op:'paint',c:[.25,.19,.13],soft:0.012,rot:[0,0,i%2?0.06:-0.05]})),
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
   // dark flecks over the back of the head
   ...Array.from({length:14},(_,i)=>{const row=Math.floor(i/5),y=0.1+row*0.075,a=-1.15+(i%5)*0.56+(row&1)*0.28,k=Math.sqrt(Math.max(0,1-((y-0.165)/0.205)**2));return S.ell(Math.sin(a)*0.31*k,y,-0.01-Math.cos(a)*0.235*k,0.032,0.011,0.032,{op:'paint',c:[.27,.2,.14],soft:0.008});}),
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
 // folded wings sit out from the body a little, darker than it and barred, so they read from behind and the side
 const WG=[.42,.33,.23],BAR=[.26,.19,.13],bars=(s,ys,rz)=>ys.map(y=>S.ell(s*0.06,y,0,0.09,0.014,0.2,{op:'paint',c:BAR,soft:0.01,rot:[0,0,rz]}));
 const wing=(s,seed)=>{
  const up=nd(D(g=>{W(g);sculpt(g,[S.ell(s*0.035,-0.13,0,0.06,0.21,0.155,{c:WG,f:FE,fn:featherFn(0,0,0.03,0.035),fk:0.2,rot:[0,-0.15,s*0.1]}),...bars(s,[-0.05,-0.14,-0.23],s*0.1)],{h:0.0124,seed});}),[s*0.29,0.6,0]);
  const F=[S.ell(s*0.035,-0.11,-0.03,0.05,0.165,0.13,{c:WG,f:FE,fn:featherFn(0,0,0.03,0.035),fk:0.2,rot:[0,-0.25,s*0.06]}),...bars(s,[-0.04,-0.12],s*0.06),S.ell(0,-0.2,-0.06,0.05,0.12,0.12,{op:'paint',c:DK,soft:0.05})];
  for(let i=0;i<5;i++)F.push(S.ell(s*0.03,-0.28-i*0.01,-0.12+i*0.04,0.01,0.135,0.022,{c:DK,f:0.002,k:0.01,rot:[0,-0.45+i*0.07,0]}));
  const fo=nd(D(g=>{W(g);sculpt(g,F,{h:0.0096,seed:seed+1});g.tex('white');for(const dz of[-0.03,0,0.03])g.push().t(0,-0.29,dz+0.02).rx(0.25).cyl(0,-0.075,0,0.002,0.011,0.075,4,DK,SPT).pop();}),[0,-0.26,0]);
  up.kids.push(fo);return{up,fo};};
 const wingL=wing(-1,41),wingR=wing(1,45);
 head.kids.push(eyes,beak);neck.kids.push(head);body.kids.push(wingL.up,wingR.up,neck);hips.kids.push(legL.th,legR.th,body);
 return rig({root,hips,body,neck,head,eyes,beak,legL,legR,wingL,wingR});}
