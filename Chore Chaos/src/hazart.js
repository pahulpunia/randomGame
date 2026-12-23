'use strict';
/* ---------------- trap art ---------------- */
// Traps warn you with their own wind-up (shaking, a click, steam, a wobble) instead of markers.
function eyes(x, y, f, lit, col) {
  for (const d of [-4, 4]) { circ(x + d + f * 2, y, 3.2, lit ? col : '#ffffff', INK, 1.5); if (!lit) circ(x + d + f * 3, y, 1.4, INK, null); }
}
function drawHazard(h) {
  const st = h.state, t = h.t;
  const sh = st === 'arm' ? Math.sin(t * 70) * 2.5 : 0;
  const o = h.obj;
  const lit = h.kind === 'ctrl' && h.state === 'ctrl', glowC = lit && h.by ? h.by.color : '#ff5252';
  const wsh = o && o.wind > 0 ? Math.sin(G.time * 90) * 2.5 : 0;   // the wind-up before an attack
  ctx.save(); ctx.translate(sh + wsh, 0);
  switch (h.id) {
    // ---------- upstairs ----------
    case 'puddle': {
      if (st === 'arm' || (st === 'fire' && t < .45)) {
        ctx.fillStyle = 'rgba(100,181,246,.7)'; ctx.fillRect(206, 54, 12, 136);
        ctx.fillStyle = 'rgba(225,245,255,.9)'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(212, 60 + ((k * 29 + G.time * 520) % 130), 2.5, 0, 7); ctx.fill(); }
        if (st === 'fire') { ctx.fillStyle = 'rgba(100,181,246,.55)'; ctx.fillRect(44, 190, 224, Math.min(48, t * 200)); }
      }
      if (st === 'fire' || (st === 'cool' && t < 1.6)) {
        const L = st === 'fire' ? Math.max(30, h.len(t)) : 330;
        ctx.globalAlpha = st === 'cool' ? 1 - t / 1.6 : 1;
        ell(40 + L / 2, GY - 1, L / 2, 8, 'rgba(100,181,246,.8)', '#1e88e5', 2); ell(40 + L * .4, GY - 3, L * .18, 2.5, 'rgba(255,255,255,.7)');
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'mirror': {
      const a = h.open(st, t);
      box3(395, 58, 50, 54, .06, '#cfd8dc', '#eceff1', '#b0bec5', 2.5, 3);
      if (a > 0) {
        rr(399, 62, 42, 46, 2, '#eceff1', INK, 1.5); rr(405, 70, 9, 18, 2, '#ef9a9a', INK, 1.2); rr(420, 74, 11, 14, 2, '#a5d6a7', INK, 1.2); rr(403, 92, 34, 3, 0, '#b0bec5', null);
        poly([[395, 112], [445, 112], [445 - 6 * a, 112 + 70 * a], [395 + 6 * a, 112 + 70 * a]], lg(0, 112, 0, 182, '#b3e5fc', '#e1f5fe'), INK, 2.5);
      } else { rr(399, 62, 42, 46, 2, lg(399, 62, 441, 108, '#b3e5fc', '#e8f7ff'), INK, 2); seg(406, 70, 418, 82, 2, 'rgba(255,255,255,.85)'); }
      break;
    }
    case 'bookshelf': {
      const a = h.ang(st, t);
      ctx.save(); ctx.translate(618, 238); ctx.rotate(a);
      rr(-58, -198, 58, 198, 3, lg(-58, 0, 0, 0, '#9c6b45', '#7d5233'), INK, 2.5);
      for (let k = 0; k < 4; k++) {
        rr(-54, -190 + k * 48, 50, 5, 1, '#6d4c41', null);
        for (let b = 0; b < 5; b++) rr(-52 + b * 9.5, -183 + k * 48 + (b % 2) * 3, 8, 38 - (b % 2) * 3, 1, ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'][(b + k) % 5], INK, 1.2);
      }
      ctx.restore();
      break;
    }
    case 'fan': {
      const y = h.fy(st, t);
      seg(772, 8, 772, st === 'fire' ? 18 : y, 3, INK);
      const spin = st === 'fire' ? t * 40 : st === 'arm' ? G.time * 30 : G.time * 9;
      const w = Math.abs(Math.cos(spin)) * 44 + 6;
      ell(772 - w / 2 - 7, y + 3, w / 2, 5, '#d7ccc8', INK, 2); ell(772 + w / 2 + 7, y + 3, w / 2, 5, '#d7ccc8', INK, 2);
      rr(761, y - 6, 22, 14, 6, '#8d6e63', INK, 2); circ(772, y + 11, 4, '#fff8e1', INK, 1.5);
      break;
    }
    case 'robot': {
      const x = o.x, bob = Math.abs(Math.sin(o.walk * .12)) * 3, f = o.face;
      shadow(x, GY, 22);
      if (lit) glow(x, GY - 30, 46, hexA(glowC, .35));
      seg(x - 8, GY - 2, x - 8, GY - 12 - bob, 5, INK); seg(x + 8, GY - 2, x + 8, GY - 12 + bob, 5, INK);
      rr(x - 18, GY - 52 - bob, 36, 40, 7, '#90a4ae', INK, 2.5); rr(x - 12, GY - 40 - bob, 24, 12, 3, '#37474f', null);
      for (let k = 0; k < 3; k++) circ(x - 7 + k * 7, GY - 34 - bob, 2, ['#ff5252', '#ffd740', '#69f0ae'][k], null);
      rr(x - 14, GY - 74 - bob, 28, 22, 6, '#b0bec5', INK, 2.5);
      seg(x, GY - 74 - bob, x, GY - 86 - bob, 2, INK); circ(x, GY - 88 - bob, 3.5, lit ? glowC : '#ff5252', INK, 1.5);
      eyes(x, GY - 64 - bob, f, lit, glowC);
      const arm = o.atkT > 0 ? -1.2 : Math.sin(o.walk * .12) * .3;
      seg(x + f * 18, GY - 44 - bob, x + f * (18 + Math.cos(arm) * 14), GY - 44 - bob + Math.sin(arm) * 14, 5, '#78909c');
      for (const d of o.darts) { ctx.restore(); ctx.save(); rr(d.x - 12, 170, 24, 9, 4, '#ff9800', INK, 2); circ(d.x + Math.sign(d.vx) * 13, 174.5, 5, '#e53935', INK, 1.5); }
      if (o.wind > 0) circ(x + f * 22, GY - 46, 6 + (WIND - o.wind) * 30, 'rgba(255,200,80,.5)', null);
      break;
    }
    // ---------- downstairs ----------
    case 'fridge': {
      const a = h.open(st, t);
      box3(130, 52, 82, 188, .12, lg(130, 0, 212, 0, '#f4fafc', '#dfeaee'), '#ffffff', '#c9d8dd', 2.5, 6);
      seg(134, 112, 208, 112, 2, INK);
      if (a > 0) {
        rr(134, 56, 74, 180, 4, '#eaf6ff', INK, 2); glow(171, 90, 60, 'rgba(255,255,230,.6)');
        rr(140, 80, 62, 4, 1, '#b0bec5', null); rr(140, 150, 62, 4, 1, '#b0bec5', null); rr(146, 124, 14, 26, 3, '#ef5350', INK, 1.5); rr(166, 130, 22, 20, 3, '#ffd54f', INK, 1.5); rr(150, 190, 40, 20, 3, '#a5d6a7', INK, 1.5);
        poly([[212, 52], [212 + 112 * a, 66], [212 + 112 * a, 252], [212, 240]], lg(212, 0, 330, 0, '#dfeaee', '#ffffff'), INK, 3);
      } else {
        rr(200, 64, 5, 36, 2, '#90a4ae', INK, 1.5); rr(200, 124, 5, 54, 2, '#90a4ae', INK, 1.5);
        rr(150, 132, 14, 12, 3, '#ff8a80', INK, 1.2); rr(170, 150, 18, 10, 3, '#80d8ff', INK, 1.2); circ(158, 78, 5, '#ffd740', INK, 1.2);
      }
      break;
    }
    case 'toaster': {
      if (st === 'fire') { const p = h.toast(t); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 14); rr(-13, -11, 26, 22, 6, '#d39d5b', INK, 2); rr(-9, -7, 18, 14, 4, '#e7b97a', null); ctx.restore(); }
      if (st === 'arm') { ctx.fillStyle = 'rgba(150,150,150,.5)'; ctx.beginPath(); ctx.arc(284, 128 - t * 30, 6 + t * 12, 0, 7); ctx.fill(); }
      box3(268, 136, 34, 24, .1, '#cfd8dc', '#eceff1', '#b0bec5', 2.5, 6);
      rr(275, 131, 8, 6, 2, '#455a64', INK, 1.5); rr(288, 131, 8, 6, 2, '#455a64', INK, 1.5);
      rr(300, st === 'arm' ? 140 : 146, 6, 5, 2, '#263238', INK, 1.2);
      break;
    }
    case 'cabinet': {
      const a = h.open(st, t);
      box3(330, 40, 190, 60, .1, '#efe8da', '#f7f2e8', '#dcd2bf', 2.5, 3);
      if (a > 0) {
        rr(334, 44, 182, 52, 2, '#6d4c41', INK, 1.5);
        for (let k = 0; k < 8; k++) rr(340 + k * 22, 58, 16, 32, 3, ['#ffffff', '#ffcc80', '#90caf9', '#ffffff'][k % 4], INK, 1.2);
        for (let k = 0; k < 3; k++) { const x = 330 + k * 63.3; poly([[x + 2, 100], [x + 61, 100], [x + 58, 100 + 80 * a], [x + 5, 100 + 80 * a]], lg(0, 100, 0, 180, '#f3ede1', '#e2d8c6'), INK, 2.5); }
      } else for (let k = 0; k < 3; k++) { const x = 334 + k * 62; rr(x, 44, 58, 52, 3, '#f6f0e4', INK, 2); circ(x + 29, 90, 2.5, '#8d6e63', INK, 1); }
      break;
    }
    case 'lamp': {
      const y = h.ly(st, t);
      seg(820, 6, 820, st === 'fire' ? 16 : y, 2.5, INK);
      if (st === 'idle' || st === 'arm') { poly([[798, y + 28], [842, y + 28], [886, GY], [754, GY]], 'rgba(255,241,170,.16)', null); }
      ctx.save(); ctx.translate(820, y); ctx.rotate(st === 'arm' ? Math.sin(t * 40) * .12 : st === 'fire' ? t * 2 : 0);
      poly([[-18, 0], [18, 0], [30, 28], [-30, 28]], lg(0, 0, 0, 28, '#ffe082', '#ffca28'), INK, 2.5); circ(0, 33, 6, '#fffde7', INK, 1.5);
      ctx.restore();
      break;
    }
    case 'tv': {
      const a = h.ang(st, t);
      ctx.save(); ctx.translate(988 - 4 * a, 188 + 52 * (a / (Math.PI / 2))); ctx.rotate(-a);
      rr(0, -78, 124, 76, 6, '#263238', INK, 3);
      if (st === 'idle' || st === 'arm') {
        rr(6, -72, 112, 64, 3, lg(0, -72, 0, -8, '#4fc3f7', '#0288d1'), null);
        rr(12, -66, 40, 26, 2, '#ffffff', null); rr(58, -64, 52, 6, 2, '#fff59d', null); rr(58, -54, 40, 5, 2, '#e1f5fe', null);
        rr(6, -20, 112, 12, 0, '#e53935', null);
        ctx.save(); ctx.beginPath(); ctx.rect(6, -20, 112, 12); ctx.clip(); text('NEWS · TRAFFIC · WEATHER · NEWS · TRAFFIC', 120 - ((G.time * 30) % 180), -14, 7, '#ffffff', 'left', null, 800); ctx.restore();
      } else rr(6, -72, 112, 64, 3, '#cfd8dc', null);
      ctx.restore();
      break;
    }
    case 'vacuum': {
      rr(664, 230, 48, 10, 3, '#78909c', INK, 2); circ(688, 232, 2.5, '#69f0ae', null);
      const x = o.x;
      shadow(x, GY, 30);
      if (lit) glow(x, GY - 10, 44, hexA(glowC, .4));
      if (o.atkT > 0) for (let k = 0; k < 3; k++) seg(x - o.face * (34 + k * 10), GY - 6 - k * 4, x - o.face * (56 + k * 10), GY - 6 - k * 4, 2.5, 'rgba(255,255,255,.85)');
      ell(x, GY - 8, 28, 9, '#37474f', INK, 2.5); ell(x, GY - 12, 22, 6, '#546e7a', null);
      circ(x + o.face * 8, GY - 12, 3.5, lit ? glowC : '#69f0ae', INK, 1.2);
      break;
    }
    case 'coatrack': {
      const a = h.ang(st, t);
      ctx.save(); ctx.translate(1386, 240); ctx.rotate(a);
      seg(0, 0, 0, -150, 9, INK); seg(0, 0, 0, -150, 5, '#5d4037'); seg(-18, -2, 18, -2, 6, '#5d4037');
      rr(-22, -138, 28, 62, 9, '#ef5350', INK, 2); rr(-4, -144, 24, 44, 8, '#ffb74d', INK, 2);
      rr(-14, -166, 28, 13, 4, '#3949ab', INK, 2); rr(-20, -155, 40, 5, 2, '#3949ab', INK, 1.5);
      ctx.restore();
      break;
    }
    case 'suitcase': {
      let q = { x: 1232, y: 44, a: 0 }, alpha = 1;
      if (st === 'fire') q = h.pos(t);
      else if (st === 'cool') { if (t < 1.4) q = { x: 1586, y: GY, a: 0 }; else alpha = Math.min(1, (t - 1.4) / 1); }
      ctx.globalAlpha = alpha;
      if (q.y >= GY - 1) shadow(q.x, GY, 24);
      ctx.save(); ctx.translate(q.x, q.y - 18); ctx.rotate(q.a);
      rr(-22, -17, 44, 34, 6, '#7b1fa2', INK, 2.5); rr(-9, -24, 18, 8, 3, null, INK, 2.5); rr(-22, -3, 44, 6, 0, '#ffd54f', null); circ(10, 8, 4, '#4fc3f7', INK, 1);
      ctx.restore(); ctx.globalAlpha = 1;
      break;
    }
    // ---------- garden ----------
    case 'sprinklerA': case 'sprinklerB': case 'sprinklerC': {
      const x = h.sx;
      if (st === 'arm') { rr(x - 4, GY - 14 - t * 14, 8, 14 + t * 14, 2, '#90a4ae', INK, 1.5); for (let k = 0; k < 3; k++) circ(x + rnd(-8, 8), GY - 10 - rnd(10), 2, 'rgba(180,225,255,.9)', null); }
      if (st === 'fire') {
        const hh = h.jet(t);
        ctx.fillStyle = lg(0, GY - hh, 0, GY, 'rgba(180,225,255,.85)', 'rgba(70,160,235,.85)'); ctx.fillRect(x - 13, GY - hh, 26, hh);
        ctx.fillStyle = 'rgba(235,248,255,.95)';
        for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(x + Math.sin(k * 2.1 + t * 20) * 6, GY - ((k * 37 + t * 900) % Math.max(1, hh)), 3.5, 0, 7); ctx.fill(); }
        if (hh > 40) for (let k = 0; k < 6; k++) circ(x + (k - 2.5) * 9, GY - hh + Math.sin(t * 30 + k) * 3, 6, 'rgba(225,245,255,.95)', null);
      }
      ell(x, GY - 2, 12, 4, '#78909c', INK, 1.5); rr(x - 6, GY - 8, 12, 6, 2, '#90a4ae', INK, 1.5);
      break;
    }
    case 'apple': {
      if (st === 'fire') { const y = h.ay(st, t); drawApple(372, y, 1); if (t > .3) shadow(372, GY, 16); }
      else if (st === 'cool') { if (t < .7) { shadow(372, GY, 16); drawApple(372, GY - 16, 1); } drawApple(372, 96, Math.min(1, t / h.cd * 1.3)); }
      else { ctx.save(); ctx.translate(372, 80); ctx.rotate(st === 'arm' ? Math.sin(t * 50) * .25 : 0); ctx.translate(-372, -80); drawApple(372, 96, 1); ctx.restore(); }
      break;
    }
    case 'swing': {
      const s = h.seat(st, t);
      seg(546, 34, s.x - 4, s.y, 2.5, INK); seg(554, 34, s.x + 4, s.y, 2.5, INK);
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(-s.a); rr(-30, -5, 60, 11, 3, '#ff8a65', INK, 2.5); ctx.restore();
      if (s.y > 180) shadow(s.x, GY, 26, 4, .12);
      break;
    }
    case 'gnome': {
      const x = o.x, f = o.face, bob = Math.abs(Math.sin(o.walk * .1)) * 4, lean = o.atkT > 0 ? f * .5 : 0;
      shadow(x, GY, 18);
      if (lit) glow(x, GY - 30, 50, hexA(glowC, .35));
      if (o.atkT > 0) for (let k = 0; k < 4; k++) circ(x - f * (20 + k * 9), GY - 4 - rnd(6), 4 + rnd(3), 'rgba(160,130,90,.6)', null);
      ctx.save(); ctx.translate(x, GY - bob); ctx.rotate(lean);
      ell(-6, -2, 6, 4, '#5d4037', INK, 1.5); ell(7, -2, 6, 4, '#5d4037', INK, 1.5);
      rr(-12, -30, 24, 28, 9, '#1e88e5', INK, 2.5);
      circ(0, -36, 9, '#ffcc9e', INK, 2);
      poly([[-11, -36], [11, -36], [3, -14], [-3, -14]], '#ffffff', INK, 2);
      poly([[-11, -40], [11, -40], [f * 6, -70]], '#e53935', INK, 2.5);
      eyes(0, -39, f, lit, glowC);
      circ(f * 7, -35, 3, '#ff8a80', INK, 1);
      ctx.restore();
      break;
    }
    // ---------- garage ----------
    case 'washer': {
      const x = h.wx(st, t) + (st === 'fire' && t < .2 ? Math.sin(t * 90) * 4 : st === 'arm' ? Math.sin(t * 80) * 1.5 : 0);
      const fwd = st === 'fire' && t > .2 ? Math.min(1, (t - .2) / .3) * 8 : 0;
      shadow(x, GY, 34);
      box3(x - 32, 172 + fwd, 64, 68, .1, '#f5f7f8', '#ffffff', '#d5dde0', 2.5, 6);
      rr(x - 28, 178 + fwd, 56, 10, 3, '#cfd8dc', INK, 1.5); circ(x + 18, 183 + fwd, 3, '#69f0ae', null);
      circ(x, 214 + fwd, 19, '#90caf9', INK, 2.5); circ(x, 214 + fwd, 12, st === 'arm' ? '#64b5f6' : '#bbdefb', INK, 1.5);
      if (st === 'arm') { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - 4 + Math.sin(t * 30) * 4, 210 + fwd, 4, 0, 7); ctx.fill(); }
      break;
    }
    case 'paint': {
      const cols = ['#e53935', '#43a047', '#1e88e5', '#fdd835'];
      const down = (st === 'fire' && t > .3) || (st === 'cool' && t < 2.2);
      if (down) { ctx.globalAlpha = st === 'cool' ? Math.max(0, 1 - t / 2.2) : 1; cols.forEach((c, k) => ell(420 + k * 30, GY - 1, 22, 5, c, null)); ctx.globalAlpha = 1; }
      if (st === 'cool' && t < 2.2) cols.forEach((c, k) => { ctx.save(); ctx.translate(418 + k * 30, GY - 11); ctx.rotate(1.3 + k * .4); rr(-11, -13, 22, 26, 3, '#cfd8dc', INK, 2); rr(-11, -4, 22, 9, 0, c, null); ctx.restore(); });
      else {
        const y = st === 'fire' ? h.py(st, t) : 40;
        ctx.globalAlpha = st === 'cool' ? Math.min(1, (t - 2.2) / .8) : 1;
        cols.forEach((c, k) => { const wob = st === 'arm' ? Math.sin(t * 60 + k) * 2 : 0; rr(408 + k * 30 + wob, y - 26, 22, 26, 3, '#cfd8dc', INK, 2); rr(408 + k * 30 + wob, y - 17, 22, 9, 0, c, null); });
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 'ball': {
      let q = { x: 505, y: 92 };
      if (st === 'fire') q = h.pos(t); else if (st === 'cool' && t < 1) q = { x: 1065, y: GY - 18 }; else if (st === 'arm') q = { x: 505 + Math.sin(t * 40) * 3, y: 92 };
      if (st === 'cool' && t >= 1) ctx.globalAlpha = Math.min(1, (t - 1) / 1);
      if (q.y > 150) shadow(q.x, GY, 16 * (1 - (GY - q.y) / 200));
      circ(q.x, q.y, 17, '#ef6c00', INK, 2.5);
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(st === 'fire' ? t * 12 : 0); seg(-17, 0, 17, 0, 1.8, INK); seg(0, -17, 0, 17, 1.8, INK); ctx.beginPath(); ctx.arc(-26, 0, 17, -.6, .6); ctx.stroke(); ctx.beginPath(); ctx.arc(26, 0, 17, Math.PI - .6, Math.PI + .6); ctx.stroke(); ctx.restore();
      ctx.globalAlpha = 1;
      break;
    }
    case 'skate': {
      const x = h.sx(st, t) + (st === 'arm' ? Math.sin(t * 60) * 2 : 0);
      if (st === 'fire') for (let k = 0; k < 3; k++) seg(x + 34 + k * 12, GY - 10 + k * 3, x + 56 + k * 12, GY - 10 + k * 3, 2.5, 'rgba(255,255,255,.85)');
      shadow(x, GY, 30);
      rr(x - 30, GY - 14, 60, 7, 4, '#ff7043', INK, 2.5); seg(x - 20, GY - 7, x + 20, GY - 7, 2, INK);
      circ(x - 18, GY - 4, 4, '#fdd835', INK, 1.5); circ(x + 18, GY - 4, 4, '#fdd835', INK, 1.5);
      break;
    }
    case 'cardoor': {
      const x0 = 688 + G.carOut, a = h.open(st, t), r = G.runner;
      shadow(x0 + 160, GY, 170, 10, .22);
      ctx.save(); ctx.translate(x0, 0);
      ctx.beginPath(); ctx.moveTo(8, 228); ctx.lineTo(4, 196); ctx.quadraticCurveTo(8, 172, 46, 168); ctx.lineTo(92, 128); ctx.quadraticCurveTo(102, 118, 122, 118);
      ctx.lineTo(214, 118); ctx.quadraticCurveTo(232, 118, 248, 132); ctx.lineTo(286, 166); ctx.quadraticCurveTo(320, 172, 322, 196); ctx.lineTo(318, 228); ctx.closePath();
      ctx.fillStyle = lg(0, 118, 0, 230, '#ef5350', '#c62828'); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(20, 176, 290, 4);
      poly([[72, 166], [100, 130], [158, 130], [158, 166]], '#cfeffd', INK, 2.5); poly([[166, 166], [166, 130], [214, 130], [240, 166]], '#cfeffd', INK, 2.5);
      if (r && r.gone) { circ(196, 152, 10, '#ffdcb5', INK, 2); ctx.beginPath(); ctx.arc(196, 150, 10, Math.PI, 0); ctx.closePath(); ctx.fillStyle = r.color; ctx.fill(); ctx.stroke(); }
      for (const wx of [70, 256]) { circ(wx, 228, 23, '#263238', INK, 3); circ(wx, 228, 10, '#b0bec5', INK, 2); }
      rr(310, 184, 10, 10, 3, '#fff59d', INK, 2); rr(2, 184, 8, 10, 3, '#ff8a80', INK, 2);
      // driver door, swinging open toward you
      if (a > 0) poly([[162, 128], [162, 222], [162 - 150 * a, 250 + 2 * a], [162 - 150 * a, 136]], lg(0, 128, 0, 250, '#e53935', '#b71c1c'), INK, 3);
      else { seg(162, 170, 162, 222, 2.5, INK); rr(140, 178, 14, 4, 2, '#ffcdd2', INK, 1.2); }
      ctx.restore();
      break;
    }
    // ---------- front yard ----------
    case 'rccar': {
      const x = o.x, f = o.face;
      shadow(x, GY, 26);
      if (lit) glow(x, GY - 12, 44, hexA(glowC, .4));
      if (o.atkT > 0) for (let k = 0; k < 3; k++) circ(x - f * (30 + k * 8), GY - 10 + rnd(-3, 3), 5 - k, ['#fff59d', '#ffb74d', '#ff7043'][k], null);
      seg(x - f * 14, GY - 18, x - f * 22, GY - 40, 2, INK); circ(x - f * 22, GY - 41, 2.5, lit ? glowC : '#e53935', null);
      rr(x - 24, GY - 22, 48, 14, 6, '#e53935', INK, 2.5); rr(x - 10 + f * 2, GY - 32, 22, 11, 4, '#90caf9', INK, 2);
      circ(x - 14, GY - 6, 6, '#212121', INK, 2); circ(x + 14, GY - 6, 6, '#212121', INK, 2);
      break;
    }
    case 'mower': {
      const x = h.mx(st, t) + (st === 'arm' ? Math.sin(t * 70) * 2 : 0);
      shadow(x, GY, 38);
      if (st === 'fire') for (let k = 0; k < 4; k++) { ctx.fillStyle = '#7cb342'; ctx.fillRect(x + 36 + rnd(20), GY - 20 - rnd(26), 3, 7); }
      seg(x + 22, GY - 26, x + 54, GY - 72, 4, INK); seg(x + 48, GY - 72, x + 62, GY - 70, 4, INK);
      rr(x - 34, GY - 32, 68, 24, 8, '#e53935', INK, 2.5); rr(x - 16, GY - 40, 30, 10, 3, '#455a64', INK, 2);
      circ(x - 22, GY - 7, 8, '#212121', INK, 2); circ(x + 22, GY - 7, 8, '#212121', INK, 2);
      if (st === 'arm') { ctx.fillStyle = 'rgba(120,120,120,.6)'; ctx.beginPath(); ctx.arc(x - 6, GY - 48 - t * 24, 5 + t * 10, 0, 7); ctx.fill(); }
      break;
    }
    case 'paper': {
      if (st === 'fire') { const x = h.px(t); ctx.save(); ctx.translate(x, 178); ctx.rotate(-t * 12); rr(-15, -7, 30, 14, 7, '#fafafa', INK, 2); rr(-3, -7, 6, 14, 0, '#e53935', null); ctx.restore(); }
      break;
    }
  }
  ctx.restore();
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function drawApple(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  circ(0, 0, 16, '#e53935', INK, 2.5); circ(-6, -5, 4, 'rgba(255,255,255,.6)', null);
  seg(0, -14, 2, -22, 3, '#5d4037');
  ell(9, -20, 7, 3.5, '#43a047', INK, 2, -.4);
  ctx.restore();
}
