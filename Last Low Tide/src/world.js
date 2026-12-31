/* The world's surface: renderer, light, sky, the terrain height map (heightAt), the sea with its swell, rain, and particles. */
'use strict';
const canvas = document.getElementById('view');
const renderer = (() => {
  // ?blind plays on without drawing anything: for testing where there is no WebGL
  if (/[?&]blind\b/.test(location.search)) { const no = () => {}; return { domElement: canvas, shadowMap: {}, info: { render: {} }, setPixelRatio: no, setSize: no, setClearColor: no, clearDepth: no, render: no }; }
  try { return new THREE.WebGLRenderer({ canvas, antialias: settings.quality === 'low', powerPreference: 'high-performance' }); } catch (e) {
    const s = document.getElementById('screen'); s.className = 'show dim'; s.innerHTML = '<div class="card"><h1>Last<br>Low Tide</h1><p>This browser couldn\'t start WebGL, which the game needs for its 3D graphics. Turn on hardware acceleration in the browser\'s settings, or try another browser.</p></div>'; throw e;
  }
})();
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x88aabb, 0.006);
const camera = new THREE.PerspectiveCamera(72, 1, 0.07, 1400); camera.rotation.order = 'YXZ'; scene.add(camera);
// the sun on High: two shadow maps in one, a fine one for what is near and a wide one that reaches the wrecks.
// Shaped like three.js's SunLight addon (MIT), which its renderer already knows how to draw.
class SunShadow extends THREE.LightShadow {
  constructor() { super(new THREE.OrthographicCamera(-5, 5, 5, -5, 0.5, 500)); this.isSunLightShadow = true; this.split = 15; this.reach = 125; this._cameras = []; this._matrices = []; this._frustums = []; this._cascadeData = []; this._viewportCount = 2; this._frameExtents.set(2, 1); for (let i = 0; i < 2; i++) { this._cameras.push(new THREE.OrthographicCamera()); this._matrices.push(new THREE.Matrix4()); this._frustums.push(new THREE.Frustum()); this._cascadeData.push(new THREE.Vector4()); } while (this._viewports.length < 2) this._viewports.push(new THREE.Vector4()); }
  getCamera(i = 0) { return this._cameras[i]; } getMatrix(i = 0) { return this._matrices[i]; } getFrustum(i = 0) { return this._frustums[i]; }
  updateMatrices(light, view) {
    if (!view || !view.isPerspectiveCamera) return; const pad = (Math.ceil(this.radius) + 1) / this.mapSize.x, res = this.mapSize.x * (1 - 2 * pad), ty = Math.tan(view.fov * Math.PI / 360), k = Math.hypot(ty, ty * view.aspect), e = view.matrixWorld.elements, dir = _shv[0].copy(light.position).normalize(), M = _shm.lookAt(_shv[1].set(0, 0, 0), _shv[2].copy(dir).negate(), _shv[3].set(0, 1, 0)), inv = _shn.copy(M).transpose();
    for (let i = 0; i < 2; i++) {
      this._viewports[i].set(i + pad, pad, 1 - 2 * pad, 1 - 2 * pad); const n = i ? this.split * 0.88 : 0, f = i ? this.reach : this.split; this._cascadeData[i].set(i ? n : -1e10, f, f - (f - (i ? this.split : 0)) * 0.12, 0);
      let d = f, r = f * k; if (k * k < (f - n) / (f + n)) { d = 0.5 * (f + n) * (1 + k * k); r = 0.5 * Math.sqrt((f - n) ** 2 + 2 * (f * f + n * n) * k * k + (f + n) ** 2 * k ** 4); } r *= 1.01;
      const c = _shv[4].set(e[12] - e[8] * d, e[13] - e[9] * d, e[14] - e[10] * d).applyMatrix4(inv), t = 2 * r / res; c.x = Math.round(c.x / t) * t; c.y = Math.round(c.y / t) * t; c.z += r + 70; c.applyMatrix4(M);
      const o = this._cameras[i]; o.position.copy(c); o.quaternion.setFromRotationMatrix(M); o.left = o.bottom = -r; o.right = o.top = r; o.near = 0.5; o.far = 2 * r + 130; o.updateProjectionMatrix(); o.updateMatrixWorld(); this._updateMatrix(o, this._matrices[i], this._frustums[i], this._viewports[i]);
    }
  }
}
const _shv = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()), _shm = new THREE.Matrix4(), _shn = new THREE.Matrix4();
class SunLight extends THREE.Light { constructor(c, k) { super(c, k); this.isSunLight = true; this.type = 'SunLight'; this.position.set(0, 1, 0); this.shadow = new SunShadow(); } }
const hemi = new THREE.HemisphereLight(0xffffff, 0x887766, 1), suns = { low: new THREE.DirectionalLight(0xffffff, 2), high: new SunLight(0xffffff, 2) }; let sun = suns.low; scene.add(hemi);
for (const l of [suns.low, suns.high, hemi]) l.layers.enable(1);      // layer 1 is the view rig (hands.js), drawn in its own pass
{ const s = suns.low.shadow, c = s.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 1; c.far = 220; s.bias = -0.0006; s.normalBias = 0.06; const h = suns.high.shadow; h.bias = -0.00018; h.normalBias = 0.05; h.radius = 1.7; }
// how far shadows reach: wide for the views from above
function sunReach(wide) { const s = suns.high.shadow, c = suns.low.shadow.camera, b = wide ? 90 : 48; s.reach = wide ? 250 : 125; s.split = wide ? 60 : 15; if (c.right !== b) { c.left = c.bottom = -b; c.right = c.top = b; c.updateProjectionMatrix(); } }
let pixelScale = 1;
const LOWQ = () => settings.quality === 'low';
const baseFov = () => innerWidth < innerHeight ? 82 : 72;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOWQ() ? 1.25 : settings.quality === 'medium' ? 1 : settings.quality === 'ultra' ? 2 : 1.5) * pixelScale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = baseFov(); camera.updateProjectionMatrix(); if (typeof Gfx !== 'undefined') Gfx.size(canvas.width, canvas.height); }
function applyQuality() {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; if (typeof Gfx !== 'undefined') Gfx.set(!LOWQ(), settings.quality === 'ultra'); const hi = typeof Gfx !== 'undefined' && Gfx.on; scene.remove(sun); if (sun.target) scene.remove(sun.target); sun = hi ? suns.high : suns.low; scene.add(sun); if (sun.target) scene.add(sun.target); sun.castShadow = true;
  const s = LOWQ() ? 1024 : { medium: 1536, ultra: 3072 }[settings.quality] || 2048; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } if (sea) { sea.geometry.dispose(); sea.geometry = seaGrid(); } resize();
}

// ---- shared uniforms and the one material nearly everything uses ----
const U = { uTime: { value: 0 }, uSea: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 } }, EMIT = { value: 1 };   // EMIT: how much brighter than white lamps and eyes are (gfx.js makes them glow)
// The fine detail of sand, seabed, turf, rock, wood and flaking paint (src/tex, made by tools/make-textures.mjs): one texture
// with a layer for each. r and g hold the bumps, b the light and dark. Plain until the pictures are in.
const asset = p => (window.ASSETS && window.ASSETS[p]) || p, SURF = ['sand', 'bed', 'grass', 'rock', 'wood', 'paint'];
const detail = (() => {
  const N = 512, t = new THREE.DataArrayTexture(new Uint8Array(4 * SURF.length).fill(128), 1, 1, SURF.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const u = { value: t };
  if (renderer.isWebGLRenderer) Promise.all(SURF.map(n => { const i = new Image(); i.src = asset(`tex/${n}.webp`); return i.decode().then(() => i); })).then(pics => {
    const d = new Uint8Array(N * N * 4 * SURF.length), c = document.createElement('canvas'), x = (c.width = c.height = N, c.getContext('2d', { willReadFrequently: true })); pics.forEach((pic, k) => { x.drawImage(pic, 0, 0, N, N); const q = x.getImageData(0, 0, N, N).data, at = (i, j) => q[(((j + N) % N) * N + (i + N) % N) * 4]; for (let j = 0, o = k * N * N * 4; j < N; j++) for (let i = 0; i < N; i++, o += 4) { d[o] = clamp(128 + (at(i - 1, j) - at(i + 1, j)) * 0.9, 0, 255); d[o + 1] = clamp(128 + (at(i, j - 1) - at(i, j + 1)) * 0.9, 0, 255); d[o + 2] = at(i, j); d[o + 3] = 255; } });
    const n = new THREE.DataArrayTexture(d, N, N, SURF.length); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.magFilter = THREE.LinearFilter; n.minFilter = THREE.LinearMipmapLinearFilter; n.generateMipmaps = true; n.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); n.needsUpdate = true; u.value.dispose(); u.value = n;
  }).catch(() => {}); return u;
})();
// Lambert + vertex colours, plus: wet and dark just above the water, blue and rippling with light below it. On High also:
// surface detail, a wet shine that mirrors the sky, standing water on the bare seabed, light through leaves.
// sway: grass and leaves move in the wind; kelp stands up under water and lies down on the sand when it is dry.
const HI = () => typeof Gfx !== 'undefined' && Gfx.on, MATS = [];
function worldMat(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !!opts.flat, side: opts.double ? THREE.DoubleSide : THREE.FrontSide }), leaf = opts.sway ? 1 : 0;
  m.onBeforeCompile = s => {
    const hi = HI(); Object.assign(s.uniforms, U, hi ? { uTex: detail, uRainy: skyU.uRainy, uZen: skyU.uZen, uHor: skyU.uHor, uSunCol: skyU.uSunCol, uSunDir: skyU.uSunDir, uMoonDir: skyU.uMoonDir, uStorm: skyU.uStorm, uFlash: skyU.uFlash } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vOp,vWn; varying float vT; attribute float aT; uniform float uTime,uSea;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${opts.sway ? `#ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          ${opts.sway === 'kelp' ? `float dep = clamp((uSea - ip.y) / 4.0, 0.05, 1.0); float hh = transformed.y;
          transformed.y *= dep; transformed.xz += vec2(sin(ip.x*3.1), cos(ip.z*2.7)) * hh * (1.0 - dep) * 0.55;
          transformed.xz += vec2(sin(uTime*0.9 + ip.x + hh*0.8), cos(uTime*0.7 + ip.z + hh*0.7)) * hh * 0.09 * dep;`
          : `float sw = max(0.0, transformed.y - ${opts.swayFrom || '0.0'}) * ${opts.swayAmt || '0.12'}; transformed.x += sin(uTime*1.7 + ip.x*0.35 + ip.z*0.2) * sw; transformed.z += cos(uTime*1.3 + ip.z*0.35) * sw * 0.7;`}
        #endif` : ''}
        vec4 wp4 = vec4(transformed, 1.0); vOp = transformed; vT = aT; vWn = normal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWp = (modelMatrix * wp4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp,vOp,vWn; varying float vT; uniform float uTime,uSea,uWet${hi ? '' : ',uNight'};
        float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
        ${hi ? `precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uRainy; ${SKY_GLSL + NOISE_GLSL + CLOUD_GLSL}
        float gWet=0., gPool=0.; vec3 gBump=vec3(0.); vec2 gUv=vec2(0.);
        vec3 lay(vec2 uv,vec2 dx,vec2 dy,float k){ return textureGrad(uTex,vec3(uv,k),dx,dy).rgb*2.-1.; }
        mat3 frameOf(vec3 N,vec3 p,vec2 uv){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 q=cross(b,N),r=cross(N,a),T=q*c.x+r*d.x,B=q*c.y+r*d.y; float k=max(dot(T,T),dot(B,B)); return mat3(T,B,N)*mat3(k>0.?inversesqrt(k):0.,0.,0.,0.,k>0.?inversesqrt(k):0.,0.,0.,0.,1.); }` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opts.ground ? hi ? `{ float y=vWp.y; vec3 N=normalize(vWn); vec2 p=vWp.xz; float n1=vn(p*.31), n2=vn(p*1.7); vec2 dx=dFdx(p), dy=dFdy(p); mat2 R=mat2(.80,.60,-.60,.80);
          float wb=smoothstep(-.6,-2.6,y+(n1-.5)*2.), wg=smoothstep(2.5,3.5,y+(n2-.5)*1.4), wr=smoothstep(.80,.66,N.y+(n2-.5)*.08);
          vec3 t=vec3(0.); float w0=(1.-wb)*(1.-wg)*(1.-wr); if(w0>.01) t+=w0*(lay(p*.46,dx*.46,dy*.46,0.)*.85+lay(R*p*.11,R*dx*.11,R*dy*.11,0.)*.5);
          if(wb*(1.-wr)>.01) t+=wb*(1.-wr)*(lay(p*.31,dx*.31,dy*.31,1.)*.8+lay(R*p*.083,R*dx*.083,R*dy*.083,1.)*.7);
          if(wg*(1.-wr)>.01) t+=wg*(1.-wr)*(lay(p*.55,dx*.55,dy*.55,2.)*.9+lay(R*p*.12,R*dx*.12,R*dy*.12,2.)*.45);
          if(wr>.01){ vec2 q=abs(N.x)>abs(N.z)?vWp.zy:vWp.xy; t+=wr*(lay(q*.21,dFdx(q)*.21,dFdy(q)*.21,3.)*1.2); }
          float rip=sin(p.x*2.6+p.y*4.3+vn(p*.45)*8.+sin(p.x*.9)*1.3), far=1./(1.+dot(vWp-cameraPosition,vWp-cameraPosition)*.0022);
          vec2 g=vec2(cos(p.x*2.6+p.y*4.3+vn(p*.45)*8.+sin(p.x*.9)*1.3))*vec2(.52,.86)*wb*.13;
          gBump=vec3((t.xy*.95-g)*mix(.35,1.,far),0.); diffuseColor.rgb*=(.80+n1*.18+n2*.12)*(1.+t.z*.62)*(1.+rip*.05*wb*far);
          float lev=smoothstep(.93,.992,N.y), tide=smoothstep(uWet+.35,uWet-.1,y); gWet=max(tide,uRainy*.8);
          float hollow=vn(p*.17+3.)*.55+vn(p*.52)*.3+n2*.15-t.z*.10; gPool=lev*smoothstep(.50,.60,hollow+(tide>0.?smoothstep(1.4,0.,y-uSea)*.10:0.))*max(tide*smoothstep(.9,-.2,y),uRainy*smoothstep(.60,.70,hollow)*.9); }`
        : `float gn = vn(vWp.xz*1.7)*.5 + vn(vWp.xz*7.)*.3 + vn(vWp.xz*23.)*.2; diffuseColor.rgb *= 0.78 + gn*0.44;
        float bed = smoothstep(1.2,-1.5,vWp.y); float rip = sin(vWp.x*3.2 + vWp.z*1.4 + vn(vWp.xz*.5)*9.); diffuseColor.rgb *= 1.0 + bed*rip*0.07;` : hi && !leaf ? `
        if(vT>.5){ vec3 N=normalize(cross(dFdx(vOp),dFdy(vOp))), A=abs(N); vec2 q=A.y>A.x&&A.y>A.z?vOp.xz:A.x>A.z?vOp.zy:vOp.xy; float K=${(opts.scale || 0.55).toFixed(2)}*(vT>3.5&&vT<4.5?1.3:1.); if(vT>3.5&&vT<4.5&&A.y>.6) q=q.yx; q*=K; gUv=q; vec2 dx=dFdx(q),dy=dFdy(q); float far=1./(1.+dot(vWp-cameraPosition,vWp-cameraPosition)*.0016);
          vec3 t=lay(q,dx,dy,vT<1.5?0.:floor(vT+.5)); if(vT>4.5){ vec3 r=lay(q*.37+.21,dx*.37,dy*.37,5.); float w=smoothstep(.02,-.42,t.z*.6+r.z*.75)*${(opts.rust === undefined ? 0.85 : opts.rust).toFixed(2)}; w*=.12+1.05*smoothstep(.22,.72,vn(vec2(vOp.x+vOp.z*1.3,vOp.y*1.9-vOp.z*.4)*.47)*.75+vn(vOp.zy*1.6)*.25); diffuseColor.rgb=mix(diffuseColor.rgb*(1.+t.z*.22),mix(vec3(.23,.085,.035),vec3(.36,.17,.075),clamp(t.z+.6,0.,1.)),w); gBump=vec3(t.xy*mix(.5,1.,w)*far,0.); }
          else { diffuseColor.rgb*=1.+t.z*(vT<1.5?.22:.60); gBump=vec3(t.xy*(vT<1.5?.45:1.05)*far,0.); } }` : ''}
        ${opts.dry ? '' : `float wet = smoothstep(uWet + 0.35, uWet - 0.1, vWp.y), damp = smoothstep(uSea + 1.3, uSea, vWp.y);
        ${hi ? `${opts.ground ? '' : `gWet=max(wet*.75,uRainy*.6);`} diffuseColor.rgb *= 1.0 - max(max(wet*.34,damp*.42),max(gWet*.30,uRainy*.42)); diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.56,.58),gPool);` : `diffuseColor.rgb *= 1.0 - wet*0.14 - damp*0.2;`}
        float below = smoothstep(uSea + 0.05, uSea - 0.6, vWp.y); ${hi ? 'gWet*=1.-below; gPool*=1.-below;' : ''}
        if (below > 0.0) { vec2 q = vWp.xz*0.55 + vWp.y*0.2; float c1 = sin(q.x*3.+uTime*1.1+sin(q.y*2.3+uTime)*1.4), c2 = sin(q.y*3.1-uTime*.9+sin(q.x*2.1-uTime*.7)*1.5); float ca = pow(max(0.0, 1.0-abs(c1+c2)*0.6), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.55,.92,1.05) + ca*vec3(.09,.14,.12)*(1.0-uNight), below*0.85); }`}`);
    if (hi) s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>
        void RE_Direct_Wet(const in IncidentLight L,const in vec3 gp,const in vec3 N,const in vec3 E,const in vec3 cn,const in LambertMaterial M,inout ReflectedLight R){
          ${leaf ? `RE_Direct_Lambert(L,gp,N,E,cn,M,R); float nl=dot(N,L.direction); R.directDiffuse+=L.color*M.diffuseColor*vec3(1.05,1.,.45)*(max(-nl,0.)*.16+pow(saturate(dot(-E,L.direction)),4.)*.30);` : `RE_Direct_Lambert(L,gp,N,E,cn,M,R); float g=max(gWet*.55,gPool); if(g>.01){ vec3 h=normalize(L.direction+E); float nh=saturate(dot(N,h)); R.directSpecular+=L.color*saturate(dot(N,L.direction)*4.)*(pow(nh,46.)*.030*max(gWet,gPool)+pow(nh,420.)*gPool*gPool)*(1.-.9*uStorm); }`} }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Wet`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${opts.ground ? `{ vec3 N=normalize(vWn); vec3 b=vec3(gBump.x,0.,gBump.y)*(1.-gPool); float tm=uTime*.9; vec2 q=vWp.xz; q+=vec2(vn(q*.7),vn(q.yx*.6+9.))*2.6; vec3 vd=vWp-cameraPosition; vec3 w=vec3(sin(q.x*7.+q.y*3.+tm*2.1)+sin(q.y*9.-tm*1.7),0.,cos(q.x*5.-q.y*8.+tm*1.9))*.006*(1.+uRainy*4.)/(1.+dot(vd,vd)*.004); N=normalize(mix(N,vec3(0.,1.,0.),gPool)+b+w*gPool); normal=normalize((viewMatrix*vec4(N,0.)).xyz); }`
          : leaf ? '' : `if(vT>.5&&dot(gBump,gBump)>0.){ mat3 F=frameOf(normal,-vViewPosition,gUv); normal=normalize(F*vec3(gBump.xy,1.)); }`}`)
      .replace('+ totalEmissiveRadiance;', `+ totalEmissiveRadiance; ${leaf || opts.dry ? '' : `{ float g=max(gWet*.5,gPool); if(g>.01){ vec3 E=normalize(vViewPosition), N=inverseTransformDirection(normal,viewMatrix), D=inverseTransformDirection(E,viewMatrix), r=reflect(-D,N); r.y=abs(r.y); float f=.02+.98*pow(1.-saturate(dot(normal,E)),5.); vec3 c=skyBase(r); float cl; if(gPool>.25) c=clouds(r,c,uTime,3,cl); outgoingLight=mix(outgoingLight,c,clamp(f*mix(.42,1.,gPool)*min(g*1.6,1.),0.,1.)); } } outgoingLight+=reflectedLight.directSpecular;`}`);
  };
  m.customProgramCacheKey = () => JSON.stringify(opts) + (HI() ? 'h' : ''); MATS.push(m);
  return m;
}
// held: hands and tools (always dry); flat: everything solid; the rest move with the wind or the water
const MAT = { flat: worldMat(), held: worldMat({ dry: 1, scale: 2.4, rust: 0 }), ground: worldMat({ ground: 1 }), grass: worldMat({ sway: 'wind', double: 1 }), palm: worldMat({ sway: 'wind', swayFrom: '2.0', swayAmt: '0.03', double: 1 }), kelp: worldMat({ sway: 'kelp', double: 1 }) };

// ---- terrain: a height map 640 m square in 2 m cells, drawn in chunks ----
const HN = 320, CELL = 2, HALF = HN * CELL / 2, HM = new Float32Array((HN + 1) * (HN + 1));
function heightAt(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, HN - 0.001), fz = clamp((z + HALF) / CELL, 0, HN - 0.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = HN + 1;
  const a = HM[j * W + i], b = HM[j * W + i + 1], c = HM[(j + 1) * W + i], d = HM[(j + 1) * W + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const slopeAt = (x, z) => Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3;
const HILL = { x: 16, z: -14 }, RIM = 262;            // the lighthouse hill; how far out you can go
let ISLETS = [], FLAT = [];
const BED = [[0, -2], [62, -2.6], [80, -4.3], [100, -5.2], [118, -6.0], [140, -7.3], [162, -8.7], [184, -10.1], [206, -11.7], [228, -13.1], [246, -14.4], [264, -18.5], [284, -29], [320, -44]];
function bedAt(r) { for (let i = 1; i < BED.length; i++) if (r < BED[i][0]) return lerp(BED[i - 1][1], BED[i][1], smooth((r - BED[i - 1][0]) / (BED[i][0] - BED[i - 1][0]))); return -44; }
function rawHeight(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), edge = 56 * (0.86 + 0.34 * fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 2)), d = r / edge;
  let h = bedAt(r) + (fbm(x * 0.035, z * 0.035, 3) - 0.5) * 3.2;
  const ch = Math.abs(noise(x * 0.018 + 40, z * 0.018 + 9) - 0.5); if (r > 70) h -= 2.2 * ss(0.06, 0, ch) * ss(66, 82, r) * ss(250, 225, r);   // channels that keep water in them
  const land = 6.2 * ss(1.02, 0.5, d) + 1.1 * ss(1.35, 0.95, d) + (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 2.2 * ss(1, 0.7, d);
  const hill = 8.6 * Math.exp(-(((x - HILL.x) ** 2 + (z - HILL.z) ** 2) / 300));
  h = lerp(h, land - 0.5 + hill, ss(1.55, 0.98, d));
  for (const s of ISLETS) { const q = Math.hypot(x - s.x, z - s.z) / s.r; if (q < 2) h = lerp(h, s.h * ss(1.05, 0.2, q) - 0.4 + (noise(x * 0.2, z * 0.2) - 0.5), ss(1.9, 0.9, q)); }
  for (const f of FLAT) { const q = Math.hypot(x - f.x, z - f.z); if (q < f.r * 1.7) h = lerp(h, f.y, ss(f.r * 1.7, f.r, q)); }
  return h;
}
let terrain = null, heightTex = null; const CH = 40;
function buildTerrain() {
  const W = HN + 1; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) HM[j * W + i] = rawHeight(i * CELL - HALF, j * CELL - HALF);
  const col = new Float32Array(W * W * 3), half = new Uint16Array(W * W), c = new THREE.Color(), hex = {}, k2 = h => hex[h] || (hex[h] = new THREE.Color(h));
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = i * CELL - HALF, z = j * CELL - HALF, y = HM[k]; half[k] = THREE.DataUtils.toHalfFloat(y); const s = slopeAt(x, z), n = fbm(x * 0.05 + 3, z * 0.05 + 8, 3), n2 = noise(x * 0.21, z * 0.21);
    c.copy(k2('#e3c48c'));                                                               // beach
    c.lerp(k2(n2 > 0.5 ? '#7a8f4a' : '#8c9a54'), ss(2.3, 3.4, y + n2)); c.lerp(k2('#5d7646'), ss(5, 9, y) * 0.8);
    c.lerp(k2('#c79a78'), ss(0.2, -3, y)); c.lerp(k2(n > 0.52 ? '#8d7a83' : '#b08872'), ss(-3, -5.5, y)); c.lerp(k2('#7c8a63'), ss(0.55, 0.7, n) * ss(-2, -5, y) * ss(-13, -9, y) * 0.7);
    c.lerp(k2(n2 > 0.55 ? '#566372' : '#6a6a78'), ss(-7.5, -11, y) * 0.8); c.lerp(k2(n > 0.5 ? '#2f3d4d' : '#45485c'), ss(-11, -14.5, y) * 0.85);   // the deep shelf: slate and violet
    c.lerp(k2(y > 0 ? '#8c8378' : '#5f5b62'), ss(0.62, 1.05, s));                         // steep rock
    col.set([c.r, c.g, c.b], k * 3);
  }
  if (terrain) { scene.remove(terrain); terrain.children.forEach(m => m.geometry.dispose()); heightTex.dispose(); } terrain = new THREE.Group();
  const V1 = CH + 1, idx = new Uint16Array(CH * CH * 6); { let q = 0; for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const a = j * V1 + i, b = a + 1, e = a + V1, d = e + 1; idx.set([a, e, b, b, e, d], q); q += 6; } } const index = new THREE.BufferAttribute(idx, 1);
  for (let cj = 0; cj < HN; cj += CH) for (let ci = 0; ci < HN; ci += CH) {
    const pos = new Float32Array(V1 * V1 * 3), nor = new Float32Array(V1 * V1 * 3), cc = new Float32Array(V1 * V1 * 3); let top = -99;
    for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) { const I = ci + i, J = cj + j, k = J * W + I, q = (j * V1 + i) * 3, y = HM[k]; pos[q] = I * CELL - HALF; pos[q + 1] = y; pos[q + 2] = J * CELL - HALF; top = Math.max(top, y); const nx = HM[J * W + Math.max(0, I - 1)] - HM[J * W + Math.min(HN, I + 1)], nz = HM[Math.max(0, J - 1) * W + I] - HM[Math.min(HN, J + 1) * W + I], l = Math.hypot(nx, 2 * CELL, nz); nor[q] = nx / l; nor[q + 1] = 2 * CELL / l; nor[q + 2] = nz / l; cc[q] = col[k * 3]; cc[q + 1] = col[k * 3 + 1]; cc[q + 2] = col[k * 3 + 2]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setIndex(index); g.computeBoundingSphere(); const m = new THREE.Mesh(g, MAT.ground); m.receiveShadow = true; terrain.add(m);
  }
  scene.add(terrain); heightTex = new THREE.DataTexture(half, W, W, THREE.RedFormat, THREE.HalfFloatType); heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter; heightTex.needsUpdate = true; sea.material.uniforms.uH.value = heightTex;
}

// ---- sky and light through the day ----
const SKY = [   // hour, zenith, horizon, light colour, light strength, ambient strength
  [0, '#0b1734', '#1b3350', '#9fc0ff', 0.75, 0.62], [4.6, '#0f1d3f', '#2c4362', '#9fc0ff', 0.7, 0.62], [5.6, '#33517f', '#f0956a', '#ffa873', 1.1, 0.8], [7, '#4d8cc0', '#f5cf9f', '#ffd3a0', 2.3, 1.05], [9.5, '#3f8ccb', '#bfdcdf', '#fff1d8', 3, 1.25],
  [15.5, '#3f86c4', '#cfdccf', '#ffeccb', 3, 1.2], [18, '#4a6fa6', '#ffbd7a', '#ffb573', 2.4, 1], [19.4, '#3b3f73', '#ff7f5c', '#ff8558', 1.3, 0.75], [20.6, '#121b42', '#36395f', '#a9b8ff', 0.6, 0.6], [24, '#0b1734', '#1b3350', '#9fc0ff', 0.75, 0.62]
].map(r => [r[0], new THREE.Color(r[1]), new THREE.Color(r[2]), new THREE.Color(r[3]), r[4], r[5]]);
const skyNow = { zen: new THREE.Color(), hor: new THREE.Color(), light: new THREE.Color(), dir: V(0, 1, 0), sunDir: V(0, 1, 0), moonDir: V(0, -1, 0), night: 0 };
const NOISE_GLSL = `float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const SKY_GLSL = `uniform vec3 uZen,uHor,uSunCol,uSunDir,uMoonDir; uniform float uNight,uStorm,uFlash;
  vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.65)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,6.)*.16+pow(s,60.)*.22)*(1.-uNight*.8)*(1.-uStorm*.96); return c+uFlash*vec3(.34,.40,.55)*(.35+.65*smoothstep(.7,0.,y)); }`;
const skyU = { uZen: { value: skyNow.zen }, uHor: { value: skyNow.hor }, uSunCol: { value: skyNow.light }, uSunDir: { value: skyNow.sunDir }, uMoonDir: { value: skyNow.moonDir }, uNight: U.uNight, uTime: U.uTime, uStorm: { value: 0 }, uFlash: { value: 0 }, uRainy: { value: 0 } };
// clouds over a sky colour c in direction d. The sea and the pools mirror them, with less detail (N octaves)
const CLOUD_GLSL = `float cfb(vec2 q,int N){ float f=0.,a=.5,t=0.; for(int i=0;i<7;i++){ if(i>=N) break; f+=n2(q)*a; t+=a; a*=.5; q=q*2.07+vec2(3.7,1.9); } return f/t; }
  vec3 clouds(vec3 d,vec3 c,float t,int N,out float cl){ cl=0.; if(d.y<.005) return c; vec2 q=d.xz/(d.y+.13)*1.15+t*(.006+.02*uStorm); vec2 w=vec2(n2(q*.8+t*.004),n2(q*.8+9.))-.5; float f=cfb(q+w*.7,N), g=cfb(q+w*.7+uSunDir.xz*.20+vec2(0.,.03),min(N,4));
    cl=smoothstep(.50-.33*uStorm,.74-.18*uStorm,f)*smoothstep(.015,.2-.13*uStorm,d.y); float lit=smoothstep(-.10,.13,f-g), thick=smoothstep(.5,.85,f), s=max(dot(d,uSunDir),0.); float day=1.-uNight, clr=1.-uStorm*.9;
    vec3 dark=mix(uHor,uZen,.45)*mix(.80,.42,uStorm)*(1.-.28*thick), light=mix(uHor*1.1,uSunCol*1.05,.45*clr*day+.1)*(1.+.15*day); vec3 k=mix(dark,light,lit*mix(1.,.35,uStorm))+uSunCol*pow(s,9.)*(1.-thick)*.55*day*clr; k+=uFlash*vec3(.5,.56,.72)*smoothstep(.35,.7,f);
    c=mix(c,k,cl*mix(.80,.97,uStorm)); float ci=smoothstep(.45,.85,n2(d.xz/(d.y+.3)*vec2(1.3,5.)+t*.004)*.6+n2(d.xz/(d.y+.3)*vec2(3.,11.)+7.)*.4)*smoothstep(.08,.4,d.y)*(1.-cl)*clr; return mix(c,light,ci*.20); }`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: SKY_GLSL + NOISE_GLSL + CLOUD_GLSL + `varying vec3 vD; uniform float uTime;
    float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float stars(vec3 d,float k,float cut){ vec3 p=d*k, g=floor(p); float r=h(g); if(r<cut) return 0.; vec3 o=vec3(h(g+1.7),h(g+4.1),h(g+8.3))*.5+.25; float l=length(p-g-o); return smoothstep(.30,.0,l)*(.45+.55*h(g+2.9))*(.7+.3*sin(uTime*(1.+3.*h(g+5.))+r*900.)); }
    void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=dot(d,uSunDir), m=dot(d,uMoonDir), clear=1.-uStorm, cl=0.;
      if(uNight>.02){ float band=exp(-pow(dot(d,normalize(vec3(.55,.35,-.75)))*3.2,2.)), mw=band*(n2(d.xy*7.+d.z*5.)*.6+n2(d.zy*17.)*.4); float st=stars(d,150.,.9955-.004*band)+stars(d,80.,.9985)*1.6; c+=uNight*clear*smoothstep(.0,.25,d.y)*(st*vec3(.95,.97,1.1)*1.5+mw*vec3(.045,.05,.085)); }
      if(m>.99){ vec3 a=normalize(cross(uMoonDir,vec3(0.,1.,0.))), b=cross(a,uMoonDir); vec2 q=vec2(dot(d,a),dot(d,b))*27.; float r=length(q), f=n2(q*2.3+4.)*.6+n2(q*5.+1.)*.4; c+=uNight*clear*smoothstep(1.,.93,r)*(mix(vec3(.62,.70,.82),vec3(1.05,1.08,1.1),smoothstep(.32,.62,f))*(1.-.35*r*r))*1.5; }
      c+=vec3(.2,.28,.42)*pow(max(m,0.),70.)*.7*uNight*clear; c+=uSunCol*smoothstep(.99935,.9997,s)*7.*step(-.05,uSunDir.y)*clear; c=clouds(d,c,uTime,6,cl);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

// ---- the sea: one sheet that goes up and down. The height map tells it how deep it is; the swell dies out in the shallows ----
// each wave: direction, waves per metre x 2 pi, speed, height, phase, and the distances over which it fades from view
const WAVES = [[0.86, 0.51, 0.1366, 1.157, 1.0, 0, 170, 460], [0.42, 0.91, 0.2327, 1.51, 0.55, 1.7, 95, 270], [0.98, -0.19, 0.483, 2.18, 0.24, 4.1, 48, 130], [-0.35, 0.94, 0.898, 2.97, 0.10, 2.2, 22, 62]], SWELL = { value: 0.1 };
const waveAt = (x, z) => { let h = 0; for (const w of WAVES) h += w[4] * (2 * Math.exp(Math.sin((x * w[0] + z * w[1]) * w[2] + G.clock * w[3] + w[5]) - 1) - 0.93); return h * SWELL.value; };
const swellIn = (x, z) => clamp((G.sea - heightAt(x, z)) / (1 + SWELL.value * 2.2), 0, 1);
const waterY = (x, z) => G.sea + (Math.max(Math.abs(x), Math.abs(z)) > HALF - 2 ? 1 : swellIn(x, z)) * waveAt(x, z);   // the water's surface right here, right now
function seaGrid() { const near = LOWQ() ? 2 : 1, half = 32, line = []; for (let v = 0; v <= half; v += near) line.push(v); let d = near; while (line[line.length - 1] < 1250) { d *= LOWQ() ? 1.26 : 1.18; line.push(line[line.length - 1] + d); } const ax = line.slice(1).reverse().map(v => -v).concat(line), n = ax.length, p = new Float32Array(n * n * 3), ix = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { p[(j * n + i) * 3] = ax[i]; p[(j * n + i) * 3 + 2] = ax[j]; if (i < n - 1 && j < n - 1) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); return g; }
let sea = null;
sea = new THREE.Mesh(seaGrid(), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false,
  uniforms: Object.assign({ uH: { value: null }, uFogD: { value: 0.006 }, uLight: { value: 1 }, uUnder: { value: 0 }, uSwell: SWELL, uRain: { value: 0 }, tBehind: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.07, 1400) }, uProj: { value: camera.projectionMatrix }, uWL: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uWC: { value: [0, 1, 2].map(() => V(0, 0, 0)) } }, skyU),
  vertexShader: `varying vec3 vP; varying vec3 vW; uniform sampler2D uH; uniform float uTime,uSwell;
    float w1(vec2 p, float dx, float dz, float k, float w, float a, float ph){ return a*(2.*exp(sin((p.x*dx+p.y*dz)*k+uTime*w+ph)-1.)-.93); }
    float swell(vec2 p, vec4 f){ return ${WAVES.map((w, i) => `w1(p,${w.slice(0, 6).map(v => v.toFixed(4)).join(',')})*f.${'xyzw'[i]}`).join('+')}; }
    void main(){ vec4 w=modelMatrix*vec4(position,1.); float dist=length(w.xyz-cameraPosition); vec4 f=vec4(${WAVES.map(w => `1.-smoothstep(${w[6].toFixed(1)},${w[7].toFixed(1)},dist)`).join(',')});
      float g=max(abs(w.x),abs(w.z))>${(HALF - 2).toFixed(1)}?-40.:texture2D(uH,(w.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r, k=uSwell*clamp((w.y-g)/(1.+uSwell*2.2),0.,1.), h=swell(w.xz,f);
      vW=vec3((swell(w.xz+vec2(.7,0.),f)-h)*k/.7,(swell(w.xz+vec2(0.,.7),f)-h)*k/.7,h*k); w.y+=h*k; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: 'precision highp float;\n' + SKY_GLSL + NOISE_GLSL + CLOUD_GLSL + `uniform sampler2D tBehind; uniform vec2 uRes,uNF; uniform mat4 uProj; uniform vec4 uWL[3]; uniform vec3 uWC[3]; varying vec3 vP; varying vec3 vW; uniform sampler2D uH; uniform float uTime,uFogD,uLight,uUnder,uSwell,uRain;
    float wv(vec2 p){ return n2(p*.22+vec2(uTime*.16,uTime*.11))*1.1+n2(p*.6-vec2(uTime*.3,-uTime*.2))*.5+n2(p*1.7+vec2(-uTime*.5,uTime*.42))*.2; }
    void main(){
      float g=texture2D(uH,(vP.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r; if(max(abs(vP.x),abs(vP.z))>${(HALF - 2).toFixed(1)}) g=-44.; float dep=vP.y-g;
      float gs=length(vec2(texture2D(uH,(vP.xz+vec2(1.5,0.)+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r,texture2D(uH,(vP.xz+vec2(0.,1.5)+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r)-g)/1.5, far=dep/max(gs,.012);   // how steep the bottom is, and so roughly how far it is to the water's edge: foam keeps to the edge, also where the bottom is flat
      vec3 v=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP), fl=1./(1.+dist*.02);
      float e=.35, rough=1.1+uSwell*.7, a=wv(vP.xz), nx=wv(vP.xz+vec2(e,0.))-a, nz=wv(vP.xz+vec2(0.,e))-a; vec3 n=normalize(vec3(-nx*rough*fl-vW.x,1.,-nz*rough*fl-vW.y));
      if(uRain>.02&&dist<26.){ vec2 q=vP.xz*2.6, c=floor(q); float r=h2(c+floor(uTime*3.+h2(c)*9.)), l=length(fract(q)-.5), t=fract(uTime*3.+h2(c)*9.); n.xz+=(fract(q)-.5)*step(1.-uRain*.75,r)*smoothstep(.09,0.,abs(l-t*.45))*(1.-t)*2.2; n=normalize(n); }
      #ifdef HI
      { n.xz+=(vec2(n2(vP.xz*4.3+uTime*.9),n2(vP.zx*4.3-uTime*.8+5.))-.5)*.16/(1.+dist*.06); n=normalize(n); float zw=uNF.x*uNF.y/(uNF.y-gl_FragCoord.z*(uNF.y-uNF.x)); vec2 suv=gl_FragCoord.xy/uRes; float cl;
        if(uUnder>.5){   // from below: the sky squeezed into a bright round window, and past its edge the sea looks back at itself
          vec3 w=refract(-v,vec3(n.x*2.2,-1.,n.z*2.2)*vec3(-1.,1.,-1.),1.33); float up=max(-v.y,0.), win=smoothstep(.60,.74,up+(n.x+n.z)*.35); vec3 sk=clouds(normalize(vec3(-v.x*1.5,max(up,.1),-v.z*1.5)),skyBase(normalize(vec3(-v.x*1.5,max(up,.1),-v.z*1.5))),uTime,3,cl); vec3 deep=vec3(.010,.105,.125)*uLight;
          vec3 c=mix(deep*(1.+1.6*smoothstep(.2,.9,n2(vP.xz*.7+uTime*.4))),sk*vec3(.55,.95,.95)*1.25,win)+uFlash*vec3(.35,.45,.5)*(.3+win); c+=uSunCol*pow(max(dot(normalize(vec3(-v.x*1.5,max(up,.1),-v.z*1.5)+n*.3),uSunDir),0.),60.)*2.*(1.-uNight)*(1.-uStorm); gl_FragColor=vec4(c,.94);
        } else {
          ivec2 bs=textureSize(tBehind,0)-1, bc=min(ivec2(gl_FragCoord.xy*.5),bs); vec4 b0=texelFetch(tBehind,bc,0); if(b0.a<zw*1.002) for(int i=0;i<4;i++){ vec4 k=texelFetch(tBehind,clamp(bc+(i==0?ivec2(0,1):i==1?ivec2(1,0):i==2?ivec2(-1,0):ivec2(0,2)),ivec2(0),bs),0); if(k.a>zw){ b0=k; break; } } float th0=max(b0.a-zw,0.)*dist/zw; vec2 off=(n.xz+vW.xy*-.2)*min(th0*.35,1.)*.085/(1.+zw*.035); vec4 b1=texture2D(tBehind,clamp(suv+off,.001,.999)); if(b1.a<zw) b1=b0; float th=max(b1.a-zw,0.)*dist/zw;
          float f=.02+.98*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y)+.004; r=normalize(r); vec3 sk=clouds(r,skyBase(r),uTime,dist<90.?4:2,cl);
          // what stands above the water, mirrored in it
          { float t=.5+dist*.02, hit=0.; vec3 q=vP; vec2 uv=suv; vec4 bb=vec4(0.); float lo=0.; for(int i=0;i<13;i++){ q=vP+r*t; vec4 e=viewMatrix*vec4(q,1.); vec4 k=uProj*e; uv=k.xy/k.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y>1.||e.z>0.) break; bb=texture2D(tBehind,uv); if(bb.a<-e.z&&bb.a>zw+.02*t&&bb.a>-e.z-(1.2+t*.55)){ hit=1.; break; } lo=t; t*=1.42; }
            if(hit>.5){ float hi=t; for(int i=0;i<4;i++){ float m=(lo+hi)*.5; vec4 e=viewMatrix*vec4(vP+r*m,1.), k=uProj*e; uv=k.xy/k.w*.5+.5; bb=texture2D(tBehind,uv); if(bb.a<-e.z) hi=m; else lo=m; } float zz=-(viewMatrix*vec4(vP+r*hi,1.)).z; sk=mix(sk,bb.rgb,smoothstep(0.,.08,uv.x)*smoothstep(1.,.92,uv.x)*smoothstep(1.,.90,uv.y)*step(bb.a,900.)*(1.-smoothstep(.35+hi*.05,.8+hi*.16,abs(zz-bb.a)))); } }
          vec3 tint=mix(vec3(.018,.200,.215),vec3(.020,.095,.105),uStorm)*uLight, ab=exp(-th*mix(vec3(.40,.085,.070),vec3(.50,.23,.20),uStorm)); vec3 c=b1.rgb*mix(vec3(1.),vec3(.86,.96,.95),min(th*3.,1.))*ab+tint*(1.-ab); c+=vec3(.02,.22,.18)*uLight*max(vW.z,0.)*(.35+.9*pow(max(dot(-v,uSunDir),0.),3.));
          c=mix(c,sk,clamp(f*1.05,0.,1.)); vec3 h=normalize(uSunDir+v); float sd=1.-smoothstep(0.,.9,uStorm); c+=uSunCol*(pow(max(dot(n,h),0.),900.)*26.+pow(max(dot(n,h),0.),120.)*1.1)*(1.-uNight)*sd; vec3 hm=normalize(uMoonDir+v); c+=vec3(.55,.70,1.)*(pow(max(dot(n,hm),0.),700.)*9.+pow(max(dot(n,hm),0.),70.)*.35)*uNight*sd+uFlash*vec3(.5,.6,.75)*(pow(max(r.y,0.),3.)*.5+.12);
          for(int i=0;i<3;i++) if(uWL[i].w>0.){ vec3 l=uWL[i].xyz-vP; float d2=dot(l,l); vec3 hl=normalize(normalize(l)+v); c+=uWC[i]*uWL[i].w*(pow(max(dot(n,hl),0.),260.)*2.2+.012)/(1.+d2*.08); }
          float vd=min(dep,th0*max(abs(v.y),.04)+max(0.,th0-6.)), nn=n2(vP.xz*1.4+uTime*.25), n3=n2(vP.xz*5.2-uTime*.35), lace=smoothstep(.36,.62,abs(n2(vP.xz*3.1+n3*.9+uTime*.12)-.5)*-2.+1.)*.7+n3*.45, wl=sin(dep*4.2+uTime*1.25+n2(vP.xz*.3)*5.);
          float foam=smoothstep(.36+.16*sin(uTime*.9+vP.x*.2),.02,max(vd,far*.24)+nn*.16-.05)*(.55+.6*lace)+smoothstep(.80,1.,wl)*smoothstep(2.6,.3,dep)*smoothstep(.02,.07,gs)*smoothstep(.30,.75,nn)*lace*.95; foam+=smoothstep(.30,1.05,vW.z/max(uSwell,.01)*.62+(n2(vP.xz*.5-uTime*.2)-.5)*.9)*smoothstep(.40,.85,lace)*smoothstep(.35,1.2,uSwell)*1.1; foam=clamp(foam,0.,1.);
          c=mix(c,(uHor*.45+uSunCol*.42*(1.-uNight)*(1.-uStorm*.7)+uZen*.25)*(1.+uFlash)+uFlash*.4,foam*.92); float fg=1.-exp(-uFogD*uFogD*dist*dist); vec3 fc=mix(uHor,skyBase(normalize(-v*vec3(1.,0.,1.))),.6); c=mix(c,fc,fg);
          gl_FragColor=vec4(c,max(smoothstep(0.,.05,dep),fg)); }
        return; }
      #endif
      if(uUnder>.5){ float b=pow(max(dot(n,v*vec3(1.,-1.,1.)),0.),2.); vec3 c=mix(vec3(.02,.17,.2),uHor*.8+vec3(0.,.1,.1),b*.7)*uLight+uFlash*vec3(.35,.45,.5)*(.4+b); gl_FragColor=vec4(c,.75); }
      else {
        float f=.03+.97*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 sk=skyBase(r);
        vec3 body=mix(mix(vec3(.12,.56,.52),vec3(.10,.30,.32),uStorm),mix(vec3(.012,.13,.2),vec3(.012,.075,.10),uStorm),1.-exp(-max(dep,0.)*.3))*uLight; body+=vec3(.02,.16,.15)*max(vW.z,0.)*uLight*.5; vec3 c=mix(body,sk,f*.85);
        c+=uSunCol*pow(max(dot(r,uSunDir),0.),240.)*2.2*(1.-uNight)*(1.-uStorm)+vec3(.6,.75,1.)*pow(max(dot(r,uMoonDir),0.),160.)*.8*uNight*(1.-uStorm*.8)+uFlash*vec3(.5,.6,.75)*(pow(max(r.y,0.),3.)*.5+.12);
        float nn=n2(vP.xz*1.4+uTime*.25), wl=sin(dep*4.2+uTime*1.25+n2(vP.xz*.3)*5.); float foam=smoothstep(.42+.2*sin(uTime*.9+vP.x*.2),.04,max(dep,far*.24)+nn*.22-.08)+smoothstep(.86,1.,wl)*smoothstep(2.4,.3,dep)*smoothstep(.02,.07,gs)*smoothstep(.35,.7,nn)*.75;
        foam+=smoothstep(.30,1.05,vW.z/max(uSwell,.01)*.62+(n2(vP.xz*.5-uTime*.2)-.5)*.9)*smoothstep(.45,.8,n2(vP.xz*2.3+uTime*.6)*.6+nn*.5)*(.35+.9*smoothstep(.25,.7,n2(vP.xz*7.+uTime*.9)))*smoothstep(.35,1.2,uSwell);
        foam=clamp(foam,0.,1.)*.9; c=mix(c,vec3(.93,.97,.95)*(uLight*.85+.1+uFlash*.5),foam);
        float al=max(mix(.42,.95,1.-exp(-max(dep,0.)*.5)),max(foam,f));
        float fg=1.-exp(-uFogD*uFogD*dist*dist); vec3 fc=mix(uHor,skyBase(normalize(-v*vec3(1.,0.,1.))),.6); gl_FragColor=vec4(mix(c,fc,fg),mix(al,1.,fg)); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sea.frustumCulled = false; sea.renderOrder = 2; scene.add(sea);
addEventListener('resize', resize); applyQuality();

// ---- rain: streaks that wrap round the camera, all moved by the shader ----
// what keeps it off: buildings, wrecks and the lighthouse, drawn from above along the way the rain falls into a small picture of
// heights round the camera. Drops and splashes stop at whatever is up there (with its neighbours, so that none slips between two planks)
const Shelter = {
  SPAN: 40, on: 0, t: 0, u: { uCov: { value: null }, uCC: { value: new THREE.Vector3() }, uCW: { value: new THREE.Vector2() }, uCOn: { value: 0 } },
  GLSL: `uniform sampler2D uCov; uniform vec3 uCC; uniform vec2 uCW; uniform float uCOn; float cov1(vec2 p){ vec4 t=texture2D(uCov,p); return t.a>.5?(floor(t.r*255.+.5)+t.g)/255.*80.:-999.; }
    float cover(vec3 w){ if(uCOn<.5) return -999.; vec3 r=w-uCC; vec2 p=(r.xz-uCW*r.y)/40.; if(max(abs(p.x),abs(p.y))>.49) return -999.; p+=.5; float e=1./256.; return uCC.y-30.+max(cov1(p),max(max(cov1(p+vec2(e,0.)),cov1(p-vec2(e,0.))),max(cov1(p+vec2(0.,e)),cov1(p-vec2(0.,e))))); }`,
  init() {
    this.rt = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.u.uCov.value = this.rt.texture; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.OrthographicCamera(-4e3, 4e3, 4e3, -4e3, -4e3, 4e3);   // (only so that nothing is left out: the shader does the rest)
    this.scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: this.u, vertexShader: 'uniform vec3 uCC; uniform vec2 uCW; varying float vH; void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz-uCC; vH=r.y; gl_Position=vec4((r.xz-uCW*r.y)/20.,(10.-r.y)/42.,1.); }', fragmentShader: 'varying float vH; void main(){ float h=clamp((vH+30.)/80.,0.,.9999)*255.; gl_FragColor=vec4(floor(h)/255.,fract(h),0.,1.); }' });
  },
  // drawn again a few times a second while it rains, if there is anything about
  step(wind) {
    const c = camera.position, now = performance.now(); if (now - this.t < 250 && now > this.t && Math.hypot(c.x - this.u.uCC.value.x, c.z - this.u.uCC.value.z) < 1.5) return; this.t = now;
    const near = [], put = (m, x, z, r) => { if (m && Math.hypot(x - c.x, z - c.z) < 24 + r) near.push(m); }; for (const p of Build.list) if (p.kind !== 'campfire') put(p.mesh, p.x, p.z, 2); for (const w of G.sites) put(w.mesh, w.x, w.z, 26); if (Beacon.group) put(Beacon.group.children[0], Beacon.x, Beacon.z, 3);
    if (!(this.u.uCOn.value = near.length ? 1 : 0)) return; if (!this.rt) this.init(); this.u.uCC.value.copy(c); this.u.uCW.value.copy(wind); this.scene.children = near; for (const m of near) m.updateMatrixWorld();
    const col = renderer.getClearColor(_c1).getHex(), a = renderer.getClearAlpha(), rt = renderer.getRenderTarget(); renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.cam); renderer.setRenderTarget(rt); renderer.setClearColor(col, a);
    this.scene.children = [];
  }
};
// falling drops round the camera (thin upright cards that face it), and the little crowns they throw up where they land
const RainFX = (() => {
  const N = 2600, M = 900, r = rng(5), pos = new Float32Array(N * 12), at = new Float32Array(N * 8), idx = []; for (let i = 0; i < N; i++) { const s = [r(), r(), r()]; for (let k = 0; k < 4; k++) { pos.set(s, i * 12 + k * 3); at[i * 8 + k * 2] = k >> 1; at[i * 8 + k * 2 + 1] = k & 1 ? 1 : -1; } const o = i * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(at, 2)); g.setIndex(idx);
  const u = { uTime: U.uTime, uSea: U.uSea, uAmt: { value: 0 }, uWind: { value: new THREE.Vector2(0.15, 0.05) }, uRoof: { value: 0 }, uTint: { value: new THREE.Color('#cfe0e6') }, uK: { value: 0.34 }, uH: { value: null }, uPx: { value: 800 }, ...Shelter.u }, opt = { transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({
    vertexShader: `attribute vec2 aT; uniform float uTime,uAmt,uRoof,uPx; uniform vec2 uWind; varying float vA; varying vec2 vT; ${Shelter.GLSL} void main(){ vec3 B=vec3(26.,18.,26.); float sp=21.+position.x*7.; vec3 c=cameraPosition, q; float y=mod(position.y*B.y-uTime*sp-c.y,B.y); q.y=y-B.y*.45; vT=aT;
      q.xz=mod(position.xz*B.xz-uTime*uWind*sp-c.xz,B.xz)-B.xz*.5; float d=length(q.xz); vA=step(position.z*.97+.03*position.x,uAmt)*smoothstep(13.,7.,d)*(uRoof>.5?step(3.2,d):smoothstep(.25,.9,d)); if(vA>.01) vA*=step(cover(c+q),c.y+q.y); vec3 fall=vec3(uWind.x,1.,uWind.y), side=normalize(cross(fall,q)); float w=max(.0032+position.y*.003,.62*d/uPx); vA*=clamp((.0032+position.y*.003)/w,.35,1.);
      q+=fall*aT.x*(.42+position.x*.34)+side*aT.y*w; gl_Position=projectionMatrix*viewMatrix*vec4(c+q,1.); if(vA<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying float vA; varying vec2 vT; uniform vec3 uTint; uniform float uK; void main(){ gl_FragColor=vec4(uTint,vA*uK*(.35+.65*smoothstep(1.,.1,vT.x))*(1.-vT.y*vT.y*.7)); }' }, opt))); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
  const sp = new Float32Array(M * 3).map(() => r()), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const crowns = new THREE.Points(sg, new THREE.ShaderMaterial(Object.assign({
    vertexShader: `uniform float uTime,uAmt,uRoof,uPx,uSea; uniform sampler2D uH; varying float vA,vK; ${Shelter.GLSL} void main(){ float t=uTime*(1.9+position.x)+position.z*17., n=floor(t); vK=fract(t); vec2 h=fract(sin(vec2(dot(position.xy+mod(n,97.)*.0131,vec2(127.1,311.7)),dot(position.yx+mod(n,89.)*.0173,vec2(269.5,183.3))))*4375.5453), c=cameraPosition.xz, q=(sqrt(h.x)*11.+.5)*vec2(cos(h.y*6.2832),sin(h.y*6.2832)); float d=length(q); q+=c;
      float g=texture2D(uH,(q+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r; vA=step(position.z,uAmt*1.1)*smoothstep(11.5,6.,d)*(uRoof>.5?step(3.4,d):1.); vec3 w=vec3(q.x,max(g,uSea),q.y); float k=cover(w); if(k>w.y+.05) w+=vec3(uCW.x,1.,uCW.y)*(k-w.y); vec4 p=viewMatrix*vec4(w+vec3(0.,.05,0.),1.); gl_Position=projectionMatrix*p; gl_PointSize=uPx*(.13+.10*position.y)/max(.4,-p.z); if(vA<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying float vA,vK; uniform vec3 uTint; uniform float uK; float dot2(vec2 p,vec2 c,float r){ return smoothstep(r,r*.35,length(p-c)); } void main(){ vec2 p=gl_PointCoord*2.-1.; float up=vK*(1.-vK)*4., r=length(vec2(p.x,(p.y-.62)*2.6)), a=smoothstep(.15,.03,abs(r-vK*.85))*.7*step(-.1,p.y); a+=dot2(p,vec2(-.42*vK,.5-up*.9),.15)+dot2(p,vec2(.36*vK,.5-up*1.15),.13)+dot2(p,vec2(.05,.5-up*1.35),.12); gl_FragColor=vec4(uTint,min(a,1.)*vA*(1.-vK*vK)*min(uK*2.4,.8)); }' }, opt))); crowns.frustumCulled = false; crowns.renderOrder = 6; crowns.visible = false; scene.add(crowns);
  return { u, mesh: m, set(amt, wind, roof, light) { m.visible = crowns.visible = amt > 0.02; if (!m.visible) return; u.uH.value = heightTex; u.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); u.uAmt.value = amt; u.uWind.value.set(0.08 + wind * 0.38, 0.05 + wind * 0.16); u.uRoof.value = roof ? 1 : 0; if (roof || G.state === 'intro') u.uCOn.value = 0; else Shelter.step(u.uWind.value); u.uTint.value.set('#dbe9ee').multiplyScalar(light); u.uK.value = (0.40 + 0.24 * clamp(light * 1.6 - 0.65, 0, 1)) * (Gfx.on ? 0.62 : 1); } };
})();

const _c1 = new THREE.Color(), _c2 = new THREE.Color(), nightAt = h => (h %= 24) < 12 ? 1 - ss(4.6, 6, h) : ss(19.2, 20.8, h);   // 0 by day, 1 in the dark
// w: what the weather is doing (weather.js): storm, fog, rain, wind and flash, all 0 to 1
function updateSky(hour, focus, under, w) {
  const h = hour % 24; let k = 1; while (SKY[k][0] < h) k++; const a = SKY[k - 1], b = SKY[k], t = (h - a[0]) / (b[0] - a[0]), st = Math.max(w.storm, Math.min(1, w.rain * 1.12));
  skyNow.zen.lerpColors(a[1], b[1], t); skyNow.hor.lerpColors(a[2], b[2], t); skyNow.light.lerpColors(a[3], b[3], t);
  const day = (h - 5.2) / 14.6 * Math.PI; skyNow.sunDir.set(Math.cos(day), Math.sin(day), 0.38).normalize(); const nt = ((h + 24 - 19) % 24) / 11.5 * Math.PI; skyNow.moonDir.set(Math.cos(nt), Math.sin(nt) * 0.85, -0.45).normalize();
  const night = skyNow.night = nightAt(h); U.uNight.value = night; const bright = lerp(1, 0.16, night);
  skyNow.zen.lerp(_c1.set('#44525c').multiplyScalar(bright), st * 0.92); skyNow.hor.lerp(_c1.set('#76858b').multiplyScalar(bright), Math.max(st * 0.93, w.fog * 0.6)); skyU.uStorm.value = st; skyU.uFlash.value = w.flash; skyU.uRainy.value += (w.rain - skyU.uRainy.value) * 0.004;
  const useMoon = h > 19.9 || h < 5.3, dir = skyNow.dir.copy(useMoon ? skyNow.moonDir : skyNow.sunDir); if (dir.y < 0.12) { dir.y = 0.12; dir.normalize(); }
  const dip = Math.min(1, Math.min(Math.abs(h - 19.9), Math.abs(h - 5.3)) * 2.5);   // fade through the swap from sun to moon
  sun.color.copy(skyNow.light); sun.intensity = lerp(a[4], b[4], t) * dip * (1 - st * 0.76) * (1 - w.fog * 0.62); hemi.intensity = lerp(a[5], b[5], t) * 1.25 * (1 - st * 0.22) + w.flash * 2.6; hemi.color.copy(skyNow.zen).lerp(_c1.set('#ffffff'), 0.45); hemi.groundColor.copy(skyNow.hor).multiplyScalar(0.55);
  if (sun.target) { const step = 96 / sun.shadow.mapSize.x * 4, fx = Math.round(focus.x / step) * step, fz = Math.round(focus.z / step) * step, fy = Math.round(focus.y / step) * step; sun.target.position.set(fx, fy, fz); sun.position.set(fx, fy, fz).addScaledVector(dir, 110); } else sun.position.copy(dir);
  const lit = lerp(0.95, 0.2, night) * (1 - st * 0.45), su = sea.material.uniforms; su.uLight.value = lit; su.uUnder.value = under ? 1 : 0; su.uRain.value = w.rain; sea.material.depthWrite = SWELL.value > 0.5 || Gfx.on;
  if (under) { scene.fog.color.set('#0d4a55').multiplyScalar(lerp(0.25, 1, 1 - night) * (1 - st * 0.35)).add(_c2.set('#2d5a66').multiplyScalar(w.flash)); scene.fog.density = 0.075; } else { scene.fog.color.copy(skyNow.hor).add(_c2.set('#5a6880').multiplyScalar(w.flash * 0.5)); scene.fog.density = (Gfx.on ? lerp(0.0042, 0.0062, night) + st * 0.0045 + w.fog * 0.004 : lerp(0.0050, 0.0085, night) + st * 0.0055 + w.fog * 0.034 + w.mist * 0.004) * (w.thin || 1); }
  su.uFogD.value = scene.fog.density; sky.visible = !under; renderer.setClearColor(scene.fog.color);
  sky.position.copy(camera.position); sea.position.set(Math.round(camera.position.x), G.sea, Math.round(camera.position.z)); U.uSea.value = G.sea; U.uTime.value = G.clock;
}

// ---- particles: one pool of soft dots ----
const FX = (() => {
  const N = 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), list = []; for (let i = 0; i < N; i++) list.push({ life: 0 });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const uH = { value: 800 }, pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH }, vertexShader: 'attribute vec4 aCol; attribute float aSize; varying vec4 vC; varying float vS; uniform float uH; void main(){ vC=aCol; vS=smoothstep(.16,.42,aSize)*step(max(aCol.r,max(aCol.g,aCol.b)),1.05); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(aSize*mix(1.,1.5,vS)*uH/max(-p.z,.2),mix(220.,420.,vS)); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec4 vC; varying float vS; void main(){ float d=length(gl_PointCoord-.5); float a=mix(smoothstep(.5,.28,d),max(exp(-d*d*13.)-.039,0.)*1.05,vS)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a);
      #include <colorspace_fragment>
    }` })); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let n = 0; const c = new THREE.Color();
  return { mesh: pts,
    add(x, y, z, o) { const p = list[n]; n = (n + 1) % N; c.set(o.color || '#fff'); Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: 0.1, grow: 0, a: 1, life: 1 }, o, { r: c.r * (o.glow || 1), gg: c.g * (o.glow || 1), b: c.b * (o.glow || 1) }); p.max = p.life; },
    burst(x, y, z, k, o) { for (let i = 0; i < k; i++) { const s = o.speed || 2, a = Math.random() * TAU, u = Math.random(); this.add(x, y, z, Object.assign({}, o, { vx: Math.cos(a) * s * u, vz: Math.sin(a) * s * u, vy: (o.up || 1.5) * Math.random() * s * 0.6, size: (o.size || 0.1) * (0.6 + Math.random() * 0.8), life: (o.life || 0.6) * (0.6 + Math.random() * 0.7) })); } },
    clear() { for (const p of list) p.life = 0; },
    step(dt) { for (let i = 0; i < N; i++) { const p = list[i]; if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; const k = 1 - p.drag * dt; p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; } if (p.life > 0) { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const f = p.life / p.max; col[i * 4] = p.r; col[i * 4 + 1] = p.gg; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, f * 1.6); size[i] = p.size; } else { size[i] = 0; col[i * 4 + 3] = 0; pos[i * 3 + 1] = -999; } }
      g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aSize.needsUpdate = true; uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  };
})();
