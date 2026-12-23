/* ================= RENDERER ================= */
const VP=new Float32Array(16),PJ=new Float32Array(16),VW=new Float32Array(16),RT4=new Float32Array(16),TMP=new Float32Array(16),SM=new Float32Array(16),IDM=M4.I(),DEFT=new Float32Array([1,1,1,0]);
const VIEW={x:0,y:0,z:0,fx:0,fy:0,fz:-1};
const LPOS=new Float32Array(48),LCOL=new Float32Array(48),LRNG=new Float32Array(16),GLASS=[];
const DUSTN=420,DUSTB=gl.createBuffer();{const d=new Float32Array(DUSTN*3);for(let i=0;i<d.length;i++)d[i]=Math.random();gl.bindBuffer(gl.ARRAY_BUFFER,DUSTB);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);}
function setCam(ex,ey,ez,yaw,pitch,fovY,roll){M4.persp(PJ,fovY,RW/RH,0.04,40);M4.view(VW,ex,ey,ez,yaw,pitch);if(roll){M4.trs(RT4,0,0,0,0,0,roll,1);M4.mul(VW,RT4,VW);}M4.mul(VP,PJ,VW);
 const cp=Math.cos(pitch);VIEW.x=ex;VIEW.y=ey;VIEW.z=ez;VIEW.fx=cp*Math.cos(yaw);VIEW.fy=Math.sin(pitch);VIEW.fz=cp*Math.sin(yaw);}
function bindVBO(b){gl.bindBuffer(gl.ARRAY_BUFFER,b);for(let i=0;i<5;i++)gl.enableVertexAttribArray(i);gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,48,12);gl.vertexAttribPointer(2,2,gl.FLOAT,false,48,24);gl.vertexAttribPointer(3,3,gl.FLOAT,false,48,32);gl.vertexAttribPointer(4,1,gl.FLOAT,false,48,44);}
const FACEPT={gus:MODELS.gus.face||[0,0.13,0.17],oph:[0,0.19,0.2],grin:MODELS.grin.face||[0,0.21,0.19],noo:[0,-0.055,0.14]};
function worldOf(n,pm){M4.trs(n.lm,n.p[0],n.p[1],n.p[2],n.r[1],n.r[0],n.r[2],n.s);M4.mul(n.wm,pm,n.lm);for(const k of n.kids)worldOf(k,n.wm);}
function xform(m,p){return[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];}
// mascots well behind the camera are skipped (with their shadows)
function inView(a){const r=a.mdl.root.p;return(r[0]-VIEW.x)*VIEW.fx+(r[2]-VIEW.z)*VIEW.fz>-1.3;}
function drawG(g){if(g.idx)gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,g.ifirst*4);else gl.drawArrays(gl.TRIANGLES,g.first,g.count);}
function drawTree(n,pm){M4.trs(n.lm,n.p[0],n.p[1],n.p[2],n.r[1],n.r[0],n.r[2],n.s);M4.mul(n.wm,pm,n.lm);if(n.hide)return;
 if(n.g&&n.g.count){if(n.glass)GLASS.push(n);else{gl.uniformMatrix4fv(MP.u.uM,false,n.wm);gl.uniform4fv(MP.u.uTint,n.tint||DEFT);drawG(n.g);}}
 for(const k of n.kids)drawTree(k,n.wm);
 if(n.sk)drawSkin(n);else if(n.rp)drawRP(n);}
// Planar shadows: each mascot gets a soft contact blob plus its silhouette projected onto the floor from the strongest nearby light.
function bestLight(a){let best=null,bv=0.03;const i=clamp(Math.floor(a.y),0,MH-1)*MW+clamp(Math.floor(a.x),0,MW-1);
 for(const L of LIGHTS){if(L.h<1.3||L.cur<0.05)continue;const v=L.map[i]*L.cur*(L.c[0]+L.c[1]+L.c[2]);if(v>bv){bv=v;best=L;}}return best?{L:best,v:bv}:null;}
function shadowMat(o,lx,ly,lz,h){const d=ly-h;o[0]=d;o[1]=0;o[2]=0;o[3]=0;o[4]=-lx;o[5]=-h;o[6]=-lz;o[7]=-1;o[8]=0;o[9]=0;o[10]=d;o[11]=0;o[12]=lx*h;o[13]=ly*h;o[14]=lz*h;o[15]=ly;return o;}
function drawShadowTree(n){if(n.hide)return;if(n.g&&n.g.count&&!n.glass){M4.mul(TMP,SM,n.wm);gl.uniformMatrix4fv(MP.u.uM,false,TMP);drawG(n.g);}for(const k of n.kids)drawShadowTree(k);if(n.sk){M4.mul(TMP,SM,n.wm);drawSkin(n,TMP);}}
function drawShadows(){const u=MP.u;gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LESS);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-3);
 for(const g of NET_AV){M4.trs(TMP,g.vx,g.fy+0.004,g.vz,0,0,0,0.6);gl.uniformMatrix4fv(u.uM,false,TMP);gl.uniform4f(u.uFlat,0,0,0,0.45);gl.drawArrays(gl.TRIANGLES,BLOB.first,BLOB.count);}
 for(const a of ANIMS){if(a.hidden||a.noDraw||!inView(a)||!visAt(a.x,a.y,1.6))continue;const r=a.mdl.root,fl=a.vy+0.004;
  M4.trs(TMP,r.p[0],fl,r.p[2],0,0,0,a.id==='oph'?0.9:1);gl.uniformMatrix4fv(u.uM,false,TMP);gl.uniform4f(u.uFlat,0,0,0,0.5);gl.drawArrays(gl.TRIANGLES,BLOB.first,BLOB.count);
  const b=SHD.lv>=2?null:bestLight(a);if(b){const L=b.L;shadowMat(SM,L.x,Math.max(L.h,fl+1.95),L.z,fl);gl.uniform4f(u.uFlat,0,0,0,clamp(b.v*0.9,0.12,0.5));drawShadowTree(r);}}
 gl.uniform4f(u.uFlat,0,0,0,0);gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);}
function drawDust(s){gl.useProgram(DUP.p);const u=DUP.u,k=0.2;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3f(u.uCen,VIEW.x,VIEW.y,VIEW.z);gl.uniform1f(u.uT,NOW%600);
 gl.uniform3f(u.uSPos,s.x,s.y,s.z);gl.uniform3f(u.uSDir,s.dx,s.dy,s.dz);gl.uniform2f(u.uSCone,s.ci,s.co);gl.uniform1f(u.uSRng,s.rng);gl.uniform1f(u.uPx,H*0.011);gl.uniform3f(u.uCol,s.col[0]*k,s.col[1]*k,s.col[2]*k);
 gl.bindBuffer(gl.ARRAY_BUFFER,DUSTB);for(let i=1;i<5;i++)gl.disableVertexAttribArray(i);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);gl.drawArrays(gl.POINTS,0,DUSTN);gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(MP.p);}
const LSTAT={n:0},LPK=[],LCAND=[];
function drawScene(o){const u=MP.u;
 if(VIS_ON)visCompute(2.15/Math.max(o.fog||0.05,0.01)+2);beamNote(o);aoNote(o);
 shadowPass(o);
 gl.bindFramebuffer(gl.FRAMEBUFFER,FBO.draw);gl.viewport(0,0,RW,RH);gl.clearColor(0.004,0.004,0.006,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);
 gl.useProgram(MP.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uAmb,o.amb);
 // Only the lights that can reach something visible go to the shader, packed at the front: not switched off, not
 // fogged out (everything past ~2.15/fog tiles is black) and not entirely behind the camera. Saves most of the
 // per-pixel lighting, since the building's other rooms are usually out of reach.
 const fc=2.15/Math.max(o.fog||0.05,0.01);let nl=0;
 LCAND.length=0;
 for(let k=0;k<LIGHTS.length;k++){const L=LIGHTS[k],m=L.cur*(o.lg||1.6);if(!(m>0.0005))continue;
  const dx=L.x-VIEW.x,dy=L.h-VIEW.y,dz=L.z-VIEW.z,e=Math.hypot(dx,dy,dz)-L.r;if(e>fc||dx*VIEW.fx+dy*VIEW.fy+dz*VIEW.fz<-L.r||!visLight(L))continue;L.ed=e;LCAND.push(L);}
 // the shader takes 16: if more are in reach, the ones whose light reaches closest to the camera win
 if(LCAND.length>16)LCAND.sort((p,q)=>p.ed-q.ed);
 for(let k=0;k<LCAND.length&&nl<16;k++){const L=LCAND[k],m=L.cur*(o.lg||1.6);
  LPK[nl]=L;LPOS[nl*3]=L.x;LPOS[nl*3+1]=L.h;LPOS[nl*3+2]=L.z;LCOL[nl*3]=L.c[0]*m;LCOL[nl*3+1]=L.c[1]*m;LCOL[nl*3+2]=L.c[2]*m;LRNG[nl]=L.r;nl++;}
 for(let k=nl;k<16;k++){LCOL[k*3]=LCOL[k*3+1]=LCOL[k*3+2]=0;LRNG[k]=0.001;}LSTAT.n=nl;
 {let bi=-1;for(let i=0;i<nl;i++)if(LPK[i].box){bi=i;const b=LPK[i].box;gl.uniform4f(u.uLBox,b[0],b[1],b[2],b[3]);break;}gl.uniform1i(u.uLBI,bi);}
 shadowUniforms(nl,LPK);lvUniforms(nl,LPK);gl.uniform3fv(u['uLPos[0]'],LPOS);gl.uniform3fv(u['uLCol[0]'],LCOL);gl.uniform1fv(u['uLRng[0]'],LRNG);gl.uniform1i(u.uNL,nl);
 {let nr=0;if(o.rs!==false)while(nr<3&&RSC[nr*3]>0)nr++;gl.uniform1i(u.uNR,nr);}
 const s=o.spot;if(s){gl.uniform3f(u.uSPos,s.x,s.y,s.z);gl.uniform3f(u.uSDir,s.dx,s.dy,s.dz);gl.uniform3fv(u.uSCol,s.col);gl.uniform2f(u.uSCone,s.ci,s.co);gl.uniform1f(u.uSRng,s.rng);}
 else{gl.uniform3f(u.uSPos,0,-50,0);gl.uniform3f(u.uSDir,0,-1,0);gl.uniform3f(u.uSCol,0,0,0);gl.uniform2f(u.uSCone,0.99,0.98);gl.uniform1f(u.uSRng,0.01);}
 gl.uniform3fv(u['uRPos[0]'],RSP);gl.uniform3fv(u['uRDir[0]'],RSD);gl.uniform3fv(u['uRCol[0]'],o.rs===false?RS0:RSC);
 gl.uniform3f(u.uEye,VIEW.x,VIEW.y,VIEW.z);gl.uniform3f(u.uFogC,0.004,0.004,0.006);gl.uniform1f(u.uFogD,o.fog);const snapW=GFXC.snap?RW:0,snapH=GFXC.snap?RH:0;gl.uniform2f(u.uSnap,snapW,snapH);gl.uniform1i(u.uTex,0);gl.uniform1f(u.uAlpha,1);gl.uniform4f(u.uFlat,0,0,0,0);gl.uniform1f(u.uSil,0);gl.uniform1f(u.uFade,0);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ATEX);{const sh=GL3&&SHARP_ON&&GFXK==='clear';atlasFilter(sh);gl.uniform1f(u.uSharp,sh?1:0);}
 bindVBO(WVBO);gl.uniformMatrix4fv(u.uM,false,IDM);gl.uniform4fv(u.uTint,DEFT);drawWorld(WCH.chunks);
 // soft seams between wall textures (alpha from the vertex colour; keeps the bloom alpha underneath)
 if(FCOUNT){bindVBO(FVBO);gl.uniform1f(u.uFade,1);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-2);
  gl.drawArrays(gl.TRIANGLES,0,FCOUNT);gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(u.uFade,0);}
 bindVBO(DVBO);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);GLASS.length=0;VSTAT.props=0;for(const n of PROPN){if(visNode(n)){drawTree(n,IDM);VSTAT.props++;}else worldOf(n,IDM);}
 gl.uniform2f(u.uSnap,0,0);VSTAT.mascots=0;for(const a of ANIMS){if(a.hidden||a.noDraw)continue;if(inView(a)&&visAt(a.x,a.y,1.2)){drawTree(a.mdl.root,IDM);VSTAT.mascots++;}else worldOf(a.mdl.root,IDM);}netDrawAvatars();drawStrings();gl.uniform2f(u.uSnap,snapW,snapH);
 if(o.shadows!==false)drawShadows();
 if(o.extra)o.extra();
 t3Draw(o,nl);
 if(GLASS.length){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(u.uAlpha,0.22);for(const n of GLASS){gl.uniformMatrix4fv(u.uM,false,n.wm);gl.uniform4fv(u.uTint,n.tint||DEFT);drawG(n.g);}gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(u.uAlpha,1);}
 if(s&&o.dust)drawDust(s);}
// Draw a mascot somewhere else as a black silhouette with glowing eyes (apparitions).
function drawSilhouette(id,x,y,vy,face){const m=MODELS[id],r=m.root,sp=r.p.slice(),sr=r.r.slice();
 withPose(m,mm=>phantomPose(mm,id),()=>{r.p[0]=x;r.p[1]=vy;r.p[2]=y;r.r[1]=Math.atan2(Math.cos(face),Math.sin(face));gl.uniform1f(MP.u.uSil,1);drawTree(r,IDM);gl.uniform1f(MP.u.uSil,0);});
 r.p[0]=sp[0];r.p[1]=sp[1];r.p[2]=sp[2];r.r[0]=sr[0];r.r[1]=sr[1];r.r[2]=sr[2];}
function fsTri(){gl.bindBuffer(gl.ARRAY_BUFFER,PBUF);for(let i=1;i<5;i++)gl.disableVertexAttribArray(i);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);gl.drawArrays(gl.TRIANGLES,0,3);}
function bloomPass(){msResolve();AO.on=aoPass();BEAM.on=beamPass();gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);
 gl.bindFramebuffer(gl.FRAMEBUFFER,BLM.a.fb);gl.viewport(0,0,BLM.w,BLM.h);gl.useProgram(BRP.p);gl.bindTexture(gl.TEXTURE_2D,FBO.tex);gl.uniform1i(BRP.u.uS,0);gl.uniform2f(BRP.u.uTx,1/RW,1/RH);fsTri();
 gl.useProgram(BLP.p);gl.uniform1i(BLP.u.uS,0);
 gl.bindFramebuffer(gl.FRAMEBUFFER,BLM.b.fb);gl.bindTexture(gl.TEXTURE_2D,BLM.a.tex);gl.uniform2f(BLP.u.uDir,1/BLM.w,0);fsTri();
 gl.bindFramebuffer(gl.FRAMEBUFFER,BLM.a.fb);gl.bindTexture(gl.TEXTURE_2D,BLM.b.tex);gl.uniform2f(BLP.u.uDir,0,1/BLM.h);fsTri();}
function postPass(o){bloomPass();const u=PP.u;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,RW,RH);gl.useProgram(PP.p);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,BLM.a.tex);gl.uniform1i(u.uBloom,1);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,BEAM.on?BEAMT.tex:null);gl.uniform1i(u.uBeam,2);gl.uniform1f(u.uBeamK,BEAM.on?BEAM.k:0);
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,AO.on?AO.t.tex:null);gl.uniform1i(u.uAO,3);gl.uniform1f(u.uAOK,AO.on?AO.k:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,FBO.tex);gl.uniform1i(u.uScene,0);
 gl.uniform2f(u.uRes,RW,RH);gl.uniform1f(u.uPx,RH/H);gl.uniform1f(u.uMode,GFXC.mode);gl.uniform1f(u.uTime,NOW%1000);gl.uniform1f(u.uCam,o.cam?1:0);gl.uniform1f(u.uStatic,o.st||0);gl.uniform1f(u.uRed,o.red||0);gl.uniform1f(u.uGlitch,o.glitch||0);
 gl.uniform1f(u.uGrain,(o.grain===undefined?0.035:o.grain)*GFXC.grain);gl.uniform1f(u.uLevels,GFXC.levels);gl.uniform1f(u.uBright,o.bright===undefined?1:o.bright);
 gl.uniform1f(u.uBloomK,o.bloom===undefined?0.85:o.bloom);gl.uniform1f(u.uCA,(o.ca===undefined?0.004:o.ca)*GFXC.ca);gl.uniform1f(u.uFear,o.fear||0);gl.uniform1f(u.uPulse,o.pulse||0);gl.uniform1f(u.uDark,o.dark||0);gl.uniform1f(u.uHeat,o.heat||0);
 fsTri();for(const k of[1,2,3]){gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,null);}gl.activeTexture(gl.TEXTURE0);}
function clearGL(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,RW,RH);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);}
function onScreen(x,y,z){const m=VP,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];return cw>0.05&&Math.abs(cx)<cw*1.03&&Math.abs(cy)<cw*1.05;}
