/* The three arenas: big open fields with tall goals and curved corners you can drive up. Each is the left half of its
   outline as [x, y, corner radius], from the top middle to the bottom middle; the right half is mirrored. The goal pocket
   is the part of the outline left of GOAL_X; `goal` is its top and bottom. `bubbles` are fizz pick-ups. */
'use strict';
const GOAL_X = 240, GOAL_BACK = 50;
const goalHalf = (y0, y1) => [[GOAL_X, y0, 14], [GOAL_BACK, y0, 60], [GOAL_BACK, y1, 60]];
const ARENAS = [
  {
    id: 'counter', name: 'Kitchen Stadium', blurb: 'Tall raised goals with a ramp up to each',
    half: [[GOAL_X, CEIL, 300], ...goalHalf(650, 1130), [GOAL_X, 1130, 14], [GOAL_X, FLOOR, 330]],
    goal: [650, 1130], bubbles: [[CX, 300], [CX, 1436], [480, 420], [640, 1436], [1080, 860], [1180, 1436]], rim: '#ffe3b0', wall: '#4a2545', scene: sceneKitchen,
  },
  {
    id: 'tub', name: 'Bathhouse Bowl', blurb: 'Huge round corners and high goals',
    half: [[GOAL_X, CEIL, 390], ...goalHalf(520, 980), [GOAL_X, 980, 14], [GOAL_X, FLOOR, 460]],
    goal: [520, 980], bubbles: [[CX, 1436], [CX, 240], [760, 1436], [560, 900], [1100, 560], [1240, 1100]], rim: '#ffffff', wall: '#24506b', scene: sceneBath,
  },
  {
    id: 'attic', name: 'Attic Arena', blurb: 'Floor-level goals under a sloping roof',
    half: [[CX, CEIL, 900], [GOAL_X, 420, 260], [GOAL_X, 1030, 14], [GOAL_BACK, 1030, 60], [GOAL_BACK, FLOOR, 70]],
    goal: [1030, FLOOR], bubbles: [[CX, 320], [CX, 1000], [480, 760], [700, 1436], [1080, 620], [1240, 1436]], rim: '#e8b878', wall: '#3a2230', scene: sceneAttic,
  },
];

const mirrorX = x => FW - x;
function roundPoly(pts) {              // [x, y, r] corners -> a smooth closed list of [x, y]
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r] = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const ax = a[0] - x, ay = a[1] - y, bx = b[0] - x, by = b[1] - y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    const ux = ax / la, uy = ay / la, vx = bx / lb, vy = by / lb;
    const half = Math.acos(clamp(ux * vx + uy * vy, -1, 1)) / 2;
    if (!r || half > 1.56) { out.push([x, y]); continue; }
    const t = Math.min(r / Math.tan(half), la * (a[2] < 20 ? 0.93 : 0.5), lb * (b[2] < 20 ? 0.93 : 0.5)), rr = t * Math.tan(half);
    const mx = ux + vx, my = uy + vy, ml = Math.hypot(mx, my), cd = rr / Math.sin(half);
    const cx = x + mx / ml * cd, cy = y + my / ml * cd;
    const a0 = Math.atan2(y + uy * t - cy, x + ux * t - cx), da = angleDiff(a0, Math.atan2(y + vy * t - cy, x + vx * t - cx));
    const k = Math.max(3, Math.ceil(Math.abs(da) * Math.sqrt(rr) * 0.9));
    for (let j = 0; j <= k; j++) out.push([cx + Math.cos(a0 + da * j / k) * rr, cy + Math.sin(a0 + da * j / k) * rr]);
  }
  return out;
}
function segments(poly) {
  return poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return { x1: p[0], y1: p[1], x2: q[0], y2: q[1], l: Math.min(p[0], q[0]), r: Math.max(p[0], q[0]), t: Math.min(p[1], q[1]), b: Math.max(p[1], q[1]) }; });
}
function insidePoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
for (const a of ARENAS) {
  const other = a.half.filter(p => p[0] !== CX).reverse().map(p => [mirrorX(p[0]), p[1], p[2]]);
  a.poly = roundPoly([...a.half, ...other]);
  a.segs = segments(a.poly);
  a.spots = a.bubbles.flatMap(([x, y]) => x === CX ? [[x, y]] : [[x, y], [mirrorX(x), y]]);
}

/* ---------- backdrops (drawn once into a cached layer; the scenes are 1600 x 900 pictures, shown at double size) ---------- */
const flat = (fill, alpha) => ({ fill, stroke: null, alpha });
function sceneKitchen() {
  d.rect(0, 0, W, H, flat(d.linear(0, 90, 0, 850, '#bfe9e2', '#8fcfd0')));
  for (let y = 0; y < 9; y++) for (let x = 0; x < 17; x++) d.rrect(x * 100 - 46 + (y % 2) * 50, y * 100 + 6, 92, 92, 8, flat('#ffffff', 0.13));
  d.rrect(560, 170, 480, 330, 14, flat('#f7fbff')); d.rect(580, 190, 440, 290, flat(d.linear(0, 190, 0, 480, '#ffe0c9', '#ffc7b8')));
  d.ctx.save(); d.ctx.beginPath(); d.ctx.rect(580, 190, 440, 290); d.ctx.clip();
  d.circle(900, 330, 54, flat('#fff3d6')); d.blob(700, 490, 120, flat('#79c3a6'), { seed: 3 }); d.blob(930, 520, 130, flat('#66b39a'), { seed: 5 }); d.ctx.restore();
  d.rect(560, 480, 480, 20, flat('#f7fbff')); d.rect(794, 190, 12, 290, flat('#f7fbff'));
  for (const s of [-1, 1]) {
    const x = 800 + s * 430;
    d.rrect(x - 130, 330, 260, 16, 4, flat('#5a9ca3'));
    [[-90, 60, '#4b8f9b'], [-30, 84, '#6db3b6'], [34, 52, '#4b8f9b'], [92, 74, '#5fa5ab']].forEach(([dx, h, c]) => { d.rrect(x + dx * s - 24, 330 - h, 48, h, 8, flat(c)); d.rrect(x + dx * s - 27, 324 - h, 54, 14, 5, flat('#3d7f8c')); });
  }
  d.rect(0, 720, W, 180, flat('#5d97a3', 0.35));
}
function sceneBath() {
  d.rect(0, 0, W, H, flat(d.linear(0, 90, 0, 850, '#f7d9e6', '#c9d6f5')));
  for (let y = 0; y < 13; y++) for (let x = 0; x < 24; x++) if ((x + y) % 2) d.rect(x * 70, y * 70, 70, 70, flat('#ffffff', 0.22));
  d.circle(800, 330, 150, flat('#ffffff')); d.circle(800, 330, 132, flat(d.linear(700, 200, 900, 460, '#dff3ff', '#a9cdf0')));
  d.line(730, 390, 850, 260, 'rgba(255,255,255,0.7)', 14); d.line(780, 410, 890, 290, 'rgba(255,255,255,0.7)', 7);
  for (const s of [-1, 1]) { const x = 800 + s * 400; d.rrect(x - 80, 180, 160, 12, 6, flat('#8fa4cf')); d.rrect(x - 62, 186, 124, 190, 6, flat(s < 0 ? '#b7a5e0' : '#a7d3a0')); d.rect(x - 62, 340, 124, 12, flat('#ffffff', 0.6)); }
  d.rect(0, 690, W, 210, flat('#58b7dd', 0.45));
  for (let i = 0; i < 42; i++) d.circle(i * 40, 690 + Math.sin(i * 1.7) * 8, 22 + (i * 7) % 14, flat('#ffffff', 0.75));
}
function sceneAttic() {
  d.rect(0, 0, W, H, flat(d.linear(0, 90, 0, 850, '#4d4a86', '#7d6aa8')));
  for (let i = 0; i < 17; i++) d.rect(i * 100, 0, 4, H, flat(INK, 0.16));
  d.circle(800, 330, 96, flat('#322f63')); d.circle(800, 330, 82, flat('#a9d0f2')); d.circle(832, 304, 24, flat('#fff6d8'));
  d.rect(794, 248, 12, 164, flat('#322f63')); d.rect(718, 324, 164, 12, flat('#322f63'));
  d.poly([[740, 412], [860, 412], [1020, 850], [580, 850]], flat('#cfe6ff', 0.12));
  for (const s of [-1, 1]) {
    const x = 800 + s * 400;
    d.line(800 + s * 90, 130, 800 + s * 640, 420, '#3a3768', 26); d.line(x, 270, x, 850, '#3a3768', 24);
    d.rrect(800 + s * 260 - 80, 740, 160, 110, 6, flat('#5b5394')); d.rect(800 + s * 260 - 80, 768, 160, 8, flat('#474080'));
    d.rrect(800 + s * 270 - 55, 660, 110, 80, 6, flat('#6a61a6')); d.rect(800 + s * 270 - 8, 660, 16, 80, flat('#575092'));
  }
}
// The pitch, painted over every backdrop: a crowd along the back, tinted halves, the centre line and circle, goal areas
function pitch(a) {
  const r = Game2D.rng(a.id), [y0, y1] = a.goal, top = FLOOR - 340, rows = 6;
  for (let row = 0; row < rows; row++) {
    d.rect(0, top + row * 48, FW, 60, flat(Col.mix(a.wall, '#ffffff', 0.08 + row * 0.04), 0.94));
    for (let x = 20 + (row % 3) * 17; x < FW; x += 50) {
      const cx = x + r() * 12, cy = top + row * 48 - r() * 8, c = r() < 0.2 ? '#ffd27a' : TEAMS[x < CX ? 0 : 1][r() < 0.5 ? 'color' : 'light'];
      d.circle(cx, cy, 17, flat(Col.mix(c, a.wall, 0.76))); for (const e of [-5, 5]) d.circle(cx + e, cy - 3, 2.6, flat(INK, 0.4));
    }
  }
  d.rect(0, FLOOR - 60, FW, 160, flat(Col.mix(a.wall, INK, 0.35)));
  d.rect(0, 0, CX, FH, flat(d.linear(GOAL_X, 0, CX, 0, Col.alpha(TEAMS[0].color, 0.36), Col.alpha(TEAMS[0].color, 0))));
  d.rect(CX, 0, CX, FH, flat(d.linear(CX, 0, FW - GOAL_X, 0, Col.alpha(TEAMS[1].color, 0), Col.alpha(TEAMS[1].color, 0.36))));
  const line = { stroke: 'rgba(255,255,255,0.5)', lw: 9 }, my = (CEIL + FLOOR) / 2;
  d.line(CX, CEIL - 10, CX, FLOOR, line.stroke, 9); d.circle(CX, my, 230, line); d.circle(CX, my, 17, flat('#ffffff', 0.7));
  // lines a quarter of the way in, so you can tell how fast you are going and where you are
  for (const x of [CX - 680, CX + 680]) d.line(x, CEIL - 10, x, FLOOR, 'rgba(255,255,255,0.22)', 7);
  for (const t of [0, 1]) d.arc(t ? FW - GOAL_X : GOAL_X, (y0 + y1) / 2, (y1 - y0) / 2 + 45, t ? Math.PI / 2 : -Math.PI / 2, t ? Math.PI * 1.5 : Math.PI / 2, line);
}
function tracePoly(ctx, poly) { ctx.beginPath(); poly.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
function strokePoly(ctx, poly, col, lw) { tracePoly(ctx, poly); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }

const arenaLayers = {};
function arenaLayer(a) {
  return arenaLayers[a.id] || (arenaLayers[a.id] = Game2D.canvasImage(FW, FH, (dd, ctx) => {
    const keep = d.ctx; d.ctx = ctx;
    ctx.save(); tracePoly(ctx, a.poly); ctx.clip();
    ctx.save(); ctx.translate(0, -110); ctx.scale(2, 2); a.scene(); ctx.restore();
    pitch(a);
    for (const t of [0, 1]) {            // juicer pockets
      const [y0, y1] = a.goal, x = t ? FW - GOAL_X : 0;
      d.rect(x, y0, GOAL_X, y1 - y0, flat(t ? d.linear(FW - GOAL_X, 0, FW - GOAL_BACK, 0, TEAMS[1].color, TEAMS[1].dark) : d.linear(GOAL_X, 0, GOAL_BACK, 0, TEAMS[0].color, TEAMS[0].dark)));
      d.rect(t ? FW - GOAL_X - 7 : GOAL_X - 7, y0, 14, y1 - y0, flat('#ffffff', 0.85));     // the goal line
      const cx = t ? FW - 58 : 58, s = t ? -1 : 1, cy = (y0 + y1) / 2;      // the ridged cone in the back
      for (let i = -3; i <= 3; i++) d.poly([[cx, cy + i * 54 - 27], [cx + s * (125 - Math.abs(i) * 25), cy + i * 20], [cx, cy + i * 54 + 27]], flat(i % 2 ? '#ffffff' : TEAMS[t].light, 0.55));
    }
    ctx.restore();
    strokePoly(ctx, a.poly, INK, 30); strokePoly(ctx, a.poly, a.rim, 15);
    d.ctx = keep;
  }));
}
function drawArena(a) {                  // inside the camera
  const v = g.camera.view;
  d.rect(v.x - 80, v.y - 80, v.w + 160, v.h + 160, flat(a.wall));
  d.ctx.drawImage(arenaLayer(a), 0, 0, FW, FH);
}
