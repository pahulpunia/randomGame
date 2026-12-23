# {{TITLE_TEXT}}

{{TAGLINE_TEXT}}

Started from `libs/tools/newgame.mjs` as a small working page game: a 4×4 board, tap the lit tile, 20 seconds.
It's plain HTML and CSS; from `libs/game2d` it only uses the sound effects, the confetti overlay and seeded random
numbers. Change everything.

## Files

| File | What it is |
| --- | --- |
| `src/index.html` | The page you edit. It works unbuilt too (open it through `node libs/tools/serve.mjs`). |
| `src/main.js` | The game. |
| `src/style.css` | The look. |
| `index.html` | **Built, don't edit.** Everything above pasted into one file, which is what GitHub Pages serves and the Download button gives out. |
| `game.json` | The home-screen card: title, tagline, colours, tags, order; later `cover` and `preview`. |
| `test.mjs` | Headless tests on a computer and a phone. |

## Working on it

```sh
node libs/tools/build.mjs "{{NAME}}"            # after every change in src/ (--watch rebuilds by itself)
node "{{NAME}}/test.mjs"                        # build check, both screens, taps, a whole round, screenshots
node libs/tools/pagetest.mjs "{{NAME}}" --view both
```

Pictures and sounds go in `src/`: `<img src="art/x.png">` and CSS `url(...)` are embedded by the build as they are,
and in code use `asset('art/x.png')`. See `libs/tools/build.mjs` for the rest.
