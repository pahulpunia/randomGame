# Last Low Tide

First-person 3D survival on [three.js](https://threejs.org) (`libs/three`). Every day the sea drains away and you can walk
the seabed; every night it comes back higher, and things come with it. Find six lighthouse parts in six wrecks, each one
further out than the last, light the lighthouse, and keep it burning for three nights. An original game: its own
creatures, models, art and story. The sounds and surfaces are made from free recordings and photos ([CREDITS.md](CREDITS.md)). Alone, or two
to four of you on one island.

| | Computer | Phone |
| --- | --- | --- |
| Walk, run, jump | WASD, Shift, Space | left thumb (push far to run), arrow button |
| Look, hit, place | mouse, click | right thumb, big button |
| Draw the bow | hold click, let go to shoot | hold the big button |
| Use, eat or drink what you need most | E, F | hand and bowl buttons |
| Torch in the other hand | T | tap it on the tool bar |
| Pack and crafting | Tab | tools button |
| What you hold | 1-8 (twice puts it away), wheel, Q goes back to the last | tap the tool bar |
| Eat, drink, bandage or plate with what you hold | click | big button |
| In the pack | drag, right click uses or wears, Shift+click sends across, 1-8 puts on a key, Q puts down | tap, drag, buttons |
| While building | R turns, Q or right click stops | buttons |
| Crouch, dive | C | look down and swim |
| Help a friend up | hold E | hold the hand button |
| Talk, point at something | Enter, G | |

An axe takes your own buildings apart (4 hits, half the materials back). The game saves itself.

## How it works

- **Tide** (`core.js`): `LOW` is the sea level at low tide for each day, `peakOf(day)` at night (every fourth night is a king
  tide, with a storm). A day is 10 minutes (`HOUR`).
- **Difficulty** (`DIFFS`): Steady, Rough (the default) and Merciless (one life). All multipliers are there.
- **Tools**: only an axe fells palms and only a pickaxe breaks boulders (`chop` and `mine` in `TOOLS`). Tools wear out: `wear` is how
  many hits one lasts (a spear 200, which is a busy night), `burn` how many seconds a torch does (a whole night).
- **What you carry** (`inventory.js`): slots, eight on the keys and sixteen in the pack (8 more with a satchel, 16 with a frame pack).
  `stack` in `ITEMS` is how many fit in one; tools and clothes are things like any other, with their own wear, and can go in chests and
  sacks. `Inv` is the only way in: `n`, `room`, `add`, `take`, `move`. The held thing follows the chosen slot (`syncHand`): `P.tool` is a
  tool or `'hands'`, `P.hand` something you use up. The pack shows what each thing is for and where to find it (`d` and `from` in `ITEMS`).
- **What the tide leaves** (`washUp` in `nodes.js`): new every morning, further out and more of it as the days go by. Crates go from 8 on day 1
  to 22 from day 12, one of them by every wreck, and gulls circle over the dry ones by day (`gulls.js`). New things go at the end of `washUp`,
  so that a game saved in the middle of a day still knows what has been taken.
- **Scrap**: rusty heaps (three new ones round every wreck each morning), crates, some Lanternjaws and Waders, and a pickaxe on any metal wreck
  (`salvage` in `player.js`: 15 a day from each, for each player).
- **What gets smashed** leaves half of what it cost lying there (`Build.spill`, `heap`).
- **Campfires**: one wood is 48 seconds, three times less in the rain. Meat on a fire that goes out waits until it is lit again.
- **Chests near a workbench or forge** (15 m) count for crafting, building, mending, fires and the lighthouse: `Inv.have`, `can`, `pay`.
- **Steel plating**: made at a forge after the drilling rig (day 6). Any piece can take it, and nothing can break that piece again
  (`p.steel`, `PLATED` is how it looks). Creatures try it now and then, then feel along it for a way in (`soft` in `creatures.js`).
  The lighthouse can't be plated, Drifters still spit over walls and the Undertow steps over them.
- **Floors** (`Build.trim`): ground floors up to 4.5 m (`LEGS`) above the ground are boarded up down to it on every side where no other
  floor joins on (`p.shut`), and are solid from the side for everybody (`Col.push`). Creatures can't get under them, come up through any
  floor (`Col.lid`) or bite through one (`Build.cover`): they have to break it. Higher ones stand on open legs, and so does one with a
  chest, a fire or the like under it. You step on to a floor up to 0.95 m, jump on to one up to 1.7 m, and climb out of the water
  on to one with Space.
- **Sites** (`SITES`): trawler (day 1), seaplane (2), chapel (3), freighter (5), drilling rig (6), submarine (8). Each has
  a part, and most have plans for new things to make, two story pages and something asleep in the shade.
- **Creatures** (`KINDS`): Lanternjaws keep back from fire until their nerve is up, Skitters come in packs, Waders ignore
  fire and break buildings, Drifters spit over walls, Gulpers hunt swimmers, Sandmaws pose as clams. Walls stop bites and
  weapons both ways; a slit lets weapons out.
- **The end**: fit six parts, pour in two measures of lamp oil, and light it. A night counts if the lamp was out for less than
  1.5 hours of it. The Undertow comes on the third. After the rescue you can stay: the sea keeps rising for ever.
- **The opening** (`intro.js`): four shots, 68 seconds, all through your own eyes: lashing the new lens down on deck, the
  wheelhouse as the light goes out and something takes the boat apart (one shot, no cuts), under water, and waking on the beach.
  You never see the creature whole. The game starts from the last frame. Space skips it.
- **The night comes in waves** (`waveStep` in `creatures.js`): `tonight()` plans two to five of them, `muster()` picks who comes.
  A pack lands together, and once it is beaten or has given up there are at least 20 to 30 quiet seconds. Players are never told.
- **Weather** (`plan` in `weather.js`): each day is a list of spells. Showers (one on day 1, then most days), long rain, storms (every
  king tide), fog in the morning (day 2 always) or fog that rolls in with the tide and stays (`murk`). Low mist at dawn and dusk.
  Rain stops at whatever is over it (`Shelter` in `world.js`): buildings and wrecks near the camera are drawn from above into a small
  picture of heights that the drops and splashes look up.
- **Being hit** (`hurtPlayer`): your voice, a red edge with a mark on the side it came from, the head knocked round, and what it cost
  beside the health bar. Falls hurt from about 7.5 m and never take more than 45.
- **Dying** washes you ashore at dawn. Tools lose a tenth of their life (it never breaks them), materials stay in a sack where you fell until the next high tide,
  and what is in a chest is safe.
- Pages, feats and keepsakes are kept from one island to the next.
- **How things move**: the hands hang on a spring (`Rig.push`), blows are keyframes that land at 0.45 of a swing (`MOVES`) and stop dead for a
  moment where they hit (`Rig.land`). Friends use the same blows (`crew.js`). Creatures step by the ground they cover (`poseMob`), and fall
  their own way (`poseDead`). Doors, lids, palms, what you pick up: `motion.js`. On a screen faster than 60 Hz everything is drawn between steps.
- **The home screen** (`home.js`, `core.js`): settings made there hold here and the other way round (`libs/settings`); signed-in players keep
  their islands and log on their account (`Cloud`, newest wins, an island that is over stays over); a new open island is on the home screen's
  list until its host unticks it, a saved one only if the host ticks it (`Rooms`); Join buttons there lead straight in (`?join=CODE`).

## Playing with friends

Over `libs/netroom` (free public relays, no server of our own): one of you opens an island and gets a four-character code and a
link. `src/net.js` explains the messages at its top. In short:

- One player keeps the island (the host). Time, creatures, damage to buildings and the lighthouse are worked out there and sent
  round ten times a second (about 4 KB/s). Everyone moves themselves, carries their own things and works out their own hits.
- Anything done to the world is an op in `OPS`: it runs on your screen at once and then on everyone else's. Alone it is the
  same code without the sending, so **change the world only through `Net.op`**, and put what only the host may do behind `Net.auth()`.
- `Crew` is who is here. A creature thinks about `T`, whoever it is after (you or a friend), never about `P`.
- With a friend standing you go down first and can be helped up; left alone you are back at dawn. If everyone is down, the night is lost.
- More players: more creatures, tougher big ones, and more washed up on the sand (`G.crew`).
- If the host leaves, the next player's copy becomes the real one. If two parts of a group lose each other, the bigger one's
  island wins when they meet again. Every player keeps a save (`coop`), with everyone's things in it.
- A hidden tab keeps its island going (a worker's timer).

## Picture and sound

- **Graphics** (in the settings) has three steps. Low draws straight to the screen. High (the default on a computer) and Ultra
  go through `gfx.js`: contact shadows, fog that light shines through (the lamp's beams, campfires, the low sun), glow, grass,
  pebbles, wet sand that mirrors the sky. If it runs slowly the game first softens the picture, then goes to Low and says so.
- **Lights in the fog**: your torch, fires and whatever is in `Gfx.look.lights` (creatures' lures, from `lures()`) light the fog
  around them, six at most.
- **Surfaces**: every colour is still painted per corner in code. `src/tex` only adds fine grey detail. The ground picks its own; a model
  part goes by its colour, or by `Geo.tex(k)` (1 plain, 3 rock, 4 wood, 5 painted metal, 0 none).
- **Sounds**: `Snd.play('chop', 0.8, { x, y, z })` plays one take of a clip from that place; `MIX` in `sound.js` has the loudness and
  echo of each, `LAYERS` the loops (sea, wind, rain, fire...). `CUES` are longer pieces for one moment of the story. The music
  is played by the game itself on recorded strings, piano and wine glasses, and follows the hour and who is after you.
- **Making them again**: `python3 -I tools/make-sounds.py <folder with the packs>` cuts and layers the recordings into
  `src/sfx/*.mp3` and writes `src/sound-map.js`; `node tools/make-textures.mjs <folder with the sets>` makes `src/tex`. A new sound is
  one line in the recipe plus a line in `MIX`; the test fails if the game asks for a name that isn't there.

## Files

`index.html` is built: edit `src/`, then `node libs/tools/build.mjs "Last Low Tide"`.

| File | What it is |
| --- | --- |
| `src/core.js` | Noise, difficulty, clock and tide, settings, and `Geo`, the low-poly model builder |
| `src/world.js` | Renderer, terrain height map (`heightAt`), sky, sea shader and swell (`waterY`), rain, particles |
| `src/gfx.js` | High and Ultra: contact shadows, fog and light in it, glow, grading, drops on the lens |
| `src/scenery.js` | Grass, pebbles, flames: only there to look nice |
| `src/items.js` | Items, tools, recipes, parts, story pages, feats: plain data to tune |
| `src/gulls.js` | The gulls over the crates |
| `src/inventory.js` | Slots, what you wear, chests, paying for things |
| `src/pack.js` | The pack screen: slots, dragging, what a thing is, crafting, chests |
| `src/weather.js` | Each day's weather, mist, lightning |
| `src/creatures.js` | Creature models, what each one does, spawning, arrows and thrown things |
| `src/nodes.js` | Colliders (`Col`), plants and pickups, `buildWorld(seed)`, `washUp(day)` |
| `src/sites.js` | The six sites and the lighthouse |
| `src/build.js` | Building pieces, snapping, what holds what up, steel plating, campfires, ballistas |
| `src/motion.js` | Doors, lids, shaking palms, things flying to your hand, pieces going up |
| `src/hands.js` | The hands (a small skinned skeleton made in code), what they hold, and how they move |
| `src/crew.js` | Friends: who is here, their bodies (legs and arms worked out each frame), playing their positions back smoothly |
| `src/player.js` | Moving, swimming, needs, using and hitting things |
| `src/sound.js` | Sounds with a place, loops, music |
| `src/sound-map.js`, `src/sfx/` | Made by `tools/make-sounds.py`: the clips, and where each one sits |
| `src/tex/` | Made by `tools/make-textures.mjs`: fine detail for sand, seabed, grass, rock, wood, painted metal |
| `src/net.js` | Playing with friends: joining, ops, the host's snapshots, taking over, sacks |
| `src/ui.js`, `src/style.css` | Tide gauge, the eight keys and the rest of the HUD, menus, input |
| `src/lobby.js` | The screens for friends, name tags, pointing, chat |
| `src/home.js` | Saves on the account, open islands on the home screen's list, join links |
| `src/intro.js` | The opening: each shot's setup, cues and movement |
| `src/main.js` | Start, save, days and nights, win, the loop, and the `game` test hooks |
| `src/icon-data.js` | Icons from `libs/icons`, collected by `tools/icons.sh` (run it after using a new one) |
| `src/fonts/` | Saira Stencil One and Barlow Condensed (SIL OFL) |
| `CREDITS.md` | Who made the recordings and photos |

`node "Last Low Tide/test.mjs"` plays a whole game, from the opening to the rescue. `node "Last Low Tide/test-coop.mjs"` does the
same with three and four browsers through a local relay (`LAG=20` for a poor connection). In the console: `game.time(24 * 2 + 9)`
(day 3, 9:00), `game.give({ wood: 99, harpoon: 1 })`,
`game.Weather.force = { kind: 'murk', from: 0, to: 30 }`. `?blind` in the address runs the game without drawing it, for browsers without WebGL.
