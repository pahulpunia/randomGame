# NetRoom: serverless multiplayer

Free multiplayer for any game in this repo, with no server of our own. It's Puzzle Hub's multiplayer code
(Word Duel, Four in a Row, Dots & Boxes) pulled out into one file, so a new game can add online play by
writing three functions.

A room uses **one connection ("route") at a time**. Opening a room tries every route at once, uses the one
the room is already on (the players there answer), or for a new room the first route in the list that connects,
and closes the rest. If that route drops mid-game, everyone looks again and they meet on the next one that works.
Players can also pick a route by hand (a drop-down, `NetRoom.picker(room)`); switching inside a room brings
everyone on Auto along. The routes, in the order Auto prefers them for a new room:

| Route | What it is |
| --- | --- |
| EMQX, HiveMQ, Mosquitto | Public MQTT brokers used as message relays (ports 8084, 8884, 8081). |
| Eclipse | The Eclipse public MQTT broker on port 443, which gets through networks that block the ports above (schools, offices). |
| Firebase | The site's own Firebase Realtime Database (Google's servers, port 443) as a message relay, through its REST API (no SDK): players sign in anonymously, each writes into its own small node of the room, and the rules in `libs/account/database.rules.json` keep it tidy. |
| Nostr Damus, Nostr nos.lol, Nostr Primal | Public Nostr relays (port 443) used as message relays: each message is an ephemeral, signed event (throwaway key, BIP-340 Schnorr in plain JS). |
| PeerJS | A direct WebRTC link between browsers, set up through the PeerJS cloud server. |
| WebTorrent, WebTorrent 2 | Direct WebRTC links between every pair of players, set up through public WebTorrent trackers (what Grinwell's uses). |

Relays (MQTT, Nostr) work on any network that lets the page reach them; direct links have lower latency but can
fail between some home and school networks, so Auto tries relays first (real-time games can set
`NetRoom.configure({ direct: true })` to try direct links first; better: side links).

**Side links** (`session(..., { fast: true })`, `open({ ..., fast: true })`), for real-time games: once players have met in a
room, on whatever route, their browsers also link directly (WebRTC, set up through the room itself, so no other server is
needed). Then everything goes both ways at once and whichever comes first counts, and what you send with
`{ fast: true }` (positions: old news a moment later) goes straight across only, never twice, and not at all while the line
is full. Where two networks don't allow it, or while the link is down, everything goes through the route, as without it.
An everyday pair of players gets 20 to 60 ms instead of a relay's 150 to 400, and a relay that stalls doesn't matter any more.

| File | What it is |
| --- | --- |
| `netroom.js` | The library. Plain script, sets `window.NetRoom`. No build step. |
| `peerjs.min.js` | PeerJS 1.5.5 (MIT, `peerjs-LICENSE.txt`). Loaded on demand from next to `netroom.js`, falling back to jsDelivr and unpkg. |
| `demo.html` | A complete two-player tic-tac-toe in about 60 lines. Start here. |
| `check.html` | "Can I play online here?": tries every route from this network and shows which work (send it to a friend whose school network blocks games: https://pahulpunia.github.io/randomGame/libs/netroom/check.html). |
| `test/relays.mjs` | Local stand-in relays (2 MQTT brokers and a PeerJS server) for testing, because the sandbox can't reach the public ones. |
| `test/firebase.mjs` | The Firebase route against local stand-ins (`test/rtdb.mjs`, a Realtime Database; Firebase's Auth emulator from `libs/account/test`): messages, bursts, two tabs, the rules, clean-up, a whole demo game. |
| `test/run.mjs` | End-to-end test: headless browsers play full games with all relays, MQTT only, PeerJS only, a relay dying mid-game, and the host leaving. |

## Adding multiplayer to a game

```html
<script src="../libs/netroom/netroom.js"></script>
<script>
const Game = {
  id: 'mygame', app: 'my-project',     // app + id + room code make the room's channel name
  min: 2, max: 4,                      // players needed to start, seats (anyone else watches)
  init(players, rand, prev) { return { scores: players.map(() => 0), turn: 0 }; },   // rand() is seeded
  reduce(s, action, playerId) {        // runs on the host only. Return a NEW state, or null to ignore
    const seat = s.players.findIndex(p => p.id === playerId);
    if (seat !== s.turn) return null;
    ...
    return { ...s, turn: (s.turn + 1) % s.players.length /*, phase: 'over' when someone wins */ };
  },
  turnPid: (s) => s.players[s.turn].id // only needed for pass-and-play
};

const room = NetRoom.session(Game, NetRoom.newCode(), 'Ann', (why) => draw(room.state));
room.act({ start: true });   // host, in the lobby: deals players in and calls init()
room.act({ move: 5 });       // anyone: sent to the host, which runs reduce() and broadcasts the new state
</script>
```

- `room.state` is the same on every screen: `{ phase: 'lobby' | 'play' | 'over', players: [{ id, name }], ...yours }`.
- `room.me` is your id; `room.isHost()`, `room.people()` (`[{ id, name, host, me }]`), `room.present(id)`.
- Built-in actions: `{ start: true }` (host, lobby), `{ rematch: true }` (after `phase: 'over'`; `init` gets the old state as `prev`), `{ lobby: true }` (host), `{ join: true }` (someone not seated, during play: calls the optional `def.join(state, { id, name })`, which returns the state with them seated, or null).
- `room.now()` is the host's clock (measured there and back, so within a few milliseconds of right). Deadlines your `reduce` sets with `Date.now()` (it runs on the host) should be counted down with `room.now()`, so timers agree on every screen.
- The host is whoever joined earliest and is still here. If they leave or lose connection for 11 s, the next player becomes host and carries on from their copy. Reloading the page keeps your id (sessionStorage), so you keep your seat.
- `room.emit(data)` + `opts.onEvent(data, fromId)` (5th argument of `session`) send quick messages that aren't part of the state, like cursors or emotes.
  `room.emit(data, { fast: true })` for what is old news a moment later: it never waits in a queue, and may get lost or arrive out of order, so number it.
- `room.way(id)`: how somebody is linked: `{ direct, rtt, off, quiet }` (a side link is open; ms there and back, or null; their clock minus mine; ms since anything came from them).
- `NetRoom.myId(app)` is this tab's player id for an app (the same one `session` uses), `NetRoom.newCode()` a fresh room code.
- `room.net.route` is the route in use (null while it looks), `room.net.upCount()` is 1 when it's connected, `room.net.routes()` lists every route with `{ name, type, ready, up, active }`.
- `NetRoom.picker(room)` returns a `<select>` ("Auto (EMQX)", "HiveMQ", ...) that saves the player's choice in this browser and switches the room; call its `refresh()` when `onChange` gets `'links'`. Or do it yourself: `NetRoom.prefer('HiveMQ')` (or `'auto'`) before opening, `room.net.use('HiveMQ')` in a room.
- `NetRoom.local(Game, ['Ann', 'Bob'], onChange)` gives the same interface for passing one device around, with no network.
- Lower level: `NetRoom.open({ app, game, code, onMsg, onLinks })` returns `{ id, send(kind, data), upCount(), close() }`; `onMsg` gets `{ f: fromId, k: kind, d: data }` from everyone else. Use this for real-time games (positions many times a second) where a host-run reducer doesn't fit.

Keep states small (they're re-sent whole, every 2.5 s and after each move) and JSON-only. Public brokers
mean anyone who guesses a room code can read that room, so never send anything private.

### Open rooms and Join links (the home screen's "Playing now", friends' Join buttons)

- While someone hosts a `session` room, it's listed in the Firebase route's database (`rooms/`, kept fresh every
  20 s, gone when the host leaves; the home screen shows it with a Join button). `opts.listed: false` keeps a room
  private; `opts.title` (or `def.title`) names the game on the list, e.g. `'Word Duel'`.
- `NetRoom.joinLink()`: `{ code, game }` when the page was opened through a Join button (`?join=CODE&game=ID`), else
  null. Go straight into that room.
- With `open()` directly: `const l = NetRoom.list({ code, host, players, game, title })`, `l.set({ players })`,
  `l.remove()`; and `NetRoom.inRoom(NetRoom.linkTo(code, game))` / `NetRoom.inRoom(null)` so signed-in friends can
  follow (`session` does both by itself).

## Settings

`NetRoom.configure({ ... })` before opening a room, or for one browser
`localStorage['netroom:override'] = '{"direct":true}'`:
`routes` (the list above: `{ name, type: 'mqtt' | 'nostr' | 'peer' | 'torrent', url }`), `route` (a route name to
use only that one; a player's own choice wins), `direct`, `probe` / `probeMax` / `search` (timings, ms), `ice`
(STUN servers for direct links), `peer` (options for `new Peer()`, e.g. a self-hosted PeerJS server), `peerLib`,
`hostTimeout`, `tick`. The older `mqtt: [{ name, url }]` (replaces the MQTT routes) and `usePeer: false` still work.

## Testing

```sh
cd libs/netroom/test && npm install && cd -      # once per session (node_modules isn't committed)
node libs/netroom/test/run.mjs                   # full automatic test, about a minute
node libs/netroom/test/relays.mjs                # or just the local relays, then open
                                                 # demo.html?local=9101,9102&nostr=9201&peer=9000&torrent=9301&room=TEST&name=Ann
```

The test plays full games over each kind of route on its own, then checks that a joiner finds a room on the route
its host picked by hand, that two players meet on the route both can reach, that switching by hand brings the other
player along, that losing the route in use mid-game moves both to another, and host hand-over. Test pages point
at the local relays with `NetRoom.configure({ routes: [{ name: 'Local', type: 'mqtt', url: 'ws://127.0.0.1:9101/mqtt' }] })`.

Used by Puzzle Hub (`src/mp.js`, pasted in by its `build.py`), Doodle Party and Grinwell's (real-time: `NetRoom.open`, see `Grinwells/src/30a_net.js`).
