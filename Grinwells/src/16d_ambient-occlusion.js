/* ================= AMBIENT OCCLUSION ================= */
// On CLEAR (WebGL2, full automatic resolution), corners, the floor along the walls, the gaps under and behind
// furniture and the mascots' joints get a little darker, the way light gets trapped there: screen-space ambient
// occlusion. A half-resolution pass rebuilds each pixel's position and normal from the scene's depth, checks 12 nearby
// points within AO_R metres, softens the result with a small blur, and postPass multiplies the picture by it.
const AO={want:false,on:false,t:null,b:null,k:0.8},AO_R=0.32;
const AO_FS=`precision highp float;uniform sampler2D uDepth;uniform vec2 uNF;uniform vec2 uTan;uniform vec2 uPx;uniform float uR;varying vec2 vUv;
vec3 vp(vec2 uv){float z=texture2D(uDepth,uv).r*2.0-1.0;float d=2.0*uNF.x*uNF.y/((uNF.y+uNF.x)-z*(uNF.y-uNF.x));return vec3((uv*2.0-1.0)*uTan*d,-d);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}
void main(){float raw=texture2D(uDepth,vUv).r;if(raw>0.9999){gl_FragColor=vec4(1.0);return;}
 vec3 P=vp(vUv);vec3 a=vp(vUv+vec2(uPx.x,0.0))-P,b=P-vp(vUv-vec2(uPx.x,0.0)),c=vp(vUv+vec2(0.0,uPx.y))-P,e=P-vp(vUv-vec2(0.0,uPx.y));
 vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
 float rad=uR/(-P.z)*0.5/uTan.y;if(rad<uPx.y*1.5){gl_FragColor=vec4(1.0);return;}
 float ang=ign(gl_FragCoord.xy)*6.2832,occ=0.0;
 for(int i=0;i<12;i++){float f=(float(i)+0.5)/12.0;float t=ang+float(i)*2.39996;vec2 o=vec2(cos(t),sin(t)*uTan.x/uTan.y)*rad*sqrt(f);
  vec3 v=vp(vUv+o)-P;float d=length(v)+0.0001;occ+=max(dot(N,v)/d-0.12,0.0)*(1.0-smoothstep(uR*0.6,uR*1.4,d));}
 gl_FragColor=vec4(vec3(clamp(1.0-occ/12.0*2.2,0.0,1.0)),1.0);}`;
let AOP=null;
if(GL2){try{AOP=mkProg(POST_VS,AO_FS,['aP'],['uDepth','uNF','uTan','uPx','uR']);}catch(e){console.warn('ambient occlusion is off:',e);AOP=null;}}
function aoTargets(){if(AO.t){freeTarget(AO.t);freeTarget(AO.b);AO.t=AO.b=null;}
 if(AOP&&FBO.dtex&&GFXK==='clear'&&GFXC.res&&RES_K>=1){const w=Math.ceil(RW/2),h=Math.ceil(RH/2);AO.t=mkTarget(w,h,false);AO.b=mkTarget(w,h,false);}}
function aoNote(o){AO.want=!!(AO.t&&o.realShadows);}
// after msResolve: AO into AO.t, blurred through AO.b back into AO.t (the bloom blur shader); returns whether there is one
function aoPass(){if(!AO.want)return false;AO.want=false;const u=AOP.u,w=AO.t.w,h=AO.t.h;
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,AO.t.fb);gl.viewport(0,0,w,h);gl.useProgram(AOP.p);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,FBO.dtex);gl.uniform1i(u.uDepth,0);
 gl.uniform2f(u.uNF,0.04,40);gl.uniform2f(u.uTan,1/PJ[0],1/PJ[5]);gl.uniform2f(u.uPx,1/RW,1/RH);gl.uniform1f(u.uR,AO_R);fsTri();
 gl.useProgram(BLP.p);gl.uniform1i(BLP.u.uS,0);
 gl.bindFramebuffer(gl.FRAMEBUFFER,AO.b.fb);gl.bindTexture(gl.TEXTURE_2D,AO.t.tex);gl.uniform2f(BLP.u.uDir,1/w,0);fsTri();
 gl.bindFramebuffer(gl.FRAMEBUFFER,AO.t.fb);gl.bindTexture(gl.TEXTURE_2D,AO.b.tex);gl.uniform2f(BLP.u.uDir,0,1/h);fsTri();
 return true;}
Object.defineProperty(window.__view,'ao',{get(){return AO;}});
// tests: window.__view.fullRes() puts the automatic resolution back to 100% and keeps it there (frame stepping in a
// headless browser looks slow to it)
window.__view.fullRes=()=>{RES_K=1;PERF.hold=true;resize();};
