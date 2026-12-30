# Furball

Fighter-pilot slang for a dogfight with too many jets in it. The Alley Cats against the Hounds: big team battles with
wingmen who take orders, a ground war with tanks, helicopters and jets over three zones, two co-op missions (stop a truck convoy, destroy the Hounds' base), duels against eight enemy aces, and rooms where
up to twelve friends fly in one sky or fight one ground war together. Modern jets first, near-future ones after.

You move an aim point and the jet flies itself there (War Thunder style "mouse aim"), but speed, height and G are real
enough to decide who wins: hard turns cost speed, every jet has a speed where it turns tightest, thin air helps nobody.
A tank is driven with the keys while its turret follows the mouse, and what a shell does depends on the plate it meets.
A helicopter goes where the keys say, as seen from where you look; its gun and rockets go to the cross.

## What the owner asked for (keep it that way)

- The mouse has to feel like War Thunder's: one pixel of mouse moves the ring one pixel, a small move is a small bank, and
  aiming down pushes the nose down. The jet never rolls onto its back for a small move (`steerHand()`; the test checks it).
- Not stretched: a camera well behind the jet with a normal lens, thin vapor.
- Green, War Thunder-like display and menus, without copying its art.
- Space fires missiles. Shells drop and slow down, so nobody snipes from two miles; aces dodge when you point at them.
- No music in fights. Real jet recordings for the sound. Blackouts only after long hard pulls.
- Wings fly off when a missile hits, and shells tear up the exact spot they hit (`damage.js`). On your own jet the fireball stays small,
  so that you see the wing go.
- An afterburner that looks real, also from behind where you always see it: bright diamonds in a ragged flame (`FX.burnMat`).
- Big moves come first, not "later": WebGPU before the effects that need it, because putting it off makes the job bigger.
- Tanks like War Thunder's: armour you can bounce shells off, weak spots, tracks and turrets that break, crews that change seats.
- A friend as air support: one drives, the other flies the whole time, and what the tank marks shows up on the pilot's screen.
- Helicopters fly like real ones, with no option for it: nearly level at speed, weight and drift, never the nose in the dirt. Missiles lock on to what you look at, whatever the nose does.
- Computers mark targets rarely, and only what their side can't deal with itself.
- Weapons are chosen before takeoff. A jet takes one kind for the ground (bombs, rockets or guided missiles) or only heat-seekers. Helicopters take the most: tanks are their job. What you see under the wings is what there is (`Game.stores`), the same on both sides.
- Bombs are the biggest bang: one ends everything within some 15 m, a tap drops one, holding the button a whole row.
- A jet gets new weapons and repairs behind its own line (`w.bases`, `World.home`) in three seconds, and somebody who brings it back from the front takes more along next time (`moreOf`, twice at the most). A jet that is lost is replaced after 40 seconds (`NEXT_JET`): coming home pays.
- You tell the computers on your side where to go: hold Z for a ring of orders (or press its number). They do it until it is done, then decide for themselves again.
- A burst of rockets or bombs must not shake the camera to pieces: explosions don't add up (`Game.thump`).
- Ground battles over three zones (both sides have tanks, helicopters and jets, computers fill the empty seats), and missions
  against an enemy base or convoy with friends.
- No dropdowns in the menus: the browser opens those in a window of their own, which didn't show on the owner's PC.
- Realistic mode (`o.real`, `Game.real`): "complete jet control, first person". A switch where a battle is set up, for everybody in a room. The mouse is the stick (`Stick`:
  sideways it springs back by itself, a pull stays), the throttle stays where it is left, the view is only the cockpit's, and there is no help: no ring, no marks, no bending
  shells, no pulling up. What you may know is on the sight glass and the screens (`Glass`, `Cockpit.screens`), and only about the enemies your radar, your eyes or a friend can see.
  Helicopters are flown from the back seat (`Cyclic`, `byHand` in heli.js): the mouse leans them, W and S move the lever that lifts them, the gun looks where the eyes look, H lets the
  computer hold a hover, and it also flies while you look through the sight. Tanks are only seen from the hatch and through the sight (`Gunner`, `TankHud.inside`): no coloured circle,
  and R measures the distance the gun is laid for.
- Two people in one helicopter ("maybe even allow two people in one helicopter"): one flies with the rockets, heat-seekers and flares, the other sits in front as "Gunner" with the gun
  and the ground missiles (`World.board`, `Mate`). In a room a friend flies, alone (or when no friend does) a computer does, and takes you to where you can see what you look at
  (`HeliPilot` with `p.mate`). What the gunner hits is worked out on his own machine; his kills are his, the pilot gets the assist.

## Files

`src/` is built into one `index.html` by `node libs/tools/build.mjs "Furball"`. Plain scripts sharing one scope, in this order:

| File | What it is |
| --- | --- |
| `core.js` | Vectors, random numbers, saved settings (shared with the other games through RGSettings), air density. |
| `arms.js`, `jets.js`, `helis.js`, `tanks.js` | Every number: guns and missiles, jets, helicopters, tanks (their armour, plate by plate, and what sits inside). Tune here. |
| `jet-parts.js`, `heli-parts.js`, `damage.js` | Points all over every jet and helicopter (written by `tools/make-jets.mjs` and `make-helis.mjs`), and what a hit does: which part, when it comes off, how the jet flies without it (`feel()`). |
| `../libs/webgpu/` | Draws all of it with WebGPU, or WebGL where there is none (`Gfx.start`, `Gfx.gpu`). The shaders in these files are GLSL and run on both, so write them once. `?webgl` / `?webgpu` in the address picks one for testing. A graphics card that keeps refusing something gets WebGL by itself (`Gfx.trouble`). |
| `sim.js` | The fight with no graphics in it. A `Unit` is anything that fights and `KINDS` says how each kind moves, shoots and comes apart; `World` has guns, missiles, blasts, smoke, marks. 60 steps a second. |
| `flight.js` | `KINDS.jet`: `fly()` (forces, energy), `steer()` (the computer pilots' autopilot) and `steerHand()` (yours). |
| `tank.js`, `armour.js` | `KINDS.tank`: springs, tracks, turret and gun, the crew at work; what a shell does on its way through plates, people and ammunition. |
| `heli.js`, `helipilot.js` | `KINDS.heli`: the rotor and the air (`liftHeli`: power, wind through the rotor, ground effect), a flight computer (`orders`) that turns the keys into a lean and a pull, keeps the height above the ground and climbs over hills, trees and houses in the way; the gun and the sight under the nose; what hits do (no tail: it spins). The computers' helicopter pilots: hide, come up, shoot, drop down again. |
| `ai.js`, `drivers.js`, `strike.js` | Computer pilots, tank crews, and what pilots do to the ground: answer a mark, line up, drop, get out (`fallAt` says where a bomb or rocket would land, also for the ring on your screen). They use the same machines and controls as you; `LEVELS` and the skill number only change how well they see, aim and think ahead. `Front.send` plans for a whole side: which zone, who drives in, who covers from a place that sees it (`FIELD.posts`, found by `scout()`), anti-air tanks behind the others. |
| `orders.js` | The ring of orders (hold Z). `Front.command` and `obey` do what was said, `Mission.plan` in a mission. Online the host's computers get it as a message. |
| `field.js`, `props.js`, `field3d.js` | The battlefield on each map: hills made gentler, roads, villages, trees, walls and rocks that break or give cover, the zones (`SITES`); how all that is drawn. Its pictures are in `ground/` and only fetched for a ground battle (`later()`), like the tank models and their sounds. |
| `woods.js`, `woods3d.js` | The trees of the whole map. `woods.js` works out how thick the woods are at every place (`bake`) and which tree stands in which square of 8 m (`tree`), the same on every machine. `woods3d.js` draws them: the graphics card plants them by itself from the same two tables (`FROM_MAP`), close by as models, further off as pictures taken from 64 sides, past `QUALITY.*.woods.r` as crowns painted on the ground (`land3d.js`). The battlefield's own trees (`FROM_LIST`) go the same way. |
| `sky.js`, `land.js`, `gfx.js`, `land3d.js`, `clouds.js` | Light and air for five times of day, the three maps, the picture pipeline, ground and water, clouds you can hide in (`Clouds.between` is what blocks missile locks and eyes). |
| `planes.js`, `jet-lines.js`, `models/` | Jets and their paint. The models are made by `tools/make-jets.mjs` and packed with gzip (`unpacked` in `core.js`). |
| `marks.js` | Everything painted on jets, helicopters and tanks: one sheet with an emblem for every type, tail pictures, kills, warnings, names on barrels, and the shader lines that put it on a surface. Where the marks sit: `marks()` in `planes.js` and `tank3d.js`; for tanks the places come with the model (`J.marks` in `make-tanks.mjs`). |
| `fx.js`, `sparks.js`, `haze.js` | Tracers, smoke, vapor, explosions, the afterburner; sparks by the ten thousand, worked out by the graphics card (WebGPU only); air that shimmers behind engines and round blasts. |
| `heli3d.js`, `heli-lines.js` | Helicopters: a jet's paint and wounds (`planes.js`) plus rotors, the gun that turns, dust under the rotor. |
| `tank3d.js`, `tankfx.js` | Tanks with moving wheels, tracks, turret and dents where they were hit; dust, muzzle blast, fires, smoke, track marks, burnt-out hulls. |
| `debris.js` | Pieces of jets that fall, and what a wound does afterwards: fuel, fire, smoke. A piece is the same model showing only one stretch of it (`uPart` in `planes.js`). |
| `cabin.js` | What cockpits are made of: printed panels (`PLATES`, in millimetres: letters are drawn, knobs, switches and lamps stand on them), leather, gloves on the stick, the lamps that work (`LAMPS`, `live`), how dark the corners are (`dark`, once per seat), the shadows of the frames (`shadow`, every frame) and the shader. |
| `cockpit.js` | The view from the seat with its working screens (`PAGES`: one canvas, the map twice as big as the others): `shape` for jets, `back` for a helicopter's back seat, `fore` for its front seat. `chart` is the map (it stands still, north up; `paper` paints the land for it, also for the big map that M shows outside the cockpits), `lean` the look at it with M. What lies behind the seat is cut from the jet's own model (`behind`), and the skin round the pilot's head is left out (`inside()` in planes.js). |
| `input.js`, `pilot.js`, `stick.js`, `cyclic.js`, `gunner.js`, `hover.js`, `mate.js` | Mouse and keys, controller, phone; the camera and hands of a jet pilot (`Cam`), of those who fly by hand (`Stick` a jet, `Cyclic` a helicopter), of a tank gunner (`Gunner`: the gun sight, where the shell will land, marking targets), of a helicopter pilot (`Hover`) and of the one in its front seat (`Mate`). |
| `hud.js`, `glass.js`, `tankhud.js`, `helihud.js`, `hints.js` | The display in a jet, a tank and a helicopter (in realistic mode `Glass` is the sight glass, `Monocle` the helicopter pilot's helmet), the picture of what a shell did inside (`HitView`); short hints the first few times. |
| `sounds.js`, `audio.js` | The list of sounds (written by `tools/make-sounds.py`) and what plays when: engine by throttle, flybys timed to the closest moment, guns, warnings. |
| `lines.js`, `radio.js`, `talk.js` | Radio voices and their captions: who says what, and when. One talks at a time. `talk.js` has the gunner in your helicopter, or the computer that flies you when you are the gunner, the Major (he leads the Hounds and talks to the Cats) and small talk. The first recordings are in the page itself (`voice/`), all others are fetched when somebody says them (`voice/more/`, `ground/voice/`). |
| `battle.js`, `front.js` | The rules: dogfights, aces and score; the ground battle with its zones and tickets, who sits in what, and what you come back in. |
| `camp.js`, `mission.js` | The co-op missions: what a truck and the base's buildings can take (they are vehicles to the rest of the game, models in `models/*.tank`); convoys, guards, reserves, and when it is won or lost. Everybody plays for the Cats. |
| `ui.js`, `main.js` | The menus (one base screen, `UI.base`); the game loop. |
| `net.js`, `netfront.js`, `cloud.js` | Playing with friends through `libs/netroom` (with side links: the browsers talk directly where they can): dogfights, and ground battles with a friend overhead (their top comments say which machine decides what, and how late, doubled and lost messages are dealt with: `Net.line`, `Net.news`, `Mover`); progress saved to your account. |

## Tools

`tools/make-jets.mjs [names]` builds the jets (shapes in `jetkit.mjs`, antennas, scoops and other small parts in `fittings.mjs`), `make-helis.mjs [names]` the helicopters (their rotor heads are made in `heli3d.js`, because they turn), `make-tanks.mjs [names]` the tanks from the same
numbers their armour uses, `make-land.mjs` the maps, `make-ground.py` and `make-trees.mjs` what lies and grows on a
battlefield, `make-boom.mjs` the explosion and dust pictures, `make-pics.mjs` the map pictures in the menu, `make-voices.py` the radio voices from `lines.json` (`--new` records what has no recording yet),
`make-sounds.py` the sounds from free recordings (it says where to get them).
`headless.mjs` loads the fight into Node for tests and tuning.

## Testing

`node "Furball/test.mjs"` (three minutes; `fight`, `sound`, `computer`, `phone`, `ground`, `online` or `webgpu` runs one part). `?manual` stops the loop so a
script can call `game.tick(dt)`, `?q=low|medium|high|ultra` picks the picture, `game.autofly()` puts a computer pilot in your seat.
