# Chore Chaos

A 1–4 player local party game: everyone gets the same list of chores, does them around a cross-section of a
house, then runs to the bus stop in the yard. Walk up to a glowing object and set it off to knock other players
into a ragdoll; getting hit drops what you carry and resets the chore you were on. First to the set number of
rounds wins. Empty seats can be CPU players (easy / normal / hard).

Everything is in `index.html` (no build step, no libraries).

| Part of `index.html` | What it does |
| --- | --- |
| `PLATS`, `WALLS`, `LADDERS`, `ROOMS` | The house: floors are one-way platforms (`S` drops through), ladders link floors. World is 1600×900, scaled to fit. |
| `CHORES`, `BUS` | Chore stations. `dur` = seconds to hold; `carry` chores go from `from` to `to`. |
| `makeHazards()` | The 13 hazards. Each has a trigger point (`tx`), a danger `zone` (flashes red while it arms, CPUs use it), and `hit(t)` returning live hit boxes while it fires. |
| `updatePlayer`, `pose`, `knock`, `updateRag` | Movement, the walking pose, and the Verlet ragdoll a pose turns into when hit. |
| `botThink`, `navTo` | CPU players: pick the nearest chore, use ladders, dodge, and set off hazards when someone else is in the zone. |
| `drawStatic`, `drawHazard`, `drawCharacter` | All art is drawn in code; the house is drawn once into an offscreen canvas. |

Testing hooks in the console: `Game.start({slots:['cpu','cpu','cpu','cpu']})`, `Game.run(seconds)` (fast-forward),
`Game.trigger('chandelier')`, `Game.knock(0)`.
