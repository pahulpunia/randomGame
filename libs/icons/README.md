# Icons

1,105 icons for the games in one style: [Tabler Icons](https://tabler.io/icons) 3.61 (MIT, see `LICENSE-tabler.txt`),
and 35 of our own for things Tabler doesn't have (spear, harpoon, cloth, workbench, ballista, glow gland...), on the
same 24 px grid with the same 2 px rounded line, so they sit together. 497 of them also come **filled**. Picked for games: controls, arrows, media, people and moods, animals, food, weather, nature, sport,
vehicles, buildings, shapes, letters and numbers, cards, dice, chess and more. No brand logos or trademarks.

Browse them: open `libs/icons/index.html` (search names and tags, outline or filled, size, colour; click to copy a name).
Or search from the terminal: `node libs/icons/find.mjs arrow left` (`*` = has a filled version).

| File | What it is |
| --- | --- |
| `icons.js` | The helper (plain script, sets `window.Icons`): SVG strings and elements, data URLs, canvas drawing. |
| `all.js` | Every icon's data (360 KB). Fine for trying things; a finished game should load a picked file instead. |
| `pick.mjs` | Writes a small data file with only the icons a game uses. |
| `outline/*.svg`, `filled/*.svg` | The same icons as plain SVG files (`currentColor`), for `<img>` or CSS. |
| `games/*.svg` | Generic icons the games already drew themselves before this set (their own styles): Puzzle Hub's gear, help, stats, calendar, back, backspace, sun and moon; Doodle Party's tools and buttons; the home screen's search, play and download; game2d's rotate-your-phone. Copies; the games still use their own. |
| `meta.json` | Names, categories and tags (for search). |
| `make.mjs` | Rebuilds the set from the `@tabler/icons` npm package; the selection lists are in it. |
| `own.py`, `own.json`, `own.mjs` | Our own icons: drawn as lines in `own.py` (which works out the filled versions), put into the set by `own.mjs`. To add one: a line in `own.py`, then `python3 libs/icons/own.py && node libs/icons/own.mjs`. |

## In a game

```html
<script src="../../libs/icons/icons.js"></script>
<script src="icon-data.js"></script>   <!-- node libs/icons/pick.mjs --out "My Game/src/icon-data.js" --scan "My Game/src" -->
```

```js
button.innerHTML = Icons.svg('settings') + ' Settings';      // 1em, currentColor: CSS sets size and colour
Icons.svg('heart', { filled: true, size: 32, color: '#e5484d', title: 'Lives' });
Icons.svg('spear', { size: 48, color: '#c98f55', tone: 0.3 });   // two-tone: the filled shape faintly under the line (inventories, shops)
document.body.append(Icons.el('trophy'));                   // an <svg> element
img.src = Icons.url('ghost', { color: '#fff' });            // a data: URL (also for CSS background-image)
Icons.draw(ctx, 'star', x, y, 24, { color: '#fc0', filled: true });   // canvas (game2d too), centred on x, y
Icons.hydrate();   // turns every <i data-icon="star" data-filled data-size="20"></i> on the page into its icon
```

`filled: true` uses the filled version when there is one and the outline otherwise (`Icons.has(name, true)` says
which). `stroke` sets the line width (2 by default). An unknown name draws nothing and warns once in the console.
`pick.mjs --scan` finds names in `Icons.svg('x')`, `Icons.draw(ctx, 'x', ...)`, `Icons.el/url/paths('x')` and
`data-icon="x"`; names built at runtime have to be listed: `pick.mjs --out file.js --scan src heart trophy`.
`libs/tools/build.mjs` pastes both scripts into the built page, and `<img src="../../libs/icons/outline/x.svg">`
too.
