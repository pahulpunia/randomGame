# Doodle Party

Two online party drawing games in one room. The host picks the game in the lobby.

- **Guess the Doodle**: players take turns drawing a secret word (picked from 3) while the others guess in the chat.
  Faster guesses score more, the artist scores for each correct guess, letters are revealed as hints, and close
  guesses get a private "very close!" note. Late joiners take a seat mid-game. Custom word lists in the lobby.
- **Doodle Telephone**: everyone writes a sentence, then the books go round: draw what you read, describe what
  you see. At the end the host flips through every book for everyone, drawings replay stroke by stroke, and each
  book can be saved as one image.

`index.html` is built from `src/` by `node libs/tools/build.mjs "Doodle Party"` (one file with everything, NetRoom included, so the home screen's Download button gives one complete page); `src/index.html` also runs as it is while you work. Multiplayer is `libs/netroom` (one connection at a time, picked automatically; the drop-down in the top bar picks one by hand).

| File | What it is |
| --- | --- |
| `src/index.html` | Page and all the CSS. Loads the scripts below in order. |
| `src/app.js` | Room, home screen, lobby, settings, shared helpers (`h()`, timers, sounds) and the one NetRoom game definition that hands off to `MODES[state.mode]`. The host runs a 250 ms loop calling `advance()` for deadlines. |
| `src/board.js` | The drawing board both games use (`Doodle.Board`, `Doodle.toolbar`). Drawings are lists of ops on a fixed 800x600 canvas: stroke pieces, fills, clears and undos, so they look the same everywhere, are small to send, and can be replayed. |
| `src/guess.js` | Guess the Doodle: game logic (runs on the host) + screen. Strokes are numbered events from the artist; missed ones are re-requested (`need`/`ops`/`head`). |
| `src/phone.js` | Doodle Telephone: game logic + screens. Sentences live in the state; drawings are sent once as events and kept by everyone (`blob`/`want`). |
| `src/words.js` | Word list for guessing and sentence ideas for telephone. |

The secret word is in the shared state, lightly scrambled (not secure: anyone reading the code can unscramble it).

Testing: `node libs/tools/pagetest.mjs "Doodle Party" --view both` for screenshots (`node libs/tools/build.mjs "Doodle Party" --check` says if `index.html` is out of date). For multiplayer, start
`libs/netroom/test/relays.mjs` and open pages with `?local=9101,9102&peer=9000&room=TEST&name=Ann` (on `index.html` or `src/index.html`).
