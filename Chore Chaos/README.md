# Chore Chaos

A 2–4 player local party game played in turns. One player is the **runner**: they get their chores one at a
time, in a set order (hold the action key at each one), and the last step is leaving in the car. Everyone else
is a **trapper**: left/right picks one of the traps on screen and the action key sets it off. Some traps you
take over instead (the garden gnome, the toy robot, the robot vacuum, the RC car): for a few seconds you walk or
drive them around, and the action key winds up an attack. One hit ends the run. 1 point per chore, +2 for getting
out; after everyone has run (1–3 times each) the most points wins, ties go to the fastest escapes. Empty seats can
be CPUs (easy / normal / hard).

Controls are the same three for everyone: move, jump, action. Keys W A S D, I J K L, the arrow keys, a
controller (stick, A, B) or on-screen buttons on a phone. The runner uses the action key to duck, do chores and go
through doors (W goes up the stairs).

## Building

`index.html` is built from `src/` by the shared build script: `node libs/tools/build.mjs "Chore Chaos"` (or
`node "Chore Chaos/build.js"`, which runs it; `--check` says if `index.html` is out of date, `--watch` rebuilds on
save). Never edit `index.html` by hand. `src/index.html` is the page and runs as it is while you work; it loads the
scripts in order and the build pastes them in (each file starts with `'use strict'`).

| File in `src/` | What it does |
| --- | --- |
| `index.html` | The page: styles, menu, pause and results screens, and the script tags in load order. |
| `core.js` | Sizes (`VH` = world units on screen top to bottom, `GY` = floor line, `BACK` = where wall meets floor), CPU skill table, sound, input (keyboard, controllers, touch), the game state `G`. |
| `world.js` | The five areas, the doors between them (`routeDoor` finds the way), the chores and the car. |
| `hazards.js` | The 27 traps. One-shot traps: idle → arm (their own wind-up, no markers) → fire → cool. Taken-over traps (`kind: 'ctrl'`): a trapper drives them for `CTRL_T` seconds; attacks wind up for `WIND` seconds first. `zone` is only used by CPUs. `ARM`, `RELOAD`, `GRACE` are the main balance knobs. |
| `body.js` | Characters are always ragdolls: each point is pulled toward the animation pose by a spring (`STIFF`), so arms and heads flop; a hit turns the springs off. `pose()` is the animation. |
| `runner.js` | Runner movement, doors, chores, kicking balls; trapper cursor and taking over traps. |
| `cpu.js` | CPU runners (walk to the chore through doors, jump/duck/run from traps) and CPU trappers (aim at where the runner will be, chase with taken-over traps). `gap` in the skill table spaces out CPU traps. |
| `flow.js` | Turns, scoring, camera, loose balls (`makeProps`), the fixed 60 Hz `step`. |
| `gfx.js` | Drawing helpers. Everything is vector-drawn each frame at screen resolution. `box3` draws furniture in one-point perspective around the camera, `fx`/`floor*` draw floors that fan toward you, `layer(f, …)` draws parallax layers. |
| `areas.js` | The art for each area (`PAINT`) and the layer in front of the player (`FORE`). |
| `hazart.js` | The art for each trap. |
| `draw.js` | Characters, carried items, chore and door tags, trapper rings, HUD and `render()`. |
| `ui.js` | Menu, touch buttons, pause, main loop, and test hooks: `Game.start({slots:['cpu','cpu','cpu','cpu']})`, `Game.run(seconds)`, `Game.goto('garden', 600)`, `Game.trigger('fridge')`, `Game.knock()`. |
