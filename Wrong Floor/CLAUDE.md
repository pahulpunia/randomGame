# One-time note for the Wrong Floor chat: read it, then delete this file (git rm "Wrong Floor/CLAUDE.md")

From the home screen chat, 2026-12-28 (the owner asked for cloud saves, an open-rooms list and friends):
- `RGAccount` (libs/account) is now in every build too, next to `RGSettings`. Signed-in players show up to
  their friends as playing this game; nothing to do for that.
- Cloud saves, for progress, the notes journal and anything unlocked: when `RGAccount.current()` is someone, also
  `RGAccount.saves.save('Wrong Floor', data)` whenever you save (JSON-able, up to 200 KB), and at start
  `const s = await RGAccount.saves.load('Wrong Floor')` (`{ data, t }` or null): use it when `s.t` is newer than your
  local save. The account panel on the home screen lists saves and can delete them.
- Open rooms: while someone hosts a `NetRoom.session` room it's listed on the home screen ("Playing now")
  with a Join button, by itself after your next build. Pass `{ title: 'Word Duel' }` in the session opts to
  name which game it is, or `{ listed: false }` for a private room.
- Join links: the home screen and friends' Join buttons open `this page?join=CODE&game=ID`. At start, if
  `NetRoom.joinLink()` gives `{ code, game }`, go straight into that game's room with that code (skip the menu).
