# Grinwell's: Night Shift

An original FNAF-style pixel horror game that runs in the browser. Free-roam 3D, jointed low-poly animatronics, a custom WebGL renderer, and procedurally generated textures, music and sound. No external assets or libraries: everything is made in code.

Survive your shift at Grinwell's Family Pizzeria from 12 AM to 6 AM while three mascots roam the building:

- **Gus** (goat) hunts you if he sees you. Stay dark, and shut the door when he's waiting in the doorway or staring through the office window.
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
| `src/10_level-geometry.js` – `14_build-world.js` | Level and prop geometry, the three jointed mascot models. |
| `src/15_screen-fbo.js` – `17_hud.js` | Render targets, the renderer (shadows, silhouettes, bloom), 2D HUD drawing. |
| `src/18_state.js` – `25a_scares.js` | Game state, pathfinding, mascot AI, animation system, player, scares (apparitions, fake footsteps, breathing, fear). |
| `src/26_hud-drawing.js` – `27_render-states.js` | HUD, boot screen, title, menu, newspaper night intros, gameplay, jumpscares, game over and win screens. |
| `src/28_audio.js` – `31_loop.js` | Procedural audio, input, DOM menus, main loop. |

All modules share one scope (they are concatenated in filename order inside a single function), so a module can use anything declared in another.

## Build

Requires [Node.js](https://nodejs.org) (no npm packages needed).

```sh
node build.js          # writes index.html
node build.js --watch  # rebuilds whenever something in src/ changes
```

The build also checks the combined script for syntax errors and reports which source file they're in.
