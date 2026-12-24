# Fizz Kickers

Side-on vehicle football: soda-powered household objects (a toaster, a teapot, a rain boot, a fishbowl) drive up walls,
fly, flip and slam a giant tangerine into the other team's juicer. 1v1 or 2v2, 1-3 minute matches, next goal wins on a tie.
An original game: its own name, vehicles, arenas, art and sounds.

| Mode | |
| --- | --- |
| Solo | You (and a computer mate in 2v2) against the computer: Easy, Normal, Hard |
| Duel / Co-op | Two players on one keyboard or gamepads, against each other or against the computer |
| Practice | No clock, endless fizz, R resets |

| | One player | Two on a keyboard | Gamepad |
| --- | --- | --- | --- |
| Drive, aim in the air | WASD / arrows | WASD · arrows | stick |
| Jump; again in the air: hop, or flip toward a direction | Space, J, Z | F · comma | A |
| Fizz: boost the way you point | K, X | G · period | B |
| Burst: shockwave, costs 45 fizz | L, C | H · slash | X |

The field is 3200 units wide, twice the screen. The camera follows you and leans toward the ball (both players and the ball
with two on one screen); an arrow at the edge points to the ball when it is out of sight.

Fizz refills while the wheels touch anything, and from bubbles (+35).

## Files

`index.html` is built: edit `src/`, then `node libs/tools/build.mjs "Fizz Kickers"`.

| File | What it does |
| --- | --- |
| `src/core.js` | The game object, field size (`FW`, `CEIL`, `FLOOR`), teams, saved settings, controls, touch layout, sounds |
| `src/arenas.js` | Arena outlines (left half as corners with radii, mirrored), backdrops, drawing |
| `src/physics.js` | Ball, vehicles (driving on any surface, jump, flip, fizz, burst), collisions. Tuning constants at the top |
| `src/vehicles.js` | The four vehicles' stats (`KINDS`) and pictures, and the tangerine |
| `src/cpu.js` | Computer players; `LEVELS` holds the difficulty settings |
| `src/match.js` | Kick-off, clock, goals, extra time, the camera (`aimCamera`), field and scoreboard drawing, results |
| `src/ui.js` | Menu, start-up, and the `FK` test hook |

`node "Fizz Kickers/test.mjs"` tests controls, match flow and computer matches in every arena. In the console:
`FK.play({ mode: 'solo', size: 2, arena: 1, level: 2 })`.
