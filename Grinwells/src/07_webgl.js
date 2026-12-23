/* ================= WEBGL ================= */
const glc=$('gl'),hcv=$('hud'),hctx=hcv.getContext('2d');
let gl=null;
// WebGL2 when the browser has it (three.js needs it, see 07b_three.js); the game's own shaders are WebGL1-style and run on either
{const A={antialias:false,alpha:false,depth:true,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'};
 try{gl=glc.getContext('webgl2',A)||glc.getContext('webgl',A)||glc.getContext('experimental-webgl');}catch(e){gl=null;}}
const GL2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext;
// The browser can take the graphics context away (a driver reset, a phone low on memory, a long time in the
// background). Rebuilding every GPU resource isn't worth it here: pause, explain, and reload on request (nights
// survived are saved; the night in progress restarts).
glc.addEventListener('webglcontextlost',e=>{e.preventDefault();try{if(STATE==='play'&&!paused)setPause(true);}catch(x){}
 let m=$('ctxlost');if(!m){m=document.createElement('div');m.id='ctxlost';
  m.style.cssText='position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(0,0,0,.86);color:#e6e2d6;font:16px/1.4 system-ui,sans-serif;text-align:center;padding:20px';
  m.innerHTML='<div style="font-size:20px;font-weight:700">The graphics stopped working</div><div style="max-width:30em;opacity:.85">The browser reset the 3D graphics (this can happen when the computer or phone runs low on memory). Your saved nights are kept; the night you were on starts again.</div>';
  const b=document.createElement('button');b.textContent='RELOAD';b.style.cssText='font:inherit;font-weight:700;padding:10px 22px;border-radius:8px;border:0;background:#e6e2d6;color:#111;cursor:pointer';b.onclick=()=>location.reload();m.appendChild(b);document.body.appendChild(m);}},false);
function fatal(msg){const e=$('err');e.textContent=msg;e.style.display='block';showOv('menu',true);['bNew','bCont','bHelp'].forEach(id=>{const b=$(id);if(b)b.disabled=true;});}
if(!gl){fatal("Your browser couldn't start WebGL, which this game needs for its 3D graphics. Try another browser, or turn on hardware acceleration.");return;}
const PREC=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
// Vertex: pos3 nrm3 uv2 col3 em1. em>0 = emissive, em<0 = shininess (specular amount).
// WebGL2: Gus and Mr. Grin are posed in the vertex shader (bone matrices uB, joints aJ, weights aW; 12b_skinned-models.js);
// WebGL1 still poses them on the CPU. SKIN_GLSL is shared with the shadow shader (15b_shadows.js).
const SKIN_GPU=GL2&&!/[?&]cpuskin/.test(location.search),SKIN_GLSL=SKIN_GPU?`attribute vec4 aJ;attribute vec4 aW;uniform vec4 uB[96];uniform float uSkin;
vec3 skp(vec3 p,float j){int k=int(j+0.5)*3;vec4 q=vec4(p,1.0);return vec3(dot(uB[k],q),dot(uB[k+1],q),dot(uB[k+2],q));}
vec3 skn(vec3 n,float j){int k=int(j+0.5)*3;return vec3(dot(uB[k].xyz,n),dot(uB[k+1].xyz,n),dot(uB[k+2].xyz,n));}
`:'';
// GL3 (WebGL2): the main shader and the flashlight beam's run as GLSL 3.00 (es3() converts a WebGL1-style shader). That
// gives them the graphics card's own shadow filtering (sampler2DShadow / samplerCubeShadow: each lookup compares the four
// nearest depth texels and blends the results: smooth shadow edges instead of stair steps, same cost) and the sharp-pixel
// texture filter on CLEAR (texPix). ?glsl1 keeps the old shaders; if the 3.00 one won't compile, GL3 goes false by itself.
let GL3=GL2&&!/[?&]glsl1/.test(location.search);
function es3(src,frag){src=src.replace(/\battribute\b/g,'in').replace(/\bvarying\b/g,frag?'in':'out');
 if(frag)src=src.replace(/\btexture(2D|Cube)\(/g,'texture(').replace(/\bgl_FragColor\b/g,'fragColor').replace(/\buniform /,'out vec4 fragColor;\nuniform ');
 return '#version 300 es\n'+src;}
const MAIN_VS=`attribute vec3 aPos;attribute vec3 aNrm;attribute vec2 aUV;attribute vec3 aCol;attribute float aEm;
uniform mat4 uVP;uniform mat4 uM;uniform vec2 uSnap;
varying vec3 vPos;varying vec3 vNrm;varying vec2 vUV;varying vec3 vCol;varying float vEm;
`+SKIN_GLSL+`void main(){vec3 pos=aPos,nrm=aNrm;`+(SKIN_GPU?`if(uSkin>0.5){pos=skp(aPos,aJ.x)*aW.x+skp(aPos,aJ.y)*aW.y+skp(aPos,aJ.z)*aW.z+skp(aPos,aJ.w)*aW.w;nrm=skn(aNrm,aJ.x)*aW.x+skn(aNrm,aJ.y)*aW.y+skn(aNrm,aJ.z)*aW.z+skn(aNrm,aJ.w)*aW.w;}`:'')+`
vec4 wp=uM*vec4(pos,1.0);vPos=wp.xyz;vNrm=(uM*vec4(nrm,0.0)).xyz;vUV=aUV;vCol=aCol;vEm=aEm;
vec4 cp=uVP*wp;if(uSnap.x>0.0&&cp.w>0.05){vec2 s=uSnap*0.5;cp.xy=floor(cp.xy/cp.w*s+0.5)/s*cp.w;}gl_Position=cp;}`;
// shadows (15b_shadows.js): 1 = lit, 0 = in shadow. Four taps around the point soften the edge; on GL3 each tap is
// itself a filtered 2x2 comparison (PCF), so the edge becomes a smooth ramp instead of five hard steps.
const SHADOW_GLSL=gl3=>gl3?`uniform highp sampler2DShadow uSM;uniform highp samplerCubeShadow uPC0;uniform highp samplerCubeShadow uPC1;uniform highp samplerCubeShadow uPC2;
float cubeSh(highp samplerCubeShadow t,vec3 d,vec2 nf){float z=max(abs(d.x),max(abs(d.y),abs(d.z)));float dz=((nf.y+nf.x)/(nf.y-nf.x)-2.0*nf.y*nf.x/((nf.y-nf.x)*z))*0.5+0.5;
 vec3 a=normalize(cross(d,abs(d.y)<0.9*length(d)?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)))*z*0.006;vec3 b=normalize(cross(d,a))*z*0.006;
 return (texture(t,vec4(d+a+b,dz))+texture(t,vec4(d+a-b,dz))+texture(t,vec4(d-a+b,dz))+texture(t,vec4(d-a-b,dz)))*0.25;}
float spotSh(vec3 p){vec4 q=uSMat*vec4(p,1.0);if(q.w<=0.0)return 1.0;vec3 m=q.xyz/q.w*0.5+0.5;if(m.x<0.0||m.x>1.0||m.y<0.0||m.y>1.0||m.z>1.0)return 1.0;float o=0.7/1024.0;
 return (texture(uSM,vec3(m.xy+vec2(-o,-o),m.z))+texture(uSM,vec3(m.xy+vec2(o,-o),m.z))+texture(uSM,vec3(m.xy+vec2(-o,o),m.z))+texture(uSM,vec3(m.xy+vec2(o,o),m.z)))*0.25;}
`:`uniform sampler2D uSM;uniform samplerCube uPC0;uniform samplerCube uPC1;uniform samplerCube uPC2;
float cubeSh(samplerCube t,vec3 d,vec2 nf){float z=max(abs(d.x),max(abs(d.y),abs(d.z)));float dz=((nf.y+nf.x)/(nf.y-nf.x)-2.0*nf.y*nf.x/((nf.y-nf.x)*z))*0.5+0.5;
 vec3 a=normalize(cross(d,abs(d.y)<0.9*length(d)?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)))*z*0.006;vec3 b=normalize(cross(d,a))*z*0.006;
 return (step(dz,textureCube(t,d+a+b).r)+step(dz,textureCube(t,d+a-b).r)+step(dz,textureCube(t,d-a+b).r)+step(dz,textureCube(t,d-a-b).r))*0.25;}
float spotSh(vec3 p){vec4 q=uSMat*vec4(p,1.0);if(q.w<=0.0)return 1.0;vec3 m=q.xyz/q.w*0.5+0.5;if(m.x<0.0||m.x>1.0||m.y<0.0||m.y>1.0||m.z>1.0)return 1.0;float o=0.7/1024.0;
 return (step(m.z,texture2D(uSM,m.xy+vec2(-o,-o)).r)+step(m.z,texture2D(uSM,m.xy+vec2(o,-o)).r)+step(m.z,texture2D(uSM,m.xy+vec2(-o,o)).r)+step(m.z,texture2D(uSM,m.xy+vec2(o,o)).r))*0.25;}
`;
// On CLEAR (GL3) pixel-art textures stay crisp, but each texel edge is blended over about one screen pixel (and the
// atlas is filtered: atlasFilter), so the texels don't crawl and shimmer as the view moves. uSharp turns it on.
// Glowing faces (screens, signs, the clock) keep hard pixels: their bright texels blended with dim ones clip to a
// coloured fringe in the bloom.
const SHARP_GLSL=gl3=>gl3?`uniform float uSharp;
vec4 texPix(vec2 uv){if(uSharp<0.5)return texture(uTex,uv);vec2 ts=vec2(textureSize(uTex,0)),p=uv*ts,w=max(fwidth(p),vec2(1e-5)),s=floor(p+0.5);
 return texture(uTex,(vEm>0.0?floor(p)+0.5:s+clamp((p-s)/w,-0.5,0.5))/ts);}
`:'';
const mainFS=gl3=>PREC+`uniform sampler2D uTex;uniform vec3 uAmb;uniform vec3 uLPos[16];uniform vec3 uLCol[16];uniform float uLRng[16];uniform int uNL;uniform int uNR;
uniform vec3 uSPos;uniform vec3 uSDir;uniform vec3 uSCol;uniform vec2 uSCone;uniform float uSRng;
uniform vec3 uRPos[3];uniform vec3 uRDir[3];uniform vec3 uRCol[3];
uniform vec3 uEye;uniform vec3 uFogC;uniform float uFogD;uniform vec4 uTint;uniform float uAlpha;uniform vec4 uFlat;uniform float uSil;uniform float uFade;
uniform mat4 uSMat;uniform float uSOn;
uniform vec4 uLBox;uniform int uLBI;uniform sampler2D uLV;uniform vec2 uLC[16];uniform vec2 uLVS;uniform int uPCI0;uniform int uPCI1;uniform int uPCI2;uniform vec2 uPNF0;uniform vec2 uPNF1;uniform vec2 uPNF2;
varying vec3 vPos;varying vec3 vNrm;varying vec2 vUV;varying vec3 vCol;varying float vEm;
`+SHADOW_GLSL(gl3)+SHARP_GLSL(gl3)+`
void main(){if(uFlat.a>0.0){gl_FragColor=uFlat;return;}
vec4 t=`+(gl3?'texPix(vUV)':'texture2D(uTex,vUV)')+`;vec3 alb=t.rgb*(uFade>0.5?vec3(vCol.g):vCol);vec3 base=alb*uTint.rgb;float em=max(vEm,0.0);float sp=max(-vEm,0.0);
vec3 n=normalize(vNrm);vec3 V=normalize(uEye-vPos);vec3 L=uAmb;vec3 S=vec3(0.0);
for(int i=0;i<16;i++){if(i>=uNL)break;vec3 d=uLPos[i]-vPos;float d2=dot(d,d);if(d2>=uLRng[i]*uLRng[i])continue;float dl=sqrt(d2)+0.0001;vec3 l=d/dl;float a=clamp(1.0-dl/uLRng[i],0.0,1.0);a*=a;if(i==uLBI){vec2 o2=max(uLBox.xy-vPos.xz,vPos.xz-uLBox.zw);a*=clamp(1.0-max(o2.x,o2.y)/0.6,0.0,1.0);if(a<=0.0)continue;}
 // the light's mask (16b_light-masks.js): no light where a wall stands between it and this point
 {vec2 lp=vPos.xz+n.xz*0.3;a*=dot(texture2D(uLV,vec2(lp.x*uLVS.x,(lp.y+uLC[i].x)*uLVS.y)),vec4(equal(vec4(uLC[i].y),vec4(0.0,1.0,2.0,3.0))));if(a<=0.0)continue;}float nd=max(dot(n,l),0.0);
 float sh=1.0;vec3 sp3=vPos+n*0.03-uLPos[i];if(i==uPCI0)sh=cubeSh(uPC0,sp3,uPNF0);else if(i==uPCI1)sh=cubeSh(uPC1,sp3,uPNF1);else if(i==uPCI2)sh=cubeSh(uPC2,sp3,uPNF2);
 L+=uLCol[i]*a*(nd*0.75*sh+0.25*(0.35+0.65*sh));if(sp>0.0)S+=uLCol[i]*a*nd*sh*pow(max(dot(n,normalize(l+V)),0.0),18.0);}
vec3 sd=vPos-uSPos;float sl=length(sd)+0.0001;vec3 sn=sd/sl;float ca=dot(sn,uSDir);float cone=smoothstep(uSCone.y,uSCone.x,ca);
float rr=clamp((1.0-ca)/max(1.0-uSCone.y,0.0001),0.0,1.0);
float ck=0.82+0.3*exp(-rr*rr*16.0)-0.16*smoothstep(0.38,0.46,rr)*(1.0-smoothstep(0.46,0.6,rr));
float sa=clamp(1.0-sl/uSRng,0.0,1.0);sa*=sa;float snd=max(dot(n,-sn),0.0);float ssh=(uSOn>0.5&&cone>0.0)?spotSh(vPos+n*0.02):1.0;
L+=uSCol*cone*ck*sa*(snd*0.8*ssh+0.2*(0.35+0.65*ssh));
if(sp>0.0)S+=uSCol*cone*sa*snd*ssh*pow(max(dot(n,normalize(V-sn)),0.0),30.0)*0.6;
// other players' torches (multiplayer); colour is zero when unused
for(int i=0;i<3;i++){if(i>=uNR)break;vec3 rd=vPos-uRPos[i];float rl=length(rd)+0.0001;vec3 rn=rd/rl;float rc=smoothstep(0.9,0.976,dot(rn,uRDir[i]));float ra=clamp(1.0-rl/12.0,0.0,1.0);L+=uRCol[i]*rc*ra*ra*(max(dot(n,-rn),0.0)*0.8+0.2);}
vec3 c=base*L+base*(em+uTint.a)+S*sp*step(0.0,dot(n,V));
if(uSil>0.0){float rim=pow(1.0-abs(dot(n,V)),2.5);c=mix(c,alb*em*2.6+vec3(0.2,0.22,0.28)*rim+vec3(0.01,0.01,0.014),uSil);}
float fd=length(vPos-uEye);c=mix(uFogC,c,exp(-uFogD*uFogD*fd*fd));gl_FragColor=vec4(c,uFade>0.5?vCol.r:(uAlpha<0.99?uAlpha:clamp(0.15+(em+uTint.a)*0.8,0.0,1.0)));}`;
const POST_VS=`attribute vec2 aP;varying vec2 vUv;void main(){vUv=aP*0.5+0.5;gl_Position=vec4(aP,0.0,1.0);}`;
const POST_FS=PREC+`uniform sampler2D uScene;uniform sampler2D uBloom;uniform vec2 uRes;uniform float uTime;uniform float uCam;uniform float uStatic;uniform float uRed;uniform float uGlitch;uniform float uGrain;uniform float uLevels;uniform float uBright;
uniform float uBloomK;uniform float uCA;uniform float uFear;uniform float uPulse;uniform float uPx;uniform float uMode;uniform float uDark;uniform float uHeat;uniform sampler2D uBeam;uniform float uBeamK;uniform sampler2D uAO;uniform float uAOK;
varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float b2(vec2 a){a=floor(a);return fract(a.x*0.5+a.y*a.y*0.75);}
float bayer(vec2 a){return b2(0.5*a)*0.25+b2(a);}
void main(){vec2 uv=vUv;vec2 fc=gl_FragCoord.xy;vec2 fq=floor(fc/uPx);float row=floor(uv.y*uRes.y/uPx);
if(uGlitch>0.0){float r=h(vec2(row,floor(uTime*24.0)));if(r<uGlitch*0.3)uv.x+=(h(vec2(row*1.7,floor(uTime*30.0)))-0.5)*0.2*uGlitch;}
if(uCam>0.5)uv.x+=sin(uv.y*50.0+uTime*4.0)*0.0012;
if(uHeat>0.0)uv+=vec2(sin(uv.y*34.0+uTime*3.1),cos(uv.x*27.0+uTime*2.6))*0.004*uHeat;
vec2 d=vUv-0.5;vec3 c;vec2 px=1.0/uRes;
// VHS: wobbling lines and a slow tracking band
float trk=0.0;if(uMode>0.5&&uMode<1.5&&uCam<0.5){float ln=floor(uv.y*240.0);uv.x+=(h(vec2(ln,floor(uTime*15.0)))-0.5)*0.0016+sin(uv.y*7.0+uTime*1.7)*0.0007;
 float by=fract(uTime/34.0)*4.5-0.3;trk=smoothstep(0.035,0.0,abs(uv.y-by));uv.x+=trk*(h(vec2(ln,floor(uTime*40.0)))-0.5)*0.03;}
// Camcorder: a little lens barrel
if(uMode>1.5&&uCam<0.5)uv=0.5+d*(0.97+0.09*dot(d,d));
if(uCA>0.0){vec2 o=d*uCA;c=vec3(texture2D(uScene,uv+o).r,texture2D(uScene,uv).g,texture2D(uScene,uv-o).b);}else c=texture2D(uScene,uv).rgb;
if(uMode>0.5&&uMode<1.5&&uCam<0.5){vec3 l=texture2D(uScene,uv-vec2(px.x*1.5,0.0)).rgb,r=texture2D(uScene,uv+vec2(px.x*1.5,0.0)).rgb;c=(l+c*2.0+r)*0.25;
 vec3 cr=texture2D(uScene,uv+vec2(px.x*4.0,0.0)).rgb,cb=texture2D(uScene,uv-vec2(px.x*4.0,0.0)).rgb;c.r=mix(c.r,cr.r,0.55);c.b=mix(c.b,cb.b,0.55);
 float lm=dot(c,vec3(0.3,0.59,0.11));c=mix(vec3(lm),c,0.82)*vec3(1.04,1.0,0.94)+0.012;c+=trk*(h(fc*0.37+fract(uTime)*17.0)*0.22);}
if(uMode>1.5&&uCam<0.5){vec3 n4=texture2D(uScene,uv+vec2(px.x,0.0)).rgb+texture2D(uScene,uv-vec2(px.x,0.0)).rgb+texture2D(uScene,uv+vec2(0.0,px.y)).rgb+texture2D(uScene,uv-vec2(0.0,px.y)).rgb;
 c=max(c+(c-n4*0.25)*0.7,0.0);float lm=dot(c,vec3(0.3,0.59,0.11));c=mix(c,vec3(lm)*vec3(0.92,1.02,1.0),0.25);}
if(uAOK>0.0)c*=mix(1.0,texture2D(uAO,uv).r,uAOK);c+=texture2D(uBloom,uv).rgb*uBloomK;if(uBeamK>0.0)c+=texture2D(uBeam,uv).rgb*uBeamK;
if(uCam>0.5){float l=pow(max(dot(c,vec3(0.3,0.59,0.11)),0.0),0.6)*1.05;float band=1.0+0.25*smoothstep(0.06,0.0,abs(fract(uv.y-uTime*0.12)-0.5));
l*=band*(mod(fq.y,2.0)<1.0?0.78:1.0);l+=(h(fq+fract(uTime)*91.0)-0.5)*(0.1+uStatic*1.3);
if(h(fq*1.31+fract(uTime*7.0)*13.0)<uStatic*0.45)l=h(fq.yx+fract(uTime));l*=1.0-dot(d,d)*0.9;c=vec3(l*0.82,l,l*0.78);}
else{float vs=1.7+uFear*1.5+uPulse*0.9+(uMode>1.5?0.9:0.0);float vig=clamp(1.0-dot(d*vec2(1.1,1.0),d)*vs,0.0,1.0);c*=vig;
 float lum=dot(c,vec3(0.3,0.59,0.11));c=mix(c,vec3(lum)*vec3(1.02,0.98,0.96),uFear*0.4);
 float e=clamp(length(d)*2.2-0.45,0.0,1.0)*uRed;c=mix(c,vec3(c.r*0.5+0.32,c.g*0.15,c.b*0.15),e);c+=(h(fc+fract(uTime)*57.0)-0.5)*uGrain;}
if(uHeat>0.0)c=mix(c,c*vec3(1.3,0.92,0.62)+vec3(0.05,0.015,0.0),uHeat*0.65);
if(uDark>0.0){vec2 dd=vUv-0.5;c*=clamp(1.0-uDark*(1.0+dot(dd,dd)*7.0)+(1.0-uDark)*0.0,0.0,1.0);}
c*=uBright;c=floor(c*uLevels+bayer(fq))/uLevels;gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);}`;
// Bloom: bright-pass + 4x downsample, then a separable blur at quarter resolution.
const BRIGHT_FS=PREC+`uniform sampler2D uS;uniform vec2 uTx;varying vec2 vUv;
// alpha holds how much a surface glows (emissive), so lit-but-plain surfaces barely bloom
void main(){vec4 s=texture2D(uS,vUv+uTx*vec2(-1.0,-1.0))+texture2D(uS,vUv+uTx*vec2(1.0,-1.0))+texture2D(uS,vUv+uTx*vec2(-1.0,1.0))+texture2D(uS,vUv+uTx*vec2(1.0,1.0));s*=0.25;
float m=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s.rgb*(smoothstep(0.2,0.65,s.a)*smoothstep(0.03,0.25,m)+0.12*smoothstep(0.9,1.0,m)),1.0);}`;
const BLUR_FS=PREC+`uniform sampler2D uS;uniform vec2 uDir;varying vec2 vUv;
void main(){vec3 c=texture2D(uS,vUv).rgb*0.227;c+=(texture2D(uS,vUv+uDir*1.3846).rgb+texture2D(uS,vUv-uDir*1.3846).rgb)*0.3162;c+=(texture2D(uS,vUv+uDir*3.2308).rgb+texture2D(uS,vUv-uDir*3.2308).rgb)*0.0703;gl_FragColor=vec4(c,1.0);}`;
// Dust motes: points that wrap around the viewer and only show inside the light cone.
const DUST_VS=`attribute vec3 aP;uniform mat4 uVP;uniform vec3 uCen;uniform float uT;uniform vec3 uSPos;uniform vec3 uSDir;uniform vec2 uSCone;uniform float uSRng;uniform float uPx;varying float vA;
void main(){vec3 q=aP*4.0+vec3(sin(uT*0.31+aP.y*40.0)*0.09,uT*(0.012+0.03*aP.z)-0.02*uT,cos(uT*0.27+aP.x*37.0)*0.09);
vec3 p=uCen+(fract((q-uCen)/4.0+0.5)-0.5)*4.0;vec3 sd=p-uSPos;float sl=length(sd)+0.0001;float cone=smoothstep(uSCone.y,uSCone.x,dot(sd/sl,uSDir));
float sa=clamp(1.0-sl/(uSRng*0.4),0.0,1.0);vA=cone*sa*sa*smoothstep(0.2,0.6,sl)*(0.4+0.6*fract(aP.x*91.7));
vec4 cp=uVP*vec4(p,1.0);if(vA<0.004){gl_Position=vec4(2.0,2.0,2.0,1.0);gl_PointSize=1.0;}else{gl_Position=cp;gl_PointSize=clamp(uPx/cp.w,1.0,3.0);}}`;
const DUST_FS=PREC+`uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol*vA,1.0);}`;
function mkProg(vs,fs,attrs,unis){const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
 const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));attrs.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const u={};for(const n of unis)u[n]=gl.getUniformLocation(p,n);return{p,u};}
let MP,PP,BRP,BLP,DUP;
const MP_ATTR=['aPos','aNrm','aUV','aCol','aEm','aJ','aW'],MP_UNI=['uSharp','uB[0]','uSkin','uVP','uM','uSnap','uTex','uAmb','uLPos[0]','uLCol[0]','uLRng[0]','uNL','uNR','uSPos','uSDir','uSCol','uSCone','uSRng','uRPos[0]','uRDir[0]','uRCol[0]','uEye','uFogC','uFogD','uTint','uAlpha','uFlat','uSil','uFade','uLBox','uLBI','uSM','uSMat','uSOn','uPC0','uPC1','uPC2','uPCI0','uPCI1','uPCI2','uPNF0','uPNF1','uPNF2','uLV','uLC[0]','uLVS'];
try{if(GL3)try{MP=mkProg(es3(MAIN_VS,false),es3(mainFS(true),true),MP_ATTR,MP_UNI);}catch(e){console.warn('GLSL 3.00 shader failed, using the WebGL1 one (hard shadow edges, plain pixels):',e);GL3=false;}
 if(!MP)MP=mkProg(MAIN_VS,mainFS(false),MP_ATTR,MP_UNI);
 PP=mkProg(POST_VS,POST_FS,['aP'],['uScene','uBloom','uRes','uTime','uCam','uStatic','uRed','uGlitch','uGrain','uLevels','uBright','uBloomK','uCA','uFear','uPulse','uPx','uMode','uDark','uHeat','uBeam','uBeamK','uAO','uAOK']);
 BRP=mkProg(POST_VS,BRIGHT_FS,['aP'],['uS','uTx']);BLP=mkProg(POST_VS,BLUR_FS,['aP'],['uS','uDir']);
 DUP=mkProg(DUST_VS,DUST_FS,['aP'],['uVP','uCen','uT','uSPos','uSDir','uSCone','uSRng','uPx','uCol']);}
catch(e){console.error(e);fatal("Your graphics driver couldn't compile this game's shaders. Try another browser.");return;}
const ATEX=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ATEX);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,ATL.S,ATL.S,0,gl.RGBA,gl.UNSIGNED_BYTE,ATL.d);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
// the sharp-pixel filter (texPix) needs the atlas filtered; other picture styles keep plain nearest pixels
let ATEX_LIN=false,SHARP_ON=true;
function atlasFilter(on){if(on===ATEX_LIN)return;ATEX_LIN=on;const f=on?gl.LINEAR:gl.NEAREST;gl.bindTexture(gl.TEXTURE_2D,ATEX);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);}
let creepyOn=false;
// put another version of an atlas texture in its place (with its gutter, 04_atlas.js)
function swapTex(n,v){const p=ATL.r[n].pix,g=atlasPix(ATL.px[n][v],p[0],p[1]);gl.bindTexture(gl.TEXTURE_2D,ATEX);gl.texSubImage2D(gl.TEXTURE_2D,0,p[0],p[1],g.w,g.h,gl.RGBA,gl.UNSIGNED_BYTE,g.d);}
function setCreepy(on){if(on===creepyOn)return;creepyOn=on;for(const n of['posterA','posterB','posterC','posterD'])swapTex(n,on?1:0);}
