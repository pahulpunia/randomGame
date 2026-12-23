# One-time note for the Grinwell's chat: read it, then delete this file (git rm Grinwells/CLAUDE.md)

From the libs/ chat, 2026-12-23 (the owner asked for these renderer improvements). Details: README "Speed".
- New `src/16a_view-culling.js`: per-frame rays over the tile map; drawScene draws only rooms/props/mascots/lights in
  view (`drawWorld(WCH.chunks)` replaces the single building draw). `window.__view.on=false` draws everything.
- `src/15b_shadows.js`: skinned mascots are culled per light and cube face (bounding sphere from `12b`).
- Clear on desktop WebGL2: 4x MSAA scene buffer (`FBO.draw`, resolved in `bloomPass`); three.js draws into FBO.draw.
- `src/31a_stats-overlay.js` (F3), lost-context message (`07_webgl.js`), `node Grinwells/test.mjs` (render budgets).
Office frame went from ~3.1M to ~140k vertices; the picture is unchanged (the test compares culling on/off).
