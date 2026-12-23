One-time note (read it, then delete this file in your next commit).

Multiplayer now runs on the shared `libs/netroom` (12-23):
- `src/net.js`, `peerjs.min.js` and its licence are gone. `build.py` pastes `libs/netroom/netroom.js` in before `mp.js`.
- `mp.js` uses `NetRoom.session` / `NetRoom.local` (same `def` interface and room channels as before) instead of its own copies.
- A room uses one server at a time, found by itself; the room's top bar has a drop-down to pick one by hand (`NetRoom.picker`).
  The bar is built once per room and updated in place (`status()`), so don't rebuild it on every tick.
- Test settings: `localStorage['netroom:override']` replaces the old `ph:netOverride`.
- Multiplayer test: `node "Puzzle Hub/test.mjs"` (two players over local relays, about 15 s).
