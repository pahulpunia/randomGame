/* ================= STATE ================= */
let STATE='boot',paused=false;
let NIGHT=1,NC=NIGHTS[1],gameT=0;
const P={x:16,y:21.4,a:-Math.PI/2,pitch:0,fy:0,bob:0,bobY:0,flash:true,cams:false,cam:0,stam:STAM_MAX,exh:false,crank:false,mv:0,noise:0};
let ANIMS=[],GUS,OPH,GRIN,NOO,curFlash=0,killerA=null;
let INTER=null,NEV=null,msgQ=[],msgCur=null,toast=null,callEnd=-1,fanOn=true;
let jsT=0,killer='gus',killCause='gus',deadT=0,winT=0,introT=0,overlayShown=false;
let glitch=0,hall=null,hallT=30,posterCreepy=0,camStatic=0,tabletT=0,shake=0,heartT=0,redPulse=0,ambT=8,genNoiseT=0;
function makeAnims(){
 const base=(id,x,y,headY)=>({id,x,y,vy:FH[Math.floor(y)*MW+Math.floor(x)],headY,state:'off',path:[],timer:0,stepAcc:0,face:Math.PI/2,frame:0,variant:0,obs:false,lit:false,hidden:false,ignoreUntil:0,bleatCD:0,lost:0,repath:0,lkx:x,lky:y,lurked:false,lurkDoor:null,lurkDur:4,lurkV:0,bdoor:null,bangT:0,bangPh:9,bangArm:0,ox:0,oz:0,glow:0,tyaw:0,tpitch:0,track:false,myaw:0,settle:0,stepT:1,snap:true,unseen:0,moveT:0,blockT:0,burn:0,noteT:0,mi:0,jit:0,moving:false,wasObs:false,jumped:false,wph:0,twT:0,twA:0,mdl:MODELS[id]});
 GUS=base('gus',13.6,2.7,1.3);OPH=base('oph',17.8,2.7,1.4);GRIN=base('grin',3.0,2.0,1.38);
 // Noodles lives in the ceiling vents (see NOODLES); g = the vent he's at, ng = the one he's crawling to
 NOO=base('noo',VENTS[0].x,VENTS[0].y,1.05);Object.assign(NOO,{hidden:true,g:0,ng:0,prog:0,dur:1,drop:0,push:0,res:0,fear:0,under:0,route:[],rest:0,last:-1,peeked:false,scared:false,rattleT:0,slT:0});
 ANIMS=[GUS,OPH,GRIN,NOO];}
makeAnims();
