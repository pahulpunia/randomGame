# Last Low Tide

First-person 3D survival on [three.js](https://threejs.org) (`libs/three`). Every day the sea drains away and you can walk
the seabed; every night it comes back higher, and things come with it. Find six lighthouse parts in six wrecks, each one
further out than the last, light the lighthouse, and keep it burning for three nights. An original game: its own
creatures, models, art, story and sounds.

| | Computer | Phone |
| --- | --- | --- |
| Walk, run, jump | WASD, Shift, Space | left thumb (push far to run), arrow button |
| Look, hit, place | mouse, click | right thumb, big button |
| Draw the bow | hold click, let go to shoot | hold the big button |
| Use, eat or drink what you need most | E, F | hand and bowl buttons |
| Torch in the other hand | T | tap it on the tool bar |
| Pack and crafting | Tab | tools button |
| Tools | 1-8, wheel, Q | tap the tool bar |
| While building | R turns, Q or right click stops | buttons |
| Crouch, dive | C | look down and swim |

An axe takes your own buildings apart (4 hits, half the materials back). The game saves itself.

## How it works

- **Tide** (`core.js`): `LOW` is the sea level at low tide for each day, `peakOf(day)` at night (every fourth night is a king
  tide, with a storm). A day is 10 minutes (`HOUR`).
- **Difficulty** (`DIFFS`): Steady, Rough (the default) and Merciless (one life). All multipliers are there.
- **Tools**: only an axe fells palms and only a pickaxe breaks boulders (`chop` and `mine` in `TOOLS`). Tools wear out.
- **Sites** (`SITES`): trawler (day 1), seaplane (2), chapel (3), freighter (5), drilling rig (6), submarine (8). Each has
  a part, and most have plans for new things to make, two story pages and something asleep in the shade.
- **Creatures** (`KINDS`): Lanternjaws keep back from fire until their nerve is up, Skitters come in packs, Waders ignore
  fire and break buildings, Drifters spit over walls, Gulpers hunt swimmers, Sandmaws pose as clams. Walls stop bites and
  weapons both ways; a slit lets weapons out.
- **The end**: fit six parts, pour in two measures of lamp oil, and light it. A night counts if the lamp was out for less than
  1.5 hours of it. The Undertow comes on the third. After the rescue you can stay: the sea keeps rising for ever.
- **Dying** washes you ashore at dawn. Tools lose wear, materials stay in a sack where you fell until the next high tide,
  and what is in a chest is safe.
- Pages, feats and keepsakes are kept from one island to the next.

## Files

`index.html` is built: edit `src/`, then `node libs/tools/build.mjs "Last Low Tide"`.

| File | What it is |
| --- | --- |
| `src/core.js` | Noise, difficulty, clock and tide, settings, sound and music, and `Geo`, the low-poly model builder |
| `src/world.js` | Renderer, terrain height map (`heightAt`), sky, sea shader and swell (`waterY`), rain, particles |
| `src/items.js` | Items, tools, recipes, parts, story pages, feats: plain data to tune, and the inventory |
| `src/weather.js` | Each day's weather, lightning |
| `src/creatures.js` | Creature models, what each one does, spawning, arrows and thrown things |
| `src/nodes.js` | Colliders (`Col`), plants and pickups, `buildWorld(seed)`, `washUp(day)` |
| `src/sites.js` | The six sites and the lighthouse |
| `src/build.js` | Building pieces, snapping, what holds what up, campfires, ballistas |
| `src/hands.js` | The hands (a small skinned skeleton made in code), what they hold, and how they move |
| `src/player.js` | Moving, swimming, needs, using and hitting things |
| `src/ui.js`, `src/style.css` | Tide gauge and the rest of the HUD, menus, input |
| `src/intro.js` | The opening |
| `src/main.js` | Start, save, days and nights, win, the loop, and the `game` test hooks |
| `src/icon-data.js` | Icons from `libs/icons` (names in items.js have to be listed when remaking it with `pick.mjs`) |
| `src/fonts/` | Saira Stencil One and Barlow Condensed (SIL OFL) |

`node "Last Low Tide/test.mjs"` plays a whole game, from the opening to the rescue. In the console: `game.time(24 * 2 + 9)`
(day 3, 9:00), `game.give({ wood: 99, harpoon: 1 })`.
