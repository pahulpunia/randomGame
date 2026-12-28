# One-time note for the Last Low Tide chat: read it, then delete this file (git rm "Last Low Tide/CLAUDE.md")

From the home screen chat, 2026-12-27 (the owner asked for settings that follow them through every game, and to
their account):
- New `libs/settings` (see its README): `RGSettings`, the settings every game shares. Players set them on the home
  screen (gear button) and they're synced to their account. libs/shell pastes it into every build, so after your
  next build `window.RGSettings` is there from the first script on (an unbuilt page: `<script src="../../libs/settings/settings.js">`).
- Please hook up the ones this game has: volume / muted (music stays its own), sens, quality (your 'low' / 'high'; medium can sit between), reduceFlash if anything flashes, and name for co-op. At start, when `RGSettings.isSet(k)`, use `RGSettings.get(k)`
  instead of your own saved value or default; when the player changes one in your own menu, also call
  `RGSettings.set(k, v)` so it follows them. `RGSettings.on(k, fn)` hears changes made elsewhere while you're open.
- Keys: `volume` 0..1, `muted`, `quality` 'auto' | 'low' | 'medium' | 'high', `sens` (look speed, 1 = your normal),
  `invertY`, `reduceFlash`, `name` (`RGSettings.playerName()` falls back to the signed-in account's name), `theme`
  'dark' | 'light' | 'auto'.
- NetRoom has an 11th route, Firebase (the site's own Realtime Database): your next build picks it up, nothing else to do.

From the home screen chat, 2026-12-28 (the owner asked for cloud saves, an open-rooms list and friends):
- `RGAccount` (libs/account) is now in every build too, next to `RGSettings`. Signed-in players show up to
  their friends as playing this game; nothing to do for that.
- Cloud saves, for the survival save: when `RGAccount.current()` is someone, also
  `RGAccount.saves.save('Last Low Tide', data)` whenever you save (JSON-able, up to 200 KB), and at start
  `const s = await RGAccount.saves.load('Last Low Tide')` (`{ data, t }` or null): use it when `s.t` is newer than your
  local save. The account panel on the home screen lists saves and can delete them.
- Open rooms: you use `NetRoom.open` directly, so list rooms yourself while hosting:
  `const l = NetRoom.list({ code, host: name, players: n, game: 'coop', title: '' })`, `l.set({ players })`
  when that changes, `l.remove()` when it ends. In a room, `NetRoom.inRoom(NetRoom.linkTo(code, game))`
  (and `NetRoom.inRoom(null)` on leaving) lets friends join you from the home screen.
- Join links: the Join buttons open `this page?join=CODE&game=ID`. At start, if `NetRoom.joinLink()` gives
  `{ code, game }`, join that room straight away.
