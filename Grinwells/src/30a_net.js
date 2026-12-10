/* ================= MULTIPLAYER ================= */
// Co-op (2 to 4 guards) and versus (one player runs the mascots, switching between all three).
// The host's game is the real one: it runs the mascots, the doors, the power and the clock, and sends everyone a
// snapshot about 15 times a second. Each player moves their own guard and tells the host where they are and what
// they can see. Room codes: players find each other through free public WebTorrent trackers, which only pass the
// WebRTC handshake along. After that the game talks directly between the players' browsers.
const NET={on:false,host:false,live:false,started:false,mode:'coop',code:'',ws:null,peers:[],slot:-1,players:[],mascot:-1,night:1,
 G:[],tg:null,fwd:false,ctl:'gus',snap:null,snapNew:false,sendT:0,view:'home',status:'',err:'',ended:null,abCD:0,ab2CD:0,ctlCD:0,joinTO:0,bg:null};
const NET_V=3,NET_MAX=4,NET_ICE=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}];
const NET_SPAWN=[[16,21.4],[15.1,21.7],[16.9,21.7],[16,20.75]];
const NET_AV=[],RSP=new Float32Array(9),RSD=new Float32Array(9),RSC=new Float32Array(9),RS0=new Float32Array(9);
const MASC_NAME={gus:'GUS',oph:'OPHELIA',grin:'MR. GRIN',noo:'NOODLES'},MASC_EYE={gus:1.2,oph:1.26,grin:1.28,noo:0},MASC_IDS=['gus','oph','grin','noo'];
// the mascots awake on the chosen night (versus uses the same roster as the night)
const netRoster=()=>MASC_IDS.filter(id=>NC[id]&&NC[id].start<1e8);
const NET_BLOCKED="This page isn't allowed to open network connections. Multiplayer works from the GitHub Pages copy or the downloaded index.html.";
const NSWAP=['x','y','a','pitch','fy','flash','cams','cam','noise','crank','crankHold','rigHold','ventHold','windHold','mv','dead'];
const netClean=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,10);
const netName=()=>netClean(store.name);
const netR=v=>Math.round(v*1000)/1000;
function netCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ';let s='';for(let i=0;i<4;i++)s+=A[Math.floor(Math.random()*A.length)];return s;}
const netMe=()=>NET.G.find(g=>g.slot===NET.slot);
const netGuards=()=>NET.G.filter(g=>!g.dead&&g.role==='g');
const netCtlOn=a=>NET.live&&NET.mode==='vs'&&NET.mascot>=0&&NET.ctl===a.id;

// ---- signalling over public WebTorrent trackers, then WebRTC ----
// A room is a "swarm" named after its code. A joining player posts a WebRTC offer to the swarm; the tracker passes
// it to someone in the swarm, the host answers through the tracker, and from then on the two browsers talk directly.
// Both trackers are used at once, so the game still connects if one of them is down.
function netTrackers(){try{const q=new URLSearchParams(location.search).get('signal');if(q)return[q];}catch(e){}return window.__signal?[window.__signal]:['wss://tracker.openwebtorrent.com','wss://tracker.webtorrent.dev'];}
const netHash=code=>('grinwells/'+code+'/v1').padEnd(20,'.').slice(0,20);
function netRid(){const A='abcdefghijklmnopqrstuvwxyz0123456789';let s='';for(let i=0;i<20;i++)s+=A[Math.floor(Math.random()*36)];return s;}
function netTrkOpen(){NET.pid=netRid();NET.hash=netHash(NET.code);NET.trk=[];NET.seenOff=new Set();
 for(const url of netTrackers()){let w;try{w=new WebSocket(url);}catch(e){continue;}NET.trk.push(w);
  w.onopen=()=>{w.ok=true;netAnnounce(w);};
  w.onmessage=e=>{if(!NET.trk.includes(w))return;let m;try{m=JSON.parse(e.data);}catch(_){return;}if(m.info_hash!==NET.hash)return;try{netTrkMsg(w,m);}catch(err){console.error(err);}};
  w.onerror=()=>{};w.onclose=()=>{w.ok=false;if(NET.on&&NET.trk.includes(w)&&!NET.trk.some(q=>q.ok||q.readyState===0)&&!NET.peers.some(p=>p.open)&&(NET.host?!NET.started:NET.slot<0))netFail('Could not reach the room service. Check your internet connection.');};}
 if(!NET.trk.length)throw new Error('blocked');
 clearInterval(NET.annIv);NET.annIv=setInterval(()=>{for(const w of NET.trk)if(w.ok)netAnnounce(w);},NET.host?40000:3000);}
function netTrkClose(){clearInterval(NET.annIv);const ws=NET.trk||[];NET.trk=[];for(const w of ws){try{w.close();}catch(e){}}}
function netAnnounce(w){const m={action:'announce',info_hash:NET.hash,peer_id:NET.pid,numwant:1,uploaded:0,downloaded:0,left:1,event:'started',offers:[]};
 if(!NET.host){if(!NET.myOffer||NET.slot>=0)return;m.offers=[{offer:NET.myOffer,offer_id:netRid()}];}
 try{w.send(JSON.stringify(m));}catch(e){}}
function netTrkMsg(w,m){
 if(m.complete!==undefined||m.incomplete!==undefined){const n=(m.complete||0)+(m.incomplete||0);NET.swarm=Math.max(NET.swarm||0,n);
  // the host checks that nobody else is already using this code
  if(NET.host&&!NET.codeOk){NET.codeOk=true;if(n>1&&NET.players.length<2){netTrkClose();NET.code=netCode();NET.codeOk=false;NET.swarm=0;mpRefresh();netOpenRoom();return;}NET.status='WAITING FOR PLAYERS';mpRefresh();}}
 if(m.offer&&NET.host&&m.peer_id&&m.peer_id!==NET.pid&&!NET.seenOff.has(m.peer_id)){NET.seenOff.add(m.peer_id);netOffer(w,m.peer_id,m.offer,m.offer_id);}
 if(m.answer&&!NET.host&&m.peer_id){const p=NET.peers[0];if(p&&!p.pc.remoteDescription&&!p.ans){p.ans=true;p.id=m.peer_id;p.pc.setRemoteDescription(m.answer).catch(()=>{p.ans=false;});}}}
// wait until the browser has found its network addresses (the trackers pass one message, not a trickle)
function netGather(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete'){res();return;}const t=setTimeout(res,2500);
 pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res();}});});}
function netPC(id){const p={id,pc:new RTCPeerConnection({iceServers:NET_ICE}),ch:null,uc:null,open:false,slot:-1,name:'',last:performance.now(),hi:false};
 p.pc.onconnectionstatechange=()=>{const s=p.pc.connectionState;if(s==='failed'||s==='closed')netDrop(p);};
 p.pc.ondatachannel=e=>netWire(p,e.channel);NET.peers.push(p);return p;}
function netWire(p,c){if(c.label==='u')p.uc=c;else p.ch=c;
 c.onopen=()=>{if(c.label!=='u'&&!p.open){p.open=true;p.last=performance.now();if(!NET.host)netSend(p,{t:'hi',v:NET_V,name:netName()});}};
 c.onclose=()=>{if(c.label!=='u')netDrop(p);};
 c.onmessage=e=>{p.last=performance.now();let m;try{m=JSON.parse(e.data);}catch(_){return;}try{NET.host?netHostMsg(p,m):netCliMsg(m);}catch(err){console.error(err);}};}
async function netOffer(w,from,offer,oid){const p=netPC(from);p.last=performance.now()+8000;// a few seconds' grace while connecting
 try{await p.pc.setRemoteDescription(offer);await p.pc.setLocalDescription(await p.pc.createAnswer());await netGather(p.pc);
  if(w.readyState===1)w.send(JSON.stringify({action:'announce',info_hash:NET.hash,peer_id:NET.pid,to_peer_id:from,answer:{type:'answer',sdp:p.pc.localDescription.sdp},offer_id:oid}));
  setTimeout(()=>{if(!p.open){netDrop(p);NET.seenOff.delete(from);}},15000);}catch(e){netDrop(p);NET.seenOff.delete(from);}}
function netSend(p,o,u){const c=(u&&p.uc&&p.uc.readyState==='open')?p.uc:p.ch;if(!c||c.readyState!=='open')return;if(u&&c.bufferedAmount>65536)return;try{c.send(typeof o==='string'?o:JSON.stringify(o));}catch(e){}}
function netAll(o,u){const s=JSON.stringify(o);for(const p of NET.peers)if(p.open&&p.slot>=0)netSend(p,s,u);}
function netToHost(o,u){const p=NET.peers[0];if(p)netSend(p,o,u);}
function netDrop(p){const i=NET.peers.indexOf(p);if(i<0)return;NET.peers.splice(i,1);try{p.pc.close();}catch(e){}
 if(!NET.host){if(NET.on)netFail(NET.live||NET.slot>=0?'The host left the game.':'Lost the connection to the host.');return;}
 if(p.slot<0)return;const pl=NET.players.find(q=>q.slot===p.slot);NET.players=NET.players.filter(q=>q.slot!==p.slot);
 if(NET.live){const g=NET.G.find(q=>q.slot===p.slot);if(g){g.gone=true;g.dead=true;g.st.dead=true;g.peer=null;fuelDrop(g.slot,g.st.x,g.st.y);}netAll({t:'left',s:p.slot});
  toast={t:2.5,s:(pl?pl.name:'A PLAYER')+' DISCONNECTED'};if(NET.mascot===p.slot){NET.mascot=-1;netRelease();}}
 else{if(NET.mascot===p.slot)NET.mascot=-1;netLobby();}}
function netReset(){clearTimeout(NET.joinTO);clearTimeout(NET.joinTO2);netTrkClose();
 for(const p of NET.peers.splice(0)){try{p.pc.close();}catch(e){}}
 Object.assign(NET,{on:false,host:false,live:false,started:false,slot:-1,players:[],G:[],mascot:-1,snap:null,ended:null,status:'',tg:null,fwd:false});
 NET_AV.length=0;RSC.fill(0);P.dead=false;P.role='g';for(const a of ANIMS)a.noDraw=false;netBG(false);}
function netFail(msg){const inGame=STATE!=='menu'&&STATE!=='boot';netReset();if(inGame)toMenu();mpOpen('home');NET.err=msg||'';mpRefresh();}
function netLeave(){netReset();if(STATE!=='menu')toMenu();showOv('mp',false);showOv('menu',true);}

// ---- lobby ----
function netHostRoom(){netReset();Object.assign(NET,{on:true,host:true,slot:0,mode:'coop',mascot:-1,night:clamp(store.night||1,1,6),code:netCode(),status:'OPENING THE ROOM...',err:'',codeOk:false,swarm:0});
 NET.players=[{slot:0,name:netName()||'GUARD 1'}];mpOpen('room');netOpenRoom();}
function netOpenRoom(){try{netTrkOpen();}catch(e){netFail(NET_BLOCKED);}}
function netJoinRoom(code){code=netClean(code);if(code.length!==4){NET.err='Room codes are 4 letters.';mpRefresh();return;}
 netReset();Object.assign(NET,{on:true,host:false,code,status:'CONNECTING...',err:'',swarm:0,myOffer:null});mpOpen('room');
 try{netTrkOpen();}catch(e){netFail(NET_BLOCKED);return;}
 (async()=>{try{const p=netPC('host');netWire(p,p.pc.createDataChannel('g',{ordered:true}));netWire(p,p.pc.createDataChannel('u',{ordered:false,maxRetransmits:0}));p.last=performance.now()+20000;
   await p.pc.setLocalDescription(await p.pc.createOffer());await netGather(p.pc);if(!NET.on)return;NET.myOffer={type:'offer',sdp:p.pc.localDescription.sdp};for(const w of NET.trk)if(w.ok)netAnnounce(w);}
  catch(e){netFail('Could not start a connection.');}})();
 NET.joinTO=setTimeout(()=>{if(NET.on&&!NET.host&&NET.slot<0&&(NET.swarm||0)<2)netFail('No room with that code. Check it and try again.');},7000);
 NET.joinTO2=setTimeout(()=>{if(NET.on&&!NET.host&&NET.slot<0)netFail("Found the room but couldn't connect to it. Some school or work networks block direct connections between players.");},20000);}
function netLobby(){netAll({t:'lobby',pl:NET.players.map(q=>[q.slot,q.name]),mode:NET.mode,mascot:NET.mascot,night:NET.night});mpRefresh();}
function netBye(p,why){netSend(p,{t:'bye',why});setTimeout(()=>netDrop(p),400);}
function netHostMsg(p,m){
 if(m.t==='hi'){if(p.hi)return;p.hi=true;
  if(m.v!==NET_V)return netBye(p,'Different game versions. Everyone needs the latest copy of the game.');
  if(NET.started)return netBye(p,'That game has already started.');
  if(NET.players.length>=NET_MAX)return netBye(p,'That room is full (4 players).');
  let s=0;while(NET.players.some(q=>q.slot===s))s++;p.slot=s;p.name=netClean(m.name)||('GUARD '+(s+1));
  NET.players.push({slot:s,name:p.name});NET.players.sort((a,b)=>a.slot-b.slot);netSend(p,{t:'welcome',slot:s});netLobby();sfxBlip(640);return;}
 if(p.slot<0)return;const g=NET.G.find(q=>q.slot===p.slot);if(!g||!NET.live)return;
 if(m.t==='i')netGuardIn(g,m);
 else if(m.t==='door'){const d=DOORS[m.i];if(d&&!g.dead&&g.role==='g')netAs(g,()=>{NET.fwd=true;toggleDoor(d);NET.fwd=false;});}
 else if(m.t==='act'){if(g.role==='m')netAct(m.k,m.v);}
 else if(m.t==='dead'){if(!g.dead){g.dead=true;g.st.dead=true;fuelDrop(g.slot,g.st.x,g.st.y);netAll({t:'down',s:g.slot});netDown(g.slot);}}
 else if(m.t==='can'){const c=FUEL.cans[m.i];if(c&&c.st===0&&!g.dead&&g.role==='g'&&!FUEL.cans.some(q=>q.st===1&&q.by===g.slot)&&Math.hypot(c.x-g.st.x,c.y-g.st.y)<1.8){c.st=1;c.by=g.slot;}}
 else if(m.t==='fan'){if(!g.dead&&inOffice(g.st.x,g.st.y))fanOn=!fanOn;}
 else if(m.t==='phone'){if(!g.dead&&g.role==='g'&&Math.hypot(g.st.x-PHONE.x,g.st.y-PHONE.y)<2.2)phoneAnswer();}}
function netCliMsg(m){switch(m.t){
 case'welcome':NET.slot=m.slot;clearTimeout(NET.joinTO);clearTimeout(NET.joinTO2);NET.status='CONNECTED. WAITING FOR THE HOST TO START.';netTrkClose();sfxBlip(640);mpRefresh();break;
 case'bye':netFail(m.why);break;
 case'lobby':NET.players=m.pl.map(([slot,name])=>({slot,name}));NET.mode=m.mode;NET.mascot=m.mascot;NET.night=m.night;mpRefresh();break;
 case'start':netBegin(m);break;
 case's':NET.snap=m;NET.snapNew=true;break;
 case'fx':netFx(m.n,m.a);break;
 case'kill':netKilled(m.w,m.c);break;
 case'down':netDown(m.s);break;
 case'left':{const g=NET.G.find(q=>q.slot===m.s);if(g){g.gone=true;g.dead=true;g.st.dead=true;toast={t:2.5,s:g.name+' DISCONNECTED'};}break;}
 case'toast':toast={t:m.d||1.4,s:m.s};break;
 case'end':netEndLocal(m.r);break;
 case'room':netBackToRoom();break;}}

// ---- starting and ending a game ----
function netStart(){if(!NET.host||NET.started)return;
 if(NET.mode==='vs'&&(NET.players.length<2||NET.mascot<0)){NET.err=NET.players.length<2?'Versus needs at least 2 players.':'Pick who plays the mascots.';mpRefresh();return;}
 NET.started=true;const m={t:'start',night:NET.night,mode:NET.mode,mascot:NET.mode==='vs'?NET.mascot:-1,pl:NET.players.map(q=>[q.slot,q.name])};netAll(m);netBegin(m);}
function netBegin(m){Object.assign(NET,{live:true,started:true,ended:null,mode:m.mode,mascot:m.mascot,night:m.night,ctl:'gus',abCD:0,ab2CD:0,ctlCD:0,snap:null,snapNew:false,sendT:0});
 NET.players=m.pl.map(([slot,name])=>({slot,name}));
 NET.G=m.pl.map(([slot,name])=>{const s=NET_SPAWN[slot]||NET_SPAWN[0];return{slot,name,role:slot===m.mascot?'m':'g',dead:false,gone:false,peer:NET.host?(NET.peers.find(p=>p.slot===slot)||null):null,obs:0,cobs:0,lit:0,mc:null,
  st:{x:s[0],y:s[1],a:-Math.PI/2,pitch:0,fy:0,flash:true,cams:false,cam:0,noise:0,crank:false,crankHold:false,rigHold:false,mv:0,bob:0,dead:false,vx:s[0],vz:s[1],va:-Math.PI/2},mdl:GUARDM[slot%4]};});
 showOv('mp',false);initAudio();lastIntroNight=m.night;startNight(m.night);}
// called at the end of startNight
function netSpawn(){const me=netMe();P.dead=false;P.role=me&&me.role==='m'?'m':'g';
 if(NET.mode==='vs'){const b=NIGHTS[NIGHT],on=k=>b[k].start<1e8,w=(k,t)=>on(k)?{...b[k],start:Math.min(b[k].start,t)}:b[k];NC={...b,gus:w('gus',8),oph:w('oph',25),grin:w('grin',45),noo:w('noo',40)};}
 for(const a of ANIMS)a.noDraw=false;
 if(P.role==='m'){msgQ=[];msgCur=null;voiceStop();callEnd=0;P.flash=false;netTakeCtl('gus',true);}
 else{const s=NET_SPAWN[NET.slot]||NET_SPAWN[0];P.x=s[0];P.y=s[1];}}
function netEnd(r){if(!NET.live||NET.ended)return;netAll({t:'end',r});netEndLocal(r);}
// r: 'win' (6 AM), 'lose' (every guard is down)
function netEndLocal(r){if(NET.ended)return;NET.ended=r;NET.live=false;NET.started=false;netBG(false);for(const a of ANIMS)a.noDraw=false;
 const masc=P.role==='m';
 if(r==='win'&&NET.host&&NET.mode==='coop'&&NET.night<6)NET.night++;
 if(r==='win'){if(STATE==='jumpscare'){NET.after='win';return;}masc?netMascEnd(false):win();}
 else{if(masc){netMascEnd(true);return;}if(STATE==='jumpscare'){NET.after='dead';return;}if(killerA){STATE='dead';deadT=0;overlayShown=false;showTouch(false);exitLock();}else netMascEnd(true);}}
// the mascot player's ending: a simple title card on the win screen
function netMascEnd(won){STATE='win';winT=0;overlayShown=false;NET.mascWon=won;P.cams=false;showTouch(false);setLoops();exitLock();if(won)sfxLaugh(P.x,P.y);else chime();}
function netBackToRoom(){NET.live=false;NET.started=false;NET.ended=null;P.dead=false;P.role='g';NET_AV.length=0;RSC.fill(0);for(const a of ANIMS)a.noDraw=false;
 if(NET.host)netAll({t:'room'});toMenu();showOv('menu',false);mpOpen('room');NET.status=NET.host?'WAITING FOR PLAYERS':'CONNECTED. WAITING FOR THE HOST TO START.';mpRefresh();}

// ---- host: running the night for everyone ----
function netSelf(){const g=netMe();if(!g)return null;const s=g.st;for(const k of NSWAP)s[k]=P[k];s.bob=P.bob;s.vx=P.x;s.vz=P.y;s.va=P.a;if(P.dead)g.dead=true;return g;}
// combine what every living guard can see: Ophelia freezes if anyone watches her, Mr. Grin is found by anyone
function netPre(){const me=netSelf(),alive=me&&!me.dead&&me.role==='g';
 for(const a of ANIMS){const lo=alive&&a.obs;a.camObs=lo&&P.cams;a.oa=lo;if(!alive){a.obs=false;a.lit=false;}}
 for(const g of NET.G){if(g===me||g.dead||g.role!=='g')continue;
  ANIMS.forEach((a,i)=>{if(g.obs>>i&1){a.obs=true;a.oa=true;}if(g.cobs>>i&1)a.camObs=true;if(g.lit>>i&1)a.lit=true;});}}
function netTarget(a){let best=null,bd=1e9;for(const g of NET.G){if(g.dead||g.role!=='g')continue;let d=Math.hypot(g.st.x-a.x,g.st.y-a.y);if(a.tgt===g.slot)d-=1.5;if(d<bd){bd=d;best=g;}}a.tgt=best?best.slot:-1;return best;}
// run fn as if guard g were the local player (the mascot code reads P); a kill is sent to that player instead
function netAs(g,fn){if(!g||g.slot===NET.slot){NET.tg=null;fn();return;}
 const keep=NSWAP.map(k=>P[k]),tst=toast;for(const k of NSWAP)P[k]=g.st[k];NET.tg=g;
 try{fn();}finally{NSWAP.forEach((k,i)=>{P[k]=keep[i];});NET.tg=null;if(toast!==tst){const t=toast;toast=tst;if(t&&g.peer)netSend(g.peer,{t:'toast',s:t.s,d:t.t});}}}
function netAgg(){if(!NET.live)return{cr:P.crank?1:0,cams:P.cams?1:0,fl:P.flash?1:0};const r={cr:0,cams:0,fl:0};
 for(const g of NET.G){if(g.dead||g.role!=='g')continue;const s=g.slot===NET.slot?P:g.st;if(s.crank)r.cr++;if(s.cams)r.cams++;if(s.flash)r.fl++;}return r;}
// host: remote guards holding USE at the generator with a can pour it in
function netPour(dt){for(const g of netGuards()){if(g.slot===NET.slot)continue;const i=FUEL.cans.findIndex(c=>c.st===1&&c.by===g.slot);
 if(i>=0&&g.st.crankHold&&Math.hypot(g.st.x-GEN.x,g.st.y-GEN.y)<2){g.pour=(g.pour||0)+dt;if(g.pour>=FUEL_POUR){fuelUse(i);g.pour=0;}}else g.pour=0;}}
function netRigHold(){if(!NET.live)return!!P.rigHold;return NET.G.some(g=>!g.dead&&g.role==='g'&&g.st.rigHold);}
function runAI(dt){
 if(!NET.live){for(const a of ANIMS)a.camObs=P.cams&&a.obs;updateGus(GUS,dt);if(STATE==='play')updateOph(OPH,dt);if(STATE==='play')updateGrin(GRIN,dt);if(STATE==='play')updateNoo(NOO,dt);return;}
 netPre();NET.fwd=true;
 try{for(const a of ANIMS){if(a!==GRIN&&a!==NOO&&netCtlOn(a)){netMascotHost(a,dt);continue;}const g=netTarget(a);if(!g)continue;
   netAs(g,()=>{if(a===GUS)updateGus(a,dt);else if(a===OPH)updateOph(a,dt);else if(a===GRIN)updateGrin(a,dt);else updateNoo(a,dt);});}}
 finally{NET.fwd=false;}}
function netTouch(){for(const g of netGuards())netAs(g,()=>{for(const a of ANIMS){if(a.hidden||g.dead||a.id==='noo'||a.state==='fly'||a.state==='swoop')continue;if(Math.hypot(a.x-P.x,a.y-P.y)<0.5){jumpscare(a.id,a.state==='off'||a.state==='gone'?'touch':a.id);return;}}});
 if(!NET.G.some(g=>!g.dead&&g.role==='g'))netEnd('lose');}
function netKill(g,who,cause){if(g.dead)return;g.dead=true;g.st.dead=true;fuelDrop(g.slot,g.st.x,g.st.y);if(g.peer)netSend(g.peer,{t:'kill',w:who,c:cause||who});netAll({t:'down',s:g.slot});netDown(g.slot);
 const a=ANIMS.find(q=>q.id===who);if(a&&!PO)netAfterKill(a);}
// the local player just died (any cause)
function netLocalDead(who){const me=netMe();if(me){me.dead=true;me.st.dead=true;}if(NET.host)fuelDrop(NET.slot,P.x,P.y);P.can=-1;
 if(NET.host){netAll({t:'down',s:NET.slot});const a=ANIMS.find(q=>q.id===who);if(a&&!PO)netAfterKill(a);}else netToHost({t:'dead'});}
function netDown(s){const g=NET.G.find(q=>q.slot===s);if(!g)return;g.dead=true;g.st.dead=true;if(s!==NET.slot&&STATE==='play'){toast={t:2.6,s:g.name+' IS DOWN'};sfxStinger(0.45);}}
// after a kill the mascot backs off, so the next guard gets a fair chance
function netAfterKill(a){if(netCtlOn(a))return;
 if(a.id==='gus'){a.state='roam';a.path=[];a.timer=0;a.lurked=false;a.ignoreUntil=gameT+5;netAway(a,8);}
 else if(a.id==='oph'){a.unseen=0;a.moveT=(NC.oph.interval||3)*2;a.state='on';a.fh=0;a.pd=null;netAway(a,9);}
 else if(a.id==='noo')nooRetreat(a,false);
 else if(a.id==='grin'&&a.state!=='po'){a.state='found';a.hidden=true;a.jit=0;HS.cool=Math.max(10,rand(16,22)-NIGHT);applauseLevel(0);}}
function netAway(a,minD){const al=netGuards(),c=FLOORS.filter(i=>{const x=i%MW+.5,y=Math.floor(i/MW)+.5;return!BLOCK[i]&&!inOffice(x,y)&&al.every(g=>Math.hypot(x-g.st.x,y-g.st.y)>minD&&!los(g.st.x,g.st.y,x,y));});
 if(c.length){const i=c[Math.floor(Math.random()*c.length)];a.x=i%MW+.5;a.y=Math.floor(i/MW)+.5;a.path=[];}}

// ---- versus: a player runs the mascots ----
// No camping at the office doors: a player-run Gus or Ophelia can only stay by a door for a few seconds before they
// leave on their own and must keep away from the doors for a while; only one of them can be at the doors at a time;
// Gus gets three bangs and Ophelia one pecking session per visit; Noodles rests after being held off.
const VS_DOOR={gus:10,oph:8},VS_DOOR_CD=30,VS_NEAR=1.9,VS_KEEP=3.0,VS_VENT_CD=25;
// Gus's bangs dent the door he hits. VS_BREAK dents break it (one wears off after VS_HEAL s without a bang): a broken door
// creaks open and can't be shut for VS_BROKEN s, so the guards get a moment to run for the other door. Guards see the
// damage as the door button blinking amber.
const VS_BREAK=5,VS_HEAL=15,VS_BROKEN=6;
function doorBreak(d){d.dmg=0;d.broken=VS_BROKEN;d.target=1;d.cool=0;d.shake=0.9;sfxJam(d.x+.5,d.y+.5);sfxCreak(d.x+.5,d.y+.5);emitNoise(d.x+.5,d.y+.5,10);doorBrokeToast(d);}
function doorBrokeToast(d){toast={t:2.6,s:P.role==='m'?'THE DOOR GAVE WAY!':'THE '+(d.x<15?'WEST':'EAST')+' DOOR IS BROKEN. GET OUT!'};}
const netDoorDist=(x,y)=>inOffice(x,y)?99:Math.min(...DOORS.map(d=>Math.hypot(d.x+.5-x,d.y+.5-y)));
const netDoorBusy=a=>ANIMS.some(q=>q!==a&&!q.hidden&&q.state!=='off'&&q.id!=='noo'&&netDoorDist(q.x,q.y)<VS_NEAR);
function netForceLeave(a){a.doorT=0;a.doorCD=VS_DOOR_CD;a.bangs=0;a.pecked=false;
 if(a===GUS){a.forced=5;a.state='roam';a.lurked=false;if(!setPath(a,15.5,3.5,true))pickRoam(a);sfxGrowl(a.x,a.y);}
 else{a.ctlFly=true;a.forced=0;netAs(netTarget(a),()=>ophFlee(a,false));}}
function netWake(a){if(a.state!=='off')return;if(a===GUS){a.state='roam';a.path=[];a.timer=0;}else if(a===OPH){a.state='on';a.moveT=NC.oph.interval;a.unseen=0;}
 else if(a===NOO){nooPlace(a,Math.random()<0.5?0:4);nooWait(a,1);a.last=-1;}else{a.state='found';a.hidden=true;HS.cool=2;}}
function netRelease(){const a=ANIMS.find(q=>q.id===NET.ctl);if(!a)return;if(a===GUS&&a.state!=='off'){a.state='roam';a.path=[];a.lurked=false;}if(a===OPH)a.moveT=NC.oph.interval;if(a===NOO&&a.state==='wait')a.timer=Math.min(a.timer,2);}
function netTakeCtl(id,first){if(!first&&(NET.ctlCD>0||id===NET.ctl))return;if(!netRoster().includes(id)){toast={t:1.4,s:MASC_NAME[id]+' ISN\'T AWAKE TONIGHT'};return;}NET.ctlCD=1.2;
 for(const a of ANIMS)a.noDraw=false;const a=ANIMS.find(q=>q.id===id);if(!a)return;
 if(NET.host){if(!first)netRelease();netWake(a);}else netToHost({t:'act',k:'ctl',v:id});
 NET.ctl=id;a.noDraw=true;P.x=a.x;P.y=a.y;P.a=a.face;P.pitch=a===NOO?-0.35:0;P.fy=a.vy;P.stam=STAM_MAX;P.exh=false;camStatic=0.5;if(!first)sfxBlip(300);}
// host side of the controls (a remote mascot player sends these)
function netAct(k,v){const a=ANIMS.find(q=>q.id===(k==='ctl'?v:NET.ctl));if(!a)return;
 if(k==='ctl'){if(v===NET.ctl)return;netRelease();NET.ctl=v;netWake(a);return;}
 NET.fwd=true;
 if(k==='bang'&&a===GUS&&(a.bangs||0)<3&&!(a.forced>0)){let best=null,bd=1.4;for(const d of DOORS){const dd=Math.hypot(d.x+.5-a.x,d.y+.5-a.y);if(dd<bd&&d.target===0){bd=dd;best=d;}}
  if(best){a.state='door';a.timer=0.7;a.bangT=0.5;a.bangPh=0;a.bangArm^=1;a.bangs=(a.bangs||0)+1;a.face=Math.atan2(best.y+.5-a.y,best.x+.5-a.x);best.shake=0.4;sfxBang(best.x+.5,best.y+.5);power=Math.max(0,power-1.0);emitNoise(best.x+.5,best.y+.5,8);
   best.dmg=(best.dmg||0)+1;best.healT=0;if(best.dmg>=VS_BREAK)doorBreak(best);else if(best.dmg>=3)sfxCreak(best.x+.5,best.y+.5);}}
 else if(k==='yank'&&a===GRIN&&a.state!=='off'){PUP.T=Math.min(1,PUP.T+0.3);PUP.cool=0;sfxCreak(GUS.x,GUS.y);for(const q of[GUS,OPH])if(!q.hidden)sfxServo(q.x,q.y);}
 else if(k==='peck'&&a===OPH&&a.state==='on'&&!a.pecked){const d=ophDoorAt(a);if(d&&d.target===0){a.pecked=true;a.state='peck';a.pd=d;a.peckT=NC.oph.peck;a.pkT=0.3;a.face=Math.atan2(d.y+.5-a.y,d.x+.5-a.x);sfxScreech(d.x+.5,d.y+.5);}}
 else if(k==='go'&&a===NOO&&(a.state==='wait'||a.state==='peek')&&VADJ[a.g].includes(v)&&!(v===VOFF&&a.ventCD>0)){a.last=a.g;nooHop(a,v,1);}
 else if(k==='peek'&&a===NOO){if(a.state==='wait'&&a.g!==VOFF)nooPeek(a);else if(a.state==='peek')nooWait(a,0.3);}
 else if(k==='hop'&&a===GRIN&&a.state==='hide'){const al=netGuards();for(let n=1;n<GRIN_SPOTS.length;n++){const i=(HS.last+n)%GRIN_SPOTS.length,s=GRIN_SPOTS[i];
   if(al.some(g=>Math.hypot(g.st.x-s.x,g.st.y-s.y)<4||los(g.st.x,g.st.y,s.x,s.y)))continue;sfxServo(a.x,a.y);
   HS.last=i;HS.litT=0;HS.seenT=0;a.x=s.x;a.y=s.y;a.face=s.f;a.vy=FH[Math.floor(s.y)*MW+Math.floor(s.x)];break;}}
 NET.fwd=false;}
// host: move the player-run Gus or Ophelia and check for kills against every guard
function netMascotHost(a,dt){const mg=NET.G.find(g=>g.role==='m'),local=mg&&mg.slot===NET.slot;let moved=0;
 a.doorCD=Math.max(0,(a.doorCD||0)-dt);
 if(a.forced>0){a.forced-=dt;if(follow(a,dt,NC.gus.walk*1.4)==='done'&&a.forced>0.5)a.forced=0.5;a.state='roam';a.lurked=false;return;}
 const keep=(x,y)=>!((a.doorCD>0||netDoorBusy(a))&&netDoorDist(x,y)<VS_KEEP&&netDoorDist(x,y)<netDoorDist(a.x,a.y));
 if(!local&&mg&&mg.mc){if((a===GUS||!a.oa)&&keep(mg.mc[0],mg.mc[1])){moved=Math.hypot(mg.mc[0]-a.x,mg.mc[1]-a.y);if(moved<2){a.x=mg.mc[0];a.y=mg.mc[1];}}a.face=mg.mc[2];a.moving=moved>0.002;}
 if(a.state!=='fly'&&a.state!=='swoop'){if(netDoorDist(a.x,a.y)<VS_NEAR){a.doorT=(a.doorT||0)+dt;if(a.doorT>=VS_DOOR[a.id]){netForceLeave(a);return;}}else{a.doorT=Math.max(0,(a.doorT||0)-dt*0.5);if(a.doorT===0){a.bangs=0;a.pecked=false;}}}
 else if(local)moved=a.mv1||0;
 a.stepAcc=(a.stepAcc||0)+moved;
 if(a===GUS){if(a.state==='door'){a.timer-=dt;a.bangT-=dt;a.bangPh+=dt;if(a.timer<=0)a.state='roam';}else a.state=a.moving&&(local?NET.run:mg&&mg.mc&&mg.mc[3])?'hunt':'roam';
  a.path=[];a.lurked=false;if(a.stepAcc>0.62){a.stepAcc=0;sfxGusStep(a.x,a.y,a.state==='hunt'?1.1:0.75);}
  for(const g of netGuards())netAs(g,()=>{if(!P.dead&&Math.hypot(P.x-a.x,P.y-a.y)<0.62)jumpscare('gus');});}
 else{if(a.state==='off')a.state='on';
  if(a.state==='fly'||a.state==='swoop'){ophFly(a,dt,99);if(a.state==='on')a.ctlFly=false;return;}
  if(a.lit){a.fear=(a.fear||0)+dt;if(a.fear>=NC.oph.fear){a.ctlFly=true;netAs(netTarget(a),()=>ophFlee(a,true));return;}}else a.fear=Math.max(0,(a.fear||0)-dt*0.6);
  if(a.state==='peck'){const d=a.pd;if(!d||d.target===1){a.state='on';a.pd=null;}else if(!a.oa){a.peckT-=dt;a.pkT-=dt;if(a.pkT<=0){a.pkT=rand(0.42,0.62);sfxPeck(d.x+.5,d.y+.5);d.shake=Math.max(d.shake,0.12);power=Math.max(0,power-NC.oph.pc);}if(a.peckT<=0){a.ctlFly=true;netAs(netTarget(a),()=>ophFlee(a,false));}}return;}
  if(a.oa){a.unseen=0;if(!a.wasObs){a.wasObs=true;if(a.jumped){a.jumped=false;let v;do{v=Math.floor(Math.random()*OPH_NV);}while(v===a.variant&&OPH_NV>1);a.variant=v;a.settle=0.2;sfxServo(a.x,a.y);}}}
  else{a.wasObs=false;a.unseen=(a.unseen||0)+dt;if(moved>0.002)a.jumped=true;if(a.stepAcc>1.1){a.stepAcc=0;sfxClatter(a.x,a.y);}}
  for(const g of netGuards())netAs(g,()=>{if(!P.dead&&Math.hypot(P.x-a.x,P.y-a.y)<1.05&&a.unseen>0.45&&los(a.x,a.y,P.x,P.y))jumpscare('oph');});}}
// both sides: the mascot player's own body follows P (P is moved by the normal walking code)
function netMascotLocal(dt){NET.ctlCD=Math.max(0,NET.ctlCD-dt);NET.abCD=Math.max(0,NET.abCD-dt);NET.ab2CD=Math.max(0,NET.ab2CD-dt);
 const a=ANIMS.find(q=>q.id===NET.ctl);if(!a)return;NET.run=(keys.ShiftLeft||keys.ShiftRight||tRun)&&P.mv>0.3&&!P.exh;
 if(a===GRIN||a===NOO||(a.hidden&&a!==OPH)||(a===OPH&&(a.state==='fly'||a.state==='peck'))||a.forced>0){const k=a===NOO?String(a.g):a.x.toFixed(2)+a.y.toFixed(2);if(k!==NET.gk&&a.state!=='fly'){NET.gk=k;P.a=a.face;P.pitch=a===NOO?-0.35:0;}P.x=a.x;P.y=a.y;P.fy=a.vy;return;}
 if((a.doorCD>0||netDoorBusy(a))&&netDoorDist(P.x,P.y)<VS_KEEP&&netDoorDist(P.x,P.y)<netDoorDist(a.x,a.y)){P.x=a.x;P.y=a.y;if(!toast)toast={t:1.2,s:a.doorCD>0?MASC_NAME[a.id]+' MUST KEEP AWAY FROM THE DOORS ('+Math.ceil(a.doorCD)+')':'ANOTHER MASCOT IS ALREADY AT THE DOORS'};}
 if(NET.host){a.mv1=Math.hypot(P.x-a.x,P.y-a.y);if(a===GUS||!a.oa){a.x=P.x;a.y=P.y;a.moving=a.mv1>0.002;}else{P.x=a.x;P.y=a.y;a.mv1=0;a.moving=false;}a.face=P.a;}
 else{a.x=P.x;a.y=P.y;a.face=P.a;}}
function netMascFrozen(){const c=ANIMS.find(q=>q.id===NET.ctl);if(c&&c.forced>0)return true;return NET.ctl==='grin'||NET.ctl==='noo'||(NET.ctl==='oph'&&(OPH.oa||OPH.state==='fly'||OPH.state==='peck'||OPH.state==='swoop'))||(NET.ctl==='gus'&&GUS.state==='door');}
// mascot player's keys: E = main ability, F = second ability, 1-4 / Tab = switch mascot
function netMascKey(c){const dg=/^Digit([1-4])$/.exec(c);if(dg)netTakeCtl(MASC_IDS[+dg[1]-1]);
 else if(c==='Tab'||c==='Space'||c==='KeyC'){const r=netRoster();netTakeCtl(r[(r.indexOf(NET.ctl)+1)%r.length]);}
 else if(c==='KeyE')netAbility(1);else if(c==='KeyF')netAbility(2);else if(c==='Escape'||c==='KeyP')setPause(true);}
// Noodles: E crawls to the vent you're facing, F hangs out of the vent (or pulls back up)
function netNooNext(){const v=VENTS[NOO.g>=0?NOO.g:0];let best=-1,bs=-2;for(const j of VADJ[NOO.g>=0?NOO.g:0]){const w=VENTS[j],dx=w.x-v.x,dy=w.y-v.y,d=Math.hypot(dx,dy)||1,s=(Math.cos(P.a)*dx+Math.sin(P.a)*dy)/d;if(s>bs){bs=s;best=j;}}return best;}
function netAbility(n){const k=NET.ctl==='gus'?(n===1?'bang':null):NET.ctl==='grin'?(n===1?'yank':'hop'):NET.ctl==='oph'?(n===1?'peck':null):NET.ctl==='noo'?(n===1?'go':'peek'):null;if(!k)return;
 if(k==='go'||k==='peek'){if(NOO.state==='duct'||NOO.state==='push'||(k==='go'&&NOO.state!=='wait'&&NOO.state!=='peek')||NET.ab2CD>0)return;NET.ab2CD=0.6;const v=k==='go'?netNooNext():0;
  if(k==='go'&&v===VOFF&&NOO.ventCD>0){toast={t:1.4,s:'NOODLES NEEDS A REST BEFORE THE OFFICE ('+Math.ceil(NOO.ventCD)+')'};return;}if(NET.host)netAct(k,v);else netToHost({t:'act',k,v});return;}
 if(k==='peck'&&OPH.pecked){toast={t:1.4,s:'ONE PECKING SESSION PER VISIT'};return;}
 if(k==='bang'&&(GUS.bangs||0)>=3){toast={t:1.4,s:'NO MORE BANGS THIS VISIT'};return;}
 if(k==='peck'&&!(OPH.state==='on'&&DOORS.some(d=>d.target===0&&Math.floor(OPH.x)===d.ox&&Math.floor(OPH.y)===d.oy))){toast={t:1.2,s:'GET RIGHT UP TO A SHUT OFFICE DOOR'};return;}
 if(n===1&&NET.abCD>0||n===2&&NET.ab2CD>0){sfxBlip(180);return;}
 if(k==='bang'&&!DOORS.some(d=>d.target===0&&Math.hypot(d.x+.5-P.x,d.y+.5-P.y)<1.4)){toast={t:1.2,s:'GET CLOSE TO A SHUT DOOR'};return;}
 if((k==='hop')&&GRIN.state!=='hide'){toast={t:1.2,s:'ONLY WHILE HE IS HIDING'};return;}
 if(n===1)NET.abCD=k==='bang'?3:k==='peck'?6:25;else NET.ab2CD=8;
 if(NET.host)netAct(k);else netToHost({t:'act',k});}
function netMascPrompt(){const a=ANIMS.find(q=>q.id===NET.ctl),cd=v=>v>0?' ('+Math.ceil(v)+')':'';if(!a)return'';
 if((a===GUS||a===OPH)&&a.state!=='fly'){if(a.forced>0)return'TOO LONG AT THE DOOR. WALKING AWAY...';if(netDoorDist(a.x,a.y)<VS_NEAR&&a.doorT>0.3){const left=Math.max(0,Math.ceil(VS_DOOR[a.id]-a.doorT));const nd=DOORS.find(d=>d.target===0&&Math.hypot(d.x+.5-P.x,d.y+.5-P.y)<1.4),base=a===GUS&&nd?((a.bangs||0)<3?(TOUCH?'USE':'[E]')+': BANG ('+(3-(a.bangs||0))+' LEFT)'+cd(NET.abCD)+'   ':'')+'DOOR '+(nd.dmg|0)+'/'+VS_BREAK+'   ':'';return base+'AT THE DOOR: '+left+'S LEFT';}
  if(a.doorCD>0&&netDoorDist(a.x,a.y)<VS_KEEP+2)return'KEEP AWAY FROM THE DOORS FOR '+Math.ceil(a.doorCD)+'S';}
 if(a===GUS){const nd=DOORS.some(d=>d.target===0&&Math.hypot(d.x+.5-P.x,d.y+.5-P.y)<1.4);return nd?(TOUCH?'USE':'[E]')+': BANG ON THE DOOR'+cd(NET.abCD):'TOUCH A GUARD TO CATCH THEM';}
 if(a===OPH){if(a.state==='fly')return'FLYING AWAY...';if(a.state==='peck')return'PECKING AT THE DOOR...';if((a.fear||0)>0.1)return'THE LIGHT! GET OUT OF IT';if(a.oa)return'SOMEONE IS WATCHING. YOU CANNOT MOVE';
  return DOORS.some(d=>d.target===0&&Math.floor(a.x)===d.ox&&Math.floor(a.y)===d.oy)?(TOUCH?'USE':'[E]')+': PECK AT THE DOOR'+cd(NET.abCD):'MOVE WHILE NOBODY LOOKS';}
 if(a===NOO){if(a.state==='duct')return'CRAWLING TO THE '+VENTS[a.ng].n;if(a.state==='push')return VENT.hold?'THEY ARE HOLDING THE GRATE SHUT':'PUSHING ON THE GRATE...';if(a.state==='off')return'';
  if(a.g===VOFF)return'WAITING FOR THEM TO COME BACK';const nx=netNooNext();return(TOUCH?'USE':'[E]')+': CRAWL TO THE '+(nx>=0?VENTS[nx].n:'?')+'   '+(TOUCH?'LIGHT':'[F]')+(a.state==='peek'?': PULL BACK UP':': HANG OUT');}
 if(a.state==='found'||a.hidden)return'MR. GRIN IS RESETTING';
 return(TOUCH?'USE':'[E]')+': PULL THE STRINGS'+cd(NET.abCD)+'   '+(TOUCH?'LIGHT':'[F]')+': SWITCH HIDING SPOT'+cd(NET.ab2CD);}

// ---- snapshots (host to all) and inputs (player to host) ----
const netFlags=s=>(s.flash?1:0)|(s.cams?2:0)|(s.crank?4:0)|(s.crankHold?8:0)|(s.rigHold?16:0)|(s.dead?32:0)|(s.ventHold?64:0)|(s.windHold?128:0);
function netSnapOut(){const r=netR;return{t:'s',g:r(gameT),p:r(power),u:usage(),po:PO?1:0,c:NET.ctl,fu:FUEL.cans.map(c=>[r(c.x),r(c.y),c.st,c.by]),fr:r(FUEL.run),ac:[r(OAC.air),r(OAC.heat),fanOn?1:0],ph:[PHONE.ring?1:0,PHONE.calls,PHONE.miss],mb:[Math.round(MB.wind*100),MB.show?1:0],
 d:DOORS.map(d=>[r(d.open),d.target,d.shake>0?1:0,d.jam>0?1:0,d.dmg|0,d.broken>0?1:0]),
 m:ANIMS.map(a=>[r(a.x),r(a.y),r(a.face),a.state,(a.hidden?1:0)|(a.moving?2:0)|(a.oa?4:0),a.variant|0,r(a.jit||0),r(a.burn||0),r(a.lurkV||0),r(a.lurkDur||0),r(a.timer||0),r(a.bangT||0),r(a.bangPh||0),a.frame|0,r(a.settle||0),r(a.unseen||0),a.bangArm|0,r(a.fh||0),r(a.fear||0),a.g|0,a.ng|0,r(a.prog||0),r(a.push||0),r(a.res||0),r(a.drop||0),r(a.under||0),r(a.forced||0),r(a.doorT||0),r(a.doorCD||0),r(a.ventCD||0),a.bangs|0,a.pecked?1:0]),
 hs:[r(HS.t),r(HS.dur),r(HS.litT),r(HS.seenT),r(HS.showT)],pu:[r(PUP.T),r(PUP.cut)],
 pl:NET.G.map(g=>{const s=g.st;return[g.slot,r(s.x),r(s.y),r(s.a),r(s.pitch),r(s.fy),netFlags(s)|(g.dead?32:0),r(s.mv),r(s.bob)];})};}
function netInputOut(){let o=0,c=0,l=0;ANIMS.forEach((a,i)=>{if(a.obs){o|=1<<i;if(P.cams)c|=1<<i;}if(a.lit)l|=1<<i;});const al=!P.dead&&P.role!=='m',r=netR;
 const m={t:'i',s:[r(P.x),r(P.y),r(P.a),r(P.pitch),r(P.fy),netFlags(P),P.cam,r(P.noise),r(P.mv),r(P.bob)],o:al?o:0,c:al?c:0,l:al?l:0};
 if(P.role==='m')m.m=[r(P.x),r(P.y),r(P.a),NET.run?1:0];return m;}
function netGuardIn(g,m){const s=m.s,st=g.st;if(!s)return;st.x=s[0];st.y=s[1];st.a=s[2];st.pitch=s[3];st.fy=s[4];const f=s[5];
 st.flash=!!(f&1);st.cams=!!(f&2);st.crank=!!(f&4);st.crankHold=!!(f&8);st.rigHold=!!(f&16);st.ventHold=!!(f&64);st.windHold=!!(f&128);st.cam=s[6];st.noise=s[7];st.mv=s[8];st.bob=s[9];
 g.obs=m.o|0;g.cobs=m.c|0;g.lit=m.l|0;if(m.m)g.mc=m.m;}
// client: take in the latest snapshot (once per snapshot) and smooth the mascots between them (every frame)
function netApplySnap(dt){const s=NET.snap;gameT+=dt;
 if(s&&NET.snapNew){NET.snapNew=false;
  if(Math.abs(s.g-gameT)>0.5)gameT=s.g;else gameT+=(s.g-gameT)*0.25;power=s.p;
  s.d.forEach((v,i)=>{const d=DOORS[i];if(!d)return;d.nopen=v[0];d.target=v[1];if(v[2])d.shake=Math.max(d.shake,0.12);if(v[3]&&d.jam<=0)d.jam=0.5;
   d.dmg=v[4]||0;if(v[5]&&!(d.broken>0))doorBrokeToast(d);d.broken=v[5]?1:0;});
  s.m.forEach((v,i)=>{const a=ANIMS[i];if(!a||(PO&&a===GRIN))return;const me=P.role==='m'&&NET.ctl===a.id&&a!==GRIN&&a!==NOO&&!(a===OPH&&(v[3]==='fly'||v[3]==='peck'||v[3]==='swoop'))&&!(v[26]>0);
   a.state=v[3];a.hidden=!!(v[4]&1);a.oa=!!(v[4]&4);a.moving=!!(v[4]&2);
   // Ophelia never moves while you are looking at her: hold her where you last saw her
   const frozen=a===OPH&&a.obs&&!a.hidden&&P.role!=='m'&&v[3]!=='fly'&&v[3]!=='swoop';
   // the host has the final say on where a player-run mascot is: if it disagrees for a moment (a refused move), snap back
   if(me){if(a===OPH&&a.oa){P.x=v[0];P.y=v[1];}else if(Math.hypot(v[0]-P.x,v[1]-P.y)>1.2){a.desync=(a.desync||0)+1;if(a.desync>4){P.x=v[0];P.y=v[1];a.x=v[0];a.y=v[1];a.desync=0;}}else a.desync=0;}
   else if(!frozen){a.nx=v[0];a.ny=v[1];a.nf=v[2];a.variant=v[5];a.settle=v[14];}
   a.jit=v[6];a.burn=v[7];a.lurkV=v[8];a.lurkDur=v[9];a.timer=v[10];a.bangT=v[11];a.bangPh=v[12];a.frame=v[13];a.unseen=v[15];a.bangArm=v[16];
   if(v.length>17){a.fh=v[17];a.fear=v[18];a.g=v[19];a.ng=v[20];a.prog=v[21];a.push=v[22];a.res=v[23];a.drop=v[24];a.under=v[25];a.forced=v[26];a.doorT=v[27];a.doorCD=v[28];a.ventCD=v[29];a.bangs=v[30];a.pecked=!!v[31];}});
  HS.t=s.hs[0];HS.dur=s.hs[1];HS.litT=s.hs[2];HS.seenT=s.hs[3];HS.showT=s.hs[4];PUP.T=s.pu[0];PUP.cut=s.pu[1];rigLights();
  if(GRIN.state==='hide'){const left=1-HS.t/HS.dur;applauseLevel(left>0.25?1:(Math.random()<0.18?0.15:left*4));}else applauseLevel(0);
  for(const e of s.pl){const g=NET.G.find(q=>q.slot===e[0]);if(!g||g.slot===NET.slot)continue;const st=g.st,f=e[6];
   st.x=e[1];st.y=e[2];st.a=e[3];st.pitch=e[4];st.fy=e[5];st.flash=!!(f&1);st.cams=!!(f&2);st.crank=!!(f&4);st.ventHold=!!(f&64);st.windHold=!!(f&128);st.dead=!!(f&32);if(st.dead)g.dead=true;st.mv=e[7];st.bob=e[8];}
  if(s.fu){FUEL.cans=s.fu.map((v,i)=>({x:v[0],y:v[1],st:v[2],by:v[3],r:(FUEL.cans[i]&&FUEL.cans[i].r)||i*1.7}));FUEL.run=s.fr||0;P.can=FUEL.cans.findIndex(c=>c.st===1&&c.by===NET.slot);}
  if(s.ac){OAC.air=s.ac[0];OAC.heat=s.ac[1];fanOn=!!s.ac[2];}
  // Harold's lines are queued on each client as the host's phone and music box change
  if(s.ph&&PHONE.on){if(s.ph[1]>PHONE.calls){gadgetSay(hcall(s.ph[1]-1));PHONE.lift=4;}if(s.ph[2]>PHONE.miss&&s.ph[2]===1)gadgetSay(HMISS);PHONE.ring=!!s.ph[0];PHONE.calls=s.ph[1];PHONE.miss=s.ph[2];}
  if(s.mb&&MB.on){if(s.mb[1]&&!MB.show)gadgetSay(SHOWTIME);MB.show=!!s.mb[1];MB.wind=s.mb[0]/100;}
  if(s.po&&!PO)netPowerOut();}
 for(const d of DOORS){if(d.nopen!==undefined){const k=Math.min(1,dt*12);d.open+=(d.nopen-d.open)*k;}if(d.shake>0)d.shake-=dt;if(d.jam>0)d.jam-=dt;}
 for(const a of ANIMS){if(P.role==='m'&&NET.ctl===a.id&&a!==GRIN&&a!==NOO&&!(a===OPH&&(a.state==='fly'||a.state==='peck'||a.state==='swoop'))&&!(a.forced>0)){a.x=P.x;a.y=P.y;a.face=P.a;continue;}if(a.nx===undefined||(PO&&a===GRIN))continue;
  const d=Math.hypot(a.nx-a.x,a.ny-a.y),smooth=a===GUS||(a===OPH&&(a.state==='fly'||a.state==='swoop'));if(!smooth||d>1.6){a.x=a.nx;a.y=a.ny;a.face=a.nf;}else{const k=1-Math.exp(-dt*14);a.x+=(a.nx-a.x)*k;a.y+=(a.ny-a.y)*k;a.face+=wrapA(a.nf-a.face)*k;}}}
function netPowerOut(){if(!P.dead&&P.role!=='m')startPowerOut();else{PO={t:0,phase:0,dur:99,t2:0,t3:0,noteT:0,mi:0,steps:0,ghost:true};P.flash=false;}}
// a spectator or the mascot player just sees the lights die
function netPOFade(dt){PO.t+=dt;globalLight=PO.t<1.2?(Math.random()<0.45?1-PO.t/1.2:0):0.04;}
function netKilled(w,c){if(STATE!=='play'||P.dead)return;jumpscare(w,c);}
// after a death in multiplayer: watch the cameras until the night ends
function netSpectate(){STATE='play';P.dead=true;P.cams=true;P.crank=P.crankHold=P.rigHold=false;camStatic=1;updateTouchUI();showTouch(true);}

// ---- other guards in the world ----
function netUpdateAvatars(dt){NET_AV.length=0;RSC.fill(0);if(!NET.live)return;let n=0;const k=1-Math.exp(-dt*12);
 for(const g of NET.G){if(g.slot===NET.slot||g.role!=='g'||g.dead||g.gone)continue;const s=g.st;
  if(Math.hypot(s.x-s.vx,s.y-s.vz)>2){s.vx=s.x;s.vz=s.y;s.va=s.a;}else{s.vx+=(s.x-s.vx)*k;s.vz+=(s.y-s.vz)*k;s.va+=wrapA(s.a-s.va)*k;}
  poseGuard(g.mdl,{vx:s.vx,vz:s.vz,fy:s.fy,a:s.va,pitch:s.pitch,mv:s.mv,bob:s.bob,flash:s.flash&&!PO,cams:s.cams},dt);NET_AV.push({g,vx:s.vx,vz:s.vz,fy:s.fy,mdl:g.mdl});
  // their footsteps: quiet, ordinary shoes
  const sb=Math.sin(s.bob*2);if((g.pb||0)>0&&sb<=0&&s.mv>0.1)playS(inOffice(s.vx,s.vz)?'step_k':'step_c',{x:s.vx,y:s.vz,max:12,vol:0.1+0.12*Math.min(1,s.mv),lp:2200,rev:0.15,vary:0.1});g.pb=sb;
  if(s.flash&&!s.cams&&!PO&&n<3){const cp=Math.cos(s.pitch),fx=Math.cos(s.va),fz=Math.sin(s.va);
   // the beam starts at the torch's lens
   worldOf(g.mdl.root,IDM);const L=xform(g.mdl.lens.wm,[0,0,0]);RSP[n*3]=L[0];RSP[n*3+1]=L[1];RSP[n*3+2]=L[2];RSD[n*3]=cp*fx;RSD[n*3+1]=Math.sin(s.pitch);RSD[n*3+2]=cp*fz;
   RSC[n*3]=1.5;RSC[n*3+1]=1.38;RSC[n*3+2]=1.12;n++;}}}
function netDrawAvatars(){for(const v of NET_AV)drawTree(v.mdl.root,IDM);}

// ---- HUD: name tags, the team list, spectating and mascot prompts ----
function netHUD(){if(!NET.live)return;if(!uiUsed){uiClear();uiUsed=true;}const u=UIU,UW=ucv.width,UH=ucv.height,m=VP;
 for(const v of NET_AV){const x=v.vx,y=v.fy+1.32,z=v.vz,cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(cw<0.1||Math.hypot(x-VIEW.x,z-VIEW.z)>13||!los(VIEW.x,VIEW.z,x,z))continue;const sx=(cx/cw*0.5+0.5)*UW,sy=(0.5-cy/cw*0.5)*UH;if(sx<0||sx>UW||sy<0||sy>UH)continue;
  uText(v.g.name,sx,sy,GUARD_CSS[v.g.slot%4],u,'c',0.85,true);}
 let y=P.cams?Math.round(UH*0.42):6*u;const x=5*u;
 for(const g of NET.G){if(g.role!=='g')continue;const me=g.slot===NET.slot;uBox(x,y,3*u,5*u,GUARD_CSS[g.slot%4],g.dead?0.25:0.9);
  uText(g.name+(me?' (YOU)':'')+(g.gone?' LEFT':g.dead?' DOWN':''),x+5*u,y,g.dead?'#7a7066':UI_W,u,'l',0.85,true);y+=8*u;}
 if(P.dead&&STATE==='play'){const s='YOU ARE DOWN. WATCHING THE CAMERAS';uText(s,UW/2,9*u,'#e04a3a',u+1,'c',0.95,true);}
 if(P.role==='m'){const a=ANIMS.find(q=>q.id===NET.ctl),ros=netRoster(),lab=MASC_IDS.filter(id=>ros.includes(id)).map(id=>[id,(MASC_IDS.indexOf(id)+1)+' '+MASC_NAME[id]]);
  let tx=UW/2-(lab.reduce((t,l)=>t+(l[1].length*4+6)*u,0)-6*u)/2;
  for(const[id,s]of lab){const on=id===NET.ctl;uText(s,tx,7*u,on?'#f0dc9a':'#8a8276',u,'l',on?1:0.7,true);tx+=(s.length*4+6)*u;}
  const pr=toast?toast.s:netMascPrompt();if(pr){const yy=Math.round(UH*0.74),w=(pr.length*4-1)*u+8*u;uBox(UW/2-w/2,yy-3*u,w,11*u,'#000',0.45);uText(pr,UW/2,yy,UI_W,u,'c',0.92,false);}
  uText(hourStr()+' AM',UW-6*u,7*u,UI_W,u,'r',0.8,true);uText('GUARDS LEFT: '+netGuards().length,UW-6*u,16*u,'#e04a3a',u,'r',0.85,true);
  if(a&&a.state==='off')uText('WAKING UP...',UW/2,Math.round(UH*0.5),UI_W,u+1,'c',0.8,true);}}

// ---- the mascot player's view ----
function renderMascotView(dt){if(NET.ctl==='noo'&&NOO.state==='duct'){clearGL();HB.fill(0xFF000000);noiseScreen(70,true);uiClear();uiUsed=true;camStatic=0.4;return;}
 if(NET.ctl==='noo'){const v=VENTS[NOO.g>=0?NOO.g:0],hy=v.h-(NOO.state==='peek'?0.55:0.1);setCam(v.x,hy,v.y,P.a,P.pitch,1.0);curFlash=0;
  const fx=Math.cos(P.a)*Math.cos(P.pitch),fy=Math.sin(P.pitch),fz=Math.sin(P.a)*Math.cos(P.pitch);
  drawScene({amb:[0.17,0.2,0.1],fog:0.05,lg:1.7,dust:false,spot:{x:v.x,y:hy,z:v.y,dx:fx,dy:fy,dz:fz,col:[0.4,0.55,0.25],ci:Math.cos(0.55),co:Math.cos(1.2),rng:10}});for(const q of ANIMS){q.obs=false;q.lit=false;}postPass({cam:0,red:0.08,glitch:camStatic*0.5,grain:0.07,fear:0.2,pulse:0,ca:0.01});camStatic=Math.max(0,camStatic-dt*1.6);uiClear();uiUsed=true;return;}
 const a=ANIMS.find(q=>q.id===NET.ctl)||GUS,ey=a.vy+MASC_EYE[a.id]*(a.state==='hide'?0.72:1),bx=P.role==='m'&&a!==GRIN?P.x:a.x,bz=P.role==='m'&&a!==GRIN?P.y:a.y;
 setCam(bx,ey,bz,P.a,P.pitch,1.0);curFlash=0;
 const fx=Math.cos(P.a)*Math.cos(P.pitch),fy=Math.sin(P.pitch),fz=Math.sin(P.a)*Math.cos(P.pitch);
 drawScene({amb:[0.2,0.1,0.09],fog:0.05,lg:1.6,dust:false,spot:{x:bx,y:ey,z:bz,dx:fx,dy:fy,dz:fz,col:[0.55,0.3,0.26],ci:Math.cos(0.5),co:Math.cos(1.1),rng:10}});
 for(const q of ANIMS){q.obs=false;q.lit=false;}
 postPass({cam:0,red:0.18,glitch:camStatic*0.5,grain:0.05,fear:0.2,pulse:0,ca:0.008});camStatic=Math.max(0,camStatic-dt*1.6);
 uiClear();uiUsed=true;}

// ---- loop hooks ----
function netTick(dt){if(!NET.on)return;const now=performance.now();
 if(NET.live){NET.sendT-=dt;if(NET.sendT<=0){NET.sendT=NET.host?1/15:1/20;if(NET.host){netSelf();netAll(netSnapOut(),true);}else netToHost(netInputOut(),true);}}
 for(const p of NET.peers.slice())if(p.open&&now-p.last>9000)netDrop(p);}
// keep the night running while the tab is in the background (rAF stops there); a worker timer isn't throttled as hard
function netBG(on){if(on&&!NET.bg){let w=null;try{const src='setInterval(()=>postMessage(0),50)';w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));w.onmessage=netBGStep;}catch(e){w=null;}
  NET.bg=w||{iv:setInterval(netBGStep,50)};}
 else if(!on&&NET.bg){if(NET.bg.terminate)NET.bg.terminate();else clearInterval(NET.bg.iv);NET.bg=null;}}
function netBGStep(){if(!document.hidden||!NET.live){netBG(false);return;}const dt=0.05;NOW+=dt;try{if(STATE==='play')updatePlay(dt);else if(STATE==='jumpscare'&&NET.host)netHostBehind(dt);netTick(dt);}catch(e){console.error(e);}}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&NET.live)netBG(true);});
// the host keeps simulating while their own jumpscare plays
function netHostBehind(dt){const s=STATE;STATE='play';try{updatePlay(dt);}finally{if(STATE==='play')STATE=s;}}

// ---- sounds made by the host's mascots and doors are replayed for everyone ----
const NET_FX={sfxBleat,sfxClatter,sfxServo,sfxLaugh,sfxSlam,sfxWhir,sfxJam,sfxThud,sfxGusStep,sfxGrowl,sfxBang,sfxHum,sfxScreech,sfxPop,sfxClank,sfxCreak,sfxNote,sfxHoot,sfxFlap,sfxPeck,sfxHiss,sfxSlither,sfxRattle};
function netFx(n,a){const f=NET_FX[n];if(f&&Array.isArray(a))f(...a);else if(n==='sfxStinger')NET_STING(...(a||[]));}
sfxBleat=netWrapFx('sfxBleat',sfxBleat);sfxClatter=netWrapFx('sfxClatter',sfxClatter);sfxServo=netWrapFx('sfxServo',sfxServo);sfxLaugh=netWrapFx('sfxLaugh',sfxLaugh);
sfxSlam=netWrapFx('sfxSlam',sfxSlam);sfxWhir=netWrapFx('sfxWhir',sfxWhir);sfxJam=netWrapFx('sfxJam',sfxJam);sfxThud=netWrapFx('sfxThud',sfxThud);sfxGusStep=netWrapFx('sfxGusStep',sfxGusStep);
sfxGrowl=netWrapFx('sfxGrowl',sfxGrowl);sfxBang=netWrapFx('sfxBang',sfxBang);sfxHum=netWrapFx('sfxHum',sfxHum);sfxScreech=netWrapFx('sfxScreech',sfxScreech);sfxPop=netWrapFx('sfxPop',sfxPop);
sfxClank=netWrapFx('sfxClank',sfxClank);sfxCreak=netWrapFx('sfxCreak',sfxCreak);sfxNote=netWrapFx('sfxNote',sfxNote);
sfxRing=netWrapFx('sfxRing',sfxRing);sfxGusBox=netWrapFx('sfxGusBox',sfxGusBox);sfxHoot=netWrapFx('sfxHoot',sfxHoot);sfxFlap=netWrapFx('sfxFlap',sfxFlap);sfxPeck=netWrapFx('sfxPeck',sfxPeck);sfxHiss=netWrapFx('sfxHiss',sfxHiss);sfxSlither=netWrapFx('sfxSlither',sfxSlither);sfxRattle=netWrapFx('sfxRattle',sfxRattle);
function netWrapFx(n,f){return function(...a){if(NET.fwd&&NET.host&&NET.live)netAll({t:'fx',n,a:a.map(v=>typeof v==='number'?netR(v):v)});return f(...a);};}
// a stinger is personal: it goes only to the guard the mascot is after
const NET_STING=sfxStinger;
sfxStinger=function(...a){if(NET.tg){if(NET.tg.peer)netSend(NET.tg.peer,{t:'fx',n:'sfxStinger',a});return;}return NET_STING(...a);};

// ---- lobby screens ----
let mpView='home';
function mpOpen(v){mpView=v;showOv('menu',false);showOv('help',false);showOv('mp',true);mpRefresh();}
function mpBtn(id,txt,fn,dis){const b=document.createElement('button');b.className='btn';b.id=id;label(b,txt,3);b.onclick=fn;if(dis)b.disabled=true;return b;}
function mpRefresh(){const body=$('mpBody');if(!body)return;body.textContent='';$('mpErr').textContent=NET.err||'';$('mpErr').style.display=NET.err?'block':'none';
 pixCanvas($('mpTitle'),'MULTIPLAYER','#e6e2d6');const sub=$('mpSub');const add=(...e)=>e.forEach(x=>body.appendChild(x));
 const txt=(s,cls)=>{const d=document.createElement('div');d.className=cls||'sub';d.textContent=s;return d;};
 if(mpView==='home'){sub.textContent='Up to 4 players. Co-op: survive the night together. Versus: one player runs the mascots.';
  const nm=document.createElement('input');nm.className='mpin';nm.id='mpName';nm.maxLength=10;nm.placeholder='YOUR NAME';nm.value=store.name||'';nm.autocomplete='off';nm.spellcheck=false;
  nm.oninput=()=>{const v=netClean(nm.value);if(v!==nm.value)nm.value=v;store.name=v;save();};
  add(txt('YOUR NAME','mpl'),nm,mpBtn('mpHost','HOST A ROOM',()=>{initAudio();netHostRoom();}),mpBtn('mpJoin','JOIN A ROOM',()=>{NET.err='';mpOpen('join');}),mpBtn('mpBack','BACK',()=>{NET.err='';showOv('mp',false);showOv('menu',true);}),
   txt('Rooms use free public relays to find each other, then players talk directly. Works from the GitHub Pages copy or the downloaded file.','sub mpnote'));}
 else if(mpView==='join'){sub.textContent='Type the 4-letter code the host sees.';
  const cd=document.createElement('input');cd.className='mpin mpcode';cd.id='mpCode';cd.maxLength=4;cd.placeholder='CODE';cd.autocomplete='off';cd.spellcheck=false;
  cd.oninput=()=>{const v=netClean(cd.value).replace(/[0-9]/g,'');if(v!==cd.value)cd.value=v;};cd.onkeydown=e=>{if(e.key==='Enter')netJoinRoom(cd.value);e.stopPropagation();};
  add(cd,mpBtn('mpGo','JOIN',()=>{initAudio();netJoinRoom(cd.value);}),mpBtn('mpBack','BACK',()=>{NET.err='';mpOpen('home');}));setTimeout(()=>cd.focus(),30);}
 else{const h=NET.host;sub.textContent=NET.status;
  const code=document.createElement('div');code.className='mpbig';code.textContent=NET.code?'ROOM  '+NET.code:'';add(code);
  for(const q of NET.players){const d=txt((q.slot===NET.slot?'> ':'  ')+q.name+(q.slot===0?'  (HOST)':'')+(NET.mode==='vs'&&q.slot===NET.mascot?'  - MASCOTS':''),'mpp');d.style.color=GUARD_CSS[q.slot%4];add(d);}
  add(txt('MODE: '+(NET.mode==='vs'?'VERSUS':'CO-OP')+'   NIGHT '+NET.night,'mpl'));
  const row=()=>{const d=document.createElement('div');d.className='mprow';body.appendChild(d);return d;};
  if(h){const r1=row();r1.append(mpBtn('mpMode','MODE: '+(NET.mode==='vs'?'VERSUS':'CO-OP'),()=>{NET.mode=NET.mode==='vs'?'coop':'vs';if(NET.mode==='vs'&&NET.mascot<0)NET.mascot=NET.players.length>1?NET.players[1].slot:0;NET.err='';netLobby();}));
   if(NET.mode==='vs')r1.append(mpBtn('mpMasc','MASCOTS: '+((NET.players.find(q=>q.slot===NET.mascot)||{}).name||'NOBODY'),()=>{const i=NET.players.findIndex(q=>q.slot===NET.mascot);NET.mascot=NET.players[(i+1)%NET.players.length].slot;netLobby();}));
   r1.append(mpBtn('mpNight','NIGHT: '+NET.night,()=>{const mx=clamp(Math.max(store.max||1,store.night||1),1,6);NET.night=NET.night%mx+1;netLobby();}));
   row().append(mpBtn('mpStart','START',()=>{NET.err='';netStart();},NET.mode==='vs'&&NET.players.length<2),mpBtn('mpLeave','LEAVE',()=>{NET.err='';netReset();mpOpen('home');}));}
  else add(txt(NET.slot>=0?'The host picks the mode and starts the game.':'','sub'),mpBtn('mpLeave','LEAVE',()=>{NET.err='';netReset();mpOpen('home');}));}}
// end screens in multiplayer: back to the room instead of retry
function netEndButtons(which){const h=NET.host;const r=which==='dead'?$('bRetry'):$('bNext'),q=which==='dead'?$('bMenuD'):$('bMenuW');
 label(r,h?'BACK TO ROOM':'WAITING FOR HOST',3);r.disabled=!h;label(q,'LEAVE',3);}
// the mascot player's ending card
function renderMascWin(dt){winT+=dt;clearGL();HB.fill(0xFF000000);const w=NET.mascWon;
 drawC(w?'THE MASCOTS WIN':'6 AM',Math.round(H/2-22),w?C.r:C.w,w?3:6,C.sh);if(winT>1.5)drawC(w?'EVERY GUARD WAS CAUGHT':'THE GUARDS MADE IT TO MORNING',Math.round(H/2+22),C.y,1);hudFlush();
 if(winT>2.5&&!overlayShown){overlayShown=true;$('winTip').textContent=w?'Showtime is over. See you next shift.':'Back on stage until tonight.';netEndButtons('win');showOv('win',true);}}
