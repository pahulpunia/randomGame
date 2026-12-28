# One-time note for the Face-Off Fiesta chat: read it, then delete this file (git rm "Face-Off Fiesta/CLAUDE.md")

From the home screen chat, 2026-12-27 (the owner asked for settings that follow them through every game, and to
their account):
- New `libs/settings` (see its README): `RGSettings`, the settings every game shares. Players set them on the home
  screen (gear button) and they're synced to their account. libs/shell pastes it into every build, so after your
  next build `window.RGSettings` is there from the first script on (an unbuilt page: `<script src="../../libs/settings/settings.js">`).
- Please hook up the ones this game has: muted and volume (`Game2D.sound.muted` / `.volume`; yours is saved as `faceoff:muted`). At start, when `RGSettings.isSet(k)`, use `RGSettings.get(k)`
  instead of your own saved value or default; when the player changes one in your own menu, also call
  `RGSettings.set(k, v)` so it follows them. `RGSettings.on(k, fn)` hears changes made elsewhere while you're open.
- Keys: `volume` 0..1, `muted`, `quality` 'auto' | 'low' | 'medium' | 'high', `sens` (look speed, 1 = your normal),
  `invertY`, `reduceFlash`, `name` (`RGSettings.playerName()` falls back to the signed-in account's name), `theme`
  'dark' | 'light' | 'auto'.
- NetRoom has an 11th route, Firebase (the site's own Realtime Database): your next build picks it up, nothing else to do.

From the home screen chat, 2026-12-28 (the owner asked for cloud saves, an open-rooms list and friends):
- `RGAccount` (libs/account) is now in every build too, next to `RGSettings`. Signed-in players show up to
  their friends as playing this game; nothing to do for that.
- Cloud saves, for anything it keeps between visits, like wins or unlocks: when `RGAccount.current()` is someone, also
  `RGAccount.saves.save('Face-Off Fiesta', data)` whenever you save (JSON-able, up to 200 KB), and at start
  `const s = await RGAccount.saves.load('Face-Off Fiesta')` (`{ data, t }` or null): use it when `s.t` is newer than your
  local save. The account panel on the home screen lists saves and can delete them.
