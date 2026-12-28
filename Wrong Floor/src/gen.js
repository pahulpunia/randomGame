/* Wrong Floor: making a floor from its FLOORS entry and a seed.
   The plan is a grid of cells with thin walls on their edges: a maze first (so every cell can be reached), then most of
   its walls knocked out, a few halls carved, doorways cut and pillars stood where nothing meets. On top of that: the
   ceiling lamps and how far each one's light reaches (worked out once, against the walls, into a lightmap), the exit and
   its fuse box, the fuses on cardboard boxes (or on Floor −2 valves on the walls and a pressure gauge), water coolers, power banks, notes, and kind-specific things (cars and
   puddles in the car park, pipes and steam vents in the pipeworks).
   Also everything about space: collision boxes bucketed per cell (resolve), an occupancy grid for lines of sight
   (los), and walking distances over the cell graph (bfs). Nothing here touches three.js. */
'use strict';
const PLAYER_R = 0.28, OCC_RES = 0.2, LM_RES = 0.4;
// a valve (Floor −2): its pipe's centre and its wheel's, out from the wall (m), how far its solid box reaches, the wheel's height
const VALVE_PIPE = 0.08, VALVE_WHEEL = 0.27, VALVE_OUT = 0.32, VALVE_Y = 1.12;
const KIND = {
  rooms: { wallT: 0.14, pillar: 0.5, door: 1.05, doorH: 2.1, exitW: 1.0, exitH: 2.1 },
  carpark: { wallT: 0.26, pillar: 0.62, door: 1.4, doorH: 2.2, exitW: 1.5, exitH: 2.15 },
  pipes: { wallT: 0.2, pillar: 0.4, door: 1.0, doorH: 2.0, exitW: 1.2, exitH: 2.05 },
};

function makeFloor(def, seed) {
  const R = rng(((seed >>> 0) * 2654435761 + (def.n + 7) * 40503) >>> 0);
  const K = KIND[def.kind], N = def.size, C = def.cell, H = def.height, W = N * C, T = K.wallT;
  const idx = (x, z) => z * N + x, inside = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
  const E = new Uint8Array(N * N).fill(1), S = new Uint8Array(N * N).fill(1);   // 0 open, 1 wall, 2 doorway
  const blocked = new Uint8Array(N * N);                                       // cells a car stands in
  const hall = new Uint8Array(N * N);

  // ---- the plan ----
  { // a perfect maze: recursive backtracker
    const seen = new Uint8Array(N * N), st = [[R.int(N), R.int(N)]];
    seen[idx(st[0][0], st[0][1])] = 1;
    while (st.length) {
      const [x, z] = st[st.length - 1], opts = [];
      if (x + 1 < N && !seen[idx(x + 1, z)]) opts.push(0);
      if (x > 0 && !seen[idx(x - 1, z)]) opts.push(1);
      if (z + 1 < N && !seen[idx(x, z + 1)]) opts.push(2);
      if (z > 0 && !seen[idx(x, z - 1)]) opts.push(3);
      if (!opts.length) { st.pop(); continue; }
      const d = R.pick(opts);
      let nx = x, nz = z;
      if (d === 0) { E[idx(x, z)] = 0; nx++; } else if (d === 1) { E[idx(x - 1, z)] = 0; nx--; } else if (d === 2) { S[idx(x, z)] = 0; nz++; } else { S[idx(x, z - 1)] = 0; nz--; }
      seen[idx(nx, nz)] = 1; st.push([nx, nz]);
    }
  }
  // knock most walls out (interior edges only; the outer walls stay)
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    if (x < N - 1 && E[idx(x, z)] && !R.chance(def.wallsKept)) E[idx(x, z)] = 0;
    if (z < N - 1 && S[idx(x, z)] && !R.chance(def.wallsKept)) S[idx(x, z)] = 0;
  }
  // halls: rectangles with nothing inside
  for (let h = 0; h < def.halls; h++) {
    const w = 3 + R.int(4), d = 3 + R.int(4), x0 = R.int(N - w), z0 = R.int(N - d);
    for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) {
      hall[idx(x, z)] = 1;
      if (x < x0 + w - 1) E[idx(x, z)] = 0;
      if (z < z0 + d - 1) S[idx(x, z)] = 0;
    }
  }
  // doorways in some of the walls left
  if (def.doorways) for (let i = 0; i < N * N; i++) {
    const x = i % N, z = (i / N) | 0;
    if (x < N - 1 && E[i] === 1 && R.chance(def.doorways)) E[i] = 2;
    if (z < N - 1 && S[i] === 1 && R.chance(def.doorways)) S[i] = 2;
  }
  const wallAt = (x, z, dir) => {   // the edge of cell (x, z) on side dir: 0 +x, 1 -x, 2 +z, 3 -z (outside counts as wall)
    if (dir === 0) return x >= N - 1 ? 1 : E[idx(x, z)];
    if (dir === 1) return x <= 0 ? 1 : E[idx(x - 1, z)];
    if (dir === 2) return z >= N - 1 ? 1 : S[idx(x, z)];
    return z <= 0 ? 1 : S[idx(x, z - 1)];
  };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const passable = (x, z, dir) => { if (wallAt(x, z, dir) === 1) return false; const nx = x + DIRS[dir][0], nz = z + DIRS[dir][1]; return inside(nx, nz) && !blocked[idx(nx, nz)]; };
  const bfsBuf = new Int16Array(N * N), queue = new Int32Array(N * N);
  function bfs(sx, sz, out) {   // walking distance in cells from (sx, sz) to every cell (-1: can't get there)
    const d = out || new Int16Array(N * N); d.fill(-1);
    if (!inside(sx, sz)) return d;
    let h = 0, t = 0; queue[t++] = idx(sx, sz); d[idx(sx, sz)] = 0;
    while (h < t) {
      const i = queue[h++], x = i % N, z = (i / N) | 0;
      for (let k = 0; k < 4; k++) if (passable(x, z, k)) { const j = idx(x + DIRS[k][0], z + DIRS[k][1]); if (d[j] < 0) { d[j] = d[i] + 1; queue[t++] = j; } }
    }
    return d;
  }
  const openCount = (x, z) => { let n = 0; for (let k = 0; k < 4; k++) if (passable(x, z, k)) n++; return n; };

  // ---- the start, the exit and its fuse box ----
  const start = { x: R.int(N), z: R.int(N) };
  let dist = bfs(start.x, start.z);
  // the exit: on the outer wall, as far to walk as can be (and not in a corner, so the fuse box fits beside it)
  let exit = null, best = -1;
  for (let i = 0; i < N; i++) for (const [x, z, side] of [[i, 0, 3], [i, N - 1, 2], [0, i, 1], [N - 1, i, 0]]) {
    if (i < 1 || i > N - 2) continue;
    const d = dist[idx(x, z)] + R() * 2;
    if (d > best) { best = d; exit = { x, z, side }; }
  }
  // fuse box: the next cell along the same outer wall, preferably in the same room
  const along = exit.side < 2 ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
  const sideOpen = ([dx, dz]) => { const dir = dx === 1 ? 0 : dx === -1 ? 1 : dz === 1 ? 2 : 3; return wallAt(exit.x, exit.z, dir) === 0; };
  const fb = along.find(sideOpen) || along[0];
  const fuseBoxCell = { x: exit.x + fb[0], z: exit.z + fb[1], side: exit.side };
  // the exit's corner of the world stays clear: no cars there
  const reserved = new Set([idx(start.x, start.z), idx(exit.x, exit.z), idx(fuseBoxCell.x, fuseBoxCell.z)]);
  for (const [dx, dz] of DIRS) { reserved.add(idx(clamp(exit.x + dx, 0, N - 1), clamp(exit.z + dz, 0, N - 1))); reserved.add(idx(clamp(start.x + dx, 0, N - 1), clamp(start.z + dz, 0, N - 1))); }

  // ---- dark zones: whole areas with no working light, and no light in the air either ----
  const darkZones = [];
  for (let k = 0; k < (def.darkZones || 0); k++) {
    for (let tries = 0; tries < 80; tries++) {
      const r = R.range(def.darkR[0], def.darkR[1]), cx = R.int(N), cz = R.int(N);
      const far = (a, m) => Math.hypot(a.x - cx, a.z - cz) > r + m;
      if (!far(start, 2.5) || !far(exit, 1.5) || !far(fuseBoxCell, 1.5)) continue;
      if (darkZones.some(z => Math.hypot(z.cx - cx, z.cz - cz) < z.rc + r + 1.5)) continue;
      darkZones.push({ cx, cz, rc: r, x: (cx + 0.5) * C, z: (cz + 0.5) * C, r: r * C });
      break;
    }
  }
  const inDark = (x, z) => darkZones.some(d => Math.hypot((x + 0.5) * C - d.x, (z + 0.5) * C - d.z) < d.r * 0.85);

  // ---- car park: cars in some bays (only where every cell can still be reached) ----
  // A car (3.9 m) is longer than a bay (3.2 m): its ends stick out into the cells in front and behind, so those sides
  // must be open (no wall to poke through) and the cells there must hold no car parked the same way (nose to tail they'd
  // overlap). Side by side, or one across the end of another, they fit.
  const cars = [], carAt = new Map();
  if (def.cars) {
    const order = R.shuffle([...Array(N * N).keys()]);
    const total = () => { const d = bfs(start.x, start.z, bfsBuf); let n = 0; for (let i = 0; i < N * N; i++) if (!blocked[i] && d[i] >= 0) n++; return n; };
    const fits = (x, z, ax) => !(ax ? [0, 1] : [2, 3]).some(d => wallAt(x, z, d) === 1) && !(ax ? [[x - 1, z], [x + 1, z]] : [[x, z - 1], [x, z + 1]]).some(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && carAt.get(idx(a, b)) === ax);
    let free = N * N;
    for (const i of order) {
      if (reserved.has(i) || !R.chance(def.cars)) continue;
      const x = i % N, z = (i / N) | 0, pref = R.chance(0.5);
      const alongX = fits(x, z, pref) ? pref : fits(x, z, !pref) ? !pref : null;
      if (alongX === null) continue;
      blocked[i] = 1;
      if (total() !== free - 1) { blocked[i] = 0; continue; }
      free--;
      carAt.set(i, alongX);
      // a little off the middle of the bay: less along its length (that's where it's tight)
      const j = R.range(-0.12, 0.12), k = R.range(-0.05, 0.05);
      cars.push({ x: (x + 0.5) * C + (alongX ? k : j), z: (z + 0.5) * C + (alongX ? j : k), alongX, color: R.int(6), seed: R.int(1e9), cell: i });
    }
    dist = bfs(start.x, start.z);
  }

  // ---- collision boxes ----
  const boxes = [];   // {x0, z0, x1, z1, y0, y1, kind, solid: blocks walking, tall: blocks sight at eye height}
  const addBox = (x0, z0, x1, z1, y0, y1, kind, extra) => { const b = Object.assign({ x0, z0, x1, z1, y0, y1, kind, solid: y0 < 1.5, tall: y0 < 1.2 && y1 > 1.75 }, extra); boxes.push(b); return b; };
  const ht = T / 2;
  const wallSeg = (vertical, line, a, b) => vertical ? addBox(line - ht, a, line + ht, b, 0, H, 'wall') : addBox(a, line - ht, b, line + ht, 0, H, 'wall');
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    for (const vertical of [true, false]) {
      if (vertical ? x >= N - 1 : z >= N - 1) continue;
      const v = vertical ? E[idx(x, z)] : S[idx(x, z)]; if (!v) continue;
      const line = vertical ? (x + 1) * C : (z + 1) * C, a = (vertical ? z : x) * C, b = a + C;
      if (v === 1) wallSeg(vertical, line, a - ht, b + ht);
      else {
        const m = (a + b) / 2, hw = K.door / 2;
        wallSeg(vertical, line, a - ht, m - hw); wallSeg(vertical, line, m + hw, b + ht);
        const hd = vertical ? addBox(line - ht, m - hw, line + ht, m + hw, K.doorH, H, 'header') : addBox(m - hw, line - ht, m + hw, line + ht, K.doorH, H, 'header');
        hd.solid = false;
      }
    }
  }
  addBox(-ht, -ht, ht, W + ht, 0, H, 'wall'); addBox(W - ht, -ht, W + ht, W + ht, 0, H, 'wall');
  addBox(-ht, -ht, W + ht, ht, 0, H, 'wall'); addBox(-ht, W - ht, W + ht, W + ht, 0, H, 'wall');
  // pillars where no wall meets a corner of the grid
  const pillars = [];
  for (let pz = 1; pz < N; pz++) for (let px = 1; px < N; px++) {
    const touching = E[idx(px - 1, pz - 1)] || E[idx(px - 1, pz)] || S[idx(px - 1, pz - 1)] || S[idx(px, pz - 1)];
    if (touching) continue;
    const inHall = hall[idx(px - 1, pz - 1)] && hall[idx(px, pz)] && hall[idx(px - 1, pz)] && hall[idx(px, pz - 1)];
    const p = def.kind === 'carpark' ? 1 : def.kind === 'rooms' ? (inHall ? ((px + pz) % 2 ? 0.7 : 0) : def.pillars) : def.pillars;
    if (!R.chance(p)) continue;
    const s = K.pillar / 2, x = px * C, z = pz * C;
    addBox(x - s, z - s, x + s, z + s, 0, H, 'pillar'); pillars.push({ x, z });
  }
  for (const c of cars) { const hw = 0.9, hl = 1.95; c.box = c.alongX ? addBox(c.x - hl, c.z - hw, c.x + hl, c.z + hw, 0, 1.45, 'car') : addBox(c.x - hw, c.z - hl, c.x + hw, c.z + hl, 0, 1.45, 'car'); }

  // a rotated w x d footprint as an axis-aligned collision box
  const footprint = (x, z, w, d, rot, h, kind = 'prop') => { const c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)), hw = (w * c + d * sn) / 2, hd = (w * sn + d * c) / 2; return addBox(x - hw, z - hd, x + hw, z + hd, 0, h, kind); };
  const FACE_ROT = [Math.PI / 2, -Math.PI / 2, 0, Math.PI];   // turns a model's front (+z) to face +x, -x, +z, -z
  const msz = n => { const m = MODEL_SIZES[n]; return { w: m.hi[0] - m.lo[0], h: m.hi[1] - m.lo[1], d: m.hi[2] - m.lo[2] }; };

  // ---- things to find ----
  // a spot inside cell (x, z): against one of its walls if it has any (with `gap` metres to spare), else its middle
  const spot = (x, z, gap) => {
    const cx = (x + 0.5) * C, cz = (z + 0.5) * C, walls = [0, 1, 2, 3].filter(d => wallAt(x, z, d) === 1);
    if (!walls.length) return { x: cx + R.range(-0.4, 0.4), z: cz + R.range(-0.4, 0.4), face: R.int(4) };
    const d = R.pick(walls), off = C / 2 - ht - gap, slide = R.range(-C * 0.22, C * 0.22);
    // face: the way the thing faces (away from the wall it stands against)
    return d === 0 ? { x: cx + off, z: cz + slide, face: 1 } : d === 1 ? { x: cx - off, z: cz + slide, face: 0 } : d === 2 ? { x: cx + slide, z: cz + off, face: 3 } : { x: cx + slide, z: cz - off, face: 2 };
  };
  const used = new Set(reserved);
  const maxD = Math.max(...dist);
  const take = (count, score, minSep) => {   // the best-scoring free cells, at least minSep cells apart
    const cand = [];
    for (let i = 0; i < N * N; i++) if (!used.has(i) && !blocked[i] && dist[i] >= 0) cand.push([score(i % N, (i / N) | 0, dist[i]) + R() * 3, i]);
    cand.sort((a, b) => b[0] - a[0]);
    const got = [];
    for (const [, i] of cand) {
      if (got.length >= count) break;
      const x = i % N, z = (i / N) | 0;
      if (got.some(j => Math.abs(j % N - x) + Math.abs(((j / N) | 0) - z) < minSep)) continue;
      got.push(i); used.add(i);
    }
    return got.map(i => ({ x: i % N, z: (i / N) | 0 }));
  };
  const exitDist = bfs(exit.x, exit.z);
  const items = [];
  // fuses, each on a cardboard box; far from the start, apart from each other, not all next to the exit
  const fuseScore = (x, z, d) => d / maxD * 10 + (openCount(x, z) === 1 ? 4 : 0) + Math.min(exitDist[idx(x, z)], 6);
  const fuseCells = def.fuses && darkZones.length ? take(1, (x, z, d) => (inDark(x, z) ? 30 : 0) + fuseScore(x, z, d), 1) : [];
  fuseCells.push(...take(def.fuses - fuseCells.length, (x, z, d) => fuseScore(x, z, d) - (inDark(x, z) ? 3 : 0), Math.max(3, Math.floor(N / 3.4))));
  // or valves (Floor −2), the same way but on walls: a wheel on a pipe that runs floor to ceiling, facing into the room
  const walled = (x, z) => [0, 1, 2, 3].some(k => wallAt(x, z, k) === 1);
  if (def.valves) {
    const valveScore = (x, z, d) => fuseScore(x, z, d) + (walled(x, z) ? 0 : -60);
    const cells = darkZones.length ? take(1, (x, z, d) => (inDark(x, z) ? 30 : 0) + valveScore(x, z, d), 1) : [];
    cells.push(...take(def.valves - cells.length, (x, z, d) => valveScore(x, z, d) - (inDark(x, z) ? 3 : 0), Math.max(3, Math.floor(N / 3.4))));
    for (const c of cells) { const s = spot(c.x, c.z, 0); items.push({ type: 'valve', x: s.x, z: s.z, face: s.face, turn: 0, open: false }); }
  }
  const decoyCells = take(def.boxes, (x, z, d) => d / maxD * 4 + (openCount(x, z) <= 2 ? 2 : 0), 3);
  for (const c of fuseCells) { const s = spot(c.x, c.z, 0.3); items.push({ type: 'box', x: s.x, z: s.z, face: s.face, size: 0.5, fuse: true }); }
  for (const c of decoyCells) { const s = spot(c.x, c.z, 0.3); items.push({ type: 'box', x: s.x, z: s.z, face: s.face, size: R.range(0.4, 0.55), stack: R.chance(0.35) }); }
  // water coolers stand against walls
  for (const c of take(def.coolers, (x, z, d) => ([0, 1, 2, 3].some(k => wallAt(x, z, k) === 1) ? 5 : -20) + d / maxD * 3, Math.floor(N / 3))) { const s = spot(c.x, c.z, 0.24); if (s.face !== undefined) items.push({ type: 'cooler', x: s.x, z: s.z, face: s.face, cups: 2 }); }
  // power banks: on some of the empty boxes, else on the floor
  const empties = items.filter(i => i.type === 'box' && !i.fuse);
  for (let b = 0; b < def.banks; b++) {
    const host = empties[b];
    if (host) { host.bank = true; continue; }
    const [c] = take(1, (x, z, d) => d / maxD * 5, 2); if (c) { const s = spot(c.x, c.z, 0.2); items.push({ type: 'bank', x: s.x, z: s.z, y: 0.03 }); }
  }
  // cardboard boxes: the model's proportions (0.38 x 0.34 x 0.52 m), scaled by size, turned to their wall
  const BOX = MODEL_SIZES.cardboard_box_01, BW = BOX.hi[0] - BOX.lo[0], BH = BOX.hi[1] - BOX.lo[1], BD = BOX.hi[2] - BOX.lo[2];
  for (const i of items) if (i.type === 'box') {
    i.bs = i.size / 0.4; i.rot = FACE_ROT[i.face] + R.range(-0.25, 0.25); i.top = BH * i.bs * (i.stack ? 1.8 : 1);
    if (i.fuse) items.push({ type: 'fuse', x: i.x, z: i.z, y: i.top + 0.02, box: i }); else if (i.bank) items.push({ type: 'bank', x: i.x, z: i.z, y: i.top + 0.02, box: i });
  }
  // notes: the first close to where you start, the others further on
  def.notes.forEach((id, k) => {
    const [c] = k === 0 ? take(1, (x, z, d) => -Math.abs(d - 3) * 3, 1) : take(1, (x, z, d) => d / maxD * 6 - Math.abs(d / maxD - (k === 1 ? 0.5 : 0.85)) * 10, 2);
    if (!c) return;
    const s = spot(c.x, c.z, 0.35);
    items.push({ type: 'note', id, x: s.x, z: s.z, y: 0.005, rot: R.range(-0.6, 0.6) });
  });
  // the exit door and the fuse box, on the outer wall
  const wallPoint = (cell, side, inset) => {   // middle of that cell's outer wall face, `inset` metres into the room
    const cx = (cell.x + 0.5) * C, cz = (cell.z + 0.5) * C;
    return side === 0 ? { x: W - ht - inset, z: cz } : side === 1 ? { x: ht + inset, z: cz } : side === 2 ? { x: cx, z: W - ht - inset } : { x: cx, z: ht + inset };
  };
  const exitAt = wallPoint(exit, exit.side, 0), fbAt = wallPoint(fuseBoxCell, exit.side, 0);
  const facing = [1, 0, 3, 2][exit.side];   // the way the door and box face (into the room)
  items.push({ type: 'exit', x: exitAt.x, z: exitAt.z, face: facing, w: K.exitW, h: K.exitH });
  // the fuse box, or on a valve floor the pressure gauge that tells you how many are open
  items.push(def.valves ? { type: 'gauge', x: fbAt.x, z: fbAt.z, face: facing, need: def.valves } : { type: 'fusebox', x: fbAt.x, z: fbAt.z, face: facing, slots: def.fuses, filled: 0 });
  // solid props: boxes, coolers, valves (the fuse box hangs on the wall and needs no box)
  for (const it of items) {
    if (it.type === 'box') footprint(it.x, it.z, BW * it.bs, BD * it.bs, it.rot, it.top);
    if (it.type === 'cooler') addBox(it.x - 0.19, it.z - 0.19, it.x + 0.19, it.z + 0.19, 0, 1.25, 'prop');
    if (it.type === 'valve') { const f = [[1, 0], [-1, 0], [0, 1], [0, -1]][it.face], ex = f[0] * VALVE_OUT, ez = f[1] * VALVE_OUT, wx = f[1] ? 0.2 : 0, wz = f[0] ? 0.2 : 0; addBox(Math.min(it.x, it.x + ex) - wx, Math.min(it.z, it.z + ez) - wz, Math.max(it.x, it.x + ex) + wx, Math.max(it.z, it.z + ez) + wz, 0, 1.4, 'prop'); }
  }
  // interaction points: where you have to be looking (stand in front of wall things)
  const FACE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const it of items) {
    it.ix = it.x; it.iz = it.z; it.iy = it.y !== undefined ? it.y : 0.6;
    if (it.type === 'cooler') it.iy = 1.0;
    if (it.type === 'exit' || it.type === 'fusebox' || it.type === 'gauge') { it.ix = it.x + FACE[it.face][0] * 0.12; it.iz = it.z + FACE[it.face][1] * 0.12; it.iy = it.type === 'exit' ? 1.2 : 1.35; }
    if (it.type === 'valve') { it.ix = it.x + FACE[it.face][0] * VALVE_WHEEL; it.iz = it.z + FACE[it.face][1] * VALVE_WHEEL; it.iy = VALVE_Y; }
  }

  // ---- decor: real models (gfx.js draws them; sizes in model-sizes.js). Things on walls face into the room. ----
  const decor = [], cams = [];
  const freeCells = (count, score, sep) => take(count, score, sep);
  const onFloor = (name, c, opts = {}) => { const sp = opts.wall ? spot(c.x, c.z, opts.gap || 0.3) : { x: (c.x + 0.5) * C + R.range(-0.5, 0.5), z: (c.z + 0.5) * C + R.range(-0.5, 0.5), face: R.int(4) }; const rot = opts.wall ? FACE_ROT[sp.face] + (opts.turn || 0) + R.range(-0.15, 0.15) : R() * TAU; const it = Object.assign({ name, x: sp.x, z: sp.z, rot, s: opts.s || 1 }, opts.extra); decor.push(it); if (opts.solid !== false) { const z0 = msz(name); footprint(sp.x, sp.z, z0.w * it.s, z0.d * it.s, rot, z0.h * it.s); } return it; };
  const onWall = (name, c, y, opts = {}) => { const walls = [0, 1, 2, 3].filter(d => wallAt(c.x, c.z, d) === 1); if (!walls.length) return null; const sp = spot(c.x, c.z, 0.005); const it = { name, x: sp.x, z: sp.z, y, rot: FACE_ROT[sp.face], anchor: 'wall', s: opts.s || 1 }; (opts.list || decor).push(it); return it; };
  const wallScore = (x, z) => ([0, 1, 2, 3].some(k => wallAt(x, z, k) === 1) ? 4 : -50);
  if (def.kind === 'rooms') {
    for (const c of freeCells(4, (x, z) => (hall[idx(x, z)] ? 2 : 0) + R() * 3, 3)) onFloor('WetFloorSign_01', c, { s: 1.15 });
    for (const c of freeCells(5, () => R() * 3, 3)) onFloor('plastic_monobloc_chair_01', c);
    for (const c of freeCells(2, wallScore, 4)) onFloor('plastic_broom', c, { wall: true, gap: 0.16, solid: false, extra: { roll: 0.28 } });
    for (const c of freeCells(4, wallScore, 4)) onWall('fire_alarm', c, 1.35, { s: 1.4 });
    for (const c of freeCells(2, wallScore, 5)) onWall('wall_clock', c, 2.0);
  } else if (def.kind === 'carpark') {
    for (const car of cars) car.covered = R.chance(0.35);
    for (const c of freeCells(5, wallScore, 3)) onFloor('concrete_road_barrier', c, { wall: true, gap: 0.45, turn: Math.PI / 2 });
    // old tyres lying flat, alone or in a pile of two or three (tipped onto its side a tyre's middle is half its
    // height along its own z from where it's placed, so the pile is placed that far back)
    for (const c of freeCells(4, () => R() * 3, 3)) {
      const tz = msz('old_tyre'), n = R.pick([1, 1, 2, 3]), rot = R() * TAU;
      const cx = (c.x + 0.5) * C + R.range(-0.5, 0.5), cz = (c.z + 0.5) * C + R.range(-0.5, 0.5), x = cx - Math.sin(rot) * tz.h / 2, z = cz - Math.cos(rot) * tz.h / 2;
      for (let k = 0; k < n; k++) decor.push({ name: 'old_tyre', x: x + R.range(-0.03, 0.03), z: z + R.range(-0.03, 0.03), y: tz.d / 2 + k * tz.d * 0.96, rot, tilt: Math.PI / 2, s: 1 });
      if (n > 1) addBox(cx - tz.w / 2, cz - tz.w / 2, cx + tz.w / 2, cz + tz.w / 2, 0, n * tz.d, 'prop');
    }
    for (const c of freeCells(3, wallScore, 4)) onWall('utility_box_01', c, 0);
    for (const c of freeCells(4, wallScore, 3)) onFloor(R.chance(0.5) ? 'metal_jerrycan' : 'propane_tank', c, { wall: true, gap: 0.25 });
  } else if (def.kind === 'pipes') {
    for (const c of freeCells(5, wallScore, 3)) {
      const first = onFloor(R.chance(0.5) ? 'Barrel_01' : 'Barrel_02', c, { wall: true, gap: 0.34 });
      if (R.chance(0.7)) { const a = first.rot + Math.PI / 2, d = 0.58, it = { name: R.chance(0.5) ? 'Barrel_01' : 'Barrel_02', x: first.x + Math.cos(a) * d, z: first.z - Math.sin(a) * d, rot: R() * TAU, s: 1 }; if (!boxes.some(b => b.solid && it.x > b.x0 - 0.3 && it.x < b.x1 + 0.3 && it.z > b.z0 - 0.3 && it.z < b.z1 + 0.3) && it.x > 0.4 && it.z > 0.4 && it.x < W - 0.4 && it.z < W - 0.4) { decor.push(it); footprint(it.x, it.z, 0.56, 0.56, 0, 0.88); } }
    }
    for (const c of freeCells(4, wallScore, 3)) { const cr = onFloor('wooden_crate_01', c, { wall: true, gap: 0.25 }); if (R.chance(0.5)) decor.push({ name: 'metal_toolbox', x: cr.x, z: cr.z, y: msz('wooden_crate_01').h, rot: cr.rot + R.range(-0.4, 0.4), s: 1 }); }
    for (const c of freeCells(2, wallScore, 5)) onFloor('wooden_ladder', c, { wall: true, gap: 0.52, turn: Math.PI / 2 });   // a stepladder, rungs to the room
  }
  // writing on the walls: someone was here before you (its own random numbers, so the rest of the floor doesn't change)
  const WRITING = {
    rooms: ['DONT RUN', 'IT HEARS\nTHE CARPET', 'WHEN THE LIGHTS GO\nTURN BACK', 'COUNT THE DOORS', 'NOT THIS WAY', 'IIII IIII IIII II', 'WHO KEEPS\nTHE LIGHTS ON', 'KEEP YOUR\nLIGHT OFF', 'IT WAS HERE', 'HELP'],
    carpark: ['UNDER THE CARS', 'IT SEES\nYOUR LIGHT', 'WALK ROUND\nTHE WATER', 'NO WAY UP', 'CROUCH', 'DONT TOUCH\nTHE CARS', 'IIII IIII I'],
    pipes: ['THERE ARE TWO', 'MOVE WHEN\nIT STEAMS', 'UP?', 'DONT STOP\nMOVING', 'THE LIFT\nGOES UP', 'IIII IIII IIII IIII', 'IT LEARNS'],
  };
  const writing = [], RW = rng((seed | 0) * 7 + 13), pool = (WRITING[def.kind] || []).slice();
  for (let tries = 0; tries < 300 && writing.length < 6 && pool.length; tries++) {
    const x = RW.int(N), z = RW.int(N), i = idx(x, z);
    if (blocked[i] || dist[i] < 0 || i === idx(start.x, start.z)) continue;
    const walls = [0, 1, 2, 3].filter(d => wallAt(x, z, d) === 1); if (!walls.length) continue;
    if (writing.some(w => Math.abs(w.cx - x) + Math.abs(w.cz - z) < 4)) continue;
    const d = walls[RW.int(walls.length)], off = (RW() - 0.5) * C * 0.4, inset = T / 2 + 0.012;
    const p = d === 0 ? [(x + 1) * C - inset, (z + 0.5) * C + off] : d === 1 ? [x * C + inset, (z + 0.5) * C + off] : d === 2 ? [(x + 0.5) * C + off, (z + 1) * C - inset] : [(x + 0.5) * C + off, z * C + inset];
    writing.push({ cx: x, cz: z, x: p[0], z: p[1], y: 1.2 + RW() * 0.5, rot: FACE_ROT[[1, 0, 3, 2][d]], tilt: (RW() - 0.5) * 0.16, size: 0.9 + RW() * 0.35, text: pool.splice(RW.int(pool.length), 1)[0] });
  }

  // security cameras up near the ceiling (they turn to watch you)
  for (const c of freeCells(def.kind === 'pipes' ? 2 : 4, wallScore, 5)) onWall('security_camera_01', c, H - 0.42, { list: cams });

  // ---- lamps ----
  const lamps = [], cellLamp = new Int16Array(N * N).fill(-1);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = idx(x, z), must = i === idx(start.x, start.z) || i === idx(exit.x, exit.z) || i === idx(fuseBoxCell.x, fuseBoxCell.z);
    if (!must && !(hall[i] && def.kind === 'rooms') && !R.chance(def.lit)) continue;
    const zone = !must && inDark(x, z);
    if (zone && R.chance(0.35)) continue;   // some fittings are missing altogether
    const st = must ? 'ok' : zone ? 'dead' : R.chance(def.dead) ? 'dead' : R.chance(def.flicker) ? 'flicker' : 'ok';
    const lx = (x + 0.5) * C + (def.kind === 'pipes' ? R.range(-0.3, 0.3) : 0), lz = (z + 0.5) * C;
    cellLamp[i] = lamps.length;
    lamps.push({ x: lx, z: lz, cell: i, base: def.power * R.range(0.85, 1.12), state: st, cur: 0, target: 0, t: R() * 10, alongX: def.kind !== 'carpark', dead: st === 'dead', zone });
  }

  const puddleSeed = R.int(1e6);
  const core = levelCore({ def, W, C, N, boxes, lamps, darkZones, puddleSeed });
  const { cellOf } = core;

  // ---- pipeworks: pipes along the walls, steam vents in some corridors ----
  const pipes = [], vents = [];
  if (def.kind === 'pipes') {
    // straight runs of wall (one pipe follows a whole run, at one height)
    const runs = [];
    for (let x = 0; x < N - 1; x++) { let a = -1; for (let z = 0; z <= N; z++) { const w = z < N && E[idx(x, z)] === 1; if (w && a < 0) a = z; if (!w && a >= 0) { runs.push({ vertical: true, line: (x + 1) * C, a: a * C, b: z * C, sides: [-1, 1] }); a = -1; } } }
    for (let z = 0; z < N - 1; z++) { let a = -1; for (let x = 0; x <= N; x++) { const w = x < N && S[idx(x, z)] === 1; if (w && a < 0) a = x; if (!w && a >= 0) { runs.push({ vertical: false, line: (z + 1) * C, a: a * C, b: x * C, sides: [-1, 1] }); a = -1; } } }
    runs.push({ vertical: true, line: 0, a: 0, b: W, sides: [1] }, { vertical: true, line: W, a: 0, b: W, sides: [-1] }, { vertical: false, line: 0, a: 0, b: W, sides: [1] }, { vertical: false, line: W, a: 0, b: W, sides: [-1] });
    // none across the lift and the gauge beside it: that stretch of the outer wall stays bare
    const along = exit.side < 2 ? 'z' : 'x', bare0 = Math.min(exit[along], fuseBoxCell[along]) * C - 0.3, bare1 = (Math.max(exit[along], fuseBoxCell[along]) + 1) * C + 0.3;
    const outer = runs.find(rn => rn.vertical === exit.side < 2 && rn.line === (exit.side === 0 || exit.side === 2 ? W : 0));
    runs.splice(runs.indexOf(outer), 1, Object.assign({}, outer, { b: bare0 }), Object.assign({}, outer, { a: bare1 }));
    for (const rn of runs) for (const side of rn.sides) {
      const len = rn.b - rn.a;
      if (len < 0.5 || !R.chance(len > C * 2 ? 0.75 : 0.4)) continue;
      const r = R.range(0.05, 0.1), y = R.range(1.78, 2.2), off = (T / 2 + r + 0.03) * side, m = (rn.a + rn.b) / 2;
      const p = rn.vertical ? { x: rn.line + off, z: m } : { x: m, z: rn.line + off };
      pipes.push({ x: p.x, z: p.z, y, r, len: len - 0.06, alongX: !rn.vertical, col: R.int(3) });
      if (R.chance(0.3)) pipes.push({ x: p.x, z: p.z, y: y - R.range(0.32, 0.5), r: r * 0.7, len: len - 0.06, alongX: !rn.vertical, col: R.int(3) });
    }
    for (const c of take(def.steam, (x, z, d) => (openCount(x, z) === 2 ? 4 : 0) + d / maxD * 2, 3)) vents.push({ x: (c.x + 0.5) * C, z: (c.z + 0.5) * C, t: R.range(0, 8), period: R.range(9, 15), on: 0 });
  }

  // ---- where the Tenants start: far from you, and apart ----
  const tenantCells = [];
  for (let k = 0; k < def.tenants; k++) {
    let bestC = null, bs = -1;
    for (let i = 0; i < N * N; i++) {
      if (blocked[i] || dist[i] < 0) continue;
      const x = i % N, z = (i / N) | 0, sep = tenantCells.reduce((m, c) => Math.min(m, Math.abs(c.x - x) + Math.abs(c.z - z)), 99);
      const sc = dist[i] / maxD * 10 + Math.min(sep, 8) + Math.min(exitDist[i], 8) + R() * 4 + (inDark(x, z) ? 6 : 0);
      if (dist[i] > maxD * 0.6 && exitDist[i] >= 5 && sc > bs) { bs = sc; bestC = { x, z }; }
    }
    tenantCells.push(bestC || { x: N - 1 - start.x, z: N - 1 - start.z });
  }

  // the cell you are in, or (if a car stands in it) the nearest free cell next to it
  const openCellOf = (x, z) => {
    const c = cellOf(x, z); if (!blocked[idx(c.x, c.z)]) return c;
    let best = c, bd = 1e9;
    for (const [dx, dz] of DIRS) { const nx = c.x + dx, nz = c.z + dz; if (!inside(nx, nz) || blocked[idx(nx, nz)]) continue; const d = Math.hypot((nx + 0.5) * C - x, (nz + 0.5) * C - z); if (d < bd) { bd = d; best = { x: nx, z: nz }; } }
    return best;
  };

  // which way to face at the start: down the longest open run
  let face = 0, run = -1;
  for (let k = 0; k < 4; k++) { let n = 0, x = start.x, z = start.z; while (n < N && passable(x, z, k)) { x += DIRS[k][0]; z += DIRS[k][1]; n++; } if (n > run) { run = n; face = k; } }
  const yaw = [-Math.PI / 2, Math.PI / 2, Math.PI, 0][face];   // three.js camera yaw that looks along +x, -x, +z, -z

  return Object.assign(core, {
    def, seed, N, C, H, W, T, K, E, S, blocked, hall, idx, inside, wallAt, passable, bfs, DIRS,
    start: { x: (start.x + 0.5) * C, z: (start.z + 0.5) * C, yaw, cell: start }, exit, fuseBoxCell, dist,
    boxes, pillars, cars, items, lamps, cellLamp, pipes, vents, tenantCells, decor, cams, darkZones, writing, openCellOf,
    fusesNeeded: def.fuses, fusesHeld: 0, fusesIn: 0, valvesNeeded: def.valves || 0, valvesOpen: 0, powered: false,
  });
}

// What every level needs, whether made by makeFloor or built by hand (sets.js): sight (occupancy grids and line of
// sight), the lightmap (each lamp's light on the floor plan, blocked by walls; a lamp can have its own reach and
// falloff), the dark patches' ambient, puddles, and collision.
function levelCore({ def, W, C, N, boxes, lamps, darkZones = [], puddleSeed = 0 }) {
  const idx = (x, z) => z * N + x;
  // ---- sight: occupancy grids (tall things, and everything solid for someone crouching) ----
  const OW = Math.ceil(W / OCC_RES) + 1;
  const occ = new Uint8Array(OW * OW), occLow = new Uint8Array(OW * OW);
  for (const b of boxes) {
    if (!b.solid) continue;
    const g = b.tall ? occ : occLow;
    const x0 = clamp(Math.floor(b.x0 / OCC_RES), 0, OW - 1), x1 = clamp(Math.floor(b.x1 / OCC_RES), 0, OW - 1), z0 = clamp(Math.floor(b.z0 / OCC_RES), 0, OW - 1), z1 = clamp(Math.floor(b.z1 / OCC_RES), 0, OW - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) g[z * OW + x] = 1;
  }
  for (let i = 0; i < occ.length; i++) if (occ[i]) occLow[i] = 1;
  // DDA through the grid from a to b: true if nothing is in the way
  function los(ax, az, bx, bz, low) {
    const g = low ? occLow : occ;
    let x = Math.floor(ax / OCC_RES), z = Math.floor(az / OCC_RES);
    const ex = Math.floor(bx / OCC_RES), ez = Math.floor(bz / OCC_RES), dx = bx - ax, dz = bz - az;
    if (x < 0 || z < 0 || x >= OW || z >= OW || ex < 0 || ez < 0 || ex >= OW || ez >= OW) return false;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? OCC_RES / Math.abs(dx) : Infinity, tdz = dz !== 0 ? OCC_RES / Math.abs(dz) : Infinity;
    let tmx = dx !== 0 ? (sx > 0 ? (x + 1) * OCC_RES - ax : ax - x * OCC_RES) / Math.abs(dx) : Infinity;
    let tmz = dz !== 0 ? (sz > 0 ? (z + 1) * OCC_RES - az : az - z * OCC_RES) / Math.abs(dz) : Infinity;
    for (let n = Math.abs(ex - x) + Math.abs(ez - z); n > 0; n--) {
      if (tmx < tmz) { x += sx; tmx += tdx; } else { z += sz; tmz += tdz; }
      if (g[z * OW + x]) return false;
    }
    return true;
  }

  // ---- the lightmap: each lamp's reach on the floor plan, blocked by walls ----
  const LW = Math.ceil(W / LM_RES), light = new Float32Array(LW * LW);
  const f0 = def.falloff || (def.kind === 'pipes' ? 1.2 : 1.9);
  for (const L of lamps) {
    const tx0 = Math.floor(L.x / LM_RES), tz0 = Math.floor(L.z / LM_RES), ids = [], ws = [], reach = L.reach || def.reach, rT = Math.ceil(reach / LM_RES), fall = L.falloff || f0;
    for (let tz = Math.max(0, tz0 - rT); tz <= Math.min(LW - 1, tz0 + rT); tz++) for (let tx = Math.max(0, tx0 - rT); tx <= Math.min(LW - 1, tx0 + rT); tx++) {
      const px = (tx + 0.5) * LM_RES, pz = (tz + 0.5) * LM_RES, d = Math.hypot(px - L.x, pz - L.z);
      if (d > reach) continue;
      if (occ[Math.floor(pz / OCC_RES) * OW + Math.floor(px / OCC_RES)]) continue;
      if (!los(L.x, L.z, px, pz)) continue;
      const w = 1 / (1 + (d / fall) * (d / fall)) * (1 - smooth(reach * 0.45, reach, d));
      if (w < 0.004) continue;
      ids.push(tz * LW + tx); ws.push(w);
    }
    L.ids = Int32Array.from(ids); L.ws = Float32Array.from(ws);
  }
  const setLamp = (L, v) => { const dv = v - L.cur; if (Math.abs(dv) < 1e-4) return false; for (let k = 0; k < L.ids.length; k++) light[L.ids[k]] += dv * L.ws[k]; L.cur = v; return true; };
  for (const L of lamps) setLamp(L, L.state === 'dead' ? 0 : L.base);
  const lightAt = (x, z) => { const tx = clamp(Math.floor(x / LM_RES), 0, LW - 1), tz = clamp(Math.floor(z / LM_RES), 0, LW - 1); return light[tz * LW + tx]; };
  const amb = new Float32Array(LW * LW).fill(1);
  for (const d of darkZones) for (let tz = 0; tz < LW; tz++) for (let tx = 0; tx < LW; tx++) {
    const q = Math.hypot((tx + 0.5) * LM_RES - d.x, (tz + 0.5) * LM_RES - d.z);
    if (q < d.r * 1.05) amb[tz * LW + tx] = Math.min(amb[tz * LW + tx], smooth(d.r * 0.6, d.r * 1.05, q));
  }
  const ambAt = (x, z) => { const tx = clamp(Math.floor(x / LM_RES), 0, LW - 1), tz = clamp(Math.floor(z / LM_RES), 0, LW - 1); return amb[tz * LW + tx]; };
  const rawLightAt = lightAt;
  // the light the game uses (how well it sees you, how loud the hum is): a dark zone swallows lamp light too
  const lightHere = (x, z) => rawLightAt(x, z) * (0.1 + 0.9 * ambAt(x, z));

  // ---- car park puddles (walk through one and it splashes) ----
  const puddleAt = def.puddles ? (x, z) => smooth(0.6, 0.68, fbm(x * 0.33, z * 0.33, puddleSeed, 3)) : () => 0;

  // ---- collision: boxes bucketed into every cell they come near ----
  const cellBoxes = Array.from({ length: N * N }, () => []);
  boxes.forEach((b, i) => {
    if (!b.solid) return;
    const m = 0.45, x0 = clamp(Math.floor((b.x0 - m) / C), 0, N - 1), x1 = clamp(Math.floor((b.x1 + m) / C), 0, N - 1), z0 = clamp(Math.floor((b.z0 - m) / C), 0, N - 1), z1 = clamp(Math.floor((b.z1 + m) / C), 0, N - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) cellBoxes[idx(x, z)].push(b);
  });
  // push a circle (p.x, p.z, radius r) out of every box it overlaps
  function resolve(p, r) {
    for (let it = 0; it < 3; it++) {
      let hit = false;
      const cx = clamp(Math.floor(p.x / C), 0, N - 1), cz = clamp(Math.floor(p.z / C), 0, N - 1);
      for (const b of cellBoxes[idx(cx, cz)]) {
        const qx = clamp(p.x, b.x0, b.x1), qz = clamp(p.z, b.z0, b.z1), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else {
          const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bb = b.z1 - p.z, m = Math.min(l, rr, t, bb);
          if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
        }
      }
      p.x = clamp(p.x, r, W - r); p.z = clamp(p.z, r, W - r);
      if (!hit) break;
    }
    return p;
  }
  const solidAt = (x, z, r = 0) => { const cx = clamp(Math.floor(x / C), 0, N - 1), cz = clamp(Math.floor(z / C), 0, N - 1); return cellBoxes[idx(cx, cz)].some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r); };
  const cellOf = (x, z) => ({ x: clamp(Math.floor(x / C), 0, N - 1), z: clamp(Math.floor(z / C), 0, N - 1) });
  return { occ, occLow, OW, los, light, LW, setLamp, lightAt: lightHere, rawLightAt, puddleAt, amb, ambAt, resolve, solidAt, cellOf, cellBoxes };
}
