# Settings every game shares

`settings.js` sets `window.RGSettings`: the settings a player sets once, on the home screen (gear button), for every
game on the site. They're saved in the browser (`localStorage['rg-settings']`, shared by every page of the site) and,
when the player is signed in, to their account (the home screen syncs them through `libs/account`, so they follow the
player to other devices). **Every built game already has it**: `libs/shell` pastes it in, so `RGSettings` is there
from the first script on. An unbuilt page loads it with `<script src="../../libs/settings/settings.js"></script>`.

| Key | Values | Default | What it's for |
| --- | --- | --- | --- |
| `volume` | 0 … 1 | 0.8 | main volume |
| `muted` | true / false | false | all sound off |
| `quality` | `'auto'` `'low'` `'medium'` `'high'` | `'auto'` | graphics (auto = the game decides, e.g. low on phones) |
| `sens` | 0.2 … 3 | 1 | look speed with a mouse or stick (1 = the game's normal) |
| `invertY` | true / false | false | looking up and down inverted |
| `reduceFlash` | true / false | false | fewer flashes and screen shakes |
| `name` | up to 16 characters | `''` | name in online games (`playerName()` falls back to the account's) |
| `theme` | `'dark'` `'light'` `'auto'` | `'dark'` | the home screen, and games that have a light look |
| `clips`, `badges`, `stats` | | | the home screen's own (preview clips, NEW badges, counting visits) |

## In a game

```js
// at start: the player's choice when they made one, else the game's own
const volume = RGSettings.isSet('volume') ? RGSettings.get('volume') : mySaved.volume;
const name = RGSettings.playerName() || 'Player';
// the player changes it in the game's own menu: save it for every game too
RGSettings.set('volume', 0.5);                 // or RGSettings.set({ volume: 0.5, muted: false })
// hear changes made on the home screen (or in another game) while this one is open
RGSettings.on('volume', (v) => sound.volume = v);   // returns a function that stops listening
```

- `get(key)`, `all()`, `isSet(key)` (the player chose it), `set(key, value)` (wrong keys or values are ignored),
  `on(key | '*', fn(value, key, from))` (`from`: `'here'`, `'tab'`, `'sync'`), `playerName()`, `DEFAULTS`, `KEYS`.
- `merge(remote)` and `stored()` are for syncing (each key keeps the time it was set; the newer one wins).

## Testing

`node assets/test.mjs` (the home screen's test) sets each of these in the Settings panel, reads them from another
page of the site, and syncs them between two signed-in browsers.
