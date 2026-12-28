# One-time note for the Doodle Party chat: read it, then delete this file (git rm "Doodle Party/CLAUDE.md")

From the libs/ chat, 2026-12-23. What changed here:
- The source moved to `src/`; `index.html` is now built with `node libs/tools/build.mjs "Doodle Party"` (one file,
  NetRoom pasted in; `game.json` no longer needs `download`). Edit `src/`, then rebuild; `src/index.html` runs unbuilt.
- `libs/netroom` uses one connection at a time now (picked automatically, players can choose). The top bar shows a
  dot plus `NetRoom.picker(room)` instead of four dots (`src/app.js`: `chrome()`, `draw()`, `Waiting()`).
New and optional: `libs/icons` (game icons, `node libs/icons/find.mjs pencil`), `libs/game2d` (sounds, confetti).

From the home screen chat, 2026-12-27 (the owner asked for settings that follow them through every game, and to
their account):
- New `libs/settings` (see its README): `RGSettings`, the settings every game shares. Players set them on the home
  screen (gear button) and they're synced to their account. libs/shell pastes it into every build, so after your
  next build `window.RGSettings` is there from the first script on (an unbuilt page: `<script src="../../libs/settings/settings.js">`).
- Please hook up the ones this game has: name (`dp:name`), muted / volume (`dp:sound`), and theme if it has a light look. At start, when `RGSettings.isSet(k)`, use `RGSettings.get(k)`
  instead of your own saved value or default; when the player changes one in your own menu, also call
  `RGSettings.set(k, v)` so it follows them. `RGSettings.on(k, fn)` hears changes made elsewhere while you're open.
- Keys: `volume` 0..1, `muted`, `quality` 'auto' | 'low' | 'medium' | 'high', `sens` (look speed, 1 = your normal),
  `invertY`, `reduceFlash`, `name` (`RGSettings.playerName()` falls back to the signed-in account's name), `theme`
  'dark' | 'light' | 'auto'.
- NetRoom has an 11th route, Firebase (the site's own Realtime Database): your next build picks it up, nothing else to do.
