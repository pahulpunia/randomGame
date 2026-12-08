/* ================= DESK INSTRUMENTS ================= */
// The time and power live in the office, not on the screen: a red digital clock and a power panel hang on the
// wall above the desk. Their faces are small atlas textures redrawn (and re-uploaded) only when they change.
// Away from the office, the player checks a wristwatch instead (see drawWatch in HUD DRAWING).
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
// a seven-segment digit at (x,y), w wide and h tall with stroke s; unlit segments stay faintly visible
function seg7(t,x,y,w,h,s,ch,on,off){const lit=SEG[ch]||'',m=Math.floor((h-s)/2);
 const bar={a:[x+s,y,w-2*s,s],g:[x+s,y+m,w-2*s,s],d:[x+s,y+h-s,w-2*s,s],f:[x,y+s,s,m-s+1],b:[x+w-s,y+s,s,m-s+1],e:[x,y+m+s,s,h-m-2*s],c:[x+w-s,y+m+s,s,h-m-2*s]};
 for(const k in bar){const r=bar[k];rect(t,r[0],r[1],r[2],r[3],lit.includes(k)?on:off);}}
let instKey='',instUp=0;
function instFace(name){const p=ATL.r[name].pix;return{t:mk(p[2],p[3]),p};}
function uploadFace(f){const{t,p}=f,buf=new Uint8Array(t.w*t.h*4);for(let i=0;i<t.w*t.h;i++){buf[i*4]=t.d[i*4];buf[i*4+1]=t.d[i*4+1];buf[i*4+2]=t.d[i*4+2];buf[i*4+3]=255;}
 gl.bindTexture(gl.TEXTURE_2D,ATEX);gl.texSubImage2D(gl.TEXTURE_2D,0,p[0],p[1],t.w,t.h,gl.RGBA,gl.UNSIGNED_BYTE,buf);}
function gameClock(){const tot=Math.floor(gameT/HOUR*60),h=Math.floor(tot/60),m=tot%60;return{h:h===0?12:h,m};}
function updateInstruments(){
 const dead=PO||power<=0||STATE!=='play',{h,m}=gameClock(),pw=Math.max(0,Math.ceil(power)),n=usage(),blink=Math.floor(NOW*2)%2===0,low=pw<20;
 // low power makes both faces stutter
 const fl=!dead&&low&&Math.random()<0.08;
 const key=dead?'dead':[h,m,pw,n,blink,low&&Math.floor(NOW*3)%2,fl].join();if(key===instKey)return;instKey=key;
 const C=instFace('clockF'),M=instFace('meterF');
 const RED=[255,46,30],RGH=[46,10,8],GRN=[90,255,120],GGH=[10,38,18],AMB=[255,190,60],BG=[8,3,3],BG2=[3,7,4];
 fill(C.t,()=>BG);fill(M.t,()=>BG2);
 if(!dead&&!fl){
  // clock: hh:mm with a blinking colon, and AM
  const s=String(h).padStart(2,' ')+String(m).padStart(2,'0');let x=3;
  for(let i=0;i<4;i++){if(s[i]!==' ')seg7(C.t,x,4,9,16,2,s[i],RED,RGH);else seg7(C.t,x,4,9,16,2,'',RED,RGH);x+=11;if(i===1){if(blink){rect(C.t,x,8,2,2,RED);rect(C.t,x,15,2,2,RED);}x+=4;}}
  txt(C.t,'AM',x+1,4,RED,1);txt(C.t,'PM',x+1,15,RGH,1);
  // power: big percentage, a ten-step bar and five usage lights
  const ps=String(pw).padStart(3,' '),col=low?(Math.floor(NOW*3)%2?RED:AMB):GRN;
  for(let i=0;i<3;i++)seg7(M.t,2+i*9,2,7,12,2,ps[i]===' '?'':ps[i],col,GGH);txt(M.t,'%',30,9,col,1);txt(M.t,'PWR',30,2,GGH,1);
  for(let i=0;i<10;i++){const on=pw>i*10,c=i<2?RED:i<4?AMB:GRN;rect(M.t,2+i*5,18,4,4,on?c:[c[0]*0.14,c[1]*0.14,c[2]*0.14]);}
  for(let i=0;i<5;i++){const on=i<n,c=i<2?GRN:i<3?AMB:RED;rect(M.t,56,3+i*3.2|0,5,2,on?c:[c[0]*0.14,c[1]*0.14,c[2]*0.14]);}}
 uploadFace(C);uploadFace(M);}
// the wall calendar is redrawn for each night (the nights survived crossed out, tonight circled)
function calendarNight(n){const f=instFace('calF'),c=texCalendar(n);f.t.d.set(c.d);uploadFace(f);}
// ---- the child's drawing on the office wall (night 1 changes it while you aren't looking) ----
function texDrawing(v){srand(77);const t=mk(48,64);fill(t,(x,y,n)=>{const b=224+n*10;return[b,b-6,b-22];});
 const cr=(x0,y0,x1,y1,c)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*2+1;for(let i=0;i<=n;i++){const k=i/n;px(t,Math.round(x0+(x1-x0)*k+(sr()-0.5)*0.8),Math.round(y0+(y1-y0)*k+(sr()-0.5)*0.8),c);}};
 const BRN=[120,70,30],RD=[200,40,40],BL=[50,80,200],BK=[30,26,24],YL=[230,190,40],GR=[60,150,60];
 if(!v){// Gus holding hands with a kid under a sun
  for(let a=0;a<6.3;a+=0.4)cr(38,10,38+Math.cos(a)*7,10+Math.sin(a)*7,YL);ell(t,38,10,3.5,3.5,YL);
  ell(t,15,26,6,7,BRN);cr(11,20,7,13,BK);cr(19,20,23,13,BK);px(t,13,25,BK);px(t,17,25,BK);cr(13,30,17,30,BK);
  rect(t,10,33,10,14,BRN);cr(10,36,4,44,BRN);cr(20,37,27,40,BRN);cr(12,47,11,56,BRN);cr(18,47,19,56,BRN);rect(t,13,33,4,2,RD);
  ell(t,31,34,3,3,[240,200,160]);rect(t,29,37,5,9,BL);cr(29,40,27,40,BL);cr(31,46,30,54,BK);cr(33,46,34,54,BK);
  for(let x=2;x<46;x++)px(t,x,58+Math.round(Math.sin(x*0.7)),GR);txt(t,'GUS',4,2,RD,1);}
 else{// the office: two doors, the desk, and something standing in the left doorway
  cr(3,8,45,8,BK);cr(3,8,3,56,BK);cr(45,8,45,56,BK);cr(3,56,45,56,BK);
  rect(t,6,22,9,30,[60,58,56]);rect(t,33,22,9,30,[60,58,56]);rect(t,16,40,16,4,BRN);rect(t,18,34,5,5,[90,200,120]);rect(t,25,34,5,5,[90,200,120]);
  ell(t,24,47,2,3,[240,200,160]);rect(t,22,50,5,5,BL);
  rect(t,7,24,7,26,BK);ell(t,10,25,3.5,3.5,BK);cr(8,22,6,17,BK);cr(12,22,14,17,BK);px(t,9,25,[255,200,40]);px(t,11,25,[255,200,40]);
  txt(t,'YOU',17,2,RD,1);for(let i=0;i<4;i++)cr(10+i*0.5,30,10+i,52,RD);}
 nz(t,6);return t;}
