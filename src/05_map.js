/* ================= MAP ================= */
const MW=32,MH=24,NT=MW*MH,WALL_H=1.6,EYE=1.0,STAGE_H=0.32;
const MAP=new Uint8Array(NT).fill(255),ROOM=new Int8Array(NT).fill(-1),FLR=new Uint8Array(NT),FH=new Float32Array(NT);
const R_STAGE=0,R_DINING=1,R_BACK=2,R_ARCADE=3,R_KITCHEN=4,R_REST=5,R_WHALL=6,R_EHALL=7,R_OFFICE=8,R_GEN=9,R_STORE=10,R_CLOSET=11;
const T_DOOR=7,T_WIN=9;
function carve(x0,y0,x1,y1,room,fl){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*MW+x;MAP[i]=0;ROOM[i]=room;FLR[i]=fl;}}
carve(11,1,20,4,R_STAGE,4);carve(7,5,24,13,R_DINING,0);carve(2,1,8,3,R_BACK,1);carve(9,2,10,2,R_BACK,1);
carve(1,6,5,12,R_ARCADE,3);carve(6,8,6,10,R_ARCADE,3);carve(26,6,30,12,R_KITCHEN,2);carve(25,9,25,9,R_KITCHEN,2);
carve(22,1,30,3,R_REST,2);carve(23,4,23,4,R_REST,2);carve(11,14,12,22,R_WHALL,0);carve(19,14,20,22,R_EHALL,0);
carve(14,19,17,22,R_OFFICE,3);carve(14,15,17,17,R_CLOSET,1);carve(13,16,13,16,R_CLOSET,1);
carve(2,16,9,22,R_GEN,1);carve(10,18,10,18,R_GEN,1);carve(22,16,29,22,R_STORE,1);carve(21,18,21,18,R_STORE,1);
const CH=new Float32Array(NT).fill(WALL_H);
for(let i=0;i<NT;i++){if(ROOM[i]===R_STAGE){FH[i]=STAGE_H;CH[i]=2.4;}else if(ROOM[i]===R_DINING)CH[i]=2.0;if(MAP[i]===255)MAP[i]=1;}
const DOORS=[{x:13,y:21,ox:12,oy:21,open:1,target:1,shake:0},{x:18,y:21,ox:19,oy:21,open:1,target:1,shake:0}];
const DOORMAP=new Array(NT).fill(null);
for(const d of DOORS){const i=d.y*MW+d.x;MAP[i]=T_DOOR;DOORMAP[i]=d;ROOM[i]=R_OFFICE;FLR[i]=0;}
for(const[x,y]of[[13,20],[18,20]]){const i=y*MW+x;MAP[i]=T_WIN;ROOM[i]=R_OFFICE;FLR[i]=0;}
const isOpen=i=>{const c=MAP[i];return c===0||c===T_DOOR||c===T_WIN;};
const FLOORS=[];for(let i=0;i<NT;i++)if(MAP[i]===0)FLOORS.push(i);
const inOffice=(x,y)=>x>=14&&x<18&&y>=19&&y<23;
const BLOCK=new Uint8Array(NT),COLL=[];
function addBox(x0,z0,x1,z1,blk){COLL.push({x0,z0,x1,z1});if(blk)for(let ty=Math.floor(z0);ty<=Math.floor(z1);ty++)for(let tx=Math.floor(x0);tx<=Math.floor(x1);tx++){const ox=Math.min(x1,tx+1)-Math.max(x0,tx),oz=Math.min(z1,ty+1)-Math.max(z0,ty);if(ox>0.45&&oz>0.45&&tx>=0&&ty>=0&&tx<MW&&ty<MH)BLOCK[ty*MW+tx]=1;}}
