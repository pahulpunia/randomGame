/* ================= NOODLES (MODEL) ================= */
// Noodles, the snake from the old pasta-night show: a green body with a yellow belly, a battered chef's hat and a
// red neckerchief, big hooded eyes (one of them smashed down to the endoskeleton) and two fangs. He hangs head-down
// out of the ceiling vents, so the model is a chain of body segments running up from the head to the root, which
// sits at the vent. Sculpted like Ophelia (see SCULPTED PARTS).
const NOO_SEG=6,NOO_L=0.15;
function buildNoodles(){const S=SC,GR=[.26,.47,.2],GD=[.15,.29,.12],YE=[.78,.66,.24],RE=[.62,.1,.07],WH=[.8,.77,.68],MO=[.22,.05,.05],BK=[.02,.02,.02],TM=[.62,.62,.66];
 const root=nd(null);const segs=[];let parent=root;
 for(let i=0;i<NOO_SEG;i++){const r0=0.058-i*0.0016,r1=r0-0.0016,last=i===NOO_SEG-1;
  const sh=[S.cone([0,0,0],[0,-NOO_L,0],r0,r1,{c:GR,m:0.3}),
   S.box(0,-NOO_L/2,0.05,0.2,NOO_L+0.04,0.05,0,{op:'paint',c:YE,soft:0.014}),
   S.cyl(0,-0.006,0,r0+0.012,0.018,0.004,{op:'paint',c:GD,soft:0.006})];
  if(i%2===0)sh.push(S.ell(-0.045,-NOO_L*0.55,-0.02,0.02,0.03,0.02,{op:'paint',c:[.1,.08,.06],soft:0.01}));// scuffs
  if(last){sh.push(S.ring(0,-NOO_L*0.62,0,r1+0.004,0.016,{c:RE,k:0.006}),S.ell(0.02,-NOO_L*0.7,0.06,0.03,0.035,0.022,{c:RE,k:0.01}));
   for(const[dx,dy,dz]of[[0.03,-0.088,0.045],[-0.04,-0.09,0.03],[0.0,-0.1,0.07],[-0.05,-0.094,-0.03],[0.05,-0.09,-0.02]])sh.push(S.ell(dx,dy,dz,0.009,0.009,0.009,{op:'paint',c:WH,soft:0.004}));}
  const n=nd(D(g=>{g.tex('white');sculpt(g,sh,{h:0.0105,seed:60+i});}),i===0?[0,0,0]:[0,-NOO_L,0]);
  parent.kids.push(n);segs.push(n);parent=n;}
 // the head hangs from the end of the body and looks forward (+z); the neck enters at the back of the skull
 const head=nd(D(g=>{g.tex('white');sculpt(g,[
   S.ell(0,-0.05,0.07,0.082,0.055,0.088,{c:GR,m:0.25}),S.ell(0,-0.06,0.15,0.06,0.04,0.085,{c:GR,k:0.045}),
   S.ell(0,-0.045,0.015,0.06,0.045,0.05,{c:GR,k:0.03}),
   S.ell(0,-0.012,0.08,0.05,0.02,0.07,{op:'paint',c:GD,soft:0.02}),S.ell(0,-0.02,0.15,0.03,0.012,0.05,{op:'paint',c:GD,soft:0.015}),
   S.box(0,-0.124,0.13,0.22,0.07,0.24,0.004,{op:'cut',k:0.006,cc:MO}),
   // raised sockets on top of the head for the bulging eyes, with heavy brows angled down toward the snout
   S.ell(-0.046,-0.03,0.138,0.03,0.026,0.03,{c:GR,k:0.02}),S.ell(0.046,-0.03,0.138,0.03,0.026,0.03,{c:GR,k:0.02}),
   S.ell(-0.046,-0.022,0.15,0.026,0.026,0.026,{op:'cut',k:0.003,cc:[.05,.05,.05]}),S.ell(0.046,-0.022,0.15,0.026,0.026,0.026,{op:'cut',k:0.003,cc:[.05,.05,.05]}),
   S.ell(-0.048,0.004,0.152,0.034,0.009,0.03,{c:GD,k:0.006,rot:[0,0.2,-0.3]}),S.ell(0.048,0.004,0.152,0.034,0.009,0.03,{c:GD,k:0.006,rot:[0,0.2,0.3]}),
   S.ell(-0.017,-0.048,0.228,0.007,0.006,0.008,{op:'paint',c:BK,soft:0.003}),S.ell(0.017,-0.048,0.228,0.007,0.006,0.008,{op:'paint',c:BK,soft:0.003}),
   S.stroke([[0.065,-0.02],[0.078,-0.048],[0.072,-0.07],[0.084,-0.085]],0.0028,0.1,{op:'paint',c:[.06,.05,.04],soft:0.002}),
   S.stroke([[-0.02,-0.005],[-0.035,-0.025],[-0.03,-0.042]],0.0025,0.08,{op:'paint',c:[.06,.05,.04],soft:0.002}),
   // the chef's hat, perched forward on the brow, squashed and grubby
   S.cyl(0,-0.006,0.06,0.044,0.032,0.007,{c:WH,m:0.35,rot:[0,0.25,0.14]}),S.ell(0.006,0.03,0.055,0.058,0.034,0.058,{c:WH,f:0.004,m:0.4,k:0.02,rot:[0,0.2,0.18]}),
   S.ell(-0.025,0.04,0.06,0.026,0.018,0.026,{op:'paint',c:[.42,.36,.24],soft:0.02})],{h:0.0055,seed:71});
  g.tex('white');for(const s of[-1,1])g.tube([[s*0.024,-0.086,0.188],[s*0.023,-0.11,0.192],[s*0.021,-0.13,0.188]],[0.008,0.0045,0.0008],5,[.88,.86,.78],-0.4);}),[0,-NOO_L,0]);
 const jaw=nd(D(g=>{g.tex('white');sculpt(g,[S.ell(0,-0.014,0.085,0.058,0.024,0.1,{c:GR,m:0.3}),S.ell(0,-0.03,0.085,0.044,0.012,0.085,{op:'paint',c:YE,soft:0.012}),
   S.box(0,0.02,0.09,0.16,0.04,0.24,0.003,{op:'cut',k:0.004,cc:MO}),S.ell(0,0.0,0.09,0.042,0.006,0.07,{op:'paint',c:[.4,.08,.08],soft:0.01})],{h:0.0055,seed:77});}),[0,-0.088,0.05]);
 const tongue=nd(D(g=>{g.tex('white').tube([[0,0,0],[0,-0.004,0.06],[0,0,0.1]],[0.007,0.006,0.004],5,[.75,.12,.12]);
  for(const s of[-1,1])g.tube([[0,0,0.1],[s*0.013,0.002,0.128]],[0.004,0.001],4,[.75,.12,.12]);}),[0,-0.004,0.07]);
 jaw.kids.push(tongue);
 // eyes: big glowing slit-pupil eyes; the left one is smashed, with the endoskeleton's red bulb showing through
 const eyes=nd(D(g=>{g.tex('white').sph(0.046,-0.022,0.152,0.024,0.025,0.022,9,7,[.9,.88,.62],0.25).sph(0.046,-0.022,0.17,0.018,0.02,0.007,8,6,[.8,1,.25],1)
  .box(0.046,-0.022,0.178,0.005,0.028,0.004,[.01,.01,.01]);
  g.tex('endo').sph(-0.046,-0.024,0.15,0.022,0.022,0.02,7,5,[.45,.46,.5],-0.6);g.tex('white').sph(-0.046,-0.024,0.169,0.01,0.01,0.006,6,4,[1,.12,.06],1.4);}));
 eyes.tint=[1,1,1,0];head.kids.push(jaw,eyes);segs[NOO_SEG-1].kids.push(head);
 return rig({root,segs,head,jaw,tongue,eyes});}
