/* ================= REAL PROPS ================= */
// Photo-scanned CC0 props (Poly Haven models, each baked to one small texture by tools/make-props.js) placed among
// the hand-built ones. Each kind is decoded once at load, like the mascots (a gzip mesh and a JPEG); RPROPS lists
// where they stand. They are static nodes in PROPN, drawn with the other props, and get collision boxes.
const RP_SCALE=0.65;// real metres to game units: the building is built at about two thirds of life size
// {id, x, z, ry: yaw (0 = the model's front faces +z), s: extra scale, y: lift off the floor, blk: also block the
//  mascots' path grid, coll: false for no collision box}
const RPROPS=[];
const RPK={};
function realProps(){const pack=PROPPACK();
 for(const p of RPROPS){const pk=pack[p.id];if(!pk)continue;const m=pk.m,s=(p.s||1)*RP_SCALE,ry=p.ry||0,c=Math.abs(Math.cos(ry)),sn=Math.abs(Math.sin(ry));
  const hx=Math.max(-m.lo[0],m.hi[0])*s,hz=Math.max(-m.lo[2],m.hi[2])*s,ex=c*hx+sn*hz,ez=sn*hx+c*hz;
  if(p.coll!==false)addBox(p.x-ex,p.z-ez,p.x+ex,p.z+ez,!!p.blk);
  const fy=FH[clamp(Math.floor(p.z),0,MH-1)*MW+clamp(Math.floor(p.x),0,MW-1)]+(p.y||0);
  const n=nd(null,[p.x,fy,p.z],[0,ry,0],s);n.rp=rpKind(p.id,pk);PROPN.push(n);}}
function rpKind(id,pk){if(RPK[id])return RPK[id];const k=RPK[id]={id,m:pk.m,ready:false};
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([70,66,60,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,ATEX);k.tex=t;
 const img=new Image();img.onload=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
  const pot=v=>(v&(v-1))===0;if(pot(img.width)&&pot(img.height)){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}gl.bindTexture(gl.TEXTURE_2D,ATEX);};
 img.src='data:image/jpeg;base64,'+pk.jpg;
 if(typeof DecompressionStream==='undefined')return k;
 new Response(new Blob([b64bytes(pk.prp)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(buf=>rpBuffers(k,buf)).catch(e=>console.error('prop '+id,e));
 return k;}
function rpBuffers(k,buf){const m=k.m,nv=m.nv,ni=m.ni;let o=0;
 const pos=new Uint16Array(buf,o,nv*3);o+=nv*6;const uv=new Uint16Array(buf,o,nv*2);o+=nv*4;const idx=new Uint16Array(buf,o,ni);o+=ni*2;const nrm=new Int8Array(buf,o,nv*3);
 const D=new Float32Array(nv*6),S=new Float32Array(nv*6),sp=-(m.sp||0);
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
