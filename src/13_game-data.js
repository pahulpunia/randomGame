/* ================= GAME DATA ================= */
const HOUR=60;
const NIGHTS=[null,
 {gus:{start:0,call:20,calm:60,walk:1.21,chase:2.26,lurk:[3.6,5.0]},oph:{start:120,interval:4.2},grin:{start:185,speed:0.58},drain:0.09},
 {gus:{start:30,call:8,calm:40,walk:1.35,chase:2.48,lurk:[3.1,4.4]},oph:{start:70,interval:3.4},grin:{start:125,speed:0.66},drain:0.1},
 {gus:{start:18,call:4,calm:25,walk:1.47,chase:2.69,lurk:[2.7,3.9]},oph:{start:40,interval:2.8},grin:{start:80,speed:0.75},drain:0.11},
 {gus:{start:0,walk:1.6,chase:2.91,lurk:[2.3,3.4]},oph:{start:25,interval:2.3},grin:{start:50,speed:0.84},drain:0.12},
 {gus:{start:0,walk:1.75,chase:3.14,lurk:[2.0,3.0]},oph:{start:12,interval:1.9},grin:{start:30,speed:0.93},drain:0.13},
 {gus:{start:0,walk:1.94,chase:3.36,lurk:[1.7,2.6]},oph:{start:0,interval:1.5},grin:{start:12,speed:1.05},drain:0.14},
 {gus:{start:0,walk:2.0,chase:3.4,lurk:[1.5,2.4]},oph:{start:0,interval:1.35},grin:{start:6,speed:1.12},drain:0.15}];
const SECRET_END="Harold Grinwell cast Mr. Grin's face from his own. In 1987 he stayed late to fix him, and he never went home. The voice on the phone was his, all along. Grinwell's was torn down on October 19, 1992. The demolition crew never found the mascots' heads. Thanks for playing.";
const MSGS={
 1:[[7,"HEY, NEW HIRE. WELCOME TO GRINWELL'S. YOUR JOB IS SIMPLE: MAKE IT TO 6 AM."],[15,"THE MASCOTS GET... RESTLESS AFTER CLOSING. AND DON'T TOUCH THEM. EVER."],[23,"GUS WANDERS. IF HE SEES YOU, HE CHARGES. KILL YOUR LIGHT AND HIDE, OR SHUT A DOOR."],[32,"THE CAMERAS ONLY WORK FROM THE OFFICE. DOORS AND CAMERAS EAT POWER, SO BE CAREFUL."],[41,"ONE MORE THING. IF YOU EVER HEAR BREATHING ON THIS LINE, HANG UP AND DON'T-",{cut:true}],['oph',"OPHELIA IS AWAKE. SHE ONLY MOVES WHEN NOBODY IS WATCHING. SO... KEEP WATCHING."],['grin',"SEE THE APPLAUSE SIGN LIGHT UP? MR. GRIN IS HIDING. FIND HIS SMILE WITH YOUR LIGHT, OR ON CAMERA, BEFORE IT GOES OUT."],['pup',"IF THE BAND STARTS MOVING LIKE PUPPETS, HE'S PULLING THE STRINGS. CUT THEM AT THE RIG BEHIND THE STAGE."],['pow',"POWER LOW? THE GENERATOR IS OFF THE WEST HALL. IT'S LOUD THOUGH. REAL LOUD."]],
 2:[[7,"NIGHT TWO. THEY'RE MORE ACTIVE TONIGHT. PROBABLY THE HUMIDITY."],[16,"TIP: OPHELIA FREEZES ON CAMERA TOO. USE THAT."],['grin',"THERE'S THE APPLAUSE SIGN. HE WANTS TO PLAY AGAIN. GO FIND HIM."],['pup',"STRINGS ON THE BAND AGAIN. THE RIG IS IN THE PASSAGE BEHIND THE STAGE."],['pow',"GENERATOR. WEST HALL. YOU REMEMBER."]],
 3:[[7,"NIGHT THREE. IF YOU HEAR CLATTERING BEHIND YOU... TURN AROUND. SLOWLY."],[17,"AND DON'T STARE AT THE POSTERS TOO LONG."]],
 4:[[7,"HELLO? HELLO. YOU'RE NOT DALE.",{style:'other'}],[15,"DALE DOESN'T WORK HERE ANYMORE. NOBODY ANSWERS THIS PHONE BUT ME.",{style:'other'}],[25,"KEEP SMILING, NEW HIRE. THE BAND LIKES YOU.",{style:'other'}]],
 5:[[7,"NIGHT FIVE. LAST ONE THIS WEEK. THEY KNOW YOUR FACE BY NOW."]],
 6:[[7,"WHY ARE YOU STILL HERE? NOBODY IS SCHEDULED TONIGHT."],[19,"...WHO LET YOU IN?"],[28,"LISTEN TO ME. GET OUT OF THE BUILDING BEFORE HE-",{cut:true}]],
 7:[[6,"YOU FOUND ALL OF MY TAPES.",{style:'other'}],[13,"THEN YOU KNOW WHO I AM. AND YOU KNOW WHAT I WANT.",{style:'other'}],[22,"ONE LAST SHOW. THE WHOLE BAND IS AWAKE TONIGHT.",{style:'other'}]]};
const WAYPOINTS=[[15.5,3.5],[10,6.5],[21,6.5],[15.5,9.5],[15.5,12.5],[3,9.5],[28,9],[26,2],[5,2],[11.5,16],[19.5,16],[5,19],[25,19],[15.5,16],[12.5,21.5],[19.5,21.5]];
const CAMS=[
 {n:'SHOW STAGE',x:15.5,y:8.35,h:1.55,p:-0.07,a:-Math.PI/2,sw:0.3},{n:'DINING AREA',x:24.7,y:13.7,h:1.85,p:-0.3,a:-2.5,sw:0.3},{n:'PRIZE ARCADE',x:5.7,y:12.7,h:1.42,p:-0.3,a:-2.3,sw:0.3},
 {n:'BACKSTAGE',x:8.7,y:3.7,h:1.42,p:-0.3,a:-2.7,sw:0.25},{n:'KITCHEN',x:26.3,y:12.7,h:1.42,p:-0.3,a:-0.8,sw:0.3},{n:'RESTROOMS',x:30.7,y:3.7,h:1.42,p:-0.3,a:-2.75,sw:0.25},
 {n:'WEST HALL',x:12.0,y:14.2,h:1.42,p:-0.22,a:Math.PI/2,sw:0.12},{n:'EAST HALL',x:20.0,y:14.2,h:1.42,p:-0.22,a:Math.PI/2,sw:0.12},{n:'GENERATOR',x:9.7,y:16.3,h:1.42,p:-0.32,a:2.36,sw:0.3}];
const KNAME={gus:'GUS',oph:'OPHELIA',grin:'MR. GRIN'};
const TIPS={gus:"Gus spots you easily in light or with your flashlight on. Turn it off and keep to the dark, and shut the door while he waits in the doorway.",
 oph:"Ophelia can't move while you watch her, in person or on camera. If you hear clattering, turn around and find her.",
 grin:"When the APPLAUSE sign lights up, Mr. Grin is hiding somewhere. Find him before it goes out: hold your flashlight on his smile, or keep him on a camera. If you can't, shut both office doors.",
 touch:"The mascots are dangerous even when they're standing still. Don't walk into them."};
const MBOX=[[76,2],[81,1],[83,1],[84,2],[83,1],[81,1],[80,2],[76,2],[77,1],[76,1],[74,1],[72,1],[71,2],[69,3],[0,2]];
const STAM_MAX=3.5,PR=0.22;
