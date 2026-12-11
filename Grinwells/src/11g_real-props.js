/* ================= REAL PROPS ================= */
// Photo-scanned CC0 props (Poly Haven models, each baked to one small texture by tools/make-props.js) placed among
// the hand-built ones. Each kind is decoded once at load, like the mascots (a gzip mesh and a JPEG); RPROPS lists
// where they stand. three.js draws them, one mesh each (07b_three.js), or the game's own renderer when there's no
// WebGL2; either way they get collision boxes.
const RP_SCALE=0.65;// real metres to game units: the building is built at about two thirds of life size
// {id, x, z, ry: yaw (0 = the model's front faces +z), s: extra scale, y: lift off the floor, blk: also block the
//  mascots' path grid, coll: false for no collision box}
const RPROPS=[
 // storage: steel shelving, a green metal cart with an old TV, a hand truck, drums, crates
 {id:'steel_frame_shelves_01',x:24.4,z:16.2,s:0.1},{id:'cardboard_box_01',x:24.25,z:16.2,y:0.07,ry:0.1,coll:false},{id:'plastic_container',x:24.42,z:16.2,y:0.405,s:0.7,coll:false},{id:'Television_01',x:24.42,z:16.19,y:0.735,coll:false},
 {id:'industrial_storage_cart',x:27.1,z:16.4},{id:'cardboard_box_01',x:28.05,z:16.3,ry:0.2},
 {id:'hand_truck',x:29.7,z:18.4,ry:-1.5708},{id:'Barrel_01',x:29.75,z:19.55,ry:0.4},{id:'Barrel_01',x:29.72,z:20.05,ry:2.1},
 {id:'wooden_crate_02',x:22.32,z:20.7},{id:'plastic_crate_01',x:22.3,z:16.32},{id:'plastic_crate_01',x:22.3,z:16.32,y:0.17,ry:0.1,coll:false},
 {id:'metal_tool_chest',x:27.4,z:22.78,ry:Math.PI},
 // generator room
 {id:'propane_tank',x:7.25,z:16.3},{id:'power_box_01',x:6.5,z:16.18,y:0.55,coll:false},{id:'metal_toolbox',x:5.2,z:22.55,y:0.505,ry:0.15,coll:false},{id:'Barrel_01',x:9.15,z:22.55,ry:1.0},
 // kitchen
 {id:'pot_enamel_01',x:27.0,z:6.3,y:0.93,coll:false},{id:'long_life_food',x:29.0,z:6.32,y:0.9,coll:false},{id:'russian_food_cans_01',x:29.7,z:6.3,y:0.9,coll:false},{id:'CheeseBox_01',x:28.3,z:6.35,y:0.9,coll:false},
 {id:'trashbag',x:26.32,z:10.55,ry:0.5},{id:'trashbag',x:26.38,z:11.05,ry:2.0,s:0.9},{id:'korean_fire_extinguisher_01',x:28.18,z:12.8},{id:'WetFloorSign_01',x:29.2,z:10.8,ry:0.7},
 // arcade: the register on the prize counter, a display shelf of prizes
 {id:'CashRegister_01',x:4.55,z:6.3,y:0.92,coll:false},{id:'wooden_display_shelves_01',x:3.2,z:12.86,ry:-Math.PI/2},{id:'football',x:3.2,z:12.86,y:0.255,s:0.55,coll:false},{id:'rubber_duck_toy',x:2.97,z:12.86,y:0.51,coll:false},
 {id:'rubber_duck_toy',x:3.43,z:12.86,y:0.03,s:0.8,ry:0.5,coll:false},{id:'baseball_01',x:3.43,z:12.86,y:0.755,s:1.4,coll:false},{id:'Ukulele_01',x:3.72,z:12.93,coll:false},
 // halls: fire alarm pull stations
 {id:'fire_alarm',x:12.985,z:18.6,y:0.95,ry:-Math.PI/2,coll:false},{id:'fire_alarm',x:19.015,z:18.6,y:0.95,ry:Math.PI/2,coll:false},
 // backstage: crates by the stage door
 {id:'plastic_crate_01',x:8.5,z:1.25},{id:'plastic_crate_01',x:8.5,z:1.25,y:0.17,ry:-0.1,coll:false},{id:'cardboard_box_01',x:8.45,z:1.25,y:0.34,s:0.8,coll:false},
];
const RPK={};let RP_VER=0;// RP_VER: bumped as each kind finishes loading (the shadow caches redraw)
function realProps(){const pack=PROPPACK();
 for(const p of RPROPS){const pk=pack[p.id];if(!pk)continue;const m=pk.m,s=(p.s||1)*RP_SCALE,ry=p.ry||0,c=Math.abs(Math.cos(ry)),sn=Math.abs(Math.sin(ry));
  const hx=Math.max(-m.lo[0],m.hi[0])*s,hz=Math.max(-m.lo[2],m.hi[2])*s,ex=c*hx+sn*hz,ez=sn*hx+c*hz;
  if(p.coll!==false)addBox(p.x-ex,p.z-ez,p.x+ex,p.z+ez,!!p.blk);
  const fy=FH[clamp(Math.floor(p.z),0,MH-1)*MW+clamp(Math.floor(p.x),0,MW-1)]+(p.y||0);
  const k=rpKind(p.id,pk);
  if(T3.on){k.inst.push([p.x,fy,p.z,ry,s]);if(k.ready)rpMeshes(k);continue;}// three.js draws them (07b_three.js)
  const n=nd(null,[p.x,fy,p.z],[0,ry,0],s);n.rp=k;PROPN.push(n);}}
// three.js: one mesh per placement, sharing the kind's geometry and material, added once the mesh has decoded
function rpMeshes(k){for(const[x,y,z,ry,s]of k.inst){const m=new THREE.Mesh(k.geo,k.mat);m.position.set(x,y,z);m.rotation.y=ry;m.scale.setScalar(s);m.matrixAutoUpdate=false;m.updateMatrix();T3.scene.add(m);k.mats.push(new Float32Array(m.matrix.elements));RP_VER++;}k.inst.length=0;}
function rpKind(id,pk){if(RPK[id])return RPK[id];const k=RPK[id]={id,m:pk.m,ready:false,inst:[],mats:[]};
 if(T3.on){const img=new Image(),t=new THREE.Texture(img);t.flipY=false;img.onload=()=>{t.needsUpdate=true;};img.src='data:image/jpeg;base64,'+pk.jpg;
  k.mat=new THREE.MeshLambertMaterial({map:t});}
 else{
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([70,66,60,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,ATEX);k.tex=t;
 const img=new Image();img.onload=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
  const pot=v=>(v&(v-1))===0;if(pot(img.width)&&pot(img.height)){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}gl.bindTexture(gl.TEXTURE_2D,ATEX);};
 img.src='data:image/jpeg;base64,'+pk.jpg;}
 if(typeof DecompressionStream==='undefined')return k;
 new Response(new Blob([b64bytes(pk.prp)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(buf=>rpBuffers(k,buf)).catch(e=>console.error('prop '+id,e));
 return k;}
function rpBuffers(k,buf){const m=k.m,nv=m.nv,ni=m.ni;let o=0;
 const pos=new Uint16Array(buf,o,nv*3);o+=nv*6;const uv=new Uint16Array(buf,o,nv*2);o+=nv*4;const idx=new Uint16Array(buf,o,ni);o+=ni*2;const nrm=new Int8Array(buf,o,nv*3);
 const D=new Float32Array(nv*6),S=new Float32Array(nv*6),sp=-(m.sp||0);
 if(T3.on){const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2);
  for(let i=0;i<nv;i++){for(let c=0;c<3;c++)P[i*3+c]=m.lo[c]+pos[i*3+c]/65535*(m.hi[c]-m.lo[c]);const nx=nrm[i*3],ny=nrm[i*3+1],nz=nrm[i*3+2],l=Math.hypot(nx,ny,nz)||1;N[i*3]=nx/l;N[i*3+1]=ny/l;N[i*3+2]=nz/l;U[i*2]=uv[i*2]/65535;U[i*2+1]=uv[i*2+1]/65535;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setIndex(new THREE.BufferAttribute(idx.slice(),1));g.computeBoundingSphere();
  // the same mesh as plain GL buffers too, for drawing into the shadow maps (15b_shadows.js)
  k.shV=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,k.shV);gl.bufferData(gl.ARRAY_BUFFER,P,gl.STATIC_DRAW);k.shI=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,k.shI);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.slice(),gl.STATIC_DRAW);
  if(typeof DIBO!=='undefined')gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);
  k.geo=g;k.ready=true;rpMeshes(k);return;}
 for(let i=0;i<nv;i++){for(let c=0;c<3;c++)D[i*6+c]=m.lo[c]+pos[i*3+c]/65535*(m.hi[c]-m.lo[c]);
  const nx=nrm[i*3],ny=nrm[i*3+1],nz=nrm[i*3+2],l=Math.hypot(nx,ny,nz)||1;D[i*6+3]=nx/l;D[i*6+4]=ny/l;D[i*6+5]=nz/l;
  S[i*6]=uv[i*2]/65535;S[i*6+1]=uv[i*2+1]/65535;S[i*6+2]=S[i*6+3]=S[i*6+4]=1;S[i*6+5]=sp;}
 k.vbD=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,k.vbD);gl.bufferData(gl.ARRAY_BUFFER,D,gl.STATIC_DRAW);
 k.vbS=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,k.vbS);gl.bufferData(gl.ARRAY_BUFFER,S,gl.STATIC_DRAW);
 k.ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,k.ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.slice(),gl.STATIC_DRAW);
 if(typeof DIBO!=='undefined')gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);k.ni=ni;k.ready=true;}
// drawn from drawTree, which has already placed the node (its own buffers and texture, then the props' state back)
function drawRP(n){const k=n.rp;if(!k.ready)return;const u=MP.u;
 gl.uniformMatrix4fv(u.uM,false,n.wm);gl.uniform4fv(u.uTint,n.tint||DEFT);
 gl.bindBuffer(gl.ARRAY_BUFFER,k.vbD);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
 gl.bindBuffer(gl.ARRAY_BUFFER,k.vbS);gl.vertexAttribPointer(2,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(3,3,gl.FLOAT,false,24,8);gl.vertexAttribPointer(4,1,gl.FLOAT,false,24,20);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,k.ibo);gl.bindTexture(gl.TEXTURE_2D,k.tex);gl.drawElements(gl.TRIANGLES,k.ni,gl.UNSIGNED_SHORT,0);
 gl.bindTexture(gl.TEXTURE_2D,ATEX);bindVBO(DVBO);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,DIBO);}
