/* The picture, between the scene and the screen. High and Ultra draw the scene into a texture first and then add contact
   shadows, fog that light shines through, glow, colour and grain. Low draws straight to the screen.
   One frame: solid things -> a half-size copy (`behind`: what the sea bends and mirrors) -> the sea, rain and sparks ->
   your hands -> contact shadows and fog at half size -> glow -> the screen. */
'use strict';
const FS_VERT = 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
// shared bits: distance from the depth buffer, a 4x4 pattern that a 4x4 blur removes again
const FS_LIB = `in vec2 vUv; out vec4 o; uniform vec2 uNF;
  float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
  float bay(vec2 p){ ivec2 q=ivec2(p)&3; const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (B[q.x+q.y*4]+.5)/16.; }`;
const noise3 = () => {   // a cloud of soft noise that repeats, for fog: r is lumpy, g is finer
  const N = 32, d = new Uint8Array(N * N * N * 2), r = rng(77), lat = P => { const a = new Float32Array(P * P * P); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y, z) => { x *= P / N; y *= P / N; z *= P / N; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k), g = (A, B, C) => a[(A % P) + (B % P) * P + (C % P) * P * P]; return lerp(lerp(lerp(g(i, j, k), g(i + 1, j, k), u), lerp(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), lerp(lerp(g(i, j, k + 1), g(i + 1, j, k + 1), u), lerp(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w); }; };
  const a = lat(4), b = lat(8), c = lat(16), e = lat(8), f = lat(16); for (let z = 0, q = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { d[q++] = 255 * clamp((a(x, y, z) * 0.55 + b(x, y, z) * 0.3 + c(x, y, z) * 0.15 - 0.5) * 1.5 + 0.5, 0, 1); d[q++] = 255 * clamp((e(x, y, z) * 0.6 + f(x, y, z) * 0.4 - 0.5) * 1.5 + 0.5, 0, 1); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
};
const Gfx = {
  on: false, ultra: false, rt: {}, w: 0, h: 0, look: { fog: 0, mist: 0, haze: 0, drops: 0, blur: 0 },
  can: () => !!renderer.isWebGLRenderer && renderer.capabilities.maxSamples > 0 && !!renderer.extensions.get('EXT_color_buffer_float'),
  // ---- setting up ----
  init() {
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), nf = { value: new THREE.Vector2(camera.near, camera.far) };
    const pass = (frag, uniforms = {}, defines = {}, add) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: FS_LIB + frag, uniforms: Object.assign({ uNF: nf }, uniforms), defines, depthTest: false, depthWrite: false, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), q = new THREE.Mesh(tri, m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q); s.matrixWorldAutoUpdate = false; return { m, u: m.uniforms, to(rt) { renderer.setRenderTarget(rt); renderer.render(s, cam); } }; };
    const T = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: V(0, 0, 0) }), v4 = () => ({ value: new THREE.Vector4() }), f = v => ({ value: v });
    this.p = {
      copy: pass(`uniform sampler2D tC,tD; void main(){ o=vec4(min(texture(tC,vUv).rgb,vec3(40.)),lin(texture(tD,vUv).r)); }`, { tC: T(), tD: T() }),
      // contact shadows: how much of the space above each point is filled. r: light left, g: distance
      ao: pass(`uniform sampler2D tD; uniform vec2 uTan; uniform float uPx; 
        float Z(ivec2 p){ return lin(texelFetch(tD,p,0).r); }
        vec3 P(vec2 uv,float z){ return vec3((uv*2.-1.)*uTan,-1.)*z; }
        void main(){ ivec2 S=textureSize(tD,0), c=min(ivec2(gl_FragCoord.xy)*2,S-1); vec2 px=1./vec2(S); float z=Z(c); if(z<.09||z>90.){ o=vec4(1.,z,0.,1.); return; }
          vec2 uv=(vec2(c)+.5)*px; vec3 p=P(uv,z), a=P(uv+vec2(px.x*2.,0.),Z(min(c+ivec2(2,0),S-1)))-p, b=p-P(uv-vec2(px.x*2.,0.),Z(max(c-ivec2(2,0),ivec2(0)))), e=P(uv+vec2(0.,px.y*2.),Z(min(c+ivec2(0,2),S-1)))-p, f=p-P(uv-vec2(0.,px.y*2.),Z(max(c-ivec2(0,2),ivec2(0))));
          vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f)); float R=.55+z*.016, R2=R*R, r=clamp(R*uPx/z,4.,70.), ph=bay(gl_FragCoord.xy)*6.2832, s=0.;
          for(int i=0;i<AO_N;i++){ float k=(float(i)+.5)/float(AO_N), t=k*6.2832*5.+ph; vec2 q=uv+vec2(cos(t),sin(t))*k*r*px; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; float zq=lin(textureLod(tD,q,0.).r); if(zq<.09) continue; vec3 v=P(q,zq)-p; float vv=dot(v,v), w=max(R2-vv,0.); s+=w*w*w*max(0.,(dot(v,n)-.015-.0022*z)/(vv+.012)); }
          float A=clamp(1.-s*5.*1.25/(R2*R2*R2*float(AO_N)),0.,1.); o=vec4(mix(A,1.,smoothstep(45.,90.,z)),z,0.,1.); }`, { tD: T(), uTan: v2(), uPx: f(1) }, { AO_N: 10 }),
      blurAO: pass(`uniform sampler2D tA; void main(){ ivec2 c=ivec2(gl_FragCoord.xy), S=textureSize(tA,0)-1; vec2 m=texelFetch(tA,c,0).rg; float s=0.,w=0.; for(int y=-1;y<3;y++) for(int x=-1;x<3;x++){ vec2 q=texelFetch(tA,clamp(c+ivec2(x,y),ivec2(0),S),0).rg; float k=max(0.,1.-abs(q.g-m.g)/(.04*m.g+.02))+1e-4; s+=q.r*k; w+=k; } o=vec4(mix(1.,max(s/w,.16),clamp((w-1.2)/4.,0.,1.)),m.g,0.,1.); }`, { tA: T() }),
      fog: pass(`uniform sampler2D tA,tH; uniform highp sampler3D tN; uniform sampler2DShadow tS; uniform mat4 uSM[2]; uniform vec3 uCam,uX,uY,uZ,uAmb,uSun,uDir,uAmb2; uniform vec4 uF,uG,uL[6],uBeam; uniform vec3 uLC[6]; uniform vec2 uBD; uniform float uT,uSplit,uShOn,uUnder,uBeamK,uCaus;
        float ground(vec2 p){ return max(abs(p.x),abs(p.y))>${(HALF - 2).toFixed(1)}?-44.:texture(tH,(p+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r; }
        // uF: mist that lies on the ground, fog, haze, how patchy; uG: 1/mist height, 1/fog height, fog floor, sea level
        float dens(vec3 p){ vec3 q=vec3(p.x*.011-uT*.010,p.y*.026,p.z*.011+uT*.007); float n=texture(tN,q).r*.62+texture(tN,q*3.3+vec3(uT*.006,0.,.4)).g*.38; float d=uF.y*exp(-max(p.y-uG.z,0.)*uG.y)*mix(1.,smoothstep(.22,.74,n)*1.75,uF.w)+uF.z*exp(-max(p.y,0.)*.03);
          if(uF.x>0.){ float g=max(ground(p.xz),uG.w), h=max(p.y-g,0.); d+=uF.x*exp(-h*uG.x)*smoothstep(.36,.72,n)*1.8*(1.-smoothstep(2.5,7.,g)); } return d; }
        float lit(vec3 p,float z){ if(uShOn<.5) return 1.; vec4 s=(z<uSplit?uSM[0]:uSM[1])*vec4(p,1.); if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.) return 1.; return texture(tS,vec3(s.xy,s.z-.0012)); }
        void main(){ float z=texelFetch(tA,ivec2(gl_FragCoord.xy),0).g; vec3 r=uZ+(vUv.x*2.-1.)*uX+(vUv.y*2.-1.)*uY; float L=length(r), dist=min(z*L,1200.); vec3 d=r/L; float T=1., j=bay(gl_FragCoord.xy); vec3 S=vec3(0.); float cs=dot(d,uDir);
          if(uUnder>.5){   // light coming down through the water in shafts
            float far=min(dist,38.); for(int i=0;i<FOG_N;i++){ float a=(float(i)+j)/float(FOG_N), t=far*a; vec3 p=uCam+d*t; vec2 s=p.xz+uDir.xz/max(uDir.y,.25)*(uG.w-p.y); float c=texture(tN,vec3(s*.045,uT*.035)).g*texture(tN,vec3(s.yx*.071+.3,uT*.05)).r; c=smoothstep(.20,.52,c); float k=.05, ex=exp(-k*far/float(FOG_N)); S+=T*(1.-ex)*(uAmb*(.55+.45*exp((p.y-uG.w)*.10))+uSun*c*uCaus*exp((p.y-uG.w)*.11)*(.5+.9*pow(max(cs,0.),3.))); T*=ex; }
            { vec3 p=uCam+d*far; float ex=exp(-.07*(dist-far)); S+=T*(1.-ex)*(uAmb*(.55+.45*exp((min(p.y,uG.w)-uG.w)*.10))+uSun*.16*uCaus*exp((min(p.y,uG.w)-uG.w)*.11)*(.5+.9*pow(max(cs,0.),3.))); T*=ex; }
            o=vec4(S,T); return; }
          float far=min(dist,FAR), g=.66, ph=mix(1.,(1.-g*g)/pow(1.+g*g-2.*g*cs,1.5),.62);
          for(int i=0;i<FOG_N;i++){ float a=(float(i)+j)/float(FOG_N), t=far*a*a, dt=far*2.*a/float(FOG_N); vec3 p=uCam+d*t; float de=dens(p); vec3 li=uAmb+uSun*ph*lit(p,t/L);
            if(uBeamK>0.){ vec3 b=p-uBeam.xyz; float al=abs(dot(b.xz,uBD)), pe=abs(b.x*uBD.y-b.z*uBD.x), w=.5+al*.06; li+=vec3(1.,.84,.56)*uBeamK*exp(-(pe*pe+b.y*b.y)/(w*w))*26./(6.+al*.5)/(1.+uF.y*60.); de+=.0009; }
            float ex=exp(-de*dt); S+=T*(1.-ex)*li; T*=ex; }
          if(dist>FAR){ float y=uCam.y+d.y*FAR-uG.z, k=uG.y, q=d.y*k, R=dist-FAR, od=uF.y*.95*exp(-max(y,0.)*k)*(abs(q)<1e-4?R:clamp((1.-exp(-min(q*R,40.)))/q,0.,R))+uF.z*min(R,220.)*exp(-max(uCam.y+d.y*FAR,0.)*.03)*(1.-smoothstep(0.,.12,d.y)); float ex=exp(-max(od,0.)); S+=T*(1.-ex)*(uAmb+uSun*ph*.7); T*=ex; }
          float dl=uF.x*.5+uF.y+uF.z*1.6+.004; dl=.026*(1.-exp(-dl*38.5)); for(int i=0;i<6;i++) if(uL[i].w>0.){ vec3 q=uL[i].xyz-uCam; float b=dot(q,d), h=sqrt(dot(q,q)-b*b+.10), a=(atan((dist-b)/h)+atan(b/h))/h; S+=uLC[i]*uL[i].w*max(a-.03,0.)*dl*exp(-(uF.y+uF.x*.5)*max(b,0.)*.8); }
          o=vec4(S,T); }`, { tA: T(), tH: T(), tN: f(null), tS: T(), uSM: f([new THREE.Matrix4(), new THREE.Matrix4()]), uCam: v3(), uX: v3(), uY: v3(), uZ: v3(), uAmb: v3(), uAmb2: v3(), uSun: v3(), uDir: v3(), uF: v4(), uG: v4(), uL: f([0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4())), uLC: f([0, 1, 2, 3, 4, 5].map(() => V(0, 0, 0))), uBeam: v4(), uBD: v2(), uBeamK: f(0), uT: f(0), uSplit: f(1), uShOn: f(0), uUnder: f(0), uCaus: f(1) }, { FOG_N: 14, FAR: '170.' }),
      blurFog: pass(`uniform sampler2D tF,tA; void main(){ ivec2 c=ivec2(gl_FragCoord.xy), S=textureSize(tA,0)-1; float m=texelFetch(tA,c,0).g, w=0.; vec4 s=vec4(0.); for(int y=-1;y<3;y++) for(int x=-1;x<3;x++){ ivec2 q=clamp(c+ivec2(x,y),ivec2(0),S); float k=max(0.,1.-abs(texelFetch(tA,q,0).g-m)/(.10*m+.05))+1e-4; s+=texelFetch(tF,q,0)*k; w+=k; } o=s/w; }`, { tF: T(), tA: T() }),
      bright: pass(`uniform sampler2D tC,tF; uniform float uThr; void main(){ vec4 f=texture(tF,vUv); vec2 px=.5/vec2(textureSize(tF,0)); vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec3 q=min(texture(tC,vUv+px*vec2(i&1,i>>1)*2.-px).rgb,vec3(30.)); float k=1./(1.+max(q.r,max(q.g,q.b))); c+=q*k; w+=k; } c=c/w*f.a+f.rgb; float l=max(c.r,max(c.g,c.b)); o=vec4(c*(max(l-uThr,0.)/max(l,1e-4)+.05),1.); }`, { tC: T(), tF: T(), uThr: f(1) }),
      down: pass(`uniform sampler2D tC; void main(){ vec2 p=1./vec2(textureSize(tC,0)); vec3 c=texture(tC,vUv).rgb*.125; for(int i=0;i<4;i++){ vec2 s=vec2(i&1,i>>1)*2.-1.; c+=texture(tC,vUv+s*p).rgb*.125+texture(tC,vUv+s*p*2.).rgb*.03125; } c+=(texture(tC,vUv+vec2(p.x*2.,0.)).rgb+texture(tC,vUv-vec2(p.x*2.,0.)).rgb+texture(tC,vUv+vec2(0.,p.y*2.)).rgb+texture(tC,vUv-vec2(0.,p.y*2.)).rgb)*.0625; o=vec4(c,1.); }`, { tC: T() }),
      up: pass(`uniform sampler2D tC; uniform float uK; void main(){ vec2 p=1./vec2(textureSize(tC,0)); vec3 c=texture(tC,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 s=vec2(i&1,i>>1)*2.-1.; c+=texture(tC,vUv+s*p).rgb; } c+=(texture(tC,vUv+vec2(p.x,0.)).rgb+texture(tC,vUv-vec2(p.x,0.)).rgb+texture(tC,vUv+vec2(0.,p.y)).rgb+texture(tC,vUv-vec2(0.,p.y)).rgb)*2.; o=vec4(c/16.*uK,1.); }`, { tC: T(), uK: f(1) }, {}, true),
      out: pass(`uniform sampler2D tC,tD,tA,tF,tB; uniform vec2 uRes; uniform vec4 uGrade; uniform vec3 uTint; uniform float uExp,uT,uUnder,uBlur,uDrops,uBloom,uHurt;
        float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*(c*uExp/.6); c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
        // rain on your eyes: drops that sit, and a few that run
        vec3 drops(vec2 uv,float amt){ vec2 a=vec2(uRes.x/uRes.y,1.), n=vec2(0.); float m=0.; for(int k=0;k<2;k++){ float s=k==0?9.:17.; vec2 q=uv*a*s; if(k==0) q.y+=uT*.35*h(vec2(floor(q.x),3.)); vec2 c=floor(q); float r=h(c+float(k)*7.), t=fract(uT*(.12+.1*r)+r*7.), z=step(1.-amt*.15,h(c+3.7)); vec2 e=fract(q)-.5-(vec2(h(c+1.3),h(c+5.1))-.5)*.55; float l=length(e*vec2(1.,k==0?.7:1.)), R=(.10+.13*r)*(1.-t*.75), w=smoothstep(R,R*.35,l)*z; n+=e/max(R,.02)*w; m=max(m,w); } return vec3(n,m); }
        void main(){ vec2 uv=vUv; float m=0.;
          if(uUnder>.5) uv+=vec2(sin(uv.y*21.+uT*1.7)+sin(uv.y*9.-uT*1.1),cos(uv.x*17.+uT*1.3))*.0011;
          if(uDrops>.01){ vec3 q=drops(uv,uDrops); uv-=q.xy*.026; m=q.z*.5; } uv=clamp(uv,vec2(.0005),vec2(.9995));
          vec2 S=vec2(textureSize(tA,0)); float z=lin(texture(tD,uv).r); vec2 q=uv*S-.5, b=floor(q), f=q-b; vec4 F=vec4(0.); float A=0.,W=0.;
          for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1); ivec2 c=ivec2(clamp(b+k,vec2(0.),S-1.)); vec2 g=texelFetch(tA,c,0).rg; vec2 e=mix(1.-f,f,k); float w=e.x*e.y*(1e-4+max(0.,1.-abs(g.g-z)/(.06*z+.03))); F+=texelFetch(tF,c,0)*w; A+=g.r*w; W+=w; } F/=W; A/=W;
          vec3 bl=texture(tB,uv).rgb, col=texture(tC,uv).rgb; if(!(col.r+col.g+col.b<3e4)) col=bl; col=max(col,0.); float lum=dot(col,vec3(.3,.59,.11)); col*=mix(vec3(A),vec3(1.),clamp(lum*.35,0.,.6)); 
          float bk=clamp(uBlur*(1.-F.a)+m*.0,0.,1.); col=col*F.a+F.rgb; col+=bl*uBloom*(1.+bk*1.5); col=mix(col,col*1.12+bl*.25,m);
          col=aces(col); float l=dot(col,vec3(.3,.59,.11)); col=mix(vec3(l),col,uGrade.x); col=mix(col,col*col*(3.-2.*col),uGrade.y); col*=mix(vec3(1.),uTint,smoothstep(.9,.0,l)); col=max(col,0.);
          vec2 e=(vUv-.5)*vec2(1.,.92); float vg=smoothstep(.36,.86,length(e)); col*=1.-vg*uGrade.z; 
          col=mix(col*12.92,1.055*pow(col,vec3(1./2.4))-.055,step(.0031308,col)); float gr=h(gl_FragCoord.xy+floor(uT*24.)*17.)+h(gl_FragCoord.xy+floor(uT*24.)*17.+311.)-1.; col+=gr*uGrade.w*(1.-.6*l); o=vec4(col,1.); }`, { tC: T(), tD: T(), tA: T(), tF: T(), tB: T(), uRes: v2(), uGrade: v4(), uTint: v3(), uExp: f(1.05), uT: f(0), uUnder: f(0), uBlur: f(0), uDrops: f(0), uBloom: f(1), uHurt: f(0) })
    };
    this.p.fog.u.tN.value = noise3(); this.ready = true;
  },
  // sizes follow the canvas; everything is remade when they change
  size(w, h) {
    if (!this.on || (this.w === w && this.h === h && this.rt.scene)) return; this.w = w; this.h = h; for (const k in this.rt) this.rt[k].dispose(); this.rt = {}; const hw = Math.max(2, Math.ceil(w / 2)), hh = Math.max(2, Math.ceil(h / 2)), mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(a, b, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
    const R = this.rt; R.scene = mk(w, h, { depthBuffer: true, samples: Math.min(4, renderer.capabilities.maxSamples), depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); R.behind = mk(hw, hh); R.ao = mk(hw, hh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); R.ao2 = mk(hw, hh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); R.fog = mk(hw, hh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); R.fog2 = mk(hw, hh); let a = hw, b = hh; for (let i = 0; i < 6; i++) { R['b' + i] = mk(a, b); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
  },
  set(on, ultra) { this.on = on && this.can(); this.ultra = !!ultra; if (this.on && !this.ready) this.init(); if (this.on) { this.p.fog.m.defines.FOG_N = ultra ? 24 : 14; this.p.ao.m.defines.AO_N = ultra ? 14 : 10; this.p.fog.m.needsUpdate = this.p.ao.m.needsUpdate = true; } else { for (const k in this.rt) this.rt[k].dispose(); this.rt = {}; } EMIT.value = this.on ? 2.4 : 1; for (const m of MATS) m.needsUpdate = true; const L = this.on ? 2 : 0; for (const o of [sea, FX.mesh, RainFX.mesh]) o.layers.set(L); if (this.on) sea.material.defines.HI = 1; else delete sea.material.defines.HI; sea.material.needsUpdate = true; if (typeof Lawn !== 'undefined') Lawn.set(this.on, ultra); },
  // ---- one frame ----
  frame() {
    if (!renderer.isWebGLRenderer) return; renderer.info.autoReset = false; renderer.info.reset(); if (!this.on) { renderer.setRenderTarget(null); renderer.autoClear = true; renderer.render(scene, camera); Rig.draw(); return; }
    const R = this.rt, p = this.p, s = sea.material.uniforms, gl = renderer.getContext(), c = camera; c.updateMatrixWorld();
    renderer.autoClear = true; renderer.setRenderTarget(R.scene); s.tBehind.value = null; renderer.render(scene, c); renderer.autoClear = false;
    p.copy.u.tC.value = R.scene.texture; p.copy.u.tD.value = R.scene.depthTexture; p.copy.to(R.behind);
    s.tBehind.value = R.behind.texture; s.uRes.value.set(this.w, this.h); s.uNF.value.set(c.near, c.far); s.uProj.value = c.projectionMatrix; { let i = 0; for (const l of [handLight, ...fireLights]) if (i < 3 && l.intensity > 0) { s.uWL.value[i].set(l.position.x, l.position.y, l.position.z, l.intensity); s.uWC.value[i++].set(l.color.r, l.color.g, l.color.b); } for (; i < 3; i++) s.uWL.value[i].w = 0; } c.layers.set(2); renderer.setRenderTarget(R.scene); renderer.render(scene, c); c.layers.set(0);
    if (Rig.root.visible) { gl.depthRange(0, 0.02); renderer.setRenderTarget(R.scene); Rig.draw(true); gl.depthRange(0, 1); }
    const ty = Math.tan(c.fov * Math.PI / 360), tx = ty * c.aspect; p.ao.u.tD.value = R.scene.depthTexture; p.ao.u.uTan.value.set(tx, ty); p.ao.u.uPx.value = this.h / (2 * ty); p.ao.to(R.ao); p.blurAO.u.tA.value = R.ao.texture; p.blurAO.to(R.ao2);
    this.fogIn(p.fog.u, tx, ty); p.fog.u.tA.value = R.ao.texture; p.fog.to(R.fog); p.blurFog.u.tF.value = R.fog.texture; p.blurFog.u.tA.value = R.ao.texture; p.blurFog.to(R.fog2);
    p.bright.u.tC.value = R.scene.texture; p.bright.u.tF.value = R.fog2.texture; p.bright.u.uThr.value = lerp(1.15, 0.7, skyNow.night); p.bright.to(R.b0); for (let i = 1; i < 6; i++) { p.down.u.tC.value = R['b' + (i - 1)].texture; p.down.to(R['b' + i]); } for (let i = 5; i > 0; i--) { p.up.u.tC.value = R['b' + i].texture; p.up.u.uK.value = 0.86; p.up.to(R['b' + (i - 1)]); }
    const u = p.out.u, L = this.look, n = skyNow.night; u.tC.value = R.scene.texture; u.tD.value = R.scene.depthTexture; u.tA.value = R.ao2.texture; u.tF.value = R.fog2.texture; u.tB.value = R.b0.texture; u.uRes.value.set(this.w, this.h); u.uT.value = G.clock % 1000; u.uUnder.value = L.under ? 1 : 0; u.uBlur.value = clamp(L.fog + L.mist * 0.5, 0, 1); u.uDrops.value = L.drops; u.uBloom.value = lerp(0.5, 0.75, n) + L.fog * 0.2; u.uExp.value = renderer.toneMappingExposure * (L.exp || 1);
    u.uGrade.value.set(lerp(1.05, 0.96, n) - L.fog * 0.12 - Weather.storm * 0.12, lerp(0.32, 0.18, n) * (1 - L.fog * 0.5), 0.34 + n * 0.12, 0.014 + n * 0.010); u.uTint.value.set(lerp(1.0, 0.92, n), 1, lerp(1.04, 1.1, n)); p.out.to(null); renderer.autoClear = true;
  },
  // what the fog is doing: colours from the sky, shadows from the sun, and the nearest lights
  fogIn(u, tx, ty) {
    const c = camera, e = c.matrixWorld.elements, L = this.look, n = skyNow.night, st = Weather.storm, sh = sun.shadow; u.uCam.value.copy(c.position); u.uX.value.set(e[0], e[1], e[2]).multiplyScalar(tx); u.uY.value.set(e[4], e[5], e[6]).multiplyScalar(ty); u.uZ.value.set(-e[8], -e[9], -e[10]); u.tH.value = heightTex; u.uT.value = G.clock % 4000; u.uUnder.value = L.under ? 1 : 0; u.uDir.value.copy(skyNow.dir);
    const shown = sh && sh.map && sh.map.depthTexture; u.tS.value = shown || null; u.uShOn.value = shown ? 1 : 0; if (shown && sh.isSunLightShadow) { u.uSM.value[0].copy(sh.getMatrix(0)); u.uSM.value[1].copy(sh.getMatrix(1)); u.uSplit.value = sh._cascadeData[0].y; }
    const amb = u.uAmb.value, s = u.uSun.value; if (L.under) { amb.set(0.012, 0.17, 0.20).multiplyScalar(lerp(1, 0.16, n) * (1 - st * 0.35)).addScalar(Weather.flash * 0.12); s.set(0.30, 0.62, 0.52).multiplyScalar(lerp(1, 0.12, n) * (1 - st * 0.8)); u.uCaus.value = 1.25; }
    else { const k = lerp(0.72, 0.5, n); amb.set(lerp(skyNow.hor.r, skyNow.zen.r, 0.35), lerp(skyNow.hor.g, skyNow.zen.g, 0.35), lerp(skyNow.hor.b, skyNow.zen.b, 0.35)).multiplyScalar(k * (1 - st * 0.15)).add(_v[3].set(0.34, 0.40, 0.55).multiplyScalar(Weather.flash * 0.6)); s.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity * lerp(0.115, 0.07, n) * (1 - L.fog * 0.45)); }
    u.uF.value.set(L.mist * 0.075, L.fog * 0.05 + st * 0.004, 0.0002 + L.haze * 0.0006, 0.45 + 0.4 * (1 - L.fog)); u.uG.value.set(1 / 1.9, 1 / lerp(9, 17, L.fog), Math.max(-3, G.sea * 0.35), G.sea);
    let i = 0; const put = (l, k) => { if (i > 5 || !(l.intensity > 0)) return; u.uL.value[i].set(l.position.x, l.position.y, l.position.z, k * l.intensity); u.uLC.value[i++].set(l.color.r, l.color.g, l.color.b); }; if (!L.under) { put(handLight, 0.05); for (const l of fireLights) { put(l, 0.2); if (l.intensity > 0) u.uL.value[i - 1].y -= 0.4; } } for (const q of L.lights || []) { if (i > 5) break; u.uL.value[i].set(q[0], q[1], q[2], q[3]); u.uLC.value[i++].set(q[4].r, q[4].g, q[4].b); } for (; i < 6; i++) u.uL.value[i].w = 0;
    const B = Beacon.beams, k = B && B.visible ? Beacon.mat.uniforms.uK.value : 0; u.uBeamK.value = k; if (k) { u.uBeam.value.set(Beacon.x, Beacon.y + 9.3, Beacon.z, 0); u.uBD.value.set(Math.sin(B.rotation.y), Math.cos(B.rotation.y)); }
  }
};
applyQuality();
