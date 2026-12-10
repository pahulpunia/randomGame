/* ================= BOOT SCREEN / TITLE / NIGHT INTRO ================= */
let bootT=0,bootPhase=0,introPhase=0,introNews=null,introEnd=7.5,introTick=-1,lastIntroNight=0,menuFade=1,menuShown=true;
let menuTw=0,menuNote={i:0,t:2},menuStare=0,menuStareT=25;
const menuMouse={x:0.5,y:0.5};
const BOOT=[["GRINWELL'S FAMILY PIZZERIA",""],["SECURITY SYSTEM V1.4  (C)1986",""],["",""],["MEMORY CHECK","640K OK"],["CAMERAS","9/9 ONLINE"],["DOOR SERVOS","OK"],["ANIMATRONICS","3/3 OK"],["STAFF ON SITE","1"],["MISSING PERSONS","ERR"]];
const NIGHT_SUB=['','YOUR FIRST SHIFT','THEY REMEMBER YOU',"DON'T LOOK AWAY",'THE SMELL IS WORSE','LAST NIGHT OF THE WEEK','NOBODY IS SCHEDULED','CLOSING TIME'];
const NEWS={
 1:{ad:true,date:'MONDAY, OCTOBER 12, 1992',head:'HELP WANTED',lines:["NIGHT SECURITY GUARD","GRINWELL'S FAMILY PIZZERIA","","12 AM TO 6 AM. NO EXPERIENCE","NEEDED. $120.50 A WEEK.","MUST BE ABLE TO WORK ALONE.","","GRINWELL'S IS NOT RESPONSIBLE","FOR INJURY, LOSS OR DEATH.","APPLY IN PERSON. 1 PINE ST."]},
 2:{date:'TUESDAY, OCTOBER 13, 1992',head:"PARTY CUT SHORT AT GRINWELL'S",photo:'stage',cap:'GUS, STAR OF THE SHOW.',body:"A BIRTHDAY PARTY ENDED EARLY ON SATURDAY WHEN THE GOAT MASCOT, GUS, STEPPED OFF THE STAGE IN THE MIDDLE OF A SONG. STAFF CALLED IT A MALFUNCTION. NO ONE WAS HURT."},
 3:{date:'WEDNESDAY, OCTOBER 14, 1992',head:'NIGHT GUARD MISSING',photo:'office',cap:'THE OFFICE, AS IT WAS FOUND.',body:"POLICE ARE SEARCHING FOR A SECURITY GUARD WHO NEVER FINISHED HIS SHIFT. BOTH OFFICE DOORS WERE FOUND SHUT AND THE POWER WAS AT ZERO, BUT THE CEILING VENT WAS HANGING OPEN."},
 4:{date:'THURSDAY, OCTOBER 15, 1992',head:'ODOR COMPLAINTS NEAR STAGE',photo:'oph',cap:"OPHELIA, AFTER A 'DEEP CLEAN'.",body:"NEIGHBORS REPORT A SMELL COMING FROM GRINWELL'S. THE OWNER BLAMES THE OLD COSTUMES. A HEALTH INSPECTION IS PLANNED FOR MONDAY."},
 5:{date:'FRIDAY, OCTOBER 16, 1992',head:'MR. GRIN RETIRED IN 1987',photo:'grin',cap:'MR. GRIN, 1983. HAVE YOU SEEN HIM?',body:"THE ORIGINAL MASCOT WAS PULLED FROM THE SHOW AFTER WHAT STAFF WILL ONLY CALL 'THE INCIDENT'. NOBODY KNOWS WHERE HE IS NOW."},
 6:{date:'SATURDAY, OCTOBER 17, 1992',head:"GRINWELL'S TO CLOSE FOREVER",photo:'all',cap:'THE BAND PLAYS ONE LAST SHOW.',body:"AFTER YEARS OF COMPLAINTS THE PIZZERIA WILL SHUT ITS DOORS. THE MASCOTS WILL BE SOLD FOR PARTS. NO STAFF ARE SCHEDULED FOR THE LAST NIGHT."},
 7:{date:'SUNDAY, OCTOBER 18, 1992',head:"MUSIC HEARD INSIDE EMPTY PIZZERIA",photo:'grin',cap:'THE FOUNDER, HAROLD GRINWELL. MISSING SINCE 1987.',body:"NEIGHBORS SAY A MUSIC BOX HAS BEEN PLAYING INSIDE GRINWELL'S ALL WEEKEND, THOUGH THE POWER WAS CUT ON FRIDAY. THE BUILDING COMES DOWN ON MONDAY."}};

// ---- small 2D helpers for these screens ----
function drawTextChroma(s,x,y,col,sc){sc=sc||1;drawText(s,x-1,y,pk(120,0,10),sc);drawText(s,x+1,y,pk(0,30,140),sc);drawText(s,x,y,col,sc);}
function blitImg(t,x0,y0,a){for(let y=0;y<t.h;y++){const yy=y0+y;if(yy<0||yy>=H)continue;for(let x=0;x<t.w;x++){const xx=x0+x;if(xx<0||xx>=W)continue;const i=(y*t.w+x)<<2;if(!t.d[i+3])continue;HB[yy*W+xx]=pk((t.d[i]*a)|0,(t.d[i+1]*a)|0,(t.d[i+2]*a)|0);}}}
function vhsOverlay(t,play){const by=Math.floor((t*22)%(H+30))-15;
 for(let y=by;y<by+7;y++){if(y<0||y>=H)continue;const off=Math.floor((Math.random()-.5)*6);for(let x=0;x<W;x++)if(Math.random()<0.3){const v=(110+Math.random()*120)|0;HB[y*W+((x+off+W)%W)]=pk(v,v,v);}}
 if(Math.random()<0.07){const y=Math.floor(Math.random()*H);for(let x=0;x<W;x++)if(Math.random()<0.6)HB[y*W+x]=pk(190,190,190);}
 if(play&&(t<1.5||Math.floor(t*1.4)%2===0)){drawText('PLAY',8,8,C.w,2,C.sh);for(let i=0;i<5;i++)fillR(44+i,8+i,1,10-2*i,C.w);}
 const sec=Math.floor(t)%60,tc='SP 0:00:'+(sec<10?'0':'')+sec;drawText(tc,W-textW(tc,1)-8,H-12,C.w,1,C.sh);}
function drawTitle(x,y,sc,dim){drawText("GRINWELL'S",x+sc,y+sc,C.sh,sc);drawText("GRINWELL'S",x,y,dim?C.g:C.w,sc);
 for(const[cx,len]of[[1,2.2],[13,3.4],[22,2],[30,3.1],[37,1.4]]){const L=Math.round(len*sc*(0.75+0.25*Math.sin(NOW*0.7+cx)));fillR(x+cx*sc,y+5*sc,Math.max(1,sc>>1),L,C.r);}}
function stagePositions(){GUS.x=13.6;GUS.y=2.7;GRIN.x=15.8;GRIN.y=2.3;OPH.x=17.9;OPH.y=2.7;for(const a of ANIMS){a.face=Math.PI/2;a.state='off';a.hidden=false;a.vy=STAGE_H;a.ox=a.oz=0;a.fh=0;}NOO.hidden=true;NOO.vy=0;}

// ---- boot: a security-system tape, then the title ----
function renderBoot(dt){bootT+=dt;const t=bootT;
 if(bootPhase===0){clearGL();HB.fill(0xFF000000);if(t<0.5)noiseScreen(60*(1-t/0.5),false);
  const L0=0.5,step=0.26,x0=Math.round(W/2-90),y0=Math.round(H*0.2);
  for(let i=0;i<BOOT.length;i++){const ti=t-L0-i*step;if(ti<0)break;const k=BOOT[i][0],v=BOOT[i][1];drawTextChroma(k.slice(0,Math.floor(ti*60)),x0,y0+i*9,i<2?C.w:C.g,1);
   if(v&&ti>0.12){let s='';for(let d=0,n=Math.min(22,Math.floor((ti-0.12)*90));d<n;d++)s+='.';drawText(s,x0+textW(k,1)+4,y0+i*9,C.dk);
    if(ti>0.34){let val=v,col=C.gr;if(k==='ANIMATRONICS'&&ti<0.62){val='4/3';col=C.r;}if(v==='ERR')col=Math.floor(t*3)%2?C.r:C.dk;drawTextChroma(val,x0+142,y0+i*9,col,1);}}}
  const tEnd=L0+BOOT.length*step+0.9,pr=clamp((t-L0)/(tEnd-L0-0.3),0,1),bw=124,bx=Math.round(W/2-bw/2),by=y0+BOOT.length*9+10;
  fillR(bx,by,bw,5,C.dk);fillR(bx+1,by+1,Math.round((bw-2)*pr),3,C.w);drawText(pr<1?'LOADING TAPE...':'READY',bx,by+8,C.g,1);
  vhsOverlay(t,true);
  if(t>tEnd){if(!store.gfx){gfxPickStart();hudFlush();return;}bootPhase=3;bootT=0;}
  hudFlush();return;}
 if(bootPhase===2){renderGfxPick(dt);return;}
 if(bootPhase===3){clearGL();noiseScreen(255,false);blitA(FACE.grin,W/2-H*0.4,H*0.1,H*0.8,H*0.8,0.75,0.2);if(bootT>0.12){bootPhase=1;bootT=0;}hudFlush();return;}
 // title: only the mascots' eyes show in the dark behind the logo
 P.x=15;P.y=7.8;P.a=-1.75;stagePositions();for(const a of ANIMS)a.myaw=0;updateModels(dt);updateProps(dt);for(const a of ANIMS)a.mdl.eyes.tint[3]=1.3;
 setCam(15.0,0.9,7.8,-1.75+Math.sin(NOW*0.2)*0.04,0.05,0.95);
 drawScene({amb:[0.003,0.003,0.006],fog:0.11,lg:0.16,spot:null,shadows:false});postPass({cam:0,grain:0.07,bloom:1.5,glitch:Math.random()<0.03?0.6:0,bright:Math.min(1,bootT*1.5)});
 HB.fill(0);let sc=clamp(Math.round(H/36),5,8);while(sc>4&&textW("GRINWELL'S",sc)>W-24)sc--;const tw=textW("GRINWELL'S",sc),tx=Math.round((W-tw)/2),ty=Math.round(H*0.18);
 drawTitle(tx,ty,sc,Math.random()<0.04);drawC('NIGHT SHIFT',ty+sc*5+10,C.r,sc>=7?3:2,C.sh);
 if(bootT>0.8&&Math.floor(bootT*1.6)%2===0)drawC(TOUCH?'TAP TO START':'PRESS ANY KEY',Math.round(H*0.72),C.w,1,C.sh);
 drawC('HEADPHONES RECOMMENDED',H-14,C.g,1);vhsOverlay(bootT+5,false);hudFlush();}
function bootPress(){if(STATE!=='boot')return;initAudio();
 if(bootPhase===0){if(!store.gfx){gfxPickStart();return;}bootPhase=1;bootT=0.8;return;}
 if(bootPhase===2||bootPhase===3)return;
 sfxTape();sfxBoom(0.8);STATE='menu';menuFade=0;menuShown=false;menuNote={i:0,t:2.4};buildMenu();setLoops();}

// ---- first launch: pick the picture, previewed live on the band behind the list ----
let gfxSel=0,gfxRows=[];
function gfxPickStart(){bootPhase=2;bootT=0;gfxSel=Math.max(0,GFX_ORDER.indexOf(GFXK));applyGfx(GFX_ORDER[gfxSel],true);}
function gfxPreview(i){i=(i+GFX_ORDER.length)%GFX_ORDER.length;if(i===gfxSel)return;gfxSel=i;applyGfx(GFX_ORDER[i],true);sfxServo(15,3);}
function gfxConfirm(){applyGfx(GFX_ORDER[gfxSel]);buildMenu();sfxTape();bootPhase=3;bootT=0;}
function gfxRowAt(x,y){for(let i=0;i<gfxRows.length;i++){const r=gfxRows[i];if(x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)return i;}return -1;}
function bootKey(c){if(STATE!=='boot')return;if(bootPhase!==2){bootPress();return;}initAudio();
 if(c==='ArrowUp'||c==='KeyW')gfxPreview(gfxSel-1);else if(c==='ArrowDown'||c==='KeyS')gfxPreview(gfxSel+1);
 else if(/^Digit[1-4]$/.test(c))gfxPreview(+c.slice(5)-1);else if(c==='Enter'||c==='Space'||c==='KeyE'||c==='NumpadEnter')gfxConfirm();}
// mouse: hovering previews and a click picks; touch: the first tap previews, a second tap on the same row picks
function bootPointer(e){if(STATE!=='boot')return;if(bootPhase!==2){bootPress();return;}initAudio();const p=toCanvas(e.clientX,e.clientY),i=gfxRowAt(p.x,p.y);
 if(i<0)return;if(i===gfxSel)gfxConfirm();else gfxPreview(i);}
function bootHover(e){if(STATE!=='boot'||bootPhase!==2||e.pointerType==='touch')return;const p=toCanvas(e.clientX,e.clientY),i=gfxRowAt(p.x,p.y);if(i>=0)gfxPreview(i);}
function renderGfxPick(dt){P.x=15;P.y=7.8;P.a=-1.75;stagePositions();for(const a of ANIMS)a.myaw=0;updateModels(dt);updateProps(dt);
 setCam(15.0,0.9,7.8,-1.75+Math.sin(NOW*0.22)*0.05,0.05,0.95);
 const spot={x:16,y:1.9,z:8.4,dx:0.03,dy:-0.18,dz:-0.983,col:[1.0,0.85,0.75],ci:Math.cos(0.26),co:Math.cos(0.55),rng:11};
 drawScene({amb:AMB_V,fog:0.06,spot,dust:true});postPass({cam:0,grain:0.045,bloom:1,bright:Math.min(1,bootT*2)});
 HB.fill(0);const big=H>=230?2:1,x0=Math.round(W*0.07),rh=big?24:15;let y=Math.round(H*0.12);
 drawText('PICTURE',x0,y,C.w,big+1,C.sh);y+=big?26:16;drawText('HOW SHOULD THE NIGHT LOOK?',x0,y,C.g,1,C.sh);y+=big?16:11;gfxRows=[];
 GFX_ORDER.forEach((k,i)=>{const g=GFX[k],on=i===gfxSel,yy=y+i*rh;gfxRows.push({x:x0-4,y:yy-3,w:Math.max(textW(g.desc,1),textW(g.name,big))+24,h:rh});
  if(on)drawText('>',x0-2,yy,C.r,big,C.sh);drawText((i+1)+' '+g.name,x0+(big?10:6),yy,on?C.w:C.g,big,C.sh);
  if(big||on)drawText(g.desc,x0+(big?10:6),yy+(big?12:7),on?C.w:C.dk,1,C.sh);});
 const hint=TOUCH?'TAP TO PREVIEW, TAP AGAIN TO PICK':'UP/DOWN OR HOVER TO PREVIEW, ENTER OR CLICK TO PICK';
 drawText(hint,x0,y+GFX_ORDER.length*rh+6,C.g,1,C.sh);drawText('YOU CAN CHANGE THIS LATER IN THE MENU',x0,y+GFX_ORDER.length*rh+15,C.dk,1,C.sh);
 hudFlush();}

// ---- the menu: the band on stage, watching the cursor ----
function renderMenu(dt){P.x=15;P.y=7.8;P.a=-1.75;stagePositions();menuFade=Math.min(1,menuFade+dt/1.4);
 if(!menuShown&&menuFade>0.3){menuShown=true;showOv('menu',true);}
 const mx=clamp(menuMouse.x,0,1);
 for(const a of ANIMS){const toCam=-wrapA(Math.atan2(7.8-a.y,15.0-a.x)-a.face);a.myaw=menuStare>0?toCam:clamp(toCam+(mx-0.5)*0.9,-1.1,1.1);if(menuStare>0)a.tyaw=toCam;}
 if(menuStare>0)menuStare-=dt;else{menuStareT-=dt;if(menuStareT<=0){menuStareT=rand(25,45);menuStare=1.6;for(const a of ANIMS)sfxServo(a.x,a.y);}}
 menuTw-=dt;if(menuTw<=0){menuTw=rand(2.5,6);const a=ANIMS[Math.floor(Math.random()*3)];if(a.id==='oph')a.variant=Math.floor(Math.random()*OPH_NV);else{a.twT=0.35;a.twA=(Math.random()-.5)*1.2;}sfxServo(a.x,a.y);}
 if(AC&&(!SL||!SL.done)&&Math.random()<0.04)setLoops();
 if(AC){menuNote.t-=dt;if(menuNote.t<=0){if(menuNote.i%MBOX.length===0)playS('wind',{vol:0.22,rev:0.5,vary:0.02});const nn=MBOX[menuNote.i%MBOX.length];menuNote.i++;menuNote.t=nn[1]*0.6+(menuNote.i%MBOX.length===0?3.5:0);if(nn[0])sfxBox(nn[0]-12,0.9,Math.random()<0.12?(Math.random()<0.5?-0.45:0.55):0);}}
 updateModels(dt);updateProps(dt);
 setCam(15.0,0.9,7.8,-1.75+Math.sin(NOW*0.22)*0.05,0.05,0.95);curFlash=0;
 const spot={x:16,y:1.9,z:8.4,dx:0.03,dy:-0.18,dz:-0.983,col:[0.85,0.7,0.62],ci:Math.cos(0.24),co:Math.cos(0.5),rng:11};
 drawScene({amb:AMB_V,fog:0.08,spot,dust:true});postPass({cam:0,grain:0.05,glitch:Math.random()<0.02?0.5:0,bright:menuFade,bloom:1});HB.fill(0);hudFlush();}

// ---- newspaper clippings: the photo is a flash shot of the real 3D scene ----
const PHOTO_CAMS={stage:[13.95,1.2,5.0,-1.72,0.06,0.66],office:[16.0,1.15,22.2,-1.5708,-0.12,1.0],oph:[17.55,1.35,4.85,-1.62,0.0,0.55],grin:[15.75,1.3,4.65,-1.57,0.02,0.58],all:[15.6,1.1,5.9,-1.585,0.02,1.0]};
function photoShot(kind,w,h){const sv=ANIMS.map(a=>[a.x,a.y,a.face,a.state,a.hidden,a.vy,a.variant]);stagePositions();
 const dsv=DOORS.map(d=>d.open);if(kind==='office'){for(const a of ANIMS)a.hidden=true;for(const d of DOORS)d.open=0;}updateProps(0);
 if(kind==='grin'){GUS.hidden=OPH.hidden=true;GRIN.x=15.8;GRIN.y=2.6;}
 if(kind==='oph'){OPH.variant=1;}
 const st=STATE;STATE='photo';for(let i=0;i<3;i++)updateModels(1/60);for(const a of ANIMS)poseSnap(a.mdl);updateModels(0);STATE=st;
 const c=PHOTO_CAMS[kind];setCam(c[0],c[1],c[2],c[3],c[4],c[5]);
 drawScene({amb:[0.05,0.05,0.06],fog:0.03,lg:2.0,spot:{x:c[0],y:c[1],z:c[2],dx:VIEW.fx,dy:VIEW.fy,dz:VIEW.fz,col:[2.4,2.3,2.2],ci:Math.cos(0.45),co:Math.cos(0.95),rng:14}});
 const W=RW,H=RH,px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);
 ANIMS.forEach((a,i)=>{const s=sv[i];a.x=s[0];a.y=s[1];a.face=s[2];a.state=s[3];a.hidden=s[4];a.vy=s[5];a.variant=s[6];});DOORS.forEach((d,i)=>d.open=dsv[i]);updateProps(0);
 const out=new Float32Array(w*h),sh=Math.min(H,Math.floor(W*h/w)),sw=Math.floor(sh*w/h),ox=Math.floor((W-sw)/2),oy=Math.floor((H-sh)/2);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,n=0;const sx0=ox+Math.floor(x*sw/w),sx1=ox+Math.floor((x+1)*sw/w),sy0=oy+Math.floor(y*sh/h),sy1=oy+Math.floor((y+1)*sh/h);
  for(let yy=sy0;yy<Math.max(sy1,sy0+1);yy++)for(let xx=sx0;xx<Math.max(sx1,sx0+1);xx++){const i=((H-1-yy)*W+xx)*4;s+=px[i]*0.3+px[i+1]*0.59+px[i+2]*0.11;n++;}out[y*w+x]=s/n/255;}
 return out;}
const BAYER4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function drawPhoto(t,x0,y0,w,h,kind){const L=photoShot(kind,w,h);let mx=0.001;for(const v of L)mx=Math.max(mx,v);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.pow(clamp(L[y*w+x]/mx*1.25,0,1),0.8),th=(BAYER4[(y&3)*4+(x&3)]+0.5)/16;
  const c=v>0.72+th*0.28?null:v>0.25+th*0.45?[132,122,108]:[34,30,28];if(c)px(t,x0+x,y0+y,c);}}
function makeNews(n){const d=NEWS[n],NW=196,INK=[38,32,30],GR=[104,96,86];srand(900+n);
 const headL=d.ad?[]:wrap(d.head,Math.floor((NW-16)/8)),pw=100,ph=64,bx=8+pw+6,bw=NW-bx-8;
 const body=d.ad?[]:wrap(d.body,Math.floor((bw+1)/4)),cap=d.ad?[]:wrap(d.cap,Math.floor((pw+1)/4));
 const top=28+headL.length*12+2,NH=d.ad?44+d.lines.length*7+34:Math.max(top+ph+4+cap.length*7,top+body.length*7)+10;
 const t=mk(NW,NH);fill(t,(x,y,v)=>{const b=214+v*14;return[b,b-8,b-28];});blotch(t,8,10,0.9);drips(t,3,14,0.88);
 for(let y=0;y<NH;y++)for(let x=0;x<NW;x++){const e=Math.min(x,y,NW-1-x,NH-1-y);if(e<3&&sr()<(3-e)*0.33)t.d[(y*NW+x)*4+3]=0;}
 const ctr=(s,y,c,sc)=>txt(t,s,Math.round((NW-textW(s,sc||1))/2),y,c,sc||1);
 ctr('THE HOLLOW CREEK GAZETTE',6,INK,1);rect(t,8,13,NW-16,1,INK);ctr(d.date+'  -  25 CENTS',16,GR,1);rect(t,8,23,NW-16,1,INK);
 if(d.ad){ctr('CLASSIFIEDS',28,GR,1);const bx0=20,by0=38,bw0=NW-40,bh0=d.lines.length*7+28;rect(t,bx0,by0,bw0,1,INK);rect(t,bx0,by0+bh0,bw0,1,INK);rect(t,bx0,by0,1,bh0,INK);rect(t,bx0+bw0-1,by0,1,bh0+1,INK);
  ctr(d.head,by0+5,INK,2);d.lines.forEach((l,i)=>ctr(l,by0+20+i*7,INK,1));
  const fg=FACE.grin;for(let y=0;y<16;y++)for(let x=0;x<16;x++){const i=((y*4)*fg.w+x*4)*4;if(!fg.d[i+3])continue;const v=(fg.d[i]+fg.d[i+1]+fg.d[i+2])/765;if(v<0.45)px(t,bx0+bw0-22+x,by0+bh0-20+y,INK);}}
 else{headL.forEach((l,i)=>ctr(l,28+i*12,INK,2));drawPhoto(t,8,top,pw,ph,d.photo);rect(t,7,top-1,pw+2,1,INK);rect(t,7,top+ph,pw+2,1,INK);rect(t,7,top-1,1,ph+2,INK);rect(t,8+pw,top-1,1,ph+2,INK);
  cap.forEach((l,i)=>txt(t,l,8,top+ph+4+i*7,GR,1));body.forEach((l,i)=>txt(t,l,bx,top+i*7,INK,1));}
 nz(t,8);return t;}

// ---- night intro: clipping (first time per night), then the time card ----
function beginIntro(n){STATE='intro';introT=0;introTick=-1;
 if(lastIntroNight!==n){lastIntroNight=n;introPhase=0;introNews=makeNews(n);introEnd=8;sfxPaper();}else{introPhase=1;sfxStatic(0.4,0.22);sfxBoom(0.6);}}
function introAdvance(){if(STATE!=='intro'||introPhase!==0||introT<0.35)return;introPhase=1;introT=0;introTick=-1;sfxStatic(0.45,0.25);sfxBoom(0.7);}
function trackingBand(t){const by=Math.floor((t*22)%(H+30))-15;for(let y=by;y<by+6;y++){if(y<0||y>=H)continue;const off=Math.floor((Math.random()-.5)*6);for(let x=0;x<W;x++)if(Math.random()<0.22){const v=(100+Math.random()*110)|0;HB[y*W+((x+off+W)%W)]=pk(v,v,v);}}}
function renderIntro(dt){introT+=dt;
 if(introPhase===0){clearGL();HB.fill(0xFF000000);const img=introNews,a=clamp(introT/0.6,0,1)*(introT>introEnd-0.4?clamp((introEnd-introT)/0.4,0,1):1)*(Math.random()<0.04?0.8:1);
  blitImg(img,Math.round((W-img.w)/2),Math.round((H-img.h)/2),a);
  for(let i=0;i<W*H*0.02;i++){const q=(Math.random()*W*H)|0;if(HB[q]!==0xFF000000)HB[q]=pk(20,18,16);}
  if(introT>1.5)drawC(TOUCH?'TAP TO CONTINUE':'CLICK TO CONTINUE',H-9,colA(150,146,138,0.55+0.35*Math.sin(introT*3)),1);
  if(introT>=introEnd)introAdvance();hudFlush();return;}
 const t=introT;
 if(t<0.45){clearGL();HB.fill(0xFF000000);noiseScreen(230,false);hudFlush();return;}
 // the time card over the dark office, which fades up as the shift starts
 const k=t-0.45,a=k<0.5?k/0.5:k>2.6?Math.max(0,1-(k-2.6)/0.5):1;
 updateModels(dt);updateProps(dt);setCam(P.x,P.fy+EYE,P.y,P.a+Math.sin(NOW*0.3)*0.015,P.pitch,0.95);
 drawScene({amb:AMB_V,fog:0.085,spot:null});postPass({cam:0,grain:0.1,bright:0.16+0.84*clamp((k-2.4)/0.8,0,1),bloom:1,fear:0.5,ca:0.01});
 HB.fill(0);if(a>0.02){blendR(0,Math.round(H/2-34),W,62,0,0,0,0.55*a);
  drawTextChroma('12:00 AM',Math.round((W-textW('12:00 AM',4))/2),Math.round(H/2-26),colA(230,226,214,a),4);drawC('NIGHT '+NIGHT,Math.round(H/2+2),colA(214,40,40,a),2);
  if(NIGHT_SUB[NIGHT])drawC(NIGHT_SUB[NIGHT],Math.round(H/2+20),colA(150,146,138,a*0.85),1);}
 trackingBand(k+1.3);
 if(NIGHT>=2&&k>1.25&&k<1.32)blitA(FACE[['gus','oph','grin'][NIGHT%3]],W/2-H*0.4,H*0.1,H*0.8,H*0.8,0.45,0.35);
 const sec=Math.floor(k);if(sec!==introTick&&k<3){introTick=sec;sfxTick();}
 hudFlush();if(k>3.2){STATE='play';showTouch(true);updateTouchUI();setLoops();}}
