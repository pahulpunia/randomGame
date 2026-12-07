/* ================= VENTS (NOODLES) ================= */
// Ceiling vents joined by ducts above the rooms. Noodles crawls from vent to vent (see NOODLES). The office vent has
// a handle hanging from its grate: hold it to keep the grate shut while he pushes. The grates are props; the office
// grate is hinged so it can rattle and give way, and two eyes can glint in whichever vent he is sitting in.
const VENTS=[{x:3.6,y:2.4,n:'BACKSTAGE'},{x:3.0,y:9.0,n:'PRIZE ARCADE'},{x:7.2,y:19.6,n:'GENERATOR'},{x:11.5,y:18.8,n:'WEST HALL'},
 {x:23.0,y:2.0,n:'RESTROOMS'},{x:28.0,y:9.0,n:'KITCHEN'},{x:27.0,y:20.0,n:'STORAGE'},{x:19.5,y:18.8,n:'EAST HALL'},
 {x:14.5,y:15.5,n:'SUPPLY CLOSET'},{x:17.25,y:22.25,n:'OFFICE'}];
const VOFF=9,VLINK=[[0,1],[1,2],[2,3],[3,9],[3,8],[4,5],[5,6],[6,7],[7,9],[7,8],[8,9]];
const VADJ=VENTS.map(()=>[]);for(const[a,b]of VLINK){VADJ[a].push(b);VADJ[b].push(a);}
for(const v of VENTS)v.h=CH[Math.floor(v.y)*MW+Math.floor(v.x)];
// the office vent's handle hangs at about head height; hold it from underneath
const VENT={panel:null,handle:null,glint:null,hx:17.25,hy:22.4,hold:false};
// fewest duct hops from vent `from` to every vent, and the way back
function ventBFS(from){const dist=VENTS.map(()=>99),prev=VENTS.map(()=>-1),q=[from];dist[from]=0;
 while(q.length){const i=q.shift();for(const j of VADJ[i])if(dist[j]===99){dist[j]=dist[i]+1;prev[j]=i;q.push(j);}}return{dist,prev};}
function ventRoute(from,to){if(from===to)return[];const{prev}=ventBFS(from),r=[];let c=to;while(c!==from&&c>=0){r.push(c);c=prev[c];}return c===from?r.reverse():[];}
function buildVents(){
 const grate=(g,w)=>{const FR=[.12,.12,.13],SL=[.32,.32,.33],BK=[.012,.012,.014];
  g.tex('white').box(0,-0.003,0,w,0.006,w,BK);g.tex('metalp');
  for(const s of[-1,1]){g.box(0,-0.011,s*(w/2-0.015),w,0.014,0.03,FR);g.box(s*(w/2-0.015),-0.011,0,0.03,0.014,w,FR);}
  for(let i=-2;i<=2;i++)g.box(i*w*0.17,-0.012,0,0.022,0.01,w-0.05,SL);};
 for(let i=0;i<VENTS.length;i++){const v=VENTS[i];if(i===VOFF)continue;PROPN.push(nd(D(g=>grate(g,0.44)),[v.x,v.h,v.y]));}
 // office: a frame, then the grate on a hinge along its north edge (it swings down when forced), with the handle on a short chain
 const o=VENTS[VOFF];PROPN.push(nd(D(g=>{g.tex('metalp');for(const s of[-1,1]){g.box(0,-0.006,s*0.255,0.54,0.012,0.03,[.1,.1,.11]);g.box(s*0.255,-0.006,0,0.03,0.012,0.54,[.1,.1,.11]);}g.tex('white').box(0,-0.002,0,0.5,0.004,0.5,[.006,.006,.008]);}),[o.x,o.h,o.y]));
 VENT.panel=nd(D(g=>{g.push().t(0,0,0.22);grate(g,0.44);g.pop();}),[o.x,o.h-0.004,o.y-0.22]);
 VENT.handle=nd(D(g=>{g.tex('metalp');for(let k=0;k<6;k++)g.box(0,-0.03-k*0.06,0,0.012,0.05,k%2?0.012:0.022,[.4,.4,.41]);
  g.push().t(0,-0.4,0).rz(Math.PI/2).cyl(0,-0.07,0,0.016,0.016,0.14,6,[.55,.12,.08]).pop();g.box(0,-0.385,0,0.03,0.03,0.03,[.3,.3,.3]);}),[0,-0.012,0.37]);
 VENT.panel.kids.push(VENT.handle);PROPN.push(VENT.panel);
 // the eyes in the vent: two dots that glow through the slats (see updateVents)
 VENT.glint=nd(D(g=>{g.tex('white').sph(-0.04,0,0,0.014,0.01,0.014,6,4,[.9,1,.35],1).sph(0.04,0,0,0.014,0.01,0.014,6,4,[.9,1,.35],1);}),[0,-9,0]);
 VENT.glint.tint=[1,1,1,0];PROPN.push(VENT.glint);}
buildVents();
// called from updateProps: the grate rattles while Noodles pushes, the handle dips while someone holds it, eyes glint
function updateVents(dt){const a=NOO,o=VENTS[VOFF],held=VENT.hold;
 let open=0;if(a&&a.state==='push'&&!PO){open=held?(Math.random()<0.4?0.012:0):Math.min(0.32,(a.push||0)*0.28)+(Math.random()<0.35?0.05*Math.random():0);}
 if(a&&a.state==='drop')open=1.2;
 VENT.panel.r[0]+=(open-VENT.panel.r[0])*Math.min(1,dt*30);VENT.handle.p[1]=held?-0.055:-0.012;
 const g=VENT.glint,on=a&&(a.state==='wait'||a.state==='push')&&a.g>=0&&!PO&&gameT>2;
 if(on){const v=VENTS[a.g];g.p[0]=v.x+Math.cos(a.face)*0.05;g.p[1]=v.h-0.016;g.p[2]=v.y+Math.sin(a.face)*0.05;g.r[1]=Math.atan2(Math.cos(a.face),Math.sin(a.face));
  // he blinks now and then
  g.tint[3]=(NOW*0.7+a.g*0.37)%3.1<0.12?0:(a.state==='push'?1.6:0.9);}
 else{g.tint[3]=0;g.p[1]=-9;}}
