/* ================= SKINNED MASCOTS ================= */
// Gus and Mr. Grin are textured, skinned meshes from the local model pipeline (README: Mascot models). tools/make-models.js
// packs them into MODELPACK(). Each model's node tree uses the same joint names as the sculpted mascots, so every pose
// drives it unchanged; the mesh follows the nodes by CPU skinning (vertex = node world x inverse bind, 4 bones a vertex).
// Fixed nodes (forearm twist, palm flip) are part of the tree but skipped by rig(), so poses never touch them.
function buildSkinned(id,eyeCol,armOut){const pk=MODELPACK()[id];if(!pk)throw new Error('missing model '+id);
 const man=pk.m,root=nd(null,[0,0,0],[0,0,0],1),N={};
 for(const b of man.nodes){const n=nd(null,b.p.slice(),b.f?b.f.slice():[0,0,0]);if(b.f)n.fixed=true;N[b.n]=n;(b.par?N[b.par]:root).kids.push(n);}
 // small glowing glints in the eye sockets: the pose code drives their glow through eyes.tint[3]
 const ef=(MOUTH[id]||{}).eye||[0,0,0],eyes=nd(D(g=>{g.tex('white');for(const e of man.eyes)g.sph(e[0]-Math.sign(e[0])*ef[0],e[1]+ef[1],e[2]+ef[2],0.012,0.012,0.006,6,4,eyeCol,1);}));eyes.tint=[1,1,1,0];N.head.kids.push(eyes);
 const nb=man.skin.length,sk={id,man,nv:man.nv,ni:man.ni,bones:man.skin.map(s=>N[s]),ib:new Float32Array(man.ib),nb,M:new Float32Array(nb*12),last:new Float32Array(nb*12),ready:false,dirty:true};
 root.sk=sk;loadSkin(sk,pk);
 const arm=s=>{const fs=[];for(let i=0;N['arm'+s+'.f'+i];i++)fs.push(N['arm'+s+'.f'+i]);return{up:N['arm'+s+'.up'],fore:N['arm'+s+'.fore'],hand:N['arm'+s+'.hand'],fingers:fs};};
 const leg=s=>({th:N['leg'+s+'.th'],sh:N['leg'+s+'.sh']});
 const m={root,hips:N.hips,torso:N.torso,head:N.head,eyes,jaw:N.jaw,legL:leg('L'),legR:leg('R'),armL:arm('L'),armR:arm('R'),face:man.face};
 for(const k of['neck','neckA','neckB'])if(N[k])m[k]=N[k];
 // the meshes' wide hips and coats would swallow arms hanging straight down
 if(armOut){m.armL.up.rb=[0,0,-armOut];m.armR.up.rb=[0,0,armOut];}
 return rig(m);}
// The meshes are watertight, so a dropped jaw only stretched the skin over the mouth. MOUTH cuts it open where it's
// configured: inside the box (model space) the jaw/head weights are snapped to one side, triangles straddling the mouth
// line in front of z>cut are dropped, and the two open edges get a dark palate and mouth floor (fans from a point set back
// inside the head) with a row of teeth each, plus a throat ball behind. eye: glint nudge [inwards, up, forwards].
// uv: a plain light texel the new parts tint (the shader multiplies vertex colour by the texture).
const MOUTH={gus:{cut:0.175,y0:1.14,y1:1.25,uv:[0.535,0.16],eye:[0.005,-0.004,0.006],throat:[0,1.196,0.16,0.055,0.042,0.05],tooth:0.021}};
function mouthCut(man,mo,nv,P,N,W,J,S,idx){
 const hb=man.skin.indexOf('head')*12,jb=man.skin.indexOf('jaw')*12,ni=idx.length,inBox=i=>P[i*3+1]>mo.y0&&P[i*3+1]<mo.y1&&P[i*3+2]>mo.cut-0.012;
 const side=new Int8Array(nv);// 1 = jaw, 0 = head (after snapping), -1 untouched
 for(let i=0;i<nv;i++){side[i]=-1;let wj=0,wh=0;for(let k=0;k<4;k++){if(J[i*4+k]===jb)wj+=W[i*4+k];if(J[i*4+k]===hb)wh+=W[i*4+k];}
  if(!inBox(i)||wj+wh<0.5)continue;const to=wj>=0.5?jb:hb;W[i*4]=1;J[i*4]=to;for(let k=1;k<4;k++){W[i*4+k]=0;J[i*4+k]=0;}side[i]=to===jb?1:0;}
 // each straddling triangle goes whole to its majority side: its odd vertex is swapped for a copy on that side,
 // so the closed mouth is unchanged and opening splits the skin along the triangle edges (the seam)
 const keep=Array.from(idx),dup=new Map(),dupList=[],ek=(a,b)=>a<b?a*65536+b:b*65536+a,eSide=new Map();
 const copyOf=(v,sd)=>{const k=v*2+sd;let d=dup.get(k);if(d===undefined){d=nv+dupList.length;dupList.push([v,sd]);dup.set(k,d);}return d;};
 for(let t=0;t<ni;t+=3){const v=[idx[t],idx[t+1],idx[t+2]],sv=v.map(i=>side[i]);if(sv.some(q=>q<0))continue;
  const sum=sv[0]+sv[1]+sv[2],cz=(P[v[0]*3+2]+P[v[1]*3+2]+P[v[2]*3+2])/3;let ts=sum>=2?1:0;
  if(sum%3!==0&&cz>mo.cut){for(let e=0;e<3;e++)if(sv[e]!==ts)keep[t+e]=copyOf(v[e],ts);}else if(sum%3!==0)continue;
  for(let e=0;e<3;e++){const k=ek(v[e],v[(e+1)%3]);eSide.set(k,(eSide.get(k)||0)|(1<<ts));}}
 // seam edges: shared by a head triangle and a jaw triangle (only ones that both sit in the cut zone)
 const seam=[];for(const[k,m]of eSide)if(m===3){const a=Math.floor(k/65536),b=k%65536;if(P[a*3+2]>mo.cut-0.012&&P[b*3+2]>mo.cut-0.012)seam.push([a,b]);}
 const edges=[seam,seam];
 const nP=[],nN=[],nB=[],nC=[],nSp=[],nI=[],base=nv+dupList.length;
 const vert=(x,y,z,nx,ny,nz,bone,col,sp)=>{nP.push(x,y,z);const l=Math.hypot(nx,ny,nz)||1;nN.push(nx/l,ny/l,nz/l);nB.push(bone);nC.push(col);nSp.push(sp);return base+nP.length/3-1;};
 const tri=(p0,p1,p2,bone,col,sp)=>{const ux=p1[0]-p0[0],uy=p1[1]-p0[1],uz=p1[2]-p0[2],vx=p2[0]-p0[0],vy=p2[1]-p0[1],vz=p2[2]-p0[2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;nI.push(vert(...p0,nx,ny,nz,bone,col,sp),vert(...p1,nx,ny,nz,bone,col,sp),vert(...p2,nx,ny,nz,bone,col,sp));};
 const CAV=[0.2,0.045,0.045],FLOOR=[0.42,0.1,0.09],TOOTH=[1.5,1.38,1.05];
 for(const s of[0,1]){const E=edges[s];if(!E.length)continue;const bone=s?jb:hb,dir=s?1:-1;
  let cx=0,cy=0,cz=0,n=0;for(const[a,b]of E){cx+=P[a*3]+P[b*3];cy+=P[a*3+1]+P[b*3+1];cz+=P[a*3+2]+P[b*3+2];n+=2;}cx/=n;cy/=n;cz/=n;
  const C=[cx,cy+(s?-0.03:0.018),Math.min(cz,mo.cut)-0.02],col=s?FLOOR:CAV;
  for(const[a,b]of E){const pa=[P[a*3],P[a*3+1],P[a*3+2]],pb=[P[b*3],P[b*3+1],P[b*3+2]];
   const v0=vert(...pa,0,-dir,0,bone,col,0),v1=vert(...pb,0,-dir,0,bone,col,0),v2=vert(...C,0,-dir,0,bone,col,0);nI.push(v0,v1,v2);}
  // teeth: little pyramids pointing across the gap, spaced along the open edge, none in the corners
  const pts=[];for(const[a,b]of E){for(const v of[a,b])if(P[v*3+2]>mo.cut+0.012)pts.push([P[v*3],P[v*3+1],P[v*3+2]]);}
  const T=[];for(const p of pts)if(T.every(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>mo.tooth))T.push(p);
  for(const p of T){const ix=C[0]-p[0],iz=C[2]-p[2],il=Math.hypot(ix,iz)||1,bx=p[0]+ix/il*0.012,bz=p[2]+iz/il*0.012,by=p[1]-dir*0.003,h=0.009+0.006*(((p[0]*97+p[2]*61)%1+1)%1);
   const r=0.0038,q=[[bx-r,by,bz-r],[bx+r,by,bz-r],[bx+r,by,bz+r],[bx-r,by,bz+r]],tip=[bx,by+dir*h,bz];
   for(let k=0;k<4;k++)tri(q[k],q[(k+1)%4],tip,bone,TOOTH,0.5);}}
 // lining: a dark strip along the seam, its top on the head and its bottom on the jaw, set a little inside the teeth;
 // flat while the mouth is shut, it stretches into the mouth's side walls as the jaw drops (no seeing through the head)
 {let cx=0,cz=0;for(const[a,b]of seam){cx+=P[a*3]+P[b*3];cz+=P[a*3+2]+P[b*3+2];}cx/=seam.length*2||1;cz=Math.min(cz/(seam.length*2||1),mo.cut)-0.02;
  const ins=v=>{const x=P[v*3],z=P[v*3+2],dx=cx-x,dz=cz-z,l=Math.hypot(dx,dz)||1,k=Math.min(0.016,l*0.5);return[x+dx/l*k,P[v*3+1],z+dz/l*k,-dx/l,0,-dz/l];};
  for(const[a,b]of seam){const A=ins(a),B=ins(b),t0=vert(...A,hb,CAV,0),t1=vert(...B,hb,CAV,0),b0=vert(...A,jb,CAV,0),b1=vert(...B,jb,CAV,0);nI.push(t0,t1,b0,t1,b1,b0);}}
 // throat: a dark ball on the head, hidden inside the snout until the jaw drops
 if(mo.throat){const[tx,ty,tz,rx,ry,rz]=mo.throat,SEG=10,RNG=6;const ring=[];
  for(let i=0;i<=RNG;i++){const th=i/RNG*Math.PI,row=[];for(let j=0;j<=SEG;j++){const ph=j/SEG*Math.PI*2,nx=Math.sin(th)*Math.cos(ph),ny=Math.cos(th),nz=Math.sin(th)*Math.sin(ph);
   row.push(vert(tx+nx*rx,ty+ny*ry,tz+nz*rz,-nx,-ny,-nz,hb,CAV,0));}ring.push(row);}
  for(let i=0;i<RNG;i++)for(let j=0;j<SEG;j++)nI.push(ring[i][j],ring[i+1][j],ring[i][j+1],ring[i][j+1],ring[i+1][j],ring[i+1][j+1]);}
 const nd=dupList.length,nn=nP.length/3,tv=base+nn,P2=new Float32Array(tv*3),N2=new Float32Array(tv*3),W2=new Float32Array(tv*4),J2=new Uint16Array(tv*4),S2=new Float32Array(tv*6);
 P2.set(P);N2.set(N);W2.set(W);J2.set(J);S2.set(S);
 for(let i=0;i<nd;i++){const[v,sd]=dupList[i],o=nv+i;for(let c=0;c<3;c++){P2[o*3+c]=P[v*3+c];N2[o*3+c]=N[v*3+c];}for(let c=0;c<6;c++)S2[o*6+c]=S[v*6+c];W2[o*4]=1;J2[o*4]=sd?jb:hb;}
 P2.set(nP,base*3);N2.set(nN,base*3);
 for(let i=0;i<nn;i++){const v=base+i;W2[v*4]=1;J2[v*4]=nB[i];S2[v*6]=mo.uv[0];S2[v*6+1]=mo.uv[1];S2[v*6+2]=nC[i][0];S2[v*6+3]=nC[i][1];S2[v*6+4]=nC[i][2];S2[v*6+5]=-nSp[i];}
 const I2=new Uint16Array(keep.length+nI.length);I2.set(keep);I2.set(nI,keep.length);
 return{P:P2,N:N2,W:W2,J:J2,S:S2,idx:I2};}
function b64bytes(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
function loadSkin(sk,pk){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([70,62,54,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,ATEX);sk.tex=t;
 const img=new Image();img.onload=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.bindTexture(gl.TEXTURE_2D,ATEX);};
 img.src='data:image/jpeg;base64,'+pk.jpg;
 if(typeof DecompressionStream==='undefined'){console.error('This browser cannot unpack the mascot models (no DecompressionStream).');return;}
 new Response(new Blob([b64bytes(pk.mdl)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(buf=>skinBuffers(sk,buf)).catch(e=>console.error('model '+sk.id,e));}
function skinBuffers(sk,buf){const m=sk.man,nv=m.nv,ni=m.ni;let o=0;
 const pos=new Uint16Array(buf,o,nv*3);o+=nv*6;const uv=new Uint16Array(buf,o,nv*2);o+=nv*4;const idx=new Uint16Array(buf,o,ni);o+=ni*2;
 const nrm=new Int8Array(buf,o,nv*3);o+=nv*3;const jn=new Uint8Array(buf,o,nv*4);o+=nv*4;const wt=new Uint8Array(buf,o,nv*4);o+=nv*4;const sp=new Uint8Array(buf,o,nv);
 const P=new Float32Array(nv*3),Nn=new Float32Array(nv*3),W=new Float32Array(nv*4),J=new Uint16Array(nv*4),S=new Float32Array(nv*6);
 for(let i=0;i<nv;i++){for(let c=0;c<3;c++){P[i*3+c]=m.lo[c]+pos[i*3+c]/65535*(m.hi[c]-m.lo[c]);}
  const nx=nrm[i*3],ny=nrm[i*3+1],nz=nrm[i*3+2],nl=Math.hypot(nx,ny,nz)||1;Nn[i*3]=nx/nl;Nn[i*3+1]=ny/nl;Nn[i*3+2]=nz/nl;
  for(let k=0;k<4;k++){W[i*4+k]=wt[i*4+k]/255;J[i*4+k]=jn[i*4+k]*12;}
  S[i*6]=uv[i*2]/65535;S[i*6+1]=uv[i*2+1]/65535;S[i*6+2]=S[i*6+3]=S[i*6+4]=1;S[i*6+5]=-sp[i]/255;}
 const mo=MOUTH[sk.id];let IX=idx,PP=P,NN=Nn,WW=W,JJ=J,SS=S;
 if(mo&&mo.cut){const r=mouthCut(m,mo,nv,P,Nn,W,J,S,idx);IX=r.idx;PP=r.P;NN=r.N;WW=r.W;JJ=r.J;SS=r.S;sk.nv=PP.length/3;sk.ni=IX.length;}
 sk.P=PP;sk.N=NN;sk.W=WW;sk.J=JJ;sk.out=new Float32Array(sk.nv*6);
 // a bounding sphere around the rest pose (with room for raised arms), in the root's space: lets the shadow maps skip
 // a mascot that's out of a light's reach (15b_shadows.js)
 {const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<PP.length;i+=3)for(let c=0;c<3;c++){const v=PP[i+c];if(v<lo[c])lo[c]=v;if(v>hi[c])hi[c]=v;}
  sk.bc=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2];sk.br=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])*0.65;}
 sk.vbS=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbS);gl.bufferData(gl.ARRAY_BUFFER,SS,gl.STATIC_DRAW);
 sk.vbD=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.bufferData(gl.ARRAY_BUFFER,sk.out.byteLength,gl.DYNAMIC_DRAW);
 sk.ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sk.ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,IX,gl.STATIC_DRAW);
 if(typeof DIBO!=='undefined')gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);
 // WebGL2: the shader poses the mesh (SKIN_GPU, 07_webgl.js): vbD keeps the rest pose, vbJ holds each vertex's 4 bones
 // and weights, and drawSkin hands over the bone matrices (skinGPU) instead of re-skinning 20k+ vertices in JavaScript
 if(SKIN_GPU&&sk.nb<=32){const o=sk.out,nv=sk.nv;for(let i=0;i<nv;i++){o.set(sk.P.subarray(i*3,i*3+3),i*6);o.set(sk.N.subarray(i*3,i*3+3),i*6+3);}
  gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.bufferData(gl.ARRAY_BUFFER,o,gl.STATIC_DRAW);
  const jw=new Float32Array(nv*8);for(let i=0;i<nv;i++)for(let k=0;k<4;k++){jw[i*8+k]=sk.J[i*4+k]/12;jw[i*8+4+k]=sk.W[i*4+k];}
  sk.vbJ=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbJ);gl.bufferData(gl.ARRAY_BUFFER,jw,gl.STATIC_DRAW);sk.gpu=true;sk.pal=new Float32Array(sk.nb*12);}
 sk.ready=true;sk.dirty=true;}
// the bone matrices for the shader, relative to the model's root (like skinUpdate's), as 3 rows of 4 per bone
function skinPal(sk,rw){const a=rw,ib=sk.ib,P=sk.pal,s2=a[0]*a[0]+a[1]*a[1]+a[2]*a[2]||1;
 SKR[0]=a[0]/s2;SKR[1]=a[4]/s2;SKR[2]=a[8]/s2;SKR[4]=a[1]/s2;SKR[5]=a[5]/s2;SKR[6]=a[9]/s2;SKR[8]=a[2]/s2;SKR[9]=a[6]/s2;SKR[10]=a[10]/s2;
 SKR[12]=-(SKR[0]*a[12]+SKR[4]*a[13]+SKR[8]*a[14]);SKR[13]=-(SKR[1]*a[12]+SKR[5]*a[13]+SKR[9]*a[14]);SKR[14]=-(SKR[2]*a[12]+SKR[6]*a[13]+SKR[10]*a[14]);SKR[3]=SKR[7]=SKR[11]=0;SKR[15]=1;
 for(let b=0;b<sk.nb;b++){M4.mul(SKT,SKR,sk.bones[b].wm);const t=SKT,o=b*12;
  for(let c=0;c<4;c++){const x=ib[o+c*3],y=ib[o+c*3+1],z=ib[o+c*3+2],w=c===3?1:0;for(let r=0;r<3;r++)P[o+r*4+c]=t[r]*x+t[4+r]*y+t[8+r]*z+t[12+r]*w;}}}
// on: bone matrices into the program whose uniforms u are given, bones and weights on attributes 5 and 6; off: undo
function skinGPU(sk,rw,u,on){if(on){skinPal(sk,rw);gl.uniform4fv(u['uB[0]'],sk.pal);gl.uniform1f(u.uSkin,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbJ);gl.enableVertexAttribArray(5);gl.enableVertexAttribArray(6);gl.vertexAttribPointer(5,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(6,4,gl.FLOAT,false,32,16);}
 else{gl.disableVertexAttribArray(5);gl.disableVertexAttribArray(6);gl.uniform1f(u.uSkin,0);}}
// Skin into the model root's space: M_i = inverse(root world) x bone world x inverse bind. Skipped when no bone moved.
const SKR=new Float32Array(16),SKT=new Float32Array(16);
function skinUpdate(sk,rw){const a=rw,M=sk.M,ib=sk.ib;
 // inverse of the root's affine matrix (rotation and uniform scale)
 const s2=a[0]*a[0]+a[1]*a[1]+a[2]*a[2]||1;
 SKR[0]=a[0]/s2;SKR[1]=a[4]/s2;SKR[2]=a[8]/s2;SKR[4]=a[1]/s2;SKR[5]=a[5]/s2;SKR[6]=a[9]/s2;SKR[8]=a[2]/s2;SKR[9]=a[6]/s2;SKR[10]=a[10]/s2;
 SKR[12]=-(SKR[0]*a[12]+SKR[4]*a[13]+SKR[8]*a[14]);SKR[13]=-(SKR[1]*a[12]+SKR[5]*a[13]+SKR[9]*a[14]);SKR[14]=-(SKR[2]*a[12]+SKR[6]*a[13]+SKR[10]*a[14]);SKR[3]=SKR[7]=SKR[11]=0;SKR[15]=1;
 let same=!sk.dirty;
 for(let b=0;b<sk.nb;b++){M4.mul(SKT,SKR,sk.bones[b].wm);const t=SKT,o=b*12,q=ib;
  for(let c=0;c<4;c++){const x=q[o+c*3],y=q[o+c*3+1],z=q[o+c*3+2],w=c===3?1:0;
   for(let r=0;r<3;r++){const v=t[r]*x+t[4+r]*y+t[8+r]*z+t[12+r]*w;if(same&&Math.abs(v-sk.last[o+c*3+r])>1e-6)same=false;M[o+c*3+r]=v;}}}
 if(same)return;sk.last.set(M);sk.dirty=false;
 const P=sk.P,N=sk.N,W=sk.W,J=sk.J,out=sk.out,nv=sk.nv;
 for(let i=0;i<nv;i++){const i4=i*4;let w=W[i4],j=J[i4];
  let m0=M[j]*w,m1=M[j+1]*w,m2=M[j+2]*w,m3=M[j+3]*w,m4=M[j+4]*w,m5=M[j+5]*w,m6=M[j+6]*w,m7=M[j+7]*w,m8=M[j+8]*w,m9=M[j+9]*w,m10=M[j+10]*w,m11=M[j+11]*w;
  for(let k=1;k<4;k++){w=W[i4+k];if(w===0)break;j=J[i4+k];
   m0+=M[j]*w;m1+=M[j+1]*w;m2+=M[j+2]*w;m3+=M[j+3]*w;m4+=M[j+4]*w;m5+=M[j+5]*w;m6+=M[j+6]*w;m7+=M[j+7]*w;m8+=M[j+8]*w;m9+=M[j+9]*w;m10+=M[j+10]*w;m11+=M[j+11]*w;}
  const i3=i*3,x=P[i3],y=P[i3+1],z=P[i3+2],nx=N[i3],ny=N[i3+1],nz=N[i3+2],o=i*6;
  out[o]=m0*x+m3*y+m6*z+m9;out[o+1]=m1*x+m4*y+m7*z+m10;out[o+2]=m2*x+m5*y+m8*z+m11;
  out[o+3]=m0*nx+m3*ny+m6*nz;out[o+4]=m1*nx+m4*ny+m7*nz;out[o+5]=m2*nx+m5*ny+m8*nz;}
 gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.bufferSubData(gl.ARRAY_BUFFER,0,out);}
// Draws a skinned root (after drawTree has placed its nodes). shadowM: draw flat with that matrix, reusing this frame's skin.
// More than 8 tiles from the camera a mascot's pose is re-skinned every other frame (it still moves every frame: the
// skin is relative to its root); about 23k vertices each, so this matters on phones.
let SKF=0;
function drawSkin(n,shadowM){const sk=n.sk;if(!sk.ready)return;const u=MP.u;
 if(!sk.gpu&&!shadowM&&(SKF-(sk.lastF??-9)>=2||Math.hypot(n.wm[12]-VIEW.x,n.wm[14]-VIEW.z)<8)){skinUpdate(sk,n.wm);sk.lastF=SKF;}
 gl.uniformMatrix4fv(u.uM,false,shadowM||n.wm);if(!shadowM)gl.uniform4fv(u.uTint,n.tint||DEFT);
 gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
 gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbS);gl.vertexAttribPointer(2,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(3,3,gl.FLOAT,false,24,8);gl.vertexAttribPointer(4,1,gl.FLOAT,false,24,20);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sk.ibo);if(!shadowM)gl.bindTexture(gl.TEXTURE_2D,sk.tex);
 if(sk.gpu)skinGPU(sk,n.wm,u,true);
 gl.drawElements(gl.TRIANGLES,sk.ni,gl.UNSIGNED_SHORT,0);if(sk.gpu)skinGPU(sk,null,u,false);
 if(!shadowM)gl.bindTexture(gl.TEXTURE_2D,ATEX);bindVBO(DVBO);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);}
