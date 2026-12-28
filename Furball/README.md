# Furball

Fighter-pilot slang for a dogfight with too many jets in it. The Alley Cats against the Hounds: big team battles with
wingmen who take orders, duels against eight enemy aces, and rooms where up to twelve friends fly in one sky. Modern jets
first, near-future ones after.

You move an aim point and the jet flies itself there (War Thunder style "mouse aim"), but speed, height and G are real
enough to decide who wins: hard turns cost speed, every jet has a speed where it turns tightest, thin air helps nobody.

## What the owner asked for (keep it that way)

- The mouse has to feel like War Thunder's: one pixel of mouse moves the ring one pixel, a small move is a small bank, and
  aiming down pushes the nose down. The jet never rolls onto its back for a small move (`steerHand()`; the test checks it).
- Not stretched: a camera well behind the jet with a normal lens, thin vapor.
- Green, War Thunder-like display and menus, without copying its art.
- Space fires missiles. Shells drop and slow down, so nobody snipes from two miles; aces dodge when you point at them.
- No music in fights. Real jet recordings for the sound. Blackouts only after long hard pulls.
- Wings fly off when a missile hits, and shells tear up the exact spot they hit (`damage.js`). On your own jet the fireball stays small,
  so that you see the wing go.
- An afterburner that looks real, also from behind where you always see it: bright diamonds in a ragged flame (`FX.burnMat`).
- Big moves come first, not "later": WebGPU before the effects that need it, because putting it off makes the job bigger.
- Later: a choice of flying feel (arcade or simulator).

## Files

`src/` is built into one `index.html` by `node libs/tools/build.mjs "Furball"`. Plain scripts sharing one scope, in this order:

| File | What it is |
| --- | --- |
| `core.js` | Vectors, random numbers, saved settings (shared with the other games through RGSettings), air density. |
| `jets.js` | Guns and jets: every number a jet flies by. Tune here. |
| `jet-parts.js`, `damage.js` | Points all over every jet (written by `tools/make-jets.mjs`), and what a hit does: which part, when it comes off, how the jet flies without it (`feel()`). |
| `../libs/webgpu/` | Draws all of it with WebGPU, or WebGL where there is none (`Gfx.start`, `Gfx.gpu`). The shaders in these files are GLSL and run on both, so write them once. `?webgl` / `?webgpu` in the address picks one for testing. A graphics card that keeps refusing something gets WebGL by itself (`Gfx.trouble`). |
| `sim.js` | The fight with no graphics in it: `fly()` (forces, energy), `steer()` (the computer pilots' autopilot) and `steerHand()` (yours), guns, missiles, flares, damage, `World`. 60 steps a second. |
| `ai.js` | Computer pilots. They fly the same jets with the same autopilot; `LEVELS` and the skill number only change how well they see, aim and think ahead. |
| `sky.js`, `land.js`, `gfx.js`, `land3d.js`, `clouds.js` | Light and air for five times of day, the three maps, the picture pipeline, ground and water, clouds you can hide in (`Clouds.between` is what blocks missile locks and eyes). |
| `planes.js`, `jet-lines.js`, `models/` | Jets, their paint and squadron marks. The models are made by `tools/make-jets.mjs`. |
| `fx.js`, `sparks.js`, `haze.js` | Tracers, smoke, vapor, explosions, the afterburner; sparks by the ten thousand, worked out by the graphics card (WebGPU only); air that shimmers behind engines and round blasts. |
| `debris.js` | Pieces of jets that fall, and what a wound does afterwards: fuel, fire, smoke. A piece is the same model showing only one stretch of it (`uPart` in `planes.js`). |
| `cockpit.js` | The view from the seat with its working screens. |
| `input.js`, `pilot.js`, `hud.js`, `hints.js` | Mouse and keys, controller, phone; the camera; the display; short hints on your first flights. |
| `sounds.js`, `audio.js` | The list of sounds (written by `tools/make-sounds.py`) and what plays when: engine by throttle, flybys timed to the closest moment, guns, warnings. |
| `lines.js`, `radio.js` | Radio voices and their captions: who says what, and when. |
| `battle.js`, `ui.js`, `main.js` | The rules, aces and score; the menus (one base screen, `UI.base`); the game loop. |
| `net.js`, `cloud.js` | Playing with friends through `libs/netroom` (its top comment says who decides what); progress saved to your account. |

## Tools

`tools/make-jets.mjs [names]` builds the jets (shapes in `jetkit.mjs`), `make-land.mjs` the maps, `make-boom.mjs` the
explosion pictures, `make-pics.mjs` the map pictures in the menu, `make-voices.py` the radio voices from `lines.json`,
`make-sounds.py` the sounds from free recordings (it says where to get them).
`headless.mjs` loads the fight into Node for tests and tuning.

## Testing

`node "Furball/test.mjs"` (two minutes; `fight`, `sound`, `computer`, `phone`, `online` or `webgpu` runs one part). `?manual` stops the loop so a
script can call `game.tick(dt)`, `?q=low|medium|high|ultra` picks the picture, `game.autofly()` puts a computer pilot in your seat.
