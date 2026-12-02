# Grinwell's: Night Shift

An original FNAF-style pixel horror game that runs in the browser. Free-roam 3D, sculpted and jointed animatronics, a custom WebGL renderer, pixel-art textures layered with real photo grime, and recorded CC0 sound effects mixed with procedural music and audio. No libraries; the whole game is one `index.html`.

Survive your shift at Grinwell's Family Pizzeria from 12 AM to 6 AM while three mascots roam the building:

- **Gus** (goat) hunts you if he sees or hears you. Walk, don't run, when he's near. If he reaches the office he waits in the doorway (only for a moment if he was chasing you): shut the door before he steps inside. Once he's in the doorway the door won't close, and a closed door just gets pounded on.
- **Ophelia** (owl) only moves when nobody is watching, in person or on camera.
- **Mr. Grin** hides in the dark. Shine your light on his smile until he leaves.

## Play

Open `index.html` in a browser. To put it online, turn on GitHub Pages for this repo (Settings → Pages → deploy from the `main` branch).

**Desktop:** WASD move, mouse look, Shift run, F flashlight, E doors (hold at the generator), Tab or Space cameras (office only), Esc pause.
**Phone:** on-screen joystick and buttons (landscape).

## Project layout

The game ships as one self-contained `index.html`, built from the files in `src/`:

| File | What's in it |
| --- | --- |
| `src/shell.html` | Page markup, CSS and menus. The game script is inserted at `/*@@GAME@@*/`. |
| `src/00_core.js` – `06_lights.js` | Helpers, pixel font, procedural textures, texture atlas, map layout, lights. |
| `src/07_webgl.js` – `09_geometry-builder.js` | Shaders (lighting, bloom, post-processing, dust), matrix math, mesh builder. |
| `src/09a_sculpt.js` | Sculpting for the mascots: soft-blended signed distance shapes meshed with surface nets, with fur, feathers, shading and grime baked into the vertices. |
| `src/10_level-geometry.js` – `14_build-world.js` | Level and prop geometry, the three mascots (sculpted parts on a jointed skeleton). |
| `src/15_screen-fbo.js` – `17_hud.js` | Render targets, the renderer (shadows, silhouettes, bloom), 2D HUD drawing. |
| `src/18_state.js` – `25a_scares.js` | Game state, pathfinding, mascot AI, animation system, player, scares (apparitions, fake footsteps, breathing, fear). |
| `src/17a_ui-layer.js` | A second, full-resolution canvas for crisp text: the HUD, subtitles and the camera tablet. |
| `src/26_hud-drawing.js` – `27_render-states.js` | HUD, camera tablet, boot screen, title, menu, newspaper night intros, gameplay, jumpscares, game over and win screens. |
| `src/28_audio.js` – `31_loop.js` | Procedural and recorded audio (positional loops, occlusion), input, DOM menus, main loop. |
| `assets/sfx/` | Recorded sound effects (small mono MP3s) and their loop points. |
| `assets/tex/` | Tiny raw photo maps used as grime, grain and rust layers on the pixel textures. |
| `tools/` | Scripts that made `assets/` from the original CC0 files (see Credits). |

All modules share one scope (they are concatenated in filename order inside a single function), so a module can use anything declared in another.

## Build

Requires [Node.js](https://nodejs.org) (no npm packages needed).

```sh
node build.js          # writes index.html
node build.js --watch  # rebuilds whenever something in src/ changes
```

The build also checks the combined script for syntax errors and reports which source file they're in, and inlines everything in `assets/` so `index.html` stays a single file.

To remake the assets from the original downloads (needs [ffmpeg](https://ffmpeg.org)):

```sh
node tools/make-sfx.js <folder with the original sound packs>
node tools/make-tex.js <folder with the ambientCG materials>
```

## Credits

Everything below is CC0 (public domain), so no credit is required, but thank you to the people who made it.

**Sound effects** from [OpenGameArt](https://opengameart.org), via the [zuujis-cc0](https://github.com/zuujis-cc0) mirror:

| Used for | Source |
| --- | --- |
| Gus's metal footsteps | [Metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) by Thimras |
| Door clangs, the jammed door | [27 Metal Audio Samples](https://opengameart.org/content/27-metal-audio-samples-sfx) by blacklodgegames |
| Stingers | [Horror Hit Soundpack 1](https://opengameart.org/content/horror-hit-soundpack-1) by psychhead_ |
| Servos and squeaks | [Mechanical Sounds](https://opengameart.org/content/mechanical-sounds) by BMacZero |
| Gus's motor | [Motor Sound Effect](https://opengameart.org/content/motor-sound-effect) by EZduzziteh |
| Growls | [16 Monster Growls](https://opengameart.org/content/16-monster-growls) by StarNinjas |
| Broken voice box | [Robot voice](https://opengameart.org/content/robot-voice) by SomeUnusualGames |
| Office door slam | [Iron Door](https://opengameart.org/content/iron-door) by themightyglider |
| Office door motor | [old elevator door](https://opengameart.org/content/old-elevator-door) by sinny |
| Jumpscare | [Jumpscare sound](https://opengameart.org/content/jumpscare-sound) by Orcblood Finegold |
| Distant laughter | [Evil Laugh 2](https://opengameart.org/content/evil-laugh-2) by AntumDeluge, [Ghostly Cackle Laugh 1](https://opengameart.org/content/ghostly-cackle-laugh-1) by Nocturnal_Vanguard |
| Apparitions, humming in the dark | [Scary High-pitched Ghost](https://opengameart.org/content/scary-high-pitched-ghost) by Fupi, [Ghostly Humming](https://opengameart.org/content/ghostly-humming) by Nocturnal_Vanguard |
| Creaks | [Creaky Door Hinge Spooky](https://opengameart.org/content/creaky-door-hinge-spooky) |
| Thunder and rain | [Rain + Long Thunder](https://opengameart.org/content/rain-long-thunder) by WuxiaScrub, [Rain on Window Loop](https://opengameart.org/content/rain-on-window-loop) by alxl |
| Air vents | [Airvent Loop](https://opengameart.org/content/airvent-loop) by Longor |
| Drones and static | [Droning Sound Effects](https://opengameart.org/content/droning-sound-effects) and [Frequency Static Sound Effects](https://opengameart.org/content/frequency-static-sound-effects) by bretbernhoft |
| Background dread | [Ambient horror](https://opengameart.org/content/ambient-horror) by techiew |
| Light buzz | [Electric Buzz](https://opengameart.org/content/electric-buzz) by themightyglider |
| Generator | [Generator (loop)](https://opengameart.org/content/generator-loop) by YCbCr |
| Power outage | [Electricity Game Sound Pack](https://opengameart.org/content/electricity-game-sound-pack) by faxcorp |
| Phone | [Crank movie telephone ringtone](https://opengameart.org/content/crank-movie-telephone-ringtone) by cyberdyne |
| Phone message tape | [Tape Recorder Opening and Closing Sound Effects](https://opengameart.org/content/tape-recorder-opening-and-closing-sound-effects) by Spring Spring |
| Flashlight click | [Light Switch Turn On And Off SFX](https://opengameart.org/content/light-switch-turn-on-and-off-sfx-0) by FunnyDude |
| Office clock, music box wind-up | [Clock Wind Sounds](https://opengameart.org/content/clock-wind-sounds) by BMacZero |

Heavy metal impacts, door bangs and the player's footsteps are from [Kenney's Impact Sounds](https://kenney.nl/assets/impact-sounds).

**Texture layers** from [ambientCG](https://ambientcg.com): Wallpaper002C, Plaster007, Metal026, Fabric040, Carpet012, Concrete042B, WoodFloor043, Concrete036 and OfficeCeiling001.
