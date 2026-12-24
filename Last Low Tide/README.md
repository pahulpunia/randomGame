# Last Low Tide

First-person 3D survival on [three.js](https://threejs.org) (`libs/three`). Every day the sea drains away and you can walk
the seabed; every night it comes back higher, and Lanternjaws and Waders come with it. Find four lighthouse parts in four
wrecks, light the lighthouse, and keep it lit until dawn. An original game: its own creatures, models, art and sounds.

| | Computer | Phone |
| --- | --- | --- |
| Walk, run, jump | WASD, Shift, Space | left thumb (push far to run), arrow button |
| Look, hit, place | mouse, click | right thumb, big button |
| Use, eat or drink what you need most | E, F | hand and bowl buttons |
| Pack and crafting | Tab | tools button |
| Tools | 1-8, wheel, Q | tap the tool bar |
| While building | R turns, Q or right click stops | buttons |
| Crouch, dive | C | look down and swim |

A hatchet or crowbar takes your own buildings apart (4 hits, half the materials back). The game saves itself.

## How it works

- **Tide** (`core.js`): `LOW` and `PEAK` are the sea level at low tide and at night for each day. A day is 10 minutes (`HOUR`).
- **Wrecks**: trawler and seaplane are dry on day 1, the freighter on day 2 and the submarine on day 3 (the last two are sealed: crowbar).
- **Creatures**: Lanternjaws can climb `Mobs.climb()` metres (higher each night) and keep back from fire. Waders come from night 3 and break buildings. Once the lighthouse is lit nothing holds them back.
- **Dying** washes you ashore at dawn with your tools, parts and half your materials.

## Files

`index.html` is built: edit `src/`, then `node libs/tools/build.mjs "Last Low Tide"`.

| File | What it is |
| --- | --- |
| `src/core.js` | Noise, clock and tide, settings, sound, and `Geo`, the low-poly model builder |
| `src/world.js` | Renderer, terrain height map (`heightAt`), sky, sea shader, particles, the shared material (`worldMat`) |
| `src/items.js` | Items, tools, recipes, lighthouse parts: plain data to tune |
| `src/nodes.js` | Colliders (`Col`), plants and pickups, the wrecks (`BUILD_WRECK`), the lighthouse, `buildWorld(seed)`, `washUp(day)` |
| `src/build.js` | Building pieces, snapping, campfires |
| `src/creatures.js` | Crabs, Lanternjaws, Waders (`KINDS` holds their stats), arrows |
| `src/player.js` | Moving, swimming, needs, tools, using and hitting things |
| `src/ui.js`, `src/style.css` | Tide gauge and the rest of the HUD, menus, input |
| `src/main.js` | Start, save, win, the loop, and the `game` test hooks |
| `src/icon-data.js` | Icons from `libs/icons` (names in items.js have to be listed when remaking it with `pick.mjs`) |
| `src/fonts/` | Saira Stencil One and Barlow Condensed (SIL OFL) |

`node "Last Low Tide/test.mjs"` plays a whole game. In the console: `game.time(24 * 2 + 9)` (day 3, 9:00), `game.give({ wood: 99 })`.
