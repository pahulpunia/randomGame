# randomGame

Browser games, each in its own folder, published with GitHub Pages
(https://pahulpunia.github.io/randomGame/). Claude writes the code; the owner plays and reports bugs (often
with screenshots, which are the ground truth, even when they contradict what you expect).

| Folder | What it is |
| --- | --- |
| `Grinwells/` | Grinwell's: Night Shift, a FNAF-style 3D horror game. Built from `src/` into one `index.html` (`node Grinwells/build.js`). Its README explains every file. |
| `Puzzle Hub/` | NYT-style daily puzzle games + multiplayer. Built from `src/` + `data/` into one ~1.2 MB `index.html` (`python3 "Puzzle Hub/build.py"`); never edit `index.html` by hand. Its README explains every file. |
| `index.html` (root) | Home screen listing every game folder automatically. Start a new game with `node libs/tools/newgame.mjs "Name"` (a working starter game in `src/`, built into one `index.html` by `node libs/tools/build.mjs "Name"`, with a test). A game is a folder with an `index.html` and a `game.json` (`title`, `tagline`, `color`, `tags`, `order`, plus optional `cover` image and `preview` clip or list of clips, 640×360 H.264, no audio) for its card, and `download` if the game needs more files than its `index.html` to play offline (the card's Download button zips them); the field list is in the comment at the top of the root `index.html`. The list of game folders is `games.json`, rewritten by a GitHub Action (`.github/workflows/games-list.yml`) on every push: don't edit it by hand. |
| `libs/` | Shared code and tools for every project: three.js, a 2D game library (`game2d`: screen, loop, input with split-screen touch zones, drawing, camera, effects, sound, physics/ragdolls, scenes; use it for new 2D games), multiplayer (`netroom`), a puzzle solver (`exact-cover`), and test/push tools. See `libs/README.md`. |

## Rules

- Work only in the folder of the game you were asked about, plus `libs/`. Other sessions work on the other games at the same time.
- Changing something in `libs/` affects every game: keep it backward compatible and say so in your commit.
- Push straight to `main` (that's how Pages deploys). Use `libs/tools/push.sh`, which handles "remote has new commits" and shallow-clone push errors. Commits carry a `Co-Authored-By` trailer (and `Claude-Session` with the session URL).
- Games must work as a single page opened from GitHub Pages, desktop first (the owner plays on a PC) and on phones.
- Only original characters, names and art; no copies of other games' branding or puzzles.

## Testing (don't write a new harness, use these)

```sh
node libs/tools/pagetest.mjs "Puzzle Hub" --view both            # screenshots + every page error
node Grinwells/test.mjs                                           # Grinwell's: render budgets, culling, overlay
node libs/exact-cover/test.mjs                                    # check a puzzle is uniquely solvable: libs/exact-cover
node libs/game2d/test.mjs                                         # after changing libs/game2d (record previews: libs/game2d/record.mjs)
node libs/tools/test.mjs                                          # after changing libs/tools/build.mjs or newgame.mjs
node "Game Name/test.mjs"                                         # games made with newgame.mjs have their own test
cd libs/netroom/test && npm install && cd - && node libs/netroom/test/run.mjs   # multiplayer over local relays
```

For longer custom scripts, `import { launch, newPage, pageUrl } from './libs/tools/pw.mjs'` (Playwright is
installed globally; Chrome is `/usr/bin/google-chrome`; WebGL runs through SwiftShader, slowly).
The sandbox can't reach the public multiplayer servers: test against `libs/netroom/test/relays.mjs`.

Before saying a puzzle works, check it with `libs/exact-cover` (one solution, no more) and screenshot it
at desktop size.
