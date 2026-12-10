/* ================= EVENT PROPS ================= */
// Models for the night events and tapes. They are built here, with the rest of the props, before the mesh buffers are uploaded.
// a chair "audience" lined up in the west hall, facing the office (night 3)
const AUD=[];
function buildAudience(){for(let i=0;i<4;i++){const n=nd(D(g=>{g.tex('woodp').box(0,0.22,0,0.3,0.04,0.3,[.5,.36,.22]).box(0,0.48,-0.13,0.3,0.5,0.04,[.46,.33,.2]);for(const[sx,sz]of[[-0.12,-0.12],[0.12,-0.12],[-0.12,0.12],[0.12,0.12]])g.box(sx,0.1,sz,0.03,0.2,0.03,[.4,.28,.18]);
  g.tex('white').box(0,0.62,-0.105,0.16,0.07,0.01,[.9,.85,.7]);}),[0,0,0],[0,0,0]);n.hide=true;AUD.push(n);PROPN.push(n);}}
// ---- collectible tapes ----
const TAPES=[
 {n:1,x:16.6,y:15.35,h:0.94,lines:["TAPE 1. HAROLD GRINWELL, MAINTENANCE LOG. MARCH 3, 1983.","THE BAND IS FINISHED. GUS, OPHELIA, AND MY PRIDE AND JOY, MR. GRIN. THE KIDS ARE GOING TO LOVE THEM.","I CAST MR. GRIN'S FACE FROM MY OWN. CALL IT VANITY. HE SMILES BETTER THAN I DO."]},
 {n:2,x:3.3,y:1.55,h:0.03,lines:["TAPE 2. JUNE 1985.","GUS KEEPS WALKING OFF THE STAGE AFTER CLOSING. HIS PROGRAM SAYS 'FIND THE BIRTHDAY KID'. I NEVER WROTE THAT.","I TOLD THE NIGHT STAFF TO KEEP THEIR LIGHTS LOW AND THEIR FEET QUIET. HE CAN'T SEE WELL IN THE DARK."]},
 {n:3,x:29.5,y:11.5,h:0.03,lines:["TAPE 3. NOVEMBER 1986.","OPHELIA'S EYE CRACKED DURING A SHOW. SHE FROZE THE MOMENT A CHILD LOOKED AT HER.","SHE ONLY MOVES WHEN NOBODY IS WATCHING. LIKE SHE'S SHY. LIKE SHE'S HIDING SOMETHING."]},
 {n:3,x:4.5,y:11.6,h:0.03,lines:["TAPE 4. MAY 1987.","THE INCIDENT. I WON'T SAY IT ON TAPE. MR. GRIN IS OFF THE STAGE FOR GOOD.","THE COMPANY WANTS HIM SCRAPPED. I CAN'T DO IT. NOT WITH MY FACE ON HIM."]},
 {n:4,x:2.6,y:21.5,h:0.03,lines:["TAPE 5. JULY 1987.","I'VE BEEN STAYING LATE TO FIX HIM. HE HUMS WHILE I WORK. THE SAME SONG THE MUSIC BOX PLAYS.","THE LIGHT HURTS HIS EYES. HOLD IT ON HIS SMILE AND HE SCREAMS AND GOES AWAY. BUT HE ALWAYS COMES BACK."]},
 {n:5,x:29.4,y:1.5,h:0.03,lines:["TAPE 6. AUGUST 1987.","THE NEW NIGHT GUARD, DALE, ASKED WHO KEEPS CALLING THE OFFICE AT MIDNIGHT. I SAID NOBODY. HE PLAYED ME THE ANSWERING MACHINE.","IT WAS MY VOICE."]},
 {n:5,x:28.5,y:21.55,h:0.03,lines:["TAPE 7. SEPTEMBER 1987.","I CAN'T FEEL MY HANDS ANYMORE. MR. GRIN DOESN'T NEED ME TO FIX HIM NOW. HE SAYS HE'LL FIX ME.","IF ANYONE FINDS THESE: DON'T STAY PAST SIX. AND DON'T LET HIM SMILE AT YOU."]},
 {n:6,x:15.5,y:1.5,h:0.03,lines:["TAPE 8. NO DATE.","HI, NEW HIRE. YOU'VE BEEN SUCH A GOOD LISTENER.","THE BAND NEEDS ONE MORE MEMBER BEFORE THE LAST SHOW. COME AND FIND ME AFTER CLOSING. I'LL BE SMILING."]}];
const tapeHave=i=>((store.tapes||0)>>i)&1,tapeCount=()=>TAPES.reduce((s,_,i)=>s+tapeHave(i),0);
function buildTapes(){TAPES.forEach((t,i)=>{t.node=nd(D(g=>{g.tex('white').box(0,0.012,0,0.1,0.022,0.064,[.06,.06,.07]).box(0,0.0235,0,0.07,0.002,0.03,[.85,.8,.62],0.35).box(-0.018,0.024,0,0.012,0.002,0.012,[.12,.12,.12]).box(0.018,0.024,0,0.012,0.002,0.012,[.12,.12,.12]);}),[t.x,0,t.y],[0,0.4+i,0]);
  t.glint=nd(D(g=>{g.tex('white').box(0,0.035,0,0.02,0.02,0.02,[1,1,.9],1.8);}),[t.x+0.03,0,t.y]);t.glint.tint=[1,1,1,0];t.node.hide=t.glint.hide=true;PROPN.push(t.node,t.glint);});}
// Mr. Grin's APPLAUSE signs (beside the stage banner, and small on the office wall) and the puppet rig in the passage
// behind the stage (see MR. GRIN). The signs and the rig's bulbs glow through their tint.
const APPLAUSE=[],RIG={x:9.6,y:2.0,bulbs:[]};
function buildGrinProps(){
 for(const[x,y,z,sc]of[[13.35,1.83,5.115,1],[16.0,1.45,19.035,0.5]]){const w=0.7*sc,h=0.22*sc;
  const n=nd(D(g=>{g.tex('white').box(0,0,0,w+0.04*sc,h+0.04*sc,0.05,[.07,.05,.05]);g.tex('applause').quad([-w/2,-h/2,0.027],[w/2,-h/2,0.027],[w/2,h/2,0.027],[-w/2,h/2,0.027],[1,1,1],0,null,[0,0,1],[[0,0],[1,0],[1,1],[0,1]]);}),[x,y,z]);
  n.tint=[1,1,1,0];APPLAUSE.push(n);PROPN.push(n);}
 // the rig: a panel of levers on the passage's north wall, strings running up into the ceiling, five tension bulbs
 const rg=nd(D(g=>{const M=[.36,.34,.32];g.tex('metalp').box(0,1.0,0.04,0.78,0.56,0.08,M).box(0,0.6,0.12,0.7,0.06,0.16,[.3,.28,.26]);
  for(const dx of[-0.24,0,0.24])g.box(dx,0.66,0.2,0.04,0.12,0.04,[.55,.55,.56]).box(dx,0.73,0.22,0.06,0.04,0.06,[.7,.12,.1]);
  g.tex('white');for(const dx of[-0.3,-0.15,0,0.15,0.3])g.tube([[dx,1.28,0.04],[dx*1.1,1.6,0.06]],[0.004,0.004],3,[.82,.8,.72]);
  g.tex('card').box(0,1.12,0.085,0.5,0.12,0.005,[1,1,1]);}),[RIG.x,0,RIG.y]);PROPN.push(rg);
 for(let i=0;i<5;i++){const b=nd(D(g=>{g.tex('white').sph(0,0,0,0.022,0.022,0.022,5,4,[1,.2,.1],0.15);}),[RIG.x-0.24+i*0.12,0.88,RIG.y+0.09]);b.tint=[1,1,1,0];RIG.bulbs.push(b);PROPN.push(b);}}
buildAudience();buildTapes();buildGrinProps();
