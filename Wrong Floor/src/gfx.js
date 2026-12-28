/* Wrong Floor: drawing, on three.js (libs/three, the global build: window.THREE).
   No three.js lights: every surface uses one small shader (LIT below) that reads the floor's lightmap (a texture over
   the floor plan, one texel per 0.4 m, worked out in gen.js and updated as lamps flicker and die), adds the phone's
   light by hand, fogs and tone-maps. Walls, pillars, floor, ceiling, props and the Tenant are a few merged meshes.
   The scene is drawn small (Settings: quality) into a render target, then one pass (POST) adds lens warp, colour
   fringes, grain, vignette and the fear and calm effects at full size. Textures are drawn in code. */
'use strict';
const Gfx = (() => {
  const canvas = document.getElementById('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.04, 140);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });

  // ---- uniforms every world material shares (the same objects, so setting one sets it everywhere) ----
  const v3 = (a, b, c) => new THREE.Vector3(a, b, c);
  const U = {
    uLM: { value: null }, uLMScale: { value: 1 }, uLightCol: { value: v3(1, 1, 1) }, uAmb: { value: 0.05 },
    uCam: { value: v3(0, 0, 0) }, uFlashPos: { value: v3(0, 0, 0) }, uFlashDir: { value: v3(0, 0, -1) }, uFlash: { value: 0 }, uFlashCol: { value: v3(0.92, 0.96, 1.0) },
    // other people's phone lights (playing together): up to three
    uOPos: { value: [v3(0, -9, 0), v3(0, -9, 0), v3(0, -9, 0)] }, uODir: { value: [v3(0, 0, -1), v3(0, 0, -1), v3(0, 0, -1)] }, uOOn: { value: [0, 0, 0] },
    uFogCol: { value: v3(0, 0, 0) }, uFogDen: { value: 0.05 }, uCamAmb: { value: 1 }, uTime: { value: 0 }, uCeil: { value: 2.7 }, uExposure: { value: 1 }, uDark: { value: 0 },
  };
  const VERT = `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
#ifdef USE_COLOR
varying vec3 vCol;
#endif
#ifdef USE_INSTANCING_COLOR
varying vec3 vICol;
#endif
void main() {
  vec4 p = vec4(position, 1.0); vec3 nn = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; nn = mat3(instanceMatrix) * nn;
#endif
  vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * nn); vUv = uv;
#ifdef USE_COLOR
  vCol = color;
#endif
#ifdef USE_INSTANCING_COLOR
  vICol = instanceColor;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
  const LIT = `
uniform sampler2D uLM; uniform float uLMScale; uniform vec3 uLightCol; uniform float uAmb;
uniform vec3 uCam; uniform vec3 uFlashPos; uniform vec3 uFlashDir; uniform float uFlash; uniform vec3 uFlashCol;
uniform vec3 uOPos[3]; uniform vec3 uODir[3]; uniform float uOOn[3];
uniform vec3 uFogCol; uniform float uFogDen; uniform float uTime; uniform float uCeil; uniform float uExposure; uniform float uDark; uniform float uCamAmb;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm2(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 1.7) * 0.25 + vn(p * 4.1 + 3.1) * 0.125 + vn(p * 8.3 + 5.3) * 0.0625; }
vec4 lmAt(vec2 xz) { return texture2D(uLM, xz * uLMScale); }
// albedo lit by the lamps (L from the lightmap, k how much of it this surface gets) and the phone; shine: wet gloss
float gAmb = 1.0, gL = 0.0;   // ambient here (0 in a dark zone) and the lamp light here, kept for the fog
vec3 lit(vec3 albedo, vec3 n, float L, float k, float shine) {
  gAmb = texture2D(uLM, vW.xz * uLMScale).b; L *= mix(0.1, 1.0, gAmb); gL = L;
  vec3 c = albedo * (uAmb * gAmb + L * k) * uLightCol;
  vec3 d = vW - uFlashPos; float dist = length(d); vec3 dn = d / max(dist, 1e-4);
  float cone = smoothstep(0.78, 0.95, dot(dn, uFlashDir));
  float fall = uFlash / (1.0 + dist * dist * 0.1);
  float ndl = max(dot(n, -dn), 0.0);
  c += albedo * uFlashCol * cone * fall * (0.2 + 0.8 * ndl);
  for (int i = 0; i < 3; i++) {
    if (uOOn[i] <= 0.0) continue;
    vec3 od = vW - uOPos[i]; float ol = length(od); vec3 odn = od / max(ol, 1e-4);
    c += albedo * uFlashCol * smoothstep(0.78, 0.95, dot(odn, uODir[i])) * uOOn[i] / (1.0 + ol * ol * 0.1) * (0.2 + 0.8 * max(dot(n, -odn), 0.0));
  }
  if (shine > 0.0) {
    float graze = pow(1.0 - ndl, 3.0);
    c += uLightCol * shine * (L * 0.55 * graze + uAmb * gAmb * graze);
    c += uFlashCol * shine * cone * fall * pow(ndl, 24.0) * 2.0;
  }
  return c;
}
vec3 finish(vec3 c) {
  float dist = length(vW - uCam);
  // the haze is only as bright as the light in it: dark zones stay dark however far away they are
  vec3 fog = uFogCol * (0.2 + 0.8 * clamp(gAmb * 0.6 + gL * 0.6, 0.0, 1.0)) * mix(0.25, 1.0, uCamAmb);
  c = mix(c, fog, 1.0 - exp(-uFogDen * uFogDen * dist * dist));
  c *= uExposure * (1.0 - uDark);
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
`;
  const mat = (frag, own = {}, opts = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, own), vertexShader: VERT, fragmentShader: LIT + frag }, opts));
  const wallMat = mat(`
uniform sampler2D uTex; uniform float uTexScale; uniform vec3 uTint; uniform float uBaseH; uniform vec3 uBaseCol; uniform float uBandY; uniform vec3 uBandCol; uniform float uHazard; uniform float uGrime;
void main() {
  vec3 n = normalize(vN);
  vec2 uv = abs(n.x) > 0.5 ? vec2(vW.z, vW.y) : (abs(n.z) > 0.5 ? vec2(vW.x, vW.y) : vW.xz);
  vec3 a = texture2D(uTex, uv * uTexScale).rgb * uTint;
  a *= 0.84 + 0.3 * fbm2(vec2(uv.x * 0.4, vW.y * 0.5) + vW.xz * 0.07);
  float stain = smoothstep(0.62, 0.8, fbm2(vec2(uv.x * 0.9, vW.y * 0.7) + 13.0));
  a *= 1.0 - stain * 0.22 * uGrime;
  float damp = smoothstep(1.0, 0.0, vW.y + (fbm2(vec2(uv.x * 1.3, 3.7)) - 0.5) * 1.1);
  a *= 1.0 - damp * 0.3 * uGrime;
  if (uBandY > 0.0 && abs(vW.y - uBandY) < 0.05) a = uBandCol * (0.8 + 0.3 * vn(uv * 9.0));
  if (vW.y < uBaseH) a = uBaseCol * (0.8 + 0.35 * vn(uv * vec2(6.0, 2.0)));
  if (uHazard > 0.0 && vW.y < uHazard && abs(n.y) < 0.5) a = mix(vec3(0.02), vec3(0.62, 0.48, 0.06), step(0.5, fract((uv.x + vW.y) * 2.5))) * (0.75 + 0.3 * vn(uv * 7.0));
  float L = lmAt(vW.xz + n.xz * 0.24).r * 2.0;
  float k = abs(n.y) > 0.5 ? (n.y > 0.0 ? 1.0 : 0.3) : mix(0.48, 1.04, clamp(vW.y / uCeil, 0.0, 1.0));
  gl_FragColor = vec4(finish(lit(a, n, L, k, 0.0)), 1.0);
}`, { uTex: { value: null }, uTexScale: { value: 1 }, uTint: { value: v3(1, 1, 1) }, uBaseH: { value: 0.1 }, uBaseCol: { value: v3(0.2, 0.15, 0.07) }, uBandY: { value: 0 }, uBandCol: { value: v3(0.6, 0.5, 0.1) }, uHazard: { value: 0 }, uGrime: { value: 1 } });
  const pillarMat = wallMat.clone();
  for (const k in U) pillarMat.uniforms[k] = U[k];
  const floorMat = mat(`
uniform sampler2D uTex; uniform float uTexScale; uniform float uKind; uniform float uCell;
void main() {
  vec3 n = vec3(0.0, 1.0, 0.0);
  vec3 a = texture2D(uTex, vW.xz * uTexScale).rgb;
  a *= 0.8 + 0.32 * fbm2(vW.xz * 0.16);
  vec4 lm = lmAt(vW.xz);
  float wet = 0.0;
  if (uKind < 0.5) {
    float d = smoothstep(0.55, 0.78, fbm2(vW.xz * 0.21 + 7.0));
    a *= 1.0 - d * 0.38; wet = d * 0.12;
  } else if (uKind < 1.5) {
    vec2 g = abs(fract(vW.xz / uCell) - 0.5) * uCell;
    float line = (1.0 - smoothstep(0.045, 0.07, abs(g.x - uCell * 0.5))) * step(0.35, fract(vW.z / uCell + 0.15));
    a = mix(a, vec3(0.62, 0.6, 0.5), line * smoothstep(0.25, 0.6, vn(vW.xz * 2.7)));
    float oil = smoothstep(0.66, 0.8, fbm2(vW.xz * 0.5 + 31.0));
    a *= 1.0 - oil * 0.5;
    wet = lm.g; a *= 1.0 - wet * 0.55;
  } else if (uKind > 2.5) {
    a *= 0.9 + 0.16 * vn(floor(vW.xz * 2.0) * 7.31);
  } else {
    vec2 q = vW.xz * 0.8; vec2 f = fract(q) - 0.5;
    float plate = step(0.485, max(abs(f.x), abs(f.y)));
    a *= 1.0 - plate * 0.6;
    float rust = smoothstep(0.6, 0.78, fbm2(vW.xz * 0.4 + 2.0));
    a = mix(a, vec3(0.2, 0.09, 0.03), rust * 0.6);
    wet = rust * 0.2;
  }
  gl_FragColor = vec4(finish(lit(a, n, lm.r * 2.0, 1.0, wet)), 1.0);
}`, { uTex: { value: null }, uTexScale: { value: 1 }, uKind: { value: 0 }, uCell: { value: 2.4 } });
  const ceilMat = mat(`
uniform sampler2D uTex; uniform float uTexScale; uniform float uBounce;
void main() {
  vec3 n = vec3(0.0, -1.0, 0.0);
  vec3 a = texture2D(uTex, vW.xz * uTexScale).rgb;
  a *= 0.86 + 0.24 * fbm2(vW.xz * 0.3);
  a *= 1.0 - smoothstep(0.7, 0.85, fbm2(vW.xz * 0.35 + 5.0)) * 0.35;
  float L = lmAt(vW.xz).r * 2.0;
  gl_FragColor = vec4(finish(lit(a, n, L, uBounce + 0.18 * L, 0.0)), 1.0);
}`, { uTex: { value: null }, uTexScale: { value: 1 }, uBounce: { value: 0.3 } });
  const lampMat = mat(`
uniform float uGlow; uniform float uFrame;
varying vec3 vICol;
void main() {
  vec2 e = abs(vUv - 0.5);
  float frame = step(0.44, max(e.x, e.y)) * uFrame;
  float on = vICol.r;
  float L = lmAt(vW.xz).r * 2.0;
  vec3 off = vec3(0.5, 0.49, 0.45) * (uAmb + L * 0.3 + 0.02) * uLightCol;
  vec3 c = off * (1.0 - frame * 0.5) + uLightCol * on * uGlow * (1.0 - frame * 0.85);
  gl_FragColor = vec4(finish(c), 1.0);
}`, { uGlow: { value: 3 }, uFrame: { value: 1 } });
  const propMat = mat(`
varying vec3 vCol;
void main() {
  vec3 n = normalize(vN);
  float L = lmAt(vW.xz + n.xz * 0.2).r * 2.0;
  float k = n.y > 0.5 ? 1.0 : (n.y < -0.5 ? 0.25 : mix(0.5, 1.02, clamp(vW.y / uCeil, 0.0, 1.0)));
  gl_FragColor = vec4(finish(lit(vCol, n, L, k, 0.0)), 1.0);
}`, {}, { vertexColors: true });
  const glowMat = (color, power = 2) => mat(`
uniform vec3 uColor; uniform float uPower; uniform sampler2D uMap; uniform float uUseMap;
void main() {
  vec3 c = uColor * uPower;
  if (uUseMap > 0.5) c *= texture2D(uMap, vUv).rgb;
  gl_FragColor = vec4(finish(c), 1.0);
}`, { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uMap: { value: null }, uUseMap: { value: 0 } });
  const tenantMat = mat(`
uniform float uFade;
varying vec3 vCol;
void main() {
  vec3 n = normalize(vN);
  float L = lmAt(vW.xz + n.xz * 0.3).r * 2.0;
  vec3 dn = normalize(vW - uCam);
  float rim = pow(1.0 - max(dot(n, -dn), 0.0), 2.6);
  // nearly black, with a wet sheen where your light catches it
  vec3 fd = vW - uFlashPos; float fl = length(fd); vec3 fdn = fd / max(fl, 1e-4);
  float cone = smoothstep(0.78, 0.95, dot(fdn, uFlashDir)) * uFlash / (1.0 + fl * fl * 0.1);
  float spec = pow(max(dot(reflect(fdn, n), -dn), 0.0), 18.0);
  vec3 c = lit(vCol, n, L, 1.0, 0.0) + uLightCol * rim * (0.02 + 0.06 * L) + uFlashCol * (spec * 0.4 + rim * 0.015) * cone;
  gl_FragColor = vec4(finish(c), 1.0);
}`, { uFade: { value: 1 } }, { vertexColors: true, side: THREE.DoubleSide });
  // the Tenant's eyes: pinpoints that throw your phone's light back at you
  const eyeMat = mat(`
uniform float uBase;
void main() {
  vec3 d = normalize(vW - uFlashPos);
  float hit = smoothstep(0.9, 0.985, dot(d, uFlashDir)) * uFlash;
  gl_FragColor = vec4(finish(vec3(1.0, 0.93, 0.75) * (uBase + hit * 7.0)), 1.0);
}`, { uBase: { value: 0.03 } });
  const mouthMat = mat(`
uniform float uBase;
void main() { gl_FragColor = vec4(finish(vec3(0.22, 0.012, 0.01) * uBase), 1.0); }`, { uBase: { value: 0.25 } });
  const particleMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uSize: { value: 30 }, uTint: { value: v3(1, 1, 1) }, uAlpha: { value: 0.5 }, uGlow: { value: 0 } }),
    vertexShader: `
uniform float uSize; attribute float aSize; attribute float aAlpha; varying float vA; varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; gl_PointSize = uSize * aSize / max(-mv.z, 0.2); vA = aAlpha; }`,
    fragmentShader: `
uniform sampler2D uLM; uniform float uLMScale; uniform vec3 uLightCol; uniform float uAmb; uniform vec3 uCam; uniform vec3 uFlashPos; uniform vec3 uFlashDir; uniform float uFlash;
uniform vec3 uFogCol; uniform float uFogDen; uniform float uExposure; uniform float uDark; uniform vec3 uTint; uniform float uAlpha; uniform float uGlow;
varying float vA; varying vec3 vW;
void main() {
  vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(q)) * vA * uAlpha;
  vec4 lm = texture2D(uLM, vW.xz * uLMScale); float L = lm.r * 2.0;
  vec3 d = vW - uCam; float dist = length(d); vec3 fd = vW - uFlashPos; float fl = length(fd);
  float cone = smoothstep(0.8, 0.95, dot(fd / max(fl, 1e-4), uFlashDir)) * uFlash / (1.0 + fl * fl * 0.15);
  vec3 c = uTint * (uLightCol * (uAmb * lm.b + L * 0.9) + vec3(cone * 0.35)) + uTint * uGlow * lm.b;
  a *= exp(-uFogDen * uFogDen * dist * dist);
  c *= uExposure * (1.0 - uDark);
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), a);
}`, transparent: true, depthWrite: false,
  });

  // ---- the post pass ----
  const P = {
    tScene: { value: rt.texture }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uFear: { value: 0 }, uCalm: { value: 1 },
    uHurt: { value: 0 }, uFade: { value: 0 }, uWhite: { value: 0 }, uGrain: { value: 0.06 }, uWarp: { value: 1 }, uCaught: { value: 0 },
  };
  const postMat = new THREE.ShaderMaterial({ uniforms: P, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
uniform sampler2D tScene; uniform float uTime; uniform vec2 uRes; uniform float uFear; uniform float uCalm; uniform float uHurt;
uniform float uFade; uniform float uWhite; uniform float uGrain; uniform float uWarp; uniform float uCaught;
varying vec2 vUv;
float h(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  vec2 uv = vUv; float lost = 1.0 - uCalm;
  float wob = smoothstep(0.45, 1.0, lost) * uWarp;
  uv += vec2(sin(uv.y * 11.0 + uTime * 1.6), cos(uv.x * 8.0 + uTime * 1.2)) * 0.006 * wob;
  uv += vec2(sin(uv.y * 40.0 + uTime * 30.0), 0.0) * 0.01 * uCaught;
  vec2 c = uv - 0.5; float r2 = dot(c, c);
  uv = 0.5 + c * (1.0 - 0.07 * r2 * uWarp);
  float ca = (0.0012 + 0.006 * uFear + 0.004 * wob + 0.012 * uCaught) * uWarp;
  vec3 col = vec3(texture2D(tScene, uv + c * ca).r, texture2D(tScene, uv).g, texture2D(tScene, uv - c * ca).b);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(lum), smoothstep(0.3, 1.0, lost) * 0.55);
  col = mix(col, vec3(lum * 1.2, lum * 0.15, lum * 0.1), uHurt * 0.7);
  float g = h(floor(vUv * uRes * 0.5) + fract(uTime * 7.13) * 91.7) - 0.5;
  col += g * (uGrain + 0.05 * uFear + 0.05 * wob + 0.08 * uCaught);
  col *= 0.97 + 0.03 * sin(vUv.y * uRes.y * 1.3);
  float vig = smoothstep(0.32, 0.95, length(c * vec2(1.0, 0.82)));
  col *= 1.0 - vig * (0.5 + 0.35 * uFear + 0.25 * lost);
  col = mix(col, vec3(1.0, 0.97, 0.9), uWhite);
  col *= 1.0 - uFade;
  gl_FragColor = vec4(col, 1.0);
}` });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri, postMat); quad.frustumCulled = false; postScene.add(quad);

  let W = 1, H = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.max(1, Math.round(innerWidth * dpr)), h = Math.max(1, Math.round(innerHeight * dpr));
    W = w; H = h; renderer.setSize(w, h, false);
    const q = (QUALITY[SETTINGS.quality] || QUALITY[1]).scale;
    rt.setSize(Math.max(2, Math.round(w * q)), Math.max(2, Math.round(h * q)));
    camera.aspect = w / h; camera.fov = w / h < 1 ? 82 : 72; camera.updateProjectionMatrix();
    P.uRes.value.set(w, h);
  }
  addEventListener('resize', resize); resize();

  // ---- textures, drawn in code ----
  function canvasTex(size, draw, opts = {}) {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), r = rng(opts.seed || 11);
    draw(x, r, size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }
  const speckle = (x, r, s, n, col, a0, a1, sz = 2) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${col},${a0 + r() * (a1 - a0)})`; x.fillRect(r() * s, r() * s, 1 + r() * sz, 1 + r() * sz); } };
  const TEX = {};
  function textures() {
    if (TEX.wallpaper) return TEX;
    TEX.wallpaper = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#c9b45c'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 8; i++) {   // stripes: wide plain, narrow patterned
        x.fillStyle = i % 2 ? '#cfbb64' : '#c4ae55'; x.fillRect(i * 32, 0, 32, s);
        x.fillStyle = 'rgba(120,96,36,.28)'; x.fillRect(i * 32, 0, 1, s);
        if (i % 2) for (let y = 0; y < s; y += 16) { x.strokeStyle = 'rgba(140,112,44,.35)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(i * 32 + 8, y + 12); x.lineTo(i * 32 + 16, y + 4); x.lineTo(i * 32 + 24, y + 12); x.stroke(); }
      }
      speckle(x, r, s, 5000, '90,70,20', 0.02, 0.09, 2); speckle(x, r, s, 1500, '255,240,180', 0.02, 0.06, 2);
    }, { seed: 3 });
    TEX.carpet = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#8a7438'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 14000, '60,46,14', 0.08, 0.3, 1.5); speckle(x, r, s, 9000, '178,152,84', 0.06, 0.22, 1.5);
      for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(70,54,18,${0.05 + r() * 0.08})`; x.lineWidth = 1 + r() * 3; x.beginPath(); const y = r() * s; x.moveTo(0, y); x.bezierCurveTo(s / 3, y + r() * 20 - 10, 2 * s / 3, y + r() * 20 - 10, s, y); x.stroke(); }
    }, { seed: 5 });
    TEX.ceiling = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#d4cca6'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 7000, '120,110,80', 0.1, 0.35, 1.4);
      x.fillStyle = '#9c9474'; x.fillRect(0, 0, s, 3); x.fillRect(0, 0, 3, s); x.fillRect(0, s / 2 - 1, s, 3); x.fillRect(s / 2 - 1, 0, 3, s);
    }, { seed: 7 });
    TEX.concrete = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#77756f'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 12000, '40,40,38', 0.05, 0.22, 2.2); speckle(x, r, s, 6000, '160,160,150', 0.04, 0.16, 2);
      for (let i = 0; i < 8; i++) { x.strokeStyle = 'rgba(30,30,28,.25)'; x.lineWidth = 1; x.beginPath(); let px = r() * s, py = r() * s; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += r() * 30 - 15; py += r() * 30 - 15; x.lineTo(px, py); } x.stroke(); }
      x.fillStyle = 'rgba(30,30,28,.3)'; x.fillRect(0, 0, s, 2); x.fillRect(0, 0, 2, s);
    }, { seed: 9 });
    TEX.asphalt = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#4a4946'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 16000, '20,20,20', 0.1, 0.35, 1.6); speckle(x, r, s, 8000, '120,118,110', 0.05, 0.2, 1.4);
    }, { seed: 13 });
    TEX.blocks = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#3d3732'; x.fillRect(0, 0, s, s);
      for (let row = 0; row < 8; row++) for (let k = 0; k < 3; k++) { const v = r() * 14; x.fillStyle = `rgba(${78 + v},${70 + v},${62 + v * 0.8},.5)`; x.fillRect(((row % 2) * 43 + k * 86) % s, row * 32 + 2, 84, 29); }
      speckle(x, r, s, 12000, '14,12,10', 0.06, 0.3, 2.2); x.fillStyle = 'rgba(18,15,12,.7)';
      for (let row = 0; row < 8; row++) { x.fillRect(0, row * 32, s, 2); for (let k = 0; k < 4; k++) x.fillRect(((row % 2) * 43 + k * 86) % s, row * 32, 2, 32); }
    }, { seed: 15 });
    TEX.metal = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#34312d'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 12000, '12,11,10', 0.08, 0.35, 1.6);
      for (let y = 0; y < s; y += 16) for (let xx = (y / 16) % 2 * 8; xx < s; xx += 16) { x.fillStyle = 'rgba(140,130,115,.35)'; x.save(); x.translate(xx + 4, y + 4); x.rotate((y / 16) % 2 ? 0.8 : -0.8); x.fillRect(-4, -1.2, 8, 2.4); x.restore(); }
    }, { seed: 17 });
    TEX.paint = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#b7b3a8'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 9000, '120,116,104', 0.03, 0.1, 1.6); speckle(x, r, s, 5000, '230,228,220', 0.03, 0.09, 1.6);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,250' : '90,88,80'},${0.015 + r() * 0.025})`; x.fillRect(r() * s, 0, 6 + r() * 20, s); }
    }, { seed: 19 });
    TEX.officeCarpet = canvasTex(256, (x, r, s) => {
      for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
        const v = (tx + ty) % 2 ? 6 : 0; x.fillStyle = `rgb(${54 + v},${61 + v},${72 + v})`; x.fillRect(tx * 128, ty * 128, 128, 128);
        x.strokeStyle = 'rgba(30,34,40,.35)'; x.lineWidth = 1;
        for (let k = 0; k < 128; k += 4) { x.beginPath(); if ((tx + ty) % 2) { x.moveTo(tx * 128 + k, ty * 128); x.lineTo(tx * 128 + k, ty * 128 + 128); } else { x.moveTo(tx * 128, ty * 128 + k); x.lineTo(tx * 128 + 128, ty * 128 + k); } x.stroke(); }
      }
      speckle(x, r, s, 16000, '28,32,38', 0.08, 0.3, 1.4); speckle(x, r, s, 9000, '110,120,135', 0.05, 0.18, 1.4);
      x.fillStyle = 'rgba(20,22,26,.5)'; x.fillRect(0, 0, s, 2); x.fillRect(0, 0, 2, s); x.fillRect(0, 127, s, 2); x.fillRect(127, 0, 2, s);
    }, { seed: 21 });
    TEX.brushed = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#8d8f92'; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) { const y = r() * s, v = r() < 0.5 ? 255 : 40; x.fillStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.05})`; x.fillRect(0, y, s, 1); }
      speckle(x, r, s, 3000, '60,62,66', 0.04, 0.12, 1.2);
    }, { seed: 25 });
    TEX.officeCeil = canvasTex(256, (x, r, s) => {
      x.fillStyle = '#cfcfc9'; x.fillRect(0, 0, s, s);
      speckle(x, r, s, 7000, '110,110,104', 0.1, 0.32, 1.4);
      x.fillStyle = '#8f8f8a'; x.fillRect(0, 0, s, 3); x.fillRect(0, 0, 3, s); x.fillRect(0, s / 2 - 1, s, 3); x.fillRect(s / 2 - 1, 0, 3, s);
    }, { seed: 23 });
    TEX.darkCeil = canvasTex(256, (x, r, s) => { x.fillStyle = '#4a443d'; x.fillRect(0, 0, s, s); speckle(x, r, s, 10000, '15,12,10', 0.08, 0.3, 2.4); x.fillStyle = 'rgba(20,16,12,.5)'; x.fillRect(0, 0, s, 6); }, { seed: 19 });
    return TEX;
  }
  function signTex(text, color, bg = '#140806') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 256, 96); x.fillStyle = color; x.font = 'bold 64px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // the pressure gauge's face: a cream dial with a tick for every valve, the last stretch green, and some grime
  function gaugeTex(need) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(need * 7 + 3), cx = 128, cy = 128;
    x.fillStyle = '#d9d2bb'; x.beginPath(); x.arc(cx, cy, 124, 0, TAU); x.fill();
    x.lineWidth = 7; x.strokeStyle = '#26221c'; x.beginPath(); x.arc(cx, cy, 120, 0, TAU); x.stroke();
    const ang = q => -Math.PI / 2 - 2.3 + 4.6 * q;   // (canvas angles, clockwise from +x; q = 0 down-left round to 1 down-right)
    x.lineWidth = 14; x.strokeStyle = '#3f8a3a'; x.beginPath(); x.arc(cx, cy, 92, ang((need - 0.5) / need), ang(1)); x.stroke();
    x.strokeStyle = '#a3241a'; x.beginPath(); x.arc(cx, cy, 92, ang(0), ang(0.5 / need)); x.stroke();
    x.fillStyle = '#26221c'; x.strokeStyle = '#26221c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 26px Arial, sans-serif';
    for (let k = 0; k <= need * 4; k++) {
      const a = ang(k / (need * 4)), big = k % 4 === 0, r0 = big ? 78 : 88;
      x.lineWidth = big ? 5 : 2.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * 104, cy + Math.sin(a) * 104); x.stroke();
      if (big) x.fillText(String(k / 4), cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
    }
    x.font = 'bold 19px Arial, sans-serif'; x.fillText('VALVES', cx, cy + 50); x.font = '15px Arial, sans-serif'; x.fillText('LIFT PRESSURE', cx, cy - 44);
    x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(cx, cy, 9, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, 122, 0, TAU); x.clip();
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(70, 50, 25, ${0.05 + r() * 0.12})`; x.beginPath(); x.arc(cx + (r() - 0.5) * 220, cy + (r() - 0.5) * 220, 4 + r() * 22, 0, TAU); x.fill(); }
    x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // ---- geometry builder: boxes and cylinders with vertex colours into one BufferGeometry ----
  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; }
    quad(a, b, c2, d, nrm, col) {   // corners in order; two triangles
      const P = [a, b, c2, a, c2, d], UV = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
      for (let i = 0; i < 6; i++) { this.p.push(P[i][0], P[i][1], P[i][2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.c.push(col[0], col[1], col[2]); this.uv.push(UV[i][0], UV[i][1]); }
    }
    // axis-aligned box from (x0,y0,z0) to (x1,y1,z1); rot turns it about (ox, oz) by rot*90 degrees; skip: faces to leave out
    box(x0, y0, z0, x1, y1, z1, col, opt = {}) {
      const C = typeof col === 'number' ? hexRGB(col) : col, rot = opt.rot || 0, ox = opt.ox || 0, oz = opt.oz || 0;
      const T = (x, y, z) => { const dx = x - ox, dz = z - oz; const r = ((rot % 4) + 4) % 4; const [rx, rz] = r === 0 ? [dx, dz] : r === 1 ? [dz, -dx] : r === 2 ? [-dx, -dz] : [-dz, dx]; return [ox + rx, y, oz + rz]; };
      const TN = (x, y, z) => { const r = ((rot % 4) + 4) % 4; const [rx, rz] = r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]; return [rx, y, rz]; };
      const s = opt.skip || '';
      const shade = opt.flat ? [1, 1, 1, 1, 1, 1] : [1, 1, 1, 1, 1, 1];
      if (!s.includes('+x')) this.quad(T(x1, y0, z1), T(x1, y0, z0), T(x1, y1, z0), T(x1, y1, z1), TN(1, 0, 0), C.map(v => v * shade[0]));
      if (!s.includes('-x')) this.quad(T(x0, y0, z0), T(x0, y0, z1), T(x0, y1, z1), T(x0, y1, z0), TN(-1, 0, 0), C);
      if (!s.includes('+z')) this.quad(T(x0, y0, z1), T(x1, y0, z1), T(x1, y1, z1), T(x0, y1, z1), TN(0, 0, 1), C);
      if (!s.includes('-z')) this.quad(T(x1, y0, z0), T(x0, y0, z0), T(x0, y1, z0), T(x1, y1, z0), TN(0, 0, -1), C);
      if (!s.includes('+y')) this.quad(T(x0, y1, z1), T(x1, y1, z1), T(x1, y1, z0), T(x0, y1, z0), TN(0, 1, 0), C);
      if (!s.includes('-y')) this.quad(T(x0, y0, z0), T(x1, y0, z0), T(x1, y0, z1), T(x0, y0, z1), TN(0, -1, 0), C);
      return this;
    }
    cbox(cx, cy, cz, sx, sy, sz, col, opt) { return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, col, opt); }
    // cylinder along axis 'x' | 'y' | 'z', centred on (cx, cy, cz)
    cyl(cx, cy, cz, r, len, col, axis = 'y', seg = 10, caps = true) {
      const C = typeof col === 'number' ? hexRGB(col) : col;
      const at = (a, t) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; return axis === 'y' ? [cx + u, cy + t, cz + v] : axis === 'x' ? [cx + t, cy + u, cz + v] : [cx + u, cy + v, cz + t]; };
      const nr = a => { const u = Math.cos(a), v = Math.sin(a); return axis === 'y' ? [u, 0, v] : axis === 'x' ? [0, u, v] : [u, v, 0]; };
      const h = len / 2;
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, am = (a0 + a1) / 2;
        // winding: counter-clockwise seen from outside (the y parametrisation turns the other way round from x and z)
        if (axis === 'y') this.quad(at(a1, -h), at(a0, -h), at(a0, h), at(a1, h), nr(am), C);
        else this.quad(at(a0, -h), at(a1, -h), at(a1, h), at(a0, h), nr(am), C);
        if (caps) {
          const top = axis === 'y' ? [cx, cy + h, cz] : axis === 'x' ? [cx + h, cy, cz] : [cx, cy, cz + h];
          const bot = axis === 'y' ? [cx, cy - h, cz] : axis === 'x' ? [cx - h, cy, cz] : [cx, cy, cz - h];
          const nt = axis === 'y' ? [0, 1, 0] : axis === 'x' ? [1, 0, 0] : [0, 0, 1], nb = nt.map(v => -v);
          if (axis === 'y') { this.tri(top, at(a1, h), at(a0, h), nt, C); this.tri(bot, at(a0, -h), at(a1, -h), nb, C); }
          else { this.tri(top, at(a0, h), at(a1, h), nt, C); this.tri(bot, at(a1, -h), at(a0, -h), nb, C); }
        }
      }
      return this;
    }
    // a ring (a torus) round the z axis, centred on (cx, cy, cz): R to the middle of its tube, r the tube's radius; col
    // can be a function of the segment (worn paint)
    ring(cx, cy, cz, R, r, col, seg = 18, tube = 6) {
      const P = (a, b) => [cx + Math.cos(a) * (R + Math.cos(b) * r), cy + Math.sin(a) * (R + Math.cos(b) * r), cz + Math.sin(b) * r];
      const Nm = (a, b) => [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, C = typeof col === 'function' ? col(i) : col;
        for (let j = 0; j < tube; j++) { const b0 = j / tube * TAU, b1 = (j + 1) / tube * TAU; this.quad(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), Nm((a0 + a1) / 2, (b0 + b1) / 2), C); }
      }
      return this;
    }
    tri(a, b, c2, nrm, col) { for (const P of [a, b, c2]) { this.p.push(P[0], P[1], P[2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.c.push(col[0], col[1], col[2]); this.uv.push(0, 0); } }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.computeBoundingSphere(); return g;
    }
  }
  // colours in vertex data are linear (the shaders light in linear and encode at the end)
  const hexRGB = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

  // ---- a floor's meshes ----
  let world = null, lmTex = null, lmData = null, lampMesh = null, dust = null, steam = null;
  const dyn = { fuses: [], banks: [], notes: [], coolers: [], sign: null, fuseLamp: null, fuseSlots: [], doors: [], vents: [], valves: [], gauge: null };
  const STYLE = {
    rooms: { wall: 'wallpaper', wallScale: 1 / 0.75, tint: [1, 1, 1], baseH: 0.1, baseCol: [0.17, 0.12, 0.05], band: 0, bandCol: [0, 0, 0], hazard: 0, grime: 1,
      floor: 'carpet', floorScale: 1, floorKind: 0, ceil: 'ceiling', ceilScale: 1 / 1.2, bounce: 0.36, lampGlow: 3.2, lamp: 'panel' },
    carpark: { wall: 'concrete', wallScale: 1 / 1.6, tint: [0.9, 0.92, 0.95], baseH: 1.0, baseCol: [0.08, 0.1, 0.13], band: 1.06, bandCol: [0.55, 0.42, 0.05], hazard: 0.7, grime: 0.8,
      floor: 'asphalt', floorScale: 1 / 1.4, floorKind: 1, ceil: 'concrete', ceilScale: 1 / 2.2, bounce: 0.2, lampGlow: 4, lamp: 'tube' },
    pipes: { wall: 'blocks', wallScale: 1 / 1.1, tint: [1, 0.95, 0.9], baseH: 0.22, baseCol: [0.04, 0.03, 0.02], band: 0, bandCol: [0, 0, 0], hazard: 0, grime: 1.2,
      floor: 'metal', floorScale: 1 / 0.8, floorKind: 2, ceil: 'darkCeil', ceilScale: 1 / 1.5, bounce: 0.16, lampGlow: 2.2, lamp: 'bulb' },
    // the hand-built sets (sets.js)
    office: { wall: 'paint', wallScale: 1 / 1.3, tint: [1, 1, 1], baseH: 0.09, baseCol: [0.045, 0.045, 0.05], band: 0, bandCol: [0, 0, 0], hazard: 0, grime: 0.2,
      floor: 'officeCarpet', floorScale: 1, floorKind: 3, ceil: 'officeCeil', ceilScale: 1 / 1.2, bounce: 0.3, lampGlow: 3.0, lamp: 'panel' },
    stairs: { wall: 'paint', wallScale: 1 / 1.3, tint: [0.66, 0.76, 0.69], baseH: 0.12, baseCol: [0.05, 0.06, 0.055], band: 1.05, bandCol: [0.16, 0.26, 0.2], hazard: 0, grime: 0.55,
      floor: 'concrete', floorScale: 1 / 1.6, floorKind: 3, ceil: 'concrete', ceilScale: 1 / 2, bounce: 0.18, lampGlow: 2.6, lamp: 'bulb' },
    lift: { wall: 'blocks', wallScale: 1 / 1.1, tint: [0.9, 0.85, 0.8], baseH: 0.2, baseCol: [0.04, 0.03, 0.02], band: 0, bandCol: [0, 0, 0], hazard: 0, grime: 1.2,
      floor: 'metal', floorScale: 1 / 0.8, floorKind: 2, ceil: 'darkCeil', ceilScale: 1 / 1.5, bounce: 0.16, lampGlow: 2.2, lamp: 'bulb' },
    outside: { wall: 'concrete', wallScale: 1 / 1.6, tint: [0.78, 0.78, 0.8], baseH: 0, baseCol: [0, 0, 0], band: 0, bandCol: [0, 0, 0], hazard: 0, grime: 1.0,
      floor: 'asphalt', floorScale: 1 / 1.4, floorKind: 1, ceil: 'concrete', ceilScale: 1 / 2, bounce: 0.1, lampGlow: 3.4, lamp: 'pole', noCeil: true },
  };
  function disposeWorld() {
    if (!world) return;
    scene.remove(world);
    world.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.material && (o.userData.ownMat || o.material.userData.ownMat)) o.material.dispose(); });
    world = null;
  }
  function buildFloor(L) {
    disposeWorld(); textures();
    const def = L.def, st = STYLE[def.kind], H = L.H, Wd = L.W;
    world = new THREE.Group(); world.name = 'floor';
    // shared uniforms for this floor
    U.uLightCol.value.set(...def.light); U.uAmb.value = def.amb; U.uFogCol.value.set(...def.fog); U.uFogDen.value = def.fogDen; U.uCeil.value = H; U.uExposure.value = def.exposure;
    // the lightmap texture: R light (0..2 stored as 0..255), G puddles
    if (lmTex) lmTex.dispose();
    lmData = new Uint8Array(L.LW * L.LW * 4);
    for (let tz = 0; tz < L.LW; tz++) for (let tx = 0; tx < L.LW; tx++) { const i = tz * L.LW + tx; lmData[i * 4 + 1] = Math.round(L.puddleAt((tx + 0.5) * LM_RES, (tz + 0.5) * LM_RES) * 255); lmData[i * 4 + 2] = Math.round((L.amb ? L.amb[i] : 1) * 255); }
    lmTex = new THREE.DataTexture(lmData, L.LW, L.LW, THREE.RGBAFormat, THREE.UnsignedByteType);
    lmTex.magFilter = THREE.LinearFilter; lmTex.minFilter = THREE.LinearFilter; lmTex.wrapS = lmTex.wrapT = THREE.ClampToEdgeWrapping;
    U.uLM.value = lmTex; U.uLMScale.value = 1 / (L.LW * LM_RES);
    uploadLight(L);
    // materials for this kind of floor
    const wu = wallMat.uniforms; wu.uTex.value = TEX[st.wall]; wu.uTexScale.value = st.wallScale; wu.uTint.value.set(...st.tint); wu.uBaseH.value = st.baseH; wu.uBaseCol.value.set(...st.baseCol); wu.uBandY.value = st.band; wu.uBandCol.value.set(...st.bandCol); wu.uHazard.value = 0; wu.uGrime.value = st.grime;
    const pu = pillarMat.uniforms; for (const k of ['uTex', 'uTexScale', 'uGrime']) pu[k].value = wu[k].value; pu.uTint.value.copy(wu.uTint.value); pu.uBaseH.value = def.kind === 'carpark' ? 0 : st.baseH; pu.uBaseCol.value.copy(wu.uBaseCol.value); pu.uBandY.value = 0; pu.uHazard.value = st.hazard;
    floorMat.uniforms.uTex.value = TEX[st.floor]; floorMat.uniforms.uTexScale.value = st.floorScale; floorMat.uniforms.uKind.value = st.floorKind; floorMat.uniforms.uCell.value = L.C;
    ceilMat.uniforms.uTex.value = TEX[st.ceil]; ceilMat.uniforms.uTexScale.value = st.ceilScale; ceilMat.uniforms.uBounce.value = st.bounce;
    lampMat.uniforms.uGlow.value = st.lampGlow; lampMat.uniforms.uFrame.value = st.lamp === 'panel' ? 1 : 0;

    // walls and pillars
    const wg = new Geo(), pg = new Geo(), white = [1, 1, 1];
    for (const b of L.boxes) {
      if (b.kind === 'wall' || b.kind === 'header') wg.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, white, { skip: b.only ? ['+x', '-x', '+y', '-y', '+z', '-z'].filter(f => f !== b.only).join('') : (b.y1 >= H ? '+y' : '') + (b.y0 <= 0 ? '-y' : '') });
      else if (b.kind === 'pillar') pg.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, white, { skip: '+y-y' });
    }
    world.add(new THREE.Mesh(wg.build(), wallMat), new THREE.Mesh(pg.build(), pillarMat));
    // floor and ceiling: one quad each
    const fg = new Geo(), cg = new Geo();
    for (const [x0, z0, x1, z1] of L.floors || [[0, 0, Wd, Wd]]) fg.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], white);
    if (!st.noCeil) for (const [x0, z0, x1, z1] of L.ceils || [[0, 0, Wd, Wd]]) cg.quad([x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], [0, -1, 0], white);
    world.add(new THREE.Mesh(fg.build(), floorMat), new THREE.Mesh(cg.build(), ceilMat));
    // lamps
    const lampGeo = st.lamp === 'panel' ? new THREE.BoxGeometry(1.18, 0.03, 0.58) : st.lamp === 'tube' ? new THREE.BoxGeometry(0.12, 0.07, 1.35) : st.lamp === 'pole' ? new THREE.BoxGeometry(0.5, 0.06, 0.22) : new THREE.IcosahedronGeometry(0.055, 1);
    lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, Math.max(1, L.lamps.length));
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    L.lamps.forEach((lp, i) => {
      const y = st.lamp === 'panel' ? H - 0.015 : st.lamp === 'pole' ? H - 0.38 : st.lamp === 'tube' ? (MODELS.caged_hanging_light ? H - 0.41 : H - 0.12) : (MODELS.hanging_industrial_lamp ? H - 0.74 : H - 0.32);
      m4.makeRotationY(lp.alongX ? 0 : Math.PI / 2); m4.setPosition(lp.x, y, lp.z); if (lp.hidden) m4.makeScale(0, 0, 0); lampMesh.setMatrixAt(i, m4); lampMesh.setColorAt(i, col.setRGB(lp.cur / Math.max(lp.base, 0.01), 0, 0));
    });
    lampMesh.instanceMatrix.needsUpdate = true; if (lampMesh.instanceColor) lampMesh.instanceColor.needsUpdate = true;
    world.add(lampMesh);
    // fixtures that go with the lamps: tube housings, bulb cages and their wires
    const fx = new Geo(), models = [];
    for (const lp of L.lamps) {
      if (lp.hidden) continue;
      if (st.lamp === 'pole') { const PC = [0.1, 0.1, 0.11]; fx.cyl(lp.x + 0.7, (H - 0.25) / 2, lp.z, 0.07, H - 0.25, PC, 'y', 8); fx.cbox(lp.x + 0.38, H - 0.3, lp.z, 0.7, 0.07, 0.07, PC); fx.cbox(lp.x, H - 0.31, lp.z, 0.56, 0.08, 0.26, [0.08, 0.08, 0.085]); continue; }
      if (st.lamp === 'tube' && MODELS.caged_hanging_light) models.push({ name: 'caged_hanging_light', x: lp.x, z: lp.z, y: H - 0.5, rot: lp.alongX ? 0 : Math.PI / 2, s: 1.15 });
      else if (st.lamp === 'tube') fx.cbox(lp.x, H - 0.06, lp.z, 0.22, 0.05, 1.45, 0x3c4045);
      if (st.lamp === 'bulb' && MODELS.hanging_industrial_lamp) { models.push({ name: 'hanging_industrial_lamp', x: lp.x, z: lp.z, y: H - 0.8, rot: lp.x * 3, s: 0.6 }); continue; }
      if (st.lamp === 'bulb') { fx.cyl(lp.x, H - 0.16, lp.z, 0.008, 0.32, 0x111111, 'y', 4, false); fx.cyl(lp.x, H - 0.27, lp.z, 0.05, 0.05, 0x1c1a18, 'y', 8); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; fx.cbox(lp.x + Math.cos(a) * 0.12, H - 0.33, lp.z + Math.sin(a) * 0.12, 0.012, 0.2, 0.012, 0x2a2622); } }
    }
    // props with vertex colours (static)
    const pr = new Geo();
    const ROT = [1, 3, 0, 2];   // face 0 (+x), 1 (-x), 2 (+z), 3 (-z) as quarter turns from facing +z
    const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];   // the same faces as the way they point
    // the fuse box model (power_box_01): its box is 0.345 m wide and 0.094 deep with the door hanging open past one side,
    // so placed by its whole footprint the box sits 0.058 m along the wall from the middle; squashed to sz deep, its front
    // is `face` out from the wall. The fuse slots go in a row across its lower half.
    const FB = { x: 0.058, sz: 0.6, face: 0.094 * 0.6, slot: (k, n) => 0.058 + (k - (n - 1) / 2) * Math.min(0.075, 0.24 / Math.max(1, n - 1)) };
    for (const it of L.items) {
      const r = ROT[it.face] || 0, o = { rot: r, ox: it.x, oz: it.z };
      if (it.type === 'box') {
        const bh = it.top / (it.stack ? 1.8 : 1);
        if (MODELS.cardboard_box_01) { models.push({ name: 'cardboard_box_01', x: it.x, z: it.z, rot: it.rot, s: it.bs }); if (it.stack) models.push({ name: 'cardboard_box_01', x: it.x, z: it.z, y: bh, rot: it.rot + 1.6, s: it.bs * 0.8 }); }
        else { const s = it.size; pr.box(it.x - s / 2, 0, it.z - s / 2, it.x + s / 2, bh, it.z + s / 2, [0.36, 0.25, 0.12], { skip: '-y' }); if (it.stack) pr.box(it.x - s * 0.4, bh, it.z - s * 0.4, it.x + s * 0.4, it.top, it.z + s * 0.4, [0.3, 0.21, 0.1], { skip: '-y' }); }
      } else if (it.type === 'cooler') {
        pr.box(it.x - 0.17, 0, it.z - 0.17, it.x + 0.17, 0.95, it.z + 0.17, [0.62, 0.6, 0.55], { skip: '-y' });
        pr.cyl(it.x, 1.15, it.z, 0.15, 0.4, [0.18, 0.3, 0.42], 'y', 12);
        pr.cbox(it.x, 0.75, it.z + 0.18, 0.12, 0.08, 0.03, [0.1, 0.1, 0.1], o);
      } else if (it.type === 'fusebox') {
        // the model's box (its door hangs open to one side, so the box itself is FB.x along the wall from the middle)
        if (MODELS.power_box_01) models.push({ name: 'power_box_01', x: it.x, z: it.z, y: 1.02, rot: [Math.PI / 2, -Math.PI / 2, 0, Math.PI][it.face], anchor: 'wall', s: [1.0, 1.15, FB.sz] });
        else pr.box(it.x + FB.x - 0.17, 1.02, it.z, it.x + FB.x + 0.17, 1.6, it.z + FB.face, [0.25, 0.26, 0.25], o);
        pr.box(it.x + FB.x - 0.008, 0.0, it.z, it.x + FB.x + 0.008, 1.03, it.z + 0.03, [0.1, 0.1, 0.1], o);   // conduit
        for (let k = 0; k < it.slots; k++) { const sx = it.x + FB.slot(k, it.slots); pr.box(sx - 0.024, 1.12, it.z + FB.face, sx + 0.024, 1.3, it.z + FB.face + 0.006, [0.04, 0.04, 0.04], o); }
      } else if (it.type === 'valve') {
        // a pipe from floor to ceiling on two brackets, the valve's flanged body on it, its bonnet, packing nut and stem
        // out to the wheel (the wheel is its own mesh: main.js turns it)
        const f = DIR[it.face], at = d => [it.x + f[0] * d, it.z + f[1] * d], ax = f[0] ? 'x' : 'z', P = at(VALVE_PIPE);
        pr.cyl(P[0], L.H / 2, P[1], 0.05, L.H, [0.13, 0.1, 0.08], 'y', 10, false);
        for (const y of [0.35, L.H - 0.35]) pr.box(it.x - 0.07, y - 0.025, it.z, it.x + 0.07, y + 0.025, it.z + VALVE_PIPE + 0.055, [0.07, 0.07, 0.07], o);
        pr.cyl(P[0], VALVE_Y, P[1], 0.078, 0.22, [0.11, 0.095, 0.085], 'y', 12);
        for (const dy of [-0.12, 0.12]) pr.cyl(P[0], VALVE_Y + dy, P[1], 0.096, 0.024, [0.085, 0.075, 0.07], 'y', 12);
        const B = at(0.195), Nt = at(0.243), St = at(VALVE_WHEEL);
        pr.cyl(B[0], VALVE_Y, B[1], 0.034, 0.08, [0.12, 0.1, 0.09], ax, 10);
        pr.cyl(Nt[0], VALVE_Y, Nt[1], 0.03, 0.022, [0.2, 0.19, 0.17], ax, 6);
        pr.cyl(St[0], VALVE_Y, St[1], 0.011, 0.08, [0.32, 0.31, 0.28], ax, 6);
      } else if (it.type === 'gauge') {
        // the lift's pressure gauge: a plate on the wall, a thin pipe up into the dial's case (its face and needle are dyn)
        const f = DIR[it.face], at = d => [it.x + f[0] * d, it.z + f[1] * d], ax = f[0] ? 'x' : 'z';
        pr.box(it.x - 0.2, 1.1, it.z, it.x + 0.2, 1.74, it.z + 0.025, [0.07, 0.075, 0.07], o);
        const Pp = at(0.06); pr.cyl(Pp[0], 0.64, Pp[1], 0.02, 1.28, [0.13, 0.1, 0.08], 'y', 8, false);
        const D = at(0.06); pr.cyl(D[0], 1.42, D[1], 0.145, 0.07, [0.1, 0.1, 0.095], ax, 20);
      } else if (it.type === 'exit') {
        const w = it.w, h = it.h, lift = def.kind !== 'rooms';
        pr.box(it.x - w / 2 - 0.1, 0, it.z, it.x + w / 2 + 0.1, h + 0.1, it.z + 0.04, lift ? [0.2, 0.21, 0.22] : [0.22, 0.17, 0.1], o);   // frame
        if (lift) { pr.box(it.x - w / 2, 0, it.z + 0.04, it.x - 0.006, h, it.z + 0.07, [0.27, 0.28, 0.29], o); pr.box(it.x + 0.006, 0, it.z + 0.04, it.x + w / 2, h, it.z + 0.07, [0.27, 0.28, 0.29], o); pr.box(it.x + w / 2 + 0.2, 1.05, it.z, it.x + w / 2 + 0.32, 1.35, it.z + 0.05, [0.2, 0.2, 0.2], o); }
        else { pr.box(it.x - w / 2, 0, it.z + 0.04, it.x + w / 2, h, it.z + 0.08, [0.3, 0.21, 0.1], o); pr.box(it.x + w / 2 - 0.16, 0.98, it.z + 0.08, it.x + w / 2 - 0.06, 1.02, it.z + 0.14, [0.5, 0.45, 0.3], o); pr.box(it.x - w / 2 + 0.06, 0.95, it.z + 0.08, it.x + w / 2 - 0.06, 1.0, it.z + 0.1, [0.4, 0.38, 0.3], o); }
      }
    }
    for (const q of L.props || []) { if (q.t === 'box') pr.box(...q.b, q.col); else pr.cyl(q.c[0], q.c[1], q.c[2], q.r, q.len, q.col, q.axis, q.seg); }
    // cars: covered, or one of three models in a dull paint, each fitted to a 1.8 x 3.9 m bay (gen.js's collision box)
    const CAR = [[0.42, 0.39, 0.32], [0.3, 0.32, 0.35], [0.14, 0.18, 0.28], [0.3, 0.1, 0.08], [0.55, 0.55, 0.52], [0.2, 0.24, 0.18]];
    const CARS = [['car_skipjack', [0.9, 0.92, 0.917]], ['car_quickstep', [0.88, 0.95, 0.886]], ['car_broadside', [0.83, 0.88, 0.768]]];
    for (const c of L.cars) {
      const rot = (c.alongX ? Math.PI / 2 : 0) + ((c.seed % 2) ? Math.PI : 0);
      if (c.covered && MODELS.covered_car) { models.push(c.model = { name: 'covered_car', x: c.x, z: c.z, rot, s: [1.0, 1.02, 0.9] }); continue; }
      const [name, s] = CARS[(c.seed >> 3) % CARS.length];
      if (MODELS[name]) { const R = rng(c.seed); models.push(c.model = { name, x: c.x, z: c.z, rot, s, paint: CAR[c.color].map(v => v * R.range(0.75, 1.0) * 1.15) }); continue; }
      const R = rng(c.seed), body = CAR[c.color].map(v => v * R.range(0.7, 1.0)), o = { rot: c.alongX ? 1 : 0, ox: c.x, oz: c.z }, glass = [0.03, 0.035, 0.04];
      pr.box(c.x - 0.88, 0.28, c.z - 1.92, c.x + 0.88, 0.86, c.z + 1.92, body, o);
      pr.box(c.x - 0.78, 0.86, c.z - 0.95, c.x + 0.78, 1.38, c.z + 0.85, glass, o);
      pr.box(c.x - 0.8, 1.36, c.z - 0.9, c.x + 0.8, 1.42, c.z + 0.8, body, o);
      pr.box(c.x - 0.7, 0.62, c.z + 1.92, c.x - 0.45, 0.74, c.z + 1.94, [0.55, 0.55, 0.45], o); pr.box(c.x + 0.45, 0.62, c.z + 1.92, c.x + 0.7, 0.74, c.z + 1.94, [0.55, 0.55, 0.45], o);
      pr.box(c.x - 0.7, 0.62, c.z - 1.94, c.x - 0.45, 0.74, c.z - 1.92, [0.35, 0.05, 0.04], o); pr.box(c.x + 0.45, 0.62, c.z - 1.94, c.x + 0.7, 0.74, c.z - 1.92, [0.35, 0.05, 0.04], o);
      for (const [wx, wz] of [[-0.82, 1.25], [0.82, 1.25], [-0.82, -1.25], [0.82, -1.25]]) {
        const p = c.alongX ? [c.x - wz, c.z + wx] : [c.x + wx, c.z + wz];
        pr.cyl(p[0], 0.31, p[1], 0.31, 0.22, [0.03, 0.03, 0.03], c.alongX ? 'z' : 'x', 10);
      }
    }
    // pipes along the pipeworks walls; steam vents
    const PIPE = [[0.12, 0.1, 0.08], [0.16, 0.07, 0.03], [0.08, 0.09, 0.085]];
    for (const p of L.pipes) { fx.cyl(p.x, p.y, p.z, p.r, p.len, PIPE[p.col], p.alongX ? 'x' : 'z', 8, false); }
    for (const v of L.vents) { fx.cbox(v.x, 0.02, v.z, 0.6, 0.04, 0.6, [0.08, 0.08, 0.08]); for (let k = -2; k <= 2; k++) fx.cbox(v.x + k * 0.1, 0.045, v.z, 0.03, 0.01, 0.5, [0.25, 0.24, 0.22]); }
    const prM = new THREE.Mesh(pr.build(), propMat), fxM = new THREE.Mesh(fx.build(), propMat);
    placeModels(world, models.concat(L.decor || []));
    for (const w of L.writing || []) {
      const { tex, aspect } = writingTex(w.text), ht = 0.32 * w.size * (w.text.split('\n').length * 160 + 60) / 220;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ht * aspect, ht), decalMat(tex)); m.userData.ownMat = true;
      m.rotation.order = 'YXZ'; m.rotation.set(0, w.rot, w.tilt); m.position.set(w.x, w.y, w.z); world.add(m);
    }
    chalkM = null;
    // security cameras: each its own object, so it can turn to follow you
    dyn.cams = [];
    for (const c of L.cams || []) {
      if (!MODELS.security_camera_01) break;
      const pivot = new THREE.Group(); pivot.position.set(c.x, c.y, c.z); pivot.rotation.y = c.rot;
      const cam = modelObject('security_camera_01'), M = MODELS.security_camera_01;
      cam.position.set(-(M.lo.x + M.hi.x) / 2, -(M.lo.y + M.hi.y) / 2, -M.lo.z); pivot.add(cam);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), glowMat(0xff2010, 2.5)); led.position.set(0, 0.06, M.hi.z - M.lo.z - 0.04); led.material.userData.ownMat = true; pivot.add(led);
      world.add(pivot); dyn.cams.push({ pivot, base: c.rot, led });
    }
    world.add(prM, fxM);

    // things that change: fuses, power banks, notes, the exit sign, the fuse box lamp and its fuses
    dyn.fuses = []; dyn.banks = []; dyn.notes = []; dyn.fuseSlots = []; dyn.valves = []; dyn.gauge = null;
    // a valve's wheel: a red ring with worn patches, four spokes and a hub, facing +z (turned to face the room)
    const wr = rng(17), wheelGeo = new Geo().ring(0, 0, 0, 0.15, 0.016, () => { const k = wr(); return k < 0.2 ? [0.16, 0.07, 0.04] : [0.42 * (0.8 + k * 0.2), 0.05, 0.03]; }, 20, 6)
      .cbox(0, 0, 0, 0.3, 0.02, 0.014, [0.36, 0.045, 0.03]).cbox(0, 0, 0, 0.02, 0.3, 0.014, [0.36, 0.045, 0.03]).cyl(0, 0, 0, 0.032, 0.045, [0.2, 0.05, 0.035], 'z', 10).build();
    const fuseGeo = new Geo().cyl(0, 0, 0, 0.028, 0.08, [0.85, 0.83, 0.78], 'x', 10).cyl(-0.05, 0, 0, 0.032, 0.022, [0.55, 0.4, 0.12], 'x', 10).cyl(0.05, 0, 0, 0.032, 0.022, [0.55, 0.4, 0.12], 'x', 10).build();
    const bankGeo = new Geo().cbox(0, 0.012, 0, 0.075, 0.024, 0.15, [0.03, 0.03, 0.035]).cbox(0, 0.025, 0.055, 0.02, 0.003, 0.01, [0.1, 0.4, 1.0]).build();
    const noteGeo = new Geo().cbox(0, 0.002, 0, 0.21, 0.003, 0.29, [0.72, 0.7, 0.62]).build();
    for (const it of L.items) {
      if (it.type === 'fuse') {
        const g = new THREE.Group(), m = new THREE.Mesh(fuseGeo, propMat); m.userData.shared = true; g.add(m);
        // its glint: each fuse its own, so it can spark on its own when it crackles (main.js)
        const gm = glowMat(0xffd08a, 0); gm.userData.ownMat = true; it.glint = gm;
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), gm); s.userData.ownMat = true; g.add(s); s.position.y = 0.05;
        g.position.set(it.x, it.y + 0.03, it.z); g.rotation.y = (it.x * 7.3) % 3; world.add(g); it.mesh = g; dyn.fuses.push(it);
      } else if (it.type === 'bank') { const m = new THREE.Mesh(bankGeo, propMat); m.userData.shared = true; m.position.set(it.x, it.y, it.z); m.rotation.y = (it.z * 3.1) % 3; world.add(m); it.mesh = m; dyn.banks.push(it); }
      else if (it.type === 'note') { const m = new THREE.Mesh(noteGeo, propMat); m.userData.shared = true; m.position.set(it.x, it.y, it.z); m.rotation.y = it.rot; world.add(m); it.mesh = m; dyn.notes.push(it); }
      else if (it.type === 'exit') {
        const lift = def.kind !== 'rooms', sign = glowMat(0xffffff, 0.35); sign.userData.ownMat = true;
        sign.uniforms.uMap.value = signTex(lift ? 'LIFT' : 'EXIT', lift ? '#ffcf8a' : '#8cff9a', '#0b0705'); sign.uniforms.uUseMap.value = 1;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.21, 0.06), sign); m.userData.ownMat = true;
        const FACE = [[1, 0], [-1, 0], [0, 1], [0, -1]][it.face];
        m.position.set(it.x + FACE[0] * 0.05, it.h + 0.3, it.z + FACE[1] * 0.05); m.rotation.y = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][it.face];
        world.add(m); dyn.sign = sign; it.mesh = m;
        if (lift) { const btn = glowMat(0xff3a1a, 0.5); btn.userData.ownMat = true; const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), btn); b.userData.ownMat = true; const side = [[0, -1], [0, 1], [1, 0], [-1, 0]][it.face], off = it.w / 2 + 0.26; b.position.set(it.x + side[0] * off + FACE[0] * 0.06, 1.2, it.z + side[1] * off + FACE[1] * 0.06); world.add(b); dyn.liftBtn = btn; }
      } else if (it.type === 'valve') {
        const g = new THREE.Group(), m = new THREE.Mesh(wheelGeo, propMat), f = DIR[it.face]; m.userData.shared = true; g.add(m);
        g.position.set(it.ix, VALVE_Y, it.iz); g.rotation.y = Math.atan2(f[0], f[1]); world.add(g); it.wheel = m; dyn.valves.push(it);
      } else if (it.type === 'gauge') {
        // its face (a printed dial), its needle (turned by main.js as valves open) and a lamp that goes green
        const f = DIR[it.face], ry = Math.atan2(f[0], f[1]);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.27), decalMat(gaugeTex(it.need))); face.userData.ownMat = true;
        face.position.set(it.x + f[0] * 0.097, 1.42, it.z + f[1] * 0.097); face.rotation.y = ry; world.add(face);
        const nm = glowMat(0xc81a0c, 0.8); nm.userData.ownMat = true;
        const ng = new THREE.BoxGeometry(0.008, 0.105, 0.003); ng.translate(0, 0.035, 0);
        const needle = new THREE.Mesh(ng, nm); needle.userData.ownMat = true;
        const pivot = new THREE.Group(); pivot.position.set(it.x + f[0] * 0.1, 1.42, it.z + f[1] * 0.1); pivot.rotation.y = ry; pivot.add(needle); world.add(pivot);
        needle.rotation.z = 2.3; dyn.gauge = { it, needle, a: 2.3 };
        const lampM = glowMat(0xff2010, 0.9); lampM.userData.ownMat = true;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), lampM); l.userData.ownMat = true;
        const r = ROT[it.face], lx = 0.15, lz = 0.03, [a, b] = r === 0 ? [lx, lz] : r === 1 ? [lz, -lx] : r === 2 ? [-lx, -lz] : [-lz, lx];
        l.position.set(it.x + a, 1.66, it.z + b); world.add(l); dyn.fuseLamp = lampM;
      } else if (it.type === 'fusebox') {
        // its lamp (top corner of the box) and the fuses once they're in (standing in their slots), placed the way the
        // box itself is: (x along the wall, out from it) turned like the wall
        const at = (lx, lz) => { const r = ROT[it.face]; const [a, b] = r === 0 ? [lx, lz] : r === 1 ? [lz, -lx] : r === 2 ? [-lx, -lz] : [-lz, lx]; return [it.x + a, it.z + b]; };
        const lampM = glowMat(0xff2010, 0.9); lampM.userData.ownMat = true;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), lampM); l.userData.ownMat = true; const lp = at(FB.x + 0.12, FB.face + 0.012); l.position.set(lp[0], 1.53, lp[1]); world.add(l); dyn.fuseLamp = lampM;
        for (let k = 0; k < it.slots; k++) {
          const f = new THREE.Mesh(fuseGeo, propMat), fp = at(FB.slot(k, it.slots), FB.face + 0.03); f.userData.shared = true; f.rotation.z = Math.PI / 2;
          f.position.set(fp[0], 1.21, fp[1]); f.visible = false; world.add(f); dyn.fuseSlots.push(f);
        }
      }
    }

    // floating dust (rooms, car park) or steam (pipeworks)
    dust = def.kind === 'outside' ? null : makeDust(def.kind === 'pipes' ? 160 : 360, def.kind === 'carpark' ? [0.7, 0.75, 0.8] : [1, 0.95, 0.8]);
    if (dust) world.add(dust);
    steam = def.kind === 'pipes' ? makeSteam(L.vents, L.items.filter(i => i.type === 'valve')) : null;
    if (steam) world.add(steam.points);
    scene.add(world);
    return world;
  }
  function makeDust(n, tint) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n), a = new Float32Array(n), r = rng(99);
    for (let i = 0; i < n; i++) { p[i * 3] = r() * 14 - 7; p[i * 3 + 1] = r() * 2.6; p[i * 3 + 2] = r() * 14 - 7; s[i] = 0.4 + r() * 0.8; a[i] = 0.2 + r() * 0.5; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(a, 1));
    const m = particleMat.clone(); for (const k in U) m.uniforms[k] = U[k]; m.uniforms.uTint.value.set(...tint); m.uniforms.uSize.value = 9; m.uniforms.uAlpha.value = 0.55;
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData = { base: p.slice(), ownMat: true }; return pts;
  }
  // steam: puffs from the vents, and a thin wisp from every valve that's still shut
  function makeSteam(vents, valves = []) {
    const per = 40, perV = 10, n = Math.max(1, vents.length * per + valves.length * perV), g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n), a = new Float32Array(n), life = new Float32Array(n), vel = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(a, 1));
    const m = particleMat.clone(); for (const k in U) m.uniforms[k] = U[k]; m.uniforms.uTint.value.set(0.9, 0.85, 0.8); m.uniforms.uSize.value = 150; m.uniforms.uAlpha.value = 0.3; m.uniforms.uGlow.value = 0.025;
    const points = new THREE.Points(g, m); points.frustumCulled = false; points.userData.ownMat = true;
    return { points, per, perV, valves, p, s, a, life, vel, r: rng(5) };
  }
  // per frame: dust wraps around the camera; steam puffs from vents that are on
  function updateParticles(dt, L) {
    if (dust) {
      const pos = dust.geometry.attributes.position, b = dust.userData.base, t = U.uTime.value, cx = camera.position.x, cz = camera.position.z;
      for (let i = 0; i < pos.count; i++) {
        const x = ((b[i * 3] + Math.sin(t * 0.13 + i) * 0.5 + t * 0.05 - cx) % 14 + 21) % 14 - 7, z = ((b[i * 3 + 2] + Math.cos(t * 0.11 + i * 1.3) * 0.5 - cz) % 14 + 21) % 14 - 7;
        pos.array[i * 3] = cx + x; pos.array[i * 3 + 1] = (b[i * 3 + 1] + t * 0.03 * (i % 3 - 1) + 26) % 2.6; pos.array[i * 3 + 2] = cz + z;
      }
      pos.needsUpdate = true;
    }
    if (steam) {
      const S = steam, pos = S.points.geometry.attributes.position;
      L.vents.forEach((v, vi) => {
        for (let k = 0; k < S.per; k++) {
          const i = vi * S.per + k;
          if (S.life[i] <= 0) {
            if (v.on > 0 && S.r() < dt * 30) { S.life[i] = 1.4 + S.r(); S.p[i * 3] = v.x + S.r() * 0.3 - 0.15; S.p[i * 3 + 1] = 0.1; S.p[i * 3 + 2] = v.z + S.r() * 0.3 - 0.15; S.vel[i * 3] = S.r() * 0.6 - 0.3; S.vel[i * 3 + 1] = 1.6 + S.r() * 1.2; S.vel[i * 3 + 2] = S.r() * 0.6 - 0.3; }
            else { S.a[i] = 0; continue; }
          }
          S.life[i] -= dt; const age = 2.4 - S.life[i];
          S.p[i * 3] += S.vel[i * 3] * dt; S.p[i * 3 + 1] = Math.min(L.H - 0.1, S.p[i * 3 + 1] + S.vel[i * 3 + 1] * dt); S.p[i * 3 + 2] += S.vel[i * 3 + 2] * dt;
          S.vel[i * 3] *= 0.98; S.vel[i * 3 + 2] *= 0.98;
          S.s[i] = 0.5 + age * 1.2; S.a[i] = clamp(S.life[i], 0, 1) * 0.6;
        }
      });
      S.valves.forEach((it, vi) => {
        const f = [[1, 0], [-1, 0], [0, 1], [0, -1]][it.face];
        for (let k = 0; k < S.perV; k++) {
          const i = L.vents.length * S.per + vi * S.perV + k;
          if (S.life[i] <= 0) {
            if (!it.open && S.r() < dt * 5) { S.life[i] = 1.3 + S.r() * 0.8; S.p[i * 3] = it.x + f[0] * 0.2; S.p[i * 3 + 1] = VALVE_Y + 0.03; S.p[i * 3 + 2] = it.z + f[1] * 0.2; S.vel[i * 3] = f[0] * 0.12 + (S.r() - 0.5) * 0.08; S.vel[i * 3 + 1] = 0.22 + S.r() * 0.2; S.vel[i * 3 + 2] = f[1] * 0.12 + (S.r() - 0.5) * 0.08; }
            else { S.a[i] = 0; continue; }
          }
          S.life[i] -= dt; const age = 2.1 - S.life[i];
          S.p[i * 3] += S.vel[i * 3] * dt; S.p[i * 3 + 1] = Math.min(L.H - 0.1, S.p[i * 3 + 1] + S.vel[i * 3 + 1] * dt); S.p[i * 3 + 2] += S.vel[i * 3 + 2] * dt;
          S.s[i] = 0.14 + age * 0.32; S.a[i] = clamp(S.life[i], 0, 1) * 0.45;
        }
      });
      pos.needsUpdate = true; S.points.geometry.attributes.aSize.needsUpdate = true; S.points.geometry.attributes.aAlpha.needsUpdate = true;
    }
  }
  // copy the lightmap into its texture (gen.js keeps it as floats)
  function uploadLight(L) {
    if (!lmData) return;
    const src = L.light;
    for (let i = 0; i < src.length; i++) lmData[i * 4] = src[i] >= 2 ? 255 : (src[i] * 127.5) | 0;
    lmTex.needsUpdate = true;
  }
  function setLampLook(i, v) { if (!lampMesh) return; lampMesh.setColorAt(i, new THREE.Color(v, 0, 0)); lampMesh.instanceColor.needsUpdate = true; }

  function render(fx) {
    U.uCam.value.copy(camera.position);
    const e = new THREE.Euler(camera.rotation.x - 0.1, camera.rotation.y, 0, 'YXZ');
    U.uFlashDir.value.set(0, 0, -1).applyEuler(e);
    U.uFlashPos.value.set(0.12, -0.28, 0).applyEuler(camera.rotation).add(camera.position);
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    Object.assign(P.uTime, { value: U.uTime.value });
    for (const k in fx) if (P[k]) P[k].value = fx[k];
    renderer.render(postScene, postCam);
  }
  // ---- real models (Poly Haven, CC0; src/models, packed by tools/make-models.mjs), drawn with our own lit shader ----
  const MODELS = {};
  const texMat = tex => mat(`
uniform sampler2D uMap; uniform vec3 uTint;
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 a = texture2D(uMap, vUv).rgb * uTint;
  float L = lmAt(vW.xz + n.xz * 0.2).r * 2.0;
  float k = n.y > 0.5 ? 1.0 : (n.y < -0.5 ? 0.25 : mix(0.5, 1.02, clamp(vW.y / uCeil, 0.0, 1.0)));
  gl_FragColor = vec4(finish(lit(a, n, L, k, 0.0)), 1.0);
}`, { uMap: { value: tex }, uTint: { value: v3(1, 1, 1) } }, { side: THREE.DoubleSide });
  // the same, coloured per placement (a car's paint): only on instanced meshes that have their own colours
  const paintMat = tint => mat(`
uniform vec3 uTint;
varying vec3 vICol;
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 a = uTint * vICol;
  float L = lmAt(vW.xz + n.xz * 0.2).r * 2.0;
  float k = n.y > 0.5 ? 1.0 : (n.y < -0.5 ? 0.25 : mix(0.5, 1.02, clamp(vW.y / uCeil, 0.0, 1.0)));
  gl_FragColor = vec4(finish(lit(a, n, L, k, 0.0)), 1.0);
}`, { uTint: { value: v3(...tint) } }, { side: THREE.DoubleSide });
  let white = null;   // the colour map of a model that has none (its material's colour tints it)
  const decalMat = (tex, tint = [1, 1, 1]) => mat(`
uniform sampler2D uMap; uniform vec3 uTint;
void main() {
  vec4 t = texture2D(uMap, vUv); if (t.a < 0.4) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float L = lmAt(vW.xz + n.xz * 0.2).r * 2.0;
  gl_FragColor = vec4(finish(lit(t.rgb * uTint, n, L, abs(n.y) > 0.5 ? 1.0 : 0.8, 0.0)), 1.0);
}`, { uMap: { value: tex }, uTint: { value: v3(...tint) } }, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // writing on a wall in marker: dark red, a little uneven, with drips
  function writingTex(text) {
    const lines = text.split('\n'), w = 1024, h = 160 * lines.length + 60, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), r = rng(text.length * 31 + text.charCodeAt(0));
    x.font = '120px Marker, "Permanent Marker", "Comic Sans MS", cursive'; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((ln, li) => {
      const y = 90 + li * 160;
      x.save(); x.translate(w / 2, y); x.rotate((r() - 0.5) * 0.06);
      x.fillStyle = 'rgba(110,14,8,0.92)'; x.fillText(ln, 0, 0);
      // drips under some letters
      const tw = x.measureText(ln).width;
      for (let k = 0; k < 2 + ln.length / 4; k++) { const dx = (r() - 0.5) * tw * 0.9, len = 14 + r() * 50; x.fillRect(dx, 34, 4 + r() * 3, len); x.beginPath(); x.arc(dx + 3, 34 + len, 4, 0, 7); x.fill(); }
      x.restore();
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return { tex: t, aspect: w / h };
  }
  let chalkM = null;
  function chalkTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = rng(99);
    x.strokeStyle = 'rgba(235,235,225,0.95)'; x.lineCap = 'round';
    const stroke = (pts, wdt) => { for (let k = 0; k < 3; k++) { x.lineWidth = wdt * (0.6 + r() * 0.5); x.beginPath(); pts.forEach(([px, py], i) => { const jx = px + (r() - 0.5) * 4, jy = py + (r() - 0.5) * 4; i ? x.lineTo(jx, jy) : x.moveTo(jx, jy); }); x.stroke(); } };
    stroke([[64, 112], [64, 22]], 9); stroke([[30, 56], [64, 18], [98, 56]], 9);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // a chalk arrow on the floor at (x, z), pointing the way yaw looks
  function chalkMark(x, z, yaw) {
    if (!chalkM) { chalkM = decalMat(chalkTex(), [0.95, 0.95, 0.9]); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), chalkM); m.userData.shared = false;
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, yaw, 0); m.position.set(x, 0.006, z);
    if (world) world.add(m); return m;
  }
  // a car's indicators, flashing while its alarm goes
  // a car alarm's flashing lights (main.js blinks the group): the car's own lamps lit (indicators orange, headlights,
  // tail lights red), or, under a cover, light leaking out round it onto the floor
  let leakTex = null;
  function carLights(c) {
    const g = new THREE.Group(), it = c.model, M = it && !c.covered && MODELS[it.name];
    if (M && M.lamps.length) {
      const P = placeMatrix(it.name, it), mats = {}, size = new THREE.Vector3(), mid = new THREE.Vector3();
      for (const l of M.lamps) {
        const m = mats[l.kind] || (mats[l.kind] = glowMat({ signal: 0xffa024, headlight: 0xfff0d0, taillight: 0xff2a14 }[l.kind], l.kind === 'headlight' ? 2.4 : 3.4));
        m.userData.ownMat = true;
        l.box.getSize(size).addScalar(0.014); l.box.getCenter(mid);
        const q = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), m); q.userData.ownMat = true;
        q.matrixAutoUpdate = false; q.matrix.copy(P).multiply(new THREE.Matrix4().makeTranslation(mid.x, mid.y, mid.z)); g.add(q);
      }
    } else {
      if (!leakTex) {
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const x = cv.getContext('2d');
        for (let i = 0; i < 24; i++) { const k = i / 24; x.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * k})`; x.beginPath(); x.roundRect(4 + k * 18, 4 + k * 18, 56 - k * 36, 120 - k * 36, 18 - k * 10); x.fill(); }
        leakTex = new THREE.CanvasTexture(cv);
      }
      const m = new THREE.MeshBasicMaterial({ map: leakTex, color: 0xffa024, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }); m.userData.ownMat = true;
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 4.8), m); q.userData.ownMat = true;
      q.rotation.x = -Math.PI / 2; if (c.alongX) q.rotation.z = Math.PI / 2; q.position.set(c.x, 0.025, c.z); g.add(q);
    }
    if (world) world.add(g); return g;
  }
  function loadModels() {
    const loader = new THREE.GLTFLoader(), names = Object.keys(typeof MODEL_SIZES === 'object' ? MODEL_SIZES : {});
    if (window.MeshoptDecoder) loader.setMeshoptDecoder(window.MeshoptDecoder);   // (the models are meshopt-compressed)
    if (!white) { white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; }
    return Promise.all(names.map(n => fetch(asset('models/' + n + '.glb')).then(r => r.arrayBuffer()).then(ab => new Promise(res => loader.parse(ab, '', g => res([n, g]), e => { console.warn('model ' + n, e); res([n, null]); }))).catch(() => [n, null])))
      .then(list => {
        for (const [n, g] of list) {
          if (!g) continue;
          const parts = [], root = g.scene; root.updateMatrixWorld(true);
          root.traverse(o => {
            if (!o.isMesh) return;
            const tex = o.material && o.material.map, col = o.material && o.material.color, m = texMat(tex || white);
            if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); }
            else if (col) m.uniforms.uTint.value.set(col.r, col.g, col.b);   // no map: its colour
            const paint = o.material && o.material.name === 'paint';
            parts.push({ geo: o.geometry, mat: m, m4: o.matrixWorld.clone(), paint: paint ? paintMat(col ? [col.r, col.g, col.b] : [1, 1, 1]) : null, kind: o.material ? o.material.name : '' });
          });
          // a car's lamps, in the model's own space: one box per corner for each kind (an alarm lights them, carLights)
          const lamps = [], v = new THREE.Vector3();
          for (const p of parts) {
            if (!/^(signal|headlight|taillight)$/.test(p.kind)) continue;
            const pos = p.geo.attributes.position, q = {};
            for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(p.m4); const k = (v.x < 0 ? 'l' : 'r') + (v.z < 0 ? 'b' : 'f'); (q[k] || (q[k] = new THREE.Box3())).expandByPoint(v); }
            for (const b of Object.values(q)) lamps.push({ kind: p.kind, box: b });
          }
          const sz = MODEL_SIZES[n]; MODELS[n] = { parts, lamps, lo: new THREE.Vector3(...sz.lo), hi: new THREE.Vector3(...sz.hi) };
        }
        return MODELS;
      });
  }
  // the matrix that puts a model somewhere: its footprint centred on (x, z), its base at y (or its back against a wall:
  // anchor 'wall'), turned by rot about y (and tilt about its own x: things knocked over), scaled by s (a number or [x, y, z])
  function placeMatrix(name, it) {
    const M = MODELS[name] || { lo: new THREE.Vector3(...MODEL_SIZES[name].lo), hi: new THREE.Vector3(...MODEL_SIZES[name].hi) };
    const s = Array.isArray(it.s) ? it.s : [it.s || 1, it.s || 1, it.s || 1];
    const ox = -(M.lo.x + M.hi.x) / 2, oy = -M.lo.y, oz = it.anchor === 'wall' ? -M.lo.z : -(M.lo.z + M.hi.z) / 2;
    const m = new THREE.Matrix4().makeTranslation(it.x, it.y || 0, it.z);
    m.multiply(new THREE.Matrix4().makeRotationY(it.rot || 0));
    if (it.tilt) m.multiply(new THREE.Matrix4().makeRotationX(it.tilt));
    if (it.roll) m.multiply(new THREE.Matrix4().makeRotationZ(it.roll));
    m.multiply(new THREE.Matrix4().makeScale(s[0], s[1], s[2]));
    m.multiply(new THREE.Matrix4().makeTranslation(ox, oy, oz));
    return m;
  }
  // many placements of many models into a group: one InstancedMesh per model part
  function placeModels(group, list) {
    const by = {};
    for (const it of list) if (MODELS[it.name]) (by[it.name] = by[it.name] || []).push(it);
    const made = {};
    for (const [name, items] of Object.entries(by)) {
      const M = MODELS[name];
      made[name] = M.parts.map(p => {
        // a car's paint: each placement its own colour (it.paint, [r, g, b])
        const own = p.paint && items.some(it => it.paint), im = new THREE.InstancedMesh(p.geo, own ? p.paint : p.mat, items.length); im.userData.shared = true; im.frustumCulled = false;
        const c = new THREE.Color();
        items.forEach((it, i) => { im.setMatrixAt(i, placeMatrix(name, it).multiply(p.m4)); if (own) im.setColorAt(i, c.setRGB(...(it.paint || [1, 1, 1]))); });
        im.instanceMatrix.needsUpdate = true; if (own) im.instanceColor.needsUpdate = true; group.add(im); return im;
      });
    }
    return made;
  }
  // one placement that can move (the cameras watching you): a group with the model's parts in it
  function modelObject(name) {
    const g = new THREE.Group(), M = MODELS[name]; if (!M) return g;
    for (const p of M.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.userData.shared = true; m.matrixAutoUpdate = false; m.matrix.copy(p.m4); g.add(m); }
    return g;
  }

  return { renderer, scene, camera, U, P, Geo, hexRGB, texMat, decalMat, chalkMark, carLights, get TEX() { return textures(); }, buildFloor, loadModels, placeModels, placeMatrix, modelObject, MODELS, uploadLight, setLampLook, updateParticles, render, resize, dyn, tenantMat, eyeMat, mouthMat, glowMat, propMat, canvas, get world() { return world; }, get lampMesh() { return lampMesh; } };
})();
