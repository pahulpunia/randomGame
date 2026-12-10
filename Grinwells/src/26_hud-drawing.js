/* ================= HUD DRAWING ================= */
// There is no permanent HUD: time and power are on the office wall (DESK INSTRUMENTS) and on your wristwatch.
// Prompts only appear when something can be used.
const UI_W='#e6e2d6',UI_G='#969288',UI_R='#d62828',UI_Y='#e2c43c',UI_GR='#5ad264';
const NIGHT_DATE=['','OCT 12 1992','OCT 13 1992','OCT 14 1992','OCT 15 1992','OCT 16 1992','OCT 17 1992','OCT 18 1992'];
function hourStr(){const h=Math.floor(gameT/HOUR);return h===0?'12':String(h);}
function clockStr(){const tot=gameT/HOUR*3600,h=Math.floor(tot/3600),m=Math.floor(tot/60)%60,s=Math.floor(tot)%60,hh=h===0?12:h,p=v=>(v<10?'0':'')+v;return p(hh)+':'+p(m)+':'+p(s)+' AM';}
// power use lights: always-on systems, each shut door, and the cameras if anyone is watching them.
// The flashlight has its own batteries. In multiplayer every screen shows the host's number.
function usage(){if(NET.live&&!NET.host&&NET.snap&&NET.snap.u)return NET.snap.u;return 1+DOORS.filter(d=>d.target===0).length+(netAgg().cams?1:0)+(acFan()?1:0);}
// Wristwatch: hold Q (or TIME on touch) to raise it; it also comes up by itself while you crank the generator.
let watchK=0,watchUsed=false,watchHintT=0,leftOffice=false;
function drawWatch(dt){const want=STATE==='play'&&!P.cams&&(keys.KeyQ||tWatch||P.crankHold);if(want&&!P.crankHold)watchUsed=true;watchK+=((want?1:0)-watchK)*Math.min(1,dt*9);if(watchK<0.01)return;
 // The left forearm comes in across the bottom of the screen with an ordinary wrist-sized watch: just the hour and the
 // power left. The minutes and the usage bars are on the office wall clock and power panel.
 const UW=ucv.width,UH=ucv.height,e=watchK*watchK*(3-2*watchK),s=Math.max(3,Math.round(Math.min(UH/165,UW/235))),cx=Math.round(Math.max(UW*0.3,46*s)),cy=Math.round(UH-(40*s)*e+16*s);
 uctx.save();uctx.translate(cx,cy);uctx.rotate(-0.07);
 // sleeve and cuff, out to the left edge
 uctx.fillStyle='#1b2130';uctx.fillRect(-UW,-17*s,UW-40*s,34*s);uctx.fillStyle='#262e40';uctx.fillRect(-44*s,-18*s,5*s,36*s);
 // forearm and fist
 uctx.fillStyle='#a87a5e';uctx.fillRect(-40*s,-11*s,72*s,22*s);uctx.fillStyle='#93684f';uctx.fillRect(-40*s,5*s,72*s,6*s);
 uctx.fillStyle='#a87a5e';uRound(28*s,-13*s,20*s,26*s,6*s);uctx.fill();uctx.fillStyle='#93684f';for(let k=0;k<3;k++)uctx.fillRect(43*s,(-8+k*6)*s,4*s,1*s);
 // strap around the wrist, then a case no wider than the wrist
 uctx.fillStyle='#231f1c';uctx.fillRect(-8*s,-13*s,16*s,26*s);
 uctx.fillStyle='#111';uRound(-11*s,-10*s,22*s,20*s,4*s);uctx.fill();uctx.fillStyle='#2c2c2c';uctx.fillRect(11*s,-2*s,2*s,4*s);
 const dead=power<=0&&!P.crank,lit=dead?'#1a221c':'#53cbb0',ink='#0d2a24',dx=-9*s,dy=-8*s,dw=18*s,dh=16*s;
 uctx.fillStyle=lit;uRound(dx,dy,dw,dh,2*s);uctx.fill();
 if(!dead){uctx.save();uctx.beginPath();uctx.rect(dx,dy,dw,dh);uctx.clip();
  const{h}=gameClock(),hs=String(h),tu=Math.max(1,Math.floor(s*1.25)),au=Math.max(1,Math.round(s*0.55)),tw=(hs.length*4-1)*tu,aw=7*au,tx=Math.round(-(tw+aw+s)/2);
  uText(hs,tx,dy+2*s,ink,tu,null,1,false);uText('AM',tx+tw+s,dy+2*s,ink,au,null,0.85,false);
  const pw=Math.max(0,Math.ceil(power)),pu=Math.max(1,Math.round(s*0.55)),ps=pw+'%',low=pw<20&&Math.floor(NOW*3)%2;
  uText(ps,0,dy+dh-6*s,low?'#7a1010':ink,pu*1.3|0,'c',1,false);
  uctx.restore();}
 uctx.restore();}
function drawHUD(dt){uiClear();uiUsed=true;const u=UIU,m=5*u,UW=ucv.width,UH=ucv.height;drawWatch(dt||0.016);
 if(!inOffice(P.x,P.y))leftOffice=true;if(leftOffice&&!watchUsed&&NIGHT<=2&&watchHintT<5)watchHintT+=dt||0.016;
 if(P.can>=0&&!P.cams){uBox(6*u,UH-12*u,4*u,6*u,'#a8231a',0.9);uText('FUEL CAN',12*u,UH-12*u,UI_W,u,'l',0.8,true);}
 if(P.stam<STAM_MAX-0.01){const w=36*u,h=Math.max(2,Math.round(u*0.6)),x=Math.round(UW/2-w/2),y=UH-9*u;uBox(x,y,w,h,'#2e2c2a',0.6);uBox(x,y,w*P.stam/STAM_MAX,h,P.exh?UI_R:UI_G,0.7);}
 let pr=null;if(toast)pr=toast.s;else if(INTER){if(INTER.type==='door')pr=(TOUCH?'USE: ':'[E] ')+(INTER.d.target===0?'OPEN DOOR':'CLOSE DOOR');else if(INTER.type==='rig')pr=rigPrompt();else if(INTER.type==='vent')pr=ventPrompt();else if(INTER.type==='phone'||INTER.type==='mbox')pr=gadgetPrompt();else if(INTER.type==='fan')pr=(TOUCH?'USE: ':'[E] ')+(fanOn?'TURN FAN OFF':'TURN FAN ON');else if(INTER.label)pr=(TOUCH?'USE: ':'[E] ')+INTER.label;else pr=fuelPrompt();}
 else if(inOffice(P.x,P.y)&&!TOUCH&&!PO&&NIGHT<=2&&gameT<40)pr='[TAB] CAMERAS';
 else if(watchHintT>0&&watchHintT<5&&!watchUsed)pr=TOUCH?'HOLD TIME: CHECK YOUR WATCH':'HOLD [Q]: CHECK YOUR WATCH';
 if(pr){const y=Math.round(UH*0.7),w=(pr.length*4-1)*u+8*u;uBox(UW/2-w/2,y-3*u,w,11*u,'#000',0.4);uText(pr,UW/2,y,UI_W,u,'c',0.92,false);}
 if(msgCur){const shown=msgCur.text.slice(0,Math.floor(msgCur.t*msgCur.rate)),n=Math.max(24,Math.floor(UW*0.62/(4*u))),lines=wrap(shown,n),lh=8*u,y0=UH-14*u-lines.length*lh;
  const g=uctx.createLinearGradient(0,y0-6*u,0,UH);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(0.35,'rgba(0,0,0,0.5)');g.addColorStop(1,'rgba(0,0,0,0.5)');uctx.fillStyle=g;uctx.fillRect(0,y0-6*u,UW,UH-y0+6*u);
  const mc={tape:'#9ccfe8',aside:'#a8a49a',other:'#e0503c'}[msgCur.style]||'#f0dc9a';lines.forEach((l,i)=>uText(l,UW/2,y0+i*lh,mc,u,'c',0.95));
  if(canSkip()&&!TOUCH)uText(msgCur.style==='tape'?'[M] STOP TAPE':'[M] HANG UP',UW-6*u,UH-8*u,'#8a8678',u,'r',0.8);}
 if(!TOUCH&&!PO&&gameT<14&&!usedLook)uText(noLock?'CLICK AND DRAG TO LOOK AROUND':'CLICK THE SCREEN TO LOOK AROUND',UW/2,Math.round(UH*0.56),UI_W,u,'c',0.75);}
// Hallucinations stay on the chunky 180p layer, they're meant to look like glitches.
// Camcorder picture: a small blinking REC in the corner
function drawRec(){const x=6,y=6;if(Math.floor(NOW*1.2)%2===0)fillR(x,y,5,5,C.r);drawText('REC',x+8,y,C.g,1,C.sh);}
function drawHall(){if(hall){if(hall.type==='face')blitA(FACE[hall.who],W/2-H*0.45,H*0.05,H*0.9,H*0.9,0.4,0.3);else drawC(hall.text,H/2-10,C.r,3);}}

// ---- camera screen ----
function camLayout(){const u=UIU,UW=ucv.width,UH=ucv.height,t=Math.max(4,Math.floor(Math.min(UW*0.26/MW,UH*0.34/MH))),mw=MW*t,mh=MH*t;
 const bs=TOUCH?Math.round(Math.min(UW/(CAMS.length+3),15*u)):0;return{u,t,mw,mh,mx:UW-mw-7*u,my:UH-mh-7*u-(TOUCH?bs+4*u:0),bs};}
const CAM_ICON_OFF={1:[-1.3,0.7],4:[1.1,-0.9]};
function camIcon(L,i){const c=CAMS[i],o=CAM_ICON_OFF[i]||[0,0],w=Math.max(Math.round(L.t*1.9),9*L.u),h=Math.max(Math.round(L.t*1.35),7*L.u);return{x:Math.round(L.mx+(c.x+o[0])*L.t-w/2),y:Math.round(L.my+(c.y+o[1])*L.t-h/2),w,h};}
function camBtnT(L,i){const g=Math.round(L.u*2),tw=CAMS.length*(L.bs+g)-g,x0=Math.round(ucv.width-7*L.u-tw);return{x:x0+i*(L.bs+g),y:ucv.height-7*L.u-L.bs,w:L.bs,h:L.bs};}
function drawCamMap(L){const{u,t,mx,my,mw,mh}=L;uBox(mx-4*u,my-4*u,mw+8*u,mh+8*u,'#000',0.55);
 uctx.fillStyle='rgba(130,150,130,0.2)';uctx.beginPath();for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++)if(isOpen(ty*MW+tx))uctx.rect(mx+tx*t,my+ty*t,t,t);uctx.fill();
 uctx.strokeStyle='rgba(205,214,200,0.8)';uctx.lineWidth=Math.max(1,Math.round(u*0.6));uctx.beginPath();
 for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){if(!isOpen(ty*MW+tx))continue;const x=mx+tx*t,y=my+ty*t,o=(a,b)=>a>=0&&b>=0&&a<MW&&b<MH&&isOpen(b*MW+a);
  if(!o(tx-1,ty)){uctx.moveTo(x,y);uctx.lineTo(x,y+t);}if(!o(tx+1,ty)){uctx.moveTo(x+t,y);uctx.lineTo(x+t,y+t);}if(!o(tx,ty-1)){uctx.moveTo(x,y);uctx.lineTo(x+t,y);}if(!o(tx,ty+1)){uctx.moveTo(x,y+t);uctx.lineTo(x+t,y+t);}}
 uctx.stroke();
 for(const d of DOORS){uctx.fillStyle=d.target===0?UI_R:UI_GR;uctx.fillRect(Math.round(mx+d.x*t+t*0.3),my+d.y*t,Math.max(2,Math.round(t*0.4)),t);}
 const c=CAMS[P.cam],yaw=c.a+Math.sin(NOW*0.45+P.cam*1.7)*c.sw,cx=mx+c.x*t,cy=my+c.y*t;uctx.fillStyle='rgba(214,40,40,0.22)';uctx.beginPath();uctx.moveTo(cx,cy);uctx.arc(cx,cy,t*5,yaw-0.5,yaw+0.5);uctx.closePath();uctx.fill();
 if(Math.floor(NOW*3)%2===0)uBox(mx+P.x*t-1.5*u,my+P.y*t-1.5*u,3*u,3*u,UI_Y,1);
 CAMS.forEach((cc,i)=>{const b=camIcon(L,i),sel=i===P.cam;uRound(b.x,b.y,b.w,b.h,Math.round(u*1.5));uctx.fillStyle=sel?'rgba(214,40,40,0.95)':'rgba(16,18,16,0.9)';uctx.fill();
  uctx.strokeStyle=sel?'#ffb0a8':'rgba(220,226,214,0.85)';uctx.lineWidth=Math.max(1,Math.round(u*0.5));uctx.stroke();uText(String(i+1),b.x+b.w/2,b.y+Math.round((b.h-5*u)/2),UI_W,u,'c',1,false);});}
function drawCamHUD(){uiClear();uiUsed=true;const L=camLayout(),u=L.u,UW=ucv.width,UH=ucv.height,c=CAMS[P.cam],pw=Math.max(0,Math.ceil(power));
 uctx.strokeStyle='rgba(230,226,214,0.5)';uctx.lineWidth=Math.max(1,Math.round(u*0.6));const k=12*u,i0=5*u;uctx.beginPath();
 for(const[x,y,sx,sy]of[[i0,i0,1,1],[UW-i0,i0,-1,1],[i0,UH-i0,1,-1],[UW-i0,UH-i0,-1,-1]]){uctx.moveTo(x,y+sy*k);uctx.lineTo(x,y);uctx.lineTo(x+sx*k,y);}uctx.stroke();
 const x0=10*u,y0=10*u;if(Math.floor(NOW*1.6)%2===0){uctx.fillStyle=UI_R;uctx.beginPath();uctx.arc(x0+2*u,y0+2.5*u,2.2*u,0,TAU);uctx.fill();}
 uText('REC',x0+6*u,y0,UI_R,u,null,0.95);uText('CAM '+(P.cam<9?'0':'')+(P.cam+1),x0,y0+9*u,UI_W,Math.round(u*1.5),null,0.95);uText(c.n,x0,y0+9*u+Math.round(u*1.5)*5+3*u,UI_G,u,null,0.9);
 uText('PWR '+pw+'%',UW-10*u,y0,pw<20?UI_R:UI_W,u,'r',0.85);
 uText(NIGHT_DATE[NIGHT]+'   '+clockStr(),x0,UH-10*u-5*u,UI_W,u,null,0.8);
 drawCamMap(L);
 if(TOUCH)CAMS.forEach((cc,i)=>{const b=camBtnT(L,i);uRound(b.x,b.y,b.w,b.h,Math.round(u*1.5));uctx.fillStyle=i===P.cam?'rgba(214,40,40,0.9)':'rgba(0,0,0,0.55)';uctx.fill();uctx.strokeStyle='rgba(230,226,214,0.45)';uctx.lineWidth=Math.max(1,u>>1);uctx.stroke();uText(String(i+1),b.x+b.w/2,b.y+Math.round((b.h-5*u)/2),UI_W,u,'c',1,false);});
 if(locked){const cx=Math.round(CUR.x*UW/W),cy=Math.round(CUR.y*UH/H);uBox(cx-4*u,cy,9*u,u,UI_W,0.9);uBox(cx,cy-4*u,u,9*u,UI_W,0.9);}}
// x,y arrive in 180p game-canvas coordinates.
function camClick(x,y){const L=camLayout(),X=x*ucv.width/W,Y=y*ucv.height/H,pad=2*L.u;
 if(TOUCH)for(let i=0;i<CAMS.length;i++){const b=camBtnT(L,i);if(X>=b.x-pad&&X<b.x+b.w+pad&&Y>=b.y-pad&&Y<b.y+b.h+pad){selectCam(i);return;}}
 let best=-1,bd=1e9;for(let i=0;i<CAMS.length;i++){const b=camIcon(L,i);if(X>=b.x-pad&&X<b.x+b.w+pad&&Y>=b.y-pad&&Y<b.y+b.h+pad){const d=Math.hypot(X-(b.x+b.w/2),Y-(b.y+b.h/2));if(d<bd){bd=d;best=i;}}}if(best>=0)selectCam(best);}
