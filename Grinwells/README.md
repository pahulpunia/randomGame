# Grinwell's: Night Shift

An original FNAF-style horror game that runs in the browser. Free-roam 3D, textured and skinned animatronics, a custom WebGL renderer with four picture styles, pixel-art textures layered with real photo grime, and recorded CC0 sound effects mixed with procedural music and audio. No libraries; the whole game is one `index.html`.

Survive your shift at Grinwell's Family Pizzeria from 12 AM to 6 AM while the mascots roam the building. Gus and Ophelia are awake from night 1, Mr. Grin joins on night 2 and Noodles on night 3:

- **Gus** (goat) works his way toward the office room by room while you're in it (he never doubles back to a room he just left) and hunts you if he sees or hears you. Out of the office you're on your own: he doesn't know where you are, so he wanders, but walk, don't run, when he's near. If he reaches the office he waits in the doorway (only for a moment if he was chasing you): shut the door before he steps inside. Once he's in the doorway the door won't close, and a closed door just gets pounded on until he gives up and goes off to some far room for a while (check the cameras): that's your chance to fetch gas.
  The office is the one brightly lit room, so don't count on hiding in it: anything looking in through its windows can see you from much further away than in the dark halls (its ceiling light stutters when Gus is close).
- **Ophelia** (owl) only moves when nobody is watching, in person or on camera. She pecks at a shut office door (tap-tap-tap, costing a little power) until she gives up and flies off, hooting once she lands far away. Torchlight held on her face scares her off, her eyes glow brighter the closer she is, and on later nights some of her hops are silent and she can swoop at you from a few metres away if you leave her unwatched.
- **Mr. Grin** plays hide and seek: when the APPLAUSE sign lights up, find his smile (flashlight or camera) before it goes out. He also works Gus and Ophelia like puppets until you cut the strings at the rig behind the stage.
- **Noodles** (snake) crawls through the ceiling vents. You hear him sliding overhead and see his eyes glint in whichever vent he's in. When the office vent rattles, hold its handle until he gives up; don't walk under a vent he's hanging out of (light in his eyes sends him back up).

Power: the generator off the west hall runs on gas cans scattered around the building (carry one at a time, hold E at the generator to pour it in). From night 4 the office AC is broken: keep both doors shut too long and you run out of air (the picture closes in and fades to black); from night 5 the office heats up too, and the desk fan cools it but costs power. There's no meter for either, you read them off the screen. On night 6 the office phone keeps ringing, and every ring draws Gus to the office: answer it at the desk, or let it ring while you're elsewhere as a lure. On night 7 Harold's music box sits on the desk: hold E to keep it wound, because when the song stops the whole band comes for you until it's wound past halfway.

Every room is dressed (with photo-scanned props in the storage room, generator room, kitchen and arcade): a pizza oven and stocked shelves in the kitchen, a dressing table ringed with bulbs backstage, a jukebox and a drinks station in the dining room, a claw machine and a prize wall in the arcade, and plenty more to find with your flashlight.

There's no HUD to lean on: the time and your power are on a clock and a power panel on the wall above the office desk. Your wristwatch only shows the hour and how much power is left. The phone guy calls at the start of each night (all calls and tapes are voiced; M hangs up). Every night has its own scripted surprises, and cassette tapes hidden around the building tell what really happened at Grinwell's. Find all of them for something extra after night 6.

## Play

Open `index.html` in a browser. To put it online, turn on GitHub Pages for this repo (Settings → Pages → deploy from the `main` branch).

**Desktop:** WASD move, mouse look, Shift run, F flashlight, E use (doors, tapes, gas cans, the desk fan; hold at the generator to pour fuel, at the puppet rig and at the office vent's handle), hold Q to check your watch, Tab or Space cameras (office only), M hangs up a call or stops a tape, Esc pause.
**Phone:** on-screen joystick and buttons (landscape); hold TIME to check your watch; HANG UP (top left) ends a call.

**Picture:** the first time you start the game it asks how the night should look, previewed live on the band: **Clear** (full resolution), **VHS** (soft, smeared colour, a worn tape), **Camcorder** (sharp, grainy handheld video) or **Retro** (the original chunky 240p pixels). Change it any time with the PICTURE button on the menu or the pause screen. The HUD stays pixel art in every style; Clear is the heaviest on the graphics card. If the game can't keep up (under about 48 fps for a few seconds), it lowers the 3D resolution on its own, step by step down to 35%, and shows it on the PICTURE button, for example CLEAR (70%); picking a style again starts over at full resolution.

## Multiplayer

Up to 4 players, from the **MULTIPLAYER** button on the menu. The host gets a 4-letter room code; everyone else picks **JOIN A ROOM** and types it in.

- **Co-op:** everyone is a guard. Doors, power, the clock and the mascots are shared. Each mascot goes after the nearest guard, Ophelia freezes if *anyone* is watching her, and Mr. Grin is found by anyone's light or camera. A guard who gets caught watches the cameras for the rest of the night.
- **Versus:** one player runs the mascots and switches between them on the fly (1 to 4 or Tab; the roster follows the night you pick). Gus walks, runs and bangs on shut doors; Ophelia can only move while no guard is looking at her and pecks at shut doors; Mr. Grin stays hidden, pulls the strings (E) and changes hiding spot (F); Noodles crawls from vent to vent (E) and hangs out of them (F). To stop the mascot player draining the guards' power by camping at the doors, a player-run mascot can only stay at an office door for a few seconds (10 for Gus, 8 for Ophelia) before it leaves on its own and must keep away from the doors for 30 seconds, only one can wait at the doors at a time, Gus gets three bangs and Ophelia one pecking session per visit, and Noodles has to rest for 25 seconds after being held off before he can crawl back to the office. Each of Gus's bangs costs the guards 1% power and dents the door; five dents break it (one wears off after 15 seconds without a bang), and a broken door creaks open and can't be shut for 6 seconds, so the guards should run for the other door. A dented door's button blinks amber. The mascots win if every guard is caught before 6 AM.

How it connects: the host's game is the real one (mascots, doors, power, clock) and sends a snapshot about 15 times a second; each player sends where their guard is and what they can see. The connection is `libs/netroom` (pasted into `index.html` by the build): a room uses one route at a time, picked automatically when it opens (public MQTT brokers or Nostr relays passing messages along, or direct WebRTC links set up through PeerJS or WebTorrent trackers), and **CONNECTION** in the room picks one by hand (everyone on AUTO follows). So it also works on networks that block direct connections between players. Multiplayer needs a page that is allowed to open network connections: the GitHub Pages copy or the downloaded `index.html` work. For testing, `?signal=wss://your-tracker` uses only that WebTorrent tracker and `?local=9101` a local MQTT broker (`libs/netroom/test/relays.mjs`).

## Project layout

The game ships as one self-contained `index.html`, built from the files in `src/`:

| File | What's in it |
| --- | --- |
| `src/shell.html` | Page markup, CSS, menus and the tab icon. The game script is inserted at `/*@@GAME@@*/`. |
| `src/00_core.js` – `06_lights.js` | Helpers, pixel font, procedural textures, texture atlas, map layout, lights. |
| `src/07_webgl.js` – `09_geometry-builder.js` | Shaders (lighting, bloom, post-processing, dust), matrix math, mesh builder. |
| `src/07b_three.js` | The three.js bridge: three.js shares the game's WebGL context, frame, camera, fog and lights, so anything in `T3.scene` is drawn in the building and lit like it (see [three.js](#threejs)). |
| `src/09a_sculpt.js` | Sculpting for Ophelia and Noodles: soft-blended signed distance shapes meshed with surface nets, with feathers, shading and grime baked into the vertices. |
| `src/10_level-geometry.js` – `14_build-world.js` | Level and prop geometry (posters placed apart, soft blends where two wall textures meet), the mascots' jointed skeletons, and Ophelia's sculpted parts. |
| `src/12b_skinned-models.js` | Gus and Mr. Grin: textured meshes skinned to the same joints the poses drive (four bones a vertex; in the vertex shader on WebGL2, on the CPU on WebGL1). |
| `src/11c_vents.js` | The ceiling vents and the ducts between them (Noodles' routes), the office vent's hinged grate and handle, and the eyes that glint in a vent. |
| `src/12d_noodles-model.js` | Noodles, the snake: a sculpted head with a battered chef's hat on a chain of body segments that hangs out of the vents. |
| `src/12c_guard-model.js` | The night guard model other players see in multiplayer (one colour per player) and its walking and torch poses. |
| `src/15_screen-fbo.js` – `17_hud.js` | Picture settings and render targets, the renderer (shadows, silhouettes, bloom), 2D HUD drawing. |
| `src/15b_shadows.js` | Real shadows on the Clear picture style (see [Lighting and shadows](#lighting-and-shadows)). |
| `src/16b_light-masks.js` | Each light's mask over the floor plan, so unshadowed lights don't shine through walls. |
| `src/16c_beam.js` | The flashlight beam in the air (Clear): ray marching against the scene depth and the torch's shadow map. |
| `src/16d_ambient-occlusion.js` | Ambient occlusion on Clear: darker corners and gaps from the scene's depth. |
| `src/16a_view-culling.js` | What the camera can see: rays over the tile map mark the tiles in view, and only those rooms, props, mascots and lights get drawn (see [Speed](#speed)). |
| `src/18_state.js` – `25a_scares.js` | Game state, pathfinding, mascot AI, animation system, player, scares (apparitions, fake footsteps, breathing, fear). |
| `src/17a_ui-layer.js` | A second, full-resolution canvas for crisp text: prompts, subtitles, the wristwatch and the camera tablet. |
| `src/17b_desk-instruments.js` | The office wall clock and power panel (live textures), and the child's drawing. |
| `src/11b_event-props.js` | Models and data for the collectible tapes and the night 3 "audience". |
| `src/25e_ac.js` | The broken office AC from night 4: air running out behind shut doors, heat and the desk fan from night 5, passing out. |
| `src/11d_fuel.js` | Gas cans for the generator: where they turn up each night, carrying one, pouring it in. |
| `src/11e_desk-gadgets.js` | The office phone and Harold's music box: the ringing phone on night 6 (each ring draws Gus to the office; answer it for one of Harold's lines) and the music box on night 7 (wind it or the show starts). |
| `src/11f_set-dressing.js` | Hand-built detail for every room, in the same pixel style: the kitchen's pizza oven, wire shelves and hanging pans, the restroom's urinals and dryer, the generator room's breaker panel and workbench, storage clutter, the office's filing cabinet, cork board, coat and wall calendar (tonight circled, the nights you've survived crossed out), the supply closet's shelf of cleaning supplies, broom and old vacuum, the halls' extinguishers, payphone and EXIT signs, a backstage dressing table with a ring of mirror bulbs and spare limbs on hooks, a guitar and keyboard on the stage, a drinks station, menu board, employee of the month plaque, birthday cake, confetti, jukebox and a ceiling fan (it winds down in a power cut) in the dining room, and the arcade's claw machine, prize wall and change machine. |
| `src/11g_real-props.js` | Photo-scanned props (CC0 Poly Haven models baked to one small texture each): decoded at load like the mascots, placed from the `RPROPS` list, drawn by three.js (or by the game's own renderer on a browser without WebGL2) and given collision boxes. |
| `src/25d_noodles.js` | Noodles: crawling between vents toward you, hanging out of a vent, pushing on the office vent, the handle you hold to keep it shut. |
| `src/25c_grin.js` | Mr. Grin: hide and seek (hiding spots, the APPLAUSE signs, finding him by light or camera) and the strings he pulls on Gus and Ophelia, cut at the puppet rig. |
| `src/25b_events.js` | Scripted night events (camera stare, the figure in the dining room, the cut-off call, the arcade, the lights going out, the surge, messages on the cameras, the finale) and the tapes. |
| `src/26_hud-drawing.js` – `27_render-states.js` | HUD, camera tablet, boot screen, title, menu, newspaper night intros, gameplay, jumpscares, game over and win screens. |
| `src/28_audio.js` – `31_loop.js` | Procedural and recorded audio (positional loops, occlusion), input, DOM menus, main loop. |
| `src/31a_stats-overlay.js` | The F3 stats overlay: fps, resolution, draw calls, vertices, lights, shadow lights, what's in view. |
| `src/30a_net.js` | Multiplayer: rooms over `libs/netroom` (one route at a time, CONNECTION picks it), the lobby, host snapshots and player inputs, co-op targeting and kills, the versus mascot controls, other players' torches and name tags. |
| `assets/sfx/` | Recorded sound effects (small mono MP3s) and their loop points. |
| `assets/tex/` | Tiny raw photo maps used as grime, grain and rust layers on the pixel textures. |
| `assets/voice/` | The phone calls and tape logs, spoken (small 16 kHz MP3s named by a hash of their subtitle, plus `manifest.json`). |
| `assets/props/` | The photo-scanned props: packed meshes (`.prp`, gzip), small textures (`.jpg`) and `manifest.json` (made by `tools/make-props.js`). |
| `assets/models/` | Gus and Mr. Grin: packed meshes (`.mdl`, gzip), textures (`.jpg`), skeletons (`.skel.json`) and `manifest.json`. |
| `tools/` | Scripts that made `assets/` from the original files (see Credits, Mascot models and Voices). |

All modules share one scope (they are concatenated in filename order inside a single function), so a module can use anything declared in another.

## Build

Requires [Node.js](https://nodejs.org) (no npm packages needed).

```sh
node build.js          # writes index.html
node build.js --watch  # rebuilds whenever something in src/ changes
```

`node Grinwells/test.mjs` (from the repo root, about 2 minutes) boots the game on Clear, starts night 1 and checks
for WebGL errors and a black picture, the renderer's work in fixed views against budgets, that view culling leaves the picture unchanged, the F3 overlay
and the lost-graphics message.

The build also checks the combined script for syntax errors and reports which source file they're in, and inlines everything in `assets/` and three.js (`../libs/three/three.global.min.js`, from the repo root) so `index.html` stays a single file.

To remake the assets from the original downloads (needs [ffmpeg](https://ffmpeg.org)):

```sh
node tools/make-sfx.js <folder with the original sound packs>
node tools/make-tex.js <folder with the ambientCG materials>
node tools/make-models.js <folder with gus_rigged.glb and grin_rigged.glb>
node tools/voice-lines.js                    # then record the lines (see Voices)
node tools/voice-pack.js <folder of voice WAVs>
```

## Voices

The phone calls and Harold's tapes are spoken, and Gus's broken voice box now and then crackles out a party line from wherever he is in the dark. Each line in `MSGS` (`src/13_game-data.js`) and `TAPES` (`src/11b_event-props.js`) is recorded separately and found by a hash of its subtitle text, so editing a line just makes it a silent subtitle again until it's re-recorded (`node build.js` says how many lines are missing). In the game the subtitle types out as the line is spoken; calls come out of the office phone (muffled once you leave the office), and **M** or the HANG UP button skips the rest of a call or tape.

1. `node tools/voice-lines.js` writes `tools/voice/lines.json`: every voiced line with who says it, what kind of line it is and the text to read out (sentence case, numbers spelled out, a few hand-written fixes such as the call on night 6, which is cut off mid-word).
2. The lines are read by [Kokoro](https://github.com/hexgrad/kokoro) (an 82M-parameter text-to-speech model that runs on a laptop CPU), in the voices listed in `tools/voice/voices.json`, one WAV per line named `<id>_<voice>.wav`.
3. `node tools/voice-pack.js <folder of WAVs>` (needs ffmpeg) trims each one and runs it through the filter for its kind of line: the office phone (band-limited, compressed, line hiss), Harold on the phone (pitched down and dirtier), a cassette (wow and flutter, tape hiss), or Gus's voice box (warbling, bit-crushed, a tiny speaker). The results go to `assets/voice/`.

## Lighting and shadows

Every light in `LIGHTS` (`src/06_lights.js`) is a point light the shader adds up per pixel (up to 16 at a time, the ones reaching closest to the camera), plus your flashlight. A light can carry a `box` (x0, z0, x1, z1) that it never reaches past: the office's ceiling light has one, so the office is bright while the halls just outside stay dark. Your eyes adjust too (`eyeAdapt`): standing in a bright spot darkens the picture a little, so the dark outside looks darker still, and stepping out of the light takes a couple of seconds to adjust back.

On the **Clear** picture style (WebGL2), lights cast real shadows (`src/15b_shadows.js`): one depth map from your flashlight, and depth cube maps for the three room lights that matter most to the view (bright, close, in front of you). Everything solid casts them: the building, props and doors, the mascots and the scanned props. The building and scanned props never move, so each light draws them once into its own cached cube; every frame that is copied in and only the things that can move are drawn on top, and only the parts within the light's reach (each mesh part has a bounding sphere). The other picture styles keep the old flat shadows under the mascots, and so does Clear when the automatic resolution drops: below 85% only the flashlight casts shadows, below 55% none do.

## Speed

- **View culling** (`src/16a_view-culling.js`): the walls are floor-to-ceiling, so every frame about 1,000 rays go
  round the camera over the tile map and mark the tiles they reach (and their neighbours). The building is stored
  room by room and only the rooms with a marked tile are drawn, nearest first; props, mascots (and their skinning)
  and three.js meshes off the marked tiles are skipped, and only lights whose light map reaches a marked tile go to
  the shader. From the office that's about a quarter of the vertices, and 8 of the 17 lights.
- **Lights stay in their rooms** (`src/16b_light-masks.js`): only three lights get shadow maps, so each light also has
  a mask over the floor plan (4 samples a tile, 1 where a straight line from the light gets there); the shader
  scales the light by it, so lamps no longer light the far side of their walls.
- **Skinning on the graphics card** (WebGL2): Gus and Mr. Grin are posed in the vertex shader from their bone
  matrices (`SKIN_GPU`, `skinGPU` in `src/12b_skinned-models.js`), in the main and shadow shaders, instead of
  re-skinning 20,000+ vertices in JavaScript and uploading them every frame (1.1 MB a frame on the menu before).
  WebGL1 keeps the CPU path; `?cpuskin` forces it, for comparison (the pictures match).
- **Shadows** skip anything out of a light's reach, the skinned mascots included (they used to be drawn into all 18
  cube faces every frame).
- **Flashlight beam** (`src/16c_beam.js`): on Clear (WebGL2) a quarter-resolution pass marches each view ray through
  the torch's cone up to the first surface (the scene's depth is a texture now), using the torch's shadow map, so
  the dusty air glows in the beam and furniture and mascots cut shafts into it.
- **Ambient occlusion** (`src/16d_ambient-occlusion.js`): on Clear at full automatic resolution, corners, the floor
  along walls and the gaps around furniture get a little darker (screen-space, half resolution, blurred), which gives
  the rooms more depth.
- **Anti-aliasing**: on Clear on a computer with WebGL2, the scene is drawn 4x multisampled and resolved before the
  picture effects; it's dropped once the automatic resolution steps down.
- **Smooth shadow edges** (WebGL2): the main shader and the beam's run as GLSL 3.00 (`GL3`, `es3()` in
  `src/07_webgl.js`) and read the shadow maps through the graphics card's shadow filtering (`sampler2DShadow` /
  `samplerCubeShadow`, compare mode on the depth maps), so each of the four lookups is already a blended 2x2 test and
  the edge is a smooth ramp instead of stair steps. 1x1 stand-in depth maps sit on units 3-6 whenever the real ones
  aren't bound (`shStandIns`), because a shadow sampler must always find one.
- **Steady pixels** (Clear, WebGL2): textures are sampled with a sharp-pixel filter (`texPix`): each texel stays
  crisp, but its edges are blended over about one screen pixel (the atlas switches to linear filtering on Clear,
  `atlasFilter`), so floor tiles and wall grime don't crawl and stair-step as you move. Glowing faces (screens, signs,
  the clock) keep hard pixels. Every atlas texture has a one-pixel gutter repeating its last column and row
  (`atlasPix` in `src/04_atlas.js`), so the filter never blends in the gap between textures.
  `?glsl1` in the address turns both off (the WebGL1 shaders); `window.__view.sharp = false` turns off just the
  filter.
- **F3** (or `?stats` in the address) shows fps, resolution, draw calls, vertices, lights, shadow lights and what's in
  view. If the browser takes the graphics away (low memory), the game pauses and offers a reload.

## three.js

The game can use [three.js](https://threejs.org) (r187, in `libs/three/` at the repo root, shared with the other projects). It doesn't run a separate scene: three.js draws into the same frames as the game's own renderer, sharing its WebGL context, its scene framebuffer (so things sort by depth against the walls), its camera and fog, and its lights: the same up to 16 room lights the game's shader uses, the flashlight as a spotlight, and the ambient. A few of three.js's shader chunks are patched so its lights fall off like the game's (a light with `decay < 0`), light the sides facing away a little, and leave the bloom mask alone. So an object added to the scene is lit like everything around it and goes dark in a power cut.

From any file in `src/` (or from the browser console, where `T3` and `THREE` are globals):

```js
const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshLambertMaterial({ color: 0xff3322 }));
box.position.set(16, 0.15, 13);         // map coordinates: x and z are tiles, y is height (ceiling 1.6, eyes 1.0)
T3.scene.add(box);                      // a red box in the dining room

T3.loadGLB('model.glb', { x: 25, z: 19, ry: 1.2, s: 0.65 });   // a glTF model, s = game units per metre
```

`MeshLambertMaterial` matches the building best; `MeshStandardMaterial` (what glTF models use) works too. So far the photo-scanned props are drawn by three.js; the building, the mascots and the effects are still the game's own engine. three.js needs WebGL2: without it (very old browsers) `T3.on` is false and the game draws everything itself.

## Mascot models

Gus and Mr. Grin were made from original reference art (drawn for this project) with a local pipeline:

1. **TRELLIS.2** (Microsoft's image-to-3D model, int8 weights) in **ComfyUI** turns a T-pose or A-pose reference into a watertight textured mesh: background removal, sparse structure, shape and texture passes, then remesh, decimate to 24k triangles, UV unwrap and bake colour, normal and AO maps. About a minute per model on an 8 GB laptop GPU.
2. **Blender** scales the mesh to game units and skins it: a skeleton is placed on joints picked from the mesh and named like the game's joints (`hips`, `torso`, `armL.up`, ...), weights come from Blender's heat solver run on a watertight voxel copy and are transferred back, and the jaw is weighted by a rule (everything under the mouth line). Ambient occlusion is baked into the colour texture and a shininess value into each vertex.
3. `tools/make-models.js` packs the result for the game: it works out each joint's rest offset and bind matrix from `<id>.skel.json`, quantises the mesh and gzips it.

In the game, only the arms are re-aimed to hang down at rest (the meshes were made with their arms out); the spine, neck and legs keep the sculpt's own posture. Gus's forearms carry two fixed twist joints and a palm flip, because his reference has palms facing forward and the poses expect palms facing back. The meshes come out watertight, so at load time Gus's mouth is cut open along the jaw line (`MOUTH` in `src/12b_skinned-models.js`): the skin splits there instead of stretching, and a dark palate, mouth floor, side lining, throat and two rows of teeth fill the gap.

## Photo-scanned props

The realistic props come from Poly Haven's CC0 model library (listed in `tools/props.json` with a triangle budget, texture size and shininess for each). On the laptop, Blender joins each model into one mesh, decimates a copy to the budget, unwraps it and bakes the original's colour onto it; then `node tools/make-props.js <folder of GLBs>` packs them into `assets/props/` (16-bit positions and UVs, 8-bit normals, gzip, and the texture shrunk with ffmpeg to 64-256 px so it sits with the pixel art). Where each one stands is the `RPROPS` list in `src/11g_real-props.js`; they're scaled from real metres to the building's two-thirds scale.

## Credits

Everything below is CC0 (public domain), so no credit is required, but thank you to the people who made it.

**Props** from [Poly Haven](https://polyhaven.com/models) (CC0), shrunk and re-baked for the game: steel shelving, an old TV, a storage cart, a hand truck, oil drums, crates, a tool chest, a propane tank, a fuse box, a toolbox, an enamel pot, tinned food, trash bags, a fire extinguisher, a wet floor sign, a cash register, a display shelf, a rubber duck, a football, a baseball, a ukulele and fire alarm pull stations.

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

**Mascot models:** Gus and Mr. Grin are generated from this project's own reference art with [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) (MIT license) running in [ComfyUI](https://github.com/comfyanonymous/ComfyUI), then rigged in [Blender](https://www.blender.org). Ophelia is sculpted in code. The pipeline's helper models and libraries (Meta's DINOv3 image encoder, BiRefNet background removal, NVIDIA nvdiffrast) have their own licences, some of them non-commercial; this is a free, non-commercial project.

**Voices:** spoken by [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0 license) by hexgrad: the phone guy is the `bm_lewis` voice, Harold is `am_michael` and Gus's broken voice box is `am_puck`.

**Texture layers** from [ambientCG](https://ambientcg.com): Wallpaper002C, Plaster007, Metal026, Fabric040, Carpet012, Concrete042B, WoodFloor043, Concrete036 and OfficeCeiling001.

**Multiplayer** goes through free public services (see `libs/netroom`): MQTT brokers (EMQX, HiveMQ, Eclipse, Mosquitto), Nostr relays, the PeerJS server and the WebTorrent trackers run by [OpenWebTorrent](https://openwebtorrent.com) and the [WebTorrent](https://webtorrent.io) project.
