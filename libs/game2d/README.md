# Game2D: shared library for 2D canvas games

One file, `game2d.js`, that gives a 2D game everything it needs except the game itself: a screen that fits any
window, a fixed 60 Hz loop, keyboard / mouse / multi-touch / gamepad input with per-player control sets and
split-screen touch zones (including a half turned around for two people facing each other over a phone),
cartoon drawing helpers, a camera, tweens and particles, a little synth for sound effects, simple physics with
Verlet ragdolls, scenes, a countdown and a pause menu. It is plain Canvas 2D with no dependencies and defines
one global, `Game2D`.

The parts work on their own too. A DOM app like Puzzle Hub can use just the confetti overlay, the sound
effects, the tweens or the seeded random numbers, without making a canvas game.

`demo.html` uses every part (open it, or `demo.html?scene=duel`). `test.mjs` tests all of it.

> **Other games depend on this file.** Keep the API backward compatible: add options and functions, never
> rename or change what exists, and say so in the commit (`libs/` rule in CLAUDE.md). Run `node libs/game2d/test.mjs`
> after any change.

| File | What it is |
| --- | --- |
| `game2d.js` | The library (one classic script, about 176 KB). |
| `demo.html` | Six scenes: menu, face to face (2 players, 1 phone), party brawl (ragdolls, 1-4 players), drawing & effects, physics lab, input tester. |
| `test.mjs` | Node unit tests + headless Chrome tests of the demo, inlining, Puzzle Hub and Chore Chaos, and the recorder. |
| `record.mjs` | Records a 640×360 preview clip frame by frame for the home screen. |

## Quick start

```html
<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>My Game</title>
</head><body>
<script src="../libs/game2d/game2d.js"></script>
<script>
const g = Game2D.create({ width: 640, height: 360 });          // a full-page canvas, 640x360 design units
const me = { x: 320, y: 300, vy: 0 };
const pad = g.controller('keyboard');                          // WASD / arrows, Space = a
g.scenes.add('play', {
  update(dt) {
    me.x += pad.x * 300 * dt;
    if (pad.pressed('a') && me.y >= 300) { me.vy = -600; Game2D.sound.play('jump'); }
    me.vy += 1800 * dt; me.y = Math.min(300, me.y + me.vy * dt);
  },
  render(ctx) {
    const d = g.draw, v = g.view;                              // v = the whole visible screen in design units
    d.rect(v.x, v.y, v.w, v.h, { fill: '#7cc6ff', stroke: null });
    d.circle(me.x, me.y - 20, 20, '#ffd84d');                  // filled, with the cartoon outline
    d.text('Hello', 320, 60, { size: 32 });
  },
});
g.scenes.go('play');
</script>
</body></html>
```

## Using it in a game

- **Easiest:** `node libs/tools/newgame.mjs "My Game"` makes a working starter game on Game2D (1 or 2 players), and
  `node libs/tools/build.mjs "My Game"` pastes the library into its single-file `index.html`.
- **Script tag:** `<script src="../libs/game2d/game2d.js"></script>`. Add `"download": ["index.html", "../libs/game2d/game2d.js"]`
  to the game's `game.json` so the home screen's Download button includes it.
- **Inlined by a build** (single-file games such as Chore Chaos and Puzzle Hub): put the file's text before the game's
  scripts. It starts with `;` and wraps everything in a function, so it is safe after any other code and only adds `Game2D`.
  If it ends up on a page twice, the first copy is kept.

  ```js
  // Node build (like Chore Chaos/build.js)
  const lib = fs.readFileSync(path.join(__dirname, '..', 'libs', 'game2d', 'game2d.js'), 'utf8');
  const out = shell.replace('/* BUILD:SCRIPTS */', () => '"use strict";\n' + lib + '\n' + js);   // "use strict" must come first
  ```
  ```python
  # Python build (like Puzzle Hub/build.py)
  parts.insert(0, open(os.path.join(HERE, '..', 'libs', 'game2d', 'game2d.js')).read())
  ```

## The game: screen, loop and time

`Game2D.create(options)` returns a game `g`. All options are optional:

| Option | |
| --- | --- |
| `width`, `height` | Design size in virtual units. Leave out for 1 unit = 1 CSS pixel. |
| `fit` | `'contain'` (default: the whole design is visible; the bars around it are still drawable through `g.view`), `'cover'` (fill the screen, crop edges), `'width'`, `'height'`, `'pixels'`. |
| `parent` / `canvas` | Where it goes. Default: a full-page canvas. In an element it fills that element, or keeps the design's aspect ratio if the element has no height. |
| `background` | Cleared each frame (`'#15131c'`). `null` = transparent. |
| `update(dt, g)`, `render(ctx, alpha, g)`, `init(g)` | Callbacks, or use scenes. |
| `pause` | `{ title, items: [{ label, action }], button, at }`: the built-in pause menu (below). |
| `orientation` | `'landscape'` or `'portrait'`: phones held the other way see "Turn your phone" and the game waits. |
| `pixelArt`, `integer` | No image smoothing, images at whole units / whole-number scaling. |
| `maxDpr` (2), `fps` (60) | Sharpness cap; fixed steps per second. |
| `keyboard` | `'window'` (default), `'focus'` (only while the canvas has focus: several games on one page), `false`. |
| `interpolate` | The camera draws between steps; use `g.lerp(a, b)` / `g.ix(obj)` / `body.ix(g.alpha)` for your things too. |
| `seed` | Seeds `g.rand` and particle randomness. Manual mode defaults to 1, so recordings are repeatable. |
| `manual`, `debug` | Start without the automatic loop (`g.step(n)` advances); draw fps / zones / pointers on top. Also `?g2d-manual`, `?g2d-debug` in the URL. |
| `autoDestroy` | Clean up when the canvas leaves the page (single-page apps). Default `true`. |

- **Screen:** `g.view` is the visible rectangle in virtual units (fill it for full-bleed backgrounds), `g.safe` the
  notch / home-bar insets (needs `viewport-fit=cover`), `g.scale` CSS px per unit, `g.dpr` (capped at 2).
  `g.setSize(w, h, fit)` changes the design size (per scene). `g.toVirtual(clientX, clientY)` / `g.toClient(x, y)` convert.
  `g.setOrientation('portrait' | 'landscape' | null)`.
- **Loop:** `update` runs at exactly 60 steps a second whatever the screen's refresh rate; `render` runs once per frame
  with `alpha` (how far between the last two steps). The loop pauses while the tab is hidden; with a pause menu, the game
  comes back paused. Long hiccups are dropped instead of fast-forwarded.
- **Time:** `g.time` (game seconds), `g.frame` (steps), `g.realTime`. `g.timeScale = 0.5` for slow motion,
  `g.slowMo(0.25, 0.8, { hold: 0.1 })` eases back to normal, `g.hitStop(0.08)` freezes the game for a heavy hit (rendering,
  the camera shake and UI keep going).
- **Manual mode:** `g.setManual(true)` stops the automatic loop and `g.step(n)` advances exactly `n` steps and draws once.
  Tests and `record.mjs` use this.
- **Events:** `g.on('resize' | 'pause' | 'resume' | 'scene' | 'orientation' | 'hidden' | 'visible' | 'update' | 'render' | 'overlay' | 'destroy', fn)`.
- `g.destroy()` removes the canvas (if Game2D made it), every listener and the loop.

## Input

Read input in `update`, not `render`: a press that happens between two steps is kept until the next step sees it, so a
quick tap is never lost or counted twice.

```js
const k = g.input;
k.down('KeyW'); k.pressed('Space'); k.released('ArrowLeft'); k.pressed(['Enter', 'NumpadEnter'])   // KeyboardEvent.code
k.pointer      // { x, y, down, pressed, released, type }: mouse or first finger, virtual units
k.pointers     // Map id -> { id, x, y, sx, sy (start), type, owner (touch zone or 'ui') }: every finger held now
k.taps         // [{ x, y, id, type, zone }]: short taps that ended this step (works on top of touch zones)
k.mouse        // { x, y, over, wheel }, k.mouseDown(0), k.mousePressed(2)
k.pads[0]      // .connected .down('a') .pressed('start') .axes [lx, ly, rx, ry] .lt .rt .rumble(ms, strong, weak)
k.nav          // { up, down, left, right, confirm, back }: menu navigation from any keyboard or gamepad
k.world()      // the pointer in world coordinates (through g.camera)
```

### Controllers: the same buttons for every kind of player

`g.controller(scheme)` returns a controller. Every controller has the same actions, so game code doesn't care whether a
player uses keys, a gamepad, a touch zone or is a CPU:

| Scheme | Directions | a | b | c | d | start |
| --- | --- | --- | --- | --- | --- | --- |
| `keyboard` (one player) | WASD + arrows | Space J Z | K X | L C | I V | Enter |
| `wasd` | W A S D | E | Q | R | F | |
| `arrows` | ← → ↑ ↓ | / Right Shift | . Right Ctrl | , | ; | |
| `ijkl` | I J K L | O | U | P | H | |
| `numpad` | 8 4 5(2) 6 | 9 | 7 | + | 0 | |
| `pad0`-`pad3` | left stick + d-pad | A | B | X | Y | Start |
| `touch`, `touch:p2` | a touch zone's stick / buttons | | | | | |
| `cpu`, `cpu:2`, ... | `c.set({ x: 1, a: true })`, `c.tap('a')` | | | | | |

```js
const c = g.controller('wasd');
c.x, c.y              // -1..1 as the player sees it
c.sx, c.sy            // the same in screen directions: differs only for a rotated touch zone
c.down('a'); c.pressed('up'); c.released('b'); c.held('a') /* seconds */; c.any()
c.label('a')          // 'E' / 'A' / '⚡': what to show in "press X" prompts
c.rumble(120)         // gamepads (and a short vibration on phones)
g.input.detect(['wasd', 'arrows', 'pad0', 'pad1'])   // the first set with any button pressed this step: "press to join"
Game2D.controls.define('zx', { left: ['KeyZ'], right: ['KeyX'], a: ['KeyC'], name: 'Z X C' })   // your own set
Game2D.controls.label('arrows', 'a'), Game2D.controls.names, Game2D.controls.list({ touch: true, cpu: true })
```

### Touch zones: split the screen between players

Each zone is a part of the screen owned by one player, with its own on-screen controls, driving the controller
`'touch:<id>'`. A zone can be turned so its player can sit at any edge: `rotate: 0` (bottom edge), `180` (top edge: two
people facing each other over a phone lying on a table), `90` (left edge), `270` (right edge). Everything in a zone is
laid out, drawn and read the way its own player sees it: their "right" is their right.

```js
g.input.setZones(Game2D.touch.faceToFace({                     // p1 = bottom half, p2 = top half turned 180°
  controls: Game2D.touch.layouts.stickAndButton(),              // or your own list (below), or i => list per player
  colors: ['#4cc9f0', '#ff5d73'], tint: true,
}), { show: 'touch' });                                         // 'touch' (default): once touched / on touch screens; 'always'; 'never'

// in update: both players read the same way
const p2 = g.controller('touch:p2');
paddle2.x += p2.sx * 500 * dt;     // sx: screen direction. p2 pushing to THEIR right moves it to the screen's left.

// in render: text and UI facing each player
g.input.zone('p2').draw(ctx, (w, h) => g.draw.text('PLAYER 2', w / 2, h * 0.2, { size: 20 }));
```

- **Splits:** `faceToFace` (top/bottom, top turned 180°), `sideBySide` (left/right, both upright), `ends` (left/right halves
  turned 90°/270°: players at the short ends of a phone lying sideways), `quarters` (4 players; the top two turned 180°),
  `single`. Each takes `{ controls, colors, ids, tint, labels }` and returns plain zone definitions you can edit.
  Your own: `{ id, rect: { x, y, w, h } (fractions of the screen), rotate, color, controls }`.
- **Controls** (positions in the player's view: `at` = `[fx, fy]` of the zone, plus `dx`, `dy` in CSS pixels; sizes in CSS
  pixels so buttons are the same physical size on every screen):
  - `{ type: 'button', action: 'a', label: '⚡', at: [1, 1], dx: -70, dy: -70, r: 40 }`. Fingers can slide between buttons.
  - `{ type: 'stick', at: [0, 1], dx: 90, dy: -90, r: 60, axis: 'xy' | 'x' | 'y', floating: true, region: [0, 0, 0.5, 1] }`:
    a floating stick appears where the thumb lands inside `region` and follows it.
  - `{ type: 'area', action: 'a', region: [0, 0, 1, 1], label: 'TAP!' }`: a whole part of the zone is the button.
- **Ready-made layouts** in `Game2D.touch.layouts`: `stickAndButton()`, `stickAndButtons(['a', 'b'])`,
  `leftRight(['up', 'a'], { labels: ['▲', '✋'] })` (platformer), `oneButton('a', 'TAP!')`, `twoButtons(['left', 'right'])`, `slider({ button: 'a' })`.
- `zone.toLocal(x, y)`, `zone.toScreen(lx, ly)`, `zone.toScreenDir(x, y)`, `zone.apply(ctx)`, `zone.pointers` (fingers in it, local
  coordinates), `zone.taps`, `zone.control('a')`. The controls are drawn for you over the game; the 3-2-1 countdown faces
  every player.

## Drawing

`g.draw` draws on the game's canvas in the current coordinates (design units, or world units inside `camera.draw`).
`new Game2D.Draw(ctx)` wraps any other 2D context. A **paint** says how to fill and outline:
`'#ffcc00'` fills with the ink outline; `{ fill, stroke, lw, alpha, dash }` for anything else (`stroke: null` = no outline,
no `fill` = outline only). Defaults live in `d.style` (`ink`, `line`, `outline`, `font`, `weight`, `text`, `textStroke`).

```js
const d = g.draw;
d.rect(x, y, w, h, paint); d.rrect(x, y, w, h, r | [tl, tr, br, bl], paint); d.circle(x, y, r, paint)
d.ellipse(x, y, rx, ry, paint, rot); d.poly(points, paint); d.star(x, y, r, paint, n, inner, rot); d.ring(x, y, r, thick, col)
d.path(points, paint, { closed, smooth }); d.line(x1, y1, x2, y2, col, lw); d.lines(points, col, lw, smooth); d.arrow(...)
d.arc(x, y, r, a0, a1, paint, pie); d.capsule(x1, y1, x2, y2, r, paint); d.limb([[x, y], ...], width, col); d.blob(x, y, r, paint, { seed })
d.text('Hi', x, y, { size, color, align, baseline, weight, font, stroke: false | col, strokeWidth, shadow: true | col,
  maxWidth /* shrink to fit */, wrap /* width */, lineHeight, alpha })        // returns the size it used
d.measure(str, { size }); d.linear(x0, y0, x1, y1, ...colours); d.radial(x, y, r, ...colours)
d.shadow(x, y, rx, ry, alpha) /* ground shadow */; d.glow(x, y, r, col); d.softShadow({ blur, x, y, color }, () => ...)
d.image(img, x, y, { w, h, scale, anchor: [0.5, 1], rot, flipX, alpha, sx, sy, sw, sh }); d.push({ x, y, rot, scale, alpha }) ... d.pop()
d.with({ x, y, rot }, () => ...); d.clear(col)
```

- **Images and sprite sheets:** `Game2D.loadImage(src)` / `loadImages({ hero: 'hero.png' })` (promises),
  `Game2D.canvasImage(w, h, (d, ctx) => ...)` draws a picture in code once and returns it as an image.
  `const s = Game2D.sheet(img, 32, 32).anim('run', [4, 5, 6, 7], 12)`, then `d.sprite(s, 'run', x, y, { t: g.time, scale: 2, flipX })`.
  `pixelArt: true` (or `g.pixelArt = true`) turns off smoothing and snaps images to whole units.
- **Cached layers:** `const bg = g.cache(w, h, (d, ctx) => ..., { pad })` draws once into an offscreen canvas at screen
  resolution, redraws by itself when the scale changes, `d.cached(bg, x, y)`, `bg.invalidate()`.
- **Colours:** `Game2D.color.mix(a, b, t)`, `.shade(c, -0.3)` (darker) / `0.3` (lighter), `.alpha(c, 0.5)`, `.hsl(h, s, l)`, `.parse(c)`.

## Camera

```js
const cam = g.camera;                       // every game has one (new Game2D.Camera(g, { screen: rect }) for split screen)
cam.follow(player); cam.follow([p1, p2, p3], { zoom: true });   // a group stays in view, zooming between minZoom and maxZoom
Object.assign(cam, { bounds: { x: 0, y: 0, w: 2000, h: 600 }, lerp: 8, deadzone: { w: 80, h: 40 }, lookahead: 0.2, margin: 120 });
cam.shake(0.4)                              // trauma 0..1, decays; g.shake(0.4) is the same
cam.draw(ctx, view => { ...world... })      // or cam.apply(ctx) ... cam.restore(ctx)
cam.parallax(ctx, 0.3, dx => d.cached(hills, dx, 100), { repeat: 800 })   // 0 = stuck to the screen, 1 = world
cam.toWorld(sx, sy); cam.toScreen(wx, wy); cam.view /* visible world rect */; cam.visible(x, y, w, h); cam.lookAt(x, y); cam.snap()
```

## Effects: tweens, timers, sequences, particles, flash

`g.fx` runs on game time (frozen while paused or in hit-stop, slowed by slow motion); `g.ui` runs on real time
(menus, pause screens). Both are `Game2D.Fx`, which also works on its own (`fx.update(dt)`).

```js
g.fx.tween(obj, { x: 100, alpha: 0 }, 0.4, { ease: 'outBack', delay, repeat, yoyo, from, onUpdate, onDone })   // stop(jumpToEnd)
g.fx.animate(0.5, t => ...); g.fx.after(1, fn); g.fx.every(0.5, n => ..., times); await g.fx.wait(1)
g.fx.sequence().wait(0.5).call(fn).tween(obj, { y: 0 }, 0.3).until(() => ready).loop()   // frame-exact chains
g.fx.emit('confetti', x, y, { count: 60 }); g.fx.draw(ctx)                               // draw inside camera.draw for world particles
g.flash('#fff', 0.25, 0.8)                                                               // drawn over the whole screen for you
```

- Eases (`Game2D.ease.*`, or by name): `linear`, `in/out/inOut` + `Quad`, `Cubic`, `Quart`, `Sine`, `Expo`, `Back`, `Elastic`, `Bounce`.
- A new tween of the same property of the same object replaces the old one (`override: false` to keep both).
- Tweens, timers and sequences are "thenable" (`await`, `.then()`). Promise callbacks run after the step, so use
  `sequence()` when timing must be frame-exact (tests, recordings). Don't return one from Playwright's `page.evaluate`:
  it would wait for it.
- Particle presets (`Game2D.particles`): `confetti`, `dust`, `sparks`, `smoke`, `stars`, `pop`, `debris`, `trail`. Options:
  `count`, `speed [min, max]`, `angle`, `spread`, `gravity`, `drag`, `life [min, max]`, `size [min, max]`, `sizeEnd`,
  `colors`, `shape` (`circle`, `square`, `confetti`, `spark`, `star`, `ring`, `text`), `text`, `spin`, `fade`, `blend`,
  `outline`, `radius`, `vx`/`vy`, `floor` + `bounce`, `draw(ctx, p, alpha, size)`.

## Sound

A small WebAudio synth: no audio files. It starts on the first tap / click / key anywhere (browsers block sound
before that) and skips sounds until then rather than playing them all at once later.

```js
const s = Game2D.sound;
s.play('hit')       // click tap select back jump land hit bump pop score coin powerup win lose count go tick whoosh explode shoot error step
s.tone(440, 0.2, { type: 'triangle', to: 880 /* sweep */, vol: 0.1, delay: 0.1, pan: -0.5, vibrato: { rate: 6, depth: 10 } })
s.noise(0.3, { freq: 800, to: 200, filter: 'lowpass', q: 1, vol: 0.2 })
s.notes(['C5', 'E5', ['G5', 0.4], null, 'C6'], { step: 0.1, type: 'square' })      // [note, length]; null = rest
s.define('laser', () => s.tone(1500, 0.15, { to: 300 }))
s.muted = true      // remembered in localStorage; s.toggle(); s.volume = 0.6
s.configure({ storageKey: 'mygame:muted', enabled: () => settings.sound })   // tie it to your own settings
```

The same sound requested many times in one frame plays once (`{ force: true }` to override).
`Game2D.vibrate(ms)` buzzes phones that support it.

## Physics

Rects are `{ x, y, w, h }` (top-left), circles `{ x, y, r }`. Push functions return how far to move the first shape out.

```js
const P = Game2D.physics;
P.overlap(a, b); P.contains(r, x, y); P.rectPush(a, b); P.circleOverlap(a, b); P.circlePush(a, b); P.circleRect(c, r)
P.closestOnSeg(px, py, ax, ay, bx, by); P.segDist(...); P.segSeg(ax, ay, bx, by, cx, cy, dx, dy); P.segCircle(ax, ay, bx, by, c)
P.raycast(ox, oy, dx, dy, maxDist, shapes)     // nearest hit among rects, circles, segments { x1, y1, x2, y2 } and Bodies:
                                               // { t, x, y, nx, ny, shape }; also rayRect, rayCircle, raySeg
```

**Bodies** fall, bounce, slide and land on solid rects, with substeps so fast ones don't tunnel. A body's x, y is its centre.

```js
const world = new Game2D.World({ gravity: 1800, bounds: { x: 0, y: 0, w: 2000, h: 600 } });
world.solid(0, 560, 2000, 40);                              // static, top-left
world.solid(300, 400, 200, 16, { oneWay: true });           // jump up through it, land on it; body.dropThrough = 0.25 to fall through
const hero = world.add({ x: 100, y: 0, w: 28, h: 60, friction: 12 });   // or { r: 12, bounce: 0.6 } for a ball
world.step(dt);   // hero.onGround, hero.touching.left/right/top/bottom, hero.ground, hero.vx / vy
world.onHit = (a, b, nx, ny, impact) => { ... }; world.raycast(ox, oy, dx, dy, 900, { ignore: s => s === hero }); world.query(rect)
```

**Verlet** points and sticks make ropes, chains, soft things and ragdolls:

```js
const v = new Game2D.Verlet({ gravity: 1800, floor: 560, solids: world.solids, iterations: 8 });
const rope = v.rope(300, 50, 300, 250, 12, { pinEnd: false, slack: false });   // { points, sticks }; first point pinned
const guy = v.ragdoll(x, groundY, { color: '#3d8bff' });   // an 11-point person: guy.p.head, .neck, .pelvis, .handL ... .footR
// every step while it's standing: springs pull it toward an animated pose, the pelvis follows your character
guy.vx = body.vx; guy.vy = body.vy;
guy.pose(Game2D.humanPose(body.x, body.bottom, { face: 1, walk: phase, run: speed01, air: !body.onGround, arms: 'punch', punch: 0.8 }));
v.step(dt);
guy.knock(700, -500, 300);   // limp, flying; guy.getUp() blends the springs back in; guy.draw(g.draw)
v.grab(x, y, 30);            // nearest point (drag it by setting x, y); v.stick(a, b, { rope: true, breakAt: 1.5 })
```

`humanPose` options: `face` (1 / -1), `walk` (phase), `run` (0..1), `air`, `crouch`, `land` (0..1 squash), `lean`, `arms`
(`'swing'`, `'up'`, `'carry'`, `'punch'` + `punch` 0..1, `'work'`), `time`, `scale`. A standing ragdoll ignores one-way
ledges (its character may be dropping through); a limp one lands on them.

## Structure: scenes, countdown, pause menu, random numbers, maths

```js
g.scenes.add({ menu: { pausable: false, enter(data, g, from) {}, update(dt) {}, render(ctx, alpha) {}, exit(g, to) {} }, play: {...} });
g.scenes.go('play', data, { fade: 0.3 });   // clears g.fx, the camera and touch zones (keepFx / keepCamera / keepZones to keep them)

g.countdown({ from: 3, step: 0.8, go: 'GO!' }).then(() => start())   // g.counting is true until GO; beeps; faces every touch player

g.setPause({ title: 'Paused', items: [{ label: 'Quit', action: g => g.scenes.go('menu') }], button: 'touch' })
// Esc / P / a gamepad's Start, or the on-screen button on touch screens (placed away from the players' thumbs when
// zones are turned around). Resume and Sound on/off are added for you. g.pause(), g.resume(), g.paused.

const r = Game2D.rng('2026-12-23');   // seeded: r(), r.int(1, 6), r.range(a, b), r.pick(list), r.shuffle(list), r.chance(0.3),
                                      // r.gauss(), r.weighted(items, weights), r.fork(), r.state (save / restore)
g.rand                                // the game's own, seeded by the `seed` option
const { clamp, lerp, invLerp, remap, smoothstep, approach, damp, wrap, angleDiff, lerpAngle, dampAngle, snap, pingpong, spring } = Game2D.math;
Game2D.vec   // add sub scale len norm dot cross perp rot angle fromAngle lerp dist limit reflect, on { x, y } objects
```

## DOM apps: the effects overlay

A click-through canvas over the whole page, for effects in apps that aren't canvas games (puzzle sites, menus). Its
loop only runs while something moves, and it respects `prefers-reduced-motion` unless `{ force: true }`.

```js
const fx = Game2D.overlay();
fx.confetti();                                        // from the middle of the screen
fx.confetti({ from: document.querySelector('.board'), count: 100 });   // or '#selector', [fx, fy] or { x, y } in CSS px
fx.confetti({ rain: true });                          // falls from the whole top edge
fx.burst('stars', tileElement); fx.flash('#fff', 0.3)
```

A canvas game inside a DOM app (a game screen of Puzzle Hub, say): `Game2D.create({ parent: element, width, height })`
fills that element; when the app removes the element the game cleans itself up (`autoDestroy`).

## Testing and debugging

```sh
node libs/game2d/test.mjs            # everything (about a minute); --quick skips the real games and the recorder
node libs/tools/pagetest.mjs "libs/game2d/demo.html?scene=duel" --view mobile
```

`Game2D.debug` drives any Game2D game from Playwright (`libs/tools/pw.mjs`) or the console:

```js
Game2D.debug.manual(true)          // stop every game's own loop
Game2D.debug.step(60)              // exactly 60 steps, then draw
Game2D.debug.state()               // frame, scene, view, paused, camera, pointers, zones (each control's x, y and clientX,
                                   // clientY for page.touchscreen.tap), controllers, pause button / menu positions, g.inspect()
Game2D.debug.shot('image/jpeg', 0.9)                      // the canvas as a data URL
Game2D.debug.key('Space', true / false); Game2D.debug.tap(x, y); Game2D.debug.pointer('down', id, x, y)
Game2D.debug.press('p2', 'stick', 40, 0)   // finger on p2's stick, pushed 40 units to p2's own right; release('p2', 'stick')
```

Give your game an `inspect: g => ({ score, ... })` option to add its own state to `state()`. `?g2d-manual` in the URL
starts in manual mode, `?g2d-debug` draws fps, zones, pointers and the safe area.

## Recording home-screen previews

`record.mjs` films a game frame by frame in manual mode: every video frame is exactly 1/30 s of game time, so the
clip is smooth however slowly the sandbox renders. The result is a 640×360 H.264 clip with no audio, as the home screen wants.

```sh
node libs/game2d/record.mjs "My Game" --out "My Game/preview-1.mp4" --seconds 8 --setup "startMatch()" --warmup 120
node libs/game2d/record.mjs "Other Game" --step "Game.run(1/30); Game.render()" --out clip.mp4   # a page not built on Game2D
```

Options: `--seconds` / `--frames`, `--fps` (30), `--size` (640x360), `--setup JS`, `--warmup N` steps, `--each JS` (runs
before every frame with `frame` in scope, for scripted input), `--step JS`, `--canvas SEL`, `--quality`, `--crf`, `--keep DIR`.
