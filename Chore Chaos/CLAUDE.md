# One-time note for the Chore Chaos chat: read it, then delete this file (git rm "Chore Chaos/CLAUDE.md")

From the libs/ chat, 2026-12-23 (the owner asked for games to use the shared tools):
- The build is now `libs/tools/build.mjs`: `src/head.html` became `src/index.html` with one `<script src>` per file in
  the old order (it runs unbuilt too), each file starts with `'use strict'`, and `build.js` just calls build.mjs
  (`node "Chore Chaos/build.js"` still works; `--check`, `--watch`). Output is the same single index.html.
- Checked: built and unbuilt pages run a 4-CPU game with no errors.
Optional, not done: `libs/game2d` has input/touch zones/sound/ragdolls you could move to; `libs/icons` has icons.
