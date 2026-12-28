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
Later the same day (README "Speed": smooth shadow edges, steady pixels):
- WebGL2: `MP` and the beam shader are GLSL 3.00 (`GL3`, `es3()` converts; `mainFS(gl3)`, `SHADOW_GLSL`, `SHARP_GLSL`
  in `07_webgl.js`). Shadow maps use compare mode + LINEAR (hardware PCF); units 3-6 always hold a depth texture
  (`shStandIns` in `15b`): bind nothing else there while `MP` draws. `?glsl1` = the old WebGL1 shaders.
- Sharp-pixel texture filter on Clear (`texPix`, `uSharp`; `atlasFilter` switches ATEX to LINEAR). Atlas textures
  have a 1px gutter (`atlasPix` in `04_atlas.js`): upload atlas pieces through it (swapTex, uploadFace do).
- Test hooks: `window.__view.player` (P), `.state`, `.gl3`, `.sharp`.

From the home screen chat, 2026-12-27 (the owner asked for settings that follow them through every game, and to
their account):
- New `libs/settings` (see its README): `RGSettings`, the settings every game shares. Players set them on the home
  screen (gear button) and they're synced to their account. libs/shell pastes it into every build, so after your
  next build `window.RGSettings` is there from the first script on (an unbuilt page: `<script src="../../libs/settings/settings.js">`).
- Please hook up the ones this game has: volume / muted, sens, invertY, quality (map your picture settings onto auto/low/medium/high), reduceFlash (scares, camera static), and name for online play. At start, when `RGSettings.isSet(k)`, use `RGSettings.get(k)`
  instead of your own saved value or default; when the player changes one in your own menu, also call
  `RGSettings.set(k, v)` so it follows them. `RGSettings.on(k, fn)` hears changes made elsewhere while you're open.
- Keys: `volume` 0..1, `muted`, `quality` 'auto' | 'low' | 'medium' | 'high', `sens` (look speed, 1 = your normal),
  `invertY`, `reduceFlash`, `name` (`RGSettings.playerName()` falls back to the signed-in account's name), `theme`
  'dark' | 'light' | 'auto'.
- NetRoom has an 11th route, Firebase (the site's own Realtime Database): your next build picks it up, nothing else to do.

From the home screen chat, 2026-12-28 (the owner asked for cloud saves, an open-rooms list and friends):
- `RGAccount` (libs/account) is now in every build too, next to `RGSettings`. Signed-in players show up to
  their friends as playing this game; nothing to do for that.
- Cloud saves, for the night progress (`grinwells-save`) and anything unlocked: when `RGAccount.current()` is someone, also
  `RGAccount.saves.save('Grinwells', data)` whenever you save (JSON-able, up to 200 KB), and at start
  `const s = await RGAccount.saves.load('Grinwells')` (`{ data, t }` or null): use it when `s.t` is newer than your
  local save. The account panel on the home screen lists saves and can delete them.
- Open rooms: you use `NetRoom.open` directly, so list rooms yourself while hosting:
  `const l = NetRoom.list({ code, host: name, players: n, game: 'coop', title: '' })`, `l.set({ players })`
  when that changes, `l.remove()` when it ends. In a room, `NetRoom.inRoom(NetRoom.linkTo(code, game))`
  (and `NetRoom.inRoom(null)` on leaving) lets friends join you from the home screen.
- Join links: the Join buttons open `this page?join=CODE&game=ID`. At start, if `NetRoom.joinLink()` gives
  `{ code, game }`, join that room straight away.
