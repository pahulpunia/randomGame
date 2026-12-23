'use strict';
/* ---------------- drawing helpers ---------------- */
// Everything is drawn as vector shapes every frame at the screen's own resolution (no stretched images).
// Depth comes from one-point perspective around the camera: the vanishing point sits at (camera x, HORIZON),
// so furniture shows its side and top faces depending on where it is on screen, floors fan out toward you,
// windows show scenery that scrolls slower, and a foreground layer scrolls faster.
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(innerWidth * DPR); cv.height = Math.round(innerHeight * DPR);
  G.vw = VH * cv.width / cv.height;
  $('#rot').classList.toggle('hide', !(IS_TOUCH && innerHeight > innerWidth * 1.1));
  layoutTouch();
}
const INK = '#2b2233';
let VIEW = { a: 0, b: 1000 };
const vis = (a, b) => b > VIEW.a - 40 && a < VIEW.b + 40;
function rr(x, y, w, h, r, fill, stroke = INK, lw = 2.5) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function circ(x, y, r, fill, stroke = INK, lw = 2.5) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(.1, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function ell(x, y, rx, ry, fill, stroke, lw = 2, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function line(pts, w, c) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
function seg(x1, y1, x2, y2, w, c) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.stroke(); }
function poly(pts, fill, stroke = INK, lw = 2.5) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function text(s, x, y, size, color = '#fff', align = 'center', stroke = INK, weight = 900) {
  ctx.font = `${weight} ${size}px ui-rounded,"Nunito","Trebuchet MS",system-ui,sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function lg(x0, y0, x1, y1, ...stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, k) => g.addColorStop(k / (stops.length - 1), c)); return g; }
function rg(x, y, r, ...stops) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); stops.forEach((c, k) => g.addColorStop(k / (stops.length - 1), c)); return g; }
function shadow(x, y, rx, ry, a = .2) { ell(x, y, rx, ry === undefined ? rx * .22 : ry, `rgba(25,12,35,${a})`); }
function glow(x, y, r, c) { ctx.fillStyle = rg(x, y, r, c, 'rgba(255,255,255,0)'); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
// one-point perspective box: front face (x, y, w, h); k = how deep it is (0..0.3). Faces shown depend on the camera.
function box3(x, y, w, h, k, cf, ct, cs, lw = 2.5, rad = 3) {
  const vx = G.cam.x, vy = HORIZON;
  const P = (px, py) => [px + (vx - px) * k, py + (vy - py) * k];
  const a = P(x, y), b = P(x + w, y), c = P(x + w, y + h), d = P(x, y + h);
  if (x > vx) poly([[x, y], a, d, [x, y + h]], cs, INK, lw);
  if (x + w < vx) poly([[x + w, y], b, c, [x + w, y + h]], cs, INK, lw);
  if (y > vy) poly([[x, y], [x + w, y], b, a], ct, INK, lw);
  if (y + h < vy) poly([[x, y + h], [x + w, y + h], c, d], ct, INK, lw);
  rr(x, y, w, h, rad, cf, INK, lw);
}
// floors: a point that starts at x on the back edge moves outward as it comes toward the viewer
const FAN = .9;
const fx = (x, y) => x + (x - G.cam.x) * FAN * (y - BACK) / (FLOOR_BOT - BACK);
const fquad = (x1, x2, y1, y2) => [[fx(x1, y1), y1], [fx(x2, y1), y1], [fx(x2, y2), y2], [fx(x1, y2), y2]];
function floorBase(x1, x2, top, bot) { poly(fquad(x1, x2, BACK, FLOOR_BOT), lg(0, BACK, 0, FLOOR_BOT, top, bot), null); }
function floorPlanks(x1, x2, top, bot, pw = 34) {
  floorBase(x1, x2, top, bot);
  const s = Math.max(x1, Math.floor((VIEW.a - pw) / pw) * pw), e = Math.min(x2, VIEW.b + pw);
  const rows = [BACK + 16, BACK + 40, BACK + 74, BACK + 120];
  for (let x = s; x < e; x += pw) {
    const k = Math.round(x / pw), xe = Math.min(x + pw, x2);
    if (k % 2) poly(fquad(x, xe, BACK, FLOOR_BOT), 'rgba(70,35,10,.06)', null);
    seg(x, BACK, fx(x, FLOOR_BOT), FLOOR_BOT, 1.4, 'rgba(60,30,15,.3)');
    const y = rows[(k * 3 + 1) % rows.length];
    seg(fx(x, y), y, fx(xe, y), y, 1.2, 'rgba(60,30,15,.25)');
  }
}
function floorTiles(x1, x2, a, b, size = 38) {
  floorBase(x1, x2, a, a);
  const rows = []; for (let k = 0; k <= 6; k++) rows.push(BACK + (FLOOR_BOT - BACK) * (k / 6) ** 1.25);
  const s = Math.max(x1, x1 + Math.floor((VIEW.a - x1 - size) / size) * size), e = Math.min(x2, VIEW.b + size);
  for (let x = s; x < e; x += size) {
    const j = Math.round((x - x1) / size), xe = Math.min(x + size, x2);
    for (let r = 0; r < 6; r++) if ((j + r) % 2) poly(fquad(x, xe, rows[r], rows[r + 1]), b, null);
    seg(x, BACK, fx(x, FLOOR_BOT), FLOOR_BOT, 1, 'rgba(40,40,60,.18)');
  }
  for (const y of rows) seg(fx(x1, y), y, fx(x2, y), y, 1, 'rgba(40,40,60,.15)');
}
function concrete(x1, x2) {
  floorBase(x1, x2, '#b9bdc4', '#8f959e');
  for (let x = Math.ceil(x1 / 170) * 170; x < x2; x += 170) if (vis(x - 200, x + 200)) seg(x, BACK, fx(x, FLOOR_BOT), FLOOR_BOT, 1.6, 'rgba(40,45,55,.25)');
  seg(fx(x1, BACK + 64), BACK + 64, fx(x2, BACK + 64), BACK + 64, 1.6, 'rgba(40,45,55,.22)');
}
function lawn(x1, x2) {
  floorBase(x1, x2, '#86cf6e', '#4c9a43');
  const s = Math.max(x1, Math.floor((VIEW.a - 70) / 70) * 70), e = Math.min(x2, VIEW.b + 70);
  for (let x = s; x < e; x += 70) if (Math.round(x / 70) % 2) poly(fquad(x, Math.min(x + 70, x2), BACK, FLOOR_BOT), 'rgba(255,255,255,.07)', null);
  ctx.fillStyle = 'rgba(40,110,40,.5)';
  for (let x = Math.max(x1, VIEW.a - 20); x < Math.min(x2, VIEW.b + 20); x += 13) { const y = BACK + 2 + (x * 7 % 5); ctx.fillRect(x, y, 2, 5); }
}
function aoBand(x1, x2) { ctx.fillStyle = lg(0, BACK, 0, BACK + 26, 'rgba(30,15,40,.22)', 'rgba(30,15,40,0)'); ctx.fillRect(x1, BACK, x2 - x1, 26); }
// walls
function wall(x1, x2, top, bot) { ctx.fillStyle = lg(0, 0, 0, BACK, top, bot); ctx.fillRect(x1, -30, x2 - x1, BACK + 30); }
function stripes(x1, x2, col, w = 12, gap = 32) { ctx.fillStyle = col; for (let x = x1 + 8; x < x2; x += gap) if (vis(x, x + w)) ctx.fillRect(x, -30, Math.min(w, x2 - x), BACK + 30); }
function dots(x1, x2, col, step = 30) { ctx.fillStyle = col; for (let x = x1 + 12; x < x2; x += step) if (vis(x, x)) for (let y = 18; y < BACK - 16; y += step) { ctx.beginPath(); ctx.arc(x + ((y / step) % 2) * step / 2, y, 2.6, 0, 7); ctx.fill(); } }
function tilesWall(x1, x2, y1, y2, base, lineC, s = 20) {
  ctx.fillStyle = base; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  ctx.strokeStyle = lineC; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = y1; y <= y2; y += s) { ctx.moveTo(x1, y); ctx.lineTo(x2, y); }
  for (let x = x1; x <= x2; x += s) if (vis(x, x)) { ctx.moveTo(x, y1); ctx.lineTo(x, y2); }
  ctx.stroke();
  seg(x1, y1, x2, y1, 3, 'rgba(255,255,255,.7)');
}
function blocks(x1, x2, y1, y2, base, lineC) {
  ctx.fillStyle = base; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  ctx.strokeStyle = lineC; ctx.lineWidth = 1.3; ctx.beginPath();
  for (let y = y1, r = 0; y < y2; y += 24, r++) { ctx.moveTo(x1, y); ctx.lineTo(x2, y); for (let x = x1 + (r % 2) * 26; x < x2; x += 52) if (vis(x, x)) { ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y + 24, y2)); } }
  ctx.stroke();
}
function siding(x1, x2, y1, y2, base, lineC) {
  ctx.fillStyle = base; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  for (let y = y1 + 14; y < y2; y += 14) { ctx.fillStyle = lineC; ctx.fillRect(x1, y, x2 - x1, 2); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x1, y + 2, x2 - x1, 2); }
}
function baseboard(x1, x2, col = '#f6f1e8') {
  ctx.fillStyle = col; ctx.fillRect(x1, BACK - 12, x2 - x1, 12);
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(x1, BACK - 12, x2 - x1, 2);
  ctx.fillStyle = 'rgba(40,20,40,.18)'; ctx.fillRect(x1, BACK - 2, x2 - x1, 2);
}
function ceiling(x1, x2, col) {
  ctx.fillStyle = col; ctx.fillRect(x1, -30, x2 - x1, 40);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x1, 10, x2 - x1, 4);
  ctx.fillStyle = lg(0, 14, 0, 34, 'rgba(30,15,40,.16)', 'rgba(30,15,40,0)'); ctx.fillRect(x1, 14, x2 - x1, 20);
}
// a wall between two rooms, seen end-on in perspective
function partition(x, col = '#e9dccb') { if (vis(x - 40, x + 40)) box3(x - 9, -20, 18, BACK + 18, .1, col, 'rgba(0,0,0,.12)', lg(0, 0, 0, BACK, '#d8c8b3', '#bca88f'), 2, 2); }
// outside view through a window, scrolled at 45% of the camera so it feels far away
function outsideView(x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = lg(0, y, 0, y + h, '#7cc6ff', '#dbf3ff'); ctx.fillRect(x, y, w, h);
  const o = (G.cam.x - x - w / 2) * .45;
  ctx.fillStyle = '#ffffff'; ell(x + w * .3 - o * .3, y + h * .25, 22, 7, 'rgba(255,255,255,.9)');
  ctx.fillStyle = '#a9dc95'; ctx.beginPath(); ctx.ellipse(x + w * .5 - o * .6, y + h * 1.05, w * .9, h * .45, 0, 0, 7); ctx.fill();
  for (let k = -3; k < 6; k++) { const tx = x + k * 34 - o; circ(tx, y + h * .72, 14, k % 2 ? '#5aa64c' : '#4f9944', null); }
  ctx.restore();
}
function windowOut(x, y, w, h, frame = '#fbf6ee') {
  if (!vis(x, x + w)) return;
  outsideView(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; poly([[x + w * .15, y], [x + w * .38, y], [x + w * .12, y + h], [x - w * .1 + 2, y + h]], 'rgba(255,255,255,.18)', null);
  rr(x, y, w, h, 2, null, frame, 7); rr(x - 4, y - 4, w + 8, h + 8, 3, null, INK, 2);
  seg(x + w / 2, y, x + w / 2, y + h, 4, frame); seg(x, y + h / 2, x + w, y + h / 2, 4, frame);
  box3(x - 9, y + h + 3, w + 18, 7, .08, frame, '#ffffff', '#e5dccd', 2, 2);
}
// soft sunlight falling from a window onto the floor
function beam(x, w, a = .1) { poly([[x, BACK + 2], [x + w, BACK + 2], [fx(x + w + 70, FLOOR_BOT), FLOOR_BOT], [fx(x + 70, FLOOR_BOT), FLOOR_BOT]], `rgba(255,248,215,${a})`, null); }
// parallax layers: f < 1 scrolls slower (far away), f > 1 faster (in front)
function layer(f, fn) { ctx.save(); ctx.translate((G.cam.x - G.vw / 2) * (1 - f), 0); fn(); ctx.restore(); }
function cloud(x, y, s) { ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.ellipse(x, y, 46 * s, 15 * s, 0, 0, 7); ctx.ellipse(x + 28 * s, y - 10 * s, 28 * s, 15 * s, 0, 0, 7); ctx.ellipse(x - 26 * s, y - 5 * s, 22 * s, 12 * s, 0, 0, 7); ctx.fill(); }
function skyBand(x1, x2, y2 = BACK) { ctx.fillStyle = lg(0, -30, 0, y2, '#4fa9f0', '#bfe7ff', '#e8f7ff'); ctx.fillRect(x1, -30, x2 - x1, y2 + 30); }
function tree(x, y, s, c1 = '#4caf50', c2 = '#66bb6a') {
  rr(x - 6 * s, y - 50 * s, 12 * s, 52 * s, 3, '#8d5a3b', INK, 2);
  const L = [[-22, -62, 26], [20, -66, 28], [0, -92, 30], [-30, -84, 20], [28, -90, 20]];
  for (const [dx, dy, r] of L) circ(x + dx * s, y + dy * s, (r + 2.5) * s, INK, null);
  for (const [dx, dy, r] of L) circ(x + dx * s, y + dy * s, r * s, c1, null);
  for (const [dx, dy, r] of L) circ(x + (dx - r * .3) * s, y + (dy - r * .3) * s, r * .45 * s, c2, null);
}
function plant(x, y, s = 1) {
  box3(x - 12 * s, y - 24 * s, 24 * s, 24 * s, .08, '#c0653a', '#a4532d', '#9a4a26', 2, 3);
  ctx.fillStyle = '#3f9b48'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (const [dx, dy, a] of [[-10, -40, -.5], [10, -44, .5], [0, -54, 0], [-16, -30, -.9], [16, -32, .9]]) { ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, 7 * s, 16 * s, a, 0, 7); ctx.fill(); ctx.stroke(); }
}
function picture(x, y, w, h, art) { box3(x, y, w, h, .04, '#ffffff', '#eee', '#ddd', 2.5, 2); rr(x + 5, y + 5, w - 10, h - 10, 1, art, null); poly([[x + 6, y + h - 6], [x + w * .35, y + h * .45], [x + w * .55, y + h * .7], [x + w * .75, y + h * .38], [x + w - 6, y + h - 6]], 'rgba(255,255,255,.5)', null); }
