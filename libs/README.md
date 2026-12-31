# libs: shared code and tools

Everything here is shared by all the projects in this repo. Pages use it with a relative path
(`../libs/...` from a project folder); the tools run with Node from the repo root.

| Folder | What it's for |
| --- | --- |
| [`three/`](three/README.md) | three.js r187: ES modules, the official addons, and a one-file `three.global.min.js`. |
| [`webgpu/`](webgpu/README.md) | Draws a three.js scene with WebGPU from the same GLSL `ShaderMaterial`s that WebGL uses (it translates them), so a game has one set of shaders and falls back to WebGL by itself. Furball runs on it. |
| [`netroom/`](netroom/README.md) | Serverless multiplayer: rooms over one route at a time, picked automatically or by the player (public MQTT brokers, Nostr relays, PeerJS, WebTorrent trackers), a shared game state with automatic host hand-over, pass-and-play. Demo and end-to-end test included. |
| [`account/`](account/README.md) | One sign-in for every page on the site (Firebase, username + password): the home screen's account button, `RGAccount` for games, the Realtime Database rules, and Firebase's Auth emulator for tests. |
| [`settings/`](settings/README.md) | `RGSettings`: the settings every game shares (volume, look speed, graphics, name, theme...), set on the home screen and synced to the player's account. Every built game has it (libs/shell pastes it in). |
| [`exact-cover/`](exact-cover/README.md) | Puzzle solver: checks a puzzle has exactly one solution, solves it, generates grids. Sudoku, queens/crowns and domino helpers. |
| [`game2d/`](game2d/README.md) | 2D canvas games: screen fitting, fixed 60 Hz loop, keyboard/mouse/touch/gamepad input with per-player control sets and split-screen touch zones (halves can face each other on one phone), cartoon drawing, camera, tweens, particles, synth sound effects, bodies and Verlet ragdolls, scenes, countdown, pause menu. Also a confetti/effects overlay for DOM apps, a demo, tests and a preview-clip recorder. |
| [`icons/`](icons/README.md) | 1,105 game icons in one style (Tabler, MIT, and 35 of our own such as spear, cloth and workbench), outline and filled: SVG files, a helper for HTML and canvas, a searchable gallery (`icons/index.html`), and copies of the generic icons the games drew before. |
| `tools/` | Command-line helpers for building and testing (below). |

## tools/

**`newgame.mjs`**: start a new game. It makes a folder with a small working game wired to the shared libraries
(source files in `src/`, `game.json` for its home-screen card, a README and a test), builds it and prints what to do next.

```sh
node libs/tools/newgame.mjs "Star Catch"                  # canvas game on libs/game2d (catch falling stars), 1 player
node libs/tools/newgame.mjs "Star Catch" --players 2      # 2 players on one screen: on a phone the halves face each other
node libs/tools/newgame.mjs "Tile Tap" --template dom     # page game (HTML buttons) with Game2D's sound and confetti
node libs/tools/newgame.mjs "Dark Maze" --template 3d     # first-person three.js game: maze, flashlight, keys, touch stick, icons
node libs/tools/newgame.mjs --help                        # --title, --tagline, --color, --tags, --hidden, --test
```

**`build.mjs`**: build a game's single-file `index.html` from its source page (`<game>/src/index.html`): every local
script (including `../../libs/...`), stylesheet, icon, picture and `asset('...')` file is pasted in, so the game works
from GitHub Pages and as one downloaded file. The source page is a normal page that also works unbuilt.

```sh
node libs/tools/build.mjs "Star Catch"           # src/index.html -> index.html (prints what went in, warns about big files)
node libs/tools/build.mjs "Star Catch" --check   # exit 1 if index.html is older than src/ (game tests run this)
node libs/tools/build.mjs "Star Catch" --watch   # rebuild on every save
```

In the source page: `<script src>` and `<link rel="stylesheet">` are pasted in, in order; `url()` and `@import` in CSS,
`<img>`, `<audio>`, `<video>` and icons become `data:` URLs; files code loads go through
`const asset = p => (window.ASSETS && window.ASSETS[p]) || p;` and `asset('art/hero.png')` (names built in code:
`<meta name="assets" content="art/*.png">`); `data-keep` leaves a file separate (list it in `"download"` in game.json).
Older games keep their own build scripts (Chore Chaos `build.js`, Grinwell's `build.js`, Puzzle Hub `build.py`).

`node libs/tools/test.mjs` tests both tools (it makes and removes throwaway `_tools-test-*` games).

**`claim.mjs`**: tell the other chats what you're working on: `node libs/tools/claim.mjs "Wrong Floor" "redoing the lighting"`, then `--done "Wrong Floor"`. Just a heads-up (nothing is blocked); claims show at the top of status.mjs and run out after 4 h (`--hours`). Every push to main also runs every test on GitHub (`.github/workflows/tests.yml`); a failure emails the owner.

**`status.mjs`**: the whole repo at a glance: every game folder's last commit, how it's built and whether its
`index.html` is older than its `src/`, its test, and any one-time note (`CLAUDE.md`) waiting in it.
`node libs/tools/status.mjs` or `node libs/tools/status.mjs "Puzzle Hub"` (adds its last 5 commits).

**`peek.mjs`**: read code without reading whole files (saves tokens on long-line files such as Grinwell's `src/` or
built pages, where `grep` prints 1,000-character lines).

```sh
node libs/tools/peek.mjs Grinwells/src uSnap             # every match, 70 characters either side, with file:line:col
node libs/tools/peek.mjs Grinwells/src --def drawScene   # the whole function (also const/let/class/method)
node libs/tools/peek.mjs libs/netroom/netroom.js --outline   # top-level definitions with line numbers
```

**`pagetest.mjs`**: load any page headlessly, run steps, screenshot it and list every error. WebGL works (SwiftShader), the repo is served over http so modules and `fetch` work, and the sandbox's proxy noise is filtered out.

```sh
node libs/tools/pagetest.mjs "Puzzle Hub" --view both                       # desktop + phone screenshots, errors
node libs/tools/pagetest.mjs "Puzzle Hub" --small                           # half-size screenshots: a quarter of the image tokens
node libs/tools/pagetest.mjs "Puzzle Hub/index.html#/sudoku" --view mobile --wait 1200
node libs/tools/pagetest.mjs Grinwells --view 1280x720 --wait 4000 --eval "typeof THREE"
node libs/tools/pagetest.mjs "Puzzle Hub" --steps steps.mjs --strict         # exit 1 on any page error
node libs/tools/pagetest.mjs --help
```

A steps file: `export default async ({ page, shot, wait, ev, log }) => { await ev("App.go('sudoku')"); await wait(500); await shot('sudoku'); await page.keyboard.press('5'); }`.
Screenshots go to `/tmp/pagetest/<view>_<name>.png` (open them with the Read tool).

**`pw.mjs`**: the same setup for your own Playwright scripts: `launch()`, `newPage(browser, 'mobile')` (returns `{ page, errors, logs }`), `pageUrl('Grinwells/index.html')`, `closeServer()`, `VIEWS`, `GL_ARGS`. It finds the global Playwright install by itself, so no `npm install` is needed.

**`serve.mjs`**: static server for the repo (`node libs/tools/serve.mjs 8080`), for pages that use ES modules or `fetch`.

**`push.sh`**: commit and push to main, rebasing only your own commits when another session pushed first, and avoiding the "pack too large" error of shallow clones.

```sh
CLAUDE_MODEL="Claude Opus 5.5" CLAUDE_SESSION="https://claude.ai/code/session_..." libs/tools/push.sh "Puzzle Hub: fix Domino Logic" "Puzzle Hub"
```

- `shell/`: loading screen + Ctrl+W check added by every build (shell/README.md)
