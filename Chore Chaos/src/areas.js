'use strict';
/* ---------------- the five areas ---------------- */
// Each painter draws one area's background: wall, floor and furniture behind the walking line.
// Things that move or hurt are traps and are drawn in hazart.js. paintFore draws the layer in front.
const WOOD = ['#b07a4f', '#c8925f', '#8a5a36'];
function door(x, w, col, label, knobSide = 1) {
  if (!vis(x, x + w)) return;
  box3(x - 6, 30, w + 12, BACK + 8 - 30, .05, '#fbf6ee', '#ffffff', '#e5dccd', 2.5, 2);
  rr(x, 38, w, BACK - 38, 2, lg(x, 0, x + w, 0, col, shade(col, -.12)), INK, 2.5);
  rr(x + 8, 50, w - 16, 60, 3, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.25)', 1.5);
  rr(x + 8, 122, w - 16, 70, 3, 'rgba(255,255,255,.1)', 'rgba(0,0,0,.25)', 1.5);
  circ(x + (knobSide > 0 ? w - 10 : 10), 128, 4, '#ffd54f', INK, 1.5);
  if (label) { rr(x + w / 2 - 30, 14, 60, 16, 4, '#2b2233', null); text(label, x + w / 2, 22.5, 9, '#ffe082', 'center', null, 900); }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => clamp(Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f), 0, 255);
  return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
}
function stairsDown(x1, x2) {
  if (!vis(x1, x2)) return;
  poly(fquad(x1, x2, BACK, 238), lg(0, BACK, 0, 238, '#2b1d1d', '#5b4031'), null);
  for (let k = 0; k < 5; k++) { const y = BACK + 5 + k * 6.5; seg(fx(x1 + 4, y), y, fx(x2 - 4, y), y, 2.5, 'rgba(255,230,200,.14)'); }
  for (let x = x1; x <= x2; x += (x2 - x1) / 4) { const X = fx(x, 236); rr(X - 2.5, 194, 5, 44, 2, '#8d6e63', INK, 1.5); }
  seg(fx(x1, 236) - 4, 194, fx(x2, 236) + 4, 194, 6, INK); seg(fx(x1, 236) - 4, 194, fx(x2, 236) + 4, 194, 3.5, '#a1887f');
}
const PAINT = {
  up() {
    wall(0, 534, '#dff6f2', '#c3e8e2'); tilesWall(0, 534, 104, BACK, '#f4fbfa', 'rgba(70,140,140,.2)', 20);
    wall(534, 1260, '#f1e3f5', '#ddc7e7'); dots(534, 1260, 'rgba(255,255,255,.42)', 30);
    ceiling(0, 1260, '#cdbbd3'); baseboard(0, 1260);
    floorTiles(0, 534, '#f3fbfb', '#cfe7e6', 34);
    floorPlanks(534, 1260, '#dcaa77', '#a8744a', 36);
    aoBand(0, 1260);
    // bathroom
    if (vis(280, 360)) { windowOut(290, 30, 62, 62); rr(290, 30, 62, 62, 2, 'rgba(240,250,255,.55)', null); }
    if (vis(30, 290)) {
      seg(36, 30, 278, 30, 3, '#90a4ae');
      seg(212, 0, 212, 44, 5, '#90a4ae'); poly([[200, 44], [224, 44], [229, 54], [195, 54]], '#cfd8dc', INK, 2);
      rr(118, 112, 70, 7, 2, '#ffffff', INK, 1.5); rr(124, 96, 10, 16, 3, '#ff8a80', INK, 1.5); rr(140, 92, 12, 20, 3, '#80cbc4', INK, 1.5); rr(158, 100, 9, 12, 3, '#fff59d', INK, 1.5);
      box3(40, 184, 232, 54, .12, lg(0, 184, 0, 238, '#ffffff', '#e3eef0'), '#e8f3f5', '#d6e5e7', 2.5, 10);
      ell(156, 189, 98, 4, '#bfe6f5', null);
      circ(58, 241, 5, '#cfd8dc', INK, 1.5); circ(254, 241, 5, '#cfd8dc', INK, 1.5);
      poly([[38, 30], [90, 30], [84, 60], [92, 100], [82, 140], [90, 182], [38, 182]], 'rgba(120,195,240,.88)', INK, 2);
      for (const x of [52, 66, 78]) seg(x, 34, x - 2, 178, 1.5, 'rgba(255,255,255,.45)');
      ell(150, 263, 62, 8, '#ffd1e3', 'rgba(0,0,0,.15)', 1.5);
    }
    if (vis(280, 340)) {
      box3(284, 118, 44, 44, .1, '#ffffff', '#f1f1f1', '#dedede', 2.5, 5);
      rr(296, 186, 22, 52, 6, '#f4f4f4', INK, 2.5);
      box3(286, 166, 42, 22, .08, '#ffffff', '#eeeeee', '#dddddd', 2.5, 8);
      ell(307, 166, 22, 5, '#f7f7f7', INK, 2);
    }
    if (vis(380, 460)) {
      rr(411, 166, 18, 72, 5, '#f4f4f4', INK, 2.5);
      box3(388, 150, 64, 18, .1, '#ffffff', '#eef4f5', '#dfe7e8', 2.5, 6);
      seg(420, 150, 420, 138, 4, '#b0bec5'); seg(420, 138, 410, 138, 4, '#b0bec5');
    }
    if (vis(460, 520)) { seg(466, 98, 514, 98, 3, '#90a4ae'); rr(474, 98, 32, 54, 4, '#f48fb1', INK, 2); rr(474, 136, 32, 6, 0, '#ffffff', null); }
    partition(534);
    // bedroom
    if (vis(640, 960)) {
      windowOut(706, 32, 110, 78);
      poly([[690, 24], [722, 24], [716, 70], [726, 120], [690, 120]], '#b39ddb', INK, 2); poly([[832, 24], [800, 24], [806, 70], [796, 120], [832, 120]], '#b39ddb', INK, 2);
      seg(684, 24, 838, 24, 4, '#8d6e63');
      beam(706, 110, .08);
      picture(898, 52, 52, 42, '#ffcc80');
      box3(650, 112, 20, 128, .1, WOOD[0], WOOD[1], WOOD[2], 2.5, 4);
      box3(668, 198, 226, 40, .12, WOOD[0], WOOD[1], WOOD[2], 2.5, 3);
      box3(670, 176, 222, 24, .1, '#ffffff', '#f6f6f6', '#e0e0e0', 2.5, 6);
      ell(704, 174, 26, 10, '#fff59d', INK, 2);
      poly([[742, 172], [892, 170], [896, 214], [748, 220]], lg(0, 170, 0, 220, '#f48fb1', '#e57399'), INK, 2.5);
      seg(760, 186, 880, 182, 1.5, 'rgba(255,255,255,.5)');
      ell(782, 264, 118, 11, '#c5b3e6', 'rgba(0,0,0,.12)', 1.5);
    }
    if (vis(890, 960)) {
      box3(900, 196, 48, 42, .12, WOOD[0], WOOD[1], WOOD[2], 2.5, 3);
      glow(924, 168, 50, 'rgba(255,236,170,.45)');
      rr(920, 180, 8, 16, 2, '#8d6e63', INK, 1.5); poly([[910, 160], [938, 160], [944, 182], [904, 182]], '#fff3c4', INK, 2);
    }
    if (vis(960, 1070)) {
      box3(966, 30, 96, 208, .12, '#b08968', '#c49a74', '#94704f', 2.5, 3);
      seg(1014, 34, 1014, 234, 2, INK); circ(1006, 136, 3, '#ffd54f', INK, 1.2); circ(1022, 136, 3, '#ffd54f', INK, 1.2);
      rr(972, 36, 84, 10, 2, 'rgba(255,255,255,.12)', null);
    }
    stairsDown(1150, 1252);
    if (vis(1140, 1260)) { rr(1176, 70, 52, 30, 5, '#2b2233', null); text('▼ DOWN', 1202, 85.5, 10, '#ffe082', 'center', null); }
  },
  down() {
    // kitchen
    wall(0, 636, '#fde9b9', '#f2d48e'); stripes(0, 636, 'rgba(255,255,255,.22)', 6, 22);
    wall(636, 1186, '#ddefd6', '#c3dfb9'); stripes(636, 1186, 'rgba(255,255,255,.28)', 14, 34);
    wall(1186, 1720, '#f4e7d0', '#e6d2b2');
    if (vis(1186, 1720)) { ctx.fillStyle = '#c8a27a'; ctx.fillRect(1186, 118, 534, BACK - 118); for (let x = 1196; x < 1714; x += 58) rr(x, 128, 46, 62, 3, 'rgba(255,255,255,.1)', 'rgba(60,30,15,.35)', 1.5); seg(1186, 118, 1720, 118, 5, '#a8835c'); }
    ceiling(0, 1720, '#d6c6a8'); baseboard(0, 1720);
    if (vis(228, 572)) tilesWall(228, 572, 102, 162, '#ffffff', 'rgba(120,120,150,.25)', 16);
    floorTiles(0, 636, '#f4e9d6', '#e3b691', 36);
    floorPlanks(636, 1720, '#c9925f', '#94653f', 34);
    aoBand(0, 1720);
    door(40, 64, '#5f92c4', 'GARDEN');
    if (vis(40, 104)) { outsideView(50, 50, 44, 56); rr(50, 50, 44, 56, 2, null, '#fbf6ee', 4); ell(72, 262, 38, 6, '#8d6e63', 'rgba(0,0,0,.2)', 1.5); }
    if (vis(220, 580)) {
      box3(228, 160, 344, 80, .12, lg(0, 160, 0, 240, '#f8f4ec', '#e4dccd'), '#c7976a', '#d5cab7', 2.5, 3);
      for (let x = 236; x < 566; x += 84) { rr(x, 172, 76, 60, 3, 'rgba(255,255,255,.35)', 'rgba(60,40,30,.45)', 1.5); rr(x + 34, 178, 8, 3, 1, '#8d6e63', null); }
      box3(346, 112, 34, 48, .1, '#37474f', '#455a64', '#263238', 2.5, 4); rr(352, 134, 22, 20, 4, 'rgba(144,202,249,.9)', INK, 1.5); rr(350, 106, 38, 8, 3, '#263238', INK, 2);
      ell(470, 163, 26, 3.5, '#90a4ae', INK, 1.5); seg(470, 160, 470, 140, 4, '#b0bec5'); seg(470, 140, 457, 140, 4, '#b0bec5');
      ell(540, 156, 16, 5, '#ffffff', INK, 1.5); circ(534, 150, 6, '#e53935', INK, 1.2); circ(546, 151, 6, '#fdd835', INK, 1.2); circ(540, 145, 6, '#7cb342', INK, 1.2);
    }
    windowOut(536, 36, 70, 62);
    if (vis(570, 616)) { box3(576, 196, 34, 44, .1, '#b0bec5', '#cfd8dc', '#90a4ae', 2.5, 4); rr(573, 190, 40, 8, 3, '#78909c', INK, 2); }
    partition(636);
    // living room
    if (vis(690, 960)) {
      picture(760, 50, 120, 64, '#7ec8e3');
      box3(708, 150, 224, 50, .12, '#8a65cc', '#a387dd', '#6f4bb5', 2.5, 10);
      box3(700, 198, 240, 40, .12, '#7e57c2', '#9575cd', '#6a45b0', 2.5, 6);
      for (const x of [714, 788, 862]) rr(x, 190, 70, 16, 6, '#9c7fe0', INK, 2);
      box3(692, 172, 22, 66, .12, '#7048b8', '#8a65cc', '#5d3da0', 2.5, 8); box3(926, 172, 22, 66, .12, '#7048b8', '#8a65cc', '#5d3da0', 2.5, 8);
      ell(830, 266, 150, 12, '#f1a5a5', 'rgba(0,0,0,.12)', 1.5);
    }
    windowOut(1000, 22, 100, 72); beam(1000, 100, .08);
    if (vis(980, 1120)) box3(986, 190, 128, 50, .12, '#8d6e63', '#a1887f', '#6d4c41', 2.5, 3);
    if (vis(1120, 1180)) plant(1152, 238, 1.3);
    partition(1186);
    // hall
    if (vis(1180, 1390)) {
      const n = 9, run = 20, rise = 26, bx = 1372, by = 238;
      const pts = [[bx, by]];
      for (let k = 0; k < n; k++) { pts.push([bx - run * k, by - rise * (k + 1)]); pts.push([bx - run * (k + 1), by - rise * (k + 1)]); }
      pts.push([bx - run * n - 30, by - rise * n]); pts.push([bx - 40, by]);
      poly(pts, lg(0, 0, 0, by, '#b98a5e', '#9a6d44'), INK, 2.5);
      for (let k = 0; k < n; k++) { const x = bx - run * (k + 1), y = by - rise * (k + 1); rr(x - 2, y - 3, run + 6, 6, 2, '#d7a978', INK, 1.5); }
      for (let k = 0; k < n; k += 2) { const x = bx - run * k - 8, y = by - rise * (k + 1); seg(x, y, x, y - 58, 2.5, '#6d4c41'); }
      seg(bx + 4, by - 64, bx - run * n, by - rise * n - 60, 7, INK); seg(bx + 4, by - 64, bx - run * n, by - rise * n - 60, 4, '#8d5a3b');
      rr(bx, by - 72, 10, 74, 3, '#6d4c41', INK, 2);
    }
    if (vis(1420, 1470)) { box3(1418, 212, 48, 28, .1, '#a1887f', '#bcaaa4', '#8d6e63', 2.5, 3); ell(1430, 210, 10, 5, '#424242', INK, 1.5); ell(1454, 210, 10, 5, '#d32f2f', INK, 1.5); }
    if (vis(1490, 1540)) {
      box3(1494, 196, 44, 44, .12, WOOD[0], WOOD[1], WOOD[2], 2.5, 3);
      poly([[1497, 196], [1501, 178], [1531, 178], [1535, 196]], '#d4a05a', INK, 2);
      for (let x = 1505; x < 1531; x += 6) seg(x, 180, x, 194, 1.2, 'rgba(0,0,0,.25)');
    }
    if (vis(1440, 1510)) picture(1430, 46, 70, 50, '#a5d6a7');
    if (vis(1540, 1590)) { rr(1548, 116, 30, 9, 2, '#6d4c41', INK, 1.5); seg(1555, 125, 1555, 134, 1.5, INK); circ(1555, 138, 4, '#ffd54f', INK, 1.5); seg(1569, 125, 1569, 132, 1.5, INK); circ(1569, 136, 3.5, '#b0bec5', INK, 1.5); }
    door(1626, 62, '#cfd8dc', 'GARAGE', -1);
  },
  garden() {
    skyBand(-40, 1200);
    layer(.12, () => { for (let k = 0; k < 7; k++) cloud(80 + k * 230, 30 + (k % 3) * 16, .8 + (k % 2) * .3); glow(150, 20, 70, 'rgba(255,250,200,.8)'); circ(150, 20, 22, '#fff6c2', null); });
    layer(.35, () => { ctx.fillStyle = '#a9db93'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.ellipse(k * 220, BACK - 30, 170, 70, 0, 0, 7); ctx.fill(); } });
    layer(.6, () => { for (let k = 0; k < 9; k++) { const x = 40 + k * 150; tree(x, BACK - 70, .9 + (k % 3) * .15, '#5cab52', '#72bf63'); } for (const x of [260, 760]) { poly([[x, BACK - 80], [x + 60, BACK - 120], [x + 120, BACK - 80]], '#c86b5a', INK, 2); rr(x + 8, BACK - 80, 104, 40, 0, '#f2e6d0', INK, 2); } });
    // back fence
    if (vis(0, 990)) {
      ctx.fillStyle = '#d9c19b'; ctx.fillRect(0, 118, 985, BACK - 118);
      for (let x = 0; x < 985; x += 22) if (vis(x, x + 22)) { poly([[x + 1, BACK], [x + 1, 112], [x + 11, 102], [x + 21, 112], [x + 21, BACK]], x % 44 ? '#efdcbc' : '#e8d3b0', 'rgba(60,40,20,.5)', 1.3); }
      ctx.fillStyle = '#c9ad84'; ctx.fillRect(0, 130, 985, 7); ctx.fillRect(0, 180, 985, 7);
      for (let x = 30; x < 980; x += 47) if (vis(x, x)) { circ(x, BACK - 6, 7, ['#ff7a9c', '#ffd54f', '#ba68c8', '#ff8a65'][x % 4], INK, 1.2); seg(x, BACK, x, BACK - 4, 2, '#2e7d32'); }
    }
    // house wall with the back door
    if (vis(985, 1160)) {
      siding(985, 1160, -30, BACK, '#cfe0ea', 'rgba(60,90,110,.35)');
      rr(980, -30, 8, BACK + 30, 0, '#f5f5f5', INK, 2);
      windowOut(996, 42, 48, 58);
      door(1060, 64, '#ef6c3f', 'KITCHEN');
    }
    lawn(0, 985);
    floorPlanks(985, 1160, '#b89a7c', '#8a6f55', 30);
    aoBand(0, 1160);
    if (vis(50, 240)) {
      box3(56, 150, 120, 88, .12, '#e57373', '#ef9a9a', '#c95c5c', 2.5, 3);
      poly([[46, 154], [116, 106], [186, 154]], '#8d4a3c', INK, 3);
      ctx.fillStyle = '#3b2420'; ctx.beginPath(); ctx.moveTo(96, 238); ctx.lineTo(96, 196); ctx.arc(116, 196, 20, Math.PI, 0); ctx.lineTo(136, 238); ctx.closePath(); ctx.fill();
      ell(116, 226, 17, 12, '#f2c38b', INK, 2.5); ell(102, 220, 6, 11, '#a86b3c', INK, 2, .5); ell(130, 220, 6, 11, '#a86b3c', INK, 2, -.5);
      seg(108, 224, 113, 224, 2, INK); seg(119, 224, 124, 224, 2, INK); circ(116, 231, 2.5, INK, null);
      const zz = (G.time * .7) % 1; ctx.globalAlpha = 1 - zz; text('z', 142 + zz * 14, 192 - zz * 30, 10 + zz * 6, '#ffffff', 'center', INK, 900); ctx.globalAlpha = 1;
      ell(212, 248, 18, 5, 'rgba(0,0,0,.15)'); poly([[196, 248], [199, 238], [225, 238], [228, 248]], '#e53935', INK, 2); ell(212, 238, 12, 3, '#8d6e63', null);
    }
    if (vis(300, 450)) { shadow(372, 246, 70, 9, .18); tree(372, 240, 1.75); for (const [x, y] of [[340, 112], [410, 104], [356, 66], [398, 72]]) circ(x, y, 6, '#e53935', INK, 1.5); }
    if (vis(440, 660)) {
      seg(474, 210, 492, 36, 5, '#6d4c41'); seg(626, 210, 608, 36, 5, '#6d4c41');
      seg(456, 244, 486, 30, 8, INK); seg(456, 244, 486, 30, 5, '#8d6e63'); seg(644, 244, 614, 30, 8, INK); seg(644, 244, 614, 30, 5, '#8d6e63');
      box3(476, 24, 148, 11, .1, '#795548', '#8d6e63', '#5d4037', 2.5, 3);
      shadow(550, 248, 110, 8, .14);
    }
    if (vis(650, 800)) {
      box3(660, 212, 132, 28, .12, '#8d6e63', '#5d4037', '#6d4c41', 2.5, 3);
      for (let k = 0; k < 6; k++) { const x = 672 + k * 21; seg(x, 210, x - 5, 192, 3, '#43a047'); seg(x, 210, x + 5, 190, 3, '#2e7d32'); poly([[x - 4, 211], [x + 4, 211], [x, 220]], '#ff8f00', INK, 1.2); }
    }
    if (vis(1120, 1160)) { circ(1140, 214, 18, '#2e7d32', INK, 2); circ(1140, 214, 10, '#1b5e20', INK, 1.5); }
  },
  garage() {
    blocks(0, 1160, -30, BACK, '#c8cdd5', 'rgba(70,80,95,.28)');
    ceiling(0, 1160, '#8e939c');
    for (const x of [290, 760]) if (vis(x - 80, x + 80)) { glow(x, 18, 140, 'rgba(235,250,255,.35)'); rr(x - 60, 12, 120, 8, 4, '#f5fbff', INK, 2); }
    if (vis(660, 1110)) { seg(700, 20, 1100, 20, 4, '#616161'); rr(676, 8, 48, 22, 4, '#424242', INK, 2); }
    baseboard(0, 1160, '#a5aab3');
    concrete(0, 1160);
    aoBand(0, 1160);
    ell(860, 262, 110, 11, 'rgba(20,20,30,.16)');
    door(40, 64, '#b0bec5', 'HOUSE');
    if (vis(140, 390)) {
      box3(140, 32, 250, 66, .05, '#d8b98e', '#e2c69e', '#c4a57c', 2, 2);
      ctx.fillStyle = 'rgba(90,60,30,.35)'; for (let x = 148; x < 386; x += 10) for (let y = 40; y < 94; y += 10) ctx.fillRect(x, y, 2, 2);
      seg(170, 46, 170, 84, 4, '#455a64'); rr(162, 40, 16, 9, 2, '#455a64', INK, 1.5);
      seg(204, 48, 222, 84, 4, '#9e9e9e'); circ(204, 48, 5, null, '#9e9e9e', 3);
      poly([[244, 46], [300, 46], [300, 60], [244, 74]], '#b0bec5', INK, 1.5); rr(300, 44, 12, 18, 2, '#8d6e63', INK, 1.5);
      ell(350, 64, 16, 16, null, '#e53935', 4);
    }
    if (vis(250, 390)) {
      box3(254, 178, 128, 10, .1, '#a1887f', '#bcaaa4', '#8d6e63', 2, 2);
      seg(262, 188, 266, 240, 3, INK); seg(374, 188, 370, 240, 3, INK);
      ell(286, 170, 22, 10, '#f48fb1', INK, 2); ell(322, 168, 20, 11, '#90caf9', INK, 2); ell(352, 171, 18, 9, '#fff59d', INK, 2); ell(318, 158, 16, 7, '#a5d6a7', INK, 2);
    }
    if (vis(396, 540)) {
      rr(400, 18, 6, 222, 2, '#78909c', INK, 2); rr(530, 18, 6, 222, 2, '#78909c', INK, 2);
      for (const y of [40, 110, 180]) box3(400, y, 136, 6, .1, '#90a4ae', '#b0bec5', '#78909c', 2, 1);
      box3(412, 72, 44, 38, .08, '#d7b98e', '#e3c9a0', '#c2a57c', 2, 2); seg(412, 86, 456, 86, 2, '#c49a6c');
      box3(412, 146, 50, 34, .08, '#ef5350', '#e57373', '#c62828', 2, 3);
      box3(470, 146, 54, 34, .08, '#42a5f5', '#64b5f6', '#1e88e5', 2, 3);
      box3(420, 206, 104, 34, .08, '#8d6e63', '#a1887f', '#6d4c41', 2, 3);
    }
    if (vis(550, 650)) {
      const bx = 600;
      for (const wx of [bx - 26, bx + 26]) { circ(wx, 214, 22, null, INK, 4); circ(wx, 214, 3, INK, null); }
      seg(bx - 26, 214, bx - 4, 180, 4, '#e53935'); seg(bx - 4, 180, bx + 26, 214, 4, '#e53935'); seg(bx - 4, 180, bx + 18, 180, 4, '#e53935'); seg(bx + 18, 180, bx + 26, 214, 4, '#e53935');
      seg(bx - 12, 172, bx + 2, 172, 5, INK); seg(bx + 18, 180, bx + 22, 164, 3, INK); seg(bx + 16, 164, bx + 28, 164, 3, INK);
    }
    // the roller door: open to the driveway
    if (vis(1050, 1160)) {
      ctx.save(); ctx.beginPath(); ctx.rect(1064, 20, 100, BACK + 120); ctx.clip();
      ctx.fillStyle = lg(0, 20, 0, BACK, '#8fd0ff', '#e3f6ff'); ctx.fillRect(1064, 20, 100, BACK - 20);
      ctx.fillStyle = '#a9db93'; ctx.fillRect(1064, BACK - 40, 100, 40);
      ctx.fillStyle = '#d6d6d6'; ctx.fillRect(1064, BACK, 100, 160);
      ctx.restore();
      for (let y = 20; y < 52; y += 8) rr(1064, y, 100, 8, 1, '#e0e3e8', INK, 1.5);
      box3(1050, -20, 16, BACK + 22, .1, '#9aa0aa', '#b0b5bd', '#7d838d', 2, 1);
    }
  },
  front() {
    skyBand(-40, 1200);
    layer(.12, () => { for (let k = 0; k < 7; k++) cloud(60 + k * 240, 26 + (k % 3) * 18, .8 + (k % 2) * .3); });
    layer(.45, () => {
      for (let k = 0; k < 9; k++) {
        const x = 30 + k * 170, c = ['#f6d7b0', '#cfe3f0', '#f2c6c2', '#d9e8c4'][k % 4];
        rr(x, 70, 120, 80, 0, c, INK, 2); poly([[x - 10, 72], [x + 60, 30], [x + 130, 72]], ['#a0524a', '#5d6d7e', '#8d6e63'][k % 3], INK, 2);
        rr(x + 16, 90, 22, 22, 1, '#bbdefb', INK, 1.5); rr(x + 82, 90, 22, 22, 1, '#bbdefb', INK, 1.5); rr(x + 50, 110, 20, 40, 1, '#795548', INK, 1.5);
      }
    });
    layer(.75, () => { ctx.fillStyle = '#6b6f78'; ctx.fillRect(-100, 150, 2200, 26); ctx.fillStyle = '#f5f5f5'; for (let x = -80; x < 2100; x += 60) ctx.fillRect(x, 162, 28, 3); });
    ctx.fillStyle = '#dedede'; ctx.fillRect(0, 176, 1200, 29); seg(0, 176, 1200, 176, 2, 'rgba(0,0,0,.25)');
    if (vis(200, 1160)) for (let x = 220; x < 1160; x += 26) if (vis(x, x)) circ(x, 192, 17 + (x % 3) * 2, x % 52 ? '#4f9a45' : '#5aa64f', INK, 1.5);
    if (vis(0, 210)) {
      siding(0, 210, -30, BACK, '#e7dccb', 'rgba(110,90,60,.3)');
      ctx.fillStyle = lg(0, 40, 0, BACK, '#3a3f47', '#5b6170'); ctx.fillRect(36, 40, 96, BACK - 40);
      for (let y = 40; y < 64; y += 8) rr(36, y, 96, 8, 1, '#e0e3e8', INK, 1.5);
      rr(30, 34, 108, BACK - 30, 2, null, '#fbf6ee', 6);
      rr(206, -30, 8, BACK + 30, 0, '#f5f5f5', INK, 2);
    }
    lawn(210, 1160);
    concrete(0, 210);
    aoBand(0, 1160);
    if (vis(290, 380)) { box3(298, 168, 32, 72, .1, '#2e7d32', '#388e3c', '#1b5e20', 2.5, 4); rr(294, 160, 40, 10, 3, '#1b5e20', INK, 2); box3(340, 168, 32, 72, .1, '#1e88e5', '#42a5f5', '#1565c0', 2.5, 4); rr(336, 160, 40, 10, 3, '#1565c0', INK, 2); circ(304, 240, 5, INK, null); circ(346, 240, 5, INK, null); }
    if (vis(430, 470)) plant(450, 238, 1.1);
    if (vis(620, 660)) plant(640, 238, 1);
    if (vis(1030, 1090)) { rr(1056, 176, 8, 64, 2, '#6d4c41', INK, 2); box3(1038, 148, 44, 30, .12, '#1e88e5', '#42a5f5', '#1565c0', 2.5, 8); rr(1080, 150, 5, 18, 1, '#e53935', INK, 1.5); }
    if (vis(1080, 1160)) { shadow(1130, 244, 60, 8, .16); tree(1130, 240, 1.5); }
  },
};
// things in front of the walking line (they scroll faster, so they feel close)
const FORE = {
  up() { layer(1.18, () => { box3(420, 286, 70, 50, .05, '#bcaaa4', '#d7ccc8', '#a1887f', 3, 6); for (let x = 428; x < 486; x += 10) seg(x, 292, x, 330, 2, 'rgba(0,0,0,.2)'); ell(1080, 310, 30, 10, '#ce93d8', INK, 3); ell(1124, 312, 30, 10, '#ce93d8', INK, 3); plant(1320, 352, 1.6); }); },
  down() { layer(1.18, () => { box3(520, 290, 26, 60, .05, '#8d6e63', '#a1887f', '#6d4c41', 3, 3); box3(500, 280, 66, 12, .05, '#a1887f', '#bcaaa4', '#8d6e63', 3, 3); box3(920, 286, 150, 14, .05, '#8d6e63', '#a1887f', '#6d4c41', 3, 4); seg(932, 300, 932, 350, 4, INK); seg(1058, 300, 1058, 350, 4, INK); ell(990, 282, 14, 5, '#ffffff', INK, 2); box3(1700, 270, 34, 70, .05, '#455a64', '#546e7a', '#37474f', 3, 6); seg(1708, 270, 1704, 230, 3, '#e53935'); seg(1722, 270, 1728, 236, 3, '#1e88e5'); }); },
  garden() { layer(1.18, () => { for (let x = -40; x < 1500; x += 34) { const h = 26 + (x * 13 % 22); poly([[x, 340], [x + 8, 340 - h], [x + 14, 330 - h * .4], [x + 22, 340 - h * .9], [x + 30, 340]], x % 68 ? '#3d8b37' : '#357a30', null); } for (const x of [160, 520, 900, 1260]) { circ(x, 300, 9, '#ff7a9c', INK, 2); circ(x + 22, 306, 8, '#ffd54f', INK, 2); } poly([[300, 290], [390, 290], [380, 330], [310, 330]], '#78909c', INK, 3); circ(320, 334, 12, '#424242', INK, 3); }); },
  garage() { layer(1.18, () => { box3(250, 276, 80, 64, .05, '#d7b98e', '#e3c9a0', '#c2a57c', 3, 3); box3(330, 296, 60, 44, .05, '#c9a87a', '#dcbf93', '#b39168', 3, 3); seg(256, 300, 324, 300, 3, '#b48d5f'); box3(860, 300, 70, 40, .05, '#e53935', '#ef5350', '#c62828', 3, 4); rr(880, 292, 30, 8, 3, '#424242', INK, 2); box3(1160, 290, 40, 50, .05, '#cfd8dc', '#eceff1', '#b0bec5', 3, 4); }); },
  front() { layer(1.18, () => { for (const x of [480, 900, 1300]) for (let k = 0; k < 4; k++) circ(x + k * 22, 318 - (k % 2) * 8, 20, k % 2 ? '#4f9a45' : '#5aa64f', INK, 2); for (let x = -20; x < 1500; x += 120) { circ(x, 300, 7, '#ff8a65', INK, 1.5); circ(x + 14, 304, 6, '#fff176', INK, 1.5); } }); },
};
