# {{TITLE_TEXT}}

{{TAGLINE_TEXT}}

A first-person 3D game on [three.js](https://threejs.org) (`libs/three`, the global build: `window.THREE`), started
with `node libs/tools/newgame.mjs "{{NAME}}" --template 3d`. Find the three keys in a dark maze, then the exit;
every round is a new maze.

**Play:** computer: click Play (the mouse turns), WASD or arrows to walk, Shift to run, Q/E also turn.
Phone: drag on the left half to walk, on the right half to look.

## Files

| File | What it is |
| --- | --- |
| `src/index.html` | The page you edit: canvas, HUD, start screen, and the scripts in order. |
| `src/main.js` | The game: renderer and flashlight, the maze (`makeMaze`), walls as one `InstancedMesh`, collision (`move`), input (keyboard, pointer lock, touch stick), a fixed 60 Hz `step`, screens, and test hooks (`window.game`). |
| `src/style.css` | Page and HUD styles. |
| `src/icon-data.js` | The icons it uses from `libs/icons` (remake it: `node libs/icons/pick.mjs --out "{{NAME}}/src/icon-data.js" --scan "{{NAME}}/src"`). |
| `index.html` | The built page people play: everything above (and three.js) in one file. Don't edit it. |
| `test.mjs` | Builds are up to date, then on a computer and a phone: start, walk without going through walls, pick up the keys, leave, best time kept, no page errors. |
| `game.json` | Its card on the home screen. |

## Build and test

```sh
node libs/tools/build.mjs "{{NAME}}"            # src/ -> index.html (--watch to rebuild on save)
node "{{NAME}}/test.mjs"                       # screenshots in /tmp/{{ID}}-test
```
