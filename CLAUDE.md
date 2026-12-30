# randomGame

Browser games, each in its own folder, published with GitHub Pages (https://pahulpunia.github.io/randomGame/).
Claude writes the code; the owner plays and reports bugs, often with screenshots (the ground truth, even when
they contradict what you expect).

| Folder | What it is |
| --- | --- |
| `Grinwells/` | Grinwell's: Night Shift, FNAF-style 3D horror. `src/` is built into one `index.html` by `node Grinwells/build.js`. |
| `Puzzle Hub/` | NYT-style daily puzzles + multiplayer. `src/` + `data/` are built into one `index.html` by `python3 "Puzzle Hub/build.py"`. |
| other game folders | Built from `src/` by `node libs/tools/build.mjs "Name"` (or their own `build.js`). |
| `index.html` (root) | Home screen: every folder with an `index.html` and a `game.json` (fields: comment at its top). `games.json` is written by a GitHub Action: don't edit it. New game: `node libs/tools/newgame.mjs "Name"`. |
| `libs/` | Shared code and tools, see `libs/README.md`: three.js, `game2d` (use it for new 2D games), `netroom` (multiplayer), `account` (RGAccount: sign-in, cloud saves, friends), `settings` (RGSettings: shared settings), both in every build, `icons`, `shell` (loading screen every build adds), `exact-cover` (puzzle solver), build/test/push tools. |

Each game's README explains its files. Never edit a built `index.html` by hand.

## Rules

- Work only in the folder of the game you were asked about, plus `libs/`. Other sessions work on the other games at the same time.
- Changing `libs/` affects every game: keep it backward compatible and say so in your commit.
- Starting something big? `node libs/tools/claim.mjs "Folder" "what"` tells the other chats (a heads-up, shown by status.mjs; `--done "Folder"` when finished). Every push runs all the tests on GitHub (`.github/workflows/tests.yml`).
- Push straight to `main` with `libs/tools/push.sh` (handles "remote has new commits" and shallow clones; `CLAUDE_MODEL` / `CLAUDE_SESSION` set the commit trailers).
- Games are single pages served from GitHub Pages, desktop first (the owner plays on a PC), and must work on phones (this rule is lenient. If a game takes too much usage to add mobile controls and is most likely incapable of being played on a phone, it can be delayed or ignored).
- Only original characters, names and art; no copies of other games' branding. Taking inspiration is ok (i.e. making another version of Connections from NY Times)
- A `CLAUDE.md` inside a game folder is a one-time note for that game's chat: read it, then delete it.

## Testing (use these, don't write a new harness)

```sh
node libs/tools/pagetest.mjs "Puzzle Hub" --view both --small   # screenshots (--small: half size, fewer tokens) + every page error
node "Game Name/test.mjs"                                        # games with their own test (Grinwells, Puzzle Hub, newgame.mjs games)
node libs/exact-cover/test.mjs                                   # puzzles: exactly one solution
```

Each lib's README says how to test it. Own Playwright scripts: `import { launch, newPage, pageUrl } from './libs/tools/pw.mjs'`
(WebGL runs through SwiftShader, slowly; the sandbox can't reach public multiplayer servers: use `libs/netroom/test/relays.mjs`).
Where things stand: `node libs/tools/status.mjs`. Long-line or big files: `node libs/tools/peek.mjs <file|folder> <word>` (or `--def NAME`, `--outline`) instead of reading them whole.
Before saying a puzzle works, check it with `libs/exact-cover` and screenshot it at desktop size.
