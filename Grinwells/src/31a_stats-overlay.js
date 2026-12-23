/* ================= STATS OVERLAY (F3) ================= */
// F3 (or ?stats in the address) shows frame rate, resolution and what the renderer did last frame: draw calls,
// vertices, lights in the shader, shadow-casting lights, and what the view culling kept (16a_view-culling.js).
// Playtesters can read numbers off it ("38 fps in the dining room, 140 draws"). Counting only runs while it's shown.
const STATS={on:false,el:null,frames:0,t0:0,fps:0,ms:0,draws:0,verts:0,cd:0,cv:0,orig:null};
function statsToggle(on){STATS.on=on===undefined?!STATS.on:on;
 if(STATS.on&&!STATS.el){const e=document.createElement('div');e.id='stats';
  e.style.cssText='position:fixed;left:6px;top:6px;z-index:50;font:12px/1.35 ui-monospace,Consolas,monospace;color:#d8f5c8;background:rgba(0,0,0,.62);padding:6px 8px;border-radius:6px;white-space:pre;pointer-events:none';
  document.body.appendChild(e);STATS.el=e;}
 if(STATS.el)STATS.el.style.display=STATS.on?'block':'none';
 // count draw calls by wrapping the context's draw functions (three.js goes through them too)
 if(STATS.on&&!STATS.orig){const o=STATS.orig={a:gl.drawArrays,e:gl.drawElements};
  gl.drawArrays=function(m,f,c){STATS.cd++;STATS.cv+=c;return o.a.call(gl,m,f,c);};
  gl.drawElements=function(m,c,t,f){STATS.cd++;STATS.cv+=c;return o.e.call(gl,m,c,t,f);};}
 else if(!STATS.on&&STATS.orig){gl.drawArrays=STATS.orig.a;gl.drawElements=STATS.orig.e;STATS.orig=null;}
 if(STATS.on){STATS.t0=0;STATS.frames=0;requestAnimationFrame(statsFrame);}}
function statsFrame(now){if(!STATS.on)return;requestAnimationFrame(statsFrame);
 STATS.frames++;STATS.draws=STATS.cd;STATS.verts=STATS.cv;STATS.cd=STATS.cv=0;if(!STATS.t0){STATS.t0=now;STATS.frames=0;return;}
 if(now-STATS.t0<500)return;STATS.fps=STATS.frames*1000/(now-STATS.t0);STATS.ms=(now-STATS.t0)/STATS.frames;STATS.t0=now;STATS.frames=0;
 const sh=SHD.lv?SHD.lights.filter(Boolean).length+(SHD.spot?' + torch':''):'off';
 STATS.el.textContent=`${STATS.fps.toFixed(0)} fps (${STATS.ms.toFixed(1)} ms)   ${GFXC.name} ${Math.round(RES_K*100)}%  ${RW}x${RH}\n`+
  `draws ${STATS.draws}   vertices ${(STATS.verts/1000).toFixed(0)}k\n`+
  `lights ${LSTAT.n}/${LIGHTS.length}   shadow lights ${sh}\n`+
  `in view: ${VSTAT.rooms} rooms, ${VSTAT.props} props, ${VSTAT.mascots} mascots${VIS_ON?'':'  (culling off)'}`;}
addEventListener('keydown',e=>{if(e.code==='F3'){e.preventDefault();statsToggle();}});
try{if(new URLSearchParams(location.search).has('stats'))statsToggle(true);}catch(e){}
