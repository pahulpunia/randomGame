# One-time note for the Doodle Party chat: read it, then delete this file (git rm "Doodle Party/CLAUDE.md")

From the libs/ chat, 2026-12-23. What changed here:
- The source moved to `src/`; `index.html` is now built with `node libs/tools/build.mjs "Doodle Party"` (one file,
  NetRoom pasted in; `game.json` no longer needs `download`). Edit `src/`, then rebuild; `src/index.html` runs unbuilt.
- `libs/netroom` uses one connection at a time now (picked automatically, players can choose). The top bar shows a
  dot plus `NetRoom.picker(room)` instead of four dots (`src/app.js`: `chrome()`, `draw()`, `Waiting()`).
New and optional: `libs/icons` (game icons, `node libs/icons/find.mjs pencil`), `libs/game2d` (sounds, confetti).
