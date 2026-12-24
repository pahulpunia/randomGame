/* The world's surface: renderer, light, sky, the terrain height map (heightAt), the sea with its swell, rain, and particles. */
'use strict';
const canvas = document.getElementById('view');
const renderer = (() => {
  // ?blind plays on without drawing anything: for testing where there is no WebGL
  if (/[?&]blind\b/.test(location.search)) { const no = () => {}; return { domElement: canvas, shadowMap: {}, info: { render: {} }, setPixelRatio: no, setSize: no, setClearColor: no, clearDepth: no, render: no }; }
  try { return new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) {
    const s = document.getElementById('screen'); s.className = 'show dim'; s.innerHTML = '<div class="card"><h1>Last<br>Low Tide</h1><p>This browser couldn\'t start WebGL, which the game needs for its 3D graphics. Turn on hardware acceleration in the browser\'s settings, or try another browser.</p></div>'; throw e;
  }
})();
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x88aabb, 0.006);
const camera = new THREE.PerspectiveCamera(72, 1, 0.07, 1400); camera.rotation.order = 'YXZ'; scene.add(camera);
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x887766, 1); scene.add(sun, sun.target, hemi);
sun.layers.enable(1); hemi.layers.enable(1);      // layer 1 is the view rig (hands.js), drawn in its own pass
sun.shadow.camera.left = sun.shadow.camera.bottom = -48; sun.shadow.camera.right = sun.shadow.camera.top = 48; sun.shadow.camera.near = 1; sun.shadow.camera.far = 220; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
let pixelScale = 1;
const LOWQ = () => settings.quality === 'low';
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOWQ() ? 1.25 : 2) * pixelScale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 82 : 72; camera.updateProjectionMatrix(); }
function applyQuality() { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = true; const s = LOWQ() ? 1024 : 2048; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } if (sea) { sea.geometry.dispose(); sea.geometry = seaGrid(); } resize(); }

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
        ${opts.dry ? '' : `float wet = smoothstep(uWet + 0.35, uWet - 0.1, vWp.y), damp = smoothstep(uSea + 1.3, uSea, vWp.y);
        diffuseColor.rgb *= 1.0 - wet*0.14 - damp*0.2;
        float below = smoothstep(uSea + 0.05, uSea - 0.6, vWp.y);
        if (below > 0.0) { vec2 q = vWp.xz*0.55 + vWp.y*0.2; float c1 = sin(q.x*3.+uTime*1.1+sin(q.y*2.3+uTime)*1.4), c2 = sin(q.y*3.1-uTime*.9+sin(q.x*2.1-uTime*.7)*1.5); float ca = pow(max(0.0, 1.0-abs(c1+c2)*0.6), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.55,.92,1.05) + ca*vec3(.09,.14,.12)*(1.0-uNight), below*0.85); }`}`);
  };
  m.customProgramCacheKey = () => JSON.stringify(opts);
  return m;
}
// held: hands and tools (always dry); flat: everything solid; the rest move with the wind or the water
const MAT = { flat: worldMat(), held: worldMat({ dry: 1 }), ground: worldMat({ ground: 1, flat: 1 }), grass: worldMat({ sway: 'wind', double: 1 }), palm: worldMat({ sway: 'wind', swayFrom: '2.0', swayAmt: '0.03', double: 1 }), kelp: worldMat({ sway: 'kelp', double: 1 }) };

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
    c.lerp(k2(n2 > 0.5 ? '#7f9b4a' : '#93a653'), ss(2.3, 3.4, y + n2)); c.lerp(k2('#5f8045'), ss(5, 9, y) * 0.8);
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
  [15.5, '#3f86c4', '#cfdccf', '#ffeccb', 3, 1.2], [18, '#4a6fa6', '#ffbd7a', '#ffb573', 2.4, 1], [19.4, '#3b3f73', '#ff7f5c', '#ff8558', 1.3, 0.75], [20.6, '#161f49', '#493f66', '#a9b8ff', 0.6, 0.6], [24, '#0b1734', '#1b3350', '#9fc0ff', 0.75, 0.62]
].map(r => [r[0], new THREE.Color(r[1]), new THREE.Color(r[2]), new THREE.Color(r[3]), r[4], r[5]]);
const skyNow = { zen: new THREE.Color(), hor: new THREE.Color(), light: new THREE.Color(), dir: V(0, 1, 0), sunDir: V(0, 1, 0), moonDir: V(0, -1, 0), night: 0 };
const NOISE_GLSL = `float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const SKY_GLSL = `uniform vec3 uZen,uHor,uSunCol,uSunDir,uMoonDir; uniform float uNight,uStorm,uFlash;
  vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.65)); float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,6.)*.16+pow(s,60.)*.22)*(1.-uNight*.8)*(1.-uStorm*.85); return c+uFlash*vec3(.34,.40,.55)*(.35+.65*smoothstep(.7,0.,y)); }`;
const skyU = { uZen: { value: skyNow.zen }, uHor: { value: skyNow.hor }, uSunCol: { value: skyNow.light }, uSunDir: { value: skyNow.sunDir }, uMoonDir: { value: skyNow.moonDir }, uNight: U.uNight, uTime: U.uTime, uStorm: { value: 0 }, uFlash: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: SKY_GLSL + NOISE_GLSL + `varying vec3 vD; uniform float uTime;
    float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=dot(d,uSunDir), m=dot(d,uMoonDir), clear=1.-uStorm;
      if(d.y>.005){ vec2 q=d.xz/(d.y+.12)*1.3+uTime*(.006+.02*uStorm); float f=n2(q)*.5+n2(q*2.1+4.)*.28+n2(q*4.3)*.14+n2(q*9.)*.08; float cl=smoothstep(.5-.34*uStorm,.78-.2*uStorm,f)*smoothstep(.02-.03*uStorm,.2-.15*uStorm,d.y); vec3 cc=mix(uHor*1.05+uSunCol*.16*(1.-uNight)*clear,uHor*mix(.7,.38,uStorm),smoothstep(.6-.25*uStorm,.85-.1*uStorm,f)); cc+=uFlash*vec3(.5,.56,.72)*smoothstep(.35,.7,f); c=mix(c,cc,cl*mix(.62,.94,uStorm));
        vec3 g=floor(d*170.); float st=step(.9972,h(g))*uNight*(1.-cl)*smoothstep(.02,.25,d.y)*clear; c+=st*(.5+.5*sin(uTime*2.+h(g+3.)*40.)); }
      c+=uSunCol*smoothstep(.99935,.9997,s)*4.*step(-.05,uSunDir.y)*clear; c+=(vec3(.85,.92,1.)*smoothstep(.9990,.9993,m)*1.1+vec3(.2,.28,.42)*pow(max(m,0.),70.)*.7)*uNight*clear;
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
  uniforms: Object.assign({ uH: { value: null }, uFogD: { value: 0.006 }, uLight: { value: 1 }, uUnder: { value: 0 }, uSwell: SWELL, uRain: { value: 0 } }, skyU),
  vertexShader: `varying vec3 vP; varying vec3 vW; uniform sampler2D uH; uniform float uTime,uSwell;
    float w1(vec2 p, float dx, float dz, float k, float w, float a, float ph){ return a*(2.*exp(sin((p.x*dx+p.y*dz)*k+uTime*w+ph)-1.)-.93); }
    float swell(vec2 p, vec4 f){ return ${WAVES.map((w, i) => `w1(p,${w.slice(0, 6).map(v => v.toFixed(4)).join(',')})*f.${'xyzw'[i]}`).join('+')}; }
    void main(){ vec4 w=modelMatrix*vec4(position,1.); float dist=length(w.xyz-cameraPosition); vec4 f=vec4(${WAVES.map(w => `1.-smoothstep(${w[6].toFixed(1)},${w[7].toFixed(1)},dist)`).join(',')});
      float g=max(abs(w.x),abs(w.z))>${(HALF - 2).toFixed(1)}?-40.:texture2D(uH,(w.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r, k=uSwell*clamp((w.y-g)/(1.+uSwell*2.2),0.,1.), h=swell(w.xz,f);
      vW=vec3((swell(w.xz+vec2(.7,0.),f)-h)*k/.7,(swell(w.xz+vec2(0.,.7),f)-h)*k/.7,h*k); w.y+=h*k; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: 'precision highp float;\n' + SKY_GLSL + NOISE_GLSL + `varying vec3 vP; varying vec3 vW; uniform sampler2D uH; uniform float uTime,uFogD,uLight,uUnder,uSwell,uRain;
    float wv(vec2 p){ return n2(p*.22+vec2(uTime*.16,uTime*.11))*1.1+n2(p*.6-vec2(uTime*.3,-uTime*.2))*.5+n2(p*1.7+vec2(-uTime*.5,uTime*.42))*.2; }
    void main(){
      float g=texture2D(uH,(vP.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}).r; if(max(abs(vP.x),abs(vP.z))>${(HALF - 2).toFixed(1)}) g=-44.; float dep=vP.y-g;
      vec3 v=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP), fl=1./(1.+dist*.02);
      float e=.35, rough=1.1+uSwell*.7, a=wv(vP.xz), nx=wv(vP.xz+vec2(e,0.))-a, nz=wv(vP.xz+vec2(0.,e))-a; vec3 n=normalize(vec3(-nx*rough*fl-vW.x,1.,-nz*rough*fl-vW.y));
      if(uRain>.02&&dist<26.){ vec2 q=vP.xz*2.6, c=floor(q); float r=h2(c+floor(uTime*3.+h2(c)*9.)), l=length(fract(q)-.5), t=fract(uTime*3.+h2(c)*9.); n.xz+=(fract(q)-.5)*step(1.-uRain*.75,r)*smoothstep(.09,0.,abs(l-t*.45))*(1.-t)*2.2; n=normalize(n); }
      if(uUnder>.5){ float b=pow(max(dot(n,v*vec3(1.,-1.,1.)),0.),2.); vec3 c=mix(vec3(.02,.17,.2),uHor*.8+vec3(0.,.1,.1),b*.7)*uLight+uFlash*vec3(.35,.45,.5)*(.4+b); gl_FragColor=vec4(c,.75); }
      else {
        float f=.03+.97*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 sk=skyBase(r);
        vec3 body=mix(mix(vec3(.12,.56,.52),vec3(.10,.30,.32),uStorm),mix(vec3(.012,.13,.2),vec3(.012,.075,.10),uStorm),1.-exp(-max(dep,0.)*.3))*uLight; body+=vec3(.02,.16,.15)*max(vW.z,0.)*uLight*.5; vec3 c=mix(body,sk,f*.85);
        c+=uSunCol*pow(max(dot(r,uSunDir),0.),240.)*2.2*(1.-uNight)*(1.-uStorm)+vec3(.6,.75,1.)*pow(max(dot(r,uMoonDir),0.),160.)*.8*uNight*(1.-uStorm*.8)+uFlash*vec3(.5,.6,.75)*(pow(max(r.y,0.),3.)*.5+.12);
        float nn=n2(vP.xz*1.4+uTime*.25), wl=sin(dep*4.2+uTime*1.25+n2(vP.xz*.3)*5.); float foam=smoothstep(.42+.2*sin(uTime*.9+vP.x*.2),.04,dep+nn*.22-.08)+smoothstep(.86,1.,wl)*smoothstep(2.4,.3,dep)*smoothstep(.35,.7,nn)*.75;
        foam+=smoothstep(.30,1.05,vW.z/max(uSwell,.01)*.62+(n2(vP.xz*.5-uTime*.2)-.5)*.9)*smoothstep(.45,.8,n2(vP.xz*2.3+uTime*.6)*.6+nn*.5)*(.35+.9*smoothstep(.25,.7,n2(vP.xz*7.+uTime*.9)))*smoothstep(.35,1.2,uSwell);
        foam=clamp(foam,0.,1.)*.9; c=mix(c,vec3(.93,.97,.95)*(uLight*.85+.1+uFlash*.5),foam);
        float al=max(mix(.42,.95,1.-exp(-max(dep,0.)*.5)),max(foam,f));
        float fg=1.-exp(-uFogD*uFogD*dist*dist); vec3 fc=mix(uHor,skyBase(normalize(-v*vec3(1.,0.,1.))),.6); gl_FragColor=vec4(mix(c,fc,fg),mix(al,1.,fg)); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sea.frustumCulled = false; sea.renderOrder = 2; scene.add(sea);
addEventListener('resize', resize); applyQuality();

// ---- rain: streaks that wrap round the camera, all moved by the shader ----
const RainFX = (() => {
  const N = 2100, p = new Float32Array(N * 6), t = new Float32Array(N * 2), r = rng(5); for (let i = 0; i < N; i++) { const s = [r(), r(), r()]; p.set([...s, ...s], i * 6); t[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
  const u = { uTime: U.uTime, uAmt: { value: 0 }, uWind: { value: new THREE.Vector2(0.15, 0.05) }, uRoof: { value: 0 }, uTint: { value: new THREE.Color('#cfe0e6') }, uK: { value: 0.34 } }, m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `attribute float aT; uniform float uTime,uAmt,uRoof; uniform vec2 uWind; varying float vA; void main(){ vec3 B=vec3(26.,18.,26.); float sp=21.+position.x*7.; vec3 c=cameraPosition, q; float y=mod(position.y*B.y-uTime*sp-c.y,B.y); q.y=y-B.y*.45;
      q.xz=mod(position.xz*B.xz-uTime*uWind*sp-c.xz,B.xz)-B.xz*.5; float d=length(q.xz); vA=step(position.z*.97+.03*position.x,uAmt)*smoothstep(13.,7.,d)*(uRoof>.5?step(3.2,d):smoothstep(.25,.9,d)); q+=vec3(uWind.x,1.,uWind.y)*aT*(.42+position.x*.3); gl_Position=projectionMatrix*viewMatrix*vec4(c+q,1.); if(vA<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying float vA; uniform vec3 uTint; uniform float uK; void main(){ gl_FragColor=vec4(uTint,vA*uK); }' })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m);
  return { u, set(amt, wind, roof, light) { m.visible = amt > 0.02; u.uAmt.value = amt; u.uWind.value.set(0.08 + wind * 0.38, 0.05 + wind * 0.16); u.uRoof.value = roof ? 1 : 0; u.uTint.value.set('#dbe9ee').multiplyScalar(light); u.uK.value = 0.34 + 0.24 * clamp(light * 1.6 - 0.65, 0, 1); } };
})();

const _c1 = new THREE.Color(), _c2 = new THREE.Color(), nightAt = h => (h %= 24) < 12 ? 1 - ss(4.6, 6, h) : ss(19.2, 20.8, h);   // 0 by day, 1 in the dark
// w: what the weather is doing (weather.js): storm, fog, rain, wind and flash, all 0 to 1
function updateSky(hour, focus, under, w) {
  const h = hour % 24; let k = 1; while (SKY[k][0] < h) k++; const a = SKY[k - 1], b = SKY[k], t = (h - a[0]) / (b[0] - a[0]), st = w.storm;
  skyNow.zen.lerpColors(a[1], b[1], t); skyNow.hor.lerpColors(a[2], b[2], t); skyNow.light.lerpColors(a[3], b[3], t);
  const day = (h - 5.2) / 14.6 * Math.PI; skyNow.sunDir.set(Math.cos(day), Math.sin(day), 0.38).normalize(); const nt = ((h + 24 - 19) % 24) / 11.5 * Math.PI; skyNow.moonDir.set(Math.cos(nt), Math.sin(nt) * 0.85, -0.45).normalize();
  const night = skyNow.night = nightAt(h); U.uNight.value = night; const bright = lerp(1, 0.16, night);
  skyNow.zen.lerp(_c1.set('#44525c').multiplyScalar(bright), st * 0.86); skyNow.hor.lerp(_c1.set('#7d8a8f').multiplyScalar(bright), Math.max(st * 0.82, w.fog * 0.55)); skyU.uStorm.value = st; skyU.uFlash.value = w.flash;
  const useMoon = h > 19.9 || h < 5.3, dir = skyNow.dir.copy(useMoon ? skyNow.moonDir : skyNow.sunDir); if (dir.y < 0.12) { dir.y = 0.12; dir.normalize(); }
  const dip = Math.min(1, Math.min(Math.abs(h - 19.9), Math.abs(h - 5.3)) * 2.5);   // fade through the swap from sun to moon
  sun.color.copy(skyNow.light); sun.intensity = lerp(a[4], b[4], t) * dip * (1 - st * 0.72) * (1 - w.fog * 0.35); hemi.intensity = lerp(a[5], b[5], t) * 1.25 * (1 - st * 0.18) + w.flash * 2.6; hemi.color.copy(skyNow.zen).lerp(_c1.set('#ffffff'), 0.45); hemi.groundColor.copy(skyNow.hor).multiplyScalar(0.55);
  const step = 96 / sun.shadow.mapSize.x * 4, fx = Math.round(focus.x / step) * step, fz = Math.round(focus.z / step) * step, fy = Math.round(focus.y / step) * step;
  sun.target.position.set(fx, fy, fz); sun.position.set(fx, fy, fz).addScaledVector(dir, 110);
  const lit = lerp(0.95, 0.2, night) * (1 - st * 0.45), su = sea.material.uniforms; su.uLight.value = lit; su.uUnder.value = under ? 1 : 0; su.uRain.value = w.rain; sea.material.depthWrite = SWELL.value > 0.5;
  if (under) { scene.fog.color.set('#0d4a55').multiplyScalar(lerp(0.25, 1, 1 - night) * (1 - st * 0.35)).add(_c2.set('#2d5a66').multiplyScalar(w.flash)); scene.fog.density = 0.075; } else { scene.fog.color.copy(skyNow.hor).add(_c2.set('#5a6880').multiplyScalar(w.flash * 0.5)); scene.fog.density = (lerp(0.0050, 0.0085, night) + st * 0.0055 + w.fog * 0.034) * (w.thin || 1); }
  su.uFogD.value = scene.fog.density; sky.visible = !under; renderer.setClearColor(scene.fog.color);
  sky.position.copy(camera.position); sea.position.set(Math.round(camera.position.x), G.sea, Math.round(camera.position.z)); U.uSea.value = G.sea; U.uTime.value = G.clock;
}

// ---- particles: one pool of soft dots ----
const FX = (() => {
  const N = 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), list = []; for (let i = 0; i < N; i++) list.push({ life: 0 });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const uH = { value: 800 }, pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH }, vertexShader: 'attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH; void main(){ vC=aCol; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(aSize*uH/max(-p.z,.2),220.); gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.28,d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a);
      #include <colorspace_fragment>
    }` })); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let n = 0; const c = new THREE.Color();
  return {
    add(x, y, z, o) { const p = list[n]; n = (n + 1) % N; c.set(o.color || '#fff'); Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, size: 0.1, grow: 0, a: 1, life: 1 }, o, { r: c.r * (o.glow || 1), gg: c.g * (o.glow || 1), b: c.b * (o.glow || 1) }); p.max = p.life; },
    burst(x, y, z, k, o) { for (let i = 0; i < k; i++) { const s = o.speed || 2, a = Math.random() * TAU, u = Math.random(); this.add(x, y, z, Object.assign({}, o, { vx: Math.cos(a) * s * u, vz: Math.sin(a) * s * u, vy: (o.up || 1.5) * Math.random() * s * 0.6, size: (o.size || 0.1) * (0.6 + Math.random() * 0.8), life: (o.life || 0.6) * (0.6 + Math.random() * 0.7) })); } },
    clear() { for (const p of list) p.life = 0; },
    step(dt) { for (let i = 0; i < N; i++) { const p = list[i]; if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; const k = 1 - p.drag * dt; p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; } if (p.life > 0) { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const f = p.life / p.max; col[i * 4] = p.r; col[i * 4 + 1] = p.gg; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, f * 1.6); size[i] = p.size; } else { size[i] = 0; col[i * 4 + 3] = 0; pos[i * 3 + 1] = -999; } }
      g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aSize.needsUpdate = true; uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  };
})();
