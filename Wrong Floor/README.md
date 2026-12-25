# Wrong Floor

First-person 3D horror on [three.js](https://threejs.org) (`libs/three`, the global build). You leaned on a wall that
wasn't there and fell into endless damp yellow rooms. On every floor: find the fuses, fit them in the fuse box by the
exit, and go through before the Tenant (the tall thing that lives here) gets you. Every exit leads one floor further
down; the lift at the bottom goes up. Every floor is a new layout each time you play it. An original game: its own
creature, names, notes and levels. The props are [Poly Haven](https://polyhaven.com) models and the sounds are
[OpenGameArt](https://opengameart.org) recordings, all CC0: who made them is in [CREDITS.md](CREDITS.md).

| | Computer | Phone |
| --- | --- | --- |
| Look | mouse (click the view if it lets go) | right thumb |
| Walk, run | WASD or arrows, Shift | left thumb, push to the edge to run |
| Crouch | C | arrow button |
| Chalk an arrow on the floor | G | pencil button |
| Phone light | F | phone button |
| Use, read, drink | E (or Space) | hand button |
| Pause | Esc | pause button |
| Skip a scene | Space, Enter or Esc | Skip button |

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

| Floor | Fuses | What's different |
| --- | --- | --- |
| **Floor 0**, The Yellow Rooms | 3 | Wallpaper, wet carpet, humming panels, open plan with pillars and freestanding walls. One Tenant. |
| **Floor −1**, The Lower Car Park | 4 | Dark: your phone's light matters and its battery runs down (power banks charge it). Puddles splash loudly. Crouch behind cars to hide. |
| **Floor −2**, The Pipeworks | 4 | Narrow maze of block walls and pipes, caged bulbs. Steam vents scream now and then and cover your footsteps. Two Tenants. |

All the numbers per floor are in `FLOORS` in `src/core.js` (size, lights, fog, how fast it chases, grace period, how fast
calm and battery drain, how many coolers, banks and decoy boxes).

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
- **Finding your way**: chalk arrows on the floor (G; the last 16 stay), and writing on the walls from whoever was here
  before you, in marker (some of it is good advice). Fuses buzz now and then: you can hear one before you see it.
- **Car alarms**: run into a car on Floor −1 and its alarm goes off for 9 seconds, lights flashing. Everything hears it.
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
  HRTF positioning and a reverb per floor: footsteps per surface, the Tenant's thuds, cracking joints, clicks, growls,
  moans and screams, room tone and ambience beds, rain, chanting, heartbeat and breathing. The lamps' hum and the chase
  drone are still synthesised.
- **Props** are Poly Haven models (`src/models/`, made by `tools/make-models.mjs`: one small colour texture each, simplified
  and quantised, 870 KB for all 27): boxes, chairs, wet-floor signs, fire alarms, clocks, the fuse box, covered cars,
  tyres, barriers, barrels, crates, lamps. `src/model-sizes.js` has their sizes, so the floor plan places them before
  they load. Security cameras turn to follow you.
- The game saves the floor you reached (Carry on), the run's time and catches, notes found, and your best escape.
  Settings: look speed, volume, picture quality, reduce flashing (slower flicker, no flash on a scare), invert look.

## Files

`index.html` is built: edit `src/`, then `node libs/tools/build.mjs "Wrong Floor"`.

| File | What it is |
| --- | --- |
| `src/core.js` | Maths, seeded random and noise, `FLOORS` (all the tuning), `NOTES`, settings and the save |
| `src/gen.js` | `makeFloor(def, seed)`: the plan (maze, knocked-out walls, halls, doorways, pillars), cars, items, lamps, the lightmap, pipes and vents, collision (`resolve`), sight (`los`), walking distances (`bfs`) |
| `src/gfx.js` | Renderer, the shaders, textures drawn in code, `Geo` (boxes and cylinders with vertex colours), building a floor's meshes, dust and steam, the post pass |
| `src/audio.js` | Every sound |
| `src/body.js` | The Tenant's body, made in code, and its three postures (stalking, standing tall, galloping) |
| `src/tenant.js` | What the Tenant does: wander, peek, stare, chase, search, hearing and sight |
| `src/player.js` | Input (keyboard, mouse, touch) and you: moving, stamina, crouching, the phone light, footsteps and noise, what you can use |
| `src/ui.js`, `src/style.css` | Screens, HUD, notes, the phone buttons |
| `src/main.js` | Floors, the step and drawing, lamps, steam, using things, calm and fear, being caught, running scenes, the ending, the title's walk, preview scenes (`demo`), test hooks (`window.game`) |
| `src/sets.js` | The hand-built places: the office (desks, the city in the windows, the lift lobby), the stairwell, the lift car, the roof car park in the rain (sky, skyline, rain). Each is a level for the same lightmap and drawing: `build(B)` lays it out, `dress()` adds what the scenes move |
| `src/scenes.js` | The scenes: camera keys (a smooth path), timed events and captions |
| `src/icon-data.js` | Icons from `libs/icons` (remake: `node libs/icons/pick.mjs --out "Wrong Floor/src/icon-data.js" --scan "Wrong Floor/src"`) |
| `src/fonts/` | VT323 (SIL OFL) for the LED text, Special Elite (Apache 2.0) for the notes and captions, Permanent Marker (Apache 2.0) for the writing on the walls; licences beside them |
| `src/sfx/`, `src/models/`, `src/model-sizes.js` | The sounds and models (built into `index.html`) |
| `tools/` | `make-sfx.py` and `make-models.mjs` (remake the sounds and models from the CC0 originals; `npm i --prefix "Wrong Floor/tools"` first), `view-models.html` (every model from three sides) |
| `CREDITS.md` | Who made the sounds and models |
| `test.mjs` | See below |
| `game.json`, `cover.jpg`, `preview-*.mp4` | The home-screen card |

## Build and test

```sh
node libs/tools/build.mjs "Wrong Floor"      # src/ -> index.html
node "Wrong Floor/test.mjs"                  # screenshots in /tmp/wrong-floor-test
```

The test checks 36 generated floors (everything reachable, fuses, fuse box, exit, a clear start, the Tenant far away) and
that every set builds, then on a computer and a phone: the opening (played through and skipped), walking without going
through walls, water, notes, fuses, the fuse box, the exit and the stairs, being spotted and chased and caught, trying
again, hiding behind a car, both lifts and the ending, and no page errors.

`window.game` in the console: `game.start(floor, seed)`, `game.step(seconds)`, `game.use('fuse')` (walks to the next one and
uses it), `game.god()`, `game.tenant(0, x, z, 'chase')`, `game.level()`, `game.state()`, `game.scene('intro' | 'wake' |
'stairs' | 'liftDown' | 'liftUp')`, `game.skipScene()`.

The preview clips are scripted scenes, recorded frame by frame (640 × 360):

```sh
node libs/game2d/record.mjs "Wrong Floor" --setup "game.demo('rooms')" --step "game.step(1/30)" --seconds 5 --crf 25 --out "Wrong Floor/preview-1.mp4"
# 'lights' -> preview-2.mp4, 'chase' -> preview-3.mp4
```
