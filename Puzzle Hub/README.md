# The Puzzle Hub

Daily word, crossword, logic and trivia puzzles plus online multiplayer, all in one page.
`index.html` is **built**: don't edit it by hand. Edit the sources and rebuild.

```sh
python3 "Puzzle Hub/build.py"          # writes Puzzle Hub/index.html (needs only the Python standard library)
node libs/tools/pagetest.mjs "Puzzle Hub" --view both
node "Puzzle Hub/test.mjs"             # multiplayer: two players over local relays (needs npm install in libs/netroom/test)
```

## Layout

| Path | What it is |
| --- | --- |
| `src/core.js` | App shell: home screen with tabs (`SECTIONS`), routing (`#/game` or `#/game/YYYY-MM-DD`), calendar, settings, stats, shared helpers (`h()`, `store`, `rng`, `toast`, `modal`, `celebrate`, `makeKeyboard`...). |
| `src/icons.js` | Every SVG icon (`ICONS.<id>`), including the site logo `ICONS.hub`. |
| `src/<game>.js` | One daily game each, registered with `App.register(id, {...})`. `pool: null` = generated per day; `pool: N` = cycles through N stored puzzles. |
| `src/games_extra.js` | Word Search and Fill-In. |
| `src/quizzes.js` | The quiz engine (`makeQuiz`: streaks, head-to-head cards whose bars pop up after you answer, maps, periodic tables) and the four quizzes built on it: Capital Quiz, More or Less, Element Quiz and Rabbit Hole. |
| `src/outlier.js` | Outlier (the trivia dive game). Its answer lists are in `data/outlier2.b64` (gzip + base64, unpacked in the browser). |
| `src/mp.js` | Multiplayer screens: start, lobby, the room's top bar (with the connection drop-down), `registerLive(def)`. The rooms themselves (shared state, host hand-off, finding a server that works) are `libs/netroom`, which `build.py` pastes in. |
| `src/mp_games.js` | Word Duel, Four in a Row, Dots & Boxes, Ultimate Tic-Tac-Toe, Mancala: each is `init` + `reduce` + `view`. |
| `src/style.css` | All styles. |
| `build.py` (+ `pack.py`, `xw_number.py`, `linkup_data.py`, `xw_data.py`) | Bundles `data/` + `src/` into `index.html`. Hand-written Linkup groups and crossword clues live in the two `*_data.py` files. |
| `data/` | Generated puzzle data the build reads (word lists, Honeycomb/Four Sides/Strands puzzles, Outlier lists, quiz data, favicons). |
| `test.mjs` | Multiplayer test: two headless players play Four in a Row over local relays, switch connection, leave. |
| `data/geo.json`, `data/elements.json` | Quiz data made by `tools/quiz-gen/`: a world map outline, country positions and neighbours, capital coordinates; element masses, densities, melting points, discovery years and families. |
| `data/lookups.json` | Rabbit Hole's topics with their real English Wikipedia page views for one month, copied from WikiProject "Popular pages" reports (each theme says which month and which report). Add a theme by pasting another report's rows in the same shape. |
| `tools/` | The scripts that generated `data/`. Not needed to build. `data-gen/xw_common.py` fills crossword grids with common words (clues are hand-written into `xw_data.py`); `data-gen/strands_2026.py` lays out the Word Weave themes in `strands_themes2026.py`, and `node "Puzzle Hub/tools/data-gen/strands_check.mjs" "Puzzle Hub/data/strands.json"` counts each board's tilings with `libs/exact-cover` (a theme word traced along any path that spells it counts, and its own path lights up, so look-alike paths are fine). `outlier-gen/` needs `wordfreq` + `geonamescache` (pip) and `wordnet-db` (npm). `quiz-gen/geo.mjs` needs `world-countries`, `world-atlas`, `topojson-client` (npm); `quiz-gen/capitals.py` needs `geonamescache` and `quiz-gen/elements.py` needs `mendeleev` (pip). |

## Adding a game

1. Write `src/mygame.js` calling `App.register('mygame', { name, color, icon: ICONS.mygame, tagline, pool, isSolved, isStarted, help, stats, render(root, idx) })`
   (or `registerLive` for multiplayer). Add its icon to `src/icons.js`.
2. Add the file name to the list in `build.py` and the id to a tab in `SECTIONS` (`src/core.js`).
3. Rebuild and run the page test.
