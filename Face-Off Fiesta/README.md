# Face-Off Fiesta

Eighteen quick two-player mini-games on one screen. Two people can lay a phone flat between them (each plays on
their own half; the top half is turned around for the second player), sit side by side at one keyboard, use
gamepads, or one person can play against the computer (easy / normal / hard). **Tournament** plays random
mini-games until someone has 3, 5 or 7 wins; **Pick a game** plays one game as often as you like.

Built on the shared 2D library, `libs/game2d`.

| Mini-game | How it plays | Touch | Keys (BLUE / RED) |
| --- | --- | --- | --- |
| Tug of War | Tap fastest to drag the flag over your line | tap your half | SPACE / ENTER |
| Quick Draw | Tap first when the lantern turns green; too early loses the round (best of 3) | tap | SPACE / ENTER |
| Puck Rush | Air hockey, first to 3 | drag your mallet | W A S D / arrows |
| Rally | Paddle ball that speeds up, first to 3 | drag your paddle | W A S D / arrows |
| Bumper Sumo | Bump the other blob off a shrinking ice ring (best of 3) | stick + DASH | W A S D + SPACE / arrows + ENTER |
| Light Trails | Light bikes: make the other one crash (best of 3) | left / right of your half turns | W A S D / arrows steer |
| Tank Tango | Bouncing shells, one hit wins the round (best of 3) | stick + FIRE | W A S D + SPACE / arrows + ENTER |
| Spot Kick | Penalty shoot-out: tap to shoot, move to save (3 each, then sudden death) | tap / your half's two sides | SPACE + A D (W S) / ENTER + ← → (↑ ↓) |
| Ice Slide | Curling: aim, power, closest stone wins | tap | SPACE / ENTER |
| Math Clash | First to pick the right answer; a wrong pick freezes you (first to 5) | tap the answer | A D / ← → |
| Color Snap | Tap when the word matches its ink; wrong taps give the other player a point (first to 5) | tap | SPACE / ENTER |
| Pop Pump | Hold to blow up your balloon; biggest one that didn't pop wins (best of 3) | hold | hold SPACE / ENTER |
| Turbo Laps | Kart race, the gas is always on: steer, first to two laps (best of 3) | hold the left / right of your half | A D / ← → |
| Stack Up | Drop the sliding block; overhangs get cut off; first to a tower of ten (best of 3) | tap | SPACE / ENTER |
| Hot Potato | Throw it back on the side the arrow shows; wrong side fumbles; don't hold it when it pops (best of 3) | tap the left / right of your half | A D / ← → |
| Copycat | Repeat the pads' pattern, one longer each time; the first to slip loses | your four pads | W A S D / arrows |
| Paint Grab | Roll over the floor, grab paint buckets; most floor after 30 s wins | drag your roller | W A S D / arrows |
| Snowball Fight | Slide, hide behind snow walls that crumble, three hits wins; snowballs speed up when nobody gets hit | stick + THROW | A D + SPACE / ← → + ENTER |

## How it fits together

Every mini-game is played in one **arena** of 540 × 960 units with BLUE (player 0) at the bottom and RED (player 1)
at the top. On a portrait screen it is drawn as it is; on a landscape screen it is turned a quarter turn so BLUE is
on the left and RED on the right. Mini-games never deal with this: each step they get both players' input already
turned into arena directions and positions (`M.in[i]`), and they draw in arena units. Text for a player is drawn
in that player's own half, facing them (`pframe`).

## Files

`index.html` is the page people play. It is built from `src/` plus `libs/game2d/game2d.js`, all pasted into one file so
it works on its own: run `node libs/tools/build.mjs "Face-Off Fiesta"` after changing anything (add `--watch` to
rebuild on every save), and never edit `index.html` by hand. `src/index.html` also works unbuilt, through
`node libs/tools/serve.mjs`.

| File | What it does |
| --- | --- |
| `src/index.html` | The source page: the page shell and the list of scripts, in load order. |
| `src/core.js` | The game (`g`), the arena and screen layout (`arena`, `toArena`, `LAYOUT`), touch zones per player (`setZones`, `TOUCH` layouts), input for keys / gamepads / touch / computer (`readHuman`, `SEATS`), each player's half (`pframe`), drawing helpers (`blob`, `pips`), the mini-game registry (`defineGame`) and the match object `M` (`roundOver`, `point`, `win`, `say`, `countIn`). |
| `src/games/*.js` | One mini-game each. A game is `{ id, name, color, bg, how, hint, first, input, start, round, update, cpu, render, hud, icon }`: `first` is how many rounds win it, `cpu(M, i, dt, level)` returns the computer's input. |
| `src/ui.js` | Title, game picker, the match flow (intro with "ready?" → countdown → play → result), the tournament, the champion screen, the home-screen cover, and test hooks. |
| `test.mjs` | The test: `node "Face-Off Fiesta/test.mjs"` (see below). |
| `game.json`, `cover.jpg`, `preview-*.mp4` | The home-screen card: its text, cover picture and the clips it plays. |

To add a mini-game: copy one of `src/games/`, give it a new `id`, add its `<script>` to `src/index.html` before
`ui.js`, and give it a `cpu` so it can be played against the computer (each level should beat the one below it).

## Testing

```sh
node "Face-Off Fiesta/test.mjs"                             # everything below, on a computer and on a phone
node libs/tools/pagetest.mjs "Face-Off Fiesta" --view both  # quick screenshots + page errors
```

`test.mjs` checks that `index.html` is up to date, starts a tournament from the menu, plays every mini-game computer
vs computer to a winner, checks the controls reach the right player the right way round (face to face on a phone,
side by side on keys), and goes from a result to the next game and to the champion screen, with no page errors.

Test hooks for Playwright or the console (load the page with `?g2d-manual` to step time yourself):
`FF.play('hockey', { p1: 1, p2: 2 })` starts a game straight away (`p1` / `p2`: `null` = a person, `0` / `1` / `2` =
computer level; two computers play a demo), `FF.inspect()` shows the scene, phase, score and winner, `FF.games()`
lists the ids, `FF.cover()` shows the cover picture, and `Game2D.debug` (step, key, tapControl, press...) drives input.

## The home-screen card

The clips are computer vs computer, recorded frame by frame with `libs/game2d/record.mjs` (640 × 360, no sound), e.g.:

```sh
node libs/game2d/record.mjs "Face-Off Fiesta" --setup "FF.play('hockey',{p1:2,p2:1})" --warmup 470 --seconds 6 --out "Face-Off Fiesta/preview-hockey.mp4"
```

(sumo: `{p1:2,p2:2}`, warmup 330; tanks: `{p1:2,p2:1}`, warmup 140; trails: `{p1:2,p2:2}`, warmup 3560; laps: `{p1:2,p2:1}`,
warmup 150; snow: `{p1:2,p2:1}`, warmup 2840.) The cover is
a 640 × 360 screenshot of `FF.cover()`, saved as JPEG.
