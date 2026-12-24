/* The world's surface: renderer, light, sky, the terrain height map (heightAt), the sea, and particles. */
'use strict';
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x88aabb, 0.006);
const camera = new THREE.PerspectiveCamera(72, 1, 0.07, 1400); camera.rotation.order = 'YXZ'; scene.add(camera);
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x887766, 1); scene.add(sun, sun.target, hemi);
sun.shadow.camera.left = sun.shadow.camera.bottom = -48; sun.shadow.camera.right = sun.shadow.camera.top = 48; sun.shadow.camera.near = 1; sun.shadow.camera.far = 220; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
let pixelScale = 1;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.quality === 'low' ? 1.25 : 2) * pixelScale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 82 : 72; camera.updateProjectionMatrix(); }
function applyQuality() { const hi = settings.quality !== 'low'; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = true; const s = hi ? 2048 : 1024; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } resize(); }
addEventListener('resize', resize); applyQuality();

// ---- shared uniforms and the one material nearly everything uses ----
const U = { uTime: { value: 0 }, uSea: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 } };
// Lambert + vertex colours, plus: wet and dark just above the water, blue and rippling with light below it.
// sway: grass and leaves move in the wind; kelp stands up under water and lies down on the sand when it is dry.
function worldMat(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !!opts.flat, side: opts.double ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uTime,uSea;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${opts.sway ? `#ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          ${opts.sway === 'kelp' ? `float dep = clamp((uSea - ip.y) / 4.0, 0.05, 1.0); float hh = transformed.y;
          transformed.y *= dep; transformed.xz += vec2(sin(ip.x*3.1), cos(ip.z*2.7)) * hh * (1.0 - dep) * 0.55;
          transformed.xz += vec2(sin(uTime*0.9 + ip.x + hh*0.8), cos(uTime*0.7 + ip.z + hh*0.7)) * hh * 0.09 * dep;`
          : `float sw = max(0.0, transformed.y - ${opts.swayFrom || '0.0'}) * ${opts.swayAmt || '0.12'}; transformed.x += sin(uTime*1.7 + ip.x*0.35 + ip.z*0.2) * sw; transformed.z += cos(uTime*1.3 + ip.z*0.35) * sw * 0.7;`}
        #endif` : ''}
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWp = (modelMatrix * wp4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform float uTime,uSea,uWet,uNight;
        float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opts.ground ? `float gn = vn(vWp.xz*1.7)*.5 + vn(vWp.xz*7.)*.3 + vn(vWp.xz*23.)*.2; diffuseColor.rgb *= 0.78 + gn*0.44;
        float bed = smoothstep(1.2,-1.5,vWp.y); float rip = sin(vWp.x*3.2 + vWp.z*1.4 + vn(vWp.xz*.5)*9.); diffuseColor.rgb *= 1.0 + bed*rip*0.07;` : ''}
        float wet = smoothstep(uWet + 0.35, uWet - 0.1, vWp.y), damp = smoothstep(uSea + 1.3, uSea, vWp.y);
        ${opts.dry ? '' : 'diffuseColor.rgb *= 1.0 - wet*0.14 - damp*0.2;'}
        float below = smoothstep(uSea + 0.05, uSea - 0.6, vWp.y); ${opts.dry ? 'below = 0.0;' : ''}
        if (below > 0.0) { vec2 q = vWp.xz*0.55 + vWp.y*0.2; float c1 = sin(q.x*3.+uTime*1.1+sin(q.y*2.3+uTime)*1.4), c2 = sin(q.y*3.1-uTime*.9+sin(q.x*2.1-uTime*.7)*1.5); float ca = pow(max(0.0, 1.0-abs(c1+c2)*0.6), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.55,.92,1.05) + ca*vec3(.09,.14,.12)*(1.0-uNight), below*0.85); }`);
  };
  m.customProgramCacheKey = () => JSON.stringify(opts);
  return m;
}
const MAT = { flat: worldMat(), held: worldMat({ dry: 1 }), ground: worldMat({ ground: 1, flat: 1 }), grass: worldMat({ sway: 'wind', double: 1 }), palm: worldMat({ sway: 'wind', swayFrom: '2.0', swayAmt: '0.03', double: 1 }), kelp: worldMat({ sway: 'kelp', double: 1 }) };

// ---- terrain: a height map 480 m square, 2 m cells ----
const HN = 240, CELL = 2, HALF = HN * CELL / 2, HM = new Float32Array((HN + 1) * (HN + 1));
function heightAt(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, HN - 0.001), fz = clamp((z + HALF) / CELL, 0, HN - 0.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = HN + 1;
  const a = HM[j * W + i], b = HM[j * W + i + 1], c = HM[(j + 1) * W + i], d = HM[(j + 1) * W + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const slopeAt = (x, z) => Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3;
const HILL = { x: 16, z: -14 };
let ISLETS = [], FLAT = [];
const BED = [[0, -2], [62, -2.6], [78, -4.6], [100, -5.6], [122, -6.6], [138, -7.8], [156, -9.2], [172, -10.4], [186, -13], [205, -20], [240, -34]];
function bedAt(r) { for (let i = 1; i < BED.length; i++) if (r < BED[i][0]) return lerp(BED[i - 1][1], BED[i][1], smooth((r - BED[i - 1][0]) / (BED[i][0] - BED[i - 1][0]))); return -34; }
function rawHeight(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), edge = 56 * (0.86 + 0.34 * fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, 2)), d = r / edge;
  let h = bedAt(r) + (fbm(x * 0.035, z * 0.035, 3) - 0.5) * 3.4;
  const ch = Math.abs(noise(x * 0.018 + 40, z * 0.018 + 9) - 0.5); if (r > 70) h -= 2.3 * ss(0.06, 0, ch) * ss(66, 82, r) * ss(185, 160, r);   // channels that keep water in them
  const land = 6.2 * ss(1.02, 0.5, d) + 1.1 * ss(1.35, 0.95, d) + (fbm(x * 0.06, z * 0.06, 3) - 0.5) * 2.2 * ss(1, 0.7, d);
  const hill = 8.6 * Math.exp(-(((x - HILL.x) ** 2 + (z - HILL.z) ** 2) / 300));
  h = lerp(h, land - 0.5 + hill, ss(1.55, 0.98, d));
  for (const s of ISLETS) { const q = Math.hypot(x - s.x, z - s.z) / s.r; if (q < 2) h = lerp(h, s.h * ss(1.05, 0.2, q) - 0.4 + (noise(x * 0.2, z * 0.2) - 0.5), ss(1.9, 0.9, q)); }
  for (const f of FLAT) { const q = Math.hypot(x - f.x, z - f.z); h = lerp(h, f.y, ss(f.r * 1.7, f.r, q)); }
  return h;
}
let terrain = null, heightTex = null;
function buildTerrain() {
  const W = HN + 1; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) HM[j * W + i] = rawHeight(i * CELL - HALF, j * CELL - HALF);
  const pos = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), idx = new Uint32Array(HN * HN * 6), half = new Uint16Array(W * W), c = new THREE.Color(), c2 = new THREE.Color();
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = i * CELL - HALF, z = j * CELL - HALF, y = HM[k], s = slopeAt(x, z), n = fbm(x * 0.05 + 3, z * 0.05 + 8, 3), n2 = noise(x * 0.21, z * 0.21);
    pos.set([x, y, z], k * 3); half[k] = THREE.DataUtils.toHalfFloat(y);
    c.set('#e3c48c');                                                               // beach
    c.lerp(c2.set(n2 > 0.5 ? '#7f9b4a' : '#93a653'), ss(2.3, 3.4, y + n2)); c.lerp(c2.set('#5f8045'), ss(5, 9, y) * 0.8);
    c.lerp(c2.set('#c79a78'), ss(0.2, -3, y)); c.lerp(c2.set(n > 0.52 ? '#8d7a83' : '#b08872'), ss(-3, -5.5, y)); c.lerp(c2.set('#7c8a63'), ss(0.55, 0.7, n) * ss(-2, -5, y) * 0.7); c.lerp(c2.set('#5b6470'), ss(-7, -11, y) * 0.75);
    c.lerp(c2.set(y > 0 ? '#8c8378' : '#6c6468'), ss(0.62, 1.05, s));               // steep rock
    col.set([c.r, c.g, c.b], k * 3);
  }
  let q = 0; for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const a = j * W + i, b = a + 1, e = a + W, d = e + 1; idx.set([a, e, b, b, e, d], q); q += 6; }
  if (terrain) { scene.remove(terrain); terrain.geometry.dispose(); heightTex.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  terrain = new THREE.Mesh(g, MAT.ground); terrain.receiveShadow = true; scene.add(terrain);
  heightTex = new THREE.DataTexture(half, W, W, THREE.RedFormat, THREE.HalfFloatType); heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter; heightTex.needsUpdate = true; sea.material.uniforms.uH.value = heightTex;
}

// ---- sky and light through the day ----
const SKY = [   // hour, zenith, horizon, light colour, light strength, ambient strength
  [0, '#0b1734', '#1b3350', '#9fc0ff', 0.75, 0.62], [4.6, '#0f1d3f', '#2c4362', '#9fc0ff', 0.7, 0.62], [5.6, '#33517f', '#f0956a', '#ffa873', 1.1, 0.8], [7, '#4d8cc0', '#f5cf9f', '#ffd3a0', 2.3, 1.05], [9.5, '#3f8ccb', '#bfdcdf', '#fff1d8', 3, 1.25],
  [15.5, '#3f86c4', '#cfdccf', '#ffeccb', 3, 1.2], [18, '#4a6fa6', '#ffbd7a', '#ffb573', 2.4, 1], [19.4, '#3b3f73', '#ff7f5c', '#ff8558', 1.3, 0.75], [20.6, '#161f49', '#493f66', '#a9b8ff', 0.6, 0.6], [24, '#0b1734', '#1b3350', '#9fc0ff', 0.75, 0.62]
].map(r => [r[0], new THREE.Color(r[1]), new THREE.Color(r[2]), new THREE.Color(r[3]), r[4], r[5]]);
const skyNow = { zen: new THREE.Color(), hor: new THREE.Color(), light: new THREE.Color(), dir: V(0, 1, 0), sunDir: V(0, 1, 0), moonDir: V(0, -1, 0), night: 0 };
const SKY_GLSL = `uniform vec3 uZen,uHor,uSunCol,uSunDir,uMoonDir; uniform float uNight;
  vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.65)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,6.)*.16+pow(s,60.)*.22)*(1.-uNight*.8); return c; }`;
const skyU = { uZen: { value: skyNow.zen }, uHor: { value: skyNow.hor }, uSunCol: { value: skyNow.light }, uSunDir: { value: skyNow.sunDir }, uMoonDir: { value: skyNow.moonDir }, uNight: U.uNight, uTime: U.uTime };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: SKY_GLSL + `varying vec3 vD; uniform float uTime;
    float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=dot(d,uSunDir), m=dot(d,uMoonDir);
      if(d.y>.02){ vec2 q=d.xz/(d.y+.12)*1.3+uTime*.006; float f=n2(q)*.5+n2(q*2.1+4.)*.28+n2(q*4.3)*.14+n2(q*9.)*.08; float cl=smoothstep(.5,.78,f)*smoothstep(.02,.2,d.y); vec3 cc=mix(uHor*1.05+uSunCol*.16*(1.-uNight),uHor*.7,smoothstep(.6,.85,f)); c=mix(c,cc,cl*.62);
        vec3 g=floor(d*170.); float st=step(.9972,h(g))*uNight*(1.-cl)*smoothstep(.02,.25,d.y); c+=st*(.5+.5*sin(uTime*2.+h(g+3.)*40.)); }
      c+=uSunCol*smoothstep(.99935,.9997,s)*4.*step(-.05,uSunDir.y); c+=vec3(.85,.92,1.)*smoothstep(.9990,.9993,m)*uNight*1.1; c+=vec3(.2,.28,.42)*pow(max(m,0.),70.)*uNight*.7;
      gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace('gl_FragColor=vec4(c,1.); #', 'gl_FragColor=vec4(c,1.);\n#') }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

// ---- the sea: one flat sheet that goes up and down; the height map tells it how deep it is ----
const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false,
  uniforms: Object.assign({ uH: { value: null }, uFogD: { value: 0.006 }, uLight: { value: 1 }, uUnder: { value: 0 } }, skyU),
  vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'precision highp float;\n' + SKY_GLSL + `varying vec3 vP; uniform sampler2D uH; uniform float uTime,uFogD,uLight,uUnder;
    float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    float wv(vec2 p){ return n2(p*.22+vec2(uTime*.16,uTime*.11))*1.1+n2(p*.6-vec2(uTime*.3,-uTime*.2))*.5+n2(p*1.7+vec2(-uTime*.5,uTime*.42))*.2; }
    void main(){
      float g=texture2D(uH,(vP.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r; if(max(abs(vP.x),abs(vP.z))>${(HALF - 2).toFixed(1)}) g=-34.; float dep=vP.y-g;
      vec3 v=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP), fl=1./(1.+dist*.02);
      float e=.35, a=wv(vP.xz), nx=wv(vP.xz+vec2(e,0.))-a, nz=wv(vP.xz+vec2(0.,e))-a; vec3 n=normalize(vec3(-nx*1.1*fl,1.,-nz*1.1*fl));
      if(uUnder>.5){ float b=pow(max(dot(n,v*vec3(1.,-1.,1.)),0.),2.); vec3 c=mix(vec3(.02,.17,.2),uHor*.8+vec3(0.,.1,.1),b*.7)*uLight; gl_FragColor=vec4(c,.75); }
      else {
        float f=.03+.97*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 sk=skyBase(r);
        vec3 body=mix(vec3(.12,.56,.52),vec3(.012,.13,.2),1.-exp(-max(dep,0.)*.3))*uLight; vec3 c=mix(body,sk,f*.85);
        c+=uSunCol*pow(max(dot(r,uSunDir),0.),240.)*2.2*(1.-uNight)+vec3(.6,.75,1.)*pow(max(dot(r,uMoonDir),0.),160.)*.8*uNight;
        float nn=n2(vP.xz*1.4+uTime*.25), wl=sin(dep*4.2+uTime*1.25+n2(vP.xz*.3)*5.); float foam=smoothstep(.42+.2*sin(uTime*.9+vP.x*.2),.04,dep+nn*.22-.08)+smoothstep(.86,1.,wl)*smoothstep(2.4,.3,dep)*smoothstep(.35,.7,nn)*.75;
        foam=clamp(foam,0.,1.)*.9; c=mix(c,vec3(.93,.97,.95)*(uLight*.85+.1),foam);
        float al=max(mix(.42,.95,1.-exp(-max(dep,0.)*.5)),max(foam,f)); 
        float fg=1.-exp(-uFogD*uFogD*dist*dist); vec3 fc=mix(uHor,skyBase(normalize(-v*vec3(1.,0.,1.))),.6); gl_FragColor=vec4(mix(c,fc,fg),mix(al,1.,fg)); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sea.frustumCulled = false; sea.renderOrder = 2; scene.add(sea);

const _c1 = new THREE.Color();
function updateSky(hour, focus, under) {
  const h = hour % 24; let k = 1; while (SKY[k][0] < h) k++; const a = SKY[k - 1], b = SKY[k], t = (h - a[0]) / (b[0] - a[0]);
  skyNow.zen.lerpColors(a[1], b[1], t); skyNow.hor.lerpColors(a[2], b[2], t); skyNow.light.lerpColors(a[3], b[3], t);
  const day = (h - 5.2) / 14.6 * Math.PI; skyNow.sunDir.set(Math.cos(day), Math.sin(day), 0.38).normalize(); const nt = ((h + 24 - 19) % 24) / 11.5 * Math.PI; skyNow.moonDir.set(Math.cos(nt), Math.sin(nt) * 0.85, -0.45).normalize();
  const night = skyNow.night = h < 12 ? 1 - ss(4.6, 6, h) : ss(19.2, 20.8, h); U.uNight.value = night;
  const useMoon = h > 19.9 || h < 5.3, dir = skyNow.dir.copy(useMoon ? skyNow.moonDir : skyNow.sunDir); if (dir.y < 0.12) { dir.y = 0.12; dir.normalize(); }
  const dip = Math.min(1, Math.min(Math.abs(h - 19.9), Math.abs(h - 5.3)) * 2.5);   // fade through the swap from sun to moon
  sun.color.copy(skyNow.light); sun.intensity = lerp(a[4], b[4], t) * dip; hemi.intensity = lerp(a[5], b[5], t) * 1.25; hemi.color.copy(skyNow.zen).lerp(_c1.set('#ffffff'), 0.45); hemi.groundColor.copy(skyNow.hor).multiplyScalar(0.55);
  const step = 96 / sun.shadow.mapSize.x * 4, fx = Math.round(focus.x / step) * step, fz = Math.round(focus.z / step) * step, fy = Math.round(focus.y / step) * step;
  sun.target.position.set(fx, fy, fz); sun.position.set(fx, fy, fz).addScaledVector(dir, 110);
  const lit = lerp(0.95, 0.2, night), su = sea.material.uniforms; su.uLight.value = lit; su.uUnder.value = under ? 1 : 0;
  if (under) { scene.fog.color.set('#0d4a55').multiplyScalar(lerp(0.25, 1, 1 - night)); scene.fog.density = 0.075; } else { scene.fog.color.copy(skyNow.hor); scene.fog.density = lerp(0.0052, 0.0085, night); }
  su.uFogD.value = scene.fog.density; sky.visible = !under; renderer.setClearColor(scene.fog.color);
  sky.position.copy(camera.position); sea.position.set(camera.position.x, G.sea, camera.position.z); U.uSea.value = G.sea; U.uTime.value = G.clock;
}

// ---- particles: one pool of soft dots ----
const FX = (() => {
  const N = 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), list = []; for (let i = 0; i < N; i++) list.push({ life: 0 });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const uH = { value: 800 }, pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH }, vertexShader: 'attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH; void main(){ vC=aCol; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(aSize*uH/max(-p.z,.2),220.); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.28,d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a);
      #include <colorspace_fragment>
    }` })); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let n = 0; const c = new THREE.Color();
  return {
    add(x, y, z, o) { const p = list[n]; n = (n + 1) % N; c.set(o.color || '#fff'); Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: 0.1, grow: 0, a: 1, life: 1 }, o, { r: c.r * (o.glow || 1), gg: c.g * (o.glow || 1), b: c.b * (o.glow || 1) }); p.max = p.life; },
    burst(x, y, z, k, o) { for (let i = 0; i < k; i++) { const s = o.speed || 2, a = Math.random() * TAU, u = Math.random(); this.add(x, y, z, Object.assign({}, o, { vx: Math.cos(a) * s * u, vz: Math.sin(a) * s * u, vy: (o.up || 1.5) * Math.random() * s * 0.6, size: (o.size || 0.1) * (0.6 + Math.random() * 0.8), life: (o.life || 0.6) * (0.6 + Math.random() * 0.7) })); } },
    step(dt) { for (let i = 0; i < N; i++) { const p = list[i]; if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; const k = 1 - p.drag * dt; p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; } if (p.life > 0) { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const f = p.life / p.max; col[i * 4] = p.r; col[i * 4 + 1] = p.gg; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, f * 1.6); size[i] = p.size; } else { size[i] = 0; col[i * 4 + 3] = 0; pos[i * 3 + 1] = -999; } }
      g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aSize.needsUpdate = true; uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  };
})();
