# {{TITLE_TEXT}}

{{TAGLINE_TEXT}}

Started from `libs/tools/newgame.mjs` as a small working game: catch the falling stars, 30 seconds a round,
{{PLAYERS_TEXT}}. Change everything.

## Files

| File | What it is |
| --- | --- |
| `src/index.html` | The page you edit: it loads `libs/game2d/game2d.js` and `src/main.js`. It works unbuilt too (open it through `node libs/tools/serve.mjs`). |
| `src/main.js` | The whole game: title, play and results scenes. |
| `src/style.css` | Page styles (the game itself draws on its canvas). |
| `index.html` | **Built, don't edit.** Everything above pasted into one file, which is what GitHub Pages serves and the Download button gives out. |
| `game.json` | The home-screen card: title, tagline, colours, tags, order; later `cover` and `preview`. |
| `test.mjs` | Headless tests on a computer and a phone. |

## Working on it

```sh
node libs/tools/build.mjs "{{NAME}}"            # after every change in src/ (--watch rebuilds by itself)
node "{{NAME}}/test.mjs"                        # build check, both screens, the controls, a whole round, screenshots
node libs/tools/pagetest.mjs "{{NAME}}" --view both
node libs/game2d/record.mjs "{{NAME}}" --out "{{NAME}}/preview-1.mp4" --seconds 8 --setup "game.g.scenes.go('play')" --warmup 200
```

Files the game loads (pictures, sounds, data) go in `src/` and are used through `asset('art/x.png')`: the build
embeds them in `index.html`. See `libs/tools/build.mjs` for the rest, and `libs/game2d/README.md` for the library.
