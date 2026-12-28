# libs/shell: loading screen + Ctrl+W check

Every built game page gets this, added by its build (`libs/tools/build.mjs`, `Grinwells/build.js`,
`Puzzle Hub/build.py`): nothing to do in a game.

- **Loading screen**: shown from the page's first bytes in the game's `color` / `ink` (game.json) with its `title`, a
  progress bar and a back arrow to the home screen. The bar follows the page as it downloads (a mark before each
  script; inside one long script it estimates from the connection speed). It goes away on window `load`.
  A game that needs longer: `const done = GameShell.hold(); ... done();`
- **Ctrl+W**: once the loading screen is gone and the player has pressed a key or clicked, closing or reloading the tab
  asks "Leave site?" first (a page can't block Ctrl+W outright). Clicking a link skips it. `GameShell.guard(false)`
  turns it off, `GameShell.guard(true)` back on.
- **Shared settings and the account**: `RGSettings` (libs/settings) and `RGAccount` (libs/account, with its config)
  are pasted in too, before any of the game's own scripts. A player signed in on this device shows up to their
  friends as playing this game (RGAccount presence) a moment after it loads.
- By hand on a built page: `node libs/shell/shell.mjs "Game Name" [page.html]` (adding it twice changes nothing).
- Test: `node libs/shell/test.mjs` (every game has it; slow-connection load; the Leave-site check).
