/* ================= AUDIO ================= */
let AC=null,MASTER=null,REV=null,NB=null,BB=null,loops=null,DIST=null;
function initAudio(){if(AC){if(AC.state==='suspended')AC.resume();return;}const Ctor=window.AudioContext||window.webkitAudioContext;if(!Ctor)return;
 try{AC=new Ctor();}catch(e){AC=null;return;}
 MASTER=AC.createGain();MASTER.gain.value=0.85;const comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=12;comp.ratio.value=5;comp.attack.value=0.003;comp.release.value=0.25;MASTER.connect(comp);comp.connect(AC.destination);
 const R=AC.sampleRate;NB=AC.createBuffer(1,R*2,R);{const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
 BB=AC.createBuffer(1,R*4,R);{const d=BB.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=(l+0.02*(Math.random()*2-1))/1.02;d[i]=l*3.5;}}
 const irL=Math.floor(R*2.8),ir=AC.createBuffer(2,irL,R);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<irL;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/irL,3);}
 REV=AC.createConvolver();REV.buffer=ir;const rg=AC.createGain();rg.gain.value=0.5;REV.connect(rg);rg.connect(MASTER);
 const Dn=512,cv=new Float32Array(Dn);for(let i=0;i<Dn;i++){const x=i*2/Dn-1;cv[i]=31*x/(1+30*Math.abs(x));}DIST=cv;
 startLoops();loadSfx();if(AC.state==='suspended')AC.resume();}
const tnow=()=>AC.currentTime;
function G(v){const g=AC.createGain();g.gain.value=v;return g;}
function O(type,f){const o=AC.createOscillator();o.type=type;o.frequency.value=f;return o;}
function F(type,f,q){const b=AC.createBiquadFilter();b.type=type;b.frequency.value=f;if(q!==undefined)b.Q.value=q;return b;}
function N(buf){const s=AC.createBufferSource();s.buffer=buf||NB;s.loop=true;return s;}
function env(g,t,a,peak,d){g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(0.0002,peak),t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d);}
const near=(x,y,m)=>Math.hypot(x-P.x,y-P.y)<m;
function dest(node,x,y,maxD,rev){if(x===undefined){node.connect(MASTER);if(rev){const s=G(rev);node.connect(s);s.connect(REV);}return;}
 const dx=x-P.x,dy=y-P.y,d=Math.hypot(dx,dy);let g=Math.pow(Math.max(0,1-d/maxD),1.6);const occ=!los(P.x,P.y,x,y);if(occ)g*=0.45;
 const gn=G(g);node.connect(gn);let last=gn;if(occ){const lp=F('lowpass',700);gn.connect(lp);last=lp;}
 if(AC.createStereoPanner){const pn=AC.createStereoPanner(),rx=-Math.sin(P.a),ry=Math.cos(P.a);pn.pan.value=d>0.05?clamp((dx*rx+dy*ry)/d,-1,1)*0.9:0;last.connect(pn);pn.connect(MASTER);}else last.connect(MASTER);
 const s=G((rev||0.3)+0.5*d/maxD);last.connect(s);s.connect(REV);}
function sfxStep(v){if(!AC)return;if(playS(inOffice(P.x,P.y)?'step_k':'step_c',{vol:0.12+0.2*v,lp:2400,rev:0.06,vary:0.08}))return;const t=tnow(),n=N(),f=F('lowpass',300+Math.random()*200,0.7),g=G(0);n.connect(f);f.connect(g);dest(g,undefined,undefined,0,0.08);env(g,t,0.006,0.2*v,0.11);n.start(t,Math.random()*1.5);n.stop(t+0.15);}
function sfxThud(x,y,v){if(!AC||!near(x,y,18))return;v=v||1;const t=tnow(),o=O('sine',75),g=G(0);o.connect(g);dest(g,x,y,18,0.3);o.frequency.setValueAtTime(75,t);o.frequency.exponentialRampToValueAtTime(32,t+0.18);env(g,t,0.005,0.7*v,0.2);o.start(t);o.stop(t+0.26);
 const n=N(),bp=F('bandpass',380+Math.random()*140,14),g2=G(0);n.connect(bp);bp.connect(g2);dest(g2,x,y,18,0.3);env(g2,t,0.002,0.5*v,0.12);n.start(t,Math.random());n.stop(t+0.16);}
function sfxClatter(x,y){if(!AC||!near(x,y,20))return;if(playS('clank_1',{x,y,max:20,vol:0.55,rate:1.25,vary:0.1,rev:0.4})){playS('servo',{x,y,max:20,vol:0.45,rate:1.35,delay:0.04});playS('squeak_1',{x,y,max:16,vol:0.35,rate:1.1,delay:0.18});return;}const t=tnow();for(let k=0;k<6;k++){const tt=t+k*0.035+Math.random()*0.03,n=N(),bp=F('bandpass',1800+Math.random()*3000,9),g=G(0);n.connect(bp);bp.connect(g);dest(g,x,y,20,0.35);env(g,tt,0.002,0.6,0.035);n.start(tt,Math.random());n.stop(tt+0.06);}
 const o=O('sawtooth',150),bp=F('bandpass',900,3),g=G(0);o.connect(bp);bp.connect(g);dest(g,x,y,20,0.3);o.frequency.setValueAtTime(140,t);o.frequency.linearRampToValueAtTime(260,t+0.18);env(g,t,0.01,0.12,0.2);o.start(t);o.stop(t+0.25);}
function sfxServo(x,y){if(!AC||!near(x,y,14))return;if(playS('servo',{x,y,max:14,vol:0.5,rate:1.1,rev:0.25}))return;const t=tnow(),o=O('sawtooth',200),bp=F('bandpass',1200,4),g=G(0);o.connect(bp);bp.connect(g);dest(g,x,y,14,0.2);o.frequency.setValueAtTime(220,t);o.frequency.linearRampToValueAtTime(330,t+0.12);o.frequency.linearRampToValueAtTime(260,t+0.22);env(g,t,0.01,0.1,0.22);o.start(t);o.stop(t+0.26);}
function sfxBleat(x,y){if(!AC||!near(x,y,24))return;playS('growl',{x,y,max:24,vol:0.7,rate:0.55,dist:2.5,rev:0.5});const t=tnow(),o=O('sawtooth',270),o2=O('square',276),lfo=O('sine',24),lg=G(28);lfo.connect(lg);lg.connect(o.frequency);lg.connect(o2.frequency);
 const bp=F('bandpass',1100,2.5),ws=AC.createWaveShaper();ws.curve=DIST;const g=G(0);o.connect(bp);o2.connect(bp);bp.connect(ws);ws.connect(g);dest(g,x,y,24,0.4);
 o.frequency.setValueAtTime(290,t);o.frequency.exponentialRampToValueAtTime(170,t+0.9);o2.frequency.setValueAtTime(296,t);o2.frequency.exponentialRampToValueAtTime(174,t+0.9);env(g,t,0.04,0.32,0.95);[o,o2,lfo].forEach(n=>{n.start(t);n.stop(t+1.05);});}
function sfxScream(){if(!AC)return;playS('jumpscare',{vol:0.85,rev:0.2,vary:0});const t=tnow(),g=G(0),ws=AC.createWaveShaper();ws.curve=DIST;const hp=F('highpass',120);ws.connect(hp);hp.connect(g);g.connect(MASTER);
 const lfo=O('square',17),lg=G(60);lfo.connect(lg);const nodes=[lfo];
 for(const f of[190,247,330,415,560]){const o=O('sawtooth',f);lg.connect(o.frequency);o.connect(ws);o.frequency.setValueAtTime(f*0.8,t);o.frequency.exponentialRampToValueAtTime(f*1.3,t+0.25);o.frequency.exponentialRampToValueAtTime(f*0.7,t+1.4);nodes.push(o);}
 const n=N(),nf=F('bandpass',2400,0.8),ng=G(0.6);n.connect(nf);nf.connect(ng);ng.connect(ws);nodes.push(n);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.8,t+0.02);g.gain.setValueAtTime(0.8,t+1.0);g.gain.exponentialRampToValueAtTime(0.0001,t+1.5);nodes.forEach(o=>{o.start(t);o.stop(t+1.55);});
 const k=O('sine',90),kg=G(0);k.connect(kg);kg.connect(MASTER);k.frequency.setValueAtTime(90,t);k.frequency.exponentialRampToValueAtTime(30,t+0.5);env(kg,t,0.005,0.9,0.6);k.start(t);k.stop(t+0.7);}
function sfxSlam(x,y){if(!AC)return;if(playS('door_slam',{x,y,max:20,vol:0.85,rate:0.8,rev:0.4})){sfxThud(x,y,1.1);return;}sfxThud(x,y,1.4);const t=tnow(),n=N(),bp=F('bandpass',220,18),g=G(0);n.connect(bp);bp.connect(g);dest(g,x,y,20,0.5);env(g,t,0.003,0.9,0.6);n.start(t,Math.random());n.stop(t+0.7);}
function sfxBang(x,y){if(!AC)return;if(playS('bang',{x,y,max:22,vol:1,rate:0.8,rev:0.5})){playS('clang',{x,y,max:22,vol:0.55,rate:0.72,rev:0.55});sfxThud(x,y,1.2);if(Math.random()<0.45)playS('wobble_1',{x,y,max:18,vol:0.32,delay:0.07,rate:0.85});return;}sfxThud(x,y,1.3);const t=tnow(),n=N(),bp=F('bandpass',160+Math.random()*80,22),g=G(0);n.connect(bp);bp.connect(g);dest(g,x,y,20,0.5);env(g,t,0.002,1.0,0.45);n.start(t,Math.random());n.stop(t+0.5);}
function sfxWhir(x,y){if(!AC)return;if(playS('door_move',{x,y,max:14,vol:0.42,rate:1.5,rev:0.2}))return;const t=tnow(),o=O('sawtooth',120),lp=F('lowpass',700,2),g=G(0);o.connect(lp);lp.connect(g);dest(g,x,y,14,0.15);o.frequency.setValueAtTime(130,t);o.frequency.linearRampToValueAtTime(80,t+0.35);env(g,t,0.02,0.18,0.35);o.start(t);o.stop(t+0.4);}
function sfxBlip(f){if(!AC)return;const t=tnow(),o=O('square',f),g=G(0);o.connect(g);dest(g);env(g,t,0.003,0.06,0.06);o.start(t);o.stop(t+0.08);}
function sfxClick(){if(!AC)return;const t=tnow(),n=N(),hp=F('highpass',2500),g=G(0);n.connect(hp);hp.connect(g);dest(g);env(g,t,0.001,0.25,0.025);n.start(t,Math.random());n.stop(t+0.04);}
function sfxType(){if(!AC)return;const t=tnow(),o=O('square',1300+Math.random()*200),g=G(0);o.connect(g);dest(g);env(g,t,0.001,0.025,0.015);o.start(t);o.stop(t+0.03);}
function sfxScreech(x,y){if(!AC)return;const t=tnow(),o=O('sawtooth',900),o2=O('sine',1400),g=G(0),ws=AC.createWaveShaper();ws.curve=DIST;o.connect(ws);o2.connect(ws);ws.connect(g);dest(g,x,y,30,0.6);
 o.frequency.setValueAtTime(700,t);o.frequency.exponentialRampToValueAtTime(2600,t+0.4);o2.frequency.setValueAtTime(1500,t);o2.frequency.exponentialRampToValueAtTime(3100,t+0.4);env(g,t,0.01,0.35,0.45);[o,o2].forEach(n=>{n.start(t);n.stop(t+0.5);});}
function sfxNote(m,x,y,maxD,vol){if(!AC||!near(x,y,maxD))return;const t=tnow(),f=440*Math.pow(2,(m-69)/12),g=G(0);for(const[mul,a]of[[1,1],[2,0.35],[3.01,0.12]]){const o=O('sine',f*mul+(Math.random()-.5)*1.5),og=G(a);o.connect(og);og.connect(g);o.start(t);o.stop(t+1.5);}dest(g,x,y,maxD,0.8);env(g,t,0.004,0.22*vol,1.35);}
function sfxHeart(v){if(!AC)return;const t=tnow();for(const[dt,a]of[[0,1],[0.17,0.6]]){const o=O('sine',54),g=G(0);o.connect(g);dest(g);env(g,t+dt,0.01,0.45*v*a,0.14);o.frequency.setValueAtTime(60,t+dt);o.frequency.exponentialRampToValueAtTime(40,t+dt+0.15);o.start(t+dt);o.stop(t+dt+0.2);}}
function sfxCreak(x,y){if(!AC||!near(x,y,20))return;if(playS('creak',{x,y,max:20,vol:0.65,rate:0.9,rev:0.6}))return;const t=tnow(),o=O('sawtooth',95),bp=F('bandpass',420,6),g=G(0),am=O('square',22),ag=G(0.5);am.connect(ag);ag.connect(g.gain);o.connect(bp);bp.connect(g);dest(g,x,y,20,0.6);
 o.frequency.setValueAtTime(100,t);o.frequency.linearRampToValueAtTime(70,t+1.2);g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.25,t+0.2);g.gain.linearRampToValueAtTime(0.0001,t+1.25);[o,am].forEach(n=>{n.start(t);n.stop(t+1.3);});}
function sfxClank(x,y){if(!AC||!near(x,y,22))return;if(playS(Math.random()<0.5?'clang':'clank_1',{x,y,max:22,vol:0.5,rate:0.8,rev:0.75}))return;const t=tnow();for(let k=0;k<3;k++){const tt=t+k*rand(0.08,0.2),n=N(),bp=F('bandpass',rand(300,900),25),g=G(0);n.connect(bp);bp.connect(g);dest(g,x,y,22,0.7);env(g,tt,0.002,0.9,rand(0.3,0.7));n.start(tt,Math.random());n.stop(tt+0.8);}}
function sfxHum(x,y){if(!AC||!near(x,y,30))return;if(!playS('ghost_hum',{x,y,max:30,vol:0.4,lp:1600,rev:0.95}))sfxWhisper();}
function sfxLaugh(x,y){if(!AC||!near(x,y,24))return;if(playS('laugh',{x,y,max:24,vol:0.5,rate:0.8,lp:2200,rev:0.95}))return;const t=tnow();for(let k=0;k<4;k++){const tt=t+k*0.21,o=O('sawtooth',300-k*12),f1=F('bandpass',850,5),f2=F('bandpass',1600,6),g=G(0);o.connect(f1);o.connect(f2);f1.connect(g);f2.connect(g);dest(g,x,y,24,0.9);env(g,tt,0.03,0.22,0.13);o.frequency.setValueAtTime(310-k*12,tt);o.frequency.linearRampToValueAtTime(270-k*12,tt+0.15);o.start(tt);o.stop(tt+0.2);}}
function sfxWhisper(){if(!AC)return;const t=tnow(),n=N(),bp=F('bandpass',2600,1.6),g=G(0);n.connect(bp);bp.connect(g);let last=g;if(AC.createStereoPanner){const pn=AC.createStereoPanner();pn.pan.value=Math.random()<0.5?-0.9:0.9;g.connect(pn);last=pn;}last.connect(MASTER);const s=G(0.5);last.connect(s);s.connect(REV);
 g.gain.setValueAtTime(0.0001,t);let tt=t;for(let k=0;k<7;k++){tt+=rand(0.06,0.18);g.gain.linearRampToValueAtTime(rand(0.04,0.12),tt);tt+=rand(0.04,0.12);g.gain.linearRampToValueAtTime(0.0001,tt);}n.start(t,Math.random());n.stop(tt+0.1);}
function sfxPowerDown(){if(!AC)return;if(playS('powerdown',{vol:0.75,rev:0.4,vary:0})){sfxClank(P.x,P.y);return;}const t=tnow(),o=O('sawtooth',220),lp=F('lowpass',1200),g=G(0);o.connect(lp);lp.connect(g);dest(g);o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(25,t+1.6);lp.frequency.exponentialRampToValueAtTime(120,t+1.6);g.gain.setValueAtTime(0.25,t);g.gain.exponentialRampToValueAtTime(0.0001,t+1.7);o.start(t);o.stop(t+1.75);sfxClank(P.x,P.y);}
function chime(){if(!AC)return;const t=tnow();for(let k=0;k<6;k++){const tt=t+0.9+k*0.85,f=k%2?392:523.25,g=G(0);for(const[m,a]of[[1,1],[2.76,0.4],[5.4,0.2],[8.9,0.08]]){const o=O('sine',f*m),og=G(a);o.connect(og);og.connect(g);o.start(tt);o.stop(tt+2.6);}dest(g,undefined,undefined,0,0.5);env(g,tt,0.004,0.22,2.4);}
 const tc=t+0.9+6*0.85;for(const f of[261.6,329.6,392,523.3]){const o=O('triangle',f),g=G(0);o.connect(g);dest(g,undefined,undefined,0,0.4);env(g,tc,0.05,0.07,2.5);o.start(tc);o.stop(tc+2.7);}}
function startLoops(){const d1=O('sawtooth',48.5),d2=O('sawtooth',49.2),dlp=F('lowpass',150,1),dg=G(0.04);d1.connect(dlp);d2.connect(dlp);dlp.connect(dg);dg.connect(MASTER);d1.start();d2.start();
 const lfo=O('sine',0.07),lfg=G(60);lfo.connect(lfg);lfg.connect(dlp.frequency);lfo.start();
 const an=N(BB),abp=F('bandpass',280,0.5),ag=G(0.05);an.connect(abp);abp.connect(ag);ag.connect(MASTER);an.start();
 const fn=N(),fbp=F('bandpass',380,1.1),fam=G(0.6),flfo=O('sine',9),flg=G(0.12),fg=G(0);flfo.connect(flg);flg.connect(fam.gain);fn.connect(fbp);fbp.connect(fam);fam.connect(fg);fg.connect(MASTER);fn.start();flfo.start();
 const sn=N(),shp=F('highpass',1200),sg=G(0);sn.connect(shp);shp.connect(sg);sg.connect(MASTER);sn.start();
 const g1=O('sawtooth',44),g2=O('sawtooth',88.5),glp=F('lowpass',500,2),gg=G(0);g1.connect(glp);g2.connect(glp);glp.connect(gg);gg.connect(MASTER);g1.start();g2.start();
 loops={drone:dg,fan:fg,stat:sg,gen:gg,air:ag};}
function setL(n,v,tc){if(!loops)return;loops[n].gain.setTargetAtTime(v,tnow(),tc||0.08);}
function setLoops(){if(!loops)return;const pl=STATE==='play';setL('fan',0);setL('stat',0);setL('gen',0);setL('drone',pl?0.05:0.035);setL('air',pl?0.06:0.04);
 ensureSampleLoops();const menu=STATE==='menu'||STATE==='boot';
 if(SL){setG(SL.amb_rain,menu?0.2:pl?0.12:0.1);setG(SL.amb_horror,menu?0.22:0,1.2);setG(SL.amb_drone,pl?0.14:menu?0.09:0.07);setG(SL.amb_vent,pl?0.05:0);if(!pl){for(const k of['static','gen','motor','buzz','tick','soda','exitb'])setG(SL[k],0,0.1);}}}
function updateLoops(){if(!loops)return;ensureSampleLoops();const od=Math.hypot(P.x-16.7,P.y-19.3);setL('fan',(!PO&&power>0&&fanOn)?0.032*Math.max(0,1-od/7):0,0.25);
 const hs=SL&&SL.static,hg=SL&&SL.gen;setL('stat',P.cams&&!hs?0.03+Math.min(1,camStatic)*0.25:0,0.05);if(hs)setG(SL.static,P.cams?0.05+Math.min(1,camStatic)*0.35:0,0.05);
 setL('gen',FUEL.run>0&&!hg?0.1:0,0.3);if(hg)setG(SL.gen,FUEL.run>0?0.25:0,0.4);
 if(SL){const gm=GUS.state!=='off'&&!GUS.hidden&&!PO?(GUS.moving?(GUS.state==='hunt'||GUS.state==='charge'?0.5:0.32):0.07):0;spatialL(SL.motor,GUS.x,GUS.y,gm,13);
  if(SL.motor)SL.motor.s.playbackRate.setTargetAtTime(GUS.moving?(GUS.state==='charge'?1.25:GUS.state==='hunt'?1.12:0.92):0.7,tnow(),0.2);
  const BL=LIGHTS[5];spatialL(SL.buzz,BL.x,BL.z,0.22*BL.cur,8);spatialL(SL.tick,16.0,19.05,PO?0:0.1,4.5);
  const on=!PO&&power>0,ex=DRESS.exits[1];spatialL(SL.soda,15.7,13.78,on?0.08:0,5.5);spatialL(SL.exitb,20.0,13.96,on&&ex?(ex.tint[3]<ex.pem*0.5?0.16:0.012):0,6);setG(SL.amb_vent,(!PO&&power>0)?0.05:0.01,0.5);}}
// ---- scares and atmosphere ----
let lastSting=-99;
function sfxStinger(v){if(!AC||NOW-lastSting<7)return;lastSting=NOW;v=v||1;if(playS('sting',{vol:0.95*v,rev:0.3,vary:0.04}))v*=0.6;const t=tnow(),g=G(0),ws=AC.createWaveShaper();ws.curve=DIST;const lp=F('lowpass',2800);ws.connect(lp);lp.connect(g);g.connect(MASTER);const rs=G(0.6);g.connect(rs);rs.connect(REV);
 for(const f of[98,103.8,146.8,155.6,207.7,220]){const o=O('sawtooth',f),og=G(0.16);o.connect(og);og.connect(ws);o.frequency.setValueAtTime(f*1.03,t);o.frequency.exponentialRampToValueAtTime(f*0.96,t+1.8);o.start(t);o.stop(t+2);}
 const n=N(),bp=F('bandpass',1100,0.6),ng=G(0);n.connect(bp);bp.connect(ng);ng.connect(ws);env(ng,t,0.006,0.6,0.5);n.start(t,Math.random());n.stop(t+0.6);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.34*v,t+0.012);g.gain.exponentialRampToValueAtTime(0.05*v,t+0.6);g.gain.exponentialRampToValueAtTime(0.0001,t+1.9);
 const k=O('sine',72),kg=G(0);k.connect(kg);kg.connect(MASTER);k.frequency.setValueAtTime(76,t);k.frequency.exponentialRampToValueAtTime(28,t+0.9);env(kg,t,0.004,0.85*v,1.0);k.start(t);k.stop(t+1.1);}
function sfxGrowl(x,y){if(!AC||!near(x,y,16))return;if(playS('voice',{x,y,max:16,vol:0.55,rate:0.8,lp:2600,dist:1.6,rev:0.4})){playS('growl',{x,y,max:16,vol:0.4,rate:0.48,dist:2,rev:0.5});return;}const t=tnow(),o=O('sawtooth',64),o2=O('square',66),am=O('sine',13),ag=G(0.5),amg=G(0.5),bp=F('bandpass',380,2.2),ws=AC.createWaveShaper();ws.curve=DIST;const g=G(0);
 am.connect(ag);ag.connect(amg.gain);o.connect(bp);o2.connect(bp);bp.connect(ws);ws.connect(amg);amg.connect(g);dest(g,x,y,16,0.4);
 o.frequency.setValueAtTime(64,t);o.frequency.linearRampToValueAtTime(46,t+1.6);o2.frequency.setValueAtTime(66,t);o2.frequency.linearRampToValueAtTime(48,t+1.6);
 g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.32,t+0.35);g.gain.linearRampToValueAtTime(0.0001,t+1.7);[o,o2,am].forEach(n=>{n.start(t);n.stop(t+1.8);});}
function sfxBreath(v,per){if(!AC)return;const t=tnow(),n=N(),bp=F('bandpass',1300,0.9),g=G(0);n.connect(bp);bp.connect(g);g.connect(MASTER);const a=per*0.38,b=per*0.42;
 g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+a*0.7);g.gain.linearRampToValueAtTime(0.0001,t+a);
 bp.frequency.setValueAtTime(1300,t);bp.frequency.setValueAtTime(720,t+a+0.04);g.gain.setValueAtTime(0.0001,t+a+0.05);g.gain.linearRampToValueAtTime(v*1.15,t+a+0.12);g.gain.linearRampToValueAtTime(0.0001,t+a+b);
 n.start(t,Math.random());n.stop(t+a+b+0.05);}
function sfxStepAt(x,y,v,delay){if(!AC||!near(x,y,14))return;const t=tnow()+(delay||0),n=N(),f=F('lowpass',300+Math.random()*200,0.7),g=G(0);n.connect(f);f.connect(g);dest(g,x,y,14,0.35);env(g,t,0.006,0.24*v,0.12);n.start(t,Math.random()*1.5);n.stop(t+0.16);}
function sfxTick(){if(!AC)return;const t=tnow(),n=N(),bp=F('bandpass',3200,8),g=G(0);n.connect(bp);bp.connect(g);dest(g,undefined,undefined,0,0.3);env(g,t,0.001,0.35,0.03);n.start(t,Math.random());n.stop(t+0.05);}
function sfxBoom(v){if(!AC)return;v=v||1;const t=tnow(),o=O('sine',55),g=G(0);o.connect(g);dest(g,undefined,undefined,0,0.6);o.frequency.setValueAtTime(60,t);o.frequency.exponentialRampToValueAtTime(24,t+1.4);env(g,t,0.004,0.9*v,1.5);o.start(t);o.stop(t+1.6);
 const n=N(BB),lp=F('lowpass',240),g2=G(0);n.connect(lp);lp.connect(g2);dest(g2,undefined,undefined,0,0.8);env(g2,t,0.01,0.7*v,1.4);n.start(t,Math.random());n.stop(t+1.5);}
function sfxPaper(){if(!AC)return;const t=tnow();for(let k=0;k<5;k++){const tt=t+k*rand(0.03,0.07),n=N(),bp=F('bandpass',rand(2000,5000),1.2),g=G(0);n.connect(bp);bp.connect(g);dest(g,undefined,undefined,0,0.1);env(g,tt,0.004,rand(0.05,0.12),rand(0.04,0.1));n.start(tt,Math.random());n.stop(tt+0.15);}}
function sfxTape(){if(!AC)return;playS('tape',{vol:0.75,vary:0,rev:0.1});const t=tnow(),n=N(),lp=F('lowpass',900),g=G(0);n.connect(lp);lp.connect(g);dest(g,undefined,undefined,0,0.2);env(g,t,0.002,0.6,0.12);n.start(t,Math.random());n.stop(t+0.15);
 const o=O('sawtooth',40),l2=F('lowpass',300),g2=G(0);o.connect(l2);l2.connect(g2);dest(g2);o.frequency.setValueAtTime(30,t+0.1);o.frequency.linearRampToValueAtTime(70,t+0.9);g2.gain.setValueAtTime(0.0001,t+0.1);g2.gain.linearRampToValueAtTime(0.08,t+0.5);g2.gain.linearRampToValueAtTime(0.0001,t+1.2);o.start(t+0.1);o.stop(t+1.25);}
function sfxStatic(d,v){if(!AC)return;d=d||0.4;{const s=playS('static',{vol:(v||0.22)*1.8,vary:0,rev:0});if(s&&s.stop){s.stop(tnow()+d);return;}}const t=tnow(),n=N(),hp=F('highpass',900),g=G(0);n.connect(hp);hp.connect(g);dest(g);g.gain.setValueAtTime(v||0.22,t);g.gain.setValueAtTime(0.0001,t+d);n.start(t,Math.random());n.stop(t+d+0.02);}
// Music-box note for the menu: no position, lots of reverb, sometimes slightly out of tune.
function sfxBox(m,vol,det){if(!AC)return;const t=tnow(),f=440*Math.pow(2,(m-69+(det||0))/12),g=G(0);for(const[mul,a]of[[1,1],[2.01,0.3],[3.02,0.1],[4.2,0.05]]){const o=O('sine',f*mul),og=G(a);o.connect(og);og.connect(g);o.start(t);o.stop(t+2.4);}
 g.connect(MASTER);const s=G(0.9);g.connect(s);s.connect(REV);env(g,t,0.003,0.12*vol,2.2);}
function sfxJam(x,y){if(!AC)return;sfxClank(x,y);const t=tnow(),o=O('sawtooth',90),bp=F('bandpass',600,3),g=G(0);o.connect(bp);bp.connect(g);dest(g,x,y,16,0.3);o.frequency.setValueAtTime(110,t);o.frequency.linearRampToValueAtTime(70,t+0.4);env(g,t,0.02,0.25,0.45);o.start(t);o.stop(t+0.5);}
// ---- recorded sounds (CC0 recordings, see CREDITS in README.md) ----
// Decoded once after the first click. Every sound below falls back to the synthesized version if its
// recording isn't available, so the game still works with no assets at all.
const SFXB={};let sfxLoading=false,SL=null;
function loadSfx(){if(sfxLoading||!AC)return;sfxLoading=true;
 for(const k in SFX_DATA){try{const bin=atob(SFX_DATA[k]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const r=AC.decodeAudioData(u.buffer,b=>{SFXB[k]=b;},()=>{});if(r&&r.catch)r.catch(()=>{});}catch(e){}}}
// 'bang' picks one of bang_1, bang_2, ... at random.
function sbuf(name){const b=SFXB[name];if(b)return b;const g=[];for(let i=1;i<9;i++){const v=SFXB[name+'_'+i]||SFXB[name+i];if(v)g.push(v);}return g.length?g[(Math.random()*g.length)|0]:null;}
// o: x,y (world position, omit for UI sounds), max (hearing distance), vol, rate, vary (random pitch), lp/hp (filters), dist (drive), rev (reverb send), delay.
function playS(name,o){if(!AC)return null;const b=sbuf(name);if(!b)return null;o=o||{};if(o.x!==undefined&&!near(o.x,o.y,o.max||20))return true;
 const s=AC.createBufferSource();s.buffer=b;s.playbackRate.value=(o.rate||1)*(1+(o.vary===undefined?0.05:o.vary)*(Math.random()*2-1));
 const g=G(o.vol==null?1:o.vol);s.connect(g);let out=g;
 if(o.lp){const f=F('lowpass',o.lp,0.7);out.connect(f);out=f;}if(o.hp){const f=F('highpass',o.hp,0.7);out.connect(f);out=f;}
 if(o.dist){const ws=AC.createWaveShaper();ws.curve=DIST;const pre=G(o.dist),post=G(0.45);out.connect(pre);pre.connect(ws);ws.connect(post);out=post;}
 dest(out,o.x,o.y,o.max||20,o.rev===undefined?0.3:o.rev);s.start(tnow()+(o.delay||0));return s;}
// ---- voice lines: the phone calls and the tapes (assets/voice, listed by tools/voice-lines.js) ----
// A recording is found by a hash of its subtitle, so a line that's been edited since just shows its subtitle silently
// until it's recorded again. Only what a night needs is decoded: its calls when it starts, a tape when it's picked up.
function vid(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h.toString(36);}
const VOXB={},VOXP={},VOXF={};let VOX=null;
function voicePrep(texts,fresh){if(!AC)return;const want=new Set();for(const t of texts){const id=vid(t);if(VOICE_DATA[id]&&!VOXF[id])want.add(id);}
 if(fresh)for(const id in VOXB)if(!want.has(id))delete VOXB[id];
 for(const id of want){if(VOXB[id]||VOXP[id])continue;VOXP[id]=performance.now();const fail=()=>{delete VOXP[id];VOXF[id]=1;};
  try{const bin=atob(VOICE_DATA[id]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   const r=AC.decodeAudioData(u.buffer,b=>{VOXB[id]=b;delete VOXP[id];},fail);if(r&&r.catch)r.catch(fail);}catch(e){fail();}}}
// true while a line's recording is still being decoded (it waits up to 1.5 s, then goes ahead without it)
function voiceWait(text){if(!AC)return false;const id=vid(text);if(!VOICE_DATA[id]||VOXB[id]||VOXF[id])return false;if(!VOXP[id])voicePrep([text]);
 return VOXP[id]!==undefined&&performance.now()-VOXP[id]<1500;}
// Starts a line's recording and returns its length (0 if it has none). Calls come out of the office phone, so they're
// muffled once you walk out of the office (voiceTick); tapes play in your hand.
function voicePlay(m){voiceStop();if(!AC)return 0;const b=VOXB[vid(m.text)];if(!b)return 0;
 const s=AC.createBufferSource(),g=G(0.95),lp=F('lowpass',18000,0.7);s.buffer=b;s.connect(lp);lp.connect(g);dest(g,undefined,undefined,0,m.style==='tape'?0.04:0.1);
 VOX={s,g,lp,call:m.style!=='tape'};s.onended=()=>{if(VOX&&VOX.s===s)VOX=null;};s.start(tnow());voiceTick(true);return b.duration;}
function voiceStop(){if(VOX){try{VOX.s.stop();}catch(e){}VOX=null;}}
// a recording played out in the building (Gus's voice box), not as a call
function voiceAt(text,x,y,maxD,vol){if(!AC||!near(x,y,maxD))return;const b=VOXB[vid(text)];if(!b)return;const s=AC.createBufferSource(),g=G(vol);s.buffer=b;s.connect(g);dest(g,x,y,maxD,0.45);s.start(tnow());}
function sfxGusBox(i,x,y){voiceAt(GUSBOX[i%GUSBOX.length],x,y,16,1);}
function voiceTick(now){if(!VOX||!VOX.call)return;const away=!inOffice(P.x,P.y),t=tnow(),k=now?0.001:0.25;
 VOX.lp.frequency.setTargetAtTime(away?900:18000,t,k);VOX.g.gain.setTargetAtTime(away?0.45:0.95,t,k);}
function mkLoop(name,spatial){const b=SFXB[name];if(!b)return null;const s=AC.createBufferSource();s.buffer=b;s.loop=true;const m=SFX_META[name];if(m&&m.loop){s.loopStart=m.loop[0];s.loopEnd=m.loop[1];}
 const g=G(0),lp=F('lowpass',18000,0.7);s.connect(g);g.connect(lp);let pn=null;if(spatial&&AC.createStereoPanner){pn=AC.createStereoPanner();lp.connect(pn);pn.connect(MASTER);}else lp.connect(MASTER);
 const rs=G(0);lp.connect(rs);rs.connect(REV);s.start(tnow(),m&&m.loop?m.loop[0]:0);return{s,g,lp,pn,rs};}
function ensureSampleLoops(){if(!AC||(SL&&SL.done))return;SL=SL||{};let all=true;
 // [key, spatial, sample (defaults to the key), playback rate]: the soda fountain's hum is the tube buzz slowed down,
 // and the dying EXIT sign over the east hall buzzes when it flickers
 for(const[k,sp,smp,rate]of[['amb_rain',0],['amb_vent',0],['amb_drone',0],['amb_horror',0],['static',0],['gen',0],['motor',1],['buzz',1],['tick',1],['soda',1,'buzz',0.47],['exitb',1,'buzz',1.12]]){if(SL[k])continue;SL[k]=mkLoop(smp||k,sp);if(!SL[k]){all=false;continue;}if(rate)SL[k].s.playbackRate.value=rate;
  if(k==='amb_rain')SL[k].lp.frequency.value=1000;else if(k==='amb_vent')SL[k].lp.frequency.value=2200;}
 SL.done=all;}
function setG(L,v,tc){if(L)L.g.gain.setTargetAtTime(v,tnow(),tc||0.4);}
function spatialL(L,x,y,vol,maxD){if(!L)return;const dx=x-P.x,dy=y-P.y,d=Math.hypot(dx,dy);let g=vol*Math.pow(Math.max(0,1-d/maxD),1.6);const occ=g>0&&!los(P.x,P.y,x,y);if(occ)g*=0.45;const t=tnow();
 L.g.gain.setTargetAtTime(g,t,0.08);L.lp.frequency.setTargetAtTime(occ?700:16000,t,0.1);L.rs.gain.setTargetAtTime(g*0.35,t,0.1);
 if(L.pn){const rx=-Math.sin(P.a),ry=Math.cos(P.a);L.pn.pan.setTargetAtTime(d>0.05?clamp((dx*rx+dy*ry)/d,-1,1)*0.85:0,t,0.05);}}
// Gus's feet: a metal step, a heavy metal thud and a low synth thump, with the odd servo whir.
// Gus's feet: a deep, muffled metal stomp (pitched-down impact + low synth thump) with only a little clank on top
function sfxGusStep(x,y,v){if(!AC||!near(x,y,22))return;const ok=playS('gthud',{x,y,max:22,vol:0.95*v,rate:0.5,vary:0.05,lp:900,rev:0.35});
 playS('gstep',{x,y,max:22,vol:0.28*v,rate:0.5,vary:0.05,lp:600,rev:0.3});sfxThud(x,y,ok?0.9*v:1.2*v);if(ok&&Math.random()<0.18)playS('servo',{x,y,max:16,vol:0.2*v,rate:0.8,delay:0.08});}
function sfxThunder(){if(playS('thunder',{vol:0.55,lp:900,rev:0.15,vary:0.06}))return;sfxBoom(0.5);}
function sfxPhone(){if(playS('phone',{x:PHONE.x,y:PHONE.y,max:12,vol:0.6,rev:0.35,vary:0}))return;for(let k=0;k<2;k++){setTimeout(()=>{if(STATE==='play')sfxBlip(880);},k*900);}}
// ---- night event sounds ----
// the arcade's attract tune, a little square-wave jingle played three times
function sfxArcadeTune(x,y){if(!AC)return;const N=[72,76,79,84,79,76,72,67,69,72,76,72,0,79,78,79];const t0=tnow()+0.05;
 for(let r=0;r<3;r++)N.forEach((m,i)=>{if(!m)return;const t=t0+r*2.6+i*0.15,f=440*Math.pow(2,(m-69)/12),o=O('square',f),g=G(0);o.connect(g);dest(g,x,y,26,0.5);env(g,t,0.004,0.09,0.13);o.start(t);o.stop(t+0.16);});}
// a heavy breaker clunk with a fading electrical buzz
function sfxBreaker(x,y,v){if(!AC)return;v=v||1;if(!playS('clunk',{x,y,max:26,vol:0.6*v,rate:0.7,rev:0.5}))sfxThud(x,y,0.6*v);const t=tnow(),o=O('sawtooth',60),f=F('lowpass',300,1),g=G(0);o.connect(f);f.connect(g);dest(g,x,y,20,0.3);env(g,t,0.01,0.05*v,0.6);o.start(t);o.stop(t+0.7);}
// a bulb blowing: a sharp pop and a little tinkle of glass
function sfxPop(x,y){if(!AC)return;const t=tnow(),s=N(),f=F('highpass',2500,0.7),g=G(0);s.connect(f);f.connect(g);dest(g,x,y,14,0.4);env(g,t,0.002,0.5,0.12);s.start(t);s.stop(t+0.2);
 for(let i=0;i<5;i++){const tt=t+0.08+Math.random()*0.35,o=O('sine',3000+Math.random()*3000),gg=G(0);o.connect(gg);dest(gg,x,y,10,0.3);env(gg,tt,0.002,0.04,0.08);o.start(tt);o.stop(tt+0.1);}}
// the phone line being cut: a crunch of static, then dead air
function sfxPhoneCut(){if(!AC)return;sfxStatic(0.45,0.38);playS('clank',{x:PHONE.x,y:PHONE.y,max:12,vol:0.4,rate:1.3,rev:0.2});}
// night 6: Harold ringing the office, loud enough to carry down the halls
function sfxRing(x,y){if(playS('phone',{x,y,max:24,vol:0.85,rev:0.45,vary:0}))return;for(let k=0;k<2;k++)setTimeout(()=>{if(STATE==='play')sfxBlip(880);},k*900);}
// ---- Ophelia: hoots, wing beats and pecking ----
// an owl's hoot: a soft, breathy tone that dips at the end. n hoots; far ones are duller and wetter.
function sfxHoot(x,y,n){if(!AC||!near(x,y,34))return;const t0=tnow()+0.02,far=Math.hypot(x-P.x,y-P.y)>12;
 for(let k=0;k<(n||2);k++){const t=t0+k*0.62,f=k===(n||2)-1?330:372,o=O('sine',f),o2=O('triangle',f*2.01),bp=F('bandpass',f*1.4,2.2),lp=F('lowpass',far?700:1500),g=G(0),g2=G(0.18);
  o.connect(g);o2.connect(g2);g2.connect(g);g.connect(bp);bp.connect(lp);dest(lp,x,y,34,far?0.9:0.55);
  o.frequency.setValueAtTime(f*0.94,t);o.frequency.linearRampToValueAtTime(f,t+0.06);o.frequency.exponentialRampToValueAtTime(f*0.82,t+0.42);o2.frequency.setValueAtTime(f*1.88,t);o2.frequency.exponentialRampToValueAtTime(f*1.64,t+0.42);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.5,t+0.07);g.gain.setValueAtTime(0.5,t+0.22);g.gain.exponentialRampToValueAtTime(0.0001,t+0.48);
  const n2=N(),hp=F('bandpass',1800,0.8),ng=G(0);n2.connect(hp);hp.connect(ng);dest(ng,x,y,34,0.5);env(ng,t,0.03,0.05,0.3);n2.start(t,Math.random());n2.stop(t+0.4);
  o.start(t);o2.start(t);o.stop(t+0.52);o2.stop(t+0.52);}}
// one beat of big wings: a soft whump of air
function sfxFlap(x,y,v){if(!AC||!near(x,y,18))return;v=v||1;const t=tnow(),n=N(),bp=F('bandpass',rand(420,700),0.9),lp=F('lowpass',1600),g=G(0);n.connect(bp);bp.connect(lp);lp.connect(g);dest(g,x,y,18,0.25);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.55*v,t+0.035);g.gain.exponentialRampToValueAtTime(0.12*v,t+0.09);g.gain.exponentialRampToValueAtTime(0.0001,t+0.2);n.start(t,Math.random());n.stop(t+0.22);}
// a beak striking a metal door
function sfxPeck(x,y){if(!AC||!near(x,y,20))return;const t=tnow();if(!playS('clank_1',{x,y,max:20,vol:0.28,rate:2.1,vary:0.12,rev:0.3})){}
 const o=O('sine',rand(1500,1900)),g=G(0);o.connect(g);dest(g,x,y,20,0.35);env(g,t,0.001,0.32,0.07);o.start(t);o.stop(t+0.1);
 const n=N(),hp=F('highpass',2600),ng=G(0);n.connect(hp);hp.connect(ng);dest(ng,x,y,20,0.3);env(ng,t,0.001,0.45,0.02);n.start(t,Math.random());n.stop(t+0.04);}
// ---- Noodles: hissing, sliding through the ducts, the vent rattling ----
function sfxHiss(x,y,v){if(!AC||!near(x,y,16))return;v=v||1;const t=tnow(),n=N(),hp=F('highpass',2800),bp=F('bandpass',5200,0.7),g=G(0);n.connect(hp);hp.connect(bp);bp.connect(g);dest(g,x,y,16,0.4);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.42*v,t+0.12);g.gain.setValueAtTime(0.42*v,t+0.55);g.gain.exponentialRampToValueAtTime(0.0001,t+1.0);n.start(t,Math.random());n.stop(t+1.05);}
// something long sliding over sheet metal above the ceiling (muffled)
function sfxSlither(x,y){if(!AC||!near(x,y,15))return;const t=tnow(),n=N(),bp=F('bandpass',rand(650,900),1.1),lp=F('lowpass',1300),g=G(0),am=O('sine',rand(5,8)),ag=G(0.5);
 n.connect(bp);bp.connect(lp);lp.connect(g);am.connect(ag);ag.connect(g.gain);dest(g,x,y,15,0.45);
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.55,t+0.18);g.gain.exponentialRampToValueAtTime(0.0001,t+0.75);n.start(t,Math.random());n.stop(t+0.8);am.start(t);am.stop(t+0.8);
 if(Math.random()<0.35)playS('creak',{x,y,max:15,vol:0.18,rate:1.6,lp:1200,rev:0.4});}
// a loose grate shaking in its frame
function sfxRattle(x,y,v){if(!AC||!near(x,y,18))return;v=v||1;const t=tnow();playS('clank_1',{x,y,max:18,vol:0.4*v,rate:rand(1.6,2.0),vary:0.1,rev:0.3});
 for(let k=0;k<3;k++){const tt=t+k*rand(0.03,0.06),n=N(),bp=F('bandpass',rand(1800,2800),5),g=G(0);n.connect(bp);bp.connect(g);dest(g,x,y,18,0.3);env(g,tt,0.001,0.5*v,0.05);n.start(tt,Math.random());n.stop(tt+0.08);}}
// gas glugging out of a can into the generator's tank
function sfxGlug(x,y){if(!AC||!near(x,y,12))return;const t=tnow();for(let k=0;k<2;k++){const tt=t+k*rand(0.12,0.2),f=rand(170,260),o=O('sine',f),bp=F('bandpass',f*2.2,3),g=G(0);o.connect(bp);bp.connect(g);dest(g,x,y,12,0.25);
 o.frequency.setValueAtTime(f*1.25,tt);o.frequency.exponentialRampToValueAtTime(f*0.75,tt+0.09);env(g,tt,0.006,0.35,0.1);o.start(tt);o.stop(tt+0.14);}
 const n=N(),lp=F('lowpass',900),ng=G(0);n.connect(lp);lp.connect(ng);dest(ng,x,y,12,0.2);env(ng,t,0.02,0.06,0.3);n.start(t,Math.random());n.stop(t+0.35);}
