# randomGame

Browser games by Harshan, each in its own folder, published with GitHub Pages
(https://pahulpunia.github.io/randomGame/). Claude writes the code; the owner plays and reports bugs (often
with screenshots, which are the ground truth, even when they contradict what you expect).

| Folder | What it is |
| --- | --- |
| `Grinwells/` | Grinwell's: Night Shift, a FNAF-style 3D horror game. Built from `src/` into one `index.html` (`node Grinwells/build.js`). Its README explains every file. |
| `Puzzle Hub/` | NYT-style daily puzzle games + multiplayer, one ~1 MB `index.html`. **Its source files (`src/*.js`, `style.css`, `build.py`) are not in the repo**, so edit `index.html` directly unless they get committed. |
| `index.html` (root) | Home screen listing every game folder automatically. A new game is a new folder with an `index.html` and a `game.json` (`title`, `tagline`, `color`, `tags`, `order`) for its card. |
| `libs/` | Shared code and tools for every project: three.js, multiplayer (`netroom`), a puzzle solver (`exact-cover`), and test/push tools. See `libs/README.md`. |

## Rules

- Work only in the folder of the game you were asked about, plus `libs/`. Other sessions work on the other games at the same time.
- Changing something in `libs/` affects every game: keep it backward compatible and say so in your commit.
- Push straight to `main` (that's how Pages deploys). Use `libs/tools/push.sh`, which handles "remote has new commits" and shallow-clone push errors. Commits carry a `Co-Authored-By` trailer (and `Claude-Session` with the session URL).
- Games must work as a single page opened from GitHub Pages, desktop first (the owner plays on a PC) and on phones.
- Only original characters, names and art; no copies of other games' branding or puzzles.

## Testing (don't write a new harness, use these)

```sh
node libs/tools/pagetest.mjs "Puzzle Hub" --view both            # screenshots + every page error
node libs/tools/pagetest.mjs Grinwells --wait 4000 --view 1280x720
node libs/exact-cover/test.mjs                                    # check a puzzle is uniquely solvable: libs/exact-cover
cd libs/netroom/test && npm install && cd - && node libs/netroom/test/run.mjs   # multiplayer over local relays
```

For longer custom scripts, `import { launch, newPage, pageUrl } from './libs/tools/pw.mjs'` (Playwright is
installed globally; Chrome is `/usr/bin/google-chrome`; WebGL runs through SwiftShader, slowly).
The sandbox can't reach the public multiplayer servers: test against `libs/netroom/test/relays.mjs`.

Before saying a puzzle works, check it with `libs/exact-cover` (one solution, no more) and screenshot it
at desktop size.
