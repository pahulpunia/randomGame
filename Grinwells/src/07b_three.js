/* ================= THREE.JS ================= */
// three.js (libs/three at the repo root, r187, built into index.html as the global THREE) draws into the same frames
// as the game's own renderer. It shares the WebGL context and the scene framebuffer, so its objects sort by depth
// against the building, and every frame it is handed the game's camera, fog and lights: the same up to 16 room lights
// the game's shader uses (see drawScene), the flashlight as a spotlight, and the ambient. A few of its shader chunks
// are patched so its lights fall off like the game's, light the sides facing away a little like the game's, and
// leave the bloom mask (the scene buffer's alpha) alone.
//
// So anything added to T3.scene shows up in the building, lit like everything around it, dark in a power cut:
//   const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshLambertMaterial({ color: 0xff3322 }));
//   box.position.set(16, 0.15, 13); T3.scene.add(box);                  // a red box in the dining room
//   T3.loadGLB(url, { x: 25, z: 19, ry: 1.2, s: 0.65 });                 // a glTF model (s: game units per metre)
// Game units are about two thirds of a metre-scale world: a 1.6 high ceiling, eyes at 1.0. x and z are the map's
// tile coordinates (the office is around x 16, z 21).
//
// The game's own engine still draws the building, the mascots and the effects; the photo-scanned props
// (11g_real-props.js) are drawn by three.js. Needs WebGL2: on a browser without it T3.on stays false and the game's
// own renderer draws everything, as before.
const T3={on:false,r:null,scene:null,cam:null,rt:null,pts:[],spot:null,amb:null,
 add(o){if(T3.on)T3.scene.add(o);return o;},
 // a glTF/GLB model (a URL, or a data: URL), placed on the floor at x, z; resolves to its THREE.Group
 loadGLB(url,o={}){return new Promise((res,rej)=>{if(!T3.on){rej(new Error('three.js is off (no WebGL2)'));return;}
  new THREE.GLTFLoader().load(url,g=>{const m=g.scene;m.position.set(o.x||0,o.y||0,o.z||0);m.rotation.y=o.ry||0;m.scale.setScalar(o.s===undefined?RP_SCALE:o.s);
   // the game works in display colours, so the model's textures are used as they are, without sRGB decoding
   m.traverse(c=>{if(!c.isMesh)return;for(const mt of[].concat(c.material))for(const k of['map','emissiveMap'])if(mt[k]){mt[k].colorSpace=THREE.NoColorSpace;mt[k].needsUpdate=true;}});
   T3.scene.add(m);res(m);},undefined,rej);});}};
function t3Chunks(){const C=THREE.ShaderChunk,rep=(k,a,b)=>{if(!C[k].includes(a))throw new Error('three.js shader chunk '+k+' has changed');C[k]=C[k].replace(a,b);};
 // a light with decay < 0 falls off like the game's: (1 - distance/range)^2
 rep('lights_pars_begin','const in float decayExponent ) {\n','const in float decayExponent ) {\n\tif ( decayExponent < 0.0 ) { float a = saturate( 1.0 - lightDistance / max( cutoffDistance, 1e-4 ) ); return a * a; }\n');
 // wrapped diffuse: a quarter of each light reaches the sides facing away, as in the game's shader
 for(const k of['lights_lambert_pars_fragment','lights_phong_pars_fragment'])rep(k,'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );','reflectedLight.directDiffuse += ( dotNL * 0.75 + 0.25 ) * directLight.color * BRDF_Lambert( material.diffuseColor );');
 // the scene buffer's alpha is the game's bloom mask: solid objects get the building's low value
 rep('opaque_fragment','gl_FragColor = vec4( outgoingLight, diffuseColor.a );','#ifdef OPAQUE\ngl_FragColor = vec4( outgoingLight, 0.15 );\n#else\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );\n#endif');}
if(GL2&&typeof THREE!=='undefined'){try{
 THREE.ColorManagement.enabled=false;t3Chunks();
 const r=new THREE.WebGLRenderer({canvas:glc,context:gl});r.autoClear=false;r.outputColorSpace=THREE.LinearSRGBColorSpace;r.toneMapping=THREE.NoToneMapping;
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera();cam.matrixAutoUpdate=false;cam.matrixWorldAutoUpdate=false;
 scene.fog=new THREE.FogExp2(new THREE.Color(0.004,0.004,0.006),0.05);
 // the lights' colours carry the game's strengths; intensity pi cancels three.js's 1/pi in the diffuse
 const amb=new THREE.AmbientLight(0x000000,Math.PI),pts=[],spot=new THREE.SpotLight(0x000000,Math.PI,1,0.5,0,-1);scene.add(amb,spot,spot.target);
 for(let i=0;i<16;i++){const p=new THREE.PointLight(0x000000,Math.PI,1,-1);scene.add(p);pts.push(p);}
 Object.assign(T3,{on:true,r,scene,cam,pts,spot,amb});r.resetState();window.T3=T3;
}catch(e){console.warn('three.js is off:',e);T3.on=false;}}
// Called from drawScene once the game has drawn its own scene, with the lights it packed (LPOS, LCOL, LRNG, nl).
function t3Draw(o,nl){if(!T3.on||!T3.scene.children.length)return;const c=T3.cam,s=o.spot,r=T3.r;
 c.projectionMatrix.fromArray(PJ);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.matrixWorldInverse.fromArray(VW);c.matrixWorld.copy(c.matrixWorldInverse).invert();
 T3.scene.fog.density=o.fog||1e-4;T3.amb.color.setRGB(o.amb[0],o.amb[1],o.amb[2]);
 // only what the camera can see (16a_view-culling.js)
 for(const m of T3.scene.children){if(!m.isMesh)continue;const g=m.geometry;if(g&&!g.boundingSphere)g.computeBoundingSphere();
  m.visible=visAt(m.position.x,m.position.z,(g&&g.boundingSphere?g.boundingSphere.radius*m.scale.x:1)+0.3);}
 for(let i=0;i<16;i++){const p=T3.pts[i];if(i<nl){p.position.set(LPOS[i*3],LPOS[i*3+1],LPOS[i*3+2]);p.color.setRGB(LCOL[i*3],LCOL[i*3+1],LCOL[i*3+2]);p.distance=LRNG[i];}else{p.color.setRGB(0,0,0);p.distance=1e-3;}}
 const sp=T3.spot;if(s){const ao=Math.acos(clamp(s.co,-1,1)),ai=Math.acos(clamp(s.ci,-1,1));sp.position.set(s.x,s.y,s.z);sp.target.position.set(s.x+s.dx,s.y+s.dy,s.z+s.dz);
  sp.color.setRGB(s.col[0],s.col[1],s.col[2]);sp.distance=s.rng;sp.angle=ao;sp.penumbra=clamp(1-ai/ao,0,1);}else sp.color.setRGB(0,0,0);
 // a three.js render target standing in for the game's scene framebuffer (never resized or disposed: that would
 // delete the game's framebuffer; a new one is made when the size changes)
 // depthBuffer:false: otherwise three.js attaches a depth buffer of its own to the game's framebuffer the first time
 // (replacing the game's depth texture, and breaking the multisampled one: a single-sample depth on a 4x framebuffer)
 if(!T3.rt||T3.rt.width!==RW||T3.rt.height!==RH){if(T3.rt)r.properties.remove(T3.rt);T3.rt=new THREE.WebGLRenderTarget(RW,RH,{depthBuffer:false});}
 r.properties.get(T3.rt).__webglFramebuffer=FBO.draw;
 r.resetState();r.setRenderTarget(T3.rt);r.render(T3.scene,c);r.resetState();
 // and back to the game's state
 gl.bindFramebuffer(gl.FRAMEBUFFER,FBO.draw);gl.viewport(0,0,RW,RH);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);
 gl.useProgram(MP.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ATEX);bindVBO(DVBO);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);shadowBind();lvBind();}
