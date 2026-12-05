/* ================= SKINNED MASCOTS ================= */
// Gus and Mr. Grin are textured, skinned meshes from the local model pipeline (README: Mascot models). tools/make-models.js
// packs them into MODELPACK(). Each model's node tree uses the same joint names as the sculpted mascots, so every pose
// drives it unchanged; the mesh follows the nodes by CPU skinning (vertex = node world x inverse bind, 4 bones a vertex).
// Fixed nodes (forearm twist, palm flip) are part of the tree but skipped by rig(), so poses never touch them.
function buildSkinned(id,eyeCol,armOut){const pk=MODELPACK()[id];if(!pk)throw new Error('missing model '+id);
 const man=pk.m,root=nd(null,[0,0,0],[0,0,0],1),N={};
 for(const b of man.nodes){const n=nd(null,b.p.slice(),b.f?b.f.slice():[0,0,0]);if(b.f)n.fixed=true;N[b.n]=n;(b.par?N[b.par]:root).kids.push(n);}
 // small glowing glints in the eye sockets: the pose code drives their glow through eyes.tint[3]
 const eyes=nd(D(g=>{g.tex('white');for(const e of man.eyes)g.sph(e[0],e[1],e[2],0.012,0.012,0.006,6,4,eyeCol,1);}));eyes.tint=[1,1,1,0];N.head.kids.push(eyes);
 const nb=man.skin.length,sk={id,man,bones:man.skin.map(s=>N[s]),ib:new Float32Array(man.ib),nb,M:new Float32Array(nb*12),last:new Float32Array(nb*12),ready:false,dirty:true};
 root.sk=sk;loadSkin(sk,pk);
 const arm=s=>{const fs=[];for(let i=0;N['arm'+s+'.f'+i];i++)fs.push(N['arm'+s+'.f'+i]);return{up:N['arm'+s+'.up'],fore:N['arm'+s+'.fore'],hand:N['arm'+s+'.hand'],fingers:fs};};
 const leg=s=>({th:N['leg'+s+'.th'],sh:N['leg'+s+'.sh']});
 const m={root,hips:N.hips,torso:N.torso,head:N.head,eyes,jaw:N.jaw,legL:leg('L'),legR:leg('R'),armL:arm('L'),armR:arm('R'),face:man.face};
 for(const k of['neck','neckA','neckB'])if(N[k])m[k]=N[k];
 // the meshes' wide hips and coats would swallow arms hanging straight down
 if(armOut){m.armL.up.rb=[0,0,-armOut];m.armR.up.rb=[0,0,armOut];}
 return rig(m);}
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
 sk.P=P;sk.N=Nn;sk.W=W;sk.J=J;sk.out=new Float32Array(nv*6);
 sk.vbS=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbS);gl.bufferData(gl.ARRAY_BUFFER,S,gl.STATIC_DRAW);
 sk.vbD=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.bufferData(gl.ARRAY_BUFFER,sk.out.byteLength,gl.DYNAMIC_DRAW);
 sk.ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sk.ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 if(typeof DIBO!=='undefined')gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);
 sk.ready=true;sk.dirty=true;}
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
 const P=sk.P,N=sk.N,W=sk.W,J=sk.J,out=sk.out,nv=sk.man.nv;
 for(let i=0;i<nv;i++){const i4=i*4;let w=W[i4],j=J[i4];
  let m0=M[j]*w,m1=M[j+1]*w,m2=M[j+2]*w,m3=M[j+3]*w,m4=M[j+4]*w,m5=M[j+5]*w,m6=M[j+6]*w,m7=M[j+7]*w,m8=M[j+8]*w,m9=M[j+9]*w,m10=M[j+10]*w,m11=M[j+11]*w;
  for(let k=1;k<4;k++){w=W[i4+k];if(w===0)break;j=J[i4+k];
   m0+=M[j]*w;m1+=M[j+1]*w;m2+=M[j+2]*w;m3+=M[j+3]*w;m4+=M[j+4]*w;m5+=M[j+5]*w;m6+=M[j+6]*w;m7+=M[j+7]*w;m8+=M[j+8]*w;m9+=M[j+9]*w;m10+=M[j+10]*w;m11+=M[j+11]*w;}
  const i3=i*3,x=P[i3],y=P[i3+1],z=P[i3+2],nx=N[i3],ny=N[i3+1],nz=N[i3+2],o=i*6;
  out[o]=m0*x+m3*y+m6*z+m9;out[o+1]=m1*x+m4*y+m7*z+m10;out[o+2]=m2*x+m5*y+m8*z+m11;
  out[o+3]=m0*nx+m3*ny+m6*nz;out[o+4]=m1*nx+m4*ny+m7*nz;out[o+5]=m2*nx+m5*ny+m8*nz;}
 gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.bufferSubData(gl.ARRAY_BUFFER,0,out);}
// Draws a skinned root (after drawTree has placed its nodes). shadowM: draw flat with that matrix, reusing this frame's skin.
function drawSkin(n,shadowM){const sk=n.sk;if(!sk.ready)return;const u=MP.u;
 if(!shadowM)skinUpdate(sk,n.wm);
 gl.uniformMatrix4fv(u.uM,false,shadowM||n.wm);if(!shadowM)gl.uniform4fv(u.uTint,n.tint||DEFT);
 gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
 gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbS);gl.vertexAttribPointer(2,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(3,3,gl.FLOAT,false,24,8);gl.vertexAttribPointer(4,1,gl.FLOAT,false,24,20);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sk.ibo);if(!shadowM)gl.bindTexture(gl.TEXTURE_2D,sk.tex);
 gl.drawElements(gl.TRIANGLES,sk.man.ni,gl.UNSIGNED_SHORT,0);
 if(!shadowM)gl.bindTexture(gl.TEXTURE_2D,ATEX);bindVBO(DVBO);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);}
