/* ================= MATH ================= */
const M4={I(){const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;},T:new Float32Array(16),
 mul(o,a,b){const t=M4.T;for(let c=0;c<4;c++){const b0=b[c*4],b1=b[c*4+1],b2=b[c*4+2],b3=b[c*4+3];for(let r=0;r<4;r++)t[c*4+r]=a[r]*b0+a[4+r]*b1+a[8+r]*b2+a[12+r]*b3;}o.set(t);return o;},
 trs(o,x,y,z,ry,rx,rz,s){const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx),cz=Math.cos(rz),sz=Math.sin(rz);
  const a00=cy,a01=sy*sx,a02=sy*cx,a11=cx,a12=-sx,a20=-sy,a21=cy*sx,a22=cy*cx;
  const r00=a00*cz+a01*sz,r01=-a00*sz+a01*cz,r10=a11*sz,r11=a11*cz,r20=a20*cz+a21*sz,r21=-a20*sz+a21*cz;
  o[0]=r00*s;o[1]=r10*s;o[2]=r20*s;o[3]=0;o[4]=r01*s;o[5]=r11*s;o[6]=r21*s;o[7]=0;o[8]=a02*s;o[9]=a12*s;o[10]=a22*s;o[11]=0;o[12]=x;o[13]=y;o[14]=z;o[15]=1;return o;},
 persp(o,fy,asp,n,f){const t=1/Math.tan(fy/2);o.fill(0);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;},
 view(o,ex,ey,ez,yaw,pitch){const cp=Math.cos(pitch),fx=cp*Math.cos(yaw),fy=Math.sin(pitch),fz=cp*Math.sin(yaw);let rx=-fz,rz=fx;const rl=Math.hypot(rx,rz)||1;rx/=rl;rz/=rl;
  const ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;
  o[0]=rx;o[4]=0;o[8]=rz;o[12]=-(rx*ex+rz*ez);o[1]=ux;o[5]=uy;o[9]=uz;o[13]=-(ux*ex+uy*ey+uz*ez);o[2]=-fx;o[6]=-fy;o[10]=-fz;o[14]=fx*ex+fy*ey+fz*ez;o[3]=0;o[7]=0;o[11]=0;o[15]=1;return o;}};
