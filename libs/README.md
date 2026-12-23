# libs: shared code and tools

Everything here is shared by all the projects in this repo. Pages use it with a relative path
(`../libs/...` from a project folder); the tools run with Node from the repo root.

| Folder | What it's for |
| --- | --- |
| [`three/`](three/README.md) | three.js r187: ES modules, the official addons, and a one-file `three.global.min.js`. |
| [`netroom/`](netroom/README.md) | Serverless multiplayer: rooms over 3 public MQTT relays + PeerJS at once, a shared game state with automatic host hand-over, pass-and-play. Demo and end-to-end test included. |
| [`exact-cover/`](exact-cover/README.md) | Puzzle solver: checks a puzzle has exactly one solution, solves it, generates grids. Sudoku, queens/crowns and domino helpers. |
| [`game2d/`](game2d/README.md) | 2D canvas games: screen fitting, fixed 60 Hz loop, keyboard/mouse/touch/gamepad input with per-player control sets and split-screen touch zones (halves can face each other on one phone), cartoon drawing, camera, tweens, particles, synth sound effects, bodies and Verlet ragdolls, scenes, countdown, pause menu. Also a confetti/effects overlay for DOM apps, a demo, tests and a preview-clip recorder. |
| `tools/` | Command-line helpers for building and testing (below). |

## tools/

**`pagetest.mjs`**: load any page headlessly, run steps, screenshot it and list every error. WebGL works (SwiftShader), the repo is served over http so modules and `fetch` work, and the sandbox's proxy noise is filtered out.

```sh
node libs/tools/pagetest.mjs "Puzzle Hub" --view both                       # desktop + phone screenshots, errors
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
