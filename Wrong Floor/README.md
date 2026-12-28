# Wrong Floor

First-person 3D horror on [three.js](https://threejs.org) (`libs/three`, the global build). You leaned on a wall that
wasn't there and fell into endless damp yellow rooms. On every floor: get the exit working (find the fuses and fit them
in the fuse box by it; on the bottom floor open the valves instead) and go through before the Tenant (the tall thing
that lives here) gets you. Every exit leads one floor further down; the lift at the bottom goes up. Every floor is a new layout each time you play it. Play it alone or with up to
three friends online (*Play together*, below). An original game: its own
creature, names, notes and levels. The props are [Poly Haven](https://polyhaven.com) models and the sounds are
[OpenGameArt](https://opengameart.org) recordings, all CC0: who made them is in [CREDITS.md](CREDITS.md).

| | Computer | Phone |
| --- | --- | --- |
| Look | mouse (click the view if it lets go) | right thumb |
| Walk, run | WASD or arrows, Shift | left thumb, push to the edge to run |
| Crouch | C | arrow button |
| Peek round a corner | hold Q (left) or E (right) | hold the ◀ / ▶ buttons |
| Chalk an arrow on the floor | G | pencil button |
| Phone light | F | phone button |
| Use, read, drink | E (or Space): E uses what's in front of you rather than peeking | hand button |
| Turn a valve (Floor −2) | hold E (or Space) on it | hold the hand button |
| Pause | Esc or P | pause button |
| Skip a scene | Space, Enter or Esc | Skip button |
| Watch someone else (playing together, once you're taken or through) | click or E | tap |

*Controls* on the title screen and in the pause menu lists them all in the game.

## The story, in scenes

`src/scenes.js` plays them in hand-built places (`src/sets.js`), with typed captions; all can be skipped.

- **The opening** (on *Go in* / *Start again*): Thursday, 11:52 pm, your desk on the fourth floor of an office, the city
  through the windows. Your phone buzzes; you walk through the dark office to the lifts; the lift is taking its time;
  you lean back against the wall opposite, and it isn't there. You wake on the wet carpet of Floor 0.
- **Floor 0 to −1**: the exit opens on a stairwell that only goes down. Look back up it at the bottom.
- **Floor −1 to −2**: the lift down. Something lands on its roof.
- **The ending**: the lift up from Floor −2 goes past every floor there is and opens on the roof of a car park at night,
  in the rain. Your time and best escape come up over the sky.

## The floors

| Floor | To find | What's different |
| --- | --- | --- |
| **Floor 0**, The Yellow Rooms | 3 fuses | Wallpaper, wet carpet, humming panels, open plan with pillars and freestanding walls. One Tenant. |
| **Floor −1**, The Lower Car Park | 4 fuses | Dark: your phone's light matters and its battery runs down (power banks charge it). Puddles splash loudly. Crouch behind cars to hide. |
| **Floor −2**, The Pipeworks | 4 valves | Narrow maze of block walls and pipes, caged bulbs. Steam vents scream now and then and cover your footsteps. Two Tenants. The lift runs on the water in the pipes: no fuses, but four valves on the walls, each a red wheel on a pipe. Hold E on one for about 3 s to open it; every push on the wheel groans and the Tenants hear it (much less while a vent is roaring nearby). A shut valve hisses and steams a little, so you can find it, and a gauge by the lift counts the open ones. |

All the numbers per floor are in `FLOORS` in `src/core.js` (size, lights, fog, how fast it chases, grace period, how fast
calm and battery drain, how many coolers, banks and decoy boxes, `valves` instead of `fuses`), and `VALVE_TURN` (how long
a valve takes).

## Playing together

*Play together* on the title screen: put in your name, then **Make a room** (you get a four-letter code and a link to
send) or type a friend's code and **Join**. Up to four. Whoever made the room is the host: they press **Start** when
everyone's in, and their difficulty setting is the one used. While a room is open it's listed on the site's home
screen (*Playing now*) as Wrong Floor; its **Join** button, a signed-in friend's, and the room's own link
(`?join=CODE&game=coop`) all go straight into the room, past the menu. (An older `?room=CODE` link fills in the code.)

- Everyone is on the same floor (the same layout), starting side by side. You see each other (a body, a name tag, the
  phone's light, which lights the walls for everyone near it) and hear each other's footsteps where they are. The crew
  list at the top left shows who's still going.
- **Fuses are the team's**: one picked up is gone for everyone, and whoever reaches the fuse box fits every fuse any
  of you is carrying. So are the valves: a friend turning one turns it on your screen too (you hear it groan), and
  once it's open it counts for everyone. Power banks go to whoever picks them up. Chalk arrows, car alarms, dead lamps and blackouts are
  shared too; notes and water coolers are your own.
- **The Tenant hunts all of you**. It goes after whoever it sees or hears, and a chase stays on one of you until it
  loses them. If it takes you, you watch through the eyes of whoever's still going (click, E or tap for someone else)
  and you're back on your feet on the next floor. If it takes all of you, the floor starts again, on a new layout,
  a few seconds later.
- **The exit**: once it's powered, go through, and you wait (watching the others) until everyone still on their feet
  is through. Then the scene for the next floor plays for everyone at once. Only the host can skip a scene.
- Pausing doesn't stop the game in a room. If the host leaves or loses their connection for 11 seconds, the next
  player becomes host and the game carries on from there; someone who joins during a run comes in on the floor
  everyone's on. Runs together aren't saved (no *Carry on*); the ending shows who got out with you, and *Go again*
  takes the same group back down.
- The connection is `libs/netroom`: public relays (MQTT brokers, Nostr relays) or direct WebRTC links, no server of
  our own (*Connection* in the room picks one by hand). The host's game runs the Tenants and the shared state (the run:
  floor, layout seed, what's been taken, fuses carried and fitted, valves opened, who's taken and who's through); everyone sends
  their position 12 times a second and the host sends the Tenants' 10 times a second, drawn a little behind (0.13 s)
  so they move smoothly. All of it is in `src/net.js`.

## How it works

- **The Tenant** (`src/body.js` makes and poses it, `src/tenant.js` decides what it does): too tall and starved, ribs
  and spine showing, arms past its knees, a pale face like a mask with no eyes and a jaw full of needles that drops far
  too far. It walks hunched, stands up tall to stare, screams when it spots you and comes on all fours.
  It wanders, *peeks* out from behind pillars ahead of you (and is gone when you look straight at it), *stares* when it notices you (awareness fills while it can see you: faster
  when you are close, in light or holding your light; crouching in the dark halves how far it sees, and crouching
  behind low things hides you), then **chases** (in lurches, tiring after a few seconds) and loses you after about
  2.5 s out of sight, then **searches** where it last saw you. It hears by walking distance: crouch 1.2 m, walk 5.5 m,
  run 14 m, a splash 11 m (carpet takes a quarter off, steam three quarters). If it is far away too long it relocates
  nearer, out of your sight, and every minute or two it "hears something" near you. Powering the exit is heard by all of
  them. Spotting you gives you a few seconds of adrenaline (stamina back, faster sprint).
- **Its voice** tells you where it is: it screams once when it spots you and growls as it runs, roars when it loses
  you. The scream carries (it fades slowly with distance and nothing ducks it), with the same scream an octave down
  and torn (a distortion bus) under it, a roar, a stinger and a boom, and everything else drops away while it
  screams. When it gets you its scream is right in your ears, layered and distorted, everything else gone, and then
  your ears ring. While it
  doesn't know where you are you hear a low snort now and then within about 9 m, moans further off, and once in a long
  while from far away a woman's scream: it copies them. Several Tenants take turns, at least 4 s apart.
- **Peeking** (Q / E held): your head goes out up to 0.42 m to the side (as far as the walls let it) and the view tilts.
  It sees a head poking round a corner, but becomes sure of you at 40% of the speed. The sound you hear moves with your
  head; playing together, the others see you lean.
- **Finding your way**: chalk arrows on the floor (G; the last 16 stay), and writing on the walls from whoever was here
  before you, in marker (some of it is good advice). **Loose fuses fizz** where they lie, a buzz you can follow from
  about 16 m (louder as you get close, and which side it's on), and every couple of seconds they crackle and spark.
  **Shut valves hiss** the same way (a thin leak, heard from about 14 m) and a wisp of steam rises from them.
- **Car alarms**: run into a car on Floor −1 and its alarm goes off for 9 seconds, its own headlights, indicators and
  tail lights flashing (a covered car glows orange from under its cover). Everything hears it.
  The cars are three models from the [Zuujis CC0 car pack](https://github.com/zuujis-cc0/free-game-assets-cars), each
  in a dull paint of its own, or under a cover. A car (3.9 m) is longer than a bay (3.2 m), so cars never park nose to
  tail or nose into a wall; old tyres lie flat, alone or in piles.
- **Blackouts**: every few minutes the power goes round you for a few seconds, then flickers back.
- **Difficulty** (Settings): Easy, Normal, Nightmare scale the Tenant's speed, how soon it notices you and how far it
  sees, the grace period, and how fast calm and battery run down (`DIFFICULTY` in `src/core.js`). **Notes** on the title
  screen reads again the notes you've found.
- **Dark patches**: every floor has two or three places where the lamps are dead or missing and even the light from
  around them dies away (one fuse is always in one). It likes to wait in them.
- **Lamps** go out near it (flicker within 6.5 m, off within 2.6 m, and now and then they stay dead), so the light and
  the hum dying ahead of you is the warning. The hum's volume follows the light where you stand.
- **Calm** drains slowly, faster in the dark and while you can see it. Water coolers bring it back. Low calm warps the
  picture, brings whispers and things that aren't there; at zero it always knows roughly where you are.
- **Lighting** (`src/gen.js`, `src/gfx.js`): no three.js lights. Each floor's lamps are worked out once into a lightmap
  over the floor plan (one texel per 0.4 m, blocked by walls; a second channel darkens the dark patches, fog included),
  updated as lamps change; one shader (`LIT`) reads it
  for every surface, adds the phone's light, fogs and tone-maps. The scene is drawn at the quality setting's scale and a
  last pass adds lens warp, colour fringes, grain, vignette and the fear and calm effects.
- **Sound** (`src/audio.js`): recorded sounds (`src/sfx/`, made by `tools/make-sfx.py`) played through Web Audio with
  HRTF positioning and a reverb per floor: footsteps per surface, the Tenant's thuds, cracking joints, clicks, its voice
  (above), room tone and ambience beds, rain, chanting, heartbeat and breathing. The lamps' hum and the chase drone are
  still synthesised.
- **Props** are Poly Haven models and the three cars (`src/models/`, made by `tools/make-models.mjs`: one colour texture
  each, 512 px for most, with the ambient occlusion baked in; the cars a colour per material instead; meshes simplified
  only as far as keeps their shape, 1,500 to 7,500 triangles, quantised and meshopt-compressed, which
  `src/meshopt-decoder.js` unpacks; 1.7 MB for all 30; the cars keep their insides and the pillars between their
  windows, so you can't see through them): boxes, chairs, wet-floor signs, fire alarms, clocks, the fuse box, covered cars,
  tyres, barriers, barrels, crates, lamps. `src/model-sizes.js` has their sizes, so the floor plan places them before
  they load. Security cameras turn to follow you.
- The game saves the floor you reached (Carry on), the run's time and catches, notes found, and your best escape.
  Signed in to the site (`libs/account`), the save is kept online too, at most every 30 s (`cloudSave` in
  `src/core.js`), and on the title screen the online copy is used if it's newer than this browser's (`cloudLoad` in
  `src/main.js`); the home screen's account panel lists it.
- **Settings** follow the site-wide ones (`libs/settings`, set on the home screen and synced to your account): volume and
  mute, look speed, invert, picture (low / medium / high, or auto), fewer flashes and your name for playing together.
  Where you've set one there it's used here, and changing one in this game's Settings changes it for every game
  (`fromShared` and `shareSetting` in `src/core.js`). Difficulty stays this game's own.
  Settings: look speed, volume, picture quality, reduce flashing (slower flicker, no flash on a scare), invert look.

## Files

`index.html` is built: edit `src/`, then `node libs/tools/build.mjs "Wrong Floor"`.

| File | What it is |
| --- | --- |
| `src/core.js` | Maths, seeded random and noise, `FLOORS` (all the tuning), `NOTES`, settings and the save |
| `src/gen.js` | `makeFloor(def, seed)`: the plan (maze, knocked-out walls, halls, doorways, pillars), cars, items, lamps, the lightmap, pipes and vents, collision (`resolve`), sight (`los`), walking distances (`bfs`) |
| `src/gfx.js` | Renderer, the shaders, textures drawn in code (signs, the gauge's dial), `Geo` (boxes, cylinders and rings with vertex colours), building a floor's meshes (the valves and their wheels too), dust and steam, the post pass |
| `src/audio.js` | Every sound |
| `src/body.js` | The Tenant's body, made in code, and its three postures (stalking, standing tall, galloping) |
| `src/tenant.js` | What the Tenant does: wander, peek, stare, chase, search, hearing and sight |
| `src/player.js` | Input (keyboard, mouse, touch) and you: moving, stamina, crouching, the phone light, footsteps and noise, what you can use |
| `src/ui.js`, `src/style.css` | Screens, HUD, notes, the phone buttons |
| `src/main.js` | Floors, the step and drawing, lamps, steam, using things (turning valves), calm and fear, being caught, running scenes, the ending, the title's walk, preview scenes (`demo`), test hooks (`window.game`) |
| `src/sets.js` | The hand-built places: the office (desks, the city in the windows, the lift lobby), the stairwell, the lift car, the roof car park in the rain (sky, skyline, rain). Each is a level for the same lightmap and drawing: `build(B)` lays it out, `dress()` adds what the scenes move |
| `src/scenes.js` | The scenes: camera keys (a smooth path), timed events and captions |
| `src/net.js` | Playing together: the room (`libs/netroom`), the shared run and its rules (`Def.reduce`), positions and events, the Tenants run by the host for everyone and shown everywhere else, watching once you're taken or through |
| `src/people.js` | The other players: bodies made in code (four outfits), walking, running, crouching, holding up a phone, falling when taken; name tags |
| `src/icon-data.js` | Icons from `libs/icons` (remake: `node libs/icons/pick.mjs --out "Wrong Floor/src/icon-data.js" --scan "Wrong Floor/src"`) |
| `src/fonts/` | VT323 (SIL OFL) for the LED text, Special Elite (Apache 2.0) for the notes and captions, Permanent Marker (Apache 2.0) for the writing on the walls; licences beside them |
| `src/sfx/`, `src/models/`, `src/model-sizes.js` | The sounds and models (built into `index.html`) |
| `src/meshopt-decoder.js` | Unpacks the models (made by `tools/make-models.mjs` from libs/three's copy, MIT) |
| `tools/` | `make-sfx.py` and `make-models.mjs` (remake the sounds and models from the CC0 originals; `npm i --prefix "Wrong Floor/tools"` first), `view-models.html` (every model from three sides) |
| `CREDITS.md` | Who made the sounds and models |
| `test.mjs`, `test-coop.mjs` | See below |
| `game.json`, `cover.jpg`, `preview-*.mp4` | The home-screen card |

## Build and test

```sh
node libs/tools/build.mjs "Wrong Floor"      # src/ -> index.html
node "Wrong Floor/test.mjs"                  # screenshots in /tmp/wrong-floor-test
cd libs/netroom/test && npm install && cd -  # once per session, for the next one (its local relays)
node "Wrong Floor/test-coop.mjs"             # playing together; screenshots in /tmp/wrong-floor-coop
```

The test checks 36 generated floors (everything reachable, fuses and fuse box or valves on walls and the gauge, exit, a
clear start, the Tenant far away) and
that every set builds, then on a computer and a phone: the opening (played through and skipped), walking without going
through walls, peeking (and stopping at a wall), fuses fizzing until they're taken, the Controls screen, the site-wide
settings both ways, the save kept online for a signed-in player (with a stand-in account), the car park (no car in
another, a wall or a pillar over 40 layouts, tyres flat), water, notes, fuses, the fuse box, the exit and the stairs,
being spotted and chased and caught, the valves on Floor −2 (hissing, turning only while held and keeping how far they
got, groaning, opening, the lift's pressure), its
voice (every sound loads; breathing or humming close by, wails or a woman's scream far off, the scream when it sees you
and when it gets you), trying again, hiding behind a car, both lifts and the ending, and no page errors.

`test-coop.mjs` plays a whole run together in two to three browsers over a local relay (the sandbox can't reach the
public ones): making and joining a room (by code and by link), names shown as text, only the host starting and
skipping, the same floor and Tenant on every screen, seeing each other move, shared fuses and power, valves (a
friend's turning shows, an open one counts for both), chalk, a friend's
phone light, being taken and watching, the last one through taking everyone down, everyone taken and the retry, a
third player joining on a phone halfway, the host leaving (the next one takes over), both lifts, the ending and *Go
again*, a Join link going straight into its room (and the room's own link being one), and no page errors.

`window.game` in the console: `game.start(floor, seed)`, `game.step(seconds)`, `game.use('fuse')` (walks to the next one and
uses it; for a valve hold use first: `game.press('Use')`, then `game.step(3)`), `game.god()`, `game.tenant(0, x, z, 'chase')`, `game.level()`, `game.state()`, `game.scene('intro' | 'wake' |
'stairs' | 'liftDown' | 'liftUp')`, `game.skipScene()`, `game.Net` (the room: `state`, `others`, `isHost`).

The preview clips are scripted scenes, recorded frame by frame (640 × 360):

```sh
node libs/game2d/record.mjs "Wrong Floor" --setup "game.demo('rooms')" --step "game.step(1/30)" --seconds 5 --crf 25 --out "Wrong Floor/preview-1.mp4"
# 'lights' -> preview-2.mp4, 'chase' -> preview-3.mp4
```
