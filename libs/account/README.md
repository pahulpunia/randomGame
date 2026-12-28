# Account: one sign-in for every page on this site

Firebase Authentication with a **username and password** (no email, no club password). The home screen's person
button uses it; any game can use the same sign-in, because every page on `pahulpunia.github.io/randomGame` shares it:
sign in once on the home screen and a game sees the same player.

| File | What it is |
| --- | --- |
| `account.js` | The library. Plain script, sets `window.RGAccount`. Downloads the Firebase SDK (13.5.1, Google's CDN) only when needed. |
| `config.js` | The Firebase project's web config (`window.RG_FIREBASE_CONFIG`, with `databaseURL` and `measurementId`). Public by design. `null` = not set up: the home screen says "Accounts are coming soon". |
| `database.rules.json` | The Realtime Database's rules (paste them into the Firebase console, Realtime Database → Rules): `users/<uid>/settings` only for that signed-in player, `relay/` for NetRoom's Firebase route. |
| `test/` | Firebase's Auth emulator and SDK for tests (`npm install` there once), and `emulator.mjs` to plug them into a Playwright page. |

Usernames are 3–16 letters, numbers or `_`, case-insensitive to sign in, shown as they were typed. Behind the
scenes a username is the email `<name>@players.randomgame.app`, which is never sent anything, so a forgotten
password can't be reset (the sign-up form says so).

## In a game

```html
<script src="../libs/account/config.js"></script>
<script src="../libs/account/account.js"></script>
<script>
RGAccount.current();                  // { uid, name } or null, straight away (this device's last known sign-in)
RGAccount.onChange(u => ...);         // signed in / out, here or in another tab
const me = await RGAccount.ready();   // starts Firebase and checks: { uid, name } or null
</script>
```

- `configured()`, `ready()`, `current()`, `onChange(fn)` (returns an unsubscribe function).
- `signUp(name, pass)`, `signIn(name, pass)`, `signOut()`, `changePassword(old, new)`, `deleteAccount(pass)`:
  promises; on failure `niceError(err)` is a sentence a player can act on (`niceError(err, 'pass')` when only a
  password was asked for). The home screen's panel already does all of this, so a game can just send people there.
- `token()`: the player's Firebase ID token, for a server that checks who's calling.
- `sdk('database')`: any other Firebase SDK module in the same version, and `RGAccount.app` / `RGAccount.auth`
  once ready. The project's database is a **Realtime Database** (`config.databaseURL`); its REST API with
  `?auth=${await RGAccount.token()}` needs no SDK at all (that's how the home screen syncs settings). New data
  (saves, scores) needs a rule for its path in `database.rules.json`, pasted into the console by the owner.
- Without loading anything: `JSON.parse(localStorage['rg-account'] || 'null')` is `{ uid, name }` of whoever is
  signed in on this device (kept up to date by this file), e.g. to fill in a multiplayer name.

## Saves, friends, online (the Realtime Database)

Every built game has `RGAccount` (libs/shell pastes it in with its config). All of these need someone signed in
(`RGAccount.current()`) and go through the database's REST API as that player:

- **Saves**: `saves.save(game, data)` (JSON-able, up to 200 KB; use the game's folder name), `saves.load(game)` →
  `{ data, t }` or null, `saves.list()` → `[{ game, t }]`, `saves.remove(game)`. A game that also saves locally
  should use the cloud copy when its `t` is newer. The home screen's account panel lists them.
- **Friends**: `friends.request(username)` ('sent', or 'friends' if they'd already asked), `friends.requests()`,
  `friends.accept(uid)`, `friends.decline(uid)`, `friends.remove(uid)`, `friends.list()` →
  `[{ uid, name, online, game, room, t }]` (`game`: the folder they're in, `''` = home screen; `room`: a link to join).
- **Online**: `presence.start(folder)` keeps `presence/<uid>` fresh every minute (the shell and the home screen do it);
  NetRoom's `netroom:room` event adds the room's Join link. Only friends can read it.
- `db(method, path, body)` for anything else (with a rule for it in `database.rules.json`).

| Path | What | Who |
| --- | --- | --- |
| `users/<uid>/settings`, `saves/<game>`, `saveIndex/<game>` | settings (libs/settings), saves | only that player |
| `names/<username>` = uid, `profiles/<uid>/n` | finding people, the name as typed | signed-in players read; only the owner writes |
| `requests/<to>/<from>`, `friends/<uid>/<friend>` | friend requests, friends (both sides) | the two players |
| `presence/<uid>` = `{ g, r, t }` | which game, a room link, when | that player's friends |
| `rooms/<id>` | open rooms (NetRoom) | everyone reads; hosts write their own |
| `relay/<room>/<node>` | NetRoom's Firebase route | signed in (anonymously is fine) |

Deleting an account deletes all of its rows, including its place in its friends' lists.

## Firebase project (done once, in the Firebase console)

Project "Random Games" (`random-games-52288`): a web app (its config goes in `config.js`); Authentication →
Sign-in method → Email/Password and Anonymous (NetRoom's Firebase route) on; Authentication → Settings → Authorized
domains → `pahulpunia.github.io`; Realtime Database created, with `database.rules.json` pasted into its Rules tab;
Google Analytics on (the home screen counts visits, unless the player turns it off in Settings).

## Settings on the account

The home screen keeps `users/<uid>/settings` = `{ v: { key: value }, t: { key: ms } }` in step with `RGSettings`
(libs/settings) while someone is signed in: it pulls and merges on sign-in (the newer change of each setting
wins) and sends changes a second after they're made. Deleting the account deletes it.

## Testing

`node assets/test.mjs` (the home screen's test) signs up, in and out, changes a password, syncs settings between two
browsers, makes two accounts friends, saves and deletes a game save, lists a hosted room and deletes accounts, all
through this file against the Auth emulator and `libs/netroom/test/rtdb.mjs` (a Realtime Database stand-in that
follows `database.rules.json`). In your own Playwright script:

```js
import { startEmulator, useFirebase } from '../libs/account/test/emulator.mjs';
const emu = await startEmulator();   // http://127.0.0.1:9099, project "demo-rg"
await useFirebase(ctx, emu);         // the CDN's SDK files come from test/node_modules, config.js from a test config
```

When `account.js` moves to a new Firebase version, change `firebase` in `test/package.json` to match (the
test says so if they differ).
