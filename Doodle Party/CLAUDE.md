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

From the home screen chat, 2026-12-28 (the owner asked for cloud saves, an open-rooms list and friends):
- `RGAccount` (libs/account) is now in every build too, next to `RGSettings`. Signed-in players show up to
  their friends as playing this game; nothing to do for that.
- Cloud saves, for anything it keeps between visits (if nothing, skip this): when `RGAccount.current()` is someone, also
  `RGAccount.saves.save('Doodle Party', data)` whenever you save (JSON-able, up to 200 KB), and at start
  `const s = await RGAccount.saves.load('Doodle Party')` (`{ data, t }` or null): use it when `s.t` is newer than your
  local save. The account panel on the home screen lists saves and can delete them.
- Open rooms: while someone hosts a `NetRoom.session` room it's listed on the home screen ("Playing now")
  with a Join button, by itself after your next build. Pass `{ title: 'Word Duel' }` in the session opts to
  name which game it is, or `{ listed: false }` for a private room.
- Join links: the home screen and friends' Join buttons open `this page?join=CODE&game=ID`. At start, if
  `NetRoom.joinLink()` gives `{ code, game }`, go straight into that game's room with that code (skip the menu).
