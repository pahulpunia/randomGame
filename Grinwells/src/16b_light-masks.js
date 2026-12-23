/* ================= LIGHTS STAY IN THEIR ROOMS ================= */
// Only the three lights nearest the view get shadow maps (15b_shadows.js); without this, every other lamp would also
// light the far side of its walls. Each light gets a mask over the floor plan, 4 samples a tile: 1 where a straight
// line from the light gets there without crossing a wall, 0 elsewhere. The main shader looks it up at a point nudged
// off the surface it lights (into the room that surface faces), bilinear, so the edge through a doorway is soft, and
// scales the light by it. One RGBA texture: four lights to a block, plus an all-lit block. window.__view.masks=false
// turns them off, for comparison.
const LVS=4,LVW=MW*LVS,LVH=MH*LVS,LVONE=LIGHTS.length,LVB=Math.ceil((LIGHTS.length+1)/4),LVC=new Float32Array(32);let LV_ON=true;
// a point near (x, z) that isn't inside a wall (lamps can sit in the wall they hang on)
function openNear(x,z){if(isOpen(Math.floor(z)*MW+Math.floor(x)))return[x,z];
 for(const r of[0.25,0.5,0.75,1])for(let k=0;k<8;k++){const a=k/8*TAU,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(px>=0&&pz>=0&&px<MW&&pz<MH&&isOpen(Math.floor(pz)*MW+Math.floor(px)))return[px,pz];}
 return[x,z];}
const LVTEX=(()=>{const d=new Uint8Array(LVW*LVH*LVB*4),put=(k,x,z)=>{d[((Math.floor(k/4)*LVH+z)*LVW+x)*4+k%4]=255;};
 LIGHTS.forEach((L,k)=>{L.mk=k;const r=L.r+0.6,[ox,oz]=openNear(L.x,L.z);
  const x0=Math.max(0,Math.floor((L.x-r)*LVS)),x1=Math.min(LVW-1,Math.ceil((L.x+r)*LVS)),z0=Math.max(0,Math.floor((L.z-r)*LVS)),z1=Math.min(LVH-1,Math.ceil((L.z+r)*LVS));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const px=(x+0.5)/LVS,pz=(z+0.5)/LVS;
   if(Math.hypot(px-L.x,pz-L.z)>r||!isOpen(Math.floor(pz)*MW+Math.floor(px)))continue;
   if(losW(ox,oz,px,pz))put(k,x,z);}});
 for(let z=0;z<LVH;z++)for(let x=0;x<LVW;x++)put(LVONE,x,z);
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,LVW,LVH*LVB,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindTexture(gl.TEXTURE_2D,null);return t;})();
gl.useProgram(MP.p);gl.uniform1i(MP.u.uLV,7);gl.uniform2f(MP.u.uLVS,1/MW,1/(MH*LVB));
// the mask block and channel of each light packed for the shader this frame (drawScene), and the texture on unit 7
function lvUniforms(nl,LPK){for(let i=0;i<16;i++){const k=i<nl&&LV_ON&&LPK[i].mk!==undefined?LPK[i].mk:LVONE;LVC[i*2]=Math.floor(k/4)*MH;LVC[i*2+1]=k%4;}
 gl.uniform2fv(MP.u['uLC[0]'],LVC);lvBind();}
function lvBind(){gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,LVTEX);gl.activeTexture(gl.TEXTURE0);}
Object.defineProperty(window.__view,'masks',{get(){return LV_ON;},set(v){LV_ON=!!v;}});
