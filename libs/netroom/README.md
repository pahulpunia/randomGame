# NetRoom: serverless multiplayer

Free multiplayer for any game in this repo, with no server of our own. It's Puzzle Hub's multiplayer code
(Word Duel, Four in a Row, Dots & Boxes) pulled out into one file, so a new game can add online play by
writing three functions.

Every room connects through **four free services at once**: three public MQTT brokers (EMQX, HiveMQ,
Mosquitto) and PeerJS, which links browsers directly over WebRTC. Every message goes through all of them
and duplicates are dropped, so the game keeps working while **any one** of them is up. Free servers go down
often, and that's why there are four.

| File | What it is |
| --- | --- |
| `netroom.js` | The library. Plain script, sets `window.NetRoom`. No build step. |
| `peerjs.min.js` | PeerJS 1.5.5 (MIT, `peerjs-LICENSE.txt`). Loaded on demand from next to `netroom.js`, falling back to jsDelivr and unpkg. |
| `demo.html` | A complete two-player tic-tac-toe in about 60 lines. Start here. |
| `test/relays.mjs` | Local stand-in relays (2 MQTT brokers and a PeerJS server) for testing, because the sandbox can't reach the public ones. |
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
- `room.now()` is the host's clock as estimated from the state messages. Deadlines your `reduce` sets with `Date.now()` (it runs on the host) should be counted down with `room.now()`, so timers agree on every screen.
- The host is whoever joined earliest and is still here. If they leave or lose connection for 11 s, the next player becomes host and carries on from their copy. Reloading the page keeps your id (sessionStorage), so you keep your seat.
- `room.emit(data)` + `opts.onEvent(data, fromId)` (5th argument of `session`) send quick messages that aren't part of the state, like cursors or emotes.
- `room.net.links` lists the four connections (`{ name, up }`) and `room.net.upCount()` how many are connected, for a status indicator.
- `NetRoom.local(Game, ['Ann', 'Bob'], onChange)` gives the same interface for passing one device around, with no network.
- Lower level: `NetRoom.open({ app, game, code, onMsg, onLinks })` returns `{ id, send(kind, data), upCount(), close() }`; `onMsg` gets `{ f: fromId, k: kind, d: data }` from everyone else. Use this for real-time games (positions many times a second) where a host-run reducer doesn't fit.

Keep states small (they're re-sent whole, every 2.5 s and after each move) and JSON-only. Public brokers
mean anyone who guesses a room code can read that room, so never send anything private.

## Settings

`NetRoom.configure({ ... })` before opening a room, or for one browser
`localStorage['netroom:override'] = '{"usePeer":false}'`:
`mqtt` (list of `{ name, url }` WebSocket brokers), `usePeer`, `peer` (options for `new Peer()`, e.g. a self-hosted PeerJS server), `peerLib` (where to load PeerJS from), `hostTimeout`, `tick`.

## Testing

```sh
cd libs/netroom/test && npm install && cd -      # once per session (node_modules isn't committed)
node libs/netroom/test/run.mjs                   # full automatic test, about 30 s
node libs/netroom/test/relays.mjs                # or just the local relays, then open
                                                 # demo.html?local=9101,9102&peer=9000&room=TEST&name=Ann
```

Test pages point at the local relays with `NetRoom.configure({ mqtt: [{ name: 'Local', url: 'ws://127.0.0.1:9101/mqtt' }], peer: { host: '127.0.0.1', port: 9000, path: '/', secure: false } })`.

Puzzle Hub still has its own built-in copy of this code (same behavior, `ph:` storage keys); Grinwell's uses WebTorrent trackers instead (`Grinwells/src/30a_net.js`).
