# Chore Chaos

A 2–4 player local party game played in turns. One player is the **runner**: they get their chores one at a
time, in a set order (hold the action key at each one), and the last step is leaving the house for the bus.
Everyone else is a **trapper**: they pick one of the hazards on screen with left/right and fire it with the
action key. One hit ends the run. 1 point per chore, +2 for getting out; after everyone has run (1–3 times
each) the most points wins, ties go to the fastest escapes. The camera follows the runner, so nobody sees the
whole house. Empty seats can be CPUs (easy / normal / hard).

Controls are the same three for everyone: move, jump, action. Keys W A S D, I J K L, the arrow keys, a
controller (stick, A, B) or on-screen buttons on a phone.

Everything is in `index.html` (no build step, no libraries).

| Part of `index.html` | What it does |
| --- | --- |
| `PLATS`, `WALLS`, `LADDERS`, `ROOMS` | The house: floors are platforms, ladders link floors. World is 1600×900; the camera shows about 890×500 of it. |
| `CHORES`, `BUS`, `newSeq()` | Chore stations (`dur` = seconds to hold; `carry` chores go from `from` to `to`) and the per-round chore order. |
| `makeHazards()` | The 13 hazards. Each has a cursor point (`hx`,`hy`), a danger `zone` (flashes red for `ARM` seconds before it fires; CPUs use it), and `hit(t)` returning live hit boxes. |
| `ARM`, `RELOAD`, `GRACE` | Warning time before a hazard fires, how long a trapper waits between fires, and the safe time at the start of a run. The main balance knobs. |
| `updateRunner`, `updateTrapper` | Runner movement + chores; trapper hazard picking (`visibleHazards()` = on screen, left to right). |
| `pose`, `knock`, `updateRag` | The walking/crouching pose and the Verlet ragdoll it turns into when hit. |
| `botRunner`, `navTo`, `botTrapper` | CPUs: runners path to the chore via ladders and jump/duck/run from hazards; trappers move their cursor to a hazard the runner is standing in and fire after a reaction delay. |
| `startTurn` → `endTurn` → `finishTurn` → `nextTurn` | Turn flow and scoring. |
| `drawStatic`, `drawHazard`, `drawCharacter`, `drawHUD` | All art is drawn in code; the house is drawn once into an offscreen canvas. |

Testing hooks in the console: `Game.start({slots:['cpu','cpu','cpu','cpu']})`, `Game.run(seconds)` (fast-forward),
`Game.trigger('chandelier')`, `Game.knock()` (knocks out the runner).
