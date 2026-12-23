/* ================= SHADOWS ================= */
// Real shadows on the CLEAR picture style (needs WebGL2): a depth map seen from the flashlight, and depth cube maps
// for the three room lights that matter most to what you're looking at (bright, near the camera, a real fixture).
// Everything solid casts them: the building, the props and doors, the mascots and the photo-scanned props. The main
// shader looks each lit point up in them (MAIN_FS); a point in shadow keeps a little of the light, so the sides of
// things facing away don't go pitch black. Only the player's own view gets them (not the camera feeds).
// Keeping it cheap: the building and the scanned props never move, so each light draws them into its own cached cube
// once; every frame that cache is copied in and only the things that can move (props, doors, mascots) are drawn on
// top, and only those within the light's reach and inside the face being drawn (each part has a bounding sphere,
// gBounds). They step down with the automatic resolution: below 85% only the flashlight casts shadows, below 55% none.
const SHD={ok:false,lv:0,S:1024,C:256,sm:null,smFb:null,spot:false,cubes:[],lights:[null,null,null],
 smat:new Float32Array(16),P4:new Float32Array(16),V4:new Float32Array(16),VP4:new Float32Array(16),prog:null,
 cx:0,cy:0,cz:0,cr:0,cm:0,cf:0,sdx:0,sdy:0,sdz:0,sca:0,ssa:0};
const SH_VS=`attribute vec3 aPos;uniform mat4 uVP;uniform mat4 uM;`+SKIN_GLSL+`void main(){vec3 p=aPos;`+(SKIN_GPU?`if(uSkin>0.5)p=skp(aPos,aJ.x)*aW.x+skp(aPos,aJ.y)*aW.y+skp(aPos,aJ.z)*aW.z+skp(aPos,aJ.w)*aW.w;`:'')+`gl_Position=uVP*(uM*vec4(p,1.0));}`;
const SH_FS=`precision mediump float;void main(){gl_FragColor=vec4(1.0);}`;
// the six faces of a cube map, as GL samples them: view direction, then up
const CUBE_FACES=[[1,0,0,0,-1,0],[-1,0,0,0,-1,0],[0,1,0,0,0,1],[0,-1,0,0,0,-1],[0,0,1,0,-1,0],[0,0,-1,0,-1,0]];
function lookAtM(o,ex,ey,ez,cx,cy,cz,ux,uy,uz){let fx=cx-ex,fy=cy-ey,fz=cz-ez,l=Math.hypot(fx,fy,fz);fx/=l;fy/=l;fz/=l;
 let sx=fy*uz-fz*uy,sy=fz*ux-fx*uz,sz=fx*uy-fy*ux;l=Math.hypot(sx,sy,sz);sx/=l;sy/=l;sz/=l;const vx=sy*fz-sz*fy,vy=sz*fx-sx*fz,vz=sx*fy-sy*fx;
 o[0]=sx;o[4]=sy;o[8]=sz;o[1]=vx;o[5]=vy;o[9]=vz;o[2]=-fx;o[6]=-fy;o[10]=-fz;o[3]=o[7]=o[11]=0;
 o[12]=-(sx*ex+sy*ey+sz*ez);o[13]=-(vx*ex+vy*ey+vz*ez);o[14]=fx*ex+fy*ey+fz*ez;o[15]=1;return o;}
// on GL3 (07_webgl.js) the maps compare in the texture unit (LEQUAL: 1 = lit) and blend the four nearest results (PCF)
const shParams=tgt=>{const f=GL3?gl.LINEAR:gl.NEAREST;gl.texParameteri(tgt,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(tgt,gl.TEXTURE_MAG_FILTER,f);gl.texParameteri(tgt,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(tgt,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 if(GL3){gl.texParameteri(tgt,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(tgt,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);}};
function shDepthFb(face,tex){const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,face,tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('shadow framebuffer incomplete');return fb;}
function shCube(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);for(let f=0;f<6;f++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,gl.DEPTH_COMPONENT24,SHD.C,SHD.C,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 shParams(gl.TEXTURE_CUBE_MAP);const fbs=[];for(let f=0;f<6;f++)fbs.push(shDepthFb(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,t));gl.bindTexture(gl.TEXTURE_CUBE_MAP,null);return{t,fbs,n:0.1,f:1,ver:-1};}
// On GL3 the main shader's shadow samplers must always find a depth texture set up for comparing: 1x1 stand-ins
// sit on units 3-6 whenever the real maps aren't bound (shadows off, the camera feeds, while the maps are drawn).
function shDummy(cube){const t=gl.createTexture(),tg=cube?gl.TEXTURE_CUBE_MAP:gl.TEXTURE_2D;gl.bindTexture(tg,t);
 for(let f=0;f<(cube?6:1);f++)gl.texImage2D(cube?gl.TEXTURE_CUBE_MAP_POSITIVE_X+f:gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,1,1,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);shParams(tg);gl.bindTexture(tg,null);return t;}
function shStandIns(){if(!SHD.d2)return;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,SHD.d2);for(let u=4;u<7;u++){gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_CUBE_MAP,SHD.dc);}gl.activeTexture(gl.TEXTURE0);}
if(GL3){SHD.d2=shDummy(false);SHD.dc=shDummy(true);shStandIns();}
if(GL2){try{
 SHD.prog=mkProg(SH_VS,SH_FS,['aPos','_n','_t','_c','_e','aJ','aW'],['uVP','uM','uB[0]','uSkin']);
 SHD.sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SHD.sm);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SHD.S,SHD.S,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);shParams(gl.TEXTURE_2D);SHD.smFb=shDepthFb(gl.TEXTURE_2D,SHD.sm);
 for(let k=0;k<3;k++)SHD.cubes.push(shCube());
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);SHD.ok=true;
}catch(e){console.warn('shadows are off:',e);SHD.ok=false;}}
// the main shader's shadow samplers live on units 3 (flashlight) and 4-6 (cubes); set once, so they never share a
// unit with the 2D texture on unit 0 even when shadows are off
gl.useProgram(MP.p);gl.uniform1i(MP.u.uSM,3);gl.uniform1i(MP.u.uPC0,4);gl.uniform1i(MP.u.uPC1,5);gl.uniform1i(MP.u.uPC2,6);
for(const k of['uPCI0','uPCI1','uPCI2'])gl.uniform1i(MP.u[k],-1);gl.uniform1f(MP.u.uSOn,0);gl.uniform1i(MP.u.uLBI,-1);
const SH_FX={bulb:1,tube:1,red:1,spot:1,lamp:1};
function shBegin(){gl.useProgram(SHD.prog.p);gl.enableVertexAttribArray(0);for(let i=1;i<5;i++)gl.disableVertexAttribArray(i);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3.0);}
function shFace(L,f){const F=CUBE_FACES[f];lookAtM(SHD.V4,L.x,L.h,L.z,L.x+F[0],L.h+F[1],L.z+F[2],F[3],F[4],F[5]);M4.mul(SHD.VP4,SHD.P4,SHD.V4);}
// Before anything goes into the scene buffer: decides what casts shadows this frame and renders the depth maps.
function shadowPass(o){SHD.lv=(SHD.ok&&o.realShadows&&GFXK==='clear')?(RES_K>=0.85?2:RES_K>=0.55?1:0):0;SHD.spot=false;SHD.lights.fill(null);if(!SHD.lv)return;
 if(GL3)shStandIns();else{for(let u=3;u<7;u++){gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(u===3?gl.TEXTURE_2D:gl.TEXTURE_CUBE_MAP,null);}gl.activeTexture(gl.TEXTURE0);}
 for(const n of PROPN)worldOf(n,IDM);for(const a of ANIMS)if(!a.hidden&&!a.noDraw)worldOf(a.mdl.root,IDM);
 shBegin();const s=o.spot;
 if(s&&Math.max(s.col[0],s.col[1],s.col[2])>0.05){const up=Math.abs(s.dy)>0.95?[1,0,0]:[0,1,0],half=Math.acos(clamp(s.co,-1,1))+0.08,th=Math.atan(Math.tan(half)*1.415);
  M4.persp(SHD.P4,2*half,1,0.05,s.rng);lookAtM(SHD.V4,s.x,s.y,s.z,s.x+s.dx,s.y+s.dy,s.z+s.dz,up[0],up[1],up[2]);M4.mul(SHD.smat,SHD.P4,SHD.V4);
  gl.bindFramebuffer(gl.FRAMEBUFFER,SHD.smFb);gl.viewport(0,0,SHD.S,SHD.S);gl.clear(gl.DEPTH_BUFFER_BIT);
  SHD.cx=s.x;SHD.cy=s.y;SHD.cz=s.z;SHD.cr=s.rng;SHD.cm=1;SHD.sdx=s.dx;SHD.sdy=s.dy;SHD.sdz=s.dz;SHD.sca=Math.cos(th);SHD.ssa=Math.sin(th);
  shStatic(SHD.smat);shDynamic(SHD.smat);SHD.spot=true;}
 if(SHD.lv>=2){
  // the three lights that matter most here: bright, close to the camera, in front of it rather than behind
  const cand=[];for(const L of LIGHTS){if(!SH_FX[L.fx]||!(L.cur>0.05))continue;const dx=L.x-VIEW.x,dy=L.h-VIEW.y,dz=L.z-VIEW.z,d=Math.hypot(dx,dy,dz);if(d>L.r+6)continue;
   if(L.box){const B=L.box;if(Math.hypot(Math.max(B[0]-VIEW.x,0,VIEW.x-B[2]),Math.max(B[1]-VIEW.z,0,VIEW.z-B[3]))>3)continue;}// a light kept to one room only matters near that room
  
   const ahead=(dx*VIEW.fx+dy*VIEW.fy+dz*VIEW.fz)/(d+0.001);cand.push([L.cur*(L.c[0]+L.c[1]+L.c[2])*(1-d/(L.r+6))*(1.1+0.4*ahead),L]);}
  cand.sort((a,b)=>b[0]-a[0]);
  for(let k=0;k<3&&k<cand.length;k++){const L=cand[k][1],cb=SHD.cubes[k];cb.n=0.1;cb.f=L.r;SHD.lights[k]=L;M4.persp(SHD.P4,Math.PI/2,1,cb.n,cb.f);gl.viewport(0,0,SHD.C,SHD.C);
   SHD.cx=L.x;SHD.cy=L.h;SHD.cz=L.z;SHD.cr=L.r;
   // this light's still things (building, scanned props), drawn once into its own cache; redrawn when more props load
   const sc=L.shc||(L.shc=shCube());
   if(sc.ver!==RP_VER){sc.ver=RP_VER;SHD.cm=0;for(let f=0;f<6;f++){shFace(L,f);gl.bindFramebuffer(gl.FRAMEBUFFER,sc.fbs[f]);gl.clear(gl.DEPTH_BUFFER_BIT);shStatic(SHD.VP4);}}
   SHD.cm=2;for(let f=0;f<6;f++){shFace(L,f);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,sc.fbs[f]);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,cb.fbs[f]);gl.blitFramebuffer(0,0,SHD.C,SHD.C,0,0,SHD.C,SHD.C,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,cb.fbs[f]);SHD.cf=f;shDynamic(SHD.VP4);}}}
 gl.disable(gl.POLYGON_OFFSET_FILL);gl.useProgram(MP.p);}
// is a sphere (world centre, radius) inside what is being drawn: the light's reach, then the flashlight's cone or the
// cube face (a 90-degree pyramid along one axis)
function shIn(x,y,z,r){const dx=x-SHD.cx,dy=y-SHD.cy,dz=z-SHD.cz,d=Math.hypot(dx,dy,dz);if(d-r>SHD.cr)return false;if(d<=r)return true;
 if(SHD.cm===1){const ax=dx*SHD.sdx+dy*SHD.sdy+dz*SHD.sdz,px=Math.sqrt(Math.max(0,d*d-ax*ax));return px*SHD.sca-ax*SHD.ssa<=r;}
 if(SHD.cm===2){const a=SHD.cf>>1,sg=SHD.cf&1?-1:1,v=[dx,dy,dz],m=sg*v[a],q=r*1.4143;return m-Math.abs(v[(a+1)%3])>-q&&m-Math.abs(v[(a+2)%3])>-q;}
 return true;}
function shStatic(vp){const u=SHD.prog.u;gl.uniformMatrix4fv(u.uVP,false,vp);
 gl.bindBuffer(gl.ARRAY_BUFFER,WVBO);gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);gl.uniformMatrix4fv(u.uM,false,IDM);gl.drawArrays(gl.TRIANGLES,0,WCOUNT);
 for(const id in RPK){const k=RPK[id];if(!k.shV)continue;gl.bindBuffer(gl.ARRAY_BUFFER,k.shV);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,k.shI);
  for(const m of k.mats){if(!shIn(m[12],m[13]+0.5,m[14],1.6))continue;gl.uniformMatrix4fv(u.uM,false,m);gl.drawElements(gl.TRIANGLES,k.m.ni,gl.UNSIGNED_SHORT,0);}}}
function shDynamic(vp){const u=SHD.prog.u;gl.uniformMatrix4fv(u.uVP,false,vp);
 gl.bindBuffer(gl.ARRAY_BUFFER,DVBO);gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);
 for(const n of PROPN)shadowTree(n);for(const a of ANIMS)if(!a.hidden&&!a.noDraw)shadowTree(a.mdl.root);}
function shadowTree(n){if(n.hide||n.noSh)return;const u=SHD.prog.u,g=n.g;
 if(g&&g.count&&!n.glass){let keep=true;if(g.br!==undefined){const w=n.wm,c=g.bc;
   keep=shIn(w[0]*c[0]+w[4]*c[1]+w[8]*c[2]+w[12],w[1]*c[0]+w[5]*c[1]+w[9]*c[2]+w[13],w[2]*c[0]+w[6]*c[1]+w[10]*c[2]+w[14],g.br*Math.hypot(w[0],w[1],w[2])+0.05);}
  if(keep){gl.uniformMatrix4fv(u.uM,false,n.wm);drawG(g);}}
 for(const k of n.kids)shadowTree(k);
 if(n.sk&&n.sk.ready){const sk=n.sk,w=n.wm,c=sk.bc;
  // skinned mascots out of this light's reach or this face are skipped like everything else (they used to be drawn
  // into all 18 cube faces every frame, wherever they stood: most of the frame's vertex work)
  if(c&&!shIn(w[0]*c[0]+w[4]*c[1]+w[8]*c[2]+w[12],w[1]*c[0]+w[5]*c[1]+w[9]*c[2]+w[13],w[2]*c[0]+w[6]*c[1]+w[10]*c[2]+w[14],sk.br*Math.hypot(w[0],w[1],w[2])))return;
  gl.uniformMatrix4fv(u.uM,false,n.wm);gl.bindBuffer(gl.ARRAY_BUFFER,sk.vbD);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,sk.ibo);
  if(sk.gpu)skinGPU(sk,n.wm,u,true);
  gl.drawElements(gl.TRIANGLES,sk.ni,gl.UNSIGNED_SHORT,0);if(sk.gpu)skinGPU(sk,null,u,false);gl.bindBuffer(gl.ARRAY_BUFFER,DVBO);gl.vertexAttribPointer(0,3,gl.FLOAT,false,48,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);}}
// After the lights are packed for the main shader: which packed light each cube belongs to, and the maps bound.
function shadowUniforms(nl,LPK){const u=MP.u;gl.uniform1f(u.uSOn,SHD.spot?1:0);if(SHD.spot)gl.uniformMatrix4fv(u.uSMat,false,SHD.smat);
 for(let k=0;k<3;k++){const L=SHD.lights[k];let idx=-1;if(L)for(let i=0;i<nl;i++)if(LPK[i]===L){idx=i;break;}gl.uniform1i(u['uPCI'+k],idx);
  if(idx>=0)gl.uniform2f(u['uPNF'+k],SHD.cubes[k].n,SHD.cubes[k].f);}
 shadowBind();}
function shadowBind(){if(!SHD.lv){if(GL3)shStandIns();return;}gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,SHD.sm);for(let k=0;k<3;k++){gl.activeTexture(gl.TEXTURE4+k);gl.bindTexture(gl.TEXTURE_CUBE_MAP,SHD.cubes[k].t);}gl.activeTexture(gl.TEXTURE0);}
