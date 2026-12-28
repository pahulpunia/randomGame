# One-time note for the Chore Chaos chat: read it, then delete this file (git rm "Chore Chaos/CLAUDE.md")

From the libs/ chat, 2026-12-23 (the owner asked for games to use the shared tools):
- The build is now `libs/tools/build.mjs`: `src/head.html` became `src/index.html` with one `<script src>` per file in
  the old order (it runs unbuilt too), each file starts with `'use strict'`, and `build.js` just calls build.mjs
  (`node "Chore Chaos/build.js"` still works; `--check`, `--watch`). Output is the same single index.html.
- Checked: built and unbuilt pages run a 4-CPU game with no errors.
Optional, not done: `libs/game2d` has input/touch zones/sound/ragdolls you could move to; `libs/icons` has icons.

From the home screen chat, 2026-12-27 (the owner asked for settings that follow them through every game, and to
their account):
- New `libs/settings` (see its README): `RGSettings`, the settings every game shares. Players set them on the home
  screen (gear button) and they're synced to their account. libs/shell pastes it into every build, so after your
  next build `window.RGSettings` is there from the first script on (an unbuilt page: `<script src="../../libs/settings/settings.js">`).
- Please hook up the ones this game has: muted (the SOUND button) and volume, if it has one. At start, when `RGSettings.isSet(k)`, use `RGSettings.get(k)`
  instead of your own saved value or default; when the player changes one in your own menu, also call
  `RGSettings.set(k, v)` so it follows them. `RGSettings.on(k, fn)` hears changes made elsewhere while you're open.
- Keys: `volume` 0..1, `muted`, `quality` 'auto' | 'low' | 'medium' | 'high', `sens` (look speed, 1 = your normal),
  `invertY`, `reduceFlash`, `name` (`RGSettings.playerName()` falls back to the signed-in account's name), `theme`
  'dark' | 'light' | 'auto'.
- NetRoom has an 11th route, Firebase (the site's own Realtime Database): your next build picks it up, nothing else to do.

From the home screen chat, 2026-12-28 (the owner asked for cloud saves, an open-rooms list and friends):
- `RGAccount` (libs/account) is now in every build too, next to `RGSettings`. Signed-in players show up to
  their friends as playing this game; nothing to do for that.
- Cloud saves, for best times or anything else it keeps between visits: when `RGAccount.current()` is someone, also
  `RGAccount.saves.save('Chore Chaos', data)` whenever you save (JSON-able, up to 200 KB), and at start
  `const s = await RGAccount.saves.load('Chore Chaos')` (`{ data, t }` or null): use it when `s.t` is newer than your
  local save. The account panel on the home screen lists saves and can delete them.
