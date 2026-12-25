# Wrong Floor

First-person 3D horror on [three.js](https://threejs.org) (`libs/three`, the global build). You leaned on a wall that
wasn't there and fell into endless damp yellow rooms. On every floor: find the fuses, fit them in the fuse box by the
exit, and go through before the Tenant (the tall thing that lives here) gets you. Every exit leads one floor further
down; the lift at the bottom goes up. Every floor is a new layout each time you play it. An original game: its own
creature, names, notes, art and sounds (all made in code).

| | Computer | Phone |
| --- | --- | --- |
| Look | mouse (click the view if it lets go) | right thumb |
| Walk, run | WASD or arrows, Shift | left thumb, push to the edge to run |
| Crouch | C | arrow button |
| Phone light | F | phone button |
| Use, read, drink | E (or Space) | hand button |
| Pause | Esc | pause button |

## The floors

| Floor | Fuses | What's different |
| --- | --- | --- |
| **Floor 0**, The Yellow Rooms | 3 | Wallpaper, wet carpet, humming panels, open plan with pillars and freestanding walls. One Tenant. |
| **Floor −1**, The Lower Car Park | 4 | Dark: your phone's light matters and its battery runs down (power banks charge it). Puddles splash loudly. Crouch behind cars to hide. |
| **Floor −2**, The Pipeworks | 4 | Narrow maze of block walls and pipes, caged bulbs. Steam vents scream now and then and cover your footsteps. Two Tenants. |

All the numbers per floor are in `FLOORS` in `src/core.js` (size, lights, fog, how fast it chases, grace period, how fast
calm and battery drain, how many coolers, banks and decoy boxes).

## How it works

- **The Tenant** (`src/tenant.js`) wanders, *stares* when it notices you (awareness fills while it can see you: faster
  when you are close, in light or holding your light; crouching in the dark halves how far it sees, and crouching
  behind low things hides you), then **chases** (in lurches, tiring after a few seconds) and loses you after about
  2.5 s out of sight, then **searches** where it last saw you. It hears by walking distance: crouch 1.2 m, walk 5.5 m,
  run 14 m, a splash 11 m (carpet takes a quarter off, steam three quarters). If it is far away too long it relocates
  nearer, out of your sight, and every minute or two it "hears something" near you. Powering the exit is heard by all of
  them. Spotting you gives you a few seconds of adrenaline (stamina back, faster sprint).
- **Lamps** go out near it (flicker within 6.5 m, off within 2.6 m, and now and then they stay dead), so the light and
  the hum dying ahead of you is the warning. The hum's volume follows the light where you stand.
- **Calm** drains slowly, faster in the dark and while you can see it. Water coolers bring it back. Low calm warps the
  picture, brings whispers and things that aren't there; at zero it always knows roughly where you are.
- **Lighting** (`src/gen.js`, `src/gfx.js`): no three.js lights. Each floor's lamps are worked out once into a lightmap
  over the floor plan (one texel per 0.4 m, blocked by walls), updated as lamps change; one shader (`LIT`) reads it
  for every surface, adds the phone's light, fogs and tone-maps. The scene is drawn at the quality setting's scale and a
  last pass adds lens warp, colour fringes, grain, vignette and the fear and calm effects.
- **Sound** (`src/audio.js`) is all Web Audio synthesis: hum, room tone, per-floor ambience and reverb, footsteps per
  surface, the Tenant's steps, clicks and screech (positional), heartbeat, breathing, chase music, whispers.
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
| `src/tenant.js` | The Tenant's body, posing, and what it does |
| `src/player.js` | Input (keyboard, mouse, touch) and you: moving, stamina, crouching, the phone light, footsteps and noise, what you can use |
| `src/ui.js`, `src/style.css` | Screens, HUD, notes, the phone buttons |
| `src/main.js` | Floors, the step and drawing, lamps, steam, using things, calm and fear, being caught, the ending, the title's walk, preview scenes (`demo`), test hooks (`window.game`) |
| `src/icon-data.js` | Icons from `libs/icons` (remake: `node libs/icons/pick.mjs --out "Wrong Floor/src/icon-data.js" --scan "Wrong Floor/src"`) |
| `src/fonts/` | VT323 (SIL OFL) for the LED text, Special Elite (Apache 2.0) for the notes; licences beside them |
| `test.mjs` | See below |
| `game.json`, `cover.jpg`, `preview-*.mp4` | The home-screen card |

## Build and test

```sh
node libs/tools/build.mjs "Wrong Floor"      # src/ -> index.html
node "Wrong Floor/test.mjs"                  # screenshots in /tmp/wrong-floor-test
```

The test checks 36 generated floors (everything reachable, fuses, fuse box, exit, a clear start, the Tenant far away),
then on a computer and a phone: walking without going through walls, water, notes, fuses, the fuse box, the exit, being
spotted and chased and caught, trying again, hiding behind a car, both lifts and the ending, and no page errors.

`window.game` in the console: `game.start(floor, seed)`, `game.step(seconds)`, `game.use('fuse')` (walks to the next one and
uses it), `game.god()`, `game.tenant(0, x, z, 'chase')`, `game.level()`, `game.state()`.

The preview clips are scripted scenes, recorded frame by frame (640 × 360):

```sh
node libs/game2d/record.mjs "Wrong Floor" --setup "game.demo('rooms')" --step "game.step(1/30)" --seconds 5 --crf 25 --out "Wrong Floor/preview-1.mp4"
# 'lights' -> preview-2.mp4, 'chase' -> preview-3.mp4
```
