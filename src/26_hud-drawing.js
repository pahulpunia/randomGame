/* ================= HUD DRAWING ================= */
function hourStr(){const h=Math.floor(gameT/HOUR);return h===0?'12':String(h);}
function drawTopLeft(){drawText(hourStr()+' AM',6,6,C.w,2,C.sh);drawText('NIGHT '+NIGHT,6,19,C.g,1,C.sh);
 const pw=Math.max(0,Math.ceil(power));drawText('POWER '+pw+'%',6,27,pw<20?C.r:C.w,1,C.sh);
 const use=1+DOORS.filter(d=>d.target===0).length+(P.cams?1:0)+(P.flash&&!PO?1:0);
 drawText('USE',6,35,C.g,1,C.sh);for(let i=0;i<5;i++)fillR(20+i*5,35,4,5,i<use?(i<2?C.gr:i<3?C.y:C.r):C.dk);if(P.crank)drawText('+ CHARGING',6,43,C.gr,1,C.sh);}
function drawHUD(){drawTopLeft();
 if(P.stam<STAM_MAX-0.01){const w=40;fillR(W/2-w/2,H-9,w,3,C.dk);fillR(W/2-w/2,H-9,Math.round(w*P.stam/STAM_MAX),3,P.exh?C.r:C.g);}
 let pr=null;if(toast)pr=toast.s;else if(INTER){if(INTER.type==='door')pr=(TOUCH?'USE: ':'[E] ')+(INTER.d.target===0?'OPEN DOOR':'CLOSE DOOR');else pr=P.crank?'CRANKING... (LOUD)':(TOUCH?'HOLD USE: CRANK GENERATOR':'HOLD [E]: CRANK GENERATOR');}
 else if(inOffice(P.x,P.y)&&!TOUCH&&!PO)pr='[TAB] CAMERAS';
 if(pr){const w=textW(pr,1)+8;blendR(W/2-w/2,Math.round(H*0.7)-3,w,11,0,0,0,0.55);drawC(pr,Math.round(H*0.7),C.w,1);}
 if(msgCur){const shown=msgCur.text.slice(0,Math.floor(msgCur.t*34)),n=Math.max(20,Math.floor((W-150)/4)),lines=wrap(shown,n),lw=n*4+8;blendR(W/2-lw/2,3,lw,lines.length*7+5,0,0,0,0.55);lines.forEach((l,i)=>drawText(l,W/2-lw/2+4,6+i*7,C.y,1));}
 if(!TOUCH&&!PO&&gameT<14&&!usedLook)drawC(noLock?'CLICK AND DRAG TO LOOK AROUND':'CLICK THE SCREEN TO LOOK AROUND',Math.round(H*0.58),C.w,1,C.sh);
 if(hall){if(hall.type==='face')blitA(FACE[hall.who],W/2-H*0.45,H*0.05,H*0.9,H*0.9,0.4,0.3);else drawC(hall.text,H/2-10,C.r,3);}}
function camBtn(i){const bw=TOUCH?17:13,bh=TOUCH?13:10,gap=bw+2,one=4+CAMS.length*gap<W-MW*3-12;if(one)return{x:4+i*gap,y:H-bh-4,w:bw,h:bh};const r=i<5?0:1,c=i%5;return{x:4+c*gap,y:H-2*bh-7+r*(bh+3),w:bw,h:bh};}
const mapR=()=>({x:W-MW*3-5,y:H-MH*3-5,s:3});
function drawCamHUD(){const c=CAMS[P.cam],t1='CAM '+(P.cam+1);
 drawText(t1,W/2-textW(t1,2)/2,6,C.w,2,C.sh);drawC(c.n,19,C.g,1,C.sh);if(Math.floor(NOW*2)%2===0){fillR(W/2-12,28,3,3,C.r);drawText('REC',W/2-7,27,C.r,1);}
 drawTopLeft();const m=mapR(),s=m.s;blendR(m.x-3,m.y-3,MW*s+6,MH*s+6,0,0,0,0.65);
 for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx,v=MAP[i];
  if(isOpen(i))fillR(m.x+tx*s,m.y+ty*s,s,s,v===T_DOOR?(DOORMAP[i].target===0?C.r:C.gr):v===T_WIN?pk(90,130,150):ROOM[i]===R_STAGE?pk(60,30,60):pk(38,42,38));
  else{let e=false;for(let k=0;k<8&&!e;k++){const nx=tx+[1,-1,0,0,1,1,-1,-1][k],ny=ty+[0,0,1,-1,1,-1,1,-1][k];if(nx>=0&&ny>=0&&nx<MW&&ny<MH&&isOpen(ny*MW+nx))e=true;}if(e)fillR(m.x+tx*s,m.y+ty*s,s,s,pk(140,146,136));}}
 if(Math.floor(NOW*3)%2===0)fillR(m.x+P.x*s-1,m.y+P.y*s-1,3,3,C.y);
 CAMS.forEach((cc,i)=>{const bx=Math.round(m.x+cc.x*s-3),by=Math.round(m.y+cc.y*s-3);fillR(bx,by,7,7,i===P.cam?C.r:pk(20,20,20));fillR(bx,by,7,1,C.w);fillR(bx,by+6,7,1,C.w);fillR(bx,by,1,7,C.w);fillR(bx+6,by,1,7,C.w);drawText(String(i+1),bx+2,by+1,C.w,1);});
 CAMS.forEach((cc,i)=>{const b=camBtn(i);fillR(b.x,b.y,b.w,b.h,i===P.cam?C.r:pk(30,30,30));const st=String(i+1);drawText(st,b.x+Math.floor((b.w-textW(st,1))/2),b.y+Math.floor((b.h-5)/2),C.w,1);});
 if(locked){fillR(CUR.x-3,CUR.y,7,1,C.w);fillR(CUR.x,CUR.y-3,1,7,C.w);}}
function camClick(x,y){for(let i=0;i<CAMS.length;i++){const b=camBtn(i);if(x>=b.x-1&&x<b.x+b.w+1&&y>=b.y-1&&y<b.y+b.h+1){selectCam(i);return;}}const m=mapR();for(let i=0;i<CAMS.length;i++){if(Math.abs(x-(m.x+CAMS[i].x*m.s))<5&&Math.abs(y-(m.y+CAMS[i].y*m.s))<5){selectCam(i);return;}}}
