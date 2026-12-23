'use strict';
/* LIGHT TRAILS: both riders leave a glowing wall behind them. Turn to stay alive; the first to crash loses
   the round. Best of three. Touch: the left / right half of your side turns you. Keys: steer with your arrows. */
const TR = { cell: 12, gw: 45, gh: 80 };
defineGame({
  id: 'trails', name: 'Light Trails', color: '#00e5ff', bg: '#070b1d', first: 2,
  how: 'Steer your light bike. Don\'t hit a wall or a trail, and try to cut the other one off!',
  hint: { touch: 'Tap the left or right of your side to turn', keys: (i) => 'Steer with ' + KEYS[i].dirs },
  input: { touch: TOUCH.two(['⟲', '⟳']) },
  start(M) { M.s = {}; this.round(M); },
  round(M) {
    const s = M.s;
    s.grid = new Int8Array(TR.gw * TR.gh);
    s.p = [{ x: 14, y: 66, dx: 0, dy: -1 }, { x: TR.gw - 1 - 14, y: TR.gh - 1 - 66, dx: 0, dy: 1 }].map((p, i) => Object.assign(p, { q: [], path: [[p.x, p.y]], dead: false, i }));
    s.p.forEach((p, i) => { s.grid[p.y * TR.gw + p.x] = i + 1; });
    s.acc = 0; s.step = 1 / 14; s.t = 0; s.boom = [0, 0];
  },
  turn(p, dx, dy) {
    const last = p.q.length ? p.q[p.q.length - 1] : [p.dx, p.dy];
    if ((dx === -last[0] && dy === -last[1]) || (dx === last[0] && dy === last[1])) return;
    if (p.q.length < 2) p.q.push([dx, dy]);
  },
  update(M, dt) {
    const s = M.s;
    s.boom = s.boom.map(b => Math.max(0, b - dt));
    if (!M.live) return;
    s.t += dt;
    for (let i = 0; i < 2; i++) {
      const p = s.p[i], I = M.in[i];
      const last = p.q.length ? p.q[p.q.length - 1] : [p.dx, p.dy];
      if (I.tl) this.turn(p, last[1], -last[0]);          // turn left, as the rider sees it
      if (I.tr) this.turn(p, -last[1], last[0]);
      if (I.x || I.y) {                                    // keys / stick: steer in a screen direction
        const ax = Math.abs(I.x) > Math.abs(I.y);
        if (Math.max(Math.abs(I.x), Math.abs(I.y)) > 0.5) this.turn(p, ax ? Math.sign(I.x) : 0, ax ? 0 : Math.sign(I.y));
      }
    }
    s.step = Math.max(1 / 22, 1 / 14 - s.t * 0.0015);
    s.acc += dt;
    while (s.acc >= s.step && M.live) { s.acc -= s.step; this.tick(M); }
  },
  tick(M) {
    const s = M.s, W = TR.gw, H = TR.gh;
    const next = s.p.map(p => {
      if (p.q.length) { const [dx, dy] = p.q.shift(); p.dx = dx; p.dy = dy; }
      return { x: p.x + p.dx, y: p.y + p.dy };
    });
    const crash = next.map(n => n.x < 0 || n.y < 0 || n.x >= W || n.y >= H || s.grid[n.y * W + n.x] !== 0);
    if (next[0].x === next[1].x && next[0].y === next[1].y) crash[0] = crash[1] = true;
    for (let i = 0; i < 2; i++) {
      const p = s.p[i];
      if (crash[i]) continue;
      p.x = next[i].x; p.y = next[i].y; s.grid[p.y * W + p.x] = i + 1;
      const pl = p.path[p.path.length - 1], pl2 = p.path[p.path.length - 2];
      if (pl2 && (pl2[0] === pl[0]) === (pl[0] === p.x) && (pl2[1] === pl[1]) === (pl[1] === p.y)) { pl[0] = p.x; pl[1] = p.y; } else p.path.push([p.x, p.y]);
    }
    if (crash[0] || crash[1]) {
      for (let i = 0; i < 2; i++) if (crash[i]) {
        const p = s.p[i]; p.dead = true; s.boom[i] = 1;
        g.fx.emit('sparks', (p.x + 0.5) * TR.cell, (p.y + 0.5) * TR.cell, { count: 30, colors: [P[i].color, '#ffffff', '#00e5ff'], speed: [150, 420] });
      }
      g.shake(0.4); sound.play('explode');
      if (crash[0] && crash[1]) M.roundOver(-1, { drawText: 'DOUBLE CRASH!' });
      else M.roundOver(crash[0] ? 1 : 0, { text: P[crash[0] ? 1 : 0].name + ' SURVIVES!' });
    }
  },
  // how many cells can a rider reach from (x, y)? (flood fill, capped)
  room(grid, x, y, cap, block) {
    const W = TR.gw, H = TR.gh;
    if (x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] || (block && block.has(y * W + x))) return -1;
    const seen = new Uint8Array(W * H), st = [y * W + x];
    seen[y * W + x] = 1;
    let n = 0;
    while (st.length && n < cap) {
      const c = st.pop(), cx = c % W, cy = (c / W) | 0; n++;
      const nb = [cx > 0 ? c - 1 : -1, cx < W - 1 ? c + 1 : -1, cy > 0 ? c - W : -1, cy < H - 1 ? c + W : -1];
      for (const k of nb) if (k >= 0 && !seen[k] && !grid[k] && !(block && block.has(k))) { seen[k] = 1; st.push(k); }
    }
    return n;
  },
  cpu(M, i, dt, lvl) {
    const s = M.s, p = s.p[i], o = s.p[1 - i];
    if (!M.live || p.dead) return {};
    // decide once per cell
    const cellT = Math.floor(s.t / s.step);
    if (p.cpuCell === cellT) return {};
    p.cpuCell = cellT;
    if (M.rand() < lv(lvl, [0.35, 0.1, 0.02])) return {};       // a slow reaction this time
    const W = TR.gw, cap = lv(lvl, [50, 180, 500]);
    const block = new Set([o.y * W + o.x + o.dx + o.dy * W]);   // where the other rider goes next
    const opts = [[p.dx, p.dy], [p.dy, -p.dx], [-p.dy, p.dx]];
    let best = null, bestScore = -1e9;
    opts.forEach(([dx, dy], k) => {
      let score = this.room(s.grid, p.x + dx, p.y + dy, cap, block);
      if (score < 0) score = -1000;
      else {
        if (k === 0) score += 3;                                   // prefer going straight
        if (lvl === 2) score -= Math.hypot(p.x + dx - o.x, p.y + dy - o.y) * 0.4;   // and, when hard, closing in
        score += M.rand() * lv(lvl, [25, 8, 2]);
      }
      if (score > bestScore) { bestScore = score; best = k; }
    });
    return best === 1 ? { tl: true } : best === 2 ? { tr: true } : {};
  },
  render(M) {
    const s = M.s, C = TR.cell;
    d.rect(0, 0, AW, AH, { fill: '#070b1d', stroke: null });
    gridLines(0, 0, AW, AH, C * 3, 'rgba(0,229,255,0.07)', 1);
    d.rect(2, 2, AW - 4, AH - 4, { stroke: 'rgba(0,229,255,0.6)', lw: 4 });
    const ctx = g.ctx;
    for (let i = 0; i < 2; i++) {
      const p = s.p[i], pts = p.path.map(([x, y]) => [(x + 0.5) * C, (y + 0.5) * C]);
      ctx.save(); ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
      d.lines(pts, Game2D.color.alpha(P[i].color, 0.25), C * 1.4);
      d.lines(pts, P[i].color, C * 0.62);
      d.lines(pts, '#ffffff', C * 0.18);
      ctx.restore();
      const hx = (p.x + 0.5) * C, hy = (p.y + 0.5) * C;
      d.glow(hx, hy, 34, Game2D.color.alpha(p.dead ? '#ffffff' : P[i].color, 0.8));
      d.rrect(hx - 9, hy - 9, 18, 18, 5, { fill: p.dead ? '#ffffff' : P[i].light, lw: 3 });
    }
  },
  hud(M, i, w, h) { pips(M.sc[i], 2, w / 2, h - 26, P[i].color); },
  icon(x, y, s) {
    d.lines([[x - s * 0.8, y + s * 0.7], [x - s * 0.8, y - s * 0.2], [x, y - s * 0.2]], P[0].color, s * 0.18);
    d.lines([[x + s * 0.8, y - s * 0.7], [x + s * 0.8, y + s * 0.3], [x + s * 0.1, y + s * 0.3]], P[1].color, s * 0.18);
  },
});
