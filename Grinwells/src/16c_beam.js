/* ================= FLASHLIGHT BEAM ================= */
// On CLEAR (WebGL2) the flashlight lights up the dusty air: a quarter-resolution pass marches 16 steps along each view
// ray, up to the first surface (scene depth) or the torch's reach, adding the torch's light where a step is inside its
// cone, scaled by distance and fog, and dark where the torch's shadow map says something is in the way, so furniture
// and the mascots cut shafts into the haze. postPass adds it (BEAM_K sets how strong). Only the player's own view.
const BEAM={want:false,s:null,fog:0.05,k:1,err:0};
// (on GL3, 07_webgl.js, it runs as GLSL 3.00 and reads the torch's shadow map through a filtering shadow sampler)
const BEAM_FS=`precision highp float;uniform sampler2D uDepth;`+(GL3?'uniform highp sampler2DShadow uSM;':'uniform sampler2D uSM;')+`uniform mat4 uSMat;uniform float uSOn;
uniform vec3 uEye;uniform vec3 uFwd;uniform vec3 uRt;uniform vec3 uUp;uniform vec2 uNF;uniform vec3 uSPos;uniform vec3 uSDir;uniform vec3 uSCol;uniform vec2 uSCone;uniform float uSRng;uniform float uFogD;uniform float uT;
varying vec2 vUv;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}
void main(){float z=texture2D(uDepth,vUv).r*2.0-1.0;float vz=2.0*uNF.x*uNF.y/((uNF.y+uNF.x)-z*(uNF.y-uNF.x));
 vec2 nd=vUv*2.0-1.0;vec3 rd=uFwd+uRt*nd.x+uUp*nd.y;float len=min(vz*length(rd),uSRng);rd=normalize(rd);
 float st=len/16.0,j=ign(gl_FragCoord.xy+fract(uT*7.0)*97.0);vec3 acc=vec3(0.0);
 for(int i=0;i<16;i++){float t=st*(float(i)+j);vec3 p=uEye+rd*t;vec3 sd=p-uSPos;float sl=length(sd)+0.0001;
  float c=smoothstep(uSCone.y,uSCone.x,dot(sd/sl,uSDir));if(c<=0.0)continue;
  float a=clamp(1.0-sl/uSRng,0.0,1.0);a*=a;float sh=1.0;
  if(uSOn>0.5){vec4 q=uSMat*vec4(p,1.0);if(q.w>0.0){vec3 m=q.xyz/q.w*0.5+0.5;if(m.x>0.0&&m.x<1.0&&m.y>0.0&&m.y<1.0&&m.z<1.0)sh=`+(GL3?'texture(uSM,vec3(m.xy,m.z-0.002))':'step(m.z,texture2D(uSM,m.xy).r+0.002)')+`;}}
  acc+=vec3(c*a*sh*exp(-uFogD*uFogD*t*t)*smoothstep(0.15,0.6,sl));}
 gl_FragColor=vec4(uSCol*acc*st*0.016,1.0);}`;
let BMP=null;
if(GL2){try{BMP=mkProg(GL3?es3(POST_VS,false):POST_VS,GL3?es3(BEAM_FS,true):BEAM_FS,['aP'],['uDepth','uSM','uSMat','uSOn','uEye','uFwd','uRt','uUp','uNF','uSPos','uSDir','uSCol','uSCone','uSRng','uFogD','uT']);}catch(e){console.warn('flashlight beam is off:',e);BMP=null;}}
// drawScene: remember whether this frame gets a beam (the player's view on CLEAR with the torch on)
function beamNote(o){const s=o.spot;BEAM.want=!!(BMP&&BEAMT&&FBO.dtex&&o.realShadows&&s&&GFXK==='clear'&&Math.max(s.col[0],s.col[1],s.col[2])>0.05);BEAM.s=s;BEAM.fog=o.fog||0.05;}
// after msResolve (scene colour and depth ready): render the beam into BEAMT; returns whether there is one this frame
function beamPass(){if(!BEAM.want)return false;BEAM.want=false;const s=BEAM.s,u=BMP.u;
 gl.bindFramebuffer(gl.FRAMEBUFFER,BEAMT.fb);gl.viewport(0,0,BEAMT.w,BEAMT.h);gl.useProgram(BMP.p);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,FBO.dtex);gl.uniform1i(u.uDepth,0);
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,SHD.spot?SHD.sm:(SHD.d2||null));gl.uniform1i(u.uSM,3);gl.uniform1f(u.uSOn,SHD.spot?1:0);if(SHD.spot)gl.uniformMatrix4fv(u.uSMat,false,SHD.smat);
 // camera basis from the view matrix (rows: right, up, -forward), scaled by the projection's half-angle tangents
 const tx=1/PJ[0],ty=1/PJ[5];gl.uniform3f(u.uEye,VIEW.x,VIEW.y,VIEW.z);gl.uniform3f(u.uFwd,-VW[2],-VW[6],-VW[10]);gl.uniform3f(u.uRt,VW[0]*tx,VW[4]*tx,VW[8]*tx);gl.uniform3f(u.uUp,VW[1]*ty,VW[5]*ty,VW[9]*ty);
 gl.uniform2f(u.uNF,0.04,40);gl.uniform3f(u.uSPos,s.x,s.y,s.z);gl.uniform3f(u.uSDir,s.dx,s.dy,s.dz);gl.uniform3fv(u.uSCol,s.col);gl.uniform2f(u.uSCone,s.ci,s.co);gl.uniform1f(u.uSRng,s.rng);
 gl.uniform1f(u.uFogD,BEAM.fog);gl.uniform1f(u.uT,NOW%100);fsTri();
 if(window.__beamDebug)BEAM.err=gl.getError();gl.activeTexture(gl.TEXTURE0);return true;}
Object.defineProperty(window.__view,'beam',{get(){return BEAM;}});
Object.defineProperty(window.__view,'gl3',{get(){return GL3;}});   // GLSL 3.00 shaders: smooth shadows, sharp pixels (07_webgl.js)
Object.defineProperty(window.__view,'sharp',{get(){return SHARP_ON;},set(v){SHARP_ON=!!v;}});
Object.defineProperty(window.__view,'fbo',{get(){const st=fb=>{if(!fb)return null;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);const s=gl.checkFramebufferStatus(gl.FRAMEBUFFER);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return s;};
 return{ms:FBO.ms?{s:FBO.ms.s,status:st(FBO.ms.fb),cs:(gl.bindRenderbuffer(gl.RENDERBUFFER,FBO.ms.cr),gl.getRenderbufferParameter(gl.RENDERBUFFER,gl.RENDERBUFFER_SAMPLES)),ds:(gl.bindRenderbuffer(gl.RENDERBUFFER,FBO.ms.dr),gl.getRenderbufferParameter(gl.RENDERBUFFER,gl.RENDERBUFFER_SAMPLES))}:null,main:st(FBO.fb),beam:BEAMT?st(BEAMT.fb):null,res:RES_K,RW,RH};}});
