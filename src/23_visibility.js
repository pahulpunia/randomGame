/* ================= VISIBILITY ================= */
function checkSeen(a,cam){const vy=a.vy,hy=vy+a.headY,my=vy+a.headY*0.55;
 if(!(onScreen(a.x,hy,a.y)||onScreen(a.x,my,a.y)||onScreen(a.x,vy+0.15,a.y)))return false;
 const d=Math.hypot(a.x-VIEW.x,a.y-VIEW.z);if(!los(VIEW.x,VIEW.z,a.x,a.y))return false;
 if(cam)return d<11.5;
 sampleL(a.x,a.y);if((SR+SG+SB)/3>0.075)return true;if(d<2.3)return true;
 if(P.flash&&!PO){const dx=a.x-VIEW.x,dy=my-VIEW.y,dz=a.y-VIEW.z,dl=Math.hypot(dx,dy,dz);if((dx*VIEW.fx+dy*VIEW.fy+dz*VIEW.fz)/dl>Math.cos(0.4)&&dl<9.5)return true;}
 return false;}
// Flashlight flicker is cosmetic: what counts is whether the light is switched on.
function faceLit(a,maxD,cone){if(!P.flash||PO||a.hidden||P.dead||P.role==='m')return false;const f=xform(a.mdl.head.wm,FACEPT[a.id]),dx=f[0]-VIEW.x,dy=f[1]-VIEW.y,dz=f[2]-VIEW.z,dl=Math.hypot(dx,dy,dz);if(dl>maxD)return false;
 if((dx*VIEW.fx+dy*VIEW.fy+dz*VIEW.fz)/dl<Math.cos(cone))return false;return los(VIEW.x,VIEW.z,a.x,a.y);}
const grinLit=a=>faceLit(a,7,0.38),ophLit=a=>faceLit(a,5.5,0.36);
