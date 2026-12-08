/* ================= GAME DATA ================= */
const HOUR=60;
// Who is awake each night: Gus and Ophelia from night 1, Mr. Grin joins on night 2 and Noodles on night 3.
// start: seconds after midnight (1e9 = not tonight). Ophelia: fear = seconds of torchlight that scare her off,
// peck = seconds she pecks at a shut door, pc = power each peck costs, swoop = how far she can swoop at you (0 = never),
// quiet = share of her hops that make no sound. Noodles: dwell = seconds at a vent, speed = metres a second through
// the ducts, grace = seconds before he forces the office vent open, hold = seconds you must hold it shut,
// aggr = how often he heads straight for you, cool = rest after you beat him, peek = chance he hangs out of a vent.
const NIGHTS=[null,
 {gus:{start:0,call:8,calm:20,walk:1.32,chase:2.26,rest:[30,45],lurk:[3.6,5.0]},oph:{start:90,interval:3.6,fear:1.0,peck:5.5,pc:0.25,swoop:0,quiet:0},grin:{start:1e9,speed:0.58},noo:{start:1e9},drain:0.11},
 {gus:{start:20,call:4,calm:12,walk:1.46,chase:2.48,rest:[25,38],lurk:[3.1,4.4]},oph:{start:55,interval:3.0,fear:1.15,peck:5.0,pc:0.28,swoop:3.2,quiet:0},grin:{start:125,speed:0.66},noo:{start:1e9},drain:0.12},
 {gus:{start:10,call:2,calm:6,walk:1.57,chase:2.69,rest:[20,32],lurk:[2.7,3.9]},oph:{start:32,interval:2.5,fear:1.3,peck:4.6,pc:0.3,swoop:3.6,quiet:0.2},grin:{start:80,speed:0.75},noo:{start:90,dwell:[7,12],speed:1.1,grace:6.0,hold:2.8,aggr:0.68,cool:[25,35],peek:0.45},drain:0.13},
 {gus:{start:0,walk:1.67,chase:2.91,rest:[17,27],lurk:[2.3,3.4]},oph:{start:20,interval:2.1,fear:1.45,peck:4.2,pc:0.33,swoop:4.0,quiet:0.3},grin:{start:50,speed:0.84},noo:{start:60,dwell:[6,11],speed:1.25,grace:5.3,hold:3.1,aggr:0.75,cool:[20,30],peek:0.45},drain:0.14},
 {gus:{start:0,walk:1.82,chase:3.14,rest:[14,23],lurk:[2.0,3.0]},oph:{start:10,interval:1.8,fear:1.6,peck:3.9,pc:0.36,swoop:4.3,quiet:0.4},grin:{start:30,speed:0.93},noo:{start:40,dwell:[5,9],speed:1.38,grace:4.7,hold:3.4,aggr:0.8,cool:[16,26],peek:0.5},drain:0.15},
 {gus:{start:0,walk:1.94,chase:3.36,rest:[12,20],lurk:[1.7,2.6]},oph:{start:0,interval:1.5,fear:1.8,peck:3.6,pc:0.4,swoop:4.6,quiet:0.5},grin:{start:12,speed:1.05},noo:{start:25,dwell:[5,9],speed:1.45,grace:4.2,hold:3.7,aggr:0.8,cool:[13,22],peek:0.5},drain:0.16},
 {gus:{start:0,walk:2.0,chase:3.4,rest:[10,17],lurk:[1.5,2.4]},oph:{start:0,interval:1.35,fear:1.9,peck:3.4,pc:0.42,swoop:4.8,quiet:0.5},grin:{start:6,speed:1.12},noo:{start:12,dwell:[4,8],speed:1.55,grace:3.8,hold:3.9,aggr:0.85,cool:[11,18],peek:0.55},drain:0.17}];
const SECRET_END="Harold Grinwell cast Mr. Grin's face from his own. In 1987 he stayed late to fix him, and he never went home. The voice on the phone was his, all along. Grinwell's was torn down on October 19, 1992. The demolition crew never found the mascots' heads. Thanks for playing.";
// The phone calls. A number is seconds after midnight; a word waits for something to happen (see updatePlay), and those
// lines play as short check-in calls. style 'other' is the other voice on the line. cut: the line goes dead mid-word.
const MSGS={
 1:[[7,"HELLO? HEY, NEW HIRE. WELCOME TO GRINWELL'S. I RUN THE DAY SHIFT. YOUR JOB IS SIMPLE: MAKE IT TO 6 AM."],
  [16,"THE MASCOTS WANDER AROUND AT NIGHT. IT'S A... SOFTWARE THING. JUST DON'T LET THEM TOUCH YOU."],
  [25,"GUS IS THE GOAT. IF HE SPOTS YOU, HE CHARGES. KILL YOUR FLASHLIGHT AND STAY IN THE DARK, OR SHUT A DOOR ON HIM."],
  [35,"DOORS AND CAMERAS EAT POWER, AND THE CAMERAS ONLY WORK FROM THE OFFICE. OKAY. I'LL CALL IF I THINK OF ANYTHING."],
  ['oph',"ME AGAIN. OPHELIA'S UP. THE OWL. SHE ONLY MOVES WHEN NOBODY'S LOOKING AT HER, SO... KEEP LOOKING."],
  ['peck',"THAT TAPPING? SHE'S AT YOUR DOOR. KEEP IT SHUT AND SHE'LL GET BORED AND FLY OFF. SHE HATES BRIGHT LIGHT, TOO."],
  ['pow',"QUICK ONE: IF YOUR POWER GETS LOW, THE GENERATOR OFF THE WEST HALL RUNS ON GAS. THERE ARE CANS LYING AROUND. GRAB ONE AND POUR IT IN."]],
 2:[[7,"HEY, YOU CAME BACK. GOOD. THEY'RE A LITTLE MORE ACTIVE TONIGHT. PROBABLY THE HUMIDITY."],
  [16,"TIP FOR OPHELIA: SHE FREEZES ON CAMERA TOO. YOU DON'T HAVE TO STAND THERE STARING AT HER ALL NIGHT."],
  ['grin',"SEE THE APPLAUSE SIGN LIT UP? THAT'S MR. GRIN. HE WANTS TO PLAY HIDE AND SEEK. FIND HIS SMILE WITH YOUR LIGHT OR ON A CAMERA BEFORE THE SIGN GOES OUT."],
  ['pup',"IF THE BAND STARTS JERKING AROUND LIKE PUPPETS, HE'S PULLING THEIR STRINGS. THERE'S A RIG BEHIND THE STAGE. CUT THEM."],
  ['pow',"GENERATOR, WEST HALL. GAS CANS. YOU REMEMBER."]],
 3:[[7,"NIGHT THREE. QUICK ONE TONIGHT, I'VE GOT A LOT ON MY PLATE."],
  [14,"IF YOU HEAR CLATTERING BEHIND YOU, TURN AROUND. AND DON'T STARE AT THE POSTERS TOO LONG. DON'T ASK WHY."],
  ['noo',"HEAR SOMETHING SLIDING AROUND IN THE CEILING? THAT'S NOODLES. HE GOT INTO THE VENTS IN '86 AND WE NEVER GOT HIM OUT."],
  ['noopush',"IF THE VENT OVER YOUR HEAD STARTS RATTLING, GRAB THE HANDLE AND HOLD IT SHUT. DON'T LET GO UNTIL HE GIVES UP."],
  ['noopeek',"AND IF HE'S HANGING OUT OF A VENT, DON'T WALK UNDER HIM. A LITTLE LIGHT IN HIS EYES SENDS HIM BACK UP."],
  ['grin',"APPLAUSE SIGN'S ON. YOU KNOW THE DRILL."]],
 4:[[7,"HEADS UP BEFORE YOU START: THE AC IN THE OFFICE IS BUSTED. REPAIR GUY CAN'T COME TILL MONDAY."],
  [16,"SO DON'T KEEP BOTH DOORS SHUT TOO LONG, OR YOU'LL RUN OUT OF AIR IN THERE. IF THINGS START GOING DARK, OPEN ONE UP."],
  [32,"HELLO? HELLO. YOU'RE NOT DALE.",{style:'other'}],[40,"DALE DOESN'T WORK HERE ANYMORE. NOBODY ANSWERS THIS PHONE BUT ME.",{style:'other'}],[50,"KEEP SMILING, NEW HIRE. THE BAND LIKES YOU.",{style:'other'}]],
 5:[[7,"NIGHT FIVE. LAST ONE THIS WEEK. BAD NEWS: THE AC'S GOTTEN WORSE. IT'S LIKE AN OVEN IN THAT OFFICE."],
  [17,"WHEN IT GETS HOT, RUN THE LITTLE FAN ON THE DESK. IT EATS POWER, THOUGH, SO SHUT IT OFF WHEN YOU CAN."],
  [28,"AND LISTEN... SOMEBODY'S BEEN CALLING THIS LINE AT NIGHT. IF IT ISN'T ME ON THE PHONE, HANG UP."]],
 6:[[7,"WHY ARE YOU STILL HERE? NOBODY IS SCHEDULED TONIGHT."],[17,"...WHO LET YOU IN?"],[26,"LISTEN TO ME. GET OUT OF THE BUILDING BEFORE HE-",{cut:true}]],
 7:[[6,"YOU FOUND ALL OF MY TAPES.",{style:'other'}],[13,"THEN YOU KNOW WHO I AM. AND YOU KNOW WHAT I WANT.",{style:'other'}],[22,"ONE LAST SHOW. THE WHOLE BAND IS AWAKE TONIGHT.",{style:'other'}],
  [31,"MY MUSIC BOX IS ON YOUR DESK. KEEP IT WOUND. THE BAND BEHAVES AS LONG AS THE SONG PLAYS.",{style:'other'}]]};
// Night 6: Harold keeps ringing the office (25f_phone-mbox.js). Answer and he says the next of these; let the first
// call ring out and he says HMISS. Night 7: SHOWTIME is what he says when the music box runs down.
const HCALLS=["EVERY TIME THIS PHONE RINGS, THE BAND COMES TO SEE WHO'S CALLING. SO PICK UP FASTER.",
 "THERE YOU ARE. I WAS STARTING TO THINK YOU'D GONE HOME.","DALE USED TO LET IT RING TOO. DALE DOESN'T WORK HERE ANYMORE.",
 "I SAW YOU ON THE CAMERAS. YOU LOOK TIRED, NEW HIRE.","ALMOST SIX. THE BAND CAN'T WAIT TO MEET YOU.","STILL THERE? GOOD. KEEP SMILING."];
const HMISS="YOU CAN'T IGNORE ME, NEW HIRE. THEY HEARD IT TOO.";
const SHOWTIME="SHOWTIME.";
// Gus's broken voice box: now and then, while he roams near you, one of these crackles out of the dark (25_update.js)
const GUSBOX=["HAPPY BIRTHDAY!","WHO'S THE BIRTHDAY KID?","LET'S PARTY!","SMILE FOR THE CAMERA!","IT'S TIME FOR CAKE!"];
const WAYPOINTS=[[15.5,3.5],[10,6.5],[21,6.5],[15.5,9.5],[15.5,12.5],[3,9.5],[28,9],[26,2],[5,2],[11.5,16],[19.5,16],[5,19],[25,19],[15.5,16],[12.5,21.5],[19.5,21.5]];
const CAMS=[
 {n:'SHOW STAGE',x:15.5,y:8.35,h:1.55,p:-0.07,a:-Math.PI/2,sw:0.3},{n:'DINING AREA',x:24.7,y:13.7,h:1.85,p:-0.3,a:-2.5,sw:0.3},{n:'PRIZE ARCADE',x:5.7,y:12.7,h:1.42,p:-0.3,a:-2.3,sw:0.3},
 {n:'BACKSTAGE',x:8.7,y:3.7,h:1.42,p:-0.3,a:-2.7,sw:0.25},{n:'KITCHEN',x:26.3,y:12.7,h:1.42,p:-0.3,a:-0.8,sw:0.3},{n:'RESTROOMS',x:30.7,y:3.7,h:1.42,p:-0.3,a:-2.75,sw:0.25},
 {n:'WEST HALL',x:12.0,y:14.2,h:1.42,p:-0.22,a:Math.PI/2,sw:0.12},{n:'EAST HALL',x:20.0,y:14.2,h:1.42,p:-0.22,a:Math.PI/2,sw:0.12},{n:'GENERATOR',x:9.7,y:16.3,h:1.42,p:-0.32,a:2.36,sw:0.3}];
const KNAME={gus:'GUS',oph:'OPHELIA',grin:'MR. GRIN',noo:'NOODLES'};
const TIPS={gus:"Gus spots you easily in light or with your flashlight on. Turn it off and keep to the dark, and shut the door while he waits in the doorway.",
 oph:"Ophelia can't move while you watch her, in person or on camera. If you hear clattering or wings behind you, turn around. Tapping on a door means she's right outside it: keep it shut and she flies off. Hold your light on her face to scare her away.",
 noo:"Noodles crawls through the ceiling vents. When the vent in the office rattles, hold its handle until he gives up. Don't walk under a vent he's hanging out of; a bit of light in his eyes sends him back up.",
 grin:"When the APPLAUSE sign lights up, Mr. Grin is hiding somewhere. Find him before it goes out: hold your flashlight on his smile, or keep him on a camera. If you can't, shut both office doors.",
 air:"The AC is broken. Shutting both office doors uses up the air: when the picture starts closing in, open a door for a few seconds.",
 heat:"The office heats up from night 5. When the picture starts to shimmer, run the desk fan, then switch it off again to save power.",
 phone:"On night 6 the office phone keeps ringing, and every ring draws the mascots to the office. Answer it at the desk, or let it ring while you're somewhere else and use it as a lure.",
 mbox:"On night 7 Harold's music box sits on the office desk. Hold USE on it to keep it wound. If the song stops, the whole band comes for you until you wind it past halfway.",
 touch:"The mascots are dangerous even when they're standing still. Don't walk into them."};
const MBOX=[[76,2],[81,1],[83,1],[84,2],[83,1],[81,1],[80,2],[76,2],[77,1],[76,1],[74,1],[72,1],[71,2],[69,3],[0,2]];
const STAM_MAX=3.5,PR=0.22;
