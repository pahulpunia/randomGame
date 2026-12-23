# One-time note for the Grinwell's chat: read it, then delete this file (git rm Grinwells/CLAUDE.md)

From the libs/ chat, 2026-12-23 (the owner asked for these renderer improvements). Details: README "Speed".
- New `src/16a_view-culling.js`: per-frame rays over the tile map; drawScene draws only rooms/props/mascots/lights in
  view (`drawWorld(WCH.chunks)` replaces the single building draw). `window.__view.on=false` draws everything.
- New `src/16b_light-masks.js`: per-light floor-plan masks (texture unit 7, `uLV`/`uLC` in MAIN_FS) so unshadowed
  lights don't pass through walls. `window.__view.masks=false` to compare.
- GPU skinning (WebGL2): `SKIN_GLSL` in MAIN_VS and SH_VS (uB bone rows, aJ/aW on attributes 5/6), `skinGPU()` in
  `12b`; vbD now holds the rest pose there. `?cpuskin` forces the old CPU path.
- `src/15b_shadows.js`: skinned mascots are culled per light and cube face (bounding sphere from `12b`).
- Clear on desktop WebGL2: 4x MSAA scene buffer (`FBO.draw`, resolved in `bloomPass`); three.js draws into FBO.draw.
- New `src/16d_ambient-occlusion.js`: SSAO on Clear (half res, multiplied in postPass; `window.__view.ao.k` sets strength).
  `window.__view.fullRes()` holds the automatic resolution at 100% (tests use it).
- New `src/16c_beam.js`: flashlight beam (Clear, WebGL2), reads the scene depth (FBO.dtex, a texture now).
- `07b_three.js`: three.js's render target is `depthBuffer:false`; three.js used to attach its own depth buffer to the
  game's framebuffer, which broke the 4x MSAA one (WebGL error, black picture). The test now checks GL errors.
- `src/31a_stats-overlay.js` (F3), lost-context message (`07_webgl.js`), `node Grinwells/test.mjs` (render budgets).
- Multiplayer now runs on `libs/netroom` (`src/30a_net.js`: the tracker/WebRTC code became a small shim; the game
  protocol is unchanged, NET_V=4; `build.js` pastes netroom.js in; CONNECTION button in the room). Tested with
  two pages over a local broker (`?local=9121`): host, join, start, leave.
Office frame went from ~3.1M to ~140k vertices; the picture is unchanged (the test compares culling on/off).
