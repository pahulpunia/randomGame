/* ================= TEXTURES ================= */
function texWall(){srand(101);const t=mk(64,100);
 fill(t,(x,y,n)=>{if(y<56){const st=(x>>2)&1;let b=st?[64,76,68]:[56,66,60];if(x%8===2&&y%10===5)b=[84,90,74];const f=0.6+0.4*(y/56);return[(b[0]+n*10)*f,(b[1]+n*10)*f,(b[2]+n*10)*f];}
  if(y<59){const c=y===56?[150,40,38]:y===58?[70,12,14]:[112,22,24];return[c[0]+n*8,c[1]+n*8,c[2]+n*8];}
  if(y<75){const w=((x>>3)^((y-59)>>3))&1;return w?[176+n*16,172+n*16,160+n*16]:[22+n*6,22+n*6,24+n*6];}
  if(y<95){if(y===75)return[66,56,46];if(x%16===0)return[30,25,21];return[46+n*8,38+n*8,31+n*6];}
  return[24+n*4,20+n*4,17+n*4];});
 pDetail(t,'plaster',0.55,{y1:56});pGrime(t,'grime',0.45,{},[40,34,22]);
 drips(t,18,30,0.65);blotch(t,8,8,0.72);return t;}
function texPoster(kind,cr){const t=texWall();srand(300+kind*7+(cr?3:0));const X=13,Y=8,PW=38,PH=44,cx=X+19,cy=Y+18,BK=[10,10,10];
 rect(t,X-1,Y-1,PW+2,PH+2,[16,12,10]);
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){const n=(sr()-.5)*10,g=1-y/PH*0.45,ray=(Math.floor(Math.atan2(y-18,x-19)*8/Math.PI+8))&1;
  const BG=[[100,40,120,16,8,16],[170,110,30,20,14,0],[34,104,116,12,16,16],[176,52,30,18,10,6]][kind],CR=[[66,10,18],[40,30,10],[10,34,40],[60,8,6]][kind];
  const c=cr?[CR[0]*g+n,CR[1]*g,CR[2]*g]:[(BG[0]+ray*BG[3])*g+n,(BG[1]+ray*BG[4])*g+n,(BG[2]+ray*BG[5])*g+n];px(t,X+x,Y+y,c);}
 if(kind===0){const SU=[18,16,22],FA=[232,226,208];
  rect(t,cx-6,Y+1,12,7,SU);rect(t,cx-6,Y+6,12,1,[140,20,26]);rect(t,cx-9,Y+8,18,2,SU);ell(t,cx,cy+3,9,9,FA);
  if(!cr){ell(t,cx-3.5,cy+1,1.2,1.8,BK);ell(t,cx+3.5,cy+1,1.2,1.8,BK);ell(t,cx-6,cy+5,1.4,0.9,[226,130,130]);ell(t,cx+6,cy+5,1.4,0.9,[226,130,130]);
   for(let x=-6;x<=6;x++){const yy=cy+5+Math.round((1-(x/6)*(x/6))*2.6);px(t,cx+x,yy,[150,20,30]);}txt(t,'SMILE!',cx-11,Y+33,[250,220,90]);}
  else{ell(t,cx-3.5,cy+1,2.4,3,BK);ell(t,cx+3.5,cy+1,2.4,3,BK);px(t,cx-3,cy+1,[255,40,40]);px(t,cx+4,cy+1,[255,40,40]);
   for(let x=-7;x<=7;x++){const u=x/7,top=cy+4-Math.round(u*u*2.5),bot=cy+8-Math.round(u*u*2.5);for(let y=top;y<=bot;y++)px(t,cx+x,y,[90,0,10]);px(t,cx+x,x%2===0?top:bot,[240,240,230]);}
   for(const dx of[-4,4])for(let j=0;j<8+(dx>0?4:0);j++)px(t,cx+dx,cy+4+j,[140,0,0]);txt(t,'STAY',cx-7,Y+33,[230,30,30]);}}
 else if(kind===1){const FM=[110,72,42],FL=[150,105,64],HN=[220,206,166];
  line(t,cx-5,cy-6,cx-10,cy-12,HN,2.5);line(t,cx-10,cy-12,cx-13,cy-8,HN,2);line(t,cx+5,cy-6,cx+10,cy-12,HN,2.5);line(t,cx+10,cy-12,cx+13,cy-8,HN,2);
  ell(t,cx,cy,8,7.5,FM);ell(t,cx,cy+5,5.5,4.5,FL);ell(t,cx-11,cy-1,4,1.6,FM);ell(t,cx+11,cy-1,4,1.6,FM);
  if(!cr){ell(t,cx-3.5,cy-1,1.6,1.6,BK);ell(t,cx+3.5,cy-1,1.6,1.6,BK);px(t,cx-3,cy-2,[255,255,255]);px(t,cx+4,cy-2,[255,255,255]);rect(t,cx-3,cy+7,7,1,[60,20,10]);txt(t,'PARTY!',cx-11,Y+33,[255,250,230]);}
  else{ell(t,cx-3.5,cy-1,2.4,2.4,BK);ell(t,cx+3.5,cy-1,2.4,2.4,BK);px(t,cx-3,cy-1,[255,40,20]);px(t,cx+4,cy-1,[255,40,20]);rect(t,cx-4,cy+5,9,5,[20,0,0]);for(let x=cx-4;x<=cx+4;x+=2){px(t,x,cy+5,[230,220,200]);px(t,x+1,cy+9,[230,220,200]);}txt(t,'RUN',cx-5,Y+33,[230,30,30]);}}
 else if(kind===2){const RIM=[124,82,44],WH=[238,232,214],TN=[196,146,84];// Ophelia: barn-owl face
  ell(t,cx,cy+13,10,6,TN);ell(t,cx-4.2,cy+1,6.5,7.5,RIM);ell(t,cx+4.2,cy+1,6.5,7.5,RIM);ell(t,cx-4.2,cy+1,5.4,6.4,WH);ell(t,cx+4.2,cy+1,5.4,6.4,WH);
  for(let j=0;j<4;j++){px(t,cx,cy+2+j,[230,150,40]);if(j<2){px(t,cx-1,cy+2+j,[230,150,40]);px(t,cx+1,cy+2+j,[210,130,30]);}}
  if(!cr){ell(t,cx-4,cy,1.8,2,BK);ell(t,cx+4,cy,1.8,2,BK);px(t,cx-4,cy-1,[255,255,255]);px(t,cx+4,cy-1,[255,255,255]);txt(t,'HOOT!',cx-9,Y+33,[240,236,210]);}
  else{ell(t,cx-4,cy,3,3.4,BK);ell(t,cx+4,cy,3,3.4,BK);px(t,cx-4,cy,[255,40,30]);px(t,cx+4,cy,[255,40,30]);for(let j=0;j<6;j++)px(t,cx-4,cy+4+j,[120,0,0]);txt(t,'WATCH',cx-9,Y+33,[230,30,30]);}}
 else{const CH=[242,196,78],CR2=[190,120,52],PEP=[170,32,22];// pizza slice
  for(let y=0;y<=20;y++){const hw=Math.round(10*(1-y/20));for(let x=-hw;x<=hw;x++)px(t,cx+x,cy-8+y,y<3?CR2:CH);}
  for(const[dx,dy]of[[-4,-2],[3,0],[-1,5],[0,-3],[5,-4]])ell(t,cx+dx,cy+dy,1.5,1.5,PEP);
  if(!cr)txt(t,'PIZZA!',cx-11,Y+33,[255,236,180]);else{for(const dx of[-6,-1,3])for(let j=0;j<5+(dx&3);j++)px(t,cx+dx,cy-5+j,[120,0,0]);txt(t,'HELP',cx-7,Y+33,[230,30,30]);}}
 // tape at the top corners
 for(const sx of[X-2,X+PW-5]){for(let y=Y-3;y<Y+2;y++)for(let x=sx;x<sx+7;x++)blend(t,x,y,[214,206,172],0.55);}
 for(let k=0;k<6;k++)for(let j=0;j<=k;j++)blend(t,X+PW-1-j,Y+PH-1-(k-j),[30,26,22],0.9);
 pGrime(t,'grime',0.3,{ox:0.41,y0:Y-1,y1:Y+PH+1},[60,48,26]);blotch(t,3,4,0.8);return t;}
function texApplause(){const t=mk(44,12);rect(t,0,0,44,12,[16,9,8]);rect(t,1,1,42,10,[30,14,12]);txt(t,'APPLAUSE',6,4,[255,74,44]);return t;}
function texTile(hand){srand(32);const t=mk(64,100);
 for(let ty=0;ty<13;ty++)for(let tx=0;tx<8;tx++){const v=(sr()-.5)*14,yel=sr()<0.2?1:0,broken=sr()<0.05;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const Y=ty*8+y;let c;if(x===0||y===0)c=[86,86,78];else if(broken)c=[46,44,40];else{const n=(sr()-.5)*8;c=[168+v+n,172+v+n-yel*6,162+v+n-yel*28];if(x===1||y===1)c=[c[0]+10,c[1]+10,c[2]+10];}px(t,tx*8+x,Y,c);}}
 for(let y=0;y<100;y++)for(let x=0;x<64;x++)dark(t,x,y,1-0.4*(y/100));
 rect(t,0,96,64,4,[40,38,34]);pDetail(t,'plaster',0.3,{ox:0.5});pGrime(t,'grime',0.5,{ox:0.37},[52,44,26]);drips(t,12,30,0.65);blotch(t,6,7,0.72);
 if(!hand)return t;
 const hm=mk(64,100),hx=42,hy=40,O=[1,1,1];ell(hm,hx,hy,3.2,3.8,O);
 line(hm,hx-2.5,hy-3,hx-3.5,hy-9,O,1.6);line(hm,hx-0.8,hy-3.5,hx-1,hy-10.5,O,1.6);line(hm,hx+1,hy-3.5,hx+1.5,hy-10,O,1.6);line(hm,hx+2.6,hy-3,hx+3.8,hy-8,O,1.6);line(hm,hx+3,hy,hx+6,hy-3,O,1.6);
 for(let k=0;k<4;k++){const x=hx-2+k*1.5;line(hm,x,hy+3,x+(sr()-.5),hy+6+sr()*14,O,1);}
 for(let i=0;i<64*100;i++)if(hm.d[(i<<2)+3]&&sr()<0.85)blend(t,i%64,Math.floor(i/64),[92,14,12],0.62);
 return t;}
function texMetal(){srand(33);const t=mk(64,100);
 for(let y=0;y<100;y++){const row=Math.floor(y/10),off=(row&1)*8;for(let x=0;x<64;x++){const bx=(x+off)>>4,sv=((bx*31+row*17)%7)/7,n=(sr()-.5)*14;let c;if(y%10===0||(x+off)%16===0)c=[38,38,40];else{const b=70+sv*14;c=[b+n,b+n,b+4+n];}px(t,x,y,c);}}
 for(let k=0;k<5;k++){let x=sr()*64,y=sr()*100;for(let j=0;j<16;j++){dark(t,x,y,0.45);x+=(sr()-.5)*2;y+=sr()*1.5;}}
 const R=pColor('rust',64,100,[104,68,50],1.0,1.1),RP=PHOTO.rust;// grey panels keep the photo's grain; rust only where the photo is rusty
 if(RP)for(let i=0;i<64*100;i++){const k=i<<2;if(t.d[k]<44)continue;const j=pIdx(RP,i%64,(i/64)|0,64,100,{}),ru=clamp(((RP.u[j*3]-RP.u[j*3+2])/255-0.08)*4,0,0.85),f=clamp(1+0.5*(RP.L[j]-RP.m)/RP.m,0.5,1.5);
  for(let c=0;c<3;c++)t.d[k+c]=t.d[k+c]*f*(1-ru)+R.d[k+c]*ru;}
 for(let k=0;k<8;k++){const x=Math.floor(sr()*64),y0=Math.floor(sr()*40),L=10+sr()*36;for(let j=0;j<L;j++)blend(t,x,y0+j,[100,52,26],0.5*(1-j/L));}
 for(let y=0;y<100;y++)for(let x=0;x<64;x++)dark(t,x,y,0.75+0.25*(y/100));
 return t;}
function texOffice(draw){srand(34);const t=mk(64,100);
 fill(t,(x,y,n)=>{if(y<62){if(x%16===0)return[58,64,56];return[76+n*8,84+n*8,74+n*8];}if(y===62)return[112,118,104];if(y<95)return[48+n*8,54+n*8,48+n*8];return[26,26,24];});
 if(draw){const paper=(x0,y0,w,h)=>{rect(t,x0,y0,w,h,[220,216,198]);px(t,x0,y0,[200,190,130]);px(t,x0+w-1,y0,[200,190,130]);};
  const CB=[40,60,180],CR=[200,30,30],CY=[230,200,40],CK=[20,20,20];
  paper(5,20,17,14);ell(t,9,24,1.5,1.5,CY);line(t,9,26,9,30,CB);line(t,9,27,7,29,CB);line(t,9,27,11,29,CB);line(t,9,30,8,33,CB);line(t,9,30,10,33,CB);
  ell(t,16,25,3,3,[236,236,236]);line(t,14,26,18,26,CR);px(t,15,24,CK);px(t,17,24,CK);rect(t,14,28,5,5,CK);rect(t,14,20,5,2,CK);rect(t,13,22,7,1,CK);line(t,9,31,9,33,CR);
  paper(38,24,16,13);ell(t,42,28,1.5,1.5,[150,90,40]);line(t,42,30,42,35,CR);ell(t,47,28,1.5,1.5,[150,90,40]);line(t,47,30,47,35,[40,140,60]);
  for(let k=0;k<14;k++)line(t,49+sr()*4,26+sr()*9,49+sr()*4,26+sr()*9,CK);}
 pDetail(t,'plaster',0.4,{ox:0.5});pGrime(t,'grime',0.4,{oy:0.3},[46,40,26]);drips(t,8,20,0.78);blotch(t,4,6,0.78);return t;}
function texStageWall(){srand(35);const t=mk(64,100);fill(t,(x,y,n)=>{const f=0.6+0.4*Math.abs(Math.sin(x*TAU/32));return[(30+n*8)*f,(9+n*4)*f,(26+n*6)*f];});pDetail(t,'fabric',0.7);pGrime(t,'grime',0.3,{ox:0.6});return t;}
function texDoor(){srand(36);const t=mk(64,84);
 fill(t,(x,y,n)=>{const s=y%6;if(y>=70){if(y===70)return[40,40,40];return(((x+y)>>3)&1)?[196+n*10,162+n*10,30]:[26+n*10,22+n*10,20];}return s===0?[50,52,56]:s===1?[146,150,156]:[110+n*10,114+n*10,120+n*10];});
 for(let y=3;y<66;y+=12)for(let x=4;x<64;x+=14)px(t,x,y,[180,182,186]);
 const R=pColor('rust',64,84,[118,96,84],0.8,1.2);for(let i=0;i<64*70;i++){const k=i<<2;for(let c=0;c<3;c++)t.d[k+c]+=(R.d[k+c]-t.d[k+c])*0.32;}
 for(let k=0;k<6;k++){const x=Math.floor(sr()*64),y0=Math.floor(sr()*10)+20;for(let j=0;j<24;j++)blend(t,x,y0+j,[96,56,28],0.35*(1-j/24));}
 pGrime(t,'grime',0.3,{ox:0.2});blotch(t,5,6,0.75);return t;}
function texCurtain(){srand(37);const t=mk(32,64);fill(t,(x,y,n)=>{const f=0.42+0.58*Math.pow(Math.sin(x/32*Math.PI),0.8);if(y>=57){if(y<59)return[150*f,112*f,38*f];return(x%4<2)?[132*f,96*f,32*f]:[12,4,6];}const g=0.75+0.25*(y/57);return[(112+n*8)*f*g,(16+n*3)*f*g,(24+n*4)*f*g];});return t;}
function texSkirt(){srand(38);const t=mk(64,20);fill(t,(x,y,n)=>{if(y<2||y>=18)return[160+n*10,122+n*10,46];return[46+n*6,14+n*3,40+n*5];});const ST=[200,160,60];for(const[x,y]of[[6,9],[20,12],[34,8],[48,11],[58,7]]){px(t,x,y,ST);px(t,x-1,y,ST);px(t,x+1,y,ST);px(t,x,y-1,ST);px(t,x,y+1,ST);}return t;}
function texBanner(){srand(39);const t=mk(96,20);fill(t,(x,y,n)=>[222+n*10,206+n*10,160+n*8]);for(let x=1;x<96;x+=4){px(t,x,1,[255,210,80]);px(t,x,18,[255,210,80]);}for(let y=1;y<20;y+=4){px(t,1,y,[255,210,80]);px(t,94,y,[255,210,80]);}txt(t,"GRINWELL'S",9,5,[170,24,28],2);blotch(t,4,4,0.85);return t;}
function fChecker(){srand(40);const t=mk(64,64),tone=[];for(let i=0;i<16;i++)tone.push((sr()-.5)*16);
 fill(t,(x,y,n)=>{const cx=x>>4,cy=y>>4,w=(cx^cy)&1,v=tone[(cy&3)*4+(cx&3)];if(x%16===0||y%16===0)return[70+n*6,68+n*6,62+n*6];return w?[156+v+n*8,152+v+n*8,142+v+n*8]:[24+v*0.3+n*4,24+v*0.3+n*4,26+v*0.3+n*4];});
 pDetail(t,'stone',0.45);pGrime(t,'grime',0.55,{ox:0.13,oy:0.61},[40,34,22]);
 for(let k=0;k<6;k++){const x=Math.floor(sr()*64),y=Math.floor(sr()*64);dark(t,x,y,0.45);dark(t,x+1,y,0.7);dark(t,x,y+1,0.75);}return t;}
function fConc(){srand(41);const t=pColor('conc',64,64,[60,60,62],0.55,1.0);for(let k=0;k<2;k++){let x=sr()*64,y=sr()*64;for(let j=0;j<30;j++){dark(t,x,y,0.55);x+=sr()*1.6-0.3;y+=sr()*1.6-0.8;}}pGrime(t,'grime',0.35,{ox:0.4});return t;}
function fKTile(){srand(42);const t=mk(64,64);for(let ty=0;ty<4;ty++)for(let tx=0;tx<4;tx++){const v=(sr()-.5)*18;for(let y=0;y<16;y++)for(let x=0;x<16;x++){const n=(sr()-.5)*6,g=x===0||y===0,e=x===1||y===1;
  px(t,tx*16+x,ty*16+y,g?[54,52,46]:e?[122+v+n,118+v+n,108+v+n]:[108+v+n,104+v+n,96+v+n]);}}
 pDetail(t,'stone',0.5,{ox:0.3});pGrime(t,'grime',0.55,{oy:0.45},[44,38,24]);return t;}
function fCarpet(){srand(43);const t=mk(64,64);fill(t,(x,y,n)=>{const d=Math.abs(x%32-16)+Math.abs(y%32-16);if(d===12||d===13)return[70,30,46];if(d<2)return[150,120,48];const r=sr();if(r<0.03)return[130,36,46];if(r<0.045)return[160,136,52];if(r<0.06)return[44,116,136];return[28+n*10,30+n*10,58+n*12];});
 pDetail(t,'carpet',0.7);pGrime(t,'grime',0.4,{ox:0.7});return t;}
function fWood(){srand(44);const t=pColor('wood',64,64,[80,50,30],0.9,1.1);pGrime(t,'grime',0.3,{ox:0.25,oy:0.8});return t;}
function ceilT(){srand(45);const p=PHOTO.ceil,t=mk(64,64);
 fill(t,(x,y,n)=>{let v=(x%32===0||y%32===0)?26:52;if(p){const l=p.L[pIdx(p,x,y,64,64,{})];v=58*Math.pow(Math.min(1,l/p.hi),5);}v+=n*4;return[v,v,v*0.96];});
 for(let k=0;k<3;k++){const cx=4+sr()*56,cy=4+sr()*56,r=3+sr()*10;for(let y=0;y<64;y++)for(let x=0;x<64;x++){const d=Math.hypot(x-cx,y-cy);if(d<r)blend(t,x,y,[70,54,34],0.4*(1-d/r));else if(d-r<0.8)blend(t,x,y,[44,34,22],0.3);}}
 pGrime(t,'grime',0.3,{ox:0.55});return t;}
function ceilD(){srand(46);const t=mk(32,32);fill(t,(x,y,n)=>{if(x%16===0||y%16===0)return[34,32,38];return[13+n*6,11+n*6,15+n*6];});return t;}
function tCloth(){srand(47);const t=mk(32,32);fill(t,(x,y,n)=>{const w=((x>>3)^(y>>3))&1;return w?[150+n*10,28+n*6,28+n*6]:[206+n*10,200+n*10,186+n*10];});blotch(t,3,4,0.8);return t;}
function tCard(){srand(48);const t=mk(32,32);fill(t,(x,y,n)=>{if(x>=14&&x<18)return[184+n*10,164+n*10,104];return[146+n*14,104+n*12,60+n*8];});blotch(t,3,4,0.8);return t;}
function tWood(){srand(49);const t=mk(32,32);fill(t,(x,y,n)=>{const g=Math.sin(y*1.7+Math.sin(x*0.3)*2)*10;if(y%8===0)return[60,40,24];return[118+g+n*10,80+g*0.7+n*8,50+n*6];});pDetail(t,'wood',0.35);return t;}
function tMetal(){srand(50);const t=mk(32,32);const rows=[];for(let y=0;y<32;y++)rows.push((sr()-.5)*18);fill(t,(x,y,n)=>{const v=150+rows[y]+n*8;return[v,v+2,v+6];});for(const[x,y]of[[2,2],[29,2],[2,29],[29,29]]){px(t,x,y,[200,200,205]);px(t,x+1,y+1,[80,80,84]);}pGrime(t,'grime',0.3,{ox:0.8});blotch(t,2,4,0.8);return t;}
function tFur(){srand(51);const t=mk(32,32);fill(t,(x,y,n)=>{const v=150+n*70;return[v,v,v];});for(let k=0;k<40;k++){const x=sr()*32,y=sr()*32;for(let j=0;j<4;j++)dark(t,x+(sr()-.5),y+j,0.72);}pDetail(t,'carpet',0.5);blotch(t,4,4,0.75);return t;}
function tFeather(){srand(52);const t=mk(32,32);fill(t,(x,y,n)=>{const r=(y+Math.abs((x%8)-4))%6;const v=r===0?150:205+n*20;return[v,v,v];});return t;}
function tSuit(){srand(53);const t=mk(32,32);fill(t,(x,y,n)=>{const v=x%5===0?96:70+n*14;return[v,v,v];});return t;}
function tScreenG(){srand(54);const t=mk(32,24);fill(t,(x,y,n)=>[6,22+n*6,10]);for(let y=2;y<22;y+=3){let x=2;while(x<30){const L=1+Math.floor(sr()*5);if(sr()<0.75)for(let i=0;i<L&&x+i<30;i++)px(t,x+i,y,[70,210,100]);x+=L+1;}}for(let y=0;y<24;y+=2)for(let x=0;x<32;x++)dark(t,x,y,0.7);return t;}
function tScreenB(){srand(55);const t=mk(32,24);fill(t,(x,y,n)=>{const v=n*80;return[40+v,62+v,96+v];});return t;}
function tArcade(){srand(56);const t=mk(32,24);fill(t,()=>[4,4,10]);const G=[70,230,90];for(let r=0;r<3;r++)for(let c=0;c<5;c++){const x=3+c*6,y=3+r*4;px(t,x,y,G);px(t,x+2,y,G);rect(t,x,y+1,3,1,G);px(t,x+1,y+2,G);}rect(t,14,20,4,2,[230,230,80]);px(t,15,19,[230,230,80]);for(let x=0;x<32;x+=3)px(t,x,23,[60,60,200]);return t;}
function tArcadeHi(){const t=mk(32,24);fill(t,()=>[4,4,10]);const Y=[230,230,80],R=[230,60,60];txt(t,'HISCORE',2,1,Y,1);for(let r=0;r<3;r++)txt(t,'GUS 999',2,8+r*5,r?[180,40,40]:R,1);return t;}
function tMarquee(){srand(57);const t=mk(32,12);fill(t,(x,y,n)=>[230+n*10,150+n*10,40]);txt(t,'PLAY',8,3,[120,20,20]);return t;}
function tHazard(){const t=mk(16,16);fill(t,(x,y)=>(((x+y)>>2)&1)?[210,170,30]:[22,20,18]);return t;}
function tWhite(){const t=mk(4,4);fill(t,()=>[255,255,255]);return t;}

/* 2D faces (hallucinations, death screen) */
function shadeFace(t,lx,ly,R){for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){const k=(y*t.w+x)<<2;if(!t.d[k+3])continue;const d=Math.hypot(x-lx,y-ly)/R,f=clamp(1.22-0.8*d*d,0.28,1.22);t.d[k]*=f;t.d[k+1]*=f;t.d[k+2]*=f;}blotch(t,7,5,0.72);}
function faceGus(){srand(61);const t=mk(64,64);const FD=[62,40,25],FM=[96,62,37],FL=[136,95,58],HN=[206,192,152],HD=[128,110,80],EN=[98,100,108],BK=[10,7,6],TE=[230,220,180],EY=[255,196,70],EW=[255,250,220],TH=[30,6,6];
 line(t,20,14,10,4,HN,6);line(t,10,4,4,9,HN,5);line(t,4,9,4,18,HN,4);line(t,44,14,54,4,HN,6);line(t,54,4,60,9,HN,5);line(t,60,9,60,18,HN,4);
 for(const[x,y]of[[15,9],[8,5],[4,13],[49,9],[56,5],[60,13]])ell(t,x,y,1.5,1.5,HD);
 ell(t,7,27,7,3,FM);ell(t,57,27,7,3,FM);ell(t,32,28,20,19,FM);ell(t,32,43,15,12,FL);line(t,14,17,27,21,FD,2.5);line(t,50,17,37,21,FD,2.5);
 ell(t,22,25,6,5,BK);ell(t,42,25,6,5,BK);ell(t,22,25,2.2,2.2,EY);ell(t,42,25,2.2,2.2,EY);ell(t,26,36,1.8,1.2,BK);ell(t,38,36,1.8,1.2,BK);
 ell(t,32,50,12,10,TH);ell(t,32,53,7,5,BK);for(let x=20;x<44;x+=3)ptri(t,x,41,x+3,41,x+1.5,46,TE);for(let x=21;x<43;x+=3)ptri(t,x,60,x+3,60,x+1.5,55,TE);
 line(t,19,47,23,58,EN,2);line(t,45,47,41,58,EN,2);nz(t,16);shadeFace(t,26,18,40);px(t,22,25,EW);px(t,42,25,EW);return t;}
function faceOph(){srand(62);const t=mk(64,64);const CR=[210,200,174],SH=[156,146,122],DK=[96,88,72],WH=[236,234,224],BK=[6,6,8],BE=[208,142,42],BE2=[160,100,30],TH=[30,8,8];
 ptri(t,4,2,18,16,24,8,CR);ptri(t,60,2,46,16,40,8,CR);ell(t,32,33,28,27,CR);for(let k=0;k<50;k++){const a=sr()*TAU,r=14+sr()*12;px(t,32+Math.cos(a)*r*1.1,33+Math.sin(a)*r,SH);}
 ell(t,21,29,13,13,WH);ell(t,43,29,13,13,WH);ell(t,21,29,11,11,[60,52,44]);ell(t,43,29,11,11,[60,52,44]);ell(t,21,29,9.5,9.5,BK);ell(t,43,29,9.5,9.5,BK);
 ptri(t,26,38,38,38,32,44,BE);ell(t,32,49,8,5.5,TH);for(let x=25;x<39;x+=2.5){ptri(t,x,44.5,x+2.5,44.5,x+1.25,48,[150,152,160]);ptri(t,x,54,x+2.5,54,x+1.25,50.5,[150,152,160]);}ptri(t,27,54,37,54,32,59,BE2);
 line(t,45,6,53,30,DK,1.5);line(t,49,16,59,20,DK);line(t,50,24,46,40,DK);line(t,12,40,20,52,DK);nz(t,10);shadeFace(t,28,22,40);ell(t,22,28,1.6,1.6,[255,255,255]);ell(t,42,30,1.1,1.1,[255,255,255]);ell(t,50,21,1.3,1.3,[255,50,30]);return t;}
function faceGrin(){srand(63);const t=mk(64,64);const SU=[22,19,28],HB=[132,16,24],FA=[236,230,212],BK=[4,4,6],TE=[250,250,244],MO=[70,0,10],CH=[226,120,120];
 rect(t,16,0,32,7,SU);rect(t,16,4,32,3,HB);rect(t,4,7,56,4,SU);ell(t,32,37,28,26,FA);ell(t,20,28,5,7,BK);ell(t,44,28,5,7,BK);ell(t,10,41,4,2.5,CH);ell(t,54,41,4,2.5,CH);
 for(let x=6;x<=58;x++){const u=(x-32)/26,top=Math.round(42-9*u*u),bot=Math.round(46+13*(1-u*u));for(let y=top;y<=bot;y++)px(t,x,y,MO);}
 for(let x=7;x<=55;x+=3){const u=(x+1.5-32)/26,top=42-9*u*u,bot=46+13*(1-u*u),L=Math.max(1.5,(bot-top)*0.36);ptri(t,x,top,x+3,top,x+1.5,top+L,TE);ptri(t,x,bot,x+3,bot,x+1.5,bot-L,TE);}
 line(t,40,14,46,22,[150,140,120]);line(t,46,22,44,30,[150,140,120]);nz(t,6);shadeFace(t,26,26,42);ell(t,20,29,1.3,1.3,[255,255,255]);ell(t,44,27,1.3,1.3,[255,255,255]);return t;}
const FACE={gus:faceGus(),oph:faceOph(),grin:faceGrin()};
function tEndo(){srand(55);const t=mk(32,32);const rows=[];for(let y=0;y<32;y++)rows.push((sr()-.5)*14);
 fill(t,(x,y,n)=>{const v=100+rows[y]+n*10;return[v,v+1,v+5];});
 for(let k=0;k<16;k++){const x=sr()*32,y=sr()*32,L=2+sr()*6;line(t,x,y,x+L,y+(sr()-.5)*2,[156,158,164]);}
 for(const[x,y]of[[3,3],[28,3],[3,28],[28,28],[16,16],[9,22],[23,9]]){px(t,x,y,[176,176,182]);px(t,x+1,y+1,[36,36,40]);}
 pGrime(t,'grime',0.35,{oy:0.2},[70,44,24]);blotch(t,6,5,0.5);drips(t,5,9,0.55);return t;}
function tPorcelain(){srand(56);const t=mk(32,32);fill(t,(x,y,n)=>{const v=228+n*10;return[v,v-3,v-11];});
 for(let k=0;k<4;k++){let x=sr()*32,y=sr()*10;for(let s=0;s<9;s++){const nx=x+(sr()-.5)*6,ny=y+1+sr()*3.5;line(t,x,y,nx,ny,[92,82,76]);x=nx;y=ny;}}
 blotch(t,5,3,0.9);drips(t,2,8,0.86);return t;}
function tFurD(){srand(57);const t=mk(32,32);fill(t,(x,y,n)=>{const v=140+n*80;return[v,v,v];});
 for(let k=0;k<64;k++){const x=sr()*32,y=sr()*32;for(let j=0;j<5;j++)dark(t,x+(sr()-.5)*1.5,y+j,0.68);}
 pDetail(t,'carpet',0.5,{ox:0.5});blotch(t,8,5,0.5);for(let k=0;k<3;k++)ell(t,sr()*32,sr()*32,1.5+sr()*2.5,1.5+sr()*2,[74,40,32]);return t;}
// ---- set dressing (11f_set-dressing.js) ----
function tPizzaBox(){srand(61);const t=mk(32,32);fill(t,(x,y,n)=>[214+n*12,196+n*12,152+n*10]);rect(t,0,0,32,3,[176,30,28]);rect(t,0,29,32,3,[176,30,28]);
 txt(t,'PIZZA',6,8,[170,26,24]);txt(t,'HOT',10,16,[60,40,30]);for(let x=2;x<30;x+=3)px(t,x,24,[176,30,28]);blotch(t,3,3,0.85);return t;}
function tLabel(){srand(62);const t=mk(32,16);fill(t,(x,y,n)=>y<3||y>12?[120+n*20,120+n*20,124+n*20]:y<5||y>10?[200,60,50]:[236+n*10,228+n*10,210]);
 for(let x=3;x<32;x+=8){rect(t,x,6,3,4,[200,60,50]);px(t,x+1,7,[255,230,120]);}return t;}
function tExit(){const t=mk(32,12);fill(t,()=>[34,6,6]);txt(t,'EXIT',8,3,[255,70,56]);return t;}
function tCork(){srand(63);const t=mk(32,32);fill(t,(x,y,n)=>{const s=sr()<0.18?0.75:1;return[(150+n*30)*s,(104+n*22)*s,(62+n*16)*s];});return t;}
function tJuke(){srand(64);const t=mk(32,32);fill(t,(x,y,n)=>[30+n*8,20+n*6,26+n*6]);
 const C=[[255,70,60],[255,170,40],[250,240,90],[90,230,120],[70,170,255],[200,90,255]];
 for(let y=2;y<20;y++)for(let x=3;x<29;x++){const dx=(x-15.5)/12.5,dy=(y-15)/13;if(dx*dx+dy*dy<1&&y<18)px(t,x,y,C[Math.floor((x-3)/4.4)%6]);}
 rect(t,7,7,18,9,[24,18,30]);for(let k=0;k<5;k++)rect(t,9+k*3,9,2,5,[220,210,190]);
 for(let y=21;y<31;y+=2)rect(t,4,y,24,1,[150,150,160]);return t;}
function tPeg(){srand(65);const t=mk(32,16);fill(t,(x,y,n)=>x%3===1&&y%3===1?[70+n*10,52+n*8,34+n*6]:[176+n*14,142+n*12,98+n*10]);return t;}
function tSignTxt(s,bg,fg,w){const t=mk(w||32,8);fill(t,()=>bg);txt(t,s,Math.round(((w||32)-s.length*4+1)/2),2,fg);return t;}
function tSched(){srand(66);const t=mk(32,26);fill(t,(x,y,n)=>[232+n*10,232+n*10,226+n*10]);txt(t,'SHOWS',6,1,[200,40,36]);rect(t,5,7,22,1,[200,40,36]);
 txt(t,'12:00',6,9,[40,50,120]);txt(t,'3:00',8,15,[40,50,120]);txt(t,'6:00',8,21,[40,50,120]);rect(t,6,23,17,1,[200,40,36]);blotch(t,4,2,0.9);return t;}
function tKeys(){const t=mk(32,8);fill(t,(x)=>x%3===2?[90,90,96]:[236,236,230]);for(let x=0;x<32;x+=21)for(const o of[2,5,11,14,17])rect(t,x+o,0,2,5,[20,20,24]);return t;}
function tSoda(){srand(67);const t=mk(32,12);fill(t,(x,y,n)=>[28+n*8,28+n*8,34+n*8]);const C=[[200,30,30],[240,140,30],[60,190,70],[150,60,200]];
 for(let k=0;k<4;k++){rect(t,1+k*8,1,7,10,C[k]);rect(t,2+k*8,2,5,2,[255,250,235]);rect(t,3+k*8,6,3,3,[255,255,255,255]);}return t;}
function tMenu(){srand(68);const t=mk(48,24);fill(t,(x,y,n)=>[24+n*10,34+n*10,28+n*10]);txt(t,'MENU',17,1,[250,210,80]);
 txt(t,'PIZZA  2.50',2,8,[230,230,220]);txt(t,'SODA    .75',2,13,[230,230,220]);txt(t,'CAKE   1.25',2,18,[230,230,220]);blotch(t,6,3,0.85);return t;}
// the office wall calendar, October 1992: the nights already survived crossed out, tonight circled (night 1 = the 12th)
function texCalendar(n){srand(69);const t=mk(56,52),RD=[205,32,30];fill(t,(x,y,q)=>y<9?[176+q*10,38+q*8,34+q*8]:[236+q*8,232+q*8,220+q*8]);
 txt(t,'OCTOBER 1992',4,2,[255,240,220]);const W='SMTWTFS';for(let i=0;i<7;i++)txt(t,W[i],i*8+2,11,i?[90,90,96]:RD);rect(t,0,17,56,1,[200,196,186]);
 const today=11+n;for(let d=1;d<=31;d++){const k=d+3,c=k%7,x=c*8,y=19+Math.floor(k/7)*6.6|0,s=String(d);txt(t,s,x+(s.length<2?2:0),y,c?[50,50,56]:RD);
  if(d>=12&&d<today)for(let j=0;j<7;j++){px(t,x+j,y-1+j*0.9,RD);px(t,x+6-j,y-1+j*0.9,RD);}
  else if(d===today){for(let i=1;i<8;i++){px(t,x-1+i,y-2,RD);px(t,x-1+i,y+6,RD);}for(let j=1;j<8;j++){px(t,x-1,y-2+j,RD);px(t,x+7,y-2+j,RD);}}}
 blotch(t,5,2,0.9);return t;}
// the employee of the month plaque in the dining room: Dale, the night guard from Harold's tapes
function texEotm(){srand(70);const t=mk(32,46),GD=[236,196,90];fill(t,(x,y,q)=>[70+q*12,44+q*8,26+q*6]);
 txt(t,'EMPLOYEE',1,1,GD);txt(t,'OF THE',5,7,GD);txt(t,'MONTH',6,13,GD);rect(t,8,19,16,15,[200,196,186]);rect(t,9,20,14,13,[120,150,170]);
 ell(t,16,27,4,5,[222,176,140]);rect(t,11,21,10,3,[96,60,34]);rect(t,12,32,8,1,[40,60,120]);rect(t,10,31,12,2,[50,70,140]);px(t,14,26,[30,24,20]);px(t,18,26,[30,24,20]);rect(t,15,29,3,1,[150,80,70]);
 txt(t,'DALE',8,35,[250,240,220]);txt(t,'SEP 87',4,41,GD);return t;}
